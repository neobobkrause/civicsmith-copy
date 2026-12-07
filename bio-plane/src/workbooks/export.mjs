/* workbooks' export of a recipe calculation to XLSX (requirements: `build/requirements/workbooks.md`, R14). One sheet
 * per input table (its canonical values as typed cells), a results sheet and a method sheet. The result of a `count`,
 * `sum`, `difference`, `ratio` or `share` step is written as a formula over the input sheets whose cached value is the
 * stored result; every other result, and every one of those whose formula a spreadsheet would not compute exactly as
 * `bio-calc/1` did (a condition on a date, a text match a case-blind spreadsheet test would widen, a half-way tie), is
 * written as a value labelled "computed by bio-calc/1". Nothing is computed here: the results are the stored ones, and
 * the per-step values `calc-grammar` gives back for the same recipe and inputs. */

import { parseFigure, evaluate, divide, METHOD } from "../calc-grammar/index.mjs";
import { canonicalJson, sha256HexSync } from "../record-grammar/index.mjs";
import { writeXlsx, sheetRef, colName } from "./xlsxwrite.mjs";
import { plainDecimal } from "./cells.mjs";
import { word } from "../setup-words/index.mjs";
/** @import { Figure } from "../calc-grammar/decimal.mjs" */
/** @import { Recipe, Step, Condition, TraceLine } from "../calc-grammar/recipe.mjs" */
/** @import { Field } from "../calc-grammar/tables.mjs" */
/** @import { XCell, XSheet } from "./xlsxwrite.mjs" */

/** A table's row as `calculations` hands it: each field's value by name. @typedef {{readonly [field: string]: unknown}} TableRow */
/** An input table as the export reads it (`calculations.readTable`). @typedef {{sha: unknown, fields: Field[], rows: TableRow[]}} ExportTable */
/** One input of a calculation. @typedef {{name: string, kind: unknown, sha?: unknown, figure?: unknown}} CalcInput */
/** A calculation as the export reads it (`calculations.read`).
 *  @typedef {{calc_id?: unknown, question?: unknown, period?: unknown, recipe: Recipe, method_version?: unknown, result_key?: unknown,
 *    inputs?: CalcInput[], results?: unknown, result?: unknown}} Calculation */
/** A table's column as written, and whether a spreadsheet test reads it as calc-grammar does. @typedef {{cells: Array<XCell | null>, clean: boolean}} Column */
/** An input table laid on its sheet. @typedef {ExportTable & {sheet: string, columns: Map<string, Column>}} SheetTable */
/** The rows of an input table passing every condition. @typedef {{table: SheetTable, conds: Condition[]}} RowSet */
/** One COUNTIFS/SUMIFS range and its criterion. @typedef {[string, string]} Crit */
/** What `buildExport` answers: the file, or only the count of cells past the bound.
 *  @typedef {{bytes: Uint8Array, sheets: string[], formulas: number, labelled: number, cells: number, tooLarge?: undefined}
 *    | {cells: number, tooLarge: true}} Built */

export const COMPUTED_LABEL = "computed by bio-calc/1";
export const FORMULA_LABEL = word("workbooks.formula_input_sheets");
const FORMULA_OPS = new Set(["count", "sum", "difference", "ratio", "share"]);
/** @type {{places: number, mode: "half_even"}} */
const RATIO_DEFAULT = { places: 12, mode: "half_even" };
const MAX_COMBINATIONS = 16;

/** @param {unknown} v @returns {XCell} */
const S = (v) => ({ t: "s", v: String(v) });
/** @param {unknown} v @returns {v is Figure} */
const isFigure = (v) => !!v && typeof v === "object" && "value" in v && typeof v.value === "string" && "sign" in v && typeof v.sign === "string";
/** @param {Figure} f @returns {string} */
const numText = (f) => `${f.sign === "-" && !/^0*(\.0*)?$/.test(String(f.value)) ? "-" : ""}${f.value}`;
/* a figure written as one number: exact or rounded, never a range or an approximation */
/** @param {unknown} f @returns {f is Figure} */
const oneNumber = (f) => isFigure(f) && (f.precision === "exact" || f.precision === "rounded");
/* a figure calc-grammar refused, or a value that says it is one */
/** @param {unknown} f @returns {boolean} */
const refused = (f) => !!f && typeof f === "object" && "refused" in f && !!f.refused;
/* a ratio's value beside its numerator and denominator, or the value itself */
/** @param {unknown} v @returns {boolean} */
const isRatio = (v) => !!v && typeof v === "object" && "numerator" in v && v.numerator !== undefined && "value" in v && v.value !== undefined;
/** @param {unknown} v @param {string} k @returns {unknown} */
const member = (v, k) => (v && typeof v === "object" && k in v ? Reflect.get(v, k) : undefined);

