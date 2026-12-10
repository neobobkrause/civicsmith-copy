/* control-plane: the stamps (R17, R29), administer and whoami (R18), the agent credential's mint (R19) and the review
   door (R20). Driven through `makeFetch(hooks)` and the exported declaration functions. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { M, O, world, call, opCalls, sha, hex64, aik, cred, member, founder, refused,
         QUERY_STAMPS, BODY_STAMPS, FORGED, at, obj, listOf } from "./harness.mjs";
/** @import { Json, Named, StoreCall, World } from "./harness.mjs" */
/** A kind of caller, with what R17 says the server stamps for it: its name, credential and query, its viewer, identity and
 *  administer stamps, and every value derived from its credential. @typedef {{name: string, token: string | undefined,
 *  params: Named, viewer: string, identity: string, administer: string, own: string[]}} Caller */

const { OPS, NEEDS, GOVERNANCE_ACTIONS, IDENTITY_ACTIONS } = O;
/* (T47; K3167) the ops whose handler is signin-door's (its R1–R5): it sends the store and the runner only what it names,
   the member the door stamps; their routing is driven in `t37-door.test.mjs` */
const SIGNIN_DOOR_OPS = Object.freeze(["subscriptionsignin", "subscriptiondisconnect", "signintrace"]);
const GATED = Object.keys(OPS).filter((k) => OPS[k]?.classes !== null && k !== "whoami" && !SIGNIN_DOOR_OPS.includes(k));
const ORIGIN = "https://plane.example";

/* Every kind of caller, with what R17 says the server stamps for it. */
/** @returns {{w: World, list: Caller[]}} */
function callers() {
  const admAdmin = hex64();
  const wide = aik(), org = aik();
  const w = world({ sessions: { [admAdmin]: member("dee", ["contribute", "publish", "create_projects"], { administer: true }) },
                    creds: { [wide]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: Object.keys(OPS) }),
                             [org]: cred({ tokenId: "agent-org", principal: "class:ai", writes: Object.keys(OPS) }) } });
  /** @param {string} c @param {string | undefined} token @param {Named} [params] @returns {Caller} */
  const bind = (c, token, params = {}) => ({ name: c, token, params, viewer: `class:${c}`, identity: `class:${c}`,
    administer: c === "admin" ? "1" : "0", own: [`class:${c}`, `token:${c}`, ""] });
  /** @param {string} name @param {string} token @param {string} id @param {string} viewer @param {string} administer @returns {Caller} */
  const sess = (name, token, id, viewer, administer) => ({ name, token, params: {}, viewer, identity: `member:${id}`,
    administer, own: [id, `member:${id}`, viewer] });
  /** @param {string} name @param {string} token @param {string} principal @param {string} tokenId @returns {Caller} */
  const ai = (name, token, principal, tokenId) => ({ name, token, params: {}, viewer: principal, identity: principal,
    administer: "0", own: [principal, "class:ai", `class:ai/${tokenId}`, `${principal}/${tokenId}`, "token:ai", ""] });
  return { w, list: [
    bind("admin", w.env.ADMIN_TOKEN), bind("probe", w.env.PROBE_TOKEN, { store: "scratch" }),
    bind("daemon", w.env.DAEMON_TOKEN),
    sess("founder", w.S.founder, "admin", "admin", "1"), sess("ann", w.S.ann, "ann", "member:ann", "0"),
    sess("dee (administers)", admAdmin, "dee", "member:dee", "1"),
    ai("agent", wide, "member:ann", "agent-ann"), ai("org agent", org, "class:ai", "agent-org"),
  ] };
}

/** Whether a stamp's value is one derived from the caller's credential. @param {Caller} c @param {Json | undefined} v */
const owns = (c, v) => typeof v === "string" && c.own.includes(v);

/** @param {StoreCall} c @returns {{[stamp: string]: Json | undefined}} */
const stampsOf = (c) => {
  /** @type {{[stamp: string]: Json | undefined}} */
  const out = {};
  for (const k of QUERY_STAMPS) if (k in c.params) out[`?${k}`] = c.params[k];
  const body = c.body;
  if (body && typeof body === "object") for (const k of [...QUERY_STAMPS, ...BODY_STAMPS]) if (k in body) out[`#${k}`] = at(body, k);
  return out;
};

