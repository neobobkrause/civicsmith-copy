/* reading-guides — what to look for in one kind of document (requirements: `build/requirements/reading-guides.md`
 * R1–R15; D8, D24, D65; K2405, K2418, K2472; v0.2 rule 11).
 *
 * A guide is a short list of items, each a label, what to look for and, if given, where: by hand a checklist, for the
 * assistant what to read for, so the two are one text (D65). Civicsmith's library ships with the release (R1,
 * `library.mjs`); each group keeps its own (R2, R3); guides are offered across groups and reviewed before adoption (R6).
 * A guide says what to look for, never how the assistant may behave (D24): `checkGuide` (R4, `check.mjs`) runs at every
 * draft, review, adoption and offer here, and again at every render (`skills` R40). A guide never grades, concludes or
 * names a body's conduct (R10): it has no field for any of these, and each item opens as a look-for statement.
 *
 * STATES. A member's draft is `usable_by_author` at once (R2); another member's approval makes it the group's (`group`,
 * R3), a refusal keeps it its author's with the reason. An adopted guide enters as `draft`, usable by no one until R3's
 * review in this group approves it (R6). `retired` guides stay readable (R7). Every act is a row of the history, in the
 * order written; nothing is deleted. A machine never drafts, reviews or approves: it proposes, apart (R12), and only a
 * member's R2 act naming the proposal (`based_on`) makes a guide of it.
 *
 * PROCEDURE GUIDES (R13; v0.2 rule 11). A guide's `purpose` is `reading` (the default) or `procedure`: a group's own
 * guide to the routes of one kind of action, its `kind` an `action_kinds` kind of the active profiles' view, its items
 * `{route, expect?, citation}`, checked by R4 narrowed for that purpose. R2, R3, R6–R8 and R12 hold for it as for a
 * reading guide; R5 answers reading guides only. `procedureGuidesFor` answers the profile's guide for a kind
 * (`jurisdictions` R80, through `combine`) first, then the group's approved procedure guides in the order approved,
 * unranked, every answer labeled legal information, not legal advice.
 *
 * SIGHT (R8, R9). A group guide, in any state, and a proposal are the group's: seen by a viewer membership admits as an
 * active member or an administrator, by a machine credential, and by an internal call with no viewer. Any other
 * viewer (one `viewerPredicate` denies, a member not active) sees Civicsmith's alone.
 *
 * REACHED as `readingGuidesOf(host, deps)` (K61): one instance per host, created on the first call with `deps`. At
 * creation it creates its tables and declares them with their classes (R9). `deps`:
 *   record, membership   the modules it uses, through their factories on the same host unless a test passes its own.
 *   groupSlug    `() → string|null`, the group's slug an offer is labeled with (R6; the plane composes it from
 *                `promotion`'s `producingGroup` fact). Absent or blank, an offer is refused `GUIDE_NO_GROUP_SLUG`.
 *   civicsmith   Civicsmith's library (default `CIVICSMITH_GUIDES`); a test passes entries of its own.
 *   now          the module's clock, an ISO instant (default: the wall clock).
 *   profileView  `() → view`, the active profiles combined (R13; default: `jurisdictions.combine` over record-core's
 *                `jurisdiction_profiles` setting; none combining, an empty view).
 *
 * No place is named here (R11). */
import { isMachineIdentity } from "../record-grammar/actors.mjs";
import { lawProposalState } from "../record-grammar/labels.mjs";
import { isGuideId } from "../record-grammar/ids.mjs";
import { canonicalJson } from "../record-grammar/json.mjs";
import { sha256HexSync } from "../record-grammar/sha256.mjs";
import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate } from "../membership/index.mjs";
import { combine as combineProfiles } from "../../../jurisdictions/index.mjs";
import { READING_GUIDES_WORDS, refusal } from "./checks.mjs";
import { checkGuide, GUIDE_PURPOSES } from "./check.mjs";
import { CIVICSMITH_GUIDES, GUIDE_KINDS } from "./library.mjs";
import { READING_GUIDES_TABLE_CLASSES, migrateReadingGuides } from "./schema.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { RecordCore, MintExhausted } from "../record-core/index.mjs" */
/** @import { Membership, SqlHandle } from "../membership/index.mjs" */
/** @import { ProposalState } from "../record-grammar/labels.mjs" */
/** @import { View, GuideItem as ProfileGuideItem } from "../../../jurisdictions/types.mjs" */
/** @import { GuideRefusal, GuideRefusalCode, GuideRefusalExtra } from "./checks.mjs" */
/** @import { TableEntry } from "../record-core/index.mjs" */
/** @import { CivicsmithGuide as LibraryGuide, MeasuredUse as LibraryMeasuredUse } from "./library.mjs" */

/** R4: a reading guide's item, as the check answers it: a label, what to look for and, where given, where, each trimmed. @typedef {{label: string, look_for: string, where?: string}} GuideItem */
/** R13: a procedure guide's item, as the check answers it: a route, an expected reply where given, and its citation, each trimmed. @typedef {{route: string, expect?: string, citation: string}} ProcedureItem */
/** R4, R13: what `checkGuide` answers for items it passed: the items, trimmed. @typedef {{ok: true, items: GuideItem[] | ProcedureItem[]}} CheckedGuide */
/** R4 (K31): what `registerConductCheck` answers when it takes the registration. @typedef {{ok: true, module: string}} ConductRegistered */
/** R4 (K31): what `registerConductCheck` answers when it refuses the registration, a starting module's error with no row. @typedef {{ok: false, reason: "PROVIDER_MALFORMED" | "PROVIDER_DECLARED", module: string, detail: string}} ConductRefused */
/** R1: one of Civicsmith's guides, as the library holds it. @typedef {LibraryGuide} CivicsmithGuide */
/** R1: the record of measured use that showed a guide works. @typedef {LibraryMeasuredUse} MeasuredUse */

/**
 * The storage a Durable Object hands its modules (`ctx.storage`), the part this module and the providers it builds on
 * the same storage read: its SQL handle, as membership states it.
 * @typedef {Object} ReadingGuidesStorage
 * @property {SqlHandle} sql
 * @property {<T>(fn: () => T) => T} [transactionSync] the storage's own transaction, where it has one
 * @property {undefined} [storage] a storage holds no storage of its own
 */
/** What `readingGuidesOf` is handed: a Durable Object's context, its storage under `storage`. @typedef {{storage: ReadingGuidesStorage}} ReadingGuidesHost */
/**
 * What `readingGuidesOf` and `ReadingGuides` are handed beside the host (the header's `deps`).
 * @typedef {Object} ReadingGuidesDeps
 * @property {ReadingGuidesStorage} [storage] the storage; absent, the host's
 * @property {RecordCore} [record] absent, record-core's on the same host
 * @property {Membership} [membership] absent, membership's on the same host
 * @property {(() => string) | null} [now] the module's clock, an ISO instant; absent, the wall clock
 * @property {(() => string | null) | null} [groupSlug] the group's slug an offer is labeled with (R6)
 * @property {readonly CivicsmithGuide[]} [civicsmith] Civicsmith's library; absent, `CIVICSMITH_GUIDES`
 * @property {(() => View) | null} [profileView] the active profiles combined (R13); absent, `combine` over record-core's setting
 */
/** `ReadingGuides`' own parts: the storage, record-core and membership it is built on, with the deps beside them. @typedef {ReadingGuidesDeps & {storage: ReadingGuidesStorage, record: RecordCore, membership: Membership}} ReadingGuidesParts */
/** R2, R13: a guide's purpose. @typedef {"reading" | "procedure"} GuidePurpose */
/** R3: a review's verdict. @typedef {"approve" | "refuse"} GuideVerdict */
/** An object's fields, read as values of no known kind. @typedef {{readonly [field: string]: unknown}} Fields */

