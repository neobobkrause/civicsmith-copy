/* content: the fixed-key read (R17–R19), standings (R20), the transcription axis (R21), the stale mark and its notice
   (R22, R41), and sight (R37). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, LAYER } from "./fixture.mjs";
import { CONTENT_READ_PARAMS, CONTENT_EARNED_MAX, STALE_GRADED_MAX, canonicalExtent } from "../../../src/content/index.mjs";
import { listenerRefusal, MODULE_ORDER } from "../../../src/membership/index.mjs";

/** @import { Extent } from "../../../src/content/extent-core.mjs" */
/** @import { MintAnswer } from "../../../src/content/index.mjs" */
/** @import { StandInUnit } from "./fixture.mjs" */
/** One row a stale notice tells (R41), as these tests read it. @typedef {{content_id: string, grade: string, affects: string, stale: boolean}} ToldRow */
/** The notice a stale listener is told once per re-read (R41), as these tests read it.
 *  @typedef {{capture_sha: string, staled: number, graded: number, ungraded: number, ungraded_after: string | null, ungraded_affects: unknown, ungraded_why: unknown, says: unknown, rows: ToldRow[]}} Told */

/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} x @returns {x is ToldRow} */
const isToldRow = (x) => typeof x === "object" && x !== null && "content_id" in x && typeof x.content_id === "string"
  && "grade" in x && typeof x.grade === "string" && "affects" in x && typeof x.affects === "string" && "stale" in x && typeof x.stale === "boolean";
/** @param {unknown} n @returns {n is Told} */
const isTold = (n) => typeof n === "object" && n !== null && "rows" in n && isList(n.rows) && n.rows.every(isToldRow)
  && "capture_sha" in n && typeof n.capture_sha === "string" && "staled" in n && typeof n.staled === "number"
  && "graded" in n && typeof n.graded === "number" && "ungraded" in n && typeof n.ungraded === "number"
  && "ungraded_after" in n && (n.ungraded_after === null || typeof n.ungraded_after === "string");
/** A notice a stale listener was told, narrowed to the shape R41 gives it. @param {unknown} n @returns {Told} */
const toldOf = (n) => {
  if (!isTold(n)) assert.fail(`expected a stale notice, got ${JSON.stringify(n)}`);
  return n;
};
/** @param {ToldRow} n @returns {[string, ToldRow]} */
const byId = (n) => [n.content_id, n];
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
/** An answer's reason, as `.reason` reads it (undefined where it has none). @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);

const DOC = "INFO-2026-0001-a";
const OCR = [{ step: "layer", tier: 1, cap: null }, { step: "ocr", engine: "t", version: "1", cap: "C", measured_by: "m" }];

function setup() {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: OCR, pageCount: 3 });
  /** @param {Extent} e @param {string} [by] */
  const mint = (e, by = V("bo")) => idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: e, mintedBy: by }));
  return { w, a, mint };
}

test("R17: contentRead is fixed-key: any parameter but id and viewer is FIXED_KEY_ONLY naming them sorted; no id is NO_ID; absent and invisible are one answer", () => {
  const { w, mint } = setup();
  const id = mint({ kind: "pdf-page", page: 1 });
  const r = w.content.contentRead({ id, viewer: V("bo"), extras: ["id", "viewer", "where", "limit", "limit", "q"] });
  if (!("reason" in r)) assert.fail(`expected a refusal, got ${JSON.stringify(r)}`);
  assert.deepEqual([r.ok, r.reason, r.rejected], [false, "FIXED_KEY_ONLY", ["limit", "q", "where"]]);
  assert.equal(reasonOf(w.content.contentRead({ id: "", viewer: V("bo") })), "NO_ID");
  assert.equal(reasonOf(w.content.contentRead({ viewer: V("bo") })), "NO_ID");
  const absent = w.content.contentRead({ id: "0".repeat(64), viewer: V("bo") });
  const hidden = w.content.contentRead({ id, viewer: "nobody" });
  assert.equal(reasonOf(absent), "NO_SUCH_CONTENT");
  assert.deepEqual({ ...hidden, target: null }, { ...absent, target: null }, "byte for byte but the id asked");
  assert.deepEqual([...CONTENT_READ_PARAMS].sort(), ["id", "store", "viewer"]);
});