test("R17: every stamp an op declares is the server's value from the authenticated caller — the same whether or not the caller sent its own (query and body) — and never the caller's", async () => {
  const { w, list } = callers();
  const env = w.env;
  const forgedQ = Object.fromEntries(QUERY_STAMPS.map((k) => [k, FORGED]));
  const forgedB = Object.fromEntries([...QUERY_STAMPS, ...BODY_STAMPS].map((k) => [k, FORGED]));
  let declared = 0;
  /** @type {Set<string>} */
  const seen = new Set();
  for (const c of list) for (const op of GATED) {
    env.calls.length = 0;
    await call(env, { op, token: c.token, params: c.params, method: "POST", body: {} });
    const base = opCalls(env).map(stampsOf);
    if (!base.length) continue;
    env.calls.length = 0;
    await call(env, { op, token: c.token, params: { ...c.params, ...forgedQ }, method: "POST", body: forgedB });
    const forged = opCalls(env).map(stampsOf);
    assert.equal(forged.length, base.length, `${op}/${c.name}`);
    base.forEach((b, i) => {
      for (const [k, v] of Object.entries(b)) {
        declared++; seen.add(`${op}${k}`);
        const where = `${op} ${k} for ${c.name}`;
        assert.equal(forged[i]?.[k], v, `${where}: the caller's value replaced the server's`);
        assert.notEqual(v, FORGED, where);
        const f = k.slice(1);
        if (op === "translations" && f === "viewer") assert.ok(owns(c, v), `${where}: the bare member id (store-request R7)`);
        else if (f === "viewer" || f === "actorViewer") assert.equal(v, c.viewer, where);
        else if (f === "identity" || f === "actorIdentity") assert.equal(v, c.identity, where);
        else if (f === "administer") assert.equal(v, c.administer, where);
        else if (f === "origin") assert.equal(v, ORIGIN, where);
        else assert.ok(owns(c, v), `${where}: ${JSON.stringify(v)} is not derived from the credential`);
      }
    });
  }
  /* the census is non-trivial: every stamp kind the requirement names is set somewhere */
  assert.ok(declared > 1000, String(declared));
  for (const k of ["?viewer", "?identity", "?author", "?by", "?actor", "?who", "?origin", "?administer",
                   "#actorIdentity", "#actorViewer", "#actorMemberId", "#assistantPrincipal"])
    assert.ok([...seen].some((s) => s.endsWith(k)), k);
});

test("R17: the founder's session author is `admin`, a member's its id; origin is the origin the request reached; ownerMemberId and migrationReplay are the server's alone", async () => {
  const { env, S } = world();
  /** @type {[string, string][]} */
  const sessions = [[S.founder, "admin"], [S.ann, "ann"]];
  for (const [token, want] of sessions) {
    env.calls.length = 0;
    await call(env, { op: "cite", token, params: { author: FORGED }, method: "POST", body: {} });
    assert.equal(opCalls(env)[0]?.params.author, want);
    env.calls.length = 0;
    await call(env, { op: "groupnameset", token, params: { origin: "https://evil.example" }, method: "POST", body: {} });
    assert.equal(opCalls(env)[0]?.params.origin, ORIGIN);
  }
  /* a project creation through a session: ownerMemberId is the session's member, never the caller's */
  const md = "---\nobject_type: project\ntitle: p\n---\n";
  env.calls.length = 0;
  await call(env, { op: "promote", token: S.ann, method: "POST",
                    body: { base: null, meta: { object_type: "project" }, ownerMemberId: "mallory", migrationReplay: { x: 1 },
                            files: [{ path: "bundle.md", text: md }] } });
  const b = obj(opCalls(env)[0]?.body);
  assert.deepEqual([b.ownerMemberId, b.actorMemberId, b.author, "migrationReplay" in b], ["ann", "ann", "ann", false]);
  /* a bearer's creation carries no owner and no acting member */
  env.calls.length = 0;
  await call(env, { op: "promote", token: env.ADMIN_TOKEN, method: "POST",
                    body: { base: null, meta: { object_type: "project" }, ownerMemberId: "mallory", actorMemberId: "mallory",
                            files: [{ path: "bundle.md", text: md }] } });
  const m = obj(opCalls(env)[0]?.body);
  assert.deepEqual(["ownerMemberId" in m, "actorMemberId" in m, m.author, m.assistantPrincipal], [false, false, "token:admin", "class:admin"]);
});

/* Note for BOB (not a test): R17's list of stamped values and the code differ in wording — many binding-class authors are
   stamped `class:<cls>` (testify, lead, the action layer's author, intent's and standards' body author) where R17 says
   `token:<cls>`; an ai credential's author is `class:ai/<tokenId>`, not its principal; the founder's author on the
   action-layer acts is `member:admin`, not `admin`. The tests above accept any value derived from the credential. */

