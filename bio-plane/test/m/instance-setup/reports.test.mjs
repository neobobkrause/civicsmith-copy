/* The instance's reports (R17–R19) and the wire reads of the group (R3, R10, R11), through the Worker functions the
   control plane calls. R19 runs the canary against the real plane's scratch store (Miniflare), then against the same
   store with one behaviour broken per arm, so each assertion is seen to fail when its behaviour is gone. */
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { boot, stubOver, envOver, io, read, doAnswer } from "./fixture.mjs";
import { bootstrapReport, selftest, publicInstanceGroup, instanceGroupOp, groupIdentityOp, PUBLIC_GROUP_PROJECTIONS,
         NO_GROUP_RECORDED } from "../../../src/setup.mjs";
import { livefire } from "../../../src/livefire.mjs";
import { PUBLISHED_TOKEN_HASHES, sha256hex } from "../../../src/tokens.mjs";
/** @import { RoomStub } from "../../../src/setup.mjs" */
/** @import { StoreChannel } from "../../../src/livefire.mjs" */
/** @import { BootstrapOptions } from "../../../src/setup.mjs" */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the R2 bucket doubles, which
   `envOver` (instance-setup's fixture) takes only as livefire's whole `Bucket` though `selftest` calls the three members
   they have (waits on instance-setup); and an environment with no record-object binding, which `publicInstanceGroup`'s
   stated `ReportEnv` does not take though it answers one (waits on instance-setup). And Miniflare's R2 bindings, which
   miniflare's types give only as `Request_2<any>` (the package's; left as it gives them). */
/** @param v */
const unstated = (v) => v;
/* The few members of Miniflare's record-object namespace this suite uses (the tool's description of `miniflare` leaves
   its kind unresolved): a room's stub by an id from a name, and the stub's fetch, whose answer the wrapper hands on. */
/** @typedef {{fetch(url: string, init: {method: string, body?: string}): Promise<Response>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => typeof v === "object" && v !== null && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const field = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isThere(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** `k in v` as the language answers it: of a value that is no object it throws a `TypeError`.
 *  @param {string} k @param {unknown} v @returns {boolean} */
const has = (k, v) => {
  if (v === null || (typeof v !== "object" && typeof v !== "function")) throw new TypeError(`Cannot use 'in' operator to search for '${k}' in ${String(v)}`);
  return k in v;
};
/** `Object.keys(v)` as the language answers it: of undefined or null it throws a `TypeError`. @param {unknown} v @returns {string[]} */
const keysOf = (v) => {
  if (v === undefined || v === null) throw new TypeError("Cannot convert undefined or null to object");
  return Object.keys(v);
};
/** A text as the code calls its methods: a value that is none throws a `TypeError`. @param {unknown} v @param {string} what @returns {string} */
const str = (v, what) => { if (typeof v !== "string") throw new TypeError(`${what} is not a string`); return v; };
/** A list read by item. @typedef {readonly unknown[]} Items */
/** @param {unknown} v @returns {v is Items} */
const isList = (v) => Array.isArray(v);
/** A list as the code calls its methods: a value that is none throws a `TypeError`. @param {unknown} v @param {string} what
 *  @returns {readonly unknown[]} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what} is not an array`); return v; };
/** A report op's answer, which `read` reads: an op this module serves never answers null here, and a null throws the
 *  `TypeError` reading its status did. @param {Response | null} res @returns {Response} */
const answered = (res) => { if (res === null) throw new TypeError("Cannot read properties of null (reading 'status')"); return res; };
/** `bootstrapReport`'s options: the store and the door's functions, as `{ stub, ...io }` handed them.
 *  @param {RoomStub} stub @returns {BootstrapOptions} */
const ioFor = (stub) => ({ stub, json: io.json, storeSilent: io.storeSilent, storeRefusal: io.storeRefusal, doAnswer: io.doAnswer });
/** The same with `members` set, as `{ members: true, stub, ...io }` handed them. @param {RoomStub} stub @returns {BootstrapOptions} */
const ioWithMembers = (stub) => ({ members: true, stub, json: io.json, storeSilent: io.storeSilent, storeRefusal: io.storeRefusal, doAnswer: io.doAnswer });

/** A bootstrap store that records each address it is asked. @typedef {RoomStub & {seen: string[]}} RecordingStub */

