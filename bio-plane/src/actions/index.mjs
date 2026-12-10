/* actions — the Action object (requirements: `build/requirements/actions.md`; State Rules v1.5 §4.4): what the group
 * sends or does outside the system, to whom, why, under which laws, at what legal exposure, by when, and what came
 * back. A member decides every move; a machine prepares and never advances, testifies, sets a tier or states a law.
 *
 * Extracted from the legacy modules (T8, layer 9; K3, K4, K6, K23, K31, K57, K61, K64, K75 (2), K79, K102):
 * `store.mjs` (the clock rule, `#actionDerived`, `actionMove` … `#spliceCorrespondence`, the governing-laws fence, the
 * action, risk-tier and `responds_to` arms of the promotion step and its three projections, the purge list entries and
 * the dispatch) and `schema.mjs` (the four tables, now `./schema.mjs`). The legacy code's comments moved with it. The
 * action document's grammar, its arms, readers and rows are `action-grammar`'s (T19 layer 9), read from there.
 *
 * REACHED as `actionsOf(host, deps)` (K61): one instance per host, created on the first call. At creation it creates
 * its tables and declares them to record-core's purge (R36), registers its check and projection with promotion (R1–R3,
 * R7, R11, R33), action-grammar's audit arm with record-core (R51), its facts and projection decoration with retrieval (R12,
 * R25; retrieval R53, R56), its "what we did" and trigger sources with events and duties (R66, R67), its none-exists
 * reader with intent (R71), and its own-act reader and own-sending check with consequences and standards (R97); and it
 * creates `action-records` (T47, N961; its R15), whose proposals, receipts, scopes and promises the read answers and
 * whose four judgments its acts ask (R18, R23, R64, R70; the getter `records`), whose `stakeOf` the read answers as
 * `own_stake` (R105) and whose `noSuchAction` this module re-exports (R107, R43). The
 * pressure marks and litigation holds, their reads and their registrations with doorbell and ratification, are
 * `action-holds`' since T45 (R48, R52, R54–R60, R69; K2781 (1)). `place()` and `zoneOf` give the group's zone to modules
 * with no office (R68); `actionZone` is the one zone an action's clock is read in (R100; `action-clocks` reads it).
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record, membership, promotion   layer 2: `transact`, `acquireLease`, `releaseLease`, `head`, `readFile`, `livePaths`,
 *                                   `declarePurge`, `registerAuditCheck`, `getSetting`, `bundleInfo`; `viewerPredicate`,
 *                                   `memberFacts`, `listenerRefusal` (R45, R94, R95); `promote`, `registerStep`.
 *   retrieval      `registerActionFacts`, `registerProjectionDecoration` (its R53, R56).
 *   content        `captureFor` (R11).
 *   conformance    `determinationRead` (R8, R30, R75, R76), when provided (see R8 below); its module-level
 *                  `determinationSuperseded` (its R20) and `determinationVoided` (its R33), through which R8 answers.
 *   entities       `readEntity` (its R5): whether an addressee's `entity_id` names a person, an office or an
 *                  organisation (R9, R77, R78).
 *   consequences   `successRecordRead` (its R20; R8 (e), R93), `registerOwnActReader` (its R19; R97).
 *   standards      `standardRead`, `inForceAt` (R64), `registerOwnSendingCheck` (its R53; R97).
 *   project-roster `projectScope` (its R23): a counsel matter's acts are never in R66's items.
 *   local-facts    `governingView` (its R12): the view of kinds, venues, records laws and statuses (R10).
 *   progressions  `readProgression` (its R5): the progressions and stages a records request's `seeks` names (R70).
 *   intent         `registerNoneExistsReader` (its R33): the reader of requests answered that none exists (R71);
 *                  `null` registers none.
 *   now            the instance clock, milliseconds (default: `env.BIO_NOW_MS`, else the wall clock).
 *   env            the instance bindings.
 *
 * READ CONTRACTS it joins in its own SQL: record-core's `bundles` (`bundle_id`, `object_type`, `current_state`) and
 * `files` (`bundle_id`, `path`, `content`), its R37; provenance's `register` (`capture_sha`, `bundle_id`), its R48;
 * connections' `refs` (`bundle_id`, `target_id`, `kind`) for R25's `responses`. */

import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, listenerRefusal } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { contentOf, citationExtent, canonicalExtent, checkContentExtent } from "../content/index.mjs";
import { retrievalOf } from "../retrieval/index.mjs";
import { conformanceOf, determinationSuperseded, determinationVoided } from "../conformance/index.mjs";
import { consequencesModule } from "../consequences/index.mjs";
import { projectRosterOf } from "../project-roster/index.mjs";
import { localFactsOf } from "../local-facts/index.mjs";
import { entitiesOf, noSuchEntity, notAProceeding, ORGANISATION_KINDS } from "../entities/index.mjs";
import { linesOf } from "../lines/index.mjs";
import { eventsOf } from "../events/index.mjs";
import { standardsOf } from "../standards/index.mjs";
import { dutiesOf } from "../duties/index.mjs";
import { progressionsOf } from "../progressions/index.mjs";
import { intentOf } from "../intent/index.mjs";
import { localDay, overdueOn, isCalendarDate, bounds } from "../civil-time/index.mjs";
import { combine, governingZone, get as profileOf } from "../../../jurisdictions/index.mjs";
import { parseFrontmatter, normalizeType, vocabFor, STATES, OBJECT_TYPES, isMachineIdentity,
         createSha256, idPattern } from "../record-grammar/index.mjs";
import { RISK_TIERS, riskTierState, RESOLUTIONS, CORRESPONDENCE_DIRECTIONS, actionBasisFindings,
         correspondenceFindings, isQuoteEntry, quoteValue, quoteFindings, lifecycleFindings,
         CITATION_MAX, RISK_TIER_REASON_MAX, RISK_TIER_HISTORY_MAX, riskTierHistoryOf,
         governingLawsOf, requestLifecycleOf, consequenceState, respondsToEdgeFindings, checkActionExtension,
         recordsLawRefusal, recordsLawOf, counterpartyName, counterpartyFindings, actionKinds, addresseeIsOffice,
         counterpartyOffice,
         clockMovesNotMechanical, ACTION_FENCE_CHECKS, ACTION_ACT_CHECKS, GOVERNING_LAW_CHECKS, QUOTE_CHECKS,
         LIFECYCLE_CHECKS, RISK_TIER_REVISION_CHECKS, RECORDS_LAW_FENCE_CHECKS,
         ACTION_CATALOGUE_CHECKS, seeksOf, OVERRIDE_GROUNDS, SUCCESS_RECORD_ID_RE,
         premiseOverrideOf, overrideGroundFindings, copiedFindings, partnersFindings, pressTermsFindings,
         entryFieldFindings, actionFieldFindings, stageInLaw } from "../action-grammar/index.mjs";
import { ACTIONS_TABLES, migrateActions } from "./schema.mjs";
import { actionRecordsOf, noSuchAction } from "../action-records/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { RecordCore, RecordContext, SqlHandle, Row, SqlValue } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { PromoteAnswer, StepCheck, StepProjection } from "../promotion/index.mjs" */
/** @import { Registered, RegistrationRefused } from "../retrieval/index.mjs" */
/** @import { Content, ContentHost } from "../content/index.mjs" */
/** @import { Conformance } from "../conformance/index.mjs" */
/** @import { Consequences, Viewer as SuccessViewer } from "../consequences/index.mjs" */
/** @import { Asked } from "../project-roster/index.mjs" */
/** @import { LocalFacts, ViewAnswer } from "../local-facts/index.mjs" */
/** @import { Entities, ReadEntityAnswer } from "../entities/index.mjs" */
/** @import { Lines, DoState } from "../lines/index.mjs" */
/** @import { Events } from "../events/index.mjs" */
/** @import { Refused as StandardsRefused, InForceAtAnswer } from "../standards/index.mjs" */
/** @import { Duties, DutiesHost } from "../duties/index.mjs" */
/** @import { ProgressionRead } from "../progressions/index.mjs" */
/** @import { ProgressionRefusal, GenericRefusal as ProgressionGenericRefusal } from "../progressions/checks.mjs" */
/** @import { IntentHost, NoneExistsReader } from "../intent/index.mjs" */
/** @import { ActionRecords } from "../action-records/index.mjs" */
/** @import { FrontMap, FrontValue, FrontList, Finding } from "../record-grammar/frontmatter.mjs" */
/** @import { View, Profile, TimeZone, Giver, Counterparty, ActionKind, Vocabulary, RecordsLaw, LawStage } from "../../../jurisdictions/types.mjs" */

/* ------------------------------------------------------------------ the module's shared kinds
 * An action's front matter is record-grammar's `FrontMap` (its values `FrontValue`, its lists `FrontList`), as
 * `parseFrontmatter` decodes it; this module names no kind of its own for it. */

/**
 * The host an instance is reached on (K61): a Durable Object's state, whose `storage` holds the SQL handle, stated as
 * the host every provider this module makes on it accepts (record-core, membership, retrieval, content, entities, lines,
 * standards, duties, progressions, intent; ARCH: a user states the host its providers accept). It is also the key of
 * the one instance per host.
 * @typedef {IntentHost & ContentHost & DutiesHost & DoState} ActionsHost
 */
/**
 * The storage this module reads its own tables through (`storage.sql`), handed in or the host's own.
 * @typedef {{ readonly sql: SqlHandle }} ActionsStorage
 */
/**
 * The instance bindings this module reads: `BIO_NOW_MS`, the instance clock in milliseconds when no clock is handed in
 * (`#nowMs`). The rest are handed on to `action-records` unread.
 * @typedef {{ readonly BIO_NOW_MS?: string | number | null | undefined }} ActionsEnv
 */
/**
 * The instance clock handed in: milliseconds, read as `Number(now())` (`#nowMs`).
 * @typedef {() => number | string | null | undefined} ActionsClock
 */
/**
 * What this module asks of promotion (its class is not exported): the one write path (R47; promotion R39) and the
 * registration of this module's check and projection (R1–R3, R7, R11, R33).
 * @typedef {Object} ActionsPromotion
 * @property {(pkg: unknown) => PromoteAnswer} promote
 * @property {(module: unknown, step?: { check?: StepCheck | null, project?: StepProjection | null }) => unknown} registerStep
 */
/**
 * What this module asks of retrieval (R12, R25; retrieval R53, R56): the registration of its facts and of its
 * projection decoration. A test may hand its own seam.
 * @typedef {Object} ActionsRetrieval
 * @property {(module: unknown, fn: unknown) => Registered | RegistrationRefused} registerActionFacts
 * @property {(module: unknown, fn: unknown) => Registered | RegistrationRefused} registerProjectionDecoration
 */
/**
 * R95 (T45): what a response listener is told of a received entry: the action, the entry's place in its ledger, the
 * action's project (null with none), who recorded it and the day it was received.
 * @typedef {{ action: string, ord: number, project: string | null, recorder: string, at: string }} ResponseNotice
 */
/** R95: a module's response listener, and the module that registered it. @typedef {{ module: unknown, fn: (notice: ResponseNotice) => unknown }} HeldResponseListener */
/**
 * What this module asks of standards (R64, R97): whether a standard is in force on a day (`inForceAt`) and the
 * registration of its own-sending check (its R53); handed on to `action-records` (`standardRead`). A test may hand its own.
 * @typedef {Object} ActionsStandards
 * @property {(args?: { key?: unknown, standard?: unknown, portion?: unknown, date?: unknown, viewer?: unknown }) => StandardsRefused | InForceAtAnswer} inForceAt
 * @property {(module: unknown, fn: unknown) => unknown} [registerOwnSendingCheck]
 */
/**
 * What this module hands on to `action-records` of progressions (R70): its `readProgression` (its R5). A test may hand
 * its own.
 * @typedef {Object} ActionsProgressions
 * @property {(args?: { progressionKey?: unknown, version?: unknown, viewer?: unknown }) => ProgressionRead | ProgressionRefusal | ProgressionGenericRefusal} readProgression
 */
/**
 * What this module asks of intent (R71; intent R33): the registration of its none-exists reader. A test may hand its own.
 * @typedef {Object} ActionsIntent
 * @property {(reader: NoneExistsReader) => unknown} registerNoneExistsReader
 */
/**
 * What this module asks of project-roster (R66; its R23): a project's scope. A test may hand its own.
 * @typedef {Object} ActionsProjectRoster
 * @property {(projectId: Asked) => { scope: string, since: string | null, by: string | null }} projectScope
 */
/**
 * What `actionsOf` is handed on its first call (K61): each module it uses, else that module's factory on the same host.
 * `null` for `retrieval`, `events`, `duties`, `consequences`, `standards` or `intent` registers nothing with it; with no
 * `env` and none handed in, `consequences`, `standards` and `intent` are not made here (R97, R71). `now` is the instance
 * clock in milliseconds; `env` the instance bindings.
 * @typedef {Object} ActionsDeps
 * @property {ActionsStorage} [storage]
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {ActionsPromotion} [promotion]
 * @property {ActionRecords | null} [records]
 * @property {ActionsRetrieval | null} [retrieval]
 * @property {Content | null} [content]
 * @property {Conformance | null} [conformance]
 * @property {Entities | null} [entities]
 * @property {Lines | null} [lines]
 * @property {Events | null} [events]
 * @property {ActionsStandards | null} [standards]
 * @property {Duties | null} [duties]
 * @property {ActionsProgressions | null} [progressions]
 * @property {Consequences | null} [consequences]
 * @property {ActionsProjectRoster | null} [projectRoster]
 * @property {LocalFacts | null} [localFacts]
 * @property {ActionsIntent | null} [intent]
 * @property {ActionsClock | null} [now]
 * @property {ActionsEnv | null} [env]
 */
/**
 * What the class is built from: `ActionsDeps` with the four modules every instance holds, and its host.
 * @typedef {Object} ActionsParts
 * @property {ActionsStorage} storage
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {ActionsPromotion} promotion
 * @property {ActionsHost} host
 * @property {ActionRecords | null} [records]
 * @property {ActionsRetrieval | null} [retrieval]
 * @property {Content | null} [content]
 * @property {Conformance | null} [conformance]
 * @property {Entities | null} [entities]
 * @property {Lines | null} [lines]
 * @property {Events | null} [events]
 * @property {ActionsStandards | null} [standards]
 * @property {Duties | null} [duties]
 * @property {ActionsProgressions | null} [progressions]
 * @property {Consequences | null} [consequences]
 * @property {ActionsProjectRoster | null} [projectRoster]
 * @property {LocalFacts | null} [localFacts]
 * @property {ActionsIntent | null} [intent]
 * @property {ActionsClock | null} [now]
 * @property {ActionsEnv | null} [env]
 */
/**
 * The modules an instance reaches beyond its four (`#deps`): each handed in, made on the host at first use, null where
 * none was handed, or `false` where it could not be made on this host (`#reach`; read as null).
 * @typedef {Object} ActionsProviders
 * @property {ActionsHost} host
 * @property {ActionRecords | null} records
 * @property {ActionsRetrieval | null} retrieval
 * @property {Content | null} content
 * @property {Conformance | false | null | undefined} conformance
 * @property {Entities | null} entities
 * @property {Lines | false | null} lines
 * @property {Events | false | null} events
 * @property {ActionsStandards | false | null} standards
 * @property {Duties | false | null} duties
 * @property {ActionsProgressions | false | null} progressions
 * @property {Consequences | false | null} consequences
 * @property {ActionsProjectRoster | false | null} projectRoster
 * @property {LocalFacts | false | null} localFacts
 */
/**
 * The zone the team states (K5292), set as a view's `time_zone` (`#teamZoned`): its value, with the profile's status,
 * basis and givers where a profile gave the zone it replaces.
 * @typedef {{ value: string, status?: string, basis?: string, profile?: string, bases?: Giver[] }} TeamZone
 */
/**
 * A view whose zone is the team's (K5292): the profile view's members, where one is active, with its `time_zone` the
 * team's; a view of nothing but that zone where none is.
 * @typedef {{ time_zone: TeamZone, counterparties?: Counterparty[], action_kinds?: ActionKind[],
 *             vocabulary?: Vocabulary, records_laws?: RecordsLaw[] }} TeamZonedView
 */
/**
 * R10, R68, R100: the view this module reads and hands out (`place()`, `governingView()`, `actionZone`): jurisdictions'
 * combined `View` (or local-facts' governing view of it), or one whose zone is the team's.
 * @typedef {View | TeamZonedView} ActionsView
 */
/**
 * A place `zoneOf`, `actionOverdue` and `actionFacts` read a zone from: a view, an IANA zone written out, or none.
 * @typedef {ActionsView | string | null | undefined} ActionPlace
 */
/**
 * The fields a refusing site adds beside a refusal's code and detail (`refuse`): its own values, under its own keys.
 * @typedef {{ readonly [field: string]: unknown }} ActionRefusalExtra
 */
/**
 * A refusal this module answers (`refuse`, `withRow`): `ok` false, its code as `reason` (and as `code` once `withRow`
 * has added its catalogue row), the catalogue row's `check` and `translation` where the catalogue holds one, and a
 * `detail` sentence; the fields its site adds (`ActionRefusalExtra`) stand beside these.
 * @typedef {{ ok: false, reason: string, code?: string, check?: string, translation?: string, detail?: string | undefined,
 *             readonly [field: string]: unknown }} ActionRefusal
 */
/**
 * A finding as an act's refusal lists it (`findingsOf`): the check, its message as `detail`, and its code and repairs
 * where the finding carries them.
 * @typedef {{ check: string, detail: string, code?: string, repairs?: string[] }} ActionFinding
 */
/**
 * A clock entry as R12 and R98 read it from an action's `clock[]`: its status, its date, and the basis and time of day
 * where it states them. Read off the front matter's map; never written as such.
 * @typedef {{ status?: FrontValue, date?: FrontValue, basis?: FrontValue, due_at?: FrontValue, due_zone?: FrontValue }} ClockEntry
 */
/**
 * An item of an action's `clock[]` as it is read before it is checked: an entry (an object, read by member), or a scalar
 * the grammar would refuse.
 * @typedef {ClockEntry | string | number | boolean | null} ClockItem
 */
/**
 * An action's stated counterparty (R9, R24) as this module reads it off the front matter's map: its state and kind, the
 * office's role and body (or a name), and the registry's `entity_id` where it states one.
 * @typedef {{ state?: FrontValue, kind?: FrontValue, role?: FrontValue, body?: FrontValue, name?: FrontValue,
 *             entity_id?: FrontValue }} CounterpartyRead
 */
/**
 * A place `zoneOf` is handed, as it reads one that is an object (R68): its `time_zone`, an object whose `value` states
 * the zone, or the zone itself. Any other value it is handed states none.
 * @typedef {{ readonly time_zone?: unknown }} ZonePlace
 */
/** A place's `time_zone` that is an object, as `zoneOf` reads it. @typedef {{ readonly value?: unknown }} ZoneHeld */
/**
 * R12: the six facts retrieval projects for an action (`actionFacts`), each null where the document states none.
 * @typedef {{ kind: string | null, risk_tier: 1 | 2 | 3 | null, counterparty_state: string | null,
 *             resolution: string | null, clock_next: string | null, clock_overdue: boolean | null }} ActionFacts
 */
/**
 * A live file carried byte for byte into a revision (`#carried`; record-core R13, R43): an inline file's text with its
 * size, or a blob's reference, each with its digest.
 * @typedef {{ path: string, text: string, bytes: number, sha256: string }
 *         | { path: string, blobSha: string | null | undefined, sha256: string, bytes: number | undefined }} CarriedFile
 */
/** An `action_basis` row (R3; this module's own table). @typedef {{ bundle_id: string, ord: number, target_id: string, target_type: string, kind: string, note: string | null, at: string | null, extent_capture: string | null }} ActionBasisRow */
/** A `correspondence` row (REC-24 (b); this module's own table). @typedef {{ bundle_id: string, ord: number, direction: string, at: string, medium: string | null, party: string | null, artifact_bundle_id: string | null, artifact_sha: string | null, account: string | null, author: string | null, recorded_at: string | null }} CorrespondenceRow */
/** An `action_quotes` row (D-148; this module's own table). @typedef {{ bundle_id: string, ord: number, amount: string, value: number | null, currency: string, basis: string | null, answers_ord: number, revises_ord: number | null, counterparty: string | null, at: string }} ActionQuoteRow */
/** An `action_overrides` row (R8, R74; this module's own table). @typedef {{ bundle_id: string, reason: string, ground: string | null, stated_by: string | null, at: string }} ActionOverrideRow */
/** An `action_field_history` row (R79, R82; this module's own table). @typedef {{ bundle_id: string, field: string, seq: number, value: string, reason: string | null, by: string | null, at: string }} ActionFieldHistoryRow */
/**
 * The body an op of this module is sent (`actionsOps`; its own door, decoded here): each field as the caller sent it.
 * @typedef {{ readonly target?: unknown, readonly laws?: unknown, readonly tier?: unknown, readonly reason?: unknown,
 *             readonly speaker?: unknown, readonly office_status?: unknown, readonly found_elsewhere?: unknown,
 *             readonly minutes?: unknown, readonly pressure?: unknown, readonly document?: unknown, readonly id?: unknown,
 *             readonly action?: unknown, readonly subject?: unknown, readonly counterparty?: unknown }} ActionsOpsBody
 */

export { ACTIONS_SCHEMA, ACTIONS_TABLES } from "./schema.mjs";
/* R107 (T50; N1178): `noSuchAction` is `action-records`' function (its R18), re-exported: one function, one answer, one
   row; only its home moved, because `action-records` is earlier in the order and answers the condition at seven sites. */
export { noSuchAction };

/** R13, R15: the longest reason, account, medium or party (the value of the retired legacy store's `RELEASE_ACK_MAX`). */
export const NOTE_MAX = 500;
/* REC-24: how long op=actioncorrespond holds the courtesy lock while it rewrites one document. Short on purpose — the
   op is a single append with no human step inside it. It is a COURTESY: promote's CAS on `base` is what actually
   prevents a lost update, and this only stops two members interleaving two accounts of the same exchange. */
export const CORRESPOND_LEASE_MS = 30000;
/** R27: the most quotes one read answers. */
export const QUOTES_MAX = 500;
/** R30: the most actions one page lists. */
export const ACTIONS_PAGE_MAX = 200;
/** R3 (N237, K351): the most `action_basis` and `correspondence` entries one action's document holds. */
export const ACTION_LEGS_MAX = 500;
export const ACTION_LEDGER_MAX = 500;
/** The pattern record-grammar's one id table answers for a prefix written out here (`PLN`, `ENT`), which it always holds
 *  (its R47); were it to hold none, loading this module fails, as reading `.source` of none would.
 *  @param {RegExp | null} re @returns {RegExp} */
function heldPattern(re) {
  if (re === null) throw new TypeError("Cannot read properties of null (reading 'source')");
  return re;
}
/** R46, R61 (S0-5): a plan's id, the core record-grammar's one id table answers for `PLN` (its R47), with or without a
 *  slug (`action-plans` mints it). No pattern of this module's own: a counter of four or more digits is accepted. */
const PLAN_ID_RE = new RegExp(`^${heldPattern(idPattern("PLN")).source.slice(1, -1)}(-[a-z0-9]+)*$`);
/** R9: an entity id of the registry's `ENT-` form (record-grammar's `idPattern`). */
const ENTITY_ID_RE = heldPattern(idPattern("ENT"));
/** R48 (K597 (1)): the kinds of pressure a received entry may be marked with. */
export const PRESSURE_KINDS = Object.freeze(["legal", "retaliation", "discrediting", "other"]);
/** R71 (intent R33): the most answers `noneExistsFor` gives. */
export const NONE_EXISTS_MAX = 50;
/** R74 (T45): the quick route offered beside `OVERRIDE_NO_GROUND` (reconciliation R16). */
export const QUICK_ROUTE = Object.freeze({ kind: "one_finding_case" });
/** R92 (T45): the most open items one read answers. */
export const OPEN_ITEMS_MAX = 200;
/** R108 (T51): the longest meeting name of the minutes a reply on a public comment carries. */
export const MINUTES_MEETING_MAX = 200;
/** R108: the kind a reply carries minutes on (the vocabulary's id for a public comment, action-grammar's `ACTION_KINDS`). */
const PUBLIC_COMMENT = "public_comment";
/* R108: the scalar fields of a passage's extent the entry holds flat (K2849), read back by content's `citationExtent`. */
const MINUTES_EXTENT_FIELDS = Object.freeze(["ref", "page", "sheet", "cell", "slide", "shape", "para", "run", "range", "table",
  "part", "space", "cited_as"]);
/** @param {unknown} k @returns {boolean} */
const isMinutesKey = (k) => typeof k === "string" && k.startsWith("minutes_");
/* R74: the flat keys a premise override's ground is held under (K2849). */
/* R81, R83, R94: the flat keys an entry's T45 fields are held under (K2849). */
const ENTRY_FIELD_KEYS = Object.freeze(["speaker", "office_words", "office_status", "found_elsewhere", "found_elsewhere_note"]);
const OVERRIDE_KEYS = Object.freeze(["ground_kind", "ground_citation", "ground_date", "ground_what", "ground_when"]);
/* R99 (T46; DEC-194, N913): the words of `words.json` (`docs/development/ux-substrate/screens/words.json`) this module
   answers its keyed sentences with, each `en` verbatim, read by key, as membership's `HANDLE_WORDS` and extraction's
   `TRANSCRIBE_WORDS` are. The design stream's words: re-worded there, then re-taken here by key, never a copy.
   `{reason}` is left for the screen, with the member's reason as recorded answered beside it (R82). */
export const ACTIONS_WORDS = Object.freeze({
  "actions.override.ground_not_stated": word("actions.override.ground_not_stated"),
  "actions.reply.not_owed": word("actions.reply.not_owed", { reason: "{reason}" }),
  "actions.openitems.not_office": word("actions.openitems.not_office"),
  "actions.recognition.promise_only": word("actions.recognition.promise_only"),
});
/* The member-facing sentences T45 added (R74, R82, R92, R93; R87's `actions.scope.published_stays` is `action-records`'
   since T47, its R14), each answered as its key and the words `words.json`
   holds for it (R99): filings and the surfaces render the key, `says` its words. */
/** A key of `ACTIONS_WORDS` (R99).
 *  @typedef {"actions.override.ground_not_stated" | "actions.reply.not_owed" | "actions.openitems.not_office"
 *            | "actions.recognition.promise_only"} ActionsWordKey */
/** @param {ActionsWordKey} key @returns {Readonly<{ key: ActionsWordKey, says: string }>} */
const keyed = (key) => Object.freeze({ key, says: ACTIONS_WORDS[key] });
export const T45_SENTENCES = Object.freeze({
  ground_not_stated: keyed("actions.override.ground_not_stated"),
  reply_not_owed: keyed("actions.reply.not_owed"),
  openitems_not_office: keyed("actions.openitems.not_office"),
  recognition_promise_only: keyed("actions.recognition.promise_only"),
});
/** R82, R99: the member's reason for `reply_owed: false` as recorded, the `{reason}` beside `actions.reply.not_owed`;
 *  null when none is held.
 *  @param {FrontMap | null | undefined} fm @returns {string | null} */
const replyOwedReason = (fm) => (fm && typeof fm.reply_owed_reason === "string" && fm.reply_owed_reason.trim()
  ? fm.reply_owed_reason.trim() : null);

/* D-149: the one write that may set or change an action's governing laws is `actionLaws`, and it says so to `promote`
   under this Symbol. A Symbol: no JSON body a caller sends can carry one, so `op=promote` cannot claim to be the act. */
const LAWS_ACT = Symbol("d149-laws-act");
/* REC-214: the one write that may change an action's risk tier after intake, or append to its history, is
   `actionRiskTier`, and it says so to `promote` under this Symbol, for LAWS_ACT's reason. */
const RISK_TIER_ACT = Symbol("rec214-risk-tier-act");

/* The catalogue-backed refusals: each carries its code, check and translation (the Provides' "Terms"). */
const ROWS = Object.assign({}, ACTION_FENCE_CHECKS, ACTION_ACT_CHECKS, GOVERNING_LAW_CHECKS, QUOTE_CHECKS,
  LIFECYCLE_CHECKS, RISK_TIER_REVISION_CHECKS, RECORDS_LAW_FENCE_CHECKS, ACTION_CATALOGUE_CHECKS);
/** A value `withRow` reads to tell a catalogue-backed refusal: its `ok`, its code, and the row fields it may carry.
 *  @typedef {{ readonly ok?: unknown, readonly reason?: unknown, readonly code?: unknown, readonly check?: unknown,
 *              readonly translation?: unknown }} RowedRead */
/**
 * A refusal with its catalogue row: `r` itself when it is not a refusal (`ok` false with a string `reason`) or its code
 * has no row in the catalogue; else a copy of it with `code` (its `reason` where it carries none), and the row's `check`
 * and `translation` where it carries none. Writes nothing; never throws.
 * @template T
 * @param {T} r any value; an act's answer
 * @returns {T}
 */
export function withRow(r) {
  if (!r || typeof r !== "object") return r;
  /** @type {RowedRead} */
  const o = r;
  if (o.ok !== false || typeof o.reason !== "string") return r;
  const row = ROWS[o.reason];
  if (!row) return r;
  return { ...r, code: o.code ?? o.reason, check: o.check ?? row.check, translation: o.translation ?? row.translation };
}
/** @param {string} code @param {string | undefined} detail @param {ActionRefusalExtra | null} [extra]
 *  @returns {ActionRefusal} */
const refuse = (code, detail, extra) => withRow({ ok: false, reason: code, detail, ...(extra || {}) });

/* R43 (N217, K275; R107, T50): `noSuchAction`, the one answer to one condition (no action the caller may see answers to
   an id: absent, invisible, or a bundle that is not an action, alike), is `action-records`' (its R18) and re-exported
   above. This module answers through it at R29's read and at R86's link. */

/* R45 (N427, K711). THE ONE ANSWER TO ONE CONDITION: an action's stated contact names no member of the instance. This
   write answers it through here, and so does every later module asking it (`action-plans` R18), so
   `CONTACT_NOT_A_MEMBER` is minted at one site with its one row (C-117.11). The detail is this write's own fixed
   sentence; `extra` adds a caller's fields beside these and never replaces one. Writes nothing and never throws. */
const CONTACT_NOT_A_MEMBER_DETAIL = localize("actions.index.contact_names_a_member_of", "contact names a member of your team by member id, and this one names none. Nothing was written.");
const CONTACT_NOT_A_MEMBER_FIXED = new Set(["ok", "reason", "code", "check", "translation", "detail"]);
/**
 * @param {unknown} [extra] a caller's fields to stand beside the refusal's own (an object; any other value adds none)
 * @returns {ActionRefusal & { code: string, detail: string }}
 */
export function contactNotAMember(extra = null) {
  /** @type {[string, unknown][]} */
  let own = [];
  try {
    if (extra && typeof extra === "object" && !Array.isArray(extra))
      own = Object.entries(/** @type {ActionRefusalExtra} the caller's own fields, guarded above */ (extra))
        .filter(([k]) => !CONTACT_NOT_A_MEMBER_FIXED.has(k));
  } catch { own = []; }
  /* DEC-49 REGION is-contact-member */
  const row = ACTION_CATALOGUE_CHECKS.CONTACT_NOT_A_MEMBER;
  return { ok: false, reason: "CONTACT_NOT_A_MEMBER", code: "CONTACT_NOT_A_MEMBER", check: row.check,
           translation: row.translation, ...Object.fromEntries(own), detail: CONTACT_NOT_A_MEMBER_DETAIL };
  /* END DEC-49 REGION is-contact-member */
}
/** R45 (N427): a stated contact's member id, `member:<id>` or bare, or null. Never throws.
 *  @param {unknown} v the stated contact @returns {string | null} */
export function contactId(v) {
  if (typeof v !== "string" || !v.trim()) return null;
  return v.trim().replace(/^member:/, "");
}
/* A value handed on as it is, its kind left unstated where the provider's stated domain cannot yet take what this module
   holds (ARCH, "A conversion leaves unstated what a provider cannot yet take"): action-records states its `progressions`
   and `standards` as the whole providers' kinds, where actions holds only the members it uses, and its `badRiskTier` a
   string target and a `Given` tier, where the act hands on the target and tier its caller sent. */
/** @param v */
const unstated = (v) => v;

/** A grammar's findings (record-grammar's `Finding`, or this module's own of that shape), the errors among them listed.
 *  @param {{ check: string, severity: string, message: string, code?: string, repairs?: string[] }[]} list
 *  @returns {ActionFinding[]} */
const findingsOf = (list) => list.filter((x) => x.severity === "error")
  .map((x) => ({ check: x.check, detail: x.message, ...(x.code ? { code: x.code } : {}), ...(x.repairs ? { repairs: x.repairs } : {}) }));

/* R12, REC-24 (f): the clock, read from the DOCUMENT and never from a second store. The next PENDING deadline is the
   earliest date on a clock[] entry still marked pending. Pure over the frontmatter, so the projection writer, the
   read-time derivation and any later consumer compute one number by construction rather than by agreement. */
/** The items of the `clock[]` an action's front matter states (none where it states no list), each read by member where
 *  it is an object (R12; the caller's front matter, guarded by each reader).
 *  @param {FrontMap | null | undefined} fm @returns {ClockItem[]} */
function clockItems(fm) {
  return Array.isArray(fm?.clock) ? /** @type {ClockItem[]} the caller's clock entries, each guarded where read */ (fm.clock) : [];
}
/** @param {FrontMap | null | undefined} fm an action's front matter @returns {string | null} the next pending date */
export function actionClockNext(fm) {
  /** @type {string[]} */
  const pending = [];
  for (const e of clockItems(fm))
    if (e && typeof e === "object" && e.status === "pending"
        && typeof e.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.date)) pending.push(e.date);
  pending.sort();
  return pending.length ? pending[0] ?? null : null;
}
/** An instant of `nowMs`, to the second, in record-grammar's `ISO_TS_RE` form (civil-time reads no other).
 *  @param {unknown} nowMs milliseconds, or what `Number` reads as them (0 where it reads none) @returns {string} */
export function instantOf(nowMs) {
  const n = Number(nowMs);
  return new Date(Math.floor((Number.isFinite(n) ? n : 0) / 1000) * 1000).toISOString().replace(".000Z", "Z");
}
/** R68 (N611, K1681; T47, N960): the IANA zone a place states: a view's (`place()`'s) `time_zone` value, or null when
 *  it states none (none held, or the active profiles disagree, so it is withheld). A string is read as the zone itself.
 *  The read for a module with no office; an action's clock is read in R100's `actionZone`. Writes nothing; never throws.
 *  @param {unknown} place a view, a zone written out, or anything else (which states none) @returns {string | null} */
export function zoneOf(place) {
  try {
    if (typeof place === "string") return place.trim() || null;
    const tz = place && typeof place === "object" ? /** @type {ZonePlace} the caller's place, read by member */ (place).time_zone : null;
    const v = tz && typeof tz === "object" ? /** @type {ZoneHeld} the caller's zone, read by member */ (tz).value : tz;
    return typeof v === "string" && v.trim() ? v.trim() : null;
  } catch { return null; }
}
/** R100 (T47; N960; K1444 (iii); K3027 doubt 12): the IANA zone an action's clock is read in, the one spelling of it
 *  (`action-clocks` reads it, its R21): for the action whose document is `fm`, the `time_zone` of the active profile that
 *  gives its addressed office (the counterparty's role and body in `view`'s `counterparties`, R9), or, for an action whose
 *  deadlines run at its kind's venue, the profile that gives that kind (`view`'s `action_kinds`); else `view`'s own
 *  `time_zone` (`zoneOf`); null when none is held, and every local day read through it is then undetermined, never the
 *  UTC day. `view` is the view R10 reads. Writes nothing; never throws.
 *  @param {FrontMap | null | undefined} fm the action's front matter
 *  @param {unknown} view the view R10 reads (anything else states no zone) @returns {string | null} */
export function actionZone(fm, view) {
  try {
    if (!view || typeof view !== "object") return null;
    const held = /** @type {ActionsView} the caller's view, read by member */ (view);
    const cp =/** @type {CounterpartyRead | null} the caller's counterparty map, read by member */
      (fm && typeof fm === "object" && fm.counterparty && typeof fm.counterparty === "object" ? fm.counterparty : null);
    /** @type {string | null} */
    let pid = null;
    if (cp && cp.state === "named" && (cp.kind === undefined || cp.kind === null || cp.kind === "office")
        && typeof cp.role === "string" && cp.role.trim()) {
      const role = cp.role.trim(), body = typeof cp.body === "string" ? cp.body.trim() : null;
      const c = (Array.isArray(held.counterparties) ? held.counterparties : [])
        .find((x) => x && x.role === role && (body === null || x.body === body));
      pid = c && typeof c.profile === "string" ? c.profile : null;
    } else {
      const k = (Array.isArray(held.action_kinds) ? held.action_kinds : [])
        .find((x) => x && x.kind === (fm && typeof fm === "object" ? fm.action_kind : null) && x.venue);
      pid = k && typeof k.profile === "string" ? k.profile : null;
    }
    if (pid) {
      /** @type {Profile | null} */
      let p = null;
      try { p = profileOf(pid); } catch { p = null; }
      const z = zoneOf(p);
      if (z) return z;
    }
    return zoneOf(view);
  } catch { return null; }
}
/** R12, R25 (K1444 (iii)): the local day of `nowMs` in `zone`, or null with no zone or an unreadable one.
 *  @param {unknown} nowMs as `instantOf` reads it @param {string | null | undefined} zone @returns {string | null} */
