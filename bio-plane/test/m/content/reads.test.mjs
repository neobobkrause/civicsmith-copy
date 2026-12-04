/* content: the fixed-key read (R17–R19), standings (R20), the transcription axis (R21), the stale mark and its notice
   (R22, R41), and sight (R37). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, LAYER } from "./fixture.mjs";
import { CONTENT_READ_PARAMS, CONTENT_EARNED_MAX, STALE_GRADED_MAX, canonicalExtent } from "../../../src/content/index.mjs";
import { listenerRefusal, MODULE_ORDER } from "../../../src/membership/index.mjs";
/** @import { ContentReadRefusal, ContentReadAnswer, ReadingReplaced, StaleNotice } from "../../../src/content/index.mjs" */
/** @import { Chain } from "../../../src/textchain.mjs" */

/** A value the test expects present: asserted so, and handed back narrowed.
 *  @template T @param {T | null | undefined} v @returns {T} */
const must = (v) => { assert.ok(v != null); return v; };
/** The fixed-key read's refusal, asserted refused. @param {ContentReadRefusal | ContentReadAnswer} r @returns {ContentReadRefusal} */
const refused = (r) => { assert.ok(!r.ok); return r; };
/** The notice extraction's reading listener is handed: `content`'s members and the rest extraction's R24 carries.
 *  @typedef {ReadingReplaced & {readonly bundleId: string, readonly reading: object, readonly chainBefore: Chain, readonly indexed: null, readonly author: string}} ReadingNotice */

const DOC = "INFO-2026-0001-a";
/** @type {Chain} */
const OCR = [{ step: "layer", tier: 1, cap: null }, { step: "ocr", engine: "t", version: "1", cap: "C", measured_by: "m" }];

function setup() {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: OCR, pageCount: 3 });
  const mint = (/** @type {unknown} */ e, by = V("bo")) => {
    const m = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: e, mintedBy: by });
    assert.ok(m.ok);
    return m.content_id;
  };
  return { w, a, mint };
}

