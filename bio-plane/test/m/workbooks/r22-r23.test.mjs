/* workbooks R22 (exportRecipe is bounded: past the workbook bound refused with its size and bound, never a column past
   XFD, no whole-file base64 copy) and R23 (a bound table is read whole by asking for it: `rows: "all"`). Real
   `calculations` over a real captured CSV, as export.test.mjs builds them. Fix round 9, G182; K5017; S-31. */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, xlsx, V } from "./fixture.mjs";
import { METHOD } from "../../../src/calc-grammar/index.mjs";
import { xlsxEntry } from "../../../src/formats-xlsx.mjs";
import { workbooksOps } from "../../../src/workbooks/index.mjs";
import { boundOf } from "../../../src/read-bounds.mjs";
/** @import { XlsxText, TypedCell } from "../../../src/formats-xlsx.mjs" */

/* an answer stated only as an object, read member by member as the assertions read it */
/** @param {unknown} v @returns {v is {readonly [k: string]: unknown}} */
const isObj = (v) => typeof v === "object" && v !== null;
/** @param {unknown} v @returns {{readonly [k: string]: unknown}} */
const obj = (v) => { if (!isObj(v)) throw new TypeError(`not an object: ${String(v)}`); return v; };
/** A member along a path of names. @param {unknown} v @param {...string} path @returns {unknown} */
const dig = (v, ...path) => path.reduce((/** @type {unknown} */ x, k) => obj(x)[k], v);
/** @param {unknown} v @returns {string} */
const str = (v) => { if (typeof v !== "string") throw new TypeError(`not a string: ${String(v)}`); return v; };
/** A value a read found. @template T @param {T | undefined} x @returns {T} */
const the = (x) => { if (x === undefined) throw new TypeError("expected a value, found none"); return x; };
/** A sheet's typed cells. @param {XlsxText} text @param {string} name @returns {TypedCell[]} */
const cellsOf = (text, name) => { const cells = the(text.sheets.find((x) => x.name === name)).cells; if (!cells) throw new TypeError(`no cells on ${name}`); return cells; };
/* a typed cell's address: office-readers states its `source` with no kind yet, so it is read here as unknown */
/** @param {TypedCell} c @returns {unknown} */
const addr = (c) => dig(c, "source", "cell");
/** @param {TypedCell} c @returns {string} */
const addrText = (c) => str(addr(c));
/** The world these tests hold calculations in: the fixture's members this file calls.
 *  @typedef {{table(fields: string[][], rows: string[][], opts?: {project?: string | null | undefined}): Promise<string>, calc(fields: object): Promise<string>}} CalcWorld */

const RECIPE = {
  method: METHOD, inputs: [{ name: "pay", kind: "table" }],
  steps: [{ op: "count", as: "n", from: "pay" }], output: "n",
};
const XFD = 16384;

/** @param {CalcWorld} w @param {string[][]} fields @param {string[][]} rows @returns {Promise<{calcId: string, t: string}>} */
async function holdCalc(w, fields, rows) {
  const t = await w.table(fields, rows);
  const calcId = await w.calc({ inputs: [{ name: "pay", table: t }], recipe: RECIPE, kind: "count" });
  return { calcId, t };
}
/** @param {number} n @returns {string[][]} */
const oneColumn = (n) => Array.from({ length: n }, (_, i) => [`r${i}`]);