/* A result as the number it is, `{t: "n", v}`, or as text. */
/** @param {unknown} v @returns {XCell} */
function valueCell(v) {
  if (isRatio(v)) return valueCell(member(v, "value"));
  if (oneNumber(v)) return { t: "n", v: numText(v) };
  if (member(v, "undetermined")) return S(`undetermined: ${String(member(v, "why") || "")}`.trim());
  const relation = member(v, "relation");
  if (relation) return S(`${String(relation)} (${String(member(v, "label") || "computed fact")})`);
  if (isFigure(v)) return S(v.precision === "range" ? `${v.low}–${v.high}` : `${v.precision} ${v.value}`);
  const rows = member(v, "rows");
  if (Array.isArray(rows)) return S(word("workbooks.table_row", { rows: String(rows.length), plural: String(rows.length === 1 ? "" : "s") }));
  if (typeof rows === "number") return S(word("workbooks.table_row", { rows: String(rows), plural: String(rows === 1 ? "" : "s") }));
  return S(v === undefined || v === null ? "" : typeof v === "string" ? v : canonicalJson(v));
}

/* A sheet name a spreadsheet accepts, unique among `taken`. */
/** @param {unknown} want @param {Set<string>} taken @returns {string} */
function sheetName(want, taken) {
  let base = String(want).replace(/[\[\]:*?/\\]/g, "_").replace(/^'+|'+$/g, "").slice(0, 31) || "table";
  let name = base, n = 1;
  while (taken.has(name.toLowerCase())) name = `${base.slice(0, 28)}_${++n}`;
  taken.add(name.toLowerCase());
  return name;
}

/* A table's column as written: each cell typed by its field, and whether the column is one a spreadsheet test reads
   exactly as calc-grammar does (no figure written as text that calc-grammar would read as a number). */
/** @param {Field} field @param {TableRow[]} rows @returns {Column} */
function writeColumn(field, rows) {
  /** @type {Array<XCell | null>} */
  const cells = [];
  let clean = true;
  for (const row of rows) {
    const raw = row[field.name];
    if (raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "")) { cells.push(null); continue; }
    if (field.type === "number" || field.type === "integer") {
      /** @type {unknown} */
      const f = typeof raw === "object" ? raw : parseFigure(String(raw));
      if (f && !refused(f) && oneNumber(f) && (field.type === "number" || !/\.\d*[1-9]/.test(String(f.value)))) cells.push({ t: "n", v: numText(f) });
      else { if (f && !refused(f)) clean = false; cells.push(S(raw)); }
    } else if (field.type === "boolean") {
      cells.push(raw === true || raw === "true" ? { t: "b", v: true } : raw === false || raw === "false" ? { t: "b", v: false } : S(raw));
    } else cells.push(S(typeof raw === "object" ? (member(raw, "value") ?? canonicalJson(raw)) : raw));
  }
  return { cells, clean };
}

/** @param {string} s @returns {string} */
const escapeCriterion = (s) => s.replace(/[~*?]/g, (m) => `~${m}`);
/** @param {string} s @returns {string} */
const quoteFormula = (s) => `"${s.replace(/"/g, '""')}"`;

/* One condition as COUNTIFS/SUMIFS criteria alternatives ([[range, criterion]] each), or null when a spreadsheet test
   would not read it as calc-grammar does. A recipe's `in` and `between` hold a list, every other test one literal
   (calc-grammar's check). */
