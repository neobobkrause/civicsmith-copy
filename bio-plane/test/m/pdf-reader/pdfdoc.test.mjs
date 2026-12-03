/* pdf-reader: requirement-named tests for the PdfDoc reader and the module's
 * invariants (build/requirements/pdf-reader.md R18-R25, R27-R29, R37), at the
 * module's interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PdfDoc, openPdf, extractPdfStructure, pdfPageImages, pageShowsText, PRODUCER_DETERMINATIONS,
} from "../../../src/pdfstructure.mjs";
import { build, doc, merged, flate, flateRaw, bytesOf } from "./pdf.mjs";

/** @import { PdfValue, PdfMap, PdfRef, PdfString, PdfRevisionObject } from "../../../src/pdfstructure.mjs" */
/** @import { Objs, StreamBody } from "./pdf.mjs" */

/** @param {number} n @returns {PdfRef} */
const ref = (n) => ({ t: "ref", n, g: 0 });
/* The test's readers of the module's answers: each gives the part a test reads, or nothing where the value has no such
   part (where reading the part itself would have thrown), so the assertion on it fails as it did. */
/** A document `openPdf` opened; bytes it refuses fail the test.
 * @param {unknown} bytes @returns {Promise<PdfDoc>} */
const opened = async (bytes) => {
  const d = await openPdf(bytes);
  if (!d) assert.fail("openPdf refused the bytes");
  return d;
};
/** @param {PdfValue | undefined} v @returns {string | undefined} a name's or a string's text */
const vOf = (v) => (v !== null && typeof v === "object" && (v.t === "name" || v.t === "str") ? v.v : undefined);
/** @param {PdfValue | undefined} v @returns {Uint8Array | undefined} a string's bytes */
const rawOf = (v) => (v !== null && typeof v === "object" && v.t === "str" ? v.raw : undefined);
/** @param {PdfValue | undefined} v @returns {PdfValue[] | undefined} an array's items */
const itemsOf = (v) => (v !== null && typeof v === "object" && v.t === "arr" ? v.items : undefined);
/** @param {PdfValue | undefined} v @returns {PdfMap | undefined} a dictionary's entries */
const mapOf = (v) => (v !== null && typeof v === "object" && v.t === "dict" ? v.map : undefined);
/** @param {PdfValue | undefined} v @returns {PdfString} the value, which must be a string */
const strValue = (v) => {
  if (v === null || typeof v !== "object" || v.t !== "str") assert.fail("not a string value");
  return v;
};
/** @param {Uint8Array | null | undefined} u8 @returns {Uint8Array} the bytes, which must be there */
const present = (u8) => {
  if (!u8) assert.fail("no bytes");
  return u8;
};
/** @type {StreamBody} */
const IMG = { dict: "/Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8", data: "\x80" };

test("R18: new PdfDoc holds the bytes; scanTopLevel, loadObjectStreams and buildPageIndex are R8's three steps", async () => {
  const bytes = doc([{ content: "" }, { content: "" }]);
  const d = new PdfDoc(bytes);
  assert.equal(d.bytes, bytes);
  assert.equal(d.pageCount, 0);
  assert.equal(d.dictOf(ref(100)), null);   // nothing read yet
  d.scanTopLevel();
  assert.equal(vOf(d.dictOf(ref(100))?.Type), "Page");
  await d.loadObjectStreams();
  d.buildPageIndex();
  assert.equal(d.pageCount, 2);
  assert.equal(vOf(d.pageDict(1)?.Type), "Page");
});

test("R19: pageCount is 0 before buildPageIndex and for a document with no pages, else the page-order length", async () => {
  const d = new PdfDoc(doc([{ content: "" }, { content: "" }, { content: "" }]));
  d.scanTopLevel(); await d.loadObjectStreams();
  assert.equal(d.pageCount, 0);
  d.buildPageIndex();
  assert.equal(d.pageCount, 3);
  const none = await opened(build({ 1: "<< /Type /Catalog /Pages 2 0 R >>", 2: "<< /Type /Pages /Kids [] >>" }));
  assert.equal(none.pageCount, 0);
  assert.equal(none.pageDict(0), null);
});

test("R20: resolve follows a reference chain; unresolvable or cyclic chains are null; non-references pass through", async () => {
  const d = await opened(build({ 5: "6 0 R", 6: "7 0 R", 7: "42", 8: "9 0 R", 9: "8 0 R", 10: "/Name" }));
  assert.equal(d.resolve(ref(5)), 42);
  assert.deepEqual(d.resolve(ref(10)), { t: "name", v: "Name" });
  assert.equal(d.resolve(ref(99)), null);
  assert.equal(d.resolve(ref(8)), null);
  assert.equal(d.resolve(3), 3);
  assert.equal(d.resolve(true), true);
  assert.equal(d.resolve(null), null);
  assert.equal(d.resolve(undefined), null);
  /** @type {unknown} a string value as the test writes it, with no raw: handed in on purpose */
  const v = { t: "str", v: "x" };
  assert.doesNotThrow(() => assert.equal(d.resolve(v), v));
});

