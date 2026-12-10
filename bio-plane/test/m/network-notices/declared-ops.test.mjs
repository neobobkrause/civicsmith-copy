/* network-notices R31 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, networkNoticesOps } from "../../../src/network-notices/index.mjs";
import { seeded, prepare, sign, V, BASE } from "./fixture.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { Prepared, NoticesOps } from "../../../src/network-notices/index.mjs" */
/**
 * The fields of a call, by name, as the test gives them.
 * @typedef {{[field: string]: unknown}} Fields
 */
/** The world a call runs in: the common world, and for a post alice's prepared notice. @typedef {World & {prep?: Prepared}} Env */
/* test-support's `declaredOpHolds` (its R15) states `refusedNaming` and `same` as taking `unknown`, so these read each
   answer's fields from an unknown by `in`; the answers are this module's own op replies. */
/** @param {unknown} v @returns {[unknown, unknown]} the answer's `ok` and its code (else its reason) */
const verdict = (v) => (typeof v === "object" && v !== null
  ? ["ok" in v ? v.ok : undefined, ("code" in v ? v.code : undefined) ?? ("reason" in v ? v.reason : undefined)]
  : [undefined, undefined]);
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => { const vx = verdict(x), vy = verdict(y); return x && y && vx[0] === vy[0] && vx[1] === vy[1]; };
/* the group's common world, with the project and, for a post, alice's prepared and signed notice */
/** @param {boolean} [prepared] @returns {Promise<Env>} */
const mkWorld = async (prepared = false) => {
  /** @type {Env} */
  const w = seeded();
  if (prepared) { const p = await prepare(w); assert.equal(p.ok, true); w.prep = p; }
  return w;
};
/** @param {Fields} fields @param {Env} env @returns {Fields} */
const withProject = (fields, env) => ("project" in fields ? { ...fields, project: env.P } : fields);
/** @param {Fields} fields @param {Env} env @returns {Fields} */
const withPrepared = (fields, env) => {
  const prep = env.prep;
  assert.ok(prep);
  return { ...fields, ...("digest" in fields ? { digest: prep.digest } : {}), ...("signature" in fields ? { signature: sign(prep) } : {}) };
};

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] */
const named = (codes, strict = false) => (/** @type {unknown} */ answer, /** @type {string} */ field) => {
  if (!answer || typeof answer !== "object") return false;
  const named_ = "field" in answer ? answer.field : undefined, argument = "argument" in answer ? answer.argument : undefined;
  if (named_ === field || argument === field || (typeof named_ === "string" && named_.startsWith(field + "."))) return true;
  const code = "code" in answer ? answer.code : undefined, detail = "detail" in answer ? answer.detail : undefined;
  if ((codes[field] || []).some((c) => code === c || ("reason" in answer && answer.reason === c) || ("error" in answer && answer.error === c))) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([code, detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/**
 * @param {"noticeprepare" | "noticepost"} op
 * @param {{[k: string]: string}} [stamps]
 * @param {(() => Promise<Env>) | null} [setup]
 * @param {((url: URL, fields: Fields, env: Env, op: "noticeprepare" | "noticepost") => unknown) | null} [invoke]
 * @param {((given: Fields, env: Env) => Fields) | null} [adapt]
 */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (/** @type {Fields} */ given) => {
  const env = setup ? await setup() : await (mkWorld());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (networkNoticesOps(env.nn, url, fields)[op]());
};

test("R31 network-notices declares noticeprepare: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "noticeprepare", declaration: DECLARED_OPS["noticeprepare"], call: mk("noticeprepare", {"by":"member:alice","viewer":"member:alice"}, null, null, (fields, env) => (withProject(fields, env))),
    refusedNaming: named({"project":["REQUIRED_ARGUMENT_MISSING"],"wording":["NOTICE_WORDING_MALFORMED"],"since":["NOTICE_SINCE_MALFORMED"]}, true), values: { wording: BASE.wording, since: BASE.since }, same: sameCode });
});

test("R31 network-notices declares noticepost: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "noticepost", declaration: DECLARED_OPS["noticepost"], call: mk("noticepost", {"by":"member:alice","viewer":"member:alice"}, async () => (mkWorld(true)), null, (fields, env) => (withPrepared(fields, env))),
    refusedNaming: named({"digest":["NOTICE_STALE"],"signature":["NOTICE_SIGNATURE_REFUSED"],"acknowledged":["NOTICE_WARNING_NOT_ACKNOWLEDGED"]}, true), values: {"acknowledged":true}, same: sameCode });
});
