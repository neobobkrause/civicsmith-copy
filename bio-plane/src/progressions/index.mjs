/* progressions — a group's declared flow for one kind of happening, and the instances that thread real captured
 * documents through it (requirements: `build/requirements/progressions.md`; Content Framework §8.2). From the declared
 * flow and the documents threaded, the record derives on every read, and never stores, the instance's grade (its weakest
 * link), each required stage that is missing and not lawfully discharged, each missing stage that is overdue (counted
 * from the predecessor's own date on the local day, R16, R37), each stage holding more documents than it may, and each
 * placement out of order or past its term by the placements' own dates (R38, R32). The derived questions are aggregated one per (progression, stage), and a
 * member's recorded decision ages a question without hiding it (D-79).
 *
 * Extracted from the legacy modules (T5-6; K78, K102): `store.mjs` (the definition and its versions, FW-8, D-128; the
 * instances, FW-9; the exception documents, FW-10; the overdue clock, REC-8; the proposals feed, REC-6, REC-7, REC-184;
 * the per-capture read, REC-9; the progression arm of `proposeDispose`, REC-211, D-552), `schema.mjs` (the seven tables,
 * now `./schema.mjs`) and the check catalogue, `legacy-checks` (C-33.26, C-33.42, C-33.43, now `./checks.mjs`; the
 * shared act rows `NO_BASIS` and `NO_CITATION` are read from `record-grammar`, T19). The legacy code's comments
 * moved with it, shortened where they only restated the code. `proposeDispose`'s project-scoped arm and its class
 * bridge went to `queue` (map §5.1), which routes the progression shape of `op=proposedispose` here.
 *
 * REACHED as `progressionsOf(host, deps)` (K61): one instance per host (the Durable Object's `ctx`), created on the first
 * call with `deps`, returned to every later caller. At creation it declares its tables to record-core (R29, R42) and
 * registers its figures with record-core's `registerCounts` (R36). At load the module registers once as the connection
 * owner of "placed on a declared flow" (R40), answering from the instance last made.
 * `deps`:
 *   record       `recordOf(host)` unless a test passes its own: `transact`, `declareTable`.
 *   extraction   `extractionOf(host)`: a reading's date (`readingOf(sha).reading.at`), shown only as a bound (R16); a
 *                request naming no capture digest is answered by its export `noSha` (R63, R19; N285).
 *   provenance   `provenanceOf(host)`: a capture's registration (`homeOf(sha).registered`), shown only as a bound (R16).
 *   entities     `entitiesOf(host)`: `has(id)` (R7), `readEntity({entityId})` (R5), `strongestByCapture(id)` (R16); the
 *                grade order and `established` are its exports `gradeRank` (R33) and `isEstablished` (R34), and an
 *                unregistered entity is answered by its export `noSuchEntity` (R36, N208), a request naming none by
 *                its export `noEntity` (R37, N285).
 *   connections  `weakerGrade(a, b)`, its module-level export (connections R50).
 *   events       `eventsOf(host)`: `readEvent({eventId, viewer})` (an event's `when` and attestations, its R9, R26) and
 *                `datedFactsFor({captureSha, viewer})` (its R27): a stage document's own date (R37); its export
 *                `noSuchDatedFact` (R7; K1568 (3)) answers a dated fact not held for the capture (`deps.noSuchDatedFact`
 *                in tests).
 *   standards    `standardsOf(host)`: `standardRead({id, viewer})` and `inForceAt({standard, portion, date, viewer})`
 *                (its R5, R20): a basis naming a held standard (R39); its exports `noSuchStandard` (R17) and
 *                `portionUnknown` (K1563 (10)) answer for a standard or portion not held (`deps.portionUnknown` in tests).
 *   zoneOf       the time zone that governs, as `local-facts` governs it (its R2: the `time_zone` fact's governing value
 *                over the active profiles); default `governingZone(localFactsOf(host, {record}))`: the one governing
 *                `time_zone` that `factStatus` answers, else `{zone: null, why}` when none or several govern. Read
 *                lazily, each read.
 *   (R45: an `overdue_successor` finding's words are read by key through `setup-words`' `word(key, vars)`, layer 1.)
 *   now          the module's clock for the instants it writes, an ISO string (default: the wall clock).
 *   nowMs        the instance's configured clock for the overdue reads, a function answering milliseconds (R16),
 *                else `env.BIO_NOW_MS`, else the wall clock. `op=proposals` and `op=captureprogressions` read it and
 *                never a request's instant (R43). */

import { recordOf, perItem } from "../record-core/index.mjs";
import { viewerPredicate, listenerRefusal, MODULE_ORDER } from "../membership/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { extractionOf, noSha } from "../extraction/index.mjs";
import { entitiesOf, gradeRank, isEstablished, noSuchEntity, noEntity } from "../entities/index.mjs";
import { weakerGrade } from "../connections/index.mjs";
import { evaluateRule, overdueOn, compare, bounds, span, localDay, validAt } from "../civil-time/index.mjs";
import { localFactsOf } from "../local-facts/index.mjs";
import * as EVENTS from "../events/index.mjs";
import * as STANDARDS from "../standards/index.mjs";
import { registerOwner, BOUNDS } from "../connection-grammar/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { PROGRESSIONS_TABLES, migrateProgressions } from "./schema.mjs";
import { refusal, generic, notADisposition } from "./checks.mjs";

export { PROGRESSIONS_SCHEMA, PROGRESSIONS_TABLES } from "./schema.mjs";
export { PROGRESSION_CHECKS, GENERIC_CODES, DISPOSITIONS, notADisposition } from "./checks.mjs";

/** @import { RecordContext } from "../record-core/index.mjs" */
/** @import { SqlValue } from "../record-core/index.mjs" */
/** @import { SqlHandle, Row, Hid, Refusal as RecordRefusal, CountsSource, TableEntry, JsonValue } from "../record-core/index.mjs" */
/** @import { PerItemApplied, PerItemRefusal } from "../record-core/index.mjs" */
/** @import { Home, Storage as ProvenanceStorage } from "../provenance/index.mjs" */
/** @typedef {{ storage: ProvenanceStorage }} ProvenanceHost */
/** @import { HeldReading, ExtractionContext } from "../extraction/index.mjs" */
/** @import { NoShaRefusal } from "../extraction/checks.mjs" */
/** @import { LocalFacts, Governs } from "../local-facts/index.mjs" */
/** @import { WordReason } from "../setup-words/index.mjs" */
/** @import { DateTime, Reason, Due, Undetermined, Refusal as TimeRefusal } from "../civil-time/kinds.mjs" */
/** @import { ProgressionRefusal, GenericRefusal, NotADisposition, RefusalExtra } from "./checks.mjs" */
/** @import { ProgressionTable } from "./schema.mjs" */

/* ------------------------------------------------------------------ what the module reads from its providers */

/** @typedef {{ readonly sql: SqlHandle }} StorageDep the Durable Object storage this module reads its own tables through */
/**
 * The record-core services this module uses (record-core R21, R32, R63).
 * @typedef {Object} RecordDep
 * @property {<T>(fn: () => T) => T} transact
 * @property {(module: string, entries?: string | TableEntry | Array<string | TableEntry>) => ({ ok: true } | RecordRefusal)} declareTable
 * @property {(module: unknown, keys: unknown, counts: CountsSource) => ({ ok: true, module: string, keys: string[] } | RecordRefusal)} [registerCounts]
 */
/** @typedef {{ readingOf: (captureSha: unknown) => HeldReading | null }} ExtractionDep extraction's reading read (its R30) */
/** @typedef {{ homeOf: (captureSha: unknown) => Home | null }} ProvenanceDep provenance's capture home read */
/** @typedef {{ entity_id: string, kind: string, label: string }} EntityFacts an entity as entities' R5 read names it */
/** @typedef {{ ok?: boolean, found?: boolean, entity?: EntityFacts | null }} EntityRead what entities' `readEntity` answers, as read here: a found entity, none, or its `NO_ENTITY` refusal (`ok: false`, no entity) */
/** @typedef {{ bundle_id: string | null, grade: string }} Resolution a capture's strongest resolution to an entity (entities R16) */
/**
 * The entities services this module uses (entities R5, R7, R16).
 * @typedef {Object} EntitiesDep
 * @property {(entityId: string) => boolean} has
 * @property {(args: { entityId: string }) => (EntityRead | null)} readEntity
 * @property {(entityId: string) => Map<string, Resolution>} strongestByCapture
 */
/** @typedef {{ weakerGrade: (g1: string, g2: string) => string }} ConnectionsDep connections' weaker grade (its R50) */
/** @typedef {{ capture_sha?: SqlValue, dated_fact?: { capture_sha?: SqlValue } | null } | null} Attestation one record attesting an event: its capture as events' row holds it (compared to a placed capture, never read otherwise) */
/** @typedef {{ undetermined?: boolean, why?: string, precision?: string, value?: string, start?: string | null, zone?: string | null }} EventWhen an event's `when` (events R9); `start` is null for an open start */
/**
 * An event as events' R9 read holds it.
 * @typedef {Object} HeldEvent
 * @property {EventWhen | string | null} [when]
 * @property {Attestation[] | { items?: Attestation[] }} [attestations]
 * @property {string | WordReason} [why] a sentence, or events' keyed reason passed on as given
 */
/** @typedef {HeldEvent & { ok?: boolean, found?: boolean, event?: HeldEvent | null }} EventRead what events' `readEvent` answers, as read here */
/** @typedef {{ dated_fact_id?: string, upper_bound?: boolean, zone?: string | null, value: string, precision?: string }} DatedFact a dated fact (events R27) */
/** @typedef {DatedFact[] | { ok?: boolean, facts?: DatedFact[], dated_facts?: DatedFact[], items?: DatedFact[] }} DatedFactsRead events' `datedFactsFor` answer, as read here: its facts, or its `NO_SHA` refusal (`ok: false`, no facts, read as none) */
/**
 * The events services this module uses (events R9, R26, R27).
 * @typedef {Object} EventsDep
 * @property {(args: { eventId: string, viewer: string }) => (EventRead | null)} readEvent
 * @property {(args: { captureSha: string, viewer: string }) => DatedFactsRead} datedFactsFor
 */
/** @typedef {{ portion?: string | { path?: string | null } | null }} HeldStandard a standard as standards' R5 read holds it */
/** @typedef {HeldStandard & { ok?: boolean, found?: boolean, standard?: HeldStandard | string | null }} StandardRead standards' `standardRead` answer, as read here */
/** @typedef {{ ok?: boolean, state?: string, why?: string | WordReason, reason?: string }} InForceRead standards' `inForceAt` answer (its R20), as read here: `why` a sentence or a keyed reason passed on as given; only a sentence is shown (R39) */
/**
 * The standards services this module uses (standards R5, R20).
 * @typedef {Object} StandardsDep
 * @property {(args: { id: string, viewer: unknown }) => (StandardRead | null)} standardRead
 * @property {(args: { standard: string, portion: string | null, date: string, viewer: unknown }) => (InForceRead | null)} inForceAt
 */
/** @typedef {{ ok: boolean, reason: string, code: string, detail: string }} ProviderRefusal a refusal another module mints and this one hands on */
/** @typedef {(standardId: string, portion: string, extra: { portion_held: string | null }) => ProviderRefusal} PortionUnknown standards' `portionUnknown` */
/** @typedef {(datedFactId: string, extra: { stage_key: string, capture_sha: string }) => ProviderRefusal} NoSuchDatedFact events' `noSuchDatedFact` */
/** @typedef {string | { zone: string | null, why?: string | null } | null} ZoneAnswer the governing time zone, or none with why */
/**
 * The constructor's argument.
 * @typedef {Object} ProgressionsDeps
 * @property {StorageDep} storage
 * @property {RecordDep} record
 * @property {ExtractionDep} extraction
 * @property {ProvenanceDep} provenance
 * @property {EntitiesDep} entities
 * @property {ConnectionsDep} connections
 * @property {EventsDep | (() => EventsDep) | null} [events] a thunk is resolved on first use
 * @property {StandardsDep | (() => StandardsDep) | null} [standards] a thunk is resolved on first use
 * @property {(() => ZoneAnswer) | null} [zoneOf]
 * @property {PortionUnknown | null} [portionUnknown]
 * @property {NoSuchDatedFact | null} [noSuchDatedFact]
 * @property {{ readonly BIO_NOW_MS?: unknown } | null} [env]
 * @property {(() => string) | null} [now]
 * @property {(() => unknown) | null} [nowMs]
 */

/**
 * `progressionsOf`'s `deps`: each provider a test may pass its own of; the others are made on the host.
 * @typedef {Object} ProgressionsOptions
 * @property {StorageDep} [storage]
 * @property {RecordDep} [record]
 * @property {ExtractionDep} [extraction]
 * @property {ProvenanceDep} [provenance]
 * @property {EntitiesDep} [entities]
 * @property {ConnectionsDep} [connections]
 * @property {EventsDep | (() => EventsDep) | null} [events]
 * @property {StandardsDep | (() => StandardsDep) | null} [standards]
 * @property {(() => ZoneAnswer) | null} [zoneOf]
 * @property {PortionUnknown | null} [portionUnknown]
 * @property {NoSuchDatedFact | null} [noSuchDatedFact]
 * @property {{ readonly BIO_NOW_MS?: unknown } | null} [env]
 * @property {(() => string) | null} [now]
 * @property {(() => unknown) | null} [nowMs]
 */
/** @typedef {RecordContext & ProvenanceHost & ExtractionContext} ProgressionsHost the Durable Object's state, its storage read by each provider made on it */

/* ------------------------------------------------------------------ this module's own rows */

/** @typedef {{ progression_key: string, label: string, note: string | null, declared_by: string | null, at: string | null }} DefRow a `progression_defs` row */
/**
 * A stage of a declared flow: a `progression_stages` (or `progression_stage_versions`) row, or a declaration's stage.
 * @typedef {{ stage_key: string, stage_no: number, label: string | null, after_stage: string | null, cardinality: string,
 *             within_interval: string | null, required: string }} Stage
 */
/** @typedef {{ basis_statement: string | null, basis_citation: string | null, basis_standard: string | null, basis_portion: string | null }} BasisCols */
/** @typedef {BasisCols & { version: number }} VersionHeadRow */
/** @typedef {BasisCols & { version: number, declared_by: string | null, at: string | null }} VersionRow */
/** @typedef {BasisCols & { label: string, note: string | null, declared_by: string | null, at: string | null, basis: BasisView }} VersionDefRow */
/** @typedef {{ c: number }} CountRow */
/** @typedef {{ v: number | null }} MaxRow */
/** @typedef {{ at: string | null }} AtRow */
/**
 * A placement as stored (`progression_instances`, `progression_thread_placements`).
 * @typedef {{ stage_key: string, capture_sha: string, bundle_id: string | null, grade: string, event_id?: string | null,
 *             dated_fact_id?: string | null }} PlacementRow
 */
/** @typedef {PlacementRow & { threaded_by?: string | null, at?: string | null }} InstanceRow */
/** @typedef {PlacementRow & { version: number }} ThreadPlacementRow */
/** @typedef {PlacementRow & { progression_key: string, entity_id: string }} NeighbourRow */
/** @typedef {{ version: number, threaded_by: string | null, at: string | null }} ThreadHeadRow */
/** @typedef {{ bundle_id: string | null, reason: string, citation: string, declared_by: string | null, at: string | null }} ExceptionFields */
/** @typedef {ExceptionFields & { stage_key: string, capture_sha: string }} ExceptionRow */
/** @typedef {ExceptionRow & { version: number }} ExceptionVersionRow */
/** @typedef {{ stage_key: string, state: string, reason: string, decided_by: string, at: string | null, definition_version: number | null }} DispositionRow */
/** @typedef {DispositionRow & { progression_key: string }} FeedDispositionRow */
/** @typedef {{ progression_key: string, entity_id: string }} PairRow */
/** @typedef {{ progression_key: string, entity_id: string, stage_key: string }} PlacedStageRow */
/** @typedef {{ stage_key: string, within_interval: string | null }} WithinRow */
/** @typedef {{ stage_key: string, stage_no: number }} StageNoRow */
/** @typedef {{ progression_key: string }} KeyRow */
/** @typedef {{ entity_id: string, progression_key: string }} EntityKeyRow */
/** @typedef {{ name: string }} ColumnRow */

/* ------------------------------------------------------------------ what the module answers */

/** @typedef {{ date: string | null, state: string, why: string }} InForceView R39: whether a basis's standard is in force on the read's day */
/** @typedef {{ standard: string, portion: string | null, in_force?: InForceView }} BasisStandardView */
/** @typedef {{ statement: string | null, citation: string | null, stated: boolean, standard: BasisStandardView | null }} BasisView R5: a definition's basis */
/** @typedef {{ ok?: undefined, standard: string, portion: string | null }} BasisStandard R39: a basis naming a held standard */
/**
 * R1–R4: what a declaration takes (`op=progressiondefine`'s body, the declarer stamped by the control plane).
 * @typedef {{ progressionKey?: unknown, label?: unknown, note?: unknown, stages?: unknown, declaredBy?: unknown,
 *             basis?: unknown, citation?: unknown, viewer?: unknown }} DefineArgs
 */
/** @typedef {{ key?: unknown, stageKey?: unknown, label?: unknown, after?: unknown, afterStage?: unknown, cardinality?: unknown, within?: unknown, required?: unknown }} StageArgs one stage as a declaration names it */
/** @typedef {{ statement?: unknown, standard?: unknown, portion?: unknown }} BasisArgs R39: a basis naming a standard */
/** @typedef {DefRow & { stages: Stage[], version: number, version_recorded: boolean, basis: BasisView }} CurrentDefinition */
/** @typedef {{ version: number, at: string | null }} DefinitionVersion REC-184: the current version and the instant it came to stand */
/**
 * R1–R4: a declaration's answer.
 * @typedef {{ ok: true, progression_key: string, label: string, stage_count: number, stages: Stage[], declared_by: string | null,
 *             at: string | null, version: number, unchanged: boolean, basis: BasisView, prior_version: number | null }} Declared
 */
/** @typedef {{ version: number, declared_by: string | null, at: string | null, basis: BasisView }} VersionView one version held */
/**
 * R5: a definition read.
 * @typedef {{ ok: true, progression_key: string, found: false, stages: never[] }
 *   | { ok: true, progression_key: string, found: true, label: string, note: string | null, declared_by: string | null,
 *       at: string | null, version: number, current: boolean, current_version: number, basis: BasisView, version_count: number,
 *       versions: VersionView[], stage_count: number, stages: Stage[] }} ProgressionRead
 */
/** @typedef {{ stage_key: string, capture_sha: string, bundle_id: string | null, grade: string, event_id: string | null, dated_fact_id: string | null }} Placement */
/** @typedef {{ own_date: DateTime | null, own_date_source: string, own_date_ref: string | null, own_date_why: string | null }} OwnDate R37 */
/** @typedef {Placement & OwnDate} PlacedDocument */
/** @typedef {ExceptionFields & { capture_sha: string }} ExceptionDocument */
/** @typedef {{ stage_key: string | null, capture_sha: string, own_date: DateTime | null, own_date_source: string }} PairShown */
/** @typedef {{ key: string, vars: { interval: string | null | undefined, n: number | null, date?: string }, lead: { key: string, vars: {} }, words: string }} Says R45, R49 */
/**
 * R12: the decision on a finding.
 * @typedef {{ state: string, reason: string, decided_by: string, at: string | null, definition_version: number | null,
 *             definition_version_state: string, applies: boolean, applies_because: string }} FindingDisposition
 */