/** `fn`'s answer, while `v`'s hash is a published value.
 *  @template T @param {string} v @param {() => Promise<T>} fn @returns {Promise<T>} */
const published = async (v, fn) => {
  const h = await sha256hex(v);
  PUBLISHED_TOKEN_HASHES.add(h);
  try { return await fn(); } finally { PUBLISHED_TOKEN_HASHES.delete(h); }
};
const LIVE = "a-live-admin-token-0123456789";
/** @param {{readonly [key: string]: unknown}} [state] the store's bootstrap answer @returns {RecordingStub} */
const bootstrapStub = (state = { claimed: false, rearmed: false, consumedAt: null, storeVersion: "store-7" }) => ({
  seen: [],
  async fetch(input) {
    const req = input instanceof Request ? input : new Request(input);
    this.seen.push(req.url);
    return Response.json({ ok: true, result: state });
  },
});
/** A fleet member answering its name and version. @param {string} name @param {string} version @param {number} [status] */
const member = (name, version, status = 200) => ({ fetch: async () => new Response(JSON.stringify({ name, version }), { status }) });

test("R17 op=bootstrap: service, this isolate's version (0.0.0 unset), bootstrapConfigured a live ADMIN_TOKEN, membership's bootstrapState and the store's own storeVersion; members=1 adds each member's own /version", async () => {
  const stub = bootstrapStub();
  const r = await read(await bootstrapReport({ VERSION: "plane-3", ADMIN_TOKEN: LIVE, STORE_VERSION: "never-read" }, "fp9",
                                             ioFor(stub)));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, service: "bio-plane", version: "plane-3", bootstrapConfigured: true,
                             claimed: false, rearmed: false, consumedAt: null, storeVersion: "store-7",
                             /* R80's test_instance and R82's three flat parts, always answered (none bound here) */
                             test_instance: false, part_signin: false, part_scanner: false, part_safe_view: false });
  assert.equal(stub.seen[0], "http://do/bootstrap?fp=fp9");
  assert.equal(field((await read(await bootstrapReport({}, "x", ioFor(stub)))).body, "version"), "0.0.0");
  for (const tok of [undefined, ""]) assert.equal(field((await read(await bootstrapReport({ ADMIN_TOKEN: tok }, "x", ioFor(stub)))).body, "bootstrapConfigured"), false);
  await published(LIVE, async () =>
    assert.equal(field((await read(await bootstrapReport({ ADMIN_TOKEN: LIVE }, "x", ioFor(stub)))).body, "bootstrapConfigured"), false));
  /* storeVersion is the store's own, never filled from this isolate */
  const own = await read(await bootstrapReport({ VERSION: "plane-3" }, "x", ioFor(bootstrapStub({ claimed: true }))));
  assert.equal(has("storeVersion", own.body), false);
  const env = { VERSION: "plane-3", AGENT_WORKER: member("agent-worker", "a-1"), PDF_WORKER: member("ocr-worker", "o-1"),
                SHEET_WORKER: member("sheet-worker", "s-1"), FILE_SCANNER: member("file-scanner", "f-1") };
  const withMembers = await read(await bootstrapReport(env, "x", ioWithMembers(stub)));
  assert.deepEqual(field(withMembers.body, "memberVersions"), {
    "agent-worker": { binding: "AGENT_WORKER", state: "SERVING", version: "a-1" },
    "pdf-worker": { binding: "PDF_WORKER", state: "MISNAMED", name: "ocr-worker", version: "o-1" },
    "ocr-worker": { binding: "OCR_WORKER", state: "UNBOUND" },
    "sheet-worker": { binding: "SHEET_WORKER", state: "SERVING", version: "s-1" },
    /* T46 (R17): read through agent-worker's /version, which here says nothing of its runner, so the runner is unread */
    "agent-runner": { binding: "AGENT_WORKER", via: "agent-worker", state: "SILENT",
                      why: "agent-worker answered its version without saying whether the runner is bound" },
    "file-scanner": { binding: "FILE_SCANNER", state: "SERVING", version: "f-1" } });
  assert.equal(has("memberVersions", (await read(await bootstrapReport(env, "x", ioFor(stub)))).body), false);
  /** @type {RoomStub} */
  const silentStore = { fetch: async () => new Response("x", { status: 500 }) };
  const silent = await read(await bootstrapReport(env, "x", ioFor(silentStore)));
  assert.deepEqual([silent.status, field(silent.body, "reason")], [502, "STORE_DID_NOT_ANSWER"]);
});

