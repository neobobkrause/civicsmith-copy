/* local-facts: the group's own jurisdiction rules (requirements: `build/requirements/local-facts.md`, R10–R14; T45, N858;
 * Actions D8; DESIGN §10; `BIO_Action_v0_2.md` rules 10, 11). `jurisdictions` is pure and holds no store (its R17), so a
 * rule a group drafts from its primary source lives here, beside the members' acts on profile facts.
 *
 * A member drafts a `deadlines` or `legal_facts` entry from a held capture extent (R10); a second member confirms it
 * (R11), stating her professional qualification when the rule's tier is 2, 3 or undetermined. The statement is an
 * attestation of that one act: it is kept on the confirmation's row and answered only with the rule by `groupRules`
 * (R12), never by a read keyed by member, never counted, never in `governingView` or an offer (R13), and no other module
 * reads it. A confirmed, unwithdrawn rule joins `governingView` at once (R12); a withdrawal is kept, never deleted, and
 * the rule leaves the view from then on (R13). `ruleOffer` gives a confirmed rule as canonical bytes with their digest
 * for a member to carry to the shared profile's maintainers; the instance transmits nothing.
 *
 * Every act is a row of `local_rule_acts`, appended and never rewritten (R14): a rule's state is read from its rows in
 * order. A machine never drafts, confirms or withdraws; an assistant's draft reaches a member as labelled run output and
 * enters only by her own `ruleDraft`.
 *
 * `GroupRules` is reached through `LocalFacts` (its `ruleDraft`, `ruleConfirm`, `groupRules`, `governingView`,
 * `ruleWithdraw`, `ruleOffer`), which passes the host's readers: `combine` and `validate` (`jurisdictions`), the active
 * profile ids (record-core's setting), `sourceRefusal` (the primary source's check over `content`), `instant` and
 * `dayOf` (the local day of an instant in the view's zone). */

import { isMachineIdentity } from "../record-grammar/actors.mjs";
import { canonicalJson } from "../record-grammar/json.mjs";
import { sha256HexSync } from "../record-grammar/sha256.mjs";
import { viewerPredicate } from "../membership/index.mjs";
import { refusal } from "./checks.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { COUNTS, DIRECTIONS, LEGAL_FACT_TRIGGERS, OWED_BY, STARTS, UNITS } from "../../../jurisdictions/index.mjs";

/** @import { SqlHandle, Row, RecordCore, JsonValue, JsonRecord, JsonList } from "../record-core/index.mjs" */
/** @import { Combination, View, ValidationError, Validation, ActionKind } from "../../../jurisdictions/types.mjs" */
/** @import { Refusal } from "./checks.mjs" */

/** A value whose members this module reads one by one, each as any value. @typedef {{ readonly [key: string]: unknown }} Fields */
/** A list whose entries this module reads one by one, each as any value. @typedef {readonly unknown[]} Items */
/** `combine`'s answer, or a local synthetic failure (COMBINE_FAILED, VIEW_FAILED). @typedef {Combination | { ok: false, errors: { code: string, detail: string }[] }} Combined */
/** R12: `governingView`'s answer: `combine`'s, or an error, its `conflicts` carrying local group-rule conflicts beside jurisdictions' own. @typedef {Combined | { ok: true, view: View, conflicts: JsonValue[] }} GoverningView */
/** @typedef {(ids: unknown) => Combination} CombineFn */
/** @typedef {(profile: unknown) => Validation} ValidateFn */
/** A rule's primary-source check (R10): why the source is not a held capture extent the viewer may see, or null.
 *  @typedef {{ why: string, code?: string | null }} SourceBad */
/** @typedef {(src: unknown, viewer: unknown) => (SourceBad | null)} SourceRefusalFn */
/** @typedef {(instant: string, zone: string | null) => (string | null)} DayOfFn */
/** The readers `LocalFacts` passes `GroupRules` (R10–R14).
 *  @typedef {Object} GroupRulesDeps
 *  @property {SqlHandle} sql
 *  @property {RecordCore} record
 *  @property {CombineFn} combine
 *  @property {ValidateFn} validate
 *  @property {() => unknown} profileIds
 *  @property {SourceRefusalFn} sourceRefusal
 *  @property {() => string} instant
 *  @property {DayOfFn} dayOf */
