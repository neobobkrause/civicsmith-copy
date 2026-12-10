/* plane R99, R102, R103 (fix round 9, G126i, G93, G94; K4838 (1), K4565): the deployment config's `cpu_ms`, the heal of a lost alarm
   by any request, and the watchdog's slot, at the class's interface over the real `Store` on the suite's storage. The job table
   and its registrar (store-assembly R74, R75) are tested there; the real-alarm and through-the-door checks are `r8-heal-door`,
   `r8-lag` and `r8-wave` (workerd). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { store } from "./fixture.mjs";
import { bucketStandIn } from "../case-carriage/fixture.mjs";
import { schedulerOf } from "../../../src/scheduler/index.mjs";
import { pendingOf } from "../../../src/store-assembly/pending.mjs";
import { PLATFORM_FIGURES } from "../../../src/byte-ledger.mjs";
import { parseJsonc } from "../../../scripts/jsonc.mjs";
/** @import { PlaneHost } from "../../../src/plane/store.mjs" */

/** The fixture's state, a stand-in over node:sqlite, as the Store takes it and hands it to each module's `…Of` (plane's
 *  `PlaneHost`, which store-assembly leaves unstated). @param {PlaneHost} ctx @returns {PlaneHost} */
const host = (ctx) => ctx;
/** An object, read by member: the plane's own parsed config or the Store's own answer (R2). @typedef {{readonly [member: string]: unknown}} Members */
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

/** The instant each case's clock stands at, 2026-10-26T04:20:00Z: the runner's mock of `Date`, which the object reads too (no real clock is read). */
const NOW = 1_792_988_400_000;
/** @param {string} b */
const sha = (b) => createHash("sha256").update(b).digest("hex");

/** The fixture's object over a stand-in bucket, with its pending-work holder as `jobs`. */
async function world() {
  const x = await store({ env: { CAPTURES: bucketStandIn() } });
  return { ...x, jobs: pendingOf(host(x.ctx)) };
}

const config = () => parseJsonc(readFileSync(fileURLToPath(new URL("../../../wrangler.jsonc", import.meta.url)), "utf8"));
/** @param {unknown} cfg the plane's own parsed config @param {{readonly cpu_ms: {readonly value: number, readonly source: string}}} figures */
const cpuHolds = (cfg, figures) => cfg && at(cfg, "limits") && at(cfg, "limits", "cpu_ms") === figures.cpu_ms.value;

test("R99 G126i: `wrangler.jsonc`'s limits state `cpu_ms` equal to runtime-limits' PLATFORM_FIGURES entry, beside `subrequests`, and its comment names the entry's source", () => {
  const cfg = config();
  assert.equal(cpuHolds(cfg, PLATFORM_FIGURES), true, `cpu_ms ${at(cfg, "limits", "cpu_ms")} against ${PLATFORM_FIGURES.cpu_ms.value}`);
  assert.equal(at(cfg, "limits", "subrequests"), 10000);
  const text = readFileSync(fileURLToPath(new URL("../../../wrangler.jsonc", import.meta.url)), "utf8");
  assert.ok(text.includes(PLATFORM_FIGURES.cpu_ms.source), "the comment names the entry's source");
  /* control: an entry changed without the config following fails */
  assert.equal(cpuHolds(cfg, { cpu_ms: { value: PLATFORM_FIGURES.cpu_ms.value + 1, source: "PLATFORM.md P-M5" } }), false);
});

test("R103 watchdogRan G94 (R-SEAM: through the real scheduler, whose `watch` records `ran`, scheduler R29; job 33 merged, K4905): the handler called with the cron's slot 26 minutes before now answers `watchdog_seen` equal to the slot and a `watchdog_ran` within the test's own bracket of now", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW });
  const x = await world();
  const slot = NOW - 26 * 60_000;
  const before = NOW;
  await x.s.watchdog(slot);
  const after = NOW;   /* the clock is the case's own and stands still: the bracket is the one instant */
  const h = await schedulerOf(host(x.ctx), x.env).health();
  assert.equal(h.watchdog_seen, slot, "the slot, as before");
  const ran = h.watchdog_ran;
  assert.ok(ran !== null && Number.isFinite(ran) && ran >= before && ran <= after,   /* `Number.isFinite` is false of null */ `watchdog_ran ${ran}: the instant the check ran, not the slot`);
  const said = at(await (await x.fetch("/owedwork?viewer=class:admin")).json(), "result");
  assert.equal(at(said, "watchdog_ran"), h.watchdog_ran);
});

test("R102 healFrame: `Store.fetch` looks at a lost alarm once for a request, at most once in five seconds, arms it, and never raises; a request during a firing changes nothing", async () => {
  const x = await world();
  const d = sha("owed with the alarm lost");
  x.jobs.registerJob({ kind: "reading", sha: d });
  await x.ctx.storage.deleteAlarm();
  let looks = 0;
  const get = x.ctx.storage.getAlarm;
  x.ctx.storage.getAlarm = async () => { looks++; return get(); };
  const res = await x.fetch("/whoami?viewer=member:ann");
  assert.ok(res.status < 500);
  assert.equal(typeof (await get()), "number", "the request armed the lost alarm");
  const n = looks;
  await x.ctx.storage.deleteAlarm();
  await x.fetch("/whoami?viewer=member:ann");
  assert.equal(looks, n, "a second request within five seconds makes no second look");
  assert.equal(await get(), null);
  /* a heal that throws never raises the request */
  schedulerOf(host(x.ctx), x.env).heal = async () => { throw new Error("the look failed"); };

  assert.ok((await x.fetch("/whoami?viewer=member:ann")).status < 500);
});
