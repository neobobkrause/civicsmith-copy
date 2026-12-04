/* reading-pipeline: `read` (R1–R17, R21, R24) at the module's interface, called directly over a stored capture
   with the evidence store, the bindings, the view and the live-calibration callback a caller hands in, scripted fleet
   members and format entries standing in for the tiers. Moved from `extraction`'s read.test.mjs (N513), its
   assertions unchanged; `extraction` keeps the arms that are its own (R1's store binding, R18's view, the acquire
   wire). Each test names the requirement ids it checks in its title. */
import { readingDialect as readingDialectOf } from "../../../src/formats.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bucket, hold, doc, member, withEntry, i2, noText, folio, unreadImage, ocrAnswer, calibration, sha, EVIDENCE_PREFIX } from "./fixture.mjs";
import { identify, doctypeFor, registerDoctype } from "../../../../docprofile/registry.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { combine } from "../../../../jurisdictions/index.mjs";
import { OCR_INVOCATIONS_PER_REQUEST, ACQUIRE_TEXT_UNITS_BUDGET, ACQUIRE_TEXT_UNIT_ENVELOPE, CAPTURE_TEXT_UNIT_CAP, tier2Escalate, tier3Extend } from "../../../src/reading-pipeline/index.mjs";
import { registerDoctypes } from "../../../../doctypes/index.mjs";
/** @import { ReadAnswer, Reading, I2Text, Env, Marker, Doc } from "../../../src/reading-pipeline/index.mjs" */
/** @import { Step } from "../../../src/textchain.mjs" */
/** @import { World, DocExtra, TestEntry, MemberReply, FixtureMarker } from "./fixture.mjs" */

/* K1737: docprofile registers no content type of its own, so this suite registers doctypes' readers, as the plane's
   store does. */
registerDoctypes(registerDoctype);
/** `Array.isArray`, narrowing to a list of unknown values rather than of `any`. @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);

/* a whole read answers its reading (a later piece answers only its own facts) */
/** @param {ReadAnswer} out @returns {Reading} */
const readingOf = (out) => { const r = out.reading; assert.ok(r && "found" in r, "a whole read answers its reading"); return r; };
/* a step's extent, member by member (a step states its extent as its author wrote it) */
/** @param {Step} s @returns {unknown} */
const pagesOf = (s) => { const e = s.extent; return e && typeof e === "object" && "pages" in e ? e.pages : undefined; };
/** @param {Step} s @returns {unknown} */
const partOf = (s) => { const e = s.extent; return e && typeof e === "object" && "part" in e ? e.part : undefined; };
/* what the reader was handed (R17): `text_chars`, `text_glyphs` and `text_undetermined`, which the reading carries beside its kind's members */
/** @param {Reading} r @returns {unknown[]} */
const textCounts = (r) => ["text_chars" in r ? r.text_chars : undefined, "text_glyphs" in r ? r.text_glyphs : undefined,
                           "text_undetermined" in r ? r.text_undetermined : undefined];
/* a sentence stated (a note, a basis): `assert.match` reads a string */
/** @param {unknown} s @returns {string} */
const stated = (s) => { assert.ok(typeof s === "string", "the sentence is stated"); return s; };

/** @param {string} id @param {string} name @param {string} date */
const ROW = (id, name, date) => `<tr><td><a href="MeetingDetail.aspx?ID=${id}&GUID=X">${name}</a></td><td>${date}</td><td><a href="View.ashx?M=A&ID=5${id}">Agenda</a></td></tr>`;
/** @param {string} rows */
const CAL = (rows) => ['<!DOCTYPE html><html><head><title>Council Calendar</title></head><body><form id="aspnetForm" method="post">',
  '<input type="hidden" name="__VIEWSTATE" id="__VIEWSTATE" value="STATE" />', '<main id="mainContent" role="main">',
  '<select id="lstYears_Input" name="lstYears" value="This Month"><option>This Month</option></select>',
  '<table><tr><th>Name</th><th>Date</th><th>Agenda</th></tr>', rows, '</table></main></form></body></html>'].join("");
/** @type {[string, string][]} */
const ASPNET = [["content-type", "text/html; charset=utf-8"], ["x-powered-by", "ASP.NET"], ["server", "Microsoft-IIS/10.0"]];

/** @param {World} w @param {string} html @param {DocExtra} [extra] @returns {Promise<ReadAnswer>} */
async function readHtml(w, html, extra = {}) {
  const d = await hold(w.evidence, html);
  return w.read(doc({ digest: d, bytes: html.length, fromText: true, headers: ASPNET, ...extra }));
}

/* A pdf entry whose `structure` answers `text` (and `pages`, `images`) for any bytes. */
/** @typedef {{pages?: number | null, images?: unknown, imagesWhy?: string | null}} EntryOpts what the pdf entry's structure answers beside the text */
/** @param {I2Text} text @param {EntryOpts} [opts] @returns {TestEntry} */
const pdfEntry = (text, { pages = null, images = undefined, imagesWhy = null } = {}) => ({
  format: "pdf", structure: async () => ({ ok: true, text: structuredClone(text), pages: pages ?? (text.pages ? text.pages.length : 0), notes: [],
                                           ...(images !== undefined ? { images, imagesWhy } : {}) }) });
/**
 * @param {World} w @param {I2Text} text
 * @param {{bytes?: string | Uint8Array, doc?: DocExtra, env?: Env}} [opts] @param {EntryOpts} [entryOpts]
 * @returns {Promise<ReadAnswer>}
 */
async function readPdf(w, text, opts = {}, entryOpts = {}) {
  const d = await hold(w.evidence, opts.bytes || "%PDF-1.7 test " + Math.random());
  return withEntry(pdfEntry(text, entryOpts), () => w.read(doc({ digest: d, ct: "application/pdf", format: "pdf", ...opts.doc }), { env: opts.env || {} }));
}

test("R24 R21: the bytes come from the evidence store handed in, under the digest; no store, no digest or no object is a failed reading saying so, and no caller field supplies text", async () => {
  const noStore = fresh({ evidence: null });
  const a = await noStore.read(doc({ digest: "a".repeat(64), fromText: true }));
  assert.equal(readingOf(a).found, false);
  assert.match(readingOf(a).basis, /no evidence store/);
  const w = fresh();
  const absent = await w.read(doc({ digest: "b".repeat(64), fromText: true }));
  assert.equal(readingOf(absent).found, false);
  assert.match(readingOf(absent).basis, /not held in the evidence store/);
  /** @type {Doc} */
  const noDigest = doc({ digest: "c".repeat(64) });
  noDigest.capture = {};
  const none = await w.read(noDigest);
  assert.match(readingOf(none).basis, /names no capture digest/);
  /* a caller's text and reading on the document are ignored: the stored bytes are read */
  const html = CAL(ROW("2101", "City Council", "7/15/2026"));
  const d = await hold(w.evidence, html);
  /** @type {Doc} */
  const withText = doc({ digest: d, bytes: html.length, fromText: true, headers: ASPNET });
  withText.text = "meeting:9999";
  withText.reading = { entities: [{ kind: "meeting", key: "9999" }] };
  const r = await w.read(withText);
  assert.deepEqual(readingOf(r).entities.map((e) => e.ref), ["meeting:2101"]);
  assert.ok(w.evidence.calls.some(([op, k]) => op === "get" && k === `${EVIDENCE_PREFIX}${d}`));
});

