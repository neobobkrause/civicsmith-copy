/* content: a held row's passage text (R46; N215) and the notice for one row a caller has read (R47; N161). Reads
   only: every table is byte-identical across each call. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, LAYER } from "./fixture.mjs";
import { canonicalExtent } from "../../../src/content/index.mjs";

/** @import { Extent } from "../../../src/content/extent-core.mjs" */
/** @import { MintAnswer } from "../../../src/content/index.mjs" */
/** @import { StandInUnit, UnitGiven, ReadingFacts } from "./fixture.mjs" */
/** @import { Held } from "../../../src/content/notice.mjs" */
/** A memo for `noticeForRow` and `passageAcross`, fresh. @returns {Map<unknown, Held>} */
const memoOf = () => {
  /** @type {Array<[unknown, Held]>} */
  const none = [];
  return new Map(none);
};

/** The row a mint found or minted. @param {MintAnswer} r @returns {string} */
const idOf = (r) => {
  if (!("content_id" in r)) assert.fail(`expected a mint, got ${JSON.stringify(r)}`);
  return r.content_id;
};
/** @template T @param {T | null | undefined} r @returns {T} */
const present = (r) => {
  if (r === null || r === undefined) assert.fail(`expected an answer, got ${r}`);
  return r;
};
/** @template T @param {readonly T[]} l @param {number} i @returns {T} */
const nth = (l, i) => {
  const v = l[i];
  if (v === undefined) assert.fail(`expected an entry at ${i}, got ${l.length}`);
  return v;
};
/** The `extent` member of an answer's member that holds one (`found_at`). @param {unknown} v @returns {unknown} */
const extentIn = (v) => {
  if (typeof v !== "object" || v === null || !("extent" in v)) assert.fail(`expected an extent, got ${JSON.stringify(v)}`);
  return v.extent;
};

const DOC = "INFO-2026-0001-a", NEW = "INFO-2026-0002-b";
/** @param {number} page @param {number[]} [rect] */
const P = (page, rect) => ({ kind: "pdf-page", page, ...(rect ? { rect } : {}) });
/** @param {Extent} extent @param {string} text @param {number} seq @param {boolean} [truncated] @returns {StandInUnit} */
const U = (extent, text, seq, truncated = false) => ({ extent: canonicalExtent(extent), ref: `u${seq}`, text, truncated, seq });

/** A read capture `a` of DOC with three indexed pages, held in `seq` order but listed out of it.
 *  @param {{units?: StandInUnit[] | null, state?: string | null, facts?: ReadingFacts}} [opts] */
function setup({ units = null, state = "whole", facts = {} } = {}) {
  const w = world();
  const a = w.cap("a");
  w.doc(DOC, [a]);
  w.read(a.sha, { chain: LAYER, pageCount: 3, ...facts });
  w.ex.units[a.sha] = { units: units || [U(P(2), "third page", 2), U(P(0), "first page", 0), U(P(1), "second page", 1)], state };
  /** @param {Extent} e */
  const mint = (e) => idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: e, mintedBy: V("bo") }));
  /** @param {unknown} id */
  const text = (id) => {
    const before = w.snapshot();
    const t = w.content.passageText(id);
    assert.deepEqual(w.snapshot(), before, "passageText writes nothing");
    return t;
  };
  return { w, a, mint, text };
}

test("R46: passageText is a typing's text byte for byte, else the text held at exactly the row's extent, the whole document's units in seq order joined by a line feed only when the index reads whole", () => {
  {
    const { w, mint, text } = setup();
    assert.equal(text(mint(P(1))), "second page", "the one unit at exactly the row's extent");
    assert.equal(text(mint({ kind: "document" })), "first page\nsecond page\nthird page", "every unit, in seq order, one line feed between");
    assert.equal(text(` ${mint(P(0))} `), "first page");
    /* a typing: the typed text byte for byte, never the index's text at that extent */
    const typed = "  In the year 1921,\n\tthe parcel — ¶ as-is  ";
    const t = w.content.transcribe({ bundleId: DOC, extent: P(1), text: typed, transcriber: V("ty"), viewer: V("ty") });
    assert.equal(t.ok, true, JSON.stringify(t).slice(0, 300));
    if (!("content_id" in t)) assert.fail(`expected a typing, got ${JSON.stringify(t)}`);
    assert.equal(text(t.content_id), typed);
    const td = w.content.transcribe({ bundleId: DOC, extent: { kind: "document" }, text: "x", transcriber: V("ty"), viewer: V("ty") });
    if (!("content_id" in td)) assert.fail(`expected a typing, got ${JSON.stringify(td)}`);
    assert.equal(text(td.content_id), "x", "a whole-document typing is its text, whatever the index holds");
  }
  {
    /* a part index (partial) still answers a passage held whole at exactly its extent, and never the whole document */
    const { mint, text } = setup({ state: "partial" });
    assert.equal(text(mint(P(2))), "third page");
    assert.equal(text(mint({ kind: "document" })), null, "a document extent needs an index that reads whole");
  }
  {
    /* the empty string is text held, and stays itself (never read as absent) */
    const { mint, text } = setup({ units: [U(P(0), "", 0), U(P(1), "b", 1)] });
    assert.equal(text(mint(P(0))), "");
  }
});