/**
 * A derived finding (R11, R31, R32, R38; overdue R16), with its decision once read (R12, R46).
 * @typedef {Object} Finding
 * @property {string} kind
 * @property {string} stage_key
 * @property {string | null} stage_label
 * @property {string} required
 * @property {string | null} after_stage
 * @property {number} definition_version
 * @property {boolean} [dischargeable]
 * @property {string | null} grade
 * @property {boolean} grade_determined
 * @property {string} detail
 * @property {string} [cardinality]
 * @property {number} [document_count]
 * @property {PairShown[]} [placements]
 * @property {string | null | undefined} [within_interval]
 * @property {string} [term_ends]
 * @property {Says | null} [says]
 * @property {FindingDisposition | null} [disposition]
 * @property {string} [state]
 */
/**
 * R16: an overdue successor finding.
 * @typedef {Finding & { predecessor_stage: string, predecessor_dates: Array<{ capture_sha: string, own_date: DateTime | null, own_date_source: string }>,
 *             overdue: boolean | "undetermined", deadline: string | null, deadline_earliest: string | null, bounds?: CaptureBoundOf[],
 *             why?: string | Reason | null, deadline_zone?: string, predecessor_at?: string | null, overdue_by?: { amount: number | null, unit: string },
 *             overdue_by_ms?: number, says: Says }} OverdueFinding
 */
/** @typedef {{ kind: string, stage_key: string, stage_label: string | null, required: string, after_stage: string | null, definition_version: number, documents: ExceptionDocument[], detail: string }} Discharge */
/**
 * R32, R38: a junction check the dates do not settle.
 * @typedef {{ kind: string, stage_key: string, stage_label: string | null, required: string, after_stage: string | null,
 *             definition_version: number, placements: PairShown[], why: string | Reason, within_interval?: string | null }} UndeterminedCheck
 */
/** @typedef {{ from_stage: string, to_stage: string, a_grade: string, b_grade: string, grade: string }} ChainLink R10 */
/**
 * R10: one stage of an instance.
 * @typedef {{ stage_key: string, label: string | null, after_stage: string | null, cardinality: string, required: string,
 *             present: boolean, document_count: number, grade: string | null, discharged: boolean, exception_count: number,
 *             exceptions: ExceptionDocument[], documents: PlacedDocument[] }} StageView
 */
/** @typedef {{ version: number, version_recorded: boolean, threaded_by: string | null, at: string | null, placements: Placement[] }} Thread R8 */
/**
 * R9–R13: an instance read.
 * @typedef {Object} Instance
 * @property {true} ok
 * @property {string} progression_key
 * @property {string} entity_id
 * @property {boolean} found
 * @property {boolean} defined
 * @property {string} [detail]
 * @property {number} [definition_version]
 * @property {string} [label]
 * @property {EntityFacts | null} [entity]
 * @property {string | null} [grade]
 * @property {boolean} [grade_determined]
 * @property {boolean} [established]
 * @property {number} [stage_count]
 * @property {number} [placed_count]
 * @property {ChainLink[]} [chain]
 * @property {StageView[]} [stages]
 * @property {Finding[]} [findings]
 * @property {number} [finding_count]
 * @property {Discharge[]} [discharges]
 * @property {number} [discharge_count]
 * @property {UndeterminedCheck[]} [undetermined_checks]
 * @property {string | null} [zone]
 * @property {string | null} [zone_why]
 * @property {number} [open_finding_count]
 * @property {Thread[]} [threads]
 * @property {number | null} [thread_version]
 */
/** @typedef {{ capture_sha: string, own_date_why: string | null, bound: { at: string, from: string } | null }} CaptureBoundOf R16: a capture date shown as a bound */
/** @typedef {{ earliest: DateTime, latest: DateTime, undetermined?: undefined }} Deadline */
/** @typedef {{ undetermined: true, bounds: CaptureBoundOf[], why: string }} DeadlineUndetermined */
/**
 * R16: one clock of a missing stage.
 * @typedef {{ finding: Finding, within_interval: string | null | undefined, interval: Interval, predecessor_stage: string, predecessor_no: number | null,
 *             documents: PlacedDocument[], deadline: Deadline | DeadlineUndetermined }} Clock
 */
/** @typedef {{ amount: number, unit: string }} Interval R16: a parsed `within` */
/** @typedef {{ state: string, why: string | Reason | null, wakes: number[] }} Judgement R16 */
/** @typedef {{ module: string, fn: (e: ThreadedEvent) => unknown, rank: number, seq: number }} ThreadListener R33 */
/** @typedef {{ progressionKey: string, entityId: string, readonly nextDeadline?: number | null }} ThreadedEvent R33: what a thread listener is told */
/** @typedef {{ progressionKey?: unknown, entityId?: unknown, placements?: unknown, threadedBy?: unknown, viewer?: unknown }} ThreadArgs R6–R8: what a thread takes */
/** @typedef {{ stage?: unknown, stageKey?: unknown, captureSha?: unknown, capture_sha?: unknown, event?: unknown, eventId?: unknown, datedFact?: unknown, datedFactId?: unknown }} PlacementArgs one placement as a thread names it */
/** @typedef {{ ok?: undefined, event_id: string | null, dated_fact_id: string | null }} OwnDateNamed R37: the event and dated fact a placement names */
/** @typedef {Instance & { threaded: number, threaded_by: string | null, at: string }} Threaded R6–R8: a thread's answer, its receipt a read */
/** @typedef {{ progressionKey?: unknown, entityId?: unknown, viewer?: unknown }} InstanceArgs R9–R13 */
/** @typedef {{ set?: unknown, limit?: unknown, after?: unknown, viewer?: unknown }} InstancesArgs R44 */
/**
 * R44: one matter followed through a progression.
 * @typedef {{ progression_key: string, label: string | undefined, definition_version: number | undefined, entity_id: string,
 *             thread_version: number | null, stage_count: number | undefined, placed_count: number | undefined, grade: string | null | undefined,
 *             grade_determined: boolean | undefined, established: boolean | undefined, finding_count: number,
 *             open_finding_count: number | undefined, next_deadline: string | null }} InstanceSummary
 */
/** @typedef {{ ok: false, reason: string, code: string, detail: string }} Unreadable R44, R48: a read that could not be made */
/** @typedef {{ ok: true, count: number, items: InstanceSummary[], limit: number, truncated: boolean, next?: string }} InstancesPage R44 */
/** @typedef {{ limit?: unknown, after?: unknown, viewer?: unknown }} ListArgs R48 */
/** @typedef {{ progression_key: string, label: string, current_version: number, stage_count: number, stages: Stage[] }} ListedProgression R48 */
/** @typedef {{ ok: true, count: number, items: ListedProgression[], limit: number, truncated: boolean, next?: string }} ProgressionsPage R48 */
/**
 * R14: what an exception document takes.
 * @typedef {{ progressionKey?: unknown, entityId?: unknown, stageKey?: unknown, stage?: unknown, captureSha?: unknown, capture_sha?: unknown,
 *             reason?: unknown, citation?: unknown, declaredBy?: unknown, viewer?: unknown }} DischargeArgs
 */
/**
 * R14: an exception document's answer, its receipt a read.
 * @typedef {Instance & { discharged_stage: string, exception_document: string, reason: string, citation: string,
 *             declared_by: string | null, at: string, exception_version: number }} Discharged
 */
/** @typedef {{ version: number, bundle_id: string | null, reason: string, citation: string, declared_by: string | null, at: string | null }} ExceptionVersion R15 */
/** @typedef {ExceptionRow & { version: number, versions: ExceptionVersion[] }} ExceptionHeld R15 */
/** @typedef {{ ok: true, progression_key: string, entity_id: string, exception_count: number, exceptions: ExceptionHeld[] }} ExceptionsRead R15 */
/** @typedef {{ zone: string | null, why: string | null }} Zone R16: the governing zone, or none with why */
/** @typedef {{ overdue_count: number, next_deadline: number | null, next_deadline_at: string | null }} OverdueScan R17 */
/**
 * R20: a recorded decision's version view.
 * @typedef {{ definition_version: number | null, definition_version_state: string, current_definition_version: number | null,
 *             applies: boolean, applies_because: string }} DispositionVersion
 */
/** @typedef {FeedDispositionRow & DispositionVersion} FeedDisposition */
/**
 * R18: one instance of a missing stage, on its proposal.
 * @typedef {{ entity_id: string, entity_label: string | null, progression_key: string, definition_version: number | undefined,
 *             grade: string | null, grade_determined: boolean, overdue: boolean | "undetermined", deadline: string | null }} ProposalInstance
 */
/**
 * R18 (D-79): one proposal per (progression, stage).
 * @typedef {Object} Proposal
 * @property {string} key
 * @property {string} progression_key
 * @property {string | undefined} progression_label
 * @property {string} stage_key
 * @property {string | null} stage_label
 * @property {string} required
 * @property {number | undefined} definition_version
 * @property {string} surfaced_by
 * @property {number} overdue_count
 * @property {ProposalInstance[]} instances
 * @property {number} overdue_undetermined_count
 * @property {FindingDisposition | null} prior_disposition
 * @property {number} [n]
 * @property {boolean} [grade_determined]
 * @property {string | null} [grade]
 * @property {boolean} [overdue]
 * @property {string[]} [kinds]
 */
/**
 * R18: an instance with an open finding.
 * @typedef {{ progression_key: string, progression_label: string | undefined, definition_version: number | undefined, entity_id: string,
 *             entity_label: string | null, findings: Array<Finding & { state: string }> }} FeedInstance
 */
/**
 * R18: a decision as the feed lists it.
 * @typedef {{ key: string, progression_key: string, stage_key: string, state: string, reason: string, decided_by: string, at: string | null,
 *             definition_version: number | null, definition_version_state: string, current_definition_version: number | null,
 *             applies: boolean, applies_because: string }} FeedDecision
 */
/**
 * R18: the proposals feed.
 * @typedef {{ ok: true, instances: FeedInstance[], proposals: Proposal[], dispositions: FeedDecision[], instance_count: number,
 *             proposal_count: number, disposition_count: number }} Feed
 */
/** @typedef {Finding & { established: boolean, needs_confirmation: boolean, disposition: FindingDisposition | null, state: string }} CaptureFinding R19 */
/**
 * R19: one (progression, entity, stage) at which a capture is placed.
 * @typedef {{ progression_key: string, progression_label: string | undefined, definition_version: number | undefined, entity_id: string,
 *             entity_label: string | null, stage_key: string, stage_label: string | null, findings: CaptureFinding[], finding_count: number,
 *             open_finding_count: number }} CaptureInstance
 */
/** @typedef {{ ok: true, capture_sha: string, count: number, instances: CaptureInstance[] }} CaptureProgressions R19 */
/** @typedef {{ from: string | null, to: string | null, precision: string, zone: string }} Validity R40: a connection's validity */
/**
 * R40: one connection "placed on a declared flow".
 * @typedef {{ id: string, from: string | null, to: string, kind: string, owner: string, valid: Validity,
 *             evidence: Array<{ source: string, bundle_id: string | null, progression_key: string, stage_key: string }>,
 *             grade: { assertion: string, ends: string[] }, derived: null, progression_key: string, stage_key: string,
 *             definition_version: number | undefined, own_date_source: string, undetermined?: { why: string | Reason } }} Placed
 */
/** @typedef {{ node?: unknown, kinds?: unknown, at?: unknown, page?: unknown, viewer?: unknown, scope?: unknown }} NeighboursArgs R40: connection-grammar's read, as this owner is handed it */
/** @typedef {{ refused: string, why: string | Reason }} NeighboursRefused R40 */
/** @typedef {{ items: Placed[], next?: number, hub?: { set_size: number, why: string } }} NeighboursPage R40 */
/**
 * R21, R22: what a disposition takes.
 * @typedef {{ progressionKey?: unknown, stageKey?: unknown, key?: unknown, to?: unknown, state?: unknown, reason?: unknown,
 *             definitionVersion?: unknown, decidedBy?: unknown, items?: unknown }} DisposeArgs
 */
/**
 * R21, R22: a recorded disposition.
 * @typedef {{ ok: true, key: string, progression_key: string, stage_key: string, to: string, state: string, reason: string,
 *             decided_by: string, at: string, bundle: null, definition_version: number }} Disposed
 */
/**
 * K3: the ops whose handlers live here, each answering its act's answer.
 * @typedef {Object} ProgressionOps
 * @property {() => Declared | ProgressionRefusal | GenericRefusal | ProviderRefusal} progressiondefine
 * @property {() => ProgressionRead | ProgressionRefusal | GenericRefusal} progression
 * @property {() => ProgressionsPage | Unreadable} progressions
 * @property {() => Promise<Threaded | ProgressionRefusal | GenericRefusal | ProviderRefusal>} thread
 * @property {() => Instance | GenericRefusal | ProviderRefusal} instance
 * @property {() => Discharged | ProgressionRefusal | GenericRefusal | ProviderRefusal} discharge
 * @property {() => ExceptionsRead | GenericRefusal | ProviderRefusal} exceptions
 * @property {() => InstancesPage | ProgressionRefusal | Unreadable} instances
 * @property {() => Feed} proposals
 * @property {() => CaptureProgressions | NoShaRefusal} captureprogressions
 */

/** The closed vocabulary of stage requiredness (Framework §8.2). Held here since the extraction (K78 (3)); `affordances`
 *  publishes it and re-exports it from here when its own job runs (N49). */
/** @type {readonly string[]} */
export const STAGE_REQUIREDNESS = Object.freeze(["always", "usually", "sometimes", "never", "unless_exception"]);
/** R21: a reason's bound, the restricted frontmatter grammar's edge reason (160 characters, no quote, backslash or
 *  line break). */
/** @type {number} */
export const DISPOSITION_REASON_MAX = 160;
/** R2, R14: the bounds a declaration and an exception document are kept to. */
/** @type {number} */
export const NOTE_MAX = 1000, BASIS_MAX = 4000, CITATION_MAX = 2000, REASON_MAX = 4000;

/* Which requiredness values fire a missing-predecessor finding: a DIFFERENT set from the vocabulary, and deliberately
   not published beside it (it is DEC-9's policy, not a word a member declares). `unless_exception` fires when no
   exception document discharges it (R11, DEC-9 as ruled by K102). */
const REQUIRED_FIRES = new Set(["always", "usually", "unless_exception"]);
/* R31: the cardinalities that allow at most one document. */
const SINGLE = new Set(["1", "0..1"]);
/* R22: the per-item set form of `disposeProposal` (C-75): the identity of an item, and the fields a set shares. */
const DISPOSE_ITEM_KEYS = [["key"], ["progressionKey", "stageKey"]];
const DISPOSE_SHARED_KEYS = ["to", "reason", "definitionVersion"];

/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" ? v.trim() : "");

/* R44: the bounds of one `instancesFor` read: the entity set a caller may name, and a page's size. */
const INSTANCES_SET_MAX = 200, INSTANCES_LIMIT_DEFAULT = 50, INSTANCES_LIMIT_MAX = 200;

/* R5: a definition's basis as it reads back. `stated: false` is a version written before versions were kept, or a first
   version declared before a first declaration had to state its basis (DEC-88, T22): the record says it holds none
   rather than inventing one. */
/** @param {string | null | undefined} statement @param {string | null | undefined} citation @param {string | null} [standard] @param {string | null} [portion] @returns {BasisView} */
const basisView = (statement, citation, standard = null, portion = null) =>
  ({ statement: statement ?? null, citation: citation ?? null, stated: statement != null,
     standard: standard ? { standard, portion: portion ?? null } : null });

/* R20: does a recorded decision GOVERN the definition in force? It applies to the version it judged and to no later one.
   A row written before the version was recorded applies only while the definition has not been declared again since
   the decision (the definition's instant strictly before the decision's); a missing or equal instant does not apply,
   because which came first is not in the record. Never back-fills the row. */
/**
 * @param {{ definition_version: number | null, at: string | null }} d
 * @param {DefinitionVersion | null | undefined} cur
 * @returns {DispositionVersion}
 */
function dispositionVersionView(d, cur) {
  const recorded = d.definition_version != null;
  const current = cur ? cur.version : null;
  /** @type {boolean} */
  let applies;
  /** @type {string} */
  let because;
  if (!cur) { applies = false; because = "definition_not_declared"; }
  else if (recorded) {
    applies = Number(d.definition_version) === current;
    because = applies ? "decided_against_current_version" : "decided_against_earlier_version";
  } else if (cur.at == null || d.at == null || String(cur.at) === String(d.at)) {
    applies = false; because = "version_not_recorded_order_undetermined";
  } else if (String(cur.at) > String(d.at)) { applies = false; because = "version_not_recorded_definition_declared_since"; }
  else { applies = true; because = "version_not_recorded_definition_not_declared_since"; }
  return { definition_version: recorded ? Number(d.definition_version) : null,
           definition_version_state: recorded ? "recorded" : "not recorded",
           current_definition_version: current, applies, applies_because: because };
}

/* R46: a finding's state is the state of the decision that applies to it (R20), else `open`: no decision, or one that
   judged an earlier version of the declared flow. */
/** @param {FindingDisposition | null} disposition @returns {string} */
const stateOf = (disposition) => (disposition && disposition.applies ? disposition.state : "open");
/** @template {Finding} F @param {F} f @param {FindingDisposition | null} disposition @returns {F & { disposition: FindingDisposition | null, state: string }} */
const withState = (f, disposition) => ({ ...f, disposition, state: stateOf(disposition) });

/* R12 (D-552): the decision rides on the finding it judged, on every read that publishes the finding; it never filters. */
/** @param {DispositionRow} d @param {DefinitionVersion | null} cur @returns {FindingDisposition} */
function dispositionOnFinding(d, cur) {
  const v = dispositionVersionView(d, cur);
  return { state: d.state, reason: d.reason, decided_by: d.decided_by, at: d.at,
           definition_version: v.definition_version, definition_version_state: v.definition_version_state,
           applies: v.applies, applies_because: v.applies_because };
}

/* R16: a member-declared `within` read as `<n> day|week|month|year` (plural allowed), or null. Anything else ("before
   the meeting") is never overdue: no deadline is invented. */
const WITHIN_RE = /^(\d+)\s*(day|days|week|weeks|month|months|year|years)$/i;
/** @param {unknown} within a stage's `within` as declared @returns {Interval | null} */
export function readInterval(within) {
  if (typeof within !== "string") return null;
  const m = within.trim().match(WITHIN_RE);
  if (!m) return null;
  const n = parseInt(String(m[1]), 10);
  if (!Number.isSafeInteger(n) || n <= 0) return null;
  const unit = String(m[2]).toLowerCase().replace(/s$/, "") + "s";
  return { amount: n, unit };
}

/* R16: the interval as the rule `civil-time` counts (its R9, R13): days and weeks as local calendar days, months and
   years by the calendar, never as fixed 86,400,000 ms days. */
/** @param {Interval} iv @param {string | null | undefined} within */
function intervalRule(iv, within) {
  const base = { rule: `within ${within}`, citation: null, starts: "act", direction: "forward" };
  if (iv.unit === "days") return { ...base, units: "days", amount: iv.amount, count: "calendar" };
  if (iv.unit === "weeks") return { ...base, units: "days", amount: 7 * iv.amount, count: "calendar" };
  return { ...base, units: iv.unit, amount: iv.amount };
}

