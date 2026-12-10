/* control-plane: the ops T22 layer 11 declares (K1037, K1019, K1108; op-declarations, affordances): escalation's
   `declinetoescalate` (J3's decline act) and `escalationstatus`; capture's `heldsetaside`, `heldrestore`, `heldcaptures`,
   `doorbelltally` and `gradenote`; monitoring's `addressfrequencyset`. Each is routed through the door's general path to
   its store route of the same name, with the stamps its act lists name (R17, R29), for every kind of caller its row
   admits, whatever the caller sent; `doorbelltally` is a member session's alone; `doorbellrefused` stays store-internal,
   never a public op (R2). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { O, world, call, opCalls, aik, cred, refused, FORGED, QUERY_STAMPS, BODY_STAMPS, at, obj } from "./harness.mjs";
/** @import { Json, Named, SendObject, World } from "./harness.mjs" */
/** @import { OpSpec } from "../../../src/op-declarations/index.mjs" */
/** A caller: its name, credential, query, the namespace it lands in, whether it is a session, and the stamps the door sets for it.
 *  @typedef {{name: string, token: string | undefined, params: Named, ns: string, session: boolean, viewer: string, by: string, author: string}} Caller */
/** An op's stamps, by name. @typedef {{readonly [stamp: string]: string}} Stamps */

const { OPS } = O;

/** @returns {{w: World, list: Caller[]}} */
function callers() {
  const agent = aik();
  const w = world({ creds: { [agent]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: Object.keys(OPS) }) } });
  /** @param {string} c @param {string | undefined} token @param {Named} [params] @returns {Caller} */
  const bind = (c, token, params = {}) => ({ name: c, token, params, ns: params.store ?? "bio", session: false,
    viewer: `class:${c}`, by: `class:${c}`, author: `class:${c}` });
  return { w, list: [
    /* admission R5 (K2166): the shared member binding is retired, so it is no caller here (its refusal is tested below) */
    bind("admin", w.env.ADMIN_TOKEN), bind("probe", w.env.PROBE_TOKEN, { store: "scratch" }),
    { name: "founder", token: w.S.founder, params: {}, ns: "bio", session: true, viewer: "admin", by: "admin", author: "member:admin" },
    { name: "ann", token: w.S.ann, params: {}, ns: "bio", session: true, viewer: "member:ann", by: "ann", author: "member:ann" },
    { name: "agent", token: agent, params: {}, ns: "bio", session: false, viewer: "member:ann", by: "class:ai", author: "class:ai/agent-ann" },
  ] };
}

/* Each op: its stamps, from the caller. The author is the action layer's (QUERY_AUTHOR_ACTIONS), the `by` capture's member
   acts' (CAPTURE_MEMBER_ACTIONS), the viewer every sight-gated op's. */
/** @param {Caller} c @returns {Stamps} */
const viewer = (c) => ({ viewer: c.viewer });
/** @type {{readonly [op: string]: (c: Caller) => Stamps}} */
const NEW = {
  declinetoescalate:   (c) => ({ author: c.author, viewer: c.viewer }),
  escalationstatus:    viewer,
  heldsetaside:        (c) => ({ by: c.by, viewer: c.viewer }),
  heldrestore:         (c) => ({ by: c.by, viewer: c.viewer }),
  heldcaptures:        viewer,
  doorbelltally:       viewer,
  gradenote:           viewer,
  addressfrequencyset: (c) => ({ author: c.author, viewer: c.viewer }),
};
/** @param {OpSpec} spec @param {Caller} c @returns {boolean} */
function admits(spec, c) {
  if (c.session) return true;
  if (c.name === "agent") return !Array.isArray(spec.machineClasses);
  const classes = spec.machineClasses ?? spec.classes;
  assert.ok(classes, "a gated op's classes");
  return classes.includes(c.name);
}
/** A member of a JSON value that may be missing, read as `?.` reads it (none of null or nothing).
 *  @param {Json | undefined} v @param {string} k @returns {Json | undefined} */
