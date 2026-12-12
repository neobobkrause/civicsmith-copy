/* control-plane: N364's routes (T16, layer 11) and the doorbell's pull (R36). The doorbell's `inboxpull`, `knocksof`,
   `pulledknocks`; capture's `reattest`, `lateattestations`, `captureaccount`, `captureaccounts`; sources'
   `sourcedisclose`, `sourcelink`, `sourceconsent`, `sourceconsentwithdraw`, `sourceof`, `sourcerung`, `sourcereadlog`,
   `sourcepublishable` and the no-account `knockerconsent`; credentials' `signerregister`, `signerrevoke`;
   case-authoring's `publishpreflight`. Each op is driven through `makeFetch(hooks)` for every kind of caller with every
   stamp forged; the pull is driven at the record store's door over a real record (`record.mjs`: node:sqlite behind the
   Durable Object's storage shape, composed from earlier modules), with the doorbell and capture real. Since T42 these
   tests read `doorbell`'s exports, never capture's copy of the doorbell (N826, K2656), so capture's delete is clean. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { O, M, world, call, opCalls, hex64, aik, cred, member, refused, FORGED, QUERY_STAMPS, BODY_STAMPS, at, obj, str } from "./harness.mjs";
/** @import { Named, SendObject, World } from "./harness.mjs" */
/** @import { TestHost } from "./record.mjs" */
/** @import { InboxItem, NoSuchKnock } from "../../../src/doorbell/index.mjs" */
/** @import { PullFileAnswer, PullPackage } from "../../../src/store-door/pull.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
import { staleBaseRefusal } from "../promotion/fixtures.mjs";
const D = await import("../../../src/store-door/dispatch.mjs");
const { record: fixture } = await import("./record.mjs");
const P = await import("../../../src/store-door/pull.mjs");
const { doorbellOf, PULL_WITHIN_FAILED_DETAIL } = await import("../../../src/doorbell/index.mjs");
const { provenanceOf } = await import("../../../src/provenance/index.mjs");
const { recordOf } = await import("../../../src/record-core/index.mjs");
const { SOURCES_CHECKS } = await import("../../../src/sources/checks.mjs");
const { aiReachesAsMember } = await import("../../../src/admission/index.mjs");

const { OPS, SESSION_OPS, NEEDS } = O;
/* Left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"): the stand-in instance an owner's ops map is
   built over where only its names are read, the stand-in store `dispatch` is handed (store-door states the whole store it serves) and
   what its door answers over it (store-door's answer, read by its reader), the
   provenance document a bundle of the record holds, read back from its text (its reader is the owner's), and the fault the promotion spy
   hands back in promotion's place. */
/** @param v */
const unstated = (v) => v;
/** A caller: its name, credential and query, the namespace it lands in, whether it is a session, and what each stamp reads for it.
 *  @typedef {{name: string, token: string | undefined, params: Named, ns: string, session: boolean, viewer: string, identity: string, by: string, author: string}} Caller */
/** An op's spec as the table holds it. @typedef {{classes: string[], machineClasses?: string[], mutating: boolean}} Spec */

/* The callers, and what each stamp reads for each of them. */
/** @returns {{w: World, agent: string, list: Caller[]}} */
function callers() {
  const agent = aik();
  const w = world({ creds: { [agent]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: Object.keys(OPS) }) } });
  /** @param {string} c @param {string | undefined} token @param {Named} [params] @returns {Caller} */
  const bind = (c, token, params = {}) => ({ name: c, token, params, ns: params.store ?? "bio", session: false,
    viewer: `class:${c}`, identity: `class:${c}`, by: `class:${c}`, author: `token:${c}` });
  return { w, agent, list: [
    bind("admin", w.env.ADMIN_TOKEN), bind("probe", w.env.PROBE_TOKEN, { store: "scratch" }),
    { name: "founder", token: w.S.founder, params: {}, ns: "bio", session: true, viewer: "admin", identity: "member:admin",
      by: "admin", author: "admin" },
    { name: "ann", token: w.S.ann, params: {}, ns: "bio", session: true, viewer: "member:ann", identity: "member:ann",
      by: "ann", author: "ann" },
    { name: "agent", token: agent, params: {}, ns: "bio", session: false, viewer: "member:ann", identity: "member:ann",
      by: "class:ai", author: "token:ai" },
  ] };
}

/* Each gated op: its spec, its capability row (undefined: none), the store route it reaches, and its stamps. */
/** @type {Spec} */
const READ = { classes: ["admin", "member", "probe"], mutating: false };
/** @type {Spec} */
const ACT = { classes: ["admin", "member", "probe"], mutating: true };
/** @type {Spec} */
const SESSION_ACT = { classes: ["admin", "member"], machineClasses: [], mutating: true };
/** @type {Spec} */
const SESSION_READ = { classes: ["admin", "member"], machineClasses: [], mutating: false };
/** @param {Caller} c @returns {Named} */
const byOnly = (c) => ({ by: c.by });
/** @param {Caller} c @returns {Named} */
const viewerOnly = (c) => ({ viewer: c.viewer });
/** @returns {Named} */
const none = () => ({});
/** @type {{readonly [op: string]: [Spec, string | null, string, (c: Caller) => Named]}} */
const ROUTES = {
  inboxpull:             [SESSION_ACT, "contribute", "inboxpullfile", (c) => ({ by: c.by, identity: c.identity, viewer: c.viewer })],
  knocksof:              [SESSION_READ, null, "knocksof", none],
  pulledknocks:          [SESSION_READ, null, "pulledknocks", none],
  reattest:              [ACT, "contribute", "reattest", byOnly],
  lateattestations:      [READ, null, "lateattestations", none],
  captureaccount:        [ACT, "contribute", "captureaccount", byOnly],
  captureaccounts:       [READ, null, "captureaccounts", viewerOnly],
  sourcedisclose:        [ACT, "contribute", "sourcedisclose", byOnly],
  sourcelink:            [ACT, "contribute", "sourcelink", byOnly],
  sourceconsent:         [ACT, "contribute", "sourceconsent", byOnly],
  sourceconsentwithdraw: [ACT, "contribute", "sourceconsentwithdraw", byOnly],
  sourceof:              [READ, null, "sourceof", viewerOnly],
  sourcerung:            [READ, null, "sourcerung", viewerOnly],
  sourcereadlog:         [READ, null, "sourcereadlog", viewerOnly],
  sourcepublishable:     [READ, null, "sourcepublishable", none],
  signerregister:        [SESSION_ACT, null, "signerregister", byOnly],
  signerrevoke:          [SESSION_ACT, null, "signerrevoke", byOnly],
  publishpreflight:      [READ, null, "publishpreflight", (c) => ({ viewer: c.viewer, author: c.author })],
};
/** @param {Spec} spec @param {Caller} c @returns {boolean} */
const admits = (spec, c) => (c.session ? spec.classes.includes(c.session && c.name === "founder" ? "admin" : "member")
  : c.name === "agent" ? !Array.isArray(spec.machineClasses) && spec.classes.includes("member")
  : (Array.isArray(spec.machineClasses) ? spec.machineClasses : spec.classes).includes(c.name));