/** @param {Condition} cond @param {SheetTable} table @param {string} range @returns {Crit[][] | null} */
function criteria(cond, table, range) {
  const field = table.fields.find((f) => f.name === cond.field);
  const col = table.columns.get(cond.field);
  if (!field || !col) return null;
  const value = cond.value;
  const lits = cond.test === "in" || cond.test === "between" ? (Array.isArray(value) ? value : [value]) : [value];
  if (field.type === "number" || field.type === "integer") {
    if (!col.clean) return null;
    /** @type {string[]} */
    const nums = [];
    for (const l of lits) {
      const f = parseFigure(String(l));
      if (!f || refused(f) || !oneNumber(f)) return null;
      nums.push(numText(f));
    }
    /** @type {Crit} */
    const guard = [range, quoteFormula(">=-9.99E+307")];
    switch (cond.test) {
      case "eq": return [[[range, quoteFormula(`=${nums[0]}`)]]];
      case "ne": return [[[range, quoteFormula(`<>${nums[0]}`)], guard]];
      case "lt": return [[[range, quoteFormula(`<${nums[0]}`)]]];
      case "le": return [[[range, quoteFormula(`<=${nums[0]}`)]]];
      case "gt": return [[[range, quoteFormula(`>${nums[0]}`)]]];
      case "ge": return [[[range, quoteFormula(`>=${nums[0]}`)]]];
      case "between": return [[[range, quoteFormula(`>=${nums[0]}`)], [range, quoteFormula(`<=${nums[1]}`)]]];
      default: return [...new Set(nums.map((n) => plainDecimal(n)))].map((n) => [[range, quoteFormula(`=${n}`)]]);
    }
  }
  if (field.type === "boolean") {
    /** @type {boolean[]} */
    const bools = [];
    for (const l of lits) { if (l === true || l === "true") bools.push(true); else if (l === false || l === "false") bools.push(false); else return null; }
    if (cond.test === "eq") return [[[range, bools[0] ? "TRUE" : "FALSE"]]];
    if (cond.test === "in") return [...new Set(bools)].map((b) => [[range, b ? "TRUE" : "FALSE"]]);
    return null;
  }
  if (field.type !== "string") return null;
  /* a spreadsheet's text test is blind to case and reads a figure as a number: written only where neither can change
     which rows match */
  /* a text column holds text cells only: `writeColumn` writes a string field's every value as text */
  const values = col.cells.map((c) => (c && "v" in c ? c.v : null)).filter((v) => typeof v === "string");
  /** @type {string[]} */
  const texts = [];
  for (const l of lits) {
    if (typeof l !== "string" || l === "" || /^[=<>]/.test(l) || /^\s*[-+]?[$€£]?\s*[0-9.]/.test(l) || /^(true|false)$/i.test(l)) return null;
    if (values.some((v) => v !== l && v.toLowerCase() === l.toLowerCase())) return null;
    texts.push(l);
  }
  if (cond.test === "eq") return [[[range, quoteFormula(`=${escapeCriterion(texts[0] ?? "")}`)]]];
  if (cond.test === "ne") return [[[range, quoteFormula(`<>${escapeCriterion(texts[0] ?? "")}`)], [range, quoteFormula("<>")]]];
  if (cond.test === "in") return [...new Set(texts)].map((l) => [[range, quoteFormula(`=${escapeCriterion(l)}`)]]);
  return null;
}

/* A table step as `{sheet, table, conds}` (its rows those of an input table passing every condition), or null. */
/** @param {string} name @param {Map<string, RowSet | null>} sets @param {Map<string, Step>} steps
 *  @param {(name: string) => TraceLine | undefined} traceOf @returns {RowSet | null} */
function setOf(name, sets, steps, traceOf) {
  const had = sets.get(name);
  if (had !== undefined) return had;
  const st = steps.get(name);
  /** @type {RowSet | null} */
  let out = null;
  if (st && st.op === "select") {
    const from = setOf(st.from, sets, steps, traceOf);
    if (from) out = { ...from, conds: [...from.conds, ...st.where] };
  } else if (st && st.op === "sort") {
    const from = setOf(st.from, sets, steps, traceOf);
    const t = traceOf(name);
    if (from && t && Array.isArray(t.undetermined) && t.undetermined.length === 0) out = from;
  }
  sets.set(name, out);
  return out;
}

/* COUNTIFS (or ROWS) and SUMIFS (or SUM) over a set, or null. */
/** @param {RowSet} set @param {string | null} sumField @returns {string | null} */
function setFormula(set, sumField) {
  const t = set.table;
  if (!t.rows.length) return null;
  /** @param {string} fieldName @returns {string | null} */
  const rangeOf = (fieldName) => {
    const i = t.fields.findIndex((f) => f.name === fieldName);
    return i < 0 ? null : `${sheetRef(t.sheet)}!$${colName(i + 1)}$2:$${colName(i + 1)}$${t.rows.length + 1}`;
  };
  /** @type {Crit[][]} */
  let alts = [[]];
  for (const c of set.conds) {
    const r = rangeOf(c.field);
    const cr = r && criteria(c, t, r);
    if (!cr) return null;
    /** @type {Crit[][]} */
    const next = [];
    for (const a of alts) for (const b of cr) next.push([...a, ...b]);
    if (next.length > MAX_COMBINATIONS) return null;
    alts = next;
  }
  /** @type {string | null} */
  let target = null;
  if (sumField) {
    const f = t.fields.find((x) => x.name === sumField);
    const column = t.columns.get(sumField);
    if (!f || !(f.type === "number" || f.type === "integer") || !column || !column.clean) return null;
    target = rangeOf(sumField);
  }
  /** @param {Crit[]} crit @returns {string} */
  const term = (crit) => {
    const args = crit.flat().join(",");
    const first = t.fields[0];
    if (!first) throw new TypeError("a table with rows has a field");
    if (!crit.length) return sumField ? `SUM(${target})` : `ROWS(${rangeOf(first.name)})`;
    return sumField ? `SUMIFS(${target},${args})` : `COUNTIFS(${args})`;
  };
  return alts.map(term).join("+");
}