test("R1 R21: text read as text with no entry that reads it goes to the content type's reader; found exactly when an entity was read; references as they appear", async () => {
  const w = fresh();
  const r = readingOf(await readHtml(w, CAL(ROW("2101", "City Council", "7/15/2026") + ROW("2102", "Rules", "7/22/2026"))));
  assert.equal(r.content_type, "meeting_calendar");
  assert.equal(r.read_from_text, true);
  assert.equal(r.found, true);
  assert.deepEqual(r.entities.map((e) => e.ref), ["meeting:2101", "meeting:2102"]);
  for (const k of ["reader_version", "facts", "at", "basis", "position_parts", "position_why"]) assert.ok(k in r, k);
  assert.equal(r.at, "2026-09-27T00:00:00Z");
  /* a document no reader finds anything in: found false, an empty reading, never emptied */
  const g = readingOf(await readHtml(w, "<!DOCTYPE html><html><body><p>About us.</p></body></html>", { headers: [["content-type", "text/html"]] }));
  assert.equal(g.found, false);
  assert.deepEqual(g.entities, []);
  assert.ok(g.basis.length > 0);
});

test("R1: a type with no reader answers read_from_text false and says so; a reader that throws is a failed reading naming the error", async () => {
  const w = fresh();
  const txt = "plain words";
  const d = await hold(w.evidence, txt);
  const probe = doctypeFor({ ...{ headers: {}, locator: "https://a.example/x", content_type: "text/plain", text: txt },
    handler: identify({ headers: {}, locator: "https://a.example/x", content_type: "text/plain", text: txt }).handler });
  const r = readingOf(await w.read(doc({ digest: d, ct: "text/plain", format: "undetermined", fromText: true, headers: [] })));
  assert.equal(r.read_from_text, "parse" in probe.type && typeof probe.type.parse === "function", "as the registered type declares");
  /* both arms, whatever the registered type declares: no reader, then a reader that throws */
  const t = probe.type;
  assert.ok("detect" in t, "the text's type is a registered one");
  const had = Object.prototype.hasOwnProperty.call(t, "parse"), saved = t.parse;
  try {
    t.parse = undefined;
    const n = readingOf(await w.read(doc({ digest: d, ct: "text/plain", format: "undetermined", fromText: true, headers: [] })));
    assert.deepEqual([n.read_from_text, n.found, n.entities], [false, false, []]);
    assert.equal(n.basis, word("reading-pipeline.why.content_type_declares", { key: String(t.key) }));
    t.parse = () => { throw new Error("boom in the reader"); };
    const f = readingOf(await w.read(doc({ digest: d, ct: "text/plain", format: "undetermined", fromText: true, headers: [] })));
    assert.deepEqual([f.found, f.read_from_text, f.entities], [false, true, []]);
    assert.match(f.basis, /boom in the reader/);
  } finally { if (had) t.parse = saved; else delete t.parse; }
});

test("R2 R12 R13: delimited text read as text at intake is read through its format entry: the entry's own decode, its sheet list and its dialect", async () => {
  const w = fresh();
  const bytes = Uint8Array.from([...Buffer.from("name,place\n", "latin1"), ...Buffer.from("José,Hall\n", "latin1")]);
  const d = await hold(w.evidence, bytes);
  const out = await w.read(doc({ digest: d, bytes: bytes.length, ct: "text/csv", format: "csv", fromText: true, headers: [["content-type", "text/csv"]] }));
  const r = readingOf(out);
  assert.equal(r.text_container, "csv");
  assert.equal(r.text_tier, 1);
  assert.ok(!JSON.stringify(r).includes("�"), "the entry's decode, never the lossy intake one");
  assert.ok(r.container_extent && Array.isArray(r.container_extent.sheets) && r.container_extent.sheets.length === 1, "a delimited-text reading carries its sheet list");
  assert.ok(r.container_extent?.levels.includes("sheets"));
  assert.ok(r.dialect && typeof r.dialect === "object", "the entry's dialect, through readingDialect");
  assert.ok("delimiter" in r.dialect && "encoding" in r.dialect);
});

test("R2: a multi-part capture within the bound is assembled from its parts for the entry; one over the bound, or with a part not held, is not read and says so", async () => {
  const w = fresh();
  const p1 = await hold(w.evidence, "part one ");
  const p2 = await hold(w.evidence, "part two");
  /** @type {string | null} */
  let handed = null;
  const out = await withEntry({ format: "t3multi", text: async (b) => { assert.ok(b instanceof Uint8Array, "the entry is handed the assembled bytes"); handed = new TextDecoder().decode(b);
      return { ok: true, document: handed, paragraphs: [{ para: 0, text: handed }], counts: { chars: handed.length, undetermined: 0 }, undetermined: [] }; } },
    () => w.read(doc({ digest: "f".repeat(64), ct: "application/x-t", format: "t3multi",
      parts: [{ file: "a", sha256: p1, bytes: 9 }, { file: "b", sha256: p2, bytes: 8 }] })));
  assert.equal(handed, "part one part two");
  assert.equal(readingOf(out).text_container, "t3multi");
  const missing = await withEntry({ format: "t3multi", text: async () => ({ ok: true }) },
    () => w.read(doc({ digest: "f".repeat(64), format: "t3multi", parts: [{ sha256: p1, bytes: 9 }, { sha256: "0".repeat(64), bytes: 8 }] })));
  assert.equal(readingOf(missing).found, false);
  assert.match(readingOf(missing).basis, /part 2 of 2 is not held/);
  const over = await withEntry({ format: "t3multi", text: async () => ({ ok: true }) },
    () => w.read(doc({ digest: "f".repeat(64), format: "t3multi", parts: [{ sha256: p1, bytes: 30 * 1024 * 1024 }] })));
  /* R54 (fix round 9): a size over the bound states the size and the limit (TOO_LARGE), not "parts" */
  assert.equal(readingOf(over).reason, "TOO_LARGE");
  /* the refusal's figures, which a failed reading carries beside its kind's members (R54) */
  const overReading = readingOf(over);
  const size = "size" in overReading ? overReading.size : undefined, bound = "bound" in overReading ? overReading.bound : undefined;
  assert.equal(size, 30 * 1024 * 1024);
  assert.ok(overReading.basis.includes(String(bound)) && overReading.basis.includes(String(size)), overReading.basis);
});