/* Every name a stamp could carry, so a stamp the op does not declare is seen to be absent. */
const STAMP_NAMES = [...new Set([...QUERY_STAMPS, "proposedBy", "principal", "owner", "member", "mintedBy", "proposer"])];

test("R2 (N364; op-declarations R6, R56): each new op has its spec — the table K558 names — and is forwarded to the store's route (the pull to its own), in the namespace the caller lands in, the caller's own parameters and body whole", async () => {
  assert.equal(Object.keys(ROUTES).length, 18);
  for (const [op, [spec, needs]] of Object.entries(ROUTES)) {
    assert.deepEqual(OPS[op], spec, op);
    assert.deepEqual([Object.hasOwn(NEEDS, op), NEEDS[op]], [true, needs], `${op}: its NEEDS row`);
    /* (T47; op-declarations R56; K3150) `sourceof` and `sourcerung`, reads, are in both session sets too, so a member's
       session reads a pulled knock's source and its rung; (K3041) so are publish's screen reads */
    const inSessions = spec.mutating || ["sourceof", "sourcerung", "statementack", "reviewcomment", "publishpreflight",
                                         "publishtensions"].includes(op);
    assert.equal(SESSION_OPS.member.has(op) && SESSION_OPS.admin.has(op), inSessions,
                 `${op}: both session sets exactly when it writes, or is one of the reads T47 adds to them`);
  }
  /* the no-account consent: public, mutating, no capability row, as `knock` */
  assert.deepEqual([OPS.knockerconsent, Object.hasOwn(NEEDS, "knockerconsent")], [{ classes: null, mutating: true }, false]);
  const { w, list } = callers();
  let reached = 0;
  for (const c of list) for (const [op, [spec, , route]] of Object.entries(ROUTES)) {
    if (!admits(spec, c)) continue;
    w.env.calls.length = 0;
    const r = await call(w.env, { op, token: c.token, params: { ...c.params, capture: "C1" }, method: "POST", body: { note: "kept" } });
    assert.equal(r.status, 200, `${op}/${c.name}: ${r.text.slice(0, 200)}`);
    const inner = opCalls(w.env);
    assert.deepEqual(inner.map((x) => [x.route, x.ns]), [[route, c.ns]], `${op}/${c.name}`);
    const [first] = inner;
    assert.ok(first, `${op}/${c.name}: forwarded`);
    assert.equal(first.params.capture, "C1", `${op}: the caller's own parameters reach the route`);
    assert.equal(at(first.body, "note"), "kept", `${op}: the caller's own body reaches the route`);
    assert.equal(at(r.json, "store"), c.ns);
    reached++;
  }
  assert.ok(reached > 70, String(reached));
});

test("R17, R29 (N364): each new op's declared stamps are the server's value from the credential, for every kind of caller it admits, whatever the caller sent in the query or the body; a stamp the op does not declare is not set", async () => {
  const { w, list } = callers();
  const forgedQ = Object.fromEntries(STAMP_NAMES.map((k) => [k, FORGED]));
  const forgedB = Object.fromEntries([...STAMP_NAMES, ...BODY_STAMPS].map((k) => [k, FORGED]));
  let checked = 0;
  for (const c of list) for (const [op, [spec, , , stamps]] of Object.entries(ROUTES)) {
    if (!admits(spec, c)) continue;
    const want = stamps(c);
    /** @type {[Named, SendObject][]} */
    const sendings = [[c.params, {}], [{ ...c.params, ...forgedQ }, forgedB]];
    for (const [params, body] of sendings) {
      w.env.calls.length = 0;
      await call(w.env, { op, token: c.token, params, method: "POST", body });
      const [inner] = opCalls(w.env);
      const where = `${op} for ${c.name}${params === c.params ? "" : " (forged)"}`;
      assert.ok(inner, `${where}: forwarded`);
      for (const k of STAMP_NAMES) {
        /** @type {string | null} */
        const got = inner.params[k] ?? null;
        if (Object.hasOwn(want, k)) { assert.equal(got, want[k], `${where}: ?${k}`); checked++; }
        else if (QUERY_STAMPS.includes(k)) assert.notEqual(got, FORGED, `${where}: ?${k} carries the caller's value`);
        if (!Object.hasOwn(want, k) && params === c.params) assert.equal(got, null, `${where}: ?${k} is not this op's stamp`);
      }
      for (const k of BODY_STAMPS) assert.notEqual(inner.body === null ? undefined : at(inner.body, k), FORGED, `${where}: #${k}`);
    }
  }
  assert.ok(checked > 60, String(checked));
});