test("R21: dictOf gives a dict's or a stream's map, else null", async () => {
  const d = await opened(build({ 5: "<< /A 1 >>", 6: { dict: "/B 2", data: "x" }, 7: "12", 8: "[1 2]", 9: "5 0 R" }));
  assert.equal(d.dictOf(ref(5))?.A, 1);
  assert.equal(d.dictOf(ref(9))?.A, 1);
  assert.equal(d.dictOf(ref(6))?.B, 2);
  /** @type {(PdfValue | undefined)[]} */
  const notDicts = [ref(7), ref(8), ref(99), 3, null, undefined, { t: "name", v: "A" }];
  for (const v of notDicts) assert.equal(d.dictOf(v), null);
});

test("R22: streamRawBytes reads by an agreeing /Length, else scans to endstream; null for a non-stream or no endstream", async () => {
  const d = await opened(build({
    5: { data: "exact bytes" },
    6: { data: "wrong length", length: 3 },
    7: { data: "no length", length: null },
    8: { data: "count is 9 0 R", length: "9 0 R" },
    9: "14",
    10: "<< /Not /AStream >>",
  }));
  /** @param {number} n */
  const s = (n) => Buffer.from(present(d.streamRawBytes(d.resolve(ref(n))))).toString("latin1");
  assert.equal(s(5), "exact bytes");
  assert.equal(s(6), "wrong length");
  assert.equal(s(7), "no length");
  assert.equal(s(8), "count is 9 0 R");
  assert.equal(d.streamRawBytes(d.resolve(ref(10))), null);
  assert.equal(d.streamRawBytes(null), null);
  assert.equal(d.streamRawBytes(42), null);
  const open = await opened(build({ 5: { data: "never closed", length: null, noEnd: true } }, { trailer: "" }));
  assert.equal(open.streamRawBytes(open.resolve(ref(5))), null);
});

test("R22: streamDecoded: unfiltered raw; Flate (zlib or raw deflate), PNG-un-predicted; null for other filters or failure", async () => {
  const rows = "\x02\x01\x02\x03\x02\x01\x01\x01";          // PNG Up, 3 columns
  const d = await opened(build({
    5: { data: "plain" },
    6: { dict: "/Filter /FlateDecode", data: flate("zlib body") },
    7: { dict: "/Filter [/Fl]", data: flateRaw("raw body") },
    8: { dict: "/Filter /FlateDecode /DecodeParms << /Predictor 12 /Columns 3 >>", data: flate(rows) },
    9: { dict: "/Filter /DCTDecode", data: "\xff\xd8" },
    10: { dict: "/Filter [/FlateDecode /ASCIIHexDecode]", data: flate("x") },
    11: { dict: "/Filter /FlateDecode", data: "not deflate at all" },
    12: { dict: "/Filter /FlateDecode /DecodeParms [<< /Predictor 12 /Columns 3 >>]", data: flate(rows) },
  }));
  /** @param {number} n */
  const dec = async (n) => d.streamDecoded(d.resolve(ref(n)));
  /** @param {number} n */
  const txt = async (n) => Buffer.from(present(await dec(n))).toString("latin1");
  assert.equal(await txt(5), "plain");
  assert.equal(await txt(6), "zlib body");
  assert.equal(await txt(7), "raw body");
  assert.deepEqual([...present(await dec(8))], [1, 2, 3, 2, 3, 4]);
  assert.deepEqual([...present(await dec(12))], [1, 2, 3, 2, 3, 4]);
  for (const n of [9, 10, 11]) assert.equal(await dec(n), null, String(n));
  assert.equal(await d.streamDecoded(null), null);
});

test("R23: isEncrypted is true exactly when a /Filter /Standard dict carries a numeric /R; cached", async () => {
  const enc = await opened(build({ 5: "<< /Filter /Standard /V 1 /R 3 /O (o) /U (u) /P -4 >>" }));
  assert.equal(enc.isEncrypted(), true);
  assert.equal(enc.isEncrypted(), true);
  for (const five of ["<< /Filter /Standard /V 1 >>", "<< /Filter /Standard /R (3) >>",
                      "<< /Filter [/FlateDecode] /R 3 >>", "<< /Filter /FlateDecode /R 3 >>"]) {
    assert.equal((await opened(build({ 5: five }))).isEncrypted(), false, five);
  }
});