test("R46: passageText answers null for a row not held, one cited as bytes, and text not held whole at exactly its extent; it never throws", () => {
  {
    const { w, mint, text } = setup();
    for (const id of [undefined, null, "", "0".repeat(64), 7, {}, ["x"]]) assert.equal(text(id), null, JSON.stringify(id));
    assert.equal(text(mint(P(1, [0, 0, 5, 5]))), null, "a region of a page: no unit at exactly that extent");
  }
  {
    const { w, a, text } = setup({ facts: { captureFormat: "docx", containerExtent: { container: "docx", levels: ["images"], images: [{ part: "e".repeat(64) }] } } });
    const img = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "image", part: "e".repeat(64) }, mintedBy: V("bo") });
    assert.equal(img.ok, true, JSON.stringify(img));
    present(w.ex.units[a.sha]).units.push(U({ kind: "image", part: "e".repeat(64) }, "alt text", 3));
    assert.equal(text(idOf(img)), null, "an image cited as its bytes has no passage text");
  }
  {
    const { mint, text } = setup({ units: [U(P(0), "first", 0), U(P(1), "cut at the cap", 1, true)] });
    assert.equal(text(mint(P(1))), null, "a unit held only to its per-unit cap");
    assert.equal(text(mint({ kind: "document" })), null, "a whole document with a unit cut at the cap");
    assert.equal(text(mint(P(0))), "first");
  }
  for (const state of ["partial", "none", null]) {
    const { mint, text } = setup({ state });
    assert.equal(text(mint({ kind: "document" })), null, `an index reading ${state}`);
  }
  {
    const { w, a, mint, text } = setup();
    const id = mint(P(1));
    delete w.ex.units[a.sha];
    assert.equal(text(id), null, "a capture never indexed");
    assert.equal(text(mint({ kind: "document" })), null);
    present(w.content.extraction).unitsOf = () => { throw new Error("index unreadable"); };
    assert.equal(text(id), null, "never throws");
  }
});

test("R46 (N264): passageText answers null for a row R41 marked stale, never the newer reading's text at that extent, even where that text is unchanged", () => {
  const { w, a, mint, text } = setup();
  const p0 = mint(P(0)), p1 = mint(P(1)), whole = mint({ kind: "document" });
  const t = w.content.transcribe({ bundleId: DOC, extent: P(1), text: "typed by hand", transcriber: V("ty"), viewer: V("ty") });
  if (!("content_id" in t) || typeof t.content_id !== "string") assert.fail(`expected a typing, got ${JSON.stringify(t)}`);
  /* the negative control: before the re-read, each row answers the text it was cited under */
  assert.deepEqual([text(p0), text(p1), text(whole), text(t.content_id)],
    ["first page", "second page", "first page\nsecond page\nthird page", "typed by hand"]);
  /* the re-read, through extraction's reading notice (its R24): the index now holds the new reading's units, and the
     rows cited under the old chain are marked stale (R22) */
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "2", cap: "B", measured_by: "m" }];
  const unitsBefore = w.ex.units[a.sha];
  w.ex.units[a.sha] = { units: [U(P(0), "first page", 0), U(P(1), "second page, re-read", 1), U(P(2), "third page", 2)], state: "whole" };
  w.read(a.sha, { chain: NEW, pageCount: 3 });
  const listener = present(w.ex.listeners.find((l) => l.module === "content"));
  assert.deepEqual(listener.fn({ bundleId: DOC, captureSha: a.sha, reading: {}, chainBefore: LAYER, chainAfter: NEW, unitsBefore,
                                 indexed: null, author: V("bo") }), { staled: 3 });
  /** @param {string} id */
  const stale = (id) => present(w.row(`SELECT stale FROM content WHERE content_id=?`, id)).stale;
  assert.deepEqual([stale(p0), stale(p1), stale(whole), stale(t.content_id)], [1, 1, 1, 0]);
  assert.equal(text(p1), null, "never the newer reading's text at the extent");
  assert.equal(text(p0), null, "stale is null even where the text at the extent is byte-identical");
  assert.equal(text(whole), null);
  assert.equal(text(` ${p1} `), null);
  /* a typing is never staled (R22) and keeps its text; a row minted under the new chain is current and answers it */
  assert.equal(text(t.content_id), "typed by hand");
  const fresh = mint(P(1));
  assert.notEqual(fresh, p1, "the new chain is a new address (R3)");
  assert.equal(text(fresh), "second page, re-read");
});

