/* admission: authentication (R5–R7) — the binding classes, the agent credential's and the session's resolution, and the
   caller with no class. Carries the converts `fence`, `daemon-token` and `publishedcase` (their admission share). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { A, O, world, gate, urlOf, presenting, refused, doAnswer, opCalls, sha, hex64, aik } from "./harness.mjs";
import { PUBLISHED_TOKEN_HASHES } from "../../../src/tokens.mjs";
/** @import { QueryParams, TestEnv } from "./harness.mjs" */
/** @import { BindingClass, DoAnswer } from "../../../src/admission/index.mjs" */
/** @import { OpSpec } from "../../../src/op-declarations/index.mjs" */

const { OPS } = O;
/** An op's row in op-declarations' table, which every op asked here has. @param {string} op @returns {OpSpec} */
const rowOf = (op) => { const spec = OPS[op]; assert.ok(spec, `${op}: a declared op`); return spec; };
const GATED = Object.keys(OPS).filter((k) => rowOf(k).classes !== null);
/** @type {QueryParams} the namespace a probe's call names */
const IN_SCRATCH = { store: "scratch" };
/** @type {QueryParams} no namespace named */
const NO_STORE = {};

/** Runs `fn` while `value` is a published token (its digest on the list), and takes it off the list after.
 *  @template T @param {string | undefined} value @param {() => Promise<T>} fn @returns {Promise<T>} */
async function published(value, fn) {
  const h = sha(value);
  PUBLISHED_TOKEN_HASHES.add(h);
  try { return await fn(); } finally { PUBLISHED_TOKEN_HASHES.delete(h); }
}

test("R5: a token equal to ADMIN_TOKEN, PROBE_TOKEN or DAEMON_TOKEN (checked in the order admin, member, probe, daemon) gives that class only while the binding is live; MEMBER_TOKEN gives no class (T36); any other token gives no binding class", async () => {
  const { env } = world();
  /** @type {[string, string | undefined, BindingClass | null][]} each binding, its token and the class it gives */
  const classes = [["ADMIN_TOKEN", env.ADMIN_TOKEN, "admin"], ["MEMBER_TOKEN", env.MEMBER_TOKEN, null], ["PROBE_TOKEN", env.PROBE_TOKEN, "probe"],
                   ["DAEMON_TOKEN", env.DAEMON_TOKEN, "daemon"]];
  for (const [k, v, c] of classes)
    assert.equal(await A.classify(v, env), c, k);
  /* the order: one value bound twice is the earlier class (the retired member key before probe and daemon) */
  const same = world();
  const sameAdmin = same.env.ADMIN_TOKEN, sameProbe = same.env.PROBE_TOKEN;
  assert.ok(sameAdmin !== undefined && sameProbe !== undefined);
  same.env.MEMBER_TOKEN = sameAdmin;
  same.env.DAEMON_TOKEN = sameProbe;
  assert.equal(await A.classify(same.env.ADMIN_TOKEN, same.env), "admin");
  assert.equal(await A.classify(same.env.PROBE_TOKEN, same.env), "probe");
  const before = world();
  const retired = before.env.MEMBER_TOKEN;
  assert.ok(retired !== undefined);
  before.env.PROBE_TOKEN = retired;
  assert.equal(await A.classify(before.env.MEMBER_TOKEN, before.env), null);
  refused(await gate(before.env, { op: "index", token: before.env.MEMBER_TOKEN, method: "GET" }), 401, "MEMBER_TOKEN_RETIRED", "C-38.11");
  /* not live: a published value never authenticates (negative control: the same value unpublished does) */
  /** @type {[string, string | undefined][]} each binding and its token */
  const tokens = [["ADMIN_TOKEN", env.ADMIN_TOKEN], ["MEMBER_TOKEN", env.MEMBER_TOKEN], ["PROBE_TOKEN", env.PROBE_TOKEN], ["DAEMON_TOKEN", env.DAEMON_TOKEN]];
  for (const [k, v] of tokens) {
    await published(v, async () => {
      assert.equal(await A.classify(v, env), null, `${k} published`);
      refused(await gate(env, { op: "selftest", token: v, params: k === "PROBE_TOKEN" ? IN_SCRATCH : NO_STORE, method: "GET" }),
              401, "NOT_AUTHENTICATED", "C-38.1", [v]);
    });
    if (k === "MEMBER_TOKEN") refused(await gate(env, { op: "selftest", token: v, method: "GET" }), 401, "MEMBER_TOKEN_RETIRED", "C-38.11", [v]);
    else assert.notEqual(await A.classify(v, env), null, k);
  }
  /* not live: an unset or empty binding; the empty or absent token */
  const unset = world({ omit: ["MEMBER_TOKEN", "DAEMON_TOKEN"] });
  unset.env.PROBE_TOKEN = "";
  for (const t of ["", undefined, null]) assert.equal(await A.classify(t, unset.env), null);
  /* daemon-token: the daemon's value against an absent binding is no class, and the call is 401 */
  const old = world();
  const daemonValue = old.env.DAEMON_TOKEN;
  delete old.env.DAEMON_TOKEN;
  assert.equal(await A.classify(daemonValue, old.env), null);
  refused(await gate(old.env, { op: "monitor", token: daemonValue }), 401, "NOT_AUTHENTICATED", "C-38.1", [daemonValue]);
  /* fence: a bound PUBLIC_TOKEN (no class of this instance) is inert */
  /** @type {TestEnv & {PUBLIC_TOKEN?: string}} the same env, which binds a PUBLIC_TOKEN from here on */
  const fenced = env;
  fenced.PUBLIC_TOKEN = hex64();
  assert.equal(await A.classify(fenced.PUBLIC_TOKEN, env), null);
  refused(await gate(env, { op: "index", token: fenced.PUBLIC_TOKEN, method: "GET" }), 401, "NOT_AUTHENTICATED", "C-38.1");
  /* any other token */
  const admin = env.ADMIN_TOKEN;
  assert.ok(admin !== undefined);
  for (const t of [hex64(), "admin", admin.toUpperCase(), `${admin} `, admin.slice(1), aik()])
    assert.equal(await A.classify(t, env), null, t);
});