test("R24: pure — no network, no clock, and the same bytes always give the same output", async () => {
  const bytes = doc([{ content: "BT /F1 10 Tf (Hello) Tj ET q 10 0 0 10 0 0 cm /I Do Q", resources: "/Font << /F1 10 0 R >> /XObject << /I 20 0 R >>", extra: "/Annots [30 0 R]" }],
    { objs: { 20: IMG, 30: "<< /Subtype /Link /Rect [0 0 1 1] /A << /S /URI /URI (https://example.org/) >> >>", 91: "<< /Producer (Tesseract) >>" },
      trailer: "trailer\n<< /Root 1 0 R /Info 91 0 R >>\n" });
  const saved = { fetch: globalThis.fetch, now: Date.now, perf: performance.now };
  const boom = () => { throw new Error("impure call"); };
  globalThis.fetch = boom; Date.now = boom; performance.now = boom;
  try {
    const a = await extractPdfStructure(bytes);
    const b = await extractPdfStructure(bytes.slice());
    assert.deepEqual(a, b);
    const d = await opened(bytes);
    assert.deepEqual(await pdfPageImages(d, 0), await pdfPageImages(await opened(bytes), 0));
    assert.equal(await pageShowsText(d, d.pageDict(0)), true);
  } finally {
    globalThis.fetch = saved.fetch; Date.now = saved.now; performance.now = saved.perf;
  }
});

test("R25: a Flate stream with bytes after its end still decodes; the trailing-byte count is noted", async () => {
  const junk = new Uint8Array([...flate("BT /F1 10 Tf (kept) Tj ET"), ...bytesOf("\r\nJUNK")]);
  const r = await extractPdfStructure(doc([{ content: { dict: "/Filter /FlateDecode", data: junk } }]));
  assert.ok(r.ok);
  assert.equal(r.text.pages[0]?.text, "kept");
  assert.deepEqual(r.text.pages[0]?.undetermined, []);
  assert.deepEqual(r.notes.filter((n) => n.startsWith("flate_trailing_bytes")), ["flate_trailing_bytes:6"]);
  assert.deepEqual(r.images, []);
  const d = await opened(doc([{ content: { dict: "/Filter /FlateDecode", data: junk } }]));
  assert.equal(Buffer.from(present(await d.streamDecoded(d.resolve(ref(101))))).toString("latin1"), "BT /F1 10 Tf (kept) Tj ET");
});

test("R25: a page whose content cannot be read carries a page-level marker, never reads as blank", async () => {
  const whole = flate("BT /F1 10 Tf (lost) Tj ET");
  const truncated = whole.subarray(0, whole.length - 5);
  const r = await extractPdfStructure(doc([
    { content: { dict: "/Filter /FlateDecode", data: truncated } },
    { content: null, contents: "99 0 R" },
    { content: null, contents: "[97 0 R 98 0 R]" },
    { content: { dict: "/Filter /DCTDecode", data: "x" } },
    { content: null, contents: "" },
  ], { objs: { 97: { data: "" } } }));
  assert.ok(r.ok);
  const reasons = r.text.pages.map((p) => p.undetermined.map((m) => m.reason));
  assert.deepEqual(reasons, [["content_stream_undecodable"], ["content_stream_unresolvable"],
    ["content_stream_unresolvable"], ["content_stream_undecodable"], []]);
  for (const p of r.text.pages.slice(0, 4)) {
    assert.deepEqual(p.undetermined[0], { page: p.page, reason: p.undetermined[0]?.reason, font: null, codes: "", count: 0 });
  }
  assert.ok(r.notes.includes("content_stream_undecodable"));
});

test("R27: every undetermined, why and reason names its kind — never a bare false or empty standing for every cause", async () => {
  const objs = { 20: IMG, 21: "<< /Type /Font /Subtype /Type1 >>" };
  const fixtures = [
    doc([{ content: "BT (a) Tj /X 1 Tf (b) Tj /N 1 Tf (c) Tj ET", resources: "/Font << /N 21 0 R >>" }], { objs }),
    doc([{ content: "q 600 0 0 800 0 0 cm /I Do Q", resources: "/XObject << /I 20 0 R >>" }], { objs }),
    doc([{ content: { dict: "/Filter /FlateDecode", data: "bad" } }, { content: "/Gone Do" }], { objs }),
    doc([{ content: "", extra: "/Annots [30 0 R 31 0 R 32 0 R]" }],
      { objs: { 30: "<< /Subtype /Link /Dest /none >>", 31: "<< /Subtype /Link >>", 32: "<< /Subtype /FileAttachment /FS 99 0 R >>" } }),
  ];
  /** @param {unknown} v */
  const named = (v) => typeof v === "string" && /^[a-z][a-z0-9_]*[a-z0-9](:.*)?$/i.test(v);
  let seen = 0;
  for (const f of fixtures) {
    const r = await extractPdfStructure(f);
    assert.ok(r.ok);
    for (const m of r.text.undetermined) { assert.ok(named(m.reason), JSON.stringify(m)); seen++; }
    for (const l of r.links.filter((x) => x.partition === "undetermined")) { assert.ok(named(l.target.why), JSON.stringify(l)); seen++; }
    for (const l of r.links) if (l.anchor?.why !== null) { assert.ok(named(l.anchor?.why), JSON.stringify(l)); seen++; }
    if (r.images === null) { assert.ok(named(r.imagesWhy), r.imagesWhy ?? undefined); seen++; }
    assert.ok(named(r.text.producer.why) || r.text.producer.why === null);
    // a page with no text and no marker never showed text this reader could have read
    for (const p of r.text.pages) if (!p.text && !p.undetermined.length) {
      const d = await opened(f);
      assert.notEqual(await pageShowsText(d, d.pageDict(p.page)), true);
    }
  }
  assert.equal(seen, 13);
});

