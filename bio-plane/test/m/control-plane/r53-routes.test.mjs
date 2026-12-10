/* control-plane R53 (T33-89; K1122, K1601, K1674): T33's ops routed through their owners' maps with the stamps
   op-declarations R17–R20 declare (`OP_STAMPS`, op → keys), each key set by the door from the credential and none taken
   from the caller (R29); an ask's grant admitted for its list and the ask's own four calls, its member the viewer; and
   every read served under a grant recorded in the grant's read log in the record store's door. Driven through
   `makeFetch(hooks)` for every kind of caller with every stamp forged, and through `dispatch`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { O, M, world, call, opCalls, aik, cred, hex64, refused, FORGED, at, obj, str } from "./harness.mjs";
/** @import { Json, Named, SendObject, StoreCall, World, WorldOptions } from "./harness.mjs" */
/** A kind of caller: its name, its credential and own query, whether it is a session, and what each key reads for it (null:
 *  the door sets none). @typedef {{name: string, token: string | undefined, params: Named, session: boolean, want: {readonly [key: string]: string | null}}} Caller */
/** The door's context as the grant's hook reads it (R41, K1684). @typedef {{cls?: string, viaSession?: boolean, aiCred?: {principal?: string, grant?: string} | null, grantMember?: string}} GrantContext */
import { TRANSLATION_ACTS } from "./door-routes.mjs";
const D = await import("../../../src/store-door/dispatch.mjs");
const { record } = await import("./record.mjs");
const { MACHINE_AUTHOR_PREFIX } = await import("../../../src/record-grammar/index.mjs");
const { AI_GRANT_OPS, ACCOUNT_CHECKS } = await import("../../../src/credentials/index.mjs");
const { ASK_PLANE_OPS } = await import("../../../../agent-worker/src/ops.mjs");

const { OPS } = O;
/** @import { StampTable } from "../../../src/op-declarations/index.mjs" */
/** @type {StampTable} */
const OP_STAMPS = O.OP_STAMPS || {};
/* no instance: a map is only listed here, and no arm of it is run (as store-assembly's tests list the maps) */
const NO_INSTANCE = /** @type {never} */ (null);
/** The first of a list, which the test relies on there being. @template T @param {readonly T[]} list @returns {T} */
function first(list) {
  const x = list[0];
  assert.ok(x !== undefined, "the list has a first");
  return x;
}
/** The last of a list, which the test relies on there being. @template T @param {readonly T[]} list @returns {T} */
function last(list) {
  const x = list.at(-1);
  assert.ok(x !== undefined, "the list has a last");
  return x;
}
/** A member of a JSON value that may be missing, read as `?.` reads it (none of null or nothing).
 *  @param {Json | undefined} v @param {string} k @returns {Json | undefined} */
const atMaybe = (v, k) => (v === null || v === undefined ? undefined : at(v, k));
/** The op table's spec of an op, which the test relies on there being. @param {string} op */
function specOf(op) {
  const spec = O.OPS[op];
  assert.ok(spec, `${op} has a spec`);
  return spec;
}
/** An owner's family in op-declarations, which the test relies on there being. @param {string} owner */
function familyOf(owner) {
  const family = O.OP_FAMILIES[owner];
  assert.ok(family, `${owner}'s family`);
  return family;
}
/* T35 (op-declarations R30; OP-DECLARATIONS #12 J2): `principal`, `owner`, and the public ops' `source` and `country` */
const KEYS = ["viewer", "by", "bodyBy", "author", "proposer", "member", "session", "principal", "owner", "source", "country"];
/* who is calling, as the door knows them on a public op (admission R21): the window's fingerprint, no country unstated */
const DOOR = { source: "src-test", country: null };
/* (T41; R70, R72) `handlechange` and `captureupload` too: membership and capture compare the bare member id */
/* membership's roster acts (its family's kind `roster`), plus its own-handle change and the administrator's read of the two doors
   (R54), and capture's own acts; membership's other `by` ops (`lookedsince`, `lookedat`) take the expression */
const MEMBER_ID_BY = [
  ...Object.entries(familyOf("membership").kinds).filter(([, kind]) => kind === "roster").map(([op]) => op),
  "handlechange", "joindoors", ...familyOf("capture").acts,
  /* store-request R7 (K5193): member-roster's isAdministrator reads the bare id, so these two reads take it too */
  "adminremovalsopen", "expertisewithdraw"];