/** A group rule as `groupRules` answers it (R12, R19). @typedef {{ rule: string, section: string, state: string, entry: JsonValue, source: JsonValue, reason: string | null, applies_to: JsonValue, tier: number | null, drafter: string, drafted_at: string, confirmer: string | null, confirmed_at: string | null, statement?: string, withdrawn?: { by: string, at: string, reason: string | null } }} GroupRuleRow */
/** A field of a section as `ruleFields` answers it (R18). @typedef {{ field: string, required: boolean, kind: string, many?: boolean, choices?: string[] }} FieldRow */
/** One group rule, read from its rows of `local_rule_acts` in order (R14), this module's own channel.
 *  @typedef {Object} GroupRule
 *  @property {string} rule
 *  @property {number} seq
 *  @property {string} section
 *  @property {JsonValue} entry
 *  @property {JsonValue} source
 *  @property {string | null} reason
 *  @property {string} drafter
 *  @property {string} drafted_at
 *  @property {string} state
 *  @property {{ by: string, at: string, statement: string | null } | null} confirmation
 *  @property {{ by: string, at: string, reason: string | null } | null} withdrawal */

/** R10: the sections a group's rule may be drafted in (`jurisdictions` R26, R79). */
export const RULE_SECTIONS = Object.freeze(["deadlines", "legal_facts"]);
/** R10–R13: a rule's states, read from its acts. */
export const RULE_STATES = Object.freeze(["drafted", "confirmed", "withdrawn"]);
/** R10, R13: a reason, and R11: a professional's statement, in characters. */
export const RULE_REASON_MAX = 500, RULE_STATEMENT_MAX = 500;
/** R18: the day a member-drafted rule takes effect; a rule of a profile carries none. */
export const EFFECTIVE_FROM = "effective_from";
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
/** @param {unknown} v @returns {boolean} */
const isDay = (v) => {
  const m = typeof v === "string" ? DATE_RE.exec(v) : null;
  if (!m || m[1] === undefined || m[2] === undefined || m[3] === undefined) return false;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toISOString().slice(0, 10) === v;
};
/** R18: what an entry of each section is made of, in `jurisdictions`' field order, then the day it takes effect. The
 *  frozen data of this module (`jurisdictions` stays pure): `kind` is `text`, `number`, `date` or `choice`; a `choices`
 *  of `null` is filled from the active view's kinds (`applies_to`) when asked. A field of `jurisdictions` that no
 *  `kind` here can draw (a deadline's `starter`, `extension`, `tolling`, a legal fact's `threshold`) is left out. */
/* K3997: a member's draft offers the seven starts the design draws; `third_party` needs a `starter` no field draws. */
const DRAFT_STARTS = Object.freeze(STARTS.filter((x) => x !== "third_party"));
export const RULE_FIELDS = Object.freeze({
  deadlines: Object.freeze([
    Object.freeze({ field: "rule", required: true, kind: "text" }),
    Object.freeze({ field: "applies_to", required: true, kind: "choice", choices: null }),
    Object.freeze({ field: "units", required: true, kind: "choice", choices: UNITS }),
    Object.freeze({ field: "amount", required: true, kind: "number" }),
    Object.freeze({ field: "count", required: false, kind: "choice", choices: COUNTS }),
    Object.freeze({ field: "direction", required: false, kind: "choice", choices: DIRECTIONS }),
    Object.freeze({ field: "starts", required: true, kind: "choice", choices: DRAFT_STARTS }),
    Object.freeze({ field: "owed_by", required: false, kind: "choice", choices: OWED_BY }),
    Object.freeze({ field: "due_at", required: false, kind: "text" }),
    Object.freeze({ field: "citation", required: true, kind: "text" }),
    Object.freeze({ field: EFFECTIVE_FROM, required: true, kind: "date" }),
  ]),
  legal_facts: Object.freeze([
    Object.freeze({ field: "key", required: true, kind: "text" }),
    Object.freeze({ field: "trigger", required: true, kind: "choice", choices: LEGAL_FACT_TRIGGERS }),
    Object.freeze({ field: "statement", required: true, kind: "text" }),
    Object.freeze({ field: "citation", required: true, kind: "text" }),
    Object.freeze({ field: "applies_to", required: false, kind: "choice", many: true, choices: null }),
    Object.freeze({ field: EFFECTIVE_FROM, required: true, kind: "date" }),
  ]),
});
/** R12: the `profile` a group rule is tagged with in `governingView`. */
export const GROUP_PROFILE = "group";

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
const RULE_ID_RE = /^GR-([1-9][0-9]{0,15})$/;
/** @param {number} seq @returns {string} */
const ruleId = (seq) => `GR-${seq}`;

/* The key of a section's entry (R10): a deadline's `rule` and `applies_to`, a legal fact's `key`. */
/** @param {string} section @param {unknown} e @returns {string | null} */
const keyOf = (section, e) => (!isObj(e) ? null : section === "deadlines"
  ? (typeof e.rule === "string" && typeof e.applies_to === "string" ? `${e.rule}\u0000${e.applies_to}` : null)
  : (typeof e.key === "string" ? e.key : null));
