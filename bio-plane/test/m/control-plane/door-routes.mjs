/* The door's shared drive for a session-only op routed through its owner's map (R26's pattern): every kind of caller, and
   `routesForSessions`, which finds each declared stamp set from the session and none taken from the caller, every machine
   credential refused before any store request, and the owner's refusal answered as given. Used by `t37-door.test.mjs`
   (R66, R67) and `t38-door.test.mjs` (R67's `obscuremarkwithdraw`). */
import assert from "node:assert/strict";
import { O, world, call, opCalls, aik, cred, FORGED, at, obj } from "./harness.mjs";
/** @import { JsonObject, Sendable, World, WorldOptions } from "./harness.mjs" */

/** A session caller: its name, its token, and the viewer and `by` the door stamps for it. @typedef {{name: string, token: string, viewer: string, by: string}} SessionCaller */
/** A machine caller: its name, its credential, and the query its ask carries. @typedef {{name: string, token: string | undefined, params?: {readonly [name: string]: string}}} MachineCaller */
/** Every kind of caller over one world: the two sessions, and the machine credentials (the four door tokens and an agent
 *  that may write every op). @typedef {{w: World, sessions: SessionCaller[], machines: MachineCaller[]}} Callers */
/** An op's own body, by op. @typedef {(op: string) => JsonObject} BodyOf */
/** Which ops refuse every machine credential (an op whose row admits a binding class answers false). @typedef {{refuseMachines?: (op: string) => boolean}} RouteOptions */

const { OPS, OP_STAMPS } = O;
/* store-request R7: the translation family's acts stamp `by` as the bare member id: the translation ops that declare `by` */
/** @type {string[]} */
export const TRANSLATION_ACTS = Object.keys(OPS).filter((op) => op.startsWith("translation") && (OP_STAMPS[op] || []).includes("by"));
/** A store's ok answer. @param {Sendable} result @param {number} [status] @returns {Response} */
export const ok = (result, status = 200) => new Response(JSON.stringify({ ok: true, result }), { status });
/** The stamps a session sets, read back from the inner request. @type {("viewer" | "by")[]} */
const SESSION_STAMPS = ["viewer", "by"];

/* Every kind of caller; only the two sessions reach a session-only op. */
/** @param {WorldOptions} [opts] @returns {Callers} */
export function callers(opts = {}) {
  const agent = aik();
  const w = world({ ...opts, creds: { [agent]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: Object.keys(OPS) }) } });
  return { w, sessions: [
    { name: "founder", token: w.S.founder, viewer: "admin", by: "admin" },
    { name: "ann", token: w.S.ann, viewer: "member:ann", by: "member:ann" },
  ], machines: [
    { name: "admin", token: w.env.ADMIN_TOKEN }, { name: "member", token: w.env.MEMBER_TOKEN },
    { name: "probe", token: w.env.PROBE_TOKEN, params: { store: "scratch" } }, { name: "daemon", token: w.env.DAEMON_TOKEN },
    { name: "agent", token: agent },
  ] };
}

/* A session-only op reaches the store's route of its own name, each declared stamp from the session, none the caller's. */
/** @param {readonly string[]} ops @param {BodyOf} bodyOf @param {RouteOptions} [options] @returns {Promise<void>} */
export async function routesForSessions(ops, bodyOf, { refuseMachines = () => true } = {}) {
  for (const op of ops) {
    const spec = OPS[op];
    assert.ok(spec, `${op} is declared (op-declarations)`);
    const { w, sessions, machines } = callers({ answer: (c) => (c.route === op ? ok({ ok: true, route: op }) : null) });
    const declared = OP_STAMPS[op] || [];
    for (const s of sessions) {
      w.env.calls.length = 0;
      const forged = Object.fromEntries(["viewer", "by", "author", "identity", "member"].map((k) => [k, FORGED]));
      const mutating = spec.mutating;
      const r = await call(w.env, { op, token: s.token, method: mutating ? "POST" : "GET", params: forged,
                                    body: mutating ? { ...forged, ...bodyOf(op), actorIdentity: FORGED } : undefined });
      assert.equal(r.status, 200, `${op}/${s.name}: ${r.text.slice(0, 200)}`);
      assert.deepEqual([at(r.json, "ok"), at(at(r.json, "result"), "route")], [true, op], `${op}/${s.name}`);
      const inner = opCalls(w.env).filter((c) => c.route === op);
      assert.equal(inner.length, 1, `${op}/${s.name}`);
      const first = inner[0];
      assert.ok(first, `${op}/${s.name}`);
      assert.equal(first.ns, "bio");
      for (const k of SESSION_STAMPS) {
        if (declared.includes(k)) {
          /* store-request R7: the translation family's acts, and `adminremovalsopen` and `expertisewithdraw` (member-roster's isAdministrator), ask `membership` of the bare member id, not the viewer form */
          const want = (k === "by" && (TRANSLATION_ACTS.includes(op) || op === "adminremovalsopen" || op === "expertisewithdraw")) || (k === "viewer" && op === "translations") ? String(s[k]).replace(/^member:/, "") : s[k];
          assert.equal(first.params[k], want, `${op}/${s.name}: ${k} is the session's own`);
        }
        else assert.equal(Object.hasOwn(first.params, k), false, `${op}/${s.name}: ${k} not declared, not passed`);
      }
      for (const k of ["author", "identity"])
        if (!declared.includes(k)) assert.equal(Object.hasOwn(first.params, k), false, `${op}/${s.name}: no caller ${k}`);
      if (mutating) {
        for (const [k, v] of Object.entries(bodyOf(op))) assert.deepEqual(at(first.body, k), v, `${op}: the body's own ${k} kept`);
        assert.equal(Object.hasOwn(obj(first.body), "actorIdentity"), false);
      }
    }
    /* every machine credential is refused before any store request (an op whose row admits a binding class says so) */
    for (const m of refuseMachines(op) ? machines : []) {
      w.env.calls.length = 0;
      const r = await call(w.env, { op, token: m.token, method: "POST", params: m.params ?? {}, body: bodyOf(op) });
      assert.notEqual(r.status, 200, `${op}/${m.name}: ${r.text.slice(0, 200)}`);
      assert.equal(at(r.json, "ok"), false);
      assert.deepEqual(opCalls(w.env).filter((c) => c.route === op), [], `${op}/${m.name}: no store request`);
    }
    /* a refusal is the owner's, answered as given */
    const refusing = callers({ answer: (c) => (c.route === op ? ok({ ok: false, reason: "OWNERS_OWN_REFUSAL", detail: "theirs" }) : null) });
    const r = await call(refusing.w.env, { op, token: refusing.w.S.ann, method: spec.mutating ? "POST" : "GET",
                                           body: spec.mutating ? bodyOf(op) : undefined });
    const result = at(r.json, "result");
    assert.deepEqual([at(result, "ok"), at(result, "reason"), at(result, "detail")], [false, "OWNERS_OWN_REFUSAL", "theirs"], op);
  }
}
