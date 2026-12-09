/* affordances: R19's backing for every op op-grades' `t46.mjs` grades `reasoned` (its R33), each driven at its owning
   module's own interface over that module's own fixture, as t45-backing.test.mjs drives T45's: called well-formed but
   without its authored reason (absent, empty, blank), it is refused with its owner's code, which is in
   JUSTIFICATION_REFUSALS, and writes nothing; called with it, it is accepted. The last test holds the list driven here to
   the ops `t46.mjs` grades `reasoned`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { JUSTIFICATION_REFUSALS, RUNGS } from "../../../src/op-grades/index.mjs";
import { T46_RUNGS } from "../../../src/op-grades/t46.mjs";
/* Every op t46.mjs grades, written out so each of its rungs is read by a name the checker reads (S3); the list test
   holds it to t46.mjs's own keys. */
/** @type {Array<keyof typeof T46_RUNGS>} */
const T46_OPS = ["escalationstoppursuing", "escalationreopen"];
import { seeded, opened, V } from "../escalation/fixture.mjs";

const DRIVEN = ["escalationstoppursuing", "escalationreopen"];
const WHYLESS = [undefined, "", "   "];
const GIVEN = "the member's own account of why";
const bob = { author: V("bob"), viewer: V("bob") };
/** @import { StopAnswer, ReopenAnswer, AppendRefusal } from "../../../src/escalation/index.mjs" */
/**
 * The storage stand-in's SQL as the test reads it: a statement's rows, column to value.
 * @typedef {{readonly exec: (q: string, ...args: unknown[]) => Iterable<{readonly [column: string]: null | number | bigint | string}, undefined, undefined>}} Sql
 */
/**
 * A scene: a fresh world (its storage, whose tables are dumped) and the act driven on it, with or without the member's reason.
 * @typedef {{w: {readonly st: {readonly sql: Sql}}, act: (why: string | undefined) => StopAnswer | ReopenAnswer | AppendRefusal}} Scene
 */
/** @param {Sql} sql @returns {string} */
const dump = (sql) => JSON.stringify([...sql.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")]
  .map(({ name }) => [name, [...sql.exec(`SELECT * FROM "${name}"`)]]));

/** @param {string} op the op driven, written out at each call @param {string} code @param {() => Scene} scene */
function backed(op, code, scene) {
  assert.ok(DRIVEN.includes(op), op);
  const named = T46_OPS.find((o) => o === op);
  if (named === undefined) assert.fail(`${op} is not an op t46.mjs grades`);
  assert.equal(T46_RUNGS[named], "reasoned", op);
  assert.equal(RUNGS[op], "reasoned", op);
  for (const why of WHYLESS) {
    const { w, act } = scene();
    const sql = w.st.sql;
    const before = dump(sql);
    const r = act(why);
    assert.notEqual(r?.ok, true, `${op} ${JSON.stringify(why)}: accepted without its reason`);
    assert.equal(r?.reason, code, `${op} ${JSON.stringify(why)}: ${JSON.stringify(r).slice(0, 300)}`);
    assert.ok(JUSTIFICATION_REFUSALS.includes(r.reason), `${op}: ${r.reason} is not in JUSTIFICATION_REFUSALS`);
    assert.equal(dump(sql), before, `${op} ${JSON.stringify(why)}: refused, but wrote`);
  }
  const { act } = scene();
  const ok = act(GIVEN);
  assert.equal(ok?.ok, true, `${op}: refused with its reason: ${JSON.stringify(ok).slice(0, 300)}`);
}

test("R19 R52: escalation's escalationstoppursuing and escalationreopen, graded `reasoned` (op-grades R33), are refused without the member's reason with ESCALATION_NO_REASON (escalation R31), in JUSTIFICATION_REFUSALS, writing nothing, and accepted with it", () => {
  const open = () => { const w = seeded(); opened(w); return w; };
  backed("escalationstoppursuing", "ESCALATION_NO_REASON", () => {
    const w = open();
    return { w, act: (why) => (why === undefined ? w.esc.escalationStopPursuing({ id: w.E, author: bob.author, viewer: bob.viewer }) : w.esc.escalationStopPursuing({ id: w.E, reason: why, author: bob.author, viewer: bob.viewer })) };
  });
  backed("escalationreopen", "ESCALATION_NO_REASON", () => {
    const w = open();
    assert.equal(w.esc.escalationStopPursuing({ id: w.E, reason: "set down for now", author: bob.author, viewer: bob.viewer }).ok, true);
    return { w, act: (why) => (why === undefined ? w.esc.escalationReopen({ id: w.E, author: bob.author, viewer: bob.viewer }) : w.esc.escalationReopen({ id: w.E, reason: why, author: bob.author, viewer: bob.viewer })) };
  });
});

test("R19: the ops driven here are exactly those op-grades' t46.mjs grades `reasoned`", () => {
  assert.deepEqual(T46_OPS, Object.keys(T46_RUNGS), "every op t46.mjs grades is named here");
  assert.deepEqual([...DRIVEN].sort(), T46_OPS.filter((op) => T46_RUNGS[op] === "reasoned").sort());
});
