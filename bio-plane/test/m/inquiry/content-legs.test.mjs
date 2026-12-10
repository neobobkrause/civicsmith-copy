/* inquiry's share of the content suites (T18): a leg's part and the capture it rests on, at the promotion and at the
   earned read. Converts inquiry's share of the old suites
     - content-extent-arms.test.mjs: shape refusals relayed as C-2.8 CONTENT_EXTENT_UNREADABLE with their sentences;
       the arms minting through the projection, one address one row; legExtent's per-arm fields; an unbounded address
       minting; op=earnedbasis at content grain for a cell;
     - content-extent.test.mjs: the projection's says/carried/minted; the C-2.8 relay per code with its translation
       (and the store gate's C-45 refusals relayed unchanged); a document leg on an unread and an uncaptured document;
       a re-read carried, never re-minted; narrowing mints anew; the same id after a purge;
     - content-reads.test.mjs: the portion row's NO_CONNECTION with its empty level and sentence; the backfill's
       exactness and its continuation over 51 legs; the two legitimate nulls' sentences;
     - rec220-version-pin.test.mjs: the pinned capture kept after a preferred later one, fresh and re-promoted; the
       author's re-pointing wins; the unpinned leg carried; earnedBasis's version shapes;
     - transcribe.test.mjs: a whole-document attestation of a chainless capture does not raise a typing through a leg.
   Driven through the real promotion (the fixture's `world()`), content's own writers where a fact must exist.
   The earned registry's own tests (R13–R17 here before T33) moved with those requirements to `leg-earning`'s suite
   (K617, K1505); what stays is this module's own share. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, inquiryMd, infoMd, provDoc, sha, V, present, listIn, answered } from "./fixture.mjs";
import { CONTENT_EXTENT_CHECKS, contentIdFor } from "../../../src/content/index.mjs";
import { EARNED_CAPTURE_CEILING } from "../../../src/record-grammar/index.mjs";
import { LEG_BACKFILL_MAX } from "../../../src/inquiry/index.mjs";
/** @import { Promoted } from "./fixture.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { Chain } from "../../../src/textchain.mjs" */
/** The parts of the fixture's world these helpers use. @typedef {{record: RecordCore, promotion: {promote: (pkg: unknown) => PromoteAnswer}, content: Content}} World */
/** A leg as these tests write it: its target, role, and its own fields as front-matter scalars. @typedef {{target: string, role?: string, f?: {[field: string]: string | number | null}}} TestLeg */
/** A capture a revision holds: its path, its text, and the chain of its reading (absent: no reading). @typedef {{path: string, text: string, chain?: unknown}} HeldCapture */
/** One entry of a list an answer holds (a leg), read member by member. @typedef {{readonly [member: string]: unknown}} Entry */
/** A leg's version as the test reads it: its state, and its other members one by one. @typedef {{readonly state: string, readonly [member: string]: unknown}} VersionRead */
/** A value the test reads as text: a string, or the test fails here. @param {unknown} v @returns {string} */
const str = (v) => { if (typeof v !== "string") assert.fail(`not a string: ${typeof v}`); return v; };
/** The first leg content a promotion's answer reports. @param {Promoted} r */
const firstContent = (r) => present(present(r.content, "0")[0], "content_id");

/* ------------------------------------------------------------------------------------------------ helpers */

/** A leg's own fields as frontmatter scalars (the restricted grammar holds no nested object in an array element). */
/** @param {TestLeg[]} legs */
const legLines = (legs) => ["basis:", ...legs.flatMap((l) => [`  - target: ${l.target}`, `    role: ${l.role || "supports"}`,
  ...Object.entries(l.f || {}).map(([k, v]) => `    ${k}: ${v}`)])];
/** An inquiry whose legs carry extent / capture / content-id fields, each target cited. */
/** @param {string} id @param {TestLeg[]} legs @param {{subject?: string | null}} [options] */
const md = (id, legs, { subject = null } = {}) => inquiryMd(id, { subject,
  refs: [...new Set(legs.map((l) => l.target))].map((t) => ({ target: t })), extra: legs.length ? legLines(legs) : [] });
/** @param {string | undefined} s */
const q = (s) => `"${s}"`;
/** @param {Promoted} r */
const codes = (r) => (r.findings || []).map((f) => f.check).sort();
/** @param {Promoted} r */
const codeNames = (r) => [...new Set((r.findings || []).map((f) => f.code).filter(Boolean))].sort();
/** @param {Promoted} r */
const detail = (r) => (r.findings || []).map((f) => f.detail).join(" || ");