const URL0 = new URL("http://do/");

/* The maps R53 names, and the T33 arms of the existing modules the findings route (K1544, K1550, K1570, K1601, K1604,
   K1612, K1640, K1657, K1658): every op each serves, each map made over no instance (its routes are only listed). */
/** @type {Array<() => Promise<object>>} */
const MAPS = [
  async () => (await import("../../../src/events/index.mjs")).eventsOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/lines/index.mjs")).linesOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/money/index.mjs")).moneyOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/money-checks/index.mjs")).moneyChecksOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/duties/index.mjs")).dutiesOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/people/index.mjs")).peopleOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/explore/ops.mjs")).exploreOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/hypotheses/index.mjs")).hypothesesOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/calculations/index.mjs")).calculationsOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/workbooks/ops.mjs")).workbooksOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/answers/ops.mjs")).answersOps(NO_INSTANCE, URL0, null),
  async () => (await import("../../../src/following/index.mjs")).followingOps(NO_INSTANCE, URL0, null),
];
/* the arms' owners (op-declarations' families): every op each declares, the whole of its row set */
const ARM_OWNERS = ["ai-accounts", "credentials", "sources", "ai-use", "ai-runs", "inquiry", "corpus-export", "actions", "action-clocks"];
const ARMS = Object.values(O.OP_FAMILIES).filter((f) => ARM_OWNERS.includes(f.owner)).flatMap((f) => Object.keys(f.kinds));
async function t33Ops() {
  /* `exportpage` is declared apart from its family (op-declarations: stamped nothing) */
  const out = new Set([...ARMS, "exportpage"]);
  for (const map of MAPS)
    for (const op of Object.keys(await map())) out.add(op);
  return [...out].sort();
}

/* What each key reads for each kind of caller (null: the door sets none). */
/** @returns {{w: World, list: Caller[]}} */
function callers() {
  const agent = aik();
  const w = world({ creds: { [agent]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: Object.keys(OPS) }) } });
  /** @param {string} c @param {string | undefined} token @param {Named} [params] @returns {Caller} */
  const bind = (c, token, params = {}) => ({ name: c, token, params, session: false,
    want: { viewer: `class:${c}`, by: `class:${c}`, bodyBy: `class:${c}`, author: `class:${c}`, proposer: `class:${c}`, member: null, session: null,
            principal: `class:${c}`, owner: `class:${c}`, ...DOOR } });
  return { w, list: [
    /* admission R5 (K2166): the shared member binding is retired, so it is no caller here */
    bind("admin", w.env.ADMIN_TOKEN), bind("probe", w.env.PROBE_TOKEN, { store: "scratch" }),
    { name: "founder", token: w.S.founder, params: {}, session: true,
      want: { viewer: "admin", by: "admin", bodyBy: "admin", author: "member:admin", proposer: "admin", member: "admin", session: w.S.founder,
              principal: "member:admin", owner: "member:admin", ...DOOR } },
    { name: "ann", token: w.S.ann, params: {}, session: true,
      want: { viewer: "member:ann", by: "member:ann", bodyBy: "member:ann", author: "member:ann", proposer: "ann", member: "member:ann", session: w.S.ann,
              principal: "member:ann", owner: "member:ann", ...DOOR } },
    { name: "agent", token: agent, params: {}, session: false,
      want: { viewer: "member:ann", by: "class:ai/agent-ann", bodyBy: "class:ai/agent-ann", author: "class:ai/agent-ann",
              proposer: "class:ai/agent-ann", member: null, session: null, principal: "member:ann/agent-ann", owner: "class:ai", ...DOOR } },
  ] };
}

