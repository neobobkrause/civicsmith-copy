/* answers R36 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { declaredOpHolds, declaredOpsOf } from "../../declared-ops.mjs";
import { DECLARED_OPS, answersOps } from "../../../src/answers/ops.mjs";
import { answersWorld } from "./fixture.mjs";
/** @import { AnswersWorld } from "./fixture.mjs" */
/**
 * The fields of a call, by name, as the test gives them.
 * @typedef {{[field: string]: unknown}} Fields
 */
/** bob's world with the id of his standing question. @typedef {AnswersWorld & {sq: unknown}} Env */
/** A record's member, where the value is a record that has it (test-support states the answers unknown). @param {unknown} v @param {string} k @returns {unknown} */
const at = (v, k) => (typeof v === "object" && v !== null && k in v
  ? /** @type {{readonly [k: string]: unknown}} a record, read by member */ (v)[k] : undefined);
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => x && y && at(x, "ok") === at(y, "ok") && (at(x, "code") ?? at(x, "reason")) === (at(y, "code") ?? at(y, "reason"));
/** @type {{[op: string]: string}} */
const ARM = { ruleanswer: "rule", ruleservicesstate: "ruleservicesstate", standingquestionset: "standingset", standingquestionend: "standingend" };
/* bob's world, with one standing question of his, whose id stands for the sample one */
/** @returns {Promise<Env>} */
const mkEnv = async () => {
  const w = answersWorld();
  const set = w.a.standingQuestionSet({ author: "member:bob", question: "Anything new on the budget?", query: "title:budget", cadence: "daily", ends: "2026-12-31" });
  if (set === null) throw new TypeError("Cannot read properties of null (reading 'id')");
  return Object.assign(w, { sq: at(set, "id") });
};
/** @param {Fields} fields @param {Env} env @returns {Fields} */
const real = (fields, env) => ("id" in fields ? { ...fields, id: env.sq } : fields);

/* a refusal names a field by its code (the table; an entry {code, end} also needs the answer to carry that end) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: (string | {[k: string]: unknown, code: string})[]}} codes @param {boolean} [strict] */
const named = (codes, strict = false) => (/** @type {unknown} */ answer, /** @type {string} */ field) => {
  if (!answer || typeof answer !== "object") return false;
  /** @param {string | {[k: string]: unknown, code: string}} c */
  const hit = (c) => (typeof c === "string" ? at(answer, "code") === c || at(answer, "reason") === c || at(answer, "error") === c
    : (at(answer, "code") === c.code || at(answer, "reason") === c.code) && Object.entries(c).every(([k, v]) => k === "code" || at(answer, k) === v));
  if ((codes[field] || []).some(hit)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([at(answer, "code"), at(answer, "detail")].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/**
 * @param {string} op
 * @param {{[k: string]: string}} [stamps]
 * @param {(() => Promise<Env>) | null} [setup]
 * @param {((url: URL, fields: Fields, env: Env, op: string) => unknown) | null} [invoke]
 * @param {((given: Fields, env: Env) => Fields) | null} [adapt]
 */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (/** @type {Fields} */ given) => {
  const env = setup ? await setup() : await (mkEnv());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (armOf(answersOps(env.a, url, fields), ARM[op] ?? op)());
};
/** The ops map's arm by name; one the map lacks fails the call here, as calling it would. @param {{[op: string]: () => unknown}} ops @param {string} name */
const armOf = (ops, name) => { const arm = ops[name]; if (!arm) throw new TypeError(`no arm ${name}`); return arm; };

test("R36 answers declares ruleanswer: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "ruleanswer", declaration: DECLARED_OPS["ruleanswer"], call: mk("ruleanswer", {"viewer":"member:bob"}),
    refusedNaming: named({"service":["RULE_SERVICE_UNKNOWN"]}, true), values: {"service":"standard"}, same: sameCode });
});

test("R36 answers declares standingquestionset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "standingquestionset", declaration: DECLARED_OPS["standingquestionset"], call: mk("standingquestionset", {"viewer":"member:bob"}),
    refusedNaming: named({"query":["STANDING_NEEDS_SEARCH"],"find":["STANDING_NEEDS_SEARCH"],"cadence":["BAD_CADENCE"],"ends":["STANDING_NEEDS_END"]}, true), values: {"query":"title:budget","cadence":"daily","ends":"2026-12-31"}, same: sameCode });
});

test("R36 answers declares standingquestionend: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "standingquestionend", declaration: DECLARED_OPS["standingquestionend"], call: mk("standingquestionend", {"viewer":"member:bob"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"id":["NO_SUCH_STANDING_QUESTION"]}, true), same: sameCode });
});

test("R36 R7 answers declares ruleservicesstate: a read for admin and member with no fields, its requires alone raise no refusal and a field outside accepts is dropped", async () => {
  const d = DECLARED_OPS["ruleservicesstate"];
  assert.deepEqual([...d.classes].sort(), ["admin", "member"]);
  assert.equal(d.mutating, false); assert.equal(d.weight, "read");
  assert.deepEqual(d.fields, { accepts: [], requires: [] });
  await declaredOpHolds({ op: "ruleservicesstate", declaration: d, call: mk("ruleservicesstate", {"viewer":"member:bob"}), same: sameCode });
});

test("R36 R7 the owners' declarations, found from build/modules.json, hold ruleservicesstate as answers' own, declared by no other owner", async () => {
  const { ops, owners, duplicates } = await declaredOpsOf(fileURLToPath(new URL("../../../../", import.meta.url)));
  assert.equal(owners["ruleservicesstate"], "answers");
  assert.deepEqual(ops["ruleservicesstate"], DECLARED_OPS["ruleservicesstate"]);
  assert.deepEqual(duplicates.filter((d) => d.op === "ruleservicesstate"), []);
});
