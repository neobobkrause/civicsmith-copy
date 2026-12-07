/* retrieval R95, R98 (T51 alpha walk, F-B8): a passage page of any size up to the clamp names each hit's part kind and its
 * document within the plane's 100-variable bound (D-36); the fixture's database refuses a statement binding more. The screen
 * asks 200 rows, so a word in 34 or more passages must answer. Over a store that holds the `kind` column, as the live one. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";

/** @import { UnitExtent } from "./fixture.mjs" */
/** @import { Cell, MeaningAnswer, MeaningRefused, ScopeUnknown, RoutesCrossed, SearchAnswer } from "../../../src/retrieval/index.mjs" */
/** @param {number} n @returns {UnitExtent} */
const para = (n) => ({ kind: "doc-para", para: n });

/** @param {number} n */
function passages(n) {
  const w = world();
  w.withKindColumn();
  const c = w.cap("budget.docx", "budget bytes");
  w.doc("INFO-BUDGET", {}, { captures: [c] });
  for (let i = 0; i < n; i++) w.unit(c.sha, "INFO-BUDGET", i, `the budget line ${i}`, para(i), i % 2 ? "footnote" : "body");
  return w;
}

/** Every row up to the clamp, each with its kind and its document, over `n` matching passages. @param {number} n */
function answersEveryRow(n) {
  const w = passages(n);
  const a = w.retrieval.meaningRows({ q: "passage:budget", rows: "passage", limit: 200, viewer: V("vera") });
  assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
  assert.ok(a.ok);
  assert.equal(a.total, n);
  assert.equal(a.rows.length, Math.min(n, 200));
  for (const r of a.rows) {
    assert.ok(typeof r.kind === "string" && ["body", "footnote"].includes(r.kind), `row ${String(r.extent)} has kind ${String(r.kind)}`);
    assert.equal(member(r.document, "bundle_id"), "INFO-BUDGET");
  }
}

test("R95, R98: meaningRows rows=passage at limit 200 over 33 matching passages answers every row (up to the clamp) with its kind, no statement past 100 variables", () => answersEveryRow(33));
test("R95, R98: meaningRows rows=passage at limit 200 over 34 matching passages answers every row (up to the clamp) with its kind, no statement past 100 variables", () => answersEveryRow(34));
test("R95, R98: meaningRows rows=passage at limit 200 over 100 matching passages answers every row (up to the clamp) with its kind, no statement past 100 variables", () => answersEveryRow(100));
test("R95, R98: meaningRows rows=passage at limit 200 over 101 matching passages answers every row (up to the clamp) with its kind, no statement past 100 variables", () => answersEveryRow(101));
test("R95, R98: meaningRows rows=passage at limit 200 over 200 matching passages answers every row (up to the clamp) with its kind, no statement past 100 variables", () => answersEveryRow(200));
test("R95, R98: meaningRows rows=passage at limit 200 over 300 matching passages answers every row (up to the clamp) with its kind, no statement past 100 variables", () => answersEveryRow(300));

/** A member of a row's object cell (a passage row's `document`), read as reading it off the cell did: a cell that is
 *  no object throws the TypeError that reading threw.
 *  @param {Cell} cell @param {string} key @returns {Cell} */
function member(cell, key) {
  if (cell === null || cell === undefined) throw new TypeError(`Cannot read properties of ${String(cell)} (reading '${key}')`);
  if (typeof cell !== "object" || Symbol.iterator in cell || cell instanceof ArrayBuffer) return undefined;
  return cell[key];
}

/* F-B10 (a): a passage AND that finds nothing offers the OR reading, as `search` does (R9). */
function twoDocs() {
  const w = world();
  w.withKindColumn();
  const c = w.cap("a.docx", "a bytes");
  w.doc("INFO-A", {}, { captures: [c] });
  w.unit(c.sha, "INFO-A", 0, "the council adopted the ordinance", para(0), "body");
  const d = w.cap("b.docx", "b bytes");
  w.doc("INFO-B", {}, { captures: [d] });
  w.unit(d.sha, "INFO-B", 0, "the ordinance was read twice", para(0), "body");
  return w;
}

test("R9: meaningRows rows=passage whose AND finds nothing answers widen {OR, total, q, detail} counting the passages holding any word; a query that finds rows, a single word, and widen:false answer widen null", () => {
  const w = twoDocs();
  /** @param {string} q @param {boolean} [widen] */
  const ask = (q, widen) => (widen === undefined ? w.retrieval.meaningRows({ q, rows: "passage", viewer: V("vera") })
    : w.retrieval.meaningRows({ q, rows: "passage", viewer: V("vera"), widen }));
  /** An answer's `widen`, absent where the answer is a refusal. @param {MeaningAnswer | MeaningRefused | ScopeUnknown | RoutesCrossed | SearchAnswer} a */
  const widenOf = (a) => ("widen" in a ? a.widen : undefined);
  /** An answer's `total`, absent where the answer is a refusal. @param {MeaningAnswer | MeaningRefused | ScopeUnknown | RoutesCrossed} a */
  const totalOf = (a) => ("total" in a ? a.total : undefined);
  const none = ask("ordinance zzzqqq");
  assert.equal(none.ok, true);
  assert.ok(none.ok);
  assert.equal(none.total, 0);
  assert.ok(none.widen !== null, "the AND that finds nothing offers the OR reading");
  assert.equal(none.widen.interpretation, "OR");
  assert.equal(none.widen.total, 2);
  assert.equal(none.widen.q, "ordinance zzzqqq");
  assert.equal(typeof none.widen.detail, "string");
  assert.equal(widenOf(ask("zzzqqq yyyppp")), null, "the OR reading finds nothing either: nothing is offered");
  assert.equal(widenOf(ask("ordinance council")), null, "rows were found");
  assert.equal(widenOf(ask("zzzqqq")), null, "one atom is not widened");
  assert.equal(widenOf(ask("ordinance zzzqqq", false)), null);
  assert.equal(totalOf(ask("council zzzqqq NOT ordinance")), 0);
  assert.equal(widenOf(ask("council zzzqqq NOT ordinance")), null, "a NOT is never widened to everything");
  const fields = w.retrieval.search({ q: "levy NOT zzzqqq", viewer: V("vera") });
  assert.equal(widenOf(fields), null, "nor is the fields question's");
});

/* F-B11: the sentence the screen draws for the findings level (the meaning level's `why`, UNDETERMINED on every passage and
   content answer) is plain words for a member: no backtick, no `field:value` query token, no "level" or "rows". */
test("R13, R14: the meaning level's undetermined sentence on a passage and on a content answer holds no backtick, no field:value token and neither the word level nor rows", () => {
  const w = twoDocs();
  const answers = [
    w.retrieval.meaningRows({ q: "passage:ordinance", rows: "passage", viewer: V("vera") }),
    w.retrieval.meaningRows({ q: "passage:zzzqqq", rows: "passage", viewer: V("vera") }),
    w.retrieval.meaningRows({ q: "content:cited", rows: "content", viewer: V("vera") }),
  ];
  for (const a of answers) {
    assert.equal(a.ok, true);
    const m = a.levels.meaning;
    assert.equal(m.state, "UNDETERMINED");
    assert.match(m.why, /^nobody has yet said whether a finding rests on what was found here; the Cited column beside each result says it for that result$/);
    assert.doesNotMatch(m.why, /`/);
    assert.doesNotMatch(m.why, /\b[a-z_]+:[a-z_*"]/i);
    assert.doesNotMatch(m.why, /\b(level|rows?)\b/i);
  }
});