/* An instant as `record-grammar`'s ISO_TS_RE writes one (no milliseconds), the form `civil-time` reads. */
/** @param {number} ms @returns {string} */
const instantOf = (ms) => new Date(Math.floor(ms / 1000) * 1000).toISOString().replace(".000Z", "Z");
/* The span end of a date-time, as milliseconds (the first instant after it), or null. */
/** @param {DateTime} dt @returns {number | null} */
const endMs = (dt) => {
  /** @type {{ refused?: string, why?: string, earliest?: string | null, latest?: string | null }} the refusal or the bounds */
  const b = bounds(dt);
  return b && typeof b.latest === "string" ? Date.parse(b.latest) : null; };
/* The later of two date-times by their span ends (R16: a body is overdue only after the latest). */
/** @param {DateTime | null} a @param {DateTime | null} b @returns {DateTime | null} */
const later = (a, b) => (a === null ? b : b === null ? a : (Number(endMs(b)) > Number(endMs(a)) ? b : a));
/** @param {DateTime | null} dt @returns {string} */
const dateText = (dt) => (dt ? `${dt.value} (${dt.precision}${dt.zone ? `, ${dt.zone}` : ""})` : "none");

/* The members' word for the one connection kind this module owns (R40; K1486), and its id. */
/** @type {string} */
export const PLACED_KIND = "placed_on_flow";
/** @type {ReadonlyArray<Readonly<{ kind: string, word: string, class: string }>>} */
export const PLACED_KINDS = Object.freeze([Object.freeze({ kind: PLACED_KIND, word: word("progressions.placed_declared_flow"), class: "evidentiary" })]);
/* R37, R40: own dates are read with the group's whole sight, so a finding is the same for every reader (R13); only
   bundle ids are withheld, by the reader's own sight. */
const GROUP_SIGHT = "class:member";

/* A stored placement as every read shows it: the document, its bundle and grade, and the event or dated fact the member
   named for its own date (R37), or null. */
/** @param {PlacementRow} p @returns {Placement} */
const placementOf = (p) => ({ stage_key: p.stage_key, capture_sha: p.capture_sha, bundle_id: p.bundle_id, grade: p.grade,
                              event_id: p.event_id ?? null, dated_fact_id: p.dated_fact_id ?? null });

/* events' answers read as lists, whatever the list is named (its R27: a capture's dated facts in extent order). */
/**
 * @template E
 * @param {E[] | { items?: E[], facts?: E[], dated_facts?: E[] } | null | undefined} a
 * @param {...("items" | "facts" | "dated_facts")} names
 * @returns {E[]}
 */
const listOf = (a, ...names) => (Array.isArray(a) ? a : a && typeof a === "object"
  ? names.map((n) => a[n]).find(Array.isArray) || [] : []);