test("R28 (N364; admission R8–R11): the pull, the knock reads and a member's own key are a session's alone — every bearer CLASS_FORBIDDEN, an agent AI_BEYOND_TASK_SCOPE; the writes need contribute (NOT_CAPABLE), the reads and the own-key acts nothing; nothing is forwarded on a refusal, and each has its negative control", async () => {
  const bare = hex64(), narrow = aik();
  const { env, S, A } = world({ sessions: { [bare]: member("bea", []) },
                                creds: { [narrow]: cred({ tokenId: "agent-narrow", writes: ["cite"] }) } });
  const wide = aik();
  const w2 = world({ creds: { [wide]: cred({ tokenId: "agent-wide", writes: Object.keys(OPS) }) } });
  /** @type {[string, string | undefined, Named][]} */
  const bearers = [["admin", env.ADMIN_TOKEN, {}], ["probe", env.PROBE_TOKEN, { store: "scratch" }], ["daemon", env.DAEMON_TOKEN, {}]];
  for (const [op, [spec, needs]] of Object.entries(ROUTES)) {
    const sessionOnly = Array.isArray(spec.machineClasses);
    for (const [c, token, params] of bearers) {
      if (!sessionOnly && c !== "daemon") continue;
      env.calls.length = 0;
      const r = await call(env, { op, token, params, method: "POST", body: {} });
      refused(r, 403, "CLASS_FORBIDDEN", "C-38.2");
      assert.equal(opCalls(env).length, 0, `${op}/${c}: forwarded`);
    }
    /* admission R5 (T36, K2166): the retired shared member key reaches none of them, and nothing is forwarded */
    env.calls.length = 0;
    refused(await call(env, { op, token: env.MEMBER_TOKEN, method: "POST", body: {} }), 401, "MEMBER_TOKEN_RETIRED", "C-38.11");
    assert.equal(opCalls(env).length, 0, `${op}/the retired member key: forwarded`);
    if (sessionOnly) {
      /* an agent, even one declaring every write, reaches none of them */
      w2.env.calls.length = 0;
      refused(await call(w2.env, { op, token: wide, method: "POST", body: {} }), 403, "AI_BEYOND_TASK_SCOPE", "C-29.6");
      assert.equal(opCalls(w2.env).length, 0);
      assert.equal(aiReachesAsMember(OPS[op], op), false, op);
    } else if (spec.mutating) {
      /* an agent not declaring the write is refused; negative control: the wide one is admitted */
      env.calls.length = 0;
      refused(await call(env, { op, token: narrow, method: "POST", body: {} }), 403, "AI_BEYOND_TASK_SCOPE", "C-29.6");
      assert.equal(opCalls(env).length, 0);
      assert.equal((await call(w2.env, { op, token: wide, method: "POST", body: {} })).status, 200, op);
    } else if (["sourceof", "sourcerung"].includes(op)) {
      /* admission R26 (K3299): these two answer who a source is, so a member's reach alone never admits an `ai` credential:
         the narrow agent is refused; negative control: an agent whose scope names the op reads it */
      env.calls.length = 0;
      refused(await call(env, { op, token: narrow, method: "POST", body: {} }), 403, "AI_BEYOND_TASK_SCOPE", "C-29.6");
      assert.equal(opCalls(env).length, 0, `${op}: a read by the narrow agent forwarded`);
      assert.equal((await call(w2.env, { op, token: wide, method: "POST", body: {} })).status, 200, `${op}: a read by an agent naming it`);
    } else assert.equal((await call(env, { op, token: narrow, method: "POST", body: {} })).status, 200, `${op}: a read by the narrow agent`);
    if (needs) {
      env.calls.length = 0;
      const r = await call(env, { op, token: bare, method: "POST", body: {} });
      refused(r, 403, "NOT_CAPABLE", "C-38.5");
      assert.deepEqual([at(r.json, "needs"), at(r.json, "held")], [needs, []]);
      assert.equal(opCalls(env).length, 0);
    } else assert.equal((await call(env, { op, token: bare, method: "POST", body: {} })).status, 200, `${op}: needs no capability`);
    /* the sessions: a member holding contribute and the founder are admitted and forwarded */
    for (const token of [S.ann, S.founder]) {
      env.calls.length = 0;
      assert.equal((await call(env, { op, token, method: "POST", body: {} })).status, 200, op);
      assert.equal(opCalls(env).length, 1, op);
    }
  }
  assert.ok(A);
});

test("R36 (N364; doorbell R3, R13): the inbox's `inboxresolve` with status `pulled` is routed as op=inboxpull — the pull's gates, stamps and route — while its other statuses stay `inboxresolve`'s; the pull's refusal answers at its own status", async () => {
  const { env, S } = world();
  /* a session: the pull's route, with the pull's stamps, the body whole */
  /** @type {[string, string, string, string][]} */
  const sessions = [[S.ann, "ann", "member:ann", "member:ann"], [S.founder, "admin", "member:admin", "admin"]];
  for (const [token, by, identity, viewer] of sessions) {
    env.calls.length = 0;
    const r = await call(env, { op: "inboxresolve", token, params: { by: FORGED, identity: FORGED, viewer: FORGED }, method: "POST",
                                body: { knockId: "KNOCK-1", status: "pulled", by: FORGED } });
    assert.equal(r.status, 200);
    const [inner] = opCalls(env);
    assert.ok(inner);
    assert.deepEqual([inner.route, inner.params.by, inner.params.identity, inner.params.viewer], ["inboxpullfile", by, identity, viewer]);
    assert.deepEqual(inner.body, { knockId: "KNOCK-1", status: "pulled", by: FORGED });
  }
  /* a bearer meets the pull's fence, and nothing is forwarded */
  for (const token of [env.ADMIN_TOKEN, env.DAEMON_TOKEN]) {
    env.calls.length = 0;
    const r = await call(env, { op: "inboxresolve", token, method: "POST", body: { knockId: "KNOCK-1", status: "pulled" } });
    refused(r, 403, "CLASS_FORBIDDEN", "C-38.2");
    assert.equal(at(r.json, "op"), "inboxpull");
    assert.equal(opCalls(env).length, 0);
  }
  /* admission R5 (T36, K2166): the retired shared member key is refused before the pull's fence, nothing forwarded */
  env.calls.length = 0;
  refused(await call(env, { op: "inboxresolve", token: env.MEMBER_TOKEN, method: "POST", body: { knockId: "KNOCK-1", status: "pulled" } }),
          401, "MEMBER_TOKEN_RETIRED", "C-38.11");
  assert.equal(opCalls(env).length, 0);
  /* negative controls: another status, or a body that is not JSON, stays inboxresolve's (its route and its body `by`) */
  /** @type {[SendObject | string, string][]} */
  const others = [[{ knockId: "KNOCK-1", status: "discarded" }, "inboxresolve"], [{ knockId: "KNOCK-1", status: "new" }, "inboxresolve"],
                  ['{"status":"pulled"', "inboxresolve"]];
  for (const [body, route] of others) {
    for (const token of [S.ann, env.ADMIN_TOKEN]) {
      env.calls.length = 0;
      await call(env, { op: "inboxresolve", token, method: "POST", body });
      assert.deepEqual(opCalls(env).map((c) => c.route), [route], JSON.stringify(body));
      if (typeof body === "object") assert.equal(at(opCalls(env)[0]?.body, "by"), token === S.ann ? "ann" : "token:admin");
    }
  }
  /* the pull's refusal status: its hint, else 200 inside the envelope */
  /** @type {[SendObject, number][]} */
  const answers = [[{ ok: false, reason: "KNOCK_DISCARDED", status: 409 }, 409], [{ ok: false, reason: "NO_SUCH_KNOCK", status: 404 }, 404],
                                  [{ ok: false, reason: "X", status: 200 }, 200], [{ ok: false, reason: "X", status: "409" }, 200],
                   [{ ok: true, existed: false, bundle: { bundleId: "INFO-1" } }, 200]];
  for (const [result, status] of answers) {
    const v = world({ answer: (c) => (c.route === "inboxpullfile" ? new Response(JSON.stringify({ ok: true, result })) : null) });
    const r = await call(v.env, { op: "inboxpull", token: v.S.ann, method: "POST", body: { knockId: "K" } });
    assert.equal(r.status, status, JSON.stringify(result));
    assert.deepEqual([at(r.json, "ok"), at(at(r.json, "result"), "reason"), at(r.json, "store")], [true, result.reason, "bio"]);
  }
});