/** @param {string} section @param {Fields} e @returns {{ rule: JsonValue, applies_to: JsonValue } | { key: JsonValue }} */
const keyWords = (section, e) => (section === "deadlines"
  ? { rule: /** @type {JsonValue} */ (e.rule), applies_to: /** @type {JsonValue} */ (e.applies_to) }
  : { key: /** @type {JsonValue} */ (e.key) });

/* A member's identity, folded so the founder's two spellings (`admin`, `member:admin`) are one (membership R43). */
/** @param {unknown} by @returns {string} */
function who(by) {
  const s = str(by);
  const g = viewerPredicate(s);
  return g.member ?? s;
}
/* A viewer naming a member (R12): a `member:<id>` viewer or the founder's. */
/** @param {unknown} viewer @returns {boolean} */
const namesMember = (viewer) => { const g = viewerPredicate(viewer); return g.scope === "participant"; };

/* The view's profile tags (`profile`, `bases`, jurisdictions R13, R14) taken off, so a section copied from it validates
   as a profile's own. */
/** @param {JsonValue} v @returns {JsonValue} */
function untagged(v) {
  if (isList(v)) return v.map((x) => untagged(/** @type {JsonValue} */ (x)));
  if (!isObj(v)) return v;
  /** @type {JsonRecord} */
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    if ((k === "profile" && typeof x === "string") || (k === "bases" && Array.isArray(x))) continue;
    out[k] = untagged(/** @type {JsonValue} */ (x));
  }
  return out;
}
/* The sections a deadline or a legal fact may name, copied from the view so a draft's references resolve (R10). */
const CONTEXT_SECTIONS = ["action_kinds", "counterparties", "records_laws", "standard_sources", "closures", "holidays",
  "computation", "weekend", "time_zone"];

export class GroupRules {
  /** @type {SqlHandle} */ sql;
  /** @type {RecordCore} */ record;
  /** @type {CombineFn} */ combine;
  /** @type {ValidateFn} */ validate;
  /** @type {() => unknown} */ profileIds;
  /** @type {SourceRefusalFn} */ sourceRefusal;
  /** @type {() => string} */ instant;
  /** @type {DayOfFn} */ dayOf;
  /** @param {{ sql: SqlHandle, record: RecordCore, combine: CombineFn, validate: ValidateFn, profileIds: () => unknown, sourceRefusal: SourceRefusalFn, instant: () => string, dayOf: DayOfFn }} deps */
  constructor({ sql, record, combine, validate, profileIds, sourceRefusal, instant, dayOf }) {
    this.sql = sql;
    this.record = record;
    this.combine = combine;
    this.validate = validate;
    this.profileIds = profileIds;
    this.sourceRefusal = sourceRefusal;
    this.instant = instant;
    this.dayOf = dayOf;
  }

  /** @param {string} qs @param {...unknown} a @returns {Row[]} */
  #rows(qs, ...a) { return [...this.sql.exec(qs, ...a)]; }