test("R17: contentRead is fixed-key: any parameter but id and viewer is FIXED_KEY_ONLY naming them sorted; no id is NO_ID; absent and invisible are one answer", () => {
  const { w, mint } = setup();
  const id = mint({ kind: "pdf-page", page: 1 });
  const r = w.content.contentRead({ id, viewer: V("bo"), extras: ["id", "viewer", "where", "limit", "limit", "q"] });
  assert.ok(!r.ok && "rejected" in r);
  assert.deepEqual([r.ok, r.reason, r.rejected], [false, "FIXED_KEY_ONLY", ["limit", "q", "where"]]);
  assert.equal(refused(w.content.contentRead({ id: "", viewer: V("bo") })).reason, "NO_ID");
  assert.equal(refused(w.content.contentRead({ viewer: V("bo") })).reason, "NO_ID");
  const absent = refused(w.content.contentRead({ id: "0".repeat(64), viewer: V("bo") }));
  const hidden = w.content.contentRead({ id, viewer: "nobody" });
  assert.equal(absent.reason, "NO_SUCH_CONTENT");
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
  assert.ok(r.ok);
  for (const k of ["content_id", "capture_sha", "bundle_id", "extent_kind", "extent", "ref", "chain", "derivation_cap",
                   "page_count", "minted_by", "at", "stale", "cited_as", "mint", "says", "transcription", "attestations",
                   "capture", "connection"]) assert.ok(k in r, k);
  assert.equal(r.says, "page 2, as this record holds it");
  assert.deepEqual(r.attestations.covering.map((x) => x.attestor), [V("cy")], "only the attestation over this page covers it");
  assert.deepEqual(r.attestations.all.map((x) => x.attestor), [V("cy"), V("di")]);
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
  for (const id of ids) assert.equal("connection" in must(s[id]), false);
  assert.equal(CONTENT_EARNED_MAX, 200);
  const many = Array.from({ length: 250 }, (_, i) => `x${i}`);
  /** @type {number | null} */
  let asked = null;
  const sql = w.content.sql;
  w.content.sql = { exec: (q, ...a) => {
    if (/FROM content WHERE content_id IN/.test(q)) { /** @type {unknown[]} */ const idsAsked = JSON.parse(String(a[0])); asked = idsAsked.length; }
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
  const m = (/** @type {unknown} */ e, by = V("bo")) => {
    const minted = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: e, mintedBy: by });
    assert.ok(minted.ok);
    return minted.content_id;
  };
  const bytes = m({ kind: "image", part: "e".repeat(64) });
  const para = m({ kind: "doc-para", para: 2 });
  const page = m({ kind: "pdf-page", page: 1 });
  const doc = m({ kind: "document" });
  const s = w.content.standings([bytes, para, page, doc]);
  const bytesAxis = must(s[bytes]).transcription;
  assert.deepEqual([("applies" in bytesAxis ? bytesAxis.applies : undefined), bytesAxis.ceiling], [false, null]);
  assert.equal(must(s[para]).transcription.ceiling, null);
  assert.match(must(s[para]).transcription.why, /cannot yet be evaluated/);
  assert.deepEqual([must(s[page]).transcription.ceiling, must(s[page]).transcription.determinant], ["C", "derivation"]);
  /* a page attestation raises the page and not the whole document */
  w.content.attestText({ note: "compared with the page", captureSha: a.sha, viewer: V("bo"), member: V("cy"), extent: { kind: "page", page: 1 } });
  const s2 = w.content.standings([page, doc]);
  assert.equal(must(s2[page]).transcription.determinant, "attestation");
  assert.equal(must(s2[doc]).transcription.determinant, "derivation");
  /* the capture's attestations never raise a typing, and the typist's own never counts */
  const t = w.content.transcribe({ bundleId: DOC, extent: { kind: "pdf-page", page: 1 }, text: "words", transcriber: V("ty"), viewer: V("ty") });
  assert.ok(t.ok);
  assert.equal(must(w.content.standings([t.content_id])[t.content_id]).transcription.ceiling, null);
  w.st.sql.exec(`INSERT INTO transcription_attestations (content_id,bundle_id,attestor,at) VALUES (?,?,?,?)`, t.content_id, DOC, V("ty"), "2026-09-01T00:00:00Z");
  assert.equal(must(w.content.standings([t.content_id])[t.content_id]).transcription.ceiling, null, "the typist's own raises nothing");
  w.content.transcriptionAttest({ note: "compared with the page", contentId: t.content_id, attestor: V("zo"), viewer: V("zo") });
  assert.equal(must(w.content.standings([t.content_id])[t.content_id]).transcription.determinant, "attestation");
  /* ... and a typing's attestations never raise the capture's text */
  assert.equal(must(w.content.standings([doc])[doc]).transcription.determinant, "derivation");
  /* an attestation made against another chain does not raise a row */
  w.read(a.sha, { chain: LAYER, pageCount: 3 });
  w.content.attestText({ note: "compared with the page", captureSha: a.sha, viewer: V("bo"), member: V("xx"), extent: { kind: "document" } });
  assert.equal(must(w.content.standings([doc])[doc]).transcription.determinant, "derivation");
});

