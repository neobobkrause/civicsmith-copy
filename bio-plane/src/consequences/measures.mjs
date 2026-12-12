/* consequences' measures as exact decimals (requirements: `build/requirements/consequences.md`, Terms, R1, R2, R5,
 * R7; C:A-11). This module holds no figure parser and no arithmetic of its own: a value is read by `calc-grammar`'s
 * figure reader and every sum, difference, product and ratio is `calc-grammar`'s exact arithmetic. What is here is the
 * spelling between the two: a measure's value is a signed decimal string ("-1200.50"), never a floating-point number,
 * and a calc-grammar figure (`{value, sign, precision, currency?}` or a range) is written back as one. Pure; nothing
 * here throws or reads the record. */

import { parseFigure, add, subtract, multiply, divide, RATIO_DEFAULT } from "../calc-grammar/index.mjs";
import { word } from "../setup-words/index.mjs";

/** @import { Figure, Refusal, Undetermined, Sign, Precision, Mode } from "../calc-grammar/decimal.mjs" */
/** @import { Measure } from "./index.mjs" */

/** calc-grammar's figure reader's answer, either of its two kinds, each read with the other's members absent.
 *  @typedef {(Figure & { refused?: undefined, why?: undefined }) | (Refusal & { value?: undefined, sign?: undefined,
 *    precision?: undefined, unit?: undefined, currency?: undefined, approximate?: undefined })} FigureRead */
/** calc-grammar's arithmetic's answer, any of its three kinds, each read with the others' members absent.
 *  @typedef {(Figure & { refused?: undefined, undetermined?: undefined, why?: undefined })
 *    | (Refusal & { undetermined?: undefined, value?: undefined, sign?: undefined })
 *    | (Undetermined & { refused?: undefined, value?: undefined, sign?: undefined })} Arithmetic */
/** A measure's range as a calc-grammar figure writes it back: its bounds as the figure holds them.
 *  @typedef {{ low: string | undefined, high: string | undefined }} FigureRange */
/** A calc-grammar figure written back (`measureOfFigure`): `{value}` or `{range}`, signed decimal strings, with its
 *  precision and, as calc-grammar states them, its approximation, currency and unit.
 *  @typedef {{ value?: string, range?: FigureRange, precision: Precision, approximate?: true, currency?: string,
 *    unit?: string }} FigureMeasure */
/** The dimensions `figureOf` gives a figure. @typedef {{ currency?: string, unit?: string }} Dims */
/** R2: one of the operations a computation may name. @typedef {"sum" | "difference" | "count" | "product" | "ratio"} Op */
/** R2: `readFigure`'s answer. @typedef {{ ok: true, figure: Figure } | { ok: false, why: string }} FigureReading */
/** R2: `compute`'s answer: the figure, calc-grammar's refusal, or this module's own reason it could not compute.
 *  @typedef {{ ok: true, figure: Figure } | { ok: false, refused: string, why: string, code?: undefined }
 *    | { ok: false, code: "op_unknown" | "operand_missing" | "operands_extra" | "not_computable", why: string,
 *        refused?: undefined }} Computed */
/** R7: a sum of measures: a value, or a range. @typedef {{ value: string } | { range: { low: string, high: string } }} MeasureSum */

/** R2: the operations a computation may name. @type {readonly Op[]} */
export const OPS = Object.freeze(["sum", "difference", "count", "product", "ratio"]);
/** R2: a ratio's stated rounding (calc-grammar R4 refuses a division without one): its default ratio rounding.
 *  @type {Readonly<{ places: number, mode: Mode }>} */
export const RATIO_ROUNDING = RATIO_DEFAULT;

const SIGNED = /^-?\d+(?:\.\d+)?$/;
/** @param {string} s @returns {string} */
const fold = (s) => String(s).replace(/[   \s]+/g, " ").replace(/[−–]/g, "-").trim();

/** Terms, R1: a value as an exact decimal string, read through calc-grammar's figure reader, or null when it does not
 *  read as one. A string is read as printed ("1,200.50", "-3", "(40)"); a JavaScript number by its shortest decimal
 *  form (`0.1` is "0.1"), and one whose form is an exponent, or not finite, does not read. A currency mark, a percent,
 *  a qualifier or a range is not a measure's value. Stored values recorded as numbers before T33 are read the same way
 *  (R6: the row is never rewritten).
 *  @param {unknown} v any value; only a string or a finite number can read
 *  @returns {string | null} */
