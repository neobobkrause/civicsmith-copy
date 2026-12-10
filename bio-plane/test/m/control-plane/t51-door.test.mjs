/* control-plane R110, R111 (T51-123; K3826, K3829, K3839, K3843, K3852, K3853, K4040, K4073; op-declarations R77, R78): the reads
   T51's lower layers add, routed through the door like every declared op (R26, R29): each reaches the store's route of its own
   name, each declared stamp set from the session and none taken from the caller, a refusal the owner's answered as given. The
   ops are read from op-declarations' own declaration of them (K3268), never typed here. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { O, world, call, opCalls, defaultHooks, aik, cred, FORGED, M, at } from "./harness.mjs";
import { ok, callers, routesForSessions } from "./door-routes.mjs";
/** @import { JsonObject, HookContext, HookEntry, CallOptions } from "./harness.mjs" */
/** What the door hands the public arm, as this suite reads it: the op, its address and its request.
 *  @typedef {HookContext & {readonly url: URL, readonly req: Request}} PublicContext */

const { OPS, OP_STAMPS } = O;
/** @param {string} op @returns {boolean} */
const admitsMachines = (op) => {
  const spec = OPS[op];
  assert.ok(spec, `${op} is declared`);
  const machines = spec.machineClasses;
  return !(machines !== undefined && machines.length === 0);
};
/** @param {string} op @returns {boolean} */
const refusesMachines = (op) => !admitsMachines(op);

/* the reads R77 and R78 declare, from op-declarations' own T51 declarations (K3268); R111's three are named apart */
const { T51_SHARES, T51_FAMILIES } = await import("../../../src/op-declarations/t51.mjs");
const T51_OPS = [...Object.values(T51_SHARES).flatMap((x) => Object.keys(x.ops)), ...T51_FAMILIES.flatMap((f) => Object.keys(f.ops))];
const R111 = ["holdsdue", "templatebyhandle", "rulefields"];
const R110_STAMPED = T51_OPS.filter((op) => !R111.includes(op) && op !== "heldat" && op !== "publishedfrozen");
/* no op of these takes a body of its own: each is asked with an empty one */
/** @returns {JsonObject} */
const EMPTY = () => ({});

test("R110 (T51-123; op-declarations R77): each stamped read (every other op op-declarations R77 declares but `heldat` and `publishedfrozen`) is declared, reaches the store's route of its own name with `viewer` (and `by` where declared) from the session, none the caller's, a refusal the owner's answered as given; machine credentials are refused before any store request where the row admits none", async () => {
  assert.equal(R110_STAMPED.length, 11, "R77 declares 13 reads beside R111's three, less heldat and publishedfrozen (`holdsplaced`, action-holds R22, since K5241)");
  for (const op of R110_STAMPED) {
    assert.ok(Object.hasOwn(OPS, op), `${op} is declared`);
    const spec = OPS[op], stamps = OP_STAMPS[op];
    assert.ok(spec && stamps, `${op} is declared`);
    assert.equal(spec.mutating, false, `${op} is a read`);
    assert.ok(stamps.includes("viewer"), `${op} takes the viewer`);
  }
  await routesForSessions(R110_STAMPED.filter(refusesMachines), EMPTY, { refuseMachines: () => true });
  await routesForSessions(R110_STAMPED.filter(admitsMachines), EMPTY, { refuseMachines: () => false });
});