/** An R2 bucket holding what it is handed; `broken` garbles each read. @param {boolean} [broken] */
const bucket = (broken = false) => {
  /* `selftest` reads the text back before it deletes the key (setup.mjs), so a key it reads is held */
  /** @param {string | undefined} v @param {string} k @returns {string} */
  const must = (v, k) => { if (v === undefined) throw new TypeError(`${k} is not held`); return v; };
  /** @type {Map<string, string>} */
  const held = new Map(/** @type {[string, string][]} none held */ ([]));
  return {
    held,
    /** @param {string} k @param {string} v */
    async put(k, v) { held.set(k, typeof v === "string" ? v : new TextDecoder().decode(v)); },
    /** @param {string} k */
    async get(k) { return held.has(k) ? { text: async () => (broken ? "garbled" : must(held.get(k), k)) } : null; },
    /** @param {string} k */
    async delete(k) { held.delete(k); },
  };
};

test("R18 op=selftest: bindings (STORE; CAPTURES and PUBLISHED true or not configured; token bindings live or not; DAEMON_TOKEN not configured when unset), r2Configured, the store's stats and an R2 round trip under scratch; ok false on half a fence, a silent store or a failed round trip", async () => {
  const stats = { bundles: 3 };
  /** @type {string[]} */
  const seen = [];
  /** @type {RoomStub} */
  const store = { async fetch(u) { seen.push(String(u)); return Response.json({ ok: true, result: stats }); } };
  const tokens = { ADMIN_TOKEN: LIVE, PROBE_TOKEN: LIVE + "p" };
  const caps = bucket();
  const env = envOver(store, { ...tokens, CAPTURES: unstated(caps), PUBLISHED: unstated(bucket()), VERSION: "v9" });
  const r = await read(await selftest(env, "scratch", { cls: "admin", viewer: "class:admin" }, io));
  assert.equal(r.status, 200);
  assert.deepEqual(field(r.body, "bindings"), { STORE: true, CAPTURES: true, PUBLISHED: true, ADMIN_TOKEN: true,
                                      PROBE_TOKEN: true, DAEMON_TOKEN: "not configured" });
  assert.deepEqual([field(r.body, "ok"), field(r.body, "r2Configured"), field(r.body, "store"), field(r.body, "captures"), field(r.body, "version"), field(r.body, "tokenClass")],
                   [true, true, stats, "read-write ok", "v9", "admin"]);
  assert.equal(seen[0], "http://x/stats?capacity=1&viewer=class%3Aadmin");
  assert.equal(caps.held.size, 0, "the round trip deletes what it wrote");
  assert.equal(JSON.stringify(r.body).includes(LIVE), false, "never returns a secret");
  /* R2 not configured is healthy; DAEMON_TOKEN reported live or not when set */
  const bare = await read(await selftest(envOver(store, { ...tokens, DAEMON_TOKEN: "short" }), "bio", { cls: "member", viewer: "v" }, io));
  assert.deepEqual([field(bare.body, "ok"), field(bare.body, "r2Configured"), field(bare.body, "captures"), field(bare.body, "bindings", "CAPTURES"), field(bare.body, "bindings", "DAEMON_TOKEN")],
                   [true, false, "not configured", "not configured", true]);
  const lastSeen = seen.at(-1);
  assert.ok(typeof lastSeen === "string");
  assert.match(lastSeen, /capacity=0/);
  await published("short", async () => {
    const d = await read(await selftest(envOver(store, { ...tokens, DAEMON_TOKEN: "short" }), "bio", {}, io));
    assert.deepEqual([field(d.body, "bindings", "DAEMON_TOKEN"), field(d.body, "ok")], [false, true]);
  });
  /* the three ways ok goes false, and a required token not live */
  const half = await read(await selftest(envOver(store, { ...tokens, CAPTURES: unstated(bucket()) }), "bio", {}, io));
  assert.deepEqual([half.status, field(half.body, "ok")], [500, false]); assert.match(str(field(half.body, "r2"), "r2"), /MISCONFIGURED/);
  const silent = await read(await selftest(envOver({ fetch: async () => new Response("", { status: 500 }) }, tokens), "bio", {}, io));
  assert.deepEqual([field(silent.body, "ok"), field(silent.body, "store")], [false, "ERR the store did not answer /stats"]);
  const trip = await read(await selftest(envOver(store, { ...tokens, CAPTURES: unstated(bucket(true)), PUBLISHED: unstated(bucket()) }), "bio", {}, io));
  assert.deepEqual([field(trip.body, "ok"), field(trip.body, "captures")], [false, "MISMATCH"]);
  const noProbe = await read(await selftest(envOver(store, { ADMIN_TOKEN: LIVE }), "bio", {}, io));
  assert.deepEqual([field(noProbe.body, "ok"), field(noProbe.body, "bindingsAllPresent")], [false, false]);
  const noAdmin = await read(await selftest(envOver(store, { PROBE_TOKEN: LIVE }), "bio", {}, io));
  assert.deepEqual([field(noAdmin.body, "ok"), field(noAdmin.body, "bindingsAllPresent")], [false, false]);
});

