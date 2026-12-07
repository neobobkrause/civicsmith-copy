/* retrieval R98: a page of any limit up to the clamp names every hit's document within the plane's 100-variable bound
   (D-36). The fixture's database refuses a statement binding more. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
/** @import { Cell, List, OutRow } from "../../../src/retrieval/index.mjs" */

/** @param {number} n */
function levies(n) {
  const w = world();
  for (let i = 0; i < n; i++) w.doc(`INFO-${i}`, { source_status: "live", title: `Levy ${i}` }, { files: [{ path: "n.md", text: "levy notes" }] });
  return w;
}
/** @param {unknown} v @returns {v is List} a list, as `Array.isArray` reads it */
const isList = (v) => Array.isArray(v);
/** An object an answer carries, which the test goes on to read member by member (anything else throws as reading a
 *  member of it would, or fails). @param {Cell} c @returns {OutRow} */
const fieldsOf = (c) => {
  if (c === null || c === undefined) throw new TypeError(`Cannot read properties of ${c}`);
  if (typeof c !== "object" || isList(c) || c instanceof Uint8Array || c instanceof ArrayBuffer) assert.fail("an object");
  return c;
};
/** A text the test goes on to match. @param {Cell} v @returns {string} */
const asText = (v) => {
  if (typeof v !== "string") assert.fail("a text value");
  return v;
};

/** The test at one limit: every hit of the page is answered with its document, no statement past 100 variables.
 *  @param {number} limit */
const pageAt = (limit) => () => {
  const w = levies(150);
  const s = w.retrieval.search({ q: "title:Levy", viewer: V("vera"), limit });
  assert.equal("ok" in s && s.ok === false, false, JSON.stringify(s).slice(0, 200));
  if ("ok" in s) assert.fail(JSON.stringify(s).slice(0, 200));
  assert.equal(s.total, 150);
  assert.ok(s.hits, "a page answers hits");
  assert.equal(s.hits.length, Math.min(limit, 150));
  for (const h of s.hits) assert.match(asText(fieldsOf(h.document).title), /^Levy \d+$/);
};
test("R98: search over 150 documents at limit 100 answers every hit of the page with its document, no statement past 100 variables", pageAt(100));
test("R98: search over 150 documents at limit 101 answers every hit of the page with its document, no statement past 100 variables", pageAt(101));
test("R98: search over 150 documents at limit 150 answers every hit of the page with its document, no statement past 100 variables", pageAt(150));
test("R98: search over 150 documents at limit 500 answers every hit of the page with its document, no statement past 100 variables", pageAt(500));