test("R6: an aik-<64 hex> token is resolved once per request against bio's credential rows (class ai with its principal, scope and confinement); a 64-hex token is resolved as a session against bio; a store that does not answer either lookup is a silence, never a statement about the caller", async () => {
  const { env, S, K } = world();
  /* ai: one lookup, in bio, by digest, even when the call addresses scratch */
  /** @type {[string, QueryParams][]} */
  const asks = [["index", IN_SCRATCH], ["whoami", NO_STORE]];
  for (const [op, params] of asks) {
    env.calls.splice(0);
    const r = await gate(env, { op, token: K.ann, params, method: "GET" });
    assert.equal(r.caller?.cls, "ai", op);
    assert.deepEqual([r.caller?.aiCred?.tokenId, r.caller?.aiCred?.principal, r.caller?.viaSession], ["agent-ann", "member:ann", false]);
    const looks = env.calls.filter((c) => c.route === "aicredentiallook");
    assert.deepEqual(looks.map((c) => [c.ns, c.headers["x-bio-credential-sha"], c.params]), [["bio", sha(K.ann), {}]]);
    assert.equal(env.calls.some((c) => c.href.includes(K.ann)), false, "the value never reaches the store");
    assert.ok(!env.calls.some((c) => c.route === "session"), "an agent credential never falls into the session lookup");
  }
  const conf = await gate(env, { op: "whoami", token: K.confined, method: "GET" });
  assert.deepEqual([conf.caller?.cls, conf.caller?.aiCred?.confinedTo, conf.caller?.storeName], ["ai", "scratch", "scratch"]);
  /* aiCredentialPresented: nothing presented, another shape, unknown: no store asked or no credential */
  env.calls.splice(0);
  for (const t of [undefined, hex64(), env.ADMIN_TOKEN, "aik-short"])
    assert.deepEqual(await A.aiCredentialPresented(urlOf({}), env, doAnswer, { credential: presenting(t) }), { cred: null });
  /* R20: an agent credential in the address alone is not read, so not looked up */
  assert.deepEqual(await A.aiCredentialPresented(urlOf({ token: K.ann }), env, doAnswer), { cred: null });
  assert.equal(env.calls.length, 0);
  assert.deepEqual(await A.aiCredentialPresented(urlOf({}), env, doAnswer, { credential: presenting(aik()) }), { cred: null });
  /* session: in bio even when the call addresses scratch; the founder and a member, each resolved into its halves */
  env.calls.splice(0);
  const s = await gate(env, { op: "index", token: S.ann, params: { store: "scratch" }, method: "GET" });
  assert.deepEqual([s.caller?.cls, s.caller?.viaSession, s.caller?.member, s.caller?.viewer, s.caller?.identity, s.caller?.storeName],
                   ["member", true, "ann", "member:ann", "member:ann", "scratch"]);
  assert.deepEqual(env.calls.map((c) => [c.ns, c.route, c.headers["x-bio-session"], c.params]), [["bio", "session", S.ann, {}]]);
  const f = await gate(env, { op: "index", token: S.founder, method: "GET" });
  assert.deepEqual([f.caller?.cls, f.caller?.member, f.caller?.viewer, f.caller?.identity], ["admin", "admin", "admin", "member:admin"]);
  assert.deepEqual(A.resolveSession({ role: "member:cy" }), { viewer: "member:cy", identity: "member:cy", member: "cy" });
  assert.deepEqual(A.resolveSession(null), { viewer: "member:", identity: "member:", member: "" });
  /* silences: unreadable, the store's catch (its correlation carried), and ok not true — for both lookups */
  const corr = "0123abcd-0123-4567-89ab-0123456789ab";
  const silences = [() => new Response("<html>oops"), () => new Response(JSON.stringify({ ok: false, reason: "STORE_INTERNAL_ERROR", correlation: corr }), { status: 500 }),
                    () => new Response(JSON.stringify({ ok: "true", result: {} }))];
  for (const bad of silences) for (const route of ["session", "aicredentiallook"]) {
    const w = world({ answer: (c) => (c.route === route ? bad() : null) });
    const t = route === "session" ? w.S.ann : w.K.ann;
    w.env.calls.splice(0);
    const r = await gate(w.env, { op: "index", token: t, method: "GET" });
    assert.equal(r.silent?.op, route, JSON.stringify(r));
    assert.equal(r.refusal, undefined, "a silence is never a refusal about the caller");
    assert.equal(opCalls(w.env).length, 0);
    if (bad === silences[1]) assert.equal(r.silent?.correlation, corr);
  }
});