test("R53 (K1122, K1674; op-declarations R17–R20): every op T33's owners' maps serve, and every T33 arm the findings route, has a spec and an `OP_STAMPS` entry, each naming only keys from the closed set (negative control: a map's op with no entry is seen)", async () => {
  const ops = await t33Ops();
  assert.ok(ops.length > 150, String(ops.length));
  const missing = ops.filter((op) => !Object.hasOwn(OPS, op) || !Object.hasOwn(OP_STAMPS, op));
  assert.deepEqual(missing, []);
  for (const [op, keys] of Object.entries(OP_STAMPS)) {
    const held = /** @type {unknown} the value itself, asked whether it is a list */ (keys);
    assert.ok(Array.isArray(held) && keys.every((k) => KEYS.includes(k)), `${op}: ${JSON.stringify(keys)}`);
    assert.ok(Object.isFrozen(OP_STAMPS[op]), op);
  }
  assert.ok(Object.isFrozen(OP_STAMPS));
  /* R53: no route carries a group-level or project-level Claude credential; `member` and `session` only a session's own */
  for (const [op, keys] of Object.entries(OP_STAMPS))
    if (keys.includes("member") || keys.includes("session")) {
      const spec = specOf(op);
      assert.equal(spec.classes?.includes("member") && spec.machineClasses !== undefined && spec.machineClasses.length === 0, true, op);
    }
  /* negative control */
  assert.ok(["eventcreate", "explore", "standingset"].every((op) => ops.includes(op)));
});

test("R53, R17, R29: for every op `OP_STAMPS` declares and every kind of caller its spec admits, each declared key reaches the owner's route as the server's value — in the query, in the body for `bodyBy`, in the `x-bio-session` header for `session` (R59) — whatever the caller forged; `member` and `session` are a session's own and absent for every other caller; a key the op does not declare is not set by the door", async () => {
  const { w, list } = callers();
  const forgedQ = Object.fromEntries([...KEYS, "grant"].map((k) => [k, FORGED]));
  let checked = 0, reached = 0;
  for (const [op, keys] of Object.entries(OP_STAMPS)) for (const c of list) {
    /* R41 (T35): `agentpack` is answered from the untargeted affordances handler (a hook), which stamps its own reads */
    if (op === "agentpack") continue;
    /* (T47; K3167; signin-door R1–R5) `subscriptionsignin`, `subscriptiondisconnect` and `signintrace` are answered by
       signin-door, which sends what it names (the member the door stamps as `by`); driven in `t37-door.test.mjs` */
    if (["subscriptionsignin", "subscriptiondisconnect", "signintrace"].includes(op)) continue;
    /* R57, R77 (T46), R90 (T48): `textcheck`, `readtranslate` and `airundispatch` reach the object's draft door and member-run
       dispatch, not a store route; their `by` (as `member`, and as `by` and `viewer`) is driven in `t46-door.test.mjs` and
       `t48-door.test.mjs` */
    if (op === "textcheck" || op === "readtranslate" || op === "airundispatch") continue;
    /** @type {Array<[Named, SendObject]>} */
    const asks = [[c.params, {}], [{ ...c.params, ...forgedQ }, { by: FORGED, note: "kept" }]];
    for (const [params, body] of asks) {
      w.env.calls.length = 0;
      const r = await call(w.env, { op, token: c.token, params, method: OPS[op]?.mutating ? "POST" : "GET",
                                    body: OPS[op]?.mutating ? body : undefined });
      /* a public op answers from `bio` alone, so a probe's `store=scratch` is admission's pin (R3) */
      if (r.status !== 200) { assert.ok([401, 403].includes(r.status) || (specOf(op).classes === null && atMaybe(r.json, "reason") === "NAMESPACE_PINNED"), `${op}/${c.name}: ${r.text.slice(0, 200)}`); continue; }
      const [inner] = opCalls(w.env);
      if (!inner) continue;   /* answered by a hook (affordances) */
      reached++;
      const where = `${op} for ${c.name}${params === c.params ? "" : " (forged)"}`;
      assert.equal(inner.params.grant, undefined, `${where}: ?grant`);
      for (const k of keys) {
        /* R59, store-door R9 (K2038 (1)): a stamped session travels in the `x-bio-session` header, never the address */
        /** @type {Json} */
        const got = k === "bodyBy" ? (atMaybe(inner.body, "by") ?? null) : k === "session" ? (inner.headers["x-bio-session"] ?? null)
          : (inner.params[k] ?? null);
        if (k === "session") assert.equal(inner.params.session, undefined, `${where}: ?session`);
        /* R54 (K1863 (7)): membership's administrator acts take `by` as a member id, the custodial acts' expression */
        const want = (k === "by" && (MEMBER_ID_BY.includes(op) || TRANSLATION_ACTS.includes(op))) || (k === "viewer" && op === "translations")
          ? (c.session ? c.want.proposer : `class:${c.name === "agent" ? "ai" : c.name}`)
          /* R49 (K4219): case-import's acts, the re-run acts among them, stamp `by` as the positional identity for a session */
          : k === "by" && M.CASE_IMPORT_ACTIONS.includes(op) && c.session ? c.want.author
          /* R17 (T51; op-declarations' declaration acts, the door's own `DECLARATION_ACTIONS`): a session's `author` is its member
             id, and a caller holding no session is stamped as a machine, `token:<class>` by `MACHINE_AUTHOR_PREFIX`, not
             `class:<class>` as the other acts are */
          : k === "author" && (O.DECLARATION_ACTIONS.includes(op) || op === "publishcheck")   /* store-request R25: graded as publish, stamped as publish */
            ? (c.session ? c.want.proposer : `${MACHINE_AUTHOR_PREFIX}${c.name === "agent" ? "ai" : c.name}`)
          /* R68 (T37; admission R21): an admitted op's `source` is admission's `sourceOf` over the request, which states
             no connecting address here; a public op's is the window's fingerprint (`DOOR`) */
          : k === "source" && specOf(op).classes !== null ? "unstated" : c.want[k];
        assert.equal(got, want, `${where}: ${k}`);
        checked++;
      }
      if (params !== c.params) {
        for (const k of KEYS) if (k !== "bodyBy" && keys.includes(k)) assert.notEqual(inner.params[k], FORGED, `${where}: ?${k}`);
        if (keys.includes("bodyBy")) assert.equal(at(inner.body, "note"), "kept", `${where}: the body's own fields reach the route`);
      }
    }
  }
  assert.ok(reached > 300 && checked > 600, `${reached} ${checked}`);
});