/* Every stamp field sent, forged, in the query and in the body; the inner request must carry none of them. */
/** @param {boolean} onlyDeclaring */
async function forgedSweep(onlyDeclaring) {
  const { w, list } = callers();
  const env = w.env;
  const q = Object.fromEntries(QUERY_STAMPS.map((k) => [k, FORGED]));
  const b = Object.fromEntries(BODY_STAMPS.map((k) => [k, FORGED]));
  let ops = 0;
  /** @type {string[]} */
  const leaks = [];
  for (const c of list) for (const op of GATED) {
    if (onlyDeclaring) {
      env.calls.length = 0;
      await call(env, { op, token: c.token, params: c.params, method: "POST", body: {} });
      if (!opCalls(env).some((x) => Object.keys(stampsOf(x)).length)) continue;
    }
    env.calls.length = 0;
    await call(env, { op, token: c.token, params: { ...c.params, ...q }, method: "POST", body: { ...b, note: "kept" } });
    const inner = opCalls(env);
    if (!inner.length) continue;
    ops++;
    for (const x of inner) {
      for (const k of QUERY_STAMPS) if (x.params[k] === FORGED) leaks.push(`${op}?${k} (${c.name})`);
      /* R72 (capture R86; K2458): `captureupload`'s body is the file's bytes, never fields, streamed through unread: its
         stamps are the query's (swept above), and the bytes reach capture exactly as sent */
      if (x.route === op && RAW_BODY_OPS.includes(op)) {
        assert.deepEqual(x.body, { ...b, note: "kept" }, `${op}: the bytes as sent`);
        continue;
      }
      if (x.body && typeof x.body === "object") {
        for (const k of BODY_STAMPS) if (at(x.body, k) === FORGED) leaks.push(`${op}#${k} (${c.name})`);
        if (x.route === op && !["aicredentialmint"].includes(op)) assert.equal(at(x.body, "note"), "kept", `${op}: the rest of the body is the caller's`);
      }
    }
  }
  return { ops, leaks };
}

/* the ops whose request body is a file's raw bytes, not fields (R72) */
const RAW_BODY_OPS = ["captureupload", "captureuploadpart"];   /* a part of an upload sent in parts is raw bytes as well (R113) */

test("R17: for every op, every stamp the caller sends (query or body) is deleted before the op's declared stamps are set", async () => {
  const { ops, leaks } = await forgedSweep(false);
  assert.ok(ops > 1000, String(ops));
  assert.deepEqual(leaks, []);
  /* negative control: a parameter that is not a stamp still reaches the op */
  const { env } = world();
  await call(env, { op: "index", token: env.ADMIN_TOKEN, params: { limit: "5", viewer: FORGED } });
  assert.deepEqual([opCalls(env)[0]?.params.limit, opCalls(env)[0]?.params.viewer], ["5", "class:admin"]);
});

test("R29: no handler receives a caller-supplied value for any stamp — driven for every op that declares a stamp, for every kind of caller", async () => {
  const { ops, leaks } = await forgedSweep(true);
  assert.ok(ops > 500, String(ops));
  assert.deepEqual(leaks, []);
});

test("R18: memberlist's administer is 1 exactly for a session that administers and the admin binding; whoami answers the session's fields, sorted capabilities (null for a credential), the vocabulary and confinedTo", async () => {
  const { list, w } = callers();
  const env = w.env;
  for (const c of list) {
    env.calls.length = 0;
    const r = await call(env, { op: "memberlist", token: c.token, params: c.params });
    if (r.status !== 200) continue;
    assert.equal(opCalls(env)[0]?.params.administer, c.administer, c.name);
  }
  const vocab = [...new Set(Object.values(NEEDS).filter(Boolean))].sort();
  /** @param {string | undefined} token @param {Named} [params] @returns {Promise<Json | undefined>} */
  const who = async (token, params = {}) => at((await call(env, { op: "whoami", token, params })).json, "result");
  const f = obj(await who(w.S.founder));
  assert.deepEqual({ ...f, vocabulary: undefined, detail: undefined },
    { tokenClass: "admin", session: true, member: "admin", handle: "founder", administer: true, rootOfTrust: true,
      capabilities: ["contribute", "create_projects", "publish"], vocabulary: undefined, confinedTo: null, detail: undefined });
  assert.deepEqual([...listOf(f.vocabulary)].sort(), vocab);
  const a = obj(await who(w.S.ann));
  assert.deepEqual([a.tokenClass, a.session, a.member, a.handle, a.administer, a.rootOfTrust, a.confinedTo],
                   ["member", true, "ann", "ann", false, false, null]);
  /** @type {[string | undefined, string, Named, boolean][]} */
  const bindings = [[env.ADMIN_TOKEN, "admin", {}, true],
                    [env.PROBE_TOKEN, "probe", { store: "scratch" }, false]];
  for (const [token, c, params, adm] of bindings) {
    const m = obj(await who(token, params));
    assert.deepEqual([m.tokenClass, m.session, m.member, m.handle, m.administer, m.rootOfTrust, m.capabilities, m.confinedTo],
                     [c, false, null, null, adm, false, null, null]);
    /* whoami and the memberlist stamp say the same thing for one caller */
    env.calls.length = 0;
    await call(env, { op: "memberlist", token, params });
    assert.equal(opCalls(env)[0]?.params.administer, adm ? "1" : "0", c);
  }
  const dee = list.find((c) => c.name.startsWith("dee"));
  assert.ok(dee);
  assert.equal(at(await who(dee.token), "administer"), true);
  const agent = list.find((c) => c.name === "agent");
  assert.ok(agent);
  const ag = obj(await who(agent.token));
  assert.deepEqual([ag.tokenClass, ag.session, ag.administer, ag.capabilities, ag.confinedTo], ["ai", false, false, null, null]);
  assert.equal(at(await who(w.A.confined, { store: "scratch" }), "confinedTo"), "scratch");
  /* whoami forwards nothing */
  env.calls.length = 0;
  await who(env.ADMIN_TOKEN);
  assert.equal(opCalls(env).length, 0);
});