test("R28: producer.determination is only ever 'ocr' with a named engine, or 'undetermined' — never 'authored'", async () => {
  assert.deepEqual([...PRODUCER_DETERMINATIONS], ["ocr", "undetermined"]);
  assert.ok(Object.isFrozen(PRODUCER_DETERMINATIONS));
  const infos = ["<< /Producer (Tesseract) >>", "<< /Producer (Word Processor) /Creator (Author Tool) >>", "<< >>",
                 "<< /Creator (ABBYY) >>", "<< /Producer 7 >>"];
  for (const info of infos) {
    const read = await extractPdfStructure(doc([{ content: "BT /F1 10 Tf (typed by hand) Tj ET" }],
      { objs: { 91: info }, trailer: "trailer\n<< /Root 1 0 R /Info 91 0 R >>\n" }));
    assert.ok(read.ok);
    const { producer } = read.text;
    assert.ok(PRODUCER_DETERMINATIONS.includes(producer.determination), info);
    if (producer.determination === "ocr") {
      const ocr = producer.ocr;
      assert.ok(ocr !== null);
      assert.ok(ocr.engine && [producer.producer, producer.creator].includes(ocr.engine));
      assert.equal(producer.why, null);
    } else {
      assert.equal(producer.ocr, null);
      assert.ok(producer.why);
    }
  }
});

test("R29: the general parameters (0.25 em, 0.1 em, form depth 8, the OCR table) act on hand-built fixtures, with no jurisdiction supplied", async () => {
  /** @param {string} c @returns {Promise<string>} */
  const line = async (c) => {
    const r = await extractPdfStructure(doc([{ content: c }]));
    assert.ok(r.ok);
    return r.text.document;
  };
  assert.equal(await line("BT /F1 10 Tf 0 0 Td (ab) Tj 12.5 0 Td (cd) Tj ET"), "abcd");
  assert.equal(await line("BT /F1 10 Tf 0 0 Td (ab) Tj 12.6 0 Td (cd) Tj ET"), "ab cd");
  assert.equal(await line("BT /F1 10 Tf [(ab) -100 (cd)] TJ ET"), "abcd");
  assert.equal(await line("BT /F1 10 Tf [(ab) -101 (cd)] TJ ET"), "ab cd");
  /** @param {number} n */
  const chain = (n) => {
    /** @type {Record<number, { dict: string, data: string }>} */
    const objs = {};
    for (let k = 1; k <= n; k++) objs[19 + k] = { dict: `/Subtype /Form /Resources << /Font << /F1 10 0 R >> ${k < n ? `/XObject << /Fm ${20 + k} 0 R >>` : ""} >>`, data: k < n ? "/Fm Do" : "BT /F1 10 Tf (z) Tj ET" };
    return doc([{ content: "/Fm Do", resources: "/XObject << /Fm 20 0 R >>" }], { objs });
  };
  const eight = await extractPdfStructure(chain(8));
  assert.ok(eight.ok);
  assert.equal(eight.text.document, "z");
  const nine = await extractPdfStructure(chain(9));
  assert.ok(nine.ok);
  assert.equal(nine.text.undetermined[0]?.reason, "form_text_unread");
  const withInfo = await extractPdfStructure(doc([{ content: "" }], { objs: { 91: "<< /Producer (readiris 17) >>" }, trailer: "trailer\n<< /Root 1 0 R /Info 91 0 R >>\n" }));
  assert.ok(withInfo.ok);
  const p = withInfo.text.producer;
  assert.equal(p.ocr?.marker, "readiris");
});

/* R37: what `objects()` answers for a document, made comparable: the trailer as a
   plain object, and each listed object beside the value `resolve` gives for it. */
/** @param {PdfMap} m @returns {PdfMap} */
const plain = (m) => ({ ...m });
/** @param {PdfRevisionObject[]} list @returns {number[]} */
const nums = (list) => list.map((o) => o.num);

