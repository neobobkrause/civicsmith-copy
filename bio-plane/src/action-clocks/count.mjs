/* action-clocks — the count of a deadline from a profile rule, the statement of the calendar it read, and the reader of
 * that calendar's confirmations (requirements: `build/requirements/action-clocks.md`, R2, R10, R11, R12; K986, K998,
 * K1444, K1445, K1519, K1847). Pure: it reads only its arguments and `jurisdictions`' held profiles.
 *
 * The count itself is `civil-time`'s (`evaluateRule`, its R9–R17, R25: the direction, calendar or business days, the
 * weekend from the profile, the closure list a rule names, the roll, the extension, hours and the close of business);
 * this file chooses the start from the action's ledger, the office whose calendar governs, and states what it read.
 * Moved here from `index.mjs` at T33-74, `computeDeadline` delegating since (C-2, C-4). T34-50: a named closure list's
 * entry is a local fact at its own path (N562; `local-facts` R6), read and stated as any holiday year is; and civil-time
 * counts on a correction that governs whatever its status now (N603, its R16), so the count hands it every answer as
 * read and no longer rewrites the view itself. T35-62: R11's paths include the entries of each named closure list a
 * live deadline counts or rolls on (`closureListsRead`; N689). T45: a count starts from the receipt or service `actions`
 * records (its R80; `startOf`), saying which. T47 (R21; N960): the action's zone is `actions.actionZone` (its R100), the
 * one spelling of it; this file's own copy is removed. */

import { evaluateRule, localDay, isCalendarDate, reasonText } from "../civil-time/index.mjs";
import { stampInstant } from "../record-core/index.mjs";
import { factPath, LOCAL_FACT_STATUSES } from "../local-facts/index.mjs";
import { actionZone } from "../actions/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { FrontMap, FrontValue } from "../record-grammar/frontmatter.mjs" */
/** @import { View, VenueOffice } from "../../../jurisdictions/types.mjs" */
/** @import { View as CivilView, Rule, Office, Due, DateTime, RuleTrace, Reason, HolidayEntry, Refusal as CivilRefusal, RuleDue, RuleUndetermined } from "../civil-time/kinds.mjs" */
/** @import { StatusResult } from "../local-facts/index.mjs" */
/** @import { JsonValue } from "../record-core/index.mjs" */
/** @import { WordError, WordVars } from "../setup-words/index.mjs" */

/** A value whose members this file reads one by one, each as any value. @typedef {{ readonly [key: string]: unknown }} Fields */
/** A list whose entries this file reads one by one, each as any value. @typedef {readonly unknown[]} Items */

/**
 * R10: the one office a count for an action is for: a named office (its `role`, and its `body` or null), or the venue
 * its kind is filed at (`venue`, the action kind).
 * @typedef {{ role: string, body: string | null } | { venue: string }} CountOffice
 */
/** An office as `officeKey` reads it: a role, a counterparty's office, or a venue (a holiday entry's `Office`, or a
 *  count's `OfficeIn`). @typedef {Office | OfficeIn | null | undefined} OfficeLike */
/** An office as a count's readers take it: `actionOffices`' answer, a named office or a venue. @typedef {{ readonly role?: string, readonly body?: string | null, readonly venue?: string }} OfficeIn */
/**
 * R11: the office-calendar (or one closure list's) entries a count reads for a year, and the offices no entry covers.
 * @typedef {{ entries: HolidayEntry[], uncovered: OfficeIn[] }} YearEntries
 */
/**
 * A holiday entry as `holidayFact` reads it: a profile's year (`jurisdictions` `HolidayYear`) or civil-time's
 * `HolidayEntry`, the profile that gives it when it is named.
 * @typedef {{ readonly profile?: string | null, readonly year: number | string,
 *   readonly offices?: (string | VenueOffice)[] | null, readonly list?: string | null, readonly basis?: string | null }} HolidayRead
 */
/**
 * R10, R11, R12: the `local-facts` fact of one holiday entry (`fact` "holidays"), naming the offices it closes and,
 * for a closure list's entry, its list.
 * @typedef {{ profile: string | null, fact: string, year: number, offices?: (string | VenueOffice)[],
 *   list?: string | null | undefined }} HolidayFact
 */
/**
 * R10, R11, R12: the `local-facts` fact of one office's hours (`fact` "hours"): a venue by its action kind, or a
 * counterparty's role and body.
 * @typedef {{ profile: string | null, fact: string, office: { venue: string } | { role: string, body: string } }} HoursFact
 */
/**
 * The host `factReader` reads `local-facts`' `factStatus` (its R2) from.
 * @typedef {{ readonly factStatus?: FactStatusFn }} FactStatusHost
 */
/**
 * `local-facts`' `factStatus` (its R2), as `factReader` calls it: one path's status, for a viewer.
 * @typedef {(a: { path: string, viewer: unknown }) => StatusResult} FactStatusFn
 */
