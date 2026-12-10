/* op-grades, fix round 3 (T51; cause-shell-3, C64): the grades of the acts the `request` screen and the settings screen send.
   `entitycreate` is a member's act on the `request` screen only (`entities` R63); `scanmirror` (`file-safety` R49) and `officeconfirm`
   (`entities` R64) are administrators' acts, graded from their owners' declarations (R49, R50) as BOB's reading states: `scanmirror`
   under the ground `substrate`, `officeconfirm` Reasoned. Until the owners merge, a scripted double of their declared rows stands
   in; once they have, the owners' own rows are read and must agree. */
import test from "node:test";
import assert from "node:assert/strict";
import { RUNGS, RUNG_ABSENT, NON_ACTS, MEMBER_SCREEN_ACTS, memberMayDo, phoneOf } from "../../../src/op-grades/index.mjs";
import { collectDeclaredOps } from "./declared.mjs";
/** @import { DeclaredRow } from "../../../src/op-grades/declared.mjs" */
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;
/** A fresh instance of the module. @typedef {typeof import("../../../src/op-grades/index.mjs")} OpGrades */
/** An owner's row as the test hands it: op-grades' row, with the classes the owner's declaration carries beside it.
 *  @typedef {DeclaredRow & {readonly classes?: readonly string[]}} OwnerRow */
/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** An op's hand reason, which it must hold. @param {string} op @returns {string} */
const reasonOf = (op) => must(NON_ACTS[op], `${op}'s reason`);
/** Appends to a list as the language's own `push` does, which a frozen list refuses with a TypeError.
 *  @param {readonly string[]} list @param {string} item */
const pushOnto = (list, item) => {
  /** @type {string[]} a list whose `push` is the language's */
  const any = [];
  return any.push.call(list, item);
};

const here = new URL("../../../../", import.meta.url).pathname;
const owners = await collectDeclaredOps(here);
/* the owners' declared rows, scripted until each owner has merged: `file-safety` R49, `entities` R64, `capture` R101 (descriptions word for word) */
/** @type {{readonly [owner: string]: {readonly [op: string]: OwnerRow}}} */
const DOUBLE = {
  "file-safety": { scanmirror: { classes: ["admin", "member"], mutating: true, weight: "substrate", description: reasonOf("scanmirror") } },
  entities: { officeconfirm: { classes: ["admin", "member"], mutating: true, weight: "reversible", description: reasonOf("officeconfirm") } },
  capture: { captureseenin: { classes: ["admin", "member"], mutating: true, weight: "observational", description: reasonOf("captureseenin") } },
};
/** @returns {Promise<OpGrades>} */
async function registered() {
  /** @type {OpGrades} */
  const m = await import(`../../../src/op-grades/index.mjs?cause3=${Math.random()}`);
  /** @type {{[owner: string]: {[op: string]: OwnerRow}}} */
  const byOwner = {};
  for (const [op, row] of Object.entries(owners.ops)) (byOwner[String(owners.owners[op])] ??= {})[op] = row;
  for (const [mod, rows] of Object.entries(DOUBLE)) for (const [op, row] of Object.entries(rows)) if (!(op in owners.ops)) (byOwner[mod] ??= {})[op] = row;
  m.registerDeclaredOps(byOwner);
  return m;
}

test("C64 a member's entitycreate is admitted from the request screen and refused from any other; control: other ops are admitted nowhere by it, and entitycreate's weight is unchanged", () => {
  assert.deepEqual(MEMBER_SCREEN_ACTS, { entitycreate: ["request"] });
  assert.equal(memberMayDo("entitycreate", "request"), true);
  for (const screen of ["people", "places", "setup", "proceeding", "home", "", undefined]) assert.equal(memberMayDo("entitycreate", unstated(screen)), false, String(screen));
  assert.equal(memberMayDo("entityalias", "request"), false, "no other op is admitted by it");
  assert.equal(memberMayDo("scanmirror", "request"), false);
  assert.equal(RUNGS.entitycreate, "reasoned", "the grade of entitycreate itself is unchanged");
  assert.throws(() => { pushOnto(MEMBER_SCREEN_ACTS.entitycreate, "people"); }, TypeError, "frozen");
});

