/* events: the uses of a power (T35-28; R43–R48). An act of discretion and a waiver (POLICIES L3 PO6, PO7) and an
   accreditation assessment (STANDARDS L3 ST8) are events of their own kinds, each with a facet held beside it: the
   provision it rests on as an opaque `standards` key (checked for shape only; events does not use standards, P4), the
   reason as the record states it or "none", the outcome, a waiver's scope, conditions and expiry, an assessment's unmet
   items. Every reason, outcome and scope is a cited passage of a capture: nothing here, member or machine, holds a reason
   the record does not state. Its words are read from the record (`content`'s passage text), never taken from a caller.
   A facet is never edited; a use recorded wrongly is withdrawn and stays readable. `usesOf` answers the held uses a
   viewer may see: a population, never a census (§6B.5). The question an act was recorded under is kept beside its row
   and shown only to a viewer who may see that inquiry (R48). */
import { readDate } from "./time.mjs";
import { noSha } from "../extraction/index.mjs";
import { canonicalExtent } from "../content/index.mjs";
import { isMachineIdentity } from "../record-grammar/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { Kernel, Refusal, RefusalExtra, TxRefusal, NoSuchEvent, NoSuchDatedFact, EventWritten, EventView, When, Given } from './index.mjs' */
/** @import { StatedDate, BadDate } from './time.mjs' */
/** @import { JsonValue } from '../record-core/index.mjs' */

/* ---- the kinds these acts take and answer ---- */

/**
 * A provision key as held: a standard and, optionally, a portion of it (null when none).
 * @typedef {{standard: string, portion: string | null}} ProvisionKey
 * @bound standard, portion: non-blank, at most 200 characters
 */
/**
 * A refusal these acts answer: the module's refusal (`ok: false`, its code in `reason`, one sentence in `detail`), with
 * what these acts add beside it.
 * @typedef {Refusal & UseRefusalOwn} UseRefusal
 */
/** What these acts add beside a refusal. @typedef {{outcomes?: string[], field?: string, provision?: ProvisionKey}} UseRefusalOwn */
/** The fields a refusal adds. @typedef {RefusalExtra & UseRefusalOwn} UseRefusalExtra */
/**
 * `extraction`'s one answer to "no capture named" (`noSha`), handed on as given (`ok` false; boolean is what its code
 * now states); its kind is extraction's, once converted.
 * @typedef {{ok: boolean, reason: string, code: string, check: string | null, translation: string, detail: string}} NoShaAnswer
 */
/**
 * A cited passage as checked: the capture, its home bundle, the extent in content's canonical form and as given.
 * @typedef {{capture_sha: string, bundle_id: string, extent: string | undefined, raw: Given}} Citation
 */
/** A cited passage checked (a refusal, its own or another module's, carries no `cite`). @typedef {{ok: true, cite: Citation}} Cited */
/** A citation as `event_uses` and `event_unmet` hold it (JSON this file writes). @typedef {{readonly capture_sha: string, readonly bundle_id: string, readonly extent: string, readonly content_id: string | null}} StoredCite */
/** A row of `event_uses` (schema.mjs). @typedef {{readonly event_id: string, readonly kind: string, readonly provision_standard: string | null, readonly provision_portion: string | null, readonly reason_stated: number | null, readonly reason: string | null, readonly outcome: string | null, readonly outcome_cite: string | null, readonly scope: string | null, readonly conditions: string | null, readonly expiry: string | null, readonly question: string | null, readonly by_actor: string | null, readonly at: string, readonly withdrawn: number, readonly withdrawn_actor: string | null, readonly withdrawn_at: string | null, readonly withdrawn_why: string | null}} UseRow */
/** A cited passage as a facet reads it: withheld from a viewer who may not see its bundle, else its words. @typedef {{withheld?: true, capture_sha?: string, extent?: JsonValue, words?: string | null}} CiteRead */
/** A provision as a facet reads it: its portion only where one is held. @typedef {{standard: string, portion?: string}} ProvisionRead */
/**
 * R45, R48: a use's facet as read by one viewer. Its members past `provision_says` are set as the kind of use has them;
 * `withdrawn`, `by` and `at` always, `question` unless the viewer may not see the inquiry.
 * @typedef {Object} UseFacet
 * @property {string} kind
 * @property {ProvisionRead | null} provision
 * @property {string} [provision_says] when no provision is held
 * @property {{provision: ProvisionRead, extent: CiteRead | null}[]} [unmet] an assessment's
 * @property {string} [says]
 * @property {CiteRead | "none" | null} [stated_reason] an act of discretion's or a waiver's
 * @property {{value: string | null, extent: CiteRead | null}} [outcome] an act of discretion's or a waiver's
 * @property {CiteRead | null} [scope] a waiver's
 * @property {(CiteRead | null)[]} [conditions] a waiver's
 * @property {StatedDate | null} [expiry] a waiver's
 * @property {{by: string | null, at: string | null, reason: string | null} | null} [withdrawn]
 * @property {string | null} [question]
 * @property {string | null} [by]
 * @property {string} [at]
 */