/**
 * R10, R12: one holiday entry's confirmation, as the count reads it (`factReader`): its path (null when the entry
 * names none), its status, why when it is `absent`, the value that governs and whether it is a correction, the
 * correction's `says`, the latest act's member (`by`) and day (`at`), and a lapsed confirmation's day (`last_at`).
 * @typedef {{ path?: string | null, status: string, why?: string | null, value?: JsonValue | null, corrected?: boolean,
 *   says?: string | null, by?: string | null, at?: string | null, last_at?: string | null,
 *   basis?: string | null | undefined }} FactAnswer
 */
/** R12: the reader of one holiday entry's confirmation that `factReader` answers; any value is answered, one that names
 *  no local fact `absent` with why. @typedef {(h: unknown) => FactAnswer} FactReader */
/**
 * What a count's reader of the confirmations is handed: `factReader`'s reader, or a caller's own of the same answers.
 * @typedef {(h: HolidayRead) => FactAnswer | null | undefined} FactReaderIn
 */
/**
 * R10, R12: one entry the count read, as its statement names it.
 * @typedef {{ year: number, list: string | null | undefined, offices: (string | VenueOffice)[] | null, path: string | null,
 *   status: string, basis: string | null, corrected_by?: string | null, corrected_at?: string | null }} CalendarYear
 */
/**
 * R10, R12: what a count states of the calendar it read: `confirmed`, `corrected`, `unconfirmed` or `not_read`, each
 * entry read, and the sentences a member reads.
 * @typedef {{ status: string, years: CalendarYear[], says: string[] }} CalendarStatement
 */
/** One entry read and its answer, in the order read. @typedef {{ h: HolidayRead, f: FactAnswer }} CalendarCall */
/**
 * R2: actions' record of a receipt or a service on a `sent` ledger entry (its R80), as its read answers it.
 * @typedef {{ ord: number | string, kind: string, at: string }} ReceiptRecord
 */
/**
 * R2: a count's trace (civil-time's `RuleTrace`), saying which event the count started from.
 * @typedef {RuleTrace & { start_from?: string | undefined, start_note?: string }} CountTrace
 */
/** R2: the day a count starts from and which event it is (`from`), with a note; or why there is none. @typedef {{ day?: string, from?: string, note?: string, why?: string }} StartFrom */
/**
 * What this file reads of civil-time's answer to a count (`RuleDue`, `RuleUndetermined` or `Refusal`), or of its own
 * undetermined answer when the count throws.
 * @typedef {{ refused?: string, undetermined?: boolean, code?: string, why?: Reason | string, due?: Due,
 *   trace?: RuleTrace, extension?: { due: Due, when: string | null, citation: string | null } }} CountOutcome
 */
/**
 * R2 (K1504 (1)): a body's observed practice, counted on its own list and labelled as practice: its date (null when
 * undetermined, with why), or its due.
 * @typedef {{ label: string, closures: string, basis: string | null, status: string | null, date: string | null,
 *   why?: string, due?: Due | undefined }} ObservedCount
 */
/**
 * R2, R10: a deadline's count: its `date` (the earliest candidate when uncertain), the day it started from and which
 * event (`start_from`, `start_note`), the due, its candidates, extension, observed practice and trace, and the
 * statement of the calendar it read; or `date` null, with why and its code.
 * @typedef {{ date: string | null, start?: string | undefined, start_from?: string | undefined, start_note?: string,
 *   why?: string, code?: string | null, due?: Due | undefined, candidates?: (string | null)[],
 *   extension?: { due: Due, when: string | null, citation: string | null }, observed?: ObservedCount[],
 *   trace?: CountTrace | undefined, calendar?: CalendarStatement }} CountAnswer
 */
/** What `computeDeadline` takes beside the rule: the reader of the confirmations, and actions' receipts. @typedef {{ factOf?: FactReaderIn | null, receipts?: ReceiptRecord[] | null }} CountOptions */
/**
 * R2, R13: what `traceLine` reads of a count: its trace, start, candidates and calendar.
 * @typedef {{ trace?: RuleTrace | null | undefined, start?: string | null | undefined, candidates?: (string | null)[] | undefined,
 *   calendar?: { readonly status?: string } | null | undefined } | null | undefined} TraceLineIn
 */

/** @param {unknown} v @returns {string | null} */
const textOf = (v) => { try { return v === undefined || v === null ? null : String(v); } catch { return null; } };
/** An object that is not a list. @param {unknown} v @returns {v is Fields} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** Whether a value of a stated kind is an object that is not a list. @param {unknown} v @returns {boolean} */
const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** A value that can hold members: an object or a function. @param {unknown} v @returns {v is Fields} */
const isThing = (v) => !!v && (typeof v === "object" || typeof v === "function");
/** `x && x.message`, of a value caught. @param {unknown} x @returns {unknown} */
const messageOf = (x) => (isThing(x) ? x.message : x ? undefined : x);

/** A closure-list entry (`jurisdictions` R47): it belongs to a named list a rule's `closures` selects, never to the
 *  office calendar (K1519); it is a local fact at its own path, naming its list (`local-facts` R6; N562).
 *  @type {(h: unknown) => boolean} */