/**
 * R2, R3, R7, R13: a group guide's row, as this module writes `reading_guides`.
 * @typedef {Object} GuideRow
 * @property {string} guide_id
 * @property {string} kind
 * @property {string} purpose
 * @property {string} origin
 * @property {string} items_json
 * @property {string} state
 * @property {string} author
 * @property {string | null} reviewed_by
 * @property {string | null} based_on
 * @property {string | null} offered_by
 * @property {string} created_at
 * @property {string} updated_at
 * @storedrows reading_guides
 */
/** R15: a group guide's row with its first approval. @typedef {GuideRow & {approved_seq: number, approved_at: string}} ApprovedGuideRow */
/**
 * R3, R7: one row of a guide's history, as this module reads `reading_guide_history`.
 * @typedef {{act: string, state: string, by_member: string, reason: string | null, at: string}} HistoryRow
 * @storedrows reading_guide_history
 */
/**
 * R12: a machine proposal's row, as this module writes `reading_guide_proposals`.
 * @typedef {{proposal_id: string, kind: string, purpose: string, items_json: string, run: string, proposed_by: string, at: string}} ProposalRow
 * @storedrows reading_guide_proposals
 */
/** A held guide's row and an adopted offer's: its id and state. @typedef {{guide_id: string, state: string}} HeldRow */

/** R2, R3, R6, R7: a guide's items as stored (R4 passed them; null where they no longer read as JSON). @typedef {GuideItem[] | ProcedureItem[] | null} StoredItems */
/**
 * R5, R8: a group guide as a viewer sees it.
 * @typedef {Object} GroupGuideView
 * @property {string} id
 * @property {string} kind
 * @property {string} purpose
 * @property {string} origin
 * @property {StoredItems} items
 * @property {string} state
 * @property {string} author
 * @property {string | null} reviewed_by
 * @property {string | null} based_on
 * @property {string | null} offered_by
 */
/**
 * R1, R5, R8: one of Civicsmith's guides as a viewer sees it.
 * @typedef {Object} CivicGuideView
 * @property {string} id
 * @property {string} kind
 * @property {"reading"} purpose
 * @property {"civicsmith"} origin
 * @property {GuideItem[]} items
 * @property {string} state
 * @property {string} author
 * @property {string} reviewed_by
 * @property {string | null} based_on
 * @property {string} approved_by
 * @property {MeasuredUse} measured_use
 */
/** R5, R8: a guide as a viewer sees it. @typedef {GroupGuideView | CivicGuideView} GuideView */
/** R12: a proposal's label. @typedef {{by: string | null, state: ProposalState, machine_work: boolean, says: string}} GuideProposalLabel */

/** R2, R13: a draft made. @typedef {{ok: true, guide: string, state: "usable_by_author", purpose: GuidePurpose, at: string}} GuideDrafted */
/** R12, R13: a proposal stored. @typedef {{ok: true, proposal: string, purpose: GuidePurpose, label: GuideProposalLabel, at: string}} GuideProposed */
/** R12: one proposal as a viewer sees it. @typedef {{proposal: string, kind: string, purpose: string, items: StoredItems, run: string, at: string, label: GuideProposalLabel}} ProposalView */
/** R12: the proposals the viewer may see. @typedef {{ok: true, proposals: ProposalView[], truncated: boolean}} GuideProposalList */
/** R3: a review made. @typedef {{ok: true, guide: string, verdict: GuideVerdict, state: string, at: string}} GuideReviewed */
/** R7: a guide retired. @typedef {{ok: true, guide: string, state: "retired", at: string}} GuideRetired */
/** R6 (K31): what the channel between groups is handed. @typedef {{format: string, bytes: string, digest: string, group: string, guide: string}} GuideChannelOffer */
/** R6 (K31): the channel between groups; its answer is reported as it is, its failure changes nothing. @typedef {(offer: GuideChannelOffer) => unknown} GuideChannel */
/** R6 (K31): a registration taken. @typedef {{ok: true, module: string}} ChannelRegistered */
/** R6 (K31): a registration refused, a starting module's error with no row. @typedef {{ok: false, reason: "PROVIDER_MALFORMED", detail: string} | {ok: false, reason: "PROVIDER_DECLARED", module: string, detail: string}} ChannelRefused */
/** R6: what the channel did with an offer: still pending, its answer, or its failure's message. @typedef {{module: string, pending: true} | {module: string, answer: unknown} | {module: string, failed: string}} ChannelReport */
/** R6: an offer, or a proposal for Civicsmith's library, made. @typedef {{ok: true, guide: string, bytes: string, digest: string, group: string, at: string, channel?: ChannelReport}} GuideExported */
/** R6, R13: an offer adopted, or the guide already adopted from it (`already`). @typedef {{ok: true, already: true, guide: string, state: string, purpose: GuidePurpose, based_on: string, offered_by: string} | {ok: true, guide: string, state: "draft", purpose: GuidePurpose, based_on: string, offered_by: string, at: string}} GuideAdopted */
/** R5, R13: a candidate guide passed over because R4 no longer passes it. @typedef {{guide: string, origin: string, reason: GuideRefusalCode, item: number | null}} GuideWithheld */
/** R5: the reading guide in force for a kind, or none. @typedef {{ok: true, kind: string | null, guide: GuideView | null, origin: string | null, withheld: GuideWithheld[]}} GuideInForce */
/** R8, R13: the guides the viewer may see. @typedef {{ok: true, guides: GuideView[], truncated: boolean}} GuideList */
/** R13, R14: the label every procedure-guide answer carries. @typedef {Readonly<{key: string, says: string}>} ProcedureGuideLabel */
/** R13, R15: the profile's procedure guide for a kind. @typedef {{origin: "profile", items: ProfileGuideItem[], status: string | null, basis: string | null}} ProfileProcedureGuide */
/** R13, R15: a group's approved procedure guide. @typedef {{guide: string, origin: string, items: StoredItems, approved_by: string | null, approved_at: string}} GroupProcedureGuide */
/** R13: a procedure guide passed over because R4 no longer passes it. @typedef {{guide: string | null, origin: string, profile: string | null, reason: GuideRefusalCode, item: number | null}} ProcedureWithheld */
/** R13, R15: the procedure guides for an action kind. @typedef {{ok: true, kind: string | null, guides: (ProfileProcedureGuide | GroupProcedureGuide)[], withheld: ProcedureWithheld[], label: {key: string, says: string}}} ProcedureGuides */
/** R3, R7: one act of a guide's history. @typedef {{act: string, state: string, by: string, reason: string | null, at: string}} GuideHistoryEntry */
/** R3, R7: one guide with its history. @typedef {{ok: true, guide: GuideView, history: GuideHistoryEntry[]}} GuideRead */

export { READING_GUIDES_CHECKS, READING_GUIDES_WORDS } from "./checks.mjs";
export { checkGuide, registerConductCheck, conductCheckHolder, LOOK_FOR_OPENERS, CONDUCT_LISTS, ITEMS_MAX, LABEL_MAX,
         LOOK_FOR_MAX, WHERE_MAX, ITEM_FIELDS, GUIDE_PURPOSES, PROCEDURE_ITEM_FIELDS, ROUTE_MAX, EXPECT_MAX, CITATION_MAX,
         PROCEDURE_CONDUCT_LISTS } from "./check.mjs";
export { CIVICSMITH_GUIDES, GUIDE_KINDS, civicsmithGuideProblems, freezeLibrary } from "./library.mjs";
export { READING_GUIDES_SCHEMA, READING_GUIDES_TABLES, READING_GUIDES_TABLE_CLASSES } from "./schema.mjs";

