/* workbooks — the second engine of the calculation (requirements: `build/requirements/workbooks.md`). A member's own
 * spreadsheet analysis held in the record: its input cells bound, cell for cell, to captured sources; its formulas
 * recomputed by the instance's pinned engine (`sheet-worker`, through `ctx.recompute`) and compared with the file's
 * cached values, which is agreement between two engines, never accuracy; linted; carrying a method note and,
 * optionally, a second member's check. A recipe calculation can be exported to XLSX. Nothing here is a gate (R16): no
 * act of any module waits on, or is refused for, anything this module holds.
 *
 * REACHED as `workbooksOf(ctx, deps)`: one instance per host (the Durable Object's storage), made on the first call.
 * At creation it creates and declares its tables (R18). `ctx.recompute(captureSha)` is the plane's call to the
 * `SHEET_WORKER` binding; absent, a recompute records "not recomputed here: no engine bound" (R7).
 * `deps`:
 *   record, membership     record-core and membership on the same host unless a test passes its own.
 *   provenance             whether a capture is held, its home, its origin and its capture grade (R1, R12, R13).
 *   content                a cited figure's extent: its sight, its text and its capture (R3, R4, R12, R13).
 *   calculations           `readTable` and `read` (R3, R4, R12, R14), read through one adapter each.
 *   bytesOf(sha)           a capture's bytes (default: the record's evidence store).
 *   now                    the module's clock, an ISO instant (default: the wall clock). */

import { recordOf, storageSqlOf } from "../record-core/index.mjs";
import { membershipOf } from "../membership/index.mjs";
import { xlsxEntry, rangeUnitFor, a1Corner } from "../formats-xlsx.mjs";
import { ENGINE_NAME, ENGINE_VERSION } from "../../../sheet-worker/src/contract.mjs";
import { WORKBOOKS_TABLES, migrateWorkbooks } from "./schema.mjs";
import { GRID, cellAt, cellName, splitRange, cellValue, sourceValue, sameValue, closeNumbers } from "./cells.mjs";
import { indexWorkbook, inputCells, lintFindings, LINT_KINDS } from "./lint.mjs";
import { buildExport } from "./export.mjs";
import { XLSX_CONTENT_TYPE, XLSX_MAX_COLUMNS } from "./xlsxwrite.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { boundOf, statement } from "../read-bounds.mjs";
/** @import { RecordCore, RecordStorage, SqlHandle, SqlValue } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { Content } from "../content/index.mjs" */
/** @import { Home, PartsNamed, CaptureGrade, Origin } from "../provenance/index.mjs" */
/** @import { Value } from "./cells.mjs" */
/** @import { CellRow, Grid, Facts, InputCell, Finding, WorkbookIndex } from "./lint.mjs" */
/** @import { Calculation, ExportTable } from "./export.mjs" */
/** @import { Field } from "../calc-grammar/tables.mjs" */
/** @import { ReadTableArgs, ReadArgs } from "../calculations/index.mjs" */

/** The provenance a workbook's capture is read through (R1, R12, R13): the members this module calls.
 *  @typedef {{homeOf: (captureSha: unknown) => Home | null, partsNamed: (bundleId: unknown, sha: unknown) => PartsNamed,
 *    captureGrade: (captureSha: unknown) => CaptureGrade, originOf: (bundleId: unknown) => Origin | null}} ProvenanceReader */
/** The calculations a binding and an export read (R3, R4, R12, R14, R23): the members this module calls, each optional, taking
 *  what calculations states they take.
 *  @typedef {{readTable?: (args: ReadTableArgs) => unknown, read?: (args: ReadArgs) => unknown}} CalculationsReader */
/** A table as the adapter reads it (J1). @typedef {ExportTable & {row_count: number | null, grade_facts: unknown}} Table */
/** The plane's call to the engine (R6, R7). @typedef {(captureSha: string) => unknown} Engine */
/** A capture's bytes, by sha. @typedef {(sha: string) => Promise<Uint8Array | null> | Uint8Array | null} BytesOf */
/** What `workbooksOf` and the class take: the modules it uses, each optional.
 *  @typedef {{record?: RecordCore, membership?: Membership, provenance?: ProvenanceReader | null, content?: Content | null,
 *    calculations?: CalculationsReader | null, recompute?: Engine | null, bytesOf?: BytesOf | null, now?: (() => string) | null}} WorkbooksDeps */
/** The host: a Durable Object's state (`{storage}`) or its storage itself, with the plane's engine call.
 *  The storage holds its SQL (`storage.sql`), which the module's tables live in.
 *  @typedef {({readonly storage: HostStorage} | HostStorage) & {readonly recompute?: Engine | null}} WorkbooksHost */
/** A host's storage: record-core's, holding its SQL. @typedef {RecordStorage & {readonly sql: unknown}} HostStorage */
/** Every refusal (R1–R11, R13, R22), with the figures each states beside it. @typedef {{ok: false, reason: string, detail: string}} Refusal */
/** A workbook row as `workbooks` holds it. @typedef {{capture_sha: string, project: string, question: string, period: string, origin: string, author: string, at: string, facts: string}} WorkbookRow */
/** A workbook row read back, its JSON read. @typedef {{capture_sha: string, project: string, question: string, period: unknown, origin: unknown, author: string, at: string, facts: Facts}} Workbook */
/** A binding row. @typedef {{binding_id: number, capture_sha: string, project: string, sheet: string, range: string, input: string, bound_by: string, bound_at: string, unbound_by: string | null, unbound_at: string | null, unbind_reason: string | null}} BindingRow */
/** A recompute row. @typedef {{recompute_id: number, capture_sha: string, project: string, status: string, engine: string | null, engine_version: string | null, at: string, by: string, reason: string | null, why: string | null, answer: string}} RecomputeRow */
/** A binding's input as held: a table's range or a cited figure's extent. @typedef {{table?: unknown, range?: unknown, extent?: unknown}} Input */
/** A source's grid, or why it is none (R3, R4).
 *  @typedef {{why?: undefined, kind: "table" | "extent", table?: Table, row?: object, rows: number, cols: number, at: (i: number, j: number) => Value, label: (i: number, j: number) => string} | {why: string}} Source */
/** R4: a binding compared with its source. @typedef {{agrees: boolean, compared: number, differing: Differing[], undetermined?: string}} Comparison */
/** R3, R4: a binding as every read shows it. @typedef {{binding_id: number, range: string, input: unknown, bound_by: string, bound_at: string, state: "bound" | "unbound", unbound_by?: string | null, unbound_at?: string | null, unbind_reason?: string | null} & Comparison} BindingView */
/** R6, R7: the counts a recompute records. @typedef {{compared: number, agreed: number, differed: number, not_recomputed: number, volatile: number, cache_stale: number}} Counts */
/** R6, R7: a recompute's recorded lists. @typedef {{counts: Counts, differing: object[], not_recomputed: object[], volatile: object[], cache_stale: object[], truncated?: {[list: string]: number}}} RecomputeBody */
/** R8: the disclosure a recompute statement carries. @typedef {{text: string, status: string, meaning?: string, measure?: object}} Disclosure */
/** R6–R8: a recompute as every read shows it.
 *  @typedef {{status: string, engine: string | null, engine_version: string | null, at: string, by: string, reason?: string, why?: string | null,
 *    counts: unknown, differing: unknown, not_recomputed: unknown, volatile: unknown, cache_stale: unknown, truncated?: unknown, meaning?: string, disclosure?: Disclosure}} RecomputeView */
/** R6, R7: a recompute's lists as the row holds them. @typedef {{counts?: Counts, differing?: object[], not_recomputed?: object[], volatile?: object[], cache_stale?: object[], truncated?: {[list: string]: number}}} StoredBody */
/** R6: the engine's answer as a recompute reads it. @typedef {{cells: unknown[], engine: unknown, engine_version: unknown}} EngineAnswer */
/** R4: a cell that differs from its source. @typedef {{cell: string, workbook_value: unknown, source_value: unknown}} Differing */
/** R10: a method note as every read shows it. @typedef {{purpose: string, sources: unknown, steps: string, limitations: string, by: string, at: string, current: boolean}} MethodNote */
/** R12: one input's grade facts: a bound input at its source's capture grade capped by its derivation, or an unbound one, D.
 *  @typedef {{cell: string, binding_id?: number | null, source?: object | null, capture_grade?: unknown, derivation?: unknown, grade?: unknown, basis?: string}} InputGrade */
/** R12: the grade facts a read answers (K1447 (ii)).
 *  @typedef {{inputs: InputGrade[], results: Array<{cell: string, derivation_step: string, grade: string}>, method: {graded: boolean, disclosed: MethodNote | null}, rule: string}} GradeFacts */
/** R2: a workbook read whole.
 *  @typedef {{ok: true, workbook: {capture_sha: string, project: string, question: string, period: unknown, origin: unknown, author: string, at: string, sheets: Array<{name: string, hidden: boolean}>, counts: {cells: number, formulas: number}},
 *    bindings: BindingView[], inputs: Array<{cell: string, type: string | null, value: string | null, bound: boolean, binding_id: number | null, grade?: string, basis?: string}>,
 *    recompute: RecomputeView | null, lint: Array<Finding & {notes: Array<{note: string, by: string, at: string}>}>, method_notes: MethodNote[],
 *    checks: Array<{outcome: string, note: string | null, by: string, at: string}>, grade_facts: GradeFacts, disclosure: Disclosure | undefined}} WorkbookRead */

