/* store-assembly's copy of plane's test. plane R77 -> R64 (T51 fix round 5; E2, E6, K4530; E10's `server-timing` test is the class's and stays in plane): THE LEDGER ACCOUNTS FOR A RUN BEFORE IT HAPPENS. Driven through the assembled store and
   its alarm (`alarmed-store.mjs`). An owner that kills the isolate (memory, CPU) never returns, so the ledger cannot learn of it by an answer: the row is
   stamped started, with its try counted, before the owner runs, and a row found started at a later tick is an interrupted run.
   A run that never returns is a promise the test abandons, then a second object is constructed over the same storage (the restart). */
import "../../../src/store-assembly/register.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { store } from "./alarmed-store.mjs";
import { bucketStandIn } from "../case-carriage/fixture.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { captureOf } from "../../../src/capture/index.mjs";
/* the owners' published answers (extraction's `readHeldAnswer`, acquisition's `owedRunAnswer`), made by their real code */
const { readHeldAnswer: { read: readDone } } = await import("../extraction/fixtures.mjs");
const { owedRunAnswer } = await import("../acquisition/fixtures.mjs");
import { pendingOf, PENDING_BATCH } from "../../../src/store-assembly/pending.mjs";
import { DECLARED_OPS as ASSEMBLY_DECLARED_OPS } from "../../../src/store-assembly/declared.mjs";
/** @import { DatabaseSync } from "node:sqlite" */
/** @import { FixtureStore } from "./fixture.mjs" */
/** @import { AlarmedStore } from "./alarmed-store.mjs" */
/** @import { ReadHeldCall, Fields as ReadFields } from "../../../src/extraction/index.mjs" */
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;

/** An answer read member by member. @typedef {{readonly [member: string]: unknown}} Fields */
/** A list the test reads. @typedef {readonly unknown[]} Items */
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => v !== null && typeof v === "object";
/** @param {unknown} v @returns {v is Items} */
const isItems = (v) => Array.isArray(v);
/** An answer whose members the test reads: an object, a TypeError otherwise, as reading a member of it would be.
 *  @param {unknown} v @returns {Fields} */
const fields = (v) => {
  if (!isFields(v)) throw new TypeError("the answer is not an object");
  return v;
};
/** A list the test calls a list's method on: a TypeError otherwise, as calling it would be. @param {unknown} v @returns {Items} */
const items = (v) => {
  if (!isItems(v)) throw new TypeError("the answer is not a list");
  return v;
};
/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** What a test's `readHeld` answers: extraction's answer, "read" for its published read-to-its-end answer, or a run that
 *  never returns. @typedef {(a: ReadHeldCall | undefined) => ReadFields | "read" | Promise<never>} Answering */

/** @import { AssemblyHost, AssemblyEnv } from "../../../src/store-assembly/assemble.mjs" */
/** @import { JobWorkers } from "../../../src/store-assembly/pending.mjs" */
/** capture's `owedLater` (acquisition R100), the hook the assembly sets on the store's capture; not set, a TypeError, as calling it was.
 *  @param {AssemblyHost} ctx */
const owedLaterOf = (ctx) => must(captureOf(ctx).owedLater, "capture's owedLater");

/** @param {string} b */
const sha = (b) => createHash("sha256").update(b).digest("hex");
/* R74: the rows still held as work (owed, or ended for a stated reason); a finished row stays in the job table for its readers */
/** @param {FixtureStore} x */
const rows = (x) => [...x.ctx.storage.sql.exec(`SELECT * FROM keeps_pending WHERE state <> 'finished' ORDER BY registered_at, sha, kind`)];
/* a run that never returns: it tells the test it has begun, then waits for ever (the isolate is gone) */
let began = () => {};
/** @returns {Promise<never>} */
const NEVER = () => { began(); return new Promise(() => {}); };
/* R76 (fix round 9, G129c): "three interruptions end the whole read" is retired; a run that dies three times on the unit it was on (here the
   whole: no page or piece) states that unit, which ends the row */
const stopped = "PAGE_KILLED_READER";

/* an object over `db` whose `readHeld` is `answer(a)`, a log of what it was asked. `workers`: a test's own owners by kind, handed the ledger
   as `pendingOf`'s `deps.workers`, before the assembly asks for it (the ledger's deps are read on its first call for a host only) */
/** @param {DatabaseSync | undefined} db @param {Answering} answer @param {JobWorkers} [workers] */
async function world(db, answer, workers) {
  /** @type {Array<ReadHeldCall | undefined>} */
  const asked = [];
  const x = Object.assign(await store({ db, env: { CAPTURES: unstated(bucketStandIn()) },
    ...(workers ? { before: (/** @type {AssemblyHost} */ ctx, /** @type {AssemblyEnv} */ env) => { pendingOf(ctx, { env, workers }); } } : {}) }), { asked });
  extractionOf(x.ctx).readHeld = async (a) => { x.asked.push(a); const k = answer(a); return k === "read" ? readDone() : k; };   /* "read": extraction's published read-to-its-end answer */
  return x;
}
/* one alarm that the isolate may be killed in: abandoned as soon as a run that never returns has begun */
/** @param {AlarmedStore} x @param {number} at */
const alarm = (x, at) => Promise.race([x.s.onAlarm(at), new Promise((/** @type {(v: string) => void} */ r) => { began = () => r("killed"); })]);