/**
 * R43: what `recordDiscretion` is given.
 * @typedef {{kind?: unknown, provision?: unknown, statedReason?: unknown, outcome?: unknown, attestations?: unknown, participants?: unknown, scope?: unknown, conditions?: unknown, expiry?: unknown, question?: unknown, by?: unknown}} DiscretionArgs
 */
/** R44: what `recordAssessment` is given. @typedef {{provision?: unknown, unmet?: unknown, attestations?: unknown, participants?: unknown, question?: unknown, by?: unknown}} AssessmentArgs */
/** R45: what `withdrawUse` is given. @typedef {{eventId?: unknown, reason?: unknown, by?: unknown}} WithdrawArgs */
/** R45: a use withdrawn, or already withdrawn. @typedef {{ok: true, already?: true, event_id: string, withdrawn: {by: string | null, at: string | null, reason: string | null}}} UseWithdrawn */
/**
 * R46: what `usesOf` is asked.
 * @typedef {{provision?: unknown, decider?: unknown, subject?: unknown, kinds?: unknown, from?: unknown, to?: unknown, after?: unknown, limit?: unknown, viewer?: unknown}} UsesQuery
 */
/** R46: a held use as listed: its event as read, its when apart from a when read undetermined (one placed nowhere is marked `placed_nowhere: true`). @typedef {EventView & {when: When | null, when_read?: When | "undetermined" | null}} UseListed */
/** A listed use as `usesOf` sorts it: placed nowhere or not. @typedef {{readonly event_id: string, readonly placed_nowhere?: boolean}} MaybeNowhere */
/**
 * R46: the population of held uses a viewer may see, a page of it.
 * @typedef {{ok: true, items: UseListed[], placed_nowhere: UseListed[], count: number, limit: number, truncated: boolean, next: string | null, population: string}} UsesPage
 */
/** An act's answer: written, or refused. @typedef {EventWritten | {id: string} | TxRefusal | UseRefusal | NoSuchEvent | NoSuchDatedFact | NoShaAnswer} UseRecorded */

/** The kinds of a use of a power. @type {readonly string[]} */
export const USE_KINDS = Object.freeze(["discretion", "waiver", "assessment"]);
/** The outcomes an act of discretion or a waiver states. @type {readonly string[]} */
export const OUTCOMES = Object.freeze(["granted", "denied", "partly_granted", "other"]);
/** The most characters a provision key's standard or portion holds. @type {number} */
export const PROVISION_MAX = 200;
/** The most characters of a cited passage's words a facet quotes. @type {number} */
export const WORDS_MAX = 300;
/** What a list of uses is: a population, never a census. @type {string} */
export const POPULATION = word("events.population");