test("R53 C64 (K4379, K4380) scanmirror is graded under the ground substrate, officeconfirm Reversible and captureseenin under the ground observational, each with its NON_ACTS publication row that agrees with its owner's declaration (a scripted double until the owner has merged); control: other ops' grades are unchanged", async () => {
  assert.equal(must(RUNG_ABSENT.scanmirror, "scanmirror's ground").ground, "substrate");
  assert.equal(RUNGS.officeconfirm, "reversible");
  assert.equal(must(RUNG_ABSENT.captureseenin, "captureseenin's ground").ground, "observational");
  assert.equal(RUNGS.scanmirror, undefined, "an administrator's maintenance act has no rung");
  assert.equal(RUNG_ABSENT.officeconfirm, undefined);
  assert.equal(RUNGS.captureseenin, undefined);
  for (const op of ["scanmirror", "officeconfirm", "captureseenin"]) {
    assert.equal(typeof NON_ACTS[op], "string", op);
    assert.equal(phoneOf(op), true, op);
  }
  const m = await registered();
  for (const op of ["scanmirror", "officeconfirm", "captureseenin"]) assert.equal(m.NON_ACTS[op], NON_ACTS[op], `${op}: the owner's row agrees (a disagreement refuses the registration)`);
  /* control: nothing else moved */
  assert.equal(RUNGS.entitycreate, "reasoned");
  for (const op of ["entitycreate", "expertiseconfirm", "contradictionflag", "adminendorse"]) assert.equal(m.RUNGS[op], RUNGS[op], op);
  for (const [op, rung] of Object.entries({ ...RUNGS })) assert.equal(m.RUNGS[op], rung, `${op}: a hand row is unchanged`);
  for (const [op, row] of Object.entries({ ...RUNG_ABSENT })) assert.deepEqual(m.RUNG_ABSENT[op], row, `${op}: a hand row is unchanged`);
});

test("R53 B3 (money R28) moneysets, a read its owner declares beside moneyset, has a hand row that agrees with the owner's declaration (R49, R50; registration refuses a disagreement): a NON_ACTS read reason, no rung, no ground; control: moneyset's hand row is unchanged", async () => {
  assert.ok(reasonOf("moneysets").startsWith("read: "));
  const m = await registered();
  assert.equal(m.NON_ACTS.moneysets, NON_ACTS.moneysets);
  assert.ok(must(m.NON_ACTS.moneysets, "moneysets' reason").startsWith("read: ") && must(m.NON_ACTS.moneysets, "moneysets' reason").endsWith("writes nothing"));
  assert.equal(m.RUNGS.moneysets, undefined);
  assert.equal(m.RUNG_ABSENT.moneysets, undefined);
  assert.equal(m.phoneOf("moneysets"), true);
  assert.equal(m.NON_ACTS.moneyset, NON_ACTS.moneyset);
  assert.ok(reasonOf("moneyset").startsWith("read: one money set"));
});

test("R53 B5 (action-clocks R26) remindersfor is a read: a NON_ACTS read reason that agrees with its owner's declaration, no rung, no ground, phone true; control: clocksrunning is unchanged", async () => {
  assert.ok(reasonOf("remindersfor").startsWith("read: ") && reasonOf("remindersfor").includes("writes nothing"));
  assert.equal(RUNGS.remindersfor, undefined);
  assert.equal(RUNG_ABSENT.remindersfor, undefined);
  assert.equal(phoneOf("remindersfor"), true);
  const m = await registered();
  assert.equal(m.NON_ACTS.remindersfor, NON_ACTS.remindersfor);
  assert.ok(reasonOf("clocksrunning").startsWith("read: the clocks a member has running"));
});
