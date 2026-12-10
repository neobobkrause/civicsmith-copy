/* plane R102 G93 (fix round 9; plan section 3, job 20; K4565, K4807 (2); diagnosis-R8-watchdog.md Finding 2 (a)): ANY REQUEST RE-ARMS. `heal` has no caller today, so a lost alarm waits for the next cron slot (up to five
   minutes; three slots were delivered hours late). On workerd under Miniflare, the plane's own Worker and `Store` with the REAL alarm (`r8-headofline-entry.mjs`, `Headline`: the plane's `Store` plus debug routes
   that read and delete the alarm and count the object's calls on the platform's alarm), through `plane.fetch` (the real door): a row is owed (a 4 MB text uploaded by a member; its reading is the ledger's), the alarm
   is DELETED by the test, then ONE ordinary read is made, and `getAlarm()` is set afterwards. Storage reads are counted, never timed inside the object (R-CLOCK); the 5 s of "once in five seconds" is the test's own
   clock outside the object, as the requirement states it.
   RED BY NAME until plane-2 (job 37) merges `Store.fetch`'s call of the scheduler's `heal(now)` (R102): today nothing calls it.
   - the founder's read (`op=owedwork`) re-arms; a member's read (`op=whoami`) re-arms as well;
   - a second read within 5 s makes no second look (the alarm calls counted do not move), a read after the 5 s does;
   - control: a request during a firing in progress changes nothing (no arm, no look beyond the firing's own). */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";

