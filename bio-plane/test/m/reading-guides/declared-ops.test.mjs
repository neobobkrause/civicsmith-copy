/* reading-guides R16 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, readingGuidesOps } from "../../../src/reading-guides/index.mjs";
import { world, ANN } from "./fixture.mjs";


/** @import { OpFields } from "../../declared-ops.mjs" */
/** @import { World } from "./fixture.mjs" */

/* An answer's `code`, `reason`, `error` and `detail`, as the default reads them (none where the answer carries none). */
/** @param {unknown} a */
const codeOf = (a) => (a !== null && typeof a === "object" && "code" in a ? a.code : undefined);
/** @param {unknown} a */
const reasonOf = (a) => (a !== null && typeof a === "object" && "reason" in a ? a.reason : undefined);
/** @param {unknown} a */
const errorOf = (a) => (a !== null && typeof a === "object" && "error" in a ? a.error : undefined);
/** @param {unknown} a */
const detailOf = (a) => (a !== null && typeof a === "object" && "detail" in a ? a.detail : undefined);

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{readonly [field: string]: readonly string[]}} codes @param {boolean} [strict]
 *  @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  if ((codes[field] || []).some((c) => codeOf(answer) === c || reasonOf(answer) === c || errorOf(answer) === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([codeOf(answer), detailOf(answer)].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {"procedureguides"} op @param {{[field: string]: string}} [stamps]
 *  @param {(() => World | Promise<World>) | null} [setup]
 *  @param {((url: URL, fields: OpFields, env: World, op: string) => unknown) | null} [invoke]
 *  @param {((given: OpFields, env: World) => OpFields) | null} [adapt]
 *  @returns {(given: OpFields) => Promise<unknown>} */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : await (world());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (readingGuidesOps(env.g, url, fields)[op]());
};

test("R16 reading-guides declares procedureguides: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "procedureguides", declaration: DECLARED_OPS["procedureguides"], call: mk("procedureguides", {"viewer":"member:ann"}),
    refusedNaming: named({}) });
});
