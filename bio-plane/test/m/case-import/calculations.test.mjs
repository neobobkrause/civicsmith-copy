/* case-import: each calculation a case carries, recreated and never trusted (R21; C:A-14, K1448, D312), recorded per
   calculation at the import and at each completion (R3), and read beside the value the source states (R4). A case file
   is built as the fixture builds one, its case document carrying `case-grammar` R18's `calculations:` block and each
   input travelling as the file its hash names. The stated values are computed here as a publishing copy computes them
   (`calc-grammar`), then the test tampers with what it needs to. */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, imp, caseFile, V, sha, bytes, F1 } from "./fixture.mjs";
import { SOURCE_CALCULATION, CALC_RESULTS } from "../../../src/case-import/index.mjs";
import { evaluate, resultKey, METHOD } from "../../../src/calc-grammar/index.mjs";
import { canonicalJson } from "../../../src/record-grammar/json.mjs";
/** @import { ImportAnswer, RecreationView, EditionInFull } from "../../../src/case-import/index.mjs" */
/** @import { World, CaseFileArgs } from "./fixture.mjs" */

/** A value as a test reads it, member by member. @typedef {Readonly<Record<string, unknown>>} Obj */
/** @param {unknown} v @returns {v is Obj} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** The member at `keys`, each step an object (a test that read it so would have thrown otherwise).
 *  @param {unknown} v @param {...string} keys @returns {unknown} */
const at = (v, ...keys) => keys.reduce((o, k) => { assert.ok(isObj(o), k); return o[k]; }, v);
/** A text, as `assert.match` takes it (it refuses anything else). @param {unknown} v @returns {string} */
const str = (v) => { assert.ok(typeof v === "string", String(v)); return v; };
/** The canonical JSON of a value this file writes out. @param {unknown} v @returns {string} */
const json = (v) => str(canonicalJson(v));
/** The recreation of an edition just imported. @param {ImportAnswer} r @returns {RecreationView} */
const recreation = (r) => {
  assert.ok(r.ok === true && r.existed === false && r.recreation, JSON.stringify(r).slice(0, 400));
  return r.recreation;
};

const TABLE = { fields: [{ name: "amount", type: "number" }, { name: "vendor", type: "string" }],
                rows: [{ amount: "1200.50", vendor: "Acme" }, { amount: "300", vendor: "Acme" }, { amount: "99.50", vendor: "Bolt" }] };
const TABLE_BYTES = bytes(json(TABLE));
const TABLE_SHA = sha(TABLE_BYTES);
const RECIPE = { method: METHOD, inputs: [{ name: "payments", kind: "table" }],
                 steps: [{ op: "select", from: "payments", where: [{ field: "vendor", test: "eq", value: "Acme" }], as: "acme" },
                         { op: "sum", from: "acme", field: "amount", as: "total" }], output: "total" };

/* What a publishing copy states for a recipe over its inputs: `case-grammar` R18's results by key, the result under its
   result key. */
/** @param {typeof RECIPE} [recipe] @param {{payments: typeof TABLE}} [inputs] @param {{payments: string}} [hashes] */
function stated(recipe = RECIPE, inputs = { payments: TABLE }, hashes = { payments: TABLE_SHA }) {
  const e = evaluate(recipe, inputs, {});
  assert.ok(!("refused" in e), JSON.stringify(e));
  const steps = Object.fromEntries(e.trace.map((t) => [t.step, t.step === recipe.output ? e.result : t.output]));
  const key = resultKey(recipe, hashes);
  return { results: { [key]: e.result }, result_key: key, output: e.result, steps };
}
/** @param {Obj} [over] */
function row(over = {}) {
  const s = stated();
  return { calc: "CALC-2026-0007", recipe: RECIPE, inputs: [{ name: "payments", sha256: TABLE_SHA }], method_version: METHOD,
           results: s.results, result_key: s.result_key, recompute: "agrees", disclosed: null, ...over };
}
/** @param {Obj[]} calcs @param {{name: string, bytes: Uint8Array, listedAs?: Uint8Array}[]} [calcInputs] @param {CaseFileArgs} [extra] */
const withCalcs = (calcs, calcInputs = [{ name: "payments", bytes: TABLE_BYTES }], extra = {}) => caseFile({ calcs, calcInputs, ...extra });
/** @param {World} w @param {ImportAnswer} r @returns {EditionInFull} */
const editionOf = (w, r) => {
  const held = w.ci.importedCase({ import: r.import, viewer: V("alice") });
  assert.ok(held.ok === true, JSON.stringify(held).slice(0, 400));
  return held.edition;
};

