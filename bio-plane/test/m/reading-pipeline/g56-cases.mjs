/* reading-pipeline G56 (fix round 6; K4693, K4700): the two synthetic PDFs the range-size tests read and a runner that reads one
   in pieces and summarises what must not change when the piece size does. Shared by `g56-range.test.mjs` and the one-off
   `fixtures/make-g56-answers.mjs`, so the recorded answers and the tests read the same documents the same way.
   The light synth is bound by pages (about 1.6 KB a page, under PDF_RANGE_BYTES / PDF_RANGE_PAGES = 13 KB); the heavy one is the same pages with
   image streams that bring the file to 12 MB, 26.7 KB of file a page (16.9 times the light's), bound by bytes, not by the 512 KiB units budget. */
import { createHash } from "node:crypto";
import { read } from "../../../src/reading-pipeline/index.mjs";
import { bucket, evidenceStore, hold, doc } from "./fixture.mjs";
import { synthPdf } from "./bigpdf.mjs";
/** @import { ReadAnswer, ReadOptions, TextUnit, PieceInfo } from "../../../src/reading-pipeline/index.mjs" */
/** @import { Bucket, CaptureDoc } from "./fixture.mjs" */

/** @typedef {{pages: number, linesPerPage: number, targetBytes: number}} Synth how a synthetic PDF is made (`synthPdf`'s ask) */
/** @typedef {{b: Bucket, bytes: Uint8Array, document: CaptureDoc}} PdfWorld a synthetic PDF held in a bucket, and its document */
/**
 * What the piece size must not change, and what it may: the units and their digests, the totals, the words, the first cursor and
 * its `n` (this module's cursor, decoded: its members are its own), the piece count and each piece's pages.
 * @typedef {{units: number, units_sha256: string, unit_digests: string[], total: number | undefined, page_count: number | null | undefined,
 *            words_total: number | null | undefined, words_read_sum: number, first_words_read: number | undefined, cursor_n: unknown,
 *            first_cursor: object | null, pieces: number, spans: (number[] | undefined)[]}} Summary
 */

export const PAGES = 450;
export const BUDGET = 512 * 1024;
/** @type {Synth} */
export const LIGHT = { pages: PAGES, linesPerPage: 30, targetBytes: 0 };
/** @type {Synth} */
export const HEAVY = { pages: PAGES, linesPerPage: 30, targetBytes: 12_000_000 };

/** @param {string} s @returns {string} */
const sha = (s) => createHash("sha256").update(s).digest("hex");
/** @param {TextUnit} u @returns {string} */
export const unitDigest = (u) => sha(JSON.stringify([u.extent, u.seq, u.text]));
/* this module's cursor, decoded: an object of its own members */
/** @param {string | null | undefined} c @returns {object | null} */
const cursorOf = (c) => {
  if (!c) return null;
  const v = JSON.parse(Buffer.from(c.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString());
  if (!v || typeof v !== "object") throw new Error("a cursor decodes to an object");
  return v;
};
/* a piece states what it holds (R40) */
/** @param {ReadAnswer} p @returns {PieceInfo} */
const pieceOf = (p) => { if (!p.piece) throw new Error("a piece states what it holds"); return p.piece; };

/** @param {Synth} synth @returns {Promise<PdfWorld>} */
export async function worldOf(synth) {
  const b = bucket(), bytes = synthPdf(synth), d = await hold(b, bytes);
  return { b, bytes, document: doc({ digest: d, bytes: bytes.length, ct: "application/pdf", format: "pdf" }) };
}
/** @param {PdfWorld} w @param {ReadOptions} [extra] @returns {Promise<ReadAnswer>} */
export const readOf = (w, extra = {}) => read(w.document, { evidence: evidenceStore(w.b), env: {}, storeName: "bio", ...extra });

/* Reads `w` to its end in pieces, as the walker asks (`unitsBudget` 512 KiB; `rangePages` only when passed). */
/** @param {PdfWorld} w @param {ReadOptions} [extra] @returns {Promise<ReadAnswer[]>} */
export async function inPieces(w, extra = {}) {
  /** @type {ReadAnswer[]} */
  const pieces = [];
  /** @type {string | null | undefined} */
  let cursor = null;
  for (let g = 0; g < 1000; g++) {
    const out = await readOf(w, { unitsBudget: BUDGET, cursor, ...extra });
    pieces.push(out);
    if (out.more !== true) break;
    cursor = out.cursor;
  }
  return pieces;
}

/* What the piece size must not change (the units, the totals, the cursor's `n`) and what it may (the intermediate cursors, `piece.pages`,
   the piece count). */
/** @param {readonly ReadAnswer[]} pieces @returns {Summary} */
export function summary(pieces) {
  const units = pieces.flatMap((p) => p.text_units || []);
  const first = pieces[0], last = pieces[pieces.length - 1];
  if (!first || !last || !first.reading) throw new Error("a read in pieces has a first piece, with its reading");
  const reading = first.reading;
  const firstCursor = first.cursor ? cursorOf(first.cursor) : null;
  return {
    units: units.length,
    units_sha256: sha(JSON.stringify(units.map(unitDigest))),
    unit_digests: units.map(unitDigest),
    total: last.total,
    page_count: "page_count" in reading ? reading.page_count : undefined,   /* a later piece's facts state no page count */
    words_total: reading.words_total,
    words_read_sum: pieces.reduce((n, p) => n + pieceOf(p).words, 0),
    first_words_read: "words_read" in reading ? reading.words_read : undefined,   /* nor its words read */
    cursor_n: firstCursor ? ("n" in firstCursor ? firstCursor.n : undefined) : null,
    first_cursor: firstCursor,
    pieces: pieces.length,
    spans: pieces.map((p) => pieceOf(p).pages),
  };
}