/** A scoped chain: a document whose pages each name themselves, which is what gives the capture a page set. */
/** @param {number[]} pages @param {string} [cap] @returns {Chain} */
const scoped = (pages, cap = "C") => [
  { step: /** @type {const} */ ("pixels"), extent: { kind: "pages", pages } },
  { step: /** @type {const} */ ("ocr"), engine: "tesseract", version: "5.3.4", cap, confidence: { basis: "none" }, extent: { kind: "pages", pages } }];
const LAYER = [{ step: "layer" }];

/** A revision of an information bundle over its head: `caps` [{path, text, chain?}] are every capture it holds
 *  (their bytes carried), `register` the new ones this revision registers. */
let revs = 0;
/** @param {World} w @param {string} id @param {HeldCapture[]} caps @param {string[]} [register] */
function redoc(w, id, caps, register = []) {
  const all = caps.map((c) => ({ ...c, sha: sha(c.text) }));
  /** @param {HeldCapture} c */
  const reading = (c) => (c.chain === undefined ? null
    : { content_type: "meeting_calendar", reader_version: 1, found: false, at: "2026-09-27T00:00:00Z", entities: [], facts: {},
        ...(c.chain === null ? {} : { text_source: c.chain }) });
  const files = [{ path: "bundle.md", text: infoMd(id) }, ...all.map((c) => ({ path: c.path, text: c.text })),
    { path: "data/provenance.json", text: JSON.stringify({ documents: all.map((c) =>
        (reading(c) ? { ...provDoc(c), reading: reading(c) } : provDoc(c))) }, null, 2) }];
  const r = w.promotion.promote({ bundleId: id, base: present(w.record.head(id), "bundleSha").bundleSha, snapKey: `re-${id}-${++revs}`,
    author: "member:alice", files, meta: { object_type: "information" },
    register: all.filter((c) => register.includes(c.path))
      .map((c) => ({ sha256: c.sha, path: c.path, encoding: "utf8", bytes: Buffer.byteLength(c.text) })) });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
  return all.map((c) => c.sha);
}
/** An information bundle this record holds no capture of: its document alone, through the promotion. */
/** @param {World} w @param {string} id */
function uncaptured(w, id) {
  const r = w.promotion.promote({ bundleId: id, base: null, snapKey: `bare-${id}`, author: "member:alice",
    files: [{ path: "bundle.md", text: infoMd(id) }], meta: { object_type: "information" } });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
}
/** @param {World} w @param {unknown} cid */
const capOf = (w, cid) => w.content.contentRow(cid)?.capture_sha ?? null;
/** @param {{legs?: Entry[]}} r @param {number} ord */
const legOf = (r, ord) => (r.legs || []).find((l) => l.ord === ord) || null;

const BOOK = "INFO-2026-0001-book", TEXT = "INFO-2026-0002-text", DECK = "INFO-2026-0003-deck";
const PAGED = "INFO-2026-0004-paged", BARE = "INFO-2026-0005-bare", NOCAP = "INFO-2026-0006-nocap";

/* ------------------------------------------------------------------------------------------------ R11 */

