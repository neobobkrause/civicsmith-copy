/* case-carriage R23 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, caseCarriageOps } from "../../../src/case-carriage/index.mjs";
import { world, makePng, V } from "./fixture.mjs";
/** @import { OpFields } from "../../declared-ops.mjs" */
/** A test world. @typedef {ReturnType<typeof world>} World */
/** A world with its one photo and, when asked, the mark made on it. @typedef {World & {photoSha?: string, markId?: number | null | undefined}} Scene */
/** The ops `caseCarriageOps` answers, by name. @typedef {"obscuremark" | "photomarks" | "obscuremarkwithdraw"} CarriageOp */
const PHOTO = "INFO-2026-0020-photo";
const OLIVE = V("olive");
const AREA = { rect: [1, 1, 8, 8], kind: "person" };
/** An answer's members as these tests read them, each absent where it has none.
 *  @param {unknown} v @returns {{ok?: unknown, code?: unknown, reason?: unknown, error?: unknown, detail?: unknown}} */
const members = (v) => (v && typeof v === "object" ? v : {});
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => x && y && members(x).ok === members(y).ok && (members(x).code ?? members(x).reason) === (members(y).code ?? members(y).reason);
/* a group with one member and one photo of it; when asked, a mark olive has made on it */
/** @param {boolean} [marked] @returns {Promise<Scene>} */
const mkScene = async (marked = false) => {
  /** @type {Scene} */
  const w = world();
  w.member("olive");
  w.photoSha = w.photo(PHOTO, makePng(40, 30));
  if (marked) {
    const a = await w.cc.obscureMark({ captureSha: w.photoSha, areas: [AREA], by: OLIVE });
    assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
    w.markId = a.mark;
  }
  return w;
};
/** @param {OpFields} fields @param {Scene} env @returns {OpFields} */
const onPhoto = (fields, env) => {
  /* the fields as given, each of captureSha, capture and mark that is given set to the scene's, in place */
  /** @type {OpFields} */
  const out = { ...fields };
  if ("captureSha" in fields) out.captureSha = env.photoSha;
  if ("capture" in fields) out.capture = env.photoSha;
  if ("mark" in fields) out.mark = env.markId;
  return out;
};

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
/** @param {CarriageOp} op @param {{[stamp: string]: string}} [stamps] @param {(() => Promise<Scene>) | null} [setup]
 *  @param {((url: URL, fields: OpFields, env: Scene, op: CarriageOp) => Promise<unknown>) | null} [invoke]
 *  @param {((given: OpFields, env: Scene) => OpFields) | null} [adapt] @returns {(given: OpFields) => Promise<unknown>} */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : await (mkScene());
  const fields = adapt ? adapt(given, env) : given;
  /** @type {{[name: string]: string}} */
  const params = { op };
  const q = new URLSearchParams({ ...params, ...stamps, ...Object.fromEntries(Object.entries(fields).map(/** @returns {[string, string]} */ ([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (caseCarriageOps(env.cc, url, fields)[op]());
};

test("R23 case-carriage declares obscuremark: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "obscuremark", declaration: DECLARED_OPS["obscuremark"], call: mk("obscuremark", {"by":"member:olive"}, null, null, (fields, env) => (onPhoto(fields, env))),
    refusedNaming: named({"captureSha":["NO_SUCH_PHOTO"],"capture":["NO_SUCH_PHOTO"],"areas":["MARK_MALFORMED"]}, true), values: { areas: [AREA] }, same: sameCode });
});

test("R23 case-carriage declares obscuremarkwithdraw: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "obscuremarkwithdraw", declaration: DECLARED_OPS["obscuremarkwithdraw"], call: mk("obscuremarkwithdraw", {"by":"member:olive"}, async () => (mkScene(true)), null, (fields, env) => (onPhoto(fields, env))),
    refusedNaming: named({"captureSha":["NO_SUCH_PHOTO"],"capture":["NO_SUCH_PHOTO"],"mark":["NO_SUCH_MARK"],"reason":["WITHDRAW_NO_REASON"]}, true), values: {"reason":"the wrong face was marked"}, same: sameCode });
});