test("R22: a replaced chain marks every other-chain row over the capture stale, one way; typings and bytes rows are not; nothing is deleted; a null chain marks nothing", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]);
  w.read(a.sha, { chain: OCR, pageCount: 3,
                  containerExtent: { container: "docx", levels: ["images"], images: [{ part: "e".repeat(64) }] } });
  const r1Minted = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") });
  assert.ok(r1Minted.ok);
  const r1 = r1Minted.content_id;
  const r2Minted = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "document" }, mintedBy: V("bo") });
  assert.ok(r2Minted.ok);
  const r2 = r2Minted.content_id;
  const imgMinted = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "image", part: "e".repeat(64) }, mintedBy: V("bo") });
  assert.ok(imgMinted.ok);
  const img = imgMinted.content_id;
  const typed = w.content.transcribe({ bundleId: DOC, extent: { kind: "document" }, text: "typed", transcriber: V("ty"), viewer: V("ty") });
  assert.ok(typed.ok);
  const t = typed.content_id;
  assert.equal(w.content.markStale(a.sha, null), 0);
  assert.equal(w.content.markStale(a.sha, OCR), 0, "the same chain moves nothing");
  /** @type {Chain} */
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "2", cap: "B", measured_by: "m" }];
  assert.equal(w.content.markStale(a.sha, NEW), 2);
  const stale = (/** @type {string} */ id) => must(w.row(`SELECT stale FROM content WHERE content_id=?`, id)).stale;
  assert.deepEqual([stale(r1), stale(r2), stale(img), stale(t)], [1, 1, 0, 0]);
  assert.equal(w.count("content"), 4);
  const row = must(w.content.contentRow(r1));
  assert.deepEqual([row.resolves, row.stale], [true, true]);
  assert.match(row.says, /cited as it stood under an earlier transcription/);
  assert.equal(w.content.markStale(a.sha, OCR), 0, "one way: going back un-stales nothing");
  assert.equal(stale(r1), 1);
});

