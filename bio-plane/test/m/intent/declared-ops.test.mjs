/* intent R34 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, intentOps } from "../../../src/intent/index.mjs";
import { seeded, V } from "./fixture.mjs";
/** @import { OpFields } from "../../declared-ops.mjs" */
/** @import { Seeded } from "./fixture.mjs" */
/** The ops these tests hold to their declarations, each by its written-out name.
 *  @typedef {"objectivecondition" | "goaldeclare" | "goallink" | "goalclose" | "aspirationdeclare" | "aspirationdepart" | "aspirationdeadend" | "aspirationretire" | "triage"} HeldOp */
/** A seeded world with alice's goal and her group aspiration. @typedef {Seeded & {goal: string, asp: string}} OpsWorld */
/** How a test runs an op: the address, the body's fields, the world and the op. @typedef {(url: URL, fields: OpFields, env: OpsWorld, op: HeldOp) => unknown} Invoke */

/* a group: alice (an administrator) and her project, one goal and one team aspiration she has declared */
/** @returns {Promise<OpsWorld>} */
const mkWorld = async () => {
  const w = seeded();
  const g = w.i.declareGoal({ statement: "Recover the contract files", bounds: "the 2026 procurement cycle", author: V("alice") });
  const a = w.i.declareAspiration({ scope: "group", statement: "Hold every contract to its bid", author: V("alice") });
  assert.equal(g.ok && a.ok, true, JSON.stringify([g, a]));
  assert.ok("goal" in g && typeof g.goal === "string" && "aspiration" in a && typeof a.aspiration === "string", JSON.stringify([g, a]));
  return { ...w, goal: g.goal, asp: a.aspiration };
};
/* an answer's members, as `answer.<member>` reads them on the object answers the ops give */
/** @param {unknown} v */
const okOf = (v) => (typeof v === "object" && v !== null && "ok" in v ? v.ok : undefined);
/** @param {unknown} v */
const codeOrReasonOf = (v) => (typeof v === "object" && v !== null ? ("code" in v ? v.code : undefined) ?? ("reason" in v ? v.reason : undefined) : undefined);
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => x && y && okOf(x) === okOf(y) && codeOrReasonOf(x) === codeOrReasonOf(y);
/** @param {OpFields} fields @param {OpsWorld} env @returns {OpFields} */
const seed = (fields, env) => { const f = { ...fields }; if ("project" in f) f.project = env.P; if ("goal" in f) f.goal = env.goal; if ("aspiration" in f) f.aspiration = env.asp; return f; };
/** @type {Invoke} */
const asAlice = (url, fields, env, op) => intentOps(env.i, url, { ...fields, author: V("alice") })[op]();

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  const code = "code" in answer ? answer.code : undefined;
  const reason = "reason" in answer ? answer.reason : undefined;
  const error = "error" in answer ? answer.error : undefined;
  const detail = "detail" in answer ? answer.detail : undefined;
  if ((codes[field] || []).some((c) => code === c || reason === c || error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([code, detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {HeldOp} op @param {{[stamp: string]: string}} [stamps] @param {(() => Promise<OpsWorld>) | null} [setup]
 *  @param {Invoke | null} [invoke] @param {((given: OpFields, env: OpsWorld) => OpFields) | null} [adapt]
 *  @returns {(given: OpFields) => Promise<unknown>} */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : await (mkWorld());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op: String(op), ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (asAlice(url, fields, env, op));
};

test("R34 intent declares objectivecondition: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "objectivecondition", declaration: DECLARED_OPS["objectivecondition"], call: mk("objectivecondition", {"viewer":"member:alice"}, null, null, (fields, env) => (seed(fields, env))),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"],"reason":["INTENT_NO_REASON"]}, true), values: {"reason":"the measure changed"}, same: sameCode });
});

test("R34 intent declares goaldeclare: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "goaldeclare", declaration: DECLARED_OPS["goaldeclare"], call: mk("goaldeclare", {"viewer":"member:alice"}),
    refusedNaming: named({"statement":["PURSUIT_UNSTATED"],"bounds":["PURSUIT_UNSTATED"]}, true), same: sameCode });
});

test("R34 intent declares goallink: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "goallink", declaration: DECLARED_OPS["goallink"], call: mk("goallink", {"viewer":"member:alice"}, null, null, (fields, env) => (seed(fields, env))),
    refusedNaming: named({"goal":["NO_SUCH_GOAL"],"project":["NO_SUCH_PROJECT"]}, true), same: sameCode });
});

test("R34 intent declares goalclose: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "goalclose", declaration: DECLARED_OPS["goalclose"], call: mk("goalclose", {"viewer":"member:alice"}, null, null, (fields, env) => (seed(fields, env))),
    refusedNaming: named({"goal":["NO_SUCH_GOAL"],"reason":["INTENT_NO_REASON"]}, true), values: {"reason":"the work is done"}, same: sameCode });
});

test("R34 intent declares aspirationdeclare: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "aspirationdeclare", declaration: DECLARED_OPS["aspirationdeclare"], call: mk("aspirationdeclare", {"viewer":"member:alice"}),
    refusedNaming: named({"scope":["BAD_SCOPE"],"statement":["PURSUIT_UNSTATED"]}, true), values: {"scope":"group"}, same: sameCode });
});

test("R34 intent declares aspirationdepart: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "aspirationdepart", declaration: DECLARED_OPS["aspirationdepart"], call: mk("aspirationdepart", {"viewer":"member:alice"}, null, null, (fields, env) => (seed(fields, env))),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"],"aspiration":["NO_SUCH_ASPIRATION"],"reason":["INTENT_NO_REASON"]}, true), values: {"reason":"this project differs"}, same: sameCode });
});

test("R34 intent declares aspirationdeadend: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "aspirationdeadend", declaration: DECLARED_OPS["aspirationdeadend"], call: mk("aspirationdeadend", {"viewer":"member:alice"}, null, null, (fields, env) => (seed(fields, env))),
    refusedNaming: named({"aspiration":["NO_SUCH_ASPIRATION"],"note":["NO_NOTE"]}, true), values: {"note":"tried it and it led nowhere"}, same: sameCode });
});

test("R34 intent declares aspirationretire: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "aspirationretire", declaration: DECLARED_OPS["aspirationretire"], call: mk("aspirationretire", {"viewer":"member:alice"}, null, null, (fields, env) => (seed(fields, env))),
    refusedNaming: named({"aspiration":["NO_SUCH_ASPIRATION"],"taught":["NO_LESSON"]}, true), values: {"taught":"it taught us the cost"}, same: sameCode });
});

/* a group with one open proposal from a registered source */
/** @returns {Promise<OpsWorld>} */
const withProposal = async () => {
  const w = await mkWorld();
  w.i.registerSource("monitoring", () => [{ key: "c-1", kind: "capture-failed", grade: null, basis: { n: 1 }, instances: [] }]);
  return w;
};

test("R35 intent declares triage: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "triage", declaration: DECLARED_OPS["triage"], call: mk("triage", {"viewer":"member:alice"}, async () => (withProposal()), (url, fields, env, op) => (asAlice(url, fields, env, op))),
    refusedNaming: named({"proposal":["NO_SUCH_PROPOSAL"],"act":["TRIAGE_ACT_UNKNOWN"]}, true), values: {"proposal":"monitoring::c-1","act":"question"}, same: sameCode });
});
