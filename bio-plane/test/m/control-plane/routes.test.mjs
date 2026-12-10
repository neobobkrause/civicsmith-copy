/* control-plane: N345's routes (T15, layer 11) — contradiction's twelve ops, entities' `resolutiondefect` and the viewer on
   `entity` and `entitybyalias`, case-authoring's `publishtensions` and conformance's `comparisonfacts`. Each op is driven
   through `makeFetch(hooks)` for every kind of caller, with every stamp forged in the query and the body: it reaches the
   store's route of its name (R2), its declared stamps are the server's value from the credential (R17, R29), and each has
   a negative control. R27's two tables classify the reads that carry an id. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { O, world, call, opCalls, hex64, aik, cred, member, refused, FORGED, QUERY_STAMPS, BODY_STAMPS, at } from "./harness.mjs";
/** @import { Json, Named, SendObject, World } from "./harness.mjs" */
/**
 * A caller: its name, credential, query and the namespace it lands in, and what each stamp reads for it.
 * @typedef {{name: string, token: string | undefined, params: Named, ns: string, viewer: string, identity: string, member: string, author: string, machine: string, principal: string}} Caller
 */
/** An op's stamps for a caller: `q` in the inner query, `b` in the inner body. @typedef {{q: Named, b?: Named}} Stamps */
/** An op's spec, as the test states it. @typedef {{classes: string[], mutating: boolean}} Spec */
/** An op's spec and its stamps as a function of the caller. @typedef {[Spec, (c: Caller) => Stamps]} Route */
const D = await import("../../../src/store-door/dispatch.mjs");

const { OPS, SESSION_OPS, NEEDS } = O;

/* The callers, and what each stamp reads for each of them. */
/** @returns {{w: World, agent: string, list: Caller[]}} */
function callers() {
  const agent = aik();
  const w = world({ creds: { [agent]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: Object.keys(OPS) }) } });
  /** @param {string} c @param {string | undefined} token @param {Named} [params] @returns {Caller} */
  const bind = (c, token, params = {}) => ({ name: c, token, params, ns: params.store ?? "bio",
    viewer: `class:${c}`, identity: `class:${c}`, member: `class:${c}`, author: `token:${c}`, machine: `class:${c}`, principal: `class:${c}` });
  return { w, agent, list: [
    /* admission R5 (K2166): the shared member binding is retired, so it is no caller here (its refusal is tested in R28's arm) */
    bind("admin", w.env.ADMIN_TOKEN), bind("probe", w.env.PROBE_TOKEN, { store: "scratch" }),
    { name: "founder", token: w.S.founder, params: {}, ns: "bio", viewer: "admin", identity: "member:admin", member: "admin",
      author: "admin", machine: "admin", principal: "member:admin" },
    { name: "ann", token: w.S.ann, params: {}, ns: "bio", viewer: "member:ann", identity: "member:ann", member: "ann",
      author: "ann", machine: "ann", principal: "member:ann" },
    { name: "agent", token: agent, params: {}, ns: "bio", viewer: "member:ann", identity: "class:ai/agent-ann", member: "class:ai",
      author: "token:ai", machine: "class:ai/agent-ann", principal: "member:ann/agent-ann" },
  ] };
}

/* Each op: its spec, and its stamps as a function of the caller — `q` in the inner query, `b` in the inner body. */
/** @type {Spec} */
const READ = { classes: ["admin", "member", "probe"], mutating: false };
/** @type {Spec} */
const ACT = { classes: ["admin", "member", "probe"], mutating: true };
/** @param {Caller} c @returns {Stamps} */
const viewerOnly = (c) => ({ q: { viewer: c.viewer } });
/** A contradiction act's route. @param {string} op @returns {[string, Route]} */
const contradictionAct = (op) => [op, [ACT, (c) => ({ q: { viewer: c.viewer, author: c.identity } })]];
/** @type {{readonly [op: string]: Route}} */
const ROUTES = {
  contradictioncandidates: [READ, viewerOnly], contradictiontensions: [READ, viewerOnly], contradictionfacts: [READ, viewerOnly],
  contradictionnotices: [READ, viewerOnly], contradictionresponses: [READ, viewerOnly],
  ...Object.fromEntries([...O.CONTRADICTION_ACTIONS].map(contradictionAct)),
  contradictionrecommend: [ACT, (c) => ({ q: { viewer: c.viewer, proposedBy: c.machine, principal: c.principal } })],
  resolutiondefect: [ACT, (c) => ({ q: {}, b: { by: c.member } })],
  entity: [READ, viewerOnly], entitybyalias: [READ, viewerOnly],
  publishtensions: [READ, (c) => ({ q: { viewer: c.viewer, author: c.author } })],
  comparisonfacts: [READ, viewerOnly],
};
/* Every name a stamp could carry, so a stamp the op does not declare is seen to be absent when the caller sends none; of
   these, R17's own (QUERY_STAMPS) are deleted when a caller sends one, and the others reach only routes that do not read
   them (each is set wherever a route reads it). */