test("R5, R17, R22, R23 (N364; sources R11): op=knockerconsent is public and pinned to bio; the connecting address and the instant are the server's stamps; only the act's four fields reach the store; a rate refusal answers 429 as the knock's, any other failure 403 carrying sources' row, a silence 502", async () => {
  const { env, S } = world();
  const t0 = Date.now();
  for (const token of [undefined, S.ann, env.ADMIN_TOKEN, "junk"]) {
    env.calls.length = 0;
    const r = await call(env, { op: "knockerconsent", token, method: "POST", headers: { "cf-connecting-ip": "203.0.113.9" },
      params: { source: "198.51.100.1", now: "1", by: FORGED },
      body: { knockerSecret: "s".repeat(24), entry: "E-1", audience: "public", withdraw: true,
              sourceAddress: "198.51.100.1", now: 1, by: FORGED, extra: "dropped" } });
    assert.equal(r.status, 200, r.text);
    const [inner] = opCalls(env);
    assert.ok(inner);
    assert.deepEqual([inner.ns, inner.route, inner.params.source], ["bio", "knockerconsent", "203.0.113.9"]);
    assert.ok(Number(inner.params.now) >= t0 && Number(inner.params.now) <= Date.now(), inner.params.now);
    assert.deepEqual(Object.keys(inner.params).sort(), ["now", "source"]);
    assert.deepEqual(inner.body, { knockerSecret: "s".repeat(24), entry: "E-1", audience: "public", withdraw: true });
  }
  /* withdraw is passed only when sent; no connecting address is `unknown` */
  env.calls.length = 0;
  await call(env, { op: "knockerconsent", method: "POST", body: { knockerSecret: "x", entry: "E", audience: "group" } });
  assert.deepEqual([opCalls(env)[0]?.body, opCalls(env)[0]?.params.source], [{ knockerSecret: "x", entry: "E", audience: "group" }, "unknown"]);
  /* pinned: store=scratch is refused and nothing is read; a GET is 405 */
  env.calls.length = 0;
  refused(await call(env, { op: "knockerconsent", params: { store: "scratch" }, method: "POST", body: {} }), 400, "NAMESPACE_PINNED", "C-78.2");
  const g = await call(env, { op: "knockerconsent", method: "GET" });
  assert.deepEqual([g.status, at(g.json, "ok")], [405, false]);
  assert.equal(env.calls.length, 0);
  /* the answers */
  /** @param {SendObject} result @param {number} [status] */
  const answering = (result, status = 200) => world({ answer: (c) => (c.route === "knockerconsent" ? new Response(JSON.stringify(result), { status }) : null) });
  const rate = answering({ ok: true, result: { ok: false, reason: "RATE_IP", stated: "too many from here" } });
  const rr = await call(rate.env, { op: "knockerconsent", method: "POST", body: {} });
  assert.deepEqual([rr.status, at(rr.json, "reason"), at(rr.json, "stated")], [429, "RATE_IP", "too many from here"]);
  const bad = answering({ ok: true, result: { ok: false, reason: "SECRET_NOT_RECOGNISED" } });
  const br = await call(bad.env, { op: "knockerconsent", method: "POST", body: {} });
  refused(br, 403, "SECRET_NOT_RECOGNISED", SOURCES_CHECKS.SECRET_NOT_RECOGNISED.check);
  assert.equal(at(br.json, "translation"), SOURCES_CHECKS.SECRET_NOT_RECOGNISED.translation);
  assert.deepEqual(M.dec49Row("SECRET_NOT_RECOGNISED"), { check: "C-121.6", translation: SOURCES_CHECKS.SECRET_NOT_RECOGNISED.translation });
  const ok = answering({ ok: true, result: { ok: true, entry: "E-1", audience: "public", statement: "s" } });
  const or = await call(ok.env, { op: "knockerconsent", method: "POST", body: {} });
  assert.deepEqual([or.status, or.json], [200, { ok: true, entry: "E-1", audience: "public", statement: "s" }]);
  const silent = answering({ ok: false, error: "Error: boom /srv/x.mjs:1" }, 500);
  const sr = await call(silent.env, { op: "knockerconsent", method: "POST", body: {} });
  refused(sr, 502, "STORE_DID_NOT_ANSWER", "C-69.2");
  assert.equal(sr.text.includes("boom"), false);
  const own = answering({ ok: false, reason: "BAD_JSON", detail: "d" }, 400);
  assert.equal((await call(own.env, { op: "knockerconsent", method: "POST", body: {} })).status, 400);
});

test("R2, R17 (N364; case-authoring R34, R35): op=publish's body carries `selfAttested` whole to the store, and op=publishpreflight carries op=publish's stamps and body", async () => {
  const { env, S } = world();
  const selfAttested = [{ capture: "a".repeat(64), reason: "the source took the page down" }];
  for (const op of ["publish", "publishpreflight"]) {
    env.calls.length = 0;
    await call(env, { op, token: S.ann, params: { author: FORGED, viewer: FORGED }, method: "POST", body: { target: "INQ-1", selfAttested } });
    const [inner] = opCalls(env);
    assert.ok(inner);
    assert.deepEqual([inner.route, inner.params.author, inner.params.viewer], [op === "publish" ? "publishcase" : "publishpreflight", "ann", "member:ann"]);
    assert.deepEqual(inner.body, { target: "INQ-1", selfAttested });
  }
});

