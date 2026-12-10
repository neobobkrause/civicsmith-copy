/* escalation R38 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, escalationOps } from "../../../src/escalation/ops.mjs";
import { seeded, opened, toStage, V } from "./fixture.mjs";
/** @import { OpDeclaration } from "../../declared-ops.mjs" */
/** @import { DeclaredOp } from "../../../src/escalation/ops.mjs" */
/** @import { StagedWorld } from "./fixture.mjs" */

/** The ops this file holds to their declarations. @typedef {"declinetoescalate" | "escalationopen" | "escalationattach"
 *  | "escalationevaluate" | "escalationadvance" | "escalationdecline" | "escalationend" | "escalationsuspend"
 *  | "escalationresume" | "escalationstoppursuing" | "escalationreopen"} Op */
/** The fields one call sends. @typedef {{[field: string]: unknown}} Fields */

/** The members of an answer a refusal is read by, each undefined where the answer has none (as the plain read reads them).
 *  @param {unknown} a @returns {{ ok: unknown, code: unknown, reason: unknown, error: unknown, detail: unknown }} */
const fieldsOf = (a) => {
  if ((typeof a !== "object" && typeof a !== "function") || a === null) return { ok: undefined, code: undefined, reason: undefined, error: undefined, detail: undefined };
  return { ok: "ok" in a ? a.ok : undefined, code: "code" in a ? a.code : undefined, reason: "reason" in a ? a.reason : undefined,
    error: "error" in a ? a.error : undefined, detail: "detail" in a ? a.detail : undefined };
};
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => {
  if (!x || !y) return x && y;
  const a = fieldsOf(x), b = fieldsOf(y);
  return a.ok === b.ok && (a.code ?? a.reason) === (b.code ?? b.reason);
};
/** One op's declaration as the helper reads it: its accepts and requires, each handed as a list of its own.
 *  @param {DeclaredOp} d @returns {OpDeclaration} */
const declared = (d) => ({ fields: { accepts: [...d.fields.accepts], requires: [...d.fields.requires] } });
/* a world with the determination seen by bob and one open escalation of it, at stage 1 */
const mkOpen = () => { const w = seeded(); opened(w); return w; };
/** @param {number} stage */
const mkStage = (stage) => async () => { const w = seeded(); toStage(w, stage); return w; };
const mkStopped = async () => { const w = mkOpen(); const r = w.esc.escalationStopPursuing({ id: w.E, reason: "Not now.", author: V("bob"), viewer: V("bob") }); assert.equal(r.ok, true, JSON.stringify(r)); return w; };
/* the real ids stand for the ones the call names */
/** @param {Fields} fields @param {StagedWorld} env @returns {Fields} */
const real = (fields, env) => { const f = { ...fields }; if ("id" in f) f.id = env.E; if ("determination" in f) f.determination = env.D; if ("action" in f) f.action = env.action({ project: env.P, restsOn: [env.D] }); return f; };

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  const a = fieldsOf(answer);
  if ((codes[field] || []).some((c) => a.code === c || a.reason === c || a.error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([a.code, a.detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {Op} op @param {{[stamp: string]: string}} [stamps] @param {(() => Promise<StagedWorld>) | null} [setup]
 *  @param {((url: URL, fields: Fields, env: StagedWorld, op: Op) => unknown) | null} [invoke]
 *  @param {((fields: Fields, env: StagedWorld) => Fields) | null} [adapt]
 *  @returns {(given: Fields) => Promise<unknown>} */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : await (mkOpen());
  const fields = adapt ? adapt(given, env) : given;
  /* the address: the op, then the stamps, then each field (a later name replacing an earlier one's value in its place) */
  const q = new URLSearchParams();
  q.set("op", op);
  for (const [k, v] of Object.entries(stamps)) q.set(k, v);
  for (const [k, v] of Object.entries(fields)) q.set(k, typeof v === "string" ? v : JSON.stringify(v));
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (escalationOps(env.esc, url, fields)[op]());
};

test("R38 escalation declares declinetoescalate: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "declinetoescalate", declaration: declared(DECLARED_OPS["declinetoescalate"]), call: mk("declinetoescalate", {"author":"member:bob","viewer":"member:bob"}, async () => (seeded()), null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"determination":["NO_SUCH_DETERMINATION"],"reason":["ESCALATION_NO_REASON"]}, true), same: sameCode });
});

test("R38 escalation declares escalationopen: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "escalationopen", declaration: declared(DECLARED_OPS["escalationopen"]), call: mk("escalationopen", {"author":"member:bob","viewer":"member:bob"}, async () => (seeded()), null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"determination":["NO_SUCH_DETERMINATION"],"reason":["ESCALATION_NO_REASON"]}, true), same: sameCode });
});

test("R38 escalation declares escalationattach: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "escalationattach", declaration: declared(DECLARED_OPS["escalationattach"]), call: mk("escalationattach", {"author":"member:bob","viewer":"member:bob"}, async () => (mkStage(2)()), null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"id":["NO_SUCH_ESCALATION"],"action":["NO_SUCH_ACTION"],"reason":["ESCALATION_NO_REASON"]}, true), same: sameCode });
});