test("R3 R10: tier 2 is asked only when undetermined markers outnumber glyphs (not for scan markers alone), merged page by page; two tiers give two page-scoped parts; tier 2 only when a page moved; the producer marker carried", async () => {
  const w = fresh();
  /** @type {Marker} */
  const garbled = { page: 1, reason: "no_tounicode", count: 5 };
  const t1 = i2([{ page: 0, text: "Page zero text" }, { page: 1, text: "", undetermined: [garbled, garbled, garbled, garbled, garbled, garbled, garbled, garbled, garbled, garbled, garbled, garbled, garbled, garbled, garbled] }],
               { producer: { determination: "ocr", ocr: { engine: "ABBYY FineReader", field: "Producer", marker: "ABBYY" } } });
  const pdf = member(() => ({ ok: true, text: i2([{ page: 0, text: "" }, { page: 1, text: "Page one decoded by tier two" }]) }));
  const out = await readPdf(w, t1, { env: { PDF_WORKER: pdf } });
  assert.equal(pdf.calls.length, 1);
  assert.deepEqual(Object.keys(pdf.calls[0]?.body ?? {}).sort(), ["capture_sha", "store"]);
  const r = readingOf(out);
  assert.equal(r.text_tier, 2);
  assert.ok(r.text_source, "the reading states its chain");
  const scoped = r.text_source.filter((s) => s.extent);
  assert.ok(scoped.length >= 2, "two page-scoped parts");
  assert.ok(r.text_source.some((s) => s.step === "ocr" && s.engine === "ABBYY FineReader"), "the tier-1 producer marker carried");
  /* scan markers alone: tier 2 is not asked */
  const scan = member(() => { throw new Error("must not be called"); });
  await readPdf(w, i2([{ page: 0, text: "", undetermined: [noText(0)] }]), { env: { PDF_WORKER: scan } });
  assert.equal(scan.calls.length, 0);
});

test("R3 R11: a tier-2 member that fails, refuses or is unbound leaves tier 1 standing, and the reason is carried on the basis", async () => {
  const w = fresh();
  /** @type {Marker} */
  const bad = { page: 0, reason: "no_tounicode", count: 1 };
  const t1 = i2([{ page: 0, text: "x", undetermined: [bad, bad, bad] }]);
  /** @type {[Env, string][]} */
  const arms = [[{}, "reading-pipeline.tier_read_essentially"],
                            [{ PDF_WORKER: member(() => ({ status: 500, body: { ok: false } })) }, "reading-pipeline.tier_read_essentially_nothing"],
                            [{ PDF_WORKER: member(() => new Error("down")) }, "reading-pipeline.tier_read_essentially_nothing_document"]];
  for (const [env, key] of arms) {
    const r = readingOf(await readPdf(w, t1, { env }));
    assert.equal(r.text_tier, 1);
    assert.equal(r.basis.includes(word(key)), true, `the basis carries the word ${key}`);
  }
});

test("R4 R16: tier 3 selects pages with a routing marker and no encryption; each deferred page asked one per call, in order, within the budget; past it named; no member says no OCR engine is installed", async () => {
  const w = fresh();
  const pages = Array.from({ length: 30 }, (_, i) => ({ page: i, text: "", undetermined: [noText(i)] }));
  const ocr = member((body, n) => (n === 1
    ? { ...ocrAnswer(body.pages.slice(0, 1)), deferred: body.pages.slice(1) }   /* the first page asked */
    : ocrAnswer(body.pages)));
  const r = readingOf(await readPdf(w, i2(pages), { env: { OCR_WORKER: ocr } }));
  assert.equal(ocr.calls.length, OCR_INVOCATIONS_PER_REQUEST);
  assert.deepEqual(ocr.calls[0]?.body.pages, pages.map((p) => p.page));
  assert.deepEqual(ocr.calls.slice(1).map((c) => c.body.pages), Array.from({ length: 23 }, (_, i) => [i + 1]));
  for (const c of ocr.calls) assert.deepEqual(Object.keys(c.body).sort(), ["capture_sha", "pages", "store"]);
  assert.match(r.basis, /6 of them \(pages 25-30\) were not asked for in this request/);
  assert.equal(r.tier3_candidate, true);
  const enc = member(() => { throw new Error("never"); });
  await readPdf(w, i2([{ page: 0, text: "", undetermined: [noText(0), { page: null, reason: "encrypted", count: 1 }] }]), { env: { OCR_WORKER: enc } });
  assert.equal(enc.calls.length, 0, "an encrypted document is not a candidate");
  const none = readingOf(await readPdf(w, i2([{ page: 0, text: "", undetermined: [noText(0)] }])));
  assert.match(none.basis, /no OCR engine is installed/);
  assert.equal(none.tier3_candidate, true);
});

test("R4: a page after a call that throws, a declined page, one under another engine build and one not asked for are not merged, and the note names them", async () => {
  const w = fresh();
  const pages = [0, 1, 2, 3, 4].map((i) => ({ page: i, text: "", undetermined: [noText(i)] }));
  // fixtures-generic: busy
  const ocr = member((body, n) => {
    if (n === 1) { const a = ocrAnswer([0]); a.deferred = [1, 2, 3, 4]; return a; }
    if (n === 2) return { ok: false, reason: "busy" };                          // page 1 declined
    if (n === 3) return ocrAnswer([2], { version: "6.0" });                     // page 2 another build
    if (n === 4) return ocrAnswer([0]);                                         // page 3's call answers page 0: a stray
    return new Error("gone");                                                   // page 4's call throws
  });
  const r = readingOf(await readPdf(w, i2(pages), { env: { OCR_WORKER: ocr } }));
  assert.match(r.basis, /declined 1 page\(s\) it was asked for one at a time \(page 2\)/);
  assert.match(r.basis, /1 page\(s\) \(page 3\) were answered under a different engine build/);
  assert.match(r.basis, /were not the page that call asked for, and were dropped/);
  assert.match(r.basis, /the call for page 5 failed/);
  assert.equal(r.provenance?.pages?.filter((p) => p.tier === 3 && p.text_sha256).map((p) => p.page).join(), "0");
});