/** @param {unknown} v @returns {v is Given} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {boolean} */
const said = (v) => typeof v === "string" && v.trim() !== "";
/** @param {string} reason @param {string} detail @param {UseRefusalExtra} [extra] @returns {UseRefusal} */
const refuse = (reason, detail, extra = {}) => ({ ok: false, reason, detail, ...extra });
/** @param {string | null} s @returns {unknown} */
const json = (s) => { try { return JSON.parse(String(s)); } catch { return null; } };
/** @param {unknown} v @returns {boolean} */
const given = (v) => v !== undefined && v !== null;
/** A thrown value's `message`, read as `e.message` reads it (a primitive states none).
 *  @param {unknown} e @returns {unknown} */
const messageOf = (e) => (typeof e === "object" || typeof e === "function") && e !== null && "message" in e ? e.message : undefined;

/* ---- Terms ---- */

/**
 * A provision key `{standard, portion?}`, each a non-blank string of at most 200 characters and nothing else, held as
 * given; null when it is not one. Its meaning is never read here.
 * @param {unknown} p
 * @returns {ProvisionKey | null}
 */
export function provisionKey(p) {
  if (!isObj(p) || Object.keys(p).some((k) => k !== "standard" && k !== "portion")) return null;
  /** @param {string} s @returns {boolean} */
  const ok = (s) => said(s) && s.length <= PROVISION_MAX;
  const standard = p.standard, portion = p.portion;
  if (!(typeof standard === "string" && ok(standard)) || (given(portion) && !(typeof portion === "string" && ok(portion)))) return null;
  return { standard, portion: typeof portion === "string" && ok(portion) ? portion : null };
}
/** @param {string} what @returns {UseRefusal} */
const malformed = (what) => refuse("PROVISION_MALFORMED",
  localize("events.uses.what_is_a_provision_key", "{what} is a provision key: a standard and, optionally, a portion of it, each a non-blank text of at most {max} characters", { what: String(what), max: String(PROVISION_MAX) }));

/* A cited passage `{captureSha, extent}` (a found match's own `capture_sha` taken alike, K1941), refused as R1 refuses an
   extent; the citation held is `{capture_sha, bundle_id, extent}`, the extent canonical. */
/** @param {Kernel} k @param {unknown} c @param {string} by @param {string} what @returns {Cited | UseRefusal | Refusal | NoShaAnswer} */
function citation(k, c, by, what) {
  if (!isObj(c)) return refuse("NO_EXTENT", localize("events.uses.what_is_a_passage_of", "{what} is a passage of a captured document, given by the document's capture sha256 and the extent within it", { what: String(what) }));
  const sha = c.captureSha ?? c.capture_sha;
  if (!(typeof sha === "string" && said(sha))) return noSha(localize("events.uses.what_names_the_captured_document", "{what} names the captured document that states it, by its capture sha256", { what: String(what) }));
  const held = k.heldCapture(sha, by);
  if (!held) return refuse("CAPTURE_NOT_HELD", localize("events.uses.the_record_holds_no_such", "the record holds no such capture you can see"));
  if (!isObj(c.extent)) return refuse("NO_EXTENT", localize("events.uses.what_names_the_extent_of", "{what} names the extent of the capture that states it", { what: String(what) }));
  const bad = k.extentRefusal(held.sha, c.extent);
  if (bad) return bad;
  return { ok: true, cite: { capture_sha: held.sha, bundle_id: held.bundleId, extent: canonicalExtent(c.extent), raw: c.extent } };
}
/* The passage named by an object holding it as `extent: {captureSha, extent}` or beside its own keys (a match spread). */
/** @param {Given} o @returns {Given} */
const passageOf = (o) => (isObj(o.extent) && (o.extent.captureSha !== undefined || o.extent.capture_sha !== undefined) ? o.extent
  : { captureSha: o.captureSha ?? o.capture_sha, extent: o.extent });

