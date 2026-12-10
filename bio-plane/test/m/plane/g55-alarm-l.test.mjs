/* plane (T51 fix round 6, G55's residual; K4426 (4), K4726), the platform check L of G55 (5), run with the real alarm: on workerd under Miniflare, the plane's REAL `Store` (its scheduler and the `ingest`
   consumer `calculations` R14 offers), a real Durable Object with its own alarm, real DO SQLite and R2 (`g55-alarm-l-entry.mjs`). A signed-in member (a session row laid by the entry, then the real door:
   `POST /api?op=moneyingest` with a bearer token) ingests 25,000 resolving rows; no tick is fired by hand: the object's own alarm runs every slice until the record is `done`. Counts, never times (R-CLOCK):
   the wait is bounded by the alarm's firings. The second test kills the object after two slices (a fresh Miniflare over the persisted store): it re-arms its alarm by itself and finishes with no duplicate. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";

/** A value read by member: the plane's own entry's and door's answers, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isThere(x) ? x[k] : undefined;   /* past the line above there is a value, so its member is read */
  }
  return x;
};
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** A list the code below calls `map` on; anything else throws a `TypeError`, as calling it did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what}.map is not a function`); return v; };
/** What an assertion is handed as its message: a text or an Error as it came, none for none, any other value as its text
 *  (as the assertion's message reads it). @param {unknown} v @returns {string | Error | undefined} */
const said = (v) => (v === undefined || v === null ? undefined : typeof v === "string" || v instanceof Error ? v : String(v));
/** A stub's answer, read as the members used. @typedef {{status: number, json(): Promise<unknown>}} StubAnswer */
/** @typedef {{fetch(url: string, init: {method: string, body: string}): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => v !== null && typeof v === "object" && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** Miniflare's namespace, read as the few members used; anything else throws the `TypeError` calling its `idFromName` threw.
 *  @param {unknown} v @param {string} what @returns {Namespace} */
const namespace = (v, what) => { if (!isNamespace(v)) throw new TypeError(`${what}.idFromName is not a function`); return v; };
/** A real pause's resolver. @typedef {(v: void) => void} Resolve */
/** A step of the entry, asked by name with a body: its answer. @typedef {(name: string, body?: unknown) => Promise<unknown>} Step */

const ENTRY = fileURLToPath(new URL("./g55-alarm-l-entry.mjs", import.meta.url));
const ROWS = 25_000;
const MAX_FIRINGS = 60;   /* 25,000 rows are 13 slices; the bound is on firings, never on a compute time */
/** @param {string} persist @param {number} [gate] */
const boot = (persist, gate) => new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "G55Plane", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { INSTANCE_NAME: "g55alarm", VERSION: "test", ADMIN_TOKEN: "adm", MEMBER_TOKEN: "mem", PROBE_TOKEN: "prb", DAEMON_TOKEN: "dmn", ACCOUNT_SEAL_SECRET: "g55-seal",
    GOVERNOR_APPETITE_PER_MIN: "600000", CAPTURE_REQUEST_TICK_MS: "3600000", MONITOR_TICK_MS: "3600000", ...(gate === undefined ? {} : { G55_GATE: String(gate) }) },
  durableObjectsPersist: join(persist, "do"), r2Persist: join(persist, "r2"),
});
/** @type {Miniflare[]} */
const live = [];
after(() => Promise.all(live.map((m) => m.dispose().catch(() => {}))));
/** @param {string} persist @param {number} [gate] */
const world = (persist, gate) => {
  const mf = boot(persist, gate); live.push(mf);
  /** @type {Step} */
  const step = async (name, body) => {
    const ns = namespace(await mf.getDurableObjectNamespace("STORE"), "ns"), stub = ns.get(ns.idFromName("bio"));
    const r = await stub.fetch(`http://do/g55/${name}`, { method: "POST", body: JSON.stringify(body || {}) });
    const j = await r.json(); assert.equal(r.status, 200, said(at(j, "error"))); return j;
  };
  /** @param {string} op @param {unknown} token @param {unknown} body @param {string} [query] @returns {Promise<unknown>} the door's answer */
  const door = async (op, token, body, query = "") => {
    const r = await mf.dispatchFetch(`http://plane/api?op=${op}${query}`, { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text(); assert.equal(r.status, 200, t); return JSON.parse(t);
  };
  return { mf, step, door };
};
/** @param {() => Promise<{state: unknown, done: boolean}>} fn @param {number} firings @returns {Promise<unknown>} the entry's state when done */
const until = async (fn, firings) => {
  for (let polls = 0; ; polls++) {
    const s = await fn();
    if (s.done) return s.state;
    assert.ok(Number(at(s.state, "firings")) <= firings, `the alarm fired more than ${firings} times: ${JSON.stringify(at(s.state, "record"))}`);
    assert.ok(polls < 600, `no progress: the alarm fired ${at(s.state, "firings")} times, the record is ${JSON.stringify(at(s.state, "record"))}`);   /* a guard against a hang, not a time bound */
    await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 250));
  }
};
/* The plane's other consumers keep their own, later wakes (the daily passes, the watchdog), so the alarm is not empty in the whole plane: what scheduler R15 asks is that the ingest wants none. */
/** @param {unknown} s the entry's state @param {string} why */
const assertIdle = (s, why) => {
  assert.ok(!at(s, "ingestDue") && at(s, "ingestWake") === null, `${why}: due ${at(s, "ingestDue")}, wake ${at(s, "ingestWake")}`);
  assert.ok(at(s, "alarm") === null || Number(at(s, "alarm")) > Number(at(s, "now")) + 30_000, `no alarm is armed for the ingest: the alarm is ${at(s, "alarm") === null ? "deleted" : `${Number(at(s, "alarm")) - Number(at(s, "now"))} ms off, another consumer's`}`);
};
const finished = (/** @type {Step} */ step) => async () => { const state = await step("state"); return { state, done: !!at(state, "record") && at(state, "record", "state") === "done" }; };

test("R88 G55 L: 25,000 resolving rows started by a member through the door are run to the end by the object's own alarm, no tick fired by hand: 25,000 facts, no source row twice, the marker closed, the read complete, the viewer's done notice raised, the ingest wants no alarm", { timeout: 300_000 }, async () => {
  const persist = mkdtempSync(join(tmpdir(), "plane-g55-alarm-"));
  const { step, door } = world(persist);
  const binding = at(await step("seed", { rows: ROWS }), "binding");
  const token = at(await step("session"), "token");
  const started = await door("moneyingest", token, { binding, rows: "all", reason: "check L, the real alarm" });
  const ing = at(started, "result") ?? started;
  console.log(`# G55 alarm L: the act answered ${JSON.stringify({ ok: at(ing, "ok"), state: at(ing, "state"), complete: at(ing, "complete"), rows_total: at(ing, "rows_total"), written_count: at(ing, "written_count") })}`);
  assert.equal(at(ing, "ok"), true, JSON.stringify(started).slice(0, 400));
  assert.equal(at(ing, "state"), "ingesting", "over the inline threshold the act answers started");
  assert.equal(at(ing, "rows_total"), ROWS);
  const end = await until(finished(step), MAX_FIRINGS);
  console.log(`# G55 alarm L: done by ${at(end, "firings")} alarm firings; facts ${at(end, "facts")}, record ${JSON.stringify(at(end, "record"))}, alarm ${at(end, "alarm")}`);
  assert.equal(at(end, "facts"), ROWS, "25,000 facts");
  assert.equal(at(end, "distinctRows"), ROWS, "no source.row twice");
  assert.equal(Number(at(end, "record", "next_row")) >= ROWS, true, "the cursor is at the end");
  assert.ok(Number(at(end, "firings")) >= 2, `more than one slice was run, each by a firing (${at(end, "firings")})`);
  assert.equal(at(end, "openMarkers"), 0, "the partial marker is closed");
  assert.equal(at(end, "markers"), 1, "and it was opened once");
  assertIdle(end, "nothing of the ingest is due");
  const read = await door("moneyingestread", token, null, `&ingest=${encodeURIComponent(String(at(ing, "ingest")))}&kind=state`);
  const r = at(read, "result") ?? read;
  assert.equal(at(r, "complete"), true, JSON.stringify(read).slice(0, 300));
  assert.equal(at(r, "written_count"), ROWS);
  assert.deepEqual(list(at(end, "notices"), "end.notices").map((n) => at(n, "id")), [`FINDING::ingest-done::${at(ing, "ingest")}`], "notice-producers raised the viewer's done notice");
  const again = await until(finished(step), MAX_FIRINGS);
  await new Promise((/** @type {Resolve} */ rr) => setTimeout(rr, 1500));
  const quiet = (await step("state"));
  assert.deepEqual([at(quiet, "firings"), at(quiet, "facts")], [at(again, "firings"), ROWS], "control: once done, no further alarm fires and no fact is written");
});

test("R88 G55 L: an object killed after two slices is restarted over the same storage: it re-arms its alarm by itself and finishes, 25,000 facts and no source row twice", { timeout: 300_000 }, async () => {
  const persist = mkdtempSync(join(tmpdir(), "plane-g55-alarm-"));
  let w = world(persist, 3);   /* the first three firings go through (two of them run a slice, 4,000 facts: the run shows it); the fourth is held, so the kill lands between slices */
  const binding = at(await w.step("seed", { rows: ROWS }), "binding");
  const token = at(await w.step("session"), "token");
  const started = await w.door("moneyingest", token, { binding, rows: "all", reason: "check L, the kill" });
  const ing = at(started, "result") ?? started;
  assert.equal(at(ing, "state"), "ingesting");
  /** @type {unknown} the entry's state */
  let s;
  for (let polls = 0; polls < 600; polls++) { s = await w.step("state"); if (Number(at(s, "held")) >= 1) break; await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 250)); }
  assert.ok(Number(at(s, "held")) >= 1, `the object reached the gate: ${JSON.stringify(at(s, "record"))}`);
  console.log(`# G55 alarm L kill: held after ${Number(at(s, "firings")) - Number(at(s, "held"))} slices run by the alarm; facts ${at(s, "facts")}, record ${JSON.stringify(at(s, "record"))}`);
  assert.equal(at(s, "record", "state"), "ingesting", "killed mid-run");
  assert.ok(Number(at(s, "facts")) > 0 && Number(at(s, "facts")) < ROWS, `some slices committed, not all (${at(s, "facts")})`);
  assert.equal(at(s, "distinctRows"), at(s, "facts"), "no source row twice before the kill");
  await w.mf.dispose();   /* the kill */
  w = world(persist, 0);   /* a fresh runtime over the persisted store; its alarms are held so the re-arming can be seen */
  const back = await w.step("state");
  assert.equal(at(back, "facts"), at(s, "facts"), "the committed slices survived");
  assert.equal(at(back, "record", "state"), "ingesting");
  /** @type {unknown} the entry's state */
  let armed = back;
  for (let polls = 0; polls < 40 && !(Number(at(armed, "held")) >= 1 || Number.isFinite(at(armed, "alarm"))); polls++) { await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 250)); armed = await w.step("state"); }
  assert.ok(Number(at(armed, "held")) >= 1 || Number.isFinite(at(armed, "alarm")), `the restarted object re-armed its alarm by itself (alarm ${at(armed, "alarm")}, firings ${at(armed, "firings")})`);
  await w.step("release");
  const end = await until(finished(w.step), MAX_FIRINGS);
  console.log(`# G55 alarm L kill: finished after the restart by ${at(end, "firings")} firings; facts ${at(end, "facts")}, record ${JSON.stringify(at(end, "record"))}`);
  assert.equal(at(end, "facts"), ROWS);
  assert.equal(at(end, "distinctRows"), ROWS, "no duplicate across the kill");
  assert.equal(at(end, "openMarkers"), 0);
  assertIdle(end, "nothing of the ingest is due");
  assert.deepEqual(list(at(end, "notices"), "end.notices").map((n) => at(n, "id")), [`FINDING::ingest-done::${at(ing, "ingest")}`]);
});