export const isListEntry = (h) => isObj(h) && h.list !== undefined && h.list !== null;

/* R10 (jurisdictions R43; K986): the ONE office a count for an action is for, as a list of none or one: its addressee
   when that is a named office (its `role` and `body`), else the venue its kind is filed at when the view's kind carries
   one (`{venue: <kind>}`); none for any other action, whose count reads only the entries for all offices. */
/** @param {FrontMap | null | undefined} fm the action's document's front matter
 *  @param {CivilView | null | undefined} view the jurisdiction view
 *  @returns {CountOffice[]} */
export function actionOffices(fm, view) {
  const cp = fm && typeof fm === "object" ? fm.counterparty : null;
  if (cp && typeof cp === "object" && !Array.isArray(cp) && cp.state === "named" && (cp.kind === undefined || cp.kind === null || cp.kind === "office")
      && typeof cp.role === "string" && cp.role.trim())
    return [{ role: cp.role.trim(), body: typeof cp.body === "string" ? cp.body.trim() : null }];
  const kind = fm && typeof fm === "object" ? fm.action_kind : null;
  const filed = (view && Array.isArray(view.action_kinds) ? view.action_kinds : []).find((k) => k && k.kind === kind && k.venue);
  if (filed)
    return [{ venue: filed.kind }];
  return [];
}
/** @param {OfficeLike} o @returns {string | null} */
const officeKey = (o) => (typeof o === "string" ? `role:${o}` : o && typeof o.venue === "string" ? `venue:${o.venue}`
  : o && "role" in o && typeof o.role === "string" ? `role:${o.role}` : null);

/* The office as `civil-time` names it (its R9): a counterparty's role, or `{venue: <kind>}`; null for none. */
/** @param {CountOffice | undefined} o @returns {Office | null} */
const civilOffice = (o) => (!o ? null : "venue" in o && o.venue ? { venue: o.venue } : "role" in o ? o.role ?? null : null);

/** The local day (`YYYY-MM-DD`) of the instant `ms` in `zone`, through `civil-time.localDay` (its R1); null when the
 *  zone is absent or unknown, never the UTC day.
 *  @param {number} ms milliseconds since the epoch
 *  @param {string | null | undefined} zone an IANA zone name
 *  @returns {string | null} */
export function localDayOf(ms, zone) {
  if (typeof zone !== "string" || !zone || !Number.isFinite(ms)) return null;
  /** @type {string | CivilRefusal | null} */
  let d = null;
  try { d = localDay(stampInstant("second", ms), zone); } catch { d = null; }
  return typeof d === "string" ? d : null;
}

/* R11 (jurisdictions R33, R43, R47): the office-calendar entries a count for `offices` (`actionOffices`: none or one)
   reads for `year`: the year's entry for all offices and those naming the office; a closure-list entry is never one
   (K1519). With `list`, the same for the entries of that named closure list instead (N689), and no office-calendar
   entry. An office covered by neither leaves the year undetermined (`uncovered`), as does a year with no entry. */
/** @param {CivilView | null | undefined} view the jurisdiction view
 *  @param {readonly OfficeIn[] | null | undefined} offices `actionOffices`' answer
 *  @param {number} year
 *  @param {string | null} [list] a named closure list; absent or null: the office calendar
 *  @returns {YearEntries} */
export function yearEntries(view, offices, year, list = null) {
  /** @param {HolidayEntry} h @returns {boolean} */
  const named = (h) => (typeof list === "string" && list ? isListEntry(h) && h.list === list : !isListEntry(h));
  const hs = (view && Array.isArray(view.holidays) ? view.holidays : []).filter((h) => h && named(h) && Number(h.year) === year);
  const keys = new Set((offices || []).map(officeKey).filter(Boolean));
  const all = hs.filter((h) => !Array.isArray(h.offices));
  const theirs = hs.filter((h) => Array.isArray(h.offices) && h.offices.some((o) => keys.has(officeKey(o))));
  const uncovered = all.length ? [] : (offices || [])
    .filter((o) => !theirs.some((h) => (h.offices || []).some((x) => officeKey(x) === officeKey(o))));
  return { entries: [...all, ...theirs], uncovered };
}
/* R10, R11, R12: the `local-facts` fact of one holiday entry (a closure-list entry's naming its `list`, local-facts R6),
   and those of the offices' `hours` the view holds. */
/** @type {(h: HolidayRead) => HolidayFact} */
export const holidayFact = (h) => {
  /** @type {HolidayFact} */
  const fact = { profile: h.profile ?? null, fact: "holidays", year: Number(h.year) };
  if (Array.isArray(h.offices)) fact.offices = h.offices;
  if (isListEntry(h)) fact.list = h.list;
  return fact;
};
/** @param {View | null | undefined} view the jurisdiction view
 *  @param {readonly OfficeIn[] | null | undefined} offices `actionOffices`' answer
 *  @returns {HoursFact[]} */
