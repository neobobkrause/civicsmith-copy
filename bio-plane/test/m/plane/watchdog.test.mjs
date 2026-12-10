/* plane R79, R80 (fix round 6, G1; K4565, K4566, K4570; scheduler R28, R29): THE SECOND CLOCK. The Worker's `scheduled` handler, once a
   cycle, asks each of the two objects (`bio`, `scratch`) to `watchdog(at)`, bounded, and throws when any failed; the object's
   `watchdog` is the scheduler's `watch(at)`; `owedwork` shows an administrator what the watchdog saw. Handler tests run with a
   scripted STORE binding; the object's own through the real `Store`. The scheduler's `watch` and `health` (SCHEDULER #39, B3, B4)
   are read from the tranche: until they merge, the tests that reach them are RED BY NAME. */
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { store } from "./fixture.mjs";

/** @import { PlaneHost } from "../../../src/plane/store.mjs" */

const mod = await import("../../../src/plane/watchdog.mjs").catch(() => ({}));
const entry = await import("../../../src/plane/index.mjs");

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the Worker's default export,
   whose `scheduled` the plane's index.mjs states with the controller and the bindings only, where the test hands the
   runtime's third argument too (it waits on the plane's index.mjs stating it); and the broken bindings the test hands the
   watchdog on purpose (no `STORE`, a stub without `watchdog`), which its stated `WatchdogEnv` does not take. */
/** @param v */
const unstated = (v) => v;
/** A value read by member: a value this test's own stand-ins, the plane's own file or the Store's own answers hold, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isThere(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** A value's own keys, as `Object.keys` lists them: of undefined or null it throws the `TypeError` it threw.
 *  @param {unknown} v @returns {string[]} */