/* ---- the ask's grant (K1601, K1674) ---- */

/* A world whose bio store answers `aigrantadmit` as credentials does: GRANT holds and admits its list as reads. */
/** @param {WorldOptions} [extra] @returns {World & {GRANT: string}} */
function grantWorld(extra = {}) {
  const GRANT = hex64();
  const v = world({ ...extra, answer: (c) => {
    if (c.route !== "aigrantadmit") return null;
    const asked = c.body || {};
    const token = at(asked, "token"), op = at(asked, "op"), write = at(asked, "write");
    /** @param {"GRANT_NOT_HELD" | "GRANT_OP_REFUSED"} code */
    const row = (code) => ({ ok: false, reason: code, code, check: ACCOUNT_CHECKS[code].check, translation: ACCOUNT_CHECKS[code].translation });
    if (token !== GRANT) return new Response(JSON.stringify({ ok: true, result: row("GRANT_NOT_HELD") }));
    if (write !== false || !(typeof op === "string" && AI_GRANT_OPS.includes(op))) return new Response(JSON.stringify({ ok: true, result: { ...row("GRANT_OP_REFUSED"), op } }));
    return new Response(JSON.stringify({ ok: true, result: { ok: true, member: "ann", viewer: "member:ann", expires: 1 } }));
  } });
  return { ...v, GRANT };
}