/* The citation as stored: minted once through content (find or mint), so its words are read from the record later. */
/** @param {Kernel} k @param {Citation | null | undefined} cite @param {string} by @returns {string | null} */
function stored(k, cite, by) {
  if (!cite) return null;
  const content_id = k.mint({ bundleId: cite.bundle_id, captureSha: cite.capture_sha, extent: cite.raw, by });
  return JSON.stringify({ capture_sha: cite.capture_sha, bundle_id: cite.bundle_id, extent: cite.extent, content_id });
}

/* R48: the question named, or a refusal; an absent and an unseen inquiry are answered alike. */
/** @param {Kernel} k @param {unknown} q @param {string} by @returns {{ok: true, id: string | null} | UseRefusal} */
function questionOf(k, q, by) {
  if (!given(q)) return { ok: true, id: null };
  if (typeof q === "string" && said(q) && k.questionSeen(q.trim(), by)) return { ok: true, id: q.trim() };
  return refuse("QUESTION_NOT_HELD", localize("events.uses.no_question_with_that_id", "no question with that id is held where you can see it; a question is an inquiry the record holds"));
}

/** @param {unknown} by @returns {boolean} */
const member = (by) => said(by) && !isMachineIdentity(by);
/** @returns {UseRefusal} */
const memberOnly = () => refuse("MEMBER_ACT_ONLY", localize("events.uses.only_a_member_records_a", "only a member records a use of a power; the machine proposes one, never records it (K1443)"));

/* ---- R43: an act of discretion or a waiver ---- */

/**
 * R43: an act of discretion or a waiver, held as an event with its facet.
 * @param {Kernel} k the instance's kernel (index.mjs)
 * @param {DiscretionArgs} [args]
 * @returns {UseRecorded}
 */
export function recordDiscretion(k, { kind, provision, statedReason, outcome, attestations, participants, scope, conditions,
                                      expiry, question, by = null } = {}) {
  if (kind !== "discretion" && kind !== "waiver")
    return refuse("KIND_NOT_DISCRETION", localize("events.uses.recorddiscretion_holds_an_act_of", "recordDiscretion holds an act of discretion (discretion) or a waiver (waiver)"), { kinds: ["discretion", "waiver"] });
  if (typeof by !== "string" || !member(by)) return memberOnly();
  const c = k.checkCreate({ kind, attestations, participants, by });
  if (!c.ok) return c;
  /** @type {ProvisionKey | null} */
  let prov = null;
  if (given(provision)) { prov = provisionKey(provision); if (!prov) return malformed(localize("events.uses.the_provision", "the provision")); }
  if (!given(statedReason) || (typeof statedReason === "string" && statedReason !== "none"))
    return refuse("STATED_REASON_MISSING", localize("events.uses.the_stated_reason_is_a", "the stated reason is a passage of a captured document that states it, or \"none\" when the record states none"));
  /** @type {Cited | UseRefusal | Refusal | NoShaAnswer | null} */
  let reason = null;
  if (statedReason !== "none") { reason = citation(k, statedReason, by, localize("events.uses.the_stated_reason", "the stated reason")); if (!reason.ok || !("cite" in reason)) return reason; }
  if (!isObj(outcome) || !(typeof outcome.value === "string" && OUTCOMES.includes(outcome.value)))
    return refuse("OUTCOME_UNKNOWN", localize("events.uses.an_outcome_is_one_of", "an outcome is one of {OUTCOMES}, with the passage stating it", { OUTCOMES: String(OUTCOMES.join(", ")) }), { outcomes: [...OUTCOMES] });
  const outcomeValue = outcome.value;
  const out = citation(k, passageOf(outcome), by, localize("events.uses.the_outcome", "the outcome"));
  if (!out.ok || !("cite" in out)) return out;
  const q = questionOf(k, question, by);
  if (!q.ok) return q;
  /** @type {Cited | UseRefusal | Refusal | NoShaAnswer | null} */
  let sc = null;
  /** @type {Cited[]} */
  const conds = [];
  /** @type {StatedDate | BadDate | null} */
  let exp = null;
  if (kind === "waiver") {
    if (!given(scope)) return refuse("WAIVER_NO_SCOPE", localize("events.uses.a_waiver_names_the_passage", "a waiver names the passage stating what is waived and for whom"));
    sc = citation(k, scope, by, localize("events.uses.the_waiver_s_scope", "the waiver's scope"));
    if (!sc.ok || !("cite" in sc)) return sc;
    if (given(conditions) && !Array.isArray(conditions)) return refuse("NO_EXTENT", localize("events.uses.a_waiver_s_conditions_are", "a waiver's conditions are a list of cited passages, empty for none"));
    for (const x of isList(conditions) ? conditions : []) { const r = citation(k, x, by, localize("events.uses.a_condition", "a condition")); if (!r.ok || !("cite" in r)) return r; conds.push(r); }
    if (given(expiry)) { const d = readDate(expiry, k.zone()); if (d.bad) return refuse("BAD_DATE", d.bad); exp = d; }
  } else {
    /** @type {[string, unknown][]} */
    const fields = [["scope", scope], ["conditions", conditions], ["expiry", expiry]];
    for (const [field, v] of fields)
      if (given(v)) return refuse("FIELD_NOT_FOR_KIND", localize("events.uses.field_is_a_waivers_an", "{field} is a waiver's; an act of discretion holds none", { field: String(field) }), { field });
  }
  return k.writeEvent(c, (eventId) => k.insert("event_uses", { event_id: eventId, kind,
    provision_standard: prov ? prov.standard : null, provision_portion: prov ? prov.portion : null,
    reason_stated: reason ? 1 : 0, reason: stored(k, reason && reason.cite, by), outcome: outcomeValue,
    outcome_cite: stored(k, out.cite, by), scope: sc ? stored(k, sc.cite, by) : null,
    conditions: kind === "waiver" ? JSON.stringify(conds.map((x) => json(stored(k, x.cite, by)))) : null,
    expiry: exp ? JSON.stringify(exp) : null, question: q.id, by_actor: k.stamp(by), at: k.now(), withdrawn: 0 }));
}