  /* `jurisdictions.combine` over the active profiles, as record-core's setting names them (its R26). */
  /** @returns {Combined} */
  #combined() {
    const ids = this.profileIds();
    try { return this.combine(isList(ids) ? ids : []); }
    catch (e) { return { ok: false, errors: [{ code: "COMBINE_FAILED", detail: String(e && e instanceof Error ? e.message : e).slice(0, 200) }] }; }
  }

  /* Every rule, from its rows in order: `{rule, seq, section, entry, source, reason, drafter, drafted_at, state,
     confirmation?, withdrawal?}`. The confirmation carries its statement; only `groupRules` answers it. */
  /** @returns {GroupRule[]} */
  #rules() {
    const byDraft = new Map(/** @type {[number, GroupRule][]} */ ([]));
    for (const r of this.#rows(`SELECT * FROM local_rule_acts ORDER BY seq`)) {
      const seq = Number(r.seq);
      if (r.act === "draft") {
        byDraft.set(seq, { rule: ruleId(seq), seq, section: String(r.section), entry: safeJson(r.entry_json),
                           source: safeJson(r.source_json), reason: r.reason == null ? null : String(r.reason),
                           drafter: String(r.by_member), drafted_at: String(r.at),
                           state: "drafted", confirmation: null, withdrawal: null });
        continue;
      }
      const rule = r.draft_seq == null ? undefined : byDraft.get(Number(r.draft_seq));
      if (!rule) continue;
      if (r.act === "confirm" && rule.state === "drafted")
        rule.confirmation = { by: String(r.by_member), at: String(r.at), statement: r.statement == null ? null : String(r.statement) }, rule.state = "confirmed";
      else if (r.act === "withdraw" && !rule.withdrawal)
        rule.withdrawal = { by: String(r.by_member), at: String(r.at), reason: r.reason == null ? null : String(r.reason) }, rule.state = "withdrawn";
    }
    return [...byDraft.values()];
  }
  /** @param {unknown} id @returns {GroupRule | null} */
  #rule(id) {
    const m = typeof id === "string" ? RULE_ID_RE.exec(id.trim()) : null;
    return m && m[1] !== undefined ? this.#rules().find((r) => r.seq === Number(m[1])) ?? null : null;
  }

  /* The day a rule was confirmed, as `governingView` names it: the local day in the view's zone, else the instant's
     own date (a basis names a day, jurisdictions R2). */
  /** @param {View | JsonValue | undefined} view @param {string} at @returns {string} */
  #day(view, at) {
    const tz = isObj(view) && isObj(view.time_zone) && typeof view.time_zone.value === "string" ? view.time_zone.value : null;
    return this.dayOf(at, tz) ?? String(at).slice(0, 10);
  }

  /* ===================================================================== *
   * R12, R18: governingView
   * ===================================================================== */

  /** R12: `combine`'s answer for the active profiles, each confirmed, unwithdrawn group rule added to its section,
   *  tagged `profile: "group"` with a `basis` naming its confirmation's day and its id (no statement, no handle). A rule
   *  whose key the view already holds, from a profile or an earlier group rule, is not added: one value per key
   *  (jurisdictions R15), reported in `conflicts`. With no group rule the answer equals `combine`'s. Writes nothing;
   *  never throws. A confirmed rule whose `effective_from` (R18) is after today (the local day in the view's zone) is not
   *  yet applied; the field is not carried into the view, where a profile's entry has none.
   *  @returns {GoverningView} */
  governingView() {
    try {
      const c = this.#combined();
      if (!c || !c.ok || !c.view) return c;
      const view0 = c.view;
      const today = this.#day(view0, this.instant());
      const rules = this.#rules().filter((r) => r.state === "confirmed"
        && !(isObj(r.entry) && typeof r.entry[EFFECTIVE_FROM] === "string" && r.entry[EFFECTIVE_FROM] > today));
      if (!rules.length) return c;
      /* A deep copy of jurisdictions' view (JSON through and through: `combine` builds it from JSON profiles), read and
         written here section by section as JSON. */
      /** @type {JsonRecord} */
      const view = /** @type {JsonRecord} */ (/** @type {unknown} */ (clone(view0)));
      /** @type {JsonValue[]} */
      const conflicts = /** @type {JsonValue[]} */ (isList(c.conflicts) ? [...c.conflicts] : []);
      for (const r of rules) {
        const cur = view[r.section];
        /** @type {JsonList} */
        let list;
        if (isList(cur)) list = /** @type {JsonList} */ (cur);
        else { list = []; view[r.section] = list; }
        const k = keyOf(r.section, r.entry);
        const held = list.find((e) => keyOf(r.section, e) === k) ?? null;
        if (k === null || held) {
          conflicts.push({ at: `${r.section}[${JSON.stringify(keyWords(r.section, isObj(r.entry) ? r.entry : {}))}]`,
                           values: [{ profile: isObj(held) && typeof held.profile === "string" ? held.profile : null, rule: r.rule }],
                           says: word("local-facts.says.group_rule_holds", { rule: String(r.rule) }) });
          continue;
        }
        const basis = `${this.#day(view0, r.confirmation ? r.confirmation.at : "")} ${r.rule}`;
        /** @type {JsonRecord} */
        const applied = /** @type {JsonRecord} */ (clone(isObj(r.entry) ? r.entry : {}));
        delete applied[EFFECTIVE_FROM];
        list.push({ ...applied, status: "researched", basis, profile: GROUP_PROFILE,
                    bases: [{ profile: GROUP_PROFILE, basis }] });
      }
      return { ok: true, view: /** @type {View} */ (/** @type {unknown} */ (view)), conflicts };
    } catch (e) {
      return { ok: false, errors: [{ code: "VIEW_FAILED", detail: String(e && e instanceof Error ? e.message : e).slice(0, 200) }] };
    }
  }

  /* ===================================================================== *
   * R10: ruleDraft
   * ===================================================================== */

  /** R10: a member drafts a rule from its primary source. Refusals in order, each writing nothing:
   *  MACHINE_CANNOT_DRAFT_RULE, RULE_SECTION_UNKNOWN, RULE_ENTRY_INVALID, RULE_NO_SOURCE, RULE_IN_PROFILE, RULE_NO_REASON (R10's NO_REASON, owner-prefixed as K231).
   *  Answers `{ok, rule, state: "drafted"}`.
   *  @param {unknown} a @returns {{ ok: true, rule: string, state: string, at: string } | Refusal} */
  ruleDraft(a = {}) {
    const b = isObj(a) ? a : {};
    const machine = machineRuleRefusal(b.by);
    if (machine) return machine;
    const section = b.section;
    if (section !== "deadlines" && section !== "legal_facts") return sectionRefusal(section);
    const at = this.instant();
    const c = this.#combined();
    const errors = this.#entryErrors(section, b.entry, c && c.ok && c.view ? c.view : null, at);
    /* DEC-49 REGION is-rule-entry */
    if (errors.length)
      return refusal("RULE_ENTRY_INVALID", `the entry is not valid as a ${section} entry of a jurisdiction profile.`,
                     { errors: errors.slice(0, 20) });
    /* END DEC-49 REGION is-rule-entry */
    const bad = this.sourceRefusal(b.source, b.viewer);
    /* DEC-49 REGION is-rule-source */
    if (bad)
      return refusal("RULE_NO_SOURCE", "a rule is drafted from a held capture extent of its primary source "
                     + `({captureSha, extent}): ${bad.why}`, bad.code ? { source_code: bad.code } : undefined);
    /* END DEC-49 REGION is-rule-source */
    /** @type {JsonRecord} */
    const entry = { ...(isObj(b.entry) ? /** @type {JsonRecord} */ (clone(b.entry)) : {}) };
    delete entry.basis; delete entry.status;
    const k = keyOf(section, entry);
    const gv = this.governingView();
    const section_list = gv && gv.ok && gv.view && isList(gv.view[section]) ? /** @type {JsonList} */ (gv.view[section]) : null;
    const held = section_list ? section_list.find((e) => keyOf(section, e) === k) ?? null : null;
    /* DEC-49 REGION is-rule-new */
    if (held && isObj(held))
      return refusal("RULE_IN_PROFILE", `the governing view already holds ${section} ${JSON.stringify(keyWords(section, entry))}`
                     + ` (from ${held.profile === GROUP_PROFILE ? `the team's rule, ${String(held.basis)}` : `the profile ${String(held.profile)}`}); `
                     + "dispute it or offer a correction instead.",
                     { held: { section, ...keyWords(section, entry), profile: typeof held.profile === "string" ? held.profile : null } });
    /* END DEC-49 REGION is-rule-new */
    const reason = str(b.reason);
    const noReason = reasonRefusal(reason);
    if (noReason) return noReason;
    const src = isObj(b.source) ? b.source : {};
    const source = { captureSha: typeof src.captureSha === "string" ? src.captureSha.trim().toLowerCase() : "", extent: clone(src.extent) };
    const by = str(b.by);
    return this.record.transact(() => {
      this.sql.exec(`INSERT INTO local_rule_acts (draft_seq, act, section, entry_json, source_json, reason, statement, by_member, at)
                     VALUES (NULL, 'draft', ?, ?, ?, ?, NULL, ?, ?)`,
                    section, canonicalJson(entry), canonicalJson(source), reason, by, at);
      const row = this.#rows(`SELECT MAX(seq) AS s FROM local_rule_acts`)[0];
      const seq = Number(row ? row.s : 0);
      return { ok: true, rule: ruleId(seq), state: "drafted", at };
    });
  }

  /* R10: `jurisdictions.validate`'s errors for the entry, over a profile holding it alone in its section, its `basis`
     (the draft's day) and `status` (`researched`) supplied here; the view's other sections the entry may name (kinds,
     offices, laws, closure lists, computations) are copied in so its references resolve, and only errors under the
     entry's own path are answered. */
  /** @param {string} section @param {unknown} entry @param {View | null} view @param {string} at @returns {ValidationError[]} */
  #entryErrors(section, entry, view, at) {
    if (!isObj(entry)) return [{ path: `${section}[0]`, code: "VALUE_INVALID", detail: "the entry is an object" }];
    /** @type {JsonRecord} */
    const own = { ...(/** @type {JsonRecord} */ (entry)) };
    const when = own[EFFECTIVE_FROM];
    delete own[EFFECTIVE_FROM];
    const dated = isDay(when) ? [] : [{ path: `${section}[0].${EFFECTIVE_FROM}`, code: "VALUE_INVALID",
      detail: localize("local-facts.rules.effective_from_is_a_day", "effective_from is the day the rule takes effect, as YYYY-MM-DD") }];
    /** @type {JsonRecord} */
    const p = { id: "group-rule", name: word("local-facts.group_rule"), covers: ["the team"], test: !!(isObj(view) && view.test) };
    if (isObj(view)) { const vr = /** @type {Fields} */ (view); for (const s of CONTEXT_SECTIONS) if (vr[s] !== undefined && s !== section) p[s] = untagged(/** @type {JsonValue} */ (vr[s])); }
    p[section] = [{ ...clone(own), status: "researched", basis: this.#day(view ?? undefined, at) }];
    let v;
    try { v = this.validate(p); } catch (e) { return [...dated, { path: `${section}[0]`, code: "VALUE_INVALID", detail: String(e && e instanceof Error ? e.message : e).slice(0, 200) }]; }
    if (!v || v.ok) return dated;
    const mine = `${section}[0]`;
    return dated.concat((v.errors || []).filter((e) => typeof e.path === "string" && (e.path === mine || e.path.startsWith(`${mine}.`) || e.path.startsWith(`${mine}[`))));
  }

  /* ===================================================================== *
   * R11: ruleConfirm
   * ===================================================================== */

  /* R11: the tier of the `action_kinds` kind a rule's `applies_to` names in the active view: 1, 2, 3, or null when
     undetermined (a `claim` rule, a kind the view lacks or gives no tier; a legal fact naming no kind). A legal fact
     naming several kinds reads Tier 1 only when every one is Tier 1. */
  /** @param {GroupRule} r @param {Combined} [view] @returns {number | null} */
  #tier(r, view = undefined) {
    const c = view === undefined ? this.#combined() : view;
    /** @type {readonly ActionKind[]} */
    const kinds = c && c.ok && c.view && isList(c.view.action_kinds) ? c.view.action_kinds : [];
    /** @param {unknown} k @returns {number | null} */
    const tierOf = (k) => { const e = kinds.find((x) => x.kind === k); return e && typeof e.tier === "number" && [1, 2, 3].includes(e.tier) ? e.tier : null; };
    const entry = isObj(r.entry) ? r.entry : {};
    const named = r.section === "deadlines" ? (entry.applies_to === "claim" ? [] : [entry.applies_to])
      : (isList(entry.applies_to) ? [...entry.applies_to] : []);
    if (!named.length) return null;
    const tiers = named.map(tierOf);
    if (tiers.some((t) => t === null)) return null;
    return Math.max(...tiers.filter((t) => t !== null));
  }

  /** R11: a member other than the drafter confirms a drafted rule. Refusals in order: MACHINE_CANNOT_CONFIRM (by the
   *  caller, `machineRefusal`), NO_SUCH_GROUP_RULE, RULE_SELF_CONFIRM, RULE_NOT_DRAFTED, RULE_NEEDS_QUALIFICATION. A Tier 1
   *  rule asks no statement and records none given.
   *  @param {Fields} b @param {(by: unknown) => Refusal | null} machineRefusal
   *  @returns {{ ok: true, rule: string, state: string, at: string, tier: number | null, with_statement: boolean } | Refusal} */
  ruleConfirm(b, machineRefusal) {
    const machine = machineRefusal(b.by);
    if (machine) return machine;
    const r = namesMember(b.viewer) || b.viewer === undefined || b.viewer === null ? this.#rule(b.rule) : null;
    if (!r) return noSuchRule(b.rule);
    /* DEC-49 REGION is-rule-other */
    if (who(r.drafter) === who(b.by))
      return refusal("RULE_SELF_CONFIRM", "a rule is confirmed by a member other than its drafter.", { rule: r.rule });
    /* END DEC-49 REGION is-rule-other */
    /* DEC-49 REGION is-rule-drafted */
    if (r.state !== "drafted")
      return refusal("RULE_NOT_DRAFTED", `the rule is ${r.state}; only a drafted rule is confirmed.`, { rule: r.rule, state: r.state });
    /* END DEC-49 REGION is-rule-drafted */
    const tier = this.#tier(r);
    const statement = str(b.statement);
    const needs = tier !== 1;
    /* DEC-49 REGION is-rule-qualified */
    if (needs && (!statement || statement.length > RULE_STATEMENT_MAX))
      return refusal("RULE_NEEDS_QUALIFICATION", `a rule of tier ${tier ?? "undetermined"} is confirmed by a professional, `
                     + `who states her qualification in 1 to ${RULE_STATEMENT_MAX} characters.`,
                     { rule: r.rule, tier, max: RULE_STATEMENT_MAX });
    /* END DEC-49 REGION is-rule-qualified */
    const at = this.instant();
    const by = str(b.by);
    return this.record.transact(() => {
      this.sql.exec(`INSERT INTO local_rule_acts (draft_seq, act, section, entry_json, source_json, reason, statement, by_member, at)
                     VALUES (?, 'confirm', NULL, NULL, NULL, NULL, ?, ?, ?)`,
                    r.seq, needs ? statement : null, by, at);
      return { ok: true, rule: r.rule, state: "confirmed", at, tier, with_statement: needs };
    });
  }

  /* ===================================================================== *
   * R12: groupRules
   * ===================================================================== */

  /** R12: the group's rules with their state, source, drafter, confirmer, dates and (confirmed with one) the
   *  statement, to a viewer naming a member; any other viewer is answered none. R19: each row also says what it is for:
   *  `applies_to` (the kind id, or a legal fact's list, the entry names; null when it names none), `tier` (R11's read of
   *  it in the active view: 1, 2, 3 or null) and `source` as `{captureSha, extent}`. Writes nothing; never throws.
   *  @param {unknown} a @returns {{ ok: true, rules: GroupRuleRow[], count: number, why?: string } | Refusal} */
  groupRules(a = {}) {
    try {
      const b = isObj(a) ? a : {};
      if (b.section !== undefined && b.section !== null && b.section !== "deadlines" && b.section !== "legal_facts") return sectionRefusal(b.section);
      if (!namesMember(b.viewer)) return { ok: true, rules: [], count: 0 };
      const view = this.#combined();
      const rules = this.#rules().filter((r) => !b.section || r.section === b.section).map((r) => ({
        rule: r.rule, section: r.section, state: r.state, entry: r.entry, source: r.source, reason: r.reason,
        applies_to: isObj(r.entry) && r.entry.applies_to !== undefined ? clone(r.entry.applies_to) : null,
        tier: isObj(r.entry) ? this.#tier(r, view) : null,
        drafter: r.drafter, drafted_at: r.drafted_at,
        confirmer: r.confirmation ? r.confirmation.by : null, confirmed_at: r.confirmation ? r.confirmation.at : null,
        ...(r.confirmation && r.confirmation.statement ? { statement: r.confirmation.statement } : {}),
        ...(r.withdrawal ? { withdrawn: { ...r.withdrawal } } : {}),
      }));
      return { ok: true, rules, count: rules.length };
    } catch (e) {
      return { ok: true, rules: [], count: 0, why: word("local-facts.why.undetermined_rules_read", { entry: String(e && e instanceof Error ? e.message : e).slice(0, 200) }) };
    }
  }

  /* ===================================================================== *
   * R18: ruleFields
   * ===================================================================== */

  /** R18: the fields an entry of `section` carries, each `{field, required, kind, choices?}` in `jurisdictions`' order
   *  (`effective_from` last), to a viewer naming a member; any other viewer is answered none. `applies_to`'s choices are
   *  the active view's `action_kinds` ids (a deadline's also `claim`, which `jurisdictions` accepts); the rest are the
   *  vocabularies `jurisdictions` freezes. An unknown `section` is R17's refusal. Writes nothing; never throws.
   *  @param {unknown} a @returns {{ ok: true, section: string | null, fields: FieldRow[], count: number, why?: string } | Refusal} */
  ruleFields(a = {}) {
    const b0 = isObj(a) ? a : {};
    try {
      const b = b0;
      if (b.section !== "deadlines" && b.section !== "legal_facts") return sectionRefusal(b.section);
      if (!namesMember(b.viewer)) return { ok: true, section: b.section, fields: [], count: 0 };
      const c = this.#combined();
      const ids = c && c.ok && c.view && isList(c.view.action_kinds)
        ? c.view.action_kinds.filter((k) => isObj(k) && typeof k.kind === "string").map((k) => String(k.kind)) : [];
      const kinds = b.section === "deadlines" ? ["claim", ...ids.filter((k) => k !== "claim")] : ids;
      const fields = RULE_FIELDS[b.section].map((f) => ({ field: f.field, required: f.required, kind: f.kind,
        ...("many" in f && f.many ? { many: true } : {}), ...(!("choices" in f) ? {} : { choices: [...(f.choices === null ? kinds : f.choices)] }) }));
      return { ok: true, section: b.section, fields, count: fields.length };
    } catch (e) {
      return { ok: true, section: typeof b0.section === "string" ? b0.section : null, fields: [], count: 0,
               why: word("local-facts.why.undetermined_rules_read", { entry: String(e && e instanceof Error ? e.message : e).slice(0, 200) }) };
    }
  }

  /* ===================================================================== *
   * R13: ruleWithdraw, ruleOffer
   * ===================================================================== */

  /** R13: any member withdraws a rule with a reason; kept, never deleted; it leaves `governingView` from then on.
   *  Refusals: MACHINE_CANNOT_DRAFT_RULE (R14), NO_SUCH_GROUP_RULE, RULE_NO_REASON; a repeat answers `already: true`.
   *  @param {unknown} a @returns {{ ok: true, rule: string, state: string, already: boolean, at: string } | Refusal} */
  ruleWithdraw(a = {}) {
    const b = isObj(a) ? a : {};
    const machine = machineRuleRefusal(b.by);
    if (machine) return machine;
    const r = namesMember(b.viewer) || b.viewer === undefined || b.viewer === null ? this.#rule(b.rule) : null;
    if (!r) return noSuchRule(b.rule);
    const reason = str(b.reason);
    const noReason = reasonRefusal(reason);
    if (noReason) return noReason;
    if (r.withdrawal) return { ok: true, rule: r.rule, state: "withdrawn", already: true, at: r.withdrawal.at };
    const at = this.instant();
    const by = str(b.by);
    return this.record.transact(() => {
      this.sql.exec(`INSERT INTO local_rule_acts (draft_seq, act, section, entry_json, source_json, reason, statement, by_member, at)
                     VALUES (?, 'withdraw', NULL, NULL, NULL, ?, NULL, ?, ?)`, r.seq, reason, by, at);
      return { ok: true, rule: r.rule, state: "withdrawn", already: false, at };
    });
  }

  /** R13: a confirmed, unwithdrawn rule as canonical bytes with their digest, for a member to carry to the shared
   *  profile's maintainers: its section, entry, primary source and `confirmed: {at, with_statement}`. It never carries
   *  the statement's words or a handle; the instance transmits nothing. Refusals: NO_SUCH_GROUP_RULE (also to a viewer not
   *  naming a member), RULE_NOT_CONFIRMED. Writes nothing.
   *  @param {unknown} a @returns {{ ok: true, rule: string, offer: { section: string, entry: JsonValue, source: JsonValue, confirmed: { at: string, with_statement: boolean } }, bytes: string | undefined, digest: string, note: string } | Refusal} */
  ruleOffer(a = {}) {
    const b = isObj(a) ? a : {};
    const r = namesMember(b.viewer) ? this.#rule(b.rule) : null;
    if (!r) return noSuchRule(b.rule);
    /* DEC-49 REGION is-rule-confirmed */
    if (r.state !== "confirmed")
      return refusal("RULE_NOT_CONFIRMED", localize("local-facts.rules.the_rule_is_state_only", "the rule is {state}; only a confirmed rule the team still applies is offered.", { state: String(r.state) }),
                     { rule: r.rule, state: r.state });
    /* END DEC-49 REGION is-rule-confirmed */
    const offer = { section: r.section, entry: r.entry, source: r.source,
                    confirmed: { at: r.confirmation ? r.confirmation.at : "", with_statement: !!(r.confirmation && r.confirmation.statement) } };
    const bytes = canonicalJson(offer);
    return { ok: true, rule: r.rule, offer, bytes, digest: sha256HexSync(bytes),
             note: word("local-facts.note.carry_bytes_shared") };
  }
}

