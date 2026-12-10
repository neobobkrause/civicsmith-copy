/* following: the meetings a `per_meeting` watch is captured before, and when each capture is due (R4, R5; ladders
 * §4.4 TIME L3). Pure over what its caller hands it: the view (recurrences, deadlines, zone), the body's observed
 * meetings from `events`, and "now". Counting and expansion are `civil-time`'s. */
import { expandRecurrence, evaluateRule, localDay, bounds } from "../civil-time/index.mjs";
import { word } from "../setup-words/index.mjs";

/** @import { View, Deadline } from "../../../jurisdictions/types.mjs" */
/** @import { DateTime, RuleTrace, Refusal as CivilRefusal } from "../civil-time/kinds.mjs" */

/** R5: the notice rule a link names, or why it has none. @typedef {{rule: Deadline, why?: undefined} | {why: string, rule?: undefined}} NoticeAnswer */
/**
 * R4, R5: one meeting a capture is taken before: its start as a date-time and its instant, where it was learned
 * (`recurrence` or `observed`), and the recurrence's citation or the observed meeting's event.
 * @typedef {{start: DateTime, instant: string, source: string, citation?: string, event_id?: string}} Meeting
 */
/** R4: a meeting event of the body as `meetingsOf` reads it (`events`' event: its id, status and when). @typedef {{event_id: string, status: string, when?: DateTime | null}} ObservedMeeting */
/**
 * What `meetingsOf` takes: the view, the body's label, its observed meetings (absent is none), the instant looked from
 * and the zone its local days are counted in.
 * @typedef {{view: View | null | undefined, bodyLabel: string | null, observed?: ObservedMeeting[], fromMs: number, zone: string}} MeetingsArgs
 */
/** R4, R5: the meetings to the horizon, in order, and why there is none to schedule. @typedef {{meetings: Meeting[], why?: undefined} | {meetings: Meeting[], why: string}} MeetingsAnswer */
/**
 * R4: when the capture before a meeting is due (`at` undefined where civil-time refuses to bound the due), with the
 * count's trace, or why the count is undetermined.
 * @typedef {{at: string | null | undefined, trace: RuleTrace, why?: undefined} | {why: string, at?: undefined, trace?: undefined}} DueAnswer
 */

/** R5: how far ahead a body's meetings are looked for (`civil-time` R20's own bound). */
export const MEETING_HORIZON_MONTHS = 24;
const CANCELLED = "EventCancelled";
/** @type {ReadonlyArray<string | undefined>} */
const SOURCED = ["researched", "ruled"];
/** @type {ReadonlyArray<string | undefined>} R5: a notice period is counted back from the meeting's act or hearing */
const COUNTED_FROM = ["act", "hearing"];

/** @param {string} iso @returns {number} */
const ms = (iso) => Date.parse(iso);
/** @param {number} t @returns {string} */
const iso = (t) => new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
/** @param {number} t @param {number} n @returns {number} */
function addMonths(t, n) { const d = new Date(t); d.setUTCMonth(d.getUTCMonth() + n); return d.getTime(); }

/** R5: the notice rule a link names, if the view holds it with a primary source: a `deadlines` entry counted
 *  backward from the meeting (`starts: act` or `hearing`), with a citation and a sourced status (jurisdictions R44).
 *  Answers `{rule}` or `{why}`.
 *  @param {View | null | undefined} view
 *  @param {string | null | undefined} name
 *  @returns {NoticeAnswer} */
export function noticeRule(view, name) {
  if (typeof name !== "string" || !name) return { why: word("following.why.watch_names_notice") };
  const rule = (view && Array.isArray(view.deadlines) ? view.deadlines : []).find((d) => d && d.rule === name);
  if (!rule) return { why: word("following.why.active_profiles_hold", { name }) };
  if (rule.direction !== "backward" || !COUNTED_FROM.includes(rule.starts))
    return { why: word("following.why.period_counted_back", { name }) };
  if (!SOURCED.includes(rule.status) || typeof rule.citation !== "string" || !rule.citation)
    return { why: word("following.why.profile_hold_primary", { name }) };
  return { rule };
}

