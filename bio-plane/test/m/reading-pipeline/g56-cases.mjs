/* reading-pipeline G56 (fix round 6; K4693, K4700): the two synthetic PDFs the range-size tests read and a runner that reads one
   in pieces and summarises what must not change when the piece size does. Shared by `g56-range.test.mjs` and the one-off
   `fixtures/make-g56-answers.mjs`, so the recorded answers and the tests read the same documents the same way.
   The light synth is bound by pages (about 1.6 KB a page, under PDF_RANGE_BYTES / PDF_RANGE_PAGES = 13 KB); the heavy one is the same pages with
   image streams that bring the file to 12 MB, 26.7 KB of file a page (16.9 times the light's), bound by bytes, not by the 512 KiB units budget. */
import { createHash } from "node:crypto";
import { read } from "../../../src/reading-pipeline/index.mjs";
import { bucket, evidenceStore, hold, doc } from "./fixture.mjs";
import { synthPdf } from "./bigpdf.mjs";
/** @import { ReadArgs, ReadAnswer, ReadDocument, TextUnit, PieceCursor } from '../../../src/reading-pipeline/index.mjs' */
/** @import { Bucket } from './fixture.mjs' */
/** @import { SynthSpec } from './bigpdf.mjs' */

/**
 * @typedef {object} G56World a synthetic PDF held in a bucket, and its capture document
 * @property {Bucket} b
 * @property {Uint8Array} bytes
 * @property {ReadDocument} document
 */
/**
 * @typedef {object} G56Summary what the piece size must not change, and what it may, of a document read in pieces
 * @property {number} units
 * @property {string} units_sha256
 * @property {string[]} unit_digests
 * @property {number | null | undefined} total
 * @property {number | null | undefined} page_count
 * @property {number | null | undefined} words_total
 * @property {number} words_read_sum
 * @property {number | null | undefined} first_words_read
 * @property {number | null} cursor_n
 * @property {PieceCursor | null} first_cursor
 * @property {number} pieces
 * @property {([number, number] | undefined)[]} spans
 */

/** @type {number} */
export const PAGES = 450;
/** @type {number} */
export const BUDGET = 512 * 1024;
/** @type {SynthSpec} */
export const LIGHT = { pages: PAGES, linesPerPage: 30, targetBytes: 0 };
/** @type {SynthSpec} */
export const HEAVY = { pages: PAGES, linesPerPage: 30, targetBytes: 12_000_000 };

/** @type {(s: string) => string} */
const sha = (s) => createHash("sha256").update(s).digest("hex");
/** @type {(u: TextUnit) => string} */
export const unitDigest = (u) => sha(JSON.stringify([u.extent, u.seq, u.text]));
/** @type {(c: string | null | undefined) => PieceCursor | null} */
const cursorOf = (c) => (c ? /** @type {PieceCursor} a cursor this module wrote (R2: its own channel) */ (JSON.parse(Buffer.from(c.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString())) : null);

/**
 * @param {SynthSpec} synth
 * @returns {Promise<G56World>}
 */
export async function worldOf(synth) {
  const b = bucket(), bytes = synthPdf(synth), d = await hold(b, bytes);
  return { b, bytes, document: doc({ digest: d, bytes: bytes.length, ct: "application/pdf", format: "pdf" }) };
}
/** @type {(w: G56World, extra?: ReadArgs) => Promise<ReadAnswer>} */
export const readOf = (w, extra = {}) => read(w.document, { evidence: evidenceStore(w.b), env: {}, storeName: "bio", ...extra });

/* Reads `w` to its end in pieces, as the walker asks (`unitsBudget` 512 KiB; `rangePages` only when passed). */
/**
 * @param {G56World} w
 * @param {ReadArgs} [extra]
 * @returns {Promise<ReadAnswer[]>}
 */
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
/**
 * @param {ReadAnswer[]} pieces
 * @returns {G56Summary}
 */
export function summary(pieces) {
  const units = pieces.flatMap((p) => p.text_units || []);
  const first = pieces[0];
  return {
    units: units.length,
    units_sha256: sha(JSON.stringify(units.map(unitDigest))),
    unit_digests: units.map(unitDigest),
    total: pieces[pieces.length - 1].total,
    page_count: first.reading.page_count,
    words_total: first.reading.words_total,
    words_read_sum: pieces.reduce((n, p) => n + p.piece.words, 0),
    first_words_read: first.reading.words_read,
    cursor_n: first.cursor ? cursorOf(first.cursor).n : null,
    first_cursor: first.cursor ? cursorOf(first.cursor) : null,
    pieces: pieces.length,
    spans: pieces.map((p) => p.piece.pages),
  };
}