export function officeHours(view, offices) {
  /** @type {HoursFact[]} */
  const out = [];
  for (const o of offices || []) {
    if (o.venue) {
      const k = (view && Array.isArray(view.action_kinds) ? view.action_kinds : []).find((x) => x && x.kind === o.venue);
      if (k && k.venue && k.venue.hours) out.push({ profile: k.profile ?? null, fact: "hours", office: { venue: k.kind } });
    } else {
      const c = (view && Array.isArray(view.counterparties) ? view.counterparties : [])
        .find((x) => x && x.role === o.role && (o.body === null || x.body === o.body));
      if (c && c.hours) out.push({ profile: c.profile ?? null, fact: "hours", office: { role: c.role, body: c.body } });
    }
  }
  return out;
}

/* R2, R11: whether a rule's count reads closed days at all: it skips them (a business count, business hours, or an
   extension counted in business days) or rolls past them. */
/** @param {{ readonly count?: unknown, readonly units?: unknown, readonly roll?: unknown, readonly extension?: unknown }} d
 *  a rule, as these tests read it @returns {boolean} */
const readsClosed = (d) => d.count === "business" || d.units === "business_hours" || d.roll === true
  || (isObj(d.extension) && d.extension.count === "business");

/** R11: whether a rule's count reads the office calendar: a count that skips or rolls past closed days (a business
 *  count, business hours, an extension in business days, or a roll) and names no closure list. */
/** @param {unknown} d a rule (`jurisdictions` R26) @returns {boolean} */
export function readsOfficeCalendar(d) {
  if (!isObj(d) || (typeof d.closures === "string" && d.closures)) return false;
  return readsClosed({ count: d.count, units: d.units, roll: d.roll, extension: d.extension });
}

/** R11 (N689; jurisdictions R26, R47): the named closure lists a rule's count reads, each once: its `closures` and its
 *  `observed.closures`, when the count counts on the list or only rolls on it (as `readsOfficeCalendar` asks of the
 *  office calendar); none for a rule that reads no closed day. */
/** @param {unknown} d a rule (`jurisdictions` R26) @returns {string[]} the lists' names */
export function closureListsRead(d) {
  if (!isObj(d) || !readsClosed({ count: d.count, units: d.units, roll: d.roll, extension: d.extension })) return [];
  const names = [d.closures, isObj(d.observed) ? d.observed.closures : null];
  return [...new Set(names.flatMap((n) => (typeof n === "string" && n ? [n] : [])))];
}

/* R10: local-facts' answer for one path (its R2), as the count reads it: its status; the value that governs here
   (`governs.value`: the latest correction's, else the profile's) and whether it is a correction, which civil-time counts
   on whatever the status (N603, its R16); for a
   correction its member and date (the correcting act is the latest while the status is `corrected`) and its `says`; for
   a lapsed confirmation the date it was made; for a dispute who disputed it and when. A refusal, or a status local-facts
   does not give (its R7's `LOCAL_FACT_STATUSES`), is `absent` with why. */
/** @param {string} path @param {StatusResult | null | undefined} r @returns {FactAnswer} */
function factAnswer(path, r) {
  if (!r || typeof r !== "object" || r.ok === false) {
    const why = r && typeof r === "object" ? textOf(r.reason || r.code) : null;
    return { path, status: "absent", why: why ? word("action-clocks.why.local_facts_refused", { why: String(why) }) : word("action-clocks.why.local_facts_answer") };
  }
  if (typeof r.status !== "string" || !LOCAL_FACT_STATUSES.includes(r.status))
    return { path, status: "absent", why: word("action-clocks.why.local_facts_answered", { status: String(textOf(r.status)?.slice(0, 40) ?? "none") }) };
  const g = r.governs && typeof r.governs === "object" ? r.governs : null;
  const last = r.latest && typeof r.latest === "object" ? r.latest : null;
  const lapsed = r.lapsed && typeof r.lapsed === "object" ? r.lapsed : null;
  /** @param {unknown} v @returns {string | null} */
  const day = (v) => (typeof v === "string" ? v.slice(0, 10) : null);
  return { path, status: r.status, why: r.why ?? null,
           value: (g ? g.value : undefined) ?? null, corrected: (g ? g.origin : undefined) === "corrected", says: (g ? g.says : undefined) ?? null,
           by: (last ? last.by : undefined) ?? null, at: day(last ? last.at : undefined), last_at: day(lapsed ? lapsed.at : undefined) };
}

/** R12 (K998, N474; for `filings` R30): the `factOf` `computeDeadline` takes, over local-facts' `factStatus` (its R2)
 *  for `viewer`, and the one reader R10's own count uses. Given a holiday entry, it reads the entry's path (`factPath`,
 *  local-facts R6: a named closure list's entry at its own path, `list=<name>`, never the office calendar's for the same
 *  year and offices; N562) and answers as R10's count reads it (`factAnswer`). An entry naming no local fact, a read
 *  that throws or is refused, or an answer local-facts cannot give is `absent` with why. Null when `localFacts` has no
 *  `factStatus`: the count then states its calendar `not_read`. Writes nothing; neither it nor the reader it answers
 *  ever throws. */
