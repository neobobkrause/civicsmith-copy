// @ts-check
/* explore: whether validities and a window share an instant, three-valued through civil-time (R11). A validity holds
   from its `from` bound's start to its `to` bound's end, as civil-time's `validAt` reads it; a bound not stated, or an
   event bound not resolved, is unknown, never "always". Which instant comes first is civil-time's `compare`, the one
   sequence read (civil-time R5); nothing here orders instants itself. */
import { bounds, compare } from '../civil-time/index.mjs';
import { word } from '../setup-words/index.mjs';
import { isObj } from './answer.mjs';
/** @import { When } from '../civil-time/kinds.mjs' */

/** A span of instants, each null where unknown (R11). @typedef {{start: string | null, end: string | null}} Span */
/**
 * Whether spans share an instant (R11): `in`, `out` or `undetermined` with why, and the known part of the shared span.
 * @typedef {{holds: 'in' | 'out', from: string | null, to: string | null} | {holds: 'undetermined', from: string | null, to: string | null, why: string}} Shared
 */

/**
 * One bound of a validity as a date-time, null when not stated or not resolved.
 * @param {unknown} b @param {unknown} precision @param {unknown} zone
 * @returns {unknown} a date-time for civil-time to read, or null
 */
function boundDate(b, precision, zone) {
  if (b === null || b === undefined) return null;
  if (typeof b === 'string') return { value: b, precision: precision || 'day', zone };
  if (isObj(b)) {
    if (b.value !== undefined && b.value !== null) return { value: b.value, precision: b.precision || precision || 'day', zone: b.zone || zone };
    if (b.at !== undefined && b.at !== null) return b.at;
  }
  return null;
}

/** The instants of a date-time civil-time reads, or null where it refuses it or throws. @param {unknown} dt @returns {{earliest: string | null, latest: string | null} | null} */
const boundsOf = (dt) => {
  try {
    const b = bounds(/** @type {When} checked by civil-time, which throws on any other value */ (dt));
    return 'refused' in b ? null : b;
  } catch { return null; }
};

/** @param {unknown} dt @param {'start' | 'end'} side @returns {string | null} */
const instant = (dt, side) => {
  if (dt === null) return null;
  const b = boundsOf(dt);
  if (!b) return null;
  return side === 'start' ? b.earliest : b.latest;
};

/** A validity `{from, to, precision, zone}` as `{start, end}` instants, null where unknown. @param {unknown} valid @returns {Span} */
export function spanOfValidity(valid) {
  if (!isObj(valid)) return { start: null, end: null };
  return { start: instant(boundDate(valid.from, valid.precision, valid.zone), 'start'), end: instant(boundDate(valid.to, valid.precision, valid.zone), 'end') };
}

/** A window (a date-time: a day, a minute, an EDTF interval) as `{start, end}`. @param {unknown} dt @returns {Span} */
export function spanOfWindow(dt) {
  const b = boundsOf(dt);
  if (!b) return { start: null, end: null };
  return { start: b.earliest, end: b.latest };
}

/** a strictly before b, through civil-time; equal instants are not before. @param {string} a @param {string} b */
const before = (a, b) => a !== b && compare(a, b) === 'before';
/** @param {string[]} xs @returns {string | null} */
const latest = (xs) => xs.reduce((/** @type {string | null} */ m, x) => (m === null || before(m, x) ? x : m), null);
/** @param {string[]} xs @returns {string | null} */
const earliest = (xs) => xs.reduce((/** @type {string | null} */ m, x) => (m === null || before(x, m) ? x : m), null);

/**
 * Whether the spans share an instant: `in` (they surely do), `out` (they surely do not) or `undetermined` with why;
 * with the known part of the shared span.
 * @param {Span[]} spans
 * @returns {Shared}
 */
export function intersect(spans) {
  /** @type {string[]} */
  const ks = [];
  /** @type {string[]} */
  const ke = [];
  for (const s of spans) { if (s.start !== null) ks.push(s.start); if (s.end !== null) ke.push(s.end); }
  const from = latest(ks), to = earliest(ke);
  if (from !== null && to !== null && !before(from, to)) return { holds: 'out', from, to };
  if (ks.length === spans.length && ke.length === spans.length) return { holds: 'in', from, to };
  return { holds: 'undetermined', from, to, why: word('explore.why.start_end_stated') };
}
