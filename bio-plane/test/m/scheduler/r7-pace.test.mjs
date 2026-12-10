/* scheduler G70 (fix round 7; diagnosis-R7-reading.md R3): A 12 MB TEXT'S READING TAKES ABOUT 30 MINUTES ALTHOUGH EACH TICK IS SECONDS. The cause is
   unknown (only the platform's alarm shows the gap), so this round plants the logging that names it. The test is the logging's presence, through the
   real entry path (`onAlarm`, the heartbeat `sched_beat`, one structured line) on a consumer that answers `more`; it stands no storage double that
   encodes a hypothesis. R28: the heartbeat holds, for the firing that just ended, `scheduled_for`, `started`, `ended`, `next_set_for` and `gap_ms`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, consumer, NOW, pinNow } from "./fixture.mjs";
/** @import { StorageDouble, CountingConsumer } from "./fixture.mjs" */
/** @import { BeatFields } from "../../../src/scheduler/index.mjs" */

/** A value the test found, asserted present. @template T @param {T | undefined} x @param {string} what @returns {T} */
const found = (x, what) => { if (x === undefined) assert.fail(`not found: ${what}`); return x; };
/** One structured log line as the test reads it, member by member. @typedef {{readonly [member: string]: unknown}} Fields */
/** Whether a parsed log line is an object to read members of. @param {unknown} x @returns {x is Fields} */
const isFields = (x) => typeof x === "object" && x !== null;
/** Whether the value the storage double holds under `sched_beat` is the heartbeat this module wrote there (its own
 *  channel, R2). @param {unknown} x @returns {x is BeatFields} */
const isBeat = (x) => typeof x === "object" && x !== null;
/** The heartbeat the storage double holds, asserted present. @param {StorageDouble} st @returns {BeatFields} */
const beatOf = (st) => { const b = st.beat.get("sched_beat"); assert.ok(isBeat(b), "the heartbeat is held"); return b; };

/** A reading-shaped consumer: due until its work is done, a row at a time, each tick answering `more`.
 *  @param {number} ticks @returns {CountingConsumer} */
function reading(ticks) {
  let left = ticks;
  return consumer("ledger", { key: "ledger", due: (at) => (left > 0 ? at : null), wake: (at) => (left > 0 ? at + 1 : null),
    tick: () => { left--; return { ledger: { more: left > 0 } }; } });
}

test("R28 (G70): after a firing that answers more, the heartbeat holds scheduled_for, started, ended, next_set_for and the gap since the previous firing ended, and one structured line carries them", async (t) => {
  pinNow(t);
  const log = t.mock.method(console, "log", () => {});
  const { s, st } = world();
  s.register("plane", reading(3));
  await s.arm(NOW);                                     // the alarm is set for the consumer's wake
  const first = await s.onAlarm(NOW + 1);
  let b = beatOf(st);
  assert.equal(first.rearmed, true, "the reading answered more");
  assert.deepEqual([b.scheduled_for, b.started, b.next_set_for, b.gap_ms], [NOW + 1, NOW + 1, first.nextAt, null], "the first firing has no earlier end to be a gap from");
  assert.equal(found(b.ended, "ended") >= found(b.started, "started"), true, "it ended no earlier than it started");
  const previousEnd = found(b.ended, "ended");
  const second = await s.onAlarm(NOW + 60_000);       // the platform fired 60 s after the alarm was set for NOW + 2
  b = beatOf(st);
  assert.equal(b.scheduled_for, first.nextAt, "scheduled for what the previous firing set");
  assert.equal(b.started, NOW + 60_000);
  assert.equal(b.next_set_for, second.nextAt);
  assert.equal(b.gap_ms, NOW + 60_000 - previousEnd, "the gap since the previous firing's end");
  assert.equal(b.last_run, NOW + 60_000, "R28's own fields stand");
  assert.equal(b.running_since, null);
  const written = log.mock.calls.map((c) => String(c.arguments[0])).filter((x) => x.includes("scheduler_alarm")).map((x) => {
    /** @type {unknown} */
    const line = JSON.parse(x);
    assert.ok(isFields(line), x);
    return line.scheduler_alarm;
  });
  assert.equal(written.length, 2, "one line for each firing");
  assert.deepEqual(written[1], { scheduled_for: b.scheduled_for, started: b.started, ended: b.ended, next_set_for: b.next_set_for, gap_ms: b.gap_ms });
});

test("R28 (G70): the last firing of a reading sets nothing next (next_set_for null); a restarted object takes scheduled_for from the heartbeat", async (t) => {
  pinNow(t);
  t.mock.method(console, "log", () => {});
  const { s, st } = world();
  s.register("plane", reading(1));
  await s.onAlarm(NOW);
  assert.equal(beatOf(st).next_set_for, null, "no alarm after the last tick");
  const w = world({}, null, { st });                    // the same storage under a new object: no memory of what was set
  st.beat.set("sched_beat", { ...beatOf(st), next_set_for: NOW + 5 });
  w.s.register("plane", reading(1));
  await w.s.onAlarm(NOW + 9);
  assert.equal(beatOf(st).scheduled_for, NOW + 5, "read from the heartbeat after a restart");
});