export class Progressions {
  /** @param {ProgressionsDeps} deps */
  constructor({ storage, record, extraction, provenance, entities, connections, events = null, standards = null,
                zoneOf = null, portionUnknown = null, noSuchDatedFact = null, env = null, now = null, nowMs = null }) {
    /** @type {StorageDep} */
    this.storage = storage;
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordDep} */
    this.record = record;
    /** @type {ExtractionDep} */
    this.extraction = extraction;
    /** @type {ProvenanceDep} */
    this.provenance = provenance;
    /** @type {EntitiesDep} */
    this.entities = entities;
    /** @type {ConnectionsDep} */
    this.connections = connections;
    /* events and standards may be thunks, resolved on first use (their factories construct their own modules) */
    /** @type {EventsDep | (() => EventsDep) | null} */
    this.eventsDep = events;
    /** @type {StandardsDep | (() => StandardsDep) | null} */
    this.standardsDep = standards;
    /** @type {() => ZoneAnswer} */
    this.zoneOf = typeof zoneOf === "function" ? zoneOf : () => null;
    /* standards' `portionUnknown` (K1563 (10)); a test passes one coded to its requirements until standards merges */
    /** @type {PortionUnknown} */
    this.portionUnknown = typeof portionUnknown === "function" ? portionUnknown : (...a) => STANDARDS.portionUnknown(...a);
    /* events' `noSuchDatedFact` (its R7; K1568 (3)); a test passes one coded to its requirements until events merges */
    /** @type {NoSuchDatedFact} */
    this.noSuchDatedFact = typeof noSuchDatedFact === "function" ? noSuchDatedFact : (...a) => EVENTS.noSuchDatedFact(...a);
    /** @type {{ readonly BIO_NOW_MS?: unknown } | null} */
    this.env = env;
    /** @type {() => string} */
    this.now = typeof now === "function" ? now : () => new Date().toISOString();
    /** @type {(() => unknown) | null} */
    this.clockMs = typeof nowMs === "function" ? nowMs : null;
    /** @type {ThreadListener[]} R33: in the modules' total order */
    this.threadListeners = [];
  }

  /** @returns {EventsDep | null} */
  get events() { if (typeof this.eventsDep === "function") this.eventsDep = this.eventsDep(); return this.eventsDep; }
  /** @returns {StandardsDep | null} */
  get standards() { if (typeof this.standardsDep === "function") this.standardsDep = this.standardsDep(); return this.standardsDep; }

  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null | undefined} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? r[0] : null; }
  /** @param {string} g @returns {number | undefined} */
  #rank(g) { return gradeRank[g]; }

  /** The module's tables, with the migration an earlier store's shape needs (REC-184's column). @returns {void} */
  migrate() { migrateProgressions(this.sql); }

  /** R36: the figures `registerCounts` (record-core R63) asks for, in this order, each with its table and the bundle
   *  column it is keyed on (null: none). */
  /** @type {ReadonlyArray<readonly [string, string, string | null]>} */
  static FIGURES = Object.freeze(/** @type {Array<[string, string, string | null]>} */ ([
    ["progressionDefs", "progression_defs", null], ["progressionStages", "progression_stages", null],
    ["progressionDefVersions", "progression_def_versions", null],
    ["progressionStageVersions", "progression_stage_versions", null],
    ["progressionInstances", "progression_instances", "bundle_id"],
    ["progressionExceptions", "progression_exceptions", "bundle_id"],
    ["proposalDispositions", "proposal_dispositions", null],
  ]).map((f) => Object.freeze(f)));
  /** @type {readonly string[]} */
  static COUNT_KEYS = Object.freeze(Progressions.FIGURES.map(([k]) => k));

  /** R36: this module's figures for `op=stats` and purge's proof, as the legacy store's `#counts` took them: with `hid`
   *  (`{sql, args}`, the bundles the caller may not see) a figure keyed on a bundle column leaves out the rows whose
   *  column names a bundle in it, a row naming none still counted; a figure with no such column, or no `hid`, counts
   *  every row. Synchronous; writes nothing. */
  /** @param {Hid | null} [hid] @returns {{ [figure: string]: number }} */
  counts(hid = null) {
    const hidden = hid !== null && typeof hid === "object" && typeof hid.sql === "string";
    const args = hidden && Array.isArray(hid.args) ? hid.args : [];
    /** @type {{ [figure: string]: number }} */
    const out = {};
    for (const [key, table, column] of Progressions.FIGURES) {
      /* `COALESCE(k, '')`: a NULL key names no bundle, and `NULL NOT IN (…)` is NULL — the row would be dropped. */
      const keyed = hidden && column !== null;
      out[key] = /** @type {CountRow} */ (this.#one(`SELECT count(*) AS c FROM ${table}${keyed ? ` WHERE COALESCE(${column}, '') NOT IN ${hid.sql}` : ""}`,
                           ...(keyed ? args : []))).c;
    }
    return out;
  }

  /* R16: now is the caller's instant (milliseconds; an absent value is null or "", never the epoch), else the instance's
     configured clock, else the wall clock. */
  /** @param {unknown} [explicit] milliseconds; null, undefined and "" are none @returns {number} */
  nowMs(explicit) {
    if (explicit !== undefined && explicit !== null && explicit !== "") {
      const e = Number(explicit);
      if (Number.isFinite(e) && e >= 0) return e;
    }
    if (this.clockMs) { const c = Number(this.clockMs()); if (Number.isFinite(c) && c >= 0) return c; }
    /* an unset or empty setting falls through too: `Number(null)` and `Number("")` are 0, the epoch */
    const raw = this.env ? this.env.BIO_NOW_MS : undefined;
    const v = raw === undefined || raw === null || raw === "" ? NaN : Number(raw);
    if (Number.isFinite(v) && v >= 0) return v;
    return Date.now();
  }

  /* R13, R15: a bundle id is withheld from a viewer who may not see it: membership's one predicate (its R43) over
     record-core's `bundles` read contract (its R37). An absent or unrecognised viewer sees nothing. */
  /** @param {unknown} viewer @returns {(id: string | null | undefined) => string | null} */
  #redactor(viewer) {
    const gate = viewerPredicate(viewer);
    if (gate.scope === "member") return (id) => id ?? null;
    if (gate.scope === "DENY") return (id) => (id ? null : id ?? null);
    /** @type {Map<string, boolean>} */
    const memo = new Map(/** @type {Array<[string, boolean]>} */ ([]));
    return (id) => {
      if (!id) return id ?? null;
      if (!memo.has(id))
        memo.set(id, !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`, id, ...gate.args));
      return memo.get(id) ? id : null;
    };
  }

  /* ===================================================================== *
   * THE REFUSALS SEVERAL ACTS ANSWER (R6, R14, R21; K231, N242): each code is minted in its one helper, which
   * answers the refusal or null; every act that asks the question calls it with its own sentence and fields.
   * ===================================================================== */

  /* C-100.11: no definition of this key has been declared. */
  /** @param {string} key @param {string} detail @returns {ProgressionRefusal | null} */
  #declared(key, detail) {
    /* DEC-49 REGION is-progression-declared */
    if (!this.#one(`SELECT 1 AS x FROM progression_defs WHERE progression_key=?`, key))
      return refusal("NO_SUCH_PROGRESSION", detail,
                     { progression_key: key });
    return null;
    /* END DEC-49 REGION is-progression-declared */
  }

  /* R6, R9, R14, R15 (N285): the request names no entity (`entityId` as the caller sent it; blank is none). An instance
     is (progression, entity), so such a request says nothing about whose instance it means: entities' one answer (its
     R37, `noEntity`), minted there. */
  /** @param {unknown} entityId @param {string} detail @returns {ProviderRefusal | null} */
  #entityNamed(entityId, detail) {
    return str(entityId) ? null : noEntity(detail);
  }

  /* C-100.13: the request names no stage. */
  /** @param {string} stageKey @param {string} detail @param {RefusalExtra} [extra] @returns {ProgressionRefusal | null} */
  #stageNamed(stageKey, detail, extra = {}) {
    /* DEC-49 REGION is-stage-named */
    /* every act that names a stage asks this first: a request naming none says nothing about which step it means */
    if (!stageKey)
      return refusal("NO_STAGE", detail,
                     extra);
    return null;
    /* END DEC-49 REGION is-stage-named */
  }

  /* C-100.14: the stage named is not a stage of the definition as it is declared now. */
  /** @param {string} key @param {string} stageKey @param {string} detail @param {RefusalExtra} [extra] @returns {ProgressionRefusal | null} */
  #stageOf(key, stageKey, detail, extra = {}) {
    /* DEC-49 REGION is-stage-of-progression */
    if (!this.#one(`SELECT 1 AS x FROM progression_stages WHERE progression_key=? AND stage_key=?`, key, stageKey))
      return refusal("BAD_STAGE", detail,
                     extra);
    return null;
    /* END DEC-49 REGION is-stage-of-progression */
  }

  /* C-100.15: the request names no captured document. */
  /** @param {string} captureSha @param {string} detail @param {RefusalExtra} [extra] @returns {ProgressionRefusal | null} */
  #documentNamed(captureSha, detail, extra = {}) {
    /* DEC-49 REGION is-document-named */
    /* a stage is filled, or its skip excused, by a captured document: a request naming none has nothing to place */
    if (!captureSha)
      return refusal("NO_CAPTURE", detail,
                     extra);
    return null;
    /* END DEC-49 REGION is-document-named */
  }

  /* C-100.17: the document does not resolve to the entity (`resolution` is its strongest resolution, or absent). */
  /** @param {Resolution | undefined} resolution @param {string} detail @param {RefusalExtra} [extra] @returns {ProgressionRefusal | null} */
  #concerned(resolution, detail, extra = {}) {
    /* DEC-49 REGION is-document-concerned */
    /* the record's own resolution, never the caller's word: a document that does not concern the entity is refused */
    if (!resolution)
      return refusal("NOT_CONCERNED", detail,
                     extra);
    return null;
    /* END DEC-49 REGION is-document-concerned */
  }

  /* C-100.18: the act carries no reason (`reason` already trimmed by the act, each by its own rule). */
  /** @param {string} reason @param {string} detail @returns {ProgressionRefusal | null} */
  #reasonStated(reason, detail) {
    /* DEC-49 REGION is-reason-stated */
    /* an excused step and a member's decision are each kept with the reason in the member's own words, or not at all */
    if (!reason)
      return refusal("NO_REASON", detail,
                     {});
    return null;
    /* END DEC-49 REGION is-reason-stated */
  }

  /* ===================================================================== *
   * THE DECLARED FLOW (R1–R5; FW-8, D-128).
   * ===================================================================== */

  /* The CURRENT version of a definition, the one every instance and finding is derived against. A definition with no
     version rows was declared before versions were kept and reads as version 1, basis not recorded. null if never
     declared. */
  /** @param {string} key @returns {CurrentDefinition | null} */
  #current(key) {
    const def = /** @type {DefRow | null | undefined} */ (this.#one(`SELECT progression_key, label, note, declared_by, at FROM progression_defs WHERE progression_key=?`, key));
    if (!def) return null;
    const stages = /** @type {Stage[]} */ (this.#rows(
      `SELECT stage_key, stage_no, label, after_stage, cardinality, within_interval, required
         FROM progression_stages WHERE progression_key=? ORDER BY stage_no`, key));
    const v = /** @type {VersionHeadRow | null | undefined} */ (this.#one(
      `SELECT version, basis_statement, basis_citation, basis_standard, basis_portion FROM progression_def_versions
         WHERE progression_key=? ORDER BY version DESC LIMIT 1`, key));
    return { ...def, stages, version: v ? v.version : 1, version_recorded: !!v,
             basis: v ? basisView(v.basis_statement, v.basis_citation, v.basis_standard, v.basis_portion) : basisView(null, null) };
  }

  /* REC-184: the current version's number and the instant it came to stand: the one reader the instance, the act and
     the feed share, so which version is current has one answer. null if never declared. */
  /** @param {string} key @returns {DefinitionVersion | null} */
  definitionVersionOf(key) {
    const def = /** @type {AtRow | null | undefined} */ (this.#one(`SELECT at FROM progression_defs WHERE progression_key=?`, key));
    if (!def) return null;
    const v = /** @type {MaxRow | null | undefined} */ (this.#one(`SELECT MAX(version) AS v FROM progression_def_versions WHERE progression_key=?`, key));
    return { version: v && v.v != null ? v.v : 1, at: def.at ?? null };
  }

  /* R23: one version, appended; a second write of the same version is an error, never an overwrite. */
  /**
   * @param {string} key @param {number} version
   * @param {{ label: string, note?: string | null, declared_by?: string | null, at?: string | null }} def
   * @param {Stage[]} stages @param {string | null} statement @param {string | null} citation @param {BasisStandard | null} [std]
   * @returns {void}
   */
  #writeVersion(key, version, def, stages, statement, citation, std = null) {
    this.sql.exec(
      `INSERT INTO progression_def_versions
         (progression_key,version,label,note,declared_by,at,basis_statement,basis_citation,basis_standard,basis_portion)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      key, version, def.label, def.note ?? null, def.declared_by ?? null, def.at ?? null, statement, citation,
      std ? std.standard : null, std ? std.portion : null);
    for (const s of stages)
      this.sql.exec(
        `INSERT INTO progression_stage_versions (progression_key,version,stage_key,stage_no,label,after_stage,cardinality,within_interval,required)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        key, version, s.stage_key, s.stage_no, s.label ?? null, s.after_stage ?? null, s.cardinality, s.within_interval ?? null, s.required);
  }

  /** R1–R4 (`op=progressiondefine`): declare a flow as data: ordered stages with what each presupposes, how many
   *  documents it may hold, how soon it must follow and whether it is required. A first declaration is version 1 with
   *  its basis statement, its citation optional (R2, DEC-88). A definition is APPEND-ONLY (D-128): a declaration that
   *  changes anything is a revision, version N+1 with its basis and citation; one identical to the current version
   *  writes nothing. The declarer is the control plane's stamp (R26). */
  /**
   * @param {DefineArgs} [args]
   * @returns {Declared | ProgressionRefusal | GenericRefusal | ProviderRefusal}
   */
  defineProgression({ progressionKey, label, note = null, stages, declaredBy = null, basis = null, citation = null,
                      viewer = null } = /** @type {DefineArgs} */ ({})) {
    if (!str(progressionKey))
      return generic("NO_KEY", "a progression definition is named by a key, e.g. 'meeting' or 'procurement'");
    const key = str(progressionKey);
    /* DEC-49 REGION is-progression-labelled — C-100.2. */
    if (!str(label))
      return refusal("PROGRESSION_NO_LABEL",
        "a progression definition carries a human label, the name a member reads it by beside its key");
    /* END DEC-49 REGION is-progression-labelled */
    /* DEC-49 REGION is-progression-staged — C-100.3. */
    if (!Array.isArray(stages) || stages.length === 0)
      return refusal("NO_STAGES",
        "a progression is its ordered stages, each a key with how many documents it holds and how firmly it is "
        + "expected; name at least one");
    /* END DEC-49 REGION is-progression-staged */
    /* Every stage is checked before any is written, so a bad stage refuses the whole definition (R1). */
    /** @type {Stage[]} */
    const norm = [];
    /** @type {Set<string>} */
    const seen = new Set();
    for (let i = 0; i < stages.length; i++) {
      const s = /** @type {StageArgs} */ (stages[i] || {});
      const sk = str(s.key) || str(s.stageKey);
      /* DEC-49 REGION is-stage-keyed — C-100.4. */
      if (!sk)
        return refusal("NO_STAGE_KEY",
          `stage ${i + 1} has no key, so nothing could later be placed at it or found missing from it`,
          { stage: i + 1 });
      /* END DEC-49 REGION is-stage-keyed */
      /* DEC-49 REGION is-stage-unique — C-100.5. */
      if (seen.has(sk))
        return refusal("DUPLICATE_STAGE",
          `stage key '${sk}' appears twice, so a document placed at it could belong to either stage`,
          { stage_key: sk });
      /* END DEC-49 REGION is-stage-unique */
      seen.add(sk);
      const card = str(s.cardinality);
      /* DEC-49 REGION is-stage-counted — C-100.6. */
      if (!card)
        return refusal("NO_CARDINALITY",
          `stage '${sk}' needs a cardinality (1, 0..1, 0..n): how many documents it may hold`,
          { stage_key: sk });
      /* END DEC-49 REGION is-stage-counted */
      const req = str(s.required);
      /* DEC-49 REGION is-stage-required — C-100.7. */
      if (!STAGE_REQUIREDNESS.includes(req))
        return refusal("BAD_REQUIRED",
          localize("progressions.index.stage_sk_required_must_be", "stage '{sk}' required must be one of {STAGE_REQUIREDNESS}", { sk: String(sk), STAGE_REQUIREDNESS: String(STAGE_REQUIREDNESS.join(", ")) }),
          { stage_key: sk });
      /* END DEC-49 REGION is-stage-required */
      norm.push({ stage_key: sk, stage_no: i + 1,
                  label: typeof s.label === "string" && s.label ? s.label : null,
                  after_stage: str(s.after) || str(s.afterStage) || null,
                  cardinality: card, within_interval: str(s.within) || null,
                  required: req });
    }
    /* DEC-49 REGION is-progression-order — REC-64/C-33.26: a stage cannot presuppose one this definition lacks. */
    for (const s of norm)
      if (s.after_stage != null && !seen.has(s.after_stage))
        return refusal("UNKNOWN_AFTER",
          `stage '${s.stage_key}' is after '${s.after_stage}', which is not a stage of this progression`,
          { stage_key: s.stage_key, after: s.after_stage });
    /* END DEC-49 REGION is-progression-order */
    const lbl = str(label);
    const nt = note == null ? null : String(note).slice(0, NOTE_MAX);
    /* R39: a basis is the member's statement, a string, or `{statement, standard, portion?}` naming a held standard
       beside it (K1446: the member's statement and citation stay theirs) */
    const named = basis !== null && typeof basis === "object" && !Array.isArray(basis);
    const said = named ? /** @type {BasisArgs} */ (basis).statement : basis;
    const stmt = str(said) ? str(said).slice(0, BASIS_MAX) : null;
    const cite = str(citation) ? str(citation).slice(0, CITATION_MAX) : null;
    /* R2, R3, R4: what stands now. Identical is no revision; a different one must carry its basis, and so must a first
       declaration (DEC-88), each judged AFTER every stage so a caller learns of a bad stage before a missing basis. */
    const cur = this.#current(key);
    if (!cur) {
      if (!stmt) return refusal("NO_BASIS", `'${key}' is declared for the first time; a first declaration states its basis -- why `
                                 + `the team expects this flow -- and a citation may name where that is published or held `
                                 + `(framework 8.2). Nothing was written.`,
                                { progression_key: key, version: null });
    } else {
      const same = cur.label === lbl && (cur.note ?? null) === nt && cur.stages.length === norm.length
        && norm.every((s, i) => { const c = cur.stages[i];
             return c.stage_key === s.stage_key && (c.label ?? null) === s.label && (c.after_stage ?? null) === s.after_stage
               && c.cardinality === s.cardinality && (c.within_interval ?? null) === s.within_interval && c.required === s.required; });
      if (same)
        return { ok: true, progression_key: key, label: cur.label, stage_count: cur.stages.length, stages: cur.stages,
                 declared_by: cur.declared_by, at: cur.at, version: cur.version, unchanged: true,
                 basis: cur.basis, prior_version: null };
      if (!stmt) return refusal("NO_BASIS", `'${key}' is already declared (version ${cur.version}); a revision states its basis -- why the `
                                 + `declared flow changes -- and version ${cur.version} stands beside it (framework 8.2)`,
                                { progression_key: key, version: cur.version });
      if (!cite) return refusal("NO_CITATION", "a revision of a declared flow carries a citation -- where the basis for the change is published or held",
                                { progression_key: key, version: cur.version });
    }
    const std = named && /** @type {BasisArgs} */ (basis).standard != null
      ? this.#basisStandard(/** @type {BasisArgs} */ (basis).standard, /** @type {BasisArgs} */ (basis).portion, viewer) : null;
    if (std && std.ok === false) return std;
    const version = cur ? cur.version + 1 : 1;
    const at = this.now();
    const by = declaredBy == null ? null : String(declaredBy).slice(0, 200);
    this.record.transact(() => {
      /* a definition declared before versions were kept is first written as version 1, verbatim, basis not recorded */
      if (cur && !cur.version_recorded) this.#writeVersion(key, cur.version, cur, cur.stages, null, null);
      this.sql.exec(
        `INSERT INTO progression_defs (progression_key,label,note,declared_by,at) VALUES (?,?,?,?,?)
         ON CONFLICT(progression_key) DO UPDATE SET label=excluded.label, note=excluded.note,
           declared_by=excluded.declared_by, at=excluded.at`,
        key, lbl, nt, by, at);
      this.sql.exec(`DELETE FROM progression_stages WHERE progression_key=?`, key);
      for (const s of norm)
        this.sql.exec(
          `INSERT INTO progression_stages (progression_key,stage_key,stage_no,label,after_stage,cardinality,within_interval,required)
           VALUES (?,?,?,?,?,?,?,?)`,
          key, s.stage_key, s.stage_no, s.label, s.after_stage, s.cardinality, s.within_interval, s.required);
      this.#writeVersion(key, version, { label: lbl, note: nt, declared_by: by, at }, norm, stmt, cite,
        /** @type {BasisStandard | null} a refusal (ok: false) was returned above */ (std));
    });
    return { ok: true, progression_key: key, label: lbl, stage_count: norm.length,
             stages: norm, declared_by: by, at, version, unchanged: false,
             basis: basisView(stmt, cite, std && /** @type {BasisStandard} a refusal was returned above */ (std).standard,
                       std && /** @type {BasisStandard} a refusal was returned above */ (std).portion), prior_version: cur ? cur.version : null };
  }

  /* R39 (K1446): a basis naming a held standard, `{standard, portion?}`: `standards`' one answers, `noSuchStandard`
     when the reader may see none by that id (its R17) and `portionUnknown` for a portion it does not hold (K1563 (10)).
     Answers `{standard, portion}`. */
  /** @param {unknown} standardId @param {unknown} portion @param {unknown} viewer @returns {BasisStandard | ProviderRefusal} */
  #basisStandard(standardId, portion, viewer) {
    const id = str(standardId);
    let read = null;
    try { read = id ? this.standards.standardRead({ id, viewer }) : null; } catch { read = null; }
    const held = read && read.ok !== false && (read.found !== false)
      ? (read.standard && typeof read.standard === "object" ? read.standard : read) : null;
    if (!held) return STANDARDS.noSuchStandard(id || null);
    const part = portion == null || portion === "" ? null : String(portion).slice(0, 500);
    const holds = held.portion == null ? null : typeof held.portion === "object" ? held.portion.path ?? null : held.portion;
    /* standards' one answer (its R23's code; K1563 (10)), never minted here */
    if (part !== null && part !== holds) return this.portionUnknown(id, part, { portion_held: holds });
    return { standard: id, portion: part };
  }

  /* R39: whether the standard a basis names is in force on the read's date, answered by `standards` on every read and
     never stored. */
  /** @param {BasisView} b @param {unknown} viewer @returns {BasisView} */
  #inForce(b, viewer) {
    if (!b || !b.standard) return b;
    /* the read's date is its local day in the governing zone (standards R20 takes a day); never a UTC day */
    const zone = this.#zone();
    const day = zone.zone ? localDay(instantOf(Date.parse(this.now())), zone.zone) : null;
    if (typeof day !== "string")
      return { ...b, standard: { ...b.standard, in_force: { date: null, state: "undetermined",
               why: word("progressions.why.read_day_undetermined", { why: zone.why || word("progressions.why.governing_zone_zone") }) } } };
    const date = day;
    let a = null;
    try { a = this.standards.inForceAt({ standard: b.standard.standard, portion: b.standard.portion, date, viewer }); }
    catch (e) { a = { state: "undetermined", why: word("progressions.why.standards_answer", { entry: String(e && /** @type {{ message?: unknown }} */ (e).message || e).slice(0, 200) }) }; }
    const state = a && a.ok !== false && typeof a.state === "string" ? a.state : "undetermined";
    const why = a && a.ok !== false && typeof a.why === "string" ? a.why
      : `standards gave no answer${a && a.reason ? ` (${a.reason})` : ""}`;
    return { ...b, standard: { ...b.standard, in_force: { date, state, why } } };
  }

  /** R5 (`op=progression`): a definition, the current version by default or any held one, with every version held. */
  /** @param {{ progressionKey?: unknown, version?: unknown, viewer?: unknown }} [args] @returns {ProgressionRead | ProgressionRefusal | GenericRefusal} */
  readProgression({ progressionKey, version = null, viewer = null } = {}) {
    if (!str(progressionKey))
      return generic("NO_KEY", "read a progression definition by its key (op=progression&key=meeting)");
    const key = str(progressionKey);
    const cur = this.#current(key);
    if (!cur) return { ok: true, progression_key: key, found: false, stages: [] };
    const recorded = /** @type {VersionRow[]} */ (this.#rows(
      `SELECT version, declared_by, at, basis_statement, basis_citation, basis_standard, basis_portion
         FROM progression_def_versions WHERE progression_key=? ORDER BY version`, key));
    const versions = recorded.length
      ? recorded.map((v) => ({ version: v.version, declared_by: v.declared_by, at: v.at,
                               basis: basisView(v.basis_statement, v.basis_citation, v.basis_standard, v.basis_portion) }))
      : [{ version: 1, declared_by: cur.declared_by, at: cur.at, basis: cur.basis }];
    const want = version == null || version === "" ? cur.version : Number(version);
    /* DEC-49 REGION is-version-held — C-100.8. */
    if (!Number.isInteger(want) || !versions.some((v) => v.version === want))
      return refusal("PROGRESSION_VERSION_NOT_HELD", localize("progressions.index.key_has_no_version_string", "'{key}' has no version {String}; it holds versions {map}", { key: String(key), String: String(String(version).slice(0, 40)), map: String(versions.map((v) => v.version).join(", ")) }),
                     { progression_key: key, version: String(version).slice(0, 40), current_version: cur.version,
                       versions_held: versions.map((v) => v.version) });
    /* END DEC-49 REGION is-version-held */
    /** @type {CurrentDefinition | VersionDefRow} */
    let def = cur;
    let stages = cur.stages;
    if (want !== cur.version) {
      def = /** @type {VersionDefRow} */ (/** @type {unknown} its row, given its basis next */ (this.#one(
        `SELECT label, note, declared_by, at, basis_statement, basis_citation, basis_standard, basis_portion
           FROM progression_def_versions WHERE progression_key=? AND version=?`, key, want)));
      def.basis = basisView(def.basis_statement, def.basis_citation, def.basis_standard, def.basis_portion);
      stages = /** @type {Stage[]} */ (this.#rows(
        `SELECT stage_key, stage_no, label, after_stage, cardinality, within_interval, required
           FROM progression_stage_versions WHERE progression_key=? AND version=? ORDER BY stage_no`, key, want));
    }
    return { ok: true, progression_key: key, found: true,
             label: def.label, note: def.note, declared_by: def.declared_by, at: def.at,
             version: want, current: want === cur.version, current_version: cur.version,
             basis: this.#inForce(def.basis, viewer), version_count: versions.length, versions,
             stage_count: stages.length, stages };
  }

  /* ===================================================================== *
   * INSTANCES (R6–R13, R31; FW-9, FW-10, K102).
   * ===================================================================== */

  /* The threadings of an instance, oldest first, each with who threaded it, when and its placements (R8). An instance
     threaded before versions were kept, and not re-threaded since, reads its current rows as version 1. */
  /** @param {string} key @param {string} eid @returns {Thread[]} */
  #threads(key, eid) {
    const heads = /** @type {ThreadHeadRow[]} */ (this.#rows(
      `SELECT version, threaded_by, at FROM progression_threads WHERE progression_key=? AND entity_id=? ORDER BY version`, key, eid));
    if (!heads.length) {
      const cur = /** @type {InstanceRow[]} */ (this.#rows(
        `SELECT stage_key, capture_sha, bundle_id, grade, event_id, dated_fact_id, threaded_by, at FROM progression_instances
           WHERE progression_key=? AND entity_id=? ORDER BY stage_key, capture_sha`, key, eid));
      if (!cur.length) return [];
      return [{ version: 1, version_recorded: false, threaded_by: cur[0].threaded_by ?? null, at: cur[0].at ?? null,
                placements: cur.map(placementOf) }];
    }
    /** @type {Map<number, Placement[]>} */
    const placed = new Map(/** @type {Array<[number, Placement[]]>} */ ([]));
    for (const p of /** @type {ThreadPlacementRow[]} */ (this.#rows(
      `SELECT version, stage_key, capture_sha, bundle_id, grade, event_id, dated_fact_id FROM progression_thread_placements
         WHERE progression_key=? AND entity_id=? ORDER BY version, stage_key, capture_sha`, key, eid))) {
      if (!placed.has(p.version)) placed.set(p.version, []);
      placed.get(p.version).push(placementOf(p));
    }
    return heads.map((h) => ({ version: h.version, version_recorded: true, threaded_by: h.threaded_by, at: h.at,
                               placements: placed.get(h.version) || [] }));
  }

  /* Assemble an instance from its current placements and the CURRENT definition, deriving its grade and findings on
     read (R10, R11, R24, R31), never from a stored grade that could go stale. */
  /** @param {string} progressionKey @param {string} entityId @returns {Instance} */
  #assemble(progressionKey, entityId) {
    const def = /** @type {{ progression_key: string, label: string } | null | undefined} */ (this.#one(`SELECT progression_key, label FROM progression_defs WHERE progression_key=?`, progressionKey));
    if (!def) return { ok: true, progression_key: progressionKey, entity_id: entityId, found: false, defined: false,
                       detail: "no such progression definition (define it first, op=progressiondefine)" };
    const definitionVersion = this.definitionVersionOf(progressionKey).version;
    const e = this.entities.readEntity({ entityId });
    const entity = e && e.found && e.entity ? { entity_id: e.entity.entity_id, kind: e.entity.kind, label: e.entity.label } : null;
    const stageDefs = /** @type {Stage[]} */ (this.#rows(
      `SELECT stage_key, stage_no, label, after_stage, cardinality, within_interval, required
         FROM progression_stages WHERE progression_key=? ORDER BY stage_no`, progressionKey));
    const rows = /** @type {PlacementRow[]} */ (this.#rows(
      `SELECT stage_key, capture_sha, bundle_id, grade, event_id, dated_fact_id FROM progression_instances
         WHERE progression_key=? AND entity_id=? ORDER BY stage_key, capture_sha`, progressionKey, entityId));
    /** @type {Map<string, ExceptionDocument[]>} */
    const excByStage = new Map(/** @type {Array<[string, ExceptionDocument[]]>} */ ([]));
    for (const x of /** @type {ExceptionRow[]} */ (this.#rows(
      `SELECT stage_key, capture_sha, bundle_id, reason, citation, declared_by, at FROM progression_exceptions
         WHERE progression_key=? AND entity_id=? ORDER BY stage_key, capture_sha`, progressionKey, entityId))) {
      if (!excByStage.has(x.stage_key)) excByStage.set(x.stage_key, []);
      excByStage.get(x.stage_key).push({ capture_sha: x.capture_sha, bundle_id: x.bundle_id,
        reason: x.reason, citation: x.citation, declared_by: x.declared_by, at: x.at });
    }
    /* R9: nothing threaded is no instance; reporting every required stage absent would be a finding about nothing. */
    if (rows.length === 0)
      return { ok: true, progression_key: progressionKey, entity_id: entityId, found: false, defined: true,
               definition_version: definitionVersion, label: def.label, entity,
               grade: null, grade_determined: false, established: false, stage_count: stageDefs.length, placed_count: 0,
               chain: [], stages: [], findings: [], finding_count: 0, discharges: [], discharge_count: 0,
               undetermined_checks: [] };
    /* R37: each document with its own date, read from `events` on this read and never stored */
    const zone = this.#zone();
    /** @type {Map<string, PlacedDocument[]>} */
    const docsByStage = new Map(/** @type {Array<[string, PlacedDocument[]]>} */ ([]));
    for (const r of rows) {
      if (!docsByStage.has(r.stage_key)) docsByStage.set(r.stage_key, []);
      docsByStage.get(r.stage_key).push({ ...placementOf(r), ...this.#ownDate(r, zone) });
    }
    /* a stage is as well evidenced as its strongest document */
    /** @type {Map<string, string>} */
    const repGrade = new Map(/** @type {Array<[string, string]>} */ ([]));
    for (const [sk, docs] of docsByStage) {
      let best = docs[0];
      for (const d of docs) if (this.#rank(d.grade) > this.#rank(best.grade)) best = d;
      repGrade.set(sk, best.grade);
    }
    /* R10: the chain of consecutive PLACED stages, each link the weaker end; the instance grade is the weakest link.
       Fewer than two placed stages is no link, so the grade is undetermined, never invented. */
    const placedInOrder = stageDefs.filter((s) => docsByStage.has(s.stage_key));
    /** @type {ChainLink[]} */
    const chain = [];
    /** @type {string | null} */
    let grade = null;
    for (let i = 1; i < placedInOrder.length; i++) {
      const a = placedInOrder[i - 1], b = placedInOrder[i];
      const ga = /** @type {string} every placed stage's grade is set above */ (repGrade.get(a.stage_key)),
        gb = /** @type {string} every placed stage's grade is set above */ (repGrade.get(b.stage_key));
      const g = this.connections.weakerGrade(ga, gb);
      chain.push({ from_stage: a.stage_key, to_stage: b.stage_key, a_grade: ga, b_grade: gb, grade: g });
      if (grade === null || this.#rank(g) < this.#rank(grade)) grade = g;
    }
    const determined = grade !== null;
    const carried = { grade: determined ? grade : "undetermined", grade_determined: determined };
    /** @type {StageView[]} */
    const stages = [];
    /** @type {Finding[]} */
    const findings = [];
    /** @type {Discharge[]} */
    const discharges = [];
    /** @type {UndeterminedCheck[]} */
    const undetermined = [];
    const defsByKey = new Map(stageDefs.map((s) => [s.stage_key, s]));
    for (const s of stageDefs) {
      const docs = docsByStage.get(s.stage_key) || [];
      const present = docs.length > 0;
      const exceptions = excByStage.get(s.stage_key) || [];
      /* R11: only a MISSING stage can be discharged; an exception naming a present stage is shown on it, inert. */
      const discharged = !present && exceptions.length > 0;
      stages.push({ stage_key: s.stage_key, label: s.label, after_stage: s.after_stage,
                    cardinality: s.cardinality, required: s.required, present, document_count: docs.length,
                    grade: present ? /** @type {string} a present stage's grade is set above */ (repGrade.get(s.stage_key)) : null,
                    discharged, exception_count: exceptions.length, exceptions, documents: docs });
      if (!present && REQUIRED_FIRES.has(s.required)) {
        if (discharged)
          discharges.push({ kind: "discharged_skip", stage_key: s.stage_key, stage_label: s.label,
                            required: s.required, after_stage: s.after_stage, definition_version: definitionVersion,
                            documents: exceptions,
                            detail: `the '${s.stage_key}' stage is ${s.required} required and unfilled, but its skip is`
                                  + ` discharged by ${exceptions.length} exception document(s) naming why it may be missing`
                                  + ` (framework 8.2) -- a lawful, recorded skip, not a gap` });
        else
          findings.push({ kind: "missing_predecessor", stage_key: s.stage_key, stage_label: s.label,
                          required: s.required, after_stage: s.after_stage, definition_version: definitionVersion,
                          dischargeable: true, ...carried,
                          detail: `the '${s.stage_key}' stage is ${s.required} required but no threaded document fills it`
                                + ` and no exception document discharges the skip -- a missing predecessor (framework 8.2),`
                                + ` carrying the instance's grade` });
      }
      /* R31 (K102): a stage declared to hold at most one document that holds more reports it; it decides nothing. */
      if (SINGLE.has(s.cardinality) && docs.length > 1)
        findings.push({ kind: "cardinality_exceeded", stage_key: s.stage_key, stage_label: s.label,
                        required: s.required, after_stage: s.after_stage, definition_version: definitionVersion,
                        cardinality: s.cardinality, document_count: docs.length, dischargeable: false, ...carried,
                        detail: `the '${s.stage_key}' stage is declared to hold ${s.cardinality === "1" ? "exactly one" : "at most one"}`
                              + ` document and ${docs.length} are threaded at it -- a finding, which decides nothing about which`
                              + ` of them belongs (framework 8.2)` });
      /* R38, R32: the junction checks over the placements' own dates, against the stage this one is after */
      const pred = s.after_stage ? defsByKey.get(s.after_stage) : null;
      if (present && pred && docsByStage.has(pred.stage_key))
        this.#junctions(s, docs, docsByStage.get(pred.stage_key), definitionVersion, carried, findings, undetermined);
    }
    /** @type {Instance} */
    const assembled = { ok: true, progression_key: progressionKey, entity_id: entityId, found: true, defined: true,
                        definition_version: definitionVersion, label: def.label, entity,
                        grade, grade_determined: determined, established: determined && isEstablished(grade),
                        stage_count: stageDefs.length, placed_count: placedInOrder.length,
                        chain, stages, findings, finding_count: findings.length,
                        discharges, discharge_count: discharges.length,
                        undetermined_checks: undetermined, zone: zone.zone, zone_why: zone.zone ? null : zone.why };
    this.#missingSays(assembled);
    return assembled;
  }

  /* R38, R32 (K1505 (8)): the amount-free junction checks of one placed stage `s` against the placed stage it is
     after, by the placements' own dates (R37), each derived on read (R24), reporting and never deciding (R25).
     - OUT OF ORDER: a document of `s` dated before a document of its predecessor ("payment before award"), the order
       decided by `civil-time.compare` at the dates' precision.
     - PLACED AFTER THE TERM: a document of `s` dated after the predecessor's latest own date plus `s`'s own interval
       (its `within`, the term), counted as R16 counts it.
     Where the dates do not settle it (a band, a coarser precision, equal values, a date missing), the pair is listed
     in `undetermined_checks` with why: never a finding, never a guess. */
  /**
   * @param {Stage} s @param {PlacedDocument[]} docs @param {PlacedDocument[]} predDocs @param {number} definitionVersion
   * @param {{ grade: string | null, grade_determined: boolean }} carried @param {Finding[]} findings @param {UndeterminedCheck[]} undetermined
   * @returns {void}
   */
  #junctions(s, docs, predDocs, definitionVersion, carried, findings, undetermined) {
    const base = { stage_key: s.stage_key, stage_label: s.label, required: s.required, after_stage: s.after_stage,
                   definition_version: definitionVersion };
    /** @param {PlacedDocument} d @param {string | null} stage @returns {PairShown} */
    const show = (d, stage) => ({ stage_key: stage, capture_sha: d.capture_sha, own_date: d.own_date, own_date_source: d.own_date_source });
    for (const d of docs) for (const p of predDocs) {
      const pair = [show(p, s.after_stage), show(d, s.stage_key)];
      if (!d.own_date || !p.own_date) {
        undetermined.push({ kind: "order_undetermined", ...base, placements: pair,
                            why: word("progressions.why.date_came_first", {
                          own_date: !p.own_date ? `the '${s.after_stage}' document ${p.capture_sha}` : `the '${s.stage_key}' document ${d.capture_sha}`,
                          own_date_2: (!p.own_date ? p : d).own_date_why }) });
        continue;
      }
      const c = compare(d.own_date, p.own_date);
      if (c === "before")
        findings.push({ kind: "out_of_order", ...base, dischargeable: false, ...carried, placements: pair,
                        detail: `the '${s.stage_key}' document ${d.capture_sha} is dated ${dateText(d.own_date)}, before the`
                              + ` '${s.after_stage}' document ${p.capture_sha} it comes after, dated ${dateText(p.own_date)}`
                              + ` -- out of order (framework 8.2); a finding, which decides nothing` });
      else if (c !== "after")
        undetermined.push({ kind: "order_undetermined", ...base, placements: pair,
                            why: c && c.why ? c.why : word("progressions.why.dates_precision_settle") });
    }
    const iv = readInterval(s.within_interval);
    if (!iv) return;
    const term = this.#deadline(predDocs, s.within_interval, iv);
    for (const d of docs) {
      const pair = [...predDocs.map((p) => show(p, s.after_stage)), show(d, s.stage_key)];
      const why = !d.own_date ? word("progressions.document_date", { stage_key: s.stage_key, capture_sha: d.capture_sha, own_date_why: d.own_date_why })
        : term.undetermined ? term.why : null;
      if (why) { undetermined.push({ kind: "term_undetermined", ...base, within_interval: s.within_interval, placements: pair, why }); continue; }
      /* after the term: the document's whole span lies at or past the first instant after the term's last day; within
         it: wholly before the end of the earliest reading of that day; anything between is undetermined */
      /** @type {{ refused?: string, why?: string, earliest?: string | null, latest?: string | null }} the refusal or the bounds */
      const db = bounds(/** @type {DateTime} an undated document was passed over above */ (d.own_date));
      const lo = db && db.earliest ? Date.parse(db.earliest) : NaN, hi = db && db.latest ? Date.parse(db.latest) : NaN;
      const endE = endMs(/** @type {Deadline} determined: an undetermined term continued above */ (term).earliest), endL = endMs(/** @type {Deadline} determined: an undetermined term continued above */ (term).latest);
      if (Number.isFinite(lo) && lo >= /** @type {number} a due civil-time counted is a day or minute in a zone it read: its span closes */ (endL))
        findings.push({ kind: "placed_after_term", ...base, dischargeable: false, ...carried, placements: pair,
                        within_interval: s.within_interval, term_ends: /** @type {Deadline} determined: an undetermined term continued above */ (term).latest.value,
                        detail: `the '${s.stage_key}' document ${d.capture_sha} is dated ${dateText(d.own_date)}, after its term`
                              + ` of ${s.within_interval} from '${s.after_stage}' ended (${/** @type {Deadline} determined: an undetermined term continued above */ (term).latest.value})`
                              + ` -- placed after the term (framework 8.2, junction checks); a finding, which decides nothing` });
      else if (!(Number.isFinite(hi) && hi <= /** @type {number} a due civil-time counted closes, as above */ (endE)))
        undetermined.push({ kind: "term_undetermined", ...base, within_interval: s.within_interval, placements: pair,
                            why: !Number.isFinite(lo) || !Number.isFinite(hi) ? word("progressions.why.open_end", { own_date: dateText(d.own_date) })
                              : /** @type {Deadline} determined: an undetermined term continued above */ (term).earliest.value !== /** @type {Deadline} determined: an undetermined term continued above */ (term).latest.value
                                ? word("progressions.why.term_ends_between", { value: /** @type {Deadline} determined: an undetermined term continued above */ (term).earliest.value, value_2: /** @type {Deadline} determined: an undetermined term continued above */ (term).latest.value, own_date: dateText(d.own_date) })
                                : word("progressions.why.overlaps_term_last", { own_date: dateText(d.own_date), value: /** @type {Deadline} determined: an undetermined term continued above */ (term).latest.value }) });
    }
  }

  /* R12: stage_key -> the published decision, for ONE progression. */
  /** @param {string} progressionKey @returns {Map<string, FindingDisposition>} */
  #decisionsByStage(progressionKey) {
    const cur = this.definitionVersionOf(progressionKey);
    /** @type {Map<string, FindingDisposition>} */
    const byStage = new Map(/** @type {Array<[string, FindingDisposition]>} */ ([]));
    for (const d of /** @type {DispositionRow[]} */ (this.#rows(
      `SELECT stage_key, state, reason, decided_by, at, definition_version FROM proposal_dispositions WHERE progression_key=?`,
      progressionKey)))
      byStage.set(d.stage_key, dispositionOnFinding(d, cur));
    return byStage;
  }

  /* R12: each finding carries its decision (or null); `open_finding_count` counts those no applying decision governs,
     `finding_count` all of them: nothing is hidden. */
  /** @param {Instance} inst @param {Map<string, FindingDisposition> | null} [byStage] @returns {Instance} */
  #withDecisions(inst, byStage = null) {
    if (!inst || inst.ok !== true || !Array.isArray(inst.findings)) return inst;
    const decided = byStage || this.#decisionsByStage(inst.progression_key);
    const findings = inst.findings.map((f) => withState(f, decided.get(f.stage_key) ?? null));
    return { ...inst, findings, open_finding_count: findings.filter((f) => f.state === "open").length };
  }

  /* R13: the whole derivation stands for every reader; only the back-references to bundles the viewer may not see are
     withheld. Capture shas, grades, findings and counts are the same for everyone. */
  /** @param {Instance} inst @param {unknown} viewer @returns {Instance} */
  #redact(inst, viewer) {
    if (!inst || inst.ok !== true) return inst;
    const keep = this.#redactor(viewer);
    /** @template {{ bundle_id: string | null }} D @param {D} d @returns {D} */
    const doc = (d) => ({ ...d, bundle_id: keep(d.bundle_id) });
    /** @template {{ bundle_id: string | null }} D @param {D[]} l @returns {D[]} */
    const list = (l) => (Array.isArray(l) ? l.map(doc) : l);
    return {
      ...inst,
      ...(Array.isArray(inst.stages) ? { stages: inst.stages.map((s) => ({ ...s, documents: list(s.documents), exceptions: list(s.exceptions) })) } : {}),
      ...(Array.isArray(inst.discharges) ? { discharges: inst.discharges.map((d) => ({ ...d, documents: list(d.documents) })) } : {}),
      ...(Array.isArray(inst.threads) ? { threads: inst.threads.map((t) => ({ ...t, placements: list(t.placements) })) } : {}),
    };
  }

  /* R10's read, the one `readInstance` returns and the thread and discharge echoes carry (a write's receipt is a read). */
  /** @param {string} key @param {string} eid @param {unknown} viewer @returns {Instance} */
  #answer(key, eid, viewer) {
    const inst = this.#withDecisions(this.#assemble(key, eid));
    if (inst && inst.ok === true && inst.found) {
      const threads = this.#threads(key, eid);
      inst.threads = threads;
      inst.thread_version = threads.length ? threads[threads.length - 1].version : null;
    }
    return this.#redact(inst, viewer);
  }

  /** R6–R8 (`op=thread`): thread captured documents through a definition's stages by one entity. A document is admitted
   *  only if it resolves to the entity, at the grade the record holds (R7). The thread is a new dated version (R8); then
   *  every listener registered with `onThreaded` is told (R33). */
  /** @param {ThreadArgs} [args] @returns {Promise<Threaded | ProgressionRefusal | GenericRefusal | ProviderRefusal>} */
  async threadInstance({ progressionKey, entityId, placements, threadedBy = null, viewer = null } = {}) {
    if (!str(progressionKey)) return generic("NO_KEY", "a progression instance names its definition by key (op=thread)");
    const key = str(progressionKey);
    const nameless = this.#entityNamed(entityId, "a progression instance is threaded by an entity, named by its id");
    if (nameless) return nameless;
    const eid = str(entityId);
    /* DEC-49 REGION is-thread-placed — C-100.10. */
    if (!Array.isArray(placements) || placements.length === 0)
      return refusal("NO_PLACEMENTS",
        "name at least one {stage, captureSha} placement to thread: the step, and the captured document that "
        + "fills it");
    /* END DEC-49 REGION is-thread-placed */
    const undeclared = this.#declared(key, "define the progression first (op=progressiondefine), then thread documents through it");
    if (undeclared) return undeclared;
    /* R6 (N208): an unregistered entity is entities' one answer (its R36), minted there */
    if (!this.entities.has(eid)) return noSuchEntity(eid);
    const concerning = this.entities.strongestByCapture(eid);
    /** @type {Placement[]} */
    const norm = [];
    /** @type {Set<string>} */
    const seen = new Set();
    for (let i = 0; i < placements.length; i++) {
      const p = /** @type {PlacementArgs} */ (placements[i] || {});
      const sk = str(p.stage) || str(p.stageKey);
      const refused = this.#stageNamed(sk, `placement ${i + 1} names no stage`, { placement: i + 1 })
        || this.#stageOf(key, sk, `'${sk}' is not a stage of progression '${key}'`, { stage_key: sk });
      if (refused) return refused;
      const cs = str(p.captureSha) || str(p.capture_sha);
      const unnamed = this.#documentNamed(cs, `placement for '${sk}' names no capture sha`, { stage_key: sk });
      if (unnamed) return unnamed;
      const dup = sk + "\u0000" + cs;
      /* DEC-49 REGION is-placement-unique — C-100.16. */
      if (seen.has(dup))
        return refusal("DUPLICATE_PLACEMENT",
          `the same document is placed at '${sk}' twice in this request; place it once`,
          { stage_key: sk, capture_sha: cs });
      /* END DEC-49 REGION is-placement-unique */
      seen.add(dup);
      const res = concerning.get(cs);
      const unconcerned = this.#concerned(res,
        "this document does not resolve to the threading entity, so it cannot be threaded on it "
        + "(resolve it first with op=resolve, or thread it on the entity it actually concerns)",
        { stage_key: sk, capture_sha: cs, entity_id: eid });
      if (unconcerned) return unconcerned;
      /* R37: the event or dated fact named for the document's own date, each checked against what events holds */
      const named = this.#ownDateNamed(p, sk, cs);
      if (named.ok === false) return named;
      norm.push({ stage_key: sk, capture_sha: cs, bundle_id: res.bundle_id, grade: res.grade,
                  .../** @type {OwnDateNamed} a refusal (ok: false) was returned above */ (named) });
    }
    const at = this.now();
    const by = threadedBy == null ? null : String(threadedBy).slice(0, 200);
    this.record.transact(() => {
      const last = /** @type {MaxRow | null | undefined} */ (this.#one(`SELECT MAX(version) AS v FROM progression_threads WHERE progression_key=? AND entity_id=?`, key, eid));
      let version = last && last.v != null ? last.v + 1 : 1;
      /* an instance threaded before versions were kept: its current placements become version 1 first, verbatim */
      if (version === 1) {
        const prior = this.#threads(key, eid);
        if (prior.length) { this.#writeThread(key, eid, 1, prior[0].threaded_by, prior[0].at, prior[0].placements); version = 2; }
      }
      this.#writeThread(key, eid, version, by, at, norm);
      this.sql.exec(`DELETE FROM progression_instances WHERE progression_key=? AND entity_id=?`, key, eid);
      for (const p of norm)
        this.sql.exec(
          `INSERT INTO progression_instances
             (progression_key,entity_id,stage_key,capture_sha,bundle_id,grade,threaded_by,at,event_id,dated_fact_id)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
          key, eid, p.stage_key, p.capture_sha, p.bundle_id, p.grade, by, at, p.event_id ?? null, p.dated_fact_id ?? null);
    });
    const answer = { ...this.#answer(key, eid, viewer), threaded: norm.length, threaded_by: by, at };
    /* R33: told after the write, in the modules' total order (`onThreaded` keeps them so); a listener that throws or
       rejects changes neither the thread nor its answer. */
    if (this.threadListeners.length) {
      /* `nextDeadline` is R17's whole-store answer at the thread's instant, scanned only when a listener reads it and
         then once for the thread (K2204): a listener that ignores it, as scheduler's does, costs no scan. Each listener
         gets its own event, so none can change another's. */
      let scanned = false;
      /** @type {number | null} */
      let nextDeadline = null;
      /** @returns {number | null} */
      const deadline = () => {
        if (!scanned) {
          scanned = true;
          try { nextDeadline = this.overdueScan(Date.parse(at)).next_deadline; } catch { nextDeadline = null; }
        }
        return nextDeadline;
      };
      for (const l of this.threadListeners) {
        /** @type {ThreadedEvent} */
        const e = { progressionKey: key, entityId: eid };
        Object.defineProperty(e, "nextDeadline", { get: deadline, enumerable: true });
        try { await l.fn(e); } catch { /* R33: isolated */ }
      }
    }
    return answer;
  }

  /* R37: a placement's `event` (an `EVT-` the document attests) and `datedFact` (a dated fact held for its capture),
     each optional: `{event_id, dated_fact_id}`, or the refusal. A refusal writes nothing. */
  /** @param {PlacementArgs} p @param {string} sk @param {string} cs @returns {OwnDateNamed | ProgressionRefusal | ProviderRefusal} */
  #ownDateNamed(p, sk, cs) {
    const ev = str(p.event) || str(p.eventId) || null;
    const df = str(p.datedFact) || str(p.datedFactId) || null;
    if (ev) {
      /** @type {EventRead | null} */
      let e = null;
      try { e = this.events.readEvent({ eventId: ev, viewer: GROUP_SIGHT }); } catch { e = null; }
      const held = e && e.ok !== false && e.found !== false ? (e.event || e) : null;
      const atts = held ? listOf(held.attestations, "items") : [];
      const attests = atts.some((x) => x && (x.capture_sha === cs || (x.dated_fact && x.dated_fact.capture_sha === cs)));
      /* DEC-49 REGION is-event-attested */
      if (!attests)
        return refusal("NOT_ATTESTED_BY_DOCUMENT",
          `the document ${cs} placed at '${sk}' is not among the records that attest ${ev}, so that event cannot date this step`,
          { stage_key: sk, capture_sha: cs, event: ev });
      /* END DEC-49 REGION is-event-attested */
    }
    if (df) {
      /** @type {DatedFact[]} */
      let facts = [];
      try { facts = listOf(this.events.datedFactsFor({ captureSha: cs, viewer: GROUP_SIGHT }), "facts", "dated_facts", "items"); } catch { facts = []; }
      /* events' one answer (its R7; K1568 (3)), never minted here */
      if (!facts.some((f) => f && f.dated_fact_id === df))
        return this.noSuchDatedFact(df, { stage_key: sk, capture_sha: cs });
    }
    return { event_id: ev, dated_fact_id: df };
  }

  /**
   * @param {string} key @param {string} eid @param {number} version @param {string | null} by @param {string | null} at
   * @param {Placement[]} placements @returns {void}
   */
  #writeThread(key, eid, version, by, at, placements) {
    this.sql.exec(`INSERT INTO progression_threads (progression_key,entity_id,version,threaded_by,at) VALUES (?,?,?,?,?)`,
                  key, eid, version, by ?? null, at ?? null);
    for (const p of placements)
      this.sql.exec(
        `INSERT INTO progression_thread_placements
           (progression_key,entity_id,version,stage_key,capture_sha,bundle_id,grade,event_id,dated_fact_id)
         VALUES (?,?,?,?,?,?,?,?,?)`, key, eid, version, p.stage_key, p.capture_sha, p.bundle_id, p.grade,
        p.event_id ?? null, p.dated_fact_id ?? null);
  }

  /** R33 (N202): a later module registers once, at start, to be told of every thread (`scheduler`'s `arm`, K90 (6)). A
   *  malformed registration, or a second by the same module, is membership's one answer (its R81); the listeners are
   *  kept in the modules' total order (its R83), a module outside that list after every one in it, in registration
   *  order. */
  /** @param {string} module @param {(e: ThreadedEvent) => unknown} fn */
  onThreaded(module, fn) {
    const refused = listenerRefusal(this.threadListeners, module, fn);
    if (refused) return refused;
    const i = MODULE_ORDER.indexOf(module);
    this.threadListeners.push({ module, fn, rank: i === -1 ? Infinity : i, seq: this.threadListeners.length });
    this.threadListeners.sort((a, b) => (a.rank - b.rank) || (a.seq - b.seq));
    return { ok: true, module };
  }

  /** R9–R13 (`op=instance`). */
  /** @param {InstanceArgs} [args] @returns {Instance | GenericRefusal | ProviderRefusal} */
  readInstance({ progressionKey, entityId, viewer = null } = {}) {
    const how = "read an instance by progression key and entity id (op=instance&key=procurement&id=ENT-...)";
    if (!str(progressionKey)) return generic("NO_KEY", how);
    const nameless = this.#entityNamed(entityId, how);
    if (nameless) return nameless;
    return this.#answer(str(progressionKey), str(entityId), viewer);
  }

  /** R44 (`op=instances`): the matters followed through a progression, for an entity set the caller resolves. One
   *  summary of R10's read, taken now (R24, at R43's clock), for each (progression, entity) threaded for an entity of
   *  the set, in entity id then progression key order. `next_deadline` is the earliest deadline day of a stage not yet
   *  placed whose predecessor is placed (R16's clocks), null when none or when none is determined. A set of nothing
   *  threaded contributes nothing. No bundle id is answered (R13). Writes nothing and never throws. */
  /** @param {InstancesArgs} [args] @returns {InstancesPage | ProgressionRefusal | Unreadable} */
  instancesFor({ set, limit = null, after = null, viewer = null } = {}) {
    void viewer;
    try {
      const ids = [...new Set((Array.isArray(set) ? set : typeof set === "string" ? set.split(",") : [])
        .filter((x) => typeof x === "string").map((x) => x.trim()).filter(Boolean))];
      /* DEC-49 REGION is-set-named */
      if (!ids.length)
        return refusal("NO_SET", localize("progressions.index.set_none_named", "the matters a project follows are read for an explicit set of entity ids, which the caller resolves from the project; none was named"));
      /* END DEC-49 REGION is-set-named */
      /* DEC-49 REGION is-set-bounded */
      if (ids.length > INSTANCES_SET_MAX)
        return refusal("SET_TOO_LARGE", localize("progressions.index.a_set_of_at_most", "a set of at most {INSTANCES_SET_MAX} entity ids is read at once; {length} were named", { INSTANCES_SET_MAX: String(INSTANCES_SET_MAX), length: String(ids.length) }),
                       { max: INSTANCES_SET_MAX, given: ids.length });
      /* END DEC-49 REGION is-set-bounded */
      const n = limit === null || limit === undefined || limit === "" ? INSTANCES_LIMIT_DEFAULT : Number(limit);
      const size = Number.isFinite(n) ? Math.min(INSTANCES_LIMIT_MAX, Math.max(1, Math.floor(n))) : INSTANCES_LIMIT_DEFAULT;
      /* a cursor is the last item's entity id and progression key, each URL-encoded, joined by a comma */
      /** @type {[string, string] | null} */
      const cut = typeof after === "string" && after.includes(",")
        ? [decodeURIComponent(after.slice(0, after.indexOf(","))), decodeURIComponent(after.slice(after.indexOf(",") + 1))] : null;
      const marks = ids.map(() => "?").join(",");
      const pairs = /** @type {EntityKeyRow[]} */ (this.#rows(
        `SELECT DISTINCT entity_id, progression_key FROM progression_instances WHERE entity_id IN (${marks})
           ORDER BY entity_id, progression_key`, ...ids))
        .filter((r) => !cut || r.entity_id > cut[0] || (r.entity_id === cut[0] && r.progression_key > cut[1]));
      const page = pairs.slice(0, size + 1);
      const truncated = page.length > size;
      const items = page.slice(0, size).flatMap((r) => {
        const inst = this.#withDecisions(this.#assemble(r.progression_key, r.entity_id));
        if (!inst || !inst.found) return /** @type {InstanceSummary[]} */ ([]);
        const threads = this.#threads(r.progression_key, r.entity_id);
        /** @type {string | null} */
        let next = null;
        for (const c of this.#clocks(inst)) {
          const d = c.deadline;
          if (!d.undetermined && (next === null || d.latest.value < next)) next = d.latest.value;
        }
        return [{ progression_key: inst.progression_key, label: inst.label, definition_version: inst.definition_version,
                 entity_id: inst.entity_id, thread_version: threads.length ? threads[threads.length - 1].version : null,
                 stage_count: inst.stage_count, placed_count: inst.placed_count, grade: inst.grade,
                 grade_determined: inst.grade_determined, established: inst.established,
                 finding_count: inst.findings.length, open_finding_count: inst.open_finding_count, next_deadline: next }];
      });
      const last = items[items.length - 1];
      return { ok: true, count: items.length, items, limit: size, truncated,
               ...(truncated ? { next: `${encodeURIComponent(last.entity_id)},${encodeURIComponent(last.progression_key)}` } : {}) };
    } catch (e) {
      return { ok: false, reason: "INSTANCES_UNREADABLE", code: "INSTANCES_UNREADABLE",
               detail: localize("progressions.index.the_matters_could_not_be", "the matters could not be read: {String}", { String: String(String(e && /** @type {{ message?: unknown }} */ (e).message || e).slice(0, 200)) }) };
    }
  }

  /** R48 (`op=progressions`): the declared flows, in key order, each `{progression_key, label, current_version,
   *  stage_count, stages}` as R5 reads the current version, so a screen offers the flows a group holds rather than asking
   *  for a typed id. `limit` 1-200 (default 50), `truncated` by reading one past, `next` the last key, to pass as `after`.
   *  Names no declarer, basis or bundle; writes nothing and never throws. */
  /** @param {ListArgs} [args] @returns {ProgressionsPage | Unreadable} */
  listProgressions({ limit = null, after = null, viewer = null } = {}) {
    void viewer;
    try {
      const n = limit === null || limit === undefined || limit === "" ? INSTANCES_LIMIT_DEFAULT : Number(limit);
      const size = Number.isFinite(n) ? Math.min(INSTANCES_LIMIT_MAX, Math.max(1, Math.floor(n))) : INSTANCES_LIMIT_DEFAULT;
      const cut = typeof after === "string" && after !== "" ? after : null;
      const keys = /** @type {KeyRow[]} */ (this.#rows(
        `SELECT progression_key FROM progression_defs${cut === null ? "" : " WHERE progression_key > ?"}
           ORDER BY progression_key LIMIT ?`, ...(cut === null ? [] : [cut]), size + 1)).map((r) => r.progression_key);
      const truncated = keys.length > size;
      const items = keys.slice(0, size).map((k) => {
        const cur = this.#current(k);
        return { progression_key: k, label: cur.label, current_version: cur.version, stage_count: cur.stages.length,
                 stages: cur.stages };
      });
      return { ok: true, count: items.length, items, limit: size, truncated,
               ...(truncated ? { next: items[items.length - 1].progression_key } : {}) };
    } catch (e) {
      return { ok: false, reason: "PROGRESSIONS_UNREADABLE", code: "PROGRESSIONS_UNREADABLE",
               detail: localize("progressions.index.the_progressions_could_not_be", "the progressions could not be read: {String}", { String: String(String(e && /** @type {{ message?: unknown }} */ (e).message || e).slice(0, 200)) }) };
    }
  }

  /* ===================================================================== *
   * EXCEPTION DOCUMENTS (R14, R15; FW-10, K102).
   * ===================================================================== */

  /** R14 (`op=discharge`): record a captured document that discharges a lawful skip of one stage of one instance, with
   *  its reason and citation. It must resolve to the entity and name a real stage. Recording the same document at the
   *  same stage again writes a new dated version; the current one applies and every earlier one reads back (R15).
   *  Whether it discharges anything is derived on read (R11). */
  /** @param {DischargeArgs} [args] @returns {Discharged | ProgressionRefusal | GenericRefusal | ProviderRefusal} */
  dischargeStage({ progressionKey, entityId, stageKey, stage, captureSha, capture_sha, reason, citation, declaredBy = null, viewer = null } = {}) {
    if (!str(progressionKey)) return generic("NO_KEY", "an exception document names its progression by key (op=discharge)");
    const key = str(progressionKey);
    const nameless = this.#entityNamed(entityId, "an exception document discharges a skip in one entity's instance, named by id");
    if (nameless) return nameless;
    const eid = str(entityId);
    const sk = str(stageKey) || str(stage);
    const cs = str(captureSha) || str(capture_sha);
    const rsn = str(reason);
    const cite = str(citation);
    const refused = this.#stageNamed(sk, "an exception document NAMES the stage it discharges")
      || this.#documentNamed(cs, "an exception document IS a captured document, named by its capture sha")
      || this.#reasonStated(rsn, "an exception document carries a reason -- why the stage may lawfully be missing (framework 8.2)")
      || (!cite ? refusal("NO_CITATION", "an exception document carries a citation -- where the justification for the skip is published")
                : null)
      || this.#declared(key, "define the progression first (op=progressiondefine), then discharge a skip in one of its instances")
      /* R14 (N208): an unregistered entity is entities' one answer (its R36), minted there */
      || (!this.entities.has(eid) ? noSuchEntity(eid) : null)
      || this.#stageOf(key, sk, `'${sk}' is not a stage of progression '${key}' -- an exception must name a real stage to discharge`,
                       { stage_key: sk });
    if (refused) return refused;
    const res = this.entities.strongestByCapture(eid).get(cs);
    const unconcerned = this.#concerned(res,
      "this document does not resolve to the threading entity, so it cannot discharge that entity's skip "
      + "(resolve it first with op=resolve, or discharge the skip in the instance it actually concerns)",
      { stage_key: sk, capture_sha: cs, entity_id: eid });
    if (unconcerned) return unconcerned;
    const at = this.now();
    const by = declaredBy == null ? null : String(declaredBy).slice(0, 200);
    const r = rsn.slice(0, REASON_MAX), c = cite.slice(0, CITATION_MAX);
    let version = 1;
    this.record.transact(() => {
      const last = /** @type {MaxRow | null | undefined} */ (this.#one(
        `SELECT MAX(version) AS v FROM progression_exception_versions
           WHERE progression_key=? AND entity_id=? AND stage_key=? AND capture_sha=?`, key, eid, sk, cs));
      version = last && last.v != null ? last.v + 1 : 1;
      if (version === 1) {
        /* a row recorded before versions were kept is written as version 1 first, verbatim */
        const held = /** @type {ExceptionFields | null | undefined} */ (this.#one(
          `SELECT bundle_id, reason, citation, declared_by, at FROM progression_exceptions
             WHERE progression_key=? AND entity_id=? AND stage_key=? AND capture_sha=?`, key, eid, sk, cs));
        if (held) { this.#writeException(key, eid, sk, cs, 1, held); version = 2; }
      }
      this.#writeException(key, eid, sk, cs, version, { bundle_id: res.bundle_id, reason: r, citation: c, declared_by: by, at });
      this.sql.exec(
        `INSERT INTO progression_exceptions (progression_key,entity_id,stage_key,capture_sha,bundle_id,reason,citation,declared_by,at)
         VALUES (?,?,?,?,?,?,?,?,?)
         ON CONFLICT(progression_key,entity_id,stage_key,capture_sha) DO UPDATE SET
           bundle_id=excluded.bundle_id, reason=excluded.reason, citation=excluded.citation,
           declared_by=excluded.declared_by, at=excluded.at`,
        key, eid, sk, cs, res.bundle_id, r, c, by, at);
    });
    return { ...this.#answer(key, eid, viewer), discharged_stage: sk, exception_document: cs, reason: r,
             citation: c, declared_by: by, at, exception_version: version };
  }

  /**
   * @param {string} key @param {string} eid @param {string} sk @param {string} cs @param {number} version
   * @param {{ bundle_id: string | null, reason: string, citation: string, declared_by?: string | null, at?: string | null }} x
   * @returns {void}
   */
  #writeException(key, eid, sk, cs, version, x) {
    this.sql.exec(
      `INSERT INTO progression_exception_versions
         (progression_key,entity_id,stage_key,capture_sha,version,bundle_id,reason,citation,declared_by,at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      key, eid, sk, cs, version, x.bundle_id, x.reason, x.citation, x.declared_by ?? null, x.at ?? null);
  }

  /** R15 (`op=exceptions`): every exception recorded for the instance, applied or not, ordered by stage then capture,
   *  each with every version recorded (oldest first; the current one is the exception's own fields). */
  /** @param {InstanceArgs} [args] @returns {ExceptionsRead | GenericRefusal | ProviderRefusal} */
  readExceptions({ progressionKey, entityId, viewer = null } = {}) {
    const how = "read exceptions by progression key and entity id (op=exceptions&key=procurement&id=ENT-...)";
    if (!str(progressionKey)) return generic("NO_KEY", how);
    const nameless = this.#entityNamed(entityId, how);
    if (nameless) return nameless;
    const key = str(progressionKey), eid = str(entityId);
    const keep = this.#redactor(viewer);
    /** @type {Map<string, ExceptionVersion[]>} */
    const versions = new Map(/** @type {Array<[string, ExceptionVersion[]]>} */ ([]));
    for (const v of /** @type {ExceptionVersionRow[]} */ (this.#rows(
      `SELECT stage_key, capture_sha, version, bundle_id, reason, citation, declared_by, at FROM progression_exception_versions
         WHERE progression_key=? AND entity_id=? ORDER BY stage_key, capture_sha, version`, key, eid))) {
      const k = v.stage_key + "\u0000" + v.capture_sha;
      if (!versions.has(k)) versions.set(k, []);
      versions.get(k).push({ version: v.version, bundle_id: keep(v.bundle_id), reason: v.reason, citation: v.citation,
                             declared_by: v.declared_by, at: v.at });
    }
    const exceptions = /** @type {ExceptionRow[]} */ (this.#rows(
      `SELECT stage_key, capture_sha, bundle_id, reason, citation, declared_by, at FROM progression_exceptions
         WHERE progression_key=? AND entity_id=? ORDER BY stage_key, capture_sha`, key, eid))
      .map((r) => {
        const held = versions.get(r.stage_key + "\u0000" + r.capture_sha) || [];
        return { ...r, bundle_id: keep(r.bundle_id),
                 version: held.length ? held[held.length - 1].version : 1,
                 versions: held.length ? held : [{ version: 1, bundle_id: keep(r.bundle_id), reason: r.reason, citation: r.citation,
                                                   declared_by: r.declared_by, at: r.at }] };
      });
    return { ok: true, progression_key: key, entity_id: eid, exception_count: exceptions.length, exceptions };
  }

  /* ===================================================================== *
   * THE OVERDUE CLOCK (R16, R17; REC-8). Derived on read, never stored.
   * ===================================================================== */

  /* R16: the time zone that governs, as `local-facts` governs it, or null with why (never a UTC fallback). */
  /** @returns {Zone} */
  #zone() {
    /** @type {ZoneAnswer} */
    let z = null;
    try { z = this.zoneOf(); } catch { z = null; }
    if (typeof z === "string" && z) return { zone: z, why: null };
    if (z && typeof z === "object" && typeof z.zone === "string" && z.zone) return { zone: z.zone, why: null };
    return { zone: null, why: z && typeof z === "object" && typeof z.why === "string" ? z.why
      : word("progressions.why.time_zone_governs") };
  }

  /* R37: a placement's own date: the event the member named (its `when`), else the dated fact named (its value), else
     the one dated fact `events` holds for the capture when exactly one is held. Never the capture's registration,
     reading or retrieval instant. `{own_date: {value, precision, zone} | null, own_date_source, own_date_ref,
     own_date_why}`. */
  /** @param {PlacementRow} p @param {Zone} zone @returns {OwnDate} */
  #ownDate(p, zone) {
    /** @param {string} why @param {string} [source] @param {string | null} [ref] @returns {OwnDate} */
    const none = (why, source = "none", ref = null) => ({ own_date: null, own_date_source: source, own_date_ref: ref, own_date_why: why });
    try {
      if (p.event_id) {
        const e = this.events.readEvent({ eventId: p.event_id, viewer: GROUP_SIGHT });
        const ev = e && (e.event || e);
        if (!e || e.found === false || e.ok === false) return none(word("progressions.event_held", { event_id: p.event_id }), "event", p.event_id);
        const w = ev.when;
        if (w == null) return none(word("progressions.event_placed_nowhere", { event_id: p.event_id }), "event", p.event_id);
        if (typeof w !== "object" || w.undetermined)
          return none(word("progressions.event_date_undetermined", { event_id: p.event_id, words: (typeof w === "object" && w.why) || /** @type {HeldEvent} e is held (checked above), so ev is e's event or e */ (ev).why || word("progressions.given") }), "event", p.event_id);
        if (!/** @type {ReadonlyArray<string | undefined>} */ (["day", "minute", "second", "edtf"]).includes(w.precision))
          return none(word("progressions.event_date_held", { event_id: p.event_id, precision: w.precision === "upper_bound" ? word("progressions.upper_bound") : `'${w.precision}'` }), "event", p.event_id);
        const value = typeof w.value === "string" ? w.value : w.start;
        const dz = w.zone || zone.zone;
        if (typeof value !== "string" || typeof w.precision !== "string") return none(word("progressions.event_states_date", { event_id: p.event_id }), "event", p.event_id);
        if (!dz) return none(word("progressions.event_date_states", { event_id: p.event_id, why: zone.why }), "event", p.event_id);
        return { own_date: { value, precision: w.precision, zone: dz }, own_date_source: "event", own_date_ref: p.event_id, own_date_why: null };
      }
      const facts = listOf(this.events.datedFactsFor({ captureSha: p.capture_sha, viewer: GROUP_SIGHT }), "facts", "dated_facts", "items");
      /** @type {DatedFact | null | undefined} */
      let f = null;
      if (p.dated_fact_id) {
        f = facts.find((x) => x && x.dated_fact_id === p.dated_fact_id) || null;
        if (!f) return none(word("progressions.dated_fact_longer", { dated_fact_id: p.dated_fact_id }), "dated_fact", p.dated_fact_id);
      } else if (facts.length === 1) f = facts[0];
      else return none(facts.length ? word("progressions.events_holds_dated", { facts: facts.length }) : word("progressions.events_holds_dated_fact"));
      if (f.upper_bound) return none(word("progressions.dated_fact_upper", { dated_fact_id: f.dated_fact_id }), "dated_fact", f.dated_fact_id);
      const dz = f.zone || zone.zone;
      if (!dz) return none(word("progressions.dated_fact_states", { dated_fact_id: f.dated_fact_id, why: zone.why }), "dated_fact", f.dated_fact_id);
      return { own_date: { value: f.value, precision: f.precision || "day", zone: dz }, own_date_source: "dated_fact",
               own_date_ref: f.dated_fact_id ?? null, own_date_why: null };
    } catch (e) {
      return none(`events could not answer: ${String(e && /** @type {{ message?: unknown }} */ (e).message || e).slice(0, 200)}`);
    }
  }

  /* R16 (K1444 (ii)): the capture date of a document with no own date, shown as a bound only, never as the date: its
     registration (provenance), else its reading's date (extraction), or null. */
  /** @param {string} captureSha @returns {{ at: string, from: string } | null} */
  #captureBound(captureSha) {
    try {
      const home = this.provenance.homeOf(captureSha);
      if (home && typeof home.registered === "string" && home.registered) return { at: home.registered, from: "registered" };
      const r = this.extraction.readingOf(captureSha);
      if (r && r.reading && typeof r.reading.at === "string") return { at: r.reading.at, from: "read" };
    } catch { /* no bound */ }
    return null;
  }

  /* R16, R32: the deadline a stage's interval sets after its predecessor's documents: counted by `civil-time` from each
     document's own date in the interval's units on the local day, the latest governing. A document with no own date
     makes it undetermined, its capture date named as a bound only. `{earliest, latest, from}` (the latest reading's
     due and the earliest's; equal when exact) or `{undetermined, why, bounds}`. */
  /** @param {PlacedDocument[]} predDocs @param {string | null | undefined} within @param {Interval} iv @returns {Deadline | DeadlineUndetermined} */
  #deadline(predDocs, within, iv) {
    const undated = predDocs.filter((d) => !d.own_date);
    if (undated.length) {
      const bounds_ = undated.map((d) => ({ capture_sha: d.capture_sha, own_date_why: d.own_date_why, bound: this.#captureBound(d.capture_sha) }));
      return { undetermined: true, bounds: bounds_,
               why: bounds_.map((b) => word("progressions.why.document_date", { capture_sha: b.capture_sha, own_date_why: b.own_date_why,
                 from: b.bound ? word("progressions.why.captured_bound_date", { from: b.bound.from, at: b.bound.at }) : "" })).join("; ") };
    }
    const rule = intervalRule(iv, within);
    /** @type {DateTime | null} */
    let earliest = null;
    /** @type {DateTime | null} */
    let latest = null;
    for (const d of predDocs) {
      /** @type {{ refused?: string, undetermined?: true, due?: Due, why?: string | Reason }} the refusal, the undetermined answer or the due */
      const r = evaluateRule({ rule, anchor: /** @type {DateTime} no document is undated here (returned above) */ (d.own_date),
                               view: { time_zone: { value: /** @type {DateTime} no document is undated here */ (d.own_date).zone } } });
      if (!r || r.refused || r.undetermined || !r.due)
        return { undetermined: true, bounds: [], why: word("progressions.why.deadline_undetermined", { capture_sha: d.capture_sha, own_date: dateText(d.own_date), row: r && r.why || word("progressions.why.the_deadline_is_undetermined") }) };
      const [e, l] = /** @type {[DateTime, DateTime]} a due is a date-time or its two candidates (civil-time R17) */
        (/** @type {{ candidates?: DateTime[] }} a date-time has no candidates */ (r.due).candidates
          ? /** @type {{ candidates: DateTime[] }} candidates checked */ (r.due).candidates : [r.due, r.due]);
      earliest = later(earliest, e);
      latest = later(latest, l);
    }
    return { earliest: /** @type {DateTime} every caller passes at least one document, so the loop set it */ (earliest),
             latest: /** @type {DateTime} every caller passes at least one document, so the loop set it */ (latest) };
  }

  /* R16: the clock of every missing-required-undischarged stage with a parsable interval and a placed predecessor:
     `{finding, within_interval, predecessor_stage, deadline}` with `deadline` from #deadline. */
  /** @param {Instance} inst @returns {Clock[]} */
  #clocks(inst) {
    /** @type {Clock[]} */
    const out = [];
    if (!inst || !inst.found || !Array.isArray(inst.findings)) return out;
    const missing = inst.findings.filter((f) => f.kind === "missing_predecessor");
    if (!missing.length) return out;
    const within = new Map(/** @type {WithinRow[]} */ (this.#rows(`SELECT stage_key, within_interval FROM progression_stages WHERE progression_key=?`,
                                      inst.progression_key)).map((r) => [r.stage_key, r.within_interval]));
    const numbers = new Map(/** @type {StageNoRow[]} */ (this.#rows(`SELECT stage_key, stage_no FROM progression_stages WHERE progression_key=?`,
                                       inst.progression_key)).map((r) => [r.stage_key, r.stage_no]));
    const stageByKey = new Map((inst.stages || []).map((s) => [s.stage_key, s]));
    for (const f of missing) {
      const wi = within.get(f.stage_key);
      const iv = readInterval(wi);
      if (!iv || !f.after_stage) continue;
      const anchor = stageByKey.get(f.after_stage);
      if (!anchor || !anchor.present) continue;
      out.push({ finding: f, within_interval: wi, interval: iv, predecessor_stage: f.after_stage,
                 predecessor_no: numbers.get(f.after_stage) ?? null, documents: anchor.documents,
                 deadline: this.#deadline(anchor.documents, wi, iv) });
    }
    return out;
  }

  /* R16: one clock read at `nowMs`: `overdue`, `not_overdue` or `undetermined` (a body is overdue only after the latest
     reading of its deadline, K1444 (i)), and the instants at which that answer next changes. */
  /** @param {Clock} c @param {number} nowMs @returns {Judgement} */
  #judge(c, nowMs) {
    const d = c.deadline;
    if (d.undetermined) return { state: "undetermined", why: d.why, wakes: [] };
    const due = d.earliest.value === d.latest.value && d.earliest.precision === d.latest.precision ? d.latest : { candidates: [d.earliest, d.latest] };
    const o = overdueOn({ due, at: instantOf(nowMs), side: "body" });
    const wakes = /** @type {number[]} only finite numbers pass the filter */ ([endMs(d.earliest), endMs(d.latest)].filter((t) => Number.isFinite(t)));
    if (o === "overdue" || o === "not_overdue") return { state: o, why: null, wakes };
    return { state: "undetermined", why: o && o.why ? o.why : word("progressions.why.the_deadline_is_undetermined"), wakes };
  }

  /* R45 (DEC-243, DEC-239): the members' words for an `overdue_successor` finding, by key: `progression.nodoc` leads,
     then `progression.expects` with its deadline day, or `progression.expects.undetermined` where the predecessor has no
     own date to count from. The words are read through `setup-words`, and none says "overdue", "late" or "missing". */
  /** @param {Clock} c @param {string | null} deadline @returns {Says} */
  #says(c, deadline) {
    const lead = { key: "progression.nodoc", vars: {} };
    const vars = deadline === null ? { interval: c.within_interval, n: c.predecessor_no }
                                   : { interval: c.within_interval, n: c.predecessor_no, date: deadline };
    const key = deadline === null ? "progression.expects.undetermined" : "progression.expects";
    return { key, vars, lead, words: `${word(lead.key)} ${word(key, vars)}` };
  }

  /* R49 (T51 fix round 10; K5186): a missing_predecessor finding, a step not yet due, says what it expects as R45's
     overdue_successor does: from its clock (R16), `progression.expects` with the deadline day, or the undetermined form.
     A step with no clock (no parsable interval, or its predecessor not placed) says nothing: `says` is null. */
  /** @param {Instance} inst @returns {void} */
  #missingSays(inst) {
    const says = new Map(this.#clocks(inst).map((c) => [c.finding, this.#says(c, c.deadline.undetermined ? null : c.deadline.latest.value)]));
    for (const f of inst.findings)
      if (f.kind === "missing_predecessor") f.says = says.get(f) || null;
  }

  /* R16: the overdue findings of one instance at `nowMs`, each also a missing predecessor, carrying its grade: `overdue:
     true` past its deadline, `overdue: "undetermined"` where the dates do not settle it, with why. */
  /** @param {Instance} inst @param {number} nowMs @returns {OverdueFinding[]} */
  #overdue(inst, nowMs) {
    /** @type {OverdueFinding[]} */
    const out = [];
    for (const c of this.#clocks(inst)) {
      const j = this.#judge(c, nowMs);
      if (j.state === "not_overdue") continue;
      const f = c.finding;
      const d = c.deadline;
      const head = { kind: "overdue_successor", stage_key: f.stage_key, stage_label: f.stage_label,
                     required: f.required, after_stage: f.after_stage, definition_version: f.definition_version,
                     predecessor_stage: c.predecessor_stage, within_interval: c.within_interval,
                     predecessor_dates: c.documents.map((x) => ({ capture_sha: x.capture_sha, own_date: x.own_date,
                                                                  own_date_source: x.own_date_source })),
                     grade: f.grade, grade_determined: f.grade_determined };
      if (j.state === "undetermined") {
        out.push({ ...head, overdue: "undetermined", deadline: d.undetermined ? null : d.latest.value,
                   deadline_earliest: d.undetermined ? null : d.earliest.value, bounds: d.undetermined ? d.bounds : [],
                   why: j.why, says: this.#says(c, d.undetermined ? null : d.latest.value),
                   detail: `whether the '${f.stage_key}' stage is past its '${c.within_interval}' deadline after '${c.predecessor_stage}'`
                         + ` is undetermined: ${j.why}` });
        continue;
      }
      const L = /** @type {Deadline} judged overdue, so the deadline is determined (#judge) */ (d).latest;
      const today = localDay(instantOf(nowMs), L.zone);
      /* how late, in the interval's own units, counted on local days (a day rule's due is a day, civil-time R9) */
      /** @type {{ max?: number, undetermined?: true, refused?: string } | null} the span, or why it is not one */
      const sp = typeof today === "string"
        ? span(L, { value: today, precision: "day", zone: L.zone }, { unit: c.interval.unit === "weeks" ? "days" : c.interval.unit })
        : null;
      const amount = sp && Number.isFinite(sp.max)
        ? (c.interval.unit === "weeks" ? Math.floor(/** @type {number} finite, checked */ (sp.max) / 7) : /** @type {number} finite, checked */ (sp.max))
        : null;
      out.push({ ...head, overdue: true, deadline: L.value,
                 deadline_earliest: /** @type {Deadline} judged overdue, so determined */ (d).earliest.value, deadline_zone: L.zone,
                 predecessor_at: /** @type {DateTime} a determined deadline's documents are all dated */
                   (c.documents.map((x) => x.own_date).reduce(later, null)).value,
                 overdue_by: { amount, unit: c.interval.unit },
                 overdue_by_ms: nowMs - Number(endMs(L)), says: this.#says(c, L.value),
                 detail: localize("progressions.index.the_stage_key_stage_is", "the '{stage_key}' stage is {required} required and still absent past its '{within_interval}' deadline after '{predecessor_stage}' ({value}, the local day in {zone}) -- an overdue successor (framework 8.2, temporal), carrying the instance's grade", { stage_key: String(f.stage_key), required: String(f.required), within_interval: String(c.within_interval), predecessor_stage: String(c.predecessor_stage), value: String(L.value), zone: String(L.zone) }) });
    }
    return out;
  }

  /** @returns {PairRow[]} */
  #pairs() {
    return /** @type {PairRow[]} */ (this.#rows(`SELECT DISTINCT progression_key, entity_id FROM progression_instances ORDER BY progression_key, entity_id`));
  }

  /** R17: how many required successors are overdue at `now`, and the earliest deadline strictly after it (never now, so
   *  a consumer never re-arms to now). Writes nothing. */
  /** @param {unknown} [now] milliseconds, else the configured clock @returns {OverdueScan} */
  overdueScan(now) {
    const nowMs = this.nowMs(now);
    let overdue = 0;
    /** @type {number | null} */
    let next = null;
    for (const p of this.#pairs())
      for (const c of this.#clocks(this.#assemble(p.progression_key, p.entity_id))) {
        const j = this.#judge(c, nowMs);
        if (j.state === "overdue") overdue += 1;
        for (const t of j.wakes) if (t > nowMs && (next === null || t < next)) next = t;
      }
    return { overdue_count: overdue, next_deadline: next, next_deadline_at: next === null ? null : instantOf(next) };
  }


  /* ===================================================================== *
   * THE FEEDS (R18, R19; REC-6, REC-7, REC-9, REC-184, D-552).
   * ===================================================================== */

  /** R18 (`op=proposals`): one walk over every threaded instance, at `nowMs` when an in-plane caller passes its own
   *  instant (R16), else at the configured clock; the route passes none (R43). `instances[]` each instance with an
   *  open finding (missing, then overdue, then any other kind); `proposals[]` one per (progression, stage) of the
   *  missing findings, carrying its instances; `dispositions[]` every decision recorded. A finding an applying
   *  decision governs leaves the first two and stays in the third (D-79: aged, never vanished). */
  /** @param {unknown} [nowMs] an in-plane caller's instant, else the configured clock @returns {Feed} */
  proposalsFeed(nowMs) {
    const now = this.nowMs(nowMs);
    /** @type {Map<string, FeedDisposition>} */
    const recorded = new Map(/** @type {Array<[string, FeedDisposition]>} */ ([]));
    /** @type {Map<string, DefinitionVersion | null>} */
    const curOf = new Map(/** @type {Array<[string, DefinitionVersion | null]>} */ ([]));
    for (const d of /** @type {FeedDispositionRow[]} */ (this.#rows(`SELECT progression_key, stage_key, state, reason, decided_by, at, definition_version FROM proposal_dispositions`))) {
      if (!curOf.has(d.progression_key)) curOf.set(d.progression_key, this.definitionVersionOf(d.progression_key));
      recorded.set(d.progression_key + "::" + d.stage_key, { ...d, ...dispositionVersionView(d, curOf.get(d.progression_key)) });
    }
    /** @param {string} pk @param {string} sk @returns {boolean} */
    const aged = (pk, sk) => { const d = recorded.get(pk + "::" + sk); return !!(d && d.applies); };
    /** @type {FeedInstance[]} */
    const instances = [];
    /** @type {Map<string, Proposal>} */
    const groups = new Map(/** @type {Array<[string, Proposal]>} */ ([]));
    for (const p of this.#pairs()) {
      const inst = this.#assemble(p.progression_key, p.entity_id);
      /** @param {Finding} f @returns {boolean} */
      const open = (f) => !aged(inst.progression_key, f.stage_key);
      const missing = (inst.findings || []).filter((f) => f.kind === "missing_predecessor" && open(f));
      const overdueF = this.#overdue(inst, now).filter(open);
      const others = (inst.findings || []).filter((f) => f.kind !== "missing_predecessor" && open(f));
      const overdueByStage = new Map(overdueF.map((f) => [f.stage_key, f]));
      /* R46: every finding left here is governed by no applying decision, so its state is `open` */
      const findings = [...missing, ...overdueF, ...others].map((f) => ({ ...f, state: "open" }));
      if (!findings.length) continue;
      const entityLabel = inst.entity ? inst.entity.label : null;
      instances.push({ progression_key: inst.progression_key, progression_label: inst.label,
                       definition_version: inst.definition_version,
                       entity_id: inst.entity_id, entity_label: entityLabel, findings });
      /* D-79: ONE proposal per (progression, stage); overdue annotates it and never splits it. */
      for (const f of missing) {
        const key = inst.progression_key + "::" + f.stage_key;
        let g = groups.get(key);
        if (!g) {
          const prior = recorded.get(key) || null;
          g = { key, progression_key: inst.progression_key, progression_label: inst.label,
                stage_key: f.stage_key, stage_label: f.stage_label, required: f.required,
                definition_version: inst.definition_version, surfaced_by: "machine", overdue_count: 0, instances: [],
                overdue_undetermined_count: 0, prior_disposition: prior
                  ? { state: prior.state, reason: prior.reason, decided_by: prior.decided_by, at: prior.at,
                      definition_version: prior.definition_version, definition_version_state: prior.definition_version_state,
                      applies: false, applies_because: prior.applies_because }
                  : null };
          groups.set(key, g);
        }
        const od = overdueByStage.get(f.stage_key) || null;
        if (od && od.overdue === true) g.overdue_count += 1;
        else if (od) g.overdue_undetermined_count += 1;
        g.instances.push({ entity_id: inst.entity_id, entity_label: entityLabel,
                           progression_key: inst.progression_key, definition_version: inst.definition_version,
                           grade: f.grade_determined ? f.grade : null, grade_determined: f.grade_determined === true,
                           overdue: od ? od.overdue : false, deadline: od ? od.deadline : null });
      }
    }
    /** @type {Proposal[]} */
    const proposals = [];
    for (const g of groups.values()) {
      g.n = g.instances.length;
      const anyUndetermined = g.instances.some((i) => !i.grade_determined || !i.grade);
      g.grade_determined = !anyUndetermined;
      g.grade = anyUndetermined ? null : g.instances.map((i) => /** @type {string} every grade is determined here (checked above) */ (i.grade)).reduce((a, b) => this.connections.weakerGrade(a, b));
      g.overdue = g.overdue_count > 0;
      g.kinds = g.overdue ? ["missing_predecessor", "overdue_successor"] : ["missing_predecessor"];
      proposals.push(g);
    }
    proposals.sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    const dispositions = [...recorded.values()]
      .map((d) => ({ key: d.progression_key + "::" + d.stage_key, progression_key: d.progression_key, stage_key: d.stage_key,
                     state: d.state, reason: d.reason, decided_by: d.decided_by, at: d.at,
                     definition_version: d.definition_version, definition_version_state: d.definition_version_state,
                     current_definition_version: d.current_definition_version,
                     applies: d.applies, applies_because: d.applies_because }))
      .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    return { ok: true, instances, proposals, dispositions,
             instance_count: instances.length, proposal_count: proposals.length, disposition_count: dispositions.length };
  }

  /** R19 (`op=captureprogressions`): every (progression, entity, stage) at which a capture is placed, each instance
   *  assembled once, with its missing, overdue and other findings, each carrying `established`, `needs_confirmation`
   *  and its decision, and the instance's `open_finding_count`. Overdue is judged at `nowMs` when an in-plane caller
   *  passes one, else at the configured clock; the route passes none (R43, K3033). */
  /** @param {{ captureSha?: unknown, nowMs?: unknown }} [args] @returns {CaptureProgressions | NoShaRefusal} */
  captureProgressions({ captureSha, nowMs } = {}) {
    /* R19 (N285): a request naming no digest is extraction's one answer (its R63), minted there */
    if (typeof captureSha !== "string" || !captureSha)
      return noSha("progression membership is read for a captured document, by its capture sha256 "
                   + "(op=captureprogressions&sha256=...)");
    const now = this.nowMs(nowMs);
    const rows = /** @type {PlacedStageRow[]} */ (this.#rows(
      `SELECT DISTINCT progression_key, entity_id, stage_key FROM progression_instances
         WHERE capture_sha=? ORDER BY progression_key, entity_id, stage_key`, captureSha));
    /** @type {Map<string, { inst: Instance, overdue: OverdueFinding[], decided: Map<string, FindingDisposition> }>} */
    const assembled = new Map(/** @type {Array<[string, { inst: Instance, overdue: OverdueFinding[], decided: Map<string, FindingDisposition> }]>} */ ([]));
    /** @template {Finding} F @param {F} f @returns {F & { established: boolean, needs_confirmation: boolean }} */
    const project = (f) => ({ ...f, established: f.grade_determined === true && isEstablished(f.grade),
                              needs_confirmation: f.grade === "C" });
    /** @type {CaptureInstance[]} */
    const instances = [];
    for (const r of rows) {
      const ck = r.progression_key + "\u0000" + r.entity_id;
      let a = assembled.get(ck);
      if (!a) {
        const inst = this.#assemble(r.progression_key, r.entity_id);
        a = { inst, overdue: inst && inst.found ? this.#overdue(inst, now) : [],
              decided: inst && inst.found ? this.#decisionsByStage(inst.progression_key) : new Map(/** @type {Array<[string, FindingDisposition]>} */ ([])) };
        assembled.set(ck, a);
      }
      const inst = a.inst;
      if (!inst || !inst.found) continue;
      const stage = (inst.stages || []).find((s) => s.stage_key === r.stage_key);
      const missing = inst.findings.filter((f) => f.kind === "missing_predecessor");
      const others = inst.findings.filter((f) => f.kind !== "missing_predecessor");
      const findings = [...missing, ...a.overdue, ...others].map(project)
        .map((f) => withState(f, a.decided.get(f.stage_key) ?? null));
      instances.push({ progression_key: inst.progression_key, progression_label: inst.label,
                       definition_version: inst.definition_version,
                       entity_id: inst.entity_id, entity_label: inst.entity ? inst.entity.label : null,
                       stage_key: r.stage_key, stage_label: stage ? stage.label : r.stage_key,
                       findings, finding_count: findings.length,
                       open_finding_count: findings.filter((f) => f.state === "open").length });
    }
    return { ok: true, capture_sha: captureSha, count: instances.length, instances };
  }

  /* ===================================================================== *
   * THE CONNECTION OWNER (R40; connection-grammar R2, R6–R9; B1a.8).
   * ===================================================================== */

  /** R40: "placed on a declared flow", `connection-grammar`'s `neighbours` contract. For an entity node, each current
   *  placement on its instances; for an event node (`EVT-`), the placements naming it; for any other record id (the
   *  bundle a document is filed in), the placements of its documents. Each is one connection from the event the
   *  placement names, else the document's bundle, to the instance's entity, with the stage and definition version, its
   *  grade the placement's (R7), `valid` the placement's own date (R37) or unstated. A bundle the viewer may not see is
   *  neither returned nor counted (R13). Synchronous; writes nothing and records no reading. */
  /** @param {NeighboursArgs} [args] @returns {NeighboursRefused | NeighboursPage} */
  neighbours({ node, kinds = null, at, page = null, viewer, scope = null } = {}) {
    if (viewer === undefined || viewer === null || viewer === "")
      return { refused: "VIEWER_MISSING", why: word("duties.why.read_names_member") };
    void scope;   /* no hunch kind is this module's (connection-grammar R8) */
    if (Array.isArray(kinds) && !kinds.includes(PLACED_KIND)) return { items: [] };
    if (typeof node !== "string" || !node) return { items: [] };
    const col = /^ENT-/.test(node) ? "entity_id" : /^EVT-/.test(node) ? "event_id" : "bundle_id";
    const keep = this.#redactor(viewer);
    const rows = /** @type {NeighbourRow[]} */ (this.#rows(
      `SELECT progression_key, entity_id, stage_key, capture_sha, bundle_id, grade, event_id, dated_fact_id FROM progression_instances
         WHERE ${col}=? ORDER BY progression_key, entity_id, stage_key, capture_sha`, node)).filter((r) => keep(r.bundle_id) !== null);
    if (rows.length > BOUNDS.hub)
      return { items: [], hub: { set_size: rows.length, why: word("progressions.why.placed_declared_flows", { node, hub: BOUNDS.hub }) } };
    const zone = this.#zone();
    /** @type {Map<string, number | undefined>} */
    const versions = new Map(/** @type {Array<[string, number | undefined]>} */ ([]));
    /** @type {Placed[]} */
    const items = [];
    for (const r of rows) {
      if (!versions.has(r.progression_key)) versions.set(r.progression_key, this.definitionVersionOf(r.progression_key).version);
      const own = this.#ownDate(r, zone);
      const d = own.own_date;
      const valid = d ? { from: d.value, to: d.value, precision: d.precision, zone: d.zone }
        /* unstated: both bounds null ("not stated", never "always"); the zone is a label the shape requires and no
           bound reads it */
        : { from: null, to: null, precision: "day", zone: zone.zone || "Etc/Unknown" };
      /** @type {TimeRefusal | Undetermined | "in" | "out"} */
      let v;
      try { v = validAt({ valid }, at); } catch (e) { return { refused: "AT_INVALID", why: String(e && /** @type {{ message?: unknown }} */ (e).message || e).slice(0, 200) }; }
      if (v && /** @type {{ refused?: string }} only a refusal carries refused */ (v).refused)
        return { refused: "AT_INVALID", why: /** @type {TimeRefusal} refused, checked */ (v).why };
      if (v === "out") continue;
      const from = r.event_id || r.bundle_id;
      items.push({ id: `placed:${r.progression_key}:${r.stage_key}:${r.capture_sha}:${r.entity_id}${r.event_id ? `:${r.event_id}` : ""}`,
                   from, to: r.entity_id, kind: PLACED_KIND, owner: "progressions", valid,
                   evidence: [{ source: r.capture_sha, bundle_id: r.bundle_id, progression_key: r.progression_key, stage_key: r.stage_key }],
                   grade: { assertion: r.grade, ends: [r.grade, r.grade] }, derived: null,
                   progression_key: r.progression_key, stage_key: r.stage_key, definition_version: versions.get(r.progression_key),
                   own_date_source: own.own_date_source,
                   ...(v === "in" ? {} : { undetermined: { why: v && v.why ? v.why : `${own.own_date_why || word("progressions.why.date")}` } }) });
    }
    const start = Number.isInteger(page) && page > 0 ? page : 0;
    const slice = items.slice(start, start + BOUNDS.fanout);
    return start + BOUNDS.fanout < items.length ? { items: slice, next: start + BOUNDS.fanout } : { items: slice };
  }

  /* ===================================================================== *
   * DECISIONS (R20–R22; REC-7, REC-184, REC-211).
   * ===================================================================== */

  /** R21, R22 (`op=proposedispose`, its progression arm): record a member's deferral or dismissal of a derived question,
   *  keyed (progression, stage), without minting a bundle (declining is not authoring, D-79). The act binds the
   *  definition version the member saw (REC-211). With `items`, each item is decided on its own under the per-item
   *  weight, the decider forced onto every item. */
  /**
   * @param {DisposeArgs} [args]
   * @returns {Disposed | ProgressionRefusal | GenericRefusal | NotADisposition<string> | PerItemApplied | PerItemRefusal}
   */
  disposeProposal({ progressionKey, stageKey, key, to, state, reason, definitionVersion = null, decidedBy = null, items } = {}) {
    if (items !== undefined)
      return perItem("proposedispose", { items, progressionKey, stageKey, key, to, state, reason, definitionVersion },
                     { decidedBy }, (/** @type {DisposeArgs} */ b) => this.disposeProposal(b),
                     { itemKeys: DISPOSE_ITEM_KEYS, sharedKeys: DISPOSE_SHARED_KEYS });
    let pk = str(progressionKey), sk = str(stageKey);
    if ((!pk || !sk) && typeof key === "string" && key.includes("::")) {
      const i = key.indexOf("::");
      if (!pk) pk = key.slice(0, i).trim();
      if (!sk) sk = key.slice(i + 2).trim();
    }
    if (!pk) return generic("NO_KEY", "a proposal disposition names its progression (progressionKey, or key='progression::stage')");
    const unstaged = this.#stageNamed(sk, "a proposal disposition names the stage it ages (stageKey, or key='progression::stage')");
    if (unstaged) return unstaged;
    const st = str(to) || str(state);
    /* R35: the one answer to a word that is no disposition, minted in `notADisposition` */
    const undisposed = notADisposition(st);
    if (undisposed) return undisposed;
    const why = String(reason ?? "").trim();
    const unreasoned = this.#reasonStated(why, "deferring or dismissing the record's own question is recorded with a reason, in the "
                                          + "member's own words — a disposition with no reason ages a finding with no account of why");
    if (unreasoned) return unreasoned;
    /* DEC-49 REGION is-reason-bounded — C-100.21. */
    if (why.length > DISPOSITION_REASON_MAX || /["\\\r\n]/.test(why))
      return refusal("BAD_REASON", `a reason is at most ${DISPOSITION_REASON_MAX} characters and cannot contain a quote, `
                                 + `a backslash, or a newline: the restricted frontmatter grammar has no escapes`);
    /* END DEC-49 REGION is-reason-bounded */
    const by = decidedBy == null ? "" : String(decidedBy).trim();
    /* DEC-49 REGION is-decider-stamped — C-100.22. */
    if (!by)
      return refusal("NO_DECIDER", "a disposition is recorded under the deciding member, stamped from the session. An "
                                 + "unnamed decider cannot age the record's question.");
    /* END DEC-49 REGION is-decider-stamped */
    const absent = this.#declared(pk, "define the progression first (op=progressiondefine); a proposal exists only for a defined one")
      || this.#stageOf(pk, sk, `'${sk}' is not a stage of progression '${pk}' — a disposition must name a real stage`,
                       { progression_key: pk, stage_key: sk });
    if (absent) return absent;
    const currentVersion = this.definitionVersionOf(pk).version;
    /* a number, or a string holding one; a boolean, object or array says nothing about what was read */
    const seen = (typeof definitionVersion === "number" || (typeof definitionVersion === "string" && definitionVersion.trim() !== ""))
      ? Number(definitionVersion) : NaN;
    /* DEC-49 REGION is-dispose-version-named — REC-211/C-33.42. */
    if (!Number.isInteger(seen) || seen < 1)
      return refusal("NO_DEFINITION_VERSION",
        "a disposition is a judgment of ONE version of the declared flow — the one the member was reading when they decided "
        + "(framework §8.2). Send `definitionVersion` as the version op=proposals published beside this proposal "
        + `(it is standing at ${currentVersion}). Nothing was recorded.`,
        { progression_key: pk, stage_key: sk, definition_version: null, current_definition_version: currentVersion,
          requires: ["definitionVersion"] });
    /* END DEC-49 REGION is-dispose-version-named */
    /* DEC-49 REGION is-dispose-version-current — REC-211/C-33.43: earlier, or never held, is refused alike. */
    if (seen !== currentVersion)
      return refusal("DEFINITION_MOVED",
        `this decision names version ${seen} of '${pk}' and version ${currentVersion} is standing. Read the proposal again `
        + `(op=proposals) and decide against the version in force; the earlier version still reads back in full `
        + `(op=progression&version=${seen}). Nothing was recorded — no disposition was written and no proposal moved.`,
        { progression_key: pk, stage_key: sk, definition_version: seen, current_definition_version: currentVersion });
    /* END DEC-49 REGION is-dispose-version-current */
    const at = this.now();
    /* R22: one decision per (progression, stage), replaced on re-decision; no bundle, history or manifest is written. */
    this.sql.exec(
      `INSERT INTO proposal_dispositions (progression_key,stage_key,state,reason,decided_by,at,definition_version)
       VALUES (?,?,?,?,?,?,?)
       ON CONFLICT(progression_key,stage_key) DO UPDATE SET
         state=excluded.state, reason=excluded.reason, decided_by=excluded.decided_by, at=excluded.at,
         definition_version=excluded.definition_version`,
      pk, sk, st, why.slice(0, DISPOSITION_REASON_MAX), by.slice(0, 200), at, currentVersion);
    return { ok: true, key: pk + "::" + sk, progression_key: pk, stage_key: sk,
             to: st, state: st, reason: why, decided_by: by, at, bundle: null, definition_version: currentVersion };
  }
}