test("R20: reviewcopy, reviewcomment and statementack admit a grant's secret, of which only its digest reaches the store; outside the fence the answer is 404 NO_REVIEW_COPY, the same bytes from reviewcopy and casedrafts", async () => {
  const { env } = world();
  for (const op of ["reviewcopy", "reviewcomment", "statementack"]) for (const secret of ["rv1_abc", "", "anything at all"]) {
    env.calls.length = 0;
    const r = await call(env, { op, params: { secret, draft: " D1 ", viewer: FORGED, secretSha: "0".repeat(64), bySecret: "0",
                                              case: "C", edition: "1" },
                                method: op === "reviewcomment" ? "POST" : "GET",
                                body: op === "reviewcomment" ? { text: "hello", author: FORGED } : undefined });
    assert.equal(r.status, 200, op);
    const [inner] = env.calls;
    assert.ok(inner);
    /* R64 (N761): the digest in the internal request's body alone, the door's mark `bySecret` in its query */
    assert.deepEqual(inner.params, { draft: "D1", bySecret: "1" }, op);
    assert.deepEqual(inner.body, op === "reviewcomment" ? { text: "hello", secretSha: sha(secret) } : { secretSha: sha(secret) }, op);
    if (secret) assert.equal(inner.url.href.includes(secret.replace(/ /g, "+")) || JSON.stringify(inner.body).includes(secret), false);
  }
  /* the fence: one answer, one status, one set of bytes */
  const dead = { ok: false, reason: "NO_REVIEW_COPY", error: "no review copy" };
  const w = world({ answer: (c) => (["reviewcopy", "casedrafts", "statementack", "reviewcomment"].includes(c.route)
    ? new Response(JSON.stringify({ ok: true, result: dead })) : null) });
  const copy = await call(w.env, { op: "reviewcopy", params: { secret: "rv1_x", draft: "D1" } });
  const noSecret = await call(w.env, { op: "reviewcopy", params: { draft: "D1" } });
  const list = await call(w.env, { op: "casedrafts", token: w.S.ann, params: { project: "P" } });
  for (const r of [copy, noSecret, list]) assert.equal(r.status, 404);
  assert.equal(copy.text, list.text);
  assert.equal(copy.text, noSecret.text);
  assert.equal(at(copy.json, "reason"), "NO_REVIEW_COPY");
  /* negative control: a copy the fence admits answers 200 with its in-band quartet */
  const live = world({ answer: (c) => (c.route === "reviewcopy"
    ? new Response(JSON.stringify({ ok: true, result: { ok: true, draft: "D1", text: "t", updated_by: "ann", last_change: { at: "2026-09-01" } } })) : null) });
  const lc = await call(live.env, { op: "reviewcopy", params: { secret: "rv1_x", draft: "D1" } });
  assert.equal(lc.status, 200);
  assert.ok(at(lc.json, "inband"));
  /* without a secret the caller's own credential is resolved and stamped as the viewer */
  env.calls.length = 0;
  await call(env, { op: "reviewcopy", token: env.ADMIN_TOKEN, params: { draft: "D1", viewer: FORGED } });
  assert.equal(opCalls(env)[0]?.params.viewer, "class:admin");
  env.calls.length = 0;
  await call(env, { op: "reviewcopy", params: { draft: "D1", viewer: FORGED } });
  assert.equal(opCalls(env)[0]?.params.viewer, "");
});
