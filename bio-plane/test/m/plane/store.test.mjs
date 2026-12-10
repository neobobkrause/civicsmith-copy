/* plane: the Durable Object class (R1, R4, R9, R95, R111, R114), driven through its own interface: construction over a storage,
   its `fetch` (the store's one door), `alarm`/`onAlarm`/`schedAlarmAt`, the RPC methods, and what the assembled store holds. The
   composition itself (the modules' order, the migration pass, the route map) is `store-assembly`'s, tested there. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { store, storage, Store } from "./fixture.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { schedulerOf } from "../../../src/scheduler/index.mjs";
import { instanceSetupOf } from "../../../src/setup.mjs";
const { ownMaps } = await import("./maps.mjs");   /* after the fixture: control-plane reaches `cloudflare:workers` */
/** @import { PlaneHost } from "../../../src/plane/store.mjs" */
/** @import { FixtureRow, SqlValue } from "./fixture.mjs" */

/** The fixture's state, a stand-in over node:sqlite, as the Store takes it and hands it to each module's `…Of` (plane's
 *  `PlaneHost`, which store-assembly leaves unstated). @param {PlaneHost} ctx @returns {PlaneHost} */
const host = (ctx) => ctx;
/** An object, read by member: a value the Store's own answers or the plane's own file hold (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isMembers(x) ? x[k] : undefined;   /* a step from a value that is no object reads undefined (none here reads a text's own member) */
  }
  return x;
};
/** A value's own keys, as `Object.keys` lists them: of undefined or null it throws the `TypeError` it threw.
 *  @param {unknown} v @returns {string[]} */
const keysOf = (v) => { if (v === undefined || v === null) throw new TypeError("Cannot convert undefined or null to object"); return Object.keys(v); };
/** A value's own values, as `Object.values` lists them: of undefined or null it throws the `TypeError` it threw.
 *  @param {unknown} v @returns {unknown[]} */
const valuesOf = (v) => { if (v === undefined || v === null) throw new TypeError("Cannot convert undefined or null to object"); return Object.keys(v).map((k) => get(v, k)); };
/** A value the code below calls a member of: null or absent, it throws the `TypeError` reading a member of either threw.
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const present = (v, what) => { if (v === undefined || v === null) throw new TypeError(`Cannot read properties of ${v} (${what})`); return v; };
/** A function the code below calls: absent, it throws the `TypeError` calling none threw.
 *  @template T @param {T | undefined} f @param {string} what @returns {T} */
const callable = (f, what) => { if (f === undefined) throw new TypeError(`${what} is not a function`); return f; };
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** What `for … of` walks in a JSON value: a list's elements or a text's characters; anything else throws the `TypeError` it threw.
 *  @param {unknown} v @param {string} what @returns {Listed | string} */
const iterable = (v, what) => { if (typeof v === "string" || isList(v)) return v; throw new TypeError(`${what} is not iterable`); };

/** @param {{exec(q: string, ...args: (SqlValue | boolean | undefined)[]): Iterable<FixtureRow | undefined, undefined, undefined>}} sql the fixture's storage's `sql` */
const tables = (sql) => [...sql.exec(`SELECT type, name, sql FROM sqlite_master ORDER BY type, name`)].map((r) => ({ ...r }));
/** The instant each case's clock stands at, 2026-10-26T04:20:00Z: the runner's mock of `Date`, which the object reads too (no real clock is read). */
const NOW = 1_792_988_400_000;
/** @param {Response} res */
const json = async (res) => ({ status: res.status, body: await res.json() });

test("R1: construction starts instance-setup once per object: a second construction on the same object starts nothing, and its registrations stand once", async () => {
  const st = storage();
  const env = { STORE: { idFromName: (/** @type {string} */ n) => n } };
  for (let i = 0; i < 2; i++) { new Store(st.ctx, env); for (const p of st.blocked) await p; }
  const again = await instanceSetupOf(host(st.ctx)).start();
  assert.equal(again.started, false, "instance-setup had already started on this object");
  /* Its registrations were made once: the producing-group fact and the group-domain consumer refuse a second. */
  assert.equal(promotionOf(host(st.ctx)).registerFact("producingGroup", "instance-setup", () => null).ok, false);
  assert.equal(get(schedulerOf(host(st.ctx)).register("instance-setup", { name: "group-domain-recheck", key: "groupdomain",
    due: () => null, wake: () => null, tick: () => null }), "reason"), "CONSUMER_DECLARED");
});

test("R4: `alarm` and `onAlarm(now)` are scheduler's, answered as it answers; `schedAlarmAt` is its alarm read", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW });
  const x = await store();
  const now = NOW;
  const r = await x.s.onAlarm(now);
  assert.deepEqual(Object.keys(r).slice(0, 10),
    ["swept", "drained", "created", "folded", "refused", "waiting", "remaining", "rearmed", "nextAt", "probes"]);
  assert.equal(await x.s.schedAlarmAt(), await schedulerOf(host(x.ctx)).alarmAt());
  assert.equal(await x.s.schedAlarmAt(), get(r, "nextAt"), "the alarm stands where the reconcile left it");
  await x.s.alarm();
  assert.equal(await x.s.schedAlarmAt(), await schedulerOf(host(x.ctx)).alarmAt());
});