/** The ops whose handlers moved here (K3): the control plane routes, authenticates and stamps them (`declaredBy`,
 *  `threadedBy` in the body; `viewer` in the URL, read after the body so a body cannot set it). `op=proposedispose`
 *  is `queue`'s, whose project-scoped arm routes the progression shape here (`disposeProposal`). */
/**
 * @param {Progressions} p
 * @param {URL} url the request's URL, whose query names the key, id, version, viewer and paging
 * @param {{ readonly [field: string]: unknown } | null | undefined} body the request's body as the door decoded it
 * @returns {ProgressionOps}
 */
export function progressionOps(p, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  return {
    progressiondefine: () => p.defineProgression({ ...(body || {}), viewer: q("viewer") }),
    progression: () => p.readProgression({ progressionKey: q("key"), version: q("version"), viewer: q("viewer") }),
    /* R48: the definitions listed, paged */
    progressions: () => p.listProgressions({ limit: q("limit") ?? (body && body.limit), after: q("after") ?? (body && body.after),
                                             viewer: q("viewer") }),
    thread: () => p.threadInstance({ ...(body || {}), viewer: q("viewer") }),
    instance: () => p.readInstance({ progressionKey: q("key"), entityId: q("id"), viewer: q("viewer") }),
    discharge: () => p.dischargeStage({ ...(body || {}), viewer: q("viewer") }),
    exceptions: () => p.readExceptions({ progressionKey: q("key"), entityId: q("id"), viewer: q("viewer") }),
    /* R43 (N983): both are evaluated at the server's instant, R16's configured clock, since their answers (which stage
       is overdue, `overdue_count`) may gate an act; a `now` or `nowMs` in the query or the body is never read. */
    /* R44: the entity set is the caller's, as a list in the body or comma-separated in the query */
    instances: () => p.instancesFor({ set: (body && body.set) ?? q("set"), limit: q("limit") ?? (body && body.limit),
                                      after: q("after") ?? (body && body.after), viewer: q("viewer") }),
    proposals: () => p.proposalsFeed(),
    captureprogressions: () => p.captureProgressions({ captureSha: q("sha256") }),
  };
}