/** An object, read by member: the plane's own entry's and door's answers, and what the plane posts the scanner (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isMembers(x) ? x[k] : undefined;   /* a step from a value that is no object reads undefined (none here reads a text's own member) */
  }
  return x;
};
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** A list the code below calls `map` on; anything else throws a `TypeError`, as calling it did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what}.map is not a function`); return v; };
/** A stub's answer, read as the member used. @typedef {{json(): Promise<unknown>}} StubAnswer */
/** @typedef {{fetch(url: string, init?: {method: string, body: string}): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => v !== null && typeof v === "object" && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** Miniflare's namespace, read as the few members used; anything else throws the `TypeError` calling its `idFromName` threw.
 *  @param {unknown} v @param {string} what @returns {Namespace} */
const namespace = (v, what) => { if (!isNamespace(v)) throw new TypeError(`${what}.idFromName is not a function`); return v; };
/** What the tests drive of a world: the scanner's flight, the entry's debug routes, the door, the two sessions' tokens.
 *  @typedef {{readonly flight: {scanning: boolean, scans: number}, readonly get: (path: string) => Promise<unknown>,
 *    readonly door: (tok: unknown, op: string) => Promise<{status: number, body: unknown}>, readonly member: unknown, readonly founder: unknown}} World */

const ENTRY = fileURLToPath(new URL("./r8-headofline-entry.mjs", import.meta.url));
const TEXT_BYTES = 4_000_060;   /* deferred to the ledger (r8-headofline.test.mjs says why) */
const LINE = (/** @type {number} */ i) => `line ${String(i).padStart(6, "0")} ` + "council-minutes ".repeat(5).padEnd(87, ".") + "\n";
const textBody = () => { const n = Math.floor((TEXT_BYTES - 60) / 100); const parts = /** @type {string[]} */ ([]); for (let i = 0; i < n; i++) parts.push(LINE(i)); parts.push("ENDMARKER" + " ".repeat(TEXT_BYTES - n * 100 - 9)); return Buffer.from(parts.join("")); };
const clean = (/** @type {unknown} */ sha) => ({ capture_sha: sha, tool: "clamav", engine: "clamav", engine_version: "1.0", signatures: { main: 62, daily: 27000, bytecode: 335, published: "2026-10-08T00:00:00Z" },
  scanned_at: new Date().toISOString(), result: "clean", findings: [], latency_ms: 1 });
/** @param {number} ms @returns {Promise<void>} */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** @type {Miniflare[]} */
const live = [];
after(() => Promise.all(live.map((m) => m.dispose().catch(() => {}))));

/** a world: the scanner answers `/scan` after `scanMs` and says when a scan is in flight; with `hold`, the object's alarm is held (the entry's
 *  `/r8/hold`) from before the upload, so the upload's row stays queued and owed and no firing runs until `lose` releases it
 *  @param {{scanMs?: number, hold?: boolean}} [options] */
async function world({ scanMs = 0, hold = false } = {}) {
  const flight = { scanning: false, scans: 0 };
  const mf = new Miniflare({
    modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Headline", useSQLite: true } },
    r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { INSTANCE_NAME: "town", VERSION: "test", ADMIN_TOKEN: "adm-r8", DAEMON_TOKEN: "dmn-r8", PROBE_TOKEN: "prb-r8" },
    durableObjectsPersist: mkdtempSync(join(tmpdir(), "plane-r8-heal-")),
    serviceBindings: { FILE_SCANNER: async (/** @type {Request} */ req) => {
      const u = new URL(req.url);
      /** @type {unknown} what the plane posted the scanner */
      const body = req.method === "POST" ? await req.json() : null;
      if (u.pathname === "/scan") {
        flight.scanning = true; flight.scans++;
        await sleep(scanMs);
        flight.scanning = false;
        return new Response(JSON.stringify({ ok: true, verdicts: list(at(body, "targets"), "body.targets").map((t) => clean(at(t, "capture_sha"))) }), { headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify({ ok: true, name: "file-scanner", version: "1.0.0" }), { headers: { "content-type": "application/json" } });
    } },
  });
  live.push(mf);
  const ns = namespace(await mf.getDurableObjectNamespace("STORE"), "ns"), stub = ns.get(ns.idFromName("bio"));
  /** @param {string} path @returns {Promise<unknown>} the entry's answer */
  const get = async (path) => (await stub.fetch(`http://do/r8/${path}`)).json();
  const token = async (/** @type {string} */ as) => at(await get(`session?as=${as}`), "token");
  /** @param {unknown} tok @param {string} op */
  const door = async (tok, op) => { const r = await mf.dispatchFetch(`http://plane/api/?op=${op}`, { headers: { authorization: `Bearer ${tok}` } }); const j = await r.json(); return { status: r.status, body: at(j, "result") ?? j }; };
  const member = await token("member"), founder = await token("founder");
  if (hold) assert.equal(at(await get("hold?on=1"), "hold"), true, "the object's alarm is held before the upload");
  const up =await mf.dispatchFetch(`http://plane/api?op=captureupload&statement=${encodeURIComponent("the clerk's minutes")}&name=minutes.txt&type=text%2Fplain`,
    { method: "POST", headers: { authorization: `Bearer ${member}`, "content-type": "application/octet-stream" }, body: textBody() });
  const uj = await up.json(); assert.equal(up.status, 200, JSON.stringify(uj).slice(0, 300));
  const doc = at(uj, "result") ?? uj;
  const filed = await (await stub.fetch("http://do/r8/file", { method: "POST", body: JSON.stringify({ document: at(doc, "document"), sha: at(doc, "capture", "sha256"), bytes: at(doc, "capture", "bytes") }) })).json();
  assert.equal(at(filed, "ok"), true, JSON.stringify(filed).slice(0, 300));
  return { mf, flight, get, door, member, founder, stub };
}
/** the firings a request started have come to rest, read in ONE answer of the object's (`/r8/rows`: its health, its rows and its alarm together): none
 *  running, and an alarm standing or no row owed. Firings run back to back while work is owed, each setting the next alarm a millisecond on, and the
 *  platform answers no alarm while one starts, so a health read and an alarm read made apart can fall either side of that moment. Where no alarm ever
 *  stands (the requirement broken), the last answer is handed back after up to 120 s, for the test's own assertion to state.
 *  @param {World} w @returns {Promise<unknown>} the entry's rows, read at rest */
async function firingEnded(w) {
  /** @type {unknown} */
  let s = null;
  for (let i = 0; i < 480; i++) {
    s = await w.get("rows");
    const running = at(s, "health") && at(s, "health", "running_since");
    if (!running && (at(s, "alarm") !== null || !Number(at(s, "pending", "length")))) return s;
    await sleep(250);
  }
  return s;
}
/** @param {World} w */
async function lose(w) {   /* the alarm is lost: a row owed, the alarm deleted, and no firing in flight that re-arms it. The world was made with its alarm
                              held from before the upload (`world({hold: true})`), so no firing has run: the row stays queued and owed, and an alarm the
                              upload's own request armed only deleted itself when it fired; one still standing is deleted here. Then the hold is released. */
  const s = await w.get("rows");
  assert.ok(Number(at(s, "pending", "length")) >= 1, "a row is owed");
  await w.get("kill-alarm");
  /* the setup's own requests (the upload) had the frame's one look of these five seconds: the test's clock, outside the object, lets them pass
     (until a test clock can be handed to the scheduler's heal) */
  await sleep(5_500);
  assert.equal(at(await w.get("counters"), "alarm"), null, "and nothing armed it meanwhile");
  assert.equal(at(await w.get("hold?on=0"), "hold"), false, "the alarm is released before the read");
}