test("R37: objects() is the last trailer and every object reachable from it, each once, ascending, valued as resolve answers it", async () => {
  const bytes = build({
    1: "<< /Type /Catalog /Pages 2 0 R /Extra [5 0 R << /Deep 8 2 R >> 9 3 R 5 0 R] >>",
    2: "<< /Type /Pages /Kids [3 0 R] /Count 1 /Back 1 0 R >>",  // a cycle of dictionaries
    3: "<< /Type /Page /Parent 2 0 R /Contents 4 0 R >>",
    4: { data: "BT ET" },
    5: "6 0 R",                                                  // a chain of bare references
    6: "42",
    8: "<< /Old true >>",
    20: "<< /Producer (first revision) >>",
    30: "<< /Orphan true >>",
  }, { trailer: "trailer\n<< /Root 1 0 R /Info 20 0 R >>\n",
       tail: "8 2 obj\n0\nendobj\n9 3 obj\n<< /Gen 3 >>\nendobj\n21 0 obj\n<< /Producer (second) >>\nendobj\n"
           + "trailer\n<< /Root 1 0 R /Info 21 0 R /Prev 9 >>\n" });
  const d = await opened(bytes);
  const got = d.objects();
  assert.ok(got);
  assert.deepEqual(Object.keys(got).sort(), ["objects", "trailer", "unresolved"]);
  assert.deepEqual(plain(got.trailer), { Root: ref(1), Info: ref(21), Prev: 9 });
  // the earlier revision's /Info (20) and an object nothing names (30) are not reachable
  assert.deepEqual(nums(got.objects), [1, 2, 3, 4, 5, 6, 8, 9, 21]);
  for (const o of got.objects) {
    assert.deepEqual(Object.keys(o), ["num", "gen", "value"]);
    assert.equal(o.value, d.resolve({ t: "ref", n: o.num, g: o.gen }), `object ${o.num}`);
  }
  /** @param {number} n */
  const by = (n) => got.objects.find((o) => o.num === n);
  assert.deepEqual([by(5)?.value, by(6)?.value], [42, 42]);
  assert.deepEqual([by(8)?.gen, by(8)?.value], [2, 0]);  // the later definition wins, with its own generation
  assert.equal(by(9)?.gen, 3);
  assert.equal(by(1)?.gen, 0);
  assert.equal(Buffer.from(present(await d.streamDecoded(by(4)?.value))).toString("latin1"), "BT ET");
  assert.deepEqual(got.unresolved, []);
});

test("R37: an xref stream's own dict is the trailer when it is last; objects in an object stream are listed as any other", async () => {
  /** @type {[string, string]} */
  const inner = ["<< /Producer (packed) >>", "[62 0 R]"];
  const header = `60 0 61 ${inner[0].length + 1} `;
  /** @type {Objs} */
  const objs = {
    1: "<< /Type /Catalog /Pages 2 0 R /Meta 61 0 R >>",
    2: "<< /Type /Pages /Kids [] >>",
    62: "(loose)",
    70: { dict: `/Type /ObjStm /N 2 /First ${header.length} /Filter /FlateDecode`, data: flate(header + inner.join(" ")) },
    95: { dict: "/Type /XRef /Root 1 0 R /Info 60 0 R /W [1 2 1] /Size 96", data: "" },
  };
  const d = await opened(build(objs, { trailer: "" }));
  const got = d.objects();
  assert.ok(got);
  assert.deepEqual(plain(got.trailer), { Type: { t: "name", v: "XRef" }, Root: ref(1), Info: ref(60), W: { t: "arr", items: [1, 2, 1] }, Size: 96, Length: 0 });
  assert.deepEqual(nums(got.objects), [1, 2, 60, 61, 62]);   // neither the container (70) nor the xref stream (95)
  assert.equal(vOf(mapOf(got.objects[2]?.value)?.Producer), "packed");
  assert.equal(got.objects[2]?.gen, 0);
  assert.deepEqual(got.unresolved, []);
  // file order decides between the two shapes, as R10's choice does
  const classicFirst = (await opened(build(objs, { header: "%PDF-1.7\ntrailer\n<< /Root 2 0 R >>\n", trailer: "" }))).objects();
  assert.ok(classicFirst);
  assert.equal(vOf(plain(classicFirst.trailer).Type), "XRef");
  const classicLast = await opened(build(objs, { trailer: "trailer\n<< /Root 2 0 R >>\n" }));
  const lastFirstRead = classicLast.objects();
  assert.ok(lastFirstRead);
  assert.deepEqual(plain(lastFirstRead.trailer), { Root: ref(2) });
  const lastSecondRead = classicLast.objects();
  assert.ok(lastSecondRead);
  assert.deepEqual(nums(lastSecondRead.objects), [2]);
});