test("R22 exportRecipe refuses a recipe past the workbook bound with its size and the bound, and accepts one at it; a refusal writes nothing", async () => {
  const w = await seeded();
  const bound = boundOf("workbook", "cells");
  /* the cells the recipe's own results and method sheets write, measured on a one-row table */
  const small = await holdCalc(w, [["v", "string"]], [["a"]]);
  const probe = await w.wb.exportRecipe({ calcId: small.calcId, viewer: V("bob") });
  assert.equal(dig(probe, "found"), true);
  const overhead = Number(dig(probe, "cells")) - 2;
  assert.ok(Number.isInteger(dig(probe, "cells")) && overhead > 0, `the answer states the cells it wrote: ${dig(probe, "cells")}`);
  /* one column of rows: header + rows + overhead cells */
  const atBound = await holdCalc(w, [["v", "string"]], oneColumn(bound - overhead - 1));
  const ok = await w.wb.exportRecipe({ calcId: atBound.calcId, viewer: V("bob") });
  assert.equal(dig(ok, "found"), true, JSON.stringify(ok).slice(0, 300));
  assert.equal(dig(ok, "cells"), bound, "exactly at the bound is accepted");
  if (!("bytes" in ok)) throw new TypeError("the export holds no file");
  const text = await xlsxEntry.text(ok.bytes);
  assert.equal(text.ok, true, "the file at the bound opens");
  const past = await holdCalc(w, [["v", "string"]], oneColumn(bound - overhead));
  const before = w.snapshot();
  const r = await w.wb.exportRecipe({ calcId: past.calcId, viewer: V("bob") });
  assert.equal(r.ok, false);
  assert.equal(dig(r, "reason"), "EXPORT_TOO_LARGE");
  assert.equal(dig(r, "cells"), bound + 1, "the size it states");
  assert.equal(dig(r, "bound_cells"), bound, "the bound it states, READ_BOUNDS' row");
  assert.equal(dig(r, "limit", "bound"), bound);
  assert.equal(dig(r, "limit", "size"), bound + 1);
  assert.equal(dig(r, "limit", "key"), "limit.workbook.cells");
  assert.equal(dig(r, "bytes"), undefined, "no file");
  assert.deepEqual(w.snapshot(), before, "nothing written");
});

test("R22 exportRecipe never writes past column XFD: a table of 16,384 fields is accepted, one of 16,385 refused with its width and the bound", async () => {
  const w = await seeded();
  /** @param {number} n @returns {string[][]} */
  const wide = (n) => Array.from({ length: n }, (_, i) => [`c${i + 1}`, "string"]);
  /** @param {number} n @returns {string[][]} */
  const rowOf = (n) => [Array.from({ length: n }, (_, i) => `v${i + 1}`)];
  const ok = await holdCalc(w, wide(XFD), rowOf(XFD));
  const r = await w.wb.exportRecipe({ calcId: ok.calcId, viewer: V("bob") });
  assert.equal(dig(r, "found"), true, JSON.stringify(r).slice(0, 300));
  if (!("bytes" in r)) throw new TypeError("the export holds no file");
  const text = await xlsxEntry.text(r.bytes);
  if (!text.ok) throw new TypeError("the export does not open");
  const refs = cellsOf(text, "pay").map((c) => addr(c));
  assert.ok(refs.includes("XFD1") && refs.includes("XFD2"), "the last column is written");
  assert.ok(refs.every((x) => /^[A-Z]{1,3}[0-9]+$/.test(String(x))), "no reference past three letters");
  const over = await holdCalc(w, wide(XFD + 1), rowOf(XFD + 1));
  const before = w.snapshot();
  const no = await w.wb.exportRecipe({ calcId: over.calcId, viewer: V("bob") });
  assert.equal(no.ok, false);
  assert.equal(dig(no, "reason"), "EXPORT_TOO_WIDE");
  assert.equal(dig(no, "columns"), XFD + 1);
  assert.equal(dig(no, "bound_columns"), XFD);
  assert.equal(dig(no, "bytes"), undefined);
  assert.deepEqual(w.snapshot(), before, "nothing written");
});

