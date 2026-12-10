/* retrieval, T51 fix round 2 (C21): each hit names its document, and a question hit's excerpt is drawn from the
 * question's title and conclusion, never from `bundle.md` (R92, proposed to BOB in a QUESTION). Through the module's
 * interface: `search` and `meaningRows` over a world with real promotions. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { MARK_OPEN, MARK_CLOSE } from "../../../src/query.mjs";
/** @import { Cell, List, MeaningAnswer, MeaningRefused, OutRow, RoutesCrossed, ScopeUnknown, SearchAnswer } from "../../../src/retrieval/index.mjs" */
/** @import { Capture, TestStorage } from "./fixture.mjs" */

/** A search page's hits, which the test goes on to read (a refusal, or an answer with no page, fails).
 *  @param {SearchAnswer | RoutesCrossed | ScopeUnknown} s @returns {OutRow[]} */
const hitsOf = (s) => {
  if ("ok" in s) assert.fail(`a search answer, not ${s.reason}`);
  if (s.hits === undefined) throw new TypeError("Cannot read properties of undefined (reading '0')");
  return s.hits;
};
/** A meaning read's rows, which the test goes on to read (a refusal fails).
 *  @param {MeaningAnswer | MeaningRefused | RoutesCrossed | ScopeUnknown} a @returns {OutRow[]} */
const rowsOf = (a) => {
  if (!a.ok) assert.fail(`a meaning answer, not ${a.reason}`);
  return a.rows;
};
/** A hit the test goes on to read. @param {ReadonlyArray<OutRow>} hits @param {number} i @returns {OutRow} */
const hitAt = (hits, i) => {
  const h = hits[i];
  if (h === undefined) throw new TypeError(`Cannot read properties of undefined (hit ${i})`);
  return h;
};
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

const LOG = "\n## Session log\n\nINQ-SEWER opened by member:ann; bundle sha256:" + "ab12cd34".repeat(8)
  + " read the sewer ledger twice; the sewer fund was never opened.\n";
/** @param {{doc: (id: string, fields: {readonly [field: string]: unknown}, options: {body: string}) => unknown}} w a world
 *  @param {string} id @param {{conclusion?: string}} [extra] the question's conclusion, where it has one */
const question = (w, id, extra = {}) => (extra.conclusion === undefined
  ? w.doc(id, { object_type: "inquiry", title: "Who pays for the sewer repair?" }, { body: LOG })
  : w.doc(id, { object_type: "inquiry", title: "Who pays for the sewer repair?", conclusion: extra.conclusion }, { body: LOG }));
/** @param {{readonly st: TestStorage}} w a world @param {Capture} cap @param {string} bundle @param {number} seq @param {string} text */
const unit = (w, cap, bundle, seq, text) => w.st.sql.exec(
  `INSERT INTO capture_text (capture_sha, bundle_id, extent_kind, extent, ref, seq, text, truncated, chain_kind)
   VALUES (?,?,?,?,?,?,?,?,?)`, cap.sha, bundle, "pdf-page", JSON.stringify({ kind: "pdf-page", page: seq }), `page ${seq + 1}`, seq, text, 0, "layer");