export function localToday(nowMs, zone) {
  if (!zone) return null;
  const d = localDay(instantOf(nowMs), zone);
  return typeof d === "string" ? d : null;
}
const COB_RE = /close\s+of\s+business/i;
const WEEKDAY = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
/* R12 (K1444 (iii); civil-time R14): the close of the counterparty office's hours on `day`, `HH:MM`, from the view's
   `counterparties` entry for its role and body; null when the view holds no hours for it, or none that day. */
/** @param {FrontMap | null | undefined} fm @param {string} day @param {ActionPlace} place @returns {string | null} */
function closeOf(fm, day, place) {
  const cp = /** @type {CounterpartyRead | null} the caller's counterparty map, read by member */
    (fm && fm.counterparty && typeof fm.counterparty === "object" ? fm.counterparty : null);
  const list = place && typeof place === "object" && Array.isArray(place.counterparties) ? place.counterparties : [];
  if (!cp) return null;
  const role = typeof cp.role === "string" ? cp.role.trim() : typeof cp.name === "string" ? cp.name.trim() : "";
  const body = typeof cp.body === "string" ? cp.body.trim() : null;
  const office = list.find((c) => c && c.role === role && (body === null || c.body === body));
  const weekly = office && office.hours && Array.isArray(office.hours.weekly) ? office.hours.weekly : null;
  if (!weekly) return null;
  const [y, m, d] = day.split("-").map(Number);
  const wd = WEEKDAY[new Date(Date.UTC(Number(y), Number(m) - 1, Number(d))).getUTCDay()];
  const closes = weekly.filter((h) => h && h.day === wd && typeof h.close === "string").map((h) => h.close).sort();
  return closes.length ? closes[closes.length - 1] ?? null : null;
}
/** R12 (K1444 (iii)): whether the next pending deadline has passed at `nowMs`, on the local day of the office's zone,
 *  never the UTC day: a deadline is met by anything on its day, and an entry whose basis says "close of business" is
 *  overdue from the close of the office's hours that day (`civil-time.overdueOn`, side `body`). `place` is the
 *  view R10 reads (its `counterparties`, `action_kinds` and `time_zone`), read in R100's `actionZone`, or a zone. True,
 *  false, or null when no zone is held or the comparison is undetermined.
 *  @param {FrontMap | null | undefined} fm the action's front matter @param {unknown} nowMs as `instantOf` reads it
 *  @param {ActionPlace} [place] @returns {boolean | null} */
export function actionOverdue(fm, nowMs, place = null) {
  /* R110: an entry stored `overdue` (R33's mechanical recheck; neither met nor waived) makes the clock overdue whatever
     `clock_next` is, and needs no zone to say so. */
  if (clockItems(fm).some((e) => e && typeof e === "object" && e.status === "overdue")) return true;
  const next = actionClockNext(fm);
  if (!next) return false;
  const zone = typeof place === "string" ? zoneOf(place) : actionZone(fm, place);
  if (!zone) return null;
  const at = instantOf(nowMs);
  /** @type {ClockEntry[]} */
  const entries = [];
  for (const e of clockItems(fm)) if (e && typeof e === "object" && e.status === "pending" && e.date === next) entries.push(e);
  let undetermined = false;
  for (const e of entries.length ? entries : [/** @type {ClockEntry} */ ({ date: next })]) {
    const close = typeof e.basis === "string" && COB_RE.test(e.basis) ? closeOf(fm, next, place) : null;
    const due = close ? { value: `${next}T${close}`, precision: "minute", zone } : { value: next, precision: "day", zone };
    /** @type {unknown} civil-time's answer, read only for its two verdicts */
    let r;
    try { r = overdueOn({ due, at, side: "body" }); } catch { r = null; }
    if (r === "overdue") return true;
    if (r !== "not_overdue") undetermined = true;
  }
  return undetermined ? null : false;
}

const DUE_AT_RE = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
/** R98 (T46; N922; `action-clocks` R3, its `dueAtOf`): the instant, in milliseconds, a clock entry's time of day
 *  (`due_at`, `YYYY-MM-DDTHH:MM[:SS]` on the entry's own date) falls at in the entry's `due_zone` where it states one,
 *  else in `zone` (R12's); null for an entry with a date only, or one whose time of day cannot be read, or whose wall
 *  time that zone skips or repeats that day (read by its date alone, never moved early). Pure; never throws.
 *  @param {ClockItem | undefined} e a clock entry @param {string | null | undefined} zone R12's zone
 *  @returns {number | null} */
export function dueInstant(e, zone) {
  try {
    const m = e && typeof e === "object" && typeof e.due_at === "string" ? DUE_AT_RE.exec(e.due_at) : null;
    /* `m` is read off `e`, so where `m` is held `e` is an entry. */
    if (!m || !e || typeof e !== "object" || m[1] !== e.date) return null;
    const z = typeof e.due_zone === "string" && e.due_zone.trim() ? e.due_zone.trim() : zone;
    if (typeof z !== "string" || !z) return null;
    const precision = m[3] ? "second" : "minute";
    const b = bounds({ value: m[0], precision, zone: z });
    const lo = b && "earliest" in b && typeof b.earliest === "string" ? Date.parse(b.earliest) : NaN;
    const hi = b && "latest" in b && typeof b.latest === "string" ? Date.parse(b.latest) : NaN;
    return Number.isFinite(lo) && hi - lo === (precision === "minute" ? 60000 : 1000) ? lo : null;
  } catch { return null; }
}
/* R98: whether a held entry's time of day has passed at `nowMs`: the instant is reached (`monitoring` R34 marks an entry
   due at it). */
/** @param {ClockItem | undefined} e @param {string | null | undefined} zone @param {number} nowMs @returns {boolean} */
function timedEntryPassed(e, zone, nowMs) {
  const at = dueInstant(e, zone);
  return at !== null && Number.isFinite(nowMs) && nowMs >= at;
}

/** R12: the six facts retrieval projects for an action, pure; all null for another type or an unparsable document.
 *  `place` is the view R10 reads (or a zone) the caller passes; `clock_overdue` is read in R100's zone, and without one
 *  it is null.
 *  @param {unknown} documentText the bundle's `bundle.md` @param {unknown} nowMs as `instantOf` reads it
 *  @param {ActionPlace} [place] @returns {ActionFacts} */
export function actionFacts(documentText, nowMs, place = null) {
  /** @type {ActionFacts} */
  const none = { kind: null, risk_tier: null, counterparty_state: null, resolution: null, clock_next: null, clock_overdue: null };
  /** @type {FrontMap | null} */
  let fm = null;
  try { fm = typeof documentText === "string" ? parseFrontmatter(documentText).data : null; } catch { fm = null; }
  if (!fm || typeof fm !== "object" || normalizeType(fm.object_type) !== "action") return none;
  const tier = riskTierState(fm.risk_tier);
  /** @type {FrontMap} */
  const cp = fm.counterparty && typeof fm.counterparty === "object" && !Array.isArray(fm.counterparty) ? fm.counterparty : {};
  return { kind: typeof fm.action_kind === "string" ? fm.action_kind : null,
           risk_tier: tier === 1 || tier === 2 || tier === 3 ? tier : null,
           counterparty_state: typeof cp.state === "string" ? cp.state : null,
           resolution: typeof fm.resolution === "string" ? fm.resolution : null,
           clock_next: actionClockNext(fm), clock_overdue: actionOverdue(fm, nowMs, place) };
}

/** @param {unknown} v a page size as asked @param {number} dflt @param {number} max @returns {number} */
const clampLimit = (v, dflt, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : dflt; };

export class Actions {
  /** @type {ActionsProviders} */
  #deps;
  /* R95 (T45): the response listeners, one per module (K31's pattern). */
  /** @type {HeldResponseListener[]} */
  #responseListeners = [];

