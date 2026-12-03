/* doc-clean R10: a PDF copy writes every string from pdf-reader R38's `raw`, never rebuilt from its text `v`. Each
 * document is written by `fixtures.mjs`; the original and the copy are both read by pdf-reader (`openPdf`,
 * `objects`), never by this module, and every string the copy keeps is compared with the original's byte for byte. */
import "../../sandbox.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanDocument } from "../../../src/doc-clean/index.mjs";
import { openPdf } from "../../../src/pdfstructure.mjs";
import { makePdf } from "./fixtures.mjs";
/** @import { PdfMap, PdfRevision, PdfValue } from "../../../src/pdfstructure.mjs" */
/** @import { CleanAnswer } from "../../../src/doc-clean/index.mjs" */

/** @param {Uint8Array | number[]} bytes @returns {string} */
const hex = (bytes) => Buffer.from(bytes).toString("hex");
const BINARY = Array.from({ length: 256 }, (_, i) => i);
const C1 = Array.from({ length: 32 }, (_, i) => 0x80 + i);
/** @param {number} b @returns {string} */
const octal = (b) => "\\" + b.toString(8).padStart(3, "0");

/** Each string under test: the key it is written at, its source, and the bytes a conforming reader reads from it.
 *  @type {[string, string, number[]][]} */
const STRINGS = [
  ["Binary", `<${hex(BINARY)}>`, BINARY],
  ["BinaryLiteral", `(${BINARY.map(octal).join("")})`, BINARY],
  ["OddFEFF", "<FEFF004142>", [0xfe, 0xff, 0x00, 0x41, 0x42]],
  ["OddFEFFDigit", "<FEFF00414>", [0xfe, 0xff, 0x00, 0x41, 0x40]],
  ["OddFEFFLiteral", "(\\376\\377\\000A\\000)", [0xfe, 0xff, 0x00, 0x41, 0x00]],
  ["C1", `(${C1.map(octal).join("")})`, C1],
  ["C1Hex", `<${hex(C1)}>`, C1],
  ["Ascii", "(Budget item one)", [...Buffer.from("Budget item one", "latin1")]],
];

/** A one-page PDF carrying every string of `STRINGS` in its page dictionary, again in an array and in a nested
 *  dictionary, and again in an indirect dictionary the page refers to, with `/Info` so the copy is written.
 *  @returns {Uint8Array} */
function stringsPdf() {
  const direct = STRINGS.map(([k, src]) => `/${k} ${src}`).join(" ");
  return makePdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R ${direct} /List [${STRINGS.map(([, src]) => src).join(" ")}] /Nested << ${direct} >> /Held 5 0 R >>`,
    { dict: "<< >>", data: new TextEncoder().encode("q Q") },
    `<< ${direct} >>`,
    "<< /Author (Someone) >>",
  ], { trailer: "/Info 6 0 R" });
}

/** The members of `v`, a dictionary; a TypeError, as reading `v.map` and then a member of it would throw, where it
 *  is none.
 *  @param {PdfValue | undefined} v @returns {PdfMap} */
function mapOf(v) {
  if (typeof v === "object" && v !== null && v.t === "dict") return v.map;
  throw new TypeError("Cannot read properties of undefined: not a dictionary");
}

/** The page dictionary of `read`, the first object whose value is a dictionary of /Type /Page; a TypeError, as the
 *  property reads it stands for would throw, where `read` is null, an object's value is null, or no page is found.
 *  @param {PdfRevision | null} read @returns {PdfMap} */
function pageOf(read) {
  if (read === null) throw new TypeError("Cannot read properties of null (reading 'objects')");
  for (const o of read.objects) {
    const v = o.value;
    if (v === null) throw new TypeError("Cannot read properties of null (reading 't')");
    if (typeof v !== "object" || v.t !== "dict") continue;
    const type = v.map.Type;
    if (typeof type === "object" && type !== null && (type.t === "name" || type.t === "str") && type.v === "Page") return v.map;
  }
  throw new TypeError("Cannot read properties of undefined (reading 'value')");
}

/** Every string pdf-reader reads in `bytes`, by where it sits: `page.<key>`, `page.List.<i>`, `page.Nested.<key>`,
 *  `page.Held.<key>`, each its `raw` in hex.
 *  @param {unknown} bytes @returns {Promise<Map<string, string>>} */
async function stringsOf(bytes) {
  const doc = await openPdf(bytes);
  assert.ok(doc, "pdf-reader opens it");
  const read = doc.objects();
  if (read === null) throw new TypeError("Cannot read properties of null (reading 'unresolved')");
  assert.deepEqual(read.unresolved, []);
  /** @type {Map<number, PdfValue>} */
  const table = new Map(undefined);
  for (const o of read.objects) table.set(o.num, o.value);
  const page = pageOf(read);
  /** @type {Map<string, string>} */
  const out = new Map(undefined);
  /** @param {string} where @param {PdfValue | undefined} v */
  const take = (where, v) => {
    assert.equal(typeof v === "object" && v !== null ? v.t : undefined, "str", where);
    if (typeof v !== "object" || v === null || v.t !== "str") throw new TypeError(where); // never: asserted just above
    assert.ok(v.raw instanceof Uint8Array, where);
    out.set(where, hex(v.raw));
  };
  for (const [k] of STRINGS) {
    take(`page.${k}`, page[k]);
    take(`page.Nested.${k}`, mapOf(page.Nested)[k]);
    const held = page.Held;
    take(`page.Held.${k}`, mapOf(table.get(typeof held === "object" && held !== null && held.t === "ref" ? held.n : NaN))[k]);
  }
  const list = page.List;
  if (typeof list !== "object" || list === null || list.t !== "arr") throw new TypeError("Cannot read properties of undefined (reading 'forEach')");
  list.items.forEach((v, i) => take(`page.List.${i}`, v));
  return out;
}

/** `r.bytes`: the copy's bytes, undefined where the answer is no copy.
 *  @param {CleanAnswer} r @returns {Uint8Array | undefined} */
const bytesOf = (r) => (r.ok && !r.clean ? r.bytes : undefined);
/** `r.detail`: a refusal's text, undefined where the answer is no refusal.
 *  @param {CleanAnswer} r @returns {string | undefined} */
const detailOf = (r) => (r.ok ? undefined : r.detail);

test("R10 a PDF copy writes every string from its raw bytes: a binary string (0x00-0xFF), an odd-length FE FF string and a string holding 0x80-0x9F, as hex and as literal, each read back byte for byte, in a dictionary, an array, a nested and an indirect dictionary", async () => {
  const original = stringsPdf();
  const before = await stringsOf(original);
  for (const [k, , bytes] of STRINGS) assert.equal(before.get(`page.${k}`), hex(bytes), `the fixture's ${k} reads as intended`);
  const r = await cleanDocument(original);
  assert.equal(r.ok, true, detailOf(r));
  assert.equal(r.ok ? r.clean : undefined, false, "the trailer's /Info makes a copy");
  const after = await stringsOf(bytesOf(r));
  assert.deepEqual(after, before, "every string the copy keeps is the original's, byte for byte");
  for (const [k, , bytes] of STRINGS) {
    assert.equal(after.get(`page.${k}`), hex(bytes), k);
    assert.equal(after.get(`page.List.${STRINGS.findIndex(([x]) => x === k)}`), hex(bytes), `${k} in an array`);
  }
});