/* R47 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  progressiondefine: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("progressions.declared.progressiondefine", "progression definition, keyed by progression key"),
    fields: { accepts: ["progressionKey","label","note","stages","basis","citation"], requires: ["progressionKey","label","stages"] } },
  thread: { classes: ["admin","member","probe"], mutating: true, weight: "reversible", description: localize("progressions.declared.thread", "progression instance write, keyed by (progression, entity)"),
    fields: { accepts: ["progressionKey","entityId","placements"], requires: ["progressionKey","entityId","placements"] } },
  discharge: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("progressions.declared.discharge", "exception document, keyed by (progression, entity, stage)"),
    fields: { accepts: ["progressionKey","entityId","stageKey","stage","captureSha","capture_sha","reason","citation"], requires: ["progressionKey","entityId",["stageKey","stage"],["captureSha","capture_sha"],"reason","citation"] } },
  progression: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: "act.progression.label.timeline",
    fields: { accepts: ["key","version"], requires: ["key"] } },
  progressions: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("progressions.declared.progressions", "the progression definitions, listed"),
    fields: { accepts: ["limit","after"], requires: [] } },
  instance: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: "act.instance.label.timeline",
    fields: { accepts: ["key","id"], requires: ["key","id"] } },
  captureprogressions: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: "act.captureprogressions.label.document",
    fields: { accepts: ["sha256"], requires: ["sha256"] } },
});

/** @type {WeakMap<object, Progressions>} */
const instances = new WeakMap();