/** @param {FactStatusHost | null | undefined} localFacts the host that holds local-facts' `factStatus`
 *  @param {unknown} viewer the member the confirmations are read for, handed on as given
 *  @returns {FactReader | null} */
export function factReader(localFacts, viewer) {
  /** @type {FactStatusFn | null | undefined} */
  let read = null;
  try { read = localFacts && (typeof localFacts === "object" || typeof localFacts === "function") ? localFacts.factStatus : null; }
  catch { read = null; }
  if (typeof read !== "function") return null;
  return (h) => {
    /** @type {string | null} */
    let path = null;
    try { path = factPath(holidayFact(/** @type {HolidayRead} a holiday entry, or any value: a throw is caught here */ (h))); } catch { path = null; }
    if (typeof path !== "string") return { path: null, status: "absent", why: word("action-clocks.why.holiday_entry_names") };
    /** @type {StatusResult | undefined} */
    let r;
    try { r = read.call(localFacts, { path, viewer }); }
    catch (e) {
      /** @type {string | null} */
      let m = null;
      try { m = isThing(e) && typeof e.message === "string" ? e.message.slice(0, 200) : null; } catch { m = null; }
      return { path, status: "absent", why: word("action-clocks.why.local_facts_read", { m: String(m ? `: ${m}` : "") }) };
    }
    try { return factAnswer(path, r); }
    catch { return { path, status: "absent", why: word("action-clocks.why.local_facts_answered_shape") }; }
  };
}

/* R10, R12: what a count states of the calendar it read: each entry read, once, with its path and status, and the
   whole `confirmed` when every entry is, `corrected` (naming each correction's member and date) when one is and none is
   unconfirmed, `unconfirmed` ("counted on an unconfirmed calendar (<source>, <date>)", the entry's basis and the lapsed
   confirmation's date) when any is. A named closure list's entry (jurisdictions R47) is stated by its own status, apart
   from the office calendar's, its words naming the list and year (N562). A correction a later confirmation confirmed is
   counted on (civil-time R16, N603) and reads `confirmed`, as R10 states it. Without a reader of the confirmations (a
   pure caller), `not_read`. */
/** @param {CalendarCall[]} calls @param {boolean} readable @returns {CalendarStatement} */
function calendarStated(calls, readable) {
  const years = calls.map(({ h, f }) => {
    /** @type {CalendarYear} */
    const y = { year: Number(h.year), list: isListEntry(h) ? h.list : null,
      offices: Array.isArray(h.offices) ? h.offices : null, path: f.path ?? null, status: f.status, basis: h.basis ?? null };
    if (f.status === "corrected") { y.corrected_by = f.by ?? null; y.corrected_at = f.at ?? null; }
    return y;
  });
  if (!readable) return { status: "not_read", years, says: [word("action-clocks.says.whether_group_confirmed")] };
  /** @type {string[]} */
  const says = [];
  for (const { h, f } of calls) {
    const which = isListEntry(h) ? localize("action-clocks.count.the_closure_list_list_year", ": the closure list '{list}', {year}", { list: String(h.list), year: String(h.year) }) : "";
    if (f.status === "unconfirmed")
      says.push(word("action-clocks.counted_unconfirmed_calendar", { basis: String(f.basis ?? word("action-clocks.source_stated")), last_at: String(f.last_at ?? word("action-clocks.confirmed")), which: String(which) }));
    else if (f.status === "corrected") says.push(word("action-clocks.counted_calendar", { says: String(f.says ?? word("action-clocks.corrected_locally", { by: String(f.by), at: String(f.at) })), which: String(which) }));
  }
  const st = calls.map((c) => c.f.status);
  const status = st.some((s) => s === "unconfirmed") ? "unconfirmed" : st.some((s) => s === "corrected") ? "corrected" : "confirmed";
  return { status, years, says };
}

/* The reader civil-time is handed (its R16 `factOf`): every holiday entry, a closure list's among them, through the
   caller's `factOf` (absent when it throws or answers nothing), or `not_read` with none; civil-time counts on the
   correction an answer says governs (N603). Each entry is asked once per count, its answer kept in `cache` (the rule's
   count, its extension and its observed practice read the same entries), and every read is kept, in order, for the
   statement. */
/* Unstated (ARCH, 7 Dec 2026, "a conversion leaves unstated what a provider cannot yet take"): the answers' kind
   (`FactAnswer`: a null why or says, a JsonValue value, as a caller's reader hands them and civil-time records them)
   is wider than civil-time's stated `CalendarFact`; it waits on civil-time stating what its `factOf` takes. */
