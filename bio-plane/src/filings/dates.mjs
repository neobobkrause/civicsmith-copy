/* A deadline's date (filings R9; `jurisdictions` R26, R33; K108 (5), N72): computed only from a recorded start event and
 * the rule's `days` and `count`, a `business` count on the profile's holiday calendar as confirmed on this instance
 * (R30: `action-clocks` R10, read through `local-facts` by `action-clocks.factReader`, its R12), else undetermined
 * with why, by `action-clocks`' count (its R2).
 * Never throws; it reads only through the `factOf` it is handed. The count starts on the day after the start event,
 * so a period of N days ends on the Nth counted day (the rule is stated beside every date it answers). */

import { computeDeadline } from "../action-clocks/index.mjs";
import { word, said } from "./words.mjs";
import { localize } from "../setup-words/index.mjs";

/** @import { Rule, View as CivilView } from "../civil-time/kinds.mjs" */
/** @import { FrontValue } from "../record-grammar/frontmatter.mjs" */

/**
 * What `deadlineDate` takes, each part absent or null where the caller has none. `start`, `days` and `count` are read as
 * given: a start that is not a real `YYYY-MM-DD` day, days that are not a whole number zero or more, or a count other
 * than `calendar` or `business`, is undetermined with why.
 * @typedef {Object} DeadlineArgs
 * @property {unknown} [start] the day of the start event this module's R9 found
 * @property {unknown} [days] the rule's days
 * @property {unknown} [count] the rule's count, `calendar` or `business`
 * @property {Rule | null | undefined} [rule] the profile's rule as written (its `closures`, `roll` and the like)
 * @property {CivilView | null | undefined} [view] the combined profile view
 * @property {FrontValue | undefined} [counterparty] the action's counterparty
 * @property {FrontValue | undefined} [kind] the action's kind
 * @property {unknown} [factOf] each holiday entry's confirmation (`action-clocks.factReader`, its R12)
 */

export const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
export const COUNTED_FROM = word("filings.counted_day_start");

/** A `YYYY-MM-DD` that names a real calendar day, as that string; else null. @param {unknown} v @returns {string | null} */
export function realDate(v) {
  const m = DATE_RE.exec(String(v ?? ""));
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === m[0] ? m[0] : null;
}

/** `{state: "determined", date, counted, calendar?}` or `{state: "undetermined", why, calendar?}`. `view` is the
 *  combined profile view (its `holidays`, `weekend` and closure lists, and its `action_kinds` for the venue an action
 *  is filed at; with no view no business day is counted, the weekend being the profile's, K1650); `counterparty` and
 *  `kind` the action's, so a business count reads the holiday entries for all offices and those for the action's one office (`action-clocks` R10, K986); `factOf` each
 *  entry's confirmation (`action-clocks.factReader`, its R12). A business count reaching into a year the calendar
 *  does not list for that office, or reading an entry disputed or absent here, is undetermined, never counted as though that year had none
 *  (jurisdictions R33). The count itself is `action-clocks`' (its R2's `computeDeadline`, the one rule a clock entry's
 *  date and a packet's deadline are counted by): here the start is the one this module's R9 found (the act, or a ledger
 *  event), handed to it as the event its rule starts from, with the rest of the profile's `rule` as written (its
 *  `closures`, `roll` and the like: jurisdictions R26, R47, so a count reads the closure list its rule names and no
 *  other). `calendar` is its statement of the calendar it read (R30).
 *  @param {DeadlineArgs} [args] */
export function deadlineDate({ start = null, days = null, count = null, rule = null, view = null, counterparty = null,
                               kind = null, factOf = null } = {}) {
  const from = realDate(start);
  if (!from) return { state: "undetermined", why: word("filings.why.start_event_recorded") };
  if (!Number.isInteger(days) || /** @type {number} a whole number, as `Number.isInteger` found */ (days) < 0)
    return { state: "undetermined", why: word("filings.why.rule_states_whole") };
  if (count !== "calendar" && count !== "business")
    return { state: "undetermined", why: word("filings.why.rule_states_count") };
  if (count === "business" && /** @type {number} a whole number, as found above */ (days) > 2600)
    return { state: "undetermined", why: word("filings.why.count_runs_past") };
  /** @type {CivilView} */
  const v = view && typeof view === "object" ? view : {};
  const c = computeDeadline({ ...(rule && typeof rule === "object" ? rule : {}), starts: "filed",
                              days: /** @type {number} a whole number zero or more, as found above */ (days), count },
                            { correspondence: [{ direction: "sent", at: from }], counterparty, action_kind: kind }, v,
                            { factOf: typeof factOf === "function" ? factOf : null });
  const calendar = c.calendar ? { calendar: c.calendar } : {};
  if (!c.date)
    return { state: "undetermined",
             why: count === "business" ? word("filings.why.withholds_active_profiles", { why: said(c.why) }) : said(c.why),
             ...calendar };
  return { state: "determined", date: c.date,
           counted: count === "calendar" ? localize("filings.dates.n_calendar_days", "{days} calendar days, {counted_from}", { days, counted_from: COUNTED_FROM })
             : word("filings.business_days_profile", { days, counted_from: COUNTED_FROM }), ...calendar };
}