test("R9: the plane holds no route, no table and no answer of its own: every route is a module's, and every answer is a module's through the door", async () => {
  const x = await store();
  const url = new URL("http://do/x");
  const owners = new Map(/** @type {Array<[string, string]>} */ ([]));

  for (const [mod, m] of ownMaps(x.ctx, url, null)) for (const op of Object.keys(m)) if (!owners.has(op)) owners.set(op, mod);
  for (const op of Object.keys(callable(x.s.routes, "x.s.routes").call(x.s, url, null))) assert.ok(owners.has(op), `op=${op} is a module's`);
  /* The class answers nothing outside the frame: the unknown route's refusal is the frame's own sentence. */
  const r = await json(await x.fetch("/plane"));
  assert.deepEqual(r.body, { ok: false, error: "unknown op: plane" });
  /* No table is named for it. */
  assert.equal(tables(x.ctx.storage.sql).some((t) => /plane/i.test(String(t.name)) && !/^(?:sqlite_)/.test(String(t.name))), false);
});

test("R1: the class holds no construction, route map or frame of its own: its methods are the RPCs, the alarm's and `fetch`, and a store request is answered by the assembled store's frame", async () => {
  assert.deepEqual(Object.getOwnPropertyNames(Store.prototype).filter((k) => k !== "constructor").sort(),
    ["alarm", "ask", "dispatchMemberRun", "draft", "fetch", "groupFields", "onAlarm", "schedAlarmAt", "watchdog"]);
  const x = await store();
  const res = await x.fetch("/membershiplist?viewer=member:nobody");
  assert.ok(res.status >= 200 && res.status < 500, "the frame answered");
  assert.ok(present(res.headers.get("server-timing"), "reading 'startsWith'").startsWith("object;dur="), "the class stamps its I/O time on the frame's answer");
});

test("R95, R111, R114: a retired room is inert: it builds nothing, answers 410 ROOM_RETIRED to a request and ROOM_RETIRED to each RPC, and deletes its alarm when it fires", async () => {
  const st = storage();
  /** @type {number | null} */
  let alarm = 99;
  st.ctx.storage.deleteAlarm = async () => { alarm = null; };
  const retiredId = { name: "bio~g2", equals: () => false, toString: () => "bio~g2" };
  st.ctx.id = retiredId;
  const s = new Store(st.ctx, { STORE: { idFromName: (/** @type {string} */ n) => n } });
  assert.equal(st.blocked.length, 0, "no migration or start was handed to the runtime");
  assert.deepEqual(tables(st.ctx.storage.sql), [], "nothing was written");
  const r = await s.fetch(new Request("http://do/membershiplist"));
  assert.equal(r.status, 410);
  assert.equal(get(await r.json(), "reason"), "ROOM_RETIRED");
  for (const m of /** @type {const} */ (["ask", "draft"])) { const a = await s[m]({}); assert.equal(a.status, 410, m); }
  for (const m of /** @type {const} */ (["dispatchMemberRun", "groupFields"])) assert.equal(get(await s[m]({}), "reason"), "ROOM_RETIRED", m);
  assert.equal(await s.schedAlarmAt(), null);
  await s.alarm();
  assert.equal(alarm, null, "the alarm was deleted when it fired");
  /* control: a suite's private instance (a name that is no room) is never retired */
  const p = storage(), privateId = { name: "private-suite", equals: () => false }; p.ctx.id = privateId;
  new Store(p.ctx, { STORE: { idFromName: (/** @type {string} */ n) => n } });
  assert.ok(p.blocked.length > 0, "a private instance is built");
});

test("R56 (T49; K3366; setup-words R11–R13): the class holds no member-facing English: a retired room's answers are codes and flags, never a sentence, and every key words-reads.json lists for plane is held by the words list", async () => {
  const { hasWord } = await import("../../../src/setup-words/index.mjs");
  const { readFileSync } = await import("node:fs");
  const st = storage();
  const retiredId = { name: "bio~g2", equals: () => false };
  st.ctx.id = retiredId;
  const s = new Store(st.ctx, { STORE: { idFromName: (/** @type {string} */ n) => n } });
  const answers = [await (await s.fetch(new Request("http://do/membershiplist"))).json(), await s.dispatchMemberRun({}), await s.groupFields({})];
  for (const a of answers) {
    assert.deepEqual(keysOf(a).sort(), ["code", "ok", "reason", "retired"], "a code and flags only");
    for (const v of valuesOf(a)) if (typeof v === "string") assert.ok(!/\s/.test(v), `${v} is a code, not a sentence`);
  }
  const reads = get(JSON.parse(readFileSync(new URL("../../../../docs/development/ux-substrate/screens/words-reads.json", import.meta.url), "utf8")), "modules", "plane", "reads");
  for (const k of iterable(reads, "reads")) assert
.equal(hasWord(k), true, `${k} is held by the words list`);
  assert.equal(hasWord("zz.no.such.key"), false, "control: an unknown key is not held");
});