test("R38 escalation declares escalationevaluate: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "escalationevaluate", declaration: declared(DECLARED_OPS["escalationevaluate"]), call: mk("escalationevaluate", {"author":"member:bob","viewer":"member:bob"}, async () => (mkStage(4)()), null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"id":["NO_SUCH_ESCALATION"],"reading":["READING_UNKNOWN"],"reason":["ESCALATION_NO_REASON"]}, true), values: {"reading":"none"}, same: sameCode });
});

test("R38 escalation declares escalationadvance: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "escalationadvance", declaration: declared(DECLARED_OPS["escalationadvance"]), call: mk("escalationadvance", {"author":"member:bob","viewer":"member:bob"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"id":["NO_SUCH_ESCALATION"],"to":["ILLEGAL_STAGE"],"reason":["ESCALATION_NO_REASON"]}, true), values: {"to":2}, same: sameCode });
});

test("R38 escalation declares escalationdecline: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "escalationdecline", declaration: declared(DECLARED_OPS["escalationdecline"]), call: mk("escalationdecline", {"author":"member:bob","viewer":"member:bob"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"id":["NO_SUCH_ESCALATION"],"to":["ILLEGAL_STAGE"],"reason":["ESCALATION_NO_REASON"]}, true), values: {"to":2}, same: sameCode });
});

test("R38 escalation declares escalationend: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "escalationend", declaration: declared(DECLARED_OPS["escalationend"]), call: mk("escalationend", {"author":"member:bob","viewer":"member:bob"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"id":["NO_SUCH_ESCALATION"]}, true), same: sameCode });
});

test("R38 escalation declares escalationsuspend: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "escalationsuspend", declaration: declared(DECLARED_OPS["escalationsuspend"]), call: mk("escalationsuspend", {"author":"member:bob","viewer":"member:bob"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"id":["NO_SUCH_ESCALATION"],"reason":["ESCALATION_NO_REASON"]}, true), same: sameCode });
});

test("R38 escalation declares escalationresume: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "escalationresume", declaration: declared(DECLARED_OPS["escalationresume"]), call: mk("escalationresume", {"author":"member:bob","viewer":"member:bob"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"id":["NO_SUCH_ESCALATION"]}, true), same: sameCode });
});

test("R38 escalation declares escalationstoppursuing: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "escalationstoppursuing", declaration: declared(DECLARED_OPS["escalationstoppursuing"]), call: mk("escalationstoppursuing", {"author":"member:bob","viewer":"member:bob"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"id":["NO_SUCH_ESCALATION"],"reason":["ESCALATION_NO_REASON"]}, true), same: sameCode });
});

test("R38 escalation declares escalationreopen: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "escalationreopen", declaration: declared(DECLARED_OPS["escalationreopen"]), call: mk("escalationreopen", {"author":"member:bob","viewer":"member:bob"}, async () => (mkStopped()), null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"id":["NO_SUCH_ESCALATION"],"reason":["ESCALATION_NO_REASON"]}, true), same: sameCode });
});
