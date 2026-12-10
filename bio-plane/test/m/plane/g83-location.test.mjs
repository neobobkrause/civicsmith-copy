/* plane R95 (fix round 7, G83; K4746, K4747, K4752; runtime-limits R27, R28; review2 D4, G1): THE TEAM'S ROOM, OBTAINED ONLY THROUGH THE ONE HELPER, AND A RETIRED ROOM INERT.
   Every `get()` the plane's paths make carries the allowed `STORE_LOCATION` as `{locationHint}` and names the room `bio~g<n>` / `scratch~g<n>` under `STORE_GENERATION` n >= 2
   (the plane's own sites: the watchdog, `ask`, the draft door, `gatedOp`; the Worker as a whole on workerd, through a recording proxy over the real binding, which also
   covers the sites the other owners re-point: admission's window, control-plane's forwards, instance-setup's `selftest` and `livefire`). With neither binding every call is today's, one argument.
   `#ownNamespace` answers the logical name inside a generation-2 room, so every `store=`, evidence prefix and published prefix is unchanged. A room of another generation is inert.
   The sites outside this module's paths are other jobs' and stay RED BY NAME in the Worker-wide cases until they merge. */
import "../../../src/store-assembly/register.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare, kCurrentWorker } from "miniflare";
import { store } from "./fixture.mjs";
import { multipartBucket } from "../record-core/storage.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { watchdog } from "../../../src/plane/watchdog.mjs";
import { askOp, actionDraftOp } from "../../../src/store-assembly/ask.mjs";
import { gatedOp } from "../../../src/plane/door.mjs";

/** @import { AskDoor } from "../../../src/store-assembly/ask.mjs" */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the gated hook's arguments as
   this test hands them to the plane's `gatedOp`, which states every stamp of an authenticated caller (`GatedHookArgs`)
   where the test hands only the op, its class and the room (filling the rest would change what the door is handed). */
/** @param v */
const unstated = (v) => v;
/** A value read by member: a value this test's own stand-ins or the Worker's own answers hold, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isThere(x) ? x[k] : undefined;   /* past the line above there is a value, so its member is read */
  }
  return x;
};
/** A value's own keys, as `Object.keys` lists them: of undefined or null it throws the `TypeError` it threw.
 *  @param {unknown} v @returns {string[]} */