/* DEC-49: a code several acts answer is minted at one site, its own function here. */

/* R10, R13, R14: drafting and withdrawing a rule are a named member's acts. */
/** @param {unknown} by @returns {Refusal | null} */
function machineRuleRefusal(by) {
  /* DEC-49 REGION is-rule-member */
  if (str(by) && !isMachineIdentity(str(by))) return null;
  return refusal("MACHINE_CANNOT_DRAFT_RULE", word("refusal.MACHINE_CANNOT_DRAFT_RULE"));
  /* END DEC-49 REGION is-rule-member */
}

/* R10, R12, R17: a section that is neither `deadlines` nor `legal_facts`, given to a draft or to the read of the group's
   rules; the one builder of RULE_SECTION_UNKNOWN, so both answer the same refusal. */
/** @param {unknown} section @returns {Refusal} */
function sectionRefusal(section) {
  /* DEC-49 REGION is-rule-section */
  return refusal("RULE_SECTION_UNKNOWN", localize("local-facts.rules.a_teams_rule_is_drafted", "a team's rule is drafted in {RULE_SECTIONS}.", { RULE_SECTIONS: String(RULE_SECTIONS.join(" or ")) }),
                 { section: typeof section === "string" ? section.slice(0, 40) : null, sections: [...RULE_SECTIONS] });
  /* END DEC-49 REGION is-rule-section */
}

/* R10, R13: a reason of 1 to 500 characters. */
/** @param {string} reason @returns {Refusal | null} */
function reasonRefusal(reason) {
  /* DEC-49 REGION is-rule-reason */
  if (reason && reason.length <= RULE_REASON_MAX) return null;
  return refusal("RULE_NO_REASON", `say why, in 1 to ${RULE_REASON_MAX} characters.`, { max: RULE_REASON_MAX });
  /* END DEC-49 REGION is-rule-reason */
}

/* R11, R13: no rule of the group's by that id, or none the viewer may see (R11's NO_SUCH_RULE, owner-prefixed as K231:
   `action-clocks` answers a bare NO_SUCH_RULE for a profile's deadline). */
/** @param {unknown} id @returns {Refusal} */
function noSuchRule(id) {
  /* DEC-49 REGION is-rule-named */
  return refusal("NO_SUCH_GROUP_RULE", localize("local-facts.rules.the_team_holds_no_rule", "the team holds no rule of its own by that id."),
                 { rule: typeof id === "string" ? id.slice(0, 40) : null });
  /* END DEC-49 REGION is-rule-named */
}