test("R37: every reference on those chains that cannot be resolved is listed once as {num, gen}", async () => {
  /** @type {StreamBody} */
  const bad = { dict: "/Type /ObjStm /N 1 /First 5 /Filter /FlateDecode", data: "not deflate" };  // would hold 61
  const d = await opened(build({
    1: "<< /Type /Catalog /Pages 2 0 R /A [99 3 R 99 3 R 61 0 R 80 0 R 82 0 R] /B << /C 83 0 R >> >>",
    2: "<< /Type /Pages /Kids [] /Again 99 3 R >>",
    70: bad,
    80: "81 0 R",   // a cycle of bare references: neither resolves
    81: "80 0 R",
    82: "null",     // resolves to nothing
    83: "<< /Next 84 1 R >>",
  }, { trailer: "trailer\n<< /Root 1 0 R /Encrypt 98 0 R >>\n" }));
  const got = d.objects();
  assert.ok(got);
  assert.deepEqual(nums(got.objects), [1, 2, 83]);
  assert.deepEqual(got.unresolved, [{ num: 61, gen: 0 }, { num: 80, gen: 0 }, { num: 81, gen: 0 },
    { num: 82, gen: 0 }, { num: 84, gen: 1 }, { num: 98, gen: 0 }, { num: 99, gen: 3 }]);
  for (const u of got.unresolved) assert.equal(d.resolve({ t: "ref", n: u.num, g: u.gen }), null);
});

test("R37: null when no trailer can be read; a long chain is walked whole; never throws", async () => {
  assert.equal((await opened(build({ 1: "<< /Type /Catalog >>" }, { trailer: "" }))).objects(), null);
  assert.equal((await opened(build({ 1: "<< /Type /Catalog >>" }, { trailer: "trailer\n[1 0 R]\n" }))).objects(), null);
  /** @type {Objs} */
  const chain = {};
  for (let k = 1; k <= 5000; k++) chain[k] = k < 5000 ? `<< /Next ${k + 1} 0 R >>` : "<< /End true >>";
  const long = (await opened(build(chain, { trailer: "trailer\n<< /Root 1 0 R >>\n" }))).objects();
  assert.ok(long);
  assert.equal(long.objects.length, 5000);
  assert.deepEqual(long.unresolved, []);
  const good = build({ 1: "<< /Type /Catalog /Pages 2 0 R >>", 2: "<< /Type /Pages /Kids [3 0 R] >>", 3: "<< /Type /Page /Parent 2 0 R >>" },
    { trailer: "trailer\n<< /Root 1 0 R /Size 4 >>\n" });
  for (let n = 0; n <= good.length; n += 3) {
    const d = await openPdf(good.subarray(0, n));
    const got = d && d.objects();
    assert.ok(got === null || (got && Array.isArray(got.objects) && Array.isArray(got.unresolved)), `cut at ${n}`);
  }
  let seed = 11;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 0xff;
  for (let k = 0; k < 40; k++) {
    const u = new Uint8Array([...bytesOf("%PDF-1.7\ntrailer << /Root 1 0 R >>\n"), ...new Uint8Array(300).map(rnd)]);
    const got = (await opened(u)).objects();
    assert.ok(got === null || Array.isArray(got.objects));
  }
  assert.doesNotThrow(() => new PdfDoc(good).objects());   // before any read step: answers, never throws
});

/* R38: a string value is {t:"str", v, raw}. `strOf` reads object 5's string; `again` writes `raw` back as a hex
   string into a fresh file and reads it, the trip a rewrite makes. */
/** @param {string} body @param {Objs} [objs] @returns {Promise<PdfString>} */
const strOf = async (body, objs = {}) => strValue((await opened(build(merged({ 5: body }, objs)))).resolve(ref(5)));
/** @param {Uint8Array} u8 */
const hexOf = (u8) => "<" + Buffer.from(u8).toString("hex") + ">";
/** @param {PdfString} s */
const again = async (s) => strOf(hexOf(s.raw));
const ALL = Uint8Array.from({ length: 256 }, (/** @type {unknown} */ _, /** @type {number} */ i) => i);
/** @param {Uint8Array | number[]} u8 */
const unitPerByte = (u8) => String.fromCharCode(...u8);

test("R38: a binary string's raw is its exact bytes, all 256 values, and survives a write-back of raw byte for byte", async () => {
  // every byte, octal-escaped in a literal and as hex digits
  const octal = "(" + [...ALL].map((b) => "\\" + b.toString(8).padStart(3, "0")).join("") + ")";
  for (const body of [octal, hexOf(ALL)]) {
    const s = await strOf(body);
    assert.deepEqual(Object.keys(s).sort(), ["raw", "t", "v"]);
    assert.equal(s.t, "str");
    assert.ok(s.raw instanceof Uint8Array);
    assert.deepEqual(s.raw, ALL);
    assert.equal(s.v, unitPerByte(ALL));               // no FE FF mark: each byte one code unit, 0x80-0x9F included
    const back = await again(s);
    assert.deepEqual(back.raw, ALL);
    assert.equal(back.v, s.v);
  }
  // every byte written as itself between the parentheses, but the four the syntax reserves (\ ( ) CR), escaped
  const bytes = [...ALL].flatMap((b) => (b === 0x5c || b === 0x28 || b === 0x29 ? [0x5c, b] : b === 0x0d ? [0x5c, 0x72] : [b]));
  const d = await opened(build({ 5: Buffer.from([0x28, ...bytes, 0x29]).toString("latin1") }));
  const lit = strValue(d.resolve(ref(5)));
  assert.deepEqual(lit.raw, ALL);
  assert.deepEqual((await again(lit)).raw, ALL);
  // a binary /ID in the trailer and an encryption dict's /O, /U read as bytes too
  const id = Uint8Array.from([0x80, 0x9f, 0x00, 0xfe, 0xff, 0x0d, 0x0a, 0x8d]);
  const t = (await opened(build({ 1: "<< /Type /Catalog >>", 7: `<< /Filter /Standard /R 3 /O ${hexOf(id)} /U (\\200\\237\\000) >>` },
    { trailer: `trailer\n<< /Root 1 0 R /ID [${hexOf(id)} (\\200\\237)] >>\n` }))).objects();
  assert.ok(t);
  assert.deepEqual(rawOf(itemsOf(t.trailer.ID)?.[0]), id);
  assert.deepEqual(rawOf(itemsOf(t.trailer.ID)?.[1]), Uint8Array.from([0x80, 0x9f]));
  const enc = (await opened(build({ 7: `<< /Filter /Standard /R 3 /O ${hexOf(id)} /U (\\200\\237\\000) >>` }))).dictOf(ref(7));
  assert.deepEqual([rawOf(enc?.O), rawOf(enc?.U)], [id, Uint8Array.from([0x80, 0x9f, 0x00])]);
});

