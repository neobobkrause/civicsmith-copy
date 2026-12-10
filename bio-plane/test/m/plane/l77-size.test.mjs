/* plane R77 L, THE GATE (fix round 5, E2 (4); K4544, K4548, K4551): the ledger's alarm reads a large PDF through the assembled plane inside the object's memory. The harness's
   own idle is measured first, in a child of the same file with the whole plane built, the file held and the heap collected (old space in use, MB); the read then runs in a child
   whose old-space cap is that idle plus 88 MB (the object's 128 MB less 20 MB of headroom and the 20 MB file's bytes, which are array buffers outside old space), five times for
   each file. A run that dies is red. Files: the 21 MB, 1,300-page synthetic and a 22 MiB PDF; also read, printed and not gated by the cap: a 15.9 MB PDF of small objects. The
   real `Store`, `keeps_pending`, alarm and extraction's `readHeld`; the ledger ends empty and the words are in `text_units` (R-STOP). Miniflare and node enforce no CPU limit. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const CHILD = "file://" + new URL("./l77-size-child.mjs", import.meta.url).pathname;
const HEADROOM_MB = 88, RUNS = 5;
/** A value read by member: the plane's own answer, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member of an answer by its path, read as `v.a.b` reads it: of undefined or null it throws a `TypeError`, as reading a
 *  member of either did (the plane's own answer, read back by its own tests, R2). @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isThere(x) ? x[k] : undefined;   /* past the line above there is a value, so its member is read */
  }
  return x;
};
/** The child's idle line (`l77-size-child.mjs`, this module's own test child, R2). @typedef {{kind: string, idleHeapMb: number}} IdleLine */
/** The child's line for a read by the alarm (`l77-size-child.mjs`, R2): the file's pages and the ticks allowed, the cursor's total
 *  (as its JSON held it), its moves and stalls, how far it read, the ticks run, the time, the ledger left, what the reading found,
 *  and its units, words, basis and peak.
 *  @typedef {{kind: string, pages: number, maxTicks: number, total: unknown, moves: number, stalled: number, lastReadThrough: number,
 *    ticks: number, ms: number, left: unknown[], found: unknown, units: number, words: boolean, basis: unknown, peakAboveIdleMb: number}} AlarmLine */
/** @param {string} kind @param {string} mode @param {number | null} [cap] @returns {Promise<unknown>} the child's last line, as JSON */
const run = async (kind, mode, cap) => {
  const args = [...(cap ? [`--max-old-space-size=${cap}`] : []), "--expose-gc", "--input-type=module", "-e", `process.argv[1]=${JSON.stringify(kind)};process.argv[2]=${JSON.stringify(mode)};await import(${JSON.stringify(CHILD)})`];
  /** @type {unknown} node's answer, its output as text (no encoding asked, utf8) */
  const done = await promisify(execFile)(process.execPath, args, { maxBuffer: 1 << 24, timeout: 280000 });
  return JSON.parse(String(String(at(done, "stdout")).trim().split("\n").at(-1)));   /* `JSON.parse` writes its argument as text; the output is text already */
};
/** The gate for one file: its idle measured, then RUNS reads capped at the idle plus HEADROOM_MB. @param {string} kind */
const gate = (kind) => async () => {
    const idle = (/** @type {IdleLine} the child's own line (R2) */ (await run(kind, "idle"))).idleHeapMb;
    const cap = Math.ceil(idle) + HEADROOM_MB;
    for (let i = 1; i <= RUNS; i++) {
      /** @type {AlarmLine} */
      let r;
      try { r = /** @type {AlarmLine} the child's own line (R2) */ (await run(kind, "alarm", cap)); } catch (e) { assert.fail(`run ${i} of ${RUNS} died at the cap of ${cap} MB (idle ${idle} MB + ${HEADROOM_MB}): ${String(at(e, "stderr") || at(e, "message")).split("\n").find((l) => /FATAL|heap/.test(l)) || at(e, "message")}`); }
      console.log(`# L77 ${kind} run ${i}/${RUNS}: idle ${idle} MB, cap ${cap} MB, ${r.ms} ms, peak above idle ${r.peakAboveIdleMb} MB, ${r.units} units`);
      /* R97/R101: the reading is done in pieces, one heavy piece for each tick; it completes inside the cap, each tick moves the cursor, and the ticks are bounded by the file's pages */
      assert.equal(r.stalled, 0, `run ${i}: every tick moved the cursor (${r.moves} moves, read through ${r.lastReadThrough} of ${r.total})`);
      assert.ok(r.ticks <= r.maxTicks, `run ${i}: ${r.ticks} ticks, within the ${r.maxTicks} the ${r.pages} pages allow`);
      if (r.total != null) assert.ok(r.moves >= 1 && r.lastReadThrough >= Number(r.total) - 1 || r.left.length === 0, `run ${i}: the cursor reached the end`);   /* `-` reads its side as a number, as `Number` does */
      assert.deepEqual(r.left, [], `run ${i}: the ledger holds nothing after ${r.ticks} ticks (read through ${r.lastReadThrough} of ${r.total})`);
      assert.equal(r.found, true, `run ${i}: ${r.basis}`);
      assert.ok(r.units > 0 && r.words, `run ${i}: words in text_units (${r.units} units; ${r.basis})`);
    }
  };
test("R77 L (gate): the alarm reads a synthetic PDF (21 MB) through the ledger in a child capped at the measured idle plus 88 MB, 5 of 5", { timeout: 1_800_000 }, gate("synthetic"));
test("R77 L (gate): the alarm reads a pdf22 PDF (22 MB) through the ledger in a child capped at the measured idle plus 88 MB, 5 of 5", { timeout: 1_800_000 }, gate("pdf22"));
test("R77 L: a 15.9 MB PDF of small objects is read by the alarm through the ledger (printed, no cap)", { timeout: 300_000 }, async () => {
  const r = /** @type {AlarmLine} the child's own line (R2) */ (await run("manyobjects", "alarm", null));
  console.log(`# L77 manyobjects: ${r.ms} ms, peak above idle ${r.peakAboveIdleMb} MB, ${r.units} units`);
  assert.deepEqual(r.left, []);
  assert.ok(r.units > 0 && r.words);
});
