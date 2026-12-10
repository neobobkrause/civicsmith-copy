/* plane R79, R80 (fix round 6, G1; K4566, K4570), the platform check L: on workerd under Miniflare, the Worker's real `scheduled` handler
   over the real Durable Object. An object that owes work and has lost its alarm is healed by the cron's call; a double fire and a
   fire twenty minutes late change nothing further; a restart over the same storage (the deploy's) then a fire runs the work once;
   an object held for longer than the bound makes the handler return inside its bound, failed, with the second object still
   asked; a member never sees a stall, an administrator does. The numbers are printed. The scheduler's `watch` and `health`
   (SCHEDULER #39) must be merged: until then these are RED BY NAME. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { firstOfThree } from "./three-measurements.mjs";

/** A value a member is read off, as the language reads it: anything but undefined and null. Here: the plane's own entry's, object's and Worker's answers, read by member (R2).
 *  @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isMembers(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** A value whose own keys are listed: undefined or null throws the `TypeError` listing them threw.
 *  @param {unknown} v @param {string} what @returns {{}} */
const keyed = (v, what) => { if (v === undefined || v === null) throw new TypeError(`Cannot convert undefined or null to object (${what})`); return v; };
/** A value the `in` operator searches: anything but an object throws the `TypeError` it threw.
 *  @param {unknown} v @param {string} what @returns {object} */
const searched = (v, what) => { if (v === null || (typeof v !== "object" && typeof v !== "function")) throw new TypeError(`Cannot use 'in' operator to search for a key in ${what}`); return v; };
/** A stub's answer, read as the members used. @typedef {{status: number, text(): Promise<string>, json(): Promise<unknown>}} StubAnswer */
/** @typedef {{fetch(url: string): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => v !== null && typeof v === "object" && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** Miniflare's namespace, read as the few members used; anything else throws the `TypeError` calling its `idFromName` threw.
 *  @param {unknown} v @param {string} what @returns {Namespace} */
const namespace = (v, what) => { if (!isNamespace(v)) throw new TypeError(`${what}.idFromName is not a function`); return v; };
/** Miniflare's Worker, read as the one member used: its `scheduled` handler's door. @typedef {{scheduled(event: {cron: string, scheduledTime: Date}): Promise<unknown>}} Worker */
/** @param {unknown} v @returns {v is Worker} */
const isWorker = (v) => typeof get(v, "scheduled") === "function";
/** Miniflare's Worker; anything else throws the `TypeError` calling its `scheduled` threw.
 *  @param {unknown} v @param {string} what @returns {Worker} */
const worker = (v, what) => { if (!isWorker(v)) throw new TypeError(`${what}.scheduled is not a function`); return v; };
/** A real pause's resolver. @typedef {(v: void) => void} Resolve */

const ENTRY = fileURLToPath(new URL("./l79-entry.mjs", import.meta.url));
const persist = mkdtempSync(join(tmpdir(), "plane-l79-"));
const boot = () => new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Watched", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { INSTANCE_NAME: "l79", VERSION: "test", ADMIN_TOKEN: "adm-l79", MEMBER_TOKEN: "mem-l79", DAEMON_TOKEN: "dmn-l79", PROBE_TOKEN: "prb-l79" },
  durableObjectsPersist: persist,
});
let mf = boot();
after(() => mf.dispose());
const stub = async (name = "bio") => { const ns = namespace(await mf.getDurableObjectNamespace("STORE"), "ns"); return ns.get(ns.idFromName(name)); };
/** @param {string} path @param {string} [name] @returns {Promise<unknown>} the entry's answer */
const ask = async (path, name = "bio") => { const r = await (await stub(name)).fetch(`http://do/l79/${path}`); const t = await r.text(); assert.equal(r.status, 200, t); return JSON.parse(t); };
const fire = async (scheduledTime = Date.now()) => worker(await mf.getWorker(), "(await mf.getWorker())").scheduled({ cron: "*/5 * * * *", scheduledTime: new Date(scheduledTime) });
const owed = async (/** @type {string} */ viewer) => (await (await (await stub()).fetch(`http://do/owedwork?viewer=${viewer}`)).json());
/** @param {() => Promise<unknown>} fn @param {number} [ms] */
const until = async (fn, ms = 90_000) => { const t0 = Date.now(); for (let v = await fn(); ; v = await fn()) { if (v) return Date.now() - t0; if (Date.now() - t0 > ms) throw new Error("timed out"); await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 100)); } };
const D = "c".repeat(64);