export function exactOf(v) {
  /** @type {string} */
  let text;
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return null;
    text = String(v);
    if (/e/i.test(text)) return null;
  } else if (typeof v === "string") {
    text = v.trim();
    if (!text) return null;
  } else return null;
  /** @type {FigureRead} */
  const f = parseFigure(text);
  if (!f || f.refused || f.precision === "range" || f.precision === "approximate" || f.unit !== undefined
      || f.currency !== undefined || f.approximate) return null;
  return signed(f.value, f.sign);
}

/** A value and a sign to a signed decimal string; zero carries no sign.
   @param {string | undefined} value @param {Sign | undefined} sign @returns {string} */
function signed(value, sign) {
  const v = String(value);
  return sign === "-" && !/^0(?:\.0+)?$/.test(v) ? `-${v}` : v;
}

/** R5: whether an exact decimal string is zero. @param {unknown} d @returns {boolean} */
export const isZero = (d) => typeof d === "string" && /^-?0(?:\.0+)?$/.test(d);

/** A signed decimal string as a calc-grammar figure, with the dimensions given.
 *  @param {string} d @param {Dims} [dims] @returns {Figure} */
export function figureOf(d, dims = {}) {
  const neg = d.startsWith("-");
  return { value: neg ? d.slice(1) : d, sign: neg && !isZero(d) ? "-" : "+", precision: "exact",
           ...(dims.currency ? { currency: dims.currency } : {}), ...(dims.unit ? { unit: dims.unit } : {}) };
}

/** A calc-grammar figure written back as `{value}` or `{range: {low, high}}`, signed decimal strings, with its
 *  precision, currency and unit as calc-grammar states them.
 *  @param {Figure} f @returns {FigureMeasure} */
export function measureOfFigure(f) {
  const out = f.precision === "range" ? { range: { low: f.low, high: f.high } } : { value: signed(f.value, f.sign) };
  return { ...out, precision: f.precision, ...(f.approximate ? { approximate: true } : {}),
           ...(f.currency !== undefined ? { currency: f.currency } : {}), ...(f.unit !== undefined ? { unit: f.unit } : {}) };
}

/** R1: a signed decimal's order against another, through calc-grammar's own subtraction: -1, 0 or 1.
 *  @param {string} a @param {string} b @returns {-1 | 0 | 1} */
export function order(a, b) {
  /** @type {Arithmetic} */
  const d = subtract(figureOf(a), figureOf(b));
  return isZero(d.value) ? 0 : d.sign === "-" ? -1 : 1;
}

/** R2: read one figure as printed in a passage, through calc-grammar's figure reader (its R1–R3). `{ok: true, figure}`
 *  or `{ok: false, why}`.
 *  @param {unknown} text @returns {FigureReading} */
export function readFigure(text) {
  if (typeof text !== "string" || !fold(text)) return { ok: false, why: word("consequences.why.figure_stated_read") };
  /** @type {FigureRead} */
  const f = parseFigure(text);
  /* calc-grammar's figure reader refuses by one named code ("FIGURE_INVALID"), never an empty one: a refusal is the
     answer whose `refused` is given. */
  if (f.refused !== undefined) return { ok: false, why: f.why };
  return { ok: true, figure: f };
}

/** R2: whether a passage's text holds the figure as read, white space folded on both sides. Not a parser: the figure's
 *  value is calc-grammar's; this checks only that the record holds what the author says it holds.
 *  @param {unknown} text @param {unknown} figure @returns {boolean} */
export function passageHolds(text, figure) {
  if (typeof text !== "string" || typeof figure !== "string") return false;
  const f = fold(figure);
  return f !== "" && fold(text).includes(f);
}

