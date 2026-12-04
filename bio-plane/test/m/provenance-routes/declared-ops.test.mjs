/* provenance-routes R14 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, provenanceRouteOps } from "../../../src/provenance-routes/ops.mjs";
import { world, V } from "./fixture.mjs";
/** @import { ProvenanceRoutes } from '../../../src/provenance-routes/index.mjs' */
/** @import { RouteOps } from '../../../src/provenance-routes/ops.mjs' */
/**
 * The fields of a call, by name, as the test gives them.
 * @typedef {{[field: string]: unknown}} Fields
 */
/** What `.code` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const codeOf = (a) => "code" in a ? a.code : undefined;
/** What `.reason` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const reasonOf = (a) => "reason" in a ? a.reason : undefined;
/** What `.error` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const errorOf = (a) => "error" in a ? a.error : undefined;
/** What `.detail` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const detailOf = (a) => "detail" in a ? a.detail : undefined;
/** What the call reads of a world: this module's instance. @typedef {{routes: ProvenanceRoutes}} Env */


/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] */
const named = (codes, strict = false) => (/** @type {unknown} */ answer, /** @type {string} */ field) => {
  if (!answer || typeof answer !== "object") return false;
  if ((codes[field] || []).some((/** @type {string} */ c) => codeOf(answer) === c || reasonOf(answer) === c || errorOf(answer) === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([codeOf(answer), detailOf(answer)].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/**
 * @param {keyof RouteOps} op
 * @param {{[k: string]: string}} [stamps]
 * @param {(() => Promise<Env>) | null} [setup]
 * @param {((url: URL, fields: Fields, env: Env, op: keyof RouteOps) => unknown) | null} [invoke]
 * @param {((given: Fields, env: Env) => Fields) | null} [adapt]
 */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (/** @type {Fields} */ given) => {
  const env = setup ? await setup() : await (world());
  const fields = adapt ? adapt(given, env) : given;
  /* the stamps and the fields carry disjoint keys (the stamps are viewer/author, never a declared or probed field),
     so the query is built from their pairs in order, the arms reading each by name through `url`. */
  const q = new URLSearchParams([["op", String(op)], ...Object.entries(stamps),
    ...Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])]);
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (provenanceRouteOps(env.routes, url, fields)[op]());
};

test("R14 provenance-routes declares provenanceroute: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "provenanceroute", declaration: DECLARED_OPS["provenanceroute"], call: mk("provenanceroute", {"viewer":"member:ruth","author":"member:ruth"}),
    refusedNaming: named({"bundleId":["ROUTE_MARK_NO_BUNDLE"]}) });
});

test("R14 provenance-routes declares provenanceroutes: it requires nothing, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "provenanceroutes", declaration: DECLARED_OPS["provenanceroutes"], call: mk("provenanceroutes", {"viewer":"member:ruth"}),
    refusedNaming: named({}) });
});