test("R27 (N364, N379): the new reads that carry an id and reach a store route are classified — publishpreflight names the publishing project (the door answers existence first), the knock, capture and source reads name none, with the reason", async () => {
  const { PROJECT_NAMING_READS: NAMES, PROJECT_NAMING_READS_NOT: NOT } = D;
  assert.deepEqual(NAMES.publishpreflight, ["project"]);
  /* sources' reads are store routes of this door since N379, so they are classified with the knock and capture reads */
  /* the reads of the three owners' own maps (doorbell's, capture's, sources'), by the spec table: those this door classifies
     as naming no project are the knock, capture and source reads, derived from the owners' declarations, not typed here */
  const U = new URL("http://do/");
  const owned = [...Object.keys((await import("../../../src/doorbell/index.mjs")).doorbellOps(unstated({}), U, null)),
                 ...Object.keys((await import("../../../src/capture/index.mjs")).captureOps(unstated({}), U, null, {})),
                 ...Object.keys((await import("../../../src/sources/index.mjs")).sourcesOps(unstated({}), U, null))];
  const classified = [...new Set(owned)].filter((op) => O.OPS[op]?.mutating === false && Object.hasOwn(NOT, op));
  for (const op of [...O.SOURCE_READS, "knocksof", "lateattestations"]) assert.ok(classified.includes(op), `${op} is classified`);
  for (const op of classified) {
    assert.equal(typeof NOT[op], "string", op);
    assert.equal(Object.hasOwn(NAMES, op), false, op);
  }
  const PR = "PROJ-seen";
  /** @type {number[]} */
  const ran = [];
  const store = unstated({ routes: () => ({ publishpreflight: () => { ran.push(1); return { answered: true }; } }),
                  membership: () => ({ visibilityOf: (/** @type {string} */ id) => (id === PR ? "discoverable" : "hidden"),
                                       existenceAct: (/** @type {string} */ id) => (id === PR ? { ok: false, reason: "PROJECT_SEEN_NOT_A_PARTICIPANT", project: id } : null) }) });
  const r = unstated(await (await D.dispatch(new Request(`http://do/publishpreflight?viewer=member:ann&project=${PR}`), store)).json());
  assert.deepEqual([r.result.reason, ran], ["PROJECT_SEEN_NOT_A_PARTICIPANT", []]);
  /* negative control: a project not shown at existence falls through to the route */
  const r2 = unstated(await (await D.dispatch(new Request("http://do/publishpreflight?viewer=member:ann&project=PROJ-other"), store)).json());
  assert.deepEqual([r2.result, ran], [{ answered: true }, [1]]);
});

/* ---- the record store's door, over a real record ---- */

/* The record is `record.mjs`' (K856): composed from earlier modules, the door this module's `dispatch`. */
async function record() {
  const r = await fixture();
  /** A knock as the door answers it: its answer, its id and its digest (the door's own JSON, R2 case 6). @param {string} [text] @param {SendObject} [extra] */
  const knock = async (text = "material for the group", extra = {}) => {
    const k = obj(at((await r.go("knock?source=203.0.113.9", "POST", { content: text, note: "please look", contact: "knocker@example.org", now: Date.now(), ...extra })).json, "result"));
    return { ok: k.ok, knockId: str(k.knockId), sha256: str(k.sha256), bytes: k.bytes };
  };
  /** A knock's row as the doorbell holds it, none for a knock it does not hold. @param {string} knockId @returns {InboxItem | undefined} */
  const state = (knockId) => {
    /** @type {{ok: true, item: InboxItem} | NoSuchKnock} */
    const got = doorbellOf(r.ctx).inboxGet(knockId);
    return "item" in got ? got.item : undefined;
  };
  return { ...r, knock, state };
}
const SESSION = "by=ann&identity=member:ann&viewer=member:ann";
/** A text file of a bundle the record holds; the file is there and is text. @param {TestHost} ctx @param {string} bundleId @param {string} path @returns {string} */
const fileText = (ctx, bundleId, path) => {
  const file = recordOf(ctx).readFile(bundleId, path);
  assert.ok(file && "text" in file, `${path} is a text file of ${bundleId}`);
  return file.text;
};
/** The blob a file of a bundle points to, as a plain read gives it (none for a text file). @param {TestHost} ctx @param {string} bundleId @param {string} path */
const fileBlob = (ctx, bundleId, path) => {
  const file = recordOf(ctx).readFile(bundleId, path);
  assert.ok(file, `${path} is a file of ${bundleId}`);
  return "blobSha" in file ? file.blobSha : undefined;
};
/** A pull's answer member by member, each as a plain read gives it, whichever of store-door's stated variants it is (none where the
 *  variant has none). @param {PullFileAnswer} a */
const pullView = (a) => ({ ok: a.ok, existed: "existed" in a ? a.existed : undefined, capture: "capture" in a ? a.capture : undefined,
  bundle: "bundle" in a ? a.bundle : undefined, pulled_at: "pulled_at" in a ? a.pulled_at : undefined, document: "document" in a ? a.document : undefined,
  reason: "reason" in a ? a.reason : undefined, status: "status" in a ? a.status : undefined, knockId: "knockId" in a ? a.knockId : undefined,
  detail: "detail" in a ? a.detail : undefined });
/* store-door states each member of the pull's answer for some of its variants only, so a member read here is of no stated kind;
   the members within it are read as a plain read reads them (store-door's reader would state them). */
/** A bundle's id within a pull's answer. @param {unknown} v */
const idOf = (v) => (typeof v === "object" && v !== null && "bundleId" in v ? v.bundleId : undefined);
/** A pulled document's file. @param {unknown} d */
const docFile = (d) => (typeof d === "object" && d !== null && "file" in d ? d.file : undefined);
/** A pulled document's capture's actor. @param {unknown} d */
const docActor = (d) => {
  const capture = typeof d === "object" && d !== null && "capture" in d ? d.capture : undefined;
  return typeof capture === "object" && capture !== null && "actor" in capture ? capture.actor : undefined;
};
/** The text of a file of a pull's package. @param {PullPackage} pkg @param {string} path */
const packageText = (pkg, path) => { const file = pkg.files.find((x) => x.path === path); return file && "text" in file ? file.text : undefined; };
/* What the record holds of a knock's pull: the knock's row, its receipt, and a bundle holding its capture. */
/** @param {{ctx: TestHost, state: (knockId: string) => InboxItem | undefined}} r @param {string} knockId @param {string} sha */
const heldOf = (r, knockId, sha) => {
  const k = r.state(knockId);
  assert.ok(k, `${knockId} is held`);
  return { status: k.status, capture_sha: k.capture_sha ?? null, pulled_by: k.pulled_by ?? null,
           receipt: provenanceOf(r.ctx).registerHolds({ sha }).acquired, home: provenanceOf(r.ctx).homeOf(sha) };
};