test("R38: a literal's escapes are decoded per the PDF syntax, and an unescaped end-of-line is one 0x0A", async () => {
  /** @type {[string, number[]][]} */
  const cases = [
    ["(\\n\\r\\t\\b\\f\\(\\)\\\\)", [0x0a, 0x0d, 0x09, 0x08, 0x0c, 0x28, 0x29, 0x5c]],
    ["(\\0\\12\\101\\1012\\777\\8)", [0x00, 0x0a, 0x41, 0x41, 0x32, 0xff, 0x38]],     // 1-3 octal digits; high bit dropped; \8 unknown
    ["(a\\q\\ b)", [0x61, 0x71, 0x20, 0x62]],                                            // unknown escape: the character, no backslash
    ["(a\\\nb\\\r\nc\\\rd)", [0x61, 0x62, 0x63, 0x64]],                                   // continuation: LF, CR LF, CR
    ["(a\nb\r\nc\rd\n\re)", [0x61, 0x0a, 0x62, 0x0a, 0x63, 0x0a, 0x64, 0x0a, 0x0a, 0x65]], // EOL: LF, CR LF, CR each one 0x0A; LF CR two
    ["(x(y(z))w)", [...Buffer.from("x(y(z))w")]],                                          // balanced parentheses kept
    ["()", []],
  ];
  for (const [body, want] of cases) {
    const s = await strOf(body);
    assert.deepEqual(s.raw, Uint8Array.from(want), body);
    assert.equal(s.v, unitPerByte(want), body);
    assert.deepEqual((await again(s)).raw, s.raw, body);
  }
  // an unterminated literal reads to the end of what is there and never throws
  const d = await opened(bytesOf("%PDF-1.7\n5 0 obj\n(abc\\"));
  assert.deepEqual(rawOf(d.resolve(ref(5))), Uint8Array.from([0x61, 0x62, 0x63]));
});

test("R38: an odd-length hex string's final digit is read as followed by 0; whitespace between digits is skipped", async () => {
  /** @type {[string, number[]][]} */
  const hexCases = [["<901fa>", [0x90, 0x1f, 0xa0]], ["<7>", [0x70]], ["<>", []], ["< 41 4 2\n43\t>", [0x41, 0x42, 0x43]],
                    ["<FEFF00>", [0xfe, 0xff, 0x00]], ["<fEfF004>", [0xfe, 0xff, 0x00, 0x40]]];
  for (const [body, want] of hexCases) {
    const s = await strOf(body);
    assert.deepEqual(s.raw, Uint8Array.from(want), body);
    const back = await again(s);
    assert.deepEqual(back.raw, s.raw, body);
    assert.equal(back.v, s.v, body);
  }
  assert.equal((await strOf("<901fa>")).v, "\x90\x1f\xa0");
  // an odd-length UTF-16 string: its text has the whole units, its raw every byte
  const odd = await strOf("<FEFF00410042C3>");
  assert.equal(odd.v, "AB");
  assert.deepEqual(odd.raw, Uint8Array.from([0xfe, 0xff, 0x00, 0x41, 0x00, 0x42, 0xc3]));
  assert.deepEqual((await again(odd)).raw, odd.raw);
});