test("R18: the plane's own store parameter is accepted", () => {
  const { w, mint } = setup();
  const id = mint({ kind: "pdf-page", page: 1 });
  const r = w.content.contentRead({ id, viewer: V("bo"), extras: ["id", "viewer", "store"] });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
});

test("R19: the answer carries the row, its label, says, the transcription axis, the attestations that bear on it, the document's capture axis and no connection", () => {
  const { w, a, mint } = setup();
  const id = mint({ kind: "pdf-page", page: 1 });
  w.content.attestText({ note: "compared with the page", captureSha: a.sha, viewer: V("bo"), member: V("cy"), extent: { kind: "page", page: 1 }, at: "2026-09-02T00:00:00Z" });
  w.content.attestText({ note: "compared with the page", captureSha: a.sha, viewer: V("bo"), member: V("di"), extent: { kind: "page", page: 2 }, at: "2026-09-03T00:00:00Z" });
  const r = w.content.contentRead({ id, viewer: V("bo"), extras: ["id", "viewer"] });
  assert.equal(r.ok, true);
  if (!("says" in r)) assert.fail(`expected a row, got ${JSON.stringify(r)}`);
  for (const k of ["content_id", "capture_sha", "bundle_id", "extent_kind", "extent", "ref", "chain", "derivation_cap",
                   "page_count", "minted_by", "at", "stale", "cited_as", "mint", "says", "transcription", "attestations",
                   "capture", "connection"]) assert.ok(k in r, k);
  assert.equal(r.says, "page 2, as this record holds it");
  assert.deepEqual(r.attestations.covering.map((/** @type {{attestor: unknown}} */ x) => x.attestor), [V("cy")], "only the attestation over this page covers it");
  assert.deepEqual(r.attestations.all.map((/** @type {{attestor: unknown}} */ x) => x.attestor), [V("cy"), V("di")]);
  assert.equal(r.attestations.count, 2);
  assert.ok(r.attestations.why);
  assert.equal(r.transcription.determinant, "attestation");
  assert.equal(r.capture.grain, "document");
  assert.deepEqual([r.connection.determined, r.connection.undetermined_because], [false, "NO_SUBJECT_IN_THIS_READ"]);
});

test("R20: standings answers at most 200 ids in one set-based read, each without a connection axis", () => {
  const { w, mint } = setup();
  const ids = [mint({ kind: "pdf-page", page: 0 }), mint({ kind: "pdf-page", page: 1 }), mint({ kind: "document" })];
  const s = w.content.standings([...ids, ids[0], "nope", null]);
  assert.deepEqual(Object.keys(s).sort(), [...ids].sort());
  for (const id of ids) {
    const st = s[id];
    if (!st) assert.fail(`expected ${id} among the standings`);
    assert.equal("connection" in st, false);
  }
  assert.equal(CONTENT_EARNED_MAX, 200);
  const many = Array.from({ length: 250 }, (_, i) => `x${i}`);
  /** @type {number | null} */
  let asked = null;
  const sql = w.content.sql;
  w.content.sql = { exec: (q, ...a) => {
    if (/FROM content WHERE content_id IN/.test(q)) {
      /** @type {unknown} */
      const read = typeof a[0] === "string" ? JSON.parse(a[0]) : null;
      asked = isList(read) ? read.length : null;
    }
    return sql.exec(q, ...a);
  } };
  w.content.standings(many);
  w.content.sql = sql;
  assert.equal(asked, 200, "the 201st id is never read");
});