test("R41: a row a replaced reading marks stale is graded old text against new, and its citers are told only when affected or undetermined", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: OCR, pageCount: 3 });
  const U = (/** @type {number} */ page, /** @type {string} */ text) => ({ extent: canonicalExtent({ kind: "pdf-page", page }), ref: `page ${page + 1}`, text });
  const r0Minted = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") });
  assert.ok(r0Minted.ok);
  const r0 = r0Minted.content_id;
  const r1Minted = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 1 }, mintedBy: V("bo") });
  assert.ok(r1Minted.ok);
  const r1 = r1Minted.content_id;
  const r2Minted = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 2 }, mintedBy: V("bo") });
  assert.ok(r2Minted.ok);
  const r2 = r2Minted.content_id;
  /** @type {StaleNotice[]} */
  const told = [];
  assert.deepEqual(w.content.onStale("inquiry", (/** @type {StaleNotice} */ n) => told.push(n)), { ok: true });
  const declared = w.content.onStale("inquiry", () => {});
  assert.ok(!declared.ok);
  assert.equal(declared.reason, "LISTENER_DECLARED");
  const before = { units: [U(0, "the budget was cut"), U(1, "the budget was cut by the council"), U(2, "old words")], state: "whole" };
  w.ex.units[a.sha] = { units: [U(0, "the budget was cut"), U(1, "the budget was cut by the council today"), U(2, "entirely different")], state: "whole" };
  /** @type {Chain} */
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "2", cap: "B", measured_by: "m" }];
  assert.equal(w.content.markStale(a.sha, NEW, { unitsBefore: before }), 3, "every row goes stale (R22)");
  assert.equal(told.length, 1, "one notice per re-read, never one per row");
  const told0 = must(told[0]);
  assert.deepEqual([told0.capture_sha, told0.staled, told0.graded, told0.ungraded], [a.sha, 3, 3, 0]);
  const by = Object.fromEntries(told0.rows.map((n) => [n.content_id, n]));
  assert.equal(r0 in by, false, "byte-identical: unaffected, nobody is told");
  const by1 = must(by[r1]), by2 = must(by[r2]);
  assert.deepEqual([by1.grade, by1.affects], ["C", "affected"]);
  assert.deepEqual([by2.grade, by2.affects], ["NOT_FOUND", "affected"]);
  assert.ok(told0.says && by1.stale);
  /* nothing moved: the rows still resolve where they pointed */
  assert.equal(must(w.content.contentRow(r1)).capture_sha, a.sha);
  /* without the old text, every stale row is undetermined and told */
  const b = w.cap("b"); w.doc("INFO-2026-0002-b", [b]); w.read(b.sha, { chain: OCR, pageCount: 1 });
  const rbMinted = w.content.mint({ bundleId: "INFO-2026-0002-b", captureSha: b.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") });
  assert.ok(rbMinted.ok);
  const rb = rbMinted.content_id;
  told.length = 0;
  w.content.markStale(b.sha, NEW);
  assert.deepEqual(told.flatMap((n) => n.rows.map((x) => [x.content_id, x.affects])), [[rb, "undetermined"]]);
  /* a re-read whose every stale row is unaffected tells nobody */
  const c = w.cap("c"); w.doc("INFO-2026-0003-c", [c]); w.read(c.sha, { chain: OCR, pageCount: 1 });
  w.content.mint({ bundleId: "INFO-2026-0003-c", captureSha: c.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") });
  w.ex.units[c.sha] = { units: [U(0, "kept")], state: "whole" };
  told.length = 0;
  assert.equal(w.content.markStale(c.sha, NEW, { unitsBefore: { units: [U(0, "kept")], state: "whole" } }), 1);
  assert.equal(told.length, 0);
});

test("R41 (N117): a re-read costs one bounded read and one update however many rows it stales; the rows past the bound are marked, counted and told as ungraded, in one notice", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: OCR, pageCount: STALE_GRADED_MAX + 5 });
  /** @type {string[]} */
  const ids = [];
  for (let p = 0; p < STALE_GRADED_MAX + 3; p++) {
    const minted = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: p }, mintedBy: V("bo") });
    assert.ok(minted.ok);
    ids.push(minted.content_id);
  }
  /** @type {StaleNotice[]} */
  const told = [];
  w.content.onStale("inquiry", (/** @type {StaleNotice} */ n) => told.push(n));
  /** @type {string[]} */
  const seen = [];
  const sql = w.content.sql;
  w.content.sql = { exec: (q, ...args) => { if (/\bcontent\b/.test(q) && !/sqlite_master/.test(q)) seen.push(q); return sql.exec(q, ...args); } };
  /** @type {Chain} */
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "2", cap: "B", measured_by: "m" }];
  const n = w.content.markStale(a.sha, NEW);
  w.content.sql = sql;
  assert.equal(n, STALE_GRADED_MAX + 3, "the count is the whole set, not the bound");
  assert.equal(seen.length, 2, "one read, one update");
  assert.match(must(seen[0]), /^\s*SELECT[\s\S]*LIMIT \?/, "the read is bounded in SQL");
  assert.match(must(seen[1]), /^UPDATE content SET stale=1/);
  assert.equal(must(w.row(`SELECT count(*) AS c FROM content WHERE stale=1`)).c, STALE_GRADED_MAX + 3, "every row is marked");
  assert.equal(told.length, 1, "one notice for the re-read");
  const t = must(told[0]);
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
  w.content.staleListeners.length = 0;
  told.length = 0;
  assert.equal(w.content.markStale(b.sha, NEW), 1);
  assert.equal(told.length, 0);
});