/** @param {FactReaderIn | null} factOf */
function recorder(factOf, cache) {
  /** @type {CalendarCall[]} */
  const calls = [];
  const readable = typeof factOf === "function";
  /** @param {HolidayRead} h */
  const read = (h) => {
    let f = cache.get(h);
    if (!f) {
      f = readable && factOf ? askOnce(factOf, h) : { path: null, status: "not_read" };
      f = { ...f, basis: h && h.basis !== undefined ? h.basis : f.basis };
      cache.set(h, f);
    }
    calls.push({ h, f });
    return f;
  };
  return { calls, read, readable };
}
/** @param {FactReaderIn} factOf @param {HolidayRead} h @returns {FactAnswer} */
function askOnce(factOf, h) {
  /** @type {FactAnswer | null | undefined} */
  let f;
  try { f = factOf(h); } catch (e) { f = { status: "absent", why: word("action-clocks.why.reader_failed", { entry: String(isThing(e) && e.message ? `: ${String(e.message).slice(0, 200)}` : "") }) }; }
  return f && typeof f === "object" ? f : { status: "absent", why: word("action-clocks.why.reader_gave_answer") };
}

/* R2 (T45; N882; actions R80): the day a rule's count starts from, and which event it is. `received` is the
   counterparty's receipt of the group's request: the latest receipt `actions` records on the group's first `sent` entry
   when one is held, else that entry itself, saying so; `filed` is the first `sent` entry; `served` is the latest
   service recorded on any `sent` entry, and with none the count is undetermined. `receipts` are `actions`' records,
   `{ord, kind, at, ...}`, as its read answers them (null when none can be read). */
/** @param {unknown} v @returns {boolean} */
const isDayLike = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);
/** @param {string} starts @param {readonly FrontValue[]} ledger @param {ReceiptRecord[] | null | undefined} receipts
 *  @returns {StartFrom} */
function startOf(starts, ledger, receipts) {
  const firstSent = ledger.findIndex((x) => isObj(x) && x.direction === "sent" && isDayLike(x.at));
  const recs = (Array.isArray(receipts) ? receipts : []).filter((x) => isPlain(x) && isDayLike(x.at) && Number.isInteger(Number(x.ord))
    && isSent(ledger[Number(x.ord)]));
  /* actions R80 (K2845): its read answers them oldest first, so the latest is last. */
  /** @param {ReceiptRecord[]} list @returns {ReceiptRecord | null | undefined} */
  const latest = (list) => (list.length ? list[list.length - 1] : null);
  if (starts === "served") {
    const s = latest(recs.filter((x) => x.kind === "service"));
    if (s) return { day: s.at.slice(0, 10), from: "service" };
    return { why: word("action-clocks.why.service_group_papers") };
  }
  if (firstSent === -1) return { why: starts === "received"
    ? word("action-clocks.why.action_ledger_holds")
    : word("action-clocks.why.action_ledger_holds_sent") };
  if (starts === "received") {
    const r = latest(recs.filter((x) => x.kind === "receipt" && Number(x.ord) === firstSent));
    if (r) return { day: r.at.slice(0, 10), from: "receipt" };
    return { day: sentDay(ledger[firstSent]), from: "sent", note: word("action-clocks.note.receipt_recorded_counted") };
  }
  return { day: sentDay(ledger[firstSent]), from: "sent" };
}
/** Whether a ledger entry is a `sent` entry. @param {FrontValue | undefined} x @returns {boolean} */
const isSent = (x) => isObj(x) && x.direction === "sent";
/** The day of a ledger entry `startOf` found to be a `sent` entry with a day. @param {FrontValue | undefined} x @returns {string} */
const sentDay = (x) => (isObj(x) && typeof x.at === "string" ? x.at.slice(0, 10) : "");

/** @param {DateTime | undefined} dt @returns {string | null} */
const dayOf = (dt) => (dt && typeof dt.value === "string" ? dt.value.slice(0, 10) : null);
/** @param {Due | undefined} due @returns {string | null} */
const earliestDay = (due) => (due && typeof due === "object" && "candidates" in due && Array.isArray(due.candidates) ? dayOf(due.candidates[0]) : dayOf(due && typeof due === "object" && "value" in due ? due : undefined));

/* R2: the words civil-time's undetermined answer gives, the office calendar's named as the profile's holiday calendar. */
/** @param {CountOutcome | null | undefined} r @returns {string} */
function whyOf(r) {
  /* civil-time answers an undetermined reason as `{key, vars}` (K3958): rendered here, where this module builds the
     sentence a member reads, never by `String()`. */
  /** @type {string | null} */
  let w = null;
  try { w = r && r.why ? reasonText(r.why) : null; } catch { w = null; }
  w = w || textOf(r && r.refused) || word("action-clocks.count_undetermined");
  return w.replace(/the office calendar/g, "the profile's holiday calendar");
}

/* What this file reads of civil-time's answer to a count, member by member: each member the answer holds, as reading it
   there gives it (an absent one reads undefined either way); null for no answer. */
/** @param {RuleDue | RuleUndetermined | CivilRefusal | null | undefined} x civil-time's answer (`evaluateRule`)
 *  @returns {CountOutcome | null} */