test("R11 R5 check: a shape the record cannot read is BASIS_REFUSED at C-2.8 with the content family's code, its translation and the sentence saying why; nothing minted", () => {
  const w = world(); w.doc(BOOK, ["book"], { chain: LAYER }); w.doc(TEXT, ["text"], { chain: LAYER });
  w.doc(DECK, ["deck"], { chain: LAYER }); w.doc(PAGED, ["paged"], { chain: scoped([0, 1, 2]) });
  /** @param {string} id @param {string} target @param {{[field: string]: string | number}} f */
  const refuse = (id, target, f) => w.promote(id, md(id, [{ target, f }]));
  /** @type {[string, string, {[field: string]: string | number}, "CONTENT_EXTENT_UNREADABLE" | "CONTENT_EXTENT_NO_PRODUCER", RegExp | null][]} each case: its label, target, fields, code and sentence */
  const cases = [
    ["no sheet", BOOK, { extent_kind: "sheet-cell", extent_cell: q("B14") }, "CONTENT_EXTENT_UNREADABLE", /names which sheet, as the workbook spells it/],
    ["not A1", BOOK, { extent_kind: "sheet-cell", extent_sheet: q("Sheet1"), extent_cell: q("14B") }, "CONTENT_EXTENT_UNREADABLE", /A1 notation/],
    ["paragraph not an integer", TEXT, { extent_kind: "doc-para", extent_para: "two" }, "CONTENT_EXTENT_UNREADABLE", /0-based integer/],
    ["no paragraph", TEXT, { extent_kind: "doc-para" }, "CONTENT_EXTENT_UNREADABLE", null],
    ["slide 0 (1-based)", DECK, { extent_kind: "slide-shape", extent_slide: 0 }, "CONTENT_EXTENT_UNREADABLE", /1-based integer/],
    ["a shape with no slide", DECK, { extent_kind: "slide-shape", extent_shape: 2 }, "CONTENT_EXTENT_UNREADABLE", null],
    ["dom, no producer", PAGED, { extent_kind: "dom" }, "CONTENT_EXTENT_NO_PRODUCER", null],
    ["an unknown kind", PAGED, { extent_kind: "paragraph-ish" }, "CONTENT_EXTENT_UNREADABLE", null],
    ["a page naming no page", PAGED, { extent_kind: "pdf-page" }, "CONTENT_EXTENT_UNREADABLE", null],
  ];
  let i = 0;
  for (const [label, target, f, code, sentence] of cases) {
    const id = `INQ-2026-01${String(++i).padStart(2, "0")}-r`;
    const r = refuse(id, target, f);
    assert.equal(r.ok, false, label); assert.equal(r.reason, "BASIS_REFUSED", label);
    assert.deepEqual(codes(r), ["C-2.8"], `${label}: the leg grammar's rule`);
    assert.deepEqual(codeNames(r), [code], `${label}: the content family's name`);
    assert.equal(present(present(r.findings, "0")[0], "translation").translation, CONTENT_EXTENT_CHECKS[code].translation, `${label}: its translation travels`);
    if (sentence) assert.match(detail(r), sentence, label);
    assert.equal(w.record.head(id), null, `${label}: nothing written`);
  }
  /* the cell with no sheet is refused for naming no sheet, never as an unlanded kind (the arm landed) */
  assert.doesNotMatch(detail(refuse("INQ-2026-0199-r", BOOK, { extent_kind: "sheet-cell", extent_cell: q("B7") })),
    /named in the grammar and this plane cannot yet/);
  assert.equal(w.count("content"), 0, "no refused promotion minted anything");
  /* negative control: the same arms well-formed are admitted */
  assert.equal(refuse("INQ-2026-0198-ok", BOOK, { extent_kind: "sheet-cell", extent_sheet: q("Sheet1"), extent_cell: q("B14") }).ok, true);
  assert.equal(refuse("INQ-2026-0197-ok", DECK, { extent_kind: "slide-shape", extent_slide: 1 }).ok, true);
});

test("R11 check: content's own refusals are relayed at their C-45 number (outside the page set, no chain, no capture at all), naming the extent", () => {
  const w = world(); w.doc(PAGED, ["paged"], { chain: scoped([0, 1, 2]) }); w.doc(BARE, ["bare"], { chain: null });
  w.doc(BOOK, ["book"], { chain: null });
  /** @param {string} id @param {string} target @param {{[field: string]: string | number}} f */
  const r = (id, target, f) => w.promote(id, md(id, [{ target, f }]));
  const oob = r("INQ-2026-0201-r", PAGED, { extent_kind: "pdf-page", extent_page: 9 });
  assert.deepEqual([oob.ok, oob.reason, codes(oob)], [false, "BASIS_REFUSED", ["C-45.1"]]);
  assert.match(detail(oob), /3 page\(s\) \(0-2\).*page 9/);
  const noChain = r("INQ-2026-0202-r", BARE, { extent_kind: "pdf-page", extent_page: 0 });
  assert.deepEqual([noChain.ok, codes(noChain)], [false, ["C-45.2"]]);
  const cellNoChain = r("INQ-2026-0203-r", BOOK, { extent_kind: "sheet-cell", extent_sheet: q("Sheet1"), extent_cell: q("B14") });
  assert.deepEqual([cellNoChain.ok, codes(cellNoChain)], [false, ["C-45.2"]], "not relayed at C-2.8");
  assert.match(detail(cellNoChain), /Sheet1!B14/);
  /* negative control: page 2 of the same set is in range */
  assert.equal(r("INQ-2026-0204-ok", PAGED, { extent_kind: "pdf-page", extent_page: 2 }).ok, true);
});