/** An older capture `a` of an address with indexed pages, a newer capture `b` of the same address, and two rows. */
function versions() {
  const w = world();
  const a = w.cap("a", "old bytes"), b = w.cap("b", "new bytes");
  w.doc(DOC, [a]); w.doc(NEW, [b]);
  w.read(a.sha, { chain: LAYER, pageCount: 2 }, [{ extent: P(0), text: "kept" }, { extent: P(1), text: "the budget was cut" }]);
  w.read(b.sha, { chain: LAYER, pageCount: 2 }, [{ extent: P(0), text: "kept" }, { extent: P(1), text: "entirely new words" }]);
  w.prov.recordReceipt({ address: "https://ex.org/doc", addressNorm: "ex.org/doc", captureSha: a.sha, retrieved: "2026-09-01T00:00:00Z" });
  w.prov.recordReceipt({ address: "https://ex.org/doc", addressNorm: "ex.org/doc", captureSha: b.sha, retrieved: "2026-09-20T00:00:00Z" });
  const ids = [P(0), P(1)].map((e) => idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: e, mintedBy: V("bo") })));
  /* the rows as a caller reads them through R45's read contract */
  const rows = w.rows(`SELECT content_id, capture_sha, bundle_id, extent_kind, extent, ref, cited_as FROM content
                        WHERE capture_sha=? ORDER BY content_id`, a.sha);
  return { w, a, b, ids, rows };
}

test("R47: noticeForRow answers passageNotice's notice for a row read through R45's contract, for the viewer's chains, less the gate and the vocabularies; memo reads a capture's units once; writes nothing; never throws", () => {
  const { w, a, b, ids, rows } = versions();
  const before = w.snapshot();
  /** @type {unknown[]} */
  let asked = [];
  const extraction = present(w.content.extraction);
  const units = extraction.unitsOf;
  extraction.unitsOf = (s) => { asked.push(s); return units(s); };
  const memo = memoOf();
  const notices = rows.map((r) => w.content.noticeForRow(r, V("bo"), memo));
  assert.deepEqual(asked.sort(), [a.sha, b.sha].sort(), "each capture's units read once across the rows, through memo");
  asked = [];
  for (const [i, r] of rows.entries()) {
    const full = w.content.passageNotice({ contentId: r.content_id, viewer: V("bo") });
    if (!("states" in full)) assert.fail(`expected a notice, got ${JSON.stringify(full)}`);
    const { ok, states, grades, wrote, proposal_only, visible_to, ...notice } = full;
    assert.deepEqual([ok, wrote, proposal_only, typeof visible_to, !!states, !!grades], [true, false, true, "string", true, true]);
    assert.deepEqual(notices[i], notice, "the same notice passageNotice answers, field for field");
    for (const k of ["ok", "states", "grades", "wrote", "proposal_only", "visible_to"]) assert.equal(k in present(notices[i]), false, k);
  }
  assert.ok(asked.length > 0, "a notice asked without a memo reads the units afresh");
  extraction.unitsOf = units;
  const by = new Map(rows.map((r, i) => [r.content_id, notices[i]]));
  const n0 = present(by.get(nth(ids, 0))), n1 = present(by.get(nth(ids, 1)));
  assert.deepEqual([n0.state, nth(n0.candidates, 0).grade, n0.affects], ["newer_capture_matched", "A", "unaffected"]);
  assert.deepEqual([nth(n1.candidates, 0).grade, n1.affects], ["NOT_FOUND", "affected"]);
  assert.equal(nth(n1.candidates, 0).capture_sha, b.sha);
  /* no sight gate and no C-80.3: the chains are read for the viewer given, and one who sees nothing reads none */
  const row0 = nth(rows, 0);
  const blind = present(w.content.noticeForRow(row0, "nobody", memoOf()));
  assert.deepEqual([blind.content_id, blind.state, blind.newer, blind.affects], [row0.content_id, "chain_unread", null, "undetermined"]);
  const unseen = w.content.passageNotice({ contentId: row0.content_id, viewer: "nobody" });
  assert.equal("code" in unseen ? unseen.code : undefined, "VERSION_NOTICE_NO_CONTENT");
  /* a memo that is not a Map is not used; the answer is the same */
  assert.deepEqual(w.content.noticeForRow(nth(rows, 1), V("bo"), "not a map"), notices[1]);
  assert.deepEqual(w.content.noticeForRow(nth(rows, 1), V("bo")), notices[1]);
  /* never throws */
  for (const bad of [null, undefined, "row", 7, ["x"]]) assert.equal(w.content.noticeForRow(bad, V("bo")), null, JSON.stringify(bad));
  const odd = present(w.content.noticeForRow({ ...row0, extent: "{not json" }, V("bo"), memoOf()));
  const oddFirst = nth(odd.candidates, 0);
  assert.deepEqual([oddFirst.grade, oddFirst.grade_reason, oddFirst.reason],
    ["UNDETERMINED", "extent_unreadable", "extent_unreadable"]);
  const vc = w.prov.versionChain;
  w.prov.versionChain = () => { throw new Error("chain unreadable"); };
  assert.equal(w.content.noticeForRow(row0, V("bo"), memoOf()), null, "a read that fails answers null, never a throw");
  w.prov.versionChain = vc;
  assert.deepEqual(w.snapshot(), before, "noticeForRow writes nothing");
});