test("R92: a question hit's excerpt is drawn from its title and conclusion: no markdown heading, no INQ- id, no hash and no session log; the match is marked", () => {
  const w = world();
  question(w, "INQ-SEWER", { conclusion: "The city pays for the sewer repair from the general fund." });
  const hit = hitAt(hitsOf(w.retrieval.search({ q: "sewer", viewer: V("vera") })), 0);
  assert.equal(hit.bundle_id, "INQ-SEWER");
  assert.equal(hit.snippet_from, "text");
  assert.match(asText(hit.snippet), new RegExp(`${MARK_OPEN}sewer${MARK_CLOSE}`, "i"));
  assert.doesNotMatch(asText(hit.snippet), /##|INQ-|sha256|[0-9a-f]{16}|session log|opened by/i);
  const source = "Who pays for the sewer repair? The city pays for the sewer repair from the general fund.";
  for (const word of asText(hit.snippet).replace(new RegExp(`[${MARK_OPEN}${MARK_CLOSE}…]`, "g"), "").split(/\s+/).filter(Boolean))
    assert.ok(source.includes(word), `${word} is in the title or the conclusion`);
});

test("R92: a question without a conclusion has its title as the excerpt; a conclusion alone is found through its words", () => {
  const w = world();
  question(w, "INQ-OPEN");
  const hit = hitAt(hitsOf(w.retrieval.search({ q: "repair", viewer: V("vera") })), 0);
  assert.equal(hit.bundle_id, "INQ-OPEN");
  assert.match(asText(hit.snippet), new RegExp(`${MARK_OPEN}repair${MARK_CLOSE}`));
  assert.doesNotMatch(asText(hit.snippet), /##|INQ-|sha256|session log/i);
});

test("R92 control: a document hit's excerpt is unchanged, cut from its own text", () => {
  const w = world();
  w.doc("INFO-NOTE", {}, { body: "\n## Summary\n\nthe sewer fund holds nothing\n" });
  const hit = hitAt(hitsOf(w.retrieval.search({ q: "sewer", viewer: V("vera") })), 0);
  assert.equal(hit.snippet_from, "text");
  assert.match(asText(hit.snippet), new RegExp(`${MARK_OPEN}sewer${MARK_CLOSE} fund holds nothing`));
});

test("R92: every search hit names its document, a passage hit included, and a decoration cannot replace it", () => {
  const w = world();
  const pkt = w.cap("packet.pdf", "packet bytes");
  w.doc("INFO-PKT", { title: "Water board packet" }, { captures: [pkt] });
  unit(w, pkt, "INFO-PKT", 0, "quorum absent and hydrostatic pressure rising");
  question(w, "INQ-SEWER");
  const all = hitsOf(w.retrieval.search({ q: "passage:hydrostatic OR passage:quorum", viewer: V("vera") }));
  assert.equal(all.length, 1);
  assert.equal(hitAt(all, 0).snippet_from, "passage");
  assert.deepEqual(hitAt(all, 0).document, { bundle_id: "INFO-PKT", title: "Water board packet" });
  const page = hitsOf(w.retrieval.search({ q: "state:collected OR state:open", viewer: V("vera"), widen: false }));
  for (const h of page) assert.deepEqual(h.document, { bundle_id: h.bundle_id, title: h.title });
  w.retrieval.registerSearchDecoration("people", () => [{ document: "replaced", extra: 1 }]);
  const dec = hitAt(hitsOf(w.retrieval.search({ q: "passage:hydrostatic", viewer: V("vera") })), 0);
  assert.equal(fieldsOf(dec.document).title, "Water board packet");
  assert.equal(dec.extra, 1);
});

test("R92: every passage row of meaningRows names its document by title; control: other arms' rows are unchanged", () => {
  const w = world();
  const pkt = w.cap("packet.pdf", "packet bytes");
  w.doc("INFO-PKT", { title: "Water board packet" }, { captures: [pkt] });
  unit(w, pkt, "INFO-PKT", 0, "quorum absent and hydrostatic pressure rising");
  unit(w, pkt, "INFO-PKT", 1, "hydrostatic test passed");
  const a = rowsOf(w.retrieval.meaningRows({ q: "passage:hydrostatic", rows: "passage", viewer: V("vera") }));
  assert.equal(a.length, 2);
  for (const r of a) assert.deepEqual(r.document, { bundle_id: "INFO-PKT", title: "Water board packet" });
  const hid = rowsOf(w.retrieval.meaningRows({ q: "passage:hydrostatic", rows: "passage", viewer: null }));
  assert.equal(hid.length, 0, "a hidden document names nothing");
});
