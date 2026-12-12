/* local-facts — members' confirmation of the profile's local calendar and offices on this instance (requirements:
 * `build/requirements/local-facts.md`; design `build/plan/draft-filing-templates.md` §2, as §5 amends it; K921, K924,
 * K925, K927). A profile's holidays, office hours and time zone (`jurisdictions` R33, R41–R44) are researched facts:
 * this module records each member's `confirm`, `correct` or `dispute` of one (R1), answers each fact's status and the
 * value that governs here (R2), lapses a confirmation at its horizon (R3) and lists the facts that are due (R4).
 * A member confirms; a machine never does (R5): an assistant's re-check reaches a member as a run's output and enters
 * here only by the member's own act, whose `how` may name it. No machine proposal is stored (K927).
 *
 * In layer 5 since T33 (K1438), directly after `lines`, it reads no action (P4): which facts a live deadline reads is
 * `action-clocks.calendarFactsRead`'s answer, which its caller passes to `factsDue({paths})` (`queue-producers` R21).
 *
 * Every day here is a local day of the fact's profile's time zone (`civil-time.localDay`, R3; K1444 (iii)), never the
 * UTC day; a profile with no time zone answers a horizon undetermined, saying so. `governingPath` (R6) follows an
 * office's `part_of` lines upward through `lines.structureAt` to the nearest entity whose fact the profile holds, with
 * the profile's `offices` grouping as the fallback (ladders §5.4's bridge).
 *
 * No place is named here (R8): every fact is read from the active profiles (record-core's `jurisdiction_profiles`,
 * `jurisdictions.combine`), and one they do not hold reads `absent`.
 *
 * REACHED as `localFactsOf(host, deps)` (K61): one instance per host, created on the first call with `deps`. At
 * creation it creates its tables and declares them with their classes (R5, R9, R14). The group's own jurisdiction rules
 * (R10–R14, T45) are `rules.mjs`' `GroupRules`, reached through this class. `deps`:
 *   record, membership   the modules it uses, through their factories on the same host unless a test passes its own.
 *   combine, get, validate   `jurisdictions`' services (default); a test passes its own for profiles it wrote.
 *   lines        an object with `structureAt` (lines R10); absent, `linesOf(host)` (K1563 (1)), reached on the first
 *                `governingPath` that needs it. When neither answers, `governingPath` answers the fallback, saying
 *                `lines` is not reachable here.
 *   officeOf     `(entityId, profile)` → the profile office `{role, body}` or `{venue}` an entity stands for (ladders
 *                §5.4's bridge: each profile office is seeded as an entity at setup), or null; absent, no entity maps.
 *   content, provenance   (T45, R10) a group rule's primary source: `content`'s `contentContextFor` (with its pure
 *                `checkContentExtent`) and `provenance`'s `homeOf`; absent, `contentOf(host)` and `provenanceOf(host)`,
 *                reached on the first draft that needs them. When neither answers, every source reads not held.
 *   now          the module's clock, an ISO instant (default: the wall clock). */

import { isMachineIdentity } from "../record-grammar/actors.mjs";
import { canonicalJson } from "../record-grammar/json.mjs";
import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate } from "../membership/index.mjs";
import { combine as combineProfiles, get as getProfile, validate as validateProfile } from "../../../jurisdictions/index.mjs";
import { localDay } from "../civil-time/index.mjs";
import { BOUNDS } from "../connection-grammar/index.mjs";
import { linesOf, reasonText } from "../lines/index.mjs";
import { contentOf, checkContentExtent } from "../content/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { LOCAL_FACTS_CHECKS, refusal } from "./checks.mjs";
import { GroupRules } from "./rules.mjs";
import { LOCAL_FACTS_TABLE_CLASSES, migrateLocalFacts } from "./schema.mjs";
import { factPath, parseFactPath, officesToken, TEAM_ZONE_PATH } from "./paths.mjs";
import { word, localize } from "../setup-words/index.mjs";

export { LOCAL_FACTS_CHECKS, LOCAL_FACTS_WORDS } from "./checks.mjs";
export { LOCAL_FACTS_SCHEMA, LOCAL_FACTS_TABLES, LOCAL_FACTS_TABLE_CLASSES } from "./schema.mjs";
export { LOCAL_FACT_KINDS, factPath, parseFactPath, TEAM_ZONE_PATH } from "./paths.mjs";
export { RULE_SECTIONS, RULE_STATES, RULE_REASON_MAX, RULE_STATEMENT_MAX, GROUP_PROFILE, RULE_FIELDS, EFFECTIVE_FROM } from "./rules.mjs";

/** @import { SqlHandle, Row, RecordCore, RecordStorage, RecordContext, JsonValue } from "../record-core/index.mjs" */
/** @import { Membership, StoreContext, RecordServices } from "../membership/index.mjs" */
/** @import { Combination, View, Profile, Validation, ValidationError, Counterparty, Venue, ActionKind, HolidayYear, HolidayDay, HoursSpan, TimeZone, Hours, Giver } from "../../../jurisdictions/types.mjs" */
/** @import { FactParts, Office } from "./paths.mjs" */
/** @import { ProvenanceHost } from "../provenance/index.mjs" */
/** @import { ContentHost } from "../content/index.mjs" */
/** @import { DoState as LinesHost } from "../lines/index.mjs" */
/** @import { Refusal } from "./checks.mjs" */
/** @import { GroupRuleRow, FieldRow } from "./rules.mjs" */

/** A value whose members this module reads one by one, each as any value. @typedef {{ readonly [key: string]: unknown }} Fields */
/** A list whose entries this module reads one by one, each as any value. @typedef {readonly unknown[]} Items */
/** The host this module reaches `provenance`, `content` and `lines` over when a dependency is not handed in (K61): a
 *  Durable Object's state, whose `storage` `provenanceOf`, `contentOf` and `linesOf` each read, as each states it.
 *  @typedef {ProvenanceHost & ContentHost & LinesHost} Host */
/** @typedef {(ids: unknown) => Combination} CombineFn */
/** @typedef {(profile: unknown) => Validation} ValidateFn */
/** A fact a profile holds, as read out (R2): the governing value, its status and its basis. @typedef {{ value: JsonValue, status: JsonValue, basis: JsonValue }} FactRead */
/** A fact's `profile`/`bases` tags (jurisdictions R13, R14), held by every fact entry. @typedef {{ profile?: string, bases?: Giver[] }} Tagged */
/** `lines` R10 as this module reaches it (not yet in lines' interface): `structureAt` for `governingPath`. @typedef {{ structureAt: (arg: { entity: string, at: string, kinds: string[], viewer: unknown }) => unknown }} LinesService */
/** `content` as this module reaches it (T45, R10): `contentContextFor` over a capture's extent. @typedef {{ contentContextFor: (sha: string) => unknown }} ContentService */
/** `provenance` as this module reaches it (T45, R10): `homeOf` a capture's home bundle. @typedef {{ homeOf: (sha: string) => unknown }} ProvenanceService */
/** The bridge from an entity to its profile office (ladders §5.4): a counterparty's role and body, or a venue's kind. @typedef {(entity: string, profile: string) => (Office | null)} OfficeOfFn */
/** `LocalFacts`' dependencies (K61). @typedef {{ storage: RecordStorage, record: RecordCore, membership?: Membership | null, combine?: CombineFn, get?: (id: string) => Profile | null, validate?: ValidateFn, lines?: LinesService | null, officeOf?: OfficeOfFn | null, content?: ContentService | null, provenance?: ProvenanceService | null, now?: (() => string) | null, host?: Host | null }} LocalFactsDeps */
/** One recorded act of `local_fact_acts` (R1, R5), this module's own channel. @typedef {{ act: string, by: string, at: string, how: string, value: JsonValue, source?: JsonValue }} Act */
/** The active profiles: each held by id, and their combined view. @typedef {{ held: Map<string, Profile>, view: View | null }} Active */
/** One path against the active profiles. @typedef {{ named: false, parts?: FactParts } | { named: true, parts: FactParts, p: Profile | null, held: FactRead | null, inView: FactRead | null }} Resolved */
/** A said act, as a status shows it (R2). @typedef {{ act: string, by: string, at: string, how: string }} Said */
/** A fact's status (R2, R3), serialized for the screen. @typedef {{
 *   path: string, fact: FactParts, latest: Said | null, acts: number, status: string, due: boolean | null, why: string,
 *   profile?: { value: JsonValue, status: JsonValue, basis: JsonValue } | null,
 *   governs?: { value: JsonValue, origin: string, source?: JsonValue | null, says?: string } | null,
 *   due_from?: string, lapses_on?: string, horizon?: { undetermined: boolean, why: string }, lapsed?: Said | null
 * }} StatusAnswer */