/* The rounding formula for a ratio, or null at a half-way tie (where spreadsheets and bio-calc/1 may part). */
/** @param {string} expr @param {Figure} num @param {Figure} den @param {number} places @param {string} mode @returns {string | null} */
function rounded(expr, num, den, places, mode) {
  /** @param {number} p @param {"down" | "up"} m @returns {unknown} */
  const at = (p, m) => divide(num, den, { places: p, mode: m });
  const exact = (() => { const a = at(places, "down"), b = at(places, "up"); return !!a && !!b && member(a, "value") === member(b, "value") && member(a, "sign") === member(b, "sign"); })();
  const lo = at(places + 1, "down"), hi = at(places + 1, "up");
  if (!lo || !hi || refused(lo) || refused(hi) || member(lo, "undetermined")) return null;
  const tie = member(lo, "value") === member(hi, "value") && /5$/.test(String(member(lo, "value")));
  if (tie) return null;
  if (exact || mode === "half_even" || mode === "half_up") return `ROUND(${expr},${places})`;
  return `${mode === "down" ? "ROUNDDOWN" : "ROUNDUP"}(${expr},${places})`;
}

/**
 * The workbook for a calculation: `calc` as `calculations.read` answers it (`{question, period, recipe, method_version,
 * result_key, inputs: [{name, kind, sha?, figure?, content_id?}], results}`), `tables` the input tables by name
 * (`{sha, fields, rows}`, from `calculations.readTable`). Answers `{bytes, sheets, formulas, labelled, cells}`, `cells`
 * the cells the sheets lay out (R22); more than `maxCells` of them answers `{cells, tooLarge: true}` and writes no file.
 * @param {Calculation} calc @param {{readonly [name: string]: ExportTable | undefined}} tables @param {{maxCells?: number}} [opts]
 * @returns {Built}
 */
