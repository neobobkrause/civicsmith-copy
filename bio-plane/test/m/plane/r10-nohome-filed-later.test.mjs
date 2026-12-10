/* plane R25 (fix round 10, G5; walk D2a; K5057; plane R97, `store-assembly` R74), a CHARACTERISATION (not a defect): THE WALKER FILED 8 MINUTES AFTER UPLOADING, and the reading was refused `NO_HOME` three times and read after 535 s. That is the
   designed wait: a `reading` row whose capture has no home yet waits uncounted and backed off (R97). What this pins is the other half of the design, that the wait ends when the document is filed: a row backed off is re-armed by the
   filing through `op=promote` (control-plane follows a filed document's unread reading), so the reading does not wait out its backoff. On workerd under Miniflare, the plane's own Worker and `Store` with the REAL alarm
   (`r8-wave-kit.mjs`: a member's file uploaded and filed by her own acts, the administrator's `owedwork&sha=` the read): a 4 MB text is uploaded and NOT filed; the alarm's first pass finds no home and the row waits (`NO_HOME`, `next_try`
   ahead); the document is then filed through the door and the row is due before the backoff it was given, its reading run. Counts and the object's own stated instants only (R-CLOCK). Heavy: run alone. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { startWorld, textBytes } from "./r8-wave-kit.mjs";
/** @import { LedgerRun } from "./r8-wave-kit.mjs" */

/** A value a member is read off, as the language reads it: anything but undefined and null. Here: the plane's own answer, read by member (R2).
 *  @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== undefined && v !== null;
/** A member of an answer by its path, read as `v.a.b` reads it: of undefined or null it throws a `TypeError`, as reading a
 *  member of either did (the plane's own answer, read back by its own tests, R2). @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isMembers(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/* the ledger's rows and runs are read by member as the administrator's read answers them (the kit states a run's outcome only);
   `>`, `<` and `-` read their sides as numbers (the object's instants are numbers), as `Number` does, and `Math.min` each of its own */

const world = await startWorld({ tag: "r10nohome" });
after(() => world.kit.mf.dispose());

test("R25 R97 L (characterisation): an unfiled upload's reading waits `NO_HOME` with a backoff ahead; filing the document through op=promote brings the row forward, before that backoff, and it is read", { timeout: 300_000 }, async () => {
  const up = await world.upload(textBytes(4_000_060), "minutes.txt", "text/plain");
  const sha = up.capture.sha256;
  /** @type {unknown} */
  let waiting = null;
  for (let i = 0; i < 400 && !waiting; i++) {
    const w = await world.owedwork(sha), row = (w.owed || []).find((e) => get(e, "kind") === "reading");
    if (row && Number(get(row, "attempts")) >= 1 && get(row, "why") === "NO_HOME" && Number(get(row, "next_try")) > Date.now()) waiting = row;
    else await world.kit.later(250);
  }
  assert.ok(waiting, "the first pass found no home and the row waits, backed off");
  const original = get(waiting, "next_try");
  await world.file(up);
  /** @type {{row: unknown, runs: LedgerRun[]} | null} */
  let ran = null;
  for (let i = 0; i < 400 && !ran; i++) {
    const w = await world.owedwork(sha), row = (w.owed || []).find((e) => get(e, "kind") === "reading");
    const runs = (w.last || []).filter((l) => get(l, "kind") === "reading" && Number(get(l, "at")) > Number(get(waiting, "last_try")));
    if (runs.length || (row && Number(get(row, "next_try")) < Number(original))) ran = { row, runs };
    else await world.kit.later(250);
  }
  assert.ok(ran, "the filing brought the waiting row forward");
  const at = Math.min(...[Number((ran.row && get(ran.row, "next_try")) ?? Infinity), ...(ran.runs || []).map((r) => Number(get(r, "at")))]);
  console.log(`# R25 R97 L: backed off to ${original}; after the filing the row is due/ran at ${at} (${Number(original) - at} ms before the backoff ended)`);
  assert.ok(at < Number(original), `the row was due at ${at}, not at the backoff ${original}`);
});