/** What `across` builds: each capture's units, index state and reading facts.
 *  @typedef {{cUnits?: UnitGiven[] | null, cState?: string | null, cFacts?: ReadingFacts, aUnits?: UnitGiven[] | null, aState?: string}} AcrossOpts */

/** A cited capture `a` at one address and a capture `c` of another bundle held at ANOTHER address: no version chain
 *  joins them, so only a caller that found `c` itself (reevaluation R36) can ask about it.
 *  @param {AcrossOpts} [opts] */
function across({ cUnits = null, cState = "whole", cFacts = { pageCount: 3 }, aUnits = null, aState = "whole" } = {}) {
  const w = world();
  const a = w.cap("a", "cited bytes"), c = w.cap("c", "elsewhere bytes");
  w.doc(DOC, [a]); w.doc(NEW, [c]);
  w.read(a.sha, { chain: LAYER, pageCount: 3 },
    aUnits || [{ extent: P(0), text: "alpha beta" }, { extent: P(1), text: "the budget was cut by the council" }, { extent: P(2), text: "gamma" }], aState);
  w.read(c.sha, { chain: LAYER, ...cFacts },
    cUnits || [{ extent: P(0), text: "alpha beta" }, { extent: P(1), text: "gamma" }, { extent: P(2), text: "the budget was cut by the council" }], cState);
  w.prov.recordReceipt({ address: "https://ex.org/a", addressNorm: "ex.org/a", captureSha: a.sha, retrieved: "2026-09-01T00:00:00Z" });
  w.prov.recordReceipt({ address: "https://other.org/c", addressNorm: "other.org/c", captureSha: c.sha, retrieved: "2026-09-20T00:00:00Z" });
  /** @param {Extent} e */
  const rowOf = (e) => {
    const id = idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: e, mintedBy: V("bo") }));
    return w.row(`SELECT content_id, capture_sha, bundle_id, extent_kind, extent, ref, cited_as FROM content WHERE content_id=?`, id);
  };
  /** @param {unknown} row @param {unknown} [sha] @param {unknown} [memo] */
  const ask = (row, sha = c.sha, memo) => {
    const before = w.snapshot();
    const got = w.content.passageAcross(row, sha, memo);
    assert.deepEqual(w.snapshot(), before, "passageAcross writes nothing");
    return got;
  };
  return { w, a, c, rowOf, ask };
}

