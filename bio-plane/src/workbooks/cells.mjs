/* workbooks' pure readings of a workbook's cells (requirements: `build/requirements/workbooks.md`, R3–R5, R9, R17).
 * A1 addresses, the references a formula's text names, the numbers written inside it, and the exact comparison of a
 * cell with a source value. Nothing here evaluates a formula: references are read from the formula's text as the file
 * holds it, never computed, and every number is compared by `calc-grammar` as an exact decimal. */

import { parseFigure, subtract } from "../calc-grammar/index.mjs";
import { a1Corner } from "../formats-xlsx.mjs";
/** @import { Figure } from "../calc-grammar/decimal.mjs" */

/** A rectangle of a sheet, 1-based and inclusive. @typedef {{sheet: string, r1: number, c1: number, r2: number, c2: number}} Rect */
/** A sheet's used extent. @typedef {{rows: number, cols: number}} Extent */
/** How a formula's text is read: the workbook's defined names (`{name → "Sheet!$A$1:$B$2"}`) and each sheet's extent.
 *  @typedef {{names?: {readonly [name: string]: string}, extent?: (sheet: string) => Extent | null}} RefOptions */
/** A sheet-qualified range as written. @typedef {{sheet: string, a: string, b: string}} SplitRange */
/** A value as R4 compares it: a number carries its exact figure.
 *  @typedef {{kind: "empty", value: null} | {kind: "number", value: string, figure: Figure} | {kind: "text", value: string}
 *    | {kind: "boolean", value: boolean} | {kind: "error", value: string}} Value */
/** A held cell as `cellValue` reads it (office-readers R30's types). @typedef {{readonly type?: string | null, readonly value?: string | null}} HeldCell */

/** @type {Readonly<{rows: number, cols: number}>} */
export const GRID = Object.freeze({ rows: 1048576, cols: 16384 });

/** "AB" → 28. @param {string} letters @returns {number} */
export function colNumber(letters) {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}
/** 28 → "AB". @param {number} n @returns {string} */
export function colLetters(n) {
  let s = "";
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
}
/** "B12" → {row: 12, col: 2}, or null. @param {unknown} cell @returns {{row: number, col: number} | null} */
export function cellAt(cell) {
  const c = a1Corner(cell);
  return c ? { row: c.row, col: c.col } : null;
}
/** @param {number} row @param {number} col @returns {string} */
export const cellName = (row, col) => `${colLetters(col)}${row}`;

/** A sheet-qualified A1 reference written as `Sheet!A1:B2` (the sheet quoted with `'` when it must be) →
 *  `{sheet, a: "A1", b: "B2"}`, or null. A single cell gives `a` and `b` equal.
 *  @param {unknown} text @returns {SplitRange | null} */
export function splitRange(text) {
  if (typeof text !== "string") return null;
  const s = text.trim();
  const bang = s.lastIndexOf("!");
  if (bang <= 0) return null;
  let sheet = s.slice(0, bang);
  if (/^'.*'$/.test(sheet)) sheet = sheet.slice(1, -1).replace(/''/g, "'");
  const parts = s.slice(bang + 1).split(":");
  if (!sheet || parts.length > 2) return null;
  const a = parts[0] ?? "";
  return { sheet, a, b: parts[1] ?? a };
}

/* ---- the text of a formula ---- */

/* The formula with every string literal blanked to spaces of the same length, so a position still names the same
   character and nothing inside a string is read as a reference or a number. */
/** @param {string} f @returns {string} */
function blankStrings(f) {
  return f.replace(/"(?:[^"]|"")*"/g, (m) => " ".repeat(m.length));
}

const SHEET = String.raw`(?:'((?:[^']|'')+)'|([A-Za-z_ -￿][A-Za-z0-9_. -￿]*))!`;
const CELL = String.raw`\$?([A-Za-z]{1,3})\$?([0-9]+)`;
const REF_RE = new RegExp(
  String.raw`(?<![A-Za-z0-9_.$'! -￿])(?:${SHEET})?(?:${CELL}(?::${CELL})?|\$?([A-Za-z]{1,3}):\$?([A-Za-z]{1,3})|\$?([0-9]+):\$?([0-9]+))(?![A-Za-z0-9_(! -￿])`,
  "g");

/** The rectangles a formula's text names, each `{sheet, r1, c1, r2, c2}` (1-based, inclusive), read from the text alone:
 *  cell and range references, sheet-qualified or on `ownSheet`, whole columns and rows (bounded by `extent(sheet)`,
 *  `{rows, cols}` the sheet's used extent), and defined names found in `names` (`{name → "Sheet!$A$1:$B$2"}`). A
 *  reference to another workbook (`[1]Sheet!A1`) is not this workbook's and is not answered. Also answers `spans`, the
 *  character positions of every reference read, for `numbersIn`.
 *  @param {unknown} formula @param {string} ownSheet @param {RefOptions} [opts]
 *  @returns {{refs: Rect[], spans: Array<[number, number]>}} */