test("R22 the export op carries the file as base64 built in pieces, never as one whole-file string handed to btoa, and the bytes decode to the file", async () => {
  const w = await seeded();
  const { calcId } = await holdCalc(w, [["v", "string"]], oneColumn(60000));
  const direct = await w.wb.exportRecipe({ calcId, viewer: V("bob") });
  if (!("bytes" in direct)) throw new TypeError("the export holds no file");
  assert.ok(direct.bytes.length > 300000, `a file of some size: ${direct.bytes.length}`);
  const url = new URL(`http://x/?calc=${calcId}&viewer=${V("bob")}`);
  /** @type {number[]} */
  const seen = [];
  const real = globalThis.btoa;
  globalThis.btoa = (/** @type {string} */ s) => { seen.push(s.length); return real(s); };
  /** @type {object | undefined} */
  let r;
  try { r = await workbooksOps(w.wb, url, {}).workbookexport(); } finally { globalThis.btoa = real; }
  assert.equal(dig(r, "found"), true);
  assert.deepEqual([...Buffer.from(str(dig(r, "bytes_base64")), "base64")], [...direct.bytes], "the same file");
  assert.ok(seen.length > 1, "more than one piece");
  assert.ok(Math.max(...seen) <= 0x10000, `no piece is the whole file: ${Math.max(...seen)}`);
  /* the refusal passes through the op as the service gives it */
  const none = await workbooksOps(w.wb, new URL(`http://x/?calc=CALC-2026-9999&viewer=${V("bob")}`), {}).workbookexport();
  assert.deepEqual(none, { ok: true, found: false });
});

test("R23 a bind and an export of a table of more rows than one page carry every row, each asking calculations.readTable for rows: \"all\"", async () => {
  const w = await seeded();
  const ROWS = 1200;
  const rows = Array.from({ length: ROWS }, (_, i) => [String(i + 1)]);
  const t = await w.table([["amount", "number"]], rows);
  /** @type {Array<{rows?: unknown, limit?: unknown}>} */
  const calls = [];
  const real = w.calculations.readTable.bind(w.calculations);
  w.calculations.readTable = (/** @type {object} */ args) => { calls.push({ ...args }); return real(args); };
  const cells = Object.fromEntries(Array.from({ length: ROWS }, (_, k) => [`A${k + 1}`, k + 1]));
  const cap = w.capture(xlsx([{ name: "Data", cells }])).capSha;
  const add = await w.wb.addWorkbook({ captureSha: cap, question: "q", period: "FY2025", project: w.P, by: V("bob") });
  assert.equal(dig(add, "ok"), true, JSON.stringify(add).slice(0, 300));
  calls.splice(0);
  const b = await w.wb.bind({ captureSha: cap, project: w.P, range: `Data!A1:A${ROWS}`, input: { table: t, range: `A1:A${ROWS}` }, by: V("bob") });
  assert.equal(dig(b, "ok"), true, JSON.stringify(b).slice(0, 300));
  assert.equal(dig(b, "binding", "compared"), ROWS, "every row of the table compared");
  assert.equal(dig(b, "binding", "agrees"), true);
  assert.ok(calls.some((c) => c.rows === "all"), "the bind asked for the whole table");
  assert.ok(calls.every((c) => c.rows === "all" || c.limit === 1), "any other read asked for one row only");
  /* the export */
  calls.splice(0);
  const calcId = await w.calc({ inputs: [{ name: "pay", table: t }], recipe: RECIPE, kind: "count" });
  const r = await w.wb.exportRecipe({ calcId, viewer: V("bob") });
  assert.equal(dig(r, "found"), true, JSON.stringify(r).slice(0, 300));
  assert.ok(calls.some((c) => c.rows === "all"), "the export asked for the whole table");
  assert.ok(calls.every((c) => c.rows === "all" || c.limit === 1), "any other read asked for one row only");
  if (!("bytes" in r)) throw new TypeError("the export holds no file");
  const text = await xlsxEntry.text(r.bytes);
  if (!text.ok) throw new TypeError("the export does not open");
  const pay = cellsOf(text, "pay");
  assert.equal(pay.filter((c) => addrText(c).startsWith("A")).length, ROWS + 1, "the header and every row");
  assert.equal(the(pay.find((c) => addr(c) === `A${ROWS + 1}`)).value, String(ROWS), "the last row");
});