test("R21 R3 a carried calculation whose results and result key recompute equal is recorded recreated, at the import, with what was recomputed", async () => {
  const w = seeded();
  const r = await imp(w, withCalcs([row()]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  const [c] = recreation(r).calculations;
  assert.ok(c);
  assert.equal(c.calc, "CALC-2026-0007");
  assert.equal(c.result, "recreated");
  assert.deepEqual(c.missing, []);
  assert.deepEqual(c.differs, []);
  const s = stated();
  assert.equal(at(c.recomputed, "result_key"), s.result_key);
  assert.deepEqual(at(c.recomputed, "output"), s.output);
  assert.equal(at(c.recomputed, "output", "value"), "1500.50", "the recipe is evaluated, not echoed: Acme's two payments");
  assert.equal(w.count("case_import_calculations"), 1, "recorded per calculation at the import (R3)");
  assert.deepEqual(w.rows(`SELECT path, kind FROM case_import_files WHERE kind='calculation'`),
                   [{ path: `calculations/CALC-2026-0007/inputs/${TABLE_SHA}`, kind: "calculation" }],
                   "the input travels as case-grammar R13's `calculation` kind, named by its hash");
  assert.ok(CALC_RESULTS.includes(c.result));
});

test("R21 a stated result that recomputes differently is `differs`, naming the result, the source's value and the recomputed one, even when the source states it agrees", async () => {
  const w = seeded();
  const s = stated();
  const forged = { ...s.output, value: "9999.00" };
  const r = await imp(w, withCalcs([row({ results: { [s.result_key]: forged }, recompute: "agrees" })]));
  const [c] = recreation(r).calculations;
  assert.ok(c);
  assert.equal(c.result, "differs");
  assert.deepEqual(c.differs.map((d) => at(d, "result")), ["output"]);
  const out = c.differs.find((d) => at(d, "result") === "output");
  assert.equal(at(out, "source", "value"), "9999.00");
  assert.equal(at(out, "recomputed", "value"), "1500.50");
  assert.equal(at(c.source, "recompute"), "agrees", "the source's own status is held as its statement, never trusted");
  /* a result key that does not recompute, with every value right */
  const w2 = seeded();
  const r2 = await imp(w2, withCalcs([row({ result_key: "f".repeat(64) })]));
  const [k] = recreation(r2).calculations;
  assert.ok(k);
  assert.equal(k.result, "differs");
  assert.deepEqual(k.differs[0], { result: "result_key", source: "f".repeat(64), recomputed: s.result_key });
  assert.deepEqual(k.differs[1], { result: "output", source: null, recomputed: s.output },
                   "no result is stated under the key the row names, so none agrees");
  /* the negative control: the same case, untouched, recreates */
  const w3 = seeded();
  assert.equal(recreation(await imp(w3, withCalcs([row()]))).calculations[0]?.result, "recreated");
});

test("R21 an input the case file does not carry, one carried with bytes that differ from its hash, and a method version this copy does not hold are each `not_recreated`, each named", async () => {
  /* not carried */
  const w = seeded();
  const a = recreation(await imp(w, withCalcs([row()], []))).calculations[0];
  assert.ok(a);
  assert.equal(a.result, "not_recreated");
  assert.deepEqual(a.missing.map((m) => [at(m, "input"), at(m, "sha")]), [["payments", TABLE_SHA]]);
  assert.equal(a.recomputed, null, "nothing is recomputed without its inputs");
  /* carried with other bytes than the hash its row and the manifest state */
  const w2 = seeded();
  const tampered = bytes(json({ ...TABLE, rows: TABLE.rows.map((x) => ({ ...x, amount: "1" })) }));
  const b = recreation(await imp(w2, withCalcs([row()], [{ name: "payments", bytes: tampered, listedAs: TABLE_BYTES }]))).calculations[0];
  assert.ok(b);
  assert.equal(b.result, "not_recreated");
  assert.equal(b.missing.length, 1);
  assert.equal(at(b.missing[0], "input"), "payments");
  assert.equal(at(b.missing[0], "sha"), TABLE_SHA);
  assert.match(str(at(b.missing[0], "detail")), new RegExp(sha(tampered)), "the bytes carried are named");
  assert.match(str(at(b.missing[0], "why")), /differs from its hash/);
  /* a workbook's engine: a method version not held here */
  const w3 = seeded();
  const c = recreation(await imp(w3, withCalcs([row({ method_version: "ironcalc/0.3" })]))).calculations[0];
  assert.ok(c);
  assert.equal(c.result, "not_recreated");
  assert.deepEqual(c.missing.map((m) => [at(m, "what"), at(m, "method_version")]), [["method_version", "ironcalc/0.3"]]);
  /* a workbook row as case-grammar R18 states one (K1639): `recompute: not_recomputed`, held as the source's statement */
  const w5 = seeded();
  const wb = recreation(await imp(w5, withCalcs([row({ method_version: "ironcalc/0.3", recompute: "not_recomputed" })]))).calculations[0];
  assert.ok(wb);
  assert.equal(wb.result, "not_recreated");
  assert.equal(at(wb.source, "recompute"), "not_recomputed");
  /* the negative control */
  const w4 = seeded();
  assert.equal(recreation(await imp(w4, withCalcs([row()]))).calculations[0]?.result, "recreated");
});

test("R21 R5 bytes matching a calculation's missing input complete it: the edition is recreated again and the calculation recreates", async () => {
  const w = seeded();
  const r = await imp(w, withCalcs([row()], []));
  assert.equal(recreation(r).calculations[0]?.result, "not_recreated");
  const before = w.count("case_import_calculations");
  const done = await w.ci.completeImportedDocument({ import: r.import, edition: 1, bytes: TABLE_BYTES, by: V("alice"), viewer: V("alice") });
  assert.equal(done.ok, true, JSON.stringify(done).slice(0, 300));
  assert.equal(done.document, TABLE_SHA);
  assert.ok(done.recreation);
  assert.equal(done.recreation.cause, "completion");
  assert.equal(done.recreation.calculations[0]?.result, "recreated");
  assert.equal(w.count("case_import_calculations"), before + 1, "a new recreation's row; the import's stays (R12)");
  /* the earlier recreation is kept as it was */
  assert.equal(w.rows(`SELECT result FROM case_import_calculations ORDER BY check_rn`)[0]?.result, "not_recreated");
  /* the negative control: bytes matching no missing input are refused, as R5 says */
  const no = await w.ci.completeImportedDocument({ import: r.import, edition: 1, bytes: bytes("other"), by: V("alice"), viewer: V("alice") });
  assert.equal(no.ok, false, JSON.stringify(no).slice(0, 300));
  assert.equal(no.reason, "IMPORT_DOCUMENT_NOT_MISSING");
});

test("R5 R21 an input carried with bytes that differ from its stated hash is missing: bytes matching the hash complete it and the calculation recreates; the carried bytes themselves do not", async () => {
  const w = seeded();
  const tampered = bytes(json({ ...TABLE, rows: TABLE.rows.map((x) => ({ ...x, amount: "1" })) }));
  const r = await imp(w, withCalcs([row()], [{ name: "payments", bytes: tampered, listedAs: TABLE_BYTES }]));
  const [c] = recreation(r).calculations;
  assert.ok(c);
  assert.equal(c.result, "not_recreated");
  assert.equal(at(c.missing[0], "sha"), TABLE_SHA);
  assert.match(str(at(c.missing[0], "why")), /differs from its hash/, "carried, with other bytes than its hash");
  assert.match(str(at(c.missing[0], "detail")), new RegExp(sha(tampered)));
  /* the negative control: the bytes the case file carries match no missing material */
  const before = w.snapshot();
  const no = await w.ci.completeImportedDocument({ import: r.import, edition: 1, bytes: tampered, by: V("alice"), viewer: V("alice") });
  assert.equal(no.ok, false, JSON.stringify(no).slice(0, 300));
  assert.equal(no.reason, "IMPORT_DOCUMENT_NOT_MISSING");
  assert.equal(no.fingerprint, sha(tampered));
  assert.deepEqual(w.snapshot(), before, "nothing written");
  /* the bytes matching the stated hash complete it */
  const done = await w.ci.completeImportedDocument({ import: r.import, edition: 1, bytes: TABLE_BYTES, by: V("alice"), viewer: V("alice") });
  assert.equal(done.ok, true, JSON.stringify(done).slice(0, 300));
  assert.equal(done.document, TABLE_SHA);
  assert.ok(done.recreation);
  assert.equal(done.recreation.calculations[0]?.result, "recreated");
  assert.equal(at(done.recreation.calculations[0], "recomputed", "output", "value"), "1500.50");
  /* once completed, the same bytes are no longer missing */
  const again = await w.ci.completeImportedDocument({ import: r.import, edition: 1, bytes: TABLE_BYTES, by: V("alice"), viewer: V("alice") });
  assert.equal(again.ok, false, JSON.stringify(again).slice(0, 300));
  assert.equal(again.reason, "IMPORT_DOCUMENT_NOT_MISSING");
});

test("R21 the source's stated results are held only as its statement: the import writes no CALC-, no money fact and no record row from them", async () => {
  const w = seeded();
  const outside = () => Object.fromEntries(Object.entries(w.snapshot()).filter(([t]) => !t.startsWith("case_import") && t !== "sqlite_sequence"));
  const before = outside();
  const r = await imp(w, withCalcs([row(), row({ calc: "CALC-2026-0008", method_version: "ironcalc/0.3" })]));
  assert.equal(r.ok, true);
  assert.deepEqual(outside(), before, "nothing outside this module's own tables is written");
  const all = JSON.stringify(Object.entries(w.snapshot()).filter(([t]) => !t.startsWith("case_import") && t !== "sqlite_sequence"));
  assert.doesNotMatch(all, /CALC-2026-000[78]/);
  /* and a completion writes none either */
  const w2 = seeded();
  const r2 = await imp(w2, withCalcs([row()], []));
  const before2 = Object.fromEntries(Object.entries(w2.snapshot()).filter(([t]) => !t.startsWith("case_import") && t !== "sqlite_sequence"));
  await w2.ci.completeImportedDocument({ import: r2.import, edition: 1, bytes: TABLE_BYTES, by: V("alice"), viewer: V("alice") });
  assert.deepEqual(Object.fromEntries(Object.entries(w2.snapshot()).filter(([t]) => !t.startsWith("case_import") && t !== "sqlite_sequence")), before2);
});

test("R4 R21 importedCase answers each calculation the edition carries with its result as recreated here, beside the source's value labeled as the source's", async () => {
  const w = seeded();
  const s = stated();
  const forged = { ...s.output, value: "1.00" };
  const r = await imp(w, withCalcs([row(), row({ calc: "CALC-2026-0009", results: { [s.result_key]: forged } })]));
  const ed = editionOf(w, r);
  assert.deepEqual(ed.calculations.map((c) => [c.calc, c.result]), [["CALC-2026-0007", "recreated"], ["CALC-2026-0009", "differs"]]);
  for (const c of ed.calculations) {
    assert.equal(at(c.source, "whose"), "source");
    assert.equal(at(c.source, "label"), SOURCE_CALCULATION);
    assert.equal(at(c.source, "method_version"), METHOD);
  }
  const d = ed.calculations[1];
  assert.ok(d);
  assert.equal(at(d.source, "results", s.result_key, "value"), "1.00", "the source's value, as it states it");
  assert.equal(at(d.recomputed, "output", "value"), "1500.50", "beside the value recreated here");
  /* a case with no calculations block answers an empty list */
  const w2 = seeded();
  const r2 = await imp(w2);
  assert.deepEqual(editionOf(w2, r2).calculations, []);
  /* a non-member reads absence: no calculation, nor anything else of the import */
  const absent = w.ci.importedCase({ import: r.import, viewer: V("carol") });
  assert.equal(absent.ok, false, JSON.stringify(absent).slice(0, 300));
  assert.equal(absent.reason, "IMPORT_NO_SUCH_EDITION");
  assert.doesNotMatch(JSON.stringify(absent), /CALC-|calculations/);
});

test("R21 the checker's own answer for each calculation (case-checker R20) is recorded beside this copy's, with whether the two agree", async () => {
  const w = seeded();
  w.checker.calculations = [{ calc: "CALC-2026-0007", result: "agrees" }, { calc: "CALC-2026-0009", result: "agrees" }];
  const s = stated();
  const r = await imp(w, withCalcs([row(), row({ calc: "CALC-2026-0009", results: { [s.result_key]: { ...s.output, value: "2.00" } } })]));
  const ed = editionOf(w, r);
  assert.deepEqual(ed.calculations[0]?.checker, { result: "agrees", agrees_with_this_copy: true });
  assert.deepEqual(ed.calculations[1]?.checker, { result: "agrees", agrees_with_this_copy: false },
                   "the checker's word never replaces this copy's recreation");
  assert.equal(ed.calculations[1]?.result, "differs");
  /* a checker that answers no calculations: null beside each */
  const w2 = seeded();
  const r2 = await imp(w2, withCalcs([row()]));
  assert.equal(editionOf(w2, r2).calculations[0]?.checker, null);
});

test("R21 an input whose bytes are not a value calc-grammar evaluates, and a recipe it refuses over them, are `not_recreated`, never a crash", async () => {
  const w = seeded();
  const junk = bytes("not json");
  const r = await imp(w, withCalcs([row({ inputs: [{ name: "payments", sha256: sha(junk) }] })], [{ name: "payments", bytes: junk }]));
  assert.equal(r.ok, true);
  const c = recreation(r).calculations[0];
  assert.ok(c);
  assert.equal(c.result, "not_recreated");
  assert.equal(at(c.missing[0], "input"), "payments");
  /* a table calc-grammar refuses as an input */
  const w2 = seeded();
  const bad = bytes(json({ rows: [] }));
  const c2 = recreation(await imp(w2, withCalcs([row({ inputs: { payments: sha(bad) } })], [{ name: "payments", bytes: bad }]))).calculations[0];
  assert.ok(c2);
  assert.equal(c2.result, "not_recreated");
  assert.equal(at(c2.missing[0], "what"), "evaluation");
  assert.equal(at(c2.missing[0], "refused"), "INPUT_INVALID");
  /* a finding's recreation is untouched by a calculation's */
  assert.equal(recreation(r).findings.find((f) => f.finding === F1)?.result, "recreated");
});