/** A profile fact's value, as a status reads it. @typedef {{ value: JsonValue, status: JsonValue, basis: JsonValue }} ProfileRead */
/** The value that governs here (R2). @typedef {{ value: JsonValue, origin: string, source?: JsonValue | null, says?: string }} Governs */
/** factConfirm's answer (R1): the recorded act, or a refusal. @typedef {{ ok: boolean, path?: string | null, act?: string, at?: string, reason?: string, code?: string, check?: string, translation?: string, detail?: string, acts?: string[], max?: number, errors?: ValidationError[] }} ConfirmAnswer */
/** factStatus's answer (R2): one fact's status, the list, or a refusal. @typedef {{ ok: boolean, path?: string, fact?: FactParts, latest?: Said | null, acts?: number, status?: string, due?: boolean | null, why?: string, profile?: ProfileRead | null, governs?: Governs | null, due_from?: string, lapses_on?: string, horizon?: { undetermined: boolean, why: string }, lapsed?: Said | null, facts?: StatusAnswer[], count?: number, note?: string, reason?: string, code?: string, check?: string, translation?: string, detail?: string }} StatusResult */
/** One due fact (R4). @typedef {{ path?: string, fact?: FactParts, status?: string, due?: boolean | null, why?: string, latest?: Said | null, lapsed?: Said | null, due_from?: string, lapses_on?: string, horizon?: { undetermined: boolean, why: string } }} DueItem */
/** factsDue's answer (R4). @typedef {{ ok: boolean, due?: DueItem[], unknown?: (string | null)[], absent?: unknown[], reason?: string, code?: string, check?: string, translation?: string, detail?: string, path?: string | null }} DueAnswer */
/** governingPath's answer (R6). @typedef {{ ok: boolean, path?: string | null, via?: string, lines?: object[], why?: string, reason?: string, code?: string, check?: string, translation?: string, detail?: string }} GovAnswer */
/** The rule methods' answer (R10–R18). @typedef {{ ok: boolean, rule?: string, state?: string, at?: string, tier?: number | null, with_statement?: boolean, already?: boolean, rules?: GroupRuleRow[], count?: number, why?: string, section?: string | null, sections?: string[], fields?: FieldRow[], offer?: { section: string, entry: JsonValue, source: JsonValue, confirmed: { at: string, with_statement: boolean } }, bytes?: string | undefined, digest?: string, note?: string, reason?: string, code?: string, check?: string, translation?: string, detail?: string, errors?: ValidationError[], held?: object, max?: number, source_code?: string }} RuleAnswer */
/** governingView's answer (R12). @typedef {{ ok: boolean, view?: View, conflicts?: JsonValue[], errors?: object[] }} ViewAnswer */

/** R7: a member's three acts on a fact. */
export const LOCAL_FACT_ACTS = Object.freeze(["confirm", "correct", "dispute"]);
/** R7: a fact's five statuses (R2). */
export const LOCAL_FACT_STATUSES = Object.freeze(["confirmed", "unconfirmed", "corrected", "disputed", "absent"]);
/** R3, R7: the horizons, per profile fact (K921 Q7). A holiday year's confirmation lasts until that year ends, and a
 *  year is due from 1 November of the year before; an office's hours, and the time zone, lapse 183 days after their
 *  confirmation. Every day is a local day of the fact's profile's time zone (`civil-time.localDay`), never the UTC
 *  day: a year ends, 1 November falls and the 183rd day lapses at that zone's local midnight. */
export const LOCAL_FACT_HORIZONS = Object.freeze({
  holidays: Object.freeze({ lasts: "until_year_end", due_from: Object.freeze({ month: 11, day: 1, years_before: 1 }) }),
  hours: Object.freeze({ lapse_days: 183 }),
  time_zone: Object.freeze({ lapse_days: 183 }),
});
/** R1: `how` and a correction's `source`, in characters. */
export const HOW_MAX = 500, SOURCE_MAX = 500;