test("R110 (T51-123; capture R96, R86): `heldat` reaches capture with `by` and `viewer` stamped from the caller as R17 states them (a member's session gives its member; a binding credential the machine form `class:<cls>`), a `by` or `viewer` the caller sends deleted; an `ai` credential is refused before any store request", async () => {
  assert.ok(Object.hasOwn(OPS, "heldat"));
  const heldatStamps = OP_STAMPS.heldat;
  assert.ok(heldatStamps);
  assert.deepEqual([...heldatStamps].sort(), ["by", "viewer"]);
  const { w, sessions, machines } = callers({ answer: (c) => (c.route === "heldat" ? ok({ ok: true, held: false }) : null) });
  const forged = { by: FORGED, viewer: FORGED, member: FORGED, address: "https://example.org/a" };
  for (const s of sessions) {
    w.env.calls.length = 0;
    const r = await call(w.env, { op: "heldat", token: s.token, params: forged, ...(s.name === "ann" ? { method: "GET" } : {}) });
    assert.equal(r.status, 200, r.text.slice(0, 200));
    const [inner] = opCalls(w.env).filter((c) => c.route === "heldat");
    assert.ok(inner, `${s.name}: heldat reached`);
    assert.equal(inner.params.by, s.by, `${s.name}: by`);
    assert.equal(inner.params.viewer, s.viewer, `${s.name}: viewer`);
    assert.notEqual(inner.params.member, s.viewer, "a `member` is no stamp of this op and is never the session's");
    assert.equal(inner.params.address, forged.address, "the address the caller names passes");
  }
  /* a binding credential: the machine form, which capture refuses as a machine identity for `check: true` (its R86) */
  const heldat = OPS.heldat;
  assert.ok(heldat);
  const classesOf = heldat.classes;
  assert.ok(classesOf);
  for (const m of machines.filter((x) => classesOf.includes(x.name) && x.name !== "member")) {   /* the shared member token is retired (C-38.11) */
    w.env.calls.length = 0;
    const r = await call(w.env, { op: "heldat", token: m.token, params: { ...(m.params ?? {}), ...forged, check: "true" } });
    assert.equal(r.status, 200, `${m.name}: ${r.text.slice(0, 120)}`);
    const [inner] = opCalls(w.env).filter((c) => c.route === "heldat");
    assert.ok(inner, `${m.name}: heldat reached`);
    assert.equal(inner.params.by, `class:${m.name}`, `${m.name}: by`);
    assert.equal(inner.params.viewer, `class:${m.name}`, `${m.name}: viewer`);
  }
  /* R110: an `ai` credential is refused `heldat` at the door (the row's machineClasses omit `ai`), nothing reaches capture */
  const agentCall = machines.find((x) => x.name === "agent");
  assert.ok(agentCall);
  w.env.calls.length = 0;
  const viaAgent = await call(w.env, { op: "heldat", token: agentCall.token, params: forged });
  assert.notEqual(viaAgent.status, 200);
  assert.equal(at(viaAgent.json, "ok"), false);
  assert.deepEqual(opCalls(w.env).filter((c) => c.route === "heldat"), []);
  /* control: a credential in none of heldat's classes (the daemon's) is refused before any store request */
  for (const m of machines.filter((x) => x.name !== "agent" && !classesOf.includes(x.name))) {
    w.env.calls.length = 0;
    const refused = await call(w.env, { op: "heldat", token: m.token, params: forged });
    assert.notEqual(refused.status, 200, m.name);
    assert.equal(at(refused.json, "ok"), false, m.name);
    assert.deepEqual(opCalls(w.env).filter((c) => c.route === "heldat"), [], m.name);
  }
});

test("R110 (T51-123; public-read R38): `publishedfrozen` is a public op: no credential is read and nothing stamped, the owner asked with no Authorization header, the same bytes for no credential and for a bad one; a stamp the caller sends reaches nothing", async () => {
  const frozen = OPS.publishedfrozen;
  assert.ok(frozen);
  assert.equal(frozen.classes, null);
  assert.deepEqual(OP_STAMPS.publishedfrozen ?? [], []);
  /** @type {string[]} */
  const bytes = [];
  /** @type {CallOptions[]} */
  const asks = [{}, { headers: { authorization: "Bearer not-a-credential" } }, { params: { viewer: FORGED, by: FORGED } }];
  for (const asked of asks) {
    const w = world();
    /** @type {string[]} */
    const log = [];
    /* the default arms' own record, kept apart: the public hook here records the op alone */
    /** @type {HookEntry[]} */
    const entries = [];
    const hooks = { ...defaultHooks(entries), publicOp: async (/** @type {PublicContext} */ c) => {
      log.push(c.op);
      return M.json({ ok: true, result: { frozen: true, viewer: c.url.searchParams.get("viewer"), auth: c.req.headers.get("authorization") } });
    } };
    const r = await call(w.env, { op: "publishedfrozen", hooks, ...asked });
    assert.equal(r.status, 200, r.text.slice(0, 200));
    assert.deepEqual([...log, ...entries], ["publishedfrozen"], "answered by the public hook, never a gated op");
    bytes.push(r.text);
    assert.equal(opCalls(w.env).length, 0, "no credential read, no store request of the door's own");
  }
  assert.equal(new Set(bytes.map((t) => t.replace(/"auth":(null|"[^"]*")/, "")
                                         .replace(/"viewer":(null|"[^"]*")/, ""))).size, 1, "the same bytes for every caller");
});

test("R111 (T51; op-declarations R78): `holdsdue`, `templatebyhandle` and `rulefields` are declared reads, each reaches the store's route of its own name with `viewer` stamped from the session and none taken from the caller, each refused to a caller not arriving by a member's session; a refusal is the owner's, answered as given", async () => {
  for (const op of R111) {
    assert.ok(Object.hasOwn(OPS, op), `${op} is declared`);
    const spec = OPS[op], stamps = OP_STAMPS[op];
    assert.ok(spec && stamps, `${op} is declared`);
    assert.deepEqual(spec.machineClasses, [], `${op} admits a member's session only`);
    assert.ok(stamps.includes("viewer"));
  }
  await routesForSessions(R111, EMPTY, { refuseMachines: () => true });
  /* control: a `viewer` in the query is deleted (the harness forges one on every call) and an ai credential is refused */
  const agent = aik();
  const w = world({ creds: { [agent]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: Object.keys(OPS) }) },
                    answer: (c) => (c.route === "holdsdue" ? ok({ ok: true }) : null) });
  const r = await call(w.env, { op: "holdsdue", token: agent, params: { viewer: FORGED } });
  assert.notEqual(r.status, 200);
  assert.deepEqual(opCalls(w.env).filter((c) => c.route === "holdsdue"), []);
});