const STAMP_NAMES = [...new Set([...QUERY_STAMPS, "proposedBy", "principal", "owner", "member", "mintedBy", "proposer"])];
/* A stand-in store handed to store-door's `dispatch`, which states the store it serves (its routes and membership), though only
   one route and the membership's two reads are asked here: left unstated (ARCH, "A conversion leaves unstated what a provider
   cannot yet take"); it waits on store-door. */
/** @param v */
const unstated = (v) => v;
/** A member of a JSON value that may be missing, read as `?.` reads it (none of null or nothing).
 *  @param {Json | undefined} v @param {string} k @returns {Json | undefined} */
const atMaybe = (v, k) => (v === null || v === undefined ? undefined : at(v, k));

test("R2 (op-declarations R6): each of N345's fifteen ops (and entity, entitybyalias) has its spec, and is forwarded to the store's route of its name in the namespace the caller lands in", async () => {
  assert.equal(Object.keys(ROUTES).length, 17);
  for (const [op, [spec]] of Object.entries(ROUTES)) assert.deepEqual(OPS[op], spec, op);
  const { w, list } = callers();
  for (const c of list) for (const op of Object.keys(ROUTES)) {
    w.env.calls.length = 0;
    const r = await call(w.env, { op, token: c.token, params: { ...c.params, candidate: "CAND-1" }, method: "POST", body: { note: "kept" } });
    assert.equal(r.status, 200, `${op}/${c.name}: ${r.text.slice(0, 200)}`);
    const inner = opCalls(w.env);
    assert.deepEqual(inner.map((x) => [x.route, x.ns]), [[op, c.ns]], `${op}/${c.name}`);
    const one = inner[0];
    assert.ok(one, `${op}/${c.name}`);
    assert.equal(one.params.candidate, "CAND-1", `${op}: the caller's own parameters reach the route`);
    assert.equal(at(one.body, "note"), "kept", `${op}: the caller's own body reaches the route`);
    assert.deepEqual([at(r.json, "store"), at(r.json, "tokenClass")], [c.ns, c.name === "agent" ? "ai" : ["founder", "ann"].includes(c.name) ? (c.name === "founder" ? "admin" : "member") : c.name]);
  }
});

test("R17, R29: each op's declared stamps are the server's value from the credential, for every kind of caller, whatever the caller sent in the query or the body; a stamp the op does not declare is not set", async () => {
  const { w, list } = callers();
  const forgedQ = Object.fromEntries(STAMP_NAMES.map((k) => [k, FORGED]));
  const forgedB = Object.fromEntries([...STAMP_NAMES, ...BODY_STAMPS].map((k) => [k, FORGED]));
  for (const c of list) for (const [op, [, stamps]] of Object.entries(ROUTES)) {
    const want = stamps(c);
    /** @type {Array<[Named, SendObject]>} */
    const asks = [[c.params, {}], [{ ...c.params, ...forgedQ }, forgedB]];
    for (const [params, body] of asks) {
      w.env.calls.length = 0;
      await call(w.env, { op, token: c.token, params, method: "POST", body });
      const [inner] = opCalls(w.env);
      const where = `${op} for ${c.name}${params === c.params ? "" : " (forged)"}`;
      assert.ok(inner, `${where}: the store is asked`);
      for (const k of STAMP_NAMES) {
        /** @type {string | null} */
        const got = inner.params[k] ?? null;
        if (Object.hasOwn(want.q, k)) assert.equal(got, want.q[k], `${where}: ?${k}`);
        else if (QUERY_STAMPS.includes(k)) assert.notEqual(got, FORGED, `${where}: ?${k} carries the caller's value`);
        if (!Object.hasOwn(want.q, k) && params === c.params) assert.equal(got, null, `${where}: ?${k} is not this op's stamp`);
      }
      for (const [k, v] of Object.entries(want.b ?? {})) assert.equal(at(inner.body, k), v, `${where}: #${k}`);
      for (const k of BODY_STAMPS) assert.notEqual(atMaybe(inner.body, k), FORGED, `${where}: #${k}`);
    }
  }
});

test("R17: resolutiondefect's `by` is stamped into an empty POST body too, and a GET carries none (the module's own refusal then answers)", async () => {
  const { w } = callers();
  for (const [token, by] of [[w.S.ann, "ann"], [w.env.ADMIN_TOKEN, "class:admin"]]) {
    w.env.calls.length = 0;
    await call(w.env, { op: "resolutiondefect", token, method: "POST" });
    assert.deepEqual(opCalls(w.env)[0]?.body, { by });
  }
  /* negative control: a GET sends no body, so nothing is stamped into one */
  w.env.calls.length = 0;
  await call(w.env, { op: "resolutiondefect", token: w.S.ann, method: "GET", params: { by: FORGED } });
  const [g] = opCalls(w.env);
  assert.deepEqual([g?.body, g?.params.by], [null, undefined]);
});

