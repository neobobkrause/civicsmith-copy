/* store-assembly R5 (ARCH; the flaw review placed on this module): THE COMPOSITION HANDS THE STORE'S CLOCK TO REVIEW. Review stamps the
   instants it writes with the clock it is made with (its `now`, an instant to the millisecond), read on its first construction only; the
   assembly makes it first and hands it the assembled store's `nowMs` (R5), so in a world pinned at `WORLD_NOW` and moved only by `tick`
   (R93) a review act is stamped at the world's instant, never the wall's. The act is the team's approval rule set (review R30), reached
   through review's own service on the world's instance (`reviewOf(world.ctx)`), as the route map reaches it. */
import { test, mock } from "node:test";
import assert from "node:assert/strict";

const { storeWorld, WORLD_NOW } = await import("./world.mjs");
const { reviewOf } = await import("../../../src/review/index.mjs");
const { membershipOf } = await import("../../../src/membership/index.mjs");

const iso = (/** @type {number} */ ms) => new Date(ms).toISOString();
/** The instant a rule set was stamped with; a refusal has none. @param {{readonly ok: boolean, readonly set_at?: string}} a */
const setAtOf = (a) => a.set_at;

test("R5 review reads the assembly's clock: in a world pinned at WORLD_NOW a review act (the approval rule set) is stamped the pinned instant, and after world.tick(ms) the moved one; unpinned, the wall's (control)", async () => {
  const w = await storeWorld();
  const review = reviewOf(w.ctx);
  assert.ok(membershipOf(w.ctx).isAdministrator("admin"), "the founder administers the claimed world");
  const first = review.approvalRuleSet({ approvers: null, by: "admin" });
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(setAtOf(first), iso(WORLD_NOW), "stamped at the pinned instant, to the millisecond");

  await w.tick(90 * 60 * 1000 + 250);
  const moved = review.approvalRuleSet({ approvers: null, by: "admin" });
  assert.equal(moved.ok, true, JSON.stringify(moved));
  assert.equal(setAtOf(moved), iso(WORLD_NOW + 90 * 60 * 1000 + 250), "after the tick, the moved instant");
  const held = review.approvalRule();
  assert.equal(held, null, "the rule is off, as set");
  /* the stored rows carry the same two instants, in order */
  const rows = w.sql.exec("SELECT set_at FROM approval_rules ORDER BY seq").toArray().map((r) => r.set_at);
  assert.deepEqual(rows, [iso(WORLD_NOW), iso(WORLD_NOW + 90 * 60 * 1000 + 250)]);

  /* control: with the pin removed the same instance, handed the same clock, reads the wall (a mocked one, R22) */
  delete w.env.BIO_NOW_MS;
  const WALL = Date.parse("2031-03-04T05:06:07.089Z");
  mock.timers.enable({ apis: ["Date"], now: WALL });
  try {
    const wall = review.approvalRuleSet({ approvers: null, by: "admin" });
    assert.equal(wall.ok, true, JSON.stringify(wall));
    assert.equal(setAtOf(wall), iso(WALL), "unpinned, the instant is the wall clock's");
  } finally { mock.timers.reset(); }
});