test("R102 G93 L: a row owed and the alarm deleted, one ordinary read by the founder (op=owedwork) through the real door sets the alarm", { timeout: 180_000 }, async () => {
  const w = await world({ hold: true });
  assert.equal(at(await w.get("counters"), "wrapped"), true, "the object's alarm calls are counted");
  await lose(w);
  const r = await w.door(w.founder, "owedwork");
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 200));
  const rest = await firingEnded(w);   /* the read starts the row's firing: while it runs the platform answers no alarm (scheduler R29), so the arm is read once the firings rest */
  assert.ok(typeof at(rest, "alarm") === "number", `getAlarm() is ${at(rest, "alarm")}: the alarm is not set once the firings the read started have come to rest`);
  assert.ok(Number(at(await w.get("counters"), "setAlarm")) >= 1, "the object armed it");
});

test("R102 G93 L: a member's ordinary read (op=whoami) re-arms a lost alarm as well", { timeout: 180_000 }, async () => {
  const w = await world({ hold: true });
  await lose(w);
  const r = await w.door(w.member, "whoami");
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 200));
  const rows = await firingEnded(w);   /* a read that starts a firing is read once the firings rest (scheduler R29) */
  /* B116: once the firing has ended with work owed, an alarm stands: read at the same instant, in the same answer, the store's own read (never recomputed).
     The scheduler keeps alarms for its always-due consumers too, so no alarm is not required of a store with no live row. */
  const alarm = at(rows, "alarm"), live = at(rows, "pending", "length");
  if (Number(live) > 0) assert.notEqual(alarm, null, `${live} live row(s) and no alarm: ${JSON.stringify(list(at(rows, "pending"), "rows.pending").map((p) => at(p, "state"))).slice(0, 200)}`);
});

test("R102 G93 L: a second read within five seconds makes no second look (the frame's calls on the platform's alarm do not move); a read after the five seconds looks again", { timeout: 180_000 }, async () => {
  const w = await world({ hold: true });
  await lose(w);
  const h0 = at(await w.get("counters"), "heals");
  await w.door(w.member, "whoami");                        /* the first look: re-armed */
  const first = await w.get("counters");
  assert.deepEqual([Number(at(first, "heals", "looks")) - Number(at(h0, "looks")), Number(at(first, "heals", "arms")) - Number(at(h0, "arms"))], [1, 1], "the first read looked and armed");
  await w.door(w.member, "whoami");
  await w.door(w.founder, "whoami");
  const second = await w.get("counters");
  /* the frame is judged by its own calls: firings that the armed alarm now runs set the alarm beside it, which is no look of the frame's (K4787) */
  assert.equal(Number(at(second, "heals", "calls")) - Number(at(first, "heals", "calls")), 2, "both requests passed the frame");
  assert.equal(at(second, "heals", "looks"), at(first, "heals", "looks"), "no second look inside five seconds: the frame asked getAlarm no more");
  assert.equal(at(second, "heals", "arms"), at(first, "heals", "arms"), "and armed nothing");
  await sleep(5_500);                                      /* the test's own clock, outside the object: the requirement's five seconds */
  await w.door(w.member, "whoami");
  const third = await w.get("counters");
  assert.equal(Number(at(third, "heals", "looks")) - Number(at(second, "heals", "looks")), 1, "a read after the five seconds looks again");
});

test("R102 G93 L (control): a request during a firing in progress changes nothing: no arm, no look of its own", { timeout: 180_000 }, async () => {
  const w = await world({ scanMs: 12_000 });
  for (let i = 0; i < 80 && !w.flight.scanning; i++) await sleep(100);
  assert.equal(w.flight.scanning, true, "a firing is in progress (the scanner holds it)");
  const before = await w.get("counters");
  await w.door(w.member, "whoami");
  await w.door(w.founder, "whoami");
  const during = await w.get("counters");
  assert.equal(at(during, "setAlarm"), at(before, "setAlarm"), "nothing was armed during the firing");
  assert.equal(at(during, "deleteAlarm"), at(before, "deleteAlarm"));
  assert.equal(w.flight.scanning, true, "the firing was still in progress after the requests");
});