/* ------------------------------------------------------------------------------------------------ R12 */

test("R12 projection: a document leg and a page leg each mint their row, with what it says; a second citer of one passage finds it; nothing minted twice", () => {
  const w = world(); const [capP] = w.doc(PAGED, ["paged"], { chain: scoped([0, 1, 2]) });
  const whole = w.promote("INQ-2026-0301-w", md("INQ-2026-0301-w", [{ target: PAGED }]));
  assert.equal(whole.ok, true, JSON.stringify(whole).slice(0, 400));
  const wholeContent = present(whole.content, "length"), d = present(wholeContent[0], "extent_kind");
  assert.deepEqual([wholeContent.length, d.extent_kind, d.minted, d.carried, d.stale], [1, "document", true, false, false]);
  assert.equal(d.says, "the whole document, as this record holds it");
  assert.match(d.content_id, /^[0-9a-f]{64}$/);
  assert.equal(d.content_id, contentIdFor(capP, { kind: "document" }, scoped([0, 1, 2])));
  const page = w.promote("INQ-2026-0302-p", md("INQ-2026-0302-p", [{ target: PAGED,
    f: { extent_kind: "pdf-page", extent_page: 1, extent_rect: "[10, 20, 100, 200]" } }]));
  const p = present(present(page.content, "0")[0], "extent_kind");
  assert.deepEqual([p.extent_kind, p.content_id !== d.content_id, p.minted], ["pdf-page", true, true]);
  assert.equal(p.says, "page 2, a region of it, as this record holds it", "a page counted from one for a reader");
  const again = w.promote("INQ-2026-0303-p", md("INQ-2026-0303-p", [{ target: PAGED,
    f: { extent_kind: "pdf-page", extent_page: 1, extent_rect: "[10, 20, 100, 200]", extent_ref: q("page 2, the table") } }]));
  const againContent = firstContent(again);
  assert.deepEqual([againContent.content_id, againContent.minted, againContent.carried], [p.content_id, false, false],
    "a second citer finds the row; the member's words are not in the address");
  assert.equal(w.count("content"), 2);
});