/* a member of a value another module hands back, read by name */
/** @param {unknown} v @param {string} k @returns {unknown} */
const member = (v, k) => (v && typeof v === "object" && k in v ? Reflect.get(v, k) : undefined);
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/* the provenance content holds (its `provenance`, the one instance on the host), as this module reads it */
/** @param {unknown} v @returns {v is ProvenanceReader} */
const isProvenanceReader = (v) => !!v && typeof member(v, "homeOf") === "function" && typeof member(v, "partsNamed") === "function"
  && typeof member(v, "captureGrade") === "function" && typeof member(v, "originOf") === "function";
/* a range this module stored (`A1:B2` or `A1`, R3), as its two corners; a stored range is always two readable corners */
/** @param {string} range @returns {[{row: number, col: number}, {row: number, col: number}]} */
const corners = (range) => {
  const [ra, rb] = range.split(":");
  const p1 = cellAt(ra), p2 = cellAt(rb ?? ra);
  if (!p1 || !p2) throw new TypeError(`a stored range is two corners: ${range}`);
  return [p1, p2];
};
/* a table's field at a column the range was checked to lie within */
/** @param {Table} t @param {number} i @returns {Field} */
const fieldAt = (t, i) => {
  const f = t.fields[i];
  if (!f) throw new TypeError(`no field at column ${i + 1}`);
  return f;
};
/* a row this module has just written and read back */
/** @template T @param {T | null} row @returns {T} */
const held = (row) => {
  if (row === null) throw new TypeError("the row just written is not held");
  return row;
};

export { WORKBOOKS_SCHEMA, WORKBOOKS_TABLES } from "./schema.mjs";
export { LINT_KINDS } from "./lint.mjs";
export { COMPUTED_LABEL, FORMULA_LABEL } from "./export.mjs";
export { workbooksOps, WORKBOOKS_OPS } from "./ops.mjs";

/** @type {ReadonlyArray<string>} */
export const RECOMPUTE_STATUSES = Object.freeze(["agrees", "differs", "partial", word("workbooks.recomputed")]);
/** @type {ReadonlyArray<string>} */
export const CHECK_OUTCOMES = Object.freeze(["agrees", "disagrees", "could_not_check"]);
export const NOT_RECOMPUTED = word("workbooks.recomputed");
/** R1, R20 (G44, G137e; K1881, K4662, K4835 (1)): the add's bounds, each a `READ_BOUNDS` row (BOB's figures). A capture
 *  stored above `WORKBOOK_FILE_MAX_BYTES` is refused before any byte loads; a workbook's cells are listed only while
 *  their JSON is within `WORKBOOK_CELLS_MAX_BYTES`, and a workbook of more than `WORKBOOK_CELLS_MAX` cells is refused,
 *  so the whole lifecycle (add, read, lint, inputs, recompute) survives the Durable Object's memory (measured). */
export const WORKBOOK_FILE_MAX_BYTES = boundOf("workbook", "bytes");
export const WORKBOOK_CELLS_MAX_BYTES = boundOf("workbook", "cells_json_bytes");
export const WORKBOOK_CELLS_MAX = boundOf("workbook", "cells");
/** R6: how many cells each recorded list keeps; the counts are always whole, and a cut list says how many it left. */
export const LIST_MAX = 2000;
/** R8: the meaning every recompute statement carries. */
export const RECOMPUTE_MEANING = word("workbooks.agreement_between_file");
/** R8: the engine's measured agreement on the corpus, as `sheet-worker`'s job recorded it (T33-18, K1531), for the
 *  engine build it was measured on. Another build answers that it is not measured. */
/** @type {Readonly<{engine: string, engine_version: string, corpus: string, cells: string, workbooks: string, within_bounds: {cells: string, workbooks: string}, recorded_by: string}>} */
export const ENGINE_MEASURE = Object.freeze({
  engine: ENGINE_NAME, engine_version: ENGINE_VERSION,
  corpus: "the 111 link-free corpus workbooks with formulas",
  cells: "98.85% of 200,551 cells", workbooks: "81 of 111 workbooks whole (73%)",
  within_bounds: { cells: "97.96% of 82,985 cells", workbooks: "73 of 99 workbooks whole (74%)" },
  recorded_by: "sheet-worker's job, T33 (K1531)",
});
/** R12: the derivation step every formula result carries, and its grade until the engine's measure is ruled enough. */
/** @type {Readonly<{step: string, grade: string}>} */
export const ENGINE_STEP = Object.freeze({ step: "third-party engine", grade: "undetermined" });

/** @type {{readonly [grade: string]: number}} */
const GRADE_RANK = { A: 4, B: 3, C: 2, D: 1 };
/** @param {string} g @returns {number} */
const rankOf = (g) => (Object.hasOwn(GRADE_RANK, g) ? GRADE_RANK[g] ?? 0 : 0);
/** @param {string | null} a @param {string | null} b @returns {string | null} */
const weaker = (a, b) => (!a ? b : !b ? a : (rankOf(a) || 0) <= (rankOf(b) || 0) ? a : b);
const SHA_RE = /^[0-9a-f]{64}$/;
/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" ? v.trim() : "");
/** @param {unknown} v @returns {string} */
const json = (v) => JSON.stringify(v ?? null);
/** @param {SqlValue | undefined} s @returns {unknown} */
const parse = (s) => { try { return JSON.parse(String(s)); } catch { return null; } };
/** @param {string} reason @param {string} detail @param {object} [extra] @returns {Refusal} */
const refusal = (reason, detail, extra = {}) => ({ ok: false, reason, detail, ...extra });
/** @param {number} n @returns {string} */
const megabytes = (n) => (n / 1e6).toFixed(1);
/* R1: a capture or a file over its bound: `condition` says which bound fired, `stored_size` or `declared_text`. */
/** @param {number} size @param {number} bound @param {string} condition @returns {Refusal} */
const fileTooLarge = (size, bound, condition) => refusal("WORKBOOK_FILE_TOO_LARGE",
  localize("refusal.WORKBOOK_FILE_TOO_LARGE", "This file is {size} MB, more than the {bound} MB that can be added as a workbook. The original is unchanged.",
           { size: megabytes(size), bound: megabytes(bound) }),
  { size: megabytes(size), bound: megabytes(bound), size_bytes: size, bound_bytes: bound, condition,
    limit: condition === "declared_text" ? statement("office", "text_bytes", size) : statement("workbook", "bytes", size) });
/* R1, R2: a workbook of more cells than can be held and read; `condition` is `cell_count` or `cell_bytes`. */
/** @param {number} cells @param {string} condition @param {number} [bound] @returns {Refusal} */
const cellsTooLarge = (cells, condition, bound = WORKBOOK_CELLS_MAX) => refusal("WORKBOOK_TOO_LARGE",
  localize("refusal.WORKBOOK_TOO_LARGE", "This workbook has {cells} cells, more than the {bound_cells} that can be held and read here.",
           { cells: String(cells), bound_cells: String(bound) }),
  { cells, bound_cells: bound, condition, limit: { ...statement("workbook", "cells", cells), bound } });
/* R21: the cells the add did not keep, how many and why (one whose reference cannot be read, a repeat of an earlier cell's
   reference); present only when something was dropped. A row or cell with no `r` is placed by its position by the reader
   (office-readers R48) and held, so it is never counted here. */
/** @param {{unreadable: number, repeated: number}} by @param {number} count @returns {object} */
const droppedStatement = (by, count) => ({ count, ...by,
  statement: localize("workbooks.cells_not_kept", "{count} cells were not kept: {unreadable} with a reference that cannot be read, {repeated} repeating an earlier cell's reference.",
                      { count: String(count), unreadable: String(by.unreadable), repeated: String(by.repeated) }) });
/* R22: a recipe whose export would lay out more cells than the workbook bound, or a table wider than a sheet (XFD). */
/** @param {number} cells @returns {Refusal} */
const exportTooLarge = (cells) => refusal("EXPORT_TOO_LARGE",
  localize("refusal.EXPORT_TOO_LARGE", "This calculation's tables would make a workbook of {cells} cells, more than the {bound_cells} that can be exported.",
           { cells: String(cells), bound_cells: String(WORKBOOK_CELLS_MAX) }),
  { cells, bound_cells: WORKBOOK_CELLS_MAX, limit: statement("workbook", "cells", cells) });
/** @param {number} columns @returns {Refusal} */
const exportTooWide = (columns) => refusal("EXPORT_TOO_WIDE",
  localize("refusal.EXPORT_TOO_WIDE", "A table of this calculation has {columns} columns, more than the {bound_columns} a spreadsheet sheet holds.",
           { columns: String(columns), bound_columns: String(XLSX_MAX_COLUMNS) }),
  { columns, bound_columns: XLSX_MAX_COLUMNS });
/** @param {object[]} list @returns {{list: object[], left: number}} */
const cut = (list) => (list.length > LIST_MAX ? { list: list.slice(0, LIST_MAX), left: list.length - LIST_MAX } : { list, left: 0 });

/* The calculations contract, read through one adapter each (J1): a table `{sha, fields, rows, grade_facts}` or null;
   a calculation `{calc_id, question, period, recipe, method_version, result_key, inputs, results}` or null. */