test("R21: the transcription axis: not applicable for bytes, undetermined for an unevaluable kind, else gradeCeiling over the right attestations", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]);
  w.read(a.sha, { chain: OCR, pageCount: 3,
                  containerExtent: { container: "docx", levels: ["paragraphs", "tables", "images"], paragraphs: 9, tables: [], images: [{ part: "e".repeat(64) }] } });
  /** @param {Extent} e @param {string} [by] */
  const m = (e, by = V("bo")) => idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: e, mintedBy: by }));
  const bytes = m({ kind: "image", part: "e".repeat(64) });
  const para = m({ kind: "doc-para", para: 2 });
  const page = m({ kind: "pdf-page", page: 1 });
  const doc = m({ kind: "document" });
  const s = w.content.standings([bytes, para, page, doc]);
  const sBytes = s[bytes], sPara = s[para], sPage = s[page];
  if (!sBytes || !sPara || !sPage) assert.fail(`expected every row among the standings, got ${JSON.stringify(s)}`);
  const tb = sBytes.transcription;
  if (!("applies" in tb)) assert.fail(`expected the bytes row's axis to say it does not apply, got ${JSON.stringify(tb)}`);
  assert.deepEqual([tb.applies, tb.ceiling], [false, null]);
  assert.equal(sPara.transcription.ceiling, null);
  assert.match(sPara.transcription.why, /cannot yet be evaluated/);
  assert.deepEqual([sPage.transcription.ceiling, sPage.transcription.determinant], ["C", "derivation"]);
  /* a page attestation raises the page and not the whole document */
  w.content.attestText({ note: "compared with the page", captureSha: a.sha, viewer: V("bo"), member: V("cy"), extent: { kind: "page", page: 1 } });
  const s2 = w.content.standings([page, doc]);
  assert.equal(s2[page]?.transcription.determinant, "attestation");
  assert.equal(s2[doc]?.transcription.determinant, "derivation");
  /* the capture's attestations never raise a typing, and the typist's own never counts */
  const typing = w.content.transcribe({ bundleId: DOC, extent: { kind: "pdf-page", page: 1 }, text: "words", transcriber: V("ty"), viewer: V("ty") });
  if (!("content_id" in typing) || typeof typing.content_id !== "string") assert.fail(`expected a typing, got ${JSON.stringify(typing)}`);
  const t = typing.content_id;
  assert.equal(w.content.standings([t])[t]?.transcription.ceiling, null);
  w.st.sql.exec(`INSERT INTO transcription_attestations (content_id,bundle_id,attestor,at) VALUES (?,?,?,?)`, t, DOC, V("ty"), "2026-09-01T00:00:00Z");
  assert.equal(w.content.standings([t])[t]?.transcription.ceiling, null, "the typist's own raises nothing");
  w.content.transcriptionAttest({ note: "compared with the page", contentId: t, attestor: V("zo"), viewer: V("zo") });
  assert.equal(w.content.standings([t])[t]?.transcription.determinant, "attestation");
  /* ... and a typing's attestations never raise the capture's text */
  assert.equal(w.content.standings([doc])[doc]?.transcription.determinant, "derivation");
  /* an attestation made against another chain does not raise a row */
  w.read(a.sha, { chain: LAYER, pageCount: 3 });
  w.content.attestText({ note: "compared with the page", captureSha: a.sha, viewer: V("bo"), member: V("xx"), extent: { kind: "document" } });
  assert.equal(w.content.standings([doc])[doc]?.transcription.determinant, "derivation");
});

test("R22: a replaced chain marks every other-chain row over the capture stale, one way; typings and bytes rows are not; nothing is deleted; a null chain marks nothing", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]);
  w.read(a.sha, { chain: OCR, pageCount: 3,
                  containerExtent: { container: "docx", levels: ["images"], images: [{ part: "e".repeat(64) }] } });
  const r1 = idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") }));
  const r2 = idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "document" }, mintedBy: V("bo") }));
  const img = idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "image", part: "e".repeat(64) }, mintedBy: V("bo") }));
  const typing = w.content.transcribe({ bundleId: DOC, extent: { kind: "document" }, text: "typed", transcriber: V("ty"), viewer: V("ty") });
  if (!("content_id" in typing) || typeof typing.content_id !== "string") assert.fail(`expected a typing, got ${JSON.stringify(typing)}`);
  const t = typing.content_id;
  assert.equal(w.content.markStale(a.sha, null), 0);
  assert.equal(w.content.markStale(a.sha, OCR), 0, "the same chain moves nothing");
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "2", cap: "B", measured_by: "m" }];
  assert.equal(w.content.markStale(a.sha, NEW), 2);
  /** @param {string} id */
  const stale = (id) => present(w.row(`SELECT stale FROM content WHERE content_id=?`, id)).stale;
  assert.deepEqual([stale(r1), stale(r2), stale(img), stale(t)], [1, 1, 0, 0]);
  assert.equal(w.count("content"), 4);
  const row = present(w.content.contentRow(r1));
  assert.deepEqual([row.resolves, row.stale], [true, true]);
  assert.match(row.says, /cited as it stood under an earlier transcription/);
  assert.equal(w.content.markStale(a.sha, OCR), 0, "one way: going back un-stales nothing");
  assert.equal(stale(r1), 1);
});

