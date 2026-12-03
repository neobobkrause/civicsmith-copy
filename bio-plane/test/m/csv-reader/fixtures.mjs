/* Fixtures for the csv-reader suite: the byte encoder the tests build bodies with, the bounds the suite resolves from
 * runtime-limits' table (never a literal of its own), and the readers that take a reading's answer as the kind a test
 * expects (an answer of another kind fails the test that asked for it, with what it was). */
import { boundOf } from "../../../src/read-bounds.mjs";
/** @import { CsvText, CsvTextRead, CsvTextOver, CsvFailure, CsvStructure, CsvParts, PartsFailure, CellsAnswer, SizeMarker, TypedCell, CsvSheet } from "../../../src/csv-reader/index.mjs" */

/** @param {string | Uint8Array} s @returns {Uint8Array} */
export const enc = (s) => (typeof s === "string" ? new TextEncoder().encode(s) : s);
/** The `csv` bytes bound (50 MB, the standard's figure for a light kind), the `csv` rows bound, the `sheet` column bound. */
export const BYTES_BOUND = boundOf("csv", "bytes");
export const ROWS_BOUND = boundOf("csv", "rows");
export const COLUMNS_BOUND = boundOf("sheet", "columns");
export const CELL_CHARS = boundOf("sheet", "cell_chars");
export const CELL_KEPT = boundOf("sheet", "cell_kept_chars");
/** A body one byte over the bytes bound: one long ASCII line (a guard test reads nothing but its head). */
export const overBytes = () => new Uint8Array(BYTES_BOUND + 1).fill(0x61);

/** @param {string} want @param {unknown} got @returns {never} */
const wrong = (want, got) => { throw new Error(`expected ${want}, got ${JSON.stringify(got)?.slice(0, 300)}`); };

/** `text()`'s answer for a body it read (R5). @param {CsvText | CsvFailure} t @returns {CsvTextRead} */
export function textOf(t) {
  if (!t.ok || t.document === null) return wrong("a text read", t);
  return t;
}
/** `text()`'s answer for a body over a bound (R6, R22). @param {CsvText | CsvFailure} t @returns {CsvTextOver} */
export function overOf(t) {
  if (!t.ok || t.document !== null) return wrong("a text over a bound", t);
  return t;
}
/** `text()`'s answer when `parts` failed (R5). @param {CsvText | CsvFailure} t @returns {CsvFailure} */
export function textFailureOf(t) {
  if (t.ok) return wrong("a text failure", t);
  return t;
}
/** The one sheet of a body read (R5). @param {CsvText | CsvFailure} t @returns {CsvSheet} */
export function sheetOf(t) {
  const sheet = textOf(t).sheets[0];
  if (!sheet) return wrong("one sheet", t);
  return sheet;
}
/** The listed cells of a body read (R8). @param {CsvText | CsvFailure} t @returns {TypedCell[]} */
export function cellsOf(t) {
  const cells = sheetOf(t).cells;
  if (!cells) return wrong("listed cells", cells);
  return cells;
}
/** `structure()`'s answer for a body it read (R4). @param {CsvStructure | CsvFailure} s @returns {CsvStructure} */
export function structureOf(s) {
  if (!s.ok) return wrong("a structure", s);
  return s;
}
/** `structure()`'s answer when `parts` failed (R4). @param {CsvStructure | CsvFailure} s @returns {CsvFailure} */
export function structureFailureOf(s) {
  if (s.ok) return wrong("a structure failure", s);
  return s;
}
/** `parts()`'s answer for a body it read (R3). @param {CsvParts | PartsFailure} p @returns {CsvParts} */
export function partsOf(p) {
  if (!p.ok) return wrong("parts", p);
  return p;
}
/** `parts()`'s refusal (R3). @param {CsvParts | PartsFailure} p @returns {PartsFailure} */
export function partsFailureOf(p) {
  if (p.ok) return wrong("a parts failure", p);
  return p;
}
/** `cellsIn`'s answer for a range it read (R18). @param {CellsAnswer | {ok: false, why: string} | SizeMarker} a @returns {CellsAnswer} */
export function rangeOf(a) {
  if (!a.ok) return wrong("a range of cells", a);
  return a;
}