test("R7: a caller with no class is refused 401 NOT_AUTHENTICATED (C-38.1), for every gated op (anonymous list, search, projection and image among them)", async () => {
  const { env, S } = world();
  for (const op of ["list", "search", "projection", "image"]) assert.ok(GATED.includes(op), op);
  for (const op of GATED) for (const token of [undefined, "", "nope", hex64(), aik(), `${S.ann}x`]) {
    env.calls.splice(0);
    const body = refused(await gate(env, { op, token }), 401, "NOT_AUTHENTICATED", "C-38.1", [token]);
    assert.equal(opCalls(env).length, 0);
  }
  /* negative controls: a binding class and a session are admitted */
  assert.ok((await gate(env, { op: "index", token: env.ADMIN_TOKEN, method: "GET" })).caller);
  assert.ok((await gate(env, { op: "index", token: S.ann, method: "GET" })).caller);
});

test("R6: both lookups are credentials' (K637): the routes the module asks, `session` and `aicredentiallook`, the token and the digest in the `x-bio-session` and `x-bio-credential-sha` headers that store-door hands to credentials' own op map as `t` and `sha` (K2038), are answered through its `session` (its R5) and `aiCredentialLook` (its R15), and membership's map answers neither; nothing of either is in the address", async () => {
  const { credentialsOps } = await import("../../../src/credentials/index.mjs");
  const { membershipOps } = await import("../../../src/membership/index.mjs");
  const S = hex64(), K = aik();
  /** @type {[string, string | null][]} each arm asked, and the token or digest it was handed */
  const asked = [];
  /* credentials' stand-in: the two arms its map calls here, each taking what the map hands it */
  const c = {
    /** @param {string | null} t */
    session: (t) => { asked.push(["session", t]); return t === S ? { role: "member:ann", capabilities: ["contribute"] } : null; },
    /** @param {{secretSha: string | null}} look */
    aiCredentialLook: ({ secretSha }) => { asked.push(["aiCredentialLook", secretSha]);
      return secretSha === sha(K) ? { found: true, credential: { tokenId: "agent-ann", principal: "member:ann", writes: [],
                                                                  revoked: false, confinedTo: null, taskScope: "t" } }
                                  : { found: false }; },
  };
  /* Each map is handed a stand-in, credentials' the two arms above and membership's none (its map is only asked which
     routes it answers). Both maps state their first parameter as their module's whole class (`Credentials`,
     `Membership`), which no stand-in is, so each stand-in is handed on unstated until the map states the members its
     arms read. */
  /** @param {URL} u */
  const credentialsMap = (stand, u) => credentialsOps(stand, u, null, {});
  /** @param {URL} u */
  const membershipMap = (stand, u) => membershipOps(stand, u, null, {});
  const { env } = world({ answer: async (call) => {
    assert.equal(call.href, `http://do/${call.route}`, "nothing in the address");
    /* store-door's hand-over (its R9): the header's value on the in-process URL */
    const u = new URL(call.href);
    if (call.headers["x-bio-session"]) u.searchParams.set("t", call.headers["x-bio-session"]);
    if (call.headers["x-bio-credential-sha"]) u.searchParams.set("sha", call.headers["x-bio-credential-sha"]);
    const route = credentialsMap(c, u)[call.route];
    assert.ok(route, `credentials answers ${call.route}`);
    assert.equal(membershipMap({}, u)[call.route], undefined, `membership answers no ${call.route}`);
    return new Response(JSON.stringify({ ok: true, result: await route() }));
  } });
  const s = await gate(env, { op: "index", token: S, method: "GET" });
  const sc = s.caller;
  assert.ok(sc && sc.caps);
  assert.deepEqual([sc.cls, sc.viaSession, sc.member, [...sc.caps]], ["member", true, "ann", ["contribute"]]);
  const k = await gate(env, { op: "index", token: K, method: "GET" });
  assert.deepEqual([k.caller?.cls, k.caller?.aiCred?.tokenId], ["ai", "agent-ann"]);
  assert.deepEqual(asked, [["session", S], ["aiCredentialLook", sha(K)]]);
  /* negative controls: an unknown session and an unknown agent credential resolve to no one, through the same routes */
  refused(await gate(env, { op: "index", token: hex64(), method: "GET" }), 401, "NOT_AUTHENTICATED", "C-38.1");
  refused(await gate(env, { op: "index", token: aik(), method: "GET" }), 401, "NOT_AUTHENTICATED", "C-38.1");
});