export function referencesIn(formula, ownSheet, { names = {}, extent = () => null } = {}) {
  const text = blankStrings(String(formula ?? ""));
  /** @type {Rect[]} */
  const out = [];
  /** @type {Array<[number, number]>} */
  const spans = [];
  for (const m of text.matchAll(REF_RE)) {
    const start = m.index;
    if (start > 0 && text[start - 1] === "]") continue;
    const sheet = m[1] !== undefined ? m[1].replace(/''/g, "'") : m[2] !== undefined ? m[2] : ownSheet;
    /** @type {number} */ let r1;
    /** @type {number} */ let c1;
    /** @type {number} */ let r2;
    /** @type {number} */ let c2;
    const m3 = m[3], m5 = m[5], m7 = m[7], m8 = m[8];
    if (m3 !== undefined) {
      r1 = Number(m[4]); c1 = colNumber(m3);
      r2 = m5 !== undefined ? Number(m[6]) : r1; c2 = m5 !== undefined ? colNumber(m5) : c1;
      if (c1 > GRID.cols || c2 > GRID.cols || r1 < 1 || r2 < 1) continue;
    } else if (m7 !== undefined) {
      const e = extent(sheet) || GRID;
      c1 = colNumber(m7); c2 = colNumber(m8 ?? ""); r1 = 1; r2 = Math.max(1, e.rows || 1);
    } else {
      const e = extent(sheet) || GRID;
      r1 = Number(m[9]); r2 = Number(m[10]); c1 = 1; c2 = Math.max(1, e.cols || 1);
    }
    out.push(norm({ sheet, r1, c1, r2, c2 }));
    spans.push([start, start + m[0].length]);
  }
  /* defined names: an identifier not followed by `(` that the workbook defines */
  if (names && Object.keys(names).length) {
    for (const m of text.matchAll(/(?<![A-Za-z0-9_.$'! -￿])([A-Za-z_\\][A-Za-z0-9_.\\]*)(?![A-Za-z0-9_.(! -￿])/g)) {
      const id = m[1] ?? "";
      const def = (Object.hasOwn(names, id) ? names[id] : undefined) ?? (Object.hasOwn(names, id.toUpperCase()) ? names[id.toUpperCase()] : undefined);
      if (!def) continue;
      const r = splitRange(def);
      const a = r && cellAt(r.a.replace(/\$/g, "")), b = r && cellAt(r.b.replace(/\$/g, ""));
      if (!a || !b) continue;
      out.push(norm({ sheet: r.sheet, r1: a.row, c1: a.col, r2: b.row, c2: b.col }));
      spans.push([m.index, m.index + m[0].length]);
    }
  }
  return { refs: out, spans };
}

/** @param {Rect} r @returns {Rect} */
function norm({ sheet, r1, c1, r2, c2 }) {
  return { sheet, r1: Math.min(r1, r2), c1: Math.min(c1, c2), r2: Math.max(r1, r2), c2: Math.max(c1, c2) };
}

/** R9 `constant_in_formula`: the numbers written inside a formula's text, outside its strings, its references, and the
 *  names of functions and defined names (`LOG10`, `ATAN2` are names, not numbers). Each as written.
 *  @param {unknown} formula @param {string} ownSheet @param {RefOptions} [opts] @returns {string[]} */
export function numbersIn(formula, ownSheet, opts) {
  const raw = String(formula ?? "");
  let text = blankStrings(raw);
  const { spans } = referencesIn(raw, ownSheet, opts);
  for (const [a, b] of spans) text = text.slice(0, a) + " ".repeat(b - a) + text.slice(b);
  text = text.replace(/[A-Za-z_\\ -￿][A-Za-z0-9_.\\ -￿]*/g, (m) => " ".repeat(m.length));
  text = text.replace(/#[A-Z0-9/]+[!?]?/g, (m) => " ".repeat(m.length));
  return [...text.matchAll(/(?<![0-9.])(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?(?![0-9.])/g)].map((m) => m[0]);
}

/** The aggregate calls of a formula whose argument is one rectangle, `{fn, ref}` (R9 `short_range`).
 *  @param {unknown} formula @param {string} ownSheet @param {RefOptions} [opts] @returns {Array<{fn: string, ref: Rect}>} */
export function aggregatesIn(formula, ownSheet, opts) {
  const text = blankStrings(String(formula ?? ""));
  /** @type {Array<{fn: string, ref: Rect}>} */
  const out = [];
  for (const m of text.matchAll(/\b(SUM|AVERAGE|COUNT|COUNTA|MIN|MAX|PRODUCT)\s*\(([^()]*)\)/gi)) {
    const arg = (m[2] ?? "").trim();
    if (!arg || arg.includes(",")) continue;
    const { refs } = referencesIn(arg, ownSheet, opts);
    const ref = refs[0];
    if (refs.length === 1 && ref) out.push({ fn: (m[1] ?? "").toUpperCase(), ref });
  }
  return out;
}

/* ---- values ---- */

/** A spreadsheet number as the file writes it (`1.5E-3`, `-0`, `12`) → a plain decimal string, or null.
 *  @param {unknown} s @returns {string | null} */
export function plainDecimal(s) {
  const m = /^\s*([+-]?)([0-9]*)(?:\.([0-9]*))?(?:[eE]([+-]?[0-9]+))?\s*$/.exec(String(s ?? ""));
  if (!m || (m[2] === "" && (m[3] ?? "") === "")) return null;
  let digits = (m[2] || "") + (m[3] || "");
  let point = (m[2] || "").length + Number(m[4] || 0);
  if (point < 0) { digits = "0".repeat(-point) + digits; point = 0; }
  if (point > digits.length) digits += "0".repeat(point - digits.length);
  let int = digits.slice(0, point).replace(/^0+/, "") || "0";
  const frac = digits.slice(point).replace(/0+$/, "");
  const neg = m[1] === "-" && !(/^0*$/.test(int) && frac === "");
  return `${neg ? "-" : ""}${int}${frac ? `.${frac}` : ""}`;
}

/** A plain decimal string → a calc-grammar figure, exact. @param {string} dec @returns {Figure} */
export function figureOf(dec) {
  const neg = dec.startsWith("-");
  return { value: neg ? dec.slice(1) : dec, sign: neg ? "-" : "+", precision: "exact" };
}

/** R4: two figures equal as exact decimals (calc-grammar's subtraction is exact); a figure that is a range or
 *  approximate is never equal to one number.
 *  @param {Figure | null | undefined} a @param {Figure | null | undefined} b @returns {boolean} */
export function sameDecimal(a, b) {
  if (!a || !b || a.precision === "range" || b.precision === "range") return false;
  if (a.precision === "approximate" || b.precision === "approximate") return false;
  const d = subtract({ ...a, unit: undefined, currency: undefined }, { ...b, unit: undefined, currency: undefined });
  return !!d && "value" in d && typeof d.value === "string" && /^0*(\.0*)?$/.test(d.value);
}

/* a figure calc-grammar read, or one handed in whole, that states a value: R4 compares only such a figure */
/** @param {unknown} f @returns {f is Figure} */
const isFigure = (f) => !!f && typeof f === "object" && !("refused" in f && f.refused) && "value" in f && typeof f.value === "string";

/** A source value (a table cell under its field, or a cited figure's text) as `{kind, value, figure?}`.
 *  @param {unknown} raw @param {unknown} type @returns {Value} */
export function sourceValue(raw, type) {
  if (raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "")) return { kind: "empty", value: null };
  if (type === "number" || type === "integer") {
    /** @type {unknown} */
    const f = typeof raw === "object" ? raw : parseFigure(String(raw));
    if (isFigure(f)) return { kind: "number", value: String(raw), figure: f };
    return { kind: "text", value: String(raw) };
  }
  if (type === "boolean") {
    const s = String(raw).trim();
    if (s === "true" || s === "TRUE" || s === "True") return { kind: "boolean", value: true };
    if (s === "false" || s === "FALSE" || s === "False") return { kind: "boolean", value: false };
    return { kind: "text", value: String(raw) };
  }
  return { kind: "text", value: String(raw) };
}

/** A held cell's value as `{kind, value, figure?}` (R30's types: number, text, boolean, date, error).
 *  @param {HeldCell | null | undefined} cell @returns {Value} */
export function cellValue(cell) {
  const value = cell ? cell.value : null;
  if (!cell || value === null || value === undefined) return { kind: "empty", value: null };
  if (cell.type === "number") {
    const d = plainDecimal(value);
    return d === null ? { kind: "text", value } : { kind: "number", value, figure: figureOf(d) };
  }
  if (cell.type === "boolean") return { kind: "boolean", value: value === "1" || value === "true" || value === "TRUE" };
  if (cell.type === "error") return { kind: "error", value };
  return { kind: "text", value };
}

/** R4: a workbook cell against its source cell: numbers by exact decimal value, text and booleans exactly.
 *  @param {Value} w @param {Value} s @returns {boolean} */
export function sameValue(w, s) {
  if (w.kind === "empty" || s.kind === "empty") return w.kind === s.kind;
  if (w.kind === "number" && s.kind === "number") return sameDecimal(w.figure, s.figure);
  if (w.kind !== s.kind) return false;
  return w.value === s.value;
}

/** R6: an engine's number against a cached number, within a relative 1e-9 (both read as the decimals written).
 *  @param {unknown} a @param {unknown} b @returns {boolean} */
export function closeNumbers(a, b) {
  const x = Number(a), y = Number(b);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (x === y) return true;
  return Math.abs(x - y) <= 1e-9 * Math.max(Math.abs(x), Math.abs(y));
}

/** R9 `number_as_text`: whether a text is a figure as printed (calc-grammar reads it). @param {unknown} s @returns {boolean} */
export function isFigureText(s) {
  if (typeof s !== "string" || !/[0-9]/.test(s)) return false;
  const f = parseFigure(s.trim());
  return !!f && !("refused" in f && f.refused) && "sign" in f && typeof (f.value ?? f.low) === "string";
}