/* The meeting's start as a date-time and its instant, from an observed event's `when`. */
/** @param {DateTime | null | undefined} when @returns {{dt: DateTime, instant: string} | null} */
function observedStart(when) {
  if (!when || typeof when.value !== "string") return null;
  const dt = { value: when.value, precision: when.precision, zone: when.zone };
  /** @type {{earliest: string | null, latest: string | null} | CivilRefusal} the bounds civil-time answers */
  let b;
  try { b = bounds(dt); } catch { return null; }
  return b && "earliest" in b && b.earliest ? { dt, instant: b.earliest } : null;
}

/** R4, R5: the meetings of `bodyLabel` from `fromMs` to the horizon. `observed` are the body's meeting events
 *  (`{event_id, status, when}`). An observed meeting governs over the recurrence instance on its local day; a
 *  cancelled one earns no capture. Answers `{meetings: [{start, instant, source, event_id?}], why?}`, `why` when there
 *  is no meeting to schedule.
 *  @param {MeetingsArgs} args
 *  @returns {MeetingsAnswer} */
export function meetingsOf({ view, bodyLabel, observed = [], fromMs, zone }) {
  const toMs = addMonths(fromMs, MEETING_HORIZON_MONTHS);
  const from = iso(fromMs), to = iso(toMs);
  /** @type {Map<string | CivilRefusal, Meeting | null>} */
  const byDay = new Map(undefined);
  for (const r of view && Array.isArray(view.recurrences) ? view.recurrences : []) {
    if (!r || r.body !== bodyLabel || !SOURCED.includes(r.status)) continue;
    const x = expandRecurrence({ rrule: r.rrule, dtstart: r.dtstart, zone, from: { value: from.slice(0, 19), precision: "second", zone: "UTC" },
                                 to: { value: to.slice(0, 19), precision: "second", zone: "UTC" } });
    for (const i of x && "instances" in x && Array.isArray(x.instances) ? x.instances : [])
      byDay.set(localDay(i.instant, zone), { start: { value: i.value, precision: i.precision, zone: i.zone }, instant: i.instant,
                                              source: "recurrence", citation: r.citation });
  }
  for (const e of Array.isArray(observed) ? observed : []) {
    const s = observedStart(e.when);
    if (!s || ms(s.instant) < fromMs || ms(s.instant) > toMs) continue;
    const d = localDay(s.instant, zone);
    if (e.status === CANCELLED) { byDay.set(d, null); continue; }
    byDay.set(d, { start: s.dt, instant: s.instant, source: "observed", event_id: e.event_id });
  }
  const meetings = [...byDay.values()].filter((m) => m !== null).sort((a, b) => ms(a.instant) - ms(b.instant));
  if (meetings.length) return { meetings };
  return { meetings, why: word("following.why.body_stated_meeting", { meeting_horizon_months: MEETING_HORIZON_MONTHS }) };
}

/** R4: when the capture before `meeting` is due: its start less the notice period, counted by `civil-time`, as an
 *  instant, or `{why}` when the count is undetermined.
 *  @param {Meeting} meeting
 *  @param {Deadline} rule
 *  @param {View} view
 *  @returns {DueAnswer} */
export function dueBefore(meeting, rule, view) {
  const r = evaluateRule({ rule, anchor: meeting.start, view });
  if (!r || ("refused" in r && r.refused) || ("undetermined" in r && r.undetermined) || !("due" in r) || !r.due)
    return { why: word("following.why.notice_period_count", { due: (r && "why" in r && r.why) || "no due" }) };
  /* civil-time's candidates are always a list (its `Due`), so the test of their presence takes the old test's branch */
  const due = "candidates" in r.due ? r.due.candidates[0] : r.due;
  /* an empty candidate list: `bounds` throws on no date-time, and its catch below answers this */
  if (due === undefined) return { why: word("following.why.notice_period_due") };
  try { const b = bounds(due); return { at: "earliest" in b ? b.earliest : undefined, trace: r.trace }; } catch { return { why: word("following.why.notice_period_due") }; }
}