test("R18 (T36; N711) MEMBER_TOKEN is no binding: op=selftest neither reads, reports nor requires it; ok and bindingsAllPresent rest on STORE, ADMIN_TOKEN and PROBE_TOKEN, whether a member token is absent, live, short or a published value", async () => {
  const store = { async fetch() { return Response.json({ ok: true, result: { bundles: 0 } }); } };
  const base = { ADMIN_TOKEN: LIVE, PROBE_TOKEN: LIVE + "p" };
  await published("a-published-member-value", async () => {
    for (const member of [undefined, LIVE + "m", "short", "a-published-member-value"]) {
      let reads = 0;
      /* the environment `envOver` makes, with a counted MEMBER_TOKEN after its bindings */
      const env = { ...envOver(store, base), get MEMBER_TOKEN() { reads += 1; return member; } };
      const r = await read(await selftest(env, "bio", {}, io));
      assert.deepEqual([r.status, field(r.body, "ok"), field(r.body, "bindingsAllPresent")], [200, true, true], String(member));
      assert.equal(has("MEMBER_TOKEN", field(r.body, "bindings")), false, "not reported");
      assert.deepEqual(keysOf(field(r.body, "bindings")), ["STORE", "CAPTURES", "PUBLISHED", "ADMIN_TOKEN", "PROBE_TOKEN", "DAEMON_TOKEN"]);
      assert.equal(reads, 0, "not read");
      assert.equal(JSON.stringify(r.body).includes("MEMBER_TOKEN"), false);
    }
  });
});

test("R3 R10 R11 over the wire: a credentialed reader gets the row or the identity, anybody else the public projection, a silence answers the store-silence refusal; only the two public projections may be named", async () => {
  const w = await boot({ env: { INSTANCE_NAME: "river-town" } });
  w.prov.admins = new Set(["admin"]);
  w.m.groupNameSet({ name: "River Town Watch", by: "admin" });
  const env = envOver(stubOver(w.m));
  const cred = await read(await instanceGroupOp(env, "bio", { viewer: "admin", cls: "member" }, io));
  assert.deepEqual([field(cred.body, "result", "source"), field(cred.body, "tokenClass"), field(cred.body, "store")], ["bootstrap", "member", "bio"]);
  const pub = await read(await instanceGroupOp(env, "bio", { viewer: "" }, io));
  assert.deepEqual(pub.body, { ok: true, result: { ok: true, group: "river-town" }, store: "bio" });
  const idc = await read(await groupIdentityOp(env, "bio", { viewer: "admin", cls: "member" }, io));
  assert.equal(field(idc.body, "result", "display_name_recorded"), "River Town Watch");
  const idp = await read(await groupIdentityOp(env, "bio", {}, io));
  assert.deepEqual(keysOf(field(idp.body, "result")).sort(), ["display_name", "domain", "domain_verified_at", "group", "logo", "ok"] /* R84: logo, whether one is set */);
  assert.equal(has("tokenClass", idp.body), false);
  const dead = envOver({ fetch: async () => new Response("", { status: 500 }) });
  for (const r of [await instanceGroupOp(dead, "bio", {}, io), await instanceGroupOp(dead, "bio", { viewer: "admin" }, io),
                   await groupIdentityOp(dead, "bio", {}, io)]) {
    const b = await read(r);
    assert.deepEqual([b.status, field(b.body, "reason")], [502, "STORE_DID_NOT_ANSWER"]);
    assert.equal(JSON.stringify(b.body).includes(NO_GROUP_RECORDED), false, "a silence is never 'none recorded'");
  }
  assert.deepEqual([...PUBLIC_GROUP_PROJECTIONS], ["instancegrouppublic", "groupidentitypublic"]);
  assert.deepEqual(await publicInstanceGroup(env, "bio", "instancegroup", doAnswer), { answered: false, result: undefined });
  assert.deepEqual(await publicInstanceGroup(unstated({}), "bio", "instancegrouppublic", doAnswer), { answered: false, result: undefined });
  const identity = (await publicInstanceGroup(env, "bio", "groupidentitypublic", doAnswer)).result;
  assert.ok(typeof identity === "object" && identity !== null && "display_name" in identity);
  assert.deepEqual(identity.display_name, "River Town Watch");
});