/* ---- R44: an accreditation or certification assessment ---- */

/**
 * R44: an accreditation or certification assessment, held as an event with the standards it found unmet.
 * @param {Kernel} k the instance's kernel (index.mjs)
 * @param {AssessmentArgs} [args]
 * @returns {UseRecorded}
 */
export function recordAssessment(k, { provision, unmet, attestations, participants, question, by = null } = {}) {
  if (typeof by !== "string" || !member(by)) return memberOnly();
  const c = k.checkCreate({ kind: "assessment", attestations, participants, by });
  if (!c.ok) return c;
  const prov = provisionKey(provision);
  if (!prov) return malformed(localize("events.uses.the_standard_assessed_against", "the standard assessed against"));
  if (given(unmet) && !Array.isArray(unmet)) return malformed(localize("events.uses.each_unmet_item_s_provision", "each unmet item's provision (unmet is a list)"));
  const attesting = new Set(c.rows.map((r) => r.capture_sha).filter(Boolean));
  /** @type {{p: ProvisionKey, cite: Citation}[]} */
  const items = [];
  for (const u of isList(unmet) ? unmet : []) {
    const p = isObj(u) ? provisionKey(u.provision) : null;
    if (!p || !isObj(u)) return malformed(localize("events.uses.an_unmet_item_s_provision", "an unmet item's provision"));
    const at = passageOf(u);
    if (!given(at.extent) && !given(at.captureSha)) return refuse("UNMET_NOT_CITED", localize("events.uses.each_unmet_item_cites_the", "each unmet item cites the passage of an attesting capture stating it unmet"), { provision: p });
    const r = citation(k, at, by, localize("events.uses.an_unmet_item", "an unmet item"));
    if (!r.ok || !("cite" in r)) return r;
    if (!attesting.has(r.cite.capture_sha))
      return refuse("EXTENT_NOT_IN_CAPTURE", localize("events.uses.an_unmet_item_is_cited", "an unmet item is cited in a capture that attests the assessment"), { provision: p });
    items.push({ p, cite: r.cite });
  }
  const q = questionOf(k, question, by);
  if (!q.ok) return q;
  return k.writeEvent(c, (eventId) => {
    k.insert("event_uses", { event_id: eventId, kind: "assessment", provision_standard: prov.standard, provision_portion: prov.portion,
      reason_stated: null, reason: null, outcome: null, outcome_cite: null, scope: null, conditions: null, expiry: null,
      question: q.id, by_actor: k.stamp(by), at: k.now(), withdrawn: 0 });
    for (const it of items) k.insert("event_unmet", { event_id: eventId, provision_standard: it.p.standard,
      provision_portion: it.p.portion, cite: stored(k, it.cite, by) });
  });
}

