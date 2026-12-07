/* docket R31 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, docketOps } from "../../../src/docket/index.mjs";
import { seeded, file, prepare, sign, filed, prepared, CASE, SUBJECT } from "./fixture.mjs";
/** @import { Docket, Prepared } from "../../../src/docket/index.mjs" */
/** @import { Seeded, Held } from "./fixture.mjs" */
/** The fields of a call, by name, as the test gives them. @typedef {{[field: string]: unknown}} Fields */
/** What a call runs over: the world, the docket and its capture, and what a setup prepared or filed in it.
 *  @typedef {{w: Seeded, docket: Docket, cap: Held, prep: Prepared | null, entryId: string | null}} Env */
/** The ops these tests ask of `docketOps`. @typedef {"docketfile" | "docketpressure" | "docketprepare" | "docketpost"} Op */
/* test-support's `declaredOpHolds` (its R15) states `refusedNaming` and `same` as taking `unknown`, so these read each
   answer's members from an unknown by `in`; the answers are this module's own op replies. */
/** @param {unknown} v @returns {{ok: unknown, code: unknown, reason: unknown}} the members `sameCode` reads */
const parts = (v) => (typeof v === "object" && v !== null
  ? { ok: "ok" in v ? v.ok : undefined, code: "code" in v ? v.code : undefined, reason: "reason" in v ? v.reason : undefined }
  : { ok: undefined, code: undefined, reason: undefined });
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => { const px = parts(x), py = parts(y);
  return x && y && px.ok === py.ok && (px.code ?? px.reason) === (py.code ?? py.reason); };
/** @param {Seeded} w @param {Prepared | null} [prep] @param {string | null} [entryId] @returns {Env} */
const envOf = (w, prep = null, entryId = null) => ({ w, docket: w.docket, cap: w.cap, prep, entryId });
/* a group: the budget project with its case published, bob a joined participant and alice the manager; when asked, a response bob filed and alice prepared for the public docket */
/** @param {boolean} [isPrepared] @returns {Env} */
const mkWorld = (isPrepared = false) => {
  const w = seeded();
  if (isPrepared) {
    const f = file(w);
    assert.equal(f.ok, true, JSON.stringify(f).slice(0, 300));
    const p = prepare(w, { kind: "response", entry: filed(f).entry, shelf: "listed" });
    assert.equal(p.ok, true, JSON.stringify(p).slice(0, 300));
    return envOf(w, prepared(p));
  }
  return envOf(w);
};
/** @param {Env} env @returns {Prepared} the prepared entry of a world made with one */
const prepOf = (env) => { assert.ok(env.prep !== null, "the world holds a prepared entry"); return env.prep; };
/** @param {Fields} fields @param {Env} env @returns {Fields} */
const withCapture = (fields, env) => ({ ...fields, ...("capture" in fields ? { capture: env.cap.sha } : {}) });
/** @param {Fields} fields @param {Env} env @returns {Fields} */
const withPrepared = (fields, env) => ({ ...fields, ...("digest" in fields ? { digest: prepOf(env).digest } : {}), ...("signature" in fields ? { signature: sign(prepOf(env)) } : {}) });

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] */
const named = (codes, strict = false) => (/** @type {unknown} */ answer, /** @type {string} */ field) => {
  if (!answer || typeof answer !== "object") return false;
  /** @param {string} c */
  const hit = (c) => ("code" in answer && answer.code === c) || ("reason" in answer && answer.reason === c)
    || ("error" in answer && answer.error === c);
  if ((codes[field] || []).some(hit)) return true;
  const code = "code" in answer ? answer.code : undefined, detail = "detail" in answer ? answer.detail : undefined;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([code, detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/**
 * @param {Op} op
 * @param {{[k: string]: string}} [stamps]
 * @param {(() => Promise<Env>) | null} [setup]
 * @param {((url: URL, fields: Fields, env: Env, op: Op) => unknown) | null} [invoke]
 * @param {((given: Fields, env: Env) => Fields) | null} [adapt]
 */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (/** @type {Fields} */ given) => {
  const env = setup ? await setup() : await (mkWorld());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (docketOps(env.docket, url, fields)[op]());
};

test("R31 docket declares docketfile: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "docketfile", declaration: DECLARED_OPS["docketfile"], call: mk("docketfile", {"author":"member:bob","viewer":"member:bob"}, null, null, (fields, env) => (withCapture(fields, env))),
    refusedNaming: named({"case":["NO_SUCH_CASE"],"edition":["DOCKET_NO_EDITION"],"from":["DOCKET_NOT_ATTRIBUTED"],"capture":["DOCKET_NO_CAPTURE"],"kind":["DOCKET_KIND_UNKNOWN"],"proposed":["DOCKET_NO_REASON"],"reason":["DOCKET_NO_REASON"],"takesBack":["NO_SUCH_DOCKET_ENTRY"]}, true), values: { case: CASE, edition: 1, kind: "response", from: { kind: "subject", entity: SUBJECT }, proposed: "both", reason: "The subject's reply to edition 1." }, same: sameCode });
});

test("R31 docket declares docketpost: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "docketpost", declaration: DECLARED_OPS["docketpost"], call: mk("docketpost", {"by":"member:alice","viewer":"member:alice"}, async () => (mkWorld(true)), null, (fields, env) => (withPrepared(fields, env))),
    refusedNaming: named({"digest":["DOCKET_STALE"],"signature":["DOCKET_SIGNATURE_REFUSED"],"acknowledged":["DOCKET_WARNING_NOT_ACKNOWLEDGED"]}, true), values: {"acknowledged":true}, same: sameCode });
});

/* K4557, K4208: the census ops this module owns that were not yet declared: the mark (a joined member's act) and the preparing of a
   public entry. The mark's world holds a record entry bob filed; the preparing's holds a second edition, so the `edition` kind
   (no reason, summary or candidate of its own) is the call that is accepted on its requires alone. */
test("R31 docket declares docketpressure: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  const setup = async () => { const w = seeded(); return envOf(w, null, filed(file(w)).entry); };
  await declaredOpHolds({ op: "docketpressure", declaration: DECLARED_OPS["docketpressure"],
    call: mk("docketpressure", { author: "member:bob", viewer: "member:bob" }, setup, null, (fields, env) => ({ ...fields, ...("entry" in fields ? { entry: env.entryId } : {}) })),
    refusedNaming: named({ entry: ["NO_SUCH_DOCKET_ENTRY"], pressure: ["DOCKET_PRESSURE_REFUSED"] }, true), values: { pressure: { kind: "legal" } }, same: sameCode });
});

test("R31 docket declares docketprepare: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  const setup = async () => { const env = mkWorld(); env.w.publish(env.w.P, CASE, 2, [{ id: env.w.F1, role: "load_bearing" }]); return env; };
  await declaredOpHolds({ op: "docketprepare", declaration: DECLARED_OPS["docketprepare"],
    call: mk("docketprepare", { by: "member:alice", viewer: "member:alice" }, setup),
    refusedNaming: named({ case: ["NO_SUCH_CASE"], kind: ["DOCKET_KIND_UNKNOWN"], edition: ["DOCKET_NO_EDITION"], entry: ["NO_SUCH_DOCKET_ENTRY"] }, true),
    values: { case: CASE, kind: "edition", shelf: "listed", edition: 2 }, same: sameCode });
});