/* ---------------------------------------------------------------------------------------------- R19 on the real plane */

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
/** @type {Miniflare | null} */
let mf = null;
/** The real plane, made once. */
const plane = async () => {
  if (mf) return mf;
  mf = new Miniflare({
    modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } },
    r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { ADMIN_TOKEN: "adm-livefire-0123456789",
                PROBE_TOKEN: "prb-livefire-0123456789", VERSION: "test", INSTANCE_NAME: "canary-town" },
  });
  await mf.ready;
  return mf;
};
after(async () => { if (mf) await mf.dispose(); });

/* The real scratch store behind a wrapper that can rewrite one answer, so one behaviour is broken per arm. */
/** @param {((path: string, body: unknown, req: Request) => unknown) | null} [edit] @param {{readonly [binding: string]: unknown}} [more] */
const envWith = async (edit = null, more = {}) => {
  const m = await plane();
  /** @type {unknown} Miniflare's answer, whose kind its description leaves unresolved: guarded below */
  const ns = await m.getDurableObjectNamespace("STORE");
  if (!isNamespace(ns)) throw new TypeError("ns.idFromName is not a function");
  const real = ns.get(ns.idFromName("scratch"));
  /** @type {StoreChannel} */
  const stub = { async fetch(req) {
    /* node's Request handed across to Miniflare's own, by its URL, method and body */
    const r = req.method === "POST" ? await real.fetch(req.url, { method: req.method, body: await req.clone().text() })
      : await real.fetch(req.url, { method: req.method });
    if (!edit) return r;
    const path = new URL(req.url).pathname.slice(1);
    const body = await r.json();
    const edited = await edit(path, body, req);
    return new Response(JSON.stringify(edited ?? body), { status: r.status, headers: { "content-type": "application/json" } });
  } };
  return { STORE: { idFromName: (/** @type {string} */ n) => n, get: () => stub }, CAPTURES: unstated(await m.getR2Bucket("CAPTURES")),
           PUBLISHED: unstated(await m.getR2Bucket("PUBLISHED")), ADMIN_TOKEN: "adm-livefire-0123456789",
           PROBE_TOKEN: "prb-livefire-0123456789", ...more };
};

test("R19 livefire against the scratch store: every assertion by name, verdict pass exactly when all passed, ok true whenever it answers", { timeout: 300000 }, async () => {
  const env = await envWith();
  const out = await livefire(env, "scratch", { capacity: false, viewer: "class:probe" });
  assert.equal(out.ok, true);
  assert.equal(out.verdict, "pass", JSON.stringify(out.failing));
  assert.deepEqual(out.failing, []);
  const names = out.assertions.map((a) => a.name);
  for (const want of ["creation with base null succeeds", "second creation refused", "update with correct base succeeds",
    "row_version advanced", "STALE base refused", "garbage base refused", "live state is the winning revision",
    "history holds the superseded revision", "the verbatim promotion record is projected", "manifest projected",
    "oversize inline refused at the write", "canary nonce survived the round trip", "allocid increments without gaps",
    "lease returns live sha as edit base", "second actor denied while lease holds",
    "no configured token is a published repository value", "no configured token is shorter than 16 characters",
    "R2 capture round trip through binding", "R2 range read"]) assert.ok(names.includes(want), want);
  assert.equal(out.r2.configured, true);
  assert.equal(out.store, "scratch");
  assert.ok(out.r2.sizes.every((s) => "putMs" in s && typeof s.putMs === "number" && "getMBps" in s && typeof s.getMBps === "number"));
});