/** The terms: a guide's origins and states. */
/** @type {readonly string[]} */
export const GUIDE_ORIGINS = Object.freeze(["civicsmith", "group", "adopted"]);
/** @type {readonly string[]} */
export const GUIDE_STATES = Object.freeze(["draft", "usable_by_author", "group", "retired"]);
/** R3: a review's two verdicts. @type {readonly string[]} */
export const GUIDE_VERDICTS = Object.freeze(["approve", "refuse"]);
/** R8: the most guides one list answers. */
export const GUIDES_MAX = 200;
/** R3, R7: a reason's length; R12: a run's name. */
export const REASON_MAX = 500, RUN_MAX = 200;
/** R6: the formats of an offer between groups and of a proposal for Civicsmith's library. */
export const GUIDE_OFFER_FORMAT = "bio-reading-guide-offer/1";
export const GUIDE_LIBRARY_PROPOSAL_FORMAT = "bio-reading-guide-library-proposal/1";

/** R13, R14: the label every procedure-guide answer carries, keyed for the surface, in canon's words (v0.2 rule 11):
 *  `words.json`'s `guide.procedure.legalinfo` (protected), read by that key, never a copy. @type {ProcedureGuideLabel} */
export const PROCEDURE_GUIDE_LABEL = Object.freeze({ key: "guide.procedure.legalinfo",
                                                     says: READING_GUIDES_WORDS["guide.procedure.legalinfo"] });

/** R12: what a proposal's label says, in each of `record-grammar`'s three proposal states (shaped as its
 *  `proposalLabel` answers; `lawProposalState` decides the state). */
export const GUIDE_PROPOSAL_STATES = Object.freeze({
  machine_proposed: word("reading-guides.machine_credential_proposed"),
  member_proposed: word("reading-guides.member_proposed_reading"),
  unstated: word("reading-guides.proposed_reading_guide"),
});

/** R12: a proposal's label, `{by, state, machine_work, says}`. @param {string | null} [proposedBy] @returns {GuideProposalLabel} */
export function guideProposalLabel(proposedBy) {
  const state = lawProposalState(proposedBy);
  return { by: proposedBy ?? null, state, machine_work: state === "machine_proposed", says: GUIDE_PROPOSAL_STATES[state] };
}

/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" ? v.trim() : "");
/** @param {unknown} v @returns {v is Fields} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/**
 * Rows of this module's own tables (R9), read by SQL: `tables` names each table the statement reads (its keys), and
 * the store runs the statement with its bindings.
 * @carriestable keys
 * @param {{[table: string]: true}} tables
 * @param {SqlHandle} store
 * @param {string} query
 * @param {...unknown} bindings
 * @returns {unknown[]}
 */
function rowsOf(tables, store, query, ...bindings) { return [...store.exec(query, ...bindings)]; }
/** @param {string} s @returns {unknown} */
const safeJson = (s) => { try { return JSON.parse(s); } catch { return null; } };
/** @param {unknown} a @returns {Fields} */
const argsOf = (a) => (isObj(a) ? a : {});
/** A stored guide's or proposal's items, as this module wrote them (`canonicalJson` of the items R4 passed).
 *  @param {string} json @returns {StoredItems} */
const itemsOf = (json) => /** @type {StoredItems} its own table's items_json, written from R4's answer */ (safeJson(json));
/** R2, R13: one of `GUIDE_PURPOSES`. @param {unknown} v @returns {v is GuidePurpose} */
const isPurpose = (v) => typeof v === "string" && GUIDE_PURPOSES.includes(v);
/** R3: one of `GUIDE_VERDICTS`. @param {unknown} v @returns {v is GuideVerdict} */
const isVerdict = (v) => typeof v === "string" && GUIDE_VERDICTS.includes(v);
/** R6: the channel's answer as a promise, as `sent && typeof sent.then === "function"` reads it.
 *  @param {unknown} v @returns {v is {then: (ok: null, failed: () => void) => unknown}} */
const isThenable = (v) => !!v && (typeof v === "object" || typeof v === "function") && "then" in v && typeof v.then === "function";
/** R6: a failure that carries a message, as `e && e.message` reads it. @param {unknown} v @returns {v is {message: unknown}} */
const hasMessage = (v) => !!v && (typeof v === "object" || typeof v === "function") && "message" in v;
/** R6 (K31): any function may be registered as the channel; what it answers is reported as it is. @param {unknown} v @returns {v is GuideChannel} */
const isChannel = (v) => typeof v === "function";

export class ReadingGuides {
  /** @type {SqlHandle} */ #sql;
  /** @type {RecordCore} */ #record;
  /** @type {Membership} */ #membership;
  /** @type {() => string} */ #now;
  /** @type {() => string | null} */ #groupSlug;
  /** @type {readonly CivicsmithGuide[]} */ #civicsmith;
  /** @type {(() => View) | null} */ #profileView;
  /** @type {{module: string, fn: GuideChannel} | null} */ #channel = null;

