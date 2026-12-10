/* duties R34 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, dutiesOps } from "../../../src/duties/index.mjs";
import { world, BOB } from "./fixture.mjs";
/** @import { OpFields } from "../../declared-ops.mjs" */
/** @import { AdoptAnswer, Duties, FieldsIn, FieldsOut, Given, OpsUrl } from "../../../src/duties/index.mjs" */
/** The world a call runs against: duties, and the valid fields over the real modules.
 *  @typedef {{ duties: Duties, fields: (over?: FieldsIn) => FieldsOut }} Env */

/* each answer the arm gave, by the value the helper hands back (it hands back an answer that is no Response as it is) */
/** @type {WeakMap<object, AdoptAnswer>} */
const answers = new WeakMap();
/** The arm's answer the helper hands back. @param {unknown} v @returns {AdoptAnswer | undefined} */
const answerOf = (v) => (v && typeof v === "object" ? answers.get(v) : undefined);
/** @param {AdoptAnswer} a @returns {unknown} */
const codeOf = (a) => ("code" in a ? a.code : undefined) ?? ("reason" in a ? a.reason : undefined);
/* two answers are the same when both are present and their ok and code (or reason) agree */
/** @param {unknown} x @param {unknown} y @returns {unknown} */
const sameCode = (x, y) => {
  const a = answerOf(x), b = answerOf(y);
  return a && b && ("ok" in a ? a.ok : undefined) === ("ok" in b ? b.ok : undefined) && codeOf(a) === codeOf(b);
};
/** A field's sample value, as the helper sends it (a text). @param {unknown} v @returns {string} */
const sent = (v) => (typeof v === "string" ? v : assert.fail(`a sample field that is not text: ${String(v)}`));
/* the given fields, each named one filled with a value the real modules hold (a registered obligor, a held law) */
/** @param {OpFields} fields @param {Env} env @returns {FieldsOut} */
const filled = (fields, env) => {
  const F = env.fields();   /* a fresh object each call */
  F.clause = "s7922(a): respond within 10 days";
  /** @type {FieldsOut} */
  const out = {};
  for (const [k, v] of Object.entries(fields)) out[k] = k in F ? F[k] : sent(v);
  return out;
};
/** The given fields as they are, each a sample text. @param {OpFields} given @returns {FieldsOut} */
const asGiven = (given) => {
  /** @type {FieldsOut} */
  const out = {};
  for (const [k, v] of Object.entries(given)) out[k] = sent(v);
  return out;
};

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{ [field: string]: string[] }} codes @param {boolean} [strict] */
const named = (codes, strict = false) => {
  /** @param {unknown} answer @param {string} field @returns {boolean} */
  const check = (answer, field) => {
    const a = answerOf(answer);
    if (!a) return false;
    const code = "code" in a ? a.code : undefined, reason = "reason" in a ? a.reason : undefined;
    const error = "error" in a ? a.error : undefined, detail = "detail" in a ? a.detail : undefined;
    if ((codes[field] || []).some((c) => code === c || reason === c || error === c)) return true;
    return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([code, detail].map(words).join(" "));
  };
  return check;
};
/** A field as the address carries it. @param {Given} v @returns {string} */
const inAddress = (v) => (typeof v === "string" ? v : JSON.stringify(v));
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {"dutydeclare"} op @param {{ [stamp: string]: string }} [stamps]
 *  @param {(() => Promise<Env>) | null} [setup]
 *  @param {((url: URL, fields: FieldsOut, env: Env, op: string) => Promise<unknown>) | null} [invoke]
 *  @param {((given: OpFields, env: Env) => FieldsOut) | null} [adapt] */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => {
  /** @param {OpFields} given @returns {Promise<unknown>} */
  const call = async (given) => {
    /** @type {Env} */
    const env = setup ? await setup() : await (world());
    const fields = adapt ? adapt(given, env) : asGiven(given);
    /* op, then the stamps, then the fields, a later name setting an earlier one's value in its place */
    const q = new URLSearchParams();
    q.set("op", op);
    for (const [k, v] of Object.entries(stamps)) q.set(k, v);
    for (const [k, v] of Object.entries(fields)) q.set(k, inAddress(v));
    const url = new URL("http://x/?" + q);
    /** @type {OpsUrl} the URL's query, as the arms read it */
    const opsUrl = { searchParams: { get: (name) => url.searchParams.get(name) } };
    if (invoke) return await invoke(url, fields, env, op);
    const answer = await (dutiesOps(env.duties, opsUrl, fields)[op]());
    answers.set(answer, answer);
    return answer;
  };
  return call;
};

test("R34 duties declares declare: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  const declared = DECLARED_OPS["declare"];
  await declaredOpHolds({ op: "declare", declaration: { fields: { accepts: [...declared.fields.accepts], requires: [...declared.fields.requires] } }, call: mk("dutydeclare", {"by":"member:bob","viewer":"member:bob"}, null, null, (fields, env) => (filled(fields, env))),
    refusedNaming: named({"clause":["NO_CLAUSE"],"modality":["UNKNOWN_MODALITY"],"obligor":["NO_OBLIGOR"],"source":["UNKNOWN_SOURCE_KIND"],"trigger":["UNKNOWN_TRIGGER"],"time":["UNKNOWN_BASIS_KIND"],"performance":["NO_PERFORMANCE"]}, true), same: sameCode });
});