test("R19 each broken behaviour fails its own assertion by name: verdict fail, failing never empty, ok still true", { timeout: 600000 }, async () => {
  /* each arm's edit reads the store's answer (the plane's own store, R2) by member */
  /** @param {unknown} b @returns {{readonly [member: string]: unknown}} the answer's result, spread as it is */
  const resultOf = (b) => /** @type {{readonly [member: string]: unknown}} the store's own answer (R2) */ (field(b, "result"));
  /** @type {[string, (path: string, body: unknown, req: Request) => unknown][]} */
  const arms = [
    ["STALE base refused", (p, b, req) => (p === "promote" && field(b, "result") && field(b, "result", "reason") === "CAS_STALE"
      ? { ok: true, result: { ok: true, bundleSha: "x" } } : null)],
    ["second creation refused", (p, b) => (p === "promote" && field(b, "result") && field(b, "result", "reason") === "EXISTS" ? { ok: true, result: { ok: true } } : null)],
    ["oversize inline refused at the write", (p, b) => (p === "promote" && field(b, "result") && field(b, "result", "reason") === "OVERSIZE_INLINE" ? { ok: true, result: { ok: true } } : null)],
    ["canary nonce survived the round trip", (p, b) => (p === "image" && field(b, "result") ? { ok: true, result: { ...resultOf(b), "bundle.md": String(field(b, "result", "bundle.md")).replace(/nonce: .*/, "nonce: x").replace(/rev 3/, "rev 3") } } : null)],
    ["allocid increments without gaps", (() => { let n = 0; return (/** @type {string} */ p, /** @type {unknown} */ b) => (p === "allocid" && field(b, "result") && ++n === 2 ? { ok: true, result: { ...resultOf(b), id: str(field(b, "result", "id"), "id").replace(/\d+$/, (d) => String(Number(d) + 1).padStart(d.length, "0")) } } : null); })()],
    ["second actor denied while lease holds", (p, b, req) => (p === "lease" && /probe-b/.test(req.url) ? { ok: true, result: { ok: true, base: "x" } } : null)],
    ["history holds the superseded revision", (p, b) => (p === "image" && field(b, "result") ? { ok: true, result: Object.fromEntries(Object.entries(resultOf(b)).filter(([k]) => !/^_history\/bundle_/.test(k))) } : null)],
  ];
  for (const [name, edit] of arms) {
    const out = await livefire(await envWith(edit), "scratch", { viewer: "class:probe" });
    assert.equal(out.ok, true, name);
    assert.equal(out.verdict, "fail", name);
    assert.ok(out.failing.includes(name), `${name}: failing ${JSON.stringify(out.failing)}`);
  }
  /* a configured token that is a published value, or shorter than 16 characters */
  const pub = await published("prb-livefire-0123456789", async () => livefire(await envWith(), "scratch", { viewer: "class:probe" }));
  assert.ok(pub.failing.includes("no configured token is a published repository value"));
  const short = await livefire(await envWith(null, { DAEMON_TOKEN: "short" }), "scratch", { viewer: "class:probe" });
  assert.ok(short.failing.includes("no configured token is shorter than 16 characters"));
  /* (T36; N711) the token assertions run over ADMIN_TOKEN, PROBE_TOKEN and DAEMON_TOKEN: each of the three is named
     when short or published, and a shared member bearer left bound is never read, so it fails nothing */
  for (const name of ["ADMIN_TOKEN", "PROBE_TOKEN", "DAEMON_TOKEN"]) {
    const s = await livefire(await envWith(null, { [name]: "short" }), "scratch", { viewer: "class:probe" });
    const shortest = s.assertions.find((a) => a.name === "no configured token is shorter than 16 characters");
    assert.ok(shortest);
    assert.deepEqual(shortest.got, [name], name);
  }
  const member = await published("mem-livefire-published-value", async () =>
    livefire(await envWith(null, { MEMBER_TOKEN: "mem-livefire-published-value" }), "scratch", { viewer: "class:probe" }));
  assert.deepEqual([member.verdict, member.failing], ["pass", []]);
  const memberShort = await livefire(await envWith(null, { MEMBER_TOKEN: "short" }), "scratch", { viewer: "class:probe" });
  assert.deepEqual([memberShort.verdict, memberShort.failing], ["pass", []]);
  /* R2: one bucket without the other; neither is declared, and passes */
  const half = await livefire(await envWith(null, { PUBLISHED: undefined }), "scratch", { viewer: "class:probe" });
  assert.deepEqual([half.verdict, half.failing.includes("R2 absence is symmetric: both buckets or neither")], ["fail", true]);
  const neither = await livefire(await envWith(null, { PUBLISHED: undefined, CAPTURES: undefined }), "scratch", { viewer: "class:probe" });
  assert.deepEqual([neither.verdict, neither.r2.configured], ["pass", false]);
  /* it writes only a nonce-named canary and R2 keys under scratch/ */
  const env = await envWith();
  /** @type {unknown} the bucket's listing, as Miniflare's binding answers it */
  const listed = await env.CAPTURES.list();
  assert.ok(list(field(listed, "objects"), "objects").every((o) => str(field(o, "key"), "key").startsWith("scratch/")), JSON.stringify(list(field(listed, "objects"), "objects").map((o) => field(o, "key"))));
});