  /** @param {ReadingGuidesParts} parts */
  constructor({ storage, record, membership, now = null, groupSlug = null, civicsmith = CIVICSMITH_GUIDES,
                profileView = null }) {
    this.#sql = storage.sql;
    this.#record = record;
    this.#membership = membership;
    this.#now = typeof now === "function" ? now : () => new Date().toISOString();
    this.#groupSlug = typeof groupSlug === "function" ? groupSlug : () => null;
    this.#civicsmith = isList(civicsmith) ? civicsmith : CIVICSMITH_GUIDES;
    this.#profileView = typeof profileView === "function" ? profileView : null;
    migrateReadingGuides(this.#sql);   // the tables exist once the instance does, so no caller migrates
  }

  /** The module's tables, created at construction; kept, idempotent, for the composition root's migration pass. @returns {void} */
  migrate() { migrateReadingGuides(this.#sql); }

  /** Rows of `reading_guides`, its own table. @param {string} q @param {...unknown} a @returns {GuideRow[]} */
  #guideRows(q, ...a) { return /** @type {GuideRow[]} its own table */ (rowsOf({ reading_guides: true }, this.#sql, q, ...a)); }
  /** @returns {string} */
  #instant() { return stampInstant("second", Date.parse(this.#now())); }

  /* ================================================================ who acts, who sees */

  /* The member `who` names when that member is active or an administrator, else null (a machine, a blank stamp, a
     viewer naming no member, a member not active). */
  /** @param {unknown} who @returns {string | null} */
  #member(who) {
    if (!str(who) || isMachineIdentity(str(who))) return null;
    /** @type {string | null} */
    let m = null;
    /* the founder's own viewer, `admin`, names the founder (`member:admin` is the founder's session) */
    if (str(who) === "admin") m = "admin";
    else try { m = this.#membership.positionalMember(null, str(who)); } catch { m = null; }
    if (!str(m)) return null;
    try {
      if (this.#membership.isAdministrator(m)) return m;
      return this.#membership.memberFacts(m)?.status === "active" ? m : null;
    } catch { return null; }
  }

  /* R8, R9: whether `viewer` sees the group's guides and proposals. */
  /** @param {unknown} viewer @returns {boolean} */
  #seesGroup(viewer) {
    if (viewer === undefined || viewer === null) return true;
    const g = viewerPredicate(viewer);
    if (g.scope === "DENY") return false;
    if (!g.member && g.scope === "member") return true;   // a machine credential
    return this.#member(viewer) !== null;
  }

  /** @param {unknown} id @returns {CivicsmithGuide | null} */
  #civic(id) { return this.#civicsmith.find((g) => g.id === id) ?? null; }

  /* R13: the active profiles combined (`jurisdictions` R12–R16), or null (an empty view) when none is set or none combines. */
  /** @returns {View | null} */
  #view() {
    try {
      if (this.#profileView) { const v = this.#profileView(); return isObj(v) ? v : null; }
      const ids = this.#record.getSetting("jurisdiction_profiles");
      if (!Array.isArray(ids) || !ids.length) return null;
      const c = combineProfiles(ids);
      return c && c.ok && isObj(c.view) ? c.view : null;
    } catch { return null; }
  }

  /* R13: the action kinds of the active profiles' view. */
  /** @param {View | null} [view] @returns {string[]} */
  #actionKinds(view = this.#view()) {
    const kinds = view ? view.action_kinds : undefined;
    return isList(kinds) ? kinds.map((k) => (isObj(k) ? k.kind : null)).filter((k) => typeof k === "string") : [];
  }

  /* R2, R13: `kind` and `purpose` where the kind is one of that purpose's, or the refusal. */
  /** @param {unknown} kind @param {unknown} purpose @returns {{refused: GuideRefusal} | {refused: null, kind: string, purpose: GuidePurpose}} */
  #kindFor(kind, purpose) {
    if (purpose === "reading")
      return typeof kind === "string" && GUIDE_KINDS.includes(kind) ? { refused: null, kind, purpose } : { refused: kindRefusal(kind, purpose, GUIDE_KINDS) };
    if (purpose === "procedure") {
      const k = this.#actionKinds();
      return typeof kind === "string" && k.includes(kind) ? { refused: null, kind, purpose } : { refused: kindRefusal(kind, purpose, k) };
    }
    return { refused: kindRefusal(kind, purpose, null) };
  }

  /* A held group guide's row, or null. */
  /** @param {unknown} id @returns {GuideRow | null} */
  #held(id) { return isGuideId(id) ? this.#guideRows(`SELECT * FROM reading_guides WHERE guide_id=?`, id)[0] ?? null : null; }

  /* The guide an act names, or its refusal: Civicsmith's are read-only, a retired one is done with. */
  /** @param {unknown} id @returns {{refused: GuideRefusal, row: null} | {refused: null, row: GuideRow}} */
  #actOn(id) {
    if (typeof id === "string" && isGuideId(id) && this.#civic(id)) return { refused: readOnly(id), row: null };
    const row = this.#held(id);
    if (!row) return { refused: noSuchGuide(id), row: null };
    if (row.state === "retired") return { refused: retiredRefusal(row.guide_id), row: null };
    return { refused: null, row };
  }

  /** @param {string} id @param {string} act @param {string} state @param {string} by @param {string | null} reason @param {string} at @returns {void} */
  #history(id, act, state, by, reason, at) {
    this.#sql.exec(`INSERT INTO reading_guide_history (guide_id, act, state, by_member, reason, at) VALUES (?,?,?,?,?,?)`,
      id, act, state, by, reason ?? null, at);
  }

  /** @param {string} at @returns {{refused: null, id: string} | {refused: MintExhausted}} */
  #mint(at) {
    const r = this.#record.allocId("GUD", at.slice(0, 4));
    /* record-core's answer is the id, or MINT_EXHAUSTED (its R-stated `{id} | MintExhausted`) */
    if ("ok" in r) return { refused: r };
    const id = r.id;
    if (typeof id !== "string") throw new TypeError("record-core answered a mint with neither an id nor MINT_EXHAUSTED");
    return { refused: null, id };
  }

  /* ================================================================ R2: a member's draft */

  /** R2, R13: `{kind, items, purpose?, based_on?, by}`. Usable by its author at once. `purpose` `reading` (the
   *  default) or `procedure`. `based_on`, when given, names a guide the author sees, one of Civicsmith's, or a proposal
   *  (R12). Answers `{ok, guide, state, purpose}`.
   *  @param {unknown} args @returns {GuideDrafted | GuideRefusal | MintExhausted} */
  guideDraft(args) {
    const { kind: k, items, purpose: p, based_on: basedOn, by } = argsOf(args);
    const member = this.#member(by);
    if (!member) return memberRefusal(localize("reading-guides.index.writing_a_reading_guide", "writing a reading guide"));
    const kp = this.#kindFor(k, purposeOf(p));
    if (kp.refused) return kp.refused;
    const { kind, purpose } = kp;
    const checked = checkGuide(items, purpose);
    if (!checked.ok) return checked;
    const basis = basedOn === undefined || basedOn === null || basedOn === "" ? null : basedOn;
    /* DEC-49 REGION is-guide-basis */
    if (basis !== null && !(isGuideId(basis) && (this.#civic(basis) || this.#held(basis)
        || (rowsOf({ reading_guide_proposals: true }, this.#sql, `SELECT 1 AS x FROM reading_guide_proposals WHERE proposal_id=?`, basis)[0] ?? null))))
      return refusal("GUIDE_BASED_ON_UNKNOWN", localize("reading-guides.index.the_guide_or_proposal_named", "the guide or proposal named as this guide's basis is not one you can see. Nothing was written."), { based_on: typeof basis === "string" ? basis.slice(0, 100) : null });
    /* END DEC-49 REGION is-guide-basis */
    const at = this.#instant();
    return this.#record.transact(() => {
      const m = this.#mint(at);
      if (m.refused) return m.refused;
      /** @type {GuideDrafted} */
      const drafted = { ok: true, guide: m.id, state: "usable_by_author", purpose, at };
      this.#sql.exec(`INSERT INTO reading_guides (guide_id, kind, purpose, origin, items_json, state, author, reviewed_by,
                        based_on, offered_by, created_at, updated_at) VALUES (?,?,?,'group',?,'usable_by_author',?,NULL,?,NULL,?,?)`,
        m.id, kind, purpose, canonicalJson(checked.items), member, basis, at, at);
      this.#history(m.id, "draft", "usable_by_author", member, null, at);
      return drafted;
    });
  }

  /* ================================================================ R12: a machine's proposal, apart */

  /** R12, R13: `{kind, items, purpose?, run, by}`, `by` a machine credential and `run` the run that proposed it. Stored
   *  apart from the guides, labeled; it is no guide. Answers `{ok, proposal, purpose, label}`.
   *  @param {unknown} args @returns {GuideProposed | GuideRefusal | MintExhausted} */
  guidePropose(args) {
    const { kind: k, items, purpose: p, run, by } = argsOf(args);
    /* DEC-49 REGION is-guide-machine */
    if (!str(by) || !isMachineIdentity(str(by)))
      return refusal("GUIDE_PROPOSAL_NOT_MACHINE", localize("reading-guides.index.a_proposed_guide_is_a", "a proposed guide is a machine credential's work; a member writes a guide directly. Nothing was written."));
    /* END DEC-49 REGION is-guide-machine */
    /* DEC-49 REGION is-guide-run */
    if (!str(run) || str(run).length > RUN_MAX)
      return refusal("GUIDE_RUN_MISSING", localize("reading-guides.index.a_proposed_guide_names_the", "a proposed guide names the run that proposed it, in at most {RUN_MAX} characters. Nothing was written.", { RUN_MAX: String(RUN_MAX) }));
    /* END DEC-49 REGION is-guide-run */
    const kp = this.#kindFor(k, purposeOf(p));
    if (kp.refused) return kp.refused;
    const { kind, purpose } = kp;
    const checked = checkGuide(items, purpose);
    if (!checked.ok) return checked;
    const at = this.#instant();
    return this.#record.transact(() => {
      const m = this.#mint(at);
      if (m.refused) return m.refused;
      this.#sql.exec(`INSERT INTO reading_guide_proposals (proposal_id, kind, purpose, items_json, run, proposed_by, at)
                      VALUES (?,?,?,?,?,?,?)`, m.id, kind, purpose, canonicalJson(checked.items), str(run), str(by), at);
      /** @type {GuideProposed} */
      const proposed = { ok: true, proposal: m.id, purpose, label: guideProposalLabel(str(by)), at };
      return proposed;
    });
  }

  /** R12: the proposals the viewer may see, newest first, at most 200 (`truncated`), each with its label.
   *  @param {unknown} args @returns {GuideProposalList} */
  guideProposals(args) {
    try {
      const { kind, viewer, limit } = argsOf(args);
      if (!this.#seesGroup(viewer)) return { ok: true, proposals: [], truncated: false };
      const n = capOf(limit);
      const rows = kind === undefined || kind === null
        ? /** @type {ProposalRow[]} its own table */ (rowsOf({ reading_guide_proposals: true }, this.#sql, `SELECT * FROM reading_guide_proposals ORDER BY at DESC, proposal_id LIMIT ?`, n + 1))
        : /** @type {ProposalRow[]} its own table */ (rowsOf({ reading_guide_proposals: true }, this.#sql, `SELECT * FROM reading_guide_proposals WHERE kind=? ORDER BY at DESC, proposal_id LIMIT ?`, String(kind), n + 1));
      return { ok: true, truncated: rows.length > n,
               proposals: rows.slice(0, n).map((r) => ({ proposal: r.proposal_id, kind: r.kind, purpose: r.purpose, items: itemsOf(r.items_json),
                 run: r.run, at: r.at, label: guideProposalLabel(r.proposed_by) })) };
    } catch {
      return { ok: true, proposals: [], truncated: false };
    }
  }

  /* ================================================================ R3: review */

  /** R3: `{guide, verdict, reason, by}` by an active member other than the guide's author. `approve` makes it the
   *  group's; `refuse` keeps it as it was (its author's, or an adopted guide still unusable) with the reason, which a
   *  refusal must give. R4 runs again over its items. Answers `{ok, guide, verdict, state}`.
   *  @param {unknown} args @returns {GuideReviewed | GuideRefusal} */
  guideReview(args) {
    const { guide, verdict, reason, by } = argsOf(args);
    const member = this.#member(by);
    if (!member) return memberRefusal(localize("reading-guides.index.reviewing_a_reading_guide", "reviewing a reading guide"));
    const acted = this.#actOn(guide);
    if (acted.refused) return acted.refused;
    const { row } = acted;
    /* DEC-49 REGION is-guide-reviewable */
    if (row.state !== "usable_by_author" && row.state !== "draft")
      return refusal("GUIDE_NOT_REVIEWABLE", localize("reading-guides.index.guide_id_is_already_the", "{guide_id} is already the team's. Nothing was written.", { guide_id: String(row.guide_id) }), { guide: row.guide_id });
    /* END DEC-49 REGION is-guide-reviewable */
    /* DEC-49 REGION is-guide-reviewer */
    if (row.author === member)
      return refusal("GUIDE_REVIEW_BY_AUTHOR", localize("reading-guides.index.guide_id_was_written_or", "{guide_id} was written or adopted by the member reviewing it. Nothing was written.", { guide_id: String(row.guide_id) }), { guide: row.guide_id });
    /* END DEC-49 REGION is-guide-reviewer */
    /* DEC-49 REGION is-guide-verdict */
    if (!isVerdict(verdict))
      return refusal("GUIDE_VERDICT_UNKNOWN", localize("reading-guides.index.a_reviews_verdict_is_approve", "a review's verdict is approve or refuse. Nothing was written."), { guide: row.guide_id });
    /* END DEC-49 REGION is-guide-verdict */
    const why = str(reason);
    if (verdict === "refuse" || why) {
      const bad = reasonRefusal(why, verdict === "refuse");
      if (bad) return bad;
    }
    const checked = checkGuide(safeJson(row.items_json), row.purpose);
    if (!checked.ok) return { ...checked, guide: row.guide_id };
    const at = this.#instant();
    const state = verdict === "approve" ? "group" : row.state;
    return this.#record.transact(() => {
      if (verdict === "approve")
        this.#sql.exec(`UPDATE reading_guides SET state='group', reviewed_by=?, updated_at=? WHERE guide_id=?`, member, at, row.guide_id);
      this.#history(row.guide_id, verdict, state, member, why || null, at);
      /** @type {GuideReviewed} */
      const reviewed = { ok: true, guide: row.guide_id, verdict, state, at };
      return reviewed;
    });
  }

  /* ================================================================ R7: retire */

  /** R7: `{guide, reason, by}`. A guide that is its author's (`usable_by_author`, or an adopted `draft`) is retired by
   *  its author; a group's guide by any active member other than its author (R3's approvers). The guide stays
   *  readable. Answers `{ok, guide, state: "retired"}`.
   *  @param {unknown} args @returns {GuideRetired | GuideRefusal} */
  guideRetire(args) {
    const { guide, reason, by } = argsOf(args);
    const member = this.#member(by);
    if (!member) return memberRefusal(localize("reading-guides.index.retiring_a_reading_guide", "retiring a reading guide"));
    const acted = this.#actOn(guide);
    if (acted.refused) return acted.refused;
    const { row } = acted;
    const approver = row.state === "group" ? row.author !== member : row.author === member;
    /* DEC-49 REGION is-guide-approver */
    if (!approver)
      return refusal("GUIDE_RETIRE_NOT_APPROVER", row.state === "group"
        ? localize("reading-guides.index.guide_id_is_the_teams", "{guide_id} is the team's, and is retired by a member other than its author. Nothing was written.", { guide_id: String(row.guide_id) })
        : localize("reading-guides.index.guide_id_is_its_authors", "{guide_id} is its author's, and is retired by its author. Nothing was written.", { guide_id: String(row.guide_id) }), { guide: row.guide_id });
    /* END DEC-49 REGION is-guide-approver */
    const bad = reasonRefusal(str(reason), true);
    if (bad) return bad;
    const at = this.#instant();
    return this.#record.transact(() => {
      this.#sql.exec(`UPDATE reading_guides SET state='retired', updated_at=? WHERE guide_id=?`, at, row.guide_id);
      this.#history(row.guide_id, "retire", "retired", member, str(reason), at);
      /** @type {GuideRetired} */
      const retired = { ok: true, guide: row.guide_id, state: "retired", at };
      return retired;
    });
  }

  /* ================================================================ R6: across groups */

  /** R6 (K31's pattern): the one channel between groups (`network-notices`, later; BOB's). `fn(offer)` is handed each
   *  offer and each proposal for Civicsmith's library once made; its answer is reported, its failure changes nothing.
   *  @param {unknown} module @param {unknown} fn @returns {ChannelRegistered | ChannelRefused} */
  registerGuideChannel(module, fn) {
    if (typeof module !== "string" || !module || !isChannel(fn))
      return { ok: false, reason: "PROVIDER_MALFORMED", detail: "a channel names the module that registers it and its function" };
    if (this.#channel)
      return { ok: false, reason: "PROVIDER_DECLARED", module, detail: localize("reading-guides.index.module_already_provides_the_channel", "{module} already provides the channel between teams", { module: String(this.#channel.module) }) };
    this.#channel = { module, fn };
    return { ok: true, module };
  }

  /** R6: `{guide, by}` by an active member: the group's guide as canonical bytes and their digest, labeled with this
   *  group's slug, for another group to adopt. Answers `{ok, guide, bytes, digest, group, channel?}`.
   *  @param {unknown} args @returns {GuideExported | GuideRefusal} */
  guideOffer(args) { return this.#export(argsOf(args), GUIDE_OFFER_FORMAT, "offer"); }

  /** R6: the same export, marked as a proposal for Civicsmith's library. Its adoption there is a release's.
   *  @param {unknown} args @returns {GuideExported | GuideRefusal} */
  guideProposeToCivicsmith(args) { return this.#export(argsOf(args), GUIDE_LIBRARY_PROPOSAL_FORMAT, "propose_to_civicsmith"); }

  /** @param {Fields} args @param {string} format @param {string} act @returns {GuideExported | GuideRefusal} */
  #export({ guide, by }, format, act) {
    const member = this.#member(by);
    if (!member) return memberRefusal(localize("reading-guides.index.offering_a_reading_guide", "offering a reading guide"));
    const acted = this.#actOn(guide);
    if (acted.refused) return acted.refused;
    const { row } = acted;
    const off = offerable(row);
    if (off) return off;
    const items = safeJson(row.items_json);
    const checked = checkGuide(items, row.purpose);
    if (!checked.ok) return { ...checked, guide: row.guide_id };
    /** @type {string | null} */
    let slug = null;
    try { slug = str(this.#groupSlug()); } catch { slug = null; }
    if (!slug) return slugRefusal();
    /* a reading guide's bytes are as before R13; a procedure guide's carry its purpose */
    /* canonicalJson answers text for every plain value; these bytes are one */
    const bytes = canonicalJson({ format, group: slug, guide: row.guide_id, kind: row.kind, items: checked.items,
                                  ...(row.purpose === "procedure" ? { purpose: "procedure" } : {}) }) ?? "";
    const digest = `sha256:${sha256HexSync(bytes)}`;
    const at = this.#instant();
    this.#record.transact(() => { this.#history(row.guide_id, act, row.state, member, null, at); });
    /** @type {GuideExported} */
    const out = { ok: true, guide: row.guide_id, bytes, digest, group: slug, at };
    const channel = this.#channel;
    if (channel) {
      try {
        const sent = channel.fn({ format, bytes, digest, group: slug, guide: row.guide_id });
        if (isThenable(sent)) { sent.then(null, () => {}); out.channel = { module: channel.module, pending: true }; }
        else out.channel = { module: channel.module, answer: sent ?? null };
      } catch (e) {
        out.channel = { module: channel.module, failed: String(hasMessage(e) && e.message ? e.message : e).slice(0, 200) };
      }
    }
    return out;
  }

  /** R6, R13: `{bytes, by}`: another group's offer, imported as `adopted`, `based_on` the offer's digest, `draft` until
   *  R3's review here approves it; a procedure guide's kind must be an action kind of this group's view. An offer
   *  already adopted and not retired answers that guide (`already: true`). Answers `{ok, guide, state: "draft",
   *  purpose, based_on, offered_by}`.
   *  @param {unknown} args @returns {GuideAdopted | GuideRefusal | MintExhausted} */
  guideAdopt(args) {
    const { bytes, by } = argsOf(args);
    const member = this.#member(by);
    if (!member) return memberRefusal(localize("reading-guides.index.adopting_a_reading_guide", "adopting a reading guide"));
    const offer = typeof bytes === "string" && bytes.length <= 200000 ? safeJson(bytes) : null;
    const whole = isObj(offer) && canonicalJson(offer) === bytes && offer.format === GUIDE_OFFER_FORMAT
      && str(offer.group) !== "" && str(offer.group).length <= 100 && isGuideId(offer.guide)
      && (Object.keys(offer).sort().join() === "format,group,guide,items,kind"
          || (Object.keys(offer).sort().join() === "format,group,guide,items,kind,purpose" && offer.purpose === "procedure"));
    /* DEC-49 REGION is-guide-offer */
    if (!whole)
      return refusal("GUIDE_OFFER_UNREADABLE", localize("reading-guides.index.what_was_given_is_not", "what was given is not another team's offer of a reading guide, byte for byte as offered. Nothing was written."));
    /* END DEC-49 REGION is-guide-offer */
    const kp = this.#kindFor(offer.kind, purposeOf(offer.purpose));
    if (kp.refused) return kp.refused;
    const { kind, purpose } = kp;
    const checked = checkGuide(offer.items, purpose);
    if (!checked.ok) return checked;
    const digest = `sha256:${sha256HexSync(bytes)}`;
    const held = (/** @type {HeldRow[]} its own table */ (rowsOf({ reading_guides: true }, this.#sql, `SELECT guide_id, state FROM reading_guides WHERE origin='adopted' AND based_on=? AND state<>'retired'
                            ORDER BY created_at, guide_id LIMIT 1`, digest)))[0] ?? null;
    if (held) return { ok: true, already: true, guide: held.guide_id, state: held.state, purpose, based_on: digest, offered_by: str(offer.group) };
    const at = this.#instant();
    return this.#record.transact(() => {
      const m = this.#mint(at);
      if (m.refused) return m.refused;
      this.#sql.exec(`INSERT INTO reading_guides (guide_id, kind, purpose, origin, items_json, state, author, reviewed_by,
                        based_on, offered_by, created_at, updated_at) VALUES (?,?,?,'adopted',?,'draft',?,NULL,?,?,?,?)`,
        m.id, kind, purpose, canonicalJson(checked.items), member, digest, str(offer.group), at, at);
      this.#history(m.id, "adopt", "draft", member, null, at);
      /** @type {GuideAdopted} */
      const adopted = { ok: true, guide: m.id, state: "draft", purpose, based_on: digest, offered_by: str(offer.group), at };
      return adopted;
    });
  }

  /* ================================================================ R5, R8: reads */

  /** R5: the reading guide in force for `kind`: the viewer's own usable guide, else the group's, else Civicsmith's, else none;
   *  each candidate passes R4 again, and one that no longer does is passed over and named in `withheld`. Answers
   *  `{ok: true, kind, guide, origin, withheld}`, `guide` null with `origin` null for none. Never throws.
   *  @param {unknown} args @returns {GuideInForce} */
  guideFor(args) {
    /** @param {unknown} kind @param {GuideWithheld[]} [withheld] @returns {GuideInForce} */
    const none = (kind, withheld = []) => ({ ok: true, kind: typeof kind === "string" ? kind : null, guide: null, origin: null, withheld });
    try {
      const { kind, viewer } = argsOf(args);
      if (!(typeof kind === "string" && GUIDE_KINDS.includes(kind))) return none(kind);
      /** @type {GuideWithheld[]} */
      const withheld = [];
      /** @param {GuideView} g @returns {GuideView | null} */
      const pass = (g) => {
        if (!g) return null;
        const c = checkGuide(g.items);
        if (c.ok) return g;
        withheld.push({ guide: g.id, origin: g.origin, reason: c.reason, item: c.item ?? null });
        return null;
      };
      const sees = this.#seesGroup(viewer);
      const member = viewer === undefined || viewer === null ? null : this.#member(viewer);
      if (sees && member) {
        for (const r of this.#guideRows(`SELECT * FROM reading_guides WHERE kind=? AND purpose='reading' AND state='usable_by_author'
                                     AND author=? ORDER BY updated_at DESC, guide_id`, kind, member)) {
          const g = pass(viewOf(r));
          if (g) return { ok: true, kind, guide: g, origin: g.origin, withheld };
        }
      }
      if (sees) {
        for (const r of this.#guideRows(`SELECT * FROM reading_guides WHERE kind=? AND purpose='reading' AND state='group'
                                     ORDER BY updated_at DESC, guide_id`, kind)) {
          const g = pass(viewOf(r));
          if (g) return { ok: true, kind, guide: g, origin: g.origin, withheld };
        }
      }
      for (const c of this.#civicsmith.filter((x) => x.kind === kind)) {
        const g = pass(civicView(c));
        if (g) return { ok: true, kind, guide: g, origin: "civicsmith", withheld };
      }
      return none(kind, withheld);
    } catch {
      return none(null);
    }
  }

  /** R8, R13: `{kind?, state?, purpose?, viewer, limit?}`: the guides the viewer may see, Civicsmith's first, then the
   *  group's in the order made; at most 200 (`limit` may lower it), `truncated` when more were held. `purpose` narrows
   *  to reading or procedure guides (Civicsmith's are reading guides). Never throws.
   *  @param {unknown} args @returns {GuideList} */
  guidesOf(args) {
    try {
      const { kind, state, purpose, viewer, limit } = argsOf(args);
      const n = capOf(limit);
      const purposeOk = purpose === undefined || purpose === null || isPurpose(purpose);
      const kindOk = kind === undefined || kind === null
        || (typeof kind === "string" && (GUIDE_KINDS.includes(kind) || (purpose !== "reading" && this.#actionKinds().includes(kind))));
      const stateOk = state === undefined || state === null || (typeof state === "string" && GUIDE_STATES.includes(state));
      if (!kindOk || !stateOk || !purposeOk) return { ok: true, guides: [], truncated: false };
      /** @type {GuideView[]} */
      const civic = purpose === "procedure" ? []
        : this.#civicsmith.filter((g) => (kind == null || g.kind === kind) && (state == null || g.state === state)).map(civicView);
      /** @type {GuideView[]} */
      let group = [];
      if (this.#seesGroup(viewer)) {
        /** @type {string[]} */
        const where = [];
        /** @type {unknown[]} */
        const a = [];
        if (kind != null) { where.push("kind=?"); a.push(kind); }
        if (state != null) { where.push("state=?"); a.push(state); }
        if (purpose != null) { where.push("purpose=?"); a.push(purpose); }
        group = this.#guideRows(`SELECT * FROM reading_guides ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
                            ORDER BY created_at, guide_id LIMIT ?`, ...a, n + 1).map(viewOf);
      }
      const all = [...civic, ...group];
      return { ok: true, guides: all.slice(0, n), truncated: all.length > n };
    } catch {
      return { ok: true, guides: [], truncated: false };
    }
  }

  /** R13 (K2820): the procedure guides for an action `kind`: the profile's (`jurisdictions` R80, from `combine`'s view)
   *  first, then the group's approved procedure guides in the order approved (the group's when the viewer sees the
   *  group, R8), each `{guide, origin, items, approved_by, approved_at}` for a group's (`guide` its id, `approved_by` the
   *  reviewing member, `approved_at` the UTC day of the approval; R15) and `{origin: "profile", items, status, basis}`
   *  for the profile's, which has no id (its items as R80 holds them, `after` included); no rank, score or preferred route. Each passes R4's procedure check
   *  again; one that no longer does is passed over and named in `withheld`. Every answer carries `label`
   *  (`PROCEDURE_GUIDE_LABEL`). Answers `{ok: true, kind, guides, withheld, label}`; served by `op=procedureguides`.
   *  Never throws.
   *  @param {unknown} args @returns {ProcedureGuides} */
  procedureGuidesFor(args) {
    const label = { ...PROCEDURE_GUIDE_LABEL };
    try {
      const { kind, viewer } = argsOf(args);
      const view = this.#view();
      if (typeof kind !== "string" || !this.#actionKinds(view).includes(kind))
        return { ok: true, kind: typeof kind === "string" ? kind.slice(0, 100) : null, guides: [], withheld: [], label };
      /** @type {(ProfileProcedureGuide | GroupProcedureGuide)[]} */
      const guides = [];
      /** @type {ProcedureWithheld[]} */
      const withheld = [];
      /** A guide answered where R4's procedure check still passes its `items`, else named in `withheld` with its id
       *  (`guide`, null for a profile's) and its profile (null for a group's).
       *  @param {ProfileProcedureGuide | GroupProcedureGuide} answer @param {unknown} items @param {string | null} guide @param {string | null} profile */
      const pass = (answer, items, guide, profile) => {
        const c = checkGuide(items, "procedure");
        if (c.ok) guides.push(answer);
        else withheld.push({ guide, origin: answer.origin, profile, reason: c.reason, item: c.item ?? null });
      };
      const profileGuides = view ? view.procedure_guides : undefined;
      for (const pg of (isList(profileGuides) ? profileGuides : [])) {
        if (!isObj(pg) || pg.kind !== kind || !isList(pg.items)) continue;
        const items = pg.items.map((it) => (isObj(it) ? (isList(it.after) ? { ...it, after: [...it.after] } : { ...it }) : it));
        /* R80's `after` (R87 (d)) is the profile's own field, carried as given; the check reads the route's texts */
        pass({ origin: "profile", items, status: pg.status ?? null, basis: pg.basis ?? null },
             items.map((it) => (isObj(it) ? withoutAfter(it) : it)), null, pg.profile ?? null);
      }
      if (this.#seesGroup(viewer)) {
        const rows = /** @type {ApprovedGuideRow[]} its own tables */ (rowsOf({ reading_guides: true, reading_guide_history: true }, this.#sql, `SELECT g.*, a.seq AS approved_seq, h.at AS approved_at FROM reading_guides g
                                   JOIN (SELECT guide_id, MIN(seq) AS seq FROM reading_guide_history WHERE act='approve' GROUP BY guide_id) a
                                     ON a.guide_id = g.guide_id
                                   JOIN reading_guide_history h ON h.seq = a.seq
                                 WHERE g.kind=? AND g.purpose='procedure' AND g.state='group' ORDER BY a.seq`, kind));
        for (const r of rows) {
          const g = viewOf(r);
          pass({ guide: g.id, origin: g.origin, items: g.items, approved_by: g.reviewed_by, approved_at: String(r.approved_at).slice(0, 10) }, g.items, g.id, null);
        }
      }
      return { ok: true, kind, guides, withheld, label };
    } catch {
      return { ok: true, kind: null, guides: [], withheld: [], label };
    }
  }

  /** R3, R7: one guide the viewer may see, with its history in the order written (`{act, state, by, reason, at}`), or
   *  `NO_SUCH_GUIDE`. Civicsmith's carry no history here.
   *  @param {unknown} args @returns {GuideRead | GuideRefusal} */
  guideRead(args) {
    const { guide, viewer } = argsOf(args);
    const c = isGuideId(guide) ? this.#civic(guide) : null;
    if (c) return { ok: true, guide: civicView(c), history: [] };
    const row = this.#seesGroup(viewer) ? this.#held(guide) : null;
    if (!row) return noSuchGuide(guide);
    const history = /** @type {HistoryRow[]} its own table */ (rowsOf({ reading_guide_history: true }, this.#sql, `SELECT act, state, by_member, reason, at FROM reading_guide_history WHERE guide_id=? ORDER BY seq`, row.guide_id))
      .map((h) => ({ act: h.act, state: h.state, by: h.by_member, reason: h.reason ?? null, at: h.at }));
    return { ok: true, guide: viewOf(row), history };
  }
}

/* ================================================================ views */

/** @param {GuideRow} r @returns {GroupGuideView} */
function viewOf(r) {
  return { id: r.guide_id, kind: r.kind, purpose: r.purpose ?? "reading", origin: r.origin, items: itemsOf(r.items_json), state: r.state, author: r.author,
           reviewed_by: r.reviewed_by ?? null, based_on: r.based_on ?? null, offered_by: r.offered_by ?? null };
}

/** @param {CivicsmithGuide} g @returns {CivicGuideView} */
function civicView(g) {
  return { id: g.id, kind: g.kind, purpose: "reading", origin: "civicsmith", items: g.items.map((it) => ({ ...it })), state: g.state, author: g.author,
           reviewed_by: g.reviewed_by, based_on: g.based_on ?? null, approved_by: g.approved_by,
           measured_use: { ...g.measured_use } };
}

/* R13: a guide's purpose as given, `reading` when absent; anything else is kept, for its refusal. */
/** @param {unknown} p @returns {unknown} */
const purposeOf = (p) => (p === undefined || p === null || p === "" ? "reading" : p);

/* R13: a profile's procedure item as the check reads it: its fields but R80's `after`. */
/** @param {ProfileGuideItem} it @returns {{route: string, expect?: string, citation: string}} */
const withoutAfter = (it) => { const { after, ...rest } = it; return rest; };

/** @param {unknown} limit @returns {number} */
const capOf = (limit) => (typeof limit === "number" && Number.isInteger(limit) && limit >= 1 && limit < GUIDES_MAX ? limit : GUIDES_MAX);

/* ================================================================ refusals minted at one site each (DEC-49) */

/* R2, R3, R6, R7: every act on a guide is an active member's. */
/** @param {string} act @returns {GuideRefusal} */
function memberRefusal(act) {
  /* DEC-49 REGION is-guide-member */
  return refusal("GUIDE_MEMBER_ACT", localize("reading-guides.index.act_is_an_active_members", "{act} is an active member's act; an assistant may propose a guide for a member to take up. Nothing was written.", { act: String(act) }));
  /* END DEC-49 REGION is-guide-member */
}

/* R2, R13: a kind outside its purpose's kinds (`kinds`), or a purpose outside `GUIDE_PURPOSES` (`kinds` null). */
/** @param {unknown} kind @param {unknown} purpose @param {readonly string[] | null} kinds @returns {GuideRefusal} */
function kindRefusal(kind, purpose, kinds) {
  const detail = !kinds ? localize("reading-guides.index.a_guides_purpose_is_reading", "a guide's purpose is reading or procedure. Nothing was written.")
    : purpose === "procedure"
      ? (kinds.length ? localize("reading-guides.index.a_procedure_guide_is_for_one_of", "a procedure guide is for one of the action kinds of the team's jurisdiction profiles: {kinds}. Nothing was written.", { kinds: String(kinds.join(", ")) })
                      : localize("reading-guides.index.a_procedure_guide_is_for_an_action", "a procedure guide is for an action kind of the team's jurisdiction profiles, and they list none. Nothing was written."))
      : localize("reading-guides.index.a_reading_guide_is_for", "a reading guide is for one of these kinds of document: {kinds}. Nothing was written.", { kinds: String(kinds.join(", ")) });
  /* DEC-49 REGION is-guide-kind */
  const k = typeof kind === "string" ? kind.slice(0, 100) : null;
  /** @type {GuideRefusalExtra} the kind, and the purpose where it is the purpose that is refused */
  const extra = kinds ? { kind: k } : { kind: k, purpose: typeof purpose === "string" ? purpose.slice(0, 100) : null };
  return refusal("GUIDE_KIND_UNKNOWN", detail, extra);
  /* END DEC-49 REGION is-guide-kind */
}

/** @param {unknown} id @returns {GuideRefusal} */
function noSuchGuide(id) {
  /* DEC-49 REGION is-guide-held */
  return refusal("NO_SUCH_GUIDE", localize("reading-guides.index.no_reading_guide_you_can", "no reading guide you can see answers to that id. Nothing was written."),
    { guide: typeof id === "string" ? id.slice(0, 100) : null });
  /* END DEC-49 REGION is-guide-held */
}

/** @param {string} id @returns {GuideRefusal} */
function readOnly(id) {
  /* DEC-49 REGION is-guide-ours */
  return refusal("GUIDE_READ_ONLY", localize("reading-guides.index.id_comes_with_every_copy", "{id} comes with every copy of Civicsmith and no team can change it. Nothing was written.", { id: String(id) }),
    { guide: id });
  /* END DEC-49 REGION is-guide-ours */
}

/** @param {string} id @returns {GuideRefusal} */
function retiredRefusal(id) {
  /* DEC-49 REGION is-guide-live */
  return refusal("GUIDE_RETIRED", localize("reading-guides.index.id_has_been_retired", "{id} has been retired. Nothing was written.", { id: String(id) }), { guide: id });
  /* END DEC-49 REGION is-guide-live */
}

/* R3, R7: a reason, required for a refusal and a retirement, at most 500 characters wherever given. */
/** @param {string} why @param {boolean} required @returns {GuideRefusal | null} */
function reasonRefusal(why, required) {
  /* DEC-49 REGION is-guide-reason */
  if ((required && !why) || why.length > REASON_MAX)
    return refusal("GUIDE_REASON_MISSING", localize("reading-guides.index.a_reason_is_given_in", "a reason is given in at most {REASON_MAX} characters. Nothing was written.", { REASON_MAX: String(REASON_MAX) }));
  /* END DEC-49 REGION is-guide-reason */
  return null;
}

/* R6: only the group's guide is offered. */
/** @param {GuideRow} row @returns {GuideRefusal | null} */
function offerable(row) {
  /* DEC-49 REGION is-guide-offerable */
  if (row.state !== "group")
    return refusal("GUIDE_NOT_OFFERABLE", localize("reading-guides.index.guide_id_is_not_yet", "{guide_id} is not yet the team's. Nothing was sent.", { guide_id: String(row.guide_id) }), { guide: row.guide_id });
  /* END DEC-49 REGION is-guide-offerable */
  return null;
}

/** @returns {GuideRefusal} */
function slugRefusal() {
  /* DEC-49 REGION is-guide-slug */
  return refusal("GUIDE_NO_GROUP_SLUG", localize("reading-guides.index.no_team_slug_is_recorded", "no team slug is recorded, so an offer cannot be labeled. Nothing was sent."));
  /* END DEC-49 REGION is-guide-slug */
}

/** The ops whose handlers are this module's (K3): the control plane routes, authenticates and stamps them (`by` in the
 *  body; `viewer` in the URL, read after the body so a body cannot set it). `plane` composes them, once
 *  `op-declarations` declares them (their L11 jobs). */
/** @param {ReadingGuides} s @param {URL} url @param {unknown} body
 *  @returns {{guidedraft: () => GuideDrafted | GuideRefusal | MintExhausted, guidepropose: () => GuideProposed | GuideRefusal | MintExhausted,
 *    guidereview: () => GuideReviewed | GuideRefusal, guideretire: () => GuideRetired | GuideRefusal, guideoffer: () => GuideExported | GuideRefusal,
 *    guideadopt: () => GuideAdopted | GuideRefusal | MintExhausted, guideproposetocivicsmith: () => GuideExported | GuideRefusal,
 *    guidefor: () => GuideInForce, guides: () => GuideList, guide: () => GuideRead | GuideRefusal, guideproposals: () => GuideProposalList,
 *    procedureguides: () => ProcedureGuides}} */
export function readingGuidesOps(s, url, body) {
  /** @param {string} k @returns {string | null} */
  const qp = (k) => url.searchParams.get(k);
  const b = isObj(body) ? body : {};
  return {
    guidedraft: () => s.guideDraft(b),
    guidepropose: () => s.guidePropose(b),
    guidereview: () => s.guideReview(b),
    guideretire: () => s.guideRetire(b),
    guideoffer: () => s.guideOffer(b),
    guideadopt: () => s.guideAdopt(b),
    guideproposetocivicsmith: () => s.guideProposeToCivicsmith(b),
    guidefor: () => s.guideFor({ kind: qp("kind") ?? b.kind, viewer: qp("viewer") }),
    guides: () => s.guidesOf({ kind: qp("kind") ?? b.kind, state: qp("state") ?? b.state, viewer: qp("viewer") }),
    guide: () => s.guideRead({ guide: qp("guide") ?? b.guide, viewer: qp("viewer") }),
    guideproposals: () => s.guideProposals({ kind: qp("kind") ?? b.kind, viewer: qp("viewer") }),
    procedureguides: () => s.procedureGuidesFor({ kind: qp("kind") ?? b.kind, viewer: qp("viewer") }),   // R13 (K2820)
  };
}

/* R16 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  procedureguides: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("reading-guides.declared.procedureguides", "read: the procedure guides for a kind of action and their items, with each guide's origin; writes nothing"),
    fields: { accepts: ["kind"], requires: [] } },
});

/** @type {WeakMap<ReadingGuidesHost, ReadingGuides>} */
const instances = new WeakMap();

/** K61: the one instance per host, created on the first call with `deps`. Its tables are created with it and declared
 *  with their classes (R9, record-core R21). */
/** @param {ReadingGuidesHost} host @param {ReadingGuidesDeps} [deps] @returns {ReadingGuides} */
export function readingGuidesOf(host, deps) {
  let s = instances.get(host);
  if (!s) {
    /** @type {ReadingGuidesDeps} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    s = new ReadingGuides({ ...d, storage, record, membership });
    instances.set(host, s);
    /** @type {Array<string | TableEntry>} each table's classes, its keys a list of its own */
    const tables = READING_GUIDES_TABLE_CLASSES.map((e) => ({ name: e.name, keys: [...e.keys], purge: e.purge, expunge: e.expunge,
      export: e.export, sight: e.sight, derive: e.derive, version_chain: e.version_chain }));
    record.declareTable("reading-guides", tables);
  }
  return s;
}