/* "A conversion leaves unstated what a provider cannot yet take": the host handed to `entitiesOf`. entities states its
   storage's `sql.exec` as answering an iterator whose end is `undefined`, where record-core, provenance and extraction
   state the same handle's end `void`; the Durable Object's storage is all of them, and entities' code only iterates the
   rows. It waits on entities stating the handle its code reads. And the record handed with it: entities states its
   option `record` as record-core's whole instance and reads more of it than `RecordDep` (`allocId`, `getSetting`);
   `recordOf(host)` is that instance, a test's own `record` may be less. Stating it waits on this module's own run-time
   change (handing entities record-core's instance), for the purpose that takes flaws. */
/** @param {ProgressionsHost | { record: RecordDep }} v @returns {*} the value, unstated */
const unstated = (v) => v;

/** K61: the one instance per host, created on the first call with `deps`. It declares its tables to purge (R29). */
/**
 * @param {ProgressionsHost} host the Durable Object's state
 * @param {ProgressionsOptions} [deps]
 * @returns {Progressions}
 * @throws {Error} when record-core refuses the tables or the figures (a defect of the wiring)
 */
export function progressionsOf(host, deps) {
  let p = instances.get(host);
  if (!p) {
    /** @type {ProgressionsOptions} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    p = new Progressions({ ...d, storage, record,
                           extraction: d.extraction || extractionOf(host),
                           provenance: d.provenance || provenanceOf(host),
                           entities: d.entities || entitiesOf(unstated(host), unstated({ record })),
                           connections: d.connections || { weakerGrade },
                           events: d.events || (() => EVENTS.eventsOf(host)),
                           standards: d.standards || (() => STANDARDS.standardsOf(host, { record })),
                           zoneOf: d.zoneOf || (() => governingZone(localFactsOf(host, { record }))) });
    /* R42: every table declared explicitly, with its classes; a refusal is a defect of the wiring and throws. The
       instance is held only once declared, so a later call never answers one whose tables were refused. */
    const declared = record.declareTable("progressions", /** @type {TableEntry[]} frozen; declareTable only reads its entries */ (PROGRESSIONS_TABLES));
    if (declared && declared.ok === false)
      throw new Error(`progressions: record-core refused its tables: ${declared.reason} ${declared.table || ""}`.trim());
    registerFigures(p);
    instances.set(host, p);
  }
  made.add(p);
  return p;
}