test("R53 (K1601, K1674; credentials R28): a token no session or credential holds is asked of credentials as an ask's grant, in `bio`, only for an op on the grant's list; admitted, the read reaches its route with the grant's member as viewer and the grant in the `x-bio-grant` header (R59), never the address, whatever the caller forged; a held grant asking an op it does not admit is refused GRANT_OP_REFUSED; an unknown token, an op off every list and `affordances` (no longer an ask's own call since T36, R41, K2135) keep admission's NOT_AUTHENTICATED, in the same bytes; a silence is a silence", async () => {
  const { env, GRANT, S } = grantWorld();
  const listed = AI_GRANT_OPS.filter((op) => Object.hasOwn(OPS, op) && !OPS[op]?.mutating);
  assert.ok(listed.includes("search") && listed.length >= 5, listed.join(","));
  for (const op of listed) {
    env.calls.length = 0;
    const r = await call(env, { op, token: GRANT, params: { viewer: FORGED, grant: FORGED, by: FORGED, q: "x" } });
    assert.equal(r.status, 200, `${op}: ${r.text.slice(0, 200)}`);
    const asked = env.calls.filter((c) => c.route === "aigrantadmit");
    assert.deepEqual(asked.map((c) => [c.ns, c.body]), [["bio", { token: GRANT, op, write: false }]], op);
    const [inner] = opCalls(env).filter((c) => c.route !== "aigrantadmit");
    if (!inner) continue;
    /* R59, store-door R9 (K2037 (b)): the grant travels in the internal header, never the address */
    assert.deepEqual([inner.ns, inner.headers["x-bio-grant"], inner.params.grant, inner.params.q], ["bio", GRANT, undefined, "x"], op);
    if (inner.params.viewer !== undefined) assert.equal(inner.params.viewer, "member:ann", op);
    assert.notEqual(inner.params.by, FORGED, op);
    assert.equal(at(r.json, "tokenClass"), "ai");
  }
  /* `agentpack` reaches the untargeted affordances handler as the grant's agent (R41, K2135); `affordances` itself is not a
     grant's call */
  /** @type {GrantContext[]} */
  const log = [];
  const hooks = { publicOp: async () => M.json({ ok: true }), publicInstanceGroup: async () => ({ answered: true, result: {} }),
                  gatedOp: /** @param {GrantContext} ctx */ async (ctx) => { log.push(ctx); return M.json({ ok: true, result: { catalog: [] } }); } };
  assert.equal((await call(env, { op: "agentpack", token: GRANT, hooks })).status, 200);
  const firstAsk = first(log), firstCred = firstAsk.aiCred;
  assert.ok(firstCred, "the grant's credential");
  assert.deepEqual([firstAsk.cls, firstAsk.viaSession, firstCred.principal, firstCred.grant, firstAsk.grantMember],
                   ["ai", false, "member:ann", GRANT, "member:ann"]);
  /* K1684: grantMember is a grant's alone (negative control: a session's hook context carries none) */
  await call(env, { op: "agentpack", token: S.ann, hooks });
  assert.equal(last(log).grantMember, undefined);
  const notAuth = await call(env, { op: "search", token: hex64() });
  refused(notAuth, 401, "NOT_AUTHENTICATED", str(at(notAuth.json, "check")));
  /** @type {Array<[string, Named]>} */
  const offList = [["affordances", {}], ["affordances", { target: "INQ-1" }], ["cite", {}], ["whoami", {}]];
  for (const [op, params] of offList) {
    env.calls.length = 0;
    const r = await call(env, { op, token: GRANT, params, hooks });
    assert.deepEqual([r.status, at(r.json, "reason")], [401, "NOT_AUTHENTICATED"], op);
    assert.equal(env.calls.some((c) => c.route === "aigrantadmit"), false, `${op}: no grant is asked off the lists`);
  }
  /* an unknown token, asked: the same bytes as a token never asked */
  env.calls.length = 0;
  const unknown = await call(env, { op: "search", token: hex64() });
  assert.ok(env.calls.some((c) => c.route === "aigrantadmit"));
  assert.deepEqual([unknown.status, unknown.json], [notAuth.status, notAuth.json]);
  /* a held grant refused the op by credentials: its refusal relayed with its row, nothing forwarded */
  const v = world({ answer: (c) => (c.route === "aigrantadmit"
    ? new Response(JSON.stringify({ ok: true, result: { ok: false, reason: "GRANT_OP_REFUSED", code: "GRANT_OP_REFUSED", op: at(c.body, "op") } })) : null) });
  refused(await call(v.env, { op: "search", token: hex64() }), 403, "GRANT_OP_REFUSED", ACCOUNT_CHECKS.GRANT_OP_REFUSED.check);
  assert.equal(opCalls(v.env).filter((c) => c.route !== "aigrantadmit").length, 0);
  /* a silence */
  const silent = world({ answer: (c) => (c.route === "aigrantadmit" ? new Response("boom", { status: 500 }) : null) });
  refused(await call(silent.env, { op: "search", token: hex64() }), 502, "STORE_DID_NOT_ANSWER", "C-69.2");
  /* negative controls: a session is a session (no grant asked), and a session's own `grant` never reaches an ask op */
  env.calls.length = 0;
  const s = await call(env, { op: "search", token: S.ann, params: { grant: GRANT } });
  assert.equal(s.status, 200);
  assert.equal(env.calls.some((c) => c.route === "aigrantadmit"), false);
  assert.equal(first(opCalls(env)).params.grant, undefined);
  assert.equal(first(opCalls(env)).headers["x-bio-grant"], undefined);
});

