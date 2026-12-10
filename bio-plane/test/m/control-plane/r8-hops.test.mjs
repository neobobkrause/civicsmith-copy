/* control-plane (fix round 8, G119; K4814 (4), K4817; review2 D2; R-SEAM, R-ONE): HOW MANY CALLS TO THE OBJECT A FRAME OP COSTS, through the counting door (`wrap-entry.mjs`: every call of the Worker to the object,
   by route, on the answer's `x-wrap-calls`). Each call is a hop of 110-135 ms live whatever it does, and every one queues behind the object's synchronous work (P19), so the count is the floor of
   a frame read. The table is the plan's: `whoami` 1, `queue` 2, `groupidentity` 3 (the session read once; `doorwindow`, the protective limit of K1881, kept: `session`, `doorwindow`,
   `groupidentity`), `bootstrap` 4 for a member and for the administrator (session, doorwindow, bootstrap, bootstrapfacts: BOB ruled K4833 that the estimate of 3 preceded G118's split of the facts read), and `infolevel`, `assistantstate`, `accountreference`, `groupkeystate`, `wizardsat` and
   `projectlist` 2. A signed-in member and the administrator. Red by name until `admission` (G119: one session read per request) has merged: today `groupidentity` makes 4 and `bootstrap` 4-5.
   `t51-hops.test.mjs` holds today's ceilings so no op gets worse; this file holds the targets. Counts only; no clock (R-CLOCK). */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { makeKit } from "./r8-kit.mjs";
import { readCalls, doCalls } from "./wrap-entry.mjs";
/** @import { Auth } from "./r8-kit.mjs" */
/** @import { Counted } from "./wrap-entry.mjs" */
/** @import { Headers as MfHeaders } from "miniflare" */
/** What wrap-entry reads a counted answer from: its header, read through the answer's own headers, so no host value is
 *  handed as a kind of this folder's (R15).
 * @param {MfHeaders} headers @returns {Counted}
 */
const countedOf = (headers) => ({ headers: { get: (/** @type {string} */ name) => headers.get(name) } });

const kit = makeKit({ tag: "r8hops", counting: true });
after(() => kit.mf.dispose());

/** The most calls to the object an op may make, for a member and for the administrator. @typedef {{member: number, admin: number}} Target */
/** What one op made: its status, its calls to the object, and their routes. @typedef {{status: number, calls: number, routes: string}} Seen */
/* op -> the most calls to the object it may make, for a member and for the administrator (in the table's order) */
/** @type {Map<string, Target>} */
const TARGET = new Map([
  ["whoami", { member: 1, admin: 1 }],
  ["queue", { member: 2, admin: 2 }],
  ["groupidentity", { member: 3, admin: 3 }],
  ["bootstrap", { member: 4, admin: 4 }],
  ["infolevel", { member: 2, admin: 2 }],
  ["assistantstate", { member: 2, admin: 2 }],
  ["accountreference", { member: 2, admin: 2 }],
  ["groupkeystate", { member: 2, admin: 2 }],
  ["wizardsat", { member: 2, admin: 2 }],
  ["projectlist", { member: 2, admin: 2 }],
]);
/** An op's measure, or the TypeError reading `calls` of a missing one threw before.
 * @param {Map<string, Seen>} seen @param {string} op @returns {Seen}
 */
const seenOf = (seen, op) => { const s = seen.get(op); if (s === undefined) throw new TypeError(`Cannot read properties of undefined (reading 'calls')`); return s; };

/** @param {Auth} auth @returns {Promise<Map<string, Seen>>} each op's measure, in the table's order */
async function measure(auth) {
  /** @type {Map<string, Seen>} */
  const seen = new Map([]);
  for (const op of TARGET.keys()) {
    const res = await kit.plane(`/api/?op=${op}`, { headers: auth });
    await res.arrayBuffer();
    seen.set(op, { status: res.status, calls: doCalls(readCalls(countedOf(res.headers))), routes: Object.keys(readCalls(countedOf(res.headers)).do).join(",") });
  }
  return seen;
}

test("R8 (G119): a signed-in member's frame ops make no more calls to the object than the plan's table", { timeout: 600000 }, async () => {
  const ann = await kit.person("r8-hops-ann");
  const seen = await measure(ann);
  console.log("hops, member:", JSON.stringify(Object.fromEntries(seen)));
  const over = [...TARGET].filter(([op, t]) => seenOf(seen, op).calls > t.member).map(([op, t]) => `${op}: ${seenOf(seen, op).calls} (${seenOf(seen, op).routes}), target ${t.member}`);
  assert.deepEqual(over, [], `calls to the object above the table: ${over.join("; ")}`);
});

test("R8 (G119): the administrator's frame ops make no more calls to the object than the plan's table", { timeout: 600000 }, async () => {
  const adm = await kit.founder();
  const seen = await measure(adm);
  console.log("hops, administrator:", JSON.stringify(Object.fromEntries(seen)));
  const over = [...TARGET].filter(([op, t]) => seenOf(seen, op).calls > t.admin).map(([op, t]) => `${op}: ${seenOf(seen, op).calls} (${seenOf(seen, op).routes}), target ${t.admin}`);
  assert.deepEqual(over, [], `calls to the object above the table: ${over.join("; ")}`);
});

test("R8 control (G119): `doorwindow` stays (the protective limit), and the session is one call of the request, not three", { timeout: 600000 }, async () => {
  const ann = await kit.person("r8-hops-bea");
  const res = await kit.plane("/api/?op=groupidentity", { headers: ann });
  await res.arrayBuffer();
  const calls = readCalls(countedOf(res.headers));
  assert.equal(calls.do.doorwindow?.n, 1, `the window is read once: ${JSON.stringify(calls.do)}`);
  assert.equal(calls.do.session?.n, 1, `the session is read once for the request: ${JSON.stringify(calls.do)}`);
  assert.equal(calls.do.groupidentity?.n, 1);
});