/** R2: calc-grammar's exact arithmetic over the operands' figures (`product` is its `multiply`; `ratio` its `divide`
 *  at the stated rounding). `{ok: true, figure}`; `{ok: false, refused, why}` for calc-grammar's refusal (its
 *  `UNIT_MISMATCH`); `{ok: false, code, why}` where the computation lacks an operand (`operand_missing`), takes too
 *  many (`operands_extra`) or cannot be carried out (`not_computable`: a division by zero, which calc-grammar answers
 *  undetermined). `count` counts the operands and needs no figure.
 *  @param {string} op @param {readonly Figure[]} figures @returns {Computed} */
export function compute(op, figures) {
  const n = figures.length;
  const [first, second] = figures;
  const need = { difference: 2, ratio: 2 }[op];
  if (!/** @type {readonly string[]} */ (OPS).includes(op)) return { ok: false, code: "op_unknown", why: word("consequences.why.text", { op: String(String(op)), ops: String(OPS.join(", ")) }) };
  if (n === 0 || (need && n < need))
    return { ok: false, code: "operand_missing", why: word("consequences.why.needs_operand_given", { op: String(op), one: String(need ? `exactly ${need}` : word("consequences.why.least")), s: String(need ? "s" : ""), n: String(n), were: String(n === 1 ? "was" : "were") }) };
  if (need && n > need)
    return { ok: false, code: "operands_extra", why: word("consequences.why.takes_exactly_operands", { op: String(op), need: String(need), n: String(n) }) };
  if (op === "count") return { ok: true, figure: { value: String(n), sign: "+", precision: "exact" } };
  /* Past the checks above every op below has its operands: an absent one is answered as the first check answers it. */
  /** @type {Computed} */
  const missing = { ok: false, code: "operand_missing", why: word("consequences.why.needs_operand_given", { op: String(op), one: String(need ? `exactly ${need}` : word("consequences.why.least")), s: String(need ? "s" : ""), n: String(n), were: String(n === 1 ? "was" : "were") }) };
  if (first === undefined) return missing;
  /** @type {Arithmetic} the first operand, where the arithmetic starts */
  const start = first;
  /** @type {Arithmetic} */
  let r;
  if (op === "sum") r = figures.slice(1).reduce(/** @param {Arithmetic} acc @param {Figure} f @returns {Arithmetic} */ (acc, f) => (acc.refused ? acc : add(acc, f)), start);
  else if (op === "product") r = figures.slice(1).reduce(/** @param {Arithmetic} acc @param {Figure} f @returns {Arithmetic} */ (acc, f) => (acc.refused ? acc : multiply(acc, f)), start);
  else if (second === undefined) return missing;
  else if (op === "difference") r = subtract(first, second);
  else r = divide(first, second, RATIO_ROUNDING);
  /* calc-grammar's arithmetic refuses by a named code (`UNIT_MISMATCH`, `ROUNDING_UNSTATED`, ...), never an empty one. */
  if (r.refused !== undefined) return { ok: false, refused: r.refused, why: r.why };
  if (r.undetermined) return { ok: false, code: "not_computable", why: word("consequences.why.calc_grammar_answers", { why: String(r.why) }) };
  return { ok: true, figure: r };
}

/** R7: add measures of one state, unit and currency through calc-grammar's `add`. A value is the range [value, value];
 *  the total is a value when every part gave one, else a range. `null` for an empty list.
 *  @param {readonly Measure[]} measures @returns {MeasureSum | null} */
export function addMeasures(measures) {
  if (!measures.length) return null;
  /** @type {string[]} */
  const lows = [];
  /** @type {string[]} */
  const highs = [];
  let ranged = false;
  for (const m of measures) {
    if (m.range) ranged = true;
    /* Own data: the parts summed are computed or assessed, and each such part's measure holds a value or a range
       (`#finish`, `#basis`), so each bound is a decimal string. */
    lows.push(/** @type {string} */ (m.range ? m.range.low : m.value));
    highs.push(/** @type {string} */ (m.range ? m.range.high : m.value));
  }
  /** @param {readonly string[]} xs @returns {string} */
  const total = (xs) => {
    /* `measures` is not empty (above), so neither list is. */
    const [head = "", ...rest] = xs;
    /** @type {Arithmetic} */
    let acc = figureOf(head);
    for (const x of rest) acc = add(acc, figureOf(x));
    return signed(acc.value, acc.sign);
  };
  const low = total(lows); const high = total(highs);
  return ranged ? { range: { low, high } } : { value: low };
}
