/* events: the time of an event, read from what attests it (R9, R10, R24, R29, R31). Pure: no store, no clock. A `when`
   is `{start, end, precision, zone, value}`, `start` and `end` instants (`ISO_TS_RE`) of the half-open span civil-time's
   `bounds` gives, or null where not stated; an upper bound (R24) has `start` null and `precision` `upper_bound`. A day is
   never read as its midnight (K1464): it is its whole local day. Sequence is computed here on each read and never stored. */
import { bounds, compare, isCalendarDate } from "../civil-time/index.mjs";
import { localize } from "../setup-words/index.mjs";
import { reason, reasonText } from "./reasons.mjs";
/** @import { Reason, Refusal } from "../civil-time/kinds.mjs" */
/** @import { EventReason } from "./reasons.mjs" */

/** @typedef {{ value: string, precision: string, zone: string | null, bad?: never }} StatedDate a stated date as a
 *  date-time: `precision` day, minute, second or edtf (or as a date-time object gave it, where `zone` is null), `zone`
 *  null where neither the date nor the view gave one */
/** @typedef {{ bad: string, start?: never, end?: never }} BadDate a date that could not be read, with why, in English */
/** @typedef {{ value: string | null, precision: string, zone: string | null, upper_bound?: number }} WhenArgs an
 *  attestation's date: its value (null where it states none), precision and zone, and whether it is an upper bound */
/** @typedef {{ start: string | null, end: string | null, precision: string, zone: string | null, value: string,
 *  bad?: never }} EventWhen a when: `start` and `end` instants of the half-open span, or null where not stated; an
 *  upper bound has `start` null and `precision` `upper_bound` */
/** @typedef {{ undetermined: true, why: EventReason | Reason | string }} SequenceOpen an order the whens leave open, with why */
/** @typedef {{ undetermined: true, with: string[], band: { start: string | null, end: string | null } }
 *  | { undetermined: false }} Order an item's order: the ids it is undetermined with, and its band (R31) */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MINUTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const SECOND = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

/** civil-time's `bounds` of a date-time, or what it threw, as text.
 * @param {string} value
 * @param {string} precision
 * @param {string} zone
 * @returns {{ earliest: string | null, latest: string | null } | Refusal | { thrown: string }}
 */
function boundsOf(value, precision, zone) {
  try { return bounds({ value, precision, zone }); } catch (e) { return { thrown: String((e instanceof Error ? e.message : undefined) || e) }; }
}

/** A stated date as a date-time `{value, precision, zone}`, or `{bad: why}`. `v` is a day `YYYY-MM-DD`, a minute
 *  `YYYY-MM-DDTHH:MM`, a second, a UTC instant, or a date-time object; `zone` is the view's, used when `v` gives none.
 *  A day that is no calendar day (2026-02-31) is bad (civil-time R6). */
/**
 * @param {unknown} v
 * @param {string | null} [zone]
 * @returns {StatedDate | BadDate}
 */
export function readDate(v, zone) {
  /** @type {string} */
  let value;
  /** @type {string} */
  let precision;
  /** @type {string | null} */
  let z = zone ?? null;
  if (typeof v === "string") {
    const s = v.trim();
    if (DAY.test(s)) { value = s; precision = "day"; }
    else if (MINUTE.test(s)) { value = s; precision = "minute"; }
    else if (SECOND.test(s)) { value = s; precision = "second"; }
    else if (INSTANT.test(s)) { value = s.slice(0, 19); precision = "second"; z = "UTC"; }
    else return { bad: localize("events.time.value_is_not_a_date", "{value} is not a date: write a day as YYYY-MM-DD, with a time of day if it has one", { value: String(s.slice(0, 60)) }) };
  } else if (v && typeof v === "object" && !Array.isArray(v) && "value" in v && typeof v.value === "string" && "precision" in v
             && typeof v.precision === "string") {
    value = v.value; precision = v.precision; if ("zone" in v && typeof v.zone === "string" && v.zone) z = v.zone;
  } else return { bad: localize("events.time.a_date_is_written_as", "a date is written as a day (YYYY-MM-DD), with a time of day if it has one, or given with its precision and its zone") };
  if (precision !== "edtf" && !isCalendarDate(value.slice(0, 10)))
    return { bad: localize("events.time.day_is_not_a_day", "{day} is not a day of the calendar", { day: String(value.slice(0, 10)) }) };
  if (z !== null) {
    const b = boundsOf(value, precision, z);
    if ("thrown" in b) return { bad: b.thrown };
    if ("refused" in b) return { bad: reasonText(b.why) };   /* civil-time's bounds never answers undetermined */
  } else if (!["day", "minute", "second", "edtf"].includes(precision)) return { bad: localize("events.time.precision_is_not_a_precision", "{precision} is not a precision", { precision: String(precision) }) };
  return { value, precision, zone: z };
}

