/* control-plane R26, R17, R29 (N490; DEC-115; action-plans R37, op-declarations R11): `optionstartpreview`, the preview of
   an option's start, a read that writes nothing, routed through the door's general path to action-plans' own map (its
   route of the same name), stamped `author` (the positional identity, `optionstart`'s expression: `class:<cls>` or
   `class:ai/<tokenId>` for a machine) and `viewer` by the server, none taken from the caller. Driven through
   `makeFetch(hooks)` for every kind of caller with every stamp forged. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { O, world, call, opCalls, aik, cred, FORGED, QUERY_STAMPS, BODY_STAMPS, refused, at, obj } from "./harness.mjs";
/** @import { Named, World } from "./harness.mjs" */
/** A caller of the door, as the drive below asks it: its name, credential and query, and the namespace and stamps it is
 *  answered with. @typedef {{name: string, token: string | undefined, params: Named, ns: string, viewer: string, author: string}} Caller */
const { actionPlansOps } = await import("../../../src/action-plans/index.mjs");

const { OPS, SESSION_OPS } = O;
const OP = "optionstartpreview";
/* A stand-in handed where a provider states a kind the test cannot meet (action-plans' map is handed its instance; here
   none, the map only listed): left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"); it
   waits on action-plans. */
/** @param v */
const unstated = (v) => v;
const FORGE = { viewer: FORGED, author: FORGED, proposer: FORGED, principal: FORGED, identity: FORGED, by: FORGED };

/** @returns {{w: World, list: Caller[]}} */
function callers() {
  const agent = aik();
  const w = world({ creds: { [agent]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: Object.keys(OPS) }) } });
  return { w, list: [
    { name: "admin", token: w.env.ADMIN_TOKEN, params: {}, ns: "bio", viewer: "class:admin", author: "class:admin" },
    /* admission R5 (K2166): the shared member binding is retired, so it is no caller here (its refusal is tested below) */
    { name: "probe", token: w.env.PROBE_TOKEN, params: { store: "scratch" }, ns: "scratch", viewer: "class:probe", author: "class:probe" },
    { name: "founder", token: w.S.founder, params: {}, ns: "bio", viewer: "admin", author: "member:admin" },
    { name: "ann", token: w.S.ann, params: {}, ns: "bio", viewer: "member:ann", author: "member:ann" },
    { name: "agent", token: agent, params: {}, ns: "bio", viewer: "member:ann", author: "class:ai/agent-ann" },
  ] };
}

test("R26, R2 (N490; op-declarations R11, action-plans R37): optionstartpreview is declared a read (classes admin, member, probe; in both session sets) and is a route of action-plans' own map, and the door forwards it to that route in the caller's namespace with the caller's own parameters, for every caller its row admits (negative controls: the daemon class is refused, the retired shared member binding MEMBER_TOKEN_RETIRED, nothing forwarded; a near name no owner serves is `unknown op`)", async () => {
  const spec = OPS[OP];
  assert.ok(spec);
  assert.deepEqual([spec.classes, spec.mutating], [["admin", "member", "probe"], false]);
  assert.ok(SESSION_OPS.member.has(OP) && SESSION_OPS.admin.has(OP), "in both session sets");
  assert.ok(Object.keys(actionPlansOps(unstated(null), new URL("http://do/"), null)).includes(OP), "a route of action-plans' map");
  const { w, list } = callers();
  for (const c of list) {
    w.env.calls.length = 0;
    const r = await call(w.env, { op: OP, token: c.token, params: { ...c.params, plan: "PLAN-1", option: "o1", kind: "letter" } });
    assert.equal(r.status, 200, `${c.name}: ${r.text.slice(0, 200)}`);
    const inner = opCalls(w.env);
    assert.deepEqual(inner.map((x) => [x.route, x.ns]), [[OP, c.ns]], c.name);
    const [one] = inner;
    assert.ok(one);
    assert.deepEqual([one.params.plan, one.params.option, one.params.kind], ["PLAN-1", "o1", "letter"], c.name);
    assert.equal(at(r.json, "store"), c.ns);
  }
  /* negative controls */
  w.env.calls.length = 0;
  refused(await call(w.env, { op: OP, token: w.env.DAEMON_TOKEN, params: { plan: "PLAN-1" } }), 403, "CLASS_FORBIDDEN", "C-38.2");
  assert.equal(opCalls(w.env).length, 0, "nothing forwarded for the daemon");
  w.env.calls.length = 0;
  refused(await call(w.env, { op: OP, token: w.env.MEMBER_TOKEN, params: { plan: "PLAN-1" } }), 401, "MEMBER_TOKEN_RETIRED", "C-38.11");
  assert.equal(opCalls(w.env).length, 0, "nothing forwarded for the retired member binding");
  for (const op of ["optionstartpreviews", "optionpreview"]) {
    refused(await call(w.env, { op, token: w.S.ann }), 400, "UNKNOWN_OP", "C-69.1");
    assert.equal(opCalls(w.env).length, 0, op);
  }
});

test("R17, R29 (N490; op-declarations R11): optionstartpreview is stamped author (the positional identity, optionstart's expression) and viewer from the credential, whatever the caller sent in the query or the body, for every caller its row admits; the caller's copies never reach the store, and no other stamp is set (negative control: action-plans' `plan` read carries no author)", async () => {
  const { w, list } = callers();
  let driven = 0;
  for (const c of list) for (const method of ["GET", "POST"]) {
    for (const forged of [false, true]) {
      w.env.calls.length = 0;
      const params = forged ? { ...c.params, ...FORGE } : c.params;
      const body = method === "POST" ? (forged ? { ...FORGE, ...Object.fromEntries(BODY_STAMPS.map((k) => [k, FORGED])), plan: "P" } : { plan: "P" }) : undefined;
      await call(w.env, { op: OP, token: c.token, params, method, body });
      const [inner] = opCalls(w.env);
      const where = `${c.name} ${method}${forged ? " (forged)" : ""}`;
      assert.ok(inner && inner.route === OP, where);
      assert.deepEqual([inner.params.author, inner.params.viewer], [c.author, c.viewer], where);
      for (const k of QUERY_STAMPS) assert.notEqual(inner.params[k], FORGED, `${where}: ?${k}`);
      if (!forged) for (const k of [...QUERY_STAMPS, "proposer", "principal"])
        if (!["author", "viewer"].includes(k)) assert.equal(inner.params[k] ?? null, null, `${where}: ?${k} is not this op's stamp`);
      if (body) {
        const sent = obj(inner.body);
        for (const k of BODY_STAMPS) assert.notEqual(sent[k], FORGED, `${where}: #${k}`);
        assert.equal(sent.plan, "P", `${where}: the body reaches the route`);
      }
      /* the stamps it is answered with are the ones optionstart, the act it previews, is stamped with */
      w.env.calls.length = 0;
      await call(w.env, { op: "optionstart", token: c.token, params, method: "POST", body: { plan: "P" } });
      const [act] = opCalls(w.env);
      assert.ok(act);
      assert.deepEqual([act.params.author, act.params.viewer], [inner.params.author, inner.params.viewer], `${where}: as optionstart`);
      driven++;
    }
  }
  assert.equal(driven, 20);   /* five callers × two methods × forged or not (the retired member binding no longer one) */
  /* negative control: a read of the same module carries no author */
  w.env.calls.length = 0;
  await call(w.env, { op: "plan", token: w.S.ann, params: { id: "P", author: FORGED } });
  const [read] = opCalls(w.env);
  assert.ok(read);
  assert.equal("author" in read.params, false);
});