function outcomeOf(x) {
  if (!x) return null;
  /** @type {CountOutcome} */
  const o = {};
  if ("refused" in x) o.refused = x.refused;
  if ("undetermined" in x) o.undetermined = x.undetermined;
  if ("code" in x) o.code = x.code;
  if ("why" in x) o.why = x.why;
  if ("due" in x) o.due = x.due;
  if ("trace" in x && x.trace !== undefined) o.trace = x.trace;
  if ("extension" in x && x.extension !== undefined) o.extension = x.extension;
  return o;
}

/* R2 (T45): the head of a count's answer once its start is known: its date, its start, and which event the count
   started from (`start_from`, and `start_note` when there is one), in that order. */
/** @param {string | null} date @param {string} start @param {StartFrom} from @returns {CountAnswer} */
function answerFrom(date, start, from) {
  /** @type {CountAnswer} */
  const a = { date, start, start_from: from.from };
  if (from.note) a.start_note = from.note;
  return a;
}

/**
 * R2, R10 (C-1, C-2, C-4; K1444, K1445, K1519): a deadline's date from its profile rule `d` (`jurisdictions` R26),
 * counted by `civil-time.evaluateRule` from the event the rule names (`startOf`): `received` (the counterparty's receipt
 * of the group's request) from the receipt `actions` records (`receipts`, its R80) when one is held, else from the
 * group's own first `sent` entry, saying so, and never from a `received` entry; `filed` from that `sent` entry; `served`
 * from the recorded service, undetermined with none (T45); any other start is not an event of the action, so the answer
 * is undetermined. `start_from` (and `start_note`) say which, in the answer and its trace. The
 * office whose calendar governs is the action's one office (`actionOffices`). A rule whose basis is `UNMEASURED` is no
 * basis (K1445). `factOf` reads each holiday entry's confirmation (`factReader`), a named closure list's at its own path
 * (R12, N562). Answers `{date, start, due, candidates?, extension?, observed?, trace, calendar?}` (`date` the earliest
 * candidate when the date is uncertain, K1444 (i)) or `{date: null, start?, why, code?, calendar?}`; `calendar` is the
 * statement of what the count read (R10), present when the rule reads a calendar. Nothing is written; never throws.
 * @param {Rule | null | undefined} d the profile rule (`jurisdictions` R26)
 * @param {FrontMap | null | undefined} fm the action's document's front matter, its ledger `correspondence` among it
 * @param {CivilView | null | undefined} view the jurisdiction view
 * @param {CountOptions} [options]
 * @returns {CountAnswer}
 */
export function computeDeadline(d, fm, view, { factOf = null, receipts = null } = {}) {
  try {
    /** @type {Rule} */
    const rule = d && typeof d === "object" ? d : {};
    const ledger = fm && Array.isArray(fm.correspondence) ? fm.correspondence : [];
    if (rule.starts !== "received" && rule.starts !== "filed" && rule.starts !== "served")
      return { date: null, why: word("action-clocks.why.rule_starts_event", { starts: String(textOf(rule.starts)) }) };
    const from = startOf(rule.starts, ledger, receipts);
    if (from.why) return { date: null, why: from.why };
    const start = from.day;
    if (typeof start !== "string" || !isCalendarDate(start)) return { date: null, start, why: word("action-clocks.why.date_calendar_day", { from: String(from.from === "sent" ? localize("action-clocks.count.sent_entry", "sent entry") : localize("action-clocks.count.recorded_kind", "recorded {kind}", { kind: String(from.from) })), start: String(start) }) };
    /* R2 (T45): which event the count started from, said in the answer and its trace. */
    const said = { start_from: from.from, ...(from.note ? { start_note: from.note } : {}) };
    if (rule.basis === "UNMEASURED") {
      const a = answerFrom(null, start, from);
      a.code = "UNMEASURED";
      a.why = localize("action-clocks.index.the_rule_is_not_held", "the rule is not held with a primary source: UNMEASURED is not a basis");
      return a;
    }
    const v = view && typeof view === "object" ? view : {};
    const office = civilOffice(actionOffices(fm, v)[0]);
    const zone = actionZone(fm, v) || "UTC";
    const anchor = { value: start, precision: "day", zone };
    const reads = readsClosed(rule);
    /** @type {Rule} */
    const base = { ...rule };
    base.observed = undefined;
    const cache = new Map(/** @type {Array<[HolidayRead, FactAnswer]>} */ ([]));
    const rec = recorder(factOf, cache);
    /** @type {CountOutcome | null} */
    let r;
    try { r = outcomeOf(evaluateRule({ rule: base, anchor, view: v, office, factOf: rec.read })); }
    catch (x) { r = { undetermined: true, code: "RULE_INVALID", why: word("action-clocks.why.rule_cannot_counted", { item: String(textOf(messageOf(x)) || word("action-clocks.why.malformed_rule")) }) }; }
    const calendar = reads || rec.calls.length ? calendarStated(rec.calls, rec.readable) : null;
    if (!r || r.refused || r.undetermined) {
      /* R10: a disputed year names who disputed it and when, as local-facts answered them. */
      const disputed = r && r.code === "FACT_DISPUTED" ? rec.calls.find((c) => c.f.status === "disputed") : null;
      const by = disputed ? `${disputed.f.by ? localize("action-clocks.count.by_who", " by {who}", { who: String(disputed.f.by) }) : ""}${disputed.f.at ? `, ${disputed.f.at}` : ""}` : "";
      const a = answerFrom(null, start, from);
      a.why = `${whyOf(r)}${by}`;
      a.code = (r && (r.code || r.refused)) || null;
      if (calendar) a.calendar = calendar;
      return a;
    }
    const due = r.due;
    const out = answerFrom(earliestDay(due), start, from);
    out.due = due;
    if (due && typeof due === "object" && "candidates" in due && Array.isArray(due.candidates)) out.candidates = due.candidates.map(dayOf);
    if (r.extension) out.extension = r.extension;
    out.trace = isPlain(r.trace) ? { ...r.trace, ...said } : r.trace;
    if (calendar) out.calendar = calendar;
    if (!out.date) {
      /** @type {CountAnswer} */
      const none = { date: null, start, why: word("action-clocks.why.count_answered_day") };
      if (calendar) none.calendar = calendar;
      return none;
    }
    /* R2 (K1504 (1); civil-time R10): a body's observed practice, counted on its own list and labelled as practice,
       answered beside the rule's date and never as it. */
    const observed = rule.observed;
    if (observed && isPlain(observed) && typeof observed.closures === "string") {
      /** @type {Rule} */
      const practice = { ...base };
      practice.closures = observed.closures;
      /** @type {CountOutcome | null} */
      let o;
      try { o = outcomeOf(evaluateRule({ rule: practice, anchor, view: v, office, factOf: recorder(factOf, cache).read })); }
      catch { o = { undetermined: true, why: word("action-clocks.why.practice_calendar_cannot") }; }
      /** @type {ObservedCount} */
      const seen = { label: localize("action-clocks.count.observed_practice", "observed practice"), closures: observed.closures, basis: observed.basis ?? null,
        status: observed.status ?? null, date: null };
      if (!o || o.refused || o.undetermined) seen.why = whyOf(o);
      else { seen.date = earliestDay(o.due); seen.due = o.due; }
      out.observed = [seen];
    }
    return out;
  } catch (x) {
    return { date: null, why: word("action-clocks.why.count_failed", { item: String(textOf(messageOf(x)) || localize("action-clocks.count.unknown", "unknown")) }) };
  }
}