/* ---- R45: withdrawal, never an edit ---- */

/**
 * R45: a use recorded wrongly, withdrawn with why; it stays readable.
 * @param {Kernel} k the instance's kernel (index.mjs)
 * @param {WithdrawArgs} [args]
 * @returns {UseWithdrawn | UseRefusal | NoSuchEvent}
 */
export function withdrawUse(k, { eventId, reason, by = null } = {}) {
  if (!(typeof reason === "string" && said(reason))) return refuse("NO_REASON", localize("events.uses.a_withdrawal_says_why_the", "a withdrawal says why the use was recorded wrongly; it is kept beside it"));
  const id = k.resolve(eventId);
  if (!id) return k.noSuchEvent(eventId ?? null);
  const u = /** @type {UseRow | null} */ (k.one(`SELECT * FROM event_uses WHERE event_id=?`, id));
  if (!u) return refuse("KIND_NOT_DISCRETION", localize("events.uses.only_a_use_of_a", "only a use of a power (discretion, waiver, assessment) is withdrawn this way"), { event_id: id });
  if (u.withdrawn) return { ok: true, already: true, event_id: id, withdrawn: { by: u.withdrawn_actor, at: u.withdrawn_at, reason: u.withdrawn_why } };
  const at = k.now(), why = reason.trim().slice(0, 2000);
  k.rows(`UPDATE event_uses SET withdrawn=1, withdrawn_actor=?, withdrawn_at=?, withdrawn_why=? WHERE event_id=?`, k.stamp(by), at, why, id);
  return { ok: true, event_id: id, withdrawn: { by: k.stamp(by), at, reason: why } };
}

/* ---- R45, R48: the facet as read ---- */

/** @param {string} s @returns {string} */
const cut = (s) => (s.length <= WORDS_MAX ? s : `${s.slice(0, WORDS_MAX).replace(/\s+\S*$/, "")}…`);
/** @type {{readonly [outcome: string]: string}} */
const OUTCOME_WORDS = { granted: word("events.outcome.granted"), denied: word("events.outcome.denied"), partly_granted: word("events.outcome.partly_granted"), other: word("events.outcome.other") };

/**
 * The facet of a use event for a viewer, or null for an event that is no use. `view` is the event as read (its `when`
 * and participants), so the facet says only what that reader may see.
 * @param {Kernel} k the instance's kernel (index.mjs)
 * @param {string} eventId
 * @param {unknown} viewer
 * @param {EventView} view
 * @returns {UseFacet | null}
 */