test("R36, R26 (N364, N381): the pull is a route of the record store's door, beside the doorbell's own — refused by the doorbell (no puller, no such knock, a discarded knock), nothing is written; admitted, it files the knock end to end with the real capture, provenance and promotion: one new information bundle at collected, the puller its author, holding the capture, no contact in it", async () => {
  const r = await record();
  const k = await r.knock();
  assert.equal(k.ok, true);
  const before = heldOf(r, k.knockId, k.sha256);
  assert.deepEqual(before, { status: "new", capture_sha: null, pulled_by: null, receipt: false, home: null });
  const bundles = () => recordOf(r.ctx).listBundles().ids;
  /* the doorbell's refusals: its own words, nothing written */
  /** @type {[string, SendObject, string][]} */
  const refusals = [[`inboxpullfile?identity=member:ann&viewer=member:ann`, { knockId: k.knockId }, "NO_PULLER"],
                    [`inboxpullfile?${SESSION}`, { knockId: "KNOCK-none" }, "NO_SUCH_KNOCK"]];
  for (const [path, body, reason] of refusals) {
    const a = await r.go(path, "POST", body);
    assert.deepEqual([a.status, at(a.json, "ok"), at(at(a.json, "result"), "ok"), at(at(a.json, "result"), "reason")], [200, true, false, reason]);
    assert.deepEqual(heldOf(r, k.knockId, k.sha256), before);
  }
  const d = await r.knock("another");
  /* doorbell R3 (DEC-88 (2)): every resolve takes the member's reason */
  const resolved = doorbellOf(r.ctx).inboxResolve({ knockId: d.knockId, status: "discarded", by: "ann", reason: "not for us" });
  assert.equal("ok" in resolved ? resolved.ok : undefined, true);
  const da = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: d.knockId });
  assert.equal(at(at(da.json, "result"), "reason"), "KNOCK_DISCARDED");
  assert.equal(heldOf(r, d.knockId, d.sha256).receipt, false);
  assert.deepEqual(bundles(), []);
  /* N381: the real promotion admits doorbell R13's own document, so one pull files the knock */
  const p = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: k.knockId });
  assert.equal(at(at(p.json, "result"), "ok"), true, JSON.stringify(p.json).slice(0, 400));
  const bundle = obj(at(at(p.json, "result"), "bundle"));
  const bundleId = str(bundle.bundleId);
  assert.match(bundleId, /^INFO-\d{4}-0001-doorbell-knock$/);
  assert.match(str(bundle.bundleSha), /^[0-9a-f]{64}$/);
  assert.equal("within" in obj(at(p.json, "result")), false, "the seam's answer is carried as `bundle`, not beside it");
  assert.deepEqual(bundles(), [bundle.bundleId]);
  const held = heldOf(r, k.knockId, k.sha256);
  assert.deepEqual([held.status, held.capture_sha, held.pulled_by, held.receipt, held.home?.bundleId],
                   ["pulled", k.sha256, "ann", true, bundle.bundleId]);
  const head = recordOf(r.ctx).head(bundleId);
  assert.ok(head);
  assert.deepEqual([head.type, head.currentState, head.bundleSha], ["information", "collected", bundle.bundleSha]);
  const md = fileText(r.ctx, bundleId, "bundle.md");
  assert.match(md, /^current_state: collected$/m);
  assert.match(md, / \| Collected \| ann$/m, "the puller is the bundle's author");
  const prov = unstated(JSON.parse(fileText(r.ctx, bundleId, "data/provenance.json")));
  assert.deepEqual([prov.documents[0].capture.actor, prov.documents[0].origin.kind, prov.documents[0].capture.sha256],
                   ["ann", "doorbell", k.sha256]);
  assert.deepEqual(fileBlob(r.ctx, bundleId, prov.documents[0].file), k.sha256);
  for (const f of ["bundle.md", "data/provenance.json"])
    assert.equal(fileText(r.ctx, bundleId, f).includes("knocker@example.org"), false, `no contact in ${f}`);
  assert.equal(JSON.stringify(p.json).includes("knocker@example.org"), false, "no contact in the answer");
  /* a repeated pull answers the same bundle and files nothing more */
  const again = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: k.knockId });
  assert.deepEqual([at(at(again.json, "result"), "ok"), at(at(again.json, "result"), "existed"), at(at(again.json, "result"), "bundle")],
                   [true, true, { bundleId: bundle.bundleId, bundleSha: null, existed: true }]);
  assert.deepEqual(bundles(), [bundle.bundleId]);
  /* negative control: the doorbell's own route, called directly, pulls a knock and files no bundle; the door's next pull of
     it promotes it, because no bundle holds its capture */
  const e = await r.knock("pulled around the door");
  const c = await r.go("inboxpull?by=ann", "POST", { knockId: e.knockId });
  assert.equal(at(at(c.json, "result"), "ok"), true);
  assert.deepEqual([heldOf(r, e.knockId, e.sha256).status, heldOf(r, e.knockId, e.sha256).home], ["pulled", null]);
  const f = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: e.knockId });
  assert.deepEqual([at(at(f.json, "result"), "ok"), at(at(f.json, "result"), "existed")], [true, true]);
  assert.equal(heldOf(r, e.knockId, e.sha256).home?.bundleId, at(at(at(f.json, "result"), "bundle"), "bundleId"));
  assert.equal(bundles().length, 2);
});

/* The record's own promotion (`record.mjs`), watched: what reaches it, and when. A verdict other than `true` stands in front of
   it as a fault or refusal before it is asked (a fault injection); `true` hands the package to the real promotion. */