/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" ? v.trim() : "");
/** @param {unknown} v @returns {v is Fields} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} x @returns {x is Items} */
const isList = (x) => Array.isArray(x);
/* A deep copy of this module's own JSON value (R2: its own channel). */
/** @template T @param {T} v @returns {T} */
const clone = (v) => /** @type {T} */ (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
/* JSON.parse reads a column of this module's own tables (R2), so what it parses is this module's own JSON. */
/** @param {unknown} s @returns {JsonValue} */
const safeJson = (s) => { try { return s == null ? null : /** @type {JsonValue} */ (JSON.parse(String(s))); } catch { return null; } };
/* Calendar arithmetic on a local day's own label (`YYYY-MM-DD`): the day n days after it. No instant and no zone is
   involved, so a daylight-saving change cannot move it; the day itself is always `civil-time.localDay`'s (R3). */
/** @param {string} day @param {number} n @returns {string} */
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/* R3: the local day of an instant in a zone, or null when the zone is none or not one `civil-time` knows. */
/** @param {string} instant @param {string | null} zone @returns {string | null} */
const dayIn = (instant, zone) => {
  if (typeof zone !== "string" || !zone) return null;
  try { const d = localDay(instant, zone); return typeof d === "string" ? d : null; } catch { return null; }
};

/* ===================================================================== *
 * Reading a fact out of a profile, or out of the combined view
 * ===================================================================== */

/* Every profile that gives a fact in the combined view (jurisdictions R13, R14); a raw profile gives its own. */
/** @param {Tagged} x @param {string | null} own @returns {(string | undefined)[]} */
const givers = (x, own) => (own ? [own] : [x.profile, ...((x.bases || []).map((b) => b.profile))].filter(Boolean));
/* The closure list a holiday entry belongs to (`jurisdictions` R47): its `list`, or null for the office calendar (R43).
   R6 gives a named list's entry a path of its own (`list=<name>`), so a court's judicial holidays are a fact apart from
   the office calendar's entry for the same year and offices (T34-19). */
/** @param {HolidayYear} h @returns {string | null} */
const listOf = (h) => (typeof h.list === "string" ? h.list : null);
/** @param {HolidayYear} e @param {FactParts} parts @returns {boolean} */
const sameEntry = (e, parts) => Number(e.year) === parts.year && listOf(e) === (parts.list ?? null)
  && officesToken(e.offices) === officesToken(parts.offices);

/** The fact `parts` names in `p` (a held profile, `own` its id, or the combined view, `own` null), as
 *  `{value, status, basis}`, or null. The value is what a correction replaces (R1): the year's `days`, the office's
 *  `{weekly}`, the time zone's name.
 *  @param {Profile | View | null} p @param {FactParts} parts @param {string | null} [own] @returns {FactRead | null} */
function factIn(p, parts, own = null) {
  if (!p) return null;
  /** @param {Tagged} x @returns {boolean} */
  const mine = (x) => givers(x, own).includes(parts.profile);
  if (parts.fact === "time_zone") {
    const z = parts.office ? officeIn(p, parts.office)?.time_zone : p.time_zone;
    return z && mine(z) ? { value: z.value, status: z.status, basis: z.basis } : null;
  }
  if (parts.fact === "holidays") {
    const h = (p.holidays || []).find((e) => sameEntry(e, parts) && mine(e));
    if (!h) return null;
    const days = (h.days || []).map((d) => ({ date: d.date, name: d.name }))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    return { value: days, status: h.status, basis: h.basis };
  }
  if (parts.fact === "hours") {
    /** @param {Hours | undefined} h @returns {FactRead | null} */
    const hoursOf = (h) => (h && mine(h) ? { value: { weekly: clone(h.weekly) }, status: h.status, basis: h.basis } : null);
    const o = officeIn(p, parts.office);
    return o ? hoursOf(o.hours) : null;
  }
  return null;
}

/* The object that holds an office's own facts in `p`: a counterparty `{role, body}` (jurisdictions R24) or a kind's
   `venue` (`{venue: <kind>}`, R25), or null. Its `hours` (R42) and its own `time_zone` (R74) are read from it. */
/** @param {Profile | View | null} p @param {Office | undefined | null} office @returns {Counterparty | Venue | null} */
function officeIn(p, office) {
  if (!p || !office) return null;
  if ("venue" in office) {
    const venue = office.venue;
    const k = (p.action_kinds || []).find((e) => e.kind === venue);
    return k && k.venue ? k.venue : null;
  }
  return (p.counterparties || []).find((e) => e.role === office.role && e.body === office.body) || null;
}

/** Every fact a held profile gives, as its parts (R2, R4 without a path). @param {Profile} p @returns {FactParts[]} */
function factsOf(p) {
  /** @type {FactParts[]} */
  const out = [];
  if (!isObj(p)) return out;
  if (p.time_zone) out.push({ profile: p.id, fact: "time_zone" });
  for (const h of p.holidays || []) {
    const lst = listOf(h);
    out.push({ profile: p.id, fact: "holidays", year: Number(h.year), ...(lst ? { list: lst } : {}),
               ...(h.offices ? { offices: h.offices } : {}) });
  }
  for (const c of p.counterparties || []) {
    if (c.hours) out.push({ profile: p.id, fact: "hours", office: { role: c.role, body: c.body } });
    if (c.time_zone) out.push({ profile: p.id, fact: "time_zone", office: { role: c.role, body: c.body } });
  }
  for (const k of p.action_kinds || []) {
    if (k.venue && k.venue.hours) out.push({ profile: p.id, fact: "hours", office: { venue: k.kind } });
    if (k.venue && k.venue.time_zone) out.push({ profile: p.id, fact: "time_zone", office: { venue: k.kind } });
  }
  return out;
}

/** R1: the held profile with the fact's value replaced by `value`, for `jurisdictions.validate`; null when the value
 *  is not of the fact's form. @param {Profile} p @param {FactParts} parts @param {unknown} value @returns {Profile | null} */
function withValue(p, parts, value) {
  const q = clone(p);
  if (parts.fact === "time_zone") {
    if (typeof value !== "string") return null;
    const tz = parts.office ? officeIn(q, parts.office)?.time_zone : q.time_zone;
    if (!tz) return null;
    tz.value = value;
  } else if (parts.fact === "holidays") {
    if (!isList(value)) return null;
    const h = (q.holidays || []).find((e) => sameEntry(e, parts));
    if (!h) return null;
    h.days = /** @type {HolidayDay[]} */ (clone(value));
  } else {
    if (!isObj(value) || Object.keys(value).join() !== "weekly") return null;
    const o = officeIn(q, parts.office);
    if (!o || !o.hours) return null;
    o.hours.weekly = /** @type {HoursSpan[]} */ (clone(value.weekly));
  }
  return q;
}

/* R21: the profile `jurisdictions.validate` is given to judge a zone the team states: the team's zone is held to the
   one rule a profile's `time_zone` is (R41), so the module keeps no second list of zone names. Null for a non-string. */
/** @param {unknown} value @returns {Profile | null} */
const teamZoneProbe = (value) => (typeof value === "string"
  ? { id: "team", name: "Team", covers: ["Team"], test: true, time_zone: { value, status: "ruled", basis: "TEST" } } : null);

/* ===================================================================== *
 * The module
 * ===================================================================== */

export class LocalFacts {
  /** @type {RecordStorage} */ storage;
  /** @type {SqlHandle} */ sql;
  /** @type {RecordCore} */ record;
  /** @type {Membership | null} */ membership;
  /** @type {CombineFn} */ combine;
  /** @type {(id: string) => Profile | null} */ getProfile;
  /** @type {ValidateFn} */ validate;
  /** @type {LinesService | null} */ lines;
  /** @type {Host | null} */ host;
  /** @type {OfficeOfFn | null} */ officeOf;
  /** @type {ContentService | null} */ content;
  /** @type {ProvenanceService | null} */ provenance;
  /** @type {() => string} */ now;
  /** @type {GroupRules} */ rules;

  /** @param {LocalFactsDeps} deps */
  constructor({ storage, record, membership = null, combine = combineProfiles, get = getProfile,
                validate = validateProfile, lines = null, officeOf = null, content = null, provenance = null,
                now = null, host = null }) {
    this.storage = storage;
    this.sql = /** @type {SqlHandle} */ (storage.sql);
    this.record = record;
    this.membership = membership;
    this.combine = combine;
    this.getProfile = get;
    this.validate = validate;
    this.lines = lines;
    this.host = host;
    this.officeOf = typeof officeOf === "function" ? officeOf : null;
    this.content = content;
    this.provenance = provenance;
    this.now = typeof now === "function" ? now : () => new Date().toISOString();
    migrateLocalFacts(this.sql);   // the tables exist once the instance does, so no caller migrates
    this.rules = new GroupRules({
      sql: this.sql, record, combine: (ids) => this.combine(ids), validate: (p) => this.validate(p),
      profileIds: () => this.record.getSetting("jurisdiction_profiles"),
      sourceRefusal: (src, viewer) => this.#sourceRefusal(src, viewer),
      instant: () => this.#instant(), dayOf: dayIn,
    });
  }

  /* R10 (T45; K2807): why a rule's primary source is not a held capture extent the viewer may see, or null. The
     capture's home (`provenance.homeOf`) judged for sight by membership's one rule over record-core's `bundles` read
     contract (a capture unseen answers as absent); then `content.checkContentExtent` over the capture's context
     (`content.contentContextFor`). No viewer sent is a direct internal call and is not fenced. */
  /** @param {unknown} src @param {unknown} viewer @returns {{ why: string, code?: string | null } | null} */
  #sourceRefusal(src, viewer) {
    const sha = isObj(src) && typeof src.captureSha === "string" ? src.captureSha.trim().toLowerCase() : "";
    if (!/^[0-9a-f]{64}$/.test(sha) || !(isObj(src) && isObj(src.extent)))
      return { why: word("local-facts.why.source_names_capture") };
    if (!this.provenance && this.host) { try { this.provenance = provenanceOf(this.host); } catch { this.provenance = null; } }
    if (!this.content && this.host) { try { this.content = contentOf(this.host); } catch { this.content = null; } }
    const unseen = { why: word("local-facts.why.capture_held_see") };
    let home = null;
    try { home = this.provenance && typeof this.provenance.homeOf === "function" ? this.provenance.homeOf(sha) : null; } catch { home = null; }
    if (!isObj(home) || typeof home.bundleId !== "string") return unseen;
    if (viewer !== undefined && viewer !== null) {
      const gate = viewerPredicate(viewer);
      const seen = gate.scope !== "DENY"
        && this.#rows(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`, home.bundleId, ...gate.args).length > 0;
      if (!seen) return unseen;
    }
    let bad;
    try {
      const ctx = this.content && typeof this.content.contentContextFor === "function" ? this.content.contentContextFor(sha) : null;
      if (!ctx) return { why: word("local-facts.why.capture_content_cannot") };
      bad = checkContentExtent(src.extent, ctx);
    } catch (e) { return { why: word("local-facts.why.extent_checked", { entry: String((e instanceof Error && e.message) || e).slice(0, 200) }) }; }
    if (!bad) return null;
    /* content's extent refusal carries its code, row, translation and detail, and no `reason` (content's `Refusal`) */
    return { why: String((isObj(bad) && (bad.detail || bad.translation)) || word("local-facts.why.extent_capture")).slice(0, 400),
             code: isObj(bad) ? /** @type {string | null} */ (bad.code ?? null) : null };
  }

  /* ===================================================================== *
   * R10–R13 (T45): the group's own jurisdiction rules (`rules.mjs`)
   * ===================================================================== */

  /** R10: a member drafts a jurisdiction rule from its primary source. @param {unknown} a @returns {RuleAnswer} */
  ruleDraft(a = {}) { return this.rules.ruleDraft(a); }
  /** R11: a member other than the drafter confirms it; a professional's statement for Tier 2, 3 or undetermined. @param {unknown} a @returns {RuleAnswer} */
  ruleConfirm(a = {}) { return this.rules.ruleConfirm(isObj(a) ? a : {}, machineRefusal); }
  /** R12: the group's rules, to a viewer naming a member. @param {unknown} a @returns {RuleAnswer} */
  groupRules(a = {}) { return this.rules.groupRules(a); }
  /** R18: the fields an entry of a section carries, and their vocabularies. @param {unknown} a @returns {RuleAnswer} */
  ruleFields(a = {}) { return this.rules.ruleFields(a); }
  /** R12: `combine`'s view of the active profiles with each confirmed, unwithdrawn group rule added. @returns {ViewAnswer} */
  governingView() { return this.rules.governingView(); }
  /** R13: any member withdraws a rule with a reason. @param {unknown} a @returns {RuleAnswer} */
  ruleWithdraw(a = {}) { return this.rules.ruleWithdraw(a); }
  /** R13: a confirmed rule as canonical bytes with their digest, for the shared profile's maintainers. @param {unknown} a @returns {RuleAnswer} */
  ruleOffer(a = {}) { return this.rules.ruleOffer(a); }

  /** @param {string} qs @param {...unknown} a @returns {Row[]} */
  #rows(qs, ...a) { return [...this.sql.exec(qs, ...a)]; }
  /** @returns {string} */
  #instant() { return stampInstant("second", Date.parse(this.now())); }

  /* R3: the zone a profile's days are counted in: its `time_zone` as it governs here (a member's latest correction of
     it, R2, Q6; else the held profile's own), or null when it holds none. */
  /** @param {string} profile @param {Active} active @returns {string | null} */
  #zone(profile, active) {
    const fixed = [...this.#acts(`${profile}/time_zone`)].reverse().find((a) => a.act === "correct");
    if (fixed && typeof fixed.value === "string") return fixed.value;
    const p = active.held.get(profile);
    return p && p.time_zone && typeof p.time_zone.value === "string" ? p.time_zone.value : null;
  }

  /* R21: the zone held by the active profiles when they agree on one (each as it governs here, `#zone`), else null. It is
     the team's zone until the team states its own. */
  /** @param {Active} active @returns {string | null} */
  #profileZone(active) {
    /** @type {Set<string>} */
    const zones = new Set();
    for (const id of active.held.keys()) { const z = this.#zone(id, active); if (z) zones.add(z); }
    return zones.size === 1 ? [...zones][0] ?? null : null;
  }

  /* R21: the team's zone as it governs here: its latest correction (a team zone stated), else the profiles' default. */
  /** @param {Active} active @returns {string | null} */
  #teamZone(active) {
    const fixed = [...this.#acts(TEAM_ZONE_PATH)].reverse().find((a) => a.act === "correct");
    return fixed && typeof fixed.value === "string" ? fixed.value : this.#profileZone(active);
  }

  /* R22: record-core's setting `team_time_zone` holds the team's latest correction, so a module that reads settings alone
     (or sits earlier in the order) takes the team's zone from it. Sets it when it differs from the latest correction;
     the answer is the refusal of `setSetting`, or null. A copy holding a correction and no setting is backfilled by the
     first read or write that comes here (`#active`); a correction writes it in its own transaction (`factConfirm`). */
  /** @returns {{ ok: false } | null} */
  #syncTeamZone() {
    const fixed = [...this.#acts(TEAM_ZONE_PATH)].reverse().find((a) => a.act === "correct");
    if (!fixed || typeof fixed.value !== "string" || this.record.getSetting("team_time_zone") === fixed.value) return null;
    const r = this.record.setSetting("team_time_zone", fixed.value, str(fixed.by) || "local-facts");
    return r && r.ok === false ? r : null;
  }

  /* R3 (T45; jurisdictions R74): the zone an office fact's days are counted in. An office's `hours` and its own
     `time_zone` count on that office's local day when the profile holds its own zone (as it governs here: a member's
     latest correction of it, else the held value); otherwise on the profile's (`#zone`). Every other fact counts on the
     profile's. */
  /** @param {FactParts} parts @param {Active} active @returns {string | null} */
  #zoneOf(parts, active) {
    if (parts.team) return this.#teamZone(active);
    if (parts.office && (parts.fact === "hours" || parts.fact === "time_zone")) {
      const path = factPath({ profile: parts.profile, fact: "time_zone", office: parts.office });
      const fixed = path ? [...this.#acts(path)].reverse().find((a) => a.act === "correct") : null;
      if (fixed && typeof fixed.value === "string") return fixed.value;
      const o = officeIn(active.held.get(parts.profile ?? "") ?? null, parts.office);
      if (o && o.time_zone && typeof o.time_zone.value === "string") return o.time_zone.value;
    }
    return this.#zone(parts.profile ?? "", active);
  }

  /** The module's table, created at construction; kept, idempotent, for the composition root's migration pass. */
  migrate() { migrateLocalFacts(this.sql); }

  /* The active profiles: their ids as held, and the combined view (record-core R26, jurisdictions R12–R16). A profile
     the instance names but cannot resolve, or a list that does not combine, gives no fact. */
  /** @returns {Active} */
  #active() {
    this.#syncTeamZone();
    const ids = this.record.getSetting("jurisdiction_profiles");
    /** @type {Map<string, Profile>} */
    const held = new Map();
    if (isList(ids)) for (const id of ids) {
      if (typeof id !== "string" || held.has(id)) continue;
      const p = this.getProfile(id);
      if (p) held.set(id, p);
    }
    /** @type {View | null} */
    let view = null;
    if (held.size) {
      const c = this.combine([...held.keys()]);
      if (c && c.ok && c.view) view = c.view;
      else held.clear();
    }
    return { held, view };
  }

  /* A viewer that membership refuses sees no fact; no viewer sent is a direct internal call and sees every one. */
  /** @param {unknown} viewer @returns {boolean} */
  static #blind(viewer) { return viewer !== undefined && viewer !== null && viewerPredicate(viewer).scope === "DENY"; }

  /** @param {string} path @returns {Act[]} */
  #acts(path) {
    return this.#rows(`SELECT seq, act, how, value_json, source, by_member, at FROM local_fact_acts WHERE path=? ORDER BY seq`, path)
      .map((r) => ({ act: String(r.act), by: String(r.by_member), at: String(r.at), how: String(r.how), value: safeJson(r.value_json),
                     ...(r.act === "correct" ? { source: r.source == null ? null : String(r.source) } : {}) }));
  }

  /* R2, R3: one named fact's status, from its acts and the view. `held` is the profile's own fact (R1: what may be
     acted on), `inView` the fact as the active profiles combine it (absent when withheld as a conflict). Every day it
     shows or counts is a local day of the fact's profile's zone (R3); with no zone, an act's instant is shown whole
     and the horizon is undetermined, never read on the UTC day. */
  /** @param {string} path @param {FactParts} parts @param {FactRead | null} held @param {FactRead | null} inView @param {Active} active @returns {StatusAnswer} */
  #status(path, parts, held, inView, active) {
    const zone = this.#zoneOf(parts, active);
    /** @param {string} at @returns {string} */
    const when = (at) => dayIn(at, zone) ?? at;
    const acts = this.#acts(path);
    const latest = acts.length ? acts[acts.length - 1] ?? null : null;
    /** @param {Act | null} a */
    const said = (a) => (a ? { act: a.act, by: a.by, at: a.at, how: a.how } : null);
    const base = { path, fact: parts, latest: said(latest), acts: acts.length };
    if (!inView) {
      return { ...base, status: "absent", due: false, profile: null, governs: null,
               why: parts.team ? localize("local-facts.index.the_team_has_not_stated", "the team has not stated its time zone, and no installed place gives one; an administrator sets it")
                   : held ? word("local-facts.why.active_jurisdiction_profiles")
                         : word("local-facts.why.active_jurisdiction_profile") };
    }
    const correction = [...acts].reverse().find((a) => a.act === "correct") || null;
    const profile = { value: clone(inView.value), status: inView.status, basis: inView.basis };
    const governs = correction
      ? { value: clone(correction.value), origin: "corrected", source: correction.source ?? null,
          says: word("action-clocks.corrected_locally", { by: String(correction.by), at: String(when(correction.at)) }) }
      : { value: clone(inView.value), origin: "profile" };
    const horizon = this.#horizon(parts, latest, zone);
    const out = { ...base, profile, governs, ...horizon.dates, ...(horizon.undetermined ? { horizon: horizon.undetermined } : {}) };
    if (!latest) return { ...out, status: "unconfirmed", due: horizon.due, why: word("local-facts.why.member_confirmed", { due_why: String(horizon.dueWhy) }) };
    if (latest.act === "dispute") return { ...out, status: "disputed", due: true, why: localize("local-facts.index.disputed_by_by_when", "disputed by {by}, {when}", { by: String(latest.by), when: String(when(latest.at)) }) };
    if (latest.act === "correct") return { ...out, status: "corrected", due: false, why: governs.says ?? "" };
    /* a confirm: it confirms the value that governed when it was made, until its horizon (R3) */
    if (canonicalJson(latest.value) !== canonicalJson(governs.value))
      return { ...out, status: "unconfirmed", due: horizon.due, lapsed: said(latest),
               why: word("local-facts.why.value_confirmed_changed", { by: String(latest.by), at: String(when(latest.at)), due_why: String(horizon.dueWhy) }) };
    if (horizon.undetermined)
      return { ...out, status: "unconfirmed", due: horizon.due, lapsed: said(latest),
               why: word("local-facts.why.confirmation_cannot_shown", { by: String(latest.by), at: String(latest.at), why: String(horizon.undetermined.why) }) };
    if (horizon.lapsed)
      return { ...out, status: "unconfirmed", due: horizon.due, lapsed: said(latest),
               why: word("local-facts.why.confirmation_lapsed", { by: String(latest.by), at: String(when(latest.at)), lapses_on: String(horizon.dates.lapses_on), due_why: String(horizon.dueWhy) }) };
    return { ...out, status: "confirmed", due: false, why: localize("local-facts.index.confirmed_by_by_when", "confirmed by {by}, {when}", { by: String(latest.by), when: String(when(latest.at)) }) };
  }

  /* R3: when a confirmation of this fact lapses, and from when the fact is due, on local days of `zone`. Without a
     zone the days that need one are undetermined, and `due` is null. */
  /** @param {FactParts} parts @param {Act | null} latest @param {string | null} zone */
  #horizon(parts, latest, zone) {
    const today = dayIn(this.#instant(), zone);
    const confirmedAt = latest && latest.act === "confirm" ? latest.at : null;
    const confirmed = confirmedAt ? dayIn(confirmedAt, zone) : null;
    const undetermined = today === null
      ? { undetermined: true, why: word("local-facts.why.profile_holds_time", { profile: String(parts.profile) }) }
      : null;
    if (parts.fact === "holidays") {
      const y = parts.year ?? 0, due_from = `${y - 1}-11-01`, lapses_on = `${y + 1}-01-01`;
      if (undetermined)
        return { due: /** @type {boolean | null} */ (null), lapsed: false, undetermined, dueWhy: word("local-facts.whether_year_due", { due_from: String(due_from) }),
                 dates: /** @type {{ due_from?: string, lapses_on?: string }} */ ({ due_from, ...(confirmedAt ? { lapses_on } : {}) }) };
      const due = today !== null && today >= due_from;
      return { due, lapsed: !!confirmed && today !== null && today >= lapses_on,
               dueWhy: due ? word("local-facts.year_due", { due_from: String(due_from) }) : word("local-facts.year_falls_due", { due_from: String(due_from) }),
               dates: /** @type {{ due_from?: string, lapses_on?: string }} */ ({ due_from, ...(confirmed ? { lapses_on } : {}) }) };
    }
    if (undetermined) return { due: /** @type {boolean | null} */ (confirmedAt ? null : true), lapsed: false, undetermined, dueWhy: "", dates: /** @type {{ due_from?: string, lapses_on?: string }} */ ({}) };
    const lapses_on = confirmed ? addDays(confirmed, LOCAL_FACT_HORIZONS[parts.fact === "hours" ? "hours" : "time_zone"].lapse_days) : null;
    return { due: /** @type {boolean | null} */ (true), lapsed: !!confirmed && lapses_on !== null && today !== null && today >= lapses_on, dueWhy: "",
             dates: /** @type {{ due_from?: string, lapses_on?: string }} */ (lapses_on ? { lapses_on } : {}) };
  }

  /* One path against the active profiles: its parts, the held fact and the view's, or why it names none. */
  /** @param {string} path @param {Active} active @returns {Resolved} */
  #resolve(path, active) {
    const parts = parseFactPath(path);
    if (!parts) return { named: false };
    if (parts.team) {
      /* R21: always a fact, installed profile or none; `held` is the default the profiles give (value null when none),
         and the view's fact exists once the team has a default or has stated a zone */
      const value = this.#profileZone(active);
      const z = active.view && active.view.time_zone ? active.view.time_zone : null;
      /** @type {FactRead} */
      const held = { value, status: value && z ? z.status : null, basis: value && z ? z.basis : null };
      return { named: true, parts, p: null, held, inView: value !== null || this.#acts(path).length ? held : null };
    }
    const p = parts.profile ? active.held.get(parts.profile) : undefined;
    if (!p) return { named: false, parts };
    const held = factIn(p, parts, parts.profile);
    return { named: true, parts, p, held, inView: held ? factIn(active.view, parts) : null };
  }

  /* ===================================================================== *
   * R1: factConfirm
   * ===================================================================== */

  /** R1, R5: records a member's `confirm`, `correct` or `dispute` of the fact at `path`, appended and never replaced.
   *  Refusals in order: MACHINE_CANNOT_CONFIRM, NO_SUCH_FACT, FACT_ACT_REFUSED, FACT_HOW_REFUSED, FACT_VALUE_REFUSED.
   *  @param {unknown} a @returns {ConfirmAnswer} */
  factConfirm(a = {}) {
    const b = isObj(a) ? a : {};
    const machine = machineRefusal(b.by);
    if (machine) return machine;
    const path = typeof b.path === "string" ? b.path : null;
    const active = this.#active();
    const r = path && !LocalFacts.#blind(b.viewer) ? this.#resolve(path, active) : { named: /** @type {false} */ (false) };
    if (!r.named || !r.held) return noSuchFact(path);
    /* R21: nothing governs a team with no zone yet, so there is nothing to confirm or dispute until one is stated */
    if (r.parts.team && b.act !== "correct" && !this.#teamZone(active)) return noSuchFact(path);
    const act = b.act;
    /* DEC-49 REGION is-fact-act */
    if (typeof act !== "string" || !LOCAL_FACT_ACTS.includes(act))
      return refusal("FACT_ACT_REFUSED", `the act is one of ${LOCAL_FACT_ACTS.join(", ")}.`,
                     { act: typeof act === "string" ? act.slice(0, 40) : null, acts: [...LOCAL_FACT_ACTS] });
    /* END DEC-49 REGION is-fact-act */
    const how = str(b.how);
    /* DEC-49 REGION is-fact-how */
    if (!how || how.length > HOW_MAX)
      return refusal("FACT_HOW_REFUSED", `say how you checked, in 1 to ${HOW_MAX} characters.`, { max: HOW_MAX });
    /* END DEC-49 REGION is-fact-how */
    /** @type {unknown} */
    let value = null;
    /** @type {string | null} */
    let source = null;
    if (act === "correct") {
      source = str(b.source);
      const q = b.value === undefined ? null : r.parts.team ? teamZoneProbe(b.value) : (r.p ? withValue(r.p, r.parts, b.value) : null);
      const v = q ? this.validate(q) : null;
      /* DEC-49 REGION is-fact-correction */
      if (!source || source.length > SOURCE_MAX || !v || !v.ok)
        return refusal("FACT_VALUE_REFUSED", "a correction gives the corrected value in the form the profile holds it, "
                       + `and its source in 1 to ${SOURCE_MAX} characters.`,
                       { errors: v && !v.ok ? v.errors.slice(0, 10) : undefined, max: SOURCE_MAX });
      /* END DEC-49 REGION is-fact-correction */
      value = b.value;
    } else {
      /* a confirm or a dispute is about the value that governs now (R2): the latest correction's, else the profile's */
      const s = r.inView ? this.#status(path ?? "", r.parts, r.held, r.inView, active) : null;
      value = s && s.governs ? s.governs.value : r.held.value;
    }
    const at = this.#instant();
    const by = str(b.by);
    return this.record.transact(() => {
      this.sql.exec(`INSERT INTO local_fact_acts (path, profile, act, how, value_json, source, by_member, at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    path, r.parts.team ? "@team" : r.parts.profile ?? "", act, how, canonicalJson(value), source, by, at);
      /* R22: a correction of the team's zone sets the setting in the same transaction (a refusal rolls the act back) */
      const set = r.parts.team && act === "correct" ? this.#syncTeamZone() : null;
      if (set) return set;
      return { ok: true, path, act, at };
    });
  }

  /* ===================================================================== *
   * R2: factStatus
   * ===================================================================== */

  /** R2, R3: one fact's status (with `path`), or every fact of the active profiles, corrections and disputes first.
   *  The list's `note` is member-facing (DEC-149): it names the group's Civicsmith, never "this instance".
   *  @param {unknown} a @returns {StatusResult} */
  factStatus(a = {}) {
    const b = isObj(a) ? a : {};
    const active = this.#active();
    const blind = LocalFacts.#blind(b.viewer);
    if (b.path !== undefined && b.path !== null && b.path !== "") {
      const r = !blind && typeof b.path === "string" ? this.#resolve(b.path, active) : { named: /** @type {false} */ (false) };
      if (!r.named) return noSuchFact(typeof b.path === "string" ? b.path : null);
      return { ok: true, ...this.#status(typeof b.path === "string" ? b.path : "", r.parts, r.held, r.inView, active) };
    }
    const facts = blind ? [] : this.#all(active);
    /** @param {{ status: string }} f */
    const rank = (f) => (f.status === "corrected" || f.status === "disputed" ? 0 : 1);
    facts.sort((x, y) => rank(x) - rank(y) || (x.path < y.path ? -1 : x.path > y.path ? 1 : 0));
    return { ok: true, facts, count: facts.length,
             note: word("local-facts.note.corrections_disputes_come") };
  }

  /* Every fact of the active profiles, once each, with its status. */
  /** @param {Active} active @returns {StatusAnswer[]} */
  #all(active) {
    const out = new Map(/** @type {[string, StatusAnswer][]} */ ([]));
    /* R21: the team's own zone is read by its path, never listed here: callers that list the facts take the first
       `time_zone` they find as a profile's (`screens-settings`, `progressions`) */
    for (const p of active.held.values()) for (const parts of factsOf(p)) {
      const path = factPath(parts);
      if (!path || out.has(path)) continue;
      const r = this.#resolve(path, active);
      if (r.named && r.held) out.set(path, this.#status(path, r.parts, r.held, r.inView, active));
    }
    return [...out.values()];
  }

  /* ===================================================================== *
   * R4: factsDue
   * ===================================================================== */

  /** R4: every fact that is unconfirmed (lapsed included) or disputed, once each; with `paths`, only those of them. A
   *  path that does not name a fact of an active profile is listed in `unknown`; one that names a fact the active
   *  profiles do not hold, in `absent`. Writes nothing.
   *  @param {unknown} a @returns {DueAnswer} */
  factsDue(a = {}) {
    const b = isObj(a) ? a : {};
    const active = this.#active();
    const blind = LocalFacts.#blind(b.viewer);
    /* every unconfirmed fact (lapsed included) and every disputed one, whatever its due date (K986); its `why` says
       when it falls or fell due, or when it lapsed, or who disputed it */
    /** @param {StatusAnswer} s */
    const pick = (s) => s.status === "disputed" || s.status === "unconfirmed";
    /** @param {StatusAnswer} s @returns {DueItem} */
    const shape = (s) => ({ path: s.path, fact: s.fact, status: s.status, due: s.due, why: s.why, latest: s.latest,
                            ...(s.lapsed ? { lapsed: s.lapsed } : {}), ...(s.due_from ? { due_from: s.due_from } : {}),
                            ...(s.lapses_on ? { lapses_on: s.lapses_on } : {}), ...(s.horizon ? { horizon: s.horizon } : {}) });
    if (b.paths === undefined || b.paths === null) {
      const due = blind ? [] : this.#all(active).filter(pick).map((s) => shape(s));
      return { ok: true, due, unknown: /** @type {(string | null)[]} */ ([]), absent: /** @type {string[]} */ ([]) };
    }
    const asked = [...new Set(isList(b.paths) ? b.paths : [b.paths])];
    /** @type {DueItem[]} */
    const due = [];
    /** @type {(string | null)[]} */
    const unknown = [];
    /** @type {unknown[]} */
    const absent = [];
    for (const path of asked) {
      const r = !blind && typeof path === "string" ? this.#resolve(path, active) : { named: /** @type {false} */ (false) };
      if (!r.named) { unknown.push(typeof path === "string" ? path.slice(0, 1000) : null); continue; }
      const s = this.#status(typeof path === "string" ? path : "", r.parts, r.held, r.inView, active);
      if (s.status === "absent") absent.push(path);
      else if (pick(s)) due.push(shape(s));
    }
    return { ok: true, due, unknown, absent };
  }

  /* ===================================================================== *
   * R6: governingPath
   * ===================================================================== */

  /** R6 (T33-28; ladders §5.4's bridge): the path whose fact governs an office. `fact` is `hours`, `holidays` (of
   *  `year`, else the local year of `at` in the profile's zone) or `time_zone`; `office` is a counterparty's
   *  `{role, body}` or a venue's `{venue}`. The office's own fact when the profile holds one; else, with `entity` (the
   *  office's registry entity), the fact of the nearest entity it is `part_of` at `at` (`lines.structureAt`, one line at
   *  a time upward, at most `connection-grammar`'s default depth) that the profile holds, naming each line followed;
   *  else the profile's `offices` grouping (a holiday year's entry for every office), saying so. A `part_of` line
   *  undetermined at `at`, two at once, or a read `lines` refuses, stops the walk there and answers the fallback with
   *  why. Answers `{ok, path, via, lines, why}`, `path` null when nothing governs; writes nothing; never throws.
   *  @param {unknown} a @returns {GovAnswer} */
  governingPath(a = {}) {
    try { return this.#governing(isObj(a) ? a : {}); }
    catch (e) { return { ok: true, path: null, via: "none", lines: /** @type {object[]} */ ([]), why: word("local-facts.why.undetermined_walk_failed", { entry: String((e instanceof Error && e.message) || e).slice(0, 200) }) }; }
  }

  /** @param {Fields} b */
  #governing(b) {
    const active = this.#active();
    const profile = typeof b.profile === "string" ? b.profile : null;
    if (LocalFacts.#blind(b.viewer) || !profile || !active.held.has(profile)) return noSuchFact(profile);
    const p = active.held.get(profile) ?? null;
    const fact = b.fact;
    if (fact === "time_zone") {
      /* R6 (T45; jurisdictions R74): an office's own zone when the profile holds one, else the profile's, saying so */
      const office = isObj(b.office) ? /** @type {Office} */ (b.office) : null;
      const ownPath = office ? factPath({ profile, fact, office }) : null;
      if (ownPath && factIn(p, { profile, fact, office: office ?? undefined }, profile))
        return { ok: true, path: ownPath, via: "own", lines: /** @type {object[]} */ ([]), why: word("local-facts.why.profile_holds_office") };
      const path = factPath({ profile, fact });
      const whose = office ? word("local-facts.profile_holds_time")
        : word("local-facts.time_zone_profile");
      return factIn(p, { profile, fact }, profile)
        ? { ok: true, path, via: "profile", lines: /** @type {object[]} */ ([]), why: whose }
        : { ok: true, path: null, via: "none", lines: /** @type {object[]} */ ([]), why: office
            ? word("local-facts.why.profile_holds_time_zone")
            : word("local-facts.why.profile_holds_time_zone_undetermined") };
    }
    if (fact !== "hours" && fact !== "holidays") return noSuchFact(null);
    const at = typeof b.at === "string" ? b.at : null;
    /** @type {number | null} */
    let year = null;
    if (fact === "holidays") {
      year = Number.isInteger(b.year) ? /** @type {number} */ (b.year) : null;
      if (year === null && at) {
        const d = /^\d{4}-\d{2}-\d{2}$/.test(at) ? at : dayIn(at, this.#zone(profile, active));
        year = d ? Number(d.slice(0, 4)) : null;
      }
      if (year === null)
        return { ok: true, path: null, via: "none", lines: /** @type {object[]} */ ([]),
                 why: localize("local-facts.index.the_year_is_undetermined", "the year is undetermined: give `year`, or `at` with a profile time zone to read its local year") };
    }
    /* the path of `office`'s own fact in the profile, or null */
    /** @param {unknown} office @returns {string | null} */
    const own = (office) => {
      if (!isObj(office) && !(fact === "holidays" && typeof office === "string")) return null;
      if (fact === "hours") {
        const parts = { profile, fact, office: /** @type {Office} */ (office) };
        const path = factPath(parts);
        return path && factIn(p, parts, profile) ? path : null;
      }
      /* a holiday entry names an office by its role, or a venue by its kind (`jurisdictions` R43) */
      const named = typeof office === "string" ? office
        : isObj(office) && typeof office.role === "string" ? office.role
        : isObj(office) && office.venue !== undefined ? { venue: office.venue } : null;
      const tok = named === null ? null : officesToken([named]);
      if (!tok) return null;
      const entries = factsOf(p ?? /** @type {Profile} */ ({ id: profile, name: "", covers: [] }))
        .filter((f) => f.fact === "holidays" && f.year === year && !f.list && f.offices
                                                 && (officesToken(f.offices) || "").split(",").includes(tok))
        .map((f) => factPath(f)).filter((x) => x !== null).sort();
      return entries[0] || null;
    };
    /** @param {string} why @param {object[]} [followed] */
    const fallback = (why, followed = []) => {
      if (fact === "holidays") {
        const parts = { profile, fact, year: year ?? undefined };
        const path = factIn(p, parts, profile) ? factPath(parts) : null;
        return { ok: true, path, via: path ? "fallback" : "none", lines: followed,
                 why: path ? localize("local-facts.index.why_the_profiles_entry_for", "{why}; the profile's entry for every office governs (its `offices` grouping)", { why: String(why) })
                           : word("local-facts.why.profile_holds_entry", { why: String(why), year: String(year) }) };
      }
      return { ok: true, path: /** @type {string | null} */ (null), via: "none", lines: followed, why: word("local-facts.why.profile_holds_hours", { why: String(why) }) };
    };
    const mine = own(b.office);
    if (mine) return { ok: true, path: mine, via: "own", lines: /** @type {object[]} */ ([]), why: word("local-facts.why.profile_holds_office_fact") };
    const entity = typeof b.entity === "string" && b.entity ? b.entity : null;
    if (!entity) return fallback(word("local-facts.registry_entity_given"));
    if (!this.lines && this.host) { try { this.lines = linesOf(this.host); } catch { this.lines = null; } }
    if (!this.lines || typeof this.lines.structureAt !== "function")
      return fallback(localize("local-facts.index.lines_is_not_reachable", "`lines` is not reachable on this host, so no part_of line was followed"));
    if (!at) return fallback(word("local-facts.date_given_part"));
    /** @type {{ line_id: unknown, from: unknown, to: unknown }[]} */
    const followed = [];
    const seen = new Set([entity]);
    let cur = entity;
    for (let hop = 0; hop < BOUNDS.depth_default; hop++) {
      const r = this.lines.structureAt({ entity: cur, at, kinds: ["part_of"], viewer: b.viewer });
      if (!isObj(r) || r.ok === false)
        return fallback(word("local-facts.lines_refused_structure", { cur: String(cur), at: String(at), row: String(isObj(r) && r.reason ? ` (${String(r.reason)})` : "") }), followed);
      /* lines R10: `held` the lines in at `at`, `undetermined` each `{line, why}`; only lines from `cur` lead upward */
      /** @param {unknown} list @returns {Fields[]} */
      const up = (list) => (isList(list) ? list : []).filter((l) => isObj(l) && l.kind === "part_of" && l.from === cur).map((l) => /** @type {Fields} */ (l));
      const open = up((isList(r.undetermined) ? r.undetermined : []).map((u) => (isObj(u) && isObj(u.line) ? { ...u.line, why: u.why } : u)));
      if (open.length) {
        const o0 = open[0];
        return fallback(word("local-facts.part_line_undetermined", { open: String(open.map((l) => l.line_id).join(", ")), cur: String(cur), at: String(at), open_2: String(o0 && o0.why ? ` (${reasonText(o0.why)})` : "") }), followed);
      }
      if (r.truncated) return fallback(word("local-facts.structure_truncated_part", { cur: String(cur), at: String(at) }), followed);
      const held = up(r.held);
      if (!held.length) return fallback(word("local-facts.part_entity_profile", { cur: String(cur), at: String(at) }), followed);
      if (held.length > 1)
        return fallback(word("local-facts.part_entities_governs", { cur: String(cur), held: String(held.length), at: String(at), held_2: String(held.map((l) => l.line_id).join(", ")) }), followed);
      const line = held[0];
      if (!line) return fallback(word("local-facts.part_entity_profile", { cur: String(cur), at: String(at) }), followed);
      followed.push({ line_id: line.line_id, from: line.from, to: line.to });
      if (typeof line.to !== "string" || seen.has(line.to)) return fallback(word("local-facts.part_lines_return", { entity: String(entity) }), followed);
      seen.add(line.to);
      cur = line.to;
      const office = this.officeOf ? this.officeOf(cur, profile) : null;
      const path = own(office);
      if (path)
        return { ok: true, path, via: "part_of", lines: followed,
                 why: word("local-facts.why.office_fact_held", { cur: String(cur), followed: String(followed.map((l) => l.line_id).join(" → ")) }) };
    }
    return fallback(word("local-facts.entity_within_part", { depth_default: String(BOUNDS.depth_default), entity: String(entity) }), followed);
  }
}

/* DEC-49: a code several acts answer is minted at one site, its own function here. */

/* R1, R5, R11: a confirmation, correction or dispute, and a rule's confirmation, is a named member's act. */
/** @param {unknown} by @returns {Refusal | null} */
function machineRefusal(by) {
  /* DEC-49 REGION is-fact-member */
  if (str(by) && !isMachineIdentity(str(by))) return null;
  return refusal("MACHINE_CANNOT_CONFIRM", localize("local-facts.index.confirming_correcting_or_disputing_a", "confirming, correcting or disputing a local fact, or confirming a team's rule, is a named member's act; an assistant's re-check reaches a member as its run's output. Nothing was written."));
  /* END DEC-49 REGION is-fact-member */
}

/* R1, R2: a path R6 does not name in an active profile. */
/** @param {unknown} path @returns {Refusal} */
function noSuchFact(path) {
  /* DEC-49 REGION is-fact-named */
  return refusal("NO_SUCH_FACT", "no local fact of the active jurisdiction profiles answers to that path.",
                 { path: typeof path === "string" ? path.slice(0, 1000) : null });
  /* END DEC-49 REGION is-fact-named */
}

/** R15: the ops whose handlers are this module's (K3), one arm per act and read: the control plane routes,
 *  authenticates and stamps them (`by` in the body; `viewer` in the URL, read after the body so a body cannot set it).
 *  `plane` spreads the map (its R39) and names no entry of it. A read's `paths` are the body's list, or the query's
 *  repeated `path`.
 *  @param {LocalFacts} s @param {URL} url @param {unknown} body */
export function localFactsOps(s, url, body) {
  /** @param {string} k */
  const qp = (k) => url.searchParams.get(k);
  const b = isObj(body) ? body : {};
  const paths = () => (isList(b.paths) ? b.paths : url.searchParams.getAll("path").length ? url.searchParams.getAll("path") : undefined);
  return {
    factconfirm: () => s.factConfirm({ ...b, viewer: qp("viewer") }),
    factstatus: () => s.factStatus({ path: qp("path") ?? b.path, viewer: qp("viewer") }),
    factsdue: () => s.factsDue({ paths: paths(), viewer: qp("viewer") }),
    /* R10–R13 (T45): the group's own rules; `by` the body's stamp, `viewer` the URL's */
    ruledraft: () => s.ruleDraft({ ...b, viewer: qp("viewer") }),
    ruleconfirm: () => s.ruleConfirm({ ...b, viewer: qp("viewer") }),
    rulewithdraw: () => s.ruleWithdraw({ ...b, viewer: qp("viewer") }),
    ruleoffer: () => s.ruleOffer({ rule: qp("rule") ?? b.rule, by: b.by, viewer: qp("viewer") }),
    /* R15 (T46; N935): R12's read, `section` the query's (absent read as none), `viewer` the URL's */
    grouprules: () => s.groupRules({ section: qp("section") ?? undefined, viewer: qp("viewer") }),
    /* R18 (T51; DEC-340): the fields a drafted rule is made of, `section` the query's, `viewer` the URL's */
    rulefields: () => s.ruleFields({ section: qp("section") ?? undefined, viewer: qp("viewer") }),
  };
}

/* R20 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  ruledraft: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reasoned", description: localize("local-facts.declared.ruledraft", "rule-directed: keyed by a profile section and an entry; a member drafts a rule from its primary source, with a reason; the group's own rule beside the profiles, never a profile's; moves no bundle"),
    fields: { accepts: ["section","entry","source","reason"], requires: ["section","entry","source","reason"] } },
  ruleconfirm: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "undetermined", description: localize("local-facts.declared.ruleconfirm", "rule-directed: keyed by group rule; a member other than its drafter confirms it, and it applies from then; the group's own rule beside the profiles, never a profile's; moves no bundle"),
    fields: { accepts: ["rule","statement"], requires: ["rule"] } },
  rulewithdraw: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reasoned", description: localize("local-facts.declared.rulewithdraw", "rule-directed: keyed by group rule; a member withdraws it with a reason, kept and never deleted; the group's own rule beside the profiles, never a profile's; moves no bundle"),
    fields: { accepts: ["rule","reason"], requires: ["rule","reason"] } },
  factconfirm: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("local-facts.declared.factconfirm", "fact-directed: keyed by a profile fact's path, reached from the calendar and offices; moves no bundle"),
    fields: { accepts: ["path","act","how","value","source"], requires: ["path","act","how"] } },
});

/** @type {WeakMap<object, LocalFacts>} */
const instances = new WeakMap();

/** K61: the one instance per host, created on the first call with `deps`. Its tables are created with it and declared
 *  with their classes (R5, R9, R14, K23).
 *  @param {object} host @param {object} [deps] @returns {LocalFacts} */
export function localFactsOf(host, deps) {
  let s = instances.get(host);
  if (!s) {
    const d = isObj(deps) ? deps : {};
    const storage = /** @type {RecordStorage} */ (d.storage || /** @type {{ storage?: unknown }} */ (host).storage);
    const record = /** @type {RecordCore} */ (d.record || recordOf(/** @type {RecordContext} */ (host)));
    const membership = /** @type {Membership} */ (d.membership || membershipOf(/** @type {StoreContext} */ (host), { record: /** @type {RecordServices} the record's services as membership reads them (its bundleInfo is asked a bundle's id) */ (record) }));
    s = new LocalFacts(/** @type {any} */ ({ ...d, storage, record, membership, host }));
    instances.set(host, s);
    record.declareTable("local-facts", LOCAL_FACTS_TABLE_CLASSES.map((e) => ({ ...e, keys: [...e.keys] })));
  }
  return s;
}
