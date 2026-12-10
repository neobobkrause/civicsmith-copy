/* plane G123b, G123c (fix round 9; S-39, S-40; K4787): THE SHAPE HARNESS'S OWN TESTS. The harness (`shape/harness.mjs`) runs the real plane in a capped child; what it measures and what it injects must itself be shown.
   R84 names the harness's reads (the cap convention is G123a's test in `g41-shape.test.mjs`). Each test runs a 3 MiB CSV (two ticks, a few seconds) through `shapeRun`:
   G123b  a buffer held inside ONE tick shows in that tick's `peakMB` (the sampler is inside the tick; it was cleared on the next line, so `peakMB` was a tick-boundary reading), a clean tick does not
   G123c  each fault injector acts at the tick it names, through the real object (`injected`), and the control run beside it is untouched: a store that refuses writes, an owner that throws at its entry,
          the evidence object gone, a kill after k statements (a new object over the same storage), a restart, and the poke after the restart; the 2 MB value shim is applied in the suite process.
   Counts only (R-CLOCK): no assertion reads a time. Run under the preload (`npm test`, `module-tests.mjs`): `node --import ./test/platform-sqlite.mjs --test test/m/plane/shape-harness.test.mjs`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { shapeRun, csvDoc, shimApplied } from "./shape/harness.mjs";
/** @import { ShapeRun, ShapeFaults, TickEvent, DoneEvent } from "./shape/harness.mjs" */

/** An object, read by member: the plane's own answer (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** A member of an answer by its path, read as `v.a.b` reads it: of undefined or null it throws a `TypeError`, as reading a
 *  member of either did (the plane's own answer, read back by its own tests, R2). @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isMembers(x) ? x[k] : undefined;   /* a step from a value that is no object reads undefined (none here reads a text's own member) */
  }
  return x;
};
/** A tick of a run, read as `r.ticks[i]` was: an absent one throws the `TypeError` reading its member threw.
 *  @param {ShapeRun} r @param {number} i @returns {TickEvent} */
const tick = (r, i) => { const t = r.ticks[i]; if (t === undefined) throw new TypeError(`Cannot read properties of undefined (tick ${i + 1})`); return t; };
/** The run's end, read as `r.done` was: none throws the `TypeError` reading its member threw. @param {ShapeRun} r @returns {DoneEvent} */
const done = (r) => { if (r.done === null) throw new TypeError("Cannot read properties of null (the run's end)"); return r.done; };
/** A tick's first row, read as `rows[0]` was: none throws the `TypeError` reading its member threw. @param {TickEvent} t */
const firstRow = (t) => { const row = t.rows[0]; if (row === undefined) throw new TypeError("Cannot read properties of undefined (the tick's first row)"); return row; };

/** @param {ShapeFaults} [faults] @param {number} [maxTicks] the most ticks, 8 where none is given */
const run = (faults = {}, maxTicks = 8) => shapeRun({ doc: csvDoc(3 * 1048576), faults, maxTicks, readingFor: false }, { capMB: null });
const control = await run();
const total = done(control).units;

test("G123c: the platform's 2 MB value shim is applied in the suite process, and the control run reads the file whole in two ticks", async () => {
  assert.equal(await shimApplied(), true, "run under --import test/platform-sqlite.mjs (npm test and the module runner do)");
  assert.equal(control.died, false);
  assert.deepEqual(control.ticks.map((t) => t.injected), [[], []], "the control injects nothing");
  assert.equal(at(done(control).state, "state"), "whole");
});

test("R84 G123b: a buffer held inside one tick shows in that tick's peakMB; the clean tick beside it and the control do not", async () => {
  const LEAK_MB = 150;
  const r = await run({ leakAt: 1, leakMB: LEAK_MB });
  assert.deepEqual(tick(r, 0).injected, ["leak"]);
  assert.ok(tick(r, 0).aboveBaseMB >= LEAK_MB, `tick 1 peak ${tick(r, 0).aboveBaseMB} MB above base`);
  assert.ok(tick(r, 1).aboveBaseMB < LEAK_MB / 2, `tick 2 peak ${tick(r, 1).aboveBaseMB} MB above base: the leak ended with its tick`);
  assert.ok(tick(control, 0).aboveBaseMB < LEAK_MB / 2, "control");
});

test("G123c: storeFailAt refuses the object's writes for that tick alone: it writes no unit, an ordinary tick does", async () => {
  const r = await run({ storeFailAt: 1 });
  assert.deepEqual(tick(r, 0).injected, ["storeFail"]);
  assert.equal(tick(r, 0).counts.unitsWritten, 0);
  assert.ok(tick(control, 0).counts.unitsWritten > 0, "control");
  assert.ok(!tick(r, 1).injected.length, "the next tick is not failed");
});

test("G123c: entryThrowsAt makes the reading owner throw at its entry for that tick: the row states the throw and counts a try, the next tick reads", async () => {
  const r = await run({ entryThrowsAt: 1 });
  assert.deepEqual(tick(r, 0).injected, ["entryThrows"]);
  assert.equal(tick(r, 0).counts.unitsWritten, 0);
  /* `>=` with a number reads the other side as a number, as `Number` does */
  assert.ok(Number(firstRow(tick(r, 0)).attempts) >= 1 && firstRow(tick(r, 0)).last_why, JSON.stringify(tick(r, 0).rows));
  assert.ok(done(r).units >= 1, "the read goes on");
});

test("G123c: objectGoneAt deletes the evidence object: no unit is written and the row states why it is owed", async () => {
  const r = await run({ objectGoneAt: 1 }, 3);
  assert.deepEqual(tick(r, 0).injected, ["objectGone"]);
  assert.equal(done(r).units, 0);
  assert.ok(firstRow(tick(r, 0)).last_why, JSON.stringify(tick(r, 0).rows));
});

test("G123c: killAt kills the object after k statements and the platform builds a new one over the same storage: the tick ran fewer statements than the control's and the read is finished by the new object", async () => {
  const r = await run({ killAt: 1, killAfterSql: 60 });
  assert.deepEqual(tick(r, 0).injected, ["kill", "restart"]);
  assert.ok(tick(r, 0).counts.sql <= 61 && tick(r, 0).counts.sql < tick(control, 0).counts.sql, `${tick(r, 0).counts.sql} statements`);
  assert.equal(done(r).units, total, "every unit once");
  assert.equal(at(done(r).state, "state"), "whole");
});

test("G123c: restartAt builds a new object over the same storage after that tick, and the poke helper reports whether one ordinary request found the alarm armed before and after", async () => {
  const r = await run({ restartAt: 1, pokeAfterRestart: true });
  assert.deepEqual(tick(r, 0).injected, ["restart"]);
  assert.equal(done(r).units, total);
  const p = tick(r, 0).poked;
  assert.ok(p && typeof p.armedBefore === "boolean" && typeof p.armedAfter === "boolean" && p.status === 200, JSON.stringify(p));
  assert.equal(tick(control, 0).poked, null, "control: no poke");
});