export function buildExport(calc, tables, { maxCells = Infinity } = {}) {
  const recipe = calc.recipe;
  const taken = new Set(["results", "method"]);
  /** @type {{[name: string]: unknown}} */
  const bound = {};
  const tableOf = new Map(/** @type {Array<[string, SheetTable]>} */ ([]));
  for (const inp of calc.inputs || []) {
    if (inp.kind === "table") {
      const t = tables[inp.name];
      if (!t) throw new TypeError(`no table is handed for the input ${inp.name}`);
      const columns = new Map(t.fields.map((f) => [f.name, writeColumn(f, t.rows)]));
      tableOf.set(inp.name, { ...t, sheet: sheetName(inp.name, taken), columns });
      bound[inp.name] = { fields: t.fields, rows: t.rows };
    } else bound[inp.name] = inp.figure;
  }
  /* the per-step values for the same recipe and inputs: calc-grammar's own, read beside the stored results */
  const run = evaluate(recipe, bound);
  const trace = new Map((run && "trace" in run && run.trace ? run.trace : []).map((t) => [t.step, t]));
  const stored = calc.results && typeof calc.results === "object" ? calc.results : {};
  /** @param {string} name @returns {unknown} */
  const resultOf = (name) => (Object.prototype.hasOwnProperty.call(stored, name) ? Reflect.get(stored, name)
    : name === recipe.output && calc.result !== undefined ? calc.result : trace.get(name)?.output);

  /** @type {XSheet[]} */
  const sheets = [];
  for (const t of tableOf.values()) {
    /** @type {Array<Array<XCell | null>>} */
    const rows = [t.fields.map((f) => S(f.name))];
    t.rows.forEach((_, i) => rows.push(t.fields.map((f) => t.columns.get(f.name)?.cells[i] ?? null)));
    sheets.push({ name: t.sheet, rows });
  }

  /* results: the figure inputs first, then one row per step */
  /** @type {Array<Array<XCell | null>>} */
  const res = [[S("step"), S("op"), S("result"), S("how"), S("numerator"), S("denominator")]];
  const rowOf = new Map(/** @type {Array<[string, number]>} */ ([]));
  const figures = new Map((calc.inputs || []).filter((i) => i.kind !== "table").map((i) => [i.name, i.figure]));
  for (const inp of calc.inputs || []) {
    if (inp.kind === "table") continue;
    res.push([S(inp.name), S("input"), valueCell(inp.figure), S(word("workbooks.cited_figure"))]);
    rowOf.set(inp.name, res.length);
  }
  const steps = new Map(recipe.steps.map((s) => [s.as, s]));
  const sets = new Map([...tableOf.entries()].map(([n, t]) => /** @type {[string, RowSet | null]} */ ([n, { table: t, conds: [] }])));
  let formulas = 0, labelled = 0;
  /** @param {string} name @returns {{ref: string, figure: Figure} | null} */
  const numberAt = (name) => {
    const r = rowOf.get(name);
    if (!r) return null;
    const v = figures.has(name) ? figures.get(name) : resultOf(name);
    const f = member(v, "numerator") !== undefined ? member(v, "value") : v;
    return oneNumber(f) ? { ref: `$C$${r}`, figure: f } : null;
  };
  for (const st of recipe.steps) {
    const v = resultOf(st.as);
    const plainV = member(v, "numerator") !== undefined ? member(v, "value") : v;
    /** @type {string | null} */
    let f = null;
    if (FORMULA_OPS.has(st.op) && oneNumber(plainV)) {
      if (st.op === "count") { const s = setOf(st.from, sets, steps, (n) => trace.get(n)); f = s && setFormula(s, null); }
      else if (st.op === "sum") { const s = setOf(st.from, sets, steps, (n) => trace.get(n)); f = s && setFormula(s, st.field); }
      else if (st.op === "difference") {
        const a = numberAt(st.a), b = numberAt(st.b);
        f = a && b ? `${a.ref}-${b.ref}` : null;
      } else if (st.op === "ratio" || st.op === "share") {
        const places = st.places ?? RATIO_DEFAULT.places, mode = st.mode ?? RATIO_DEFAULT.mode;
        if (st.op === "ratio") {
          const a = numberAt(st.numerator), b = numberAt(st.denominator);
          f = a && b ? rounded(`${a.ref}/${b.ref}`, a.figure, b.figure, places, mode) : null;
        } else {
          const part = setOf(st.part, sets, steps, (n) => trace.get(n)), whole = setOf(st.whole, sets, steps, (n) => trace.get(n));
          const num = part && setFormula(part, st.field ?? null), den = whole && setFormula(whole, st.field ?? null);
          const numerator = member(v, "numerator"), denominator = member(v, "denominator");
          f = num && den && v && isFigure(numerator) && isFigure(denominator)
            ? rounded(`(${num})/(${den})`, numerator, denominator, places, mode) : null;
        }
      }
    }
    /** @type {Array<XCell | null>} */
    const row = [S(st.as), S(st.op)];
    if (f && oneNumber(plainV)) { row.push({ f, cached: { t: "n", v: numText(plainV) } }, S(FORMULA_LABEL)); formulas++; }
    else { row.push(valueCell(v), S(COMPUTED_LABEL)); labelled++; }
    if (member(v, "numerator") !== undefined) row.push(valueCell(member(v, "numerator")), valueCell(member(v, "denominator")));
    res.push(row);
    rowOf.set(st.as, res.length);
  }
  sheets.push({ name: "results", rows: res });

  /** @type {Array<Array<XCell | null>>} */
  const method = [[S("question"), S(calc.question ?? "")], [S("period"), S(typeof calc.period === "string" ? calc.period : canonicalJson(calc.period ?? null))],
    [S("recipe"), S(canonicalJson(recipe))], [S("method version"), S(calc.method_version || METHOD)],
    [S("result key"), S(calc.result_key ?? "")], [S("input"), S("kind"), S("sha256")]];
  for (const inp of calc.inputs || [])
    method.push([S(inp.name), S(inp.kind), S(inp.kind === "table" ? inp.sha : inp.sha || sha256HexSync(canonicalJson(inp.figure ?? null)))]);
  method.push([S("results"), S(word("workbooks.result_count_sum", { computed_label: String(COMPUTED_LABEL) }))]);
  sheets.push({ name: "method", rows: method });
  const cells = sheets.reduce((n, s) => n + s.rows.reduce((m, r) => m + r.length, 0), 0);
  if (cells > maxCells) return { cells, tooLarge: true };
  return { bytes: writeXlsx(sheets), sheets: sheets.map((s) => s.name), formulas, labelled, cells };
}