test("R12 R5 projection: each landed office arm mints through the promotion; one address one row, two addresses two; legExtent reads each arm's own fields", () => {
  const w = world(); w.doc(BOOK, ["book"], { chain: LAYER }); w.doc(TEXT, ["text"], { chain: LAYER }); w.doc(DECK, ["deck"], { chain: LAYER });
  let n = 0;
  /** @param {string} target @param {{[field: string]: string | number}} f */
  const cite = (target, f) => { const id = `INQ-2026-04${String(++n).padStart(2, "0")}-c`;
    const r = w.promote(id, md(id, [{ target, f }])); assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400)); return firstContent(r); };
  const cell = cite(BOOK, { extent_kind: "sheet-cell", extent_sheet: q("Sheet1"), extent_cell: q("B14") });
  assert.deepEqual([cell.extent_kind, cell.minted, cell.stale], ["sheet-cell", true, false]);
  const para = cite(TEXT, { extent_kind: "doc-para", extent_para: 11 });
  assert.deepEqual([para.extent_kind, para.minted], ["doc-para", true]);
  const shape = cite(DECK, { extent_kind: "slide-shape", extent_slide: 7, extent_shape: 3 });
  assert.deepEqual([shape.extent_kind, shape.minted], ["slide-shape", true]);
  assert.equal(w.count("content"), 3);
  /** @param {{content_id: string, minted: boolean}} r @param {{content_id: string}} row @param {string} label */
  const same = (r, row, label) => assert.deepEqual([r.content_id === row.content_id, r.minted], [true, false], label);
  /** @param {{content_id: string, minted: boolean}} r @param {{content_id: string}} row @param {string} label */
  const other = (r, row, label) => assert.deepEqual([r.content_id !== row.content_id, r.minted], [true, true], label);
  same(cite(BOOK, { extent_kind: "sheet-cell", extent_sheet: q("Sheet1"), extent_cell: q("B14") }), cell, "one cell, one row");
  same(cite(BOOK, { extent_kind: "sheet-cell", extent_sheet: q("Sheet1"), extent_cell: q("$B$14") }), cell, "$B$14 is B14");
  same(cite(BOOK, { extent_kind: "sheet-cell", extent_sheet: q("Sheet1"), extent_cell: q("b14") }), cell, "b14 is B14");
  other(cite(BOOK, { extent_kind: "sheet-cell", extent_sheet: q("Sheet1"), extent_cell: q("C14") }), cell, "another cell");
  other(cite(BOOK, { extent_kind: "sheet-cell", extent_sheet: q("Sheet2"), extent_cell: q("B14") }), cell, "the sheet is in the address");
  other(cite(TEXT, { extent_kind: "doc-para", extent_para: 12 }), para, "another paragraph");
  other(cite(TEXT, { extent_kind: "doc-para", extent_para: 11, extent_run: 2 }), para, "a run narrows the address");
  other(cite(DECK, { extent_kind: "slide-shape", extent_slide: 7, extent_shape: 4 }), shape, "another shape");
  other(cite(DECK, { extent_kind: "slide-shape", extent_slide: 7 }), shape, "a whole slide is not shape 0");
  /* legExtent: each arm's own fields and no others — a stray field is not in the address */
  same(cite(TEXT, { extent_kind: "doc-para", extent_para: 11, extent_cell: q("B1") }), para, "a stray extent_cell under doc-para");
  same(cite(BOOK, { extent_kind: "sheet-cell", extent_sheet: q("Sheet1"), extent_cell: q("B14"), extent_para: 9 }), cell,
       "a stray extent_para under sheet-cell");
  assert.deepEqual(present(w.content.contentRow(cell.content_id), "extent").extent, { cell: "B14", kind: "sheet-cell", sheet: "Sheet1" });
  assert.deepEqual(present(w.content.contentRow(para.content_id), "extent").extent, { kind: "doc-para", para: 11, run: null });
  /* with no container extent held, an impossible but well-formed address mints: undetermined, never refused */
  const wild = cite(BOOK, { extent_kind: "sheet-cell", extent_sheet: q("NoSuchSheet"), extent_cell: q("ZZ9999999") });
  assert.deepEqual([wild.extent_kind, wild.minted], ["sheet-cell", true]);
  const wildP = cite(TEXT, { extent_kind: "doc-para", extent_para: 9999999 });
  assert.deepEqual([wildP.extent_kind, wildP.minted], ["doc-para", true]);
  assert.equal(present(w.content.contentRow(wild.content_id), "page_count").page_count, null);
});

test("R12 R5 projection: a leg naming no extent, or an empty extent_kind, is the whole document — one row", () => {
  const w = world(); w.doc(PAGED, ["paged"], { chain: scoped([0, 1, 2]) });
  const a = w.promote("INQ-2026-0501-a", md("INQ-2026-0501-a", [{ target: PAGED }]));
  const b = w.promote("INQ-2026-0502-b", md("INQ-2026-0502-b", [{ target: PAGED, f: { extent_kind: q("") } }]));
  const c = w.promote("INQ-2026-0503-c", md("INQ-2026-0503-c", [{ target: PAGED, f: { extent_kind: "document", extent_page: 4, extent_ref: q("x") } }]));
  for (const r of [a, b, c]) assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual([firstContent(b).extent_kind, firstContent(b).content_id], ["document", firstContent(a).content_id]);
  assert.equal(firstContent(c).content_id, firstContent(a).content_id, "a document's address carries no stray field");
});

test("R12 projection: a document leg on an unread capture mints; on a document with no capture it is legal and mints nothing; a PART of it is refused", () => {
  const w = world(); const [capB] = w.doc(BARE, ["bare"], { chain: null });
  uncaptured(w, NOCAP);
  const bare = w.promote("INQ-2026-0601-b", md("INQ-2026-0601-b", [{ target: BARE }]));
  assert.deepEqual([bare.ok, firstContent(bare).extent_kind, firstContent(bare).minted], [true, "document", true]);
  assert.equal(capOf(w, firstContent(bare).content_id), capB);
  const none = w.promote("INQ-2026-0602-n", md("INQ-2026-0602-n", [{ target: NOCAP }]));
  assert.deepEqual([none.ok, none.content], [true, undefined], "legal, and no row invented");
  assert.equal(present(w.row(`SELECT content_id FROM inquiry_basis WHERE bundle_id=?`, "INQ-2026-0602-n"), "content_id").content_id, null);
  const part = w.promote("INQ-2026-0603-p", md("INQ-2026-0603-p", [{ target: NOCAP, f: { extent_kind: "pdf-page", extent_page: 0 } }]));
  assert.deepEqual([part.ok, codes(part)], [false, ["C-45.2"]]);
});