/** @param {{promotion: {promote: (pkg: PullPackage) => PromoteAnswer}}} r @param {(at: number, pkg: PullPackage) => unknown} decide */
function promotionSpy(r, decide) {
  /** @type {PullPackage[]} */
  const seen = [];
  return {
    seen,
    /** @param {PullPackage} pkg @returns {PromoteAnswer} */
    promote(pkg) {
      const at = seen.length;
      seen.push(pkg);
      const verdict = decide(at, pkg);
      if (verdict === "throw") throw new Error("a store fault");
      if (verdict !== true) return unstated(verdict);
      return r.promotion.promote(pkg);
    },
  };
}
/** @param {{ctx: TestHost}} r */
const filedBundles = (r) => recordOf(r.ctx).listBundles().ids;

test("R36 (N364, N380, N386): one pull files the capture and promotes its document as a new information bundle at collected, the puller its author — the promotion asked once, inside the pull; the instant is the second the pull was made; no contact reaches the bundle", async () => {
  const r = await record();
  const k = await r.knock("the minutes they did not publish");
  const promotion = promotionSpy(r, () => true);
  let homes = 0;
  const deps = { doorbell: doorbellOf(r.ctx), promotion, record: recordOf(r.ctx), provenance: { homeOf: (/** @type {string} */ sha) => { homes++; return provenanceOf(r.ctx).homeOf(sha); } } };
  const now = () => Date.parse("2026-09-30T12:34:56.789Z");
  const a = await P.pullAndFile(deps, { knockId: k.knockId, by: "ann", identity: "member:ann", viewer: "member:ann", now });
  const av = pullView(a);
  assert.equal(av.ok, true, JSON.stringify(a).slice(0, 300));
  assert.equal(av.existed, false);
  assert.deepEqual(av.capture, { sha256: k.sha256, bytes: k.bytes });
  /* N380: one promotion, the one inside the pull; no dry run */
  assert.equal(promotion.seen.length, 1);
  const [real] = promotion.seen;
  assert.ok(real);
  assert.deepEqual(filedBundles(r), [real.bundleId]);
  const head = recordOf(r.ctx).head(real.bundleId);
  assert.ok(head);
  assert.deepEqual(av.bundle, { bundleId: real.bundleId, bundleSha: head.bundleSha });
  assert.match(real.bundleId, /^INFO-2026-0001-doorbell-knock$/);
  /* N386: the pull's instant, to the second (record-core R47's "second" spelling) */
  assert.deepEqual([av.pulled_at, real.meta.created, r.state(k.knockId)?.pulled_at], Array.from({ length: 3 }, () => "2026-09-30T12:34:56Z"));
  /* the package: a creation, the puller its author, collected, the doorbell's own document, the bytes as a blob, one register row */
  assert.deepEqual([real.base, real.author, real.actorMemberId, real.actorIdentity, real.actorViewer], [null, "ann", "ann", "member:ann", "member:ann"]);
  assert.deepEqual([real.meta.object_type, real.meta.current_state], ["information", "collected"]);
  const md = str(packageText(real, "bundle.md"));
  assert.match(md, /^object_type: information$/m);
  assert.match(md, /^current_state: collected$/m);
  assert.match(md, new RegExp(`^id: ${real.bundleId}$`, "m"));
  assert.match(md, new RegExp(`^content_hash: sha256:${k.sha256}$`, "m"));
  const prov = JSON.parse(str(packageText(real, "data/provenance.json")));
  assert.deepEqual(prov, { documents: [av.document] });
  const document = av.document;
  assert.equal(docActor(document), "ann");
  assert.deepEqual(real.files.find((x) => x.path === docFile(document)), { path: docFile(document), blobSha: k.sha256, sha256: k.sha256, bytes: k.bytes });
  assert.deepEqual(real.register, [{ sha256: k.sha256, path: docFile(document), encoding: "binary", bytes: k.bytes }]);
  assert.equal(JSON.stringify(promotion.seen).includes("knocker@example.org"), false, "no contact reaches the bundle (doorbell R16)");
  /* the knock is pulled by the puller, with its receipt */
  assert.deepEqual([r.state(k.knockId)?.status, r.state(k.knockId)?.pulled_by], ["pulled", "ann"]);
  assert.equal(provenanceOf(r.ctx).registerHolds({ sha: k.sha256 }).acquired, true);
  assert.equal(homes, 0, "a fresh pull promotes; it does not look for a home");
});

test("R36 (N380, K559; doorbell R13): the pull and its promotion are one act — a promotion that refuses, or throws, leaves neither written (the knock as it was, no receipt, no actor, no bundle, no id drawn), and the next pull files it; a fault's message is not carried", async () => {
  /** @type {[unknown, unknown, number | undefined][]} */
  const faults = [[staleBaseRefusal(), staleBaseRefusal().reason, undefined], ["throw", "PULL_WITHIN_FAILED", 500]];
  for (const [fault, reason, status] of faults) {
    const r = await record();
    const k = await r.knock(`one act ${JSON.stringify(fault)}`);
    /* the first promotion fails; every later one lands */
    const promotion = promotionSpy(r, (i) => (i === 0 ? fault : true));
    const deps = { doorbell: doorbellOf(r.ctx), promotion, record: recordOf(r.ctx), provenance: provenanceOf(r.ctx) };
    const who = { knockId: k.knockId, by: "ann", identity: "member:ann", viewer: "member:ann" };
    const first = await P.pullAndFile(deps, who);
    const fv = pullView(first);
    assert.deepEqual([fv.ok, fv.reason, fv.status, fv.knockId], [false, reason, status, k.knockId]);
    assert.equal(JSON.stringify(first).includes("a store fault"), false, "a fault's message is not carried");
    /* N419: a fault answers the doorbell's fixed sentence (doorbell R13), never the thrown message */
    if (fault === "throw") assert.equal(fv.detail, PULL_WITHIN_FAILED_DETAIL);
    assert.deepEqual(heldOf(r, k.knockId, k.sha256), { status: "new", capture_sha: null, pulled_by: null, receipt: false, home: null },
                     "the pull was rolled back with its promotion");
    assert.deepEqual(filedBundles(r), [], "no bundle filed");
    /* a pull made again is a new pull: it files the knock, and the id the failed promotion drew was rolled back with it */
    const again = await P.pullAndFile(deps, who);
    const gv = pullView(again);
    assert.deepEqual([gv.ok, gv.existed], [true, false], JSON.stringify(again).slice(0, 300));
    assert.equal(idOf(gv.bundle), promotion.seen.at(-1)?.bundleId);
    assert.match(String(idOf(gv.bundle)), /-0001-doorbell-knock$/);
    assert.deepEqual(filedBundles(r), [idOf(gv.bundle)]);
    assert.deepEqual([r.state(k.knockId)?.status, provenanceOf(r.ctx).registerHolds({ sha: k.sha256 }).acquired], ["pulled", true]);
  }
});

