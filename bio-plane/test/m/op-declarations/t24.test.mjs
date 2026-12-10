/* op-declarations R11: the spec of T24's op (N490, DEC-115, K1134), action-plans' `optionstartpreview` (its R37), compared
   whole with the stamps its lists name, both session sets and its NEEDS row, in the form of R10's tests in
   `t23.test.mjs`. Each comparison has a negative control: a drifted table is seen. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as O from "../../../src/op-declarations/index.mjs";

const { OPS, SESSION_OPS, NEEDS, UNATTENDED_BY_DECISION, ACT_GATE, PLAN_RUN_SCOPE } = O;
/** @import { OpSpec } from "../../../src/op-declarations/index.mjs" */

/** an export's value as a list, `null` for any other (the host's `Array.isArray` answers `any[]`: kept to this one place)
 *  @param {unknown} v @returns {readonly string[] | null} */
const listOf = (v) => (Array.isArray(v) ? v : null);
/** @param {unknown} v @returns {boolean} */
const isList = (v) => Array.isArray(v);
/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** @type {Array<[string, readonly string[]]>} */
const LISTS = [];
for (const [name, v] of Object.entries(O)) {
  const list = listOf(v);
  if (list !== null) LISTS.push([name, list]);
}
/** @param {string} op @returns {string[]} */
const listsHolding = (op) => LISTS.filter(([, list]) => list.includes(op)).map(([name]) => name).sort();
/** @param {OpSpec} spec @returns {unknown} */
const plain = (spec) => ({ ...spec, ...(isList(spec.classes) ? { classes: [...(spec.classes ?? [])] } : {}),
                           ...(isList(spec.machineClasses) ? { machineClasses: [...(spec.machineClasses ?? [])] } : {}) });
const OP = "optionstartpreview";
const SPEC = { classes: ["admin", "member", "probe"], mutating: false };
/* The stamps each list confers at the door (control-plane reads the lists): `author`, the positional identity, for
   `QUERY_AUTHOR_ACTIONS`; `viewer` for the action layer's acts and reads. */
/** @type {{readonly [list: string]: readonly string[]}} */
const STAMPS = { QUERY_AUTHOR_ACTIONS: ["author"], ACTION_LAYER_ACTIONS: ["viewer"], ACTION_LAYER_READS: ["viewer"] };
/** @param {string} op @param {readonly string[]} [lists] @returns {string[]} */
const stampsOf = (op, lists = listsHolding(op)) => [...new Set(lists.flatMap((l) => STAMPS[l] ?? []))].sort();

test("R11, R2: OPS holds a spec for optionstartpreview — a read (not mutating), classes admin, member and probe, no machineClasses, optionstart's classes — naming no ai (negative control: a mutating or fenced spec is seen)", () => {
  assert.ok(Object.hasOwn(OPS, OP), "no spec");
  const spec = must(OPS[OP], OP);
  assert.deepEqual(plain(spec), SPEC);
  const start = must(OPS.optionstart, "optionstart");
  assert.deepEqual([...must(spec.classes, `${OP}'s classes`)], [...must(start.classes, "optionstart's classes")]);
  assert.equal(start.mutating, true);
  assert.ok(!("machineClasses" in spec));
  assert.ok(!JSON.stringify(spec).includes('"ai"'));
  assert.notDeepEqual(plain({ ...spec, mutating: true }), SPEC);
  assert.notDeepEqual(plain({ ...spec, machineClasses: [] }), SPEC);
  assert.notDeepEqual(plain({ ...spec, classes: ["admin", "member"] }), SPEC);
});

test("R11, R3: optionstartpreview is in SESSION_OPS.member and SESSION_OPS.admin (the act gate answers session), with a present null NEEDS row (a read needs no capability; affordances names it in NON_ACTS), and is not unattended (negative control: optionstart, which it previews, needs contribute)", () => {
  assert.ok(SESSION_OPS.member.has(OP), "not in the member session set");
  assert.ok(SESSION_OPS.admin.has(OP), "not in the founder's session set");
  assert.equal(ACT_GATE.mode(OP), "session");
  assert.ok(Object.hasOwn(NEEDS, OP), "no NEEDS row");
  assert.equal(NEEDS[OP], null);
  assert.equal(ACT_GATE.needs(OP), null);
  assert.ok(!Object.hasOwn(UNATTENDED_BY_DECISION, OP));
  assert.equal(ACT_GATE.needs("optionstart"), "contribute");
  assert.equal(ACT_GATE.mode("nosuchpreview"), "machine");
});

test("R11, R4: the act lists name optionstartpreview's stamps — author (query-stamped, the start's own expression) and viewer — through ACTION_PLANS_PREVIEWS, QUERY_AUTHOR_ACTIONS and ACTION_LAYER_ACTIONS, as optionstart is stamped; it is no act of ACTION_PLANS_ACTIONS and no read of ACTION_PLANS_READS (negative control: out of QUERY_AUTHOR_ACTIONS it would lose author)", () => {
  assert.deepEqual(listsHolding(OP), ["ACTION_LAYER_ACTIONS", "ACTION_PLANS_PREVIEWS", "QUERY_AUTHOR_ACTIONS"]);
  assert.deepEqual(stampsOf(OP), ["author", "viewer"]);
  assert.deepEqual(stampsOf(OP), stampsOf("optionstart"));
  assert.deepEqual([...O.ACTION_PLANS_PREVIEWS], [OP]);
  assert.ok(!O.ACTION_PLANS_ACTIONS.includes(OP) && !O.ACTION_PLANS_READS.includes(OP));
  /* No proposal's label stamp, and not in a planning run's scope: a preview is a member's look before an act. */
  assert.ok(!O.PLAN_PROPOSAL_ACTIONS.includes(OP));
  assert.ok(!PLAN_RUN_SCOPE.reads.includes(OP) && !PLAN_RUN_SCOPE.writes.includes(OP));
  assert.deepEqual(stampsOf(OP, listsHolding(OP).filter((l) => l !== "QUERY_AUTHOR_ACTIONS")), ["viewer"]);
});

test("R11, R6: optionstartpreview, the op action-plans R37 adds, has a spec and every table names it — OPS, NEEDS, both session sets and an act list — and it is a name the door answers", () => {
  assert.match(OP, /^[a-z]+$/);
  assert.ok(Object.hasOwn(OPS, OP) && Object.hasOwn(NEEDS, OP) && SESSION_OPS.member.has(OP) && SESSION_OPS.admin.has(OP));
  assert.ok(listsHolding(OP).length > 0);
});