/** @param {unknown} answer @returns {Table | null} */
export function tableFrom(answer) {
  if (!answer || member(answer, "ok") === false || member(answer, "found") === false) return null;
  const inner = member(answer, "table");
  const t = inner && typeof inner === "object" ? inner : answer;
  if (!isTableShape(t)) return null;
  const rows = member(answer, "rows");
  return { sha: member(t, "sha") ?? null, fields: t.fields, rows: t.rows, row_count: typeof rows === "number" && Number.isInteger(rows) ? rows : null,
           grade_facts: member(t, "grade_facts") ?? member(answer, "grade_facts") ?? null };
}
/* calculations' table as this module reads it: its fields and rows each a list (J1) */
/** @param {unknown} t @returns {t is ExportTable} */
const isTableShape = (t) => isList(member(t, "fields")) && isList(member(t, "rows"));
/** @param {unknown} answer @returns {Calculation | null} */
export function calculationFrom(answer) {
  if (!answer || member(answer, "ok") === false || member(answer, "found") === false) return null;
  const inner = member(answer, "calculation");
  const c = inner && typeof inner === "object" ? inner : answer;
  return isCalculationShape(c) ? c : null;
}
/* calculations' calculation as this module reads it: a recipe and a list of inputs (J1) */
/** @param {unknown} c @returns {c is Calculation} */
const isCalculationShape = (c) => !!c && !!member(c, "recipe") && isList(member(c, "inputs"));

const instances = new WeakMap(/** @type {Array<[object, Workbooks]>} */ ([]));

/** One instance per host (the Durable Object's storage).
 *  @param {WorkbooksHost} ctx @param {WorkbooksDeps} [deps] @returns {Workbooks} */
export function workbooksOf(ctx, deps = {}) {
  const storage = ctx && ctx.storage ? ctx.storage : ctx;
  let w = instances.get(storage);
  if (!w) {
    w = new Workbooks({ storage, recompute: ctx && typeof ctx.recompute === "function" ? ctx.recompute : null, ...deps });
    instances.set(storage, w);
  }
  return w;
}

export class Workbooks {
  /** @type {HostStorage} */ storage;
  /** @type {SqlHandle} */ sql;
  /** @type {RecordCore} */ record;
  /** @type {Membership} */ membership;
  /** @type {ProvenanceReader | null} */ provenance;
  /** @type {Content | null} */ content;
  /** @type {CalculationsReader | null} */ calculations;
  /** @type {Engine | null} */ engine;
  /** @type {(sha: string) => Promise<Uint8Array | null> | Uint8Array | null} */ bytesOf;
  /** @type {() => string} */ now;
  /** @param {WorkbooksDeps & {storage: HostStorage}} deps */
  constructor({ storage, record, membership, provenance, content, calculations = null, recompute = null, bytesOf = null, now }) {
    this.storage = storage;
    this.sql = storageSqlOf(storage);
    this.record = record || recordOf({ storage });
    this.membership = membership || membershipOf({ storage }, { record: this.record });
    const contentProvenance = content ? member(content, "provenance") : null;
    this.provenance = provenance || (isProvenanceReader(contentProvenance) ? contentProvenance : null);
    this.content = content || null;
    this.calculations = calculations;
    this.engine = typeof recompute === "function" ? recompute : null;
    this.#ownBytes = typeof bytesOf !== "function";
    this.bytesOf = typeof bytesOf === "function" ? bytesOf : (sha) => this.#evidenceBytes(sha);
    this.now = typeof now === "function" ? now : () => new Date().toISOString();
    migrateWorkbooks(this.sql);
    const d = this.record.declareTable("workbooks", [...WORKBOOKS_TABLES]);
    if (d && d.ok === false && d.reason !== "TABLE_DECLARED") throw new Error(`workbooks: ${d.reason}`);
  }