test("R5: a member answer is taken only with engine, version, a measured cap and measured_by; anchorless regions dropped and counted; below the floor undetermined; the chain names the live calibration or none", async () => {
  const pages = [{ page: 0, text: "", undetermined: [noText(0)] }];
  /** @type {[MemberReply, RegExp][]} */
  const answers = [[ocrAnswer([0], { engine: "" }), /did not name its engine and version/],
                                [ocrAnswer([0], { cap: "" }), /reported no MEASURED fidelity/],
                                [{ ok: true, engine: "tess", version: "5.3", cap: "C", measured_by: "M-1", confidence_floor: null,
                                   pages: [{ page: 0, regions: [{ text: "x" }] }] }, /no page this record could anchor/]];
  for (const [answer, says] of answers) {
    const r = readingOf(await readPdf(fresh(), i2(pages), { env: { OCR_WORKER: member(() => answer) } }));
    assert.match(r.basis, says);
    assert.notEqual(r.text_tier, 3);
  }
  const cal = calibration({ live: [{ calibration_id: "CAL-7", engine: "tess", version: "5.3", at: "t", cap: "C", measured_by: "m" }] });
  const w = fresh({ cal });
  /** @type {MemberReply} */
  const mixed = { ok: true, engine: "tess", version: "5.3", cap: "C", measured_by: "M-1", confidence_floor: 0.5,
    pages: [{ page: 0, regions: [
      { text: "kept", source: { kind: "pdf-page", ref: "p0", page: 0, rect: [0, 0, 1, 1] }, confidence: { value: 0.9, basis: "engine" } },
      { text: "low", source: { kind: "pdf-page", ref: "p0", page: 0, rect: [0, 1, 1, 2] }, confidence: { value: 0.1, basis: "engine" } },
      { text: "no anchor" }] }] };
  const r = readingOf(await readPdf(w, i2(pages), { env: { OCR_WORKER: member(() => mixed) } }));
  assert.equal(r.text_tier, 3);
  assert.deepEqual(r.text_source?.map((s) => s.step), ["pixels", "ocr"]);
  assert.ok(r.text_source?.every((s) => s.calibration === "CAL-7" && s.cap === "C"));
  assert.deepEqual(cal.asked, [{ engine: "tess", version: "5.3" }]);
  assert.match(r.basis, /1 region\(s\) the OCR member returned carried no checkable image region/);
  const thrown = readingOf(await readPdf(fresh({ cal: calibration({ throws: true }) }), i2(pages), { env: { OCR_WORKER: member(() => ocrAnswer([0])) } }));
  assert.ok(thrown.text_source?.every((s) => s.calibration === null), "a calibration that cannot be read is none");
});