export function facetOf(k, eventId, viewer, view) {
  const u = /** @type {UseRow | null} */ (k.one(`SELECT * FROM event_uses WHERE event_id=?`, eventId));
  if (!u) return null;
  /** @param {string | null} b */
  const sees = (b) => k.sees(b, viewer);
  /** @param {string | StoredCite | null} s @returns {CiteRead | null} */
  const cite = (s) => {
    const c = /** @type {StoredCite | null} */ (typeof s === "string" ? json(s) : s);
    if (!c) return null;
    if (!sees(c.bundle_id)) return { withheld: true };
    const text = c.content_id ? k.passageText(c.content_id) : null;
    return { capture_sha: c.capture_sha, extent: /** @type {JsonValue} */ (json(c.extent)), words: typeof text === "string" && text.trim() ? cut(text.trim()) : null };
  };
  /** @param {CiteRead | null} c @returns {string} */
  const quoted = (c) => { const r = /** @type {CiteRead} */ (c); return r.withheld ? word("events.text.document_see") : r.words ? `“${r.words}”` : word("events.text.cited_passage_words"); };
  const parts = ((view && view.participants) || []).filter((p) => !p.superseded);
  /** @param {string} role @returns {string | null} */
  const who = (role) => { const p = parts.find((x) => x.role === role); return p ? k.entityLabel(p.entity_id, viewer) : null; };
  const decider = who("decider"), subject = who("subject");
  const w = view && isObj(view.when) ? view.when : null;
  const date = w && w.value ? w.value : word("events.text.date_recorded");
  const by = decider || word("duties.why.decider_recorded");
  const provision = u.provision_standard ? { standard: u.provision_standard, ...(u.provision_portion ? { portion: u.provision_portion } : {}) } : null;
  const provWords = provision ? `${provision.standard}${provision.portion ? ` ${provision.portion}` : ""}` : word("events.text.provision_recorded");
  /** @type {UseFacet} */
  const facet = { kind: u.kind, provision };
  if (!provision) facet.provision_says = word("events.text.provision_recorded");
  if (u.kind === "assessment") {
    const unmet = k.rows(`SELECT * FROM event_unmet WHERE event_id=? ORDER BY unmet_id`, eventId).map((row) => {
      const r = /** @type {{readonly unmet_id: number, readonly event_id: string, readonly provision_standard: string, readonly provision_portion: string | null, readonly cite: string}} a row of `event_unmet` */ (row);
      const provision = { standard: r.provision_standard, ...(r.provision_portion ? { portion: r.provision_portion } : {}) };
      return { provision, extent: cite(r.cite) };
    });
    const list = unmet.map((x) => `${x.provision.standard}${x.provision.portion ? ` ${x.provision.portion}` : ""}`);
    Object.assign(facet, { unmet, says: word("events.says.assessment_against", { subject: subject || word("events.says.subject_recorded"), by, date,
      standard: provWords, result: unmet.length ? word("events.text.found_unmet", { standards: list.join("; ") }) : word("events.says.standard_found_unmet") }) });
  } else {
    const reason = u.reason_stated ? cite(u.reason) : "none";
    const outcome = { value: u.outcome, extent: cite(u.outcome_cite) };
    const why = reason === "none" ? word("events.text.reason_stated") : word("events.text.reason_given", { reason: quoted(reason) });
    Object.assign(facet, { stated_reason: reason, outcome });
    if (u.kind === "discretion") facet.says = word("events.says.discretion_used", { by, date, why });
    else {
      const scope = cite(u.scope);
      const conditions = (/** @type {readonly (StoredCite | null)[] | null} */ (json(u.conditions)) || []).map(cite);
      const expiry = /** @type {StatedDate | null} */ (json(u.expiry));
      Object.assign(facet, { scope, conditions, expiry });
      facet.says = word("events.says.waiver_waived", { outcome: OUTCOME_WORDS[String(u.outcome)] || OUTCOME_WORDS["other"], by, date, why, scope: quoted(scope),
        conditions: conditions.length ? word("events.text.conditions_listed", { conditions: conditions.map(quoted).join("; ") }) : word("events.text.conditions_stated"),
        expiry: expiry ? word("events.text.expires_on", { date: String(expiry.value) }) : word("events.text.expiry_stated") });
    }
  }
  facet.withdrawn = u.withdrawn ? { by: u.withdrawn_actor, at: u.withdrawn_at, reason: u.withdrawn_why } : null;
  if (u.question == null) facet.question = null;
  else if (k.questionSeen(u.question, viewer)) facet.question = u.question;
  facet.by = u.by_actor; facet.at = u.at;
  return facet;
}