test("R37: every act and read naming a document or row answers one the viewer may not see exactly as an absent one", () => {
  const { w, mint } = setup();
  const id = mint({ kind: "pdf-page", page: 1 });
  const t = w.content.transcribe({ bundleId: DOC, extent: { kind: "document" }, text: "x", transcriber: V("ty"), viewer: V("ty") });
  assert.ok(t.ok);
  /** @param {(x: string) => object} f @param {string} hid @param {string} abs @param {string[]} [ignore] */
  const same = (f, hid, abs, ignore = []) => {
    /** @type {{[k: string]: unknown}} */
    const h = { ...f(hid) };
    /** @type {{[k: string]: unknown}} */
    const a = { ...f(abs) };
    for (const k of ignore) { delete h[k]; delete a[k]; }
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
  const U = (/** @type {number} */ page, /** @type {string} */ text) => ({ extent: { kind: "pdf-page", page, rect: null }, ref: `page ${page + 1}`, text });
  const sameMinted = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") });
  assert.ok(sameMinted.ok);
  const same = sameMinted.content_id;
  const movedMinted = w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 1 }, mintedBy: V("bo") });
  assert.ok(movedMinted.ok);
  const moved = movedMinted.content_id;
  /** @type {StaleNotice[]} */
  const told = [];
  w.content.onStale("inquiry", (/** @type {StaleNotice} */ n) => told.push(n));
  const listener = w.ex.listeners.find((l) => l.module === "content");
  assert.ok(listener, "content registers its stale mark with extraction");
  /* the write has happened: the index holds the new units; the payload carries the old ones, extents parsed as R36 answers them */
  w.ex.units[a.sha] = { units: [U(0, "unchanged words"), U(1, "rewritten entirely")].map((u) => ({ ...u, extent: canonicalExtent(u.extent) })), state: "whole" };
  /** @type {Chain} */
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "9", cap: "B", measured_by: "m" }];
  /** @type {ReadingNotice} */
  const notice = { bundleId: DOC, captureSha: a.sha, reading: {}, chainBefore: OCR, chainAfter: NEW,
                   unitsBefore: { units: [U(0, "unchanged words"), U(1, "the original sentence here")], state: "whole" }, indexed: null, author: V("bo") };
  const out = listener.fn(notice);
  assert.deepEqual(out, { staled: 2 });
  assert.equal(told.length, 1);
  assert.deepEqual(must(told[0]).rows.map((n) => [n.content_id, n.grade, n.affects]), [[moved, "NOT_FOUND", "affected"]], "the unchanged page is A: nobody is told");
  assert.equal(must(told[0]).rows.some((n) => n.content_id === same), false);
});

test("R41 (N202): onStale's refusals are membership's listenerRefusal's (its R81), and the listeners run once per re-read in the modules' total order (its R83), an unknown module last", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: OCR, pageCount: 1 });
  w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bo") });
  /** @type {[string, number][]} */
  const calls = [];
  const fn = (/** @type {string} */ m) => (/** @type {StaleNotice} */ n) => calls.push([m, n.staled]);
  for (const [module, f] of [["", fn("")], [null, fn("x")], ["inquiry", "not a function"], ["inquiry", null]])
    assert.deepEqual(w.content.onStale(module, f), listenerRefusal([], module, f), "LISTENER_MALFORMED, as R81 mints it");
  const malformed = w.content.onStale("inquiry", null);
  assert.ok(!malformed.ok);
  assert.equal(malformed.code, "LISTENER_MALFORMED");
  const order = ["zz-unknown", "reevaluation", "inquiry", "aa-unknown", "entities"];
  for (const m of order) assert.deepEqual(w.content.onStale(m, fn(m)), { ok: true });
  const again = fn("inquiry");
  assert.deepEqual(w.content.onStale("inquiry", again), listenerRefusal([{ module: "inquiry" }], "inquiry", again));
  const twice = w.content.onStale("inquiry", again), thrice = w.content.onStale("inquiry", again);
  assert.ok(!twice.ok && !thrice.ok);
  assert.deepEqual([twice.code, thrice.module], ["LISTENER_DECLARED", "inquiry"]);
  /** @type {Chain} */
  const NEW = [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "2", cap: "B", measured_by: "m" }];
  assert.equal(w.content.markStale(a.sha, NEW), 1);
  const known = order.filter((m) => MODULE_ORDER.includes(m)).sort((x, y) => MODULE_ORDER.indexOf(x) - MODULE_ORDER.indexOf(y));
  assert.deepEqual(calls.map((c) => c[0]), [...known, "zz-unknown", "aa-unknown"], "total order, unknown modules last in registration order");
  assert.deepEqual(calls.map((c) => c[1]), order.map(() => 1), "each called once, with the re-read's notice");
});
