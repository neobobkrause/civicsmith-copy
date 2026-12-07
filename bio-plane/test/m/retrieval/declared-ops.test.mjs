/* retrieval R91 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, retrievalRoutes } from "../../../src/retrieval/index.mjs";
import { world, V } from "./fixture.mjs";
/** @import { OpFields, OpDeclaration } from "../../declared-ops.mjs" */
/** The ops these tests hold, each written out. @typedef {"findin" | "select" | "selectionrelease" | "frontier" | "search" | "list"} Op */
/** The members of an op's answer a refusal is read by, each absent where the answer has none.
 *  @typedef {{ok: unknown, code: unknown, reason: unknown, error: unknown, detail: unknown, field: unknown, argument: unknown}} Said */
/** An op's answer read off its own reply. @param {unknown} a @returns {Said} */
const said = (a) => (typeof a === "object" && a !== null
  ? { ok: "ok" in a ? a.ok : undefined, code: "code" in a ? a.code : undefined, reason: "reason" in a ? a.reason : undefined,
      error: "error" in a ? a.error : undefined, detail: "detail" in a ? a.detail : undefined,
      field: "field" in a ? a.field : undefined, argument: "argument" in a ? a.argument : undefined }
  : { ok: undefined, code: undefined, reason: undefined, error: undefined, detail: undefined, field: undefined, argument: undefined });
/** @param {unknown} x @param {unknown} y @returns {unknown} */
const sameCode = (x, y) => x && y && said(x).ok === said(y).ok && (said(x).code ?? said(x).reason) === (said(y).code ?? said(y).reason);

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {Readonly<{[field: string]: readonly string[]}>} codes @param {boolean} [strict]
 *  @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  const a = said(answer);
  if (a.field === field || a.argument === field) return true;
  if ((codes[field] || []).some((c) => a.code === c || a.reason === c || a.error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([a.code, a.detail].map(words).join(" "));
};
/** One op's declaration as `declaredOpHolds` reads it: its fields' accepts and requires, copied; a missing one reads as
 *  none, and `declaredOpHolds` refuses it. @param {Op} op @returns {OpDeclaration | null} */
const declared = (op) => {
  const d = DECLARED_OPS[op];
  if (d === undefined) return null;
  /** @type {OpDeclaration} */
  const declaration = { fields: { accepts: [...d.fields.accepts], requires: [...d.fields.requires] } };
  return declaration;
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** A world as the fixture makes it. @typedef {import("./fixture.mjs").World} World */
/** @param {Op} op @param {Readonly<{[stamp: string]: string}>} [stamps] @param {(() => World | Promise<World>) | null} [setup]
 *  @param {((url: URL, fields: OpFields, env: World, op: Op) => unknown) | null} [invoke]
 *  @param {((given: OpFields, env: World) => OpFields) | null} [adapt] @returns {(given: OpFields) => Promise<unknown>} */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : await (world());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (retrievalRoutes(env.retrieval, url, fields)[op]());
};

test("R91 retrieval declares findin: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "findin", declaration: declared("findin"), call: mk("findin", {"viewer":"member:vera","owner":"member:vera"}),
    refusedNaming: named({"scope":["NO_SCOPE"],"kinds":["NO_KINDS"]}, true), values: { scope: { ids: ["INFO-A"] }, kinds: ["money"] }, same: sameCode });
});

test("R91 retrieval declares select: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "select", declaration: declared("select"), call: mk("select", {"viewer":"member:vera","owner":"member:vera"}),
    refusedNaming: named({}, true), same: sameCode });
});

test("R91 retrieval declares selectionrelease: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "selectionrelease", declaration: declared("selectionrelease"), call: mk("selectionrelease", {"owner":"member:vera"}),
    refusedNaming: named({}, true), same: sameCode });
});

test("R91 retrieval declares frontier: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "frontier", declaration: declared("frontier"), call: mk("frontier", {"viewer":"member:vera"}),
    refusedNaming: named({}, true), same: sameCode });
});

test("R91 retrieval declares search: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "search", declaration: declared("search"), call: mk("search", {"viewer":"member:vera"}),
    refusedNaming: named({}, true), same: sameCode });
});

test("R91 retrieval declares list: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "list", declaration: declared("list"), call: mk("list", {"viewer":"member:vera"}),
    refusedNaming: named({}, true), same: sameCode });
});