test("R6 R9: the merge fills only asked-for pages holding no glyph; other pages refused each with its own reason; the kept-text clause only when a page held text; tier 3 when filled", async () => {
  const w = fresh();
  const pages = [{ page: 0, text: "real text" }, { page: 1, text: "", undetermined: [noText(1)] }, { page: 2, text: "" }];
  const ans = ocrAnswer([0, 1, 2, 7]);
  const r = readingOf(await readPdf(w, i2(pages), { env: { OCR_WORKER: member(() => ans) } }));
  assert.equal(r.text_tier, 3);
  assert.match(r.basis, /1 scanned page\(s\) were transcribed .* the page that already had text kept it/);
  assert.match(r.basis, /page 1 \(the OCR member was not asked for it\)/);
  assert.match(r.basis, /page 3 \(the OCR member was not asked for it\)/);
  assert.match(r.basis, /page 8 \(the document has no such page\)/);
  const p1 = r.provenance?.pages?.find((p) => p.page === 1);
  assert.equal(p1?.tier, 3);
  assert.equal(r.tier3_candidate, undefined, "selected and filled: not a candidate");
  /* a page carrying glyphs that is selected but not routed as a folio page is refused as carrying text */
  const g = readingOf(await readPdf(fresh(), i2([{ page: 0, text: "has text", undetermined: [noText(0)] }]), { env: { OCR_WORKER: member(() => ocrAnswer([0])) } }));
  assert.match(g.basis, /page 1 \(it already carries text of its own/);
  assert.equal(g.tier3_candidate, true);
  /* wholly scanned: the kept-text clause is not said */
  const s = readingOf(await readPdf(fresh(), i2([{ page: 0, text: "", undetermined: [noText(0)] }, { page: 1, text: "", undetermined: [noText(1)] }]),
                           { env: { OCR_WORKER: member(() => ocrAnswer([0, 1])) } }));
  assert.doesNotMatch(s.basis, /already had text kept it/);
});

test("R6: a base with no per-page text refuses OCR when it holds a glyph and takes it whole when it holds none", async () => {
  const w = fresh();
  /** @type {I2Text} */
  const flat = { document: "some glyphs", undetermined: [noText(0)], counts: { chars: 11, undetermined: 1 } };
  const r = readingOf(await readPdf(w, flat, { env: { OCR_WORKER: member(() => ocrAnswer([0])) } }));
  assert.match(r.basis, /could not be merged page by page .* so an OCR pass was refused/);
  /** @type {I2Text} */
  const empty = { document: "   ", undetermined: [noText(0)], counts: { chars: 3, undetermined: 1 } };
  const e = readingOf(await readPdf(fresh(), empty, { env: { OCR_WORKER: member(() => ocrAnswer([0])) } }));
  assert.equal(e.text_tier, 3);
});

test("R7 R8: a folio page keeps its text, gains the transcription appended and is listed in both parts; OCR filling a page discharges image_unread", async () => {
  const w = fresh();
  const pages = [{ page: 0, text: "Body text here" }, { page: 1, text: "12", undetermined: [folio(1), unreadImage(1)] }];
  const r = readingOf(await readPdf(w, i2(pages), { env: { OCR_WORKER: member(() => ocrAnswer([1], { text: () => "chart words" })) } }));
  const p1 = r.provenance?.pages?.find((p) => p.page === 1);
  assert.ok(p1?.producers && p1.producers.length === 2, "credited to the layer and the engine");
  const parts = (r.text_source ?? []).filter((s) => { const pg = pagesOf(s); return s.extent && isList(pg) && pg.includes(1); });
  assert.ok(new Set(parts.map((s) => partOf(s))).size === 2, "listed in both parts");
  assert.match(r.basis, /appended after it/);
  const out = await readPdf(fresh(), i2(pages), { env: { OCR_WORKER: member(() => ocrAnswer([1], { text: () => "chart words" })) } });
  const u1 = out.text_units?.find((u) => u.extent.page === 1);
  assert.equal(u1?.text, "12\nchart words");
  /* R8: the page OCR filled has its image_unread discharged (and its routing marker), by append and by replacement */
  const scan = { page: 2, text: "", undetermined: [noText(2), unreadImage(2)] };
  const t3 = await tier3Extend({ OCR_WORKER: member((b) => ocrAnswer(b.pages, { text: () => "chart words" })) },
    { sha: "d", storeName: "bio", i2text: i2([...pages, scan]), wiredTier: 1, tier2PerPage: null, fmt: "pdf" });
  assert.deepEqual(t3.filled, [1, 2]);
  for (const pg of [1, 2]) {
    const own = t3.i2text?.pages?.find((p) => p.page === pg)?.undetermined?.map((u) => u.reason);
    assert.deepEqual(own?.filter((x) => x !== undefined && ["image_unread", "image_content_unread", "no_text_layer"].includes(x)), [], `page ${pg + 1}`);
  }
  assert.equal(t3.i2text?.undetermined?.some((u) => u.reason === "image_unread"), false);
});

test("R8: a page tier 2 wins keeps a still-true image_unread marker, and image_unread does not make a page read as undecoded", async () => {
  const w = fresh();
  /** @type {Marker} */
  const bad = { page: 0, reason: "no_tounicode", count: 1 };
  const t1 = i2([{ page: 0, text: "", undetermined: [bad, bad, bad, unreadImage(0)] }]);
  const pdf = member(() => ({ ok: true, text: i2([{ page: 0, text: "decoded well by tier two" }]) }));
  const seen = await withEntry({ format: "pdf", structure: async () => ({ ok: true, text: structuredClone(t1), pages: 1, notes: [] }) }, async () => {
    const d = await hold(w.evidence, "%PDF r9");
    const out = await w.read(doc({ digest: d, format: "pdf", ct: "application/pdf" }), { env: { PDF_WORKER: pdf } });
    return readingOf(out);
  });
  assert.equal(seen.text_tier, 2);
  assert.equal(seen.read_from_text, true, "image_unread counts no undecoded character");
  /* what the reader was handed (R17), which the reading carries beside its kind's members */
  assert.equal("text_undetermined" in seen ? seen.text_undetermined : undefined, 0, "the image_unread marker the page keeps is not counted (R3, R17)");
  /* the page tier 2 won keeps its still-true image_unread, as tier2Escalate (R23) answers the text the reader is handed */
  const t2 = await tier2Escalate({ PDF_WORKER: member(() => ({ ok: true, text: i2([{ page: 0, text: "decoded well by tier two" }]) })) },
                                 { sha: "d", storeName: "bio", text: structuredClone(t1) });
  assert.deepEqual([t2.outcome, t2.replaced], ["merged", [0]]);
  assert.deepEqual(t2.text?.pages?.[0]?.undetermined?.filter((u) => u.reason === "image_unread"), [unreadImage(0)]);
  assert.equal(t2.text?.pages?.[0]?.undetermined?.some((u) => u.reason === "no_tounicode"), false, "tier 1's undecoded markers go with its text");
});

test("R10: no chain until a text surface answers; a layer chain at the wired tier, cap undetermined, reason stated; a Drive export gains convert at the head", async () => {
  const w = fresh();
  const none = readingOf(await readHtml(w, "<html></html>", { headers: [] }));
  assert.equal(none.text_source, undefined);
  const r = readingOf(await readPdf(w, i2([{ page: 0, text: "Text layer" }])));
  assert.equal(r.text_source?.length, 1);
  assert.equal(r.text_source?.[0]?.step, "layer");
  assert.equal(r.text_source?.[0]?.tier, 1);
  assert.equal(r.text_source?.[0]?.cap, null);
  assert.match(stated(r.text_source?.[0]?.measured_by), /unmeasured/);
  const drive = [{ who: "instance t", via: "direct" }, { who: "Google Drive", drive_file_id: "abc", export_format: "odt",
                                                          document_address: "https://docs.google.com/document/d/abc/edit" }];
  const dr = await withEntry({ format: "odt", text: async () => ({ ok: true, document: "Doc body", paragraphs: [{ para: 0, text: "Doc body" }],
                                                                   counts: { chars: 8, undetermined: 0 }, undetermined: [] }) },
    async () => { const d = await hold(w.evidence, "odt bytes"); return w.read(doc({ digest: d, format: "odt", ct: "application/vnd.oasis.opendocument.text", chain: drive })); });
  assert.equal(readingOf(dr).text_source?.[0]?.step, "convert");
  assert.equal(readingOf(dr).text_source?.[0]?.format, "odt");
  assert.equal(readingOf(dr).text_source?.[0]?.cap, null);
});

test("R11: a determined reading carries text_source, text_tier, text_container and a basis naming the reader, chain, tier and notes; an undetermined one is a failed reading with the tier notes and the entry's reason", async () => {
  const w = fresh();
  const r = readingOf(await readPdf(w, i2([{ page: 0, text: "Hello world" }])));
  for (const k of ["text_source", "text_tier", "text_container"]) assert.ok(k in r, k);
  assert.equal(r.text_container, "pdf");
  assert.match(r.basis, /(reader|found no entities)/);
  assert.match(r.basis, /tier 1/);
  /** @type {Marker} */
  const bad = { page: 0, reason: "no_tounicode", count: 1 };
  const u = readingOf(await readPdf(w, i2([{ page: 0, text: "", undetermined: [bad, bad] }])));
  assert.equal(u.found, false);
  assert.equal(u.read_from_text, false);
  assert.equal(u.basis.includes(word("reading-pipeline.tier_read_essentially")), true);
});

test("R12 R21: page_count is the structure's count when positive, else null, never zero; container_extent itemises by the keys the entry emitted, absent when no entry answered", async () => {
  const w = fresh();
  assert.equal(readingOf(await readPdf(w, i2([{ page: 0, text: "a" }]), {}, { pages: 7 })).page_count, 7);
  assert.equal(readingOf(await readPdf(w, i2([{ page: 0, text: "a" }]), {}, { pages: 0 })).page_count, null);
  const imgs = readingOf(await readPdf(w, i2([{ page: 0, text: "a" }]), {}, { images: [{ page: 0, rect: [1, 2, 3, 4], name: "x" }] }));
  assert.deepEqual(imgs.container_extent, { container: "pdf", levels: ["images"], images: [{ page: 0, rect: [1, 2, 3, 4] }] });
  const why = readingOf(await readPdf(w, i2([{ page: 0, text: "a" }]), {}, { images: null, imagesWhy: "walk did not finish" }));
  assert.equal(why.container_extent?.images, null);
  assert.equal(why.container_extent?.images_why, "walk did not finish");
  const noneAnswered = await withEntry({ format: "t13", text: async () => ({ ok: true, document: "a", counts: { chars: 1, undetermined: 0 }, undetermined: [] }) },
    async () => { const d = await hold(w.evidence, "t13 bytes"); return readingOf(await w.read(doc({ digest: d, format: "t13" }))); });
  assert.equal(noneAnswered.container_extent, null, "present and null: an entry answered and itemised nothing");
  const html = readingOf(await readHtml(w, "<html><body>x</body></html>", { headers: [] }));
  assert.deepEqual(html.container_extent, { container: "html", levels: ["paragraphs"], sheets: null, paragraphs: 1, slides: null }, "no entry answered: only the paragraph count (R63)");
  const deck = await withEntry({ format: "pptx", text: async () => ({ ok: true, document: "s1", slides: [{ slide: 1, text: "s1", shapes: 3 }, { slide: 3, text: "s3", shapes: "x" }],
      deckLength: 4, tables: [], counts: { chars: 2, undetermined: 0 }, undetermined: [] }) },
    async () => { const d = await hold(w.evidence, "pptx bytes"); return w.read(doc({ digest: d, format: "pptx", ct: "application/x" })); });
  assert.deepEqual(readingOf(deck).container_extent?.slides, [{ shapes: 3 }, { shapes: null }, { shapes: null }, { shapes: null }]);
  assert.equal(readingOf(deck).container_extent?.deckLength, 4);
  assert.deepEqual(readingOf(deck).container_extent?.tables, []);
  const sheet = await withEntry({ format: "xlsx", text: async () => ({ ok: true, document: "a", sheets: [{ name: "S", rows: 10, cols: 2.5, usedRows: 3, usedCols: 2, text: "a" }],
      counts: { chars: 1, undetermined: 0 }, undetermined: [] }) },
    async () => { const d = await hold(w.evidence, "xlsx bytes"); return w.read(doc({ digest: d, format: "xlsx", ct: "application/x" })); });
  assert.deepEqual(readingOf(sheet).container_extent?.sheets, [{ name: "S", rows: 10, cols: null, usedRows: 3, usedCols: 2 }]);
});

test("R13: dialect absent when no entry answered a decoding choice, null when it could not state one, else readingDialect's shape; a throwing signature leaves it absent", async () => {
  const w = fresh();
  const pdf = readingOf(await readPdf(w, i2([{ page: 0, text: "a" }])));
  assert.equal("dialect" in pdf, false);
  /** @param {unknown} dialect */
  const mk = (dialect) => withEntry({ format: "t14", text: async () => ({ ok: true, document: "a", paragraphs: [{ para: 0, text: "a" }], counts: { chars: 1, undetermined: 0 }, undetermined: [], dialect }) },
    async () => { const d = await hold(w.evidence, "t14 " + Math.random()); return readingOf(await w.read(doc({ digest: d, format: "t14" }))); });
  assert.equal((await mk(null)).dialect, null);
  /* K4877: the shape is format-registry's own projection (its R15 as amended), asked of it, never a hand copy of its keys (K3268) */
  const emittedDialect = { delimiter: ",", encoding: "utf-8" };
  assert.deepEqual((await mk(emittedDialect)).dialect, readingDialectOf(emittedDialect));
  /* text read at intake: the entry's dialect signature over the same bytes; a throwing one leaves the key absent */
  const txt = "a;b\n1;2\n";
  const d = await hold(w.evidence, txt);
  const thrown = await withEntry({ format: "t14b", dialect: () => { throw new Error("x"); } },
    () => w.read(doc({ digest: d, format: "t14b", ct: "text/plain", fromText: true, headers: [] })));
  assert.equal("dialect" in readingOf(thrown), false);
  const said = await withEntry({ format: "t14b", dialect: () => ({ delimiter: ";", encoding: "utf-8" }) },
    () => w.read(doc({ digest: d, format: "t14b", ct: "text/plain", fromText: true, headers: [] })));
  const saidDialect = readingOf(said).dialect;   /* readingDialect's shape, read member by member */
  assert.equal(saidDialect && typeof saidDialect === "object" && "delimiter" in saidDialect ? saidDialect.delimiter : undefined, ";");
});

test("R14: the reading's provenance is composed at one site over exactly the text the reader was handed; text read at intake names the plane with tier null", async () => {
  const w = fresh();
  const html = CAL(ROW("2101", "City Council", "7/15/2026"));
  const r = readingOf(await readHtml(w, html));
  assert.equal(r.provenance?.scheme, "reading-provenance/1");
  assert.equal(r.provenance?.text_tier, null);
  assert.equal(r.provenance?.producers[0]?.member, "plane");
  assert.equal(r.provenance?.text_sha256, sha(html));
  const p = readingOf(await readPdf(w, i2([{ page: 0, text: "Hello" }])));
  assert.equal(p.provenance?.text_tier, 1);
  assert.equal(p.provenance?.pages?.[0]?.member, "plane");
  const failed = readingOf(await fresh({ evidence: null }).read(doc({ digest: "a".repeat(64) })));
  assert.equal(failed.provenance?.text_sha256, null);
});

test("R15 R21 R47: text units one per page, paragraph or slide holding a glyph, the producer's numbering; the wire's budget with each unit charged its bytes plus the envelope; a unit over the cap carried as its chunks, never cut; every unit left out named; absent and empty differ", async () => {
  const w = fresh();
  const out = await readPdf(w, i2([{ page: 3, text: "three" }, { page: 4, text: "   " }, { page: 5, text: "five" }]));
  assert.deepEqual(out.text_units?.map((u) => [u.extent.kind, u.extent.page, u.seq]), [["pdf-page", 3, 0], ["pdf-page", 5, 2]]);
  assert.equal(out.text_units?.[0]?.extent.rect, null);
  const big = "x".repeat(CAPTURE_TEXT_UNIT_CAP + 10);
  /** @param {number} n */
  const para = (n) => ({ para: n, text: big });
  const many = await withEntry({ format: "t16", text: async () => ({ ok: true, document: "d", paragraphs: [0, 1, 2, 3, 4].map(para), counts: { chars: 1, undetermined: 0 }, undetermined: [] }) },
    async () => { const d = await hold(w.evidence, "t16"); return w.read(doc({ digest: d, format: "t16" })); });
  /* fix round 9 (R15 amended, R47; G128d): a unit over the cap is carried as its chunks, never cut; a chunk past the budget is
     left out and named */
  assert.ok(many.text_units && many.text_units_over_bound !== undefined && many.text_units_skipped, "the answer states its units, those over the bound and those left out");
  assert.ok(many.text_units.every((u) => !u.truncated && u.text.length <= CAPTURE_TEXT_UNIT_CAP && Number.isInteger(u.extent.run)));
  assert.equal(many.text_units.length + many.text_units_over_bound, 10, "five paragraphs, two chunks each");
  assert.ok(many.text_units_over_bound > 0);
  assert.equal(many.text_units_skipped.reduce((n, r) => n + r.units, 0), many.text_units_over_bound);
  const noUnits = await readPdf(w, i2([{ page: 0, text: " " }]));
  assert.equal("text_units" in noUnits, false, "no unit list is absent, never an empty list");
  const slides = await withEntry({ format: "t16s", text: async () => ({ ok: true, document: "s", slides: [{ slide: 1, text: "one" }], counts: { chars: 3, undetermined: 0 }, undetermined: [] }) },
    async () => { const d = await hold(w.evidence, "t16s"); return w.read(doc({ digest: d, format: "t16s" })); });
  assert.deepEqual(slides.text_units?.[0]?.extent, { kind: "slide-shape", slide: 1, shape: null });
});

test("R15 R21: a workbook's unit is its sheet, a sheet-range at the used range its reader names; a sheet with no named range, or no glyph, is no unit; the real csv entry's sheet is one sheet-range unit", async () => {
  const w = fresh();
  /** @param {string} sheet @param {string} range */
  const rng = (sheet, range) => ({ kind: "sheet-range", ref: `${sheet}!${range}`, sheet, range });
  const out = await withEntry({ format: "t16x", text: async () => ({ ok: true, container: "xlsx", document: "a\nc",
      sheets: [{ sheet: 0, name: "Budget", text: "a\tb", range: rng("Budget", "A1:B3") },
               { sheet: 1, name: "Blank", text: "  ", range: rng("Blank", "A1:A1") },
               { sheet: 2, name: "Unmeasured", text: "has words", range: null },
               { sheet: 3, name: "Notes", text: "c", range: rng("Notes", "A1:A9") }],
      counts: { chars: 3, undetermined: 0 }, undetermined: [] }) },
    async () => { const d = await hold(w.evidence, "t16x bytes"); return w.read(doc({ digest: d, format: "t16x", ct: "application/x" })); });
  assert.deepEqual(out.text_units, [
    { extent: { kind: "sheet-range", sheet: "Budget", range: "A1:B3" }, seq: 0, text: "a\tb", kind: "body" },
    { extent: { kind: "sheet-range", sheet: "Notes", range: "A1:A9" }, seq: 3, text: "c", kind: "body" }]);   /* R47: kind */
  /* a sheet list whose reader named no range at all: no unit, and the list is absent */
  const unnamed = await withEntry({ format: "t16y", text: async () => ({ ok: true, document: "x", sheets: [{ name: "S", text: "x", range: null }],
      counts: { chars: 1, undetermined: 0 }, undetermined: [] }) },
    async () => { const d = await hold(w.evidence, "t16y bytes"); return w.read(doc({ digest: d, format: "t16y", ct: "application/x" })); });
  assert.equal("text_units" in unnamed, false);
  /* the real csv entry, read and written: the index holds the sheet as a sheet-range unit and says whole */
  const csv = "name,place\nAna,Hall\nBo,Park\n";
  const d = await hold(w.evidence, csv);
  const r = await w.read(doc({ digest: d, bytes: csv.length, ct: "text/csv", format: "csv", fromText: true, headers: [["content-type", "text/csv"]] }));
  assert.equal(r.text_units?.length, 1);
  assert.equal(r.text_units?.[0]?.extent.kind, "sheet-range");
  assert.match(stated(r.text_units?.[0]?.extent.range), /^A1:B3$/);
});

test("R16: nothing about the source is fetched: tiers 2 and 3 are reached only through their bindings, with the capture's digest and store", async () => {
  const w = fresh();
  const orig = globalThis.fetch;
  let fetched = 0;
  globalThis.fetch = async () => { fetched++; return new Response("no"); };
  try {
    /** @type {Marker} */
    const bad = { page: 0, reason: "no_tounicode", count: 1 };
    const pdf = member(() => ({ ok: true, text: i2([{ page: 0, text: "" }]) }));
    const ocr = member(() => ocrAnswer([0]));
    const d = await hold(w.evidence, "%PDF r17");
    await withEntry(pdfEntry(i2([{ page: 0, text: "", undetermined: [bad, bad, noText(0)] }])),
      () => w.read(doc({ digest: d, format: "pdf", ct: "application/pdf", locator: "https://source.example/doc.pdf" }),
                     { storeName: "ns1", env: { PDF_WORKER: pdf, OCR_WORKER: ocr } }));
    assert.equal(fetched, 0);
    for (const c of [...pdf.calls, ...ocr.calls]) { assert.equal(c.body.capture_sha, d); assert.equal(c.body.store, "ns1"); }
  } finally { globalThis.fetch = orig; }
});

test("R24: every recogniser runs over the jurisdiction view the caller hands in (extraction R18 composes it), never a view of its own", async () => {
  const w = fresh();
  const memo = "OFFICER'S MEMORANDUM\nPROPOSAL\nThe Officer Proposes that the Selectboard adopt P.E.B.L. 4.\nCOSTS\nNone.\nCONSULTATION\nThe Harbour Commission.\n";
  const d = await hold(w.evidence, memo);
  const ctx = { headers: {}, locator: "https://a.example/x", content_type: "text/plain", text: memo };
  const view = combine(["test-port-ellery"]).view;
  const withView = doctypeFor({ headers: ctx.headers, locator: ctx.locator, content_type: ctx.content_type, text: ctx.text,
                                handler: identify(ctx).handler, view });
  const withEmpty = doctypeFor({ headers: ctx.headers, locator: ctx.locator, content_type: ctx.content_type, text: ctx.text,
                                 handler: identify(ctx).handler, view: combine([]).view });
  assert.notEqual(withView.type.key, withEmpty.type.key, "the fixture separates the two views");
  w.profiles = ["test-port-ellery"];
  assert.deepEqual(w.view(), view);
  const r = readingOf(await w.read(doc({ digest: d, format: "undetermined", ct: "text/plain", fromText: true, headers: [] })));
  assert.equal(r.content_type, withView.type.key);
  w.profiles = [];
  const e = readingOf(await w.read(doc({ digest: d, format: "undetermined", ct: "text/plain", fromText: true, headers: [] })));
  assert.equal(e.content_type, withEmpty.type.key);
  /* R22 is proven over the module's whole outward text against jurisdictions' full place list: text-units.test.mjs */
});

test("R3 R11 (N253): image_unread markers count no undecoded character: a photo page whose only residue is its unread images does not escalate to tier 2, and its text reads determined", async () => {
  const w = fresh();
  const images = Array.from({ length: 20 }, (_, i) => unreadImage(0, [0, i * 10, 100, i * 10 + 9]));
  const t1 = i2([{ page: 0, text: "Photo caption", undetermined: images }]);
  assert.ok(t1.counts.undetermined > "Photocaption".length, "the markers outnumber the glyphs");
  const pdf = member(() => { throw new Error("tier 2 must not be asked for a photo page"); });
  const out = await readPdf(w, t1, { env: { PDF_WORKER: pdf } });
  assert.equal(pdf.calls.length, 0);
  assert.equal(readingOf(out).text_tier, 1);
  assert.equal(readingOf(out).read_from_text, true, "readText is handed the decode view");
  assert.doesNotMatch(readingOf(out).basis, /tier 1 read essentially nothing/);
  /* control: the same page with undecoded glyph markers in their place escalates */
  const garbled = i2([{ page: 0, text: "Photo caption", undetermined: images.map(() => ({ page: 0, reason: "no_tounicode", count: 1 })) }]);
  const asked = member(() => ({ ok: true, text: i2([{ page: 0, text: "" }]) }));
  await readPdf(w, garbled, { env: { PDF_WORKER: asked } });
  assert.equal(asked.calls.length, 1);
});

test("R8 (N253): a page tier 2 wins keeps its image_unread markers once, through text-chain's merge, the reading's marker list stating each", async () => {
  const w = fresh();
  /** @type {Marker} */
  const bad = { page: 0, reason: "no_tounicode", count: 1 };
  const img = unreadImage(0, [1, 2, 3, 4]);
  const t1 = i2([{ page: 0, text: "", undetermined: [bad, bad, bad, img] }]);
  /* tier 2 states the same image itself: carried once, never twice */
  for (const t2own of [[], [img]]) {
    const pdf = member(() => ({ ok: true, text: i2([{ page: 0, text: "decoded well by tier two", undetermined: t2own }]) }));
    const out = await readPdf(w, t1, { env: { PDF_WORKER: pdf } });
    assert.equal(readingOf(out).text_tier, 2);
    assert.equal(readingOf(out).provenance?.pages?.[0]?.tier, 2);
    const u = out.text_units?.[0];
    assert.equal(u?.text, "decoded well by tier two");
  }
  /* the marker list of the text the reader is handed (tier2Escalate, R23): each image_unread stated once */
  for (const t2own of [[], [img]]) {
    const t2 = await tier2Escalate({ PDF_WORKER: member(() => ({ ok: true, text: i2([{ page: 0, text: "decoded well by tier two", undetermined: t2own }]) })) },
                                   { sha: "d", storeName: "bio", text: structuredClone(t1) });
    assert.deepEqual(t2.text?.pages?.[0]?.undetermined?.filter((x) => x.reason === "image_unread"), [img], `tier 2 stating ${t2own.length}`);
  }
});

test("R12 R21 (N100): page_boxes follows page_count's rule: pdf-reader's boxes as it answered them, null when the structure answered none or one this wire cannot read whole, null for an entry with no structure, absent where no entry answered", async () => {
  const w = fresh();
  const pageBoxes = { boxes: [{ media_box: [0, 0, 612, 792], w: 612, h: 792, rotate: 0 }, { media_box: [10, 10, 400, 300], w: 390, h: 290, rotate: 90 }],
                      of_page: [0, 1, null, 0] };
  /** @param {I2Text} text @param {unknown} pb @returns {TestEntry} */
  const withBoxes = (text, pb) => ({ format: "pdf", structure: async () => ({ ok: true, text: structuredClone(text), pages: 4, notes: [], pageBoxes: pb }) });
  /** @param {unknown} pb */
  const readWith = async (pb) => { const d = await hold(w.evidence, "%PDF boxes " + Math.random());
    return readingOf(await withEntry(withBoxes(i2([{ page: 0, text: "a" }]), pb), () => w.read(doc({ digest: d, format: "pdf", ct: "application/pdf" })))); };
  assert.deepEqual((await readWith(pageBoxes)).page_boxes, pageBoxes);
  assert.equal((await readWith(undefined)).page_boxes, null, "no boxes answered");
  assert.equal((await readWith({ boxes: [{ media_box: [0, 0, 0, 10] }], of_page: [0] })).page_boxes, null, "a box with no area: none, never a partial list");
  assert.equal((await readWith({ boxes: [{ media_box: [0, 0, 10, 10] }], of_page: [0, 3] })).page_boxes, null, "an index to no box");
  const office = await withEntry({ format: "t13b", text: async () => ({ ok: true, document: "a", paragraphs: [{ para: 0, text: "a" }], counts: { chars: 1, undetermined: 0 }, undetermined: [] }) },
    async () => { const d = await hold(w.evidence, "t13b bytes"); return readingOf(await w.read(doc({ digest: d, format: "t13b" }))); });
  assert.equal(office.page_boxes, null);
  assert.equal(office.page_count, null);
  const html = readingOf(await readHtml(w, "<html><body>x</body></html>", { headers: [] }));
  assert.equal("page_boxes" in html, false, "absent where page_count is absent");
  assert.equal("page_count" in html, false);
  const failedEarly = readingOf(await fresh({ evidence: null }).read(doc({ digest: "a".repeat(64) })));
  assert.equal("page_boxes" in failedEarly, false);
});

test("R17 R21 (N139): a reading whose text was classified carries text_chars, text_glyphs and text_undetermined over exactly the text the reader was handed, image_unread not counted; a bare string gives null residue; no text, no keys", async () => {
  const w = fresh();
  const t = i2([{ page: 0, text: "  ab c  " }, { page: 1, text: "", undetermined: [noText(1), unreadImage(1)] }]);
  const r = readingOf(await readPdf(w, t));
  assert.deepEqual(textCounts(r), [t.counts.chars, 3, 1]);
  /* a scan read to nothing: zero glyphs, a residue */
  const scan = readingOf(await readPdf(w, i2([{ page: 0, text: "", undetermined: [noText(0)] }])));
  assert.deepEqual(textCounts(scan), [0, 0, 1]);
  /* a text that states no figure: null, never a zero */
  const bare = await withEntry({ format: "t60", text: async () => ({ ok: true, paragraphs: [{ para: 0, text: "x" }], undetermined: [] }) },
    async () => { const d = await hold(w.evidence, "t60"); return readingOf(await w.read(doc({ digest: d, format: "t60" }))); });
  assert.deepEqual(textCounts(bare), [null, null, null]);
  /* text read at intake: a bare string */
  const html = CAL(ROW("2101", "City Council", "7/15/2026"));
  const h = readingOf(await readHtml(w, html));
  const [hChars, hGlyphs, hUndetermined] = textCounts(h);
  assert.deepEqual([hChars, hUndetermined], [html.length, null]);
  assert.ok(typeof hGlyphs === "number" && Number.isInteger(hGlyphs) && hGlyphs > 0);
  /* no text: none of the three keys */
  const none = readingOf(await fresh({ evidence: null }).read(doc({ digest: "a".repeat(64) })));
  for (const k of ["text_chars", "text_glyphs", "text_undetermined"]) assert.equal(k in none, false, k);
  const threw = await withEntry({ format: "t60b", text: async () => { throw new Error("x"); } },
    async () => { const d = await hold(w.evidence, "t60b"); return readingOf(await w.read(doc({ digest: d, format: "t60b" }))); });
  assert.equal("text_chars" in threw, false);
});

test("R3 (N253): a scan marker is any of no_text_layer, image_content_unread, image_content_undetermined: a document whose remaining markers are all scan markers does not escalate", async () => {
  const w = fresh();
  for (const reason of ["no_text_layer", "image_content_unread", "image_content_undetermined"]) {
    const marks = [0, 1, 2].map(/** @returns {FixtureMarker} */ () => ({ page: 0, reason, font: null, codes: null, count: 1 }));
    const pdf = member(() => { throw new Error(`tier 2 asked for ${reason}`); });
    await readPdf(w, i2([{ page: 0, text: "", undetermined: [...marks, unreadImage(0)] }]), { env: { PDF_WORKER: pdf } });
    assert.equal(pdf.calls.length, 0, reason);
  }
});
