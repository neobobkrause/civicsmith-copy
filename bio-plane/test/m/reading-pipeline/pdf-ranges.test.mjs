/* reading-pipeline R40 for a PDF (fix round 6, G26; K4606, K4608), at `read`'s interface over a stored PDF capture. In pieces mode a
   PDF is read range by range through pdf-reader's `extractPdfRange` (R43), the cursor a page: a tick holds one range, and the
   pieces together are the units of the one whole read, every page once, `seq` the page. The first piece's reading is the reading of
   its range; a later piece is units alone. Each test names its ids. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { read, PDF_RANGE_PAGES } from "../../../src/reading-pipeline/index.mjs";
import { bucket, evidenceStore, hold, doc } from "./fixture.mjs";
import { synthPdf } from "./bigpdf.mjs";
/** @import { Doc, ReadAnswer, ReadOptions, Reading, TextUnit } from "../../../src/reading-pipeline/index.mjs" */
/** @import { Bucket } from "./fixture.mjs" */

const N = 400;
const BUDGET = 512 * 1024;
/** @param {Bucket} b @param {Doc} document @param {ReadOptions} [opts] @returns {Promise<ReadAnswer>} */
const readOf = (b, document, opts = {}) => {
  /** @type {ReadOptions} */
  const options = { evidence: evidenceStore(b), env: {}, storeName: "bio", ...opts };
  return read(document, options);
};
/** A read's text units; an answer with none fails the test. @param {ReadAnswer} a @returns {TextUnit[]} */
const unitsOf = (a) => { if (!a.text_units) throw new Error("the answer has no text_units"); return a.text_units; };
/** The reading of a whole read or a first piece (a later piece's facts have no `found`). @param {ReadAnswer} a @returns {Reading} */
const readingOf = (a) => { if (!a.reading || !("found" in a.reading)) throw new Error("the answer has no reading"); return a.reading; };
/** @param {Bucket} b @param {Doc} document @param {ReadOptions} [extra] @returns {Promise<ReadAnswer[]>} */
async function allPieces(b, document, extra = {}) {
  /** @type {ReadAnswer[]} */
  const pieces = [];
  /** @type {string | null | undefined} */
  let cursor = null;
  for (let g = 0; g < 400; g++) {
    const out = await readOf(b, document, { unitsBudget: BUDGET, cursor, ...extra });
    pieces.push(out);
    if (out.more !== true) break;
    cursor = out.cursor;
  }
  return pieces;
}
const world = async (pages = N) => {
  const b = bucket(), bytes = synthPdf({ pages, linesPerPage: 30, targetBytes: 0 }), d = await hold(b, bytes);
  return { b, document: doc({ digest: d, bytes: bytes.length, ct: "application/pdf", format: "pdf" }) };
};

test("R40: a PDF read in pieces is read by page ranges from the cursor's page: the units of the whole read, every page once in order, seq the page, a later piece units alone", async () => {
  const { b, document } = await world();
  const whole = await readOf(b, document, { unitsBudget: Infinity });
  assert.equal(unitsOf(whole).length, N);
  const pieces = await allPieces(b, document);
  assert.ok(pieces.length >= Math.ceil(N / PDF_RANGE_PAGES) && pieces.length < N / 20, `${pieces.length} pieces`);
  assert.deepEqual(pieces.flatMap(unitsOf), whole.text_units);
  assert.deepEqual(pieces.flatMap(unitsOf).map((u) => u.seq), Array.from({ length: N }, (_, i) => i));
  /* R40, R57 (K4911): a later range is its units and the facts its pages add; the chain of its own pages (`piece_chain`) is one, and no part of the first reading */
  assert.ok(pieces.slice(1).every((p) => p.reading === undefined || Object.keys(p.reading).every((k) => k === "piece_chain" || /^(?:ocr_|units_skipped|pictures_unread|legibility|folio_pages)/.test(k))), "a later piece is units and the facts its pages add");
  const last = pieces[pieces.length - 1];
  assert.ok(last);
  assert.equal(last.more, false); assert.equal(last.cursor, null);
  assert.equal(last.read_through, N); assert.equal(last.total, N, "for a PDF read_through and total count pages");
  const pages0 = pieces[0]?.piece?.pages, pages1 = pieces[1]?.piece?.pages;
  assert.ok(pages0 && pages1);
  assert.equal(pages1[0], pages0[1], "a piece starts where the one before ended");
});

test("R40: the first piece of a PDF read in ranges is the reading of its range: page_count the document's, words_total null, the provenance saying which pages it digests", async () => {
  const { b, document } = await world();
  const first = await readOf(b, document, { unitsBudget: BUDGET, cursor: null, rangePages: 40 });
  assert.equal(first.more, true);
  const reading = readingOf(first);
  assert.equal(reading.page_count, N);
  assert.equal(reading.words_total, null);
  assert.ok(first.piece);
  assert.equal(reading.words_read, first.piece.words);
  assert.equal(unitsOf(first).length, 40);
  assert.ok(reading.provenance);
  assert.deepEqual(reading.provenance.text_scope, { pages: [0, 40] });
});

test("R40: a PDF read without a cursor is read whole as before; a cursor for another digest, page count or shape is refused", async () => {
  const { b, document } = await world(60);
  const out = await readOf(b, document, { unitsBudget: BUDGET });
  const reading = readingOf(out);
  assert.ok(reading.provenance);
  assert.equal(unitsOf(out).length, 60); assert.equal(out.more, undefined); assert.equal(reading.provenance.text_scope, undefined);
  const first = await readOf(b, document, { unitsBudget: BUDGET, cursor: null, rangePages: 20 });
  assert.equal(first.more, true);
  const bad = await readOf(b, document, { unitsBudget: BUDGET, cursor: "not-a-cursor" });
  assert.equal(bad.refused && bad.refused.code, "CURSOR_MISMATCH"); assert.equal(bad.reading, undefined);
  const other = await world(100);
  const mismatch = await readOf(other.b, other.document, { unitsBudget: BUDGET, cursor: first.cursor });
  assert.equal(mismatch.refused && mismatch.refused.code, "CURSOR_MISMATCH", "another digest");
});

test("R40: a range whose units do not fit the budget moves the cursor to the first page not carried, so no page is lost or doubled", async () => {
  const { b, document } = await world(50);
  const pieces = await allPieces(b, document, { rangePages: 20, unitsBudget: 6 * 1024 });
  const pagesOf = pieces.flatMap((p) => unitsOf(p).map((u) => u.extent.page));
  assert.deepEqual(pagesOf, Array.from({ length: 50 }, (_, i) => i));
  assert.ok(pieces.length > 3 && pieces.every((p) => unitsOf(p).length >= 1));
});