test("R12 projection: a re-read stales the row and the re-promoted leg CARRIES it, saying so (never re-minted); narrowing is the act that mints anew", () => {
  const w = world(); w.doc(PAGED, ["paged"], { chain: scoped([0, 1, 2]) });
  const legs = [{ target: PAGED, f: { extent_kind: "pdf-page", extent_page: 1, extent_rect: "[10, 20, 100, 200]" } }];
  const first = firstContent(w.promote("INQ-2026-0701-p", md("INQ-2026-0701-p", legs)));
  const whole = firstContent(w.promote("INQ-2026-0702-w", md("INQ-2026-0702-w", [{ target: PAGED }])));
  const before = w.count("content");
  redoc(w, PAGED, [{ path: "snapshots/c0.txt", text: "paged", chain: scoped([0, 1, 2], "B") }]);
  assert.equal(w.count("content"), before, "nothing deleted");
  assert.equal(present(w.content.contentRow(first.content_id), "stale").stale, true, "the row minted against the old chain is stale");
  const again = w.promote("INQ-2026-0701-p", md("INQ-2026-0701-p", legs));
  const a = present(present(again.content, "0")[0], "content_id");
  assert.deepEqual([a.content_id, a.carried, a.minted, a.stale], [first.content_id, true, false, true]);
  assert.match(String(a.says), /re-read and the text may have changed/);
  assert.equal(w.count("content"), before, "re-projecting minted no row");
  /* narrowing from the whole document to a page mints anew and does not carry; the old row stays */
  const narrow = w.promote("INQ-2026-0702-w", md("INQ-2026-0702-w", [{ target: PAGED,
    f: { extent_kind: "pdf-page", extent_page: 2, extent_ref: q("page 3, the table") } }]));
  const nr = present(present(narrow.content, "0")[0], "extent_kind");
  assert.deepEqual([nr.extent_kind, nr.carried, nr.content_id !== whole.content_id], ["pdf-page", false, true]);
  assert.ok(w.content.contentRow(whole.content_id), "the old document row is not deleted");
  assert.ok(w.count("content") > before);
});

test("R12 projection: after a purge the same leg over the same capture and chain mints the same id — a hash, not an allocator", () => {
  const w = world(); const [cap] = w.doc(PAGED, ["paged"], { chain: scoped([0, 1, 2]) });
  const id0 = firstContent(w.inquiry("INQ-2026-0801-a", { legs: [{ target: PAGED }] })).content_id;
  w.record.purge({ bundleId: "INQ-2026-0801-a" }); w.record.purge({ bundleId: PAGED });
  assert.equal(w.content.contentRow(id0), null, "the row went with its document");
  w.doc(PAGED, ["paged"], { chain: scoped([0, 1, 2]) });
  const reborn = w.inquiry("INQ-2026-0802-b", { legs: [{ target: PAGED }] });
  assert.deepEqual([firstContent(reborn).content_id, firstContent(reborn).minted], [id0, true]);
  assert.equal(id0, contentIdFor(cap, { kind: "document" }, scoped([0, 1, 2])));
});

/* ------------------------------------------------------------------------------------------------ R12 R15: REC-220's pin */

