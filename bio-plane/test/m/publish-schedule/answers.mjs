/* publish-schedule's tests read its answers through these: each narrows an answer to the shape the test expects and
   fails the test, naming the answer, where it is another (R1-R4's answers are a success or a refusal, told by `ok`). */
import assert from "node:assert/strict";

/** @import { ScheduleAnswer, MoveAnswer, EditionsAnswer, ScheduleRefusal, ScheduleEntry } from "../../../src/publish-schedule/schedule.mjs" */

/** An answer's `reason` as reading it gives: a refusal's, else undefined. @param {{ok: boolean} | null} a @returns {unknown} */
export const reasonOf = (a) => (a && "reason" in a ? a.reason : undefined);

/** A refusal the test expects. @param {ScheduleAnswer | MoveAnswer | EditionsAnswer} a @returns {ScheduleRefusal} */
export function refused(a) {
  if (a.ok) assert.fail(`expected a refusal: ${JSON.stringify(a)}`);
  return a;
}

/** R1's answer of a set time the test expects. @param {ScheduleAnswer} a */
export function scheduled(a) {
  if (!a.ok) assert.fail(`expected a set time: ${JSON.stringify(a)}`);
  return a;
}

/** R4's page the test expects. @param {EditionsAnswer | MoveAnswer} a */
export function pageOf(a) {
  if (!a.ok || !("editions" in a)) assert.fail(`expected R4's page: ${JSON.stringify(a)}`);
  return a;
}

/** R3's entry the test expects. @param {MoveAnswer | EditionsAnswer} a @returns {{ok: true} & ScheduleEntry} */
export function entryOf(a) {
  if (!a.ok || "editions" in a) assert.fail(`expected R4's entry: ${JSON.stringify(a)}`);
  return a;
}

/** A value the test expects present (a row read, a document): fails the test, naming it, where it is null.
 *  @template T @param {T | null | undefined} x @param {string} [what] @returns {T} */
export function held(x, what = "a value") {
  if (x === null || x === undefined) assert.fail(`expected ${what}`);
  return x;
}

/** A text column the test expects to hold text. @param {unknown} v @returns {string} */
export function textOf(v) {
  if (typeof v !== "string") assert.fail(`expected a text: ${String(v)}`);
  return v;
}

/** The item at `i` (the last for -1), which the test expects held. @template T @param {readonly T[]} list @param {number} [i] @returns {T} */
export function nth(list, i = 0) {
  const x = list.at(i);
  if (x === undefined) assert.fail(`expected an item at ${i} of ${list.length}`);
  return x;
}