test("R53 (K1601, K1674; agent-worker R54; R41, K2135): the ask's own four calls (askceiling, askcheck, askusage, agentpack) are admitted under a held grant beside its list, asked of credentials by the list's first read, and are agent-worker's `ASK_PLANE_OPS` exactly", async () => {
  assert.deepEqual(Object.keys(ASK_PLANE_OPS).sort(), ["agentpack", "askceiling", "askcheck", "askusage"]);
  const { env, GRANT } = grantWorld();
  /* `agentpack` is answered from the affordances hook, driven in the test above */
  for (const op of Object.keys(ASK_PLANE_OPS).filter((o) => o !== "agentpack")) {
    assert.ok(Object.hasOwn(OPS, op), `${op} has a spec (op-declarations, K1601)`);
    env.calls.length = 0;
    const r = await call(env, { op, token: GRANT, method: specOf(op).mutating ? "POST" : "GET", body: specOf(op).mutating ? { usage: {} } : undefined });
    assert.equal(r.status, 200, `${op}: ${r.text.slice(0, 200)}`);
    assert.deepEqual(env.calls.filter((c) => c.route === "aigrantadmit").map((c) => c.body), [{ token: GRANT, op: AI_GRANT_OPS[0], write: false }]);
    const inner = first(opCalls(env).filter((c) => c.route !== "aigrantadmit"));
    assert.deepEqual([inner.headers["x-bio-grant"], inner.params.grant], [GRANT, undefined], op);
  }
});

/* ---- the read log and the ask's own routes are the store's door's (store-door R11, its own tests) ---- */

test("R53 (K1674; credentials R28): the record store's door routes `aigrantadmit` to credentials' `aiGrantAdmit` (store-internal: no spec, so no caller reaches it through the Worker), answering credentials' own words (negative control: a name no module serves is R26's refusal)", async () => {
  const r = await record();
  const a = await r.go("aigrantadmit", "POST", { token: hex64(), op: "search", write: false });
  assert.deepEqual([a.status, at(a.json, "ok"), at(at(a.json, "result"), "ok"), at(at(a.json, "result"), "reason")], [200, true, false, "GRANT_NOT_HELD"]);
  assert.equal(Object.hasOwn(OPS, "aigrantadmit"), false);
  const { env } = world();
  refused(await call(env, { op: "aigrantadmit", token: env.ADMIN_TOKEN, method: "POST", body: {} }), 400, "UNKNOWN_OP", "C-69.1");
  const u = await r.go("aigrantnothing", "POST", {});
  assert.deepEqual([u.status, at(u.json, "error")], [400, "unknown op: aigrantnothing"]);
});

test("R53, R29 (K1687): standards' five T33 acts read their author from the body, so the door sets it there — `author`, or `proposer` on `lawpropose` — as the positional identity for a session and the machine's own name otherwise, whatever the caller put in the body (negative control: a caller's body field of its own reaches the route)", async () => {
  const { w, list } = callers();
  /** @type {{readonly [name: string]: string}} */
  const who = { admin: "class:admin", probe: "class:probe", founder: "member:admin", ann: "member:ann", agent: "class:ai/agent-ann" };
  let checked = 0;
  /* the T33 acts standards' family declares as author- or proposer-stamped in the body's place: its member and proposal acts */
  const LAW = Object.entries(familyOf("standards").kinds).filter(([op, kind]) => ["member", "proposal"].includes(kind) && /^(law|court)/.test(op)).map(([op]) => op);
  for (const op of LAW) for (const c of list) {
    w.env.calls.length = 0;
    const r = await call(w.env, { op, token: c.token, params: c.params, method: "POST", body: { author: FORGED, proposer: FORGED, note: "kept" } });
    if (r.status !== 200) continue;
    const inner = first(opCalls(w.env));
    const key = op === "lawpropose" ? "proposer" : "author";
    assert.equal(at(inner.body, key), who[c.name], `${op}/${c.name}`);
    assert.equal(Object.hasOwn(obj(inner.body), key === "author" ? "proposer" : "author"), false, `${op}/${c.name}: the other key is gone`);
    assert.equal(at(inner.body, "note"), "kept");
    checked++;
  }
  assert.ok(checked >= 12, String(checked));
});