test("R12 a pinned leg keeps capture A after a preferred later B, fresh and re-promoted; the author's re-pointing to B wins; the unpinned leg is carried at A and reads undetermined", () => {
  const w = world();
  const DOC = "INFO-2026-0901-doc", OTHER = "INFO-2026-0902-other";
  const [A] = w.doc(DOC, ["capture A"]); const [O] = w.doc(OTHER, ["capture O"]);
  /** @param {string | undefined} cap @returns {{[field: string]: string}} */
  const pin = (cap) => ({ extent_capture: q(cap) });
  const Q1 = "INQ-2026-0901-pinned", Q2 = "INQ-2026-0902-unpinned", Q3 = "INQ-2026-0903-question";
  const Q4 = "INQ-2026-0904-fresh", Q5 = "INQ-2026-0905-copy";
  assert.equal(w.promote(Q1, md(Q1, [{ target: DOC, f: pin(A) }])).ok, true);
  w.inquiry(Q2, { legs: [{ target: DOC }] });
  /** @param {string} id */
  const eb = (id) => w.k.earnedBasis({ id, viewer: "admin" });
  /** @param {string} id @param {string} target
   *  @returns {{ cid: string | null, capture: unknown, version: VersionRead | null, null_case: string | null }} */
  const legAt = (id, target) => { const l = present(answered(eb(id)).legs.find((/** @type {Entry} */ x) => x.target === target), "content_id");
    return { cid: l.content_id ?? null, capture: l.content_id ? capOf(w, l.content_id) : null, version: l.version ?? null, null_case: l.null_case ?? null }; };
  const c1 = legAt(Q1, DOC);
  assert.equal(c1.capture, A);
  assert.deepEqual(c1.version, { state: "pinned", by: "extent_capture", capture: A });
  const c2a = legAt(Q2, DOC);
  assert.deepEqual([c2a.capture, c2a.version], [A, { state: "only_capture", capture: A }]);

  /* B: registered later, but first held earlier by this instance's own receipt — the resolver now prefers it */
  const [, B] = redoc(w, DOC, [{ path: "snapshots/c0.txt", text: "capture A" }, { path: "snapshots/b.txt", text: "capture B" }],
                      ["snapshots/b.txt"]);
  w.prov.recordReceipt({ address: "https://example.org/rec220", addressNorm: "example.org/rec220", captureSha: B,
                         retrieved: "2020-01-01T00:00:00Z", via: "direct" });
  w.inquiry(Q4, { legs: [{ target: DOC }] });
  assert.equal(legAt(Q4, DOC).capture, B, "the fixture arms the pin: an unpinned leg projected now rests on B");

  /* the pin in the bytes, with no prior row to carry: Q1's bytes as a new question */
  assert.equal(w.promote(Q5, present(w.text(Q1), "replaceAll").replaceAll(Q1, Q5)).ok, true);
  const c5 = legAt(Q5, DOC);
  assert.deepEqual([c5.capture, c5.cid], [A, c1.cid], "projected fresh after B, the pinned bytes rest on A, the very row");
  /* in place: Q1 re-promoted with a second leg */
  assert.equal(w.promote(Q1, md(Q1, [{ target: DOC, f: pin(A) }, { target: OTHER, f: pin(O) }])).ok, true);
  const c1b = legAt(Q1, DOC);
  assert.deepEqual([c1b.capture, c1b.cid], [A, c1.cid]);
  assert.equal(legAt(Q1, OTHER).capture, O);
  /* the author re-points Q5 to B: the authored capture wins over the carried row */
  assert.equal(w.promote(Q5, present(w.text(Q5), "replace").replace(`extent_capture: "${A}"`, `extent_capture: "${B}"`)).ok, true);
  assert.equal(legAt(Q5, DOC).capture, B);
  /* the unpinned leg re-promoted in place keeps A, by the projection's carry-forward, not by its bytes */
  assert.equal(w.promote(Q2, present(w.text(Q2), "text")).ok, true);
  const c2b = legAt(Q2, DOC);
  assert.equal(c2b.capture, A);
  assert.deepEqual(listIn(w.fm(Q2), "basis").map((l) => l.extent_capture ?? null), [null]);
  const v2b = present(c2b.version, "state");
  assert.deepEqual([v2b.state, v2b.resolved_capture, v2b.captures_held, "capture" in v2b],
                   ["undetermined", A, 2, false]);
  assert.match(str(v2b.detail), /undetermined/);
  assert.deepEqual(legAt(Q1, DOC).version, { state: "pinned", by: "extent_capture", capture: A }, "two held, still pinned");

  /* a leg naming a content id is pinned by it; a leg onto a question carries no version, its null case says why */
  w.inquiry(Q3, { legs: [] });
  assert.equal(w.promote(Q3, md(Q3, [{ target: Q1 }, { target: DOC, role: "cuts_against", f: { content_id: c1.cid } }])).ok, true);
  const c6 = legAt(Q3, DOC);
  assert.deepEqual([c6.cid, c6.capture], [c1.cid, A]);
  assert.deepEqual(c6.version, { state: "pinned", by: "content_id", capture: A });
  const onQ = legAt(Q3, Q1);
  assert.deepEqual([onQ.version, onQ.null_case], [null, "INQUIRY_TARGET"]);
});

/* ------------------------------------------------------------------------------------------------ R13 R15: the earned read */

