/* case-authoring's published fixtures (fixtures.mjs): each is called and its real answer checked (K4990, K4993). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { preflightAnswer, preflightTensionRefused, preflightPasses, preflightNoFinding } from "./fixtures.mjs";
import { membersOf, itemsOf } from "./read.mjs";

/** A call handed as it is: fixtures.mjs states the call as `object`, which `publishPreflight`'s stated arguments do not
 *  take, so its kind is left unstated until that fixture states it (ARCH: a conversion leaves unstated what a provider
 *  cannot yet take). @param v */
const unstated = (v) => v;

test("R34: the preflightAnswer fixture is publishPreflight's real answer — a bar shortfall as first (the refusal op=publish gives) with BELOW_PROJECT_STRENGTH among the blockers, and the first refusals MACHINE_CANNOT_PUBLISH and NOT_THE_PROJECT_OWNER — made afresh at call time, writing nothing", () => {
  const f = preflightAnswer();
  /* the three answers are this module's own, read by their members */
  const blocked = membersOf(f.blocked), machine = membersOf(f.machine), notOwner = membersOf(f.notOwner);
  const blockers = itemsOf(blocked.blockers);
  const before = f.world.snapshot();
  for (const a of [blocked, machine, notOwner]) assert.deepEqual([a.ok, a.wrote, a.ready], [true, false, false]);
  assert.equal(membersOf(blocked.first).reason, "BELOW_PROJECT_STRENGTH");
  assert.deepEqual(blocked.first, f.world.ca.publishCase(f.args), "first is exactly the refusal op=publish gives");
  assert.ok(blockers.length >= 1 && blockers.every((b) => membersOf(b).reason === "BELOW_PROJECT_STRENGTH"),
    JSON.stringify(blocked.blockers).slice(0, 300));
  assert.ok(!blockers.some((b) => JSON.stringify(b) === JSON.stringify(blocked.first)), "first is not repeated");
  const machineFirst = membersOf(machine.first), notOwnerFirst = membersOf(notOwner.first);
  assert.deepEqual([machineFirst.ok, machineFirst.reason, machineFirst.code], [false, "MACHINE_CANNOT_PUBLISH", "MACHINE_CANNOT_PUBLISH"]);
  assert.deepEqual([notOwnerFirst.ok, notOwnerFirst.reason], [false, "NOT_THE_PROJECT_OWNER"]);
  assert.deepEqual(f.world.snapshot(), before, "nothing written");
  const again = membersOf(preflightAnswer().blocked);
  assert.deepEqual([membersOf(again.first).reason, itemsOf(again.blockers).length], [membersOf(blocked.first).reason, blockers.length]);
});

test("R34: the three pre-flight answers screens-publish takes are publishPreflight's real answers: an undisclosed tension refused TENSION_NOT_DISCLOSED, the same once disclosed passes its refusals (first null), and no finding named is PUBLISH_NO_FINDING; each equals a fresh real call and writes nothing", () => {
  const refused = preflightTensionRefused();
  const passes = preflightPasses();
  const none = preflightNoFinding();
  for (const f of [refused, passes, none]) {
    assert.equal(f.answer.wrote, false);
    assert.deepEqual(f.answer, f.world.ca.publishPreflight(unstated(f.call)), "the answer is what a fresh call gives");
  }
  assert.equal(refused.answer.first.reason, "TENSION_NOT_DISCLOSED", JSON.stringify(refused.answer.first).slice(0, 300));
  assert.equal(passes.answer.first, null, JSON.stringify(passes.answer.first).slice(0, 300));
  assert.equal(none.answer.first.reason, "PUBLISH_NO_FINDING", JSON.stringify(none.answer.first).slice(0, 300));
});