  /* `actionsOf` always hands the parts with their host. The two defaults below are the class's from before its kinds were
     stated: with no parts, or no host, nothing here works (`storage.sql` throws, and no provider is made on a null host),
     and they stay so that such a call fails as it always has (a run-time change would drop them). */
  /** @param {ActionsParts} [parts] */
  constructor({ storage, record, membership, promotion, host = /** @type {ActionsHost} none handed */ (/** @type {unknown} */ (null)),
                records = null, retrieval = null, content = null,
                conformance = null, entities = null, lines = null, events = null, standards = null, duties = null,
                progressions = null, consequences = null, projectRoster = null, localFacts = null, now = null,
                env = null } = /** @type {ActionsParts} none handed */ (/** @type {unknown} */ ({}))) {
    /** @type {SqlHandle} the handle this module's own tables are read and written through */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {ActionsPromotion} */
    this.promotion = promotion;
    this.#deps = { host, records, retrieval, content, conformance: conformance ?? undefined, entities, lines, events, standards, duties,
                   progressions, consequences, projectRoster, localFacts };
    /** @type {ActionsEnv} the instance bindings (none: an empty set) */
    this.env = env && typeof env === "object" ? env : {};
    /** @type {ActionsClock | null} the instance clock handed in, or none */
    this.now = typeof now === "function" ? now : null;
  }

  /** R12, R25: retrieval's registrations, handed in or made on the host at first use. @returns {ActionsRetrieval} */
  get retrieval() { return this.#deps.retrieval ||= retrievalOf(this.#deps.host); }
  /* T47 (N961; split map §3): what this module records apart from the action's document, `action-records` (its R15):
     the proposals, receipts, scopes and promises the read answers (R25, R66, R30), and the four single-site judgments
     (R18, R23, R64, R70). Created at this module's creation (`actionsOf`); a test may pass its own. */
  /** @returns {ActionRecords} */
  get records() {
    return this.#deps.records ||= actionRecordsOf(this.#deps.host, { storage: { sql: this.sql }, record: this.record,
      membership: this.membership, progressions: unstated(this.#deps.progressions || null),
      standards: unstated(this.#deps.standards || null), now: this.now, env: this.env });
  }
  /** R11, R108: content, handed in or made on the host at first use. @returns {Content} */
  get content() { return this.#deps.content ||= contentOf(this.#deps.host); }
  /* R9: the subject registry's `readEntity` (entities R5), for an addressee's `entity_id`. */
  /** @returns {Entities} */
  get entities() { return this.#deps.entities ||= entitiesOf(this.#deps.host); }

  /* R9, R62, R65 (T33-73): the dated lines (`holderAt`, `structureAt`, `linesOf`), the events (`proceedingStatusAt`,
     `registerEventSource`), the held standards (`standardRead`, `inForceAt`) and the duties (`registerTriggerSource`),
     each reached on the same host unless a test passes its own; a host on which one cannot be created answers null, and
     what it would have answered is answered undetermined, never guessed. `held` reads the module's slot in `#deps`,
     `keep` sets it. */
  /**
   * @template T
   * @param {() => T | false | null | undefined} held @param {(v: T | false) => void} keep
   * @param {(host: ActionsHost) => T} make @returns {T | null}
   */
  #reach(held, keep, make) {
    if (held() === undefined || held() === null) {
      try { keep(make(this.#deps.host)); } catch { keep(false); }
    }
    return held() || null;
  }
  /** @returns {Lines | null} */
  get lines() { return this.#reach(() => this.#deps.lines, (v) => { this.#deps.lines = v; }, (h) => linesOf(h)); }
  /** @returns {Events | null} */
  get events() { return this.#reach(() => this.#deps.events, (v) => { this.#deps.events = v; }, (h) => eventsOf(h)); }
  /** @returns {ActionsStandards | null} */
  get standards() {
    return this.#reach(() => this.#deps.standards, (v) => { this.#deps.standards = v; },
      /** @returns {ActionsStandards} */ (h) => standardsOf(h, undefined));
  }
  /** @returns {Duties | null} */
  get duties() { return this.#reach(() => this.#deps.duties, (v) => { this.#deps.duties = v; }, (h) => dutiesOf(h)); }
  /* R70: the progression definitions (`readProgression`, its R5), reached on the same host unless a test passes its own. */
  /** @returns {ActionsProgressions | null} */
  get progressions() {
    return this.#reach(() => this.#deps.progressions, (v) => { this.#deps.progressions = v; },
      /** @returns {ActionsProgressions} */ (h) => progressionsOf(h));
  }
  /* T45: the success records and the own-act registration (consequences R19, R20), the projects' scopes (project-roster
     R23) and the group's governing view (local-facts R12), each reached on the same host unless a test passes its own. */
  /** @returns {Consequences | null} */
  get consequences() {
    return this.#reach(() => this.#deps.consequences, (v) => { this.#deps.consequences = v; },
      (h) => consequencesModule(h, { record: this.record, membership: this.membership, promotion: this.promotion }));
  }
  /** @returns {ActionsProjectRoster | null} */
  get projectRoster() {
    return this.#reach(() => this.#deps.projectRoster, (v) => { this.#deps.projectRoster = v; },
      /** @returns {ActionsProjectRoster} */ (h) => projectRosterOf(h, { record: this.record, membership: this.membership }));
  }
  /** @returns {LocalFacts | null} */
  get localFacts() {
    return this.#reach(() => this.#deps.localFacts, (v) => { this.#deps.localFacts = v; },
      (h) => localFactsOf(h, { record: this.record, membership: this.membership }));
  }

  /* R9: the kind the registry holds `entityId` as, or null when it holds none or cannot be read. */
  /** @param {unknown} entityId @returns {string | null} */
  #entityKind(entityId) {
    /** @type {ReadEntityAnswer | null} */
    let r = null;
    try { r = this.entities.readEntity({ entityId }); } catch { r = null; }
    return r && r.ok && r.found && r.entity && typeof r.entity.kind === "string" ? r.entity.kind : null;
  }
  /** @param {unknown} entityId @returns {boolean} */
  #namesPerson(entityId) { return this.#entityKind(entityId) === "person"; }
  /* R8, R30: conformance's `determinationRead` (its R9; K252). Reached on the same host unless a test passes its own; a
     host on which it cannot be created answers null, and R8 then refuses, never passes. */
  /** @returns {Conformance | null} */
  get conformance() {
    if (this.#deps.conformance === undefined || this.#deps.conformance === null) {
      try { this.#deps.conformance = conformanceOf(this.#deps.host); } catch { this.#deps.conformance = false; }
    }
    return this.#deps.conformance || null;
  }

  /** Creates this module's tables and adds the columns later rounds added (R11, R74); idempotent. @returns {void} */
  migrate() {
    migrateActions(this.sql);
    /* R11: the leg's pinned capture, on a table created before it had the column. */
    const cols = [...this.sql.exec(`PRAGMA table_info(action_basis)`)].map((r) => r.name);
    if (!cols.includes("extent_capture")) this.sql.exec(`ALTER TABLE action_basis ADD COLUMN extent_capture TEXT`);
    /* R74 (T45): an override's ground, on a table created before it had the column. */
    const ocols = [...this.sql.exec(`PRAGMA table_info(action_overrides)`)].map((r) => r.name);
    if (!ocols.includes("ground")) this.sql.exec(`ALTER TABLE action_overrides ADD COLUMN ground TEXT`);
  }

  /** @param {string} q @param {...unknown} a the bound values @returns {Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a the bound values @returns {Row | null} */
  #one(q, ...a) { for (const r of this.sql.exec(q, ...a)) return r; return null; }

  /* The instance clock: an explicit `now` (the caller's as-of), then the injected clock, then `env.BIO_NOW_MS`, then
     the wall. An ABSENT param is null or "" and falls through, never read as the epoch. */
  /** @param {unknown} explicit the caller's as-of, in milliseconds or what `Number` reads as them @returns {number} */
  #nowMs(explicit) {
    if (explicit !== undefined && explicit !== null && explicit !== "") {
      const e = Number(explicit);
      if (Number.isFinite(e) && e >= 0) return e;
    }
    if (this.now) { const n = Number(this.now()); if (Number.isFinite(n) && n >= 0) return n; }
    const v = Number(this.env && this.env.BIO_NOW_MS);
    if (Number.isFinite(v) && v >= 0) return v;
    return Date.now();
  }

  /* R10: the active profiles' combined view (record-core R26), or null with none active or none combinable. */
  /** @returns {View | null | undefined} */
  #view() {
    /** @type {unknown} record-core's setting, read only as a list of profile ids */
    let ids = null;
    try { ids = this.record.getSetting("jurisdiction_profiles"); } catch { ids = null; }
    if (typeof ids === "string") { try { ids = JSON.parse(ids); } catch { ids = null; } }
    if (!Array.isArray(ids) || !ids.length) return null;
    const c = combine(ids);
    return c && c.ok ? c.view : null;
  }
  /** R68 (K1444 (iii); N611, K1681; T47, N960): the active profiles' combined view as they stand at the call (K1649),
   *  the read for a module with no office (its `time_zone` the group's zone, `zoneOf(place())`), or null when none can
   *  be read. An action's clock is never read in it: it is read in R100's `actionZone`. Writes nothing; never throws.
   *  @returns {ActionsView | null | undefined} */
  place() {
    try { return this.#teamZoned(this.#view()); } catch { return null; }
  }
  /* R68, K5292 (jurisdictions R98): `view` with its `time_zone` the team's governing zone: `governingZone` over the active
     profiles and record-core's `team_time_zone` (local-facts R22), so the team's stated zone governs when no profile gives
     one (a view of nothing but that zone then) and a profile's zone stands when no team zone is set. Never throws. */
  /** @param {ActionsView | null | undefined} view @returns {ActionsView | null | undefined} */
  #teamZoned(view) {
    /** @type {string | null} */
    let z = null;
    try {
      /** @type {unknown} record-core's setting, handed to `governingZone` as it reads */
      let ids = this.record.getSetting("jurisdiction_profiles");
      if (typeof ids === "string") { try { ids = JSON.parse(ids); } catch { ids = null; } }
      z = governingZone(ids, this.record.getSetting("team_time_zone"));
    } catch { z = null; }
    if (!z || (view && view.time_zone && view.time_zone.value === z)) return view;
    return { ...(view || {}), time_zone: { ...(view && typeof view.time_zone === "object" ? view.time_zone : {}), value: z } };
  }
  /** R10 (T45; N858; reconciliation R7): the view this module reads for kinds, counterparties, venues, records laws and
   *  response statuses: `local-facts.governingView` (its R12), so a group's confirmed rule governs here as in
   *  `action-clocks`; with no group rule it is `combine`'s own answer. A host on which local-facts cannot be reached, or
   *  a view it cannot answer, reads the combined view. Null with none.
   *  @returns {View | null | undefined} */
  #governing() {
    const lf = this.localFacts;
    /** @type {ViewAnswer | null} */
    let v = null;
    try { v = lf && typeof lf.governingView === "function" ? lf.governingView() : null; } catch { v = null; }
    if (v && v.ok === true && v.view && typeof v.view === "object") return v.view;
    return this.#view();
  }
  /** R10, R100: the view this module reads (`#governing`), for R100's `actionZone`; null with none. Never throws.
   *  @returns {ActionsView | null | undefined} */
  governingView() {
    try { return this.#teamZoned(this.#governing()); } catch { return null; }
  }
  /* R81 (T45): the response statuses the governing view holds for `kind` (jurisdictions R58, R77: an entry with no
     `applies_to` applies to every kind), as tokens; null when the view holds none. */
  /** @param {unknown} kind @returns {string[] | null} */
  #responseStatuses(kind) {
    const v = this.#governing();
    const list = v && v.vocabulary && Array.isArray(v.vocabulary.response_statuses) ? v.vocabulary.response_statuses : [];
    /** @type {string[]} */
    const held = [];
    for (const s of list)
      if (s && typeof s.status === "string"
          && (s.applies_to === undefined || s.applies_to === null || s.applies_to === kind)) held.push(s.status);
    return held.length ? held : null;
  }
  /* R85 (T45; my reading, J1 7): the stages the governing view's records law for `law` lists (jurisdictions R76): the
     entry whose citation is `law`, else whose name is; null when none is matched or it lists none. */
  /** @param {unknown} law @returns {LawStage[] | null} */
  #lawStages(law) {
    if (typeof law !== "string" || !law.trim()) return null;
    const v = this.#governing();
    const laws = v && Array.isArray(v.records_laws) ? v.records_laws : [];
    const t = law.trim();
    const e = laws.find((l) => l && l.citation === t) || laws.find((l) => l && l.name === t);
    return e && Array.isArray(e.stages) ? e.stages : null;
  }
  /* R9, R93 (T45): the governing view's entry for an action kind, or null. */
  /** @param {unknown} kind @returns {ActionKind | null} */
  #kindEntry(kind) {
    const v = this.#governing();
    const list = v && Array.isArray(v.action_kinds) ? v.action_kinds : [];
    return list.find((k) => k && k.kind === kind) || null;
  }
  /** R10, R42 (N231; action-grammar R1's `actionKinds`): the kinds this instance accepts now: the product's own and the active profiles' combined
   *  view. Writes nothing and never throws: a view that cannot be read answers the product's kinds alone. */
  kinds() {
    /** @type {View | null | undefined} */
    let view = null;
    try { view = this.#governing(); } catch { view = null; }
    try { return actionKinds(view); } catch { return actionKinds(null); }
  }

  /* The held version's `bundle_sha`, the compare-and-swap base (record-core R41). */
  /** @param {string} id @returns {string | null} */
  #baseOf(id) { const h = this.record.head(id); return h ? h.bundleSha : null; }
  /* Every live file but bundle.md, carried byte for byte into a revision (record-core R13, R43). */
  /** @param {string} id @returns {CarriedFile[]} */
  #carried(id) {
    /** @type {CarriedFile[]} */
    const out = [];
    for (const path of this.record.livePaths(id) || []) {
      if (path === "bundle.md") continue;
      const f = this.record.readFile(id, path);
      if (!f) continue;
      /* An inline file holds its `text` (record-core R13); a blob holds none. */
      out.push("text" in f && typeof f.text === "string"
        ? { path, text: f.text, bytes: new TextEncoder().encode(f.text).length, sha256: f.sha256 }
        : { path, blobSha: "blobSha" in f ? f.blobSha : undefined, sha256: f.sha256, bytes: "bytes" in f ? f.bytes : undefined });
    }
    return out;
  }
  /* R16 (N261): the courtesy lock is given back through record-core's own release (its R61), which never throws. */
  /** @param {string} id @param {string} who */
  #releaseLease(id, who) { this.record.releaseLease(id, who); }
  /** The front matter of `id`'s held `bundle.md`, or null when none is held or it decodes to none.
   *  @param {string} id @returns {FrontMap | null} */
  #heldFm(id) {
    const f = this.record.readFile(id, "bundle.md");
    /* An inline file holds its `text` (record-core R13); a blob holds none. */
    if (!f || !("text" in f) || typeof f.text !== "string") return null;
    const fm = parseFrontmatter(f.text).data;
    return fm && typeof fm === "object" ? fm : null;
  }
  /** The `bundles` row of `id` (its id, type and state; record-core's read contract, R37) when the viewer may see it, else
   *  null. @param {string} id @param {unknown} viewer @returns {Row | null} */
  #visibleAction(id, viewer) {
    const gate = viewerPredicate(viewer);
    return this.#one(`SELECT b.bundle_id, b.object_type, b.current_state FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`,
                     id, ...gate.args);
  }

  /* K57's small helpers, copied from the retired legacy store at the extraction; this module keeps its own copy. */
  /**
   * A `state_history` entry as `#appendStateHistory` writes it: its instant, and the rest written as text.
   * @typedef {{ timestamp: string, from_state: unknown, to_state: unknown, blurb: unknown, author: unknown }} StateHistoryLine
   */
  /** @param {string} text a document @param {StateHistoryLine} e @returns {string | null} null when it cannot be spliced */
  static #appendStateHistory(text, e) {
    const lines = text.split("\n");
    if (lines[0] !== "---") return null;
    const end = lines.indexOf("---", 1);
    if (end === -1) return null;
    const block = [`  - timestamp: "${e.timestamp}"`,
                   `    from_state: ${e.from_state}`,
                   `    to_state: ${e.to_state}`,
                   `    blurb: "${e.blurb}"`,
                   `    author: ${e.author}`];
    let at = -1;
    for (let i = 1; i < end; i++) if (/^state_history:/.test(lines[i] ?? "")) { at = i; break; }
    if (at === -1) return [...lines.slice(0, end), "state_history:", ...block, ...lines.slice(end)].join("\n");
    /* `at` is a line found above, so it is held. */
    const rest = (lines[at] ?? "").slice("state_history:".length).trim();
    if (rest === "[]") return [...lines.slice(0, at), "state_history:", ...block, ...lines.slice(at + 1)].join("\n");
    if (rest !== "") return null;
    let last = at;
    for (let i = at + 1; i < end; i++) {
      /* `i` is below `end`, a line held. */
      const l = lines[i] ?? "";
      if (/^\s/.test(l) && l.trim() !== "") last = i;
      else break;
    }
    return [...lines.slice(0, last + 1), ...block, ...lines.slice(last + 1)].join("\n");
  }
  /** @param {string} text a document @param {string} key @param {unknown} value written as text @returns {string} */
  static #setScalar(text, key, value) {
    const lines = text.split("\n");
    const end = lines.indexOf("---", 1);
    for (let i = 1; i < (end === -1 ? lines.length : end); i++) {
      /* `i` is below the count of lines, a line held. */
      if ((lines[i] ?? "").startsWith(key + ":")) { lines[i] = `${key}: ${value}`; return lines.join("\n"); }
    }
    return text;
  }
  /** @param {string} text a document @param {string} key @param {unknown} value written as text @returns {string} */
  static #setOrAddScalar(text, key, value) {
    const lines = text.split("\n");
    if (lines[0] !== "---") return text;
    const end = lines.indexOf("---", 1);
    if (end === -1) return text;
    for (let i = 1; i < end; i++)
      if ((lines[i] ?? "").startsWith(key + ":")) { lines[i] = `${key}: ${value}`; return lines.join("\n"); }
    return [...lines.slice(0, end), `${key}: ${value}`, ...lines.slice(end)].join("\n");
  }
  /**
   * A `references` entry as `#spliceReferences` writes it, each part written as text.
   * @typedef {{ readonly rel: unknown, readonly target: unknown, readonly status: unknown, readonly note?: unknown }} ReferenceLine
   */
  /** @param {string} text a document @param {readonly ReferenceLine[]} additions @returns {string | null} null when it cannot
   *  be spliced */
  static #spliceReferences(text, additions) {
    const lines = text.split("\n");
    if (lines[0] !== "---") return null;
    const end = lines.indexOf("---", 1);
    if (end === -1) return null;
    const block = additions.map((a) =>
      localize("actions.index.rel_rel_target_target_status", "  - rel: {rel}\n    target: {target}\n    status: {status}\n    note: \"{v1}\"", { rel: String(a.rel), target: String(a.target), status: String(a.status), v1: String(a.note ?? "") }));
    let ref = -1;
    for (let i = 1; i < end; i++) if (/^references:/.test(lines[i] ?? "")) { ref = i; break; }
    if (ref === -1) return [...lines.slice(0, end), "references:", ...block, ...lines.slice(end)].join("\n");
    /* `ref` is a line found above, so it is held. */
    const rest = (lines[ref] ?? "").slice("references:".length).trim();
    if (rest === "[]") return [...lines.slice(0, ref), "references:", ...block, ...lines.slice(ref + 1)].join("\n");
    if (rest !== "") return null;
    let last = ref;
    for (let i = ref + 1; i < end; i++) {
      /* `i` is below `end`, a line held. */
      const l = lines[i] ?? "";
      if (l.trim() === "") continue;
      if (/^\s/.test(l)) { last = i; continue; }
      break;
    }
    return [...lines.slice(0, last + 1), ...block, ...lines.slice(last + 1)].join("\n");
  }
  /** @param {unknown} s @returns {string} */
  static #fmSafe(s) { return String(s ?? "").replace(/[\r\n]+/g, " ").replace(/["\\]/g, "'").trim(); }
  /** @param {number} [n] how many random bytes @returns {string} their hex */
  static #rand(n = 32) {
    return [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  /* One Session Log appender for this module's writers. */
  /** @param {string} text a document @param {string} entry @returns {string} */
  static #appendSessionLog(text, entry) {
    const at = text.indexOf("## Session Log");
    if (at < 0) return localize("actions.index.text_session_log_entry", "{text}\n## Session Log\n\n{entry}", { text: String(text), entry: String(entry) });
    const nxt = text.indexOf("\n## ", at + 1);
    const cut = nxt === -1 ? text.length : nxt + 1;
    return text.slice(0, cut) + entry + "\n" + text.slice(cut);
  }
  /* A revision of `id` through promotion, carrying every other live file (R14, R16, R18, R24). */
  /**
   * @param {string} id @param {string} text the new `bundle.md` @param {FrontMap} fm its front matter
   * @param {Row} b the bundle's `bundles` row @param {string} when @param {string} who
   * @param {{ readonly viewer?: unknown, readonly [mark: string]: unknown }} [marks] the package's further members
   * @param {string | null} [state] @returns {PromoteAnswer}
   */
  #revise(id, text, fm, b, when, who, marks = {}, state = null) {
    const bytes = new TextEncoder().encode(text);
    return this.promotion.promote({
      bundleId: id, base: this.#baseOf(id), snapKey: `${when.replace(/[-:]/g, "")}_${Actions.#rand(4)}`,
      author: who, viewer: marks.viewer ?? who, ...marks,
      files: [{ path: "bundle.md", text, bytes: bytes.length, sha256: createSha256().update(bytes).hex() },
              ...this.#carried(id)],
      meta: { object_type: fm.object_type ?? b.object_type, title: fm.title,
              current_state: state ?? fm.current_state ?? b.current_state, prior_state: fm.prior_state ?? null,
              created: fm.created, last_updated: when, criticality: fm.criticality ?? null },
    });
  }

  /* ================================================================ the write: promotion's step (R1–R3, R7, R11, R33) */

  /** @import { StepContext, StepRefusal } from "../promotion/index.mjs" */
  /** @import { NoSuchEntityRefusal, NotAProceedingRefusal } from "../entities/index.mjs" */
  /**
   * An action's front matter as the write's arms read it: promotion's `docFm` (the document's parsed front matter, stated
   * there as an object read member by member), or the held document's `FrontMap`; each field guarded where it is read.
   * @typedef {{ readonly [field: string]: unknown }} FmRead
   */
  /**
   * A grammar finding as an arm of action-grammar pushes it, and as `findingsOf` reads it.
   * @typedef {{ check: string, severity: 'error'|'warn'|'info', message: string, code?: string, repairs?: string[] }} GrammarFinding
   */
  /** A grammar finding that carries its code (`overrideGroundFindings` codes each one it pushes).
   *  @typedef {{ check: string, severity: 'error'|'warn'|'info', message: string, code: string, repairs?: string[] }} CodedFinding */
  /** A finding this module states itself at the write: its check and its sentence, and the repairs where it names them.
   *  @typedef {{ check: string, detail: string, repairs?: string[] }} WriteFinding */
  /** A list, read entry by entry (`Array.isArray`). @param {unknown} v @returns {v is readonly unknown[]} */
  static #isList(v) { return Array.isArray(v); }
  /** An object, read member by member (`v && typeof v === "object"`). @param {unknown} v @returns {v is FmRead} */
  static #isRead(v) { return !!v && typeof v === "object"; }
  /** A value whose members a read reaches (`v.x` of a truthy value that is an object or a function; a truthy scalar holds
   *  none). @param {unknown} v @returns {v is FmRead} */
  static #isMember(v) { return !!v && (typeof v === "object" || typeof v === "function"); }

  /** R2: the governing-laws block as one comparable value (`[]` and absent are one state).
   *  @param {FmRead | null | undefined} fm @returns {string} */
  static #lawsKey(fm) {
    if (!fm || typeof fm !== "object") return "unreadable";
    const g = fm.governing_laws;
    const l = Actions.#isList(g) && g.length ? g : (g === undefined || g === null || (Actions.#isList(g) && !g.length)) ? null : g;
    return JSON.stringify([l, fm.governing_laws_by ?? null, fm.governing_laws_at ?? null]);
  }

  /* D-149 / C-73.1 (R2) — AN ACTION'S GOVERNING LAWS ARE SET BY `op=actionlaws` AND BY NOTHING ELSE. Asked of every
     creation and revision of an action, replay included: any difference not carried under LAWS_ACT is refused. */
  /** @param {unknown} head promotion's head row of the bundle (null for a creation) @returns {unknown} its `type`, as
   *  `head.type` reads it of a truthy value */
  static #headType(head) {
    return (typeof head === "object" || typeof head === "function") && head !== null && "type" in head ? head.type : undefined;
  }
  /** @param {StepContext} c @param {FrontMap | null} heldFm @param {FmRead | null} nextFm @param {boolean | null} isAction
   *  @returns {ActionRefusal | null} */
  #lawsFence(c, heldFm, nextFm, isAction) {
    const { pkg, bundleId, head } = c;
    const heldAction = head && normalizeType(Actions.#headType(head)) === "action";
    if ((LAWS_ACT in pkg && pkg[LAWS_ACT]) || !(heldAction || (!head && isAction))) return null;
    const was = head ? Actions.#lawsKey(heldFm) : JSON.stringify([null, null, null]);
    const now = Actions.#lawsKey(nextFm);
    /* DEC-49 REGION is-promote-governing-laws */
    if (was !== now)
      return refuse("GOVERNING_LAWS_REWRITTEN",
        `${head ? "this revision of" : "this creation of"} ${bundleId} sets or changes its governing laws without `
        + "op=actionlaws. The laws that govern a request are a member's authored statement, set by that act and "
        + "carried forward unchanged by every other write. Nothing was written.", { bundleId });
    /* END DEC-49 REGION is-promote-governing-laws */
    return null;
  }

  /* REC-189 / C-32.19 — ONLY A MEMBER'S AUTHORED ACT SETS OR REVISES A RISK TIER. Two callers ask it: the write's
   * tier fence (`act` false) and `actionRiskTier` (`act` true). At the write it asks a CHANGE, never a presence: a
   * machine may carry a member's tier forward unchanged, and may leave undetermined a tier no member ever set; it may
   * not set one, change one, or drop a member's 1, 2 or 3. At the act a machine is refused whatever it asks for. */
  /**
   * @param {{ who: string, nextTier: unknown, heldTier: unknown, cur: boolean, act: boolean }} asked the author, the tier
   *   stated and the one held (action-grammar's `riskTierState`), whether a version is held, and whether the act asks
   * @returns {ActionRefusal | null}
   */
  #machineRiskTierRefusal({ who, nextTier, heldTier, cur, act }) {
    const heldSet = heldTier === 1 || heldTier === 2 || heldTier === 3;
    /* DEC-49 REGION is-machine-set-risk-tier */
    if ((!who || isMachineIdentity(who))
        && (act || (((nextTier === 1 || nextTier === 2 || nextTier === 3) || heldSet) && nextTier !== heldTier)))
      return refuse("MACHINE_CANNOT_SET_RISK_TIER",
        localize("actions.index.v1_a_risk_tier_is", "{v1} A risk tier is a member's assessment of the legal exposure of filing this action, and only a member's authored act sets 1, 2 or 3. A machine credential may carry a member's tier forward unchanged, and may leave the tier unstated (undetermined) only where no member has set one; it may not remove a member's tier. Nothing was written.", { v1: String(act ? `op=actionrisktier is a member's authored revision of this action's risk tier (held: ${heldTier}).`
             : cur ? `this revision states risk_tier ${nextTier} where the version it replaces states ${heldTier}.`
                   : `this creation states risk_tier ${nextTier}.`) }), { risk_tier: nextTier, held: cur ? heldTier : null });
    /* END DEC-49 REGION is-machine-set-risk-tier */
    return null;
  }

  /* REC-214 / C-90.1 (R1) — AFTER INTAKE, A TIER CHANGES THROUGH `op=actionrisktier` AND NOTHING ELSE. */
  /** @param {StepContext} c @param {FrontMap | null} heldFm @param {FmRead} nextFm @param {string} who
   *  @returns {ActionRefusal | null} */
  #tierFence(c, heldFm, nextFm, who) {
    const { pkg, bundleId, head } = c;
    /** @type {unknown} action-grammar's tier state: 1, 2, 3, "undetermined", or null (its kind is unstated there) */
    const nextTier = riskTierState(nextFm.risk_tier);
    /** @type {unknown} as `nextTier`, of the held version */
    const heldTier = riskTierState(heldFm ? heldFm.risk_tier : undefined);
    const machine = this.#machineRiskTierRefusal({ who, nextTier, heldTier, cur: !!head, act: false });
    if (machine) return machine;
    if (RISK_TIER_ACT in pkg && pkg[RISK_TIER_ACT]) return null;
    /** @param {FmRead | null} x @returns {string} */
    const histKey = (x) => JSON.stringify(x && typeof x === "object" && x.risk_tier_history !== undefined
                                          && x.risk_tier_history !== null ? x.risk_tier_history : []);
    const tierMoved = head ? nextTier !== heldTier : false;
    const histMoved = histKey(nextFm) !== (head ? histKey(heldFm) : "[]");
    /* DEC-49 REGION is-promote-risk-tier */
    if (tierMoved || histMoved)
      return refuse("RISK_TIER_REWRITTEN",
        (tierMoved ? `this revision of ${bundleId} states risk_tier ${nextTier} where the version it replaces states ${heldTier}`
                   : `this ${head ? "revision" : "creation"} of ${bundleId} ${head ? "changes" : "states"} its risk_tier_history`)
        + " without op=actionrisktier. After intake a risk tier is revised by that act alone — it records who, when "
        + "and why, and keeps every earlier tier readable. Nothing was written.",
        { bundleId, ...(head ? { held: heldTier } : {}), risk_tier: nextTier });
    /* END DEC-49 REGION is-promote-risk-tier */
    return null;
  }

  /* D-689 / C-32.20 (R5): a machine or unstamped author may not state `law` on a creation, nor change or remove it. */
  /** @param {FrontMap | null} heldFm @param {FmRead} nextFm @param {string} who @param {boolean} creation
   *  @returns {ActionRefusal | null} */
  #machineRecordsLawRefusal(heldFm, nextFm, who, creation) {
    /** @param {FmRead | null} fm @returns {string | null} */
    const lawOf = (fm) => (fm && typeof fm.law === "string" && fm.law.trim() ? fm.law.trim() : null);
    const was = creation ? null : lawOf(heldFm), now = lawOf(nextFm);
    /* DEC-49 REGION is-machine-state-records-law */
    if ((!who || isMachineIdentity(who)) && was !== now)
      return refuse("MACHINE_CANNOT_STATE_RECORDS_LAW",
        "which law governs a records request is a member's statement. A machine credential may write a "
        + "records_request stating no law, and may propose one (op=actionlawspropose); it may not state, change or "
        + "remove the law. Nothing was written.", { held: was, law: now });
    /* END DEC-49 REGION is-machine-state-records-law */
    return null;
  }

  /* R6, R7, R9, R10, R33: the C-2.10 arms enforced at the write (C-73.6, C-101), each by its own name, carrying the
     arm's own findings. A MISSING counterparty and a pending entry PAST its date land; the audit reports them (R51). */
  /* Its answer is left unstated: the law arm's refusal is action-grammar's `recordsLawRefusal`, whose kind (its `ok`
     read as a boolean) only action-grammar can state; the rest are `ActionRefusal` or null. */
  /** @param {StepContext} c @param {FrontMap | null} heldFm @param {FmRead} nextFm @param {string} who */
  #writeArms(c, heldFm, nextFm, who) {
    const { head, writer, operation } = c;
    const creation = !head;
    /* R6 (N297; action-grammar R3): the law arm's one refusal, minted by `recordsLawRefusal` alone. */
    const law = recordsLawRefusal(nextFm);
    if (law) return law;
    /* DEC-49 REGION is-promote-action-kind */
    const kindMoved = creation || !heldFm || heldFm.action_kind !== nextFm.action_kind;
    if (kindMoved) {
      const kinds = this.kinds();
      /** @type {readonly unknown[]} the kinds offered, asked of the value stated */
      const offered = kinds;
      if (!offered.includes(nextFm.action_kind))
        return refuse("ACTION_KIND_UNKNOWN", localize("actions.index.action_kind_string_is_not", "action_kind '{String}' is not a kind your team's Civicsmith offers: one of {kinds}. Nothing was written.", { String: String(String(nextFm.action_kind).slice(0, 40)), kinds: String(kinds.join(", ")) }), { legal: kinds });
    }
    /* END DEC-49 REGION is-promote-action-kind */
    /* DEC-49 REGION is-promote-tier-vocabulary */
    if (riskTierState(nextFm.risk_tier) === null)
      return refuse("RISK_TIER_REFUSED", `risk_tier '${String(nextFm.risk_tier).slice(0, 20)}' is not 1, 2, 3 or `
        + "undetermined. Nothing was written.", { legal: Object.keys(RISK_TIERS) });
    /* END DEC-49 REGION is-promote-tier-vocabulary */
    /* DEC-49 REGION is-promote-counterparty */
    const cp = nextFm.counterparty;
    const cpMoved = creation || !heldFm || JSON.stringify(heldFm.counterparty ?? null) !== JSON.stringify(cp ?? null);
    if (cpMoved && cp !== undefined && cp !== null) {
      /** @type {GrammarFinding[]} */
      const cf = [];
      counterpartyFindings(nextFm, cf);
      /* R9: a NEW named office states its role and body (the earlier `{state: named, name}` reads, never written). */
      const office = Actions.#isRead(cp) && !Array.isArray(cp) && cp.state === "named"
        && (cp.kind === undefined || cp.kind === null || cp.kind === "office")
        && !(typeof cp.role === "string" && cp.role.trim() && typeof cp.body === "string" && cp.body.trim());
      /* R9: never a private individual: an `entity_id` the subject registry holds as a person (entities R5). */
      const eid = Actions.#isRead(cp) && !Array.isArray(cp) && typeof cp.entity_id === "string" ? cp.entity_id.trim() : "";
      const eidKind = !cf.length && eid ? this.#entityKind(eid) : null;
      if (!cf.length && eid && eidKind === "person")
        cf.push({ check: "C-2.10", severity: "error", message: localize("actions.index.counterparty_entity_id_eid_names", "counterparty.entity_id '{eid}' names a person in the subject registry: an action is addressed to an office, an organisation or an audience, never a private individual (R9, arm: person)", { eid: String(eid.slice(0, 40)) }) });
      /* R9 (K1484 row 5; B1a.14): an office arm's entity id names an office entity the registry holds. */
      else if (!cf.length && eid && addresseeIsOffice(cp) && eidKind !== "office")
        cf.push({ check: "C-2.10", severity: "error", message: localize("actions.index.counterparty_entity_id_eid_names_2", "counterparty.entity_id '{eid}' names {v1}: an office addressee's entity is an office entity (R9, arm: office)", { eid: String(eid.slice(0, 40)), v1: String(eidKind ? `an entity of kind ${eidKind}` : "no entity the subject registry holds") }) });
      /* the first finding, held exactly when `cf` holds any */
      const first = cf[0];
      if (cf.length || office)
        return refuse("COUNTERPARTY_REFUSED", first ? first.message
          : localize("actions.index.a_named_counterparty_is_an", "a named counterparty is an office, stated by its official role and the body it belongs to (R9). Nothing was written."),
          { findings: findingsOf(cf.length ? cf : [{ check: "C-2.10", severity: "error", message: "counterparty names no office (role and body)" }]) });
    }
    /* END DEC-49 REGION is-promote-counterparty */
    /* DEC-49 REGION is-promote-action-resolution */
    /** @type {readonly unknown[]} the resolutions, asked of the value stated */
    const resolutions = RESOLUTIONS;
    if (nextFm.current_state === "resolved" && !resolutions.includes(nextFm.resolution))
      return refuse("ACTION_RESOLUTION_REFUSED", localize("actions.index.a_resolved_action_names_how", "a resolved action names how it ended: one of {RESOLUTIONS}. Nothing was written.", { RESOLUTIONS: String(RESOLUTIONS.join(", ")) }), { legal: RESOLUTIONS });
    /* END DEC-49 REGION is-promote-action-resolution */
    /* DEC-49 REGION is-promote-clock */
    const clock = nextFm.clock;
    if (clock !== undefined && clock !== null) {
      /** @type {WriteFinding[]} */
      const bad = [];
      if (!Actions.#isList(clock)) bad.push({ check: "C-11.1", detail: "clock is not a list of entries" });
      else clock.forEach((e, i) => {
        if (!Actions.#isRead(e) || !e.text || !e.description) bad.push({ check: "C-11.1", detail: `clock[${i}] lacks the {text, description} shape` });
        else {
          /* `test` reads its argument as `String` does (front matter holds no symbol). */
          if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.date || ""))) bad.push({ check: "C-11.1", detail: localize("actions.index.clock_i_date_date_is", "clock[{i}].date '{date}' is not YYYY-MM-DD", { i: String(i), date: String(e.date) }) });
          if (typeof e.basis !== "string" || !e.basis.trim()) bad.push({ check: "C-11.1", detail: `clock[${i}] has no basis (the statute, order, or commitment the date derives from)` });
          /** @type {readonly unknown[]} */
          const statuses = ["pending", "met", "overdue", "waived"];
          if (!statuses.includes(e.status)) bad.push({ check: "C-11.1", detail: `clock[${i}].status '${e.status}' is not one of: pending, met, overdue, waived` });
        }
      });
      /* the first finding, held exactly when `bad` holds any */
      const first = bad[0];
      if (first) return refuse("CLOCK_REFUSED", first.detail, { findings: bad });
    }
    /* END DEC-49 REGION is-promote-clock */
    /* DEC-49 REGION is-promote-clock-mechanical */
    if (!creation && (!who || isMachineIdentity(who) || writer === "mechanical")) {
      /* R33, R98, R100 (K1444 (iii)): "passed" on the local day of the action's zone; with none held no entry has passed. */
      /* `nextFm` is this action's own document's front matter: record-grammar's `FrontMap`, as promotion parsed it from
         the bundle's `bundle.md` (or `check` did), carried by promotion as an object read by member; read here as its own
         bundle's file (ARCH: unknown values a module reads from its own channel, case 3). */
      const nowMs = this.#nowMs(null),
        zone = actionZone(heldFm || /** @type {FrontMap} this action's own document's front matter */ (nextFm), this.governingView());
      const today = localToday(nowMs, zone) ?? "0000-00-00";
      /* the held `clock[]` itself, or none (`clockItems`: `heldFm && Array.isArray(heldFm.clock) ? heldFm.clock : []`) */
      const heldClock = clockItems(heldFm);
      /** @type {readonly unknown[]} */
      const nextClock = Actions.#isList(clock) ? clock : [];
      const recheck = writer === "mechanical" && operation === "deadline-recheck";
      /* R98 (N922): a pending entry carrying a time of day is also moved once that instant has passed in its zone. */
      const moved = clockMovesNotMechanical(heldClock, nextClock, today).filter((m) => !(m.from === "pending"
        && m.to === "overdue" && timedEntryPassed(heldClock[m.ord], zone, nowMs)));
      const reshaped = heldClock.length !== nextClock.length
        || heldClock.some((e, i) => Actions.#clockShape(e) !== Actions.#clockShape(nextClock[i]));
      if (moved.length || reshaped || (!recheck && JSON.stringify(heldClock) !== JSON.stringify(nextClock)))
        return refuse("CLOCK_STATUS_NOT_MECHANICAL", localize("actions.index.a_machine_write_may_move", "a machine write may move a pending clock entry whose date, or stated time of day, has passed to overdue, and nothing else: it never adds, removes or re-dates an entry or sets another status. Nothing was written."), { moves: moved });
    }
    /* END DEC-49 REGION is-promote-clock-mechanical */
    return null;
  }

  /* R33: a clock entry with its status left out, so a comparison sees every other key. */
  /** @param {unknown} e a clock entry @returns {string} */
  static #clockShape(e) {
    if (!Actions.#isRead(e)) return JSON.stringify(e ?? null);
    return JSON.stringify(Object.keys(e).filter((k) => k !== "status").sort().map((k) => [k, e[k]]));
  }

  /** R8, R74 (T45): the premise override a document states, `{ground, reason}`, or null when it states none. The bytes
   *  hold the ground flat on the override (`ground_kind`, `ground_citation`, `ground_date`, `ground_what`,
   *  `ground_when`: the restricted grammar holds no map inside a map; K2849), presented as R74's object by
   *  action-grammar's `premiseOverrideOf`; `ground` is null for an override written before T45 with its reason alone.
   *  Writes nothing.
   *  @param {unknown} fm an action's front matter (anything else states no override)
   *  @returns {{ ground: unknown, reason: string } | null} `ground` as action-grammar's `premiseOverrideOf` presents it (its
   *    kind is unstated there) */
  static overrideOf(fm) {
    const o = Actions.#isRead(fm) ? fm.premise_override : null;
    /* the override read by member where it is a map */
    const held = Actions.#isRead(o) && !Array.isArray(o) ? o : null;
    if (!(held && typeof held.reason === "string" && held.reason.trim())) return null;
    /* `held` is a map, which action-grammar always presents (its R15), so `po` is held here */
    const po = premiseOverrideOf(held);
    return { ground: po ? po.ground : null, reason: held.reason.trim() };
  }

  /* R8 (K600 (a)), R74 (T45), R9 (D1): the premise override and a breach action's addressee. The override is stated by
     a member on the write that first sets `breach: true`, with a ground and a reason, and then never edited, removed or
     added; a breach action that states its addressee addresses an office. */
  /** @param {FrontMap | null} heldFm @param {FmRead} nextFm @param {string} who @returns {ActionRefusal | null} */
  #overrideAndAddressee(heldFm, nextFm, who) {
    /** @param {FmRead | null} fm @returns {string} */
    const key = (fm) => JSON.stringify(fm && fm.premise_override !== undefined ? fm.premise_override : null);
    const held = key(heldFm), next = key(nextFm);
    if (held !== next) {
      /* DEC-49 REGION is-machine-override */
      if (!who || isMachineIdentity(who))
        return refuse("MACHINE_CANNOT_OVERRIDE", localize("actions.index.a_premise_override_is_a", "a premise override is a member's open statement that the team acts on a breach it has not determined, on a stated ground and with the reason why. A machine credential may not state or change one. Nothing was written."));
      /* END DEC-49 REGION is-machine-override */
      const o = nextFm.premise_override;
      /* DEC-49 REGION is-premise-override */
      const firstBreach = nextFm.breach === true && !(heldFm && heldFm.breach === true);
      if (held !== "null" || !firstBreach)
        return refuse("PREMISE_OVERRIDE_REWRITTEN", held !== "null"
          ? "this write edits or removes the action's premise override. It is stated once and kept as it was. Nothing was written."
          : "a premise override is stated on the creation or revision that first marks the action a breach, and on no "
            + "other write. Nothing was written.");
      /* the override read by member where it is a map; `keys` is held exactly when `stated` is */
      const stated = Actions.#isRead(o) && !Array.isArray(o) ? o : null;
      const keys = stated ? Object.keys(stated) : null;
      if (!stated || !keys || keys.some((k) => k !== "reason" && !OVERRIDE_KEYS.includes(k)) || typeof stated.reason !== "string"
          || !stated.reason.trim() || stated.reason.length > NOTE_MAX || /["\\\r\n]/.test(stated.reason))
        return refuse("PREMISE_OVERRIDE_REFUSED", `premise_override is {ground, reason}: the reason 1 to ${NOTE_MAX} `
          + "characters with no quote, backslash or line break, and nothing else beside them. Nothing was written.",
          { max: NOTE_MAX });
      /* END DEC-49 REGION is-premise-override */
      /* R74 (T45; N884; v0.2 rule 2): one of two grounds (action-grammar R15). With none, or another kind, the refusal
         names both and carries the quick route (a case of one finding run through every publication check, on which a
         member may determine; `action-clocks` answers the deadline's window beside it, reconciliation R16); a malformed
         ground is refused by the grammar's first finding, naming the part. */
      /** @type {CodedFinding[]} */
      const found = [];
      overrideGroundFindings(Actions.overrideOf(nextFm), found);
      const errors = found.filter((x) => x.severity === "error");
      /* the first error, held exactly when `errors` holds any */
      const first = errors[0];
      /* DEC-49 REGION is-override-ground */
      if (first)
        return refuse(first.code, localize("actions.index.message_nothing_was_written", "{message}. Nothing was written.", { message: String(first.message) }), { findings: findingsOf(errors),
          ...(first.code === "OVERRIDE_NO_GROUND" ? { grounds: [...OVERRIDE_GROUNDS], quick_route: { ...QUICK_ROUTE } } : {}) });
      /* END DEC-49 REGION is-override-ground */
    }
    const cp = nextFm.counterparty;
    /* DEC-49 REGION is-breach-addressee */
    if (nextFm.breach === true && cp !== undefined && cp !== null && !addresseeIsOffice(cp))
      return refuse("ADDRESSEE_NOT_AN_OFFICE", localize("actions.index.an_action_recorded_for_a", "an action recorded for a breach is addressed to the office responsible, by its official role and body; this one is addressed to {v1}. Nothing was written.", { v1: String(Actions.#isRead(cp) && cp.state === "named" ? `a ${cp.kind}` : `${Actions.#isRead(cp) && cp.state ? `an addressee ${cp.state}` : "no office"}`) }), { counterparty_state: Actions.#isRead(cp) ? cp.state ?? null : null });
    /* END DEC-49 REGION is-breach-addressee */
    return null;
  }

  /* R45 (D5), R46 (Bob's ruling 1 of 2026-09-29): the group's contact, set or changed by a member and naming one; the
     plan and option an action was started from, set on its creation and never changed or removed. */
  /** @param {StepContext} c @param {FrontMap | null} heldFm @param {FmRead} nextFm @param {string} who
   *  @returns {ActionRefusal | null} */
  #contactAndPlan(c, heldFm, nextFm, who) {
    /** @param {string} k @returns {boolean} */
    const same = (k) => JSON.stringify(heldFm && heldFm[k] !== undefined ? heldFm[k] : null)
      === JSON.stringify(nextFm[k] !== undefined ? nextFm[k] : null);
    if (!same("contact")) {
      /* DEC-49 REGION is-machine-contact */
      if (!who || isMachineIdentity(who))
        return refuse("MACHINE_CANNOT_SET_CONTACT", localize("actions.index.the_teams_contact_for_an", "the team's contact for an action is a member's choice; a machine credential may not set or change it. Nothing was written."));
      /* END DEC-49 REGION is-machine-contact */
      const id = contactId(nextFm.contact);
      /** @type {unknown} membership's answer, read only for whether it names a member */
      let facts = null;
      if (id) { try { facts = this.membership.memberFacts(id); } catch { facts = null; } }
      if ((nextFm.contact !== undefined && nextFm.contact !== null) && !facts) return contactNotAMember();
    }
    /** @param {FmRead} fm @param {string} k @returns {boolean} */
    const has = (fm, k) => fm && fm[k] !== undefined && fm[k] !== null && fm[k] !== "";
    /* DEC-49 REGION is-plan-link */
    if (c.head) {
      if (!same("plan") || !same("option"))
        return refuse("PLAN_LINK_REWRITTEN", "the plan and option an action was started from are set when it is created "
          + "and never set, changed or removed by a revision. Nothing was written.");
    } else if (has(nextFm, "plan") || has(nextFm, "option")) {
      const plan = nextFm.plan, option = nextFm.option;
      if (typeof plan !== "string" || !PLAN_ID_RE.test(plan)
          || !((typeof option === "string" && /^[A-Za-z0-9_.:-]{1,80}$/.test(option)) || Number.isInteger(option)))
        return refuse("PLAN_LINK_REFUSED", "plan is a PLN- id and option a token of 1 to 80 letters, digits, '_', '.', ':' "
          + "or '-', stated together. Nothing was written.");
    }
    /* END DEC-49 REGION is-plan-link */
    return null;
  }

  /* R64 (K1446), R65 (C1): the records-request law's held standard (`law_standard`) and the `proceeding`, each set or
     changed only by a member and naming a record the author may see: a standard through `standards.standardRead`
     (`NO_SUCH_STANDARD`, minted by `standards.noSuchStandard`), a proceeding through the registry (`NO_SUCH_ENTITY`,
     minted by `entities.noSuchEntity`; another kind through `entities.notAProceeding`, R104). Asked only when the value moved. */
  /** @param {FrontMap | null} heldFm @param {FmRead} nextFm @param {string} who @param {unknown} viewer */
  #heldLinks(heldFm, nextFm, who, viewer) {
    /* a field's value, trimmed where it is text; null where it is absent, null or empty */
    /** @param {FmRead | null} fm @param {string} k @returns {unknown} */
    const val = (fm, k) => {
      const v = fm ? fm[k] : undefined;
      return fm && typeof v === "string" && v.trim() ? v.trim() : fm && v !== undefined && v !== null && v !== "" ? v : null;
    };
    const lawStd = val(nextFm, "law_standard");
    if (JSON.stringify(val(heldFm, "law_standard")) !== JSON.stringify(lawStd)) {
      if (!who || isMachineIdentity(who))
        return refuse("MACHINE_CANNOT_STATE_RECORDS_LAW", "which law governs a records request, and the held standard it "
          + "names, are a member's statement. A machine credential may propose one (op=actionlawspropose); it may not "
          + "state, change or remove it. Nothing was written.", { held: val(heldFm, "law_standard"), law_standard: lawStd });
      if (lawStd !== null && (nextFm.action_kind !== "records_request" || typeof nextFm.law !== "string" || !nextFm.law.trim()))
        return refuse("RECORDS_LAW_REFUSED", "law_standard names the held standard of a records request's stated law; "
          + "this action states no law, or is not a records_request. Nothing was written.",
          { findings: [{ check: "C-2.10", detail: "law_standard is stated with no law on a records_request (R64)",
                         repairs: ["state the law by its citation", "or remove law_standard"] }] });
      if (lawStd !== null) {
        const r = this.records.standardSeen(lawStd, viewer);
        if (r) return r;
      }
    }
    const proc = val(nextFm, "proceeding");
    if (JSON.stringify(val(heldFm, "proceeding")) !== JSON.stringify(proc)) {
      /* DEC-49 REGION is-machine-set-proceeding */
      if (!who || isMachineIdentity(who))
        return refuse("MACHINE_CANNOT_SET_PROCEEDING", "the proceeding an action belongs to is a member's statement; a "
          + "machine credential may not set, change or remove it. Nothing was written.");
      /* END DEC-49 REGION is-machine-set-proceeding */
      if (proc !== null) {
        const r = this.#proceedingRefusal(proc);
        if (r) return r;
      }
    }
    return null;
  }
  /* R65: null when `id` is a registered entity of kind `proceeding`, else the refusal. */
  /** @param {unknown} id @returns {NoSuchEntityRefusal | NotAProceedingRefusal | null} */
  #proceedingRefusal(id) {
    const pid = typeof id === "string" ? id.trim() : "";
    const kind = pid ? this.#entityKind(pid) : null;
    if (!kind) return noSuchEntity(pid || null, { end: "proceeding" });
    /* R104 (T48; K231, K3207): `entities.notAProceeding` is the one site minting `NOT_A_PROCEEDING`. */
    if (kind !== "proceeding")
      return notAProceeding(`proceeding names an entity of kind ${kind}; an action belongs to an entity of `
        + "kind proceeding. Nothing was written.", { entity_id: pid, kind });
    return null;
  }

  /* R70, R72 (H30 (1); K2505, K2552, K2553, K2561): a creation or revision stating `seeks`, or changing or removing it,
     is judged before any write: a machine or unstamped author may not (R72: what a request asks the records for is a
     member's statement; a machine proposes it, `action-records` R3); then `action-records.seeksRefusal` (R70, its R10). Asked only when `seeks` moved, so a later
     revision is never refused for a progression's later version. */
  /** @param {FrontMap | null} heldFm @param {FmRead} nextFm @param {string} who */
  #seeksFence(heldFm, nextFm, who) {
    /** @param {FmRead | null} fm @returns {string} */
    const key = (fm) => JSON.stringify(fm && fm.seeks !== undefined && fm.seeks !== null ? fm.seeks : null);
    if (key(heldFm) === key(nextFm)) return null;
    /* DEC-49 REGION is-machine-state-seeks */
    if (!who || isMachineIdentity(who))
      return refuse("MACHINE_CANNOT_STATE_SEEKS", "which stages a records request asks the records for is a member's "
        + "statement; a machine credential may not state, change or remove it, and may propose it "
        + "(op=actionseekspropose). Nothing was written.");
    /* END DEC-49 REGION is-machine-state-seeks */
    /* R70 (T47; N961): the judgment is `action-records.seeksRefusal` (its R10); the fence is this module's. */
    return this.records.seeksRefusal(nextFm);
  }

  /* T45: the errors of an action-grammar arm (R15, R20–R23), as the refusal reads them. */
  /** @param {readonly GrammarFinding[] | null | undefined} list an arm's findings @returns {GrammarFinding[]} */
  static #errors(list) { return (Actions.#isList(list) ? list : []).filter((x) => x && x.severity === "error"); }
  /** @param {(findings: Finding[]) => void} fn an arm of action-grammar, its arguments bound, which pushes its findings
   *  into the list it is handed @returns {GrammarFinding[]} */
  static #pushed(fn) {
    /** @type {Finding[]} */
    const out = [];
    fn(out);
    return Actions.#errors(out);
  }
  /* T45: the refusal minted from a grammar arm's first finding, every finding carried; `dflt` when it names no code. */
  /** @param {GrammarFinding[]} errors @param {string} dflt @param {ActionRefusalExtra} [extra] @returns {ActionRefusal | null} */
  static #fromFindings(errors, dflt, extra = {}) {
    /* the first error, held exactly when `errors` holds any */
    const first = errors[0];
    return first ? refuse(first.code || dflt, first.message, { findings: findingsOf(errors), ...extra }) : null;
  }

  /* T45 (R33, R77–R79, R82, R86, R94; R81, R83 at the write): the fields an action states beside its addressee, each
     asked only when it moved, so a later revision is never refused for a field it carries forward. A machine or
     unstamped author states none of them (R33); each shape is action-grammar's (R20–R23), each refusal minted here from
     its first finding; what only the record can answer (an entity's kind, a member, an action the author may see) is
     asked here. */
  /** @param {StepContext} c @param {FrontMap | null} heldFm @param {FmRead} nextFm @param {string} who
   *  @param {unknown} viewer */
  #t45Fields(c, heldFm, nextFm, who, viewer) {
    const machine = !who || isMachineIdentity(who);
    /** @param {string} k @returns {boolean} */
    const moved = (k) => JSON.stringify(heldFm && heldFm[k] !== undefined ? heldFm[k] : null)
      !== JSON.stringify(nextFm[k] !== undefined ? nextFm[k] : null);
    /** @param {string} k @returns {boolean} */
    const stated = (k) => nextFm[k] !== undefined && nextFm[k] !== null;
    /* R77: copied offices, checked as the counterparty is; never the addressee. */
    if (moved("copied")) {
      /* DEC-49 REGION is-machine-set-copied */
      if (machine) return refuse("MACHINE_CANNOT_SET_COPIED", "the offices an action copies are a member's statement; a "
        + "machine credential may not set or change them. Nothing was written.");
      /* END DEC-49 REGION is-machine-set-copied */
      if (stated("copied")) {
        const r = Actions.#fromFindings(Actions.#pushed((f) => copiedFindings(nextFm, f)), "COUNTERPARTY_REFUSED");
        if (r) return r;
        const bad = (Actions.#isList(nextFm.copied) ? nextFm.copied : []).map((e, i) => ({ e, i }))
          .find(({ e }) => Actions.#isRead(e) && typeof e.entity_id === "string" && e.entity_id.trim()
            && (this.#entityKind(e.entity_id.trim()) === "person"
                || (addresseeIsOffice(e) && this.#entityKind(e.entity_id.trim()) !== "office")));
        if (bad) return refuse("COUNTERPARTY_REFUSED", localize("actions.index.copied_i_entity_id_names", "copied[{i}].entity_id names a person or no office the subject registry holds: a copied office is an office, never a private individual (R77, R9). Nothing was written.", { i: String(bad.i) }),
          { findings: [{ check: "C-2.10", detail: localize("actions.index.copied_i_entity_id_not", "copied[{i}].entity_id: not an office entity (R9, arm: office)", { i: String(bad.i) }) }] });
      }
    }
    /* R78: partners, organisations by role, stated by a member. */
    if (moved("partners")) {
      /* DEC-49 REGION is-machine-set-partners */
      if (machine) return refuse("MACHINE_CANNOT_SET_PARTNERS", "the partner organisations of a joint action are a "
        + "member's statement; a machine credential may not set or change them. Nothing was written.");
      /* END DEC-49 REGION is-machine-set-partners */
      if (stated("partners")) {
        const r = Actions.#fromFindings(Actions.#pushed((f) => partnersFindings(nextFm, f)), "PARTNERS_REFUSED");
        if (r) return r;
        const list = Actions.#isList(nextFm.partners) ? nextFm.partners : [];
        /** @type {readonly unknown[]} the organisation kinds, asked of the kind the registry answers (or none) */
        const organisations = ORGANISATION_KINDS;
        for (let i = 0; i < list.length; i++) {
          const partner = list[i];
          const eid = Actions.#isRead(partner) && typeof partner.entity_id === "string" ? partner.entity_id.trim() : "";
          if (!eid) continue;
          const kind = this.#entityKind(eid);
          /* DEC-49 REGION is-partners-entity */
          if (!organisations.includes(kind))
            return refuse("PARTNERS_REFUSED", `partners[${i}].entity_id names ${kind ? `an entity of kind ${kind}` : "no entity "
              + "the subject registry holds"}: a partner is an organisation, never a person. Nothing was written.`,
              { entry: i, findings: [{ check: "C-2.10", detail: `partners[${i}].entity_id is not an organisation (R78)` }] });
          /* END DEC-49 REGION is-partners-entity */
        }
      }
    }
    /* R79: press terms, on a press action, stated by a member; each change kept in the history (R36). */
    if (moved("press_terms")) {
      /* DEC-49 REGION is-machine-set-press-terms */
      if (machine) return refuse("MACHINE_CANNOT_SET_PRESS_TERMS", "the terms agreed with the press are a member's "
        + "statement; a machine credential may not set or change them. Nothing was written.");
      /* END DEC-49 REGION is-machine-set-press-terms */
      if (stated("press_terms")) {
        const r = Actions.#fromFindings(Actions.#pushed((f) => pressTermsFindings(nextFm, f)), "PRESS_TERMS_REFUSED");
        if (r) return r;
      }
    }
    /* R82: whether the body owes the group a reply, with the member's reason (`reply_owed_reason`). */
    if (moved("reply_owed") || moved("reply_owed_reason")) {
      /* DEC-49 REGION is-machine-set-reply-owed */
      if (machine) return refuse("MACHINE_CANNOT_SET_REPLY_OWED", localize("actions.index.whether_a_body_owes_the", "whether a body owes the team a reply is a member's statement; a machine credential may not set or change it. Nothing was written."));
      /* END DEC-49 REGION is-machine-set-reply-owed */
      /* the value and its reason are judged together by action-grammar R23 (K2861): one site for REPLY_OWED_REFUSED */
      const r = Actions.#fromFindings(Actions.#pushed((f) => actionFieldFindings(
        { reply_owed: nextFm.reply_owed, reply_owed_reason: nextFm.reply_owed_reason }, { bundleId: c.bundleId }, f)), "REPLY_OWED_REFUSED");
      if (r) return r;
    }
    /* R86: the earlier action this one follows, stated on its creation and never changed. */
    if (moved("follows_action")) {
      /* DEC-49 REGION is-follows-action-rewritten */
      if (heldFm) return refuse("FOLLOWS_ACTION_REWRITTEN", "the action an action follows is stated when it is created "
        + "and never set, changed or removed by a revision. Nothing was written.");
      /* END DEC-49 REGION is-follows-action-rewritten */
      if (stated("follows_action")) {
        const r = Actions.#fromFindings(Actions.#pushed((f) => actionFieldFindings({ follows_action: nextFm.follows_action },
          { bundleId: c.bundleId }, f)), "FOLLOWS_ACTION_REFUSED");
        if (r) return r;
        const f = nextFm.follows_action;
        const target = Actions.#isRead(f) && typeof f.action === "string" ? f.action.trim() : "";
        const b = target ? this.#visibleAction(target, viewer) : null;
        if (!b || normalizeType(b.object_type) !== "action") return noSuchAction(target || null);
      }
    }
    /* R81, R83, R94: the fields of an entry new or changed in this version (speaker, office_status, found_elsewhere). */
    const heldLedger = heldFm && Array.isArray(heldFm.correspondence) ? heldFm.correspondence : [];
    const ledger = Actions.#isList(nextFm.correspondence) ? nextFm.correspondence : [];
    for (let i = 0; i < ledger.length; i++) {
      const e = ledger[i];
      if (!Actions.#isRead(e) || JSON.stringify(e) === JSON.stringify(heldLedger[i] ?? null)) continue;
      if (!ENTRY_FIELD_KEYS.some((k) => e[k] !== undefined) && !Object.keys(e).some(isMinutesKey)) continue;
      /* the held entry's speaker, as `held.speaker ?? null` reads it of a truthy entry (none of a list or a scalar) */
      const held = heldLedger[i];
      const heldSpeaker = held && typeof held === "object" && !Array.isArray(held) ? held.speaker ?? null : null;
      const r = this.#entryFieldRefusal(ledger, i, nextFm.action_kind, who,
        JSON.stringify(e.speaker ?? null) !== JSON.stringify(heldSpeaker));
      if (r) return r;
    }
    return null;
  }

  /* R81, R83, R94 (T45): an entry's T45 fields, as the act and the write judge them: a speaker set by a member only and
     naming one (`contactNotAMember`), then action-grammar's R22 over the entry with the governing view's response
     statuses for the action's kind. */
  /* Its callers hand an entry that is an object (`#t45Fields` asks it of one; `actionCorrespond` of the one it builds), so
     the guard below is never taken. */
  /** @param {readonly unknown[]} ledger the action's `correspondence[]` @param {number} i the entry's place
   *  @param {unknown} kind the action's kind @param {string} who @param {boolean} speakerMoved */
  #entryFieldRefusal(ledger, i, kind, who, speakerMoved) {
    const e = ledger[i];
    if (!Actions.#isRead(e)) return null;
    if (speakerMoved && e.speaker !== undefined && e.speaker !== null) {
      /* DEC-49 REGION is-machine-contact-speaker */
      if (!who || isMachineIdentity(who))
        return refuse("MACHINE_CANNOT_SET_CONTACT", localize("actions.index.who_spoke_for_the_team", "who spoke for the team in a sending is a member's statement; a machine credential may not set it. Nothing was written."));
      /* END DEC-49 REGION is-machine-contact-speaker */
    }
    /* R108: minutes only on a received entry of a public comment, the date a real day (the write's half; the act judges
       the passage). */
    if (Object.keys(e).some(isMinutesKey)) {
      if (e.direction !== "received" || kind !== PUBLIC_COMMENT || !this.kinds().includes(PUBLIC_COMMENT))
        return refuse("MINUTES_NOT_PUBLIC_COMMENT", word("screen.action.minutes.notpublic"), { field: `correspondence[${i}]` });
      if (!isCalendarDate(String(e.minutes_date ?? "")))
        return this.records.correspondEntryRefusal({ at: String(e.minutes_date ?? ""), artifactSha: "", account: "x" },
          { target: null, detail: CORRESPOND_DETAIL });
    }
    const r = Actions.#fromFindings(Actions.#errors(entryFieldFindings(ledger, i,
      { responseStatuses: this.#responseStatuses(kind) || [] })), "CORRESPONDENCE_REFUSED");
    if (r) return r;
    if (speakerMoved && e.speaker !== undefined && e.speaker !== null) {
      const id = contactId(e.speaker);
      /** @type {unknown} membership's answer, read only for whether it names a member */
      let facts = null;
      if (id) { try { facts = this.membership.memberFacts(id); } catch { facts = null; } }
      if (!facts) return contactNotAMember({ field: `correspondence[${i}].speaker` });
    }
    return null;
  }

  /**
   * An extent as this module holds and hands on a passage's: content's extent, read member by member.
   * @typedef {{ readonly [member: string]: unknown }} ExtentRead
   */
  /**
   * R108: the minutes as the act is given them, their shape judged (`#minutesGiven`): the meeting and the date trimmed, the
   * passage's capture as 64 lowercase hex digits and its extent an object; the content row's id once it is minted
   * (`#minutesRefusal`).
   * @typedef {{ meeting: string, date: string, passage: { captureSha: string, extent: ExtentRead, content_id?: string } }} GivenMinutes
   */
  /**
   * R108: the minutes an entry holds, as `minutesOf` presents them: each part as the entry holds it (null where it holds
   * none), the extent as content's `citationExtent` reads the flat one.
   * @typedef {{ meeting: unknown, date: unknown, passage: { captureSha: unknown, extent: ExtentRead, content_id: unknown } }} EntryMinutes
   */
  /** R108: the flat keys an entry holds minutes under (`#minutesKept`), each a token, a number or four numbers.
   *  @typedef {{ [key: string]: string | number | readonly unknown[] }} MinutesFields */
  /** R108 (T51): the minutes an entry holds, `{meeting, date, passage: {captureSha, extent}}`, from the flat keys the bytes
   *  carry (`minutes_meeting`, `minutes_date`, `minutes_capture`, `minutes_extent_*`; K2849), the extent read by content's
   *  one reader of a flat extent (`citationExtent`); null for an entry holding none. Pure; never throws.
   *  @param {unknown} e an entry (anything else holds none) @returns {EntryMinutes | null} */
  static minutesOf(e) {
    try {
      if (!Actions.#isRead(e) || !Object.keys(e).some(isMinutesKey)) return null;
      /** @type {{ [field: string]: unknown }} the leg, as content's `citationExtent` reads a flat extent */
      const leg = { extent_kind: e.minutes_extent_kind };
      for (const f of [...MINUTES_EXTENT_FIELDS, "rect"])
        if (e[`minutes_extent_${f}`] !== undefined) leg[`extent_${f}`] = e[`minutes_extent_${f}`];
      return { meeting: e.minutes_meeting ?? null, date: e.minutes_date ?? null,
               passage: { captureSha: e.minutes_capture ?? null, extent: citationExtent(leg),
                          content_id: e.minutes_content_id ?? null } };
    } catch { return null; }
  }

  /* R108: the minutes as the act is given them, an object or its JSON: `{meeting, date, passage: {captureSha, extent}}`.
     Only the shape is judged here (`{ok: false}`, which `actionCorrespond` answers as `BAD_MINUTES`). */
  /** @param {unknown} v the minutes as the act is given them (its own argument, judged here)
   *  @returns {{ ok: true, minutes: GivenMinutes | null } | { ok: false, minutes?: undefined }} */
  static #minutesGiven(v) {
    if (v === null || v === undefined || v === "") return { ok: true, minutes: null };
    /** @type {unknown} */
    let m = v;
    if (typeof m === "string") { try { m = JSON.parse(m); } catch { m = null; } }
    /** @param {unknown} x @returns {x is string} */
    const line = (x) => typeof x === "string" && x.trim() !== "" && x.trim().length <= MINUTES_MEETING_MAX && !/["\\\r\n]/.test(x);
    /* `m.passage`, read by member where it is truthy and may hold members (a truthy scalar holds neither part) */
    const sha = Actions.#isRead(m) && Actions.#isMember(m.passage) && typeof m.passage.captureSha === "string"
      ? m.passage.captureSha.trim().replace(/^sha256:/, "").toLowerCase() : "";
    const ext = Actions.#isRead(m) && Actions.#isMember(m.passage) ? m.passage.extent : null;
    if (!Actions.#isRead(m) || Array.isArray(m) || !line(m.meeting) || typeof m.date !== "string"
        || !/^[0-9a-f]{64}$/.test(sha) || !Actions.#isRead(ext) || Array.isArray(ext))
      return { ok: false };
    return { ok: true, minutes: { meeting: m.meeting.trim(), date: m.date.trim(), passage: { captureSha: sha, extent: ext } } };
  }

  /* R108: null when `minutes` may be kept on this entry; else the refusal. Only a received entry of a public comment carries
     them (`MINUTES_NOT_PUBLIC_COMMENT`); the passage cites a capture the author sees, an unseen one answered as an absent one
     (`NO_SUCH_BUNDLE`), at an extent content's grammar admits (its refusals, as content answers them), and one the entry can
     hold flat. */
  /** A refusal another module answers for the passage (content's, or the absent capture's), relayed as it came.
   *  @typedef {{ readonly ok: false, readonly [field: string]: unknown }} ForeignRefusal */
  /* `viewer` is left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"): the act hands in
     its caller's viewer, stated `unknown`, and content's `mint` states `mintedBy` a string; only a run-time change here
     would reconcile them. */
  /** @param {GivenMinutes} minutes
   *  @returns {{ foreign: ForeignRefusal } | { bad: "passage", foreign?: undefined } | null} */
  #minutesRefusal(minutes, viewer) {
    const { captureSha, extent } = minutes.passage;
    const gate = viewerPredicate(viewer);
    const home = /** @type {{ bundle_id: string } | null} this module's own query: the capture's bundle, a `bundles` id */
      (this.#one(`SELECT r.bundle_id FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id
        WHERE r.capture_sha=? AND (${gate.sql}) LIMIT 1`, captureSha, ...gate.args));
    if (!home) return { foreign: { ok: false, reason: "NO_SUCH_BUNDLE", target: captureSha } };
    const context = this.content.contentContextFor(captureSha);
    const bad = checkContentExtent(extent, context);
    if (bad) return { foreign: bad };
    const kept = Actions.#minutesKept(minutes);
    const back = Actions.minutesOf(kept);
    let same = false;
    try { same = !!back && canonicalExtent(back.passage.extent) === canonicalExtent(extent); } catch { same = false; }
    if (!same) return { bad: "passage" };
    /* R108 (K4041): the passage is recorded as content by the author's act (mint or find, content R12, R13), and the row's
       id is kept beside the capture and the extent, so a reader of the minutes (filings R64) reads its text by that id. */
    const m = this.content.mint({ bundleId: home.bundle_id, captureSha, extent, mintedBy: viewer, context });
    if (!m || m.ok === false) return m ? { foreign: m } : { bad: "passage" };
    minutes.passage.content_id = m.content_id;
    return null;
  }

  /* R108: the flat keys an entry holds `minutes` under; an extent field that is not a plain token, a number or four numbers
     is left out, so `#minutesRefusal`'s read-back finds the extent changed and refuses. */
  /** @param {GivenMinutes} minutes @returns {MinutesFields} */
  static #minutesKept(minutes) {
    const x = minutes.passage.extent;
    /** @type {MinutesFields} */
    const out = { minutes_meeting: minutes.meeting, minutes_date: minutes.date, minutes_capture: minutes.passage.captureSha,
                  minutes_extent_kind: String(x.kind),
                  ...(minutes.passage.content_id ? { minutes_content_id: minutes.passage.content_id } : {}) };
    for (const f of [...MINUTES_EXTENT_FIELDS, "rect"]) {
      const v = x[f];
      if (v === undefined || v === null || v === "") continue;
      const text = typeof v === "string" && v.length <= MINUTES_MEETING_MAX && !/["\\\r\n]/.test(v);
      if (typeof v === "number" || (typeof v === "string" && text)
          || (f === "rect" && Actions.#isList(v) && v.length === 4 && v.every((n) => typeof n === "number")))
        out[`minutes_extent_${f}`] = v;
    }
    return out;
  }

  /** R81, R83, R94 (T45): an entry with its T45 fields as R22 names them: `office_status: {words, status?}` and
   *  `found_elsewhere: {kind, note?}` from the flat keys the bytes hold (`office_words`, `office_status`,
   *  `found_elsewhere`, `found_elsewhere_note`; J2's reading), `speaker` as written. Other keys as they are. */
  /**
   * An entry as `entryFields` presents it: its other members as held, and its T45 fields and minutes as R22 and R108
   * name them where it holds them.
   * @typedef {{ [field: string]: unknown, minutes?: EntryMinutes, pressure?: { kind?: unknown, note?: unknown },
   *             office_status?: { words?: unknown, status?: unknown }, found_elsewhere?: { kind?: unknown, note?: unknown } }} PresentedEntry
   */
  /**
   * @template T
   * @param {T} e an entry (any other value is answered as it is) @returns {T | PresentedEntry}
   */
  static entryFields(e) {
    if (!Actions.#isRead(e)) return e;
    const { office_words, office_status, found_elsewhere, found_elsewhere_note, pressure_kind, pressure_note, ...held } = e;
    const rest = Object.fromEntries(Object.entries(held).filter(([k]) => !isMinutesKey(k)));
    /** @type {PresentedEntry} */
    const out = { ...rest };
    const minutes = Actions.minutesOf(e);
    if (minutes) out.minutes = minutes;
    if (pressure_kind !== undefined || pressure_note !== undefined)
      out.pressure = { ...(pressure_kind !== undefined ? { kind: pressure_kind } : {}),
                       ...(pressure_note !== undefined ? { note: pressure_note } : {}) };
    if (office_words !== undefined || office_status !== undefined)
      out.office_status = { ...(office_words !== undefined ? { words: office_words } : {}),
                            ...(office_status !== undefined ? { status: office_status } : {}) };
    if (found_elsewhere !== undefined || found_elsewhere_note !== undefined)
      out.found_elsewhere = { ...(found_elsewhere !== undefined ? { kind: found_elsewhere } : {}),
                              ...(found_elsewhere_note !== undefined ? { note: found_elsewhere_note } : {}) };
    return out;
  }

  /* R3 (N237, K351): a document holding more legs or entries than the projection reads is refused where it is authored
     or revised, with the count and the limit; a replay is never asked (the projection skips it whole). */
  /** @param {FmRead} fm @returns {ActionRefusal | null} */
  #tooLarge(fm) {
    const legs = Actions.#isList(fm.action_basis) ? fm.action_basis.length : 0;
    const ledger = Actions.#isList(fm.correspondence) ? fm.correspondence.length : 0;
    if (legs <= ACTION_LEGS_MAX && ledger <= ACTION_LEDGER_MAX) return null;
    const part = legs > ACTION_LEGS_MAX ? "action_basis" : "correspondence";
    const count = part === "action_basis" ? legs : ledger;
    const limit = part === "action_basis" ? ACTION_LEGS_MAX : ACTION_LEDGER_MAX;
    /* DEC-49 REGION is-action-too-large */
    return refuse("ACTION_TOO_LARGE", localize("actions.index.this_actions_part_holds_count", "this action's {part} holds {count} entries; an action holds at most {limit}. Nothing was written.", { part: String(part), count: String(count), limit: String(limit) }), { part, count, limit });
    /* END DEC-49 REGION is-action-too-large */
  }

  /** R1–R3, R5–R8, R33: this module's check, run inside every promotion before the write (promotion R39): null, or the
   *  refusal that refuses the promotion as it came. Writes nothing.
   *  @param {StepContext} c the promotion's context, as promotion hands it to a registered step */
  check(c) {
    const { pkg, meta, author, bundleId, files, head } = c;
    const md = (files || []).find((f) => f && f.path === "bundle.md");
    /** @type {FmRead | null} promotion's parsed front matter, else this module's own parse of the document */
    const nextFm = c.docFm && typeof c.docFm === "object" ? c.docFm
      : (md && typeof md.text === "string" ? parseFrontmatter(md.text).data : null);
    const heldFm = head ? this.#heldFm(bundleId) : null;
    const isAction = normalizeType(meta && meta.object_type) === "action"
      || (nextFm && typeof nextFm === "object" && normalizeType(nextFm.object_type) === "action");
    const laws = this.#lawsFence(c, heldFm, nextFm, isAction);
    if (laws) return laws;
    const who = String(author ?? "").trim();
    /* D-505: both spellings of "this is an action", and the union can only add refusals. Replay is exempt from the
       shape arms: the record's own history must be holdable verbatim. */
    if (isAction && nextFm && typeof nextFm === "object" && !pkg.replay) {
      const tier = this.#tierFence(c, heldFm, nextFm, who);
      if (tier) return tier;
      const law = this.#machineRecordsLawRefusal(heldFm, nextFm, who, !head);
      if (law) return law;
      const arms = this.#writeArms(c, heldFm, nextFm, who);
      if (arms) return arms;
      const premise = this.#overrideAndAddressee(heldFm, nextFm, who);
      if (premise) return premise;
      const link = this.#contactAndPlan(c, heldFm, nextFm, who);
      if (link) return link;
      /* the act's viewer: the session's (`actorViewer`), else the package's, else a `viewer` the context carries, else the
         author (each use below read it so; nothing between them changes it) */
      const actor = pkg.actorViewer ?? pkg.viewer ?? ("viewer" in c ? c.viewer : undefined) ?? (who || null);
      const t33 = this.#heldLinks(heldFm, nextFm, who, actor);
      if (t33) return t33;
      const seeks = this.#seeksFence(heldFm, nextFm, who);
      if (seeks) return seeks;
      const t45 = this.#t45Fields(c, heldFm, nextFm, who, actor);
      if (t45) return t45;
      const large = this.#tooLarge(nextFm);
      if (large) return large;
      /* REC-24: the legs (ACTION_BASIS_REFUSED), the ledger (CORRESPONDENCE_REFUSED) and what only the record can
         resolve — a leg or a hash naming nothing it holds. */
      /** @type {GrammarFinding[]} */
      const af = []; actionBasisFindings(nextFm, af);
      if (af.some((x) => x.severity === "error")) return refuse("ACTION_BASIS_REFUSED", undefined, { findings: findingsOf(af) });
      /** @type {GrammarFinding[]} */
      const cf = []; correspondenceFindings(nextFm, cf);
      if (cf.some((x) => x.severity === "error")) return refuse("CORRESPONDENCE_REFUSED", undefined, { findings: findingsOf(cf) });
      for (const leg of (Actions.#isList(nextFm.action_basis) ? nextFm.action_basis : [])) {
        if (!Actions.#isRead(leg) || typeof leg.target !== "string") continue;
        /* `actor` is handed on unstated: it waits on promotion stating the step package's `actorViewer` and `viewer` as its code hands them. */
        if (!this.#one(`SELECT bundle_id FROM bundles WHERE bundle_id=?`, leg.target)
            && !(leg.kind === "rests_on" && this.#successRecord(leg.target, unstated(actor))))
          return refuse("ACTION_BASIS_REFUSED", undefined, { target: leg.target, findings: [{ check: "C-2.10",
            detail: `action_basis target '${leg.target}' does not resolve in this store: an action that names why it `
                  + "exists names something that exists, or it points a reader at nothing while claiming a reason" }] });
      }
      for (const e of (Actions.#isList(nextFm.correspondence) ? nextFm.correspondence : [])) {
        if (!Actions.#isRead(e) || typeof e.artifact_sha !== "string" || !e.artifact_sha.trim()) continue;
        const sha = e.artifact_sha.trim().replace(/^sha256:/, "").toLowerCase();
        if (!this.#one(`SELECT capture_sha FROM register WHERE capture_sha=?`, sha))
          return refuse("CORRESPONDENCE_REFUSED", undefined, { artifact_sha: sha, findings: [{ check: "C-2.10",
            detail: localize("actions.index.correspondence_artifact_sha_sha_does", "correspondence artifact_sha '{sha}...' does not resolve in the register: an entry claiming captured bytes names bytes this store holds, or it is testimony and says so with an account and an author (DEC-13)", { sha: String(sha.slice(0, 16)) }),
            repairs: ["capture the artifact first (op=capture), then record its sha", "or record a named account instead"] }] });
      }
      /* R8 (K256, N271): the determination is read as the act's viewer sees it: the session's viewer the control plane
         stamps on `op=promote` (`actorViewer`, promotion's "For callers"), else the viewer this module's own acts pass;
         a write that names neither reads as its author. */
      const breach = this.#breachRefusal(nextFm, actor);
      if (breach) return breach;
    }
    /* REC-24 (g) / C-6.1: a responds_to edge's shape from the catalogue, its resolution from the record. */
    if (nextFm && typeof nextFm === "object" && !pkg.replay) {
      /** @type {GrammarFinding[]} */
      const rf = []; respondsToEdgeFindings(nextFm, rf);
      if (rf.some((x) => x.severity === "error")) return refuse("RESPONDS_TO_REFUSED", undefined, { findings: findingsOf(rf) });
      for (const r of (Actions.#isList(nextFm.references) ? nextFm.references : [])) {
        if (!Actions.#isRead(r) || r.rel !== "responds_to") continue;
        if (!this.#one(`SELECT bundle_id FROM bundles WHERE bundle_id=?`, r.target))
          return refuse("RESPONDS_TO_REFUSED", undefined, { target: r.target, findings: [{ check: "C-6.1",
            detail: `responds_to target '${r.target}' does not resolve in this store: this document claims to be `
                  + "what came back from an ask that is not here" }] });
      }
    }
    return null;
  }

  /* R8 (e), R93 (T45): the live success record `id` names, as the viewer reads it (`consequences.successRecordRead`, its
     R20), or null when it names none the viewer may see, none is live, or no success record can be read here. Its answer
     nests the record under `success`, where `live` and `superseded_by` stand (a superseded record reads ok with live false). */
  /** @param {unknown} id the id a leg names @param {SuccessViewer} viewer the viewer the act reads as, as consequences takes one
   *  @returns {object | null} the live success record as consequences answers it, or none */
  #successRecord(id, viewer) {
    const cons = this.consequences;
    if (!cons || typeof cons.successRecordRead !== "function" || typeof id !== "string" || !SUCCESS_RECORD_ID_RE.test(id)) return null;
    let r = null;
    try { r = cons.successRecordRead({ id, viewer }); } catch { r = null; }
    const s = r && r.ok !== false && r.success && typeof r.success === "object" ? r.success : null;
    return s && s.live === true && !s.superseded_by ? s : null;
  }

  /* R8: an action recorded for a breach (`breach: true`) rests on a live conformance determination the author may see,
     noncompliant for at least one standard it names (T45 (a); K2781 (4)) and not void (T45 (b), conformance R33). With no
     conformance provider the determination cannot be read, and the write is refused, never passed. Each leg is asked
     superseded, then void, then noncompliant (J1 1: a void determination reads every outcome undetermined); the act
     passes on any leg that is all three, else the first condition found in that order answers. */
  /** @param {FmRead} fm the action's front matter @param {unknown} viewer the viewer the act reads as
   *  @returns {object | null} the refusal (conformance's, or `refuse`'s), or none */
  #breachRefusal(fm, viewer) {
    if (fm.breach !== true) return null;
    /* R8 (K600 (a)), R74: a member's premise override, judged by `#overrideAndAddressee` before this, stands in for the
       determination; it is disclosed on everything prepared from the action (`filings` R24, R75 here). */
    if (Actions.overrideOf(fm)) return null;
    const legs = Actions.#restsOnTargets(fm);
    const conf = this.conformance;
    const readable = !!conf && typeof conf.determinationRead === "function";
    /** @type {{ id: string, by: unknown } | null} */
    let superseded = null;
    /** @type {{ id: string, causes: unknown } | null} */
    let voided = null;
    /** @type {string | null} */
    let notNoncompliant = null;
    /* `readable` holds only where `conf` is held, so the legs are read only then. */
    if (conf && readable) for (const target of legs) {
      let d = null;
      try { d = conf.determinationRead({ id: target, viewer }); } catch { d = null; }
      if (!d || d.ok === false) continue;
      if (d.live === false || d.superseded_by) { superseded ||= { id: target, by: d.superseded_by ?? null }; continue; }
      if (d.void) { voided ||= { id: target, causes: Array.isArray(d.void.causes) ? d.void.causes : [] }; continue; }
      if (!Actions.#noncompliant(d)) { notNoncompliant ||= target; continue; }
      return null;
    }
    /* N312 (K275): the condition is conformance's, and its answer is minted there (its R20). */
    if (superseded) return determinationSuperseded(superseded.id, superseded.by);
    /* T45 (b): the void determination's answer is conformance's own (its R33). */
    if (voided) return determinationVoided(voided.id, voided.causes);
    /* DEC-49 REGION is-breach-not-noncompliant */
    if (notNoncompliant)
      return refuse("DETERMINATION_NOT_NONCOMPLIANT", "an action recorded for a breach rests on a determination that the "
        + "government acted out of conformance with at least one standard it names; the determination it names records "
        + "no noncompliant outcome. Nothing was written.", { determination: notNoncompliant });
    /* END DEC-49 REGION is-breach-not-noncompliant */
    /* DEC-49 REGION is-breach-determination */
    return refuse("ACTION_NO_DETERMINATION", readable
      ? "an action recorded for a breach rests on a live conformance determination you may see, as a rests_on leg. "
        + "None of its legs names one. Nothing was written."
      : localize("actions.index.an_action_recorded_for_a_2", "an action recorded for a breach rests on a conformance determination, and no determination can be read on your team's Civicsmith yet, so none could be found. Nothing was written."),
      readable ? {} : { cause: "CONFORMANCE_UNAVAILABLE" });
    /* END DEC-49 REGION is-breach-determination */
  }
  /* R8 (a): a determination noncompliant for at least one standard, as `determinationRead` answers its outcomes. */
  /** @param {{ readonly ok?: unknown, readonly outcomes?: readonly ({ readonly outcome?: unknown } | null | undefined)[] }} d
   *  conformance's answer, read by member @returns {boolean} */
  static #noncompliant(d) {
    return (Array.isArray(d.outcomes) ? d.outcomes : []).some((o) => o && o.outcome === "noncompliant");
  }
  /* R8, R75, R76, R93: the targets of an action's `rests_on` legs, in order: each `action_basis` entry that is a map
     whose `kind` is `rests_on` and whose `target` is a string. */
  /** @param {FmRead | null | undefined} fm the action's front matter @returns {string[]} */
  static #restsOnTargets(fm) {
    /** @type {string[]} */
    const out = [];
    const legs = fm ? fm.action_basis : null;
    for (const l of (Actions.#isList(legs) ? legs : []))
      if (Actions.#isRead(l) && !Array.isArray(l) && l.kind === "rests_on" && typeof l.target === "string") out.push(l.target);
    return out;
  }
  /* R8, R75, R76, R93: each `rests_on` leg's determination as the viewer reads it, `{id, d}`; legs naming none skipped. */
  /** @param {FrontMap | null | undefined} fm the action's front matter @param {unknown} viewer the viewer the read is as */
  #legDeterminations(fm, viewer) {
    const conf = this.conformance;
    if (!conf || typeof conf.determinationRead !== "function") return [];
    const out = [];
    for (const target of Actions.#restsOnTargets(fm)) {
      let d = null;
      try { d = conf.determinationRead({ id: target, viewer }); } catch { d = null; }
      if (d && d.ok !== false) out.push({ id: target, d });
    }
    return out;
  }

  /** R3, R11: this module's projection, in the promotion's transaction after the write: legs, ledger and quotes
   *  replaced whole from the document. A malformed replayed entry is skipped, never half-written. It reads at most
   *  `ACTION_LEGS_MAX` legs and `ACTION_LEDGER_MAX` entries (N237): a replayed document holding more is skipped whole,
   *  its rows cleared and none written, never half-projected (the write refuses one, `#tooLarge`).
   *  @param {import("../promotion/index.mjs").StepContext} c promotion's step context (its R39)
   *  @returns {null} no keys join the promotion's answer */
  project(c) {
    const { bundleId, promotedType } = c;
    const docFm = c.docFm;
    /* R11: a leg's pinned capture is kept as it was first stamped; a leg new in this version is stamped now. The rows
       held are this projection's own, so never more than it writes. */
    /** @type {{ target_id: string, kind: string, extent_capture: string | null }[]} */
    const heldRows = /** @type {{ target_id: string, kind: string, extent_capture: string | null }[]} this module's own
      `action_basis` rows (R2) */ (this.#rows(`SELECT target_id, kind, extent_capture FROM action_basis WHERE bundle_id=?
      ORDER BY ord LIMIT ?`, bundleId, ACTION_LEGS_MAX));
    const held = new Map(heldRows.map((r) => [`${r.target_id}\u0000${r.kind}`, r.extent_capture]));
    this.sql.exec(`DELETE FROM action_basis WHERE bundle_id=?`, bundleId);
    this.sql.exec(`DELETE FROM correspondence WHERE bundle_id=?`, bundleId);
    this.sql.exec(`DELETE FROM action_quotes WHERE bundle_id=?`, bundleId);
    if (promotedType !== "action" || !docFm || typeof docFm !== "object") return null;
    /* The action's own document, as promotion's context carries its front matter (`parseFrontmatter`'s map; R2: this
       module's own record, decoded as such). */
    const fm = /** @type {FrontMap} the action's own front matter */ (docFm);
    /* R8: who stated the premise override and when, stamped once, the first time a version carries it. */
    const ov = Actions.overrideOf(fm);
    if (ov) this.sql.exec(`INSERT INTO action_overrides (bundle_id, reason, ground, stated_by, at) VALUES (?,?,?,?,?)
      ON CONFLICT(bundle_id) DO NOTHING`, bundleId, ov.reason, ov.ground ? JSON.stringify(ov.ground) : null,
      c.author ? String(c.author) : null, stampInstant("second", this.#nowMs(null)));
    /* R79, R82 (T45): who changed the press terms or the reply-owed state, and when, appended when this version's value
       differs from the latest held; never rewritten (R36). */
    for (const [field, value, reason] of [["press_terms", fm.press_terms ?? null, null],
                                          ["reply_owed", fm.reply_owed ?? null, fm.reply_owed_reason ?? null]]) {
      const last = /** @type {{ seq: number, value: string } | null} this module's own `action_field_history` row (R2) */
        (this.#one(`SELECT seq, value FROM action_field_history WHERE bundle_id=? AND field=? ORDER BY seq DESC
        LIMIT 1`, bundleId, field));
      const v = JSON.stringify(value);
      if (last ? last.value === v : value === null) continue;
      this.sql.exec(`INSERT INTO action_field_history (bundle_id, field, seq, value, reason, by, at) VALUES (?,?,?,?,?,?,?)`,
        bundleId, field, last ? last.seq + 1 : 1, v, typeof reason === "string" ? reason : null,
        c.author ? String(c.author) : null, stampInstant("second", this.#nowMs(null)));
    }
    if ((Array.isArray(fm.action_basis) && fm.action_basis.length > ACTION_LEGS_MAX)
        || (Array.isArray(fm.correspondence) && fm.correspondence.length > ACTION_LEDGER_MAX)) return null;
    const alegs = Array.isArray(fm.action_basis) ? fm.action_basis : [];
    for (let i = 0; i < alegs.length; i++) {
      const leg = alegs[i];
      /* a leg that is no map names no target */
      if (!leg || typeof leg !== "object" || Array.isArray(leg) || typeof leg.target !== "string") continue;
      const type = normalizeType(OBJECT_TYPES[String(leg.target.split("-")[0])]) ?? "";
      const key = `${leg.target}\u0000${typeof leg.kind === "string" ? leg.kind : ""}`;
      let pinned = typeof leg.extent_capture === "string" && /^[0-9a-f]{64}$/.test(leg.extent_capture) ? leg.extent_capture : null;
      if (!pinned && held.has(key)) pinned = held.get(key) ?? null;
      else if (!pinned && !held.has(key) && type === "information") {
        try { pinned = this.content.captureFor(leg.target) || null; } catch { pinned = null; }
      }
      this.sql.exec(`INSERT INTO action_basis (bundle_id,ord,target_id,target_type,kind,note,at,extent_capture) VALUES (?,?,?,?,?,?,?,?)`,
        bundleId, i, leg.target, type, typeof leg.kind === "string" ? leg.kind : "",
        typeof leg.note === "string" ? leg.note : null, leg.date != null ? String(leg.date) : null, pinned);
    }
    const entries = Array.isArray(fm.correspondence) ? fm.correspondence : [];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (!e || typeof e !== "object") continue;
      /* An entry that is a list holds none of the keys read through `m` (no list member is named so); its `at` is read
         off the entry itself, as before. */
      /** @type {FrontMap} */
      const m = Array.isArray(e) ? {} : e;
      const sha = typeof m.artifact_sha === "string" && m.artifact_sha.trim()
        ? m.artifact_sha.trim().replace(/^sha256:/, "").toLowerCase() : null;
      const reg = sha ? this.#one(`SELECT bundle_id FROM register WHERE capture_sha=?`, sha) : null;
      this.sql.exec(
        `INSERT INTO correspondence (bundle_id,ord,direction,at,medium,party,artifact_bundle_id,artifact_sha,account,author,recorded_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        bundleId, i, typeof m.direction === "string" ? m.direction : "", e.at != null ? String(e.at) : "",
        typeof m.medium === "string" ? m.medium : null, typeof m.party === "string" ? m.party : null,
        reg ? reg.bundle_id : (typeof m.artifact_bundle_id === "string" ? m.artifact_bundle_id : null), sha,
        typeof m.account === "string" && m.account.trim() ? m.account : null,
        typeof m.author === "string" && m.author.trim() ? m.author : null,
        typeof m.recorded_at === "string" ? m.recorded_at : null);
    }
    /** @type {string | null} the counterparty's name as action-grammar reads it (R3, R9, R27) */
    const cpName = counterpartyName(fm.counterparty);
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      /* a quote entry (`isQuoteEntry`) is a map */
      if (!isQuoteEntry(e) || !e || typeof e !== "object" || Array.isArray(e) || quoteFindings(entries, i).length) continue;
      this.sql.exec(
        `INSERT INTO action_quotes (bundle_id,ord,amount,value,currency,basis,answers_ord,revises_ord,counterparty,at)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        bundleId, i, String(e.quote_amount).trim(), quoteValue(e.quote_amount), String(e.quote_currency).trim(),
        e.quote_basis !== undefined && e.quote_basis !== null && String(e.quote_basis).trim() ? String(e.quote_basis) : null,
        Number(String(e.quote_answers).trim()),
        e.quote_revises !== undefined && e.quote_revises !== null && String(e.quote_revises).trim() !== ""
          ? Number(String(e.quote_revises).trim()) : null,
        cpName, e.at != null ? String(e.at) : "");
    }
    return null;
  }

  /** R51: the audit's action arm over one bundle image (record-core R59): C-2.10's arms and C-11.1 over an action,
   *  and C-6.1's `responds_to` arm over any document.
   *  @param {{ readonly files?: Map<string, unknown> | null } | null | undefined} image the bundle's image as record-core
   *  hands it (its R59's `AuditImage`), of which this reads its files alone @returns {Finding[]} the grammar's findings */
  audit(image) {
    const files = image && image.files instanceof Map ? image.files : null;
    /* the file as held: text, or (read as before) bytes */
    const md = files ? files.get("bundle.md") : null;
    const text = typeof md === "string" ? md : md instanceof Uint8Array ? new TextDecoder().decode(md) : null;
    if (text === null) return [];
    /** @type {FrontMap | null} */
    let fm = null;
    try { fm = parseFrontmatter(text).data; } catch { fm = null; }
    if (!fm || typeof fm !== "object") return [];
    /** @type {Finding[]} */
    const findings = [];
    respondsToEdgeFindings(fm, findings);
    if (fm.object_type === "action")
      /* R51, R100 (K1444 (iii)): the zone of the action's office or venue, as R12 reads it; none held, none handed. */
      checkActionExtension({ fm, nowMs: this.#nowMs(null), actionKinds: this.kinds(), zone: actionZone(fm, this.governingView()) },
        findings);
    return findings;
  }

  /* REC-24 (c): MOVING AN ACTION THROUGH ITS OWN STATE MACHINE — the first op
   * in this plane whose subject is an action at all.
   *
   * WHY IT EXISTS. `STATES.action` has carried five states and seven edges since
   * the catalog was written, and NOTHING wrote them: SB-OUTPUT §4 measured the
   * whole diagram as dashed, with the creation of the bundle the only node that
   * ran. An act the table permits and no caller can perform is the state machine
   * lying, which is exactly what REC-31 said about `deferred -> open`.
   *
   * THE EDGE TABLE IS THE CATALOG'S AND THERE IS NO SECOND COPY. This is the
   * NAMED hazard of this item, not a general principle: `op=dispose` held its own
   * literal copy of the disposition set until REC-10 rewired it, and the whole
   * cost of that copy was that the publication and the refusal could disagree
   * about what was legal. So legality here comes from `vocabFor(STATES, …)` over
   * the DECLARED object_type — the MAP RULE, sixth consulting site — and this
   * method contains no state list of its own. Grep it: NO string from the action
   * vocabulary appears in this method at all.
   *
   * CORRECTED 2026-08-05 (REC-39), and the old sentence is worth keeping as the
   * receipt: it read "the only strings from the action vocabulary in this file
   * below are the four RESOLUTIONS, which are C-2.10's and are imported nowhere
   * because they are checked by the catalog itself a moment later". Every clause
   * was true and the conclusion was wrong. Being re-checked downstream makes a
   * copy HARMLESS at the write; it does not make it one array. The refusal this
   * method returns carries `legal:` — the option set a surface renders — so the
   * copy was load-bearing on the way OUT even though it was redundant on the way
   * in, and a word changed in the catalog would have left this act offering the
   * old one. RESOLUTIONS is imported now.
   *
   * THE REASON IS REQUIRED AND NEVER PREFILLED, op=reopen's rule and for its
   * reason: an action moving is the group deciding to send something outside the
   * system, or deciding it is finished, and a move with no account of why cannot
   * be checked by anyone including its author. Nothing is derived, defaulted or
   * proposed.
   *
   * A NAMED MEMBER MOVES IT. The author stamp arrives from the session and a
   * machine credential's is `token:<class>`, refused BY SHAPE. This follows
   * MACHINE_CANNOT_CONCLUDE / _RELEASE / _REOPEN and it is the same judgement:
   * an action is the one construct that reaches OUTSIDE this system and touches
   * people who never agreed to be in it, so a scheduler must not be able to
   * advance one. A machine may surface, gather and prepare (D-78, DEC-24); it
   * may not decide that the group is now asking somebody for something.
   *
   * WHAT IT DELIBERATELY DOES NOT DO: it does not touch the clock. A clock entry
   * that has fallen past due is a REAL finding about the document (C-11.1) and
   * this op neither suppresses it nor quietly marks it met — that would be the
   * machine authoring the answer to the question the deadline asked. Overdue is
   * DERIVED on read (see #actionDerived) and what to do about it is the member's. */
  /**
   * `actionMove`'s arguments (REC-24 (c)), each as the caller sends it (`op=actionmove` hands its query's values): the
   * action, the state it moves to, the member's reason, the resolution on a move to `resolved` (each read as text), and
   * the control plane's stamps.
   * @typedef {{ target?: string | null | undefined, to?: string | null | undefined, reason?: unknown,
   *             resolution?: unknown, viewer?: unknown,
   *             author?: unknown }} ActionMoveArgs
   */
  /** @param {ActionMoveArgs} [args] */
  actionMove({ target, to, reason = "", resolution = "", viewer = null, author = null } = {}) {
    const who = String(author ?? "").trim();
    /* DEC-49 REGION is-machine-move-action — REC-64/C-32.3. The fence alone. */
    if (!who || isMachineIdentity(who))                 /* REC-46: one predicate */
      return { ok: false, reason: "MACHINE_CANNOT_MOVE_ACTION",
               detail: "moving an action is a named member's decision to reach outside this system, or to "
                     + "declare that reaching out is finished. A machine credential may prepare an action and "
                     + "may never advance one. Sign in as a member." };
    /* END DEC-49 REGION is-machine-move-action */
    const why = String(reason ?? "").trim();
    /* DEC-49 REGION is-move-reason — R13 (N217, K275): this act's own condition, under its own code. */
    if (!why)
      return { ok: false, reason: "ACTION_MOVE_NO_REASON",
               detail: "an action moves for a stated reason, authored by the member moving it and never "
                     + "prefilled. A state change with no account of why cannot be checked by anyone." };
    /* END DEC-49 REGION is-move-reason */
    if (why.length > NOTE_MAX || /["\\\r\n]/.test(why))
      return { ok: false, reason: "BAD_REASON",
               detail: `reason is at most ${NOTE_MAX} characters and cannot contain a quote, a `
                     + `backslash, or a newline: the restricted frontmatter grammar has no escapes` };
    if (!target)
      return { ok: false, reason: "NO_TARGET", detail: "one action moves at a time: pass target=<action id>" };

    /* REC-25 / D-15: the same fail-closed viewer gate every read takes; an
       invisible action answers exactly as an absent one. */
    const gate = viewerPredicate(viewer);
    const b = this.#one(
      `SELECT b.bundle_id, b.object_type, b.current_state FROM bundles b
       WHERE b.bundle_id=? AND (${gate.sql})`, target, ...gate.args);
    if (!b) return { ok: false, reason: "NO_SUCH_BUNDLE", target };
    if (normalizeType(b.object_type) !== "action")
      return { ok: false, reason: "NOT_AN_ACTION", target, object_type: b.object_type,
               detail: "only an action has an action's state machine." };

    const liveMd = this.#one(`SELECT content FROM files WHERE bundle_id=? AND path='bundle.md'`, target);
    if (!liveMd || liveMd.content === null)
      return { ok: false, reason: "NO_DOCUMENT", target,
               detail: "this action has no readable bundle.md, so its state cannot be moved" };
    let text = Actions.#documentText(liveMd.content);
    const fm = parseFrontmatter(text).data || {};

    /* THE MAP RULE. The declared spelling first, so a document is judged by the
       contract it was authored under and not by the type its id prefix implies. */
    const spec = vocabFor(STATES, fm.object_type ?? b.object_type);
    const legal = spec?.legal || [];
    /* `legal` lists states, each a string: nothing else is one of them. */
    if (typeof to !== "string" || !legal.includes(to))
      return { ok: false, reason: "BAD_TARGET_STATE", to, target, legal,
               detail: `an action's state is one of ${legal.join(", ")}` };
    /* The edges are keyed by state, each a string: a state read as anything else names no edge. */
    const heldState = b.current_state;
    const legalFrom = (typeof heldState === "string" ? spec?.edges?.[heldState] : undefined) || [];
    if (!legalFrom.includes(to))
      return { ok: false, reason: "ILLEGAL_TRANSITION", to, target, from: b.current_state,
               object_type: fm.object_type ?? b.object_type, legal_from: legalFrom,
               detail: "this is not a legal move in the catalog's state table for this document's own "
                     + "vocabulary. The table is the catalog's and this op holds no copy of it." };

    /* C-2.10's entry requirement for `resolved`, checked BEFORE anything moves so
       this op never mints a bundle the catalog immediately rejects (conclude's
       fourth property). The four words are the catalog's; they are compared
       here and enforced again by C-2.10 on the document that lands.
       REC-39: they are now IMPORTED rather than transcribed. The line that
       stood here was a local literal copy, and the comment above it said the
       words were the catalog's while the array was this file's — which is the
       DISPOSITIONS arrangement REC-11 unwound, and it survived here because
       nothing published the set, so nothing could pin the two identical. */
    const res = String(resolution ?? "").trim();
    /* DEC-49 REGION is-move-resolution — REC-64/C-33.3-4. The two conditions on
       HOW an action ended, which are this pair's whole subject. */
    if (to === "resolved" && !RESOLUTIONS.includes(res))
      return { ok: false, reason: "NO_RESOLUTION", target, legal: RESOLUTIONS,
               detail: "an action that is resolved says HOW it resolved: one of "
                     + `${RESOLUTIONS.join(", ")}. C-2.10 requires it in the resolved state, so a move `
                     + "without one would produce a record the catalog rejects." };
    if (to !== "resolved" && res)
      return { ok: false, reason: "RESOLUTION_WITHOUT_RESOLVING", target, to,
               detail: "a resolution describes how an action ENDED; supplying one on a move to "
                     + `${to} would record an outcome the action has not reached.` };
    /* END DEC-49 REGION is-move-resolution */

    const when = stampInstant("second", this.#nowMs(null));
    const withHistory = Actions.#appendStateHistory(text, {
      timestamp: when, from_state: b.current_state, to_state: to, blurb: why, author: who });
    if (!withHistory)
      return { ok: false, reason: "UNSPLICEABLE_STATE_HISTORY", target,
               detail: "this document's state_history block cannot be extended in place, and a move recording "
                     + "no transition would leave prior_state pointing at a history the document does not "
                     + "carry (C-4.2)" };
    text = withHistory;
    text = Actions.#setOrAddScalar(text, "prior_state", b.current_state);   /* R14: set, or added where absent */
    text = Actions.#setScalar(text, "current_state", to);
    /* setOrAdd, not set: an action authored before this op existed carries no
       `resolution` key at all, and #setScalar alone would move the state and
       leave the requirement unmet — the bundle the catalog then rejects (the
       REC-13 lesson, verbatim). */
    if (to === "resolved") text = Actions.#setOrAddScalar(text, "resolution", res);
    text = Actions.#setScalar(text, "last_updated", `"${when}"`);
    const entry = `### Session ${when} | Action ${b.current_state} to ${to} | ${who}\n`
                + `Trigger: op=actionmove on ${target}\n`
                + `Changes: state ${b.current_state} to ${to}.`
                + `${to === "resolved" ? ` Resolution: ${res}.` : ""}\n`
                + `Reason: ${why}\n`;
    text = Actions.#appendSessionLog(text, entry);

    const carried = this.#carried(target);

    const bytes = new TextEncoder().encode(text);
    const promoted = this.promotion.promote({
      bundleId: target, base: this.#baseOf(target), snapKey: `${when.replace(/[-:]/g, "")}_${Actions.#rand(4)}`,
      author: who, viewer: viewer ?? who,
      files: [{ path: "bundle.md", text, bytes: bytes.length,
                sha256: createSha256().update(bytes).hex() }, ...carried],
      meta: { object_type: fm.object_type ?? b.object_type,
              title: fm.title, current_state: to, prior_state: b.current_state,
              created: fm.created, last_updated: when, criticality: fm.criticality ?? null },
    });
    if (!promoted.ok) return { ...promoted, target };
    return { ok: true, target, from: b.current_state, to, reason: why,
             ...(to === "resolved" ? { resolution: res } : {}),
             author: who, at: when, weight: "single" };
  }

  /* REC-24 (d): APPENDING ONE ENTRY TO AN ACTION'S CORRESPONDENCE LEDGER.
   *
   * APPEND ONLY, AND THAT IS THE WHOLE DESIGN. This op adds an entry and can
   * never rewrite one: a correspondence entry that changed is ITSELF A FACT, so
   * a correction is a new dated entry saying so and the earlier statement stays
   * where it was. #spliceCorrespondence appends after the block's last line and
   * touches nothing else, exactly as #spliceBasis does for legs.
   *
   * LEASE THEN PROMOTE. The courtesy lock is taken under the acting member
   * before the document is rewritten, so two members recording what came back at
   * the same moment do not silently lose one entry — and promote's CAS on `base`
   * is still the integrity mechanism, because a lease is a courtesy and not a
   * guarantee (D-61's own wording).
   *
   * CAPTURE OR TESTIFY, REFUSED HERE AND AT THE GATE. The entry carries the
   * bytes we hashed OR a named member's account, never neither and never both.
   * It is refused at this op so the member is told before anything is written,
   * and again by C-2.10 over the document that lands, and again at promote where
   * the hash is resolved against the register — three gates, one rule, in the
   * one construct where "we have it in writing" and "somebody remembers it" are
   * different kinds of evidence and must not be able to be confused.
   *
   * AND THE NON-RESPONSE IS A FIRST-CLASS ENTRY (DEC-13). A refusal to reply is
   * a dated first-party fact about the body and is frequently the more useful
   * one, so it is RECORDED with the date it was due rather than left as an
   * absence a reader has to infer. It takes the testimony arm by construction:
   * nothing arrived, so there are no bytes to hash.
   *
   * THE PRODUCER OF `responds_to` IS HERE. A RECEIVED entry whose artifact
   * resolves to a bundle in this store writes a responds_to edge on THAT
   * document, pointing back at this action — the direction SB-OUTPUT's A10 row
   * specifies, and the reason the relation is no longer a string the vocabulary
   * merely tolerates. Idempotent: an edge already there is not written twice.
   *
   * D-148: A RECEIVED ENTRY MAY CARRY A QUOTE (`quote_amount`, `quote_currency`,
   * `quote_basis`, `quote_answers`, `quote_revises`). The rule is the catalog's
   * `quoteFindings`, run here over the ledger as it WOULD stand, so a member is
   * refused by the C-72 name before anything is written, and the same function
   * reports C-2.10 over the document that lands. An entry with no quote
   * parameter writes exactly the bytes it wrote before D-148.
   *
   * D-147: AND IT MAY CARRY ITS PLACE IN THE RECORDS-REQUEST LIFECYCLE (`stage`,
   * `follows`, `outcome`, `exemptions`, `due_by`, `due_cite`) — the catalog's
   * `lifecycleFindings`, run here the same way. A due date's citation is judged
   * HERE against the action's governing laws as they stand when it is stated
   * (DUE_CITE_NOT_GOVERNING), and only here: see the catalog's comment for why
   * the document-level rule does not. No due date is ever computed. An entry
   * with no lifecycle parameter writes exactly the bytes it wrote before. */
  /**
   * `actionCorrespond`'s arguments (REC-24 (d)), each as the caller sends it (`op=actioncorrespond` hands its query's
   * values and its body's fields): the action and the entry's direction; the date, medium, party, capture and account,
   * the quote's and the lifecycle's values (each read as text); the T45 fields, the minutes and the pressure mark (each an
   * object or its JSON, guarded here); and the control plane's stamps.
   * @typedef {{ target?: string | null | undefined, direction?: string | null | undefined, at?: unknown,
   *             medium?: unknown, party?: unknown,
   *             artifactSha?: unknown, account?: unknown, quoteAmount?: unknown, quoteCurrency?: unknown,
   *             quoteBasis?: unknown, quoteAnswers?: unknown, quoteRevises?: unknown, stage?: unknown, follows?: unknown,
   *             outcome?: unknown, exemptions?: unknown, dueBy?: unknown, dueCite?: unknown, speaker?: unknown,
   *             officeStatus?: unknown, foundElsewhere?: unknown, minutes?: unknown, pressure?: unknown,
   *             viewer?: unknown, author?: unknown }} ActionCorrespondArgs
   */
  /** @param {ActionCorrespondArgs} [args] */
  actionCorrespond({ target, direction = "", at = "", medium = "", party = "",
                     artifactSha = "", account = "", quoteAmount = "", quoteCurrency = "",
                     quoteBasis = "", quoteAnswers = "", quoteRevises = "",
                     stage = "", follows = "", outcome = "", exemptions = "", dueBy = "", dueCite = "",
                     speaker = "", officeStatus = null, foundElsewhere = null, minutes = null,
                     pressure = null, viewer = null, author = null } = {}) {
    const who = String(author ?? "").trim();
    /* R101 (T48; N1024, K231): C-32.4 is `action-records.correspondFence`'s, the one site, its `detail` this act's own. */
    const fence = this.records.correspondFence(who, { detail: CORRESPOND_DETAIL.MACHINE_CANNOT_CORRESPOND });
    if (fence) return fence;
    if (!target)
      return { ok: false, reason: "NO_TARGET", detail: "one entry at a time: pass target=<action id>" };
    /* DEC-49 REGION is-correspond-direction — C-33.5 stays this act's own, its region drawn around the direction alone. */
    /* the directions are strings: nothing else is one of them */
    if (typeof direction !== "string" || !CORRESPONDENCE_DIRECTIONS.includes(direction))
      return { ok: false, reason: "BAD_DIRECTION", legal: CORRESPONDENCE_DIRECTIONS, direction,
               detail: localize("actions.index.direction_is_one_of_correspondence", "direction is one of {CORRESPONDENCE_DIRECTIONS}. A reply that never came is recorded as no_response with the date it was due, not omitted (DEC-13).", { CORRESPONDENCE_DIRECTIONS: String(CORRESPONDENCE_DIRECTIONS.join(", ")) }) };
    /* END DEC-49 REGION is-correspond-direction */
    const day = String(at ?? "").trim();
    const sha = String(artifactSha ?? "").trim().replace(/^sha256:/, "").toLowerCase();
    const acct = String(account ?? "").trim();
    /* R101: C-33.6, C-33.7 and C-33.8 are `action-records.correspondEntryRefusal`'s, a date only (R15). */
    const entryRefusal = this.records.correspondEntryRefusal({ at: day, artifactSha: sha, account: acct },
      { target, detail: CORRESPOND_DETAIL });
    if (entryRefusal) return entryRefusal;
    if (sha && !/^[0-9a-f]{64}$/.test(sha))
      return { ok: false, reason: "BAD_SHA", detail: "artifact_sha is a sha256 hash (64 hex characters)" };
    if (sha && direction === "no_response")
      return { ok: false, reason: "NO_RESPONSE_HAS_NO_BYTES", target,
               detail: localize("actions.index.nothing_arrived_so_there_are", "nothing arrived, so there are no bytes to hash. A non-response is recorded as a named account with its date (DEC-13).") };
    /** @type {[string, string][]} */
    const notes = [["account", acct], ["medium", String(medium ?? "")], ["party", String(party ?? "")]];
    for (const [name, v] of notes)
      if (v.length > NOTE_MAX || /["\\\r\n]/.test(v))
        return { ok: false, reason: `BAD_${name.toUpperCase()}`,
                 detail: `${name} is at most ${NOTE_MAX} characters and cannot contain a quote, `
                       + `a backslash, or a newline: the restricted frontmatter grammar has no escapes` };
    /* R108 (T51; N880 (U4); DEC-340): the minutes' account of a public comment, kept on a received entry. Its shape and its
       date are judged here with the entry's other values; what needs the action (its kind) and the record (the capture
       the passage cites) is judged once the action is found. */
    const minutesGiven = Actions.#minutesGiven(minutes);
    /* D-148: the quote, as the entry will carry it. Only keys a caller SENT are
       written, so an entry with no quote parameter is byte-identical to before. */
    /** @type {{ [key: string]: string }} */
    const quote = {};
    /** @type {[string, unknown][]} */
    const quoteGiven = [["quote_amount", quoteAmount], ["quote_currency", quoteCurrency],
                        ["quote_basis", quoteBasis], ["quote_answers", quoteAnswers],
                        ["quote_revises", quoteRevises]];
    for (const [k, v] of quoteGiven) {
      const t = String(v ?? "").trim();
      if (t) quote[k] = t;
    }
    /* D-147: the lifecycle keys, likewise only those a caller SENT. */
    /** @type {{ [key: string]: string }} */
    const life = {};
    /** @type {[string, unknown][]} */
    const lifeGiven = [["stage", stage], ["follows", follows], ["outcome", outcome],
                       ["exemptions", exemptions], ["due_by", dueBy], ["due_cite", dueCite]];
    for (const [k, v] of lifeGiven) {
      const t = String(v ?? "").trim();
      if (t) life[k] = t;
    }
    /* The two catalogues' rows, each read by its code. */
    /** @type {{ readonly [code: string]: Readonly<{ check: string, translation: string }> | undefined }} */
    const quoteRows = QUOTE_CHECKS;
    /** @type {{ readonly [code: string]: Readonly<{ check: string, translation: string }> | undefined }} */
    const lifeRows = LIFECYCLE_CHECKS;
    /** A refusal by a code of `QUOTE_CHECKS` or `LIFECYCLE_CHECKS`, with its row; every code it is asked has one (a code
     *  with none fails as reading its row's `check` always has).
     *  @param {string} code @param {string} detail @param {ActionRefusalExtra} [extra] */
    const refusal = (code, detail, extra) => {
      const row = quoteRows[code] || lifeRows[code];
      if (!row) throw new TypeError("Cannot read properties of undefined (reading 'check')");
      return { ok: false, reason: code, code, check: row.check, translation: row.translation,
               target, detail, ...(extra || {}) };
    };
    /* DEC-49 REGION is-lifecycle-writable — D-147/C-94.11. The two prose values
       a stage carries are written quoted into a grammar with no escapes; the four
       tokens are bare, so each must be the token its grammar names before any
       byte is spliced (the grammar below judges which token). */
    /** @type {[string, number][]} */
    const lifeTexts = [["exemptions", NOTE_MAX], ["due_cite", CITATION_MAX]];
    for (const [k, max] of lifeTexts)
      if (life[k] !== undefined && (life[k].length > max || /["\\\r\n]/.test(life[k])))
        return refusal("LIFECYCLE_TEXT_UNWRITABLE",
          `${k} is at most ${max} characters and cannot contain a quote, a backslash, or a newline: the `
          + `restricted frontmatter grammar has no escapes`, { field: k });
    /* END DEC-49 REGION is-lifecycle-writable */
    for (const k of ["stage", "follows", "outcome", "due_by"])
      if (life[k] !== undefined && !/^[a-z0-9_-]{1,40}$/.test(life[k])) {
        /* DEC-49 REGION is-lifecycle-token — D-688/C-94.12 (R22): the token case, under its own name. */
        return refusal("LIFECYCLE_TOKEN_MALFORMED",
          `${k} is a single token of 1 to 40 lower-case letters, digits, underscores or hyphens`, { field: k });
        /* END DEC-49 REGION is-lifecycle-token */
      }
    /* DEC-49 REGION is-quote-writable — D-148/C-72.6. The two prose values a
       quote carries are written quoted into a grammar with no escapes. */
    for (const k of ["quote_currency", "quote_basis"])
      if (quote[k] !== undefined && (quote[k].length > NOTE_MAX || /["\\\r\n]/.test(quote[k])))
        return refusal("QUOTE_TEXT_UNWRITABLE",
          `${k} is at most ${NOTE_MAX} characters and cannot contain a quote, a backslash, or a `
          + `newline: the restricted frontmatter grammar has no escapes`, { field: k });
    /* END DEC-49 REGION is-quote-writable */
    /* R48 (`action-holds` R1): a pressure mark stated with the entry, judged as `action-holds`' `actionPressure` judges one. */
    const mark = pressure === null || pressure === undefined || pressure === "" ? null : Actions.#pressureOf(pressure);
    if (pressure !== null && pressure !== undefined && pressure !== "") {
      const pr = this.#pressureRefusal({ who, mark, direction });
      if (pr) return { ...pr, target };
    }

    /* R81, R83, R94 (T45): the entry's own fields, as given, held flat in the bytes (J2's reading). */
    const t45 = Actions.#entryT45(speaker, officeStatus, foundElsewhere);
    if (!t45.ok) return { ...t45, target };
    const gate = viewerPredicate(viewer);
    const b = this.#one(
      `SELECT b.bundle_id, b.object_type, b.current_state FROM bundles b
       WHERE b.bundle_id=? AND (${gate.sql})`, target, ...gate.args);
    if (!b) return { ok: false, reason: "NO_SUCH_BUNDLE", target };
    if (normalizeType(b.object_type) !== "action")
      return { ok: false, reason: "NOT_AN_ACTION", target, object_type: b.object_type,
               detail: "a correspondence ledger belongs to an action: it records what that ask sent and what "
                     + "came back." };
    /* R108: a reply carries minutes only on a received entry of a public comment, and the passage is of a capture the
       author sees, an extent the content grammar admits. */
    let minutesFields = {};
    /* DEC-49 REGION is-minutes */
    if (minutes !== null && minutes !== undefined && minutes !== "") {
      /** @param {string} detail */
      const badMinutes = (detail) => refuse("BAD_MINUTES", detail, { target, max: MINUTES_MEETING_MAX });
      /* minutes given (not empty) are judged `ok` only with the minutes they hold */
      if (!minutesGiven.ok || !minutesGiven.minutes)
        return badMinutes(localize("actions.index.minutes_are_the_meeting_one", "minutes are a meeting, a date and a passage: the meeting named on one line of 1 to 200 characters with no quote or backslash, the day it was held, and the passage of the minutes as a capture and the part of it. Nothing was written."));
      const held = this.#heldFm(target);
      if (direction !== "received" || !held || held.action_kind !== PUBLIC_COMMENT || !this.kinds().includes(PUBLIC_COMMENT))
        return refuse("MINUTES_NOT_PUBLIC_COMMENT", word("screen.action.minutes.notpublic"), { target, direction });
      const dateRefusal = this.records.correspondEntryRefusal({ at: minutesGiven.minutes.date, artifactSha: "", account: "x" },
        { target, detail: CORRESPOND_DETAIL });
      if (dateRefusal) return dateRefusal;
      const r = this.#minutesRefusal(minutesGiven.minutes, viewer ?? who);
      if (r && r.foreign) return { target, ...r.foreign };
      if (r)
        return badMinutes(localize("actions.index.the_passage_has_a_part", "the passage has a part that cannot be kept on the reply's entry: name it by its kind and the fields that kind has. Nothing was written."));
      minutesFields = Actions.#minutesKept(minutesGiven.minutes);
    }
    /* END DEC-49 REGION is-minutes */
    /* Resolved here as well as at promote, so the member is told which half of
       the capture-or-testify choice failed rather than being handed a write
       refusal after the lease was taken. */
    /* R101: C-33.9 is `action-records.unregisteredArtifact`'s. */
    const unregistered = this.records.unregisteredArtifact(sha, { target, detail: CORRESPOND_DETAIL.UNREGISTERED_ARTIFACT });
    if (unregistered) return unregistered;

    /* THE COURTESY LOCK, under the acting member. */
    const lease = this.record.acquireLease(target, who, CORRESPOND_LEASE_MS);
    if (!lease.ok)
      return { ok: false, reason: "LEASE_HELD", target, heldBy: lease.heldBy, until: "until" in lease ? lease.until : undefined,
               detail: "another member is writing to this action right now. The ledger is append-only, so a "
                     + "second writer would not lose an entry — but it would interleave two accounts of the "
                     + "same exchange with no way to tell which was written first." };

    const liveMd = this.#one(`SELECT content FROM files WHERE bundle_id=? AND path='bundle.md'`, target);
    if (!liveMd || liveMd.content === null) {
      this.#releaseLease(target, who);
      return { ok: false, reason: "NO_DOCUMENT", target,
               detail: "this action has no readable bundle.md, so nothing can be appended to it" };
    }
    const liveText = Actions.#documentText(liveMd.content);
    const fm = parseFrontmatter(liveText).data || {};
    /* R82 (T45; v0.2 rule 6): a body that owes the group no reply is never recorded as not replying. */
    /* DEC-49 REGION is-no-reply-owed */
    if (direction === "no_response" && fm.reply_owed === false) {
      this.#releaseLease(target, who);
      return refuse("NO_REPLY_OWED", localize("actions.index.this_action_states_that_the", "this action states that the body owes the team no reply, so silence is never recorded as a non-response. Nothing was written."), { target, reply_owed: false, ...T45_SENTENCES.reply_not_owed,
          reply_owed_reason: replyOwedReason(fm) });
    }
    /* END DEC-49 REGION is-no-reply-owed */
    const when = stampInstant("second", this.#nowMs(null));
    const ledgerNow = Array.isArray(fm.correspondence) ? fm.correspondence : [];
    const ord = ledgerNow.length;
    const entryFm = {
      direction, at: day,
      ...(String(medium ?? "").trim() ? { medium: String(medium).trim() } : {}),
      ...(String(party ?? "").trim() ? { party: String(party).trim() } : {}),
      ...(sha ? { artifact_sha: sha } : {}),
      ...(acct ? { account: acct } : {}),
      ...quote,
      ...life,
      ...t45.fields,
      ...minutesFields,
      /* R48 (moved to `action-holds` R1, T45; K2781 (1)): a pressure mark stated with the entry stays on the entry, flat
         (K2849), and `action-holds` reads it through `actionRead`; its act and table are that module's. */
      ...(mark ? { pressure_kind: mark.kind, pressure_note: mark.note } : {}),
      /* SERVER-STAMPED. Present on both arms — who put this entry on the record
         is part of the record even when the record is bytes. */
      author: who,
      recorded_at: when,
    };
    /* D-148: the catalog's ONE quote rule, over the ledger as it would stand with
       this entry appended. The lease is given back on a refusal: nothing was
       written and a refused write holds nothing worth protecting. */
    const qf = quoteFindings([...ledgerNow, entryFm], ord);
    if (qf.length) {
      this.#releaseLease(target, who);
      /** @param {string} c */
      const has = (c) => qf.find((x) => x.code === c);
      /** @param {string} c a code `has` found @returns {string} the message of that finding */
      const said = (c) => has(c)?.message ?? "";
      const all = { findings: qf };
      /* DEC-49 REGION is-quote-grammar — D-148/C-72.1-5. The first finding, by the
         name the catalog reports over the document too. */
      if (has("QUOTE_NOT_ON_RECEIVED"))
        return refusal("QUOTE_NOT_ON_RECEIVED", said("QUOTE_NOT_ON_RECEIVED"), all);
      if (has("QUOTE_AMOUNT_NOT_A_NUMBER"))
        return refusal("QUOTE_AMOUNT_NOT_A_NUMBER", said("QUOTE_AMOUNT_NOT_A_NUMBER"), all);
      if (has("QUOTE_NO_CURRENCY"))
        return refusal("QUOTE_NO_CURRENCY", said("QUOTE_NO_CURRENCY"), all);
      if (has("QUOTE_ANSWERS_NO_SENT"))
        return refusal("QUOTE_ANSWERS_NO_SENT", said("QUOTE_ANSWERS_NO_SENT"), all);
      if (has("QUOTE_REVISES_NO_QUOTE"))
        return refusal("QUOTE_REVISES_NO_QUOTE", said("QUOTE_REVISES_NO_QUOTE"), all);
      /* END DEC-49 REGION is-quote-grammar */
    }
    /* D-147: the catalog's ONE lifecycle rule, over the ledger as it would stand. */
    const lf = lifecycleFindings([...ledgerNow, entryFm], ord);
    if (lf.length) {
      this.#releaseLease(target, who);
      /** @param {string} c */
      const has = (c) => lf.find((x) => x.code === c);
      /** @param {string} c a code `has` found @returns {string} the message of that finding */
      const said = (c) => has(c)?.message ?? "";
      const all = { findings: lf };
      /* DEC-49 REGION is-lifecycle-grammar — D-147/C-94.1-9. The first finding, by
         the name the catalog reports over the document too. */
      if (has("STAGE_NOT_OF_DIRECTION"))
        return refusal("STAGE_NOT_OF_DIRECTION", said("STAGE_NOT_OF_DIRECTION"), all);
      if (has("FOLLOWS_NO_ENTRY"))
        return refusal("FOLLOWS_NO_ENTRY", said("FOLLOWS_NO_ENTRY"), all);
      if (has("APPEAL_NAMES_NO_DECISION"))
        return refusal("APPEAL_NAMES_NO_DECISION", said("APPEAL_NAMES_NO_DECISION"), all);
      if (has("OUTCOME_NOT_ON_RECEIVED"))
        return refusal("OUTCOME_NOT_ON_RECEIVED", said("OUTCOME_NOT_ON_RECEIVED"), all);
      if (has("OUTCOME_NOT_IN_VOCABULARY"))
        return refusal("OUTCOME_NOT_IN_VOCABULARY", said("OUTCOME_NOT_IN_VOCABULARY"), all);
      if (has("DECISION_WITHOUT_OUTCOME"))
        return refusal("DECISION_WITHOUT_OUTCOME", said("DECISION_WITHOUT_OUTCOME"), all);
      if (has("FEE_ESTIMATE_WITHOUT_QUOTE"))
        return refusal("FEE_ESTIMATE_WITHOUT_QUOTE", said("FEE_ESTIMATE_WITHOUT_QUOTE"), all);
      if (has("DUE_HALF_STATED"))
        return refusal("DUE_HALF_STATED", said("DUE_HALF_STATED"), all);
      if (has("DUE_NOT_A_DATE"))
        return refusal("DUE_NOT_A_DATE", said("DUE_NOT_A_DATE"), all);
      /* END DEC-49 REGION is-lifecycle-grammar */
    }
    /* D-147: a stated due date names ONE OF THE ACTION'S citations (D-149), read
       from the action's own bytes as they stand now. With no list stated, no
       citation can be one of it, so the date cannot be stated yet — the refusal
       says to state the laws first. Nothing is inferred from the kind. */
    const cited = life.due_cite;
    /** @type {string[]} the stated laws' citations, each a text (action-grammar's one reader, D-149) */
    const listed = governingLawsOf(fm).laws.map((/** @type {{ citation: string }} a stated law */ l) => l.citation);
    /* a due date stated with no citation names none to be on the list */
    if (cited && !listed.includes(cited)) {
      this.#releaseLease(target, who);
      /* DEC-49 REGION is-lifecycle-due-cite — D-147/C-94.10. */
      return refusal("DUE_CITE_NOT_GOVERNING",
        `due_cite '${cited.slice(0, 60)}' is not one of this action's stated governing laws`,
        { governing_laws: listed });
      /* END DEC-49 REGION is-lifecycle-due-cite */
    }
    /* R81, R83, R94 (T45): the entry's T45 fields, by action-grammar's R22, then the speaker a member. */
    if (Object.keys(t45.fields).length) {
      const r = this.#entryFieldRefusal([...ledgerNow, entryFm], ord, fm.action_kind, who, t45.fields.speaker !== undefined);
      if (r) { this.#releaseLease(target, who); return { ...r, target }; }
    }
    /* R85 (T45; S1 §C 18, §D 15): a records request's stage is one its law lists, where the profile lists them. */
    if (life.stage !== undefined && fm.action_kind === "records_request") {
      const inLaw = stageInLaw(life.stage, this.#lawStages(fm.law));
      /* DEC-49 REGION is-stage-in-law */
      if (inLaw === "not_in_law") {
        this.#releaseLease(target, who);
        return refuse("STAGE_NOT_IN_LAW", localize("actions.index.stage_stage_is_not_one", "stage '{stage}' is not one the law this request is made under lists, as your team's jurisdiction states it. Nothing was written.", { stage: String(life.stage) }), { target, stage: life.stage,
            stages: (this.#lawStages(fm.law) || []).map((x) => x && x.stage) });
      }
      /* END DEC-49 REGION is-stage-in-law */
    }
    let text = Actions.#spliceCorrespondence(liveText, entryFm);
    if (!text) this.#releaseLease(target, who);
    if (!text)
      return { ok: false, reason: "UNSPLICEABLE_CORRESPONDENCE", target,
               detail: "this action's correspondence block is not in a shape this grammar can extend in "
                     + "place. Appending never rewrites the rest of the document, so nothing was written." };
    text = Actions.#setScalar(text, "last_updated", `"${when}"`);
    text = Actions.#appendSessionLog(text,
      `### Session ${when} | Correspondence ${direction} | ${who}\n`
      + `Trigger: op=actioncorrespond on ${target}\n`
      + `Changes: correspondence[${ord}] recorded, dated ${day}`
      + `${String(party ?? "").trim() ? `, with ${String(party).trim()}` : ""}.\n`
      + `Held as: ${sha ? `captured bytes ${sha.slice(0, 16)}...` : `testimony from ${who}`}\n`
      + `${life.stage ? `Stage: ${life.stage}${life.follows !== undefined ? `, following correspondence[${life.follows}]` : ""}.\n` : ""}`);

    const carried = this.#carried(target);
    const bytes = new TextEncoder().encode(text);
    const promoted = this.promotion.promote({
      bundleId: target, base: this.#baseOf(target), snapKey: `${when.replace(/[-:]/g, "")}_${Actions.#rand(4)}`,
      author: who, viewer: viewer ?? who,
      files: [{ path: "bundle.md", text, bytes: bytes.length,
                sha256: createSha256().update(bytes).hex() }, ...carried],
      meta: { object_type: fm.object_type ?? b.object_type,
              title: fm.title, current_state: b.current_state, prior_state: fm.prior_state ?? null,
              created: fm.created, last_updated: when, criticality: fm.criticality ?? null },
    });
    /* THE LOCK IS GIVEN BACK, and this is not tidiness. The lease exists to
       stop two members interleaving two accounts of ONE exchange inside one
       write; the write is over. Leaving it to expire would lock the ledger for
       the rest of the TTL against the second member recording what they heard,
       which is the opposite of what an append-only ledger is for — and the
       member would be told "another member is writing to this action right now"
       when nobody is. Released whether the promote succeeded or failed, for the
       same reason: a refused write holds nothing worth protecting. */
    this.#releaseLease(target, who);
    if (!promoted.ok) return { ...promoted, target };

    /* REC-24 (g)'s PRODUCER. Only on a RECEIVED entry: a SENT artifact is our
       own letter and responds to nothing. */
    /* R83 (T45): a response found elsewhere is linked by the member to the action, never by a responds_to edge. */
    const responded = direction === "received" && sha && t45.fields.found_elsewhere === undefined
      ? this.#respondsToInto(sha, target, who) : null;
    const marked = mark ? { kind: mark.kind, note: mark.note } : null;
    const answer = { ok: true, target, ord, direction, at: day, author: who, recorded_at: when,
             held_as: sha ? "capture" : "testimony",
             ...(sha ? { artifact_sha: sha } : { account: acct }),
             ...(Object.keys(quote).length ? { quote } : {}),
             ...(Object.keys(life).length ? { lifecycle: life } : {}),
             ...(responded ? { responds_to: responded } : {}),
             ...(marked ? { pressure: marked } : {}),
             ...(t45.fields.speaker !== undefined ? { speaker: t45.fields.speaker } : {}),
             ...Actions.#presentedT45(t45.fields),
             ...(minutesGiven.minutes ? { minutes: Actions.minutesOf(minutesFields) } : {}),
             weight: "single" };
    if (direction === "received") this.#tellResponse({ action: target, ord, recorder: who, at: day });
    return answer;
  }

  /* R81, R83, R94 (T45): the entry's T45 fields as the act is given them, flat for the bytes (K2849): `speaker` a member
     id; `officeStatus` `{words, status?}` and `foundElsewhere` `{kind, note?}`, each an object or its JSON. Their shape is
     action-grammar's R22, asked with the ledger before any byte is spliced; what the restricted grammar cannot hold in
     its quoted text (a quote or backslash, which R22's line rule lets through) is refused here first by R22's code. */
  /**
   * An entry's T45 field as the act is given it (`officeStatus`, `foundElsewhere`), read by member: an object, or the mark
   * `bad` where it is not one (R2: the act's own argument, guarded here).
   * @typedef {{ readonly bad?: unknown, readonly words?: unknown, readonly status?: unknown, readonly kind?: unknown,
   *             readonly note?: unknown }} EntryT45Given
   */
  /**
   * An entry's T45 fields, flat as the bytes hold them (K2849).
   * @typedef {{ speaker?: string, office_words?: string, office_status?: string, found_elsewhere?: string,
   *             found_elsewhere_note?: string }} EntryT45Fields
   */
  /** @param {unknown} speaker @param {unknown} officeStatus @param {unknown} foundElsewhere
   *  @returns {{ ok: true, fields: EntryT45Fields } | ActionRefusal} */
  static #entryT45(speaker, officeStatus, foundElsewhere) {
    /** @param {unknown} v @returns {EntryT45Given | null} */
    const obj = (v) => {
      if (v === null || v === undefined || v === "") return null;
      if (typeof v === "string") { try { v = JSON.parse(v); } catch { return { bad: true }; } }
      return v && typeof v === "object" && !Array.isArray(v) ? v : { bad: true };
    };
    /** @param {unknown} v @returns {v is string | undefined} */
    const text = (v) => v === undefined || (typeof v === "string" && !/["\\\r\n]/.test(v));
    /** @param {unknown} v @returns {boolean} */
    const tok = (v) => v === undefined || /^[A-Za-z0-9_.:-]{1,200}$/.test(String(v));
    /** @type {EntryT45Fields} */
    const fields = {};
    const sp = String(speaker ?? "").trim();
    if (sp) fields.speaker = sp;
    const os = obj(officeStatus), fe = obj(foundElsewhere);
    /* DEC-49 REGION is-entry-writable */
    if (sp && !tok(sp))
      return refuse("SPEAKER_REFUSED", localize("actions.index.speaker_is_the_member_id", "speaker is the member id of the member who spoke for the team in this sending. Nothing was written."));
    if (os && (os.bad || !text(os.words) || !tok(os.status)))
      return refuse("OFFICE_STATUS_WITHOUT_OUTCOME", "office_status is {words, status?}: the office's own wording, with no "
        + "quote, backslash or line break, and a status the profile holds. Nothing was written.");
    if (fe && (fe.bad || !tok(fe.kind ?? "") || !text(fe.note)))
      return refuse("FOUND_ELSEWHERE_REFUSED", "found_elsewhere is {kind, note?}: a kind and a note with no quote, backslash "
        + "or line break. Nothing was written.");
    /* END DEC-49 REGION is-entry-writable */
    /* each text below passed `text` above, or the act was refused */
    if (os && os.words !== undefined && text(os.words)) fields.office_words = os.words;
    if (os && os.status !== undefined) fields.office_status = String(os.status);
    if (fe) fields.found_elsewhere = String(fe.kind);
    if (fe && fe.note !== undefined && text(fe.note)) fields.found_elsewhere_note = fe.note;
    return { ok: true, fields };
  }
  /* R25: the T45 fields of an entry, presented as R22 names them. */
  /** @param {EntryT45Fields} e */
  static #presentedT45(e) {
    const p = Actions.entryFields(e);
    return { ...(p.office_status ? { office_status: p.office_status } : {}),
             ...(p.found_elsewhere ? { found_elsewhere: p.found_elsewhere } : {}) };
  }

  /**
   * R48: a pressure mark as `actionCorrespond` judges it: its kind and note trimmed, and the note as given.
   * @typedef {{ kind: string, note: string, raw: string }} PressureMark
   */
  /** R48: a pressure mark as given (`{kind, note}`, or its JSON), trimmed, or null when it is not one.
   *  @param {unknown} p the act's own argument, guarded here (R2) @returns {PressureMark | null} */
  static #pressureOf(p) {
    let v = p;
    if (typeof v === "string") { try { v = JSON.parse(v); } catch { return null; } }
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    /** @type {{ readonly kind?: unknown, readonly note?: unknown }} the mark, read by member */
    const m = v;
    return { kind: typeof m.kind === "string" ? m.kind.trim() : "", note: typeof m.note === "string" ? m.note.trim() : "",
             raw: typeof m.note === "string" ? m.note : "" };
  }

  /* R48 (K597 (1); `action-holds` R1): the conditions on a pressure mark stated at `actionCorrespond`; `actionPressure` is
     `action-holds`' since T45 and judges its own. */
  /** @param {{ who: string, mark: PressureMark | null, direction: string }} given @returns {ActionRefusal | null} */
  #pressureRefusal({ who, mark, direction }) {
    /* DEC-49 REGION is-pressure */
    if (!who || isMachineIdentity(who))
      return refuse("MACHINE_CANNOT_MARK_PRESSURE", localize("actions.index.marking_pressure_directed_at_the", "marking pressure directed at the team is a member's judgement; a machine credential may not mark it. Nothing was written."));
    if (!mark || !PRESSURE_KINDS.includes(mark.kind) || !mark.note || mark.note.length > NOTE_MAX || /["\\\r\n]/.test(mark.raw))
      return refuse("PRESSURE_REFUSED", `a pressure mark is {kind, note}: kind one of ${PRESSURE_KINDS.join(", ")}, the note `
        + `1 to ${NOTE_MAX} characters with no quote, backslash or line break. Nothing was written.`,
        { legal: PRESSURE_KINDS, max: NOTE_MAX });
    if (direction !== "received")
      return refuse("PRESSURE_NOT_RECEIVED", localize("actions.index.pressure_is_marked_on_a", "pressure is marked on a received entry; this one is {v1}. Nothing was written.", { v1: String(direction || "not one") }));
    /* END DEC-49 REGION is-pressure */
    return null;
  }

  /** R47: `actionCreate` is the same write as a promotion of an action document (R1–R3, R5–R11, R45, R46 and action-grammar R3 and R6 at the act): the plane
   *  mints the action's id and writes it into the document; the refusals are the promotion's. Answers `{ok, id}`. */
  /**
   * `actionCreate`'s arguments (R47), each as the caller sends it (`op=actioncreate` hands its body's `document` and its
   * query's stamps): the action's `bundle.md` (text; anything else is none), and the control plane's stamps.
   * @typedef {{ document?: unknown, viewer?: unknown, author?: unknown }} ActionCreateArgs
   */
  /** @param {ActionCreateArgs} [args] */
  actionCreate({ document = null, viewer = null, author = null } = {}) {
    const text = typeof document === "string" ? document : null;
    /** @type {FrontMap | null} */
    let fm = null;
    try { fm = text ? parseFrontmatter(text).data : null; } catch { fm = null; }
    /* a front matter is read only from a text */
    if (!text || !fm || typeof fm !== "object" || normalizeType(fm.object_type) !== "action")
      return { ok: false, reason: "NOT_AN_ACTION", detail: "op=actioncreate takes an action's bundle.md, whose object_type "
        + "is action. Nothing was written." };
    const when = stampInstant("second", this.#nowMs(null));
    const minted = this.record.allocId("ACTN", when.slice(0, 4));
    const id = minted && minted.id;
    if (!id) return { ok: false, reason: "NO_ID", detail: "no action id could be allocated. Nothing was written." };
    let withId = Actions.#setOrAddScalar(text, "id", id);
    const who = String(author ?? "").trim();
    /* R9 (K1484 row 5): an office arm stating no entity id has it filled from the office entity held for its role and
       body (the bridge), here where this module writes the bytes; written without one, and said so, when none is. */
    /** @type {{ role: string | null, body: string | null, level: string | null, entity_id: string | null,
     *            legacy: boolean } | null} the counterparty as an office, as action-grammar reads it (R9) */
    const office = counterpartyOffice(fm.counterparty);
    let addressee = null;
    if (office && !office.legacy && !office.entity_id) {
      addressee = this.#bridge(office.role, office.body, viewer ?? (who || null));
      if (addressee.entity_id) {
        const filled = Actions.#fillEntityId(withId, addressee.entity_id);
        if (filled) withId = filled;
        else addressee = { entity_id: null, filled: "unspliceable",
                           says: word("actions.says.office_entity_found") };
      }
    }
    const bytes = new TextEncoder().encode(withId);
    const r = this.promotion.promote({
      bundleId: id, base: null, snapKey: `${when.replace(/[-:]/g, "")}_${Actions.#rand(4)}`,
      author: who || null, viewer: viewer ?? (who || null),
      /* R47 (promotion R53, G74): the member who files is stamped, so promotion asks whether she is in the project the
         document names or invited to it; a machine credential is no member and is not asked. */
      actorIdentity: who || null, actorViewer: viewer ?? (who || null),
      actorMemberId: who ? this.membership.positionalMember(viewer ?? who, who) : null,
      files: [{ path: "bundle.md", text: withId, bytes: bytes.length, sha256: createSha256().update(bytes).hex() }],
      meta: { object_type: fm.object_type, title: fm.title, current_state: fm.current_state, prior_state: fm.prior_state ?? null,
              created: fm.created ?? when, last_updated: fm.last_updated ?? when, criticality: fm.criticality ?? null },
    });
    if (!r.ok) return r;
    return { ok: true, id, ...(addressee ? { addressee } : {}) };
  }

  /* R9: add `entity_id` as the last line of the top-level `counterparty:` block; null for any other shape. */
  /** @param {string} text the document @param {string} entityId the office entity's id
   *  @returns {string | null} the document with it added, or null for a block of any other shape */
  static #fillEntityId(text, entityId) {
    const lines = text.split("\n");
    if (lines[0] !== "---") return null;
    const end = lines.indexOf("---", 1);
    if (end === -1) return null;
    let ci = -1;
    /* Every line before the closing fence is held (`end` is an index of `lines`), so `?? ""` never answers. */
    for (let i = 1; i < end; i++) if (/^counterparty:\s*$/.test(lines[i] ?? "")) { ci = i; break; }
    if (ci === -1) return null;
    let last = ci;
    /** @type {string | null} */
    let indent = null;
    for (let i = ci + 1; i < end; i++) {
      const line = lines[i] ?? "";
      /* A line that matched `^\s+\S` begins with space, so its match is always there. */
      if (/^\s+\S/.test(line)) { last = i; indent ??= (line.match(/^\s+/) ?? [""])[0]; continue; }
      break;
    }
    if (last === ci || /^\s+entity_id:/m.test(lines.slice(ci + 1, last + 1).join("\n"))) return null;
    return [...lines.slice(0, last + 1), `${indent}entity_id: ${entityId}`, ...lines.slice(last + 1)].join("\n");
  }

  /* A held `bundle.md`'s `content` (record-core's `files`, its R37), as record-grammar's `parseFrontmatter` reads it: the
     text itself, or, for a value that is none, the TypeError `parseFrontmatter` throws for it, thrown here at the same
     step, before anything else is read or written. */
  /** @param {SqlValue | undefined} content the column as the row hands it @returns {string}
   *  @throws {TypeError} when it is no text, as `parseFrontmatter` would */
  static #documentText(content) {
    /** @copyof record-grammar:parseFrontmatter */
    if (typeof content !== "string") throw new TypeError("parseFrontmatter: text must be a string");
    return content;
  }

  /**
   * R9: what the bridge answers for an office addressee: the entity it found (null with none), how it was filled
   * (`bridge`, `none` or `ambiguous`; the act adds `unspliceable`) and the sentence that says so.
   * @typedef {{ entity_id: string | null, filled: string, says: string }} OfficeBridge
   */
  /** R9 (K1484 row 5; the bridge, `instance-setup` R50): the office entity held for `{role, body}`: the one entity of
   *  kind `office` holding the role as an alias with a live `post_in` line to an entity holding the body as an alias.
   *  Answers `{entity_id, filled, says}`, `filled` `bridge`, `none` or `ambiguous` (never a guess between several).
   *  @param {unknown} role the office's role, as the counterparty states it @param {unknown} body its body, likewise
   *  @param {unknown} viewer whose `post_in` lines are read (none: the admin class) @returns {OfficeBridge} */
  #bridge(role, body, viewer) {
    /** @param {string} filled @param {string} says @returns {OfficeBridge} */
    const none = (filled, says) => ({ entity_id: null, filled, says });
    if (!role || !body) return none("none", word("actions.office_found_role"));
    /** @type {string[]} */
    let offices = [];
    /** @type {Set<unknown>} the bodies' entity ids, asked of a line's `to` as lines hands it */
    let bodies = new Set();
    try {
      offices = (this.entities.entitiesByAlias({ alias: role }).entities || []).filter((e) => e.kind === "office").map((e) => e.entity_id);
      bodies = new Set((this.entities.entitiesByAlias({ alias: body }).entities || []).map((e) => e.entity_id));
    } catch { return none("none", word("actions.subject_registry_read")); }
    const lines = this.lines;
    /** @type {string[]} */
    const found = [];
    for (const o of offices) {
      let r = null;
      try { r = lines ? lines.linesOf({ entity: o, kinds: ["post_in"], direction: "from", limit: 500, viewer: viewer ?? "class:admin" }) : null; }
      catch { r = null; }
      if (r && r.ok && (r.lines || []).some((l) => !l.withdrawn && bodies.has(l.to))) found.push(o);
    }
    /* One found: `found[0]` is held, so `?? null` never answers. */
    if (found.length === 1)
      return { entity_id: found[0] ?? null, filled: "bridge", says: word("actions.says.office_entity_record") };
    return found.length
      ? none("ambiguous", word("actions.office_entities_held", { found: String(found.length) }))
      : none("none", word("actions.office_entity_held"));
  }

  /* D-149 (Bob, 2026-09-22; BIO_Case_Making_v0_1.md §2, *A RECORDS REQUEST NAMES EVERY LAW THAT GOVERNS IT*):
   * SETTING THE LIST OF LAWS THAT GOVERN AN ACTION.
   *
   * *"ALL records laws apply."* The layers follow the AGENCY ASKED — federal FOIA governs federal agencies, the
   * CPRA a California state or local agency, and a city's sunshine ordinance adds its own — so a request carries
   * a LIST, each law named by CITATION and stated at its level. This act is how the list is set, and the ONLY
   * way: `promote` refuses a creation or a revision that sets or changes it without this act
   * (GOVERNING_LAWS_REWRITTEN), so an action nobody stated a list for is undetermined IN ITS BYTES.
   *
   * A NAMED MEMBER SETS IT. The design: *set by a member's authored act; the machine may propose the list from
   * the counterparty, labelled as machine work, and never sets it*. So a machine credential is refused BY NAME
   * (MACHINE_CANNOT_SET_LAWS), the actionMove precedent. No proposal is built.
   *
   * THE WHOLE LIST, REPLACED. A member states the laws that govern the request as a set; adding one later is a
   * new statement of the set, attributed and dated anew, and the Session Log keeps what it replaced. There is
   * no act that clears it: an empty list is the undetermined state, and a member does not "set" it — nobody
   * having stated the laws is what it means.
   *
   * THE PLANE ENCODES NO LAW'S RULES. A citation is stored as the member wrote it and never parsed for a fee,
   * a clock or an appeal route, and nothing is inferred from the counterparty or the kind. */
  /**
   * @param {{ target?: unknown, laws?: unknown, viewer?: unknown, author?: unknown }} [args] each as the caller sends it:
   *   `target` the action's id (none is refused), `laws` the list (`action-records.lawEntries` reads it), `viewer` and
   *   `author` the control plane's stamps (no named member as author is refused)
   */
  actionLaws({ target, laws = null, viewer = null, author = null } = {}) {
    const who = String(author ?? "").trim();
    /* DEC-49 REGION is-machine-set-laws — D-149/C-32.18. The fence alone. */
    if (!who || isMachineIdentity(who))                 /* REC-46: one predicate */
      return { ok: false, reason: "MACHINE_CANNOT_SET_LAWS",
               detail: "which laws govern a request is a named member's authored statement (D-149). A machine "
                     + "credential may gather what the agency is and may not state the laws. Sign in as a member." };
    /* END DEC-49 REGION is-machine-set-laws */
    if (!target)
      return { ok: false, reason: "NO_TARGET", detail: "one action at a time: pass target=<action id>" };
    const id = /** @type {string} the action's id as handed in, guarded above (ARCH: own argument, case 4) */ (target);
    /* R18 (T47; N961): the list's shape is `action-records.lawEntries` (its R7), the one site of C-73.2–C-73.5. */
    const read = this.records.lawEntries(laws);
    if (!read.ok) return read;
    const entries = read.entries;

    const gate = viewerPredicate(viewer);
    const b = this.#one(
      `SELECT b.bundle_id, b.object_type, b.current_state FROM bundles b
       WHERE b.bundle_id=? AND (${gate.sql})`, target, ...gate.args);
    if (!b) return { ok: false, reason: "NO_SUCH_BUNDLE", target };
    if (normalizeType(b.object_type) !== "action")
      return { ok: false, reason: "NOT_AN_ACTION", target, object_type: b.object_type,
               detail: "governing laws belong to an action: they are the laws its request is made under." };
    const liveMd = this.#one(`SELECT content FROM files WHERE bundle_id=? AND path='bundle.md'`, target);
    if (!liveMd || liveMd.content === null)
      return { ok: false, reason: "NO_DOCUMENT", target,
               detail: "this action has no readable bundle.md, so its governing laws cannot be set" };
    const md = Actions.#documentText(liveMd.content);
    /** @type {FrontMap} */
    const fm = parseFrontmatter(md).data || {};
    /* R64: each named standard is one the author may read (`action-records.standardSeen`, its R9). */
    for (const e of entries) {
      if (!("standard" in e) || !e.standard) continue;
      const r = this.records.standardSeen(e.standard, viewer ?? who);
      if (r) return { ...r, target };
    }
    const before = governingLawsOf(fm);
    const when = stampInstant("second", this.#nowMs(null));
    let text = Actions.#replaceGoverningLaws(md, entries);
    if (!text)
      return { ok: false, reason: "UNSPLICEABLE_GOVERNING_LAWS", target,
               detail: "this action's governing_laws block is not in a shape this grammar can replace in place, "
                     + "so nothing was written." };
    text = Actions.#setOrAddScalar(text, "governing_laws_by", `"${Actions.#fmSafe(who)}"`);
    text = Actions.#setOrAddScalar(text, "governing_laws_at", `"${when}"`);
    text = Actions.#setScalar(text, "last_updated", `"${when}"`);
    text = Actions.#appendSessionLog(text,
      `### Session ${when} | Governing laws stated | ${who}\n`
      + `Trigger: op=actionlaws on ${target}\n`
      + `Changes: governing_laws set to ${entries.map(/** @param {{ readonly level?: unknown, readonly citation?: unknown }} e */
          (e) => `${e.level} ${e.citation}`).join("; ")}.\n`
      + `Replaced: ${before.state === "stated"
          ? before.laws.map(/** @param {{ readonly level?: unknown, readonly citation?: unknown }} e */
              (e) => `${e.level} ${e.citation}`).join("; ") + ` (stated by ${before.by ?? "nobody recorded"})`
          : "nothing: the list was undetermined"}\n`);

    const carried = this.#carried(id);
    const bytes = new TextEncoder().encode(text);
    const promoted = this.promotion.promote({
      bundleId: target, base: this.#baseOf(id), snapKey: `${when.replace(/[-:]/g, "")}_${Actions.#rand(4)}`,
      author: who, viewer: viewer ?? who, [LAWS_ACT]: true,
      files: [{ path: "bundle.md", text, bytes: bytes.length,
                sha256: createSha256().update(bytes).hex() }, ...carried],
      meta: { object_type: fm.object_type ?? b.object_type,
              title: fm.title, current_state: b.current_state, prior_state: fm.prior_state ?? null,
              created: fm.created, last_updated: when, criticality: fm.criticality ?? null },
    });
    if (!promoted.ok) return { ...promoted, target };
    return { ok: true, target, laws: entries, by: who, at: when,
             replaced: before.state === "stated" ? before.laws : null, weight: "single" };
  }

  /* D-149: REPLACE the top-level `governing_laws:` block (the key line and its indented rows) with `entries`,
     or open it before the closing fence when absent — `#spliceCorrespondence`'s grammar, whole-block. Returns
     null for a block it cannot read as that shape (an inline value other than `[]`), refusing rather than
     guessing: the grammar has no escapes and a wrong guess corrupts the document silently. */
  /** @param {string} text the document
   *  @param {readonly { readonly level?: unknown, readonly citation?: unknown, readonly standard?: unknown }[]} entries
   *    the laws as `action-records.lawEntries` answered them
   *  @returns {string | null} the document with the block replaced, or null for a block of any other shape */
  static #replaceGoverningLaws(text, entries) {
    const lines = text.split("\n");
    if (lines[0] !== "---") return null;
    const end = lines.indexOf("---", 1);
    if (end === -1) return null;
    const block = ["governing_laws:", ...entries.flatMap((e) => [
      `  - level: ${e.level}`,
      `    citation: "${e.citation}"`,
      ...(e.standard ? [`    standard: ${e.standard}`] : []),
    ])];
    let gi = -1;
    /* Every line before the closing fence is held (`end` is an index of `lines`), so `?? ""` never answers. */
    for (let i = 1; i < end; i++) if (/^governing_laws:/.test(lines[i] ?? "")) { gi = i; break; }
    if (gi === -1) return [...lines.slice(0, end), ...block, ...lines.slice(end)].join("\n");
    const rest = (lines[gi] ?? "").slice("governing_laws:".length).trim();
    if (rest !== "" && rest !== "[]") return null;
    let last = gi;
    if (rest === "")
      for (let i = gi + 1; i < end; i++) {
        const line = lines[i] ?? "";
        if (line.trim() === "") continue;
        if (/^\s/.test(line)) { last = i; continue; }
        break;
      }
    return [...lines.slice(0, gi), ...block, ...lines.slice(last + 1)].join("\n");
  }

  /** op=actionrisktier — REC-214 (BOB #33, 2026-09-24, "Risk-tier revision"; `BIO_Case_Making_v0_1.md` §2,
   *  `risk_tier`): A MEMBER REVISES AN ACTION'S RISK TIER, AS AN AUTHORED, APPEND-ONLY ACT.
   *
   *  The tier carries legal exposure — 3 is "do not file without counsel" — so the record must show that it was
   *  changed, by whom, when and why. A member may revise ANY tier, up or down, and the act:
   *   - writes `risk_tier` through the one front-matter path every reader derives the tier from (`riskTierState`
   *     over the document's own bytes; `#projectRow`'s `action_risk_tier` column; `op=search q=risk:`);
   *   - APPENDS one entry to `risk_tier_history[]` — the tier set, the tier replaced (`prior`), who, when and the
   *     REQUIRED reason — and never edits or drops an earlier one, so the prior tier, its author and its reason stay
   *     readable (`riskTierHistoryOf`); `promote` refuses any other writer that changes either (C-90.1);
   *   - records the revision in the Session Log as well, as every act on an action does.
   *  A machine credential is refused by C-32.19's own code. The act states 1, 2 or 3: `undetermined` is what an
   *  action reads when nobody has assessed it, and a member does not "set" it — actionLaws' rule for an empty list.
   *  A revision to the tier already held is refused: it would append a change that is not one. What a machine may
   *  PROPOSE is REC-215's, read beside this history and never written into it.
   *  @param {{ target?: unknown, tier?: unknown, reason?: unknown, viewer?: unknown, author?: unknown }} [args] each as
   *    the caller sends it: `target` the action's id (none is refused), `tier` 1, 2 or 3 (or its digit as text),
   *    `reason` the member's reason (text), `viewer` and `author` the control plane's stamps */
  actionRiskTier({ target, tier = null, reason = null, viewer = null, author = null } = {}) {
    const who = String(author ?? "").trim();
    const machine = this.#machineRiskTierRefusal({ who, nextTier: riskTierState(tier), heldTier: null,
                                                   cur: false, act: true });
    if (machine) return { ...machine, target };
    if (!target)
      return { ok: false, reason: "NO_TARGET", detail: "one action at a time: pass target=<action id>" };
    const id = /** @type {string} the action's id as handed in, guarded above (ARCH: own argument, case 4) */ (target);
    const gate = viewerPredicate(viewer);
    const b = this.#one(
      `SELECT b.bundle_id, b.object_type, b.current_state FROM bundles b
       WHERE b.bundle_id=? AND (${gate.sql})`, target, ...gate.args);
    if (!b) return { ok: false, reason: "NO_SUCH_BUNDLE", target };
    if (normalizeType(b.object_type) !== "action")
      return { ok: false, reason: "NOT_AN_ACTION", target, object_type: b.object_type,
               detail: "a risk tier belongs to an action: it is the legal exposure of filing it." };
    const liveMd = this.#one(`SELECT content FROM files WHERE bundle_id=? AND path='bundle.md'`, target);
    if (!liveMd || liveMd.content === null)
      return { ok: false, reason: "NO_DOCUMENT", target,
               detail: "this action has no readable bundle.md, so its risk tier cannot be revised" };
    const md = Actions.#documentText(liveMd.content);
    /** @type {FrontMap} */
    const fm = parseFrontmatter(md).data || {};
    /** @type {1 | 2 | 3 | "undetermined" | null} the held tier, as `riskTierState` answers (null: a value it holds none of) */
    const held = riskTierState(fm.risk_tier);
    const before = riskTierHistoryOf(fm);
    /* The query string carries every value as a string; the act's tier is a NUMBER in the bytes (a quoted "2" is
       refused by C-2.10), so the wire's "2" is read as 2 here and nowhere else. */
    const asked = typeof tier === "string" && /^[123]$/.test(tier.trim()) ? Number(tier.trim()) : tier;
    /** @type {1 | 2 | 3 | "undetermined" | null} the tier asked, as `riskTierState` answers */
    const next = riskTierState(asked);
    const why = typeof reason === "string" ? reason.trim() : "";
    const text0 = Actions.#appendRiskTierHistory(md, null);
    /* R23 (T47; N961): C-90.2 is answered by `action-records.badRiskTier` (its R8), its one site. */
    if (next !== 1 && next !== 2 && next !== 3) return this.records.badRiskTier(unstated(target), unstated(tier), "the act");
    /* DEC-49 REGION is-risk-tier-act */
    if (!why || why.length > RISK_TIER_REASON_MAX || /["\\\r\n]/.test(why))
      return { ok: false, reason: "RISK_TIER_REASON_REFUSED", target, max: RISK_TIER_REASON_MAX,
               detail: `a revision of a risk tier carries a reason of 1 to ${RISK_TIER_REASON_MAX} characters, with no `
                     + "quote, backslash or line break: the restricted frontmatter grammar has no escapes. It is kept "
                     + "beside the change for as long as the record lasts." };
    if (next === held)
      return { ok: false, reason: "RISK_TIER_UNCHANGED", target, risk_tier: held,
               detail: `this action's risk tier is already ${held}; a revision changes it, and the history was not touched.` };
    if (text0 === null || before.revisions.length >= RISK_TIER_HISTORY_MAX)
      return { ok: false, reason: "RISK_TIER_HISTORY_UNSPLICEABLE", target, revisions: before.revisions.length,
               max: RISK_TIER_HISTORY_MAX,
               detail: "this action's risk_tier_history is not a block the act can append to in place (or it holds "
                     + `${RISK_TIER_HISTORY_MAX} revisions already); the act only appends, so nothing was written.` };
    /* END DEC-49 REGION is-risk-tier-act */

    const when = stampInstant("second", this.#nowMs(null));
    /** @type {RiskTierHistoryEntry} */
    const entry = { tier: next, prior: held, by: Actions.#fmSafe(who), at: when, reason: why };
    const appended = Actions.#appendRiskTierHistory(md, entry);
    /* Whether the block can be appended to depends on the document alone, and `text0` above was not null, so neither is
       this; were it, the next step would fail reading it, as here. */
    if (appended === null) throw new TypeError("Cannot read properties of null (reading 'split')");
    let text = Actions.#setOrAddScalar(appended, "risk_tier", String(next));
    text = Actions.#setScalar(text, "last_updated", `"${when}"`);
    /* A held tier `riskTierState` reads as none (null) has no words: RISK_TIERS holds no such key. */
    const heldWords = held === null ? undefined : RISK_TIERS[held];
    text = Actions.#appendSessionLog(text,
      `### Session ${when} | Risk tier revised | ${who}\n`
      + `Trigger: op=actionrisktier on ${target}\n`
      + `Changes: risk_tier ${held} (${heldWords}) -> ${next} (${RISK_TIERS[next]}).\n`
      + `Reason: ${why}\n`);

    const carried = this.#carried(id);
    const bytes = new TextEncoder().encode(text);
    const promoted = this.promotion.promote({
      bundleId: target, base: this.#baseOf(id), snapKey: `${when.replace(/[-:]/g, "")}_${Actions.#rand(4)}`,
      author: who, viewer: viewer ?? who, [RISK_TIER_ACT]: true,
      files: [{ path: "bundle.md", text, bytes: bytes.length,
                sha256: createSha256().update(bytes).hex() }, ...carried],
      meta: { object_type: fm.object_type ?? b.object_type,
              title: fm.title, current_state: b.current_state, prior_state: fm.prior_state ?? null,
              created: fm.created, last_updated: when, criticality: fm.criticality ?? null },
    });
    if (!promoted.ok) return { ...promoted, target };
    /** @type {FrontMap} */
    const after = parseFrontmatter(text).data || {};
    return { ok: true, target, risk_tier: next, risk_tier_words: RISK_TIERS[next], prior: held,
             prior_words: heldWords ?? null, by: who, at: when, reason: why,
             risk_tier_history: riskTierHistoryOf(after), weight: "single" };
  }

  /* REC-214: APPEND one entry to the top-level `risk_tier_history:` block, or open the block before the closing
     fence when absent — `#replaceGoverningLaws`' grammar, but it only ever ADDS rows after the last one. With
     `entry` null it answers only whether the block can be appended to (the act asks before it refuses anything
     that would write). Returns null for a block it cannot read as that shape — an inline value other than `[]` —
     refusing rather than guessing: the grammar has no escapes, and a wrong guess rewrites history silently. */
  /**
   * REC-214: one revision as the act appends it: the tier set, the tier replaced (`riskTierState`'s reading of the held
   * one), who (made safe for the grammar), when and the member's reason.
   * @typedef {{ tier: 1 | 2 | 3, prior: 1 | 2 | 3 | "undetermined" | null, by: string, at: string, reason: string }} RiskTierHistoryEntry
   */
  /** @param {string} text the document @param {RiskTierHistoryEntry | null} entry the revision, or none to ask only
   *  @returns {string | null} the document with it appended, or null for a block of any other shape */
  static #appendRiskTierHistory(text, entry) {
    const lines = text.split("\n");
    if (lines[0] !== "---") return null;
    const end = lines.indexOf("---", 1);
    if (end === -1) return null;
    const rows = entry ? [
      `  - tier: ${entry.tier}`,
      `    prior: ${entry.prior}`,
      `    by: "${entry.by}"`,
      `    at: "${entry.at}"`,
      `    reason: "${entry.reason}"`,
    ] : [];
    let hi = -1;
    /* Every line before the closing fence is held (`end` is an index of `lines`), so `?? ""` never answers. */
    for (let i = 1; i < end; i++) if (/^risk_tier_history:/.test(lines[i] ?? "")) { hi = i; break; }
    if (hi === -1) return [...lines.slice(0, end), "risk_tier_history:", ...rows, ...lines.slice(end)].join("\n");
    const rest = (lines[hi] ?? "").slice("risk_tier_history:".length).trim();
    if (rest !== "" && rest !== "[]") return null;
    let last = hi;
    if (rest === "")
      for (let i = hi + 1; i < end; i++) {
        const line = lines[i] ?? "";
        if (line.trim() === "") continue;
        if (/^\s/.test(line)) { last = i; continue; }
        break;
      }
    return [...lines.slice(0, hi), "risk_tier_history:", ...lines.slice(hi + 1, last + 1), ...rows,
            ...lines.slice(last + 1)].join("\n");
  }

  /* REC-24 (g): write the `responds_to` edge onto the CAPTURED REPLY, pointing
     back at the action it answered. The edge lives on the responding document
     because that is what the relation says — this document is what came back —
     and because refs is a projection of the CITING document's own frontmatter,
     so an edge stated anywhere else would be a second place the relationship
     lives (D-21).
     Returns null when the capture is not part of a bundle in this store, which
     is a legitimate state rather than a failure: bytes may be registered against
     a bundle that has since been purged, and the ledger entry stands on its own
     hash either way. Idempotent by inspection, so re-recording does not
     duplicate an edge. */
  /**
   * REC-24 (g): what writing the `responds_to` edge answers: the reply's bundle (as record-core's `bundles` row holds
   * its id), and whether the edge was already there, or why promotion refused the write.
   * @typedef {{ bundle_id: SqlValue | undefined, already: boolean }
   *         | { bundle_id: SqlValue | undefined, refused: unknown }} RespondsToWritten
   */
  /** @param {string} captureSha the received entry's capture @param {string} actionId the action it answers
   *  @param {string} who the member recording it @returns {RespondsToWritten | null} */
  #respondsToInto(captureSha, actionId, who) {
    const reg = this.#one(`SELECT bundle_id FROM register WHERE capture_sha=?`, captureSha);
    if (!reg || !reg.bundle_id || reg.bundle_id === actionId) return null;
    const doc = this.#one(
      `SELECT b.bundle_id, b.object_type, b.current_state, f.content
         FROM bundles b JOIN files f ON f.bundle_id=b.bundle_id AND f.path='bundle.md'
        WHERE b.bundle_id=?`, reg.bundle_id);
    if (!doc || doc.content === null) return null;
    const md = Actions.#documentText(doc.content);
    /* record-core's `bundles.bundle_id` is TEXT (its R37), so `String` hands back the id itself. */
    const docId = String(doc.bundle_id);
    /** @type {FrontMap} */
    const fm = parseFrontmatter(md).data || {};
    const refs = Array.isArray(fm.references) ? fm.references : [];
    /* A list (an array) holds no `rel`, so it answers false here as it did when read by member. */
    if (refs.some((r) => r && typeof r === "object" && !Array.isArray(r) && r.rel === "responds_to" && r.target === actionId))
      return { bundle_id: doc.bundle_id, already: true };
    const when = stampInstant("second", this.#nowMs(null));
    let text = Actions.#spliceReferences(md,
      [{ rel: "responds_to", target: actionId, status: "confirmed", note: "" }]);
    if (!text) return null;
    text = Actions.#setScalar(text, "last_updated", `"${when}"`);
    text = Actions.#appendSessionLog(text,
      `### Session ${when} | Recorded as a response | ${who}\n`
      + `Trigger: op=actioncorrespond on ${actionId}\n`
      + `Changes: responds_to edge added to ${actionId}.\n`);
    const carried = this.#carried(docId);
    const bytes = new TextEncoder().encode(text);
    const p = this.promotion.promote({
      bundleId: doc.bundle_id, base: this.#baseOf(docId),
      snapKey: `${when.replace(/[-:]/g, "")}_${Actions.#rand(4)}`, author: who, viewer: who,
      files: [{ path: "bundle.md", text, bytes: bytes.length,
                sha256: createSha256().update(bytes).hex() }, ...carried],
      meta: { object_type: fm.object_type ?? doc.object_type,
              title: fm.title, current_state: fm.current_state ?? doc.current_state,
              prior_state: fm.prior_state ?? null, created: fm.created, last_updated: when,
              criticality: fm.criticality ?? null },
    });
    return p.ok ? { bundle_id: doc.bundle_id, already: false } : { bundle_id: doc.bundle_id, refused: p.reason };
  }

  /* D-148: A FEE QUOTE IS EVIDENCE — THE READ (`BIO_Case_Making_v0_1.md` §2).
   *
   * Quotes set side by side by ONE axis at a time: `counterparty=` (the action's
   * own named counterparty, matched exactly as written) or `request=` (an action,
   * optionally `answers=` one sent entry of it). One indexed lookup each, over
   * the `action_quotes` projection and gated by the viewer through the action.
   *
   * IT JUDGES NOTHING. Each row says what was quoted, by whom, when, for which
   * request, how it is held (captured bytes or a member's account), and which
   * later quotes revise it — a waiver is a revision to zero, and both rows are
   * returned. Whether two requests sought the same records, or a quote exceeds
   * what a law allows, is a member's claim in an inquiry (DEC-24), so no field
   * here compares one quote to another.
   *
   * AN EMPTY ANSWER SAYS WHICH LEVEL WAS EMPTY. By request, it names how many
   * sent and received entries the ledger holds, so "no quote" is distinguishable
   * from "no reply". By counterparty, it says an action whose counterparty is
   * stated undetermined is reachable only by its request. */
  /**
   * D-148: one quote as the read sets it beside the others: the action and the received entry it was quoted in, what was
   * quoted, by whom, how it is held (the capture, or a member's account), the sent entry it answers, the quote it
   * revises and the later quotes that revise it.
   * @typedef {{ action: string, ord: number, at: string, amount: string, value: number | null, currency: string,
   *             basis: string | null, counterparty: string | null, party: string | null, held_as: "capture" | "testimony",
   *             artifact_sha?: string, artifact_bundle_id?: string | null, account?: string | null, author: string | null,
   *             answers: { ord: number, at: string | null }, revises: number | null, revised_by: number[] }} QuoteRead
   */
  /**
   * D-148: which level an empty read was empty at, with the ledger's counts by request, and the sentence that says so.
   * @typedef {{ level: string, sent?: number, received?: number, says: string }} QuoteAbsence
   */
  /**
   * D-148: the read's answer: the axis asked, the quotes (at most `QUOTES_MAX`), and where none, which level was empty.
   * @typedef {{ ok: true, by: "request" | "counterparty", request?: string, counterparty?: string, answers?: number,
   *             quotes: QuoteRead[], count: number, truncated: boolean, max: number, absence?: QuoteAbsence,
   *             says: string }} QuotesAnswer
   */
  /** The entry a quote was received in, as this module's `correspondence` row holds it (none: no member).
   *  @typedef {{ artifact_sha?: string | null, artifact_bundle_id?: string | null, account?: string | null,
   *              author?: string | null, party?: string | null }} QuoteEntryRow */
  /** The sent entry a quote answers, as this module's `correspondence` row holds it (none: no member).
   *  @typedef {{ at?: string | null, artifact_sha?: string | null, account?: string | null }} QuoteSentRow */
  /**
   * @param {{ counterparty?: unknown, request?: unknown, answers?: unknown, viewer?: unknown }} [args] each as the
   *   caller sends it, read as text: one of `counterparty` (the name as written) or `request` (an action's id), `answers`
   *   (a sent entry's place, a whole number) with `request`, and `viewer`, the control plane's stamp
   * @returns {QuotesAnswer | ActionRefusal}
   */
  actionQuotes({ counterparty = null, request = null, answers = null, viewer = null } = {}) {
    const cp = String(counterparty ?? "").trim();
    const req = String(request ?? "").trim();
    const ans = String(answers ?? "").trim();
    /** @param {"QUOTE_READ_UNASKED" | "QUOTE_ANSWERS_NOT_AN_ORD"} code @param {string} detail
     *  @param {ActionRefusalExtra} [extra] @returns {ActionRefusal} */
    const refusal = (code, detail, extra) => {
      const row = QUOTE_CHECKS[code];
      return { ok: false, reason: code, code, check: row.check, translation: row.translation,
               detail, ...(extra || {}) };
    };
    /* DEC-49 REGION is-quote-read-axis — D-148/C-72.7-8. One axis at a time: a read
       answering from both would be neither question the caller asked; and answers=
       names a position in a ledger, so it is a whole number or it names nothing. */
    if ((!cp && !req) || (cp && req))
      return refusal("QUOTE_READ_UNASKED",
        "quotes are read by counterparty= or by request= (optionally with answers=), one at a time",
        { axes: ["counterparty", "request"] });
    if (ans && !/^\d+$/.test(ans))
      return refusal("QUOTE_ANSWERS_NOT_AN_ORD",
        "answers= is the position of a sent entry in the action's correspondence, a whole number",
        { answers: ans.slice(0, 20) });
    /* END DEC-49 REGION is-quote-read-axis */
    const gate = viewerPredicate(viewer);
    const max = QUOTES_MAX;
    /** @type {ActionQuoteRow[]} */
    let rows;
    /** @type {QuoteAbsence | null} */
    let absence = null;
    if (req) {
      const b = this.#one(
        `SELECT b.bundle_id, b.object_type FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`,
        req, ...gate.args);
      if (!b) return { ok: false, reason: "NO_SUCH_BUNDLE", target: req };
      if (normalizeType(b.object_type) !== "action")
        return { ok: false, reason: "NOT_AN_ACTION", target: req, object_type: b.object_type };
      rows = /** @type {ActionQuoteRow[]} this module's own `action_quotes` rows */ (this.#rows(
        `SELECT q.* FROM action_quotes q WHERE q.bundle_id=?${ans ? " AND q.answers_ord=?" : ""}
          ORDER BY q.ord LIMIT ?`, req, ...(ans ? [Number(ans)] : []), max + 1));
      if (!rows.length) {
        /** @param {string} d a direction @returns {number} the entries of the ledger in it */
        const n = (d) => /** @type {{ n: number }} the one row `COUNT(*)` over this module's own table answers */ (
          this.#one(`SELECT COUNT(*) AS n FROM correspondence WHERE bundle_id=? AND direction=?`, req, d)).n;
        const sent = n("sent"), received = n("received");
        absence = { level: sent === 0 ? "no_request" : received === 0 ? "no_reply" : "no_quote",
                    sent, received,
                    says: sent === 0 ? word("actions.says.action_ledger_records")
                      : received === 0 ? word("actions.says.action_ledger_records_reply")
                      : word("actions.says.action_ledger_records_replies") };
      }
    } else {
      rows = /** @type {ActionQuoteRow[]} this module's own `action_quotes` rows */ (this.#rows(
        `SELECT q.* FROM action_quotes q JOIN bundles b ON b.bundle_id=q.bundle_id
          WHERE q.counterparty=? AND (${gate.sql}) ORDER BY q.bundle_id, q.ord LIMIT ?`,
        cp, ...gate.args, max + 1));
      if (!rows.length)
        absence = { level: "no_quote_by_name",
                    says: word("actions.says.action_read_names") };
    }
    const truncated = rows.length > max;
    const quotes = rows.slice(0, max).map(/** @param {ActionQuoteRow} q @returns {QuoteRead} */ (q) => {
      const entry = /** @type {QuoteEntryRow} this module's own `correspondence` row, or none */ (this.#one(
        `SELECT artifact_sha, artifact_bundle_id, account, author, party FROM correspondence
          WHERE bundle_id=? AND ord=?`, q.bundle_id, q.ord) || {});
      const sent = /** @type {QuoteSentRow} this module's own `correspondence` row, or none */ (this.#one(
        `SELECT at, artifact_sha, account FROM correspondence WHERE bundle_id=? AND ord=?`,
        q.bundle_id, q.answers_ord) || {});
      return {
        action: q.bundle_id, ord: q.ord, at: q.at,
        amount: q.amount, value: q.value, currency: q.currency, basis: q.basis,
        counterparty: q.counterparty, party: entry.party ?? null,
        held_as: entry.artifact_sha ? "capture" : "testimony",
        ...(entry.artifact_sha ? { artifact_sha: entry.artifact_sha, artifact_bundle_id: entry.artifact_bundle_id ?? null }
                               : { account: entry.account ?? null }),
        author: entry.author ?? null,
        answers: { ord: q.answers_ord, at: sent.at ?? null },
        revises: q.revises_ord,
        revised_by: /** @type {{ ord: number }[]} this module's own `action_quotes` rows */ (this.#rows(
          `SELECT ord FROM action_quotes WHERE bundle_id=? AND revises_ord=? ORDER BY ord`, q.bundle_id, q.ord))
          .map((r) => r.ord),
      };
    });
    return { ok: true, by: req ? "request" : "counterparty", ...(req ? { request: req } : { counterparty: cp }),
             ...(ans ? { answers: Number(ans) } : {}),
             quotes, count: quotes.length, truncated, max,
             ...(absence ? { absence } : {}),
             says: localize("actions.index.the_record_asserts_only_what", "the record asserts only what was quoted, by whom, when, and for which request. It sets quotes side by side and judges none of them (DEC-24).") };
  }

  /* REC-24 (d): APPEND one entry to the `correspondence` block, touching nothing
     else — #spliceBasis line for line, and a twin rather than a generalisation
     for the reason stated there: the ELEMENT shapes differ, and a parameterised
     splicer would hide that behind an option in a grammar with no serializer.
     A KEY IS RENDERED ONLY IF THE ENTRY CARRIES IT, so an entry held as
     testimony carries no artifact_sha at all rather than an empty one — the
     capture-or-testify choice is visible in the bytes and not only in a table.
     Values are emitted quoted where they are prose (account, medium, party) and
     bare where they are tokens, matching what the restricted grammar's parser
     reads back. */
  /**
   * REC-24 (d): an entry as `actionCorrespond` hands it to the splice: its flat keys (K2849), each the act's own value,
   * read by name, the passage's extent fields by `minutes_extent_<field>`.
   * @typedef {{ readonly [key: string]: unknown }} CorrespondenceEntryWrite
   */
  /** @param {string} text the document @param {CorrespondenceEntryWrite} e the entry
   *  @returns {string | null} the document with it appended, or null for a block of any other shape */
  static #spliceCorrespondence(text, e) {
    const lines = text.split("\n");
    if (lines[0] !== "---") return null;
    const end = lines.indexOf("---", 1);
    if (end === -1) return null;
    const block = [
      `  - direction: ${e.direction}`,
      `    at: ${e.at}`,
      ...(e.medium ? [`    medium: "${e.medium}"`] : []),
      ...(e.party ? [`    party: "${e.party}"`] : []),
      ...(e.artifact_sha ? [`    artifact_sha: ${e.artifact_sha}`] : []),
      ...(e.account ? [`    account: "${e.account}"`] : []),
      /* D-148: a quote's keys, each only if carried. The amount is QUOTED so the
         parser keeps the text as the body wrote it (`1083.00` stays `1083.00`);
         the two ords are bare tokens. */
      ...(e.quote_amount !== undefined ? [`    quote_amount: "${e.quote_amount}"`] : []),
      ...(e.quote_currency !== undefined ? [`    quote_currency: "${e.quote_currency}"`] : []),
      ...(e.quote_basis !== undefined ? [`    quote_basis: "${e.quote_basis}"`] : []),
      ...(e.quote_answers !== undefined ? [`    quote_answers: ${e.quote_answers}`] : []),
      ...(e.quote_revises !== undefined ? [`    quote_revises: ${e.quote_revises}`] : []),
      /* D-147: the lifecycle keys, each only if carried. Stage, follows and
         outcome are bare tokens (judged tokens before this splice); the date and
         the two prose values are quoted so the parser keeps them as written. */
      ...(e.stage !== undefined ? [`    stage: ${e.stage}`] : []),
      ...(e.follows !== undefined ? [`    follows: ${e.follows}`] : []),
      ...(e.outcome !== undefined ? [`    outcome: ${e.outcome}`] : []),
      ...(e.exemptions !== undefined ? [`    exemptions: "${e.exemptions}"`] : []),
      ...(e.due_by !== undefined ? [`    due_by: "${e.due_by}"`] : []),
      ...(e.due_cite !== undefined ? [`    due_cite: "${e.due_cite}"`] : []),
      /* R81, R83, R94 (T45): the entry's T45 fields, flat (J2's reading): tokens bare, text quoted. */
      ...(e.speaker !== undefined ? [`    speaker: ${e.speaker}`] : []),
      ...(e.office_words !== undefined ? [`    office_words: "${e.office_words}"`] : []),
      ...(e.office_status !== undefined ? [`    office_status: ${e.office_status}`] : []),
      ...(e.found_elsewhere !== undefined ? [`    found_elsewhere: ${e.found_elsewhere}`] : []),
      ...(e.found_elsewhere_note !== undefined ? [`    found_elsewhere_note: "${e.found_elsewhere_note}"`] : []),
      /* R108 (T51): the minutes' account flat (K2849): text quoted, the date, capture and numbers bare, a rectangle inline. */
      ...(e.minutes_meeting !== undefined ? [`    minutes_meeting: "${e.minutes_meeting}"`] : []),
      ...(e.minutes_date !== undefined ? [`    minutes_date: ${e.minutes_date}`] : []),
      ...(e.minutes_capture !== undefined ? [`    minutes_capture: ${e.minutes_capture}`] : []),
      ...(e.minutes_content_id !== undefined ? [`    minutes_content_id: ${e.minutes_content_id}`] : []),
      ...(e.minutes_extent_kind !== undefined ? [`    minutes_extent_kind: ${e.minutes_extent_kind}`] : []),
      ...[...MINUTES_EXTENT_FIELDS, "rect"].filter((f) => e[`minutes_extent_${f}`] !== undefined).map((f) => {
        const v = e[`minutes_extent_${f}`];
        return `    minutes_extent_${f}: ${Array.isArray(v) ? `[${v.join(", ")}]` : typeof v === "number" ? String(v) : `"${v}"`}`;
      }),
      ...(e.pressure_kind !== undefined ? [`    pressure_kind: ${e.pressure_kind}`] : []),
      ...(e.pressure_note !== undefined ? [`    pressure_note: "${e.pressure_note}"`] : []),
      `    author: ${e.author}`,
      `    recorded_at: "${e.recorded_at}"`,
    ];
    let ci = -1;
    /* Every line before the closing fence is held (`end` is an index of `lines`), so `?? ""` never answers. */
    for (let i = 1; i < end; i++) if (/^correspondence:/.test(lines[i] ?? "")) { ci = i; break; }
    if (ci === -1)
      return [...lines.slice(0, end), "correspondence:", ...block, ...lines.slice(end)].join("\n");
    const rest = (lines[ci] ?? "").slice("correspondence:".length).trim();
    if (rest === "[]")
      return [...lines.slice(0, ci), "correspondence:", ...block, ...lines.slice(ci + 1)].join("\n");
    if (rest !== "") return null;
    let last = ci;
    for (let i = ci + 1; i < end; i++) {
      const line = lines[i] ?? "";
      if (line.trim() === "") continue;
      if (/^\s/.test(line)) { last = i; continue; }
      break;
    }
    return [...lines.slice(0, last + 1), ...block, ...lines.slice(last + 1)].join("\n");
  }
  /* ================================================================ the read (R25, R26, R29, R30) */

  /** A ledger entry as R25 reads it from this module's own `correspondence` table (its row but the bundle's id).
   *  @typedef {{ ord: number, direction: string, at: string, medium: string | null, party: string | null,
   *              artifact_bundle_id: string | null, artifact_sha: string | null, account: string | null,
   *              author: string | null, recorded_at: string | null }} LedgerRow */
  /** A leg of the basis as R25 reads it from this module's own `action_basis` table (its row but the bundle's id).
   *  @typedef {{ ord: number, target_id: string, target_type: string, kind: string, note: string | null,
   *              at: string | null, extent_capture: string | null }} BasisLegRow */

  /** R25, REC-24 (f)/(g): everything about ONE action that is DERIVED rather than stored — the clock's verdict at a
   *  named instant, the action's own outcome (DEC-14), the ledger, the legs, and what responded. `row` is the
   *  projection row retrieval answers (`bundle_id`, `fm_json`, `action_*` columns); the cached flag is reported beside
   *  the derivation, never in place of it (R35).
   *  @param {Row | null | undefined} row the projection row as handed in (`actionRead` hands `{ bundle_id }` alone);
   *    none has no `bundle_id` to read, and the read then throws the TypeError reading it throws
   *  @param {unknown} [nowMs] the as-of, as `#nowMs` reads it (none: the instance clock)
   *  @param {unknown} [viewer] whose read it is
   *  @throws {TypeError} when `row` is null or undefined */
  derived(row, nowMs = null, viewer = null) {
    /** @type {FrontMap} */
    let fm = {};
    try {
      fm = row && row.fm_json
        ? /** @type {FrontMap} the projection's front matter as handed in, read by member (ARCH: own argument, case 4) */ (
          JSON.parse(String(row.fm_json)) || {})
        : {};
    } catch { fm = {}; }
    if ((!fm || !Object.keys(fm).length) && row && row.bundle_id)
      fm = this.#heldFm(/** @type {string} the action's id as handed in (ARCH: own argument, case 4) */ (row.bundle_id)) || {};
    const now = this.#nowMs(nowMs);
    /* R25, R100: the clock and the lifecycle day are read in the action's zone. */
    const view = this.governingView();
    /* R111: each row also carries, from the entry as the record holds it (the table keeps none of these), its stage,
       outcome, exemptions, due date and citation and quote, each null when the entry states none. */
    const held = Array.isArray(fm.correspondence) ? fm.correspondence : [];
    /* With no row there is no `bundle_id` to read: the read throws here, where reading it threw. */
    if (row === null || row === undefined) throw new TypeError(`Cannot read properties of ${row} (reading 'bundle_id')`);
    const id = /** @type {string} the action's id as handed in (ARCH: own argument, case 4) */ (row.bundle_id);
    const ledger = /** @type {LedgerRow[]} this module's own `correspondence` rows */ (this.#rows(
      `SELECT ord, direction, at, medium, party, artifact_bundle_id, artifact_sha, account, author, recorded_at
         FROM correspondence WHERE bundle_id=? ORDER BY ord`, id)).map((r) => {
      const h = held[r.ord];
      /** @type {FrontMap} */
      const e = h && typeof h === "object" && !Array.isArray(h) ? h : {};
      /** @param {string} k @returns {string | null} */
      const of = (k) => (e[k] === undefined || e[k] === null || String(e[k]).trim() === "" ? null : String(e[k]).trim());
      return { ...r, stage: of("stage"), outcome: of("outcome"), exemptions: of("exemptions"),
               due_by: of("due_by"), due_cite: of("due_cite"), quote_amount: of("quote_amount"),
               quote_currency: of("quote_currency"), quote_basis: of("quote_basis") };
    });
    const legs = /** @type {BasisLegRow[]} this module's own `action_basis` rows */ (this.#rows(
      `SELECT ord, target_id, target_type, kind, note, at, extent_capture FROM action_basis WHERE bundle_id=? ORDER BY ord`,
      id)).map((l) => ({ ...l, extent_capture: l.extent_capture ?? null,
        ...(l.target_type === "information" && !l.extent_capture ? { version: "undetermined" } : {}) }));
    /** @type {1 | 2 | 3 | "undetermined" | null} the tier, as `riskTierState` answers (null: a value it holds none of) */
    const tier = riskTierState(fm.risk_tier);
    /** @type {FrontMap} */
    const cp = fm.counterparty && typeof fm.counterparty === "object" && !Array.isArray(fm.counterparty) ? fm.counterparty : {};
    return {
      kind: typeof fm.action_kind === "string" ? fm.action_kind : (row.action_kind ?? null),
      /* D-182: read from the stored DOCUMENT, never defaulted; the words travel with the value. A tier `riskTierState`
         reads as none (null) has no words: RISK_TIERS holds no such key. */
      risk_tier: tier, risk_tier_words: (tier === null ? undefined : RISK_TIERS[tier]) ?? null,
      risk_tier_history: riskTierHistoryOf(fm),
      counterparty_state: typeof cp.state === "string" ? cp.state : (row.action_counterparty_state ?? null),
      resolution: typeof fm.resolution === "string" ? fm.resolution : (row.action_resolution ?? null),
      clock_next: actionClockNext(fm),
      clock_overdue: actionOverdue(fm, now, view),
      clock_overdue_cached: row.action_clock_overdue === null || row.action_clock_overdue === undefined
        ? null : !!row.action_clock_overdue,
      as_of: new Date(now).toISOString(),
      basis: legs,
      correspondence: ledger,
      governing_laws: governingLawsOf(fm),
      /* R25 (T47; N961): the proposals stored apart are `action-records`' (its R1–R3), read through it. */
      governing_laws_proposals: this.records.lawProposalsFor(id),
      /* R105 (T50; N933; `action-records` R17): the action's own stake, apart from its project's: `{stake, set_by, set_at,
         history}`, `stake: null` when it states none, `"undetermined"` when unreadable. */
      own_stake: this.records.stakeOf(id),
      risk_tier_proposals: this.records.riskProposalsFor(id),
      /* R70, R73: what a records request seeks, as a member stated it, and the proposals of it stored apart. */
      seeks: seeksOf(fm),
      seeks_proposals: this.records.seeksProposalsFor(id),
      records_law: fm.action_kind === "records_request" ? recordsLawOf(fm, this.#lawAuthor(id, fm)) : null,
      lifecycle: requestLifecycleOf(fm, localToday(now, actionZone(fm, view)) ?? ""),
      /* R26, DEC-14: the ACTION'S OWN OUTCOME, never the breach's consequence (which `consequences` holds). */
      own_outcome: consequenceState(fm),
      responses: this.#rows(`SELECT bundle_id FROM refs WHERE target_id=? AND kind='responds_to' ORDER BY bundle_id`,
        id).map((r) => r.bundle_id),
      /* R45: the group's contact, a member id; it grants nothing. */
      contact: typeof fm.contact === "string" && fm.contact.trim() ? fm.contact.trim() : null,
      /* R46: the plan and option the action was started from, as created. */
      plan: typeof fm.plan === "string" ? fm.plan : null,
      option: fm.option === undefined || fm.option === null ? null : fm.option,
      /* R8: the premise override, with who stated it and when. */
      premise_override: this.#overrideRead(id, fm),
      /* T33-73: the action's date (R9, R64, R65), the office addressee's entity and holder on it (R9), each law's held
         standard with its in-force state on it (R64), and the proceeding with its status on it (R65). */
      ...this.#t33Read(fm, viewer),
      ...this.#t45Read(id, fm, viewer, ledger),
    };
  }

  /* R25 (T45): what T45 adds to the read: the gate's ground and its disclosures (R74–R76, R8 (d)), the addressing
     (R9's press holder and venue delivery point, R77–R79), receipt, reply owed and responses (R80–R83, R85, R86, R94),
     the scope and promises (R87, R88), and recognition's basis (R93). Each derived on read, never written. */
  /** R9 (T45): the venue's delivery point as the read answers it: the venue fact's value and citation (null when it
   *  states none) and the sentence saying it is where the action is delivered, never the addressee.
   *  @typedef {{ value: string, citation: string | null, says: string }} DeliveryPoint */
  /** R93: what a recognition rests on, as the read answers it: `compliant`, `success`, or `promise_only` with its
   *  sentence's key and words (R99).
   *  @typedef {{ basis: "compliant" } | { basis: "success" }
   *            | { basis: "promise_only", key: ActionsWordKey, says: string }} RecognitionBasis */
  /** The two members the read answers only where they apply: `delivery_point` beside an office addressee whose kind's
   *  venue states one (R9), `recognition_basis` for a kind the view marks `shape: recognition` (R93); absent otherwise.
   *  @typedef {{ delivery_point?: DeliveryPoint, recognition_basis?: RecognitionBasis }} T45Stated */
  #t45Read(id, fm, viewer, ledger) {
    const dets = this.#legDeterminations(fm, viewer);
    const live = dets.filter(({ d }) => d.live !== false && !d.superseded_by);
    const cp = fm.counterparty && typeof fm.counterparty === "object" && !Array.isArray(fm.counterparty) ? fm.counterparty : null;
    const kindEntry = this.#kindEntry(fm.action_kind);
    const stages = fm.action_kind === "records_request" ? this.#lawStages(fm.law) : null;
    const history = (field) => this.#rows(`SELECT seq, value, reason, by, at FROM action_field_history WHERE bundle_id=? AND field=?
      ORDER BY seq`, id, field).map((r) => { let v = null; try { v = JSON.parse(r.value); } catch { v = null; }
        return { seq: r.seq, value: v, ...(r.reason !== null ? { reason: r.reason } : {}), by: r.by, at: r.at }; });
    const owed = fm.reply_owed === false ? false : true;
    const block = {
      /* R8 (d): the live noncompliant determinations a breach action rests on, beside any override. */
      breach_rests_on: live.filter(({ d }) => !d.void && Actions.#noncompliant(d)).map(({ id: x }) => x),
      disclosures: this.#disclosures(fm, live, id),
      /* The filter keeps the void ones; `v` is that `void` read once, so the reader sees it held (conformance states it
         as one that may be missing). */
      basis_void: dets.filter(({ d }) => d.void).map(({ id: x, d }) => { const v = d.void; return { determination: x,
        causes: v && Array.isArray(v.causes) ? v.causes : [] }; }),
      press_holder: cp && cp.kind === "press" && typeof cp.holder === "string" && cp.holder.trim() ? { name: cp.holder.trim() } : null,
      copied: Array.isArray(fm.copied) ? fm.copied : [],
      partners: Array.isArray(fm.partners) ? fm.partners : [],
      press_terms: fm.press_terms && typeof fm.press_terms === "object" ? fm.press_terms : null,
      press_terms_history: history("press_terms"),
      reply_owed: { owed, ...(owed ? {} : { ...T45_SENTENCES.reply_not_owed, reason: replyOwedReason(fm) }),
                    history: history("reply_owed") },
      /* R25 (T47; N961): the receipts, scope and promises are `action-records`' (its R4–R6), read through it. */
      receipts: this.records.receiptsOf(id),
      entries: (Array.isArray(fm.correspondence) ? fm.correspondence : []).map((e, ord) => {
        const p = Actions.entryFields(e) || {};
        return { ord, ...(p.speaker !== undefined ? { speaker: p.speaker } : {}),
                 ...(p.office_status ? { office_status: p.office_status } : {}),
                 ...(p.found_elsewhere ? { found_elsewhere: p.found_elsewhere } : {}),
                 ...(p.pressure ? { pressure: p.pressure } : {}),
                 ...(p.minutes ? { minutes: p.minutes } : {}),
                 ...(fm.action_kind === "records_request" && typeof p.stage === "string"
                   ? { stage_in_law: stageInLaw(p.stage, stages) } : {}) };
      }).filter((x) => Object.keys(x).length > 1),
      follows_action: fm.follows_action && typeof fm.follows_action === "object" ? fm.follows_action : null,
      followed_by: this.#followedBy(id, viewer),
      /* action-records R5 (was R87; K2850): the latest scope statement, false with none, and its statements. */
      confidential: this.records.confidential(id),
      scope: this.records.scopeOf(id),
      promises: this.records.promisesOf(id),
    };
    /** @type {typeof block & T45Stated} the block, and the two members stated on it below where they apply */
    const out = block;
    /* R9 (T45): the venue's delivery point beside an office addressee, where the profile's venue for the kind states one. */
    const facts = kindEntry && kindEntry.venue && Array.isArray(kindEntry.venue.facts) ? kindEntry.venue.facts : [];
    const dp = facts.find((f) => f && f.fact === "delivery_point");
    if (dp && counterpartyOffice(cp))
      out.delivery_point = { value: dp.value, citation: dp.citation ?? null,
                             says: word("actions.says.delivered_venue_states") };
    /* R93: a kind the view marks `shape: recognition`: what the recognition rests on. Nothing is refused for it. */
    if (kindEntry && kindEntry.shape === "recognition") {
      const compliant = live.some(({ d }) => !d.void && (Array.isArray(d.outcomes) ? d.outcomes : []).some((o) => o && o.outcome === "compliant"));
      const success = !compliant && (Array.isArray(fm.action_basis) ? fm.action_basis : [])
        .some((l) => l && l.kind === "rests_on" && typeof l.target === "string" && this.#successRecord(l.target, viewer));
      out.recognition_basis = compliant ? { basis: "compliant" } : success ? { basis: "success" }
        : { basis: "promise_only", ...T45_SENTENCES.recognition_promise_only };
    }
    void ledger;
    return out;
  }

  /* R75 (T45; N828, N883; v0.2 rule 3): one disclosure per distinct held check and per distinct accepted source edition
     among the live determinations' findings (conformance R9's `basis`, read as the viewer reads each determination,
     J1 8), and the override's; published findings carry none. `live` is `#legDeterminations`' answer: each `d` is
     conformance's `determinationRead` answer, read by member (it waits on conformance's stated kinds). */
  /** @param {FrontMap} fm the action's front matter @param {unknown} id the action's id, bound as `#overrideRead` binds it */
  #disclosures(fm, live, id) {
    const out = [];
    /** @type {Set<string>} */
    const seen = new Set();
    for (const { d } of live)
      for (const f of Array.isArray(d.findings) ? d.findings : []) {
        const b = f && f.basis && typeof f.basis === "object" ? f.basis : null;
        if (!b) continue;
        if (b.kind === "checked_held") {
          const k = `c\u0000${b.check ?? ""}\u0000${b.checked_at ?? ""}`;
          if (!seen.has(k)) { seen.add(k); out.push({ kind: "checked_held", checked_at: b.checked_at ?? null }); }
        } else if (b.kind === "accepted") {
          const k = `a\u0000${b.group ?? ""}\u0000${b.case ?? ""}\u0000${b.edition ?? ""}`;
          if (!seen.has(k)) {
            seen.add(k);
            out.push({ kind: "accepted", group: b.group ?? null, edition_date: b.edition_date ?? null,
                       accepted_at: b.accepted_at ?? null, identity: b.identity ?? null, stake: b.stake ?? "undetermined",
                       /* R105 (T50; N933; `conformance` R41): the source's matter stake as the finding's basis answers it. */
                       matter_stake: b.matter_stake ?? null });
          }
        }
      }
    const o = this.#overrideRead(id, fm);
    if (o) out.push({ kind: "override", ground: o.ground, reason: o.reason, by: o.by, at: o.at });
    return out;
  }

  /* R86 (T45): the actions the viewer may see that state they follow `id`. */
  /** An action's id and its held `bundle.md` text, as this module's own query over record-core's `bundles` and `files`
   *  answers them (its read contract, R37: both TEXT; a NULL content is never selected).
   *  @typedef {{ bundle_id: string, content: string }} ActionDocRow */
  /** @param {unknown} id the action's id @param {unknown} viewer
   *  @returns {{ action: string, ord?: FrontValue }[]} each following action, with the entry it states it follows */
  #followedBy(id, viewer) {
    if (viewer === null || viewer === undefined || viewer === "") return [];
    const gate = viewerPredicate(viewer);
    /** @type {{ action: string, ord?: FrontValue }[]} */
    const out = [];
    /* The rows this module's own query answers, decoded as `ActionDocRow` (R37). */
    const rows = /** @type {ActionDocRow[]} */ (this.#rows(`SELECT b.bundle_id, f.content FROM bundles b JOIN files f ON f.bundle_id = b.bundle_id
        AND f.path = 'bundle.md' WHERE b.object_type = 'action' AND (${gate.sql}) AND f.content LIKE '%follows_action%'
        ORDER BY b.bundle_id`, ...gate.args));
    for (const r of rows) {
      /** @type {FrontMap | null} */
      let fm = null;
      try { fm = parseFrontmatter(r.content).data; } catch { fm = null; }
      const f = fm && fm.follows_action;
      if (f && typeof f === "object" && Actions.#memberOf(f, "action") === id) {
        const ord = Actions.#memberOf(f, "ord");
        out.push({ action: r.bundle_id, ...(ord !== undefined ? { ord } : {}) });
      }
    }
    return out;
  }
  /** A member of a front-matter value that is an object, read by name as `v[k]` reads it: a map's entry, and none of a
   *  list (no name this module reads so is a list's own). @param {FrontMap | FrontList} v @param {string} k
   *  @returns {FrontValue | undefined} */
  static #memberOf(v, k) { return Array.isArray(v) ? undefined : v[k]; }

  /** R9, R64, R65: "the action's date": the first `sent` entry's day, else the day it was created; null when neither
   *  is a calendar day. Answered with its basis.
   *  @param {FrontMap | null | undefined} fm the action's front matter
   *  @returns {{ date: string | null, basis: string }} the day (`YYYY-MM-DD`) and the sentence saying what it is */
  static actionDate(fm) {
    const ledger = fm && fm.correspondence;
    const sent = (Array.isArray(ledger) ? ledger : [])
      .find((e) => e && typeof e === "object" && !Array.isArray(e) && e.direction === "sent"
        && isCalendarDate(String(e.at ?? "").slice(0, 10)));
    /* `sent` is an entry found above, so where it is held it is a map. */
    if (sent && typeof sent === "object" && !Array.isArray(sent))
      return { date: String(sent.at).slice(0, 10), basis: word("actions.why.first_sent_correspondence") };
    const created = fm && fm.created;
    const c = typeof created === "string" ? created.slice(0, 10) : "";
    return isCalendarDate(c) ? { date: c, basis: word("actions.why.day_action_created") }
      : { date: null, basis: word("actions.why.action_states_date") };
  }

  /** @param {FrontMap} fm the action's front matter @param {unknown} viewer */
  #t33Read(fm, viewer) {
    const asOf = Actions.actionDate(fm);
    const date = asOf.date;
    /* R9: an office addressee, its entity (stated, or the bridge's at read), and who held it on the action's date. */
    const office = counterpartyOffice(fm.counterparty);
    let addressee = null;
    if (office) {
      const stated = office.entity_id ? { entity_id: office.entity_id, filled: "stated" }
        : office.legacy ? { entity_id: null, filled: "none", says: word("actions.says.earlier_addressee_named") }
        : this.#bridge(office.role, office.body, viewer);
      let holder;      if (!stated.entity_id) holder = { holder: null, undetermined: true, why: { key: "actions.office_entity_held_addressee", vars: {} } };
      else if (!date) holder = { holder: null, undetermined: true, why: { key: "actions.why.action_states_date", vars: {} } };
      else {
        let h = null;
        try { h = this.lines ? this.lines.holderAt({ office: stated.entity_id, at: date, viewer }) : null; } catch { h = null; }        holder = !h ? { holder: null, undetermined: true, why: { key: "actions.dated_lines_read", vars: {} } }
          : h.ok === false ? { holder: null, undetermined: true, why: { key: "actions.dated_lines_read", vars: {} },
                               refused: "reason" in h ? h.reason : undefined }
          : h.holder ? { holder: h.holder, line: h.line ? h.line.line_id : null, capacity: h.capacity ?? null }
          : { holder: null, undetermined: true, why: h.why, ...(h.lines ? { lines: h.lines } : {}) };
      }
      addressee = { role: office.role, body: office.body, ...stated,
                    holder_on_date: { ...holder, on: date,
                      says: word("actions.says.held_office_action") } };
    }
    /* R64: each law naming a held standard, with that standard's in-force state on the action's date. */
    const named = [];
    for (const l of Array.isArray(fm.governing_laws) ? fm.governing_laws : [])
      if (l && typeof l === "object" && !Array.isArray(l) && typeof l.standard === "string" && l.standard.trim())
        named.push({ law: "governing", level: l.level ?? null, citation: l.citation ?? null, standard: l.standard.trim() });
    if (typeof fm.law_standard === "string" && fm.law_standard.trim())
      named.push({ law: "records", citation: typeof fm.law === "string" ? fm.law : null, standard: fm.law_standard.trim() });
    const law_standards = named.map((n) => {
      if (this.records.standardSeen(n.standard, viewer))
        return { ...n, in_force: null, says: word("actions.says.standard_read_answers") };
      /** @type {StandardsRefused | InForceAtAnswer | null} */
      let f = null;
      /* No standards on this host answers null, as the read of a null one always did (its throw caught). */
      try {
        if (date) { const standards = this.standards; f = standards ? standards.inForceAt({ standard: n.standard, date, viewer }) : null; }
        else f = null;
      } catch { f = null; }
      /* Each member read where the answer holds it, as a read of it by name always was (none: undefined). */
      return { ...n, in_force: f ? { state: (typeof f === "object" && "state" in f ? f.state : undefined) ?? "undetermined",
                                     why: (typeof f === "object" && "why" in f ? f.why : undefined) ?? null, on: date }
                                 : { state: "undetermined", why: date ? word("actions.why.standard_period_read") : asOf.basis, on: date } };
    });
    /* R65: the proceeding, with its status on the action's date. */
    let proceeding = null;
    if (typeof fm.proceeding === "string" && fm.proceeding.trim()) {
      const pid = fm.proceeding.trim();
      let st = null;
      try { st = date && this.events ? this.events.proceedingStatusAt({ proceeding: pid, at: date, viewer }) : null; } catch { st = null; }
      proceeding = { entity_id: pid, on: date,
                     status: !st ? { stage: "undetermined", why: date ? word("actions.why.events_read") : asOf.basis }
                       : st.ok === false ? { stage: "undetermined",
                                             why: ("detail" in st ? st.detail : undefined) || ("reason" in st ? st.reason : undefined) }
                       : { stage: typeof st === "object" && "stage" in st ? st.stage : undefined,
                           ...(typeof st === "object" && "why" in st && st.why ? { why: st.why } : {}),
                           ...(typeof st === "object" && "label" in st && st.label ? { label: st.label } : {}) } };
    }
    return { as_of_date: asOf, addressee, law_standards, proceeding };
  }

  /** R71 (H30 (1); intent R33; K2505): registered with `intent.registerNoneExistsReader`: the `records_request` actions
   *  the viewer may see whose `seeks` (action-grammar's `seeksOf`) names that progression, entity and stage and whose
   *  correspondence holds a `received` entry with outcome `none_exists`, each `{action, ord, at}` (the entry's position
   *  and date), oldest first, at most 50. No viewer sees none. Writes nothing and never throws; a read that fails
   *  answers `[]`, so no stage is met this way.
   *  @param {{ progression?: unknown, entity?: unknown, stage?: unknown, viewer?: unknown }} [ask] the stage asked of, and
   *  the reader's stamp; any part not a non-empty string answers `[]`
   *  @returns {{ action: string, ord: number, at: string | null }[]} */
  noneExistsFor({ progression = null, entity = null, stage = null, viewer = null } = {}) {
    try {
      const want = [progression, entity, stage];
      if (want.some((x) => typeof x !== "string" || !x) || viewer === null || viewer === undefined || viewer === "") return [];
      const gate = viewerPredicate(viewer);
      /* The rows this module's own query answers, decoded as `ActionDocRow` (R37). */
      const rows = /** @type {ActionDocRow[]} */ (this.#rows(`SELECT b.bundle_id, f.content FROM bundles b
        JOIN files f ON f.bundle_id = b.bundle_id AND f.path = 'bundle.md'
        WHERE b.object_type = 'action' AND (${gate.sql}) AND f.content LIKE '%none_exists%' AND f.content LIKE '%seeks%'
        ORDER BY b.bundle_id`, ...gate.args));
      /** @type {{ action: string, ord: number, at: string | null }[]} */
      const out = [];
      for (const r of rows) {
        /** @type {FrontMap | null} */
        let fm = null;
        try { fm = parseFrontmatter(r.content).data; } catch { fm = null; }
        if (!fm || typeof fm !== "object" || fm.action_kind !== "records_request") continue;
        if (!seeksOf(fm).some((x) => x.progression === progression && x.entity === entity && x.stage === stage)) continue;
        (Array.isArray(fm.correspondence) ? fm.correspondence : []).forEach((e, ord) => {
          if (e && typeof e === "object" && !Array.isArray(e) && e.direction === "received" && e.outcome === "none_exists")
            out.push({ action: r.bundle_id, ord, at: e.at === undefined || e.at === null ? null : String(e.at) });
        });
      }
      out.sort((p, q) => (String(p.at) < String(q.at) ? -1 : String(p.at) > String(q.at) ? 1
        : p.action < q.action ? -1 : p.action > q.action ? 1 : p.ord - q.ord));
      return out.slice(0, NONE_EXISTS_MAX);
    } catch { return []; }
  }

  /* R8: the override as the document states it, stamped with who and when from this module's table; null when the
     document states none. */
  /** @param {unknown} id the action's id @param {FrontMap | null | undefined} fm the action's front matter */
  #overrideRead(id, fm) {
    const o = Actions.overrideOf(fm);
    if (!o) return null;
    /* A row of this module's own table (`ActionOverrideRow`), its two columns read. */
    const r = /** @type {{ stated_by: string | null, at: string } | null} */ (
      this.#one(`SELECT stated_by, at FROM action_overrides WHERE bundle_id=?`, id));
    return { ground: o.ground, reason: o.reason, by: r ? r.stated_by : null, at: r ? r.at : null,
             /* R74: an override written before T45 reads as written, its ground not stated, never re-asked. */
             ...(o.ground ? {} : { ground_not_stated: T45_SENTENCES.ground_not_stated }),
             says: word("actions.says.rests_unestablished_premise") };
  }

  /* R5: the recorded author class of the action's creation (record-core R15–R16's manifest, first by `seq`): a law
     written before C-32.20's fence was written with the action, and since the fence no machine can state one. The
     manifest's entries are read as parsed (they wait on a reader of record-core's). */
  /** @param {string} id the action's id @param {FrontMap | null | undefined} fm the action's front matter
   *  @returns {string | null} */
  #lawAuthor(id, fm) {
    if (!fm || typeof fm.law !== "string" || !fm.law.trim()) return null;
    let entries = [];
    try {
      const im = this.record.readImage(id);
      const m = im ? im["_history/manifest.json"] : null;
      const text = typeof m === "string" ? m : m && "text" in m && m.text ? String(m.text) : "{}";
      entries = (JSON.parse(text).entries) || [];
    } catch { entries = []; }
    const first = [...entries].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))[0];
    return first && typeof first.author === "string" ? first.author : null;
  }

  /** R29: one action's block (R25) for a viewer.
   *  @param {{ id?: unknown, viewer?: unknown, now?: unknown }} [args] the action's id, the reader's stamp, and the as-of
   *  instant (milliseconds, as `#nowMs` reads it); an id no action the viewer may see answers to is answered `NO_SUCH_ACTION` */
  actionRead({ id, viewer = null, now = null } = {}) {
    /* Its own argument (ARCH case 4): an action's id is the text the store holds it by; a value of any other kind names no
       action the store holds, and is answered as none below, as it always was. */
    const key = /** @type {string} */ (id);
    /* R106 (T50; N1178): an id no action the caller may see answers to (absent, invisible, or a bundle that is no action)
       is answered through R43, `NO_SUCH_ACTION`, the same bytes for the three. */
    const b = key ? this.#visibleAction(key, viewer) : null;
    if (!b || normalizeType(b.object_type) !== "action") return noSuchAction(id ?? null);
    /** @type {FrontMap} */
    const fm = this.#heldFm(key) || {};
    const d = this.derived({ bundle_id: key }, now, viewer);
    /* R29 (K248): R25's keys, and the document's own values its users read (filings, escalation). */
    /* R102 (T48; N1035, K3145): the action's project (`record-core` R34, null when none) and title (the document's, as held). */
    /** @type {string | null} */
    let project = null;
    try { project = this.record.bundleInfo(key)?.project ?? null; } catch { project = null; }
    return { ok: true, id, current_state: b.current_state, ...d, project,
             title: typeof fm.title === "string" ? fm.title : null,
             counterparty: fm.counterparty ?? null, clock: Array.isArray(fm.clock) ? fm.clock : [],
             legs: d.basis.map((l) => ({ target: l.target_id, kind: l.kind, note: l.note ?? null, at: l.at ?? null,
                                         target_type: l.target_type, extent_capture: l.extent_capture })),
             law: typeof fm.law === "string" ? fm.law : null, breach: fm.breach === true,
             /* K248, B4 (filings R9's chronology): the state moves in order, each {state, at, by}. */
             state_history: (Array.isArray(fm.state_history) ? fm.state_history : [])
               .flatMap((e) => (e && typeof e === "object"
                 ? [{ state: Actions.#memberOf(e, "to_state") ?? null, at: Actions.#memberOf(e, "timestamp") ?? null,
                      by: Actions.#memberOf(e, "author") ?? null }] : [])) };
  }

  /** R30: visible actions by filters, in id order, at most 200 per page, `truncated` by reading one past.
   *  @param {{ determination?: unknown, counterparty?: unknown, state?: unknown, kind?: unknown, after?: unknown,
   *            limit?: unknown, proceeding?: unknown, basis_void?: unknown, follows?: unknown, viewer?: unknown }} [filters]
   *  each filter as asked (absent, null or empty filters nothing), the page's cursor and size, and the reader's stamp */
  actionsFor({ determination = null, counterparty = null, state = null, kind = null, after = null, limit = null,
               proceeding = null, basis_void = null, follows = null, viewer = null } = {}) {
    const max = clampLimit(limit, ACTIONS_PAGE_MAX, ACTIONS_PAGE_MAX);
    const gate = viewerPredicate(viewer);
    const where = [`b.object_type='action'`, `(${gate.sql})`, `b.bundle_id>?`], fixed = [...gate.args];
    /** @type {string[]} */
    const tail = [];
    if (state) { where.push(`b.current_state=?`); tail.push(String(state)); }
    if (determination) { where.push(`EXISTS (SELECT 1 FROM action_basis l WHERE l.bundle_id=b.bundle_id AND l.kind='rests_on' AND l.target_id=?)`); tail.push(String(determination)); }
    const out = [];
    let truncated = false;
    /* kind and counterparty are read from the document, so the page is filled by reading on in id order. */
    let from = after ? String(after) : "";
    for (;;) {
      /* The rows this module's own query answers over record-core's `bundles` (R37: both TEXT, NOT NULL). */
      const rows = /** @type {{ bundle_id: string, current_state: string }[]} */ (this.#rows(`SELECT b.bundle_id, b.current_state FROM bundles b WHERE ${where.join(" AND ")}
        ORDER BY b.bundle_id LIMIT ?`, ...fixed, from, ...tail, max + 1));
      for (const r of rows) {
        from = r.bundle_id;
        /** @type {FrontMap} */
        const fm = this.#heldFm(r.bundle_id) || {};
        if (kind && fm.action_kind !== kind) continue;
        if (counterparty && counterpartyName(fm.counterparty) !== counterparty) continue;
        /* R65: the actions belonging to a proceeding. */
        if (proceeding && fm.proceeding !== proceeding) continue;
        /* R86 (T45): the actions that follow `follows`. */
        if (follows && !(fm.follows_action && typeof fm.follows_action === "object" && !Array.isArray(fm.follows_action)
                         && fm.follows_action.action === follows)) continue;
        /* R76 (T45): the actions resting on a determination conformance answers void, derived on this read. */
        const voids = basis_void === true || basis_void === "true"
          ? this.#legDeterminations(fm, viewer).filter(({ d }) => d.void).map(({ id: x, d }) => { const v = d.void;
              return { determination: x, causes: v && Array.isArray(v.causes) ? v.causes : [] }; }) : null;
        if (voids && !voids.length) continue;
        if (out.length === max) { truncated = true; break; }
        /* A map, or null: a list or a scalar states no member, as a read of one by name never found any. */
        const cp = fm.counterparty && typeof fm.counterparty === "object" && !Array.isArray(fm.counterparty) ? fm.counterparty : null;
        out.push({ id: r.bundle_id, state: r.current_state, kind: fm.action_kind ?? null,
                   counterparty: counterpartyName(fm.counterparty), counterparty_state: (cp ? cp.state : undefined) ?? null,
                   /* R9 (T45): a press addressee's holder, kept inside the group: the read and this list only. */
                   ...(cp && cp.kind === "press" && typeof cp.holder === "string" && cp.holder.trim() ? { holder: { name: cp.holder.trim() } } : {}),
                   ...(voids ? { basis_void: voids } : {}), confidential: this.records.confidential(r.bundle_id) });
      }
      if (truncated || rows.length <= max) break;
    }
    const last = out[out.length - 1];
    const cursor = last ? last.id : null;
    return { ok: true, items: out, limit: max, truncated, cursor,
             ...(determination && !this.conformance ? { determination_read: "undetermined",
                 says: word("actions.says.legs_matched_determination") } : {}) };
  }

  /** R62 (A ORG): the offices the record holds as `custodian_of` or `responsible_for` a subject (an entity, or a record
   *  the action rests on, read through the entities its captures resolve to at an established grade), each as R9's
   *  office arm with the line it rests on and that line's two grades, valid on the action's date or today
   *  (`lines.structureAt`); undetermined ones apart, with why. A suggestion: it writes nothing and sets nothing. The
   *  lines' `held` and `undetermined` items are read by member as lines answers them (they wait on lines' stated kinds).
   *  @param {{ action?: unknown, subject?: unknown, viewer?: unknown }} [ask] the action whose date is read (none: today),
   *  the subject (an `ENT-` id, or a record's id; not a non-empty string refuses `NO_SUBJECT`), and the reader's stamp */
  addresseeSuggest({ action = null, subject = null, viewer = null } = {}) {
    const subj = typeof subject === "string" ? subject.trim() : "";
    /* DEC-49 REGION is-addressee-subject */
    if (!subj) return refuse("NO_SUBJECT", "an addressee is suggested for a subject: an entity (ENT-) or a record the "
      + "action rests on. Nothing was read.");
    /* END DEC-49 REGION is-addressee-subject */
    /** @type {string | null} */
    let at = null;
    let basis = "today";
    if (action) {
      const b = this.#visibleAction(String(action), viewer);
      if (!b) return { ok: false, reason: "NO_SUCH_BUNDLE", target: action };
      if (normalizeType(b.object_type) !== "action") return { ok: false, reason: "NOT_AN_ACTION", target: action };
      const d = Actions.actionDate(this.#heldFm(String(action)) || {});
      if (d.date) { at = d.date; basis = d.basis; }
    }
    if (!at) at = localToday(this.#nowMs(null), zoneOf(this.place())) ?? instantOf(this.#nowMs(null));
    /** @type {string[]} */
    let entities;
    if (ENTITY_ID_RE.test(subj)) {
      const kind = this.#entityKind(subj);
      if (!kind) return noSuchEntity(subj, { end: "subject" });
      /* R111 (amends R62): a subject that is itself an office is the office, answered as named. */
      if (kind === "office") {
        const r = this.entities.readEntity({ entityId: subj });
        const role = r && typeof r === "object" && "found" in r && r.found && r.entity ? r.entity.label : null;
        const { body, why } = this.#officeBody(subj, at, viewer);
        const named = body ? [{ addressee: { state: "named", kind: "office", role, body, entity_id: subj }, concerns: subj, line: null }] : [];
        return { ok: true, subject: subj, at, at_basis: basis, offices: named,
                 undetermined: body ? [] : [{ office: subj, concerns: subj, line: null, why }], suggestion: true,
                 says: word("actions.says.offices_record_holds") };
      }
      entities = [subj];
    } else {
      const b = this.#visibleAction(subj, viewer);
      if (!b) return { ok: false, reason: "NO_SUCH_BUNDLE", target: subj };
      try {
        /* The rows this module's own query answers over the resolutions' read contract (`entity_id` TEXT). */
        entities = /** @type {{ entity_id: string }[]} */ (this.#rows(`SELECT DISTINCT entity_id FROM resolutions WHERE bundle_id=? AND established=1 ORDER BY entity_id LIMIT 51`, subj))
          .map((r) => r.entity_id);
      } catch { entities = []; }
    }
    const lines = this.lines;
    const offices = [], undetermined = [];
    /** @type {Set<string>} */
    const seen = new Set();
    /** @param {unknown} id @returns {string | null} */
    const label = (id) => { /** @type {ReadEntityAnswer | null} */ let r = null; try { r = this.entities.readEntity({ entityId: id }); } catch { r = null; }
                            return r && typeof r === "object" && "found" in r && r.found && r.entity ? r.entity.label : null; };
    /** @param {unknown} office */
    const bodyOf = (office) => this.#officeBody(office, at, viewer);
    for (const e of entities.slice(0, 50)) {
      let r = null;
      try { r = lines ? lines.structureAt({ entity: e, at, kinds: ["custodian_of", "responsible_for"], viewer }) : null; } catch { r = null; }
      if (!r || r.ok === false) { undetermined.push({ subject: e, why: word("actions.dated_lines_read") }); continue; }
      for (const l of r.held || []) {
        if (l.to !== e || this.#entityKind(l.from) !== "office" || seen.has(`${l.from}|${l.line_id}`)) continue;
        seen.add(`${l.from}|${l.line_id}`);
        const line = { line_id: l.line_id, kind: l.kind, grades: { assertion: l.assertion, ends: l.ends } };
        const b = bodyOf(l.from);
        if (b.body) offices.push({ addressee: { state: "named", kind: "office", role: label(l.from), body: b.body, entity_id: l.from },
                                   concerns: e, line });
        else undetermined.push({ office: l.from, concerns: e, line, why: b.why });
      }
      for (const u of r.undetermined || [])
        if (u.line && u.line.to === e) undetermined.push({ office: u.line.from, concerns: e,
          line: { line_id: u.line.line_id, kind: u.line.kind, grades: { assertion: u.line.assertion, ends: u.line.ends } }, why: u.why });
    }
    return { ok: true, subject: subj, at, at_basis: basis, offices, undetermined, suggestion: true,
             says: offices.length || undetermined.length
               ? word("actions.says.offices_record_holds")
               : word("actions.says.record_holds_custodian") };
  }

  /* R62, R111: the body an office is a post in on a day (`lines.structureAt`, `post_in`), or why none is read. No lines
     on this host reads none, as the read of a null one always did (its throw caught). The lines' `held` items are read
     by member as lines answers them (they wait on lines' stated kinds). */
  /** @param {unknown} office @param {unknown} at @param {unknown} viewer */
  #officeBody(office, at, viewer) {
    let r = null;
    try { const lines = this.lines; r = lines ? lines.structureAt({ entity: office, at, kinds: ["post_in"], viewer }) : null; } catch { r = null; }
    const held = r && r.ok ? (r.held || []).filter((l) => l.from === office) : [];
    return held.length === 1 ? { body: this.#entityLabel(held[0].to) } : { why: held.length ? word("actions.why.office_held_body")
      : word("actions.why.line_date_places") };
  }
  /** @param {unknown} id @returns {string | null} */
  #entityLabel(id) {
    /** @type {ReadEntityAnswer | null} */
    let r = null;
    try { r = this.entities.readEntity({ entityId: id }); } catch { r = null; }
    return r && typeof r === "object" && "found" in r && r.found && r.entity ? r.entity.label : null;
  }

  /* R66, R67: the visible actions, each with its document, in id order (the sources read the group's own acts). */
  /** @param {unknown} viewer @returns {{ id: string, fm: FrontMap }[]} */
  #visibleActions(viewer) {
    if (viewer === null || viewer === undefined || viewer === "") return [];
    const gate = viewerPredicate(viewer);
    /* The rows this module's own query answers over record-core's `bundles` (R37: `bundle_id` TEXT, NOT NULL). */
    return /** @type {{ bundle_id: string }[]} */ (this.#rows(`SELECT b.bundle_id FROM bundles b WHERE b.object_type='action' AND (${gate.sql}) ORDER BY b.bundle_id`,
      ...gate.args)).map((r) => ({ id: r.bundle_id, fm: this.#heldFm(r.bundle_id) || {} }));
  }
  /** @param {unknown} day @param {unknown} from @param {unknown} to @returns {boolean} */
  static #inWindow(day, from, to) {
    const d = String(day ?? "").slice(0, 10);
    if (!isCalendarDate(d)) return false;
    if (from && d < String(from).slice(0, 10)) return false;
    if (to && d > String(to).slice(0, 10)) return false;
    return true;
  }

  /** R66 (EVENTS 2a; K1494): "what we did", for `events.timeline`: the group's own acts (each correspondence entry and
   *  each move) on the actions the viewer may see whose office entity, `proceeding` or a leg's target is in `set`, each
   *  `{at, label, ref, kind}` at the entry's own date, within `from`–`to`, at most `limit`. No viewer: nothing (R36).
   *  (T45; S1 §D 9; v0.2 rule 15) For every caller it never answers a confidential action (R87), an action of a counsel
   *  matter (`project-roster.projectScope`, its R23), an action never sent (plan deliberation), nor a move before the
   *  action's first sending; no item carries a contact, speaker, press holder, promise, pressure note or hold. Under
   *  `audience: "public"` it answers the group's outward acts only (its sent entries and its moves from the first
   *  sending; J1 9), each marked `public: true` (case-authoring R57).
   *  @param {{ set?: unknown, from?: unknown, to?: unknown, limit?: unknown, viewer?: unknown, audience?: unknown }} [ask]
   *  the entities asked of (a list, or their ids comma-joined), the window's two days, the page size, the reader's stamp
   *  and the audience (`"public"`, or any other value for the group)
   *  @returns {{ at: string, kind: string, ref: string, label: string, public?: boolean }[]} */
  eventSource({ set = null, from = null, to = null, limit = null, viewer = null, audience = null } = {}) {
    /** @type {readonly unknown[]} */
    const asked = Actions.#isList(set) ? set : typeof set === "string" ? set.split(",") : [];
    const ids = new Set(asked.map((x) => String(x).trim()).filter(Boolean));
    const max = clampLimit(limit, 100, 500);
    const pub = audience === "public";
    /** @type {{ at: string, kind: string, ref: string, label: string, public?: boolean }[]} */
    const items = [];
    if (!ids.size) return items;
    for (const { id, fm } of this.#visibleActions(viewer)) {
      const office = counterpartyOffice(fm.counterparty);
      const ends = [office && office.entity_id, typeof fm.proceeding === "string" ? fm.proceeding : null,
                    ...(Array.isArray(fm.action_basis) ? fm.action_basis : []).map((l) => {
                      /* A scalar or a list states no `target`, as a read of one by name never found any. */
                      const target = l && typeof l === "object" ? Actions.#memberOf(l, "target") : undefined;
                      return typeof target === "string" ? target : null;
                    })];
      if (!ends.some((x) => x && ids.has(x))) continue;
      const ledger = Array.isArray(fm.correspondence) ? fm.correspondence : [];
      const firstSent = ledger.flatMap((e) => (e && typeof e === "object" && !Array.isArray(e) && e.direction === "sent"
        ? [String(e.at ?? "").slice(0, 10)] : [])).filter(isCalendarDate).sort()[0];
      /* R66 (T47; N961): confidential is `action-records.confidential` (its R5). */
      if (!firstSent || this.records.confidential(id) || this.#counselMatter(id)) continue;
      ledger.forEach((e, ord) => {
        /* A list's `at` is no day (`#inWindow` reads none in it), so a list is passed over here as it always was. */
        if (!e || typeof e !== "object" || Array.isArray(e) || !Actions.#inWindow(e.at, from, to)) return;
        if (pub && e.direction !== "sent") return;
        items.push({ at: String(e.at).slice(0, 10), kind: `correspondence_${e.direction}`, ref: `${id}#correspondence/${ord}`,
                     label: `${e.direction === "sent" ? "we sent" : e.direction === "received" ? "we received" : "no response recorded"}`
                       + ` (${counterpartyName(fm.counterparty) ?? "addressee undetermined"})`, ...(pub ? { public: true } : {}) });
      });
      (Array.isArray(fm.state_history) ? fm.state_history : []).forEach((h, i) => {
        if (!h || typeof h !== "object" || Array.isArray(h) || !Actions.#inWindow(h.timestamp, from, to)) return;
        if (String(h.timestamp).slice(0, 10) < firstSent) return;
        items.push({ at: String(h.timestamp), kind: "move", ref: `${id}#move/${i}`,
                     label: word("actions.label.moved_action", { from_state: String(h.from_state), to_state: String(h.to_state) }), ...(pub ? { public: true } : {}) });
      });
    }
    items.sort((p, q) => (String(p.at) < String(q.at) ? -1 : String(p.at) > String(q.at) ? 1 : p.ref < q.ref ? -1 : 1));
    return items.slice(0, max);
  }
  /* R66 (T45; reconciliation R8): whether the action's project (record-core R34) is a counsel matter (project-roster
     R23). A project that cannot be read is read as one, so nothing of a counsel matter is answered by chance. */
  /** @param {string} id the action's id @returns {boolean} */
  #counselMatter(id) {
    try {
      const project = this.record.bundleInfo(id)?.project ?? null;
      if (!project) return false;
      const roster = this.projectRoster;
      if (!roster || typeof roster.projectScope !== "function") return false;
      return roster.projectScope(project).scope === "counsel_matter";
    } catch { return true; }
  }

  /** A duty as R67 reads it, by member: its obligor office and its trigger (duties' `ListenedDuty` is handed in).
   *  @typedef {{ readonly obligor?: unknown, readonly trigger?: unknown }} TriggerDutyRead */
  /** R67 (K1466; duties R16): the items that trigger a body's response duty: each `sent` correspondence entry of an
   *  action of the duty's trigger kinds (`trigger.action_kinds`, else `records_request`) addressed to the duty's obligor
   *  office, `{ref, date, label}`, within `from`–`to`. An action the viewer may not see contributes nothing.
   *  @param {{ duty?: TriggerDutyRead | null, from?: unknown, to?: unknown, viewer?: unknown }} [ask] the duty (its
   *  obligor and trigger read by member; none, or no string obligor, answers `[]`), the window's two days and the
   *  reader's stamp
   *  @returns {{ ref: string, date: string, label: string }[]} */
  triggerSource({ duty = null, from = null, to = null, viewer = null } = {}) {
    const obligor = duty && typeof duty.obligor === "string" ? duty.obligor : null;
    /* `obligor` is read off `duty`, so where it is held `duty` is too. */
    if (!obligor || !duty) return [];
    /* Its own argument's trigger (ARCH case 4), an object, read by member for the action kinds it may name. */
    const t = /** @type {{ readonly action_kinds?: unknown, readonly action_kind?: unknown }} */ (
      duty.trigger && typeof duty.trigger === "object" ? duty.trigger : {});
    /** @type {readonly unknown[]} */
    const kinds = Actions.#isList(t.action_kinds) && t.action_kinds.length ? t.action_kinds
      : typeof t.action_kind === "string" ? [t.action_kind] : ["records_request"];
    /** @type {{ ref: string, date: string, label: string }[]} */
    const out = [];
    for (const { id, fm } of this.#visibleActions(viewer)) {
      const office = counterpartyOffice(fm.counterparty);
      if (!kinds.includes(fm.action_kind) || !office || office.entity_id !== obligor) continue;
      (Array.isArray(fm.correspondence) ? fm.correspondence : []).forEach((e, ord) => {
        /* A scalar or a list is no `sent` entry, as a read of one's `direction` never found one. */
        if (!e || typeof e !== "object" || Array.isArray(e) || e.direction !== "sent" || !Actions.#inWindow(e.at, from, to)) return;
        out.push({ ref: `${id}#correspondence/${ord}`, date: String(e.at).slice(0, 10),
                   label: word("actions.label.group_sent", { action_kind: String(fm.action_kind), counterparty: String(counterpartyName(fm.counterparty)) }) });
      });
    }
    return out;
  }

  /* ================================================================ T45: open items, listeners (receipt, scope and promises are
     `action-records`' since T47, its R4–R6) */

  /** R95 (T45; Actions D21; v0.2 rule 16): `registerResponseListener(module, fn)`, one registration per module (K31's
   *  pattern, `membership.listenerRefusal`). After a `received` entry is promoted by `actionCorrespond`, each `fn({action,
   *  ord, project, recorder, at})` is called once, after the write's transaction.
   *  @param {unknown} module the registering module's name (a non-empty string, else refused)
   *  @param {(notice: ResponseNotice) => unknown} fn the listener (any other value is refused)
   *  @returns membership's `listenerRefusal` answer where it refuses, else `{ok: true, module}` */
  registerResponseListener(module, fn) {
    const refused = listenerRefusal(this.#responseListeners, module, fn, { slot: "response_listener" });
    if (refused) return refused;
    this.#responseListeners.push({ module, fn });
    return { ok: true, module };
  }
  /** A response listener's answer as R95 reads it: a thenable's `then`, where it has one.
   *  @typedef {{ readonly then?: (onFulfilled: null, onRejected: (e: unknown) => void) => unknown }} HeardAnswer */
  /* R95: a listener that throws is logged and never undoes or refuses the entry; a Promise's rejection likewise. */
  /** @param {{ action: string, ord: number, recorder: string, at: string }} entry the received entry's action, place in
   *  its ledger, recorder and day */
  #tellResponse({ action, ord, recorder, at }) {
    if (!this.#responseListeners.length) return;
    /** @type {string | null} */
    let project = null;
    try { project = this.record.bundleInfo(action)?.project ?? null; } catch { project = null; }
    for (const l of this.#responseListeners) {
      try {
        /* A listener's answer, handed back to this module (ARCH case 2), read only for its `then`. */
        const r = /** @type {HeardAnswer | null | undefined} */ (l.fn({ action, ord, project, recorder, at }));
        if (r && typeof r.then === "function") r.then(null, (e) => Actions.#logListener(l.module, e));
      } catch (e) { Actions.#logListener(l.module, e); }
    }
  }
  /** @param {unknown} module the listener's module @param {unknown} e what it threw, or its rejection */
  static #logListener(module, e) {
    /* A value this module catches (ARCH case 2), read only for its message. */
    const err = /** @type {{ readonly message?: unknown } | null | undefined} */ (e);
    try { console.error(`actions: response listener of ${module} threw: ${String(err && err.message || err).slice(0, 200)}`); } catch { /* the entry stands */ }
  }

  /** R92 (T45; N892 (a); Actions D28a; v0.2 rule 21): the group's open actions the viewer may see addressed to the same
   *  office as `counterparty` (an addressee, or its JSON) or as `action`'s addressee: equal `entity_id`, else equal role
   *  and body. Each with its kind, state, first sent date and whether its reply is overdue (R12), and the count of
   *  overdue replies. Facts, never a block: no act is refused on it.
   *  @param {{ counterparty?: unknown, action?: unknown, viewer?: unknown }} [ask] the addressee (or its JSON), else the
   *  action whose addressee is read, and the reader's stamp */
  openItemsWith({ counterparty = null, action = null, viewer = null } = {}) {
    /** @type {unknown} its own argument, or what its JSON decodes to (ARCH case 4), read by action-grammar's `counterpartyOffice` */
    let cp = counterparty;
    if (typeof cp === "string") { try { cp = JSON.parse(cp); } catch { cp = null; } }
    /** @type {string | null} */
    let self = null;
    if (!cp && action) {
      const b = this.#visibleAction(String(action), viewer);
      if (!b) return { ok: false, reason: "NO_SUCH_BUNDLE", target: action };
      if (normalizeType(b.object_type) !== "action") return { ok: false, reason: "NOT_AN_ACTION", target: action };
      self = String(action);
      cp = (this.#heldFm(self) || {}).counterparty ?? null;
    }
    if (!cp && !action) return { ok: false, reason: "NO_TARGET", detail: "pass counterparty=<an addressee> or action=<action id>" };
    const office = counterpartyOffice(cp);
    if (!office || office.legacy)
      return { ok: true, items: [], overdue_replies: 0, truncated: false, ...T45_SENTENCES.openitems_not_office };
    const now = this.#nowMs(null), view = this.governingView();
    /** @type {{ action: string, kind: FrontValue, state: FrontValue, first_sent: string | null, clock_overdue: boolean | null }[]} */
    const items = [];
    let truncated = false;
    for (const { id, fm } of this.#visibleActions(viewer)) {
      if (id === self || !Actions.#sameOffice(office, counterpartyOffice(fm.counterparty))) continue;
      /* A row this module's own query answers over record-core's `bundles` (R37: `current_state` TEXT, NOT NULL). */
      const st = /** @type {{ current_state: string } | null} */ (this.#one(`SELECT current_state FROM bundles WHERE bundle_id=?`, id));
      const state = st ? st.current_state : fm.current_state ?? null;
      if (state === "resolved" || state === "abandoned") continue;
      if (items.length === OPEN_ITEMS_MAX) { truncated = true; break; }
      /* A scalar or a list is no `sent` entry, as a read of one's `direction` never found one; so a `sent` held is a map. */
      const sent = (Array.isArray(fm.correspondence) ? fm.correspondence : [])
        .find((e) => e && typeof e === "object" && !Array.isArray(e) && e.direction === "sent");
      items.push({ action: id, kind: fm.action_kind ?? null, state,
                   first_sent: sent && typeof sent === "object" && !Array.isArray(sent) ? String(sent.at).slice(0, 10) : null,
                   clock_overdue: actionOverdue(fm, now, view) });
    }
    return { ok: true, office: { role: office.role, body: office.body, entity_id: office.entity_id ?? null }, items,
             overdue_replies: items.filter((x) => x.clock_overdue === true).length, truncated, limit: OPEN_ITEMS_MAX,
             says: word("actions.says.group_open_actions") };
  }
  /* R92: R9's office equality: equal entity ids where both state one, else equal role and body. */
  /** An office as R92 reads one, by member (action-grammar's `counterpartyOffice` answer).
   *  @typedef {{ readonly role?: unknown, readonly body?: unknown, readonly entity_id?: unknown, readonly legacy?: unknown }} OfficeRead */
  /** @param {OfficeRead | null | undefined} a @param {OfficeRead | null | undefined} b @returns {boolean} */
  static #sameOffice(a, b) {
    if (!a || !b || b.legacy) return false;
    if (a.entity_id && b.entity_id) return a.entity_id === b.entity_id;
    return !!a.role && !!a.body && a.role === b.role && a.body === b.body;
  }

  /** R97 (T45; consequences R19): of `ids`, those that are an action bundle of this instance or the capture of one of its
   *  `sent` entries, whatever the viewer; it names nothing back but what it was given, and throws only when it cannot read.
   *  @param {{ ids?: unknown }} [ask] the ids asked of (a list; its items not non-empty strings, and any other value, ask none)
   *  @returns {string[]} the asked ids, trimmed, once each, that are the group's own acts
   *  @throws {Error} as the store's read throws, when it cannot read */
  ownActIds({ ids = [] } = {}) {
    const asked = [...new Set((Actions.#isList(ids) ? ids : [])
      .flatMap((x) => (typeof x === "string" && x.trim() ? [x.trim()] : [])))];
    return asked.filter((x) => this.#one(`SELECT 1 AS y FROM bundles WHERE bundle_id=? AND object_type='action'`, x)
      || this.#one(`SELECT 1 AS y FROM correspondence WHERE direction='sent' AND artifact_sha=?`,
                   x.replace(/^sha256:/, "").toLowerCase()));
  }
  /** R97 (T45; standards R53): whether `captureSha` is the capture of one of this instance's `sent` entries; throws only
   *  when it cannot read (standards then reads the capture as the group's own).
   *  @param {{ captureSha?: unknown }} [ask] the capture's digest (`sha256:` prefixed or bare; not a non-empty string: false)
   *  @returns {boolean}
   *  @throws {Error} as the store's read throws, when it cannot read */
  ownSending({ captureSha = null } = {}) {
    const sha = typeof captureSha === "string" ? captureSha.trim().replace(/^sha256:/, "").toLowerCase() : "";
    if (!sha) return false;
    return !!this.#one(`SELECT 1 AS y FROM correspondence WHERE direction='sent' AND artifact_sha=?`, sha);
  }

}

/* The acts answer their catalogue-backed refusals with code, check and translation (the Provides' "Terms"). */
/** An act wrapped so that its answer carries its catalogue row (`withRow`), called as the act itself is.
 *  @template {unknown[]} A @template R
 *  @param {(this: Actions, ...a: A) => R} fn @returns {(this: Actions, ...a: A) => R} */
const rowed = (fn) => function (...a) { return withRow(fn.apply(this, a)); };
Actions.prototype.actionMove = rowed(Actions.prototype.actionMove);
Actions.prototype.actionCorrespond = rowed(Actions.prototype.actionCorrespond);
Actions.prototype.actionLaws = rowed(Actions.prototype.actionLaws);
Actions.prototype.actionRiskTier = rowed(Actions.prototype.actionRiskTier);
Actions.prototype.actionQuotes = rowed(Actions.prototype.actionQuotes);
Actions.prototype.actionCreate = rowed(Actions.prototype.actionCreate);
Actions.prototype.check = rowed(Actions.prototype.check);

/** @type {WeakMap<ActionsHost, Actions>} */
const instances = new WeakMap();

/** K61: the one instance per host; at creation it declares its tables, registers its step, audit, facts and
 *  decoration (R3, R12, R25, R36, R51; retrieval R53, R56), its litigation-hold reader (R55; doorbell R3), its reader of
 *  holds over a project (R69; ratification R45) and its none-exists reader (R71; intent R33). */
/**
 * @param {ActionsHost} host the Durable Object's state
 * @param {ActionsDeps} [deps] read on the first call for that host only
 * @returns {Actions} the same instance for every caller on one host
 * @throws {Error} when record-core refuses a declaration or registration this module makes at creation (thrown by it)
 */
export function actionsOf(host, deps) {
  let a = instances.get(host);
  if (!a) {
    /** @type {ActionsDeps} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    /** @type {ActionsPromotion} */
    const promotion = d.promotion || promotionOf(host, { record, membership });
    const made = new Actions({ ...d, host, storage, record, membership, promotion });
    a = made;
    instances.set(host, made);
    made.migrate();
    void made.conformance;   /* R8: conformance joins the host before this module's step runs (K252) */
    record.declarePurge("actions", [...ACTIONS_TABLES]);
    /* T47 (N961; split map §7 risk 1): `action-records` is created here, so its six tables exist and are declared at
       every boot, in the same change that drops them from ACTIONS_TABLES (its R15). */
    void made.records;
    promotion.registerStep("actions", { check: (c) => made.check(c), project: (c) => made.project(c) });
    record.registerAuditCheck("actions", (image) => made.audit(image));
    const retrieval = d.retrieval === null ? null : made.retrieval;
    if (retrieval) {
      retrieval.registerActionFacts("actions", /** @param {unknown} md @param {unknown} nowMs */
        (md, nowMs) => actionFacts(md, nowMs, made.governingView()));
      retrieval.registerProjectionDecoration("actions",
        /** @param {Row | null | undefined} row @param {{ nowMs?: unknown, viewer?: unknown }} [ctx] */
        (row, { nowMs, viewer } = {}) =>
        (normalizeType(row && row.object_type) === "action" ? { action: made.derived(row, nowMs, viewer ?? null) } : {}));
    }
    /* R66, R67 (T33-73): the "what we did" source with events and the trigger source with duties, once per host; a
       registration either refuses (this module's already held) leaves the earlier one standing. A host on which either
       cannot be created registers nothing there. */
    const events = d.events === null ? null : made.events;
    if (events && typeof events.registerEventSource === "function")
      events.registerEventSource("actions", (args) => made.eventSource(args || {}));
    const duties = d.duties === null ? null : made.duties;
    if (duties && typeof duties.registerTriggerSource === "function")
      duties.registerTriggerSource("actions", (args) => made.triggerSource(args || {}));
    /* R97 (T45; consequences R19, standards R53): once per host, the reader of the group's own acts and the check of its
       own sendings, each reached as ratification is (the composition root's environment, or given), so this module never
       makes either before its composer does. A registration either refuses (this module's already held) leaves the
       earlier one standing; a host on which either cannot be created registers nothing there. */
    const consequences = d.consequences === null || !(d.consequences || d.env) ? null : made.consequences;
    if (consequences && typeof consequences.registerOwnActReader === "function")
      consequences.registerOwnActReader(/** @param {unknown} args */ (args) => made.ownActIds(args || {}));
    const standards = d.standards === null || !(d.standards || d.env) ? null : made.standards;
    if (standards && typeof standards.registerOwnSendingCheck === "function")
      standards.registerOwnSendingCheck("actions", /** @param {unknown} args */ (args) => made.ownSending(args || {}));
    /* R71 (intent R33; K2505): once per host, the reader of records requests answered that no such record exists,
       reached as ratification is (the composition root's environment, or given); a reader already held
       (`NONE_EXISTS_READER_DECLARED`) stands. */
    /** @type {ActionsIntent | null} */
    let intent = null;
    if (d.intent !== null && (d.intent || d.env)) {
      try { intent = d.intent || intentOf(host); } catch { intent = null; }
    }
    if (intent && typeof intent.registerNoneExistsReader === "function")
      intent.registerNoneExistsReader((args) => made.noneExistsFor(args || {}));
  }
  return a;
}

/** Which purge declaration names one of this module's tables (record-core R21).
 *  @param {string | { readonly name?: unknown } | null | undefined} t a table's name, or its declaration
 *  @returns {boolean} */
export function actionsOwns(t) {
  const name = typeof t === "string" ? t : t && t.name;
  /** @type {readonly unknown[]} */
  const tables = ACTIONS_TABLES;
  return tables.includes(name);
}

/* R101: this act's own sentences for the five conditions `action-records` R16 answers, kept as `actionCorrespond` worded them. */
const CORRESPOND_DETAIL = Object.freeze({
  MACHINE_CANNOT_CORRESPOND: "a correspondence entry is a named member's statement that this exchange happened — "
    + "and on the testimony arm it IS the evidence. A machine credential may capture bytes "
    + "and may not testify to an exchange. Sign in as a member.",
  BAD_DATE: "every entry in this ledger is dated YYYY-MM-DD, a day the calendar has, including a "
    + "non-response, which is dated by when the reply was due",
  CAPTURE_AND_TESTIMONY: localize("actions.index.an_entry_carries_the_captured", "an entry carries the captured bytes OR a named account, never both: what comes back is CAPTURED, not summarised (DEC-13). A paraphrase beside the bytes is what a reader would quote instead of the thing the team can defend."),
  NEITHER_CAPTURE_NOR_TESTIMONY: "an entry carries either an artifact_sha that resolves in the register or an account "
    + "with an author. Neither is an entry that asserts an exchange and offers no way "
    + "to check that it happened.",
  UNREGISTERED_ARTIFACT: "this hash names no capture in this store. Capture the artifact first (op=capture), or "
    + "record a named account instead — those are the two honest ways to hold an exchange.",
});

/** The module's ops (K3), as entries of the plane's one route map (plane R5: `routes` spreads them in, and
 *  control-plane's `dispatch` answers every store request over it). `viewer`, `author` and `proposer` are the control
 *  plane's stamps, read from the query, so a caller's own copy never wins.
 *  @param {Actions} a the host's instance @param {URL} url the request's address, its query read
 *  @param {unknown} body the request's decoded body (an object; any other value reads as none) */
export function actionsOps(a, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  /** @type {ActionsOpsBody} */
  const b = body && typeof body === "object" ? body : {};
  return {
    /* R103 (T48; N1040, K3147): this module's own arms only; the plane spreads `actionRecordsOps` (its R45) beside them. */
    actionmove: () => a.actionMove({ target: q("target"), to: q("to"), reason: q("reason"), resolution: q("resolution"),
                                     viewer: q("viewer"), author: q("author") }),
    actionlaws: () => a.actionLaws({ target: q("target") || b.target, laws: b.laws, viewer: q("viewer"), author: q("author") }),
    actionrisktier: () => a.actionRiskTier({ target: q("target") || b.target, tier: q("tier") ?? b.tier ?? null,
                                             reason: q("reason") ?? b.reason ?? null, viewer: q("viewer"), author: q("author") }),
    actioncorrespond: () => a.actionCorrespond({ target: q("target"), direction: q("direction"), at: q("at"),
      medium: q("medium"), party: q("party"), artifactSha: q("artifact_sha"), account: q("account"),
      quoteAmount: q("quote_amount"), quoteCurrency: q("quote_currency"), quoteBasis: q("quote_basis"),
      quoteAnswers: q("quote_answers"), quoteRevises: q("quote_revises"),
      stage: q("stage"), follows: q("follows"), outcome: q("outcome"), exemptions: q("exemptions"),
      dueBy: q("due_by"), dueCite: q("due_cite"),
      speaker: q("speaker") ?? b.speaker ?? "", officeStatus: b.office_status ?? q("office_status"),
      foundElsewhere: b.found_elsewhere ?? q("found_elsewhere"), minutes: b.minutes ?? q("minutes"),
      pressure: b.pressure ?? (q("pressure_kind") !== null || q("pressure_note") !== null
        ? { kind: q("pressure_kind") ?? "", note: q("pressure_note") ?? "" } : null),
      viewer: q("viewer"), author: q("author") }),
    /* R47: the action's creation as a promotion, its read and its list, with the stamps the control plane makes. */
    actioncreate: () => a.actionCreate({ document: typeof b.document === "string" ? b.document : null,
                                         viewer: q("viewer"), author: q("author") }),
    action: () => a.actionRead({ id: q("id") || q("target") || b.id || null, viewer: q("viewer"), now: q("now") }),
    actions: () => a.actionsFor({ determination: q("determination"), counterparty: q("counterparty"), state: q("state"),
                                  kind: q("kind"), after: q("after"), limit: q("limit"),
                                  proceeding: q("proceeding"), basis_void: q("basis_void"), follows: q("follows"),
                                  viewer: q("viewer") }),
    /* R62: the offices the record holds as custodian of or responsible for a subject, suggested; a read. */
    addresseesuggest: () => a.addresseeSuggest({ action: q("action") || b.action || null, subject: q("subject") || b.subject || null,
                                                 viewer: q("viewer") }),
    actionquotes: () => a.actionQuotes({ counterparty: q("counterparty"), request: q("request"), answers: q("answers"),
                                         viewer: q("viewer") }),
    /* R42 (N231): the kinds this instance accepts, a read for every signed-in class (the op's spec is the control
       plane's). */
    actionkinds: () => ({ ok: true, kinds: a.kinds() }),
    /* R92 (T45): the open items with an office, a read. */
    openitemswith: () => a.openItemsWith({ counterparty: b.counterparty ?? q("counterparty"), action: q("action") ?? b.action ?? null,
      viewer: q("viewer") }),
  };
}

/* R109 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  actionmove: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: "act.actionmove.does",
    fields: { accepts: ["target","to","reason","resolution"], requires: ["target","to","reason"] } },
  actionlaws: { classes: ["admin","member","probe"], mutating: true, weight: "reversible", description: "act.actionlaws.does",
    fields: { accepts: ["target","laws"], requires: ["target","laws"] } },
  actionrisktier: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: "act.actionrisktier.does",
    fields: { accepts: ["target","tier","reason"], requires: ["target","tier","reason"] } },
  actioncorrespond: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: "act.actioncorrespond.does",
    fields: { accepts: ["target","direction","at","medium","party","artifact_sha","account","quote_amount","quote_currency","quote_basis","quote_answers","quote_revises","stage","follows","outcome","exemptions","due_by","due_cite","speaker","office_status","found_elsewhere","minutes","pressure","pressure_kind","pressure_note"], requires: ["target","direction","at",["account","artifact_sha"]] } },
  actioncreate: { classes: ["admin","member","probe"], mutating: true, weight: "undetermined", description: localize("actions.declared.actioncreate", "creation: a member creates an action from its document, the same write as its promotion; acts on no existing bundle"),
    fields: { accepts: ["document"], requires: ["document"] } },
  addresseesuggest: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("actions.declared.addresseesuggest", "read: the offices the record holds as responsible for an action's subject on its date, as a suggestion; writes nothing"),
    fields: { accepts: ["action","subject"], requires: ["subject"] } },
});
