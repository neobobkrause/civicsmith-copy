/* agent-steps — the module's own working kinds and its JSON readers (coding standard S4). The kinds a caller names
 * (the host, what `driveHarness` takes and hands back, a plane answer, the model half) are stated in `index.mjs`, the
 * interface file; the kinds here are the steps' own: a plane call, a model ending, the wall, the log and a step's work.
 * A plane answer is plain JSON (`agent-harness`' `Json`); the fields a step reads are read through `field`, `record`,
 * `list`, `member` and `spreadOf`, which answer for any value exactly what reading the member off it (or spreading it)
 * answers, and a run state is changed member by member through `stateWith`. */
/** @import { Json, JsonList, JsonObject, RunState } from '../../agent-harness/src/harness.mjs' */
/** @import { Refusal } from '../../agent-harness/src/subsession.mjs' */
/** @import { Refused as ModelRefused, RefusedEnd, SilentEnd } from '../../agent-model/src/outcome.mjs' */
/** @import { Asked, Dropped, Ended, PlaneRefusal, Refused } from './index.mjs' */

/** @typedef {(op: string, query?: JsonObject | null, body?: Json) => Promise<Asked>} PlaneCall one plane call under the run's credential */
/**
 * @typedef {SilentEnd | RefusedEnd | ModelRefused} ModelEnd a conversation that ended silent or refused (`agent-model`'s
 *   ending, handed on whole), as the step hands its `silent` or `refused` to the shell's `modelSilent` and `modelRefused`
 */
/**
 * @typedef {Object} Wall the segment's wall time, as the `wallclock` bound measures it (R99)
 * @property {number} last
 * @property {number} extra
 * @property {() => number} spend
 * @property {() => number} take
 */
/**
 * @typedef {Object} Ticked a log entry's own tick: `silent` when the plane did not answer, else whether it landed and,
 *   when the plane ended the run by it, how
 * @property {Asked} [silent]
 * @property {boolean} [landed]
 * @property {Ended} [ended]
 */
/**
 * @typedef {Object} LogSeq the log a segment writes: the address of its next look, and its counts (R114)
 * @property {Wall} wall
 * @property {() => number | null} next
 * @property {() => void} landed
 * @property {(named: Refused) => void} refused
 * @property {number} runtimeExtra
 * @property {(entry: JsonObject, at: {step: string, to: string}) => Promise<Ticked>} tickEntry
 */
/**
 * @typedef {Object} StepWork what a row did against the plane; a step that cannot go on states only why
 * @property {RunState} [state]
 * @property {{[bound: string]: number}} [consume]
 * @property {string | null} [note]
 * @property {Asked} [silent]
 * @property {ModelEnd} [model]
 * @property {Json} [stopped]
 * @property {Ended} [planeEnded]
 * @property {Refusal} [contract]
 * @property {string} [level]
 * @property {PlaneRefusal} [planeRefusal]
 * @property {Refused | Refused[]} [refused]
 * @property {boolean} [submitted]
 * @property {boolean} [proposed]
 * @property {boolean} [verbatim]
 * @property {Dropped[]} [dropped]
 * @property {JsonObject[]} [logEntries]
 */

/** @param {Json | undefined} v @returns {JsonList} the list, or none for any other value */
export const list = (v) => (Array.isArray(v) ? v : []);
/** @param {Json | undefined} v @returns {JsonObject | null} the plain object, or null for any other value */
export const record = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
/** A member of a plain object, or undefined for any other value (as reading it off that value gives).
 *  @param {Json | undefined} v @param {string} k @returns {Json | undefined} */
export const field = (v, k) => (v !== null && typeof v === "object" && !Array.isArray(v) ? v[k] : undefined);
/** A copy of a run state with `set` applied to it: what `{...state, k: v}` makes, member by member.
 *  @param {RunState} state @param {(next: RunState) => void} set @returns {RunState} */
export const stateWith = (state, set) => {
  /** @type {RunState} */
  const next = { ...state };
  set(next);
  return next;
};
/** A member of any JSON value, read as `v.k` reads it: a plain object's own, none of any other value, and of null a
 *  TypeError, as reading a member of null throws.
 *  @param {Json | undefined} v @param {string} k @returns {Json | undefined} */
export const member = (v, k) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${k}')`);
  return field(v, k);
};
/** The members a spread of `v` copies, as plain JSON: a plain object's own, a list's or a string's elements by their
 *  index, and none for any other value (as `{...v}` copies them).
 *  @param {Json | undefined} v @returns {JsonObject} */
export const spreadOf = (v) => {
  const o = record(v);
  if (o) return o;
  /** @type {JsonObject} */
  const out = {};
  if (Array.isArray(v)) v.forEach((x, i) => { out[String(i)] = x; });
  else if (typeof v === "string") for (let i = 0; i < v.length; i += 1) out[String(i)] = v.charAt(i);
  return out;
};