test("R64 (E2): a run that never returns is counted before it runs, so its row is not first at the next tick, a following row runs, and the third interruption ends it stated", async () => {
  const heavy = sha("a 15.9 MB many-object PDF"), after = sha("a note's small reading");
  /** @type {Answering} */
  const hang = (a) => (must(a, "the call").sha === heavy ? NEVER() : "read");
  let x = await world(undefined, hang);
  await x.call(`/pendingadd?kind=reading&sha=${heavy}`);
  await new Promise((/** @type {(v?: unknown) => void} */ r) => setTimeout(r, 5));
  await x.call(`/pendingadd?kind=reading&sha=${after}`);
  const db = x.db;
  let at = Date.now() + 1000;
  assert.equal(await alarm(x, at), "killed", "the first run never returns");
  const stamped = must(rows(x).filter((r) => r.sha === heavy)[0], "the heavy row");
  assert.equal(stamped.attempts, 1, "its try is counted before the owner ran");
  assert.notEqual(stamped.started_at, null, "and it is stamped started");
  /* the object restarts: a new isolate over the same storage; the row it finds started and not finished is an interrupted run */
  x = await world(db, hang);
  at += 1000;
  await x.s.onAlarm(at);
  assert.deepEqual(x.asked.map((a) => must(a, "a call").sha), [after], "the row behind it ran at the next tick; the interrupted one was not first again");
  const once = must(rows(x).filter((r) => r.sha === heavy)[0], "the heavy row");
  assert.equal(once.interrupted, 1);
  assert.equal(once.final_why, null, "one interruption does not end it");
  /* it comes due again after its back-off and is interrupted twice more */
  for (let i = 0; i < 2; i++) {
    at += 3_600_000;
    assert.equal(await alarm(x, at), "killed");
    x = await world(db, hang);
    await x.s.onAlarm(at + 1000);
  }
  const ended = must(rows(x).filter((r) => r.sha === heavy)[0], "the heavy row");
  assert.equal(ended.interrupted, 3);
  assert.equal(ended.final_why, stopped, "the third interruption ends it, stated");
  const said = fields(fields(await (await x.fetch(`/owedwork?cls=member&viewer=member:ann&sha=${heavy}`)).json()).result);
  assert.deepEqual(items(said.owed).map((e) => { const f = fields(e); return [f.kind, f.state, f.why, f.interrupted]; }), [["reading", "final", stopped, 3]]);
  const asked = x.asked.length;
  await x.s.onAlarm(at + 10 * 3_600_000);
  assert.equal(x.asked.length, asked, "an ended row is not run again");
  /* control: a run that returns (a failure) is no interruption, whatever its count of tries */
  const fails = sha("a document with no home");
  const y = await world(undefined, () => ({ ok: true, read: false, why: "NO_HOME" }));
  await y.call(`/pendingadd?kind=reading&sha=${fails}`);
  for (let i = 0, t = Date.now() + 1000; i < 4; i++, t += 3_600_000) await y.s.onAlarm(t);
  const back = must(rows(y)[0], "the row");
  assert.deepEqual([back.interrupted, back.final_why, back.started_at], [0, null, null]);
  assert.ok(Number(back.attempts) >= 4);   /* the comparison as the language makes it of a stored value: as a number */
});

test("R64 (E2): a row re-registered after each interrupted run keeps its interrupted count, so it ends", async () => {
  const d = sha("a document its member presses again after every stall");
  let x = await world(undefined, NEVER);
  const db = x.db;
  let at = Date.now() + 1000;
  for (let i = 0; i < 3; i++) {
    await pendingOf(x.ctx).owe({ kind: "reading", sha: d });   /* she presses "Read it" again: attempts 0, due now */
    assert.equal(await alarm(x, at), "killed");
    x = await world(db, NEVER);
    at += 1000;
    await alarm(x, at);   /* the restarted object reaps the interrupted run, then runs the row again (it hangs again) */
    x = await world(db, NEVER);
    at += 1000;
  }
  const r = must(rows(x)[0], "the row");
  assert.equal(r.interrupted, 3, "the count survives each re-registration");
  assert.equal(r.final_why, stopped);
});