test("R38: after FE FF the text is UTF-16BE, surrogate pairs included; the mark alone is the whole of the rule", async () => {
  const text = "Ünïcødé ✓ \u{1F600} \u0080\u009f";
  /** @type {Uint8Array} */
  const be = Buffer.from(text, "utf16le").swap16();
  const raw = Uint8Array.from([0xfe, 0xff, ...be]);
  for (const body of [hexOf(raw), "(" + [...raw].map((b) => "\\" + b.toString(8).padStart(3, "0")).join("") + ")"]) {
    const s = await strOf(body);
    assert.equal(s.v, text);
    assert.deepEqual(s.raw, raw);
    const back = await again(s);
    assert.deepEqual(back.raw, raw);
    assert.equal(back.v, text);
  }
  // FF FE (little-endian mark) and FE alone are not the mark: one unit per byte
  assert.equal((await strOf("<FFFE4100>")).v, "\xff\xfe\x41\x00");
  assert.equal((await strOf("<FE41>")).v, "\xfeA");
  assert.equal((await strOf("<FEFF>")).v, "");
});

test("R38: every string the reader answers carries raw: in arrays, dicts, object streams, and those the services read", async () => {
  const inner = "<< /S (\\200in) /A [<9f> (x)] >>";
  const header = "61 0 ";
  const d = await opened(build({
    1: "<< /Type /Catalog /Pages 2 0 R /Names << /Dests 40 0 R >> >>",
    2: "<< /Type /Pages /Kids [] >>",
    5: "<< /K (\\224) /L [(\\225) << /M <96> >>] >>",
    40: "<< /Names [(\\223dest\\224) [0 /Fit]] >>",
    70: { dict: `/Type /ObjStm /N 1 /First ${header.length} /Filter /FlateDecode`, data: flate(header + inner) },
  }));
  const m = d.dictOf(ref(5));
  const L = itemsOf(m?.L);
  assert.deepEqual([rawOf(m?.K), rawOf(L?.[0]), rawOf(mapOf(L?.[1])?.M)].map((r) => [...present(r)]), [[0x94], [0x95], [0x96]]);
  assert.deepEqual([vOf(m?.K), vOf(L?.[0]), vOf(mapOf(L?.[1])?.M)], ["\x94", "\x95", "\x96"]);
  const p = d.dictOf(ref(61));
  assert.deepEqual([[...present(rawOf(p?.S))], [...present(rawOf(itemsOf(p?.A)?.[0]))]], [[0x80, 0x69, 0x6e], [0x9f]]);
  assert.equal(vOf(p?.S), "\x80in");
  // the reader's own services read v as R38 states it: a named destination with 0x93/0x94 bytes resolves by it
  const r = await extractPdfStructure(doc([{ content: "", extra: "/Annots [30 0 R]" }],
    { catalog: "/Names << /Dests 40 0 R >>", objs: { 30: "<< /Subtype /Link /Rect [0 0 1 1] /Dest (\\223dest\\224) >>", 40: "<< /Names [(\\223dest\\224) [0 /Fit]] >>" } }));
  assert.ok(r.ok);
  const link = r.links[0];
  if (link?.partition !== "anchor") assert.fail(`the link is not an anchor: ${link?.partition}`);
  assert.deepEqual([link.partition, link.target.dest], ["anchor", "\x93dest\x94"]);
});

test("R22: streamDecoded answers a Promise and never rejects; streamRawBytes never throws", async () => {
  const d = await opened(build({ 5: { dict: "/Filter /FlateDecode /DecodeParms << /Predictor 12 /Columns 99999999999 /Colors -3 >>", data: flate("abcdef") } }));
  /** @type {unknown[]} values that are no stream, given on purpose */
  const bad = [undefined, null, 0, "x", {}, { t: "stream" }, { t: "stream", dict: null }, { t: "stream", dict: {}, start: -1 },
    { t: "stream", dict: {}, start: 1.5 }, { t: "stream", dict: {}, start: 1e12 }, { t: "stream", dict: { Filter: 5 }, start: 0 },
    { t: "stream", dict: { Length: { t: "ref", n: 1, g: 0 } }, start: "9" }];
  for (const v of bad) {
    await assert.doesNotReject(async () => {
      const p = d.streamDecoded(v);
      assert.ok(p instanceof Promise, JSON.stringify(v));
      assert.equal(await p, null, JSON.stringify(v) ?? String(v));
      assert.doesNotThrow(() => d.streamRawBytes(v));
    });
  }
  // parameters no row can satisfy still answer, never reject
  const extreme = d.streamDecoded(d.resolve(ref(5)));
  assert.ok(extreme instanceof Promise);
  const got = await extreme;
  assert.ok(got === null || got instanceof Uint8Array);
  // a PdfDoc over something that is not bytes reads nothing, and still answers
  const empty = new PdfDoc(undefined);
  assert.equal(await empty.streamDecoded({ t: "stream", dict: {}, start: 0 }), null);
  assert.equal(empty.streamRawBytes({ t: "stream", dict: {}, start: 0 }), null);
  // a well-formed stream still decodes to a Promise of its bytes
  const ok = await opened(build({ 5: { dict: "/Filter /FlateDecode", data: flate("fine") } }));
  const p = ok.streamDecoded(ok.resolve(ref(5)));
  assert.ok(p instanceof Promise);
  assert.equal(Buffer.from(present(await p)).toString("latin1"), "fine");
});
