/* events R55 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, eventsOps } from "../../../src/events/index.mjs";
import { world, MEMBER } from "./fixture.mjs";
/** @import { OpFields, OpDeclaration } from "../../declared-ops.mjs" */
/** @import { CreateAnswer, DeclaredOp, Events, EventsOps } from "../../../src/events/index.mjs" */
/** The ops this file holds to their declarations. @typedef {"createevent" | "addparticipant" | "recorddatedfact" | "relate"} Op */
/** @typedef {{ok?: unknown, code?: unknown, reason?: unknown, error?: unknown, detail?: unknown}} Read the members of an answer this file reads */
/** @param {unknown} o @param {keyof Read} k @returns {unknown} the member `k` of `o`; absent when `o` is no object or holds none */
const get = (o, k) => {
  if (typeof o !== "object" || o === null) return undefined;
  /** @type {Read} */
  const r = { ok: "ok" in o ? o.ok : undefined, code: "code" in o ? o.code : undefined, reason: "reason" in o ? o.reason : undefined,
              error: "error" in o ? o.error : undefined, detail: "detail" in o ? o.detail : undefined };
  return r[k];
};
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => x && y && get(x, "ok") === get(y, "ok") && (get(x, "code") ?? get(x, "reason")) === (get(y, "code") ?? get(y, "reason"));
/** @param {DeclaredOp} d one declared op @returns {OpDeclaration} its fields, as the holder reads them */
const declared = (d) => ({ fields: { accepts: [...d.fields.accepts], requires: [...d.fields.requires] } });
/* the door's names for the acts the screens send under other names */
/** @param {Op} op @returns {keyof EventsOps} */
const arm = (op) => {
  /** @type {{createevent: keyof EventsOps, addparticipant: keyof EventsOps, recorddatedfact: keyof EventsOps, relate: keyof EventsOps}} */
  const arms = { createevent: "eventcreate", addparticipant: "participantadd", recorddatedfact: "datedfact", relate: "eventrelate" };
  return arms[op];
};
/* a capture, a registered subject and two events of it (the second dated) */
/** @param {CreateAnswer} r an event made here @returns {string} its id */
const idOf = (r) => { assert.ok("ok" in r && r.ok, JSON.stringify(r)); return r.event_id; };
const mkWorld = async () => {
  const w = world();
  return Object.assign(w, { s: w.capture("ops"), p: w.entity("Ola"), e1: idOf(w.event({})), e2: idOf(w.event({ value: "2026-02-05" })) });
};
/** A world with the real capture, subject and events the calls name. @typedef {{ev: Events, s: string, p: string, e1: string, e2: string}} Env */
/* the real capture, subject and events stand for the ones the call names */
/** @param {OpFields} fields @param {Env} env @returns {OpFields} */
const real = (fields, env) => {
  /** @type {OpFields} */
  const out = { ...fields };
  if ("captureSha" in fields) out.captureSha = env.s;
  if ("entityId" in fields) out.entityId = env.p;
  if ("eventId" in fields) out.eventId = env.e1;
  if ("from" in fields) out.from = env.e1;
  if ("to" in fields) out.to = env.e2;
  return out;
};

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{readonly [field: string]: string[]}} codes @param {boolean} [strict] */
const named = (codes, strict = false) => /** @param {unknown} answer @param {string} field */ (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  if ((codes[field] || []).some((c) => get(answer, "code") === c || get(answer, "reason") === c || get(answer, "error") === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([get(answer, "code"), get(answer, "detail")].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/**
 * @param {Op} op
 * @param {{by?: string}} [stamps]
 * @param {(() => Promise<Env>) | null} [setup]
 * @param {((url: URL, fields: OpFields, env: Env, op: Op) => unknown) | null} [invoke]
 * @param {((given: OpFields, env: Env) => OpFields) | null} [adapt]
 */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => /** @param {OpFields} given */ async (given) => {
  const env = setup ? await setup() : await (mkWorld());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams();
  q.set("op", op);
  if (stamps.by !== undefined) q.set("by", stamps.by);
  for (const [k, v] of Object.entries(fields)) q.set(k, typeof v === "string" ? v : JSON.stringify(v));
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (eventsOps(env.ev, url, fields)[arm(op)]());
};

test("R55 events declares recorddatedfact: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "recorddatedfact", declaration: declared(DECLARED_OPS.recorddatedfact), call: mk("recorddatedfact", {"by":"member:alice"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"captureSha":["NO_SHA"],"extent":["NO_EXTENT"],"kind":["UNKNOWN_DATED_KIND"],"value":["BAD_DATE"],"method":["NO_METHOD"]}, true), values: {"extent":{"kind":"document"},"kind":"meeting","value":"2026-02-02","method":"read by a member"}, same: sameCode });
});

test("R55 events declares createevent: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "createevent", declaration: declared(DECLARED_OPS.createevent), call: mk("createevent", {"by":"member:alice"}),
    refusedNaming: named({"kind":["UNKNOWN_EVENT_KIND"],"attestations":["NO_ATTESTATION"]}, true), values: {"kind":"meeting","attestations":[{"testimony":"The clerk told me the board met that day."}]}, same: sameCode });
});

test("R55 events declares addparticipant: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "addparticipant", declaration: declared(DECLARED_OPS.addparticipant), call: mk("addparticipant", {"by":"member:alice"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"eventId":["NO_SUCH_EVENT"],"entityId":["NO_ENTITY"],"role":["UNKNOWN_ROLE"],"attestation":["NO_ATTESTATION"]}, true), values: {"role":"present","attestation":{"testimony":"The clerk told me she attended."}}, same: sameCode });
});

test("R55 events declares relate: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "relate", declaration: declared(DECLARED_OPS.relate), call: mk("relate", {"by":"member:alice"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"from":["NO_ENDS"],"to":["NO_ENDS"],"kind":["UNKNOWN_RELATION"],"attestation":["NO_ATTESTATION"]}, true), values: {"kind":"within","attestation":{"testimony":"The minutes place the one inside the other."}}, same: sameCode });
});