  #ownBytes = true;
  /* the provenance every capture is read through; absent, a read of it fails as a call on nothing does (each such read is
     inside a `try`, which answers its null) */
  /** @returns {Content} */
  #contentReader() {
    if (!this.content) throw new TypeError("Cannot read properties of null (no content)");
    return this.content;
  }
  /** @returns {ProvenanceReader} */
  #provenance() {
    if (!this.provenance) throw new TypeError("Cannot read properties of null (no provenance)");
    return this.provenance;
  }
  /* this module's own tables, read back: each row as the table holds it (R18) */
  /** @template T @param {string} q @param {...SqlValue} a @returns {T[]} */
  #rows(q, ...a) { return /** @type {T[]} */ ([...this.sql.exec(q, ...a)]); }
  /** @template T @param {string} q @param {...SqlValue} a @returns {T | null} */
  #one(q, ...a) { for (const r of this.sql.exec(q, ...a)) return /** @type {T} */ (r); return null; }

  /** @param {string} sha @returns {Promise<Uint8Array | null>} */
  async #evidenceBytes(sha) {
    const store = this.record.evidenceStore && this.record.evidenceStore();
    if (!store) return null;
    const obj = await store.get(sha);
    return obj ? new Uint8Array(await obj.arrayBuffer()) : null;
  }

  /* ---- sight (R13) ---- */

  /** @param {unknown} bundleId @param {unknown} viewer @returns {boolean} */
  #sees(bundleId, viewer) {
    if (!bundleId || typeof viewer !== "string" || !viewer) return false;
    try { return !!this.membership.inSight(bundleId, viewer); } catch { return false; }
  }

  /** @param {string} sha @returns {Home | null} */
  #home(sha) {
    try { return this.provenance ? this.provenance.homeOf(sha) : null; } catch { return null; }
  }

  /** @param {string} sha @param {unknown} viewer @returns {boolean} */
  #captureSeen(sha, viewer) {
    const h = this.#home(sha);
    return !!h && this.#sees(h.bundleId, viewer);
  }

  /* R23: a table is read whole only by asking for it (`rows: "all"`); every other read (its sight, its grade facts, its
     shape) asks for one row. */
  /** @param {unknown} sha @param {unknown} viewer @param {{all?: boolean}} [opts] @returns {Promise<Table | null>} */
  async #readTable(sha, viewer, { all = false } = {}) {
    const calculations = this.calculations;
    if (!calculations || typeof calculations.readTable !== "function") return null;
    /* calculations reads a sha and a viewer only as text, refusing or withholding any other value as it does null */
    const ask = { sha: typeof sha === "string" ? sha : null, viewer: typeof viewer === "string" ? viewer : null };
    try { return tableFrom(await calculations.readTable(all ? { ...ask, rows: "all" } : { ...ask, limit: 1 })); } catch { return null; }
  }

  /** @param {unknown} id @param {unknown} viewer */
  #readExtent(id, viewer) {
    if (!this.content || typeof id !== "string" || !id) return null;
    try {
      const r = this.content.contentRead({ id, viewer });
      return r && r.ok ? r : null;
    } catch { return null; }
  }

  /** @param {unknown} input @param {unknown} viewer @returns {Promise<boolean>} */
  async #sourceSeen(input, viewer) {
    const table = member(input, "table"), extent = member(input, "extent");
    if (input && table) return !!(await this.#readTable(table, viewer));
    if (input && extent) return !!this.#readExtent(extent, viewer);
    return false;
  }

  /** R13: the workbook row, or null when it is absent or withheld: its project, its capture, or any source it is bound
   *  to, out of the viewer's sight. Every read and act answers both alike.
   *  @param {unknown} captureSha @param {unknown} project @param {unknown} viewer @returns {Promise<Workbook | null>} */
  async #workbook(captureSha, project, viewer) {
    const sha = str(captureSha).toLowerCase(), p = str(project);
    if (!SHA_RE.test(sha) || !p) return null;
    /** @type {WorkbookRow | null} */
    const row = this.#one(`SELECT * FROM workbooks WHERE capture_sha=? AND project=?`, sha, p);
    if (!row || !this.#sees(p, viewer) || !this.#captureSeen(sha, viewer)) return null;
    /** @type {Array<{input: string}>} */
    const inputs = this.#rows(`SELECT input FROM workbook_bindings WHERE capture_sha=? AND project=?`, sha, p);
    for (const b of inputs)
      if (!(await this.#sourceSeen(parse(b.input), viewer))) return null;
    /* the facts the add wrote (R1): this module's own column, read back */
    const decoded = /** @type {Facts | null} */ (parse(row.facts));
    /** @type {Facts} */
    const none = {};
    const facts = decoded || none;
    return { ...row, period: parse(row.period), origin: parse(row.origin), facts };
  }

  /** @param {unknown} captureSha @param {unknown} project @returns {Refusal} */
  #absent(captureSha, project) {
    return refusal("NO_SUCH_WORKBOOK", "no workbook is held for this capture in this project", {
      capture_sha: typeof captureSha === "string" ? captureSha : null, project: typeof project === "string" ? project : null });
  }

  /* R20: the workbook's cells are read from the store a cursor or a lookup at a time, never all at once: a workbook held
     whole at 250,000 cells would not fit the object as 250,000 rows of objects beside its readers. */
  /** @param {Workbook} wb @returns {Grid} */
  #grid(wb) {
    const key = [wb.capture_sha, wb.project];
    const sql = this.sql;
    /* a cursor over this module's own cells, each row as `workbook_cells` holds it */
    /** @param {Iterable<unknown, void, undefined>} rows @returns {Iterable<CellRow, void, undefined>} */
    const cells = (rows) => /** @type {Iterable<CellRow, void, undefined>} */ (rows);
    /** @param {string} q @param {...SqlValue} a @returns {number} */
    const countOf = (q, ...a) => { for (const x of sql.exec(q, ...a)) return Number(x.n); throw new Error("Expected exactly one result, got 0"); };
    /** @param {string} q @param {...SqlValue} a @returns {CellRow | null} */
    const first = (q, ...a) => { for (const x of cells(sql.exec(q, ...a))) return x; return null; };
    return {
      count: () => countOf(`SELECT COUNT(*) AS n FROM workbook_cells WHERE capture_sha=? AND project=?`, ...key),
      formulaCount: () => countOf(`SELECT COUNT(*) AS n FROM workbook_cells WHERE capture_sha=? AND project=? AND formula IS NOT NULL`, ...key),
      formulas: () => cells(sql.exec(`SELECT sheet, cell, r, c, type, value, formula, cached FROM workbook_cells WHERE capture_sha=? AND project=? AND formula IS NOT NULL ORDER BY sheet, r, c`, ...key)),
      errors: () => cells(sql.exec(`SELECT sheet, cell, r, c, type, value, formula, cached FROM workbook_cells WHERE capture_sha=? AND project=? AND type='error' ORDER BY sheet, r, c`, ...key)),
      at: (sheet, r, c) => first(`SELECT sheet, cell, r, c, type, value, formula, cached FROM workbook_cells WHERE capture_sha=? AND project=? AND sheet=? AND r=? AND c=?`, ...key, sheet, r, c),
      named: (sheet, cell) => first(`SELECT sheet, cell, r, c, type, value, formula, cached FROM workbook_cells WHERE capture_sha=? AND project=? AND sheet=? AND cell=?`, ...key, sheet, cell),
      extent: (sheet) => { for (const x of sql.exec(`SELECT MAX(r) AS rows, MAX(c) AS cols FROM workbook_cells WHERE capture_sha=? AND project=? AND sheet=?`, ...key, sheet)) return { rows: Number(x.rows ?? 0), cols: Number(x.cols ?? 0) }; return { rows: 0, cols: 0 }; },
      constantsIn: (sheet, r1, c1, r2, c2) => cells(sql.exec(`SELECT sheet, cell, r, c, type, value, formula, cached FROM workbook_cells WHERE capture_sha=? AND project=? AND sheet=? AND r BETWEEN ? AND ? AND c BETWEEN ? AND ?
                                                          AND formula IS NULL AND value IS NOT NULL ORDER BY r, c`, ...key, sheet, r1, r2, c1, c2)),
    };
  }

  /** R2 (R-OLD): the stored cells counted, not loaded; above the bound the read answers it stated, never a crash.
   *  @param {Workbook} wb @returns {Refusal | null} */
  #tooLarge(wb) {
    const n = this.#grid(wb).count();
    return n > WORKBOOK_CELLS_MAX ? cellsTooLarge(n, "cell_count") : null;
  }

  /** R1: whether the capture is held and how big it is, from the evidence store's heads alone: the whole's, else the
   *  sum of the parts its home names. `held` null when the store cannot say; `size` null when it states none.
   *  @param {string} sha @param {Home} home @returns {Promise<{held: boolean | null, size: number | null}>} */
  async #stored(sha, home) {
    const store = this.record.evidenceStore && this.record.evidenceStore();
    if (!store || typeof store.head !== "function") return { held: null, size: null };
    try {
      const h = await store.head(sha);
      if (h) return { held: true, size: Number.isFinite(Number(member(h, "size"))) ? Number(member(h, "size")) : null };
      /** @type {Array<{sha256: string, bytes: number}> | null} */
      let parts = null;
      try { const p = this.#provenance().partsNamed(home.bundleId, sha); parts = p && p.state === "named" ? p.parts : null; } catch { parts = null; }
      const unknown = { held: this.#ownBytes ? false : null, size: null };
      if (!parts || !parts.length) return unknown;
      for (const p of parts) if (!(await store.head(p.sha256))) return unknown;
      return { held: true, size: parts.reduce((n, p) => n + p.bytes, 0) };
    } catch { return { held: null, size: null }; }
  }

  /* ================================================================ R1 */

  /** R1: hold a workbook. Refusals in order: NO_SHA, CAPTURE_NOT_HELD (by the store's head), NO_QUESTION, NO_PERIOD,
   *  NO_PROJECT, then a repeat (`already: true`), then the size and cell refusals: WORKBOOK_FILE_TOO_LARGE for a capture
   *  stored above `WORKBOOK_FILE_MAX_BYTES` (before any byte loads) or a file whose text the reader will not read,
   *  NOT_A_WORKBOOK, WORKBOOK_TOO_LARGE above `WORKBOOK_CELLS_MAX` cells. The cheap refusals pay no read.
   *  @param {{captureSha?: unknown, question?: unknown, period?: unknown, project?: unknown, by?: unknown}} [args] @returns {Promise<object>} */
  async addWorkbook({ captureSha, question, period, project, by } = {}) {
    const sha = str(captureSha).toLowerCase();
    if (!SHA_RE.test(sha)) return refusal("NO_SHA", "a workbook is named by its capture's sha256, 64 hex characters");
    const home = this.#home(sha);
    /** @returns {Refusal} */
    const notHeld = () => refusal("CAPTURE_NOT_HELD", "no capture with this sha is held in this record");
    if (!home || !this.#sees(home.bundleId, by)) return notHeld();
    const stored = await this.#stored(sha, home);
    if (stored.held === false) return notHeld();
    if (!str(question)) return refusal("NO_QUESTION", "a workbook answers a question; state it");
    if (period === undefined || period === null || (typeof period === "string" && !period.trim())
        || (typeof period === "object" && !Object.values(period).some((v) => typeof v === "string" && v.trim())))
      return refusal("NO_PERIOD", "a workbook covers a period; state it");
    const p = str(project);
    const info = p ? this.record.bundleInfo(p) : null;
    if (!info || info.type !== "project" || !this.#sees(p, by)) return refusal("NO_PROJECT", "name a project this workbook is added to");
    if (this.#one(`SELECT 1 AS x FROM workbooks WHERE capture_sha=? AND project=?`, sha, p))
      return { ok: true, already: true, capture_sha: sha, project: p };
    if (stored.size !== null && stored.size > WORKBOOK_FILE_MAX_BYTES) return fileTooLarge(stored.size, WORKBOOK_FILE_MAX_BYTES, "stored_size");
    /** @type {Uint8Array | null} */
    let bytes = null;
    try { bytes = await this.bytesOf(sha); } catch { bytes = null; }
    if (!bytes) return notHeld();
    /** @type {unknown} */
    let text;
    /** @type {unknown} */
    let structure;
    try { text = await xlsxEntry.text(bytes, { inlineCellsMax: WORKBOOK_CELLS_MAX_BYTES }); } catch (e) { text = { ok: false, reason: `unreadable: ${String(member(e, "message"))}` }; }
    /* office-readers' answer, read member by member as this module reads it (R1) */
    const textSheets = member(text, "sheets");
    const sheets = text && member(text, "ok") && isList(textSheets) ? textSheets : null;
    const textMarks = member(text, "undetermined");
    /** @type {unknown[]} */
    const marks = (sheets || []).flatMap((s) => { const u = member(s, "undetermined"); return isList(u) ? u : u ? [u] : []; }).concat(text && isList(textMarks) ? textMarks : []);
    const guard = marks.find((m) => m && typeof m === "object" && member(m, "why") === "over_size_bound" && Number.isFinite(Number(member(m, "size"))) && Number.isFinite(Number(member(m, "bound"))));
    if (guard) return fileTooLarge(Number(member(guard, "size")), Number(member(guard, "bound")), "declared_text");
    const pieces = text && member(text, "piecewise");
    if (pieces && Number.isFinite(Number(member(pieces, "declared"))) && Number.isFinite(Number(member(pieces, "bound"))))
      return fileTooLarge(Number(member(pieces, "declared")), Number(member(pieces, "bound")), "declared_text");
    /* the reader counts the cells it would hold and refuses a sheet past its own bound (`TOO_MANY_OBJECTS` {n, bound}):
       to the member that is this module's refusal, stated with the count and the lower of the two bounds */
    const many = marks.find((m) => m && typeof m === "object" && member(m, "why") === "TOO_MANY_OBJECTS" && Number.isFinite(Number(member(m, "n"))) && Number(member(m, "n")) > WORKBOOK_CELLS_MAX);
    if (many) return cellsTooLarge(Number(member(many, "n")), "cell_count", Number.isFinite(Number(member(many, "bound"))) ? Math.min(Number(member(many, "bound")), WORKBOOK_CELLS_MAX) : WORKBOOK_CELLS_MAX);
    const counted = member(member(text, "counts"), "cells") ?? 0;
    if (sheets && sheets.some((s) => member(s, "cells") === null && member(s, "cells_held") === true)) return cellsTooLarge(Number(counted), "cell_bytes");
    if (!sheets || !sheets.length || sheets.some((s) => !isList(member(s, "cells")))) {
      const why = !text || !member(text, "ok") ? member(text, "reason") || "not an xlsx workbook"
        : marks.map((m) => (m && typeof m === "object" ? member(m, "why") || JSON.stringify(m) : String(m)))[0] || "no cells were read";
      return refusal("NOT_A_WORKBOOK", "office-readers gives no cells for this capture", { why });
    }
    /** @type {Array<{name: unknown, hidden: unknown, cells: unknown[]}>} */
    const read = sheets.map((s) => { const c = member(s, "cells"); return { name: member(s, "name"), hidden: member(s, "hidden"), cells: isList(c) ? c : [] }; });
    const listed = read.reduce((n, s) => n + s.cells.length, 0);
    if (Math.max(listed, Number(counted)) > WORKBOOK_CELLS_MAX) return cellsTooLarge(Math.max(listed, Number(counted)), "cell_count");
    try { structure = await xlsxEntry.structure(bytes); } catch { structure = null; }
    const evidentiaryItems = member(member(structure, "evidentiary"), "items");
    const items = structure && member(structure, "evidentiary") && isList(evidentiaryItems) ? evidentiaryItems : [];
    /** @type {{[sheet: string]: unknown}} */
    const hidden_rows = {};
    /** @type {{[sheet: string]: unknown}} */
    const hidden_cols = {};
    for (const it of items) {
      if (member(it, "kind") === "hidden-rows") hidden_rows[String(member(it, "sheet"))] = member(it, "rows");
      if (member(it, "kind") === "hidden-cols") hidden_cols[String(member(it, "sheet"))] = member(it, "cols");
    }
    /** @type {{[name: string]: string}} */
    const names = {};
    const links = member(structure, "links");
    for (const l of structure && isList(links) ? links : []) {
      const target = member(l, "target"), ref = member(target, "ref");
      if (member(l, "partition") === "anchor" && target && member(target, "definedName") && typeof ref === "string") names[String(member(target, "definedName"))] = ref;
    }
    /** @type {{bundle_id: string, route: unknown, system: unknown}} */
    let origin = { bundle_id: home.bundleId, route: null, system: null };
    try { origin.route = this.#provenance().captureGrade(sha)?.route ?? null; } catch { /* stated as null */ }
    try { origin.system = this.#provenance().originOf(home.bundleId)?.system ?? null; } catch { /* stated as null */ }
    const facts = { sheets: read.map((s) => ({ name: s.name, hidden: !!s.hidden })), hidden_rows, hidden_cols, names };
    const at = this.now();
    const dropped = { unreadable: 0, repeated: 0 };
    return this.record.transact(() => {
      this.sql.exec(`INSERT INTO workbooks (capture_sha, project, question, period, origin, author, at, facts) VALUES (?,?,?,?,?,?,?,?)`,
                    sha, p, str(question), json(period), json(origin), by, at, json(facts));
      for (const s of read) {
        const placed = new Set(/** @type {number[]} */ ([]));
        for (const c of s.cells) {
          const cell = member(member(c, "source"), "cell");
          const ref = typeof cell === "string" ? cell : null;
          const pos = ref ? cellAt(ref) : null;
          if (!pos || !ref) { dropped.unreadable++; continue; }
          const key = pos.row * 4294967296 + pos.col;
          if (placed.has(key)) { dropped.repeated++; continue; }
          placed.add(key);
          this.sql.exec(`INSERT OR IGNORE INTO workbook_cells (capture_sha, project, sheet, cell, r, c, type, value, formula, cached)
                       VALUES (?,?,?,?,?,?,?,?,?,?)`, sha, p, s.name, ref, pos.row, pos.col, member(c, "type") ?? null,
                       member(c, "value") ?? null, member(c, "formula") ?? null, member(c, "cached") ?? null);
        }
      }
      const lost = dropped.unreadable + dropped.repeated;
      /** @type {{[field: string]: unknown}} */
      const added = { ok: true, already: false, capture_sha: sha, project: p, question: str(question), period, origin, author: by, at,
                      sheets: facts.sheets };
      if (lost) added.dropped = droppedStatement(dropped, lost);
      return added;
    });
  }

  /* ================================================================ R3, R4 */

  /* A source's grid: `{rows, cols, at(r, c) → {kind, value, figure?}}` or a refusal's detail. */
  /** @param {unknown} input @param {unknown} viewer @returns {Promise<Source>} */
  async #source(input, viewer) {
    const table = member(input, "table"), extent = member(input, "extent");
    if (input && typeof table === "string") {
      const t = await this.#readTable(table, viewer, { all: true });
      if (!t || !Array.isArray(t.rows)) return { why: word("workbooks.why.declared_table_sha") };
      const r = splitRange(`x!${String(member(input, "range") ?? "")}`);
      const a = r && a1Corner(r.a), b = r && a1Corner(r.b);
      if (!a || !b) return { why: word("workbooks.why.table_range_table") };
      const r1 = Math.min(a.row, b.row), r2 = Math.max(a.row, b.row), c1 = Math.min(a.col, b.col), c2 = Math.max(a.col, b.col);
      if (r2 > t.rows.length || c2 > t.fields.length) return { why: word("workbooks.why.range_lies_outside", { rows: String(t.rows.length), fields: String(t.fields.length) }) };
      return { kind: "table", table: t, rows: r2 - r1 + 1, cols: c2 - c1 + 1,
               at: (i, j) => { const f = fieldAt(t, c1 - 1 + j); return sourceValue(t.rows[r1 - 1 + i]?.[f.name], f.type); },
               label: (i, j) => `${table.slice(0, 12)}…!${cellName(r1 + i, c1 + j)}` };
    }
    if (input && typeof extent === "string") {
      const row = this.#readExtent(extent, viewer);
      if (!row) return { why: word("workbooks.why.content_extent_held") };
      /** @type {string | null} */
      let text = null;
      try { text = this.#contentReader().passageText(extent); } catch { text = null; }
      /** @type {Value} */
      const v = text === null || text === undefined ? { kind: "empty", value: null } : sourceValue(String(text).trim(), "number");
      return { kind: "extent", row, rows: 1, cols: 1, at: () => v, label: () => extent };
    }
    return { why: "an input is {table, range} or {extent}" };
  }

  /** R3: bind a rectangle of input cells to a source.
   *  @param {{captureSha?: unknown, project?: unknown, range?: unknown, input?: unknown, by?: unknown}} [args] @returns {Promise<object>} */
  async bind({ captureSha, project, range, input, by } = {}) {
    const wb = await this.#workbook(captureSha, project, by);
    if (!wb) return this.#absent(captureSha, project);
    const r = splitRange(range);
    const sheets = (wb.facts.sheets || []).map((s) => s.name);
    const a = r && a1Corner(r.a), b = r && a1Corner(r.b);
    const unit = a && b ? rangeUnitFor(r.sheet, a, b, sheets, GRID) : null;
    const made = unit && "unit" in unit ? member(unit, "unit") : null;
    if (!unit || !made) return refusal("BAD_RANGE", "a binding is one rectangle on one sheet of the workbook, as Sheet!A1:B2",
                                       { why: (unit && "why" in unit ? unit.why : undefined) || "not a sheet-qualified A1 range" });
    const sheet = String(member(made, "sheet"));
    const rect = String(member(made, "range"));
    const [p1, p2] = corners(rect);
    /** @type {Array<{cell: string}>} */
    const formulas = this.#rows(`SELECT cell FROM workbook_cells WHERE capture_sha=? AND project=? AND sheet=? AND formula IS NOT NULL
                                  AND r BETWEEN ? AND ? AND c BETWEEN ? AND ? ORDER BY r, c`,
                                wb.capture_sha, wb.project, sheet, p1.row, p2.row, p1.col, p2.col);
    if (formulas.length) return refusal("RANGE_HOLDS_FORMULAS", "an input is a constant, never a formula cell",
                                        { cells: formulas.map((x) => `${sheet}!${x.cell}`) });
    const src = await this.#source(input, by);
    if (src.why !== undefined) return refusal("NO_SUCH_INPUT", src.why);
    const rows = p2.row - p1.row + 1, cols = p2.col - p1.col + 1;
    if (rows !== src.rows || cols !== src.cols)
      return refusal("SHAPE_MISMATCH", `the range is ${rows}×${cols} and the input ${src.rows}×${src.cols} (rows × columns)`);
    const stored = member(input, "table") ? { table: member(input, "table"), range: String(member(input, "range")).toUpperCase().replace(/\$/g, "") } : { extent: member(input, "extent") };
    const at = this.now();
    /** @type {BindingRow | null} */
    const row = this.record.transact(() => {
      this.sql.exec(`INSERT INTO workbook_bindings (capture_sha, project, sheet, range, input, bound_by, bound_at) VALUES (?,?,?,?,?,?,?)`,
                    wb.capture_sha, wb.project, sheet, rect, json(stored), by, at);
      return this.#one(`SELECT * FROM workbook_bindings WHERE binding_id=last_insert_rowid()`);
    });
    return { ok: true, binding: await this.#bindingView(wb, held(row), by) };
  }

  /** R3: an unbound binding stays, shown with who, when and why.
   *  @param {{bindingId?: unknown, reason?: unknown, by?: unknown}} [args] @returns {Promise<object>} */
  async unbind({ bindingId, reason, by } = {}) {
    /** @type {BindingRow | null} */
    const row = Number.isSafeInteger(Number(bindingId)) ? this.#one(`SELECT * FROM workbook_bindings WHERE binding_id=?`, Number(bindingId)) : null;
    const wb = row && await this.#workbook(row.capture_sha, row.project, by);
    if (!wb || !row) return refusal("NO_SUCH_BINDING", "no binding with this id is held");
    if (!str(reason)) return refusal("NO_REASON", "say why the binding is taken back");
    if (row.unbound_at) return { ok: true, already: true, binding: await this.#bindingView(wb, row, by) };
    const at = this.now();
    this.record.transact(() => {
      this.sql.exec(`UPDATE workbook_bindings SET unbound_by=?, unbound_at=?, unbind_reason=? WHERE binding_id=? AND unbound_at IS NULL`,
                    by, at, str(reason), row.binding_id);
    });
    /** @type {BindingRow | null} */
    const now = this.#one(`SELECT * FROM workbook_bindings WHERE binding_id=?`, row.binding_id);
    return { ok: true, already: false, binding: await this.#bindingView(wb, held(now), by) };
  }

  /** R4: a binding compared with its source, cell for cell.
   *  @param {Workbook} wb @param {BindingRow} row @param {unknown} viewer @returns {Promise<Comparison>} */
  async #compare(wb, row, viewer) {
    const src = await this.#source(parse(row.input), viewer);
    if (src.why !== undefined) return { agrees: false, compared: 0, differing: [], undetermined: src.why };
    const [p1, p2] = corners(row.range);
    /** @type {CellRow[]} */
    const inRange = this.#rows(`SELECT * FROM workbook_cells WHERE capture_sha=? AND project=? AND sheet=? AND r BETWEEN ? AND ?
                                       AND c BETWEEN ? AND ?`, wb.capture_sha, wb.project, row.sheet, p1.row, p2.row, p1.col, p2.col);
    const cells = new Map(inRange.map((c) => [`${c.r},${c.c}`, c]));
    /** @type {Differing[]} */
    const differing = [];
    let compared = 0;
    for (let i = 0; i <= p2.row - p1.row; i++) for (let j = 0; j <= p2.col - p1.col; j++) {
      const w = cellValue(cells.get(`${p1.row + i},${p1.col + j}`)), s = src.at(i, j);
      compared++;
      if (!sameValue(w, s)) differing.push({ cell: `${row.sheet}!${cellName(p1.row + i, p1.col + j)}`, workbook_value: w.value, source_value: s.value });
    }
    return { agrees: differing.length === 0, compared, differing };
  }

  /** @param {Workbook} wb @param {BindingRow} row @param {unknown} viewer @returns {Promise<BindingView>} */
  async #bindingView(wb, row, viewer) {
    return { binding_id: row.binding_id, range: `${row.sheet}!${row.range}`, input: parse(row.input),
             bound_by: row.bound_by, bound_at: row.bound_at, state: row.unbound_at ? "unbound" : "bound",
             ...(row.unbound_at ? { unbound_by: row.unbound_by, unbound_at: row.unbound_at, unbind_reason: row.unbind_reason } : {}),
             ...(await this.#compare(wb, row, viewer)) };
  }

  /** @param {Workbook} wb @param {unknown} viewer @returns {Promise<BindingView[]>} */
  async #bindings(wb, viewer) {
    /** @type {BindingView[]} */
    const out = [];
    /** @type {BindingRow[]} */
    const rows = this.#rows(`SELECT * FROM workbook_bindings WHERE capture_sha=? AND project=? ORDER BY binding_id`, wb.capture_sha, wb.project);
    for (const r of rows)
      out.push(await this.#bindingView(wb, r, viewer));
    return out;
  }

  /* ================================================================ R5 */

  /** @param {Workbook} wb @returns {{ix: WorkbookIndex, list: Array<{cell: string, type: string | null, value: string | null, bound: boolean, binding_id: number | null, grade?: string, basis?: string}>}} */
  #inputs(wb) {
    const ix = indexWorkbook(this.#grid(wb), wb.facts);
    /** @type {BindingRow[]} */
    const activeRows = this.#rows(`SELECT * FROM workbook_bindings WHERE capture_sha=? AND project=? AND unbound_at IS NULL ORDER BY binding_id`,
                              wb.capture_sha, wb.project);
    const active = activeRows.map((b) => {
      const [p1, p2] = corners(b.range);
      return { id: b.binding_id, sheet: b.sheet, p1, p2 };
    });
    const list = inputCells(ix).map((c) => {
      const b = active.find((x) => x.sheet === c.sheet && c.r >= x.p1.row && c.r <= x.p2.row && c.c >= x.p1.col && c.c <= x.p2.col);
      return b ? { cell: `${c.sheet}!${c.cell}`, type: c.type, value: c.value, bound: true, binding_id: b.id }
        : { cell: `${c.sheet}!${c.cell}`, type: c.type, value: c.value, bound: false, binding_id: null, grade: "D", basis: "testimony: an unbound input (K1447 (ii))" };
    });
    return { ix, list };
  }

  /** R5: every input cell, bound (naming its binding) or unbound (testimony, grade D).
   *  @param {{captureSha?: unknown, project?: unknown, viewer?: unknown}} [args] @returns {Promise<object>} */
  async inputsOf({ captureSha, project, viewer } = {}) {
    const wb = await this.#workbook(captureSha, project, viewer);
    if (!wb) return this.#absent(captureSha, project);
    const big = this.#tooLarge(wb);
    if (big) return big;
    const { list } = this.#inputs(wb);
    return { ok: true, capture_sha: wb.capture_sha, project: wb.project, inputs: list,
             counts: { inputs: list.length, bound: list.filter((x) => x.bound).length, unbound: list.filter((x) => !x.bound).length } };
  }

  /* ================================================================ R6–R8 */

  /** R6, R7: recompute through the instance's engine and record the comparison. Results are recomputed only here.
   *  @param {{captureSha?: unknown, project?: unknown, by?: unknown}} [args] @returns {Promise<object>} */
  async recompute({ captureSha, project, by } = {}) {
    const wb = await this.#workbook(captureSha, project, by);
    if (!wb) return this.#absent(captureSha, project);
    const big = this.#tooLarge(wb);
    if (big) return big;
    /** @type {EngineAnswer | null} */
    let answer = null;
    /** @type {string | null} */
    let why = null;
    /** @type {string | null} */
    let reason = null;
    if (!this.engine) { reason = "NO_ENGINE"; why = word("workbooks.why.engine_bound"); }
    else {
      /** @type {unknown} */
      let given = null;
      try { given = await this.engine(wb.capture_sha); } catch (e) { given = null; why = `no answer: ${String(member(e, "message") ? member(e, "message") : e)}`; }
      const cells = member(given, "cells");
      if (!given || typeof given !== "object") { reason = "NO_ANSWER"; why = why || "no answer"; }
      else if (member(given, "ok") !== true) { const rs = member(given, "reason"), wy = member(given, "why"); reason = typeof rs === "string" ? rs : "NO_ANSWER"; why = typeof wy === "string" ? wy : reason; }
      else if (!isList(cells)) { reason = "NO_ANSWER"; why = word("workbooks.why.engine_answer_holds"); }
      else answer = { cells, engine: member(given, "engine"), engine_version: member(given, "engine_version") };
    }
    const at = this.now();
    /** @type {{status: string, engine: unknown, engine_version: unknown, reason: string | null, why: string | null, body: RecomputeBody}} */
    let rec;
    if (!answer) rec = { status: NOT_RECOMPUTED, engine: null, engine_version: null, reason, why,
                         body: { counts: { compared: 0, agreed: 0, differed: 0, not_recomputed: 0, volatile: 0, cache_stale: 0 },
                                 differing: [], not_recomputed: [], volatile: [], cache_stale: [] } };
    else rec = { ...pair(answer, this.#grid(wb)), engine: answer.engine ?? null, engine_version: answer.engine_version ?? null, reason: null, why: null };
    return this.record.transact(() => {
      this.sql.exec(`INSERT INTO workbook_recomputes (capture_sha, project, status, engine, engine_version, at, by, reason, why, answer)
                     VALUES (?,?,?,?,?,?,?,?,?,?)`, wb.capture_sha, wb.project, rec.status, rec.engine, rec.engine_version, at, by,
                    rec.reason, rec.why, json(rec.body));
      /** @type {RecomputeRow | null} */
      const row = this.#one(`SELECT * FROM workbook_recomputes WHERE recompute_id=last_insert_rowid()`);
      return { ok: true, recompute: recomputeView(held(row)) };
    });
  }

  /** @param {Workbook} wb @returns {RecomputeView | null} */
  #latestRecompute(wb) {
    /** @type {RecomputeRow | null} */
    const row = this.#one(`SELECT * FROM workbook_recomputes WHERE capture_sha=? AND project=? ORDER BY recompute_id DESC LIMIT 1`,
                          wb.capture_sha, wb.project);
    return row ? recomputeView(row) : null;
  }

  /* ================================================================ R9 */

  /** @param {Workbook} wb @param {{ix: WorkbookIndex}} [inputs] @returns {Array<Finding & {notes: Array<{note: string, by: string, at: string}>}>} */
  #lint(wb, inputs) {
    const ix = inputs ? inputs.ix : indexWorkbook(this.#grid(wb), wb.facts);
    const inputList = inputCells(ix);
    /** @type {Array<{kind: string, cell: string, note: string, by: string, at: string}>} */
    const notes = this.#rows(`SELECT kind, cell, note, by, at FROM workbook_lint_notes WHERE capture_sha=? AND project=? ORDER BY note_id`,
                             wb.capture_sha, wb.project);
    return lintFindings(ix, inputList).map((f) => ({ ...f, notes: notes.filter((n) => n.kind === f.kind && n.cell === f.cell)
      .map(({ note, by, at }) => ({ note, by, at })) }));
  }

  /** R9: the lint findings, each with the notes members hold against it. Changes nothing, blocks nothing.
   *  @param {{captureSha?: unknown, project?: unknown, viewer?: unknown}} [args] @returns {Promise<object>} */
  async lint({ captureSha, project, viewer } = {}) {
    const wb = await this.#workbook(captureSha, project, viewer);
    if (!wb) return this.#absent(captureSha, project);
    const big = this.#tooLarge(wb);
    if (big) return big;
    const findings = this.#lint(wb);
    return { ok: true, capture_sha: wb.capture_sha, project: wb.project, findings,
             counts: Object.fromEntries(LINT_KINDS.map((k) => [k, findings.filter((f) => f.kind === k).length])) };
  }

  /** R9: a member's note against a finding (`{kind, cell}`), kept and never erased.
   *  @param {{captureSha?: unknown, project?: unknown, finding?: unknown, note?: unknown, by?: unknown}} [args] @returns {Promise<object>} */
  async explainLint({ captureSha, project, finding, note, by } = {}) {
    const wb = await this.#workbook(captureSha, project, by);
    if (!wb) return this.#absent(captureSha, project);
    if (!str(note)) return refusal("NO_NOTE", "a note says what the member found; write it");
    const big = this.#tooLarge(wb);
    if (big) return big;
    const kind = member(finding, "kind"), cell = member(finding, "cell");
    const held = this.#lint(wb).find((x) => x.kind === kind && x.cell === cell);
    if (!held) return refusal("NO_SUCH_FINDING", "lint gives no such finding for this workbook", { kind: kind ?? null, cell: cell ?? null });
    const at = this.now();
    return this.record.transact(() => {
      this.sql.exec(`INSERT INTO workbook_lint_notes (capture_sha, project, kind, cell, note, by, at) VALUES (?,?,?,?,?,?,?)`,
                    wb.capture_sha, wb.project, held.kind, held.cell, str(note), by, at);
      return { ok: true, finding: { kind: held.kind, cell: held.cell, detail: held.detail }, note: { note: str(note), by, at } };
    });
  }

  /* ================================================================ R10, R11 */

  /** R10: a method note, every field required; the latest stands and every note is kept.
   *  @param {{captureSha?: unknown, project?: unknown, purpose?: unknown, sources?: unknown, steps?: unknown, limitations?: unknown, by?: unknown}} [args] @returns {Promise<object>} */
  async recordMethodNote({ captureSha, project, purpose, sources, steps, limitations, by } = {}) {
    const wb = await this.#workbook(captureSha, project, by);
    if (!wb) return this.#absent(captureSha, project);
    const srcs = isList(sources) ? sources.map((s) => str(s)).filter(Boolean) : str(sources) ? [str(sources)] : [];
    if (!str(purpose)) return refusal("NO_PURPOSE", "say what the workbook is for");
    if (!srcs.length) return refusal("NO_SOURCES", "name the sources its inputs come from");
    if (!str(steps)) return refusal("NO_STEPS", "describe the steps the workbook takes");
    if (!str(limitations)) return refusal("NO_LIMITATIONS", "state the limitations of the data and the method");
    const at = this.now();
    return this.record.transact(() => {
      this.sql.exec(`INSERT INTO workbook_method_notes (capture_sha, project, purpose, sources, steps, limitations, by, at) VALUES (?,?,?,?,?,?,?,?)`,
                    wb.capture_sha, wb.project, str(purpose), json(srcs), str(steps), str(limitations), by, at);
      return { ok: true, note: { purpose: str(purpose), sources: srcs, steps: str(steps), limitations: str(limitations), by, at, current: true } };
    });
  }

  /** @param {Workbook} wb @returns {MethodNote[]} */
  #methodNotes(wb) {
    /** @type {Array<{purpose: string, sources: string, steps: string, limitations: string, by: string, at: string}>} */
    const rows = this.#rows(`SELECT * FROM workbook_method_notes WHERE capture_sha=? AND project=? ORDER BY note_id`, wb.capture_sha, wb.project);
    return rows.map((r, i) => ({ purpose: r.purpose, sources: parse(r.sources), steps: r.steps, limitations: r.limitations, by: r.by,
                                 at: r.at, current: i === rows.length - 1 }));
  }

  /** R11: a second member's check, disclosed on every read; nothing waits for one.
   *  @param {{captureSha?: unknown, project?: unknown, outcome?: unknown, note?: unknown, by?: unknown}} [args] @returns {Promise<object>} */
  async recordCheck({ captureSha, project, outcome, note, by } = {}) {
    const wb = await this.#workbook(captureSha, project, by);
    if (!wb) return this.#absent(captureSha, project);
    if (by === wb.author) return refusal("SELF_CHECK", "a check is a second member's; the workbook's author cannot check it");
    if (typeof outcome !== "string" || !CHECK_OUTCOMES.includes(outcome)) return refusal("UNKNOWN_OUTCOME", `an outcome is one of ${CHECK_OUTCOMES.join(", ")}`);
    const at = this.now();
    return this.record.transact(() => {
      this.sql.exec(`INSERT INTO workbook_checks (capture_sha, project, outcome, note, by, at) VALUES (?,?,?,?,?,?)`,
                    wb.capture_sha, wb.project, outcome, str(note) || null, by, at);
      return { ok: true, check: { outcome, note: str(note) || null, by, at } };
    });
  }

  /** @param {Workbook} wb @returns {Array<{outcome: string, note: string | null, by: string, at: string}>} */
  #checks(wb) {
    return this.#rows(`SELECT outcome, note, by, at FROM workbook_checks WHERE capture_sha=? AND project=? ORDER BY check_id`,
                      wb.capture_sha, wb.project);
  }

  /* ================================================================ R2, R12 */

  /** R12: the grade facts (K1447 (ii)). */
  /** @param {Workbook} wb @param {Grid} grid @param {Array<{cell: string, bound: boolean, binding_id: number | null}>} inputs
   *  @param {BindingView[]} bindings @param {unknown} viewer @returns {Promise<GradeFacts>} */
  async #gradeFacts(wb, grid, inputs, bindings, viewer) {
    const byBinding = new Map(/** @type {Array<[number | null, {source: object | null, capture_grade: unknown, derivation: unknown, grade: unknown}]>} */ ([]));
    for (const b of bindings) {
      if (b.state !== "bound") continue;
      const input = b.input || {};
      const table = member(input, "table"), extent = member(input, "extent");
      /** @type {unknown} */
      let capture = null;
      /** @type {unknown} */
      let derivation = null;
      /** @type {object | null} */
      let source = null;
      if (table) {
        const t = await this.#readTable(table, viewer);
        const g = t && t.grade_facts ? t.grade_facts : null;
        source = { table, range: member(input, "range") };
        capture = g ? member(g, "capture_grade") ?? member(g, "grade") ?? null : null;
        derivation = g ? member(g, "derivation") ?? null : null;
      } else if (extent) {
        const row = this.#readExtent(extent, viewer);
        source = { extent };
        const captureSha = member(row, "capture_sha"), transcription = member(row, "transcription");
        try { capture = row && captureSha ? this.#provenance().captureGrade(captureSha)?.grade ?? null : null; } catch { capture = null; }
        const ceiling = row && transcription ? member(transcription, "ceiling") : undefined;
        derivation = typeof ceiling === "string" ? ceiling : null;
      }
      byBinding.set(b.binding_id, { source, capture_grade: capture, derivation: derivation ?? "undetermined",
        grade: capture ? (typeof derivation === "string" && derivation && rankOf(derivation) ? weaker(String(capture), derivation) : capture) : "undetermined" });
    }
    return {
      inputs: inputs.map((x) => (x.bound
        ? { cell: x.cell, binding_id: x.binding_id, ...byBinding.get(x.binding_id) }
        : { cell: x.cell, grade: "D", basis: "testimony: an unbound input (K1447 (ii))" })),
      results: [...grid.formulas()].map((c) => ({ cell: `${c.sheet}!${c.cell}`, derivation_step: ENGINE_STEP.step, grade: ENGINE_STEP.grade })),
      method: { graded: false, disclosed: this.#methodNotes(wb).find((n) => n.current) || null },
      rule: localize("workbooks.index.k1447_grade_rule", "K1447 (ii): each bound input at its capture grade capped by its derivation; an unbound input is testimony (D); a third-party engine's value is a derivation step, undetermined until measured; the method is disclosed, not graded"),
    };
  }

  /** R2: the workbook whole. It never recomputes.
   *  @param {{captureSha?: unknown, project?: unknown, viewer?: unknown}} [args] @returns {Promise<Refusal | WorkbookRead>} */
  async readWorkbook({ captureSha, project, viewer } = {}) {
    const wb = await this.#workbook(captureSha, project, viewer);
    if (!wb) return this.#absent(captureSha, project);
    const big = this.#tooLarge(wb);
    if (big) return big;
    const grid = this.#grid(wb);
    const inputs = this.#inputs(wb);
    const bindings = await this.#bindings(wb, viewer);
    const recompute = this.#latestRecompute(wb);
    return {
      ok: true,
      workbook: { capture_sha: wb.capture_sha, project: wb.project, question: wb.question, period: wb.period, origin: wb.origin,
                  author: wb.author, at: wb.at, sheets: wb.facts.sheets || [],
                  counts: { cells: grid.count(), formulas: grid.formulaCount() } },
      bindings,
      inputs: inputs.list,
      recompute,
      lint: this.#lint(wb, inputs),
      method_notes: this.#methodNotes(wb),
      checks: this.#checks(wb),
      grade_facts: await this.#gradeFacts(wb, grid, inputs.list, bindings, viewer),
      disclosure: recompute ? recompute.disclosure : disclosure(null),
    };
  }

  /* ================================================================ R14 */

  /** R14, R22, R23: a calculation the viewer may see, as an XLSX workbook. Refuses `EXPORT_TOO_WIDE` {columns, bound_columns}
   *  for a table wider than a sheet (XFD) and `EXPORT_TOO_LARGE` {cells, bound_cells, limit} above the workbook bound, both
   *  judged from each table's shape before its rows load, and again on what the file would lay out.
   *  @param {{calcId?: unknown, viewer?: unknown}} [args]
   *  @returns {Promise<{ok: true, found: false} | Refusal | {ok: true, found: true, calc_id: unknown, filename: string, content_type: string, bytes: Uint8Array, sheets: string[], formulas: number, labelled: number, cells: number}>} */
  async exportRecipe({ calcId, viewer } = {}) {
    /** @type {{ok: true, found: false}} */
    const absent = { ok: true, found: false };
    const calculations = this.calculations;
    if (!calculations || typeof calculations.read !== "function" || typeof viewer !== "string" || !viewer) return absent;
    /** @type {Calculation | null} */
    let calc;
    try { calc = calculationFrom(await calculations.read({ calcId, viewer })); } catch { calc = null; }
    if (!calc) return absent;
    /** @type {Table[]} */
    const shapes = [];
    for (const inp of calc.inputs ?? []) {
      if (inp.kind !== "table") continue;
      const peek = await this.#readTable(inp.sha, viewer);
      if (!peek || !Array.isArray(peek.rows)) return absent;
      shapes.push(peek);
    }
    const widest = Math.max(0, ...shapes.map((t) => t.fields.length));
    if (widest > XLSX_MAX_COLUMNS) return exportTooWide(widest);
    if (shapes.every((t) => t.row_count !== null)) {
      const laid = shapes.reduce((n, t) => n + ((t.row_count ?? 0) + 1) * t.fields.length, 0);
      if (laid > WORKBOOK_CELLS_MAX) return exportTooLarge(laid);
    }
    /** @type {{[name: string]: Table}} */
    const tables = {};
    for (const inp of calc.inputs ?? []) {
      if (inp.kind !== "table") continue;
      const t = await this.#readTable(inp.sha, viewer, { all: true });
      if (!t || !Array.isArray(t.rows)) return absent;
      tables[inp.name] = t;
    }
    const out = buildExport(calc, tables, { maxCells: WORKBOOK_CELLS_MAX });
    if (out.tooLarge) return exportTooLarge(out.cells);
    const id = String(calc.calc_id ?? calcId ?? "calculation").replace(/[^A-Za-z0-9._-]/g, "_");
    return { ok: true, found: true, calc_id: calc.calc_id ?? calcId, filename: `${id}.xlsx`, content_type: XLSX_CONTENT_TYPE,
             bytes: out.bytes, sheets: out.sheets, formulas: out.formulas, labelled: out.labelled, cells: out.cells };
  }
}

/* R6, R7: the engine's cells paired with the file's cached values. */
/** @param {EngineAnswer} answer @param {Grid} grid @returns {{status: string, body: RecomputeBody}} */
function pair(answer, grid) {
  const fileCells = { get: (/** @type {string} */ ref) => { const i = ref.lastIndexOf("!"); return i > 0 ? grid.named(ref.slice(0, i), ref.slice(i + 1)) : null; } };
  /** @type {Counts} */
  const counts = { compared: 0, agreed: 0, differed: 0, not_recomputed: 0, volatile: 0, cache_stale: 0 };
  /** @type {object[]} */ const differing = [];
  /** @type {object[]} */ const notRecomputed = [];
  /** @type {object[]} */ const volatile = [];
  /** @type {object[]} */ const cacheStale = [];
  const seen = new Set(/** @type {string[]} */ ([]));
  for (const e of answer.cells) {
    const src = member(e, "source"), srcRef = member(src, "ref");
    const ref = e && src && typeof srcRef === "string" ? srcRef : null;
    if (!ref) continue;
    seen.add(ref);
    const c = fileCells.get(ref);
    const type = member(e, "type"), value = member(e, "value");
    if (member(e, "volatile")) { counts.volatile++; volatile.push({ cell: ref, formula: member(e, "formula") ?? null }); continue; }
    if (type === "error") {
      counts.not_recomputed++;
      const fn = member(e, "function");
      notRecomputed.push({ cell: ref, error: member(e, "error") ?? null, cause: member(e, "cause") ?? "undetermined", ...(fn ? { function: fn } : {}) });
      continue;
    }
    if (!c || c.formula === null || c.formula === undefined) {
      counts.not_recomputed++;
      notRecomputed.push({ cell: ref, error: null, cause: "not_in_file", detail: "the file's reading holds no formula here" });
      continue;
    }
    const cachedErr = c.type === "error" || (typeof c.cached === "string" && /^#/.test(c.cached) && c.type !== "text");
    if (cachedErr || c.cached === null || c.cached === undefined) {
      counts.cache_stale++;
      cacheStale.push({ cell: ref, cached: c.cached ?? null, engine_value: value ?? null,
                        why: cachedErr ? word("workbooks.why.file_caches_error") : word("workbooks.why.file_caches_value") });
      continue;
    }
    counts.compared++;
    /** @type {boolean} */
    let same;
    if (type === "number" && c.type === "number") same = closeNumbers(value, c.cached);
    else if (type === "boolean" && c.type === "boolean") same = String(value).toLowerCase() === (c.cached === "1" || /^true$/i.test(c.cached) ? "true" : "false");
    else if (type === "text" && c.type === "text") same = String(value) === c.cached;
    else same = false;
    if (same) counts.agreed++;
    else { counts.differed++; differing.push({ cell: ref, cached: c.cached, cached_type: c.type, engine_value: value ?? null, engine_type: type ?? null }); }
  }
  for (const c of grid.formulas())
    if (!seen.has(`${c.sheet}!${c.cell}`)) {
      counts.not_recomputed++;
      notRecomputed.push({ cell: `${c.sheet}!${c.cell}`, error: null, cause: "no_engine_value", detail: "the engine answered no value for this formula" });
    }
  const status = counts.differed ? "differs"
    : counts.not_recomputed || counts.volatile || counts.cache_stale ? "partial"
    : counts.compared ? "agrees" : "partial";
  const lists = { differing: cut(differing), not_recomputed: cut(notRecomputed), volatile: cut(volatile), cache_stale: cut(cacheStale) };
  /** @type {{[list: string]: number}} */
  const truncated = {};
  if (lists.differing.left) truncated.differing = lists.differing.left;
  if (lists.not_recomputed.left) truncated.not_recomputed = lists.not_recomputed.left;
  if (lists.volatile.left) truncated.volatile = lists.volatile.left;
  if (lists.cache_stale.left) truncated.cache_stale = lists.cache_stale.left;
  return { status, body: { counts, differing: lists.differing.list, not_recomputed: lists.not_recomputed.list, volatile: lists.volatile.list,
                           cache_stale: lists.cache_stale.list, truncated } };
}

/** R8: the disclosure a recompute statement carries.
 *  @param {{status: string, engine: unknown, engine_version: unknown, reason?: unknown, why?: unknown} | null} rec @returns {Disclosure} */
function disclosure(rec) {
  if (!rec || rec.status === NOT_RECOMPUTED) {
    const why = rec ? rec.why || rec.reason : word("workbooks.recompute_recorded");
    return { text: word("workbooks.open_spreadsheet_program", { not_recomputed: String(NOT_RECOMPUTED), why: String(why) }), status: NOT_RECOMPUTED };
  }
  const measured = rec.engine === ENGINE_MEASURE.engine && rec.engine_version === ENGINE_MEASURE.engine_version;
  return { text: word("workbooks.recomputed_engine_group", { engine: String(rec.engine), engine_version: String(rec.engine_version) }),
           meaning: RECOMPUTE_MEANING, status: rec.status,
           measure: measured ? ENGINE_MEASURE : { measured: false, why: word("workbooks.why.corpus_measure_recorded", { engine: String(rec.engine), engine_version: String(rec.engine_version) }) } };
}

/** @param {RecomputeRow} row @returns {RecomputeView} */
function recomputeView(row) {
  /* the lists the recompute wrote (R6, R7): this module's own column, read back */
  const decoded = /** @type {StoredBody | null} */ (parse(row.answer));
  /** @type {StoredBody} */
  const none = {};
  const body = decoded || none;
  /** @type {RecomputeView} */
  const rec = { status: row.status, engine: row.engine, engine_version: row.engine_version, at: row.at, by: row.by,
                ...(row.reason ? { reason: row.reason, why: row.why } : {}), counts: body.counts, differing: body.differing || [],
                not_recomputed: body.not_recomputed || [], volatile: body.volatile || [], cache_stale: body.cache_stale || [],
                ...(body.truncated && Object.keys(body.truncated).length ? { truncated: body.truncated } : {}) };
  if (rec.status !== NOT_RECOMPUTED) rec.meaning = RECOMPUTE_MEANING;
  rec.disclosure = disclosure(rec);
  return rec;
}