const atMaybe = (v, k) => (v === null || v === undefined ? undefined : at(v, k));
const STAMP_NAMES = [...new Set([...QUERY_STAMPS, "proposer", "principal", "owner", "member"])];

test("R2, R17, R29 (K1037, K1108): each new op is declared and routed through the general path to its store route, in the caller's namespace, with the caller's own parameters and body; its declared stamps are the server's value for every caller its row admits, the caller's forged ones deleted, and no stamp it does not declare is set", async () => {
  const { w, list } = callers();
  let checked = 0, reached = 0;
  for (const op of Object.keys(NEW)) assert.ok(Object.hasOwn(OPS, op), `${op} is declared`);
  const forgedQ = Object.fromEntries(STAMP_NAMES.map((k) => [k, FORGED]));
  const forgedB = Object.fromEntries([...STAMP_NAMES, ...BODY_STAMPS].map((k) => [k, FORGED]));
  for (const c of list) for (const [op, stamps] of Object.entries(NEW)) {
    const spec = OPS[op];
    assert.ok(spec, `${op} is declared`);
    if (!admits(spec, c)) continue;
    const want = stamps(c);
    /** @type {Array<[Named, SendObject]>} */
    const asks = [[c.params, { note: "kept" }], [{ ...c.params, ...forgedQ }, { note: "kept", ...forgedB }]];
    for (const [params, body] of asks) {
      w.env.calls.length = 0;
      const r = await call(w.env, { op, token: c.token, params: { ...params, capture: "C1" }, method: spec.mutating ? "POST" : "GET",
                                    body: spec.mutating ? body : undefined });
      const where = `${op} for ${c.name}${params === c.params ? "" : " (forged)"}`;
      assert.equal(r.status, 200, `${where}: ${r.text.slice(0, 200)}`);
      const inner = opCalls(w.env);
      assert.deepEqual(inner.map((x) => [x.route, x.ns]), [[op, c.ns]], where);
      const one = inner[0];
      assert.ok(one, where);
      assert.equal(one.params.capture, "C1", `${where}: the caller's own parameters reach the route`);
      if (spec.mutating) assert.equal(at(one.body, "note"), "kept", `${where}: the body reaches the route`);
      for (const k of STAMP_NAMES) {
        /** @type {string | null} */
        const got = one.params[k] ?? null;
        if (Object.hasOwn(want, k)) { assert.equal(got, want[k], `${where}: ?${k}`); checked++; }
        else if (QUERY_STAMPS.includes(k)) assert.notEqual(got, FORGED, `${where}: ?${k} carries the caller's value`);
        if (!Object.hasOwn(want, k) && params === c.params) assert.equal(got, null, `${where}: ?${k} is not this op's stamp`);
      }
      for (const k of BODY_STAMPS) assert.notEqual(atMaybe(one.body, k), FORGED, `${where}: #${k}`);
      reached++;
    }
  }
  /* 74 reached; the floor was 80 while the retired member binding (admission R5, K2166) was a caller */
  assert.ok(reached >= 74 && checked > 100, `${reached} ${checked}`);
});

