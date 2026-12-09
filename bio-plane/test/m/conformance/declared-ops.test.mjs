/* conformance R42 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, conformanceOps } from "../../../src/conformance/index.mjs";
import { scene, V } from "./fixture.mjs";
/** @import { Conformance, ConformanceOpsTable } from "../../../src/conformance/index.mjs" */
/** @import { OpFields } from "../../declared-ops.mjs" */
/** The scene as these calls read it: the conformance it drives and its valid determination's fields.
 *  @typedef {{w: {c: Conformance}, readonly input: (over?: { [field: string]: unknown }) => OpFields}} Env */
/* test-support's `declaredOpHolds` states `same` as `(x: unknown, y: unknown)`, so an answer's `ok` and code are read from
   an unknown: a member present on an object answer, else undefined, as reading it off any other answer gives */
/** @param {unknown} v @returns {unknown} */
const okOf = (v) => (typeof v === "object" && v !== null && "ok" in v ? v.ok : undefined);
/** @param {unknown} v @returns {unknown} */
const codeOf = (v) => (typeof v === "object" && v !== null
  ? ("code" in v ? v.code : undefined) ?? ("reason" in v ? v.reason : undefined) : undefined);
/** @param {unknown} x @param {unknown} y @returns {unknown} */
const sameCode = (x, y) => x && y && okOf(x) === okOf(y) && codeOf(x) === codeOf(y);
/* the scene's real project, act, findings, standards and rows stand for the ones the call names */
const KEYS = ["project", "act", "findings", "standards", "rows"];
/** @param {OpFields} fields @param {Env} env @returns {OpFields} */
const real = (fields, env) => ({ ...fields, ...Object.fromEntries(Object.entries(env.input()).filter(([k]) => KEYS.includes(k) && k in fields)) });

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  const code = "code" in answer ? answer.code : undefined, reason = "reason" in answer ? answer.reason : undefined;
  const error = "error" in answer ? answer.error : undefined, detail = "detail" in answer ? answer.detail : undefined;
  if ((codes[field] || []).some((c) => code === c || reason === c || error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([code, detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {keyof ConformanceOpsTable} op @param {{[stamp: string]: string}} [stamps] @param {(() => Promise<Env>) | null} [setup]
 *  @param {((url: unknown, fields: OpFields, env: Env, op: string) => unknown) | null} [invoke]
 *  @param {((given: OpFields, env: Env) => OpFields) | null} [adapt] @returns {(given: OpFields) => Promise<unknown>} */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : await (scene());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (conformanceOps(env.w.c, url, fields)[op]());
};

test("R42 conformance declares determine: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "determine", declaration: DECLARED_OPS["determine"], call: mk("determine", {"author":"member:olive","viewer":"member:olive"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"],"act":["ACT_NO_EVENT"],"findings":["NO_FINDINGS"],"standards":["NO_STANDARDS"],"rows":["ROWS_INCOMPLETE"]}, true), same: sameCode });
});