/** R9, R24: the when an attestation's date gives, `{start, end, precision, zone, value}`; an upper bound has `start`
 *  null. With no zone the span is not known: `start` and `end` are null and the precision and value are kept. */
/**
 * @param {WhenArgs} args
 * @returns {EventWhen | null}
 * @throws {TypeError} as civil-time's `bounds`, when a zone is given and the precision is not a string
 */
export function whenOf({ value, precision, zone, upper_bound = 0 }) {
  if (value == null) return null;
  if (!zone) return { start: null, end: null, precision, zone: null, value };
  const b = bounds({ value, precision, zone });
  if ("refused" in b) return { start: null, end: null, precision, zone, value };
  if (upper_bound) return { start: null, end: b.latest, precision: "upper_bound", zone, value };
  return { start: b.earliest, end: b.latest, precision, zone, value };
}

/** R31: `before`, `after` or `{undetermined, why}`, comparing two whens; never a guess, never stored. */
/**
 * @param {EventWhen | null | undefined} a
 * @param {EventWhen | null | undefined} b
 * @returns {"before" | "after" | SequenceOpen}
 */
export function sequenceOf(a, b) {
  if (!a || !b) return { undetermined: true, why: reason("events.why.placed_nowhere_event") };
  if (a.precision === "upper_bound" || b.precision === "upper_bound" || !a.zone || !b.zone) {
    if (a.end && b.start && a.end <= b.start) return "before";
    if (b.end && a.start && b.end <= a.start) return "after";
    const why = !a.zone || !b.zone ? reason("events.text.held_zone_span") : reason("events.text.upper_bound_says");
    return { undetermined: true, why };
  }
  const c = compare({ value: a.value, precision: a.precision, zone: a.zone }, { value: b.value, precision: b.precision, zone: b.zone });
  if (c === "before" || c === "after") return c;
  return { undetermined: true, why: c && c.why ? c.why : reason("events.why.precision_held_settle") };
}

/** A time a caller names (`from`, `to`, `at`): a day, a minute or an instant, as a span in `zone`; null when absent. */
/**
 * @param {unknown} v
 * @param {string | null} [zone]
 * @returns {EventWhen | BadDate | null}
 */
export function spanOfBound(v, zone) {
  if (v === undefined || v === null || v === "") return null;
  const d = readDate(v, zone || "UTC");
  if (d.bad !== undefined) return { bad: d.bad };   /* a date not read always says why, never in "" */
  return whenOf({ value: d.value, precision: d.precision, zone: d.zone });
}

/** Whether a when lies wholly before (`before`), wholly after (`after`) a bound span, or overlaps it. */
/**
 * @param {EventWhen | null | undefined} w
 * @param {EventWhen | BadDate | null | undefined} s a bound that could not be read has neither end, so overlaps
 * @returns {"unknown" | "before" | "after" | "overlaps"}
 */
export function placeAgainst(w, s) {
  if (!w || !s) return "unknown";
  if (w.end && s.start && w.end <= s.start) return "before";
  if (w.start && s.end && w.start >= s.end) return "after";
  return "overlaps";
}

/** R29: order a list of `{when, …}` items by start then end then id, each marked with the neighbours its order with is
 *  undetermined (a band with its bounds, R31), the items with no `when` listed apart as "placed nowhere". */
/**
 * @template {{ when?: EventWhen | null }} T
 * @param {T[]} items
 * @param {(item: T) => string} idOf
 * @returns {{ placed: (T & { order: Order })[], nowhere: T[] }}
 */
export function orderByWhen(items, idOf) {
  const placed = items.filter((i) => i.when), nowhere = items.filter((i) => !i.when);
  /** @type {(w: EventWhen | null | undefined) => string} */
  const key = (w) => (w && (w.start || w.end)) || "";
  placed.sort((x, y) => (key(x.when) < key(y.when) ? -1 : key(x.when) > key(y.when) ? 1 : 0)
    || String(x.when?.end || "").localeCompare(String(y.when?.end || "")) || String(idOf(x)).localeCompare(String(idOf(y))));
  const out = placed.map((i, n) => {
    const w = i.when;
    /** @type {string[]} */
    const with_ = [];
    for (let k = Math.max(0, n - 25); k < Math.min(placed.length, n + 26); k++) {
      if (k === n) continue;
      const other = placed[k];
      if (other === undefined) continue;   /* k is within placed */
      const s = sequenceOf(w, other.when);
      if (typeof s === "object" && s.undetermined) with_.push(idOf(other));
    }
    /** @type {Order} */
    const order = with_.length && w ? { undetermined: true, with: with_, band: { start: w.start, end: w.end } }
                                    : { undetermined: false };
    return { ...i, order };
  });
  return { placed: out, nowhere };
}