test("R41: a row a replaced reading marks stale is graded old text against new, and its citers are told only when affected or undetermined", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: OCR, pageCount: 3 });
  /** @param {number} page @param {string} text @returns {StandInUnit} */
  const U = (page, text) => ({ extent: canonicalExtent({ kind: "pdf-page", page }), ref: `page ${page + 1}`, text });
  const r0 = idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") }));
  const r1 = idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 1 }, mintedBy: V("bo") }));
  const r2 = idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 2 }, mintedBy: V("bo") }));
  /** @type {unknown[]} */
  const told = [];
  assert.deepEqual(w.content.onStale("inquiry", (n) => told.push(n)), { ok: true });
  assert.equal(reasonOf(w.content.onStale("inquiry", () => {})), "LISTENER_DECLARED");
  w.ex.units[a.sha] = { units: [U(0, "the budget was cut"), U(1, "the budget was cut by the council today"), U(2, "entirely different")], state: "whole" };
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "2", cap: "B", measured_by: "m" }];
  assert.equal(w.content.markStale(a.sha, NEW, { unitsBefore: { units: [U(0, "the budget was cut"), U(1, "the budget was cut by the council"), U(2, "old words")], state: "whole" } }), 3, "every row goes stale (R22)");
  assert.equal(told.length, 1, "one notice per re-read, never one per row");
  const t0 = toldOf(told[0]);
  assert.deepEqual([t0.capture_sha, t0.staled, t0.graded, t0.ungraded], [a.sha, 3, 3, 0]);
  const by = new Map(t0.rows.map(byId));
  assert.equal(by.has(r0), false, "byte-identical: unaffected, nobody is told");
  const b1 = present(by.get(r1)), b2 = present(by.get(r2));
  assert.deepEqual([b1.grade, b1.affects], ["C", "affected"]);
  assert.deepEqual([b2.grade, b2.affects], ["NOT_FOUND", "affected"]);
  assert.ok(t0.says && b1.stale);
  /* nothing moved: the rows still resolve where they pointed */
  const still = present(w.content.contentRow(r1));
  assert.equal("capture_sha" in still ? still.capture_sha : undefined, a.sha);
  /* without the old text, every stale row is undetermined and told */
  const b = w.cap("b"); w.doc("INFO-2026-0002-b", [b]); w.read(b.sha, { chain: OCR, pageCount: 1 });
  const rb = idOf(w.content.mint({ bundleId: "INFO-2026-0002-b", captureSha: b.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") }));
  told.splice(0);
  w.content.markStale(b.sha, NEW);
  assert.deepEqual(told.map(toldOf).flatMap((n) => n.rows.map((x) => [x.content_id, x.affects])), [[rb, "undetermined"]]);
  /* a re-read whose every stale row is unaffected tells nobody */
  const c = w.cap("c"); w.doc("INFO-2026-0003-c", [c]); w.read(c.sha, { chain: OCR, pageCount: 1 });
  w.content.mint({ bundleId: "INFO-2026-0003-c", captureSha: c.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") });
  w.ex.units[c.sha] = { units: [U(0, "kept")], state: "whole" };
  told.splice(0);
  assert.equal(w.content.markStale(c.sha, NEW, { unitsBefore: { units: [U(0, "kept")], state: "whole" } }), 1);
  assert.equal(told.length, 0);
});

test("R41 (N117): a re-read costs one bounded read and one update however many rows it stales; the rows past the bound are marked, counted and told as ungraded, in one notice", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: OCR, pageCount: STALE_GRADED_MAX + 5 });
  /** @type {string[]} */
  const ids = [];
  for (let p = 0; p < STALE_GRADED_MAX + 3; p++)
    ids.push(idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: p }, mintedBy: V("bo") })));
  /** @type {unknown[]} */
  const told = [];
  w.content.onStale("inquiry", (n) => told.push(n));
  /** @type {string[]} */
  const seen = [];
  const sql = w.content.sql;
  w.content.sql = { exec: (q, ...args) => { if (/\bcontent\b/.test(q) && !/sqlite_master/.test(q)) seen.push(q); return sql.exec(q, ...args); } };
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "2", cap: "B", measured_by: "m" }];
  const n = w.content.markStale(a.sha, NEW);
  w.content.sql = sql;
  assert.equal(n, STALE_GRADED_MAX + 3, "the count is the whole set, not the bound");
  assert.equal(seen.length, 2, "one read, one update");
  assert.match(nth(seen, 0), /^\s*SELECT[\s\S]*LIMIT \?/, "the read is bounded in SQL");
  assert.match(nth(seen, 1), /^UPDATE content SET stale=1/);
  assert.equal(present(w.row(`SELECT count(*) AS c FROM content WHERE stale=1`)).c, STALE_GRADED_MAX + 3, "every row is marked");
  assert.equal(told.length, 1, "one notice for the re-read");
  const t = toldOf(told[0]);
  const sorted = [...ids].sort();
  assert.deepEqual([t.staled, t.graded, t.ungraded, t.ungraded_affects], [STALE_GRADED_MAX + 3, STALE_GRADED_MAX, 3, "undetermined"]);
  assert.equal(t.rows.length, STALE_GRADED_MAX, "no old text held: every graded row is undetermined and told");
  assert.deepEqual(t.rows.map((x) => x.content_id), sorted.slice(0, STALE_GRADED_MAX));
  assert.equal(t.ungraded_after, sorted[STALE_GRADED_MAX - 1]);
  assert.ok(t.ungraded_why);
  /* the rows past ungraded_after are exactly the ungraded ones */
  assert.deepEqual(w.rows(`SELECT content_id FROM content WHERE capture_sha=? AND stale=1 AND content_id>? ORDER BY content_id`,
                          a.sha, t.ungraded_after).map((r) => r.content_id), sorted.slice(STALE_GRADED_MAX));
  /* with no listener the same one read and one update, and nobody told */
  const b = w.cap("b"); w.doc("INFO-2026-0002-b", [b]); w.read(b.sha, { chain: OCR, pageCount: 1 });
  w.content.mint({ bundleId: "INFO-2026-0002-b", captureSha: b.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") });
  w.content.staleListeners.splice(0);
  told.splice(0);
  assert.equal(w.content.markStale(b.sha, NEW), 1);
  assert.equal(told.length, 0);
});