const keysOf = (v) => { if (v === undefined || v === null) throw new TypeError("Cannot convert undefined or null to object"); return Object.keys(v); };
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** A list the code below reads `length` of or slices; anything else throws a `TypeError`, as reading it did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what} is not a list`); return v; };
/** A value a member is read of: null throws the `TypeError` reading a member of null threw.
 *  @template T @param {T | null} v @param {string} what @returns {T} */
const notNull = (v, what) => { if (v === null) throw new TypeError(`Cannot read properties of null (${what})`); return v; };
/** A case the test names, found by its label: absent, it throws a `TypeError`.
 *  @template T @param {T | undefined} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`no case ${what}`); return v; };

/** The setting a case runs under: the place's two plain-text bindings, either absent.
 *  @typedef {{readonly STORE_LOCATION?: string, readonly STORE_GENERATION?: string}} Setting */
/** The option a hint is passed as. @typedef {{locationHint: string}} HintOption */
/** One `get()` a site made of the recording namespace: the room's name, the number of arguments, the options.
 *  @typedef {{name: unknown, argc: number, options: unknown}} GetCall */

/* ---- the plane's own sites, over a recording namespace ---- */
/** @param {Setting} [extra] */
const recorder = (extra = {}) => {
  /** @type {GetCall[]} */
  const calls = [];
  const stub = { watchdog: async () => ({ ok: true }), ask: async () => new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json" } }),
                 draft: async () => new Response(JSON.stringify({ ok: false, reason: "X" }), { status: 400, headers: { "content-type": "application/json" } }),
                 fetch: async () => new Response(JSON.stringify({ ok: true, result: {} }), { headers: { "content-type": "application/json" } }) };
  const STORE = { idFromName: (/** @type {string} */ name) => ({ name }),
                  /** @param {unknown} id @param {...unknown} rest */
                  get: (id, ...rest) => { calls.push({ name: get(id, "name"), argc: 1 + rest.length, options: rest[0] }); return stub; } };
  return { env: { STORE, ...extra }, calls };
};
/** @type {Array<[string, Setting, (n: string) => string, HintOption | undefined]>} */
const SETTINGS = [
  ["no binding: today's calls, one argument, the plain names", {}, (n) => n, undefined],
  ["a hint: the option on every get", { STORE_LOCATION: "wnam" }, (n) => n, { locationHint: "wnam" }],
  ["a generation: the suffix on the room's name only", { STORE_GENERATION: "2" }, (n) => `${n}~g2`, undefined],
  ["both", { STORE_LOCATION: "apac-ne", STORE_GENERATION: "12" }, (n) => `${n}~g12`, { locationHint: "apac-ne" }],
  ["bad values are no hint and generation 1", { STORE_LOCATION: "bogus", STORE_GENERATION: "02" }, (n) => n, undefined],
  ["a differently cased or padded hint is none", { STORE_LOCATION: "WNAM", STORE_GENERATION: "1" }, (n) => n, undefined],
];
/** @param {GetCall[]} calls @param {(n: string) => string} naming @param {HintOption | undefined} options */
const shaped = (calls, naming, options) => calls.map((c) => [c.name, c.argc, c.options]).every(([n, argc, o]) =>
  typeof n === "string" && argc === (options ? 2 : 1) && (options ? o && get(o, "locationHint") === options.locationHint && keysOf(o).length === 1 : o === undefined));

/** The T2 test of the plane's own sites under the setting `label` names. @param {string} label */
const t2Sites = (label) => {
  const [, extra, naming, options] = must(SETTINGS.find(([l]) => l === label), label);
  return async () => {
    const { env, calls } = recorder(extra);
    await watchdog({ scheduledTime: 1 }, env);
    assert.deepEqual(calls.map((c) => c.name).sort(), [naming("bio"), naming("scratch")], "the watchdog asks both rooms");
    const asked = recorder(extra);
    /** @type {AskDoor & {sessViewer: string}} */
    const member = { req: new Request("http://x/api/?op=ask", { method: "POST", body: JSON.stringify({ question: "q" }) }), url: new URL("http://x/api/?op=ask"), env: asked.env,
                     viaSession: true, sessMember: "ann", sessViewer: "member:ann" };
    await askOp(member);
    await actionDraftOp({ ...member, op: "infractiondraft", req: new Request("http://x/api/?op=infractiondraft", { method: "POST", body: JSON.stringify({ matter: "m", audience: "a" }) }) });
    assert.deepEqual(asked.calls.map((c) => c.name), [naming("bio"), naming("bio")], "the ask and the draft door ask the bio room");
    const gated = recorder(extra);
    try { await gatedOp(unstated({ req: new Request("http://x/api/?op=affordances"), url: new URL("http://x/api/?op=affordances"), env: gated.env, op: "affordances", cls: "admin", viaSession: false, storeName: "scratch" })); } catch { /* the arm's own */ }
    assert.ok(gated.calls.length >= 1 && gated.calls.every((c) => c.name === naming("scratch")), "the gated door asks the room it is told (the logical name stays scratch)");
    for (const c of [calls, asked.calls, gated.calls]) assert.ok(shaped(c, naming, options), JSON.stringify(c));
  };
};
test("R95 (G83) T2, the plane's own sites: no binding: today's calls, one argument, the plain names", t2Sites("no binding: today's calls, one argument, the plain names"));
test("R95 (G83) T2, the plane's own sites: a hint: the option on every get", t2Sites("a hint: the option on every get"));
test("R95 (G83) T2, the plane's own sites: a generation: the suffix on the room's name only", t2Sites("a generation: the suffix on the room's name only"));
test("R95 (G83) T2, the plane's own sites: both", t2Sites("both"));
test("R95 (G83) T2, the plane's own sites: bad values are no hint and generation 1", t2Sites("bad values are no hint and generation 1"));
test("R95 (G83) T2, the plane's own sites: a differently cased or padded hint is none", t2Sites("a differently cased or padded hint is none"));

/* ---- the object's own name, and a retired room ---- */
/** @param {string} name @param {Setting} env */
const idOf = (name, env) => ({ name, equals: (/** @type {unknown} */ other) => other && get(other, "name") === (env.STORE_GENERATION && /^[1-9][0-9]*$/.test(env.STORE_GENERATION) && Number(env.STORE_GENERATION) >= 2 ? `${name.split("~")[0]}~g${env.STORE_GENERATION}` : name.split("~")[0]) });
/** @param {string} name @param {string | undefined} generation @param {boolean} [retired] */
function roomWorld(name, generation, retired = false) {
  return store({ retired, env: { CAPTURES: multipartBucket(), ...(generation ? { STORE_GENERATION: generation } : {}) },
                 before: (ctx, env) => { env.STORE = { idFromName: (/** @type {string} */ n) => ({ name: n }) }; ctx.id = { name, equals: (/** @type {unknown} */ o) => o && get(o, "name") === name }; } });
}
test("R95 (G83) G1: inside the room `scratch~g2` the object's own namespace is the logical `scratch`: its evidence prefix is `scratch/captures/`, not the room's name; and a generation-2 room named `bio~g2` is `bio`", async () => {
  const x = await roomWorld("scratch~g2", "2");
  const d = "a".repeat(64);
  x.env.CAPTURES.held.set(`scratch/captures/${d}`, new Uint8Array([1, 2, 3]));
  assert.ok(await notNull(recordOf(x.ctx).evidenceStore(), "reading 'head'").head(d), "the evidence under the logical prefix is this object's");
  x.env.CAPTURES.held.clear();
  x.env.CAPTURES.held.set(`scratch~g2/captures/${d}`, new Uint8Array([1, 2, 3]));
  assert.equal(await notNull(recordOf(x.ctx).evidenceStore(), "reading 'head'").head(d), null, "the prefix never follows the room's generation");
});

test("R95, R111, R114 (G83) T-retired: a room of another generation (`bio`, generation 1, after the deploy sets generation 2) is inert: it builds no module, writes no table, deletes its alarm when it fires, refuses every request and RPC, and leaves its data", async () => {
  const x = await roomWorld("bio", "2", true);
  const AT = 1_792_000_000_000;   /* an instant, written out: a retired room and the fixture's storage read no clock, so any instant serves */
  const tables = [...x.ctx.storage.sql.exec(`SELECT name FROM sqlite_master WHERE type='table'`)];
  assert.deepEqual(tables, [], "nothing was migrated: no table, no row written");
  await x.ctx.storage.setAlarm(AT + 1000);
  const res = await x.fetch("/whoami?viewer=class:admin");
  assert.equal(res.status, 410);
  assert.deepEqual(await res.json(), { ok: false, reason: "ROOM_RETIRED", code: "ROOM_RETIRED", retired: true });
  assert.equal((await x.s.ask({ member: "member:ann" })).status, 410);
  assert.equal((await x.s.draft({})).status, 410);
  assert.equal((await x.s.dispatchMemberRun({})).reason, "ROOM_RETIRED");
  const fields = await x.s.groupFields({});
  assert.equal("reason" in fields ? fields.reason : undefined, "ROOM_RETIRED");
  assert.notEqual(await x.ctx.storage.getAlarm(), null);
  await x.s.alarm();
  assert.equal(await x.ctx.storage.getAlarm(), null, "its alarm is deleted when it fires");
  await x.ctx.storage.setAlarm(AT + 1000);
  assert.equal((await x.s.onAlarm(AT)).reason, "ROOM_RETIRED");
  assert.equal(await x.ctx.storage.getAlarm(), null);
  await x.ctx.storage.setAlarm(AT + 1000);
  await x.s.watchdog(AT);
  assert.equal(await x.ctx.storage.getAlarm(), null, "the cron's call does not wake it either");
  assert.deepEqual([...x.ctx.storage.sql.exec(`SELECT name FROM sqlite_master WHERE type='table'`)], [], "still nothing written");
});
test("R95 (G83) T-retired controls: the current room is not inert (generation 2 named `bio~g2`; generation 1 named `bio`; a suite's private instance, whose id has no room name); removing the generation makes the old room current again", async () => {
  for (const [name, gen] of /** @type {Array<[string, string | undefined]>} */ ([["bio~g2", "2"], ["scratch~g2", "2"], ["bio", undefined], ["scratch", "1"]])) {
    const x = await roomWorld(name, gen);
    const res = await x.fetch("/whoami?viewer=class:admin");
    assert.notEqual(res.status, 410, `${name} @ ${gen ?? "none"}`);
  }
  const suite = await store({});
  assert.notEqual((await suite.fetch("/whoami?viewer=class:admin")).status, 410, "a private instance is no room");
});

/* ---- the Worker as a whole, on workerd, through a recording proxy over the real binding ---- */
/* The few members of Miniflare's Durable Object namespace this suite uses (the tool's description of `miniflare` leaves
   the namespace's kind unresolved): a stub by an id from a name, and the stub's fetch, whose status and JSON are read. */
/** @typedef {{status: number, json(): Promise<unknown>}} StubAnswer */
/** @typedef {{fetch(url: string): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => v !== null && typeof v === "object" && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** Miniflare's namespace, read as the few members used; anything else throws the `TypeError` calling its `idFromName` threw.
 *  @param {unknown} v @param {string} what @returns {Namespace} */
const namespace = (v, what) => { if (!isNamespace(v)) throw new TypeError(`${what}.idFromName is not a function`); return v; };
/** The Worker as Miniflare hands it, read as the one member used: its `scheduled` handler.
 *  @typedef {{scheduled(controller: {cron: string, scheduledTime: Date}): Promise<unknown>}} ScheduledWorker */
/** @param {unknown} v @returns {v is ScheduledWorker} */
const isScheduledWorker = (v) => v !== null && typeof v === "object" && "scheduled" in v && typeof v.scheduled === "function";
/** Miniflare's Worker, read as its `scheduled` handler; anything else throws the `TypeError` calling it threw.
 *  @param {unknown} v @returns {ScheduledWorker} */
const worker = (v) => { if (!isScheduledWorker(v)) throw new TypeError("w.scheduled is not a function"); return v; };
const ENTRY = fileURLToPath(new URL("./g83-entry.mjs", import.meta.url));
const TOKENS = { ADMIN_TOKEN: "adm-g83-0123456789abcdef", DAEMON_TOKEN: "dmn-g83-0123456789abcdef", PROBE_TOKEN: "prb-g83-0123456789abcdef" };
/** @type {Miniflare[]} */
const booted = [];
/** @param {Setting} extra @param {string} [persist] */
const boot = (extra, persist = mkdtempSync(join(tmpdir(), "plane-g83-"))) => {
  const mf = new Miniflare({
    modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } },
    r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { INSTANCE_NAME: "town", VERSION: "test", ...TOKENS, ...extra },
    serviceBindings: { SELF: kCurrentWorker },   /* `livefire` calls the Worker itself */
    durableObjectsPersist: persist,
  });
  booted.push(mf);
  return { mf, persist };
};
after(async () => { for (const mf of booted) await mf.dispose().catch(() => {}); });
const ADM = { headers: { authorization: `Bearer ${TOKENS.ADMIN_TOKEN}` } };
/** Each site's label and the rooms it obtained, as the recording proxy lists them, in the order walked.
 *  @param {Miniflare} mf @returns {Promise<Map<string, Listed>>} */
async function walk(mf) {
  /** @param {string} path @param {typeof ADM} [init] */
  const hit = (path, init) => (init === undefined ? mf.dispatchFetch("http://x" + path)
    : mf.dispatchFetch("http://x" + path, { headers: { authorization: init.headers.authorization } })).then((r) => r.text());
  await mf.dispatchFetch("http://x/__g83/reset");
  /** @type {Map<string, Listed>} */
  const seen = new Map(/** @type {Array<[string, Listed]>} */ ([]));
  /** @param {string} label @param {() => Promise<unknown>} fn */
  const mark = async (label, fn) => { const before = list(await (await mf.dispatchFetch("http://x/__g83/calls")).json(), "calls").length; await fn(); seen.set(label, list(await (await mf.dispatchFetch("http://x/__g83/calls")).json(), "calls").slice(before)); };
  await mark("public read", () => hit("/api/?op=instancegroup"));
  await mark("gated op (the plane's door)", () => hit("/api/?op=registeraudit", ADM));
  await mark("generic forward (control-plane)", () => hit("/api/?op=stats", ADM));
  await mark("selftest", () => hit("/api/?op=selftest", ADM));
  await mark("livefire", () => hit("/api/?op=livefire", ADM));
  await mark("scheduled watchdog", async () => { const w = worker(await mf.getWorker()); await w.scheduled({ cron: "*/5 * * * *", scheduledTime: new Date() }); });
  return seen;
}
/** @type {Array<[string, Setting, (n: string) => string, HintOption | undefined]>} */
const WORKER_CASES = [
  ["STORE_LOCATION=wnam: every get carries the hint", { STORE_LOCATION: "wnam" }, (n) => n, { locationHint: "wnam" }],
  ["STORE_GENERATION=2: every room is `bio~g2` or `scratch~g2`", { STORE_GENERATION: "2" }, (n) => `${n}~g2`, undefined],
  ["neither: exactly today's calls", {}, (n) => n, undefined],
  ["bad values (`bogus`, `02`): no hint, generation 1", { STORE_LOCATION: "bogus", STORE_GENERATION: "02" }, (n) => n, undefined],
  ["`WNAM`: no hint", { STORE_LOCATION: "WNAM" }, (n) => n, undefined],
];
/** The T2 test of the whole Worker under the case `label` names. @param {string} label */
const t2Worker = (label) => {
  const [, extra, naming, options] = must(WORKER_CASES.find(([l]) => l === label), label);
  return async () => {
    const { mf } = boot(extra);
    const seen = await walk(mf);
    for (const [path, calls] of seen) {
      assert.ok(calls.length >= 1, `${path} obtained a room`);
      for (const c of calls) {
        assert.ok(get(c, "name") === naming("bio") || get(c, "name") === naming("scratch"), `${path}: room ${get(c, "name")}`);
        assert.equal(get(c, "argc"), options ? 2 : 1, `${path}: ${JSON.stringify(c)}`);
        if (options) assert.deepEqual(get(c, "options"), options, path);
      }
    }
  };
};
test("R95 (G83) T2 on workerd, the whole Worker: STORE_LOCATION=wnam: every get carries the hint", { timeout: 180_000 }, t2Worker("STORE_LOCATION=wnam: every get carries the hint"));
test("R95 (G83) T2 on workerd, the whole Worker: STORE_GENERATION=2: every room is `bio~g2` or `scratch~g2`", { timeout: 180_000 }, t2Worker("STORE_GENERATION=2: every room is `bio~g2` or `scratch~g2`"));
test("R95 (G83) T2 on workerd, the whole Worker: neither: exactly today's calls", { timeout: 180_000 }, t2Worker("neither: exactly today's calls"));
test("R95 (G83) T2 on workerd, the whole Worker: bad values (`bogus`, `02`): no hint, generation 1", { timeout: 180_000 }, t2Worker("bad values (`bogus`, `02`): no hint, generation 1"));
test("R95 (G83) T2 on workerd, the whole Worker: `WNAM`: no hint", { timeout: 180_000 }, t2Worker("`WNAM`: no hint"));

test("R95 (G83) T-retired on workerd: the room `bio` of generation 1, after the deploy sets generation 2, refuses a request; removing the generation makes it current again", { timeout: 180_000 }, async () => {
  const first = boot({});
  assert.equal((await first.mf.dispatchFetch("http://x/api/?op=whoami", { headers: { authorization: ADM.headers.authorization } })).status, 200);
  const ns1 = namespace(await first.mf.getDurableObjectNamespace("STORE"), "ns1");
  assert.equal((await ns1.get(ns1.idFromName("bio")).fetch("http://do/instancegroup")).status, 200, "the room serves while it is current");
  await first.mf.dispose();
  const second = boot({ STORE_GENERATION: "2" }, first.persist);
  const ns2 = namespace(await second.mf.getDurableObjectNamespace("STORE"), "ns2");
  const old = await ns2.get(ns2.idFromName("bio")).fetch("http://do/instancegroup");
  assert.equal(old.status, 410, "generation 1's room is retired");
  assert.equal(get(await old.json(), "reason"), "ROOM_RETIRED");
  assert.equal((await second.mf.dispatchFetch("http://x/api/?op=whoami", { headers: { authorization: ADM.headers.authorization } })).status, 200, "the new room serves");
  await second.mf.dispose();
  const third = boot({}, first.persist);
  const ns3 = namespace(await third.mf.getDurableObjectNamespace("STORE"), "ns3");
  assert.equal((await ns3.get(ns3.idFromName("bio")).fetch("http://do/instancegroup")).status, 200, "removing the generation makes it current again, its data as it was");
});
