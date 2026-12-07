/* public-read R40 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, publicReadOps } from "../../../src/public-read/index.mjs";
import { world } from "./fixture.mjs";
/** @import { OpFields } from "../../declared-ops.mjs" */
/** A test world. @typedef {ReturnType<typeof world>} World */
/** The ops declared here, by name. @typedef {"verify" | "publishedcase"} ReadOp */
/** An answer's members as these tests read them, each absent where it has none.
 *  @param {unknown} v @returns {{ok?: unknown, code?: unknown, reason?: unknown, error?: unknown, detail?: unknown, published?: unknown, sha256?: unknown}} */
const members = (v) => (v && typeof v === "object" ? v : {});
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => x && y && members(x).ok === members(y).ok && (members(x).code ?? members(x).reason) === (members(y).code ?? members(y).reason)
  && members(x).published === members(y).published && members(x).sha256 === members(y).sha256;

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  const a = members(answer);
  if ((codes[field] || []).some((c) => a.code === c || a.reason === c || a.error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([a.code, a.detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {ReadOp} op @param {{[stamp: string]: string}} [stamps] @param {(() => Promise<World>) | null} [setup]
 *  @param {((url: URL, fields: OpFields, env: World, op: ReadOp) => Promise<unknown>) | null} [invoke]
 *  @param {((given: OpFields, env: World) => OpFields) | null} [adapt] @returns {(given: OpFields) => Promise<unknown>} */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : await (world());
  const fields = adapt ? adapt(given, env) : given;
  /** @type {{[name: string]: string}} */
  const params = { op };
  const q = new URLSearchParams({ ...params, ...stamps, ...Object.fromEntries(Object.entries(fields).map(/** @returns {[string, string]} */ ([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (publicReadOps(env.pr, url)[op]());
};

test("R40 public-read declares verify: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "verify", declaration: DECLARED_OPS["verify"], call: mk("verify", {}),
    refusedNaming: named({}, true), same: sameCode });
});

test("R40 public-read declares publishedcase (K5195): its requires alone raise no refusal naming a field, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "publishedcase", declaration: DECLARED_OPS["publishedcase"], call: mk("publishedcase", {}),
    refusedNaming: named({}, true), same: sameCode, outside: ["undeclared_field_publishedcase"] });
});