test("R37: every act and read naming a document or row answers one the viewer may not see exactly as an absent one", () => {
  const { w, mint } = setup();
  const id = mint({ kind: "pdf-page", page: 1 });
  const t = w.content.transcribe({ bundleId: DOC, extent: { kind: "document" }, text: "x", transcriber: V("ty"), viewer: V("ty") });
  if (!("content_id" in t) || typeof t.content_id !== "string") assert.fail(`expected a typing, got ${JSON.stringify(t)}`);
  /** @param {(x: string) => object} f @param {string} hid @param {string} abs */
  const same = (f, hid, abs) => {
    const h = { ...f(hid) }, a = { ...f(abs) };
    /** @param {unknown} o @param {string} v @returns {unknown} */
    const mask = (o, v) => JSON.parse(JSON.stringify(o).replaceAll(v, "X").replaceAll(v.slice(0, 16), "X"));
    assert.deepEqual(mask(h, hid), mask(a, abs));
  };
  same((x) => w.content.contentRead({ id: x, viewer: x === id ? "nobody" : V("bo") }), id, "f".repeat(64));
  same((x) => w.content.contentMint({ bundleId: x, mintedBy: V("bo"), viewer: x === DOC ? "nobody" : V("bo") }), DOC, "INFO-2026-0404-x");
  same((x) => w.content.transcribe({ bundleId: x, extent: { kind: "document" }, text: "x", transcriber: V("bo"), viewer: x === DOC ? "nobody" : V("bo") }), DOC, "INFO-2026-0404-x");
  same((x) => w.content.transcriptionRead({ id: x, viewer: x === t.content_id ? "nobody" : V("bo") }), t.content_id, "e".repeat(64));
  same((x) => w.content.transcriptionAttest({ note: "compared with the page", contentId: x, attestor: V("zo"), viewer: x === t.content_id ? "nobody" : V("zo") }), t.content_id, "e".repeat(64));
  same((x) => w.content.passageNotice({ contentId: x, viewer: x === id ? "nobody" : V("bo") }), id, "d".repeat(64));
  assert.equal(w.content.sees(DOC, V("bo")), true);
  assert.equal(w.content.sees(DOC, null), false, "no stamp sees nothing");
});