test("R6: a store that answers a lookup with no result (null) names no credential and no session, so the caller is no one (401 NOT_AUTHENTICATED), never a silence; control: a store that does not answer is a silence", async () => {
  const { env } = world();
  /** @type {DoAnswer} the door's reader of a store that answers the route with a null result */
  const nullResult = async (asked) => { await asked; return { answered: true, result: null }; };
  /** @type {DoAnswer} the door's reader of a store that does not answer */
  const noAnswer = async (asked) => { await asked; return { answered: false, correlation: "c-1" }; };
  const key = aik(), session = hex64();
  assert.deepEqual(await A.aiCredentialPresented(urlOf(), env, nullResult, { credential: presenting(key) }), { cred: null });
  assert.deepEqual(await A.aiCredentialPresented(urlOf(), env, noAnswer, { credential: presenting(key) }),
    { silent: { op: "aicredentiallook", correlation: "c-1" } });
  const index = rowOf("index");
  assert.ok(index.classes !== null, "index is a gated op");
  const asked = { url: urlOf(), env, op: "index", spec: { ...index, classes: index.classes }, method: "GET", presented: { cred: null },
    credential: presenting(session) };
  const admitted = await A.admit({ ...asked, doAnswer: nullResult });
  assert.deepEqual([admitted.refusal?.status, admitted.refusal?.body.reason], [401, "NOT_AUTHENTICATED"]);
  assert.deepEqual((await A.admit({ ...asked, doAnswer: noAnswer })).silent, { op: "session", correlation: "c-1" });
  assert.deepEqual(await A.readerOf(urlOf(), env, "bio", undefined, nullResult, presenting(session)), { viewer: "" });
});
