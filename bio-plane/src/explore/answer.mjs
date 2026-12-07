// @ts-check
/* explore: the small shared parts of every answer: refusals, the argument checks every read starts with (R1), and the
   words a path carries (R6, R16). Every outward sentence of the module is here or in the file that answers it, and
   none says "knows", "network", "conflict", "suspicious" or "most connected" (R16), or names a place (R18). */
import { bounds } from '../civil-time/index.mjs';
import { isRecordId, depthOf, DECLARED_LABEL, HUNCH_LABEL } from '../connection-grammar/index.mjs';
import { word, localize } from '../setup-words/index.mjs';
/** @import { When } from '../civil-time/kinds.mjs' */

/**
 * A refusal: which kind of no, and why (R1).
 * @typedef {Object} Refusal
 * @property {string} refused
 * @property {string} why
 */
/** A value read member by member: an argument a caller hands in, or a part of one (R1). @typedef {{readonly [member: string]: unknown}} Members */

/** @param {string} refused @param {string} why @returns {Refusal} */
export const refuse = (refused, why) => ({ refused, why });
/** A plain object, read member by member; a list is not one. @param {unknown} v @returns {v is Members} */
export const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** A string with something in it besides spaces. @param {unknown} v @returns {boolean} */
export const filled = (v) => typeof v === 'string' && v.trim() !== '';
/** The string itself when it has something in it besides spaces, else null. @param {unknown} v @returns {string | null} */
export const textOf = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);
/** A list's entries, or none for anything that is not a list. @param {unknown} v @returns {readonly unknown[]} */
export const listOf = (v) => (Array.isArray(v) ? v : []);
/** An answer that is a refusal. @param {unknown} a @returns {a is Refusal} */
export const isRefusal = (a) => isObj(a) && filled(a.refused);
/** A plain object's members, or none for anything else. @param {unknown} v @returns {Members} */
export const membersOf = (v) => (isObj(v) ? v : {});

/** The sentence every lead carries (R6, K1467, K1487). */
export const LEAD_SENTENCE = word('explore.lead_sentence');
/** What a declared hop and a hunch hop are marked (R6). */
export const DECLARED_MARK = DECLARED_LABEL;
export const HUNCH_MARK = HUNCH_LABEL;
/** What every answer says it is not (R16, K1486). */
export const NOT_ASSERTED = word('explore.not_asserted');

/** A viewer is the control plane's stamp; absent, every read fails closed (Terms). @param {unknown} viewer @returns {Refusal | null} */
export function viewerRefusal(viewer) {
  if (viewer === undefined || viewer === null || viewer === '') {
    return refuse('VIEWER_MISSING', localize('explore.answer.viewer_missing', 'a read names the member reading; an absent viewer is neither an administrator nor the public'));
  }
  return null;
}

/** NO_NODE, BAD_NODE for one end (R1). @param {unknown} node @param {string} name @param {boolean} required @returns {Refusal | null} */
export function nodeRefusal(node, name, required) {
  if (node === undefined || node === null || node === '') {
    return required ? refuse('NO_NODE', localize('explore.answer.no_name_is_named_a', 'no {name} is named: a walk starts from a record id', { name: String(name) })) : null;
  }
  if (!isRecordId(node)) return refuse('BAD_NODE', localize('explore.answer.name_string_is_not_a', '{name} {String} is not a record id the id grammar knows', { name: String(name), String: String(String(node).slice(0, 60)) }));
  return null;
}

/**
 * NO_DATE, BAD_DATE (R1): an exploration is always as of a stated date, never of "now". A date is civil-time's
 * date-time `{value, precision, zone}` or an instant string.
 * @param {unknown} at @param {string} [name]
 * @returns {Refusal | null}
 */
export function dateRefusal(at, name = 'at') {
  if (at === undefined || at === null || at === '') return refuse('NO_DATE', localize('explore.answer.no_name_is_stated_an', 'no {name} is stated: an exploration is always as of a stated date, never of "now"', { name: String(name) }));
  /** @type {{earliest: string | null, latest: string | null} | {refused: string, why: string}} */
  let b;
  try { b = bounds(/** @type {When} checked by civil-time, which throws on any other value */ (at)); } catch (e) {
    return refuse('BAD_DATE', localize('explore.answer.bad_date_detail', '{name} is not a date-time {value, precision, zone} or an instant: {detail}', { name: String(name), detail: String(e instanceof Error ? e.message : e) }));
  }
  if ('refused' in b) return refuse('BAD_DATE', localize('explore.answer.date_named_why', '{name}: {why}', { name: String(name), why: String(b.why) }));
  return null;
}

/** DEPTH_OVER_MAX and DEPTH_INVALID, through connection-grammar (R1). @param {unknown} depth @returns {{depth: number} | {refusal: Refusal}} */
export function depthOrRefusal(depth) {
  const d = depthOf(depth);
  return typeof d === 'number' ? { depth: d } : { refusal: refuse(d.refused, d.why) };
}

/** A short text of a date-time for sentences. @param {unknown} at @returns {string} */
export const dateText = (at) => (typeof at === 'string' ? at : isObj(at) ? `${at.value} (${at.precision}, ${at.zone})` : String(at));

/**
 * A scope: the working inquiry whose hunch hops may be walked (Terms, R6).
 * @typedef {Object} Scope
 * @property {string} inquiry
 */
/**
 * The documents reader R29 names `INFO-` nodes through: `titlesOf({ids, viewer})` answers `{titles: {[id]: title}}`, or
 * the map itself. It is handed in by the host that wires the instance; none leaves document nodes unnamed.
 * @typedef {Object} Documents
 * @property {(arg: {ids: string[], viewer: unknown}) => unknown} titlesOf
 */
/**
 * A reader of events handed in instead of `events`' instance: the reads R13 and R29 make of it, `readEvent` (an
 * event's kind and date) and `timeline` (R13), each answer read member by member.
 * @typedef {Object} EventReads
 * @property {(arg: {eventId: string, viewer: unknown}) => unknown} [readEvent]
 * @property {(arg: {set: readonly unknown[], from: unknown, to: unknown, viewer: unknown}) => unknown} [timeline]
 */
/**
 * A reader of money handed in instead of `money`'s instance: the money facts concerning an event (R13).
 * @typedef {Object} MoneyReads
 * @property {(arg: {entity: string, viewer: unknown}) => unknown} [moneyOf]
 */
/**
 * A reader of names handed in instead of `entities`' instance: the canonical labels of at most 500 entity ids (R25,
 * R26), `{labels: {[id]: {label, kind}}}` or the map itself.
 * @typedef {Object} EntityLabels
 * @property {(arg: {ids: string[], viewer: unknown}) => unknown} [labelsOf]
 */
/**
 * What every read of an instance works over: the owner registry, the clock and budget, the host passed to every owner
 * unchanged (K1563 (1)), and the instances R13, R25 and R29 read through, each given or made on first use.
 * @typedef {Object} Ctx
 * @property {Registry} registry
 * @property {() => number} now
 * @property {number} budget_ms
 * @property {unknown} [host]
 * @property {Events | EventReads | (() => Events | EventReads)} [events]
 * @property {Money | MoneyReads | (() => Money | MoneyReads)} [money]
 * @property {Entities | EntityLabels | (() => Entities | EntityLabels)} [entities]
 * @property {Documents | (() => Documents)} [documents]
 */
/** @import { Registry } from '../connection-grammar/index.mjs' */
/** @import { Events } from '../events/index.mjs' */
/** @import { Money } from '../money/index.mjs' */
/** @import { Entities } from '../entities/index.mjs' */
