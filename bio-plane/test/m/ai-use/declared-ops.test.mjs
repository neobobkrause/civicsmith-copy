/* ai-use R16 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, aiUseOps } from "../../../src/ai-use/index.mjs";
import { standard } from "./fixture.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { AiUseOpsMap } from "../../../src/ai-use/index.mjs" */
/**
 * The fields of a call, by name, as the test gives them.
 * @typedef {{[field: string]: unknown}} Fields
 */
/* test-support's `declaredOpHolds` (its R15) states `refusedNaming` and `same` as taking `unknown`, so these read each
   answer's members from an unknown by `in`; the answers are this module's own op replies. */
/** @param {unknown} v @returns {{ok: unknown, code: unknown, reason: unknown, field: unknown}} the members `sameCode` reads */
const parts = (v) => (typeof v === "object" && v !== null
  ? { ok: "ok" in v ? v.ok : undefined, code: "code" in v ? v.code : undefined, reason: "reason" in v ? v.reason : undefined,
      field: "field" in v ? v.field : undefined }
  : { ok: undefined, code: undefined, reason: undefined, field: undefined });
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => { const px = parts(x), py = parts(y);
  return x && y && px.ok === py.ok && (px.code ?? px.reason) === (py.code ?? py.reason) && px.field === py.field; };

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] */
const named = (codes, strict = false) => (/** @type {unknown} */ answer, /** @type {string} */ field) => {
  if (!answer || typeof answer !== "object") return false;
  if (("field" in answer && answer.field === field) || ("argument" in answer && answer.argument === field)) return true;
  if ((codes[field] || []).some((/** @type {string} */ c) => ("code" in answer && answer.code === c)
    || ("reason" in answer && answer.reason === c) || ("error" in answer && answer.error === c))) return true;
  const code = "code" in answer ? answer.code : undefined, detail = "detail" in answer ? answer.detail : undefined;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([code, detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh
   owner; `arm` is the op's member of the ops map, written out, as `op` names it in the address */
/**
 * @param {string} op
 * @param {(ops: AiUseOpsMap) => unknown} arm
 * @param {{[k: string]: string}} [stamps]
 * @param {(() => Promise<World>) | null} [setup]
 * @param {((url: URL, fields: Fields, env: World, op: string) => unknown) | null} [invoke]
 * @param {((given: Fields, env: World) => Fields) | null} [adapt]
 */
const mk = (op, arm, stamps = {}, setup = null, invoke = null, adapt = null) => async (/** @type {Fields} */ given) => {
  const env = setup ? await setup() : await (standard());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (arm(aiUseOps(env.u, url, fields)));
};

test("R16 ai-use declares ailimitset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "ailimitset", declaration: DECLARED_OPS["ailimitset"], call: mk("ailimitset", (/** @type {AiUseOpsMap} */ ops) => ops.ailimitset(), {"by":"ann"}),
    refusedNaming: named({}, true), values: {"owner":"member:ann","scope":"ask","unit":"calls","period":"day","amount":5}, same: sameCode });
});

test("R16 ai-use declares exploreapprove: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "exploreapprove", declaration: DECLARED_OPS["exploreapprove"], call: mk("exploreapprove", (/** @type {AiUseOpsMap} */ ops) => ops.exploreapprove(), {"by":"ann"}),
    refusedNaming: named({}, true), values: {"owner":"member:ann","day":"2026-10-09"}, same: sameCode });
});