/** R2, R13: a one-line account of a count's trace, for the clock entry a member adopts (the grammar holds scalars
 *  only; the whole trace stays with the proposal).
 *  @param {TraceLineIn} c a count (`computeDeadline`'s answer), or a held proposal's trace and start
 *  @returns {string} */
export function traceLine(c) {
  if (!c || typeof c !== "object") return "";
  /** @type {RuleTrace} */
  const t = c.trace && typeof c.trace === "object" ? c.trace : {};
  /** @type {string[]} */
  const parts = [];
  const unit = t.units === "days" ? localize("action-clocks.count.count_day_plural", "{count} day{plural}", { count: String(t.count || ""), plural: t.amount === 1 ? "" : "s" }).trim() : String(t.units || "").replace(/_/g, " ");
  if (t.amount !== undefined) {
    /** @type {WordVars} */
    const vars = { amount: String(t.amount), unit: String(unit), anchor: String(t.anchor_day ?? c.start ?? localize("action-clocks.count.the_start", "the start")) };
    parts.push(t.direction === "backward" ? localize("action-clocks.count.amount_unit_before_anchor", "{amount} {unit} before {anchor}", vars)
                                          : localize("action-clocks.count.amount_unit_after_anchor", "{amount} {unit} after {anchor}", vars));
  }
  if (t.closures) parts.push(word("action-clocks.counted_closure_list", { closures: String(t.closures) }));
  if (Array.isArray(t.skipped) && t.skipped.length) parts.push(word("action-clocks.closed_day_skipped", { skipped: String(t.skipped.length), plural: t.skipped.length === 1 ? "" : "s" }));
  const firstRoll = Array.isArray(t.roll) ? t.roll[0] : undefined;
  const lastRoll = Array.isArray(t.roll) ? t.roll[t.roll.length - 1] : undefined;
  if (firstRoll && lastRoll) parts.push(word("action-clocks.rolled", { roll: String(firstRoll.from), roll_2: String(lastRoll.to) }));
  if (t.receipt) parts.push(localize("action-clocks.count.received_to_rule", "received {to} ({rule})", { to: String(t.receipt.to), rule: String(t.receipt.rule) }));
  if (Array.isArray(c.candidates)) parts.push(word("action-clocks.uncertain_between_earliest", { candidates: String(c.candidates.join(localize("action-clocks.count.and_between_candidates", " and "))) }));
  if (c.calendar && c.calendar.status) parts.push(localize("action-clocks.count.calendar_status", "calendar {status}", { status: String(c.calendar.status) }));
  return parts.join("; ").replace(/[\r\n]+/g, " ").replace(/["\\]/g, "'").slice(0, 400);
}