/* ------------------------------------------------------------- the report ops' dispatch (legacy-index map §4.4) */

test("R17 R18 R37 R38 the report ops' dispatch, moved out of src/index.mjs: INSTANCE_SETUP_OPS is exactly selftest, livefire, runtime and cpuprobe; instanceSetupOp answers each from the store the door resolved, handing selftest the door's class and viewer and cpuprobe its two bounds, and answers null for any other op; bootstrapOp reads members=1", async () => {
  const { INSTANCE_SETUP_OPS, instanceSetupOp, bootstrapOp } = await import("../../../src/setup.mjs");
  assert.deepEqual([...INSTANCE_SETUP_OPS], ["selftest", "livefire", "runtime", "cpuprobe"]);
  assert.ok(Object.isFrozen(INSTANCE_SETUP_OPS));
  const w = await boot();
  /** @type {string[]} */
  const seen = [];
  const inner = stubOver(w.m, { stats: async () => ({ bundles: 0 }), capturelimit: async () => ({ ceiling: 50 }) });
  /** @type {RoomStub} */
  const store = { fetch: async (input, init) => { seen.push(String(input instanceof Request ? input.url : input)); return inner.fetch(input, init); } };
  /** @type {string[]} */
  const asked = [];
  const env = { STORE: { idFromName: (/** @type {string} */ n) => { asked.push(n); return n; }, get: () => store }, ADMIN_TOKEN: LIVE, PROBE_TOKEN: LIVE + "p" };
  const url = (q = "") => new URL(`http://x/api/?${q}`);
  const st = await read(answered(await instanceSetupOp("selftest", url(), env, "scratch", { cls: "probe", viewer: "class:probe", json: io.json, storeSilent: io.storeSilent, storeRefusal: io.storeRefusal, doAnswer: io.doAnswer })));
  assert.deepEqual([st.status, field(st.body, "tokenClass"), field(st.body, "ok")], [200, "probe", true]);
  assert.equal(seen.at(-1), "http://x/stats?capacity=0&viewer=class%3Aprobe");
  assert.equal(asked.at(-1), "scratch");
  const rt = await read(answered(await instanceSetupOp("runtime", url(), env, "bio", io)));
  assert.deepEqual([rt.status, field(rt.body, "ok"), asked.at(-1)], [200, true, "bio"]);
  const cp = await read(answered(await instanceSetupOp("cpuprobe", url("iterations=100000&budget_ms=50"), env, "scratch", io)));
  assert.deepEqual([cp.status, field(cp.body, "ok"), field(cp.body, "state", "runs", "0", "iterations"), field(cp.body, "state", "runs", "0", "budget_ms")], [200, true, 100000, 50]);
  for (const other of ["purge", "bootstrap", "stats", "instancegroup", ""])
    assert.equal(await instanceSetupOp(other, url(), env, "bio", io), null, other);
  const stub = bootstrapStub();
  const env2 = { VERSION: "v", AGENT_WORKER: member("agent-worker", "a-1") };
  assert.equal(has("memberVersions", (await read(await bootstrapOp(url(), env2, "fp", ioFor(stub)))).body), false);
  const withM = await read(await bootstrapOp(url("members=1"), env2, "fp", ioFor(stub)));
  assert.equal(field(withM.body, "memberVersions", "agent-worker", "state"), "SERVING");
  assert.equal(stub.seen.at(-1), "http://do/bootstrap?fp=fp");
});