test("R36 (N364, K559): a pulled knock no bundle holds (pulled through the doorbell's own route) is promoted by the door's pull — a promotion that fails then says so and leaves the knock pulled, the next pull files it; once a bundle holds the capture, a pull answers that bundle and promotes nothing", async () => {
  /** @type {unknown[]} */
  const faults = ["throw", { ok: false, reason: "PROMOTE_FAILED", detail: "raced" }];
  for (const fault of faults) {
    const r = await record();
    const k = await r.knock(`residue ${JSON.stringify(fault)}`);
    const pulledAround = await doorbellOf(r.ctx).pullKnock({ knockId: k.knockId, by: "bea" });
    assert.equal(pulledAround.ok, true);
    const promotion = promotionSpy(r, (i) => (i === 0 ? fault : true));
    const deps = { doorbell: doorbellOf(r.ctx), promotion, record: recordOf(r.ctx), provenance: provenanceOf(r.ctx) };
    const who = { knockId: k.knockId, by: "ann", identity: "member:ann", viewer: "member:ann" };
    const first = await P.pullAndFile(deps, who);
    const fv = pullView(first);
    assert.deepEqual([fv.ok, fv.reason, fv.knockId], [false, "PROMOTE_FAILED", k.knockId]);
    assert.match(String(fv.detail), /already brought in/);
    assert.equal(JSON.stringify(first).includes("a store fault"), false, "a fault's message is not carried");
    assert.deepEqual(filedBundles(r), [], "no bundle filed");
    assert.deepEqual([r.state(k.knockId)?.status, r.state(k.knockId)?.pulled_by], ["pulled", "bea"], "the earlier pull stands");
    /* a repeated pull: the doorbell answers existed with its document, no bundle holds the capture, so it is promoted */
    const again = await P.pullAndFile(deps, who);
    const gv = pullView(again);
    assert.deepEqual([gv.ok, gv.existed], [true, true]);
    const last = promotion.seen.at(-1);
    assert.ok(last);
    assert.equal(idOf(gv.bundle), last.bundleId);
    assert.deepEqual(filedBundles(r), [idOf(gv.bundle)]);
    assert.deepEqual(unstated(JSON.parse(str(packageText(last, "data/provenance.json")))).documents[0], gv.document);
    /* negative control: once a bundle holds the capture, a pull answers it and promotes nothing */
    const asked = promotion.seen.length;
    const tv = pullView(await P.pullAndFile(deps, who));
    assert.deepEqual([tv.ok, tv.existed, tv.bundle], [true, true, { bundleId: idOf(gv.bundle), bundleSha: null, existed: true }]);
    assert.equal(promotion.seen.length, asked);
  }
});

test("R26 (N379, K566): the record store's door dispatches sources' own map — each of its routes, the no-account knockerconsent included, answers sources' own words through R26's envelope, never `unknown op`; the stamps it reads are the query's", async () => {
  const r = await record();
  const { sourcesOps } = await import("../../../src/sources/index.mjs");
  const routes = Object.keys(sourcesOps(unstated({}), new URL("http://do/"), null));
  /* T33 (sources R16; K1550): `sourcekeyed`, a member's mark of a keyed result, joins them */
  /* sources' declared acts and reads (op-declarations), the member's mark of a keyed result (its own family), the no-account door
     (`classes: null`), and `sourcepublishable`, declared only in the spec table (a read, writes nothing) */
  const sourcesFamily = O.OP_FAMILIES.sources;
  assert.ok(sourcesFamily);
  const declared = [...O.SOURCE_ACTIONS, ...O.SOURCE_READS, ...sourcesFamily.acts, "sourcepublishable",
                    ...Object.keys(O.OPS).filter((op) => O.OPS[op]?.classes === null && routes.includes(op))];
  assert.deepEqual(routes.sort(), declared.sort());
  for (const op of routes) {
    const a = await r.go(`${op}?by=ann&viewer=member:ann&source=203.0.113.9&now=${Date.now()}`, "POST", { captureSha: "a".repeat(64) });
    assert.equal(a.status, 200, `${op}: ${JSON.stringify(a.json).slice(0, 200)}`);
    assert.equal(at(a.json, "ok"), true, op);
    assert.notEqual(at(a.json, "error"), `unknown op: ${op}`, op);
  }
  /* the knocker's consent by a secret no knock carries is sources' own refusal */
  const kc = await r.go(`knockerconsent?source=203.0.113.9&now=${Date.now()}`, "POST", { knockerSecret: "s".repeat(24), entry: "E-1", audience: "public" });
  assert.deepEqual([at(kc.json, "ok"), at(at(kc.json, "result"), "ok"), at(at(kc.json, "result"), "reason")], [true, false, "SECRET_NOT_RECOGNISED"]);
  /* negative control: a name no module serves is still R26's refusal */
  const u = await r.go("sourcenothing", "POST", {});
  assert.deepEqual([u.status, at(u.json, "error")], [400, "unknown op: sourcenothing"]);
});

test("R26 (N364, K784; credentials R9, R10): the record store's door routes signerregister and signerrevoke to credentials' own-key acts, `by` read from the query over the body's", async () => {
  const r = await record();
  /* a machine stamp in the query is refused by credentials, whatever the body names */
  for (const op of ["signerregister", "signerrevoke"]) {
    const a = await r.go(`${op}?by=class:admin`, "POST", { keyB64: "AAAA", by: "ann" });
    assert.equal(a.status, 200, op);
    assert.equal(at(a.json, "ok"), true);
    assert.equal(at(at(a.json, "result"), "ok"), false, op);
    const reason = at(at(a.json, "result"), "reason");
    assert.ok(reason === "MACHINE_CANNOT_REGISTER_KEY" || reason === "NO_SUCH_KEY", `${op}: ${reason}`);
  }
  /* negative control: the query's `by` reaches credentials — a member id that is no member is answered as such */
  const n = await r.go("signerregister?by=nobody", "POST", { keyB64: "AAAA", by: "class:admin" });
  assert.notEqual(at(at(n.json, "result"), "reason"), "MACHINE_CANNOT_REGISTER_KEY");
});
