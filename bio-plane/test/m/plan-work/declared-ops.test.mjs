/* plan-work R19 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, planWorkOps } from "../../../src/plan-work/index.mjs";
import { world, by } from "./fixture.mjs";
/** @import { OpFields, OpDeclaration } from "../../declared-ops.mjs" */
/** @import { PlanWork, PlanWorkOps } from "../../../src/plan-work/index.mjs" */
/** What an answer says, as `sameCode` compares it: whether it is ok, and its code, else its reason; none of a value that
 *  is no object. @param {unknown} v @returns {[unknown, unknown]} */
const said = (v) => {
  if (v === null || typeof v !== "object") return [undefined, undefined];
  const code = "code" in v ? v.code : undefined;
  return ["ok" in v ? v.ok : undefined, code ?? ("reason" in v ? v.reason : undefined)];
};
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => x && y && said(x)[0] === said(y)[0] && said(x)[1] === said(y)[1];
/** What a call is run in: plan-work over the world, and the clock item alice takes up. @typedef {{readonly pw: PlanWork, readonly clockItem: unknown}} Env */
/* a world with a started action whose first clock entry is the item alice takes up */
const mkWorld = () => {
  const w = world();
  const s = w.started({ subjects: [w.S1], dates: [{ date: "2026-11-01", basis: "statute" }] });
  return { ...w, clockItem: { kind: "clock", action: s.action, entry: 0 } };
};
/** @param {OpFields} fields @param {Env} env @returns {OpFields} */
const seeded = (fields, env) => ("item" in fields ? { ...fields, item: env.clockItem } : fields);
/** The declaration as declared-ops reads it: its fields, copied. @param {{readonly fields: {readonly accepts: readonly string[],
 *  readonly requires: readonly string[]}}} d @returns {OpDeclaration} */
const asRead = (d) => ({ fields: { accepts: [...d.fields.accepts], requires: [...d.fields.requires] } });

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{readonly [field: string]: string[]}} codes @param {boolean} [strict]
 *  @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (given, field) => {
  if (!given || typeof given !== "object") return false;
  const answer = { code: "code" in given ? given.code : undefined, reason: "reason" in given ? given.reason : undefined,
    error: "error" in given ? given.error : undefined, detail: "detail" in given ? given.detail : undefined };
  if ((codes[field] || []).some((c) => answer.code === c || answer.reason === c || answer.error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([answer.code, answer.detail].map(words).join(" "));
};
/** The op named, run on the ops as the door builds them. @param {PlanWorkOps} ops @param {string} op */
const run = (ops, op) => {
  switch (op) {
    case "itemtakeup": return ops.itemtakeup();
    default: return assert.fail(`no op ${op} in this module's ops`);
  }
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {string} op @param {{readonly [stamp: string]: string}} [stamps] @param {(() => Promise<Env>) | null} [setup]
 *  @param {((url: URL, fields: OpFields, env: Env, op: string) => unknown) | null} [invoke]
 *  @param {((given: OpFields, env: Env) => OpFields) | null} [adapt] */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => /** @param {OpFields} given */ async (given) => {
  const env = setup ? await setup() : await (mkWorld());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams();
  q.set("op", op);
  for (const [k, v] of Object.entries(stamps)) q.set(k, v);
  for (const [k, v] of Object.entries(fields)) q.set(k, typeof v === "string" ? v : String(JSON.stringify(v)));
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (run(planWorkOps(env.pw, url, fields), op));
};

test("R19 plan-work declares itemtakeup: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "itemtakeup", declaration: asRead(DECLARED_OPS["itemtakeup"]), call: mk("itemtakeup", {"author":"member:alice","viewer":"member:alice"}, null, null, (fields, env) => (seeded(fields, env))),
    refusedNaming: named({"item":["NO_SUCH_ITEM"]}, true), same: sameCode });
});