test("R79 L: an object that owes work and has lost its alarm runs nothing on its own; the cron's call sets the alarm and the row runs, once; a second fire, and one twenty minutes late, run nothing more", async () => {
  await ask(`owe?sha=${D}`);
  let s = await ask("state");
  assert.equal(get(s, "alarm"), null, "no alarm");
  assert.equal(get(s, "pending", "length"), 1);
  await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 1500));
  s = await ask("state");
  assert.deepEqual([get(s, "pending", "length"), get(s, "readHeld")], [1, 0], "left alone, it does not heal: the premise");
  const at = Date.now();
  const first = await fire(at);
  assert.equal(get(first, "outcome"), "ok");
  const took = await until(async () => get(await ask("state"), "pending", "length") === 0);
  console.log(`# L79: no alarm, one row owed; the watchdog fired and the row had run ${took} ms after it returned`);
  s = await ask("state");
  assert.equal(get(s, "readHeld"), 1, "run once");
  assert.equal(get(s, "health", "watchdog_seen"), at, "the object recorded the fire");
  assert.equal(get(await fire(at), "outcome"), "ok");
  assert.equal(get(await fire(Date.now() - 20 * 60_000), "outcome"), "ok");
  await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 500));
  s = await ask("state");
  assert.equal(get(s, "readHeld"), 1, "a double fire and a late one run nothing more");
  assert.equal(get(s, "health", "watchdog_seen"), at, "never backwards");
  /* the scratch object was asked too: it too recorded the fire */
  assert.equal(get(await ask("state", "scratch"), "health", "watchdog_seen"), at);
});

test("R80 L: an administrator's `owedwork`, asked of the object, carries what the watchdog saw, and a member's carries none of it", async () => {
  const admin = get(await owed("class:admin"), "result");
  for (const k of ["last_run", "alarm_at", "stale", "oldest_overdue", "watchdog_seen"]) assert.ok(k in searched(admin, "admin"), k);
  assert.equal(typeof get(admin, "watchdog_seen"), "number");
  const member = get(await owed("member:ann"), "result");
  assert.deepEqual(Object.keys(keyed(member, "member")).sort(), ["ok", "owed"]);
});

test("R79 L: a restart over the same storage (the deploy's), then a fire: the row owed is read once in all, and the second boot's fire is a sound one", async () => {
  const sha = "b".repeat(64);
  await ask(`owe?sha=${sha}`);
  await mf.dispose();
  mf = boot();
  /* the restart re-derives the alarm from the ledger (the scheduler's start) and the row is read by it; the watchdog then has nothing to do */
  await until(async () => get(await ask("state"), "pending", "length") === 0);
  const before = get(await ask("state"), "readHeld");
  const at = Date.now();
  assert.equal(get(await fire(at), "outcome"), "ok");
  await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 500));
  const s = await ask("state");
  assert.equal(get(s, "readHeld"), before, "the fire after the restart reads nothing again");
  assert.equal(get(s, "health", "watchdog_seen"), at);
});

test("R79 L: an object held for fourteen seconds (every other call waits behind it): the handler returns inside its bound, failed, and the second object was still asked", async () => {
  /* the bound is the plane's, its upper side the machine's load too: up to three measurements, each the object held anew for fourteen seconds and the
     watchdog fired at it, the hold awaited to its end before the next (`three-measurements.mjs`) */
  await firstOfThree(async (nth) => {
    const held = (await stub()).fetch("http://do/l79/hold?ms=14000").then((r) => r.text(), () => null);
    await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 500));
    const at = Date.now();
    const t0 = Date.now();
    const r = await fire(at);
    const took = Date.now() - t0;
    console.log(`# L79: object busy 14 s, measurement ${nth + 1}; the watchdog returned after ${took} ms, outcome ${get(r, "outcome")}`);
    assert.equal(get(r, "outcome"), "exception", "a failed run is what Cron Events record");
    assert.equal(get(await ask("state", "scratch"), "health", "watchdog_seen"), at, "scratch was asked");
    await held;
    return took;
  }, (took) => took >= 9_500 && took < 12_500 ? null : `bounded at 10 s (${took} ms)`);
  /* the call that waited behind the hold is answered when it ends; the object is sound, and the next cycle's fire is */
  assert.equal(get(await fire(Date.now()), "outcome"), "ok", "and the next cycle is sound");
});

test("R79 L: an alarm seeded in the past on workerd: observed, then the fire leaves the object with its work done and an alarm that is not in the past", async () => {
  const sha = "a".repeat(64);
  await ask(`owe?sha=${sha}`);
  const seeded = await ask(`alarm-at?at=${Date.now() - 3 * 3_600_000}`);
  await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 1500));
  const mid = await ask("state");
  console.log(`# L79: past alarm seeded at ${get(seeded, "alarm")}; after 1.5 s the row ${get(mid, "pending", "length") ? "was NOT" : "was"} run by the platform, alarm now ${get(mid, "alarm")}`);
  assert.equal(get(await fire(Date.now()), "outcome"), "ok");
  await until(async () => get(await ask("state"), "pending", "length") === 0);
  const s = await ask("state");
  assert.ok(get(s, "alarm") === null || Number(get(s, "alarm")) > Date.now() - 5000, "no alarm left in the past");
});