test("R28 (capture R80; admission R8–R10): `doorbelltally` is a member session's alone — every bearer class CLASS_FORBIDDEN, the retired shared member binding MEMBER_TOKEN_RETIRED, and an agent credential AI_BEYOND_TASK_SCOPE, nothing forwarded; negative control: a session reads it", async () => {
  const wide = aik();
  const { env, S } = world({ creds: { [wide]: cred({ tokenId: "agent-wide", writes: Object.keys(OPS) }) } });
  /** @type {Array<[string | undefined, Named]>} */
  const bearers = [[env.ADMIN_TOKEN, {}], [env.PROBE_TOKEN, { store: "scratch" }], [env.DAEMON_TOKEN, {}]];
  for (const [token, params] of bearers) {
    env.calls.length = 0;
    refused(await call(env, { op: "doorbelltally", token, params }), 403, "CLASS_FORBIDDEN", "C-38.2");
    assert.equal(opCalls(env).length, 0);
  }
  /* admission R5 (K2166): the retired shared member binding gives no class at all */
  env.calls.length = 0;
  refused(await call(env, { op: "doorbelltally", token: env.MEMBER_TOKEN }), 401, "MEMBER_TOKEN_RETIRED", "C-38.11");
  assert.equal(opCalls(env).length, 0, "forwarded for the retired member binding");
  env.calls.length = 0;
  refused(await call(env, { op: "doorbelltally", token: wide }), 403, "AI_BEYOND_TASK_SCOPE", "C-29.6");
  assert.equal(opCalls(env).length, 0);
  for (const token of [S.ann, S.founder]) {
    env.calls.length = 0;
    assert.equal((await call(env, { op: "doorbelltally", token })).status, 200);
    assert.deepEqual(opCalls(env).map((c) => c.route), ["doorbelltally"]);
  }
});

test("R2 (K1037): `doorbellrefused` is store-internal — answered `unknown op` (C-69.1) for every caller, nothing forwarded; negative control: its sibling `doorbelltally` is an op", async () => {
  assert.equal(Object.hasOwn(OPS, "doorbellrefused"), false);
  const { env, S } = world();
  for (const token of [undefined, S.ann, S.founder, env.ADMIN_TOKEN, env.DAEMON_TOKEN]) {
    for (const method of ["GET", "POST"]) {
      env.calls.length = 0;
      const r = await call(env, { op: "doorbellrefused", token, method, body: method === "POST" ? { day: "2026-10-02" } : undefined });
      refused(r, 400, "UNKNOWN_OP", "C-69.1");
      assert.deepEqual([Object.keys(obj(r.json))[1], at(r.json, "error"), at(r.json, "op")], ["error", "unknown op", "doorbellrefused"]);
      assert.equal(env.calls.length, 0);
    }
    /* the path form too */
    env.calls.length = 0;
    refused(await call(env, { token, path: "/api/doorbellrefused" }), 400, "UNKNOWN_OP", "C-69.1");
  }
  assert.ok(Object.hasOwn(OPS, "doorbelltally"));
});

test("R23 (capture R79, R81; K1037): the held acts' refusals are answered at the status they state — C-118.8 403, C-118.9 400, the id count 400, an absent id 404, a named state 409 — and one stating none at the forward's own", async () => {
  for (const op of ["heldsetaside", "heldrestore"]) {
    /** @type {Array<[SendObject, number]>} */
    const answers = [[{ ok: false, reason: "MACHINE_CANNOT_SET_ASIDE", status: 403 }, 403],
                                    [{ ok: false, reason: "SET_ASIDE_NO_REASON", status: 400 }, 400],
                                    [{ ok: false, reason: "TOO_MANY_IDS", status: 400 }, 400],
                                    [{ ok: false, reason: "NO_SUCH_DOCUMENT", ids: ["X"], status: 404 }, 404],
                                    [{ ok: false, reason: "ALREADY_SET_ASIDE", ids: ["X"], status: 409 }, 409],
                                    [{ ok: false, reason: "UNSTATED" }, 200], [{ ok: true, act: "set_aside" }, 200]];
    for (const [result, status] of answers) {
      const w = world({ answer: (c) => (c.route === op ? new Response(JSON.stringify({ ok: true, result })) : null) });
      const r = await call(w.env, { op, token: w.S.ann, method: "POST", body: { ids: ["X"], reason: "r" } });
      assert.equal(r.status, status, `${op} ${result.reason ?? "ok"}`);
      assert.deepEqual([at(r.json, "ok"), at(at(r.json, "result"), "reason"), at(r.json, "store"), at(r.json, "tokenClass")], [true, result.reason, "bio", "member"]);
    }
  }
});