test("R28 (admission R8–R11): the acts are in both session sets with `contribute`, the reads need nothing (six by a null row, K516); negative controls — the daemon class is refused CLASS_FORBIDDEN, the retired shared member binding MEMBER_TOKEN_RETIRED, a session without contribute NOT_CAPABLE, an agent credential not declaring the write AI_BEYOND_TASK_SCOPE, and nothing is forwarded", async () => {
  const bare = hex64(), narrow = aik();
  const { env, S } = world({ sessions: { [bare]: member("bea", []) },
                             creds: { [narrow]: cred({ tokenId: "agent-narrow", writes: ["cite"] }) } });
  for (const [op, [spec]] of Object.entries(ROUTES)) {
    if (spec.mutating) {
      assert.deepEqual([SESSION_OPS.member.has(op), SESSION_OPS.admin.has(op), NEEDS[op]], [true, true, "contribute"], op);
    } else if (["entity", "entitybyalias", "comparisonfacts"].includes(op)) assert.equal(Object.hasOwn(NEEDS, op), false, op);
    /* K516: the contradiction reads and the ceremony's read carry a null row, named in affordances' NON_ACTS */
    else assert.deepEqual([Object.hasOwn(NEEDS, op), NEEDS[op]], [true, null], op);
    /** @type {Array<[string | undefined, string, string, number]>} */
    const refusals = [[env.DAEMON_TOKEN, "CLASS_FORBIDDEN", "C-38.2", 403]];
    if (spec.mutating) refusals.push([bare, "NOT_CAPABLE", "C-38.5", 403], [narrow, "AI_BEYOND_TASK_SCOPE", "C-29.6", 403]);
    for (const [token, code, check, status] of refusals) {
      env.calls.length = 0;
      refused(await call(env, { op, token, method: "POST", body: {} }), status, code, check);
      assert.equal(opCalls(env).length, 0, `${op}: forwarded after ${code}`);
    }
    /* admission R5 (K2166): the retired shared member binding gives no class, so it is refused by name, nothing forwarded */
    env.calls.length = 0;
    refused(await call(env, { op, token: env.MEMBER_TOKEN, method: "POST", body: {} }), 401, "MEMBER_TOKEN_RETIRED", "C-38.11");
    assert.equal(opCalls(env).length, 0, `${op}: forwarded for the retired member binding`);
    /* the same caller shapes admitted: a session holding contribute, a binding class the row admits (the admin binding, in
       the retired member binding's place), a read by the narrow agent */
    for (const token of [S.ann, env.ADMIN_TOKEN, ...(spec.mutating ? [] : [narrow, bare])]) {
      env.calls.length = 0;
      const r = await call(env, { op, token, method: "POST", body: {} });
      assert.equal(r.status, 200, `${op}: ${r.text.slice(0, 160)}`);
      assert.equal(opCalls(env).length, 1);
    }
  }
});

test("R27: N345's id-carrying reads are classified — notices, responses, candidates and publishtensions name a project (the door answers existence first), facts, tensions and comparisonfacts name none, with the reason", async () => {
  const { PROJECT_NAMING_READS: NAMES, PROJECT_NAMING_READS_NOT: NOT } = D;
  assert.deepEqual([NAMES.contradictionnotices, NAMES.contradictionresponses, NAMES.contradictioncandidates, NAMES.publishtensions],
                   [["project"], ["project"], ["project", "bundle"], ["project"]]);
  for (const op of ["contradictionfacts", "contradictiontensions", "comparisonfacts"]) {
    assert.equal(typeof NOT[op], "string", op);
    assert.equal(Object.hasOwn(NAMES, op), false, op);
  }
  /* through the door: a viewer seeing a discoverable project only at EXISTENCE is answered C-70.1 before the route runs */
  const P = "PROJ-seen";
  /** @type {Array<[string, string]>} */
  const asked = [["contradictionnotices", "project"], ["contradictionresponses", "project"], ["contradictioncandidates", "project"],
                 ["contradictioncandidates", "bundle"], ["publishtensions", "project"]];
  for (const [op, p] of asked) {
    /** @type {string[]} */
    const ran = [];
    const store = { routes: () => ({ [op]: () => { ran.push(op); return { answered: op }; } }),
                    membership: () => ({ visibilityOf: (/** @type {string} */ id) => (id === P ? "discoverable" : "hidden"),
                                         existenceAct: (/** @type {string} */ id) => (id === P ? { ok: false, reason: "PROJECT_SEEN_NOT_A_PARTICIPANT", project: id } : null) }) };
    const r = await (await D.dispatch(new Request(`http://do/${op}?viewer=member:ann&${p}=${P}`), unstated(store))).json();
    assert.deepEqual([r.result.reason, ran], ["PROJECT_SEEN_NOT_A_PARTICIPANT", []], `${op}.${p}`);
    /* negative control: a project the viewer is not shown at existence falls through to the route */
    const r2 = await (await D.dispatch(new Request(`http://do/${op}?viewer=member:ann&${p}=PROJ-other`), unstated(store))).json();
    assert.deepEqual([r2.result, ran], [{ answered: op }, [op]], `${op}.${p} other`);
  }
});