test("R10 negative control: an ASCII string is unchanged, its text and its bytes, and an odd-length FE FF string keeps its last byte where its text cannot", async () => {
  const r = await cleanDocument(stringsPdf());
  const doc = await openPdf(bytesOf(r));
  if (doc === null) throw new TypeError("Cannot read properties of null (reading 'objects')");
  const page = pageOf(doc.objects());
  const ascii = page.Ascii;
  assert.equal(typeof ascii === "object" && ascii !== null && (ascii.t === "str" || ascii.t === "name") ? ascii.v : undefined, "Budget item one");
  assert.deepEqual([...rawOf(ascii)], [...Buffer.from("Budget item one", "latin1")]);
  assert.deepEqual([...rawOf(page.OddFEFF)], [0xfe, 0xff, 0x00, 0x41, 0x42], "the fifth byte, which no UTF-16 text holds, is kept");
});

test("R10 a copy written twice is the same: the strings of a copy, cleaned again, read back unchanged", async () => {
  const once = await cleanDocument(stringsPdf());
  const twice = await cleanDocument(makePdfWithInfo(bytesOf(once)));
  assert.equal(twice.ok, true, detailOf(twice));
  assert.deepEqual(await stringsOf(bytesOf(twice)), await stringsOf(bytesOf(once)));
});

/** A string's exact bytes, `v.raw`; a TypeError, as spreading a missing `raw` would throw, where `v` is no string.
 *  @param {PdfValue | undefined} v @returns {Uint8Array} */
function rawOf(v) {
  if (typeof v === "object" && v !== null && v.t === "str") return v.raw;
  throw new TypeError("undefined is not iterable");
}

/** `copy` with an incremental update adding a trailer `/Info`, so cleaning it writes a copy again; a TypeError, as
 *  reading it would throw, where there is no copy or it states no `/Size` or `startxref`.
 *  @param {Uint8Array | undefined} copy @returns {Uint8Array} */
function makePdfWithInfo(copy) {
  if (copy === undefined) throw new TypeError("The first argument must be of type string or an instance of Buffer, ArrayBuffer, or Array or an Array-like Object. Received undefined");
  const s = Buffer.from(copy).toString("latin1");
  const sized = /\/Size (\d+)/.exec(s.slice(s.lastIndexOf("trailer")));
  if (sized === null) throw new TypeError("Cannot read properties of null (reading '1')");
  const size = Number(sized[1]);
  const started = /startxref\s+(\d+)/.exec(s.slice(s.lastIndexOf("startxref")));
  if (started === null) throw new TypeError("Cannot read properties of null (reading '1')");
  const prev = Number(started[1]);
  const obj = Buffer.from(`${size} 0 obj\n<< /Author (Someone) >>\nendobj\n`, "latin1");
  const at = copy.length;
  const tail = `xref\n${size} 1\n${String(at).padStart(10, "0")} 00000 n \ntrailer\n<< /Size ${size + 1} /Root 1 0 R /Info ${size} 0 R /Prev ${prev} >>\nstartxref\n${at + obj.length}\n%%EOF\n`;
  return new Uint8Array(Buffer.concat([Buffer.from(copy), obj, Buffer.from(tail, "latin1")]));
}