test("R64 (E2): one heavy row (reading, ocr, keep) runs in a tick, and the other kinds run before it", async () => {
  const a = sha("heavy a"), b = sha("heavy b"), c = sha("heavy c"), d = sha("heavy d");
  /** @type {string[]} the order the tick ran the light row and the heavy one in */
  const order = [];
  /* the owner of the light kind is the test's own, handed the ledger by kind: it says it ran and answers acquisition's published done */
  const x = await world(undefined, () => ({ ok: true, read: true }), { subresources: async () => { order.push("light"); return owedRunAnswer({ kind: "done" }); } });
  for (const s of [a, b, c, d]) { await x.call(`/pendingadd?kind=reading&sha=${s}`); await new Promise((/** @type {(v?: unknown) => void} */ r) => setTimeout(r, 2)); }
  await x.s.onAlarm(Date.now() + 1000);
  assert.deepEqual(x.asked.map((e) => must(e, "a call").sha), [a], "one heavy row in the tick, the oldest");
  await x.s.onAlarm(Date.now() + 2000);
  assert.deepEqual(x.asked.map((e) => must(e, "a call").sha), [a, b], "the next in the next tick");
  assert.ok(PENDING_BATCH >= 1);
  /* a light row (an owed render) is run in the tick of a heavy one, and before it */
  const light = "rs_" + "f".repeat(16) + "_abc";
  x.asked.length = 0;
  extractionOf(x.ctx).readHeld = async (e) => { order.push("heavy"); return readDone(); };
  await owedLaterOf(x.ctx)({ kind: "subresources", sha: sha("page"), session: light });
  await x.s.onAlarm(Date.now() + 3000);
  assert.deepEqual(order, ["light", "heavy"]);
});

test("R64 (E6): a 60-page scan's `ocr` entry, 24 pages for each call, reaches all 60 pages in its own ticks with a heavy `reading` row of another document registered before it", async () => {
  const other = sha("another document's reading, which cannot yet be read"), scan = sha("a 60-page scan");
  let pages = 0, perTick = 0, tick = 0, widest = 0;
  const x = await world(undefined, (a) => {
    perTick++;
    if (must(a, "the call").sha === other) return { ok: true, read: false, why: "NO_HOME" };
    pages = Math.min(60, pages + 24);
    return { ok: true, read: true, owed: pages < 60, why: pages < 60 ? "READING_HELD" : undefined };
  });
  await x.call(`/pendingadd?kind=reading&sha=${other}`);
  await new Promise((/** @type {(v?: unknown) => void} */ r) => setTimeout(r, 3));
  await pendingOf(x.ctx).owe({ kind: "ocr", sha: scan });
  let at = Date.now() + 1000;
  while (pages < 60 && tick < 8) { perTick = 0; await x.s.onAlarm(at); widest = Math.max(widest, perTick); at += 1000; tick++; }
  assert.equal(pages, 60, `all 60 pages read in ${tick} ticks`);
  assert.ok(tick <= 4, `within its own ticks (${tick})`);
  assert.equal(widest, 1, "never two heavy rows in a tick");
  assert.deepEqual(rows(x).map((r) => r.kind), ["reading"], "the scan's entry ended; the other document's waits its back-off");
});

test("R64 (E2): `owedwork` answers a `subresources` row by its session key as well as a digest, and a key no row holds is still BAD_SHA", async () => {
  const x = await world(undefined, () => ({ ok: true, read: true }));
  const session = "rs_af6c46c7d9ab1c80_mvjalfx2";
  await owedLaterOf(x.ctx)({ kind: "subresources", sha: sha("the capture's primary"), session });
  const ask = async (/** @type {string} */ k) => fields(fields(await (await x.fetch(`/owedwork?cls=member&viewer=member:ann&sha=${k}`)).json()).result);
  const got = await ask(session);
  assert.equal(got.ok, true, JSON.stringify(got));
  assert.deepEqual(items(got.owed).map((e) => { const f = fields(e); return [f.kind, f.state]; }), [["subresources", "owed"]]);
  assert.equal((await ask("rs_0000000000000000_none")).ok, false, "a key no row holds");
  assert.equal((await ask("nothex")).reason, "BAD_SHA");
  assert.equal((await ask(sha("a digest with nothing owed"))).ok, true, "a digest as before");
  assert.deepEqual(ASSEMBLY_DECLARED_OPS.owedwork.fields, { accepts: ["sha"], requires: [] });
});

test("R64 (B38): an entry that went on and is due again at once keeps the alarm set for its due time, so no traffic or arm is needed to work it and none postpones it (the scheduler's R27 held it as a consumer whose wake had not changed)", async () => {
  const d = sha("a scan whose pass left pages");
  let passes = 0;
  const x = await world(undefined, () => ({ ok: true, read: true, owed: ++passes < 3, why: "READING_HELD" }));
  await pendingOf(x.ctx).owe({ kind: "ocr", sha: d });
  let at = Date.now() + 1000;
  for (let i = 1; i <= 3; i++) {
    const r = await x.s.onAlarm(at);
    if (i < 3) {
      assert.ok(r.nextAt !== null && r.nextAt <= at + 250, `after pass ${i} the alarm is set for the entry's due time (${r.nextAt === null ? "none" : r.nextAt - at} ms after the tick, not a day)`);
      /* the comparison as the language makes it of the alarm (none set reads as 0): as a number */
      assert.ok(Number(await x.ctx.storage.getAlarm()) <= at + 250);
    }
    at += 1000;
  }
  assert.equal(passes, 3, "three passes, one for each alarm, with no request between them");
  assert.deepEqual(rows(x), []);
});