const keysOf = (v) => { if (v === undefined || v === null) throw new TypeError("Cannot convert undefined or null to object"); return Object.keys(v); };
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** A list the code below calls `map` on; anything else throws a `TypeError`, as calling it did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what}.map is not a function`); return v; };
/** A value the code below reads a member of: absent, it throws the `TypeError` reading a member of undefined threw.
 *  @template T @param {T | undefined} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`Cannot read properties of undefined (${what})`); return v; };
/** watchdog.mjs's handler, as the test calls it: where loading the file failed (`mod` is then empty), calling it throws the
 *  `TypeError` calling none threw. */
const watchdogOf = () => { if (!("watchdog" in mod)) throw new TypeError("mod.watchdog is not a function"); return mod.watchdog; };
/** A real wait: a turn of the event loop and more, in which the process reports a rejection nothing caught.
 *  @param {number} ms @returns {Promise<void>} */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Until the promises that can settle have, and what waits on them has run: sixteen turns of the microtask queue, where the
 *  handler's own chain from an object's answer to its cleared bound is three. No clock moves. @returns {Promise<void>} */
const settled = async () => { for (let turn = 0; turn < 16; turn++) await Promise.resolve(); };
/* The instant the mock clock stands at where a test stops the clock (the runner's mock timers), written out. */
const NOW = 1_792_000_000_000;

/** What a scripted object answers its `watchdog(at)`. @typedef {(at: number) => unknown} WatchAnswerOf */
/** A stub the scripted binding hands out: the name it was got by, and its `watchdog`. @typedef {{id: unknown, watchdog: (at: number) => unknown}} ScriptedStub */
/* a STORE binding that answers `watchdog(at)` for each name from `answers[name]`, and records every stub it hands out */
/** @param {{[name: string]: WatchAnswerOf}} answers */
function binding(answers) {
  /** @type {ScriptedStub[]} */
  const stubs = [];
  /** @type {Array<[unknown, number]>} */
  const calls = [];
  /** @param {string} name @param {number} at */
  const answer = (name, at) => { if (typeof answers[name] !== "function") throw new TypeError("answers[id.n] is not a function"); return answers[name](at); };
  const STORE = {
    idFromName: (/** @type {string} */ n) => ({ n }),
    get: (/** @type {unknown} */ id) => { const stub = { id: get(id, "n"), watchdog: (/** @type {number} */ at) => { calls.push([get(id, "n"), at]); return answer(String(get(id, "n")), at); } }; stubs.push(stub); return stub; },
  };
  return { env: { STORE }, stubs, calls };
}
const ok = () => ({ alarm_at: null, last_run: null, running_since: null, rearmed: false, why: null });
/** @param {number} [scheduledTime] */
const controller = (scheduledTime = Date.parse("2026-10-22T16:00:00Z")) => ({ cron: "*/5 * * * *", scheduledTime });
const logged = () => { const m = mock.method(console, "error", () => {}); return { lines: () => m.mock.calls.map((c) => c.arguments[0]), stop: () => { m.mock.restore(); } }; };

test("R79: `scheduled` is the Worker's second export beside `fetch`, and is the handler of watchdog.mjs", () => {
  assert.equal(typeof entry.default.scheduled, "function");
  assert.equal(typeof ("watchdog" in mod ? mod.watchdog : undefined), "function", "watchdog.mjs exports `watchdog(controller, env)`");
  assert.deepEqual(Object.keys(entry.default).sort(), ["fetch", "scheduled"]);
});

test("R79: each of the two objects, `bio` then `scratch`, is asked once through a fresh stub, with the time the cron was scheduled for; every answer sound: it returns and says nothing", async () => {
  const w = binding({ bio: ok, scratch: ok });
  const log = logged();
  try {
    assert.equal("WATCHDOG_BOUND_MS" in mod ? mod.WATCHDOG_BOUND_MS : undefined, 10_000);
    assert.deepEqual([...must("WATCHDOG_OBJECTS" in mod ? mod.WATCHDOG_OBJECTS : undefined, "mod.WATCHDOG_OBJECTS is not iterable")], ["bio", "scratch"]);
    const c = controller();
    await unstated(entry.default).scheduled(c, w.env, { waitUntil() { throw new Error("no waitUntil work"); } });
    assert.deepEqual(w.calls, [["bio", c.scheduledTime], ["scratch", c.scheduledTime]]);
    assert.equal(w.stubs.length, 2, "a fresh stub for each");
    assert.notEqual(w.stubs[0], w.stubs[1]);
    assert.deepEqual(log.lines(), [], "a quiet success");
  } finally { log.stop(); }
});

test("R79: an object that throws is recorded in one structured line, the second is still asked, and the handler then throws so the run is a failed one", async () => {
  const w = binding({ bio: () => { throw new Error("the stub is broken"); }, scratch: ok });
  const log = logged();
  try {
    await assert.rejects(() => watchdogOf()(controller(), w.env), /bio/);
    assert.deepEqual(w.calls.map((c) => c[0]), ["bio", "scratch"], "both tried");
    assert.equal(log.lines().length, 1, "one line");
    const line = JSON.parse(String(log.lines()[0]));
    assert.deepEqual(list(get(line, "failed"), "line.failed").map((f) => get(f, "object")), ["bio"]);
    assert.equal(get(line, "scheduledTime"), controller().scheduledTime);
    assert.match(String(get(line, "failed", "0", "message")), /the stub is broken/);
  } finally { log.stop(); }
  /* control: the same handler with both sound does not throw */
  const fine = binding({ bio: ok, scratch: ok });
  await watchdogOf()(controller(), fine.env);
});

test("R79: an object that never answers is given the bound, then recorded busy; the second is still asked; the handler returns within the bound plus a little and throws; a late rejection of the hung call is no unhandled rejection", async () => {
  /** @type {unknown[]} */
  const unhandled = [];
  const onUnhandled = (/** @type {unknown} */ e) => unhandled.push(e);
  process.on("unhandledRejection", onUnhandled);
  /** @type {Array<() => void>} the hung call's late rejection, brought by the test once the handler has returned */
  const late = [];
  /** @returns {Promise<never>} */
  const hung = () => new Promise((_, reject) => { late.push(() => reject(new Error("late"))); });
  const w = binding({ bio: hung, scratch: ok });
  const log = logged();
  /* the handler's bound runs on the runner's mock timers: the test passes the bound's 40 ms and nothing more */
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    let returned = false;
    const run = watchdogOf()(controller(), w.env, { bound: 40 });
    run.then(() => { returned = true; }, () => { returned = true; });
    await settled();   /* both are asked; `scratch` has answered and its bound is cleared */
    mock.timers.tick(40);
    await settled();
    assert.ok(returned, "bounded: the handler has returned at its bound, the hung call still out");
    await assert.rejects(run, /bio/);
    assert.deepEqual(w.calls.map((c) => c[0]), ["bio", "scratch"]);
    const line = JSON.parse(String(log.lines()[0]));
    assert.deepEqual(list(get(line, "failed"), "line.failed").map((f) => [get(f, "object"), get(f, "why")]), [["bio", "busy"]]);
    for (const reject of late) reject();
    mock.timers.reset();
    await sleep(300);
    assert.deepEqual(unhandled, [], "the hung call's later rejection is caught");
  } finally { mock.timers.reset(); log.stop(); process.off("unhandledRejection", onUnhandled); }
});

test("R79: an answer that is not an object (nothing, a string) is a broken answer and a failure; both broken: both recorded, one line", async () => {
  for (const bad of [undefined, null, "fine", 7]) {
    const w = binding({ bio: () => bad, scratch: () => bad });
    const log = logged();
    try {
      await assert.rejects(() => watchdogOf()(controller(), w.env), /bio/, String(bad));
      assert.equal(log.lines().length, 1);
      assert.deepEqual(list(get(JSON.parse(String(log.lines()[0])), "failed"), "JSON.parse(...).failed").map((f) => [get(f, "object"), get(f, "why")]), [["bio", "broken"], ["scratch", "broken"]]);
    } finally { log.stop(); }
  }
});

test("R79: no STORE binding, and a binding whose stub lacks the call, are failures of their own, not a crash: the handler throws after one line", async () => {
  for (const env of [{}, { STORE: { idFromName: (/** @type {string} */ n) => n, get: () => ({}) } }, { STORE: { idFromName: () => { throw new Error("no id"); }, get: () => ({}) } }]) {
    const log = logged();
    try {
      await assert.rejects(() => watchdogOf()(controller(), unstated(env)));
      assert.equal(log.lines().length, 1);
    } finally { log.stop(); }
  }
});

test("R79: `wrangler.jsonc` holds exactly one cron trigger, `*/5 * * * *`", () => {
  const text = readFileSync(fileURLToPath(new URL("../../../wrangler.jsonc", import.meta.url)), "utf8")
    .split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");
  const config = JSON.parse(text);
  assert.deepEqual(get(config, "triggers"), { crons: ["*/5 * * * *"] });
});

/* ---- the object's own: the real Store, over a storage whose alarm is a variable ---- */
const D = "d".repeat(64);
/** What `oldRow` writes through of a fixture's store (`fixture.mjs`' `store()`): its state's SQL.
 *  @typedef {{readonly ctx: {readonly storage: {readonly sql: {readonly exec: (q: string, ...args: Array<string | number>) => unknown}}}}} RowWorld */
/** @param {RowWorld} x @param {number} due @param {string} [sha] */
const oldRow = (x, due, sha = D) => x.ctx.storage.sql.exec(
  `INSERT INTO keeps_pending (sha, kind, parts, detail, attempts, registered_at, due_at) VALUES (?, 'reading', '[]', '{}', 0, ?, ?)`, sha, due, due);
/** @param {{alarm?: number | null}} [options] */
async function owedWorld({ alarm = null } = {}) {
  const x = await store({});
  let sets = 0;
  const set = x.ctx.storage.setAlarm;
  x.ctx.storage.setAlarm = async (t) => { sets++; return set(t); };
  /** @type {unknown[]} what the reading owner was asked */
  const asked = [];
  const { extractionOf } = await import("../../../src/extraction/index.mjs");
  const { readHeldAnswer } = await import("../extraction/fixtures.mjs");
  const readDone = await readHeldAnswer.read();   /* extraction's published read-to-its-end answer, made by its real reader */
  /** @type {PlaneHost} the fixture's state, a stand-in over node:sqlite, as the Store takes it */
  const host = x.ctx;
  // fixtures-own: harness a recorder of what the ledger asks the reading owner, answering extraction's published read-to-its-end answer: "no work ran" is read from the record, the answer is the owner's own
  extractionOf(host).readHeld = async (a) => { asked.push(a); return readDone; };
  await x.ctx.storage.deleteAlarm();
  if (alarm !== null) await x.ctx.storage.setAlarm(alarm);
  sets = 0;
  return { ...x, asked, sets: () => sets };
}


test("R79 (scheduler R29): `Store.watchdog(at)` sets the alarm of an object that owes work and has none, records what it saw, and runs no work and reads no row", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW });   /* the clock the Store and its scheduler read stands at NOW */
  const x = await owedWorld();
  const now = NOW, at = now - 1000;
  oldRow(x, now - 20 * 60_000);
  assert.equal(await x.ctx.storage.getAlarm(), null);
  const said = await x.s.watchdog(at);
  assert.equal("rearmed" in said ? said.rearmed : undefined, true);
  const alarm = await x.ctx.storage.getAlarm();
  assert.ok(alarm !== null && alarm >= now - 1000 && alarm <= now + 1000, "the alarm is set, at about now");
  assert.deepEqual(x.asked, [], "no work ran");
  const [row] = [...x.ctx.storage.sql.exec(`SELECT attempts, started_at FROM keeps_pending`)];
  assert.deepEqual([must(row, "reading 'attempts'").attempts, must(row, "reading 'started_at'").started_at], [0, null], "the ledger was not touched");
  assert.equal(get(await (await x.fetch("/owedwork?viewer=class:admin")).json(), "result", "watchdog_seen"), at);
  /* the alarm that is set runs the row, which is the whole point */
  await x.s.onAlarm(now + 1000);
  assert.equal(x.asked.length, 1);
});

test("R79 (scheduler R29): a spent alarm, long past and never run, is set afresh; a live one in the future with a fresh run is left alone, and the watchdog still records that it came", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW });   /* the clock the Store and its scheduler read stands at NOW */
  const spent = await owedWorld({ alarm: NOW - 3 * 3_600_000 });
  oldRow(spent, NOW - 4 * 3_600_000);
  const a = await spent.s.watchdog(NOW);
  assert.equal("rearmed" in a ? a.rearmed : undefined, true);
  assert.ok(Number(await spent.ctx.storage.getAlarm()) > NOW - 5000, "set afresh, not left in the past");

  /* an object that has just run its alarm, with its next one ahead: the daily passes done, so no work is owed */
  const live = await owedWorld();
  await live.s.onAlarm(NOW);
  await live.ctx.storage.setAlarm(NOW + 60_000);
  const base = live.sets();
  const at = NOW - 500;
  const b = await live.s.watchdog(at);
  assert.equal("rearmed" in b ? b.rearmed : undefined, false);
  assert.equal(live.sets(), base, "nothing set");
  const seen = get(await (await live.fetch("/owedwork?viewer=class:admin")).json(), "result");
  assert.equal(get(seen, "watchdog_seen"), at, "recorded though nothing was done");
  /* a second fire, and one 20 minutes late, change nothing further */
  await live.s.watchdog(at);
  await live.s.watchdog(NOW - 20 * 60_000);
  assert.equal(live.sets(), base);
  assert.equal(get(await (await live.fetch("/owedwork?viewer=class:admin")).json(), "result", "watchdog_seen"), at, "never backwards");
});

test("R80: `owedwork` gives an administrator `last_run`, `alarm_at`, `stale`, `oldest_overdue` and `watchdog_seen`, with and without a digest; a member gets the counts or the entries and none of them; reading it re-arms nothing", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW });   /* the clock the Store and its scheduler read stands at NOW */
  const x = await owedWorld();
  const due = NOW - 20 * 60_000;
  oldRow(x, due);
  const ask = async (/** @type {string} */ q) => get(await (await x.fetch(`/owedwork?${q}`)).json(), "result");
  /* R103 (fix round 9, G94): `watchdog_ran` and `running_since` beside R80's five, an administrator's only */
  const FIELDS = ["alarm_at", "last_run", "oldest_overdue", "running_since", "stale", "watchdog_ran", "watchdog_seen"];
  const admin = await ask("viewer=class:admin");
  assert.deepEqual(keysOf(admin).filter((k) => FIELDS.includes(k)).sort(), FIELDS);
  assert.deepEqual([get(admin, "last_run"), get(admin, "watchdog_seen"), get(admin, "running_since")], [null, null, null]);
  /* R102: the request's frame looked at the lost alarm once and armed it, before the read answered */
  assert.equal(typeof get(admin, "alarm_at"), "number", "the frame's heal armed the lost alarm (R102)");
  assert.ok(get(admin, "oldest_overdue") !== null && Number(get(admin, "oldest_overdue")) <= due, "the earliest wake that has come: the ledger's row or an earlier consumer's");
  assert.equal(get(admin, "stale"), true, "work owed for over two cycles and no run");
  assert.deepEqual(get(admin, "owed"), { reading: { owed: 1, final: 0 } });
  const adminSha = await ask(`viewer=class:admin&sha=${D}`);
  assert.deepEqual(keysOf(adminSha).filter((k) => FIELDS.includes(k)).sort(), FIELDS);
  assert.equal(get(adminSha, "owed", "length"), 1);
  /* an administrator member: the session of a member whose role is `admin` (membership R64) */
  const sql = x.ctx.storage.sql;
  sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated) VALUES ('ada', 'Cover ada', 'h_ada', 'admin', 'active', '["contribute"]', 't', 't')`);
  sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated) VALUES ('ann', 'Cover ann', 'h_ann', 'member', 'active', '["contribute"]', 't', 't')`);
  const ada = await ask("viewer=member:ada");
  assert.deepEqual(keysOf(ada).filter((k) => FIELDS.includes(k)).sort(), FIELDS, "an enrolled administrator");
  /* a member: the counts, the entries, and nothing of the stall; a caller's own `cls` makes no administrator */
  for (const q of ["viewer=member:ann", "viewer=member:ann&cls=admin", `viewer=member:ann&sha=${D}`, "viewer=class:member", "viewer=member:nobody", ""]) {
    const m = await ask(q);
    assert.deepEqual(keysOf(m).filter((k) => FIELDS.includes(k)), [], q);
  }
  /* the reads themselves arm nothing: the one alarm set is the frame's single look in five seconds (R102), whatever the number of reads */
  assert.equal(x.sets(), 1, "one look in five seconds, by the frame; the reads are read-only");
  assert.deepEqual(x.asked, []);
});