test("R55: passageAcross compares a row's passage with a capture held at another address exactly as R30–R31 compare a newer capture, one candidate in R47's shape; reads no version chain and asks no sight", () => {
  const KEYS = ["capture_sha", "extent", "matched", "reason", "why", "existing_content_id", "grade", "affects", "grade_reason",
                "grade_why", "found_at", "similarity", "candidate_only", "identity", "says"].sort();
  {
    const { w, c, rowOf, ask } = across();
    const row = rowOf(P(0));
    const own = present(w.content.noticeForRow(row, V("bo"), memoOf()));
    assert.deepEqual([own.state, own.candidates], ["no_newer_capture", []], "the row's own chain never reaches the capture");
    const k = present(ask(row));
    assert.deepEqual(Object.keys(k).sort(), KEYS, "R47's candidate fields, less the version chain's bundle_id and first_retrieved");
    assert.deepEqual([k.capture_sha, k.matched, k.reason, k.extent, k.grade, k.affects, k.candidate_only, k.identity],
      [c.sha, true, "extent_in_newer_capture", { kind: "pdf-page", page: 0, rect: null }, "A", "unaffected", true, "not_established"]);
    assert.match(k.says, /CANDIDATE/); assert.match(k.says, /never evidence of identity/);
    /* B: identical text at another position, found_at named */
    const kB = present(ask(rowOf(P(1))));
    assert.deepEqual([kB.grade, kB.affects, kB.grade_reason, extentIn(kB.found_at)], ["B", "unaffected", "identical_elsewhere", { kind: "pdf-page", page: 2, rect: null }]);
    /* an existing row at that extent of the other capture is named, and nothing is minted (R30) */
    const there = idOf(w.content.mint({ bundleId: NEW, captureSha: c.sha, extent: P(0), mintedBy: V("bo") }));
    const n = w.count("content");
    assert.equal(present(ask(row)).existing_content_id, there);
    assert.equal(w.count("content"), n);
    /* the whole document: whole on both sides, so A or B from the units */
    assert.equal(present(ask(rowOf({ kind: "document" }))).reason, "whole_document");
    /* reads no version chain: one that cannot be read changes nothing */
    const vc = w.prov.versionChain;
    w.prov.versionChain = () => { throw new Error("no chain may be read"); };
    assert.deepEqual(ask(row), ask(row, c.sha, memoOf()));
    assert.equal(present(ask(row)).grade, "A");
    w.prov.versionChain = vc;
    /* asks no sight: a capture whose bundle no viewer here is a member of still answers; the caller gates (R37) */
    assert.equal(w.content.sees(NEW, "nobody"), false);
    assert.equal(present(ask(row, c.sha)).capture_sha, c.sha);
  }
  /* the same comparison R30–R31 make on a version chain: put the capture on the row's chain and the candidate matches */
  {
    const { w, c, rowOf, ask } = across();
    w.prov.recordReceipt({ address: "https://ex.org/a", addressNorm: "ex.org/a", captureSha: c.sha, retrieved: "2026-09-21T00:00:00Z" });
    for (const e of [P(0), P(1), P(2), { kind: "document" }]) {
      const row = rowOf(e);
      const first = nth(present(w.content.noticeForRow(row, V("bo"), memoOf())).candidates, 0);
      if (!("bundle_id" in first) || !("first_retrieved" in first) || !("says" in first)) assert.fail(`expected a chain candidate, got ${JSON.stringify(first)}`);
      const { bundle_id, first_retrieved, says, ...onChain } = first;
      const asked = present(ask(row));
      if (!("says" in asked)) assert.fail(`expected a candidate, got ${JSON.stringify(asked)}`);
      const { says: s2, ...got } = asked;
      assert.deepEqual(got, onChain, JSON.stringify(e));
      assert.equal(typeof s2, "string");
    }
  }
});