test("R41: through extraction's reading notice, the units before the write (its R24 unitsBefore) are graded against the units it left", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: OCR, pageCount: 2 });
  /** @param {number} page @param {string} text @returns {StandInUnit} */
  const U = (page, text) => ({ extent: { kind: "pdf-page", page, rect: null }, ref: `page ${page + 1}`, text });
  const same = idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") }));
  const moved = idOf(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 1 }, mintedBy: V("bo") }));
  /** @type {unknown[]} */
  const told = [];
  w.content.onStale("inquiry", (n) => told.push(n));
  const listener = w.ex.listeners.find((l) => l.module === "content");
  assert.ok(listener, "content registers its stale mark with extraction");
  /* the write has happened: the index holds the new units; the payload carries the old ones, extents parsed as R36 answers them */
  w.ex.units[a.sha] = { units: [U(0, "unchanged words"), U(1, "rewritten entirely")].map((u) => ({ ...u, extent: canonicalExtent(u.extent) })), state: "whole" };
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "9", cap: "B", measured_by: "m" }];
  const out = listener.fn({ bundleId: DOC, captureSha: a.sha, reading: {}, chainBefore: OCR, chainAfter: NEW,
                            unitsBefore: { units: [U(0, "unchanged words"), U(1, "the original sentence here")], state: "whole" }, indexed: null, author: V("bo") });
  assert.deepEqual(out, { staled: 2 });
  assert.equal(told.length, 1);
  const t0 = toldOf(told[0]);
  assert.deepEqual(t0.rows.map((n) => [n.content_id, n.grade, n.affects]), [[moved, "NOT_FOUND", "affected"]], "the unchanged page is A: nobody is told");
  assert.equal(t0.rows.some((n) => n.content_id === same), false);
});

test("R41 (N202): onStale's refusals are membership's listenerRefusal's (its R81), and the listeners run once per re-read in the modules' total order (its R83), an unknown module last", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: OCR, pageCount: 1 });
  w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") });
  /** @type {Array<[string, number]>} */
  const calls = [];
  /** @param {string} m @returns {(n: unknown) => number} */
  const fn = (m) => (n) => calls.push([m, toldOf(n).staled]);
  /** @type {Array<[unknown, unknown]>} */
  const malformed = [["", fn("")], [null, fn("x")], ["inquiry", "not a function"], ["inquiry", null]];
  for (const [module, f] of malformed)
    assert.deepEqual(w.content.onStale(module, f), listenerRefusal([], module, f), "LISTENER_MALFORMED, as R81 mints it");
  const unfit = w.content.onStale("inquiry", null);
  assert.equal("code" in unfit ? unfit.code : undefined, "LISTENER_MALFORMED");
  const order = ["zz-unknown", "reevaluation", "inquiry", "aa-unknown", "entities"];
  for (const m of order) assert.deepEqual(w.content.onStale(m, fn(m)), { ok: true });
  const again = fn("inquiry");
  assert.deepEqual(w.content.onStale("inquiry", again), listenerRefusal([{ module: "inquiry" }], "inquiry", again));
  const twice = w.content.onStale("inquiry", again), thrice = w.content.onStale("inquiry", again);
  assert.deepEqual(["code" in twice ? twice.code : undefined, "module" in thrice ? thrice.module : undefined], ["LISTENER_DECLARED", "inquiry"]);
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "2", cap: "B", measured_by: "m" }];
  assert.equal(w.content.markStale(a.sha, NEW), 1);
  const known = order.filter((m) => MODULE_ORDER.includes(m)).sort((x, y) => MODULE_ORDER.indexOf(x) - MODULE_ORDER.indexOf(y));
  assert.deepEqual(calls.map((c) => c[0]), [...known, "zz-unknown", "aa-unknown"], "total order, unknown modules last in registration order");
  assert.deepEqual(calls.map((c) => c[1]), order.map(() => 1), "each called once, with the re-read's notice");
});