/* R16: the governing `time_zone` as `local-facts` answers it (its R2): the one value that governs over every active
   profile, or null with why when none governs or the profiles' governing zones differ. */
/** @param {LocalFacts} lf @returns {string | { zone: null, why: string }} */
function governingZone(lf) {
  const all = lf.factStatus({});
  const zones = new Set((all && Array.isArray(all.facts) ? all.facts : [])
    .filter((f) => f && f.fact && f.fact.fact === "time_zone" && f.status !== "absent" && f.governs)
    .map((f) => (typeof /** @type {Governs} kept by the filter above */ (f.governs).value === "string" ? /** @type {Governs} kept by the filter above */ (f.governs).value
      : /** @type {Governs} kept by the filter above */ (f.governs).value
        && /** @type {{ value?: JsonValue }} a governing record's own value; any other value has none */ (/** @type {Governs} kept by the filter above */ (f.governs).value).value))
    .filter((z) => typeof z === "string" && z));
  if (zones.size === 1) return /** @type {string} the one zone, kept only if a string (filtered above) */ ([...zones][0]);
  return { zone: null, why: zones.size ? word("progressions.why.active_profiles_governing", { zones: [...zones].join(", ") })
                                       : word("progressions.why.time_zone_governs") };
}

/* R40: every instance `progressionsOf` has made in this isolate. */
/** @type {Set<Progressions>} */
const made = new Set();

/** R40 (K1563 (1)): registered once, at load, into `connection-grammar`'s default registry (its R2, R5). Its read takes
 *  the optional `host` the registry passes through unchanged, else the isolate's one instance; with neither, or several
 *  and no host, it refuses `OWNER_HOST_AMBIGUOUS`. */
export const OWNER_REGISTRATION = registerOwner({
  owner: "progressions", kinds: PLACED_KINDS,
  neighbours: (/** @type {unknown} */ a) => {
    const { host = null, ...args } = a && typeof a === "object" ? /** @type {NeighboursArgs & { host?: object | null }} the registry's call, unchanged */ (a) : /** @type {NeighboursArgs & { host?: object | null }} */ ({});
    if (args.viewer === undefined || args.viewer === null || args.viewer === "")
      return { refused: "VIEWER_MISSING", why: word("duties.why.read_names_member") };
    const p = host ? instances.get(host) : made.size === 1 ? [...made][0] : null;
    if (!p) return { refused: "OWNER_HOST_AMBIGUOUS", why: host ? word("progressions.why.progressions_holds_instance")
                       : word("progressions.why.progressions_holds_instances", { size: made.size }) };
    return p.neighbours(args);
  },
});

/** R36 (`build/extraction/legacy-store.md` §4.2 (2)): this module's figures, registered with record-core's
 *  `registerCounts` (its R63) once per storage, when the instance is first made. A record with no seam (a test's
 *  stand-in) is left alone; a refusal (another module reporting one of these figures, or progressions registering
 *  twice) is a defect of the wiring and throws. */
/** @param {Progressions} p @returns {void} @throws {Error} when record-core refuses the figures */
function registerFigures(p) {
  const record = p.record;
  if (!record || typeof record.registerCounts !== "function") return;
  const answer = record.registerCounts("progressions", [...Progressions.COUNT_KEYS], (hid) => p.counts(hid));
  if (answer && answer.ok === false)
    throw new Error(`progressions: record-core refused its figures: ${answer.reason}${answer.heldBy ? ` (held by ${answer.heldBy})` : ""}`);
}