test("R55: grades are R31's with no new one: C, NOT_FOUND only on whole text, UNDETERMINED wherever either capture's units are not held whole, never A or B but from the units", () => {
  const P1 = P(1);
  /** @param {AcrossOpts} opts @param {Extent} [e] */
  const g = (opts, e = P1) => { const { rowOf, ask } = across(opts); return present(ask(rowOf(e))); };
  const C = g({ cUnits: [{ extent: P(0), text: "alpha beta" }, { extent: P(1), text: "the budget was cut by the council today" }, { extent: P(2), text: "x" }] });
  assert.deepEqual([C.grade, C.affects], ["C", "affected"]); assert.ok(typeof C.similarity === "number" && C.similarity >= 0.7);
  const NF = g({ cUnits: [{ extent: P(0), text: "alpha beta" }, { extent: P(1), text: "nothing alike here at all" }, { extent: P(2), text: "x" }] });
  assert.deepEqual([NF.grade, NF.affects], ["NOT_FOUND", "affected"]);
  /* the other capture's units not whole: never NOT_FOUND */
  const part = g({ cUnits: [{ extent: P(0), text: "nothing alike here at all" }], cState: "partial" });
  assert.deepEqual([part.grade, part.affects, part.grade_reason], ["UNDETERMINED", "undetermined", "newer_text_partial"]);
  const cut = g({ cUnits: [{ extent: P(0), text: "nothing alike", truncated: true }] });
  assert.deepEqual([cut.grade, cut.grade_reason], ["UNDETERMINED", "newer_text_truncated"]);
  const none = g({ cUnits: [], cState: null });
  assert.deepEqual([none.grade, none.grade_reason], ["UNDETERMINED", "newer_text_not_held"]);
  /* the cited capture's units not whole: undetermined, even where the extent matches */
  const notCited = g({ aUnits: [{ extent: P(0), text: "alpha beta" }] });
  assert.deepEqual([notCited.matched, notCited.grade, notCited.grade_reason], [true, "UNDETERMINED", "cited_text_not_held"]);
  const docPart = g({ aState: "partial" }, { kind: "document" });
  assert.deepEqual([docPart.matched, docPart.grade, docPart.grade_reason], [true, "UNDETERMINED", "cited_text_partial"]);
  const docOther = g({ cState: "partial" }, { kind: "document" });
  assert.deepEqual([docOther.grade, docOther.grade_reason], ["UNDETERMINED", "newer_text_partial"]);
  /* R30's extent test on the other capture */
  assert.deepEqual((({ matched, reason, extent }) => [matched, reason, extent])(g({ cFacts: { pageCount: 1 } }, P(2))),
    [false, "outside_newer_capture", null]);
  assert.deepEqual((({ matched, reason }) => [matched, reason])(g({ cFacts: { pageCount: null } })), [false, "bound_not_held"]);
  const unread = g({ cFacts: { chain: null, pageCount: 3 } });
  assert.deepEqual([unread.matched, unread.reason], [false, "newer_capture_unread"]);
  assert.match(unread.says, /^UNDETERMINED: /);
});

test("R55: null for a row that is not an object, a capture that is not 64 lowercase hex, or the row's own; memo reads a capture's units once; never throws", () => {
  const { w, a, c, rowOf, ask } = across();
  const row = rowOf(P(0));
  for (const bad of [null, undefined, "row", 7, ["x"]]) assert.equal(ask(bad), null, JSON.stringify(bad));
  for (const sha of [undefined, null, "", 7, c.sha.toUpperCase(), c.sha.slice(1), `${c.sha}0`, ` ${c.sha}`, "g".repeat(64)])
    assert.equal(w.content.passageAcross(row, sha), null, String(sha));
  assert.equal(ask(row, a.sha), null, "the row's own capture: a candidate is never the same passage");
  /* a capture nothing has read is still a capture: stated, never refused */
  const unknown = present(ask(row, "f".repeat(64)));
  assert.deepEqual([unknown.matched, unknown.grade], [false, "UNDETERMINED"]);
  /* memo: one read of each capture's units across rows; a memo that is not a Map is not used */
  const extraction = present(w.content.extraction);
  const units = extraction.unitsOf;
  /** @type {unknown[]} */
  let asked = [];
  extraction.unitsOf = (s) => { asked.push(s); return units(s); };
  const memo = memoOf();
  const rows = [P(0), P(1), P(2)].map(rowOf);
  const got = rows.map((r) => ask(r, c.sha, memo));
  assert.deepEqual(asked.sort(), [a.sha, c.sha].sort());
  assert.deepEqual(ask(nth(rows, 1), c.sha, "not a map"), got[1]);
  extraction.unitsOf = () => { throw new Error("index unreadable"); };
  assert.equal(ask(nth(rows, 1), c.sha, memoOf()), null, "a read that fails answers null, never a throw");
  extraction.unitsOf = units;
  const odd = present(ask({ ...row, extent: "{not json" }));
  assert.deepEqual([odd.matched, odd.reason, odd.grade, odd.grade_reason], [false, "extent_unreadable", "UNDETERMINED", "extent_unreadable"]);
});
