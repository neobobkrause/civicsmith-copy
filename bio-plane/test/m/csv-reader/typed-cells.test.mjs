/* csv-reader, R8: typed cells, and the metadata and active a csv never carries, at the interface. */
import test from "node:test";
import assert from "node:assert/strict";
import * as F from "./fixtures.mjs";
import { csvEntry, CSV_SHEET_NAME } from "../../../src/csv-reader/index.mjs";
/** @import { SheetCellRef } from "../../../src/csv-reader/index.mjs" */

/** @param {string} sheet @param {string} cell @returns {SheetCellRef} */
const ref = (sheet, cell) => ({ kind: "sheet-cell", ref: `${sheet}!${cell}`, sheet, cell });
/** @param {string} sheet @param {string} cell @param {string | null} value @param {string} type @param {null} declared @param {null} [cached] @param {null} [formula] */
const cellOf = (sheet, cell, value, type, declared, cached = null, formula = null) =>
  ({ source: ref(sheet, cell), value, type, declared, cached, formula });

test("R8 csv cells: one per non-empty field, every one text with no declared type, the decoded text as value, row then column; an unreadable field keeps its entry with value null", async () => {
  const t = await csvEntry.text(F.enc('a,0.10\r\n,"x, y"\r\nlast,\r\n'));
  assert.deepEqual(F.cellsOf(t), [
    cellOf(CSV_SHEET_NAME, "A1", "a", "text", null),
    cellOf(CSV_SHEET_NAME, "B1", "0.10", "text", null),
    cellOf(CSV_SHEET_NAME, "B2", "x, y", "text", null),
    cellOf(CSV_SHEET_NAME, "A3", "last", "text", null),
  ]);
  const u = await csvEntry.text(new Uint8Array([0x61, 0x2c, 0x81, 0x0a, 0x62, 0x2c, 0x63, 0x0a]));
  assert.equal(F.textOf(u).dialect.encoding, null);
  assert.deepEqual(F.cellsOf(u), [
    cellOf(CSV_SHEET_NAME, "A1", "a", "text", null),
    cellOf(CSV_SHEET_NAME, "B1", null, "text", null),
    cellOf(CSV_SHEET_NAME, "A2", "b", "text", null),
    cellOf(CSV_SHEET_NAME, "B2", "c", "text", null),
  ]);
  assert.deepEqual(F.textOf(u).undetermined, [{ sheet: 0, cell: "B1", reason: "encoding_undetermined" }]);
});

test("R8 csv cells: the value is the field's decoded text, never re-rendered (leading zeros, spaces and quotes kept)", async () => {
  const t = await csvEntry.text(F.enc('007, padded ,"""q"""\n1,2,3\n'));
  assert.deepEqual(F.cellsOf(t).slice(0, 3).map((c) => c.value), ["007", " padded ", '"q"']);
  for (const c of F.cellsOf(t)) assert.deepEqual([c.type, c.declared, c.cached, c.formula], ["text", null, null, null]);
});

test("R8 over the size guard no sheet is walked, so no cells are given (sheets [])", async () => {
  const c = F.overOf(await csvEntry.text(F.overBytes()));
  assert.equal(c.document, null);
  assert.deepEqual(c.sheets, []);
});

test("R8 csv metadata is always null, in text() of every body", async () => {
  assert.equal(F.textOf(await csvEntry.text(F.enc("a,b\n1,2\n"))).metadata, null);
  assert.equal(F.textOf(await csvEntry.text(new Uint8Array([0x61, 0x81, 0x0a]))).metadata, null);
  assert.equal(F.overOf(await csvEntry.text(F.overBytes())).metadata, null);
});

test("R8 csv active is always [] in structure() and text(), and the entry carries no variant", async () => {
  for (const body of ["a,b\n1,2\n", "x"]) {
    assert.deepEqual(F.structureOf(await csvEntry.structure(F.enc(body))).active, []);
    assert.deepEqual(F.textOf(await csvEntry.text(F.enc(body))).active, []);
  }
  const big = F.overBytes();
  assert.deepEqual(F.structureOf(await csvEntry.structure(big)).active, []);
  assert.deepEqual(F.overOf(await csvEntry.text(big)).active, []);
  assert.ok(!("variant" in await csvEntry.structure(F.enc("a,b\n1,2\n"))));
  assert.ok(!("variant" in await csvEntry.text(F.enc("a,b\n1,2\n"))));
});