/* ---- R46: the population of held uses ---- */

/**
 * R46: the held uses a viewer may see, in order of their whens, a page at a time: a population, never a census.
 * @param {Kernel} k the instance's kernel (index.mjs)
 * @param {UsesQuery} [args]
 * @returns {UsesPage | UseRefusal}
 */
export function usesOf(k, { provision = null, decider = null, subject = null, kinds = null, from = null, to = null, after = null,
                            limit = null, viewer = null } = {}) {
  try {
    /** @type {readonly unknown[]} */
    const ks = isList(kinds) && kinds.length ? kinds : typeof kinds === "string" && kinds ? kinds.split(",").map((x) => x.trim()) : [...USE_KINDS];
    const off = ks.find((x) => !(typeof x === "string" && USE_KINDS.includes(x)));
    if (off !== undefined) return refuse("KIND_NOT_DISCRETION", localize("events.uses.a_use_is_one_of", "a use is one of {USE_KINDS}", { USE_KINDS: String(USE_KINDS.join(", ")) }), { kinds: [...USE_KINDS] });
    /** @type {ProvisionKey | null} */
    let prov = null;
    if (given(provision)) { prov = provisionKey(provision); if (!prov) return malformed(localize("events.uses.the_provision_asked_for", "the provision asked for")); }
    const where = [`e.alias_of IS NULL`, `u.withdrawn = 0`, `u.kind IN (${ks.map(() => "?").join(",")})`];
    /** @type {unknown[]} */
    const args = [...ks];
    if (prov) { where.push(`u.provision_standard = ?`); args.push(prov.standard); if (prov.portion) { where.push(`u.provision_portion = ?`); args.push(prov.portion); } }
    /** @type {[string, unknown][]} */
    const roles = [["decider", decider], ["subject", subject]];
    for (const [role, id] of roles) if (typeof id === "string" && said(id)) {
      where.push(`EXISTS (SELECT 1 FROM event_participants p WHERE p.event_id = u.event_id AND p.role = '${role}' AND p.entity_id = ? AND p.superseded_by IS NULL)`);
      args.push(id.trim());
    }
    const ids = k.rows(`SELECT u.event_id FROM event_uses u JOIN events e ON e.event_id = u.event_id WHERE ${where.join(" AND ")}`, ...args)
      .map((r) => /** @type {{readonly event_id: string}} */ (r).event_id);
    const views = ids.map((id) => k.eventView(id, viewer)).filter((v) => v !== null)
      .map((v) => { const listed = { ...v, when: isObj(v.when) ? v.when : null, ...(isObj(v.when) ? {} : { when_read: v.when }) }; return listed; });
    const r = k.range(views.filter((v) => v.when), from, to);
    if (r.bad !== undefined) return refuse("BAD_DATE", r.bad);
    const o = k.order([...r.items, ...views.filter((v) => !v.when)]);
    const all = [...o.placed, ...o.nowhere.map((v) => ({ ...v, placed_nowhere: true }))];
    const start = typeof after === "string" && said(after) ? all.findIndex((v) => v.event_id === after.trim()) + 1 : 0;
    const cap = k.clamp(limit), page = all.slice(start, start + cap + 1), shown = page.slice(0, cap), last = shown[shown.length - 1];
    return { ok: true, items: shown.filter((/** @type {MaybeNowhere} */ v) => !v.placed_nowhere), placed_nowhere: shown.filter((/** @type {MaybeNowhere} */ v) => v.placed_nowhere),
             count: shown.length, limit: cap, truncated: page.length > cap,
             next: page.length > cap && last ? last.event_id : null, population: POPULATION };
  } catch (e) { return refuse("USES_UNREADABLE", String(e && messageOf(e) || e).slice(0, 200)); }
}
