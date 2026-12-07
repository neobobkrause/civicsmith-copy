/* corpus-export's tests: reading an answer as the kind a test expects of it, failing the test where it is not. Each reads
   one answer of this module's interface (R1, R3, R7–R10, R14) and holds the test to what that requirement says it is. */
import assert from "node:assert/strict";
/** @import { ExportRendering, Verified } from '../../../src/corpus-export/index.mjs' */
/** @import { ManifestTable, RuleTable, RowsTable } from '../../../src/corpus-export/tables.mjs' */
/** @import { Body, FtmBody, Ocel2Body, PopoloBody, OcdsBody, FdpBody } from '../../../src/corpus-export/render.mjs' */

/** An object read field by field; a field it does not hold reads as undefined. @typedef {{readonly [field: string]: unknown}} Fields */

/** The value, which the test expects to be held.
 *  @template T @param {T | null | undefined} v @param {string} [what] @returns {T} */
export function must(v, what = "a value") {
  if (v === null || v === undefined) assert.fail(`${what} is held`);
  return v;
}

/** A manifest's entry for one table, which the test expects it to name.
 *  @param {{readonly tables: ReadonlyArray<ManifestTable>}} m @param {string} name @returns {ManifestTable} */
export const tableIn = (m, name) => must(m.tables.find((t) => t.table === name), `the manifest's entry for ${name}`);
/** R7–R9: an entry the test expects to carry its rows. @param {ManifestTable | undefined} t @returns {RowsTable} */
export function rowsTable(t) {
  const x = must(t, "the table's entry");
  if (x.carried !== "rows") assert.fail(`${x.table} carries its rows, not ${x.carried}`);
  return x;
}
/** R7: an entry the test expects to travel as its rule. @param {ManifestTable | undefined} t @returns {RuleTable} */
export function ruleTable(t) {
  const x = must(t, "the table's entry");
  if (x.carried !== "rule") assert.fail(`${x.table} travels as its rule, not ${x.carried}`);
  return x;
}

/** R10: the body of a rendering the test expects to have been rendered. @param {ExportRendering} r @returns {Body} */
export function bodyOf(r) {
  if (!r.ok) assert.fail(`rendered: ${JSON.stringify(r).slice(0, 200)}`);
  return r.rendering;
}
/** R10: a FollowTheMoney body. @param {Body} b @returns {FtmBody} */
export function ftmBody(b) { if (!("entities" in b)) assert.fail("a FollowTheMoney body"); return b; }
/** R10: an OCEL 2.0 body. @param {Body} b @returns {Ocel2Body} */
export function ocel2Body(b) { if (!("objects" in b)) assert.fail("an OCEL 2.0 body"); return b; }
/** R10: a Popolo body. @param {Body} b @returns {PopoloBody} */
export function popoloBody(b) { if (!("persons" in b)) assert.fail("a Popolo body"); return b; }
/** R10: an OCDS release package. @param {Body} b @returns {OcdsBody} */
export function ocdsBody(b) { if (!("releases" in b)) assert.fail("an OCDS release package"); return b; }
/** R10: a Fiscal Data Package. @param {Body} b @returns {FdpBody} */
export function fdpBody(b) { if (!("resources" in b)) assert.fail("a Fiscal Data Package"); return b; }

/** R3: each failure's name and place, without what it expected and found.
 *  @param {Verified} r @returns {Array<{[field: string]: unknown}>} */
export const named = (r) => (r.failures || []).map(({ expected, found, ...at }) => at);

/** @param {unknown} x @returns {x is Fields} */
const isFields = (x) => typeof x === "object" && x !== null;
/** An object the test expects, read field by field. @param {unknown} v @param {string} [what] @returns {Fields} */
export function fields(v, what = "an object") {
  if (!isFields(v)) assert.fail(`${what} is an object`);
  return v;
}
/** A copy of a list with its element at `i` edited, the rest as they were.
 *  @template T @template U @param {ReadonlyArray<T>} list @param {number} i @param {(x: T) => U} edit @returns {Array<T | U>} */
export const editAt = (list, i, edit) => list.map((x, j) => (j === i ? edit(x) : x));
/** A list read element by element. @typedef {ReadonlyArray<unknown>} List */
/** @param {unknown} x @returns {x is List} */
const isList = (x) => Array.isArray(x);
/** A list the test expects, read element by element. @param {unknown} v @param {string} [what] @returns {List} */
export function list(v, what = "a list") {
  if (!isList(v)) assert.fail(`${what} is a list`);
  return v;
}
/** The value along a path of fields and indexes, each step an object or list the test expects.
 *  @param {unknown} v @param {...(string | number)} path @returns {unknown} */
export function at(v, ...path) {
  let x = v;
  for (const k of path) x = fields(x, `the value before ${k}`)[k];
  return x;
}
