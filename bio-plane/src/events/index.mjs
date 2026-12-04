/* events (layer 5; T33-26, `build/requirements/events.md`): the things that happen in the world, held apart from the
   dates documents state. A DATED FACT is a document's own stated date (R1–R5); an EVENT is a happening one or more
   records attest (R6–R10), with who took part (R11–R13), its merges and splits (R14), the listeners that move with its
   time (R15, R16), its cited relations (R17–R20), `ACT-` aliases (R21), Legistar and register following (R22–R25, R38;
   `follow.mjs`), the reads (R26–R34), the connection owner (R35), the ops map (R36), the read contract (R37) and, since
   T35, the uses of a power: acts of discretion, waivers and assessments with their facets and `usesOf` (R43–R48;
   `uses.mjs`) and, since T36, who recorded something from a passage (R49; `recorded.mjs`). It
   never stores a sequence, an amount, an absence or the group's own acts, and never infers a cause (R39–R42).
   Reached through `eventsOf(ctx)` (K61). Members see these as the timeline (K1462). */
import { recordOf } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, listenerRefusal, MODULE_ORDER, notAnAdmin, noSuchProject } from "../membership/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { extractionOf, noSha } from "../extraction/index.mjs";
import { contentOf, canonicalExtent, checkContentExtent } from "../content/index.mjs";
import { entitiesOf, noEntity, noSuchEntity, notAProceeding, gradeRank } from "../entities/index.mjs";
import { readHooksOf } from "../reading-pipeline/hooks.mjs";
import { idPattern, isHypothesisId, isMachineIdentity, sha256HexSync, canonicalJson, TESTIMONY_GRADE }
  from "../record-grammar/index.mjs";
import { combine, governingZone } from "../../../jurisdictions/index.mjs";
import { registerOwner } from "../connection-grammar/index.mjs";
import { EVENTS_SCHEMA, EVENTS_ADDED_COLUMNS } from "./schema.mjs";
import { EVENT_CHECKS } from "./checks.mjs";
import { readDate, whenOf, sequenceOf, spanOfBound, placeAgainst, orderByWhen } from "./time.mjs";
import { followedImport, followedRegister, datesOfReading, READ_DATE_CLASSES } from "./follow.mjs";
import { neighboursOf, OWNER_KINDS, SLICE } from "./owner.mjs";
import { USE_KINDS, OUTCOMES, recordDiscretion, recordAssessment, withdrawUse, facetOf, usesOf } from "./uses.mjs";
import { recordedBy } from "./recorded.mjs";
import { reason } from "./reasons.mjs";
import { word, localize } from "../setup-words/index.mjs";

export { EVENTS_SCHEMA, EVENT_CHECKS, USE_KINDS, OUTCOMES };

/** @import { SqlValue, RecordCore, MintExhausted, JsonValue, JsonRecord, GateRefusal, TableEntry, Rebuild, NotAFunction, Refusal as RecordRefusal } from '../record-core/index.mjs' */
/** @import { Membership, NoSuchProjectRefusal } from '../membership/index.mjs' */
/** @import { NotAnAdmin, ListenerRefused } from '../member-roster/index.mjs' */
/** @import { View, FlowStage } from '../../../jurisdictions/types.mjs' */
/** @import { NeighboursArgs } from '../connection-grammar/index.mjs' */
/** @import { Reason } from '../civil-time/kinds.mjs' */
/** @import { StatedDate, BadDate, EventWhen, Order } from './time.mjs' */
/** @import { EventReason } from './reasons.mjs' */
/** @import { OwnerAnswer as OwnerRead, ViewerMissing, Live } from './owner.mjs' */
/** @import { UseFacet as UsesFacet, UseRecorded, UseWithdrawn, UseRefusal, UsesPage, UsesQuery, DiscretionArgs, AssessmentArgs, WithdrawArgs } from './uses.mjs' */
/** @import { RecordedAnswer, RecordedRefused, RecordedUnreadable, NoShaAnswer } from './recorded.mjs' */
/** @import { FollowedImport, FollowedRegister, OneAnswer, ImportArgs, RegisterArgs } from './follow.mjs' */

/* ---- the kinds this module's answers and rows carry ---- */

/** The view when no profile combines: it holds no fact. @typedef {{readonly [fact: string]: never}} EmptyView */
/** The jurisdiction view this module reads (R23, R42): `combine`'s, or none. @typedef {View | EmptyView} EventsView */
/** R54: a reason this module gives (`reasons.mjs`). @typedef {EventReason} Why */
/** R31: why an order is open: this module's reason, civil-time's, or a sentence. @typedef {EventReason | Reason | string} OrderWhy */
/** R9: a when, the half-open span a date gives (`time.mjs`); an upper bound has `start` null. @typedef {EventWhen} When */
/** A JSON object a caller hands in: an extent, a date-time, an attestation as given. @typedef {{readonly [field: string]: unknown}} Given */

/**
 * A refusal this module answers: `ok: false`, its code in `reason` and one sentence in `detail`, with the fields the
 * refusing act adds beside them.
 * @typedef {Object} Refusal
 * @property {false} ok
 * @property {string} reason
 * @property {string} detail
 * @property {string[]} [kinds]
 * @property {string[]} [statuses]
 * @property {string[]} [roles]
 * @property {string[]} [values]
 * @property {string[]} [audiences]
 * @property {JsonValue} [extent_refusal]
 * @property {string} [module]
 * @property {string} [kind]
 * @property {number} [superseded_by]
 * @property {number} [attestation_id]
 * @property {string} [event_id]
 * @property {string} [answer]
 * @property {number} [bound]
 * @property {never} [dated_fact_id] never set: a dated fact not held is answered as `NoSuchDatedFact`, apart from this kind
 * @property {never} [prefix] never set: an id the mint could not draw is answered as record-core's `MintExhausted`
 */
/** A refusal an act's transaction answers: a refusal of its own, a store gate's or an exhausted mint. @typedef {Refusal | GateRefusal | MintExhausted} TxRefusal */
/**
 * The fields a refusal adds beside its reason and detail.
 * @typedef {{kinds?: string[], statuses?: string[], roles?: string[], values?: string[], audiences?: string[], extent_refusal?: JsonValue, module?: string, kind?: string, superseded_by?: number, attestation_id?: number, event_id?: string, answer?: string, bound?: number, dated_fact_id?: never, prefix?: never}} RefusalExtra
 */
/** A caller's own fields set beside a one-condition answer; they never replace its own. @typedef {{readonly [field: string]: string | number | boolean | null}} ExtraFields */
/**
 * K1569: the one answer to "no event with that id is held".
 * @typedef {{ok: false, reason: "NO_SUCH_EVENT", code: "NO_SUCH_EVENT", check: string | null, translation: string, event_id: string | null, detail: string, readonly [field: string]: string | number | boolean | null}} NoSuchEvent
 */
/**
 * K1568: the one answer to "no dated fact with that id is held where the asker can see it".
 * @typedef {{ok: false, reason: "NO_SUCH_DATED_FACT", code: "NO_SUCH_DATED_FACT", check: string | null, translation: string, dated_fact_id: string | null, detail: string, readonly [field: string]: string | number | boolean | null}} NoSuchDatedFact
 */

/* -- rows, as this module's own tables hold them (schema.mjs) -- */

/** @typedef {{dated_fact_id: string, capture_sha: string, bundle_id: string | null, extent: string | undefined, source_row: number | null, kind: string, value: string, precision: string, zone: string | null, method: string, grade: string | null, upper_bound: number, by_actor: string | null, at: string, question: string | null}} DatedFactRow */
/** @typedef {{event_id: string, kind: string, status: string, where_text: string | null, by_actor: string | null, at: string, alias_of: string | null}} EventRow */
/**
 * An attestation's columns as #attestationFrom reads them from what is given, before it is held (`upper_bound` the dated
 * fact's, never written).
 * @typedef {{form: string, dated_fact_id: string | null, capture_sha: string | null, extent: string | null | undefined, source_row: number | null, statement: string | null, value: string | null, precision: string | null, zone: string | null, bundle_id: string | null, grade: string | null, upper_bound?: number}} AttestationDraft
 */
/** @typedef {{attestation_id: number, event_id: string, form: string, serves: string, dated_fact_id: string | null, capture_sha: string | null, extent: string | null, source_row: number | null, statement: string | null, value: string | null, precision: string | null, zone: string | null, bundle_id: string | null, grade: string | null, by_actor: string | null, at: string}} AttestationRow */
/** @typedef {{participant_id: number, event_id: string, entity_id: string, role: string, vote_value: string | null, attestation_id: number, by_actor: string | null, at: string, superseded_by: number | null, superseded_actor: string | null, superseded_at: string | null, superseded_why: string | null}} ParticipantRow */
/** @typedef {{relation_id: number, from_event: string, to_event: string, kind: string, attestation_id: number, by_actor: string | null, at: string, withdrawn_actor: string | null, withdrawn_at: string | null, withdrawn_why: string | null}} RelationRow */
/** `event_id` is null only for a rebuild asked of no event. @typedef {{event_id: string | null, start: string | null, end: string | null, precision: string | null, zone: string | null, value: string | null, attestation_id: number | null}} WhenCacheRow */
/** @typedef {{classes: string, by_actor: string, at: string}} OptInRow */
/**
 * A table's classes as `declareTables` names them, beside the ones it gives every table: its rebuild as record-core's
 * declaration takes it; no whole-store clause, no columns cleared and no purge or expunge class of its own.
 * @typedef {{keys: string[], derive?: string, key?: string[], rebuild?: Rebuild | NotAFunction, from?: string[], sight?: string, export?: string, version_chain?: boolean, whole?: never, clears?: never, purge?: never, expunge?: never}} TableGiven
 */
/** A row to insert, by column. @typedef {{readonly [column: string]: SqlValue | undefined}} InsertRow */

/* -- answers -- */

/** R1, R48: a dated fact as read. @typedef {{dated_fact_id: string, capture_sha: string, extent: JsonValue, source_row: number | null, kind: string, value: string, precision: string, zone: string | null, method: string, grade: string | null, upper_bound?: true, label?: string, by: string | null, at: string, question?: string | null}} DatedFactView */
/** R7: an attestation as read. @typedef {{attestation_id: number, form: string, dated_fact_id: string | null, capture_sha: string | null, extent: JsonValue, source_row: number | null, statement?: string | null, testimony?: true, date: {value: string, precision: string | null, zone: string | null} | null, grade: string | null, by: string | null, at: string}} AttestationView */
/** R11–R13: a participant as read. @typedef {{participant_id: number, entity_id: string, role: string, vote_value?: string | null, vote_value_checked?: boolean, vote_value_why?: Why, attestation_id: number, grades: {attestation: string | null, resolution: string | null}, by: string | null, at: string, superseded: {by_row: number, by: string | null, at: string | null, reason: string | null} | null}} ParticipantView */
/** R18: a relation's two grades: the assertion's and its ends'. @typedef {{assertion: string | null, ends: [string | null, string | null]}} RelationGrade */
/** R17, R18: a relation as read. @typedef {{relation_id: number, from: string, to: string, kind: string, attestation: AttestationView | null, grade: RelationGrade, says?: string, asserted_by_record?: false, by: string | null, at: string, withdrawn: {by: string | null, at: string, reason: string | null} | null}} RelationView */
/** R45: a use's facet as `uses.mjs` answers it. @typedef {UsesFacet} UseFacet */
/** R10: an event's when as read: the held when, or undetermined with why. @typedef {{when: When | null, governing: number | null, why?: undefined} | {when: "undetermined", why: Why, governing: null}} WhenRead */
/**
 * R26: the one event view.
 * @typedef {Object} EventView
 * @property {string} event_id
 * @property {string} kind
 * @property {string} status
 * @property {string | null} where
 * @property {When | "undetermined" | null} when
 * @property {Why} [why]
 * @property {number | null} governing
 * @property {string[]} concerns
 * @property {string[]} within
 * @property {AttestationView[]} attestations
 * @property {ParticipantView[]} participants
 * @property {(RelationView & {direction: "out" | "in"})[]} relations
 * @property {{attestation_id: number, reason: string | null, by: string | null, at: string}[]} choices
 * @property {{kind: string, other: string | null, detail: JsonValue, reason: string | null, by: string | null, at: string}[]} merges_and_splits
 * @property {string | null} by
 * @property {string} at
 * @property {UseFacet} [use]
 */
/** A held capture: its sha and home bundle. @typedef {{sha: string, bundleId: string}} HeldCapture */
/** What #holdFact is handed. @typedef {{sha: string, bundleId: string | null, extent: Given, kind: string, date: StatedDate, method: string, by: unknown, sourceRow?: number | null, upperBound?: boolean, question?: string | null}} FactToHold */
/** A dated fact held, or already held. @typedef {{ok: true, already?: true, dated_fact: DatedFactView}} FactHeld */
/** What #checkCreate reads. @typedef {{kind?: unknown, status?: unknown, where?: unknown, concerns?: unknown, attestations?: unknown, participants?: unknown, by?: unknown}} CreateArgs */
/** A participant as given to an act. @typedef {{entityId?: unknown, role?: unknown, attestation?: unknown, voteValue?: unknown}} ParticipantGiven */
/** R11: a participant as checked: its entity, role, attestation index and, for a vote, its value as given. @typedef {{entityId: string, role: string, attestation: number, voteValue: string | null}} PartChecked */
/** R6: an event checked, ready to write: `where` when one was said, `by` stamped. @typedef {{ok: true, kind: string, status: string, where: string | null, ends: string[], rows: AttestationDraft[], parts: PartChecked[], by: string | null}} CheckedCreate */
/** R6: an event written. @typedef {{ok: true, event_id: string, attestation_ids: number[]}} EventWritten */
/** R35: what an owner's read keeps between calls. @typedef {{stamp: number | null, zone: string | null | undefined, answers: Map<string, OwnerRead>, sets: Map<string, Live[]>, pending: Map<string, {asked: string, nodes: string[]}>}} Kept */
/** R27–R29: an event as a list answers it. @typedef {{event_id: string, kind: string, status: string, when: When | null, why?: Why, roles: string[], concerns: boolean, use?: UseFacet}} EventItem */
/** An event's participations and whether it concerns the entity asked, by event, as #itemsFor reads them. @typedef {Map<string, {parts: [string, number][], concerns: boolean}>} ByEvent */
/** R50: what the timeline draws beside a world item. @typedef {{participants: ParticipantView[], relations: {kind: string, other: string, withdrawn: boolean}[], participants_total: number, participants_truncated: boolean, grade: string | null, grade_why?: Why}} Drawn */
/** R53: a dated fact on the timeline, with the when its date gives. @typedef {DatedFactView & {when: When | null}} DatedItem */
/** R28: a world item: the event as listed, the members of the set it was found through, and what is drawn beside it. @typedef {EventItem & {of: string[]} & Drawn} WorldItem */
/** R30: one item of the "what we did" lane, as its source gave it. @typedef {{at: JsonValue, label: JsonValue, ref: JsonValue, kind: JsonValue, public?: true, order?: Order, placed_nowhere?: boolean}} OursItem */
/** R30: one source's lane, or the error it threw. @typedef {{source: string, items: OursItem[], truncated: boolean} | {source: string, error: string}} OursLane */
/**
 * R28–R30, R53: a timeline's lanes, each when asked.
 * @typedef {Object} Timeline
 * @property {true} ok
 * @property {string[]} set
 * @property {string[]} [captures]
 * @property {{label: string, items: (WorldItem & {order: Order})[], placed_nowhere: WorldItem[], limit: number, truncated: boolean}} [world]
 * @property {{label: string, sources: OursLane[]}} [ours]
 * @property {Bounded<DatedItem>} [dated]
 */
/**
 * @typedef {{ok: true, a: string, b: string, answer: string, why?: OrderWhy, basis?: "dates" | "cited", cited?: {relation_id: number, from: string, to: string, grade: RelationGrade, agrees: boolean}[], relation_id?: number, grade?: RelationGrade, relation_ids?: number[], dates_why?: OrderWhy, says?: string}} Sequence
 */
/** R29: a bounded, ordered list (never a date that could not be read: no `bad`). @template I @typedef {{items: (I & {order: Order})[], placed_nowhere: I[], limit: number, truncated: boolean, bad?: never}} Bounded */

/* -- each public act's and read's answer -- */

/** @typedef {FactHeld | Refusal} DatedFactAnswer */
/** @typedef {{ok: true, captureClasses: string[], by: string | null, at: string, unread: string[]} | NotAnAdmin | Refusal} OptInAnswer */
/** @typedef {{ok: true, capture_sha: string, dated_facts: DatedFactView[], skipped: {field: string, value: string, why: string}[]} | Refusal} EditActsAnswer */
/** @typedef {{ok: true, capture_sha: string, count: number, dated_facts: DatedFactView[]} | Refusal} DatedFactsAnswer */
/** @typedef {EventWritten | TxRefusal | {id: string} | NoSuchEvent | NoSuchDatedFact | NoSuchProjectRefusal<unknown>} CreateAnswer */
/** @typedef {{ok: true, already?: true, event_id: string, attestation_id: number} | TxRefusal | NoSuchEvent | NoSuchDatedFact | NoSuchProjectRefusal<unknown>} AttestAnswer */
/** @typedef {{ok: true, event_id: string, governing: number, when: When | null} | TxRefusal | NoSuchEvent} GoverningAnswer */
/** @typedef {{ok: true, already?: true, event_id: string, participant_id: number, attestation_id?: number} | TxRefusal | NoSuchEvent | NoSuchDatedFact | NoSuchProjectRefusal<unknown>} ParticipantAnswer */
/** @typedef {{ok: true, event_id: string, participant_id: number, superseded: number} | TxRefusal} CorrectionAnswer */
/** @typedef {{ok: true, keep: string, absorbed: string, alias: {[absorbed: string]: string}} | TxRefusal | NoSuchEvent} MergeAnswer */
/** @typedef {{ok: true, event_id: string, new_event_id: string, moved: number[]} | TxRefusal | {id: string} | NoSuchEvent} SplitAnswer */
/** @typedef {{ok: true, already: true, relation_id: number} | {ok: true, relation: RelationView} | TxRefusal | NoSuchEvent | NoSuchDatedFact | NoSuchProjectRefusal<unknown>} RelateAnswer */
/** @typedef {{ok: true, already?: true, relation: RelationView} | Refusal} WithdrawRelationAnswer */
/** @typedef {{ok: true, already?: true, act_id: string, event_id: string} | Refusal | NoSuchEvent} AliasAnswer */
/** @typedef {{ok: true, found: true, act_id: string, event_id: string} | {ok: true, found: false, act_id: unknown}} EventForActAnswer */
/** @typedef {{ok: true, found: true, alias_of?: string, asked?: string, event: EventView} | {ok: true, found: false, event_id: string} | Refusal} ReadEventAnswer */
/** @typedef {{ok: true, entity: string, count: number, events: (EventItem & {order: Order})[], placed_nowhere: EventItem[], limit: number, truncated: boolean} | Refusal} EventsForAnswer */
/** @typedef {Timeline | Refusal} TimelineAnswer */

/** R34: an event bearing on a stage of the flow. @typedef {{event_id: string, stage: string, when: When | null}} StageEvent */
/**
 * R34: a proceeding's stage on a date, or undetermined with why.
 * @typedef {{ok: true, proceeding: string, at: string | null, stage: "undetermined", why: string, events?: StageEvent[]} | {ok: true, proceeding: string, at: string | null | undefined, kind: string, stage: string, label: string, rests_on: StageEvent[], citation: string | null}} ProceedingStatus
 */

/** @typedef {{ok: true, event_id: string, kind: string, participants: {entity_id: string, role: string, words: string, attestation: AttestationView | null}[], detail: string} | ReadEventAnswer | Refusal} WhoWasSentAnswer */
/** @typedef {{ok: true, entity: string, count: number, statements: (EventItem & {order: Order})[], placed_nowhere: EventItem[], limit: number, truncated: boolean} | Refusal} StatementsAnswer */
/**
 * R36: the route arms this module answers, by op name, each answering as the method it calls.
 * @typedef {Object} EventsOps
 * @property {() => DatedFactAnswer} datedfact
 * @property {() => EditActsAnswer} editacts
 * @property {() => OptInAnswer} readoptin
 * @property {() => CreateAnswer} eventcreate
 * @property {() => AttestAnswer} eventattest
 * @property {() => GoverningAnswer} eventgovern
 * @property {() => ParticipantAnswer} participantadd
 * @property {() => CorrectionAnswer} participantcorrect
 * @property {() => MergeAnswer} eventmerge
 * @property {() => SplitAnswer} eventsplit
 * @property {() => RelateAnswer} eventrelate
 * @property {() => WithdrawRelationAnswer} eventrelationwithdraw
 * @property {() => AliasAnswer} actalias
 * @property {() => FollowedImport | TxRefusal | OneAnswer} eventimport
 * @property {() => FollowedRegister | TxRefusal | OneAnswer} registerimport
 * @property {() => UseRecorded} discretionrecord
 * @property {() => UseRecorded} assessmentrecord
 * @property {() => UseWithdrawn | UseRefusal | NoSuchEvent} usewithdraw
 * @property {() => ReadEventAnswer} event
 * @property {() => EventForActAnswer} eventforact
 * @property {() => DatedFactsAnswer} datedfacts
 * @property {() => EventsForAnswer} eventsfor
 * @property {() => TimelineAnswer} timeline
 * @property {() => Sequence | NoSuchEvent} sequence
 * @property {() => WhoWasSentAnswer} whowassent
 * @property {() => StatementsAnswer} statementsof
 * @property {() => UsesPage | UseRefusal} usesof
 * @property {() => ProceedingStatus | Refusal} proceedingstatus
 */

/* -- what this module reads of the providers it is handed (not yet converted; their shapes as this module reads them) -- */

/** @typedef {{homeOf?: (sha: string) => {bundleId: string} | null, captureGrade?: (sha: string) => {grade?: string | null} | null}} ProvenanceReader */
/** @typedef {{readingOf: (sha: string) => {reading?: JsonValue} | null}} ExtractionReader */
/** @typedef {{contentContextFor?: (sha: string) => JsonValue, officeMetadataOf?: (sha: string) => {metadata?: {[field: string]: string | null | undefined}, why?: string} | null, mint?: (q: {bundleId: string | null, captureSha: string, extent: Given, mintedBy: string}) => {ok: boolean, content_id?: string} | null, passageText?: (id: string) => string | null}} ContentReader */
/** @typedef {{label?: string, kind?: string, proceeding?: {kind?: string | null} | null}} EntityHeld */
/** @typedef {{entity_id: string, grade: string}} ResolutionHeld */
/** @typedef {{has: (id: string) => boolean, readEntity: (q: {entityId: string, viewer: unknown}) => {entity?: EntityHeld | null} | null, resolutionsFor: (q: {captureSha: string, limit: number, viewer: string}) => {resolutions?: ResolutionHeld[]} | null, proceedingOf?: (id: string) => {kind?: string | null} | null, entityByIdentifier?: (q: {scheme: string, id: string}) => {entity_id?: string | null, entity?: {entity_id?: string} | null} | string | null}} EntitiesReader */

/**
 * R4: what reading-pipeline's registry is asked: an after-read hook, once, for the classes named.
 * @typedef {{onRead?: (module: string, fn: (a: AfterReadArgs) => AfterReadAnswer, opts: {captureClasses: string[]}) => void}} ReadHooks
 */
/** R4: what the after-read hook is handed. @typedef {{captureSha?: unknown, captureClass?: unknown, reading?: JsonValue}} AfterReadArgs */
/** R4: what the after-read hook answers. @typedef {{ok: true, held: number, why?: string, dated_facts?: DatedFactView[]}} AfterReadAnswer */
/** A row a statement over this module's tables answers, column by column, before it is decoded: text, integers (a `node:sqlite` store may answer one as a bigint) or null. @typedef {{readonly [column: string]: string | number | bigint | null}} EventsRow */
/** The SQLite handle of a Durable Object's storage, as this module reads it. @typedef {{exec(query: string, ...bindings: unknown[]): Iterable<EventsRow, undefined, undefined>}} EventsSql */
/** A Durable Object's storage, as this module reads it: its SQLite handle. @typedef {{sql: EventsSql, transactionSync?: <T>(fn: () => T) => T, storage?: undefined}} EventsStorage */
/** A Durable Object state, or its storage. @typedef {{storage: EventsStorage} | EventsStorage} EventsContext */
/**
 * K61: what `eventsOf` reads on its first call for a storage. Each provider is its module's instance, or a function
 * answering it on first use.
 * @typedef {Object} EventsOptions
 * @property {RecordCore | null} [record]
 * @property {Membership | null} [membership]
 * @property {ProvenanceReader | (() => ProvenanceReader) | null} [provenance]
 * @property {ExtractionReader | (() => ExtractionReader) | null} [extraction]
 * @property {ContentReader | (() => ContentReader) | null} [content]
 * @property {EntitiesReader | (() => EntitiesReader) | null} [entities]
 * @property {(() => string) | null} [now] a clock answering an instant
 * @property {EventsView | (() => EventsView) | null} [view]
 * @property {ReadHooks | null} [readHooks]
 */
/** What the constructor is handed: the options, with the record. @typedef {EventsOptions & {record: RecordCore}} EventsDeps */
/** The providers as handed, each reached on first use. @typedef {{provenance: ProvenanceReader | (() => ProvenanceReader) | null, extraction: ExtractionReader | (() => ExtractionReader) | null, content: ContentReader | (() => ContentReader) | null, entities: EntitiesReader | (() => EntitiesReader) | null}} Deps */
/** A listener registered for a slot, in module order: its module, its function and its place. @template F @typedef {{module: string, fn: F, seq: number}} Listener */
/** R15: what an onWhenChanged listener is handed. @typedef {{eventId: string | null, before: When | null, after: When | null}} WhenChange */
/** R16: what an onEventChanged listener is handed, with `at`. @typedef {{eventId: string | null, change: string, at: string, before?: When | null, after?: When | null, participantId?: number, was?: string, now?: string, absorbed?: string, into?: string}} EventChange */
/** R16: a change as told, before its instant is set. @typedef {{eventId: string | null, change: string, before?: When | null, after?: When | null, participantId?: number, was?: string, now?: string, absorbed?: string, into?: string}} ChangeTold */
/** R30: what an event source is asked. @typedef {{set: string[], from: unknown, to: unknown, limit: number, viewer: string | null, audience?: string}} SourceQuery */
/** R30: one item a source answers. @typedef {{at?: JsonValue, label?: JsonValue, ref?: JsonValue, kind?: JsonValue, public?: JsonValue}} SourceItem */
/** R30: what an event source answers. @typedef {SourceItem[] | {items?: SourceItem[], truncated?: JsonValue} | null | undefined} SourceAnswer */
/** R15: an onWhenChanged listener's function. @typedef {(change: WhenChange) => void} WhenListener */
/** R16: an onEventChanged listener's function. @typedef {(change: EventChange) => void} ChangeListener */
/** R30: an event source's function. @typedef {(q: SourceQuery) => SourceAnswer} SourceFn */
/** R35: the host an owner's read names: a Durable Object state or its storage. @typedef {{readonly storage?: object | null}} OwnerHost */
/** R35: an owner's read (`owner.mjs`), or why it was not read. @typedef {OwnerRead | ViewerMissing | {refused: string, why: string}} OwnerAnswer */
/**
 * What the following, owner, uses and recorded files reach of an instance (`#kernel()`), and nothing else. Each member
 * does what the private method it wraps does.
 * @typedef {Object} Kernel
 * @property {(query: string, ...bindings: unknown[]) => EventsRow[]} rows every row a statement answers
 * @property {(query: string, ...bindings: unknown[]) => EventsRow | null} one its first row, or null
 * @property {() => string} now the instant of the act running, else the clock's
 * @property {() => EventsView} view
 * @property {() => string | null} zone
 * @property {ExtractionReader | null} extraction
 * @property {EntitiesReader | null} entities
 * @property {RecordCore} record
 * @property {(captureSha: unknown, by: unknown) => HeldCapture | null} heldCapture
 * @property {(bundleId: unknown, viewer: unknown) => boolean} sees
 * @property {<T>(fn: () => T) => T | TxRefusal} tx
 * @property {(x: FactToHold) => FactHeld} holdFact
 * @property {(table: string, row: InsertRow) => number} insert the new row's rowid
 * @property {(eventId: string | null, row: AttestationDraft, by: unknown, serves?: string) => number} addAttestation the new attestation's id
 * @property {(eventId: string | null, row: AttestationDraft) => number | null} sameAttestation
 * @property {(eventId: string | null) => {moved: boolean, after: When | null}} setWhen
 * @property {(eventId: unknown) => string | null} resolve
 * @property {(eventId: string) => AttestationRow | null} governing
 * @property {(eventIds: readonly (string | null)[]) => Map<string | null, AttestationRow>} governingMany
 * @property {(eventIds: readonly string[]) => Map<string, WhenRead>} whensRead
 * @property {() => Kept | null} kept
 * @property {(eventId: string) => WhenRead} whenRead
 * @property {(eventId: string, viewer: unknown) => AttestationRow[]} visibleAttestations
 * @property {(entityId: string, a: {readonly capture_sha: string | null} | null | undefined) => string | null} resolutionGrade
 * @property {(sha: string) => string | null} captureGrade
 * @property {(voteValue: unknown) => {ok: true, value: string} | Refusal} voteMatch
 * @property {(change: ChangeTold) => void} tell
 * @property {() => {id: string} | MintExhausted} allocEvent
 * @property {(args: CreateArgs) => CheckedCreate | Refusal | NoSuchEvent | NoSuchDatedFact} checkCreate
 * @property {(checked: CheckedCreate, facet?: ((eventId: string, attestationIds: number[]) => void) | null) => EventWritten | TxRefusal | {id: string}} writeEvent
 * @property {(sha: string, extent: Given) => Refusal | null} extentRefusal
 * @property {(by: unknown) => string | null} stamp
 * @property {(eventId: unknown, extra?: ExtraFields | null) => NoSuchEvent} noSuchEvent
 * @property {(id: unknown, viewer: unknown) => boolean} questionSeen
 * @property {(entityId: string, viewer: unknown) => string} entityLabel
 * @property {(eventId: string, viewer: unknown) => EventView | null} eventView
 * @property {<I extends {when?: When | null}>(items: I[], from: unknown, to: unknown) => {items: I[], bad?: never} | BadDate} range
 * @property {(limit: unknown) => number} clamp
 * @property {<I extends {when?: When | null, event_id: string}>(items: I[]) => {placed: (I & {order: Order})[], nowhere: I[]}} order
 * @property {(eventId: string, viewer: unknown) => UseFacet | null} facet
 * @property {(q: {bundleId: string | null, captureSha: string, extent: Given, by: unknown}) => string | null | undefined} mint the content id minted, or none
 * @property {(contentId: string) => string | null} passageText
 */

/* K1569 (R6, R11, R14, R17, R21): THE ONE ANSWER TO ONE CONDITION, no event with the id asked is held (an alias resolves
   to its kept event first). Every act of any module answering it answers through here (duties among them). `extra` adds
   a caller's own fields (such as `end`) and never replaces these. Writes nothing and never throws. */
const NO_SUCH_EVENT_DETAIL = localize("events.index.no_event_with_that_id", "no event with that id is held; an event is created with op=eventcreate before anything can name it");
const NO_SUCH_DATED_FACT_DETAIL = localize("events.index.no_dated_fact_with_that", "no dated fact with that id is held where the asker can see it; a document's date is held with op=datedfact");
/** @param {ExtraFields | null | undefined} extra @param {Set<string>} fixed @returns {ExtraFields} */
const own = (extra, fixed) => {
  try {
    return extra && typeof extra === "object" && !Array.isArray(extra)
      ? Object.fromEntries(Object.entries(extra).filter(([k]) => !fixed.has(k))) : {};
  } catch { return {}; }
};
const FIXED_EVENT = new Set(["ok", "reason", "code", "check", "translation", "event_id", "detail"]);
/**
 * @param {unknown} eventId the id asked, answered when it is a string
 * @param {ExtraFields | null} [extra] the caller's own fields; anything but a plain object adds none
 * @returns {NoSuchEvent}
 */
export function noSuchEvent(eventId, extra = null) {
  /* DEC-49 REGION is-event-held */
  const row = EVENT_CHECKS.NO_SUCH_EVENT;
  return { ok: false, reason: "NO_SUCH_EVENT", code: "NO_SUCH_EVENT", check: row.check, translation: row.translation,
           event_id: typeof eventId === "string" ? eventId : null, ...own(extra, FIXED_EVENT), detail: NO_SUCH_EVENT_DETAIL };
  /* END DEC-49 REGION is-event-held */
}
/* K1568 (R7): THE ONE ANSWER TO ONE CONDITION, no dated fact with the id asked is held where the asker can see it
   (absent and out of sight alike). progressions answers through it. Writes nothing and never throws. */
const FIXED_FACT = new Set(["ok", "reason", "code", "check", "translation", "dated_fact_id", "detail"]);
/**
 * @param {unknown} datedFactId the id asked, answered when it is a string
 * @param {ExtraFields | null} [extra] the caller's own fields; anything but a plain object adds none
 * @returns {NoSuchDatedFact}
 */
export function noSuchDatedFact(datedFactId, extra = null) {
  /* DEC-49 REGION is-dated-fact-held */
  const row = EVENT_CHECKS.NO_SUCH_DATED_FACT;
  return { ok: false, reason: "NO_SUCH_DATED_FACT", code: "NO_SUCH_DATED_FACT", check: row.check, translation: row.translation,
           dated_fact_id: typeof datedFactId === "string" ? datedFactId : null, ...own(extra, FIXED_FACT), detail: NO_SUCH_DATED_FACT_DETAIL };
  /* END DEC-49 REGION is-dated-fact-held */
}

/* ---- the closed vocabularies (Provides, Terms) ---- */
/** @type {readonly string[]} */
export const DATED_KINDS = Object.freeze(["meeting", "adopted", "effective", "signed", "entered", "issued", "published",
  "received", "hearing", "period_covered", "edited"]);
/** @type {readonly string[]} */
export const EVENT_KINDS = Object.freeze(["meeting", "vote", "adoption", "enactment", "signing", "award", "payment",
  "transfer", "filing", "order", "hearing", "issuance", "publication", "statement", "communication", "appointment",
  "departure", "inspection", "other", "discretion", "waiver", "assessment"]);
/* schema.org's EventStatusType: a cancelled meeting is one event with status EventCancelled, never a missing one. */
/** @type {readonly string[]} */
export const STATUSES = Object.freeze(["EventScheduled", "EventCancelled", "EventPostponed", "EventRescheduled",
  "EventMovedOnline"]);
/* K1465. There is no payer or payee role: a payer or payee lives on the money fact. */
/** @type {readonly string[]} */
export const ROLES = Object.freeze(["actor", "organizer", "mover", "seconder", "voted", "present", "speaker", "sender",
  "recipient", "copied", "signatory", "decider", "author", "implementer", "party", "subject"]);
/* T48 (R51): `precedes` records which came first when no date settles it, cited and read by `sequence`. */
/** @type {readonly string[]} */
export const RELATION_KINDS = Object.freeze(["authorises", "answers", "amends", "reverses", "stated_cause", "within", "precedes"]);

/* R27, R29: the read bound, as entities' name lookup and the query language's. */
/** @type {number} */
export const LIMIT_DEFAULT = 100;
/** @type {number} */
export const LIMIT_MAX = 500;
/** @type {number} */
export const REASON_MAX = 2000;
/* R50 (T48): at most this many participants are answered on one timeline item, with their total. */
/** @type {number} */
export const ITEM_PARTICIPANTS_MAX = 50;
/* R53 (T50): at most this many captures' dated facts are read by one timeline. */
/** @type {number} */
export const CAPTURES_MAX = 200;
/* R35 (T37-11): at most this many owner answers and waiting batch entries are kept between reads (a hub's votes, their pages and the batches waiting, with room). */
const KEPT_MAX = 20000;
/** @param {unknown} limit @returns {number} */
const clamp = (limit) => Math.max(1, Math.min(Math.trunc(Number(limit)) || LIMIT_DEFAULT, LIMIT_MAX));

/* record-grammar's patterns for the two prefixes this module names; both rows are record-grammar's own, held at load. */
/** @param {string} prefix @returns {RegExp} */
const patternOf = (prefix) => {
  const re = idPattern(prefix);
  if (re === null) throw new Error(`events: record-grammar holds no id row for ${prefix}`);
  return re;
};
const ACT_RE = patternOf("ACT");
const EVT_RE = patternOf("EVT");
/** @param {readonly string[]} list @param {unknown} v @returns {boolean} */
const isOneOf = (list, v) => typeof v === "string" && list.includes(v);
/* A date or span that could not be read (`time.mjs`), told as `if (d.bad)` tells it. */
/** @template {{bad?: never}} T @param {T | BadDate} d @returns {d is BadDate} */
const isBad = (d) => !!d.bad;
/* The store gate's refusal an act's #insert threw (or a mint's, `follow.mjs`): this module's own thrown value. */
/** @param {unknown} e @returns {GateRefusal | MintExhausted | null} */
const refusalOf = (e) => (e !== null && (typeof e === "object" || typeof e === "function") && "refusal" in e && e.refusal
  ? /** @type {GateRefusal | MintExhausted} */ (e.refusal) : null);
/** @param {unknown} v @returns {boolean} */
const isInt = (v) => typeof v === "number" && Number.isInteger(v);
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/* A function handed to a listener slot, read as the slot's kind (its use is the registering module's contract). */
/** @param {unknown} v @returns {v is WhenListener} */
const isWhenListener = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is ChangeListener} */
const isChangeListener = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is SourceFn} */
const isSourceFn = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is Given} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {boolean} */
const said = (v) => typeof v === "string" && v.trim() !== "";
/** @param {string} reason @param {string} detail @param {RefusalExtra} [extra] @returns {Refusal} */
const refuse = (reason, detail, extra = {}) => ({ ok: false, reason, detail, ...extra });
/** @param {unknown} by @returns {string | null} */
const stamp = (by) => (by == null ? null : String(by).slice(0, 200));
/* JSON this module stored itself (an extent, a detail, a class list), read back. */
/* A refusal minted by a provider not yet converted (entities, extraction), read as this module's refusal kind; its own
   stated types replace this once that provider is converted. */
/** @param {{ok: boolean, reason: string, detail: string}} r @returns {Refusal} */
const theirs = (r) => /** @type {Refusal} */ (r);
/** @param {unknown} s @returns {JsonValue} */
const json = (s) => { try { return /** @type {JsonValue} */ (JSON.parse(String(s))); } catch { return null; } };
/* the opt-in set as setReadOptIn stored it: a list of class names */
/** @param {unknown} s @returns {string[]} */
const classesOf = (s) => /** @type {string[]} */ (json(s) || []);

/* A thrown value's message, where it carries one. */
/** @param {unknown} e @returns {unknown} */
const messageOf = (e) => (e !== null && (typeof e === "object" || typeof e === "function") && "message" in e ? e.message : undefined);

class ListenerFailure extends Error {
  /**
   * @param {string} failed the module whose listener failed
   * @param {unknown} cause
   */
  constructor(failed, cause) {
    super(`${failed}: ${String(cause && messageOf(cause) || cause).slice(0, 200)}`);
    /** @type {string} */
    this.module = failed;
  }
}

/* R39, R78 (record-core): the one-home checks, asked by the store gate before every write to these tables. */
const AMOUNT_KEYS = /^(amount|amounts|total|sum|value_amount|currency)$/i;
const ID_FIELDS = ["event_id", "entity_id", "end_id", "from_event", "to_event", "alias_of", "dated_fact_id"];
/** @param {unknown} row @returns {{code: string, detail: string} | null} */
function oneHome(row) {
  if (!isObj(row)) return null;
  const k = Object.keys(row).find((x) => AMOUNT_KEYS.test(x));
  if (k) return { code: "AMOUNT_NOT_HERE", detail: localize("events.index.an_event_row_holds_no", "an event row holds no amount ({k}); an amount's one home is the money fact", { k: String(k) }) };
  if (row.role === "payer" || row.role === "payee")
    return { code: "UNKNOWN_ROLE", detail: localize("events.index.a_payer_or_payee_lives", "a payer or payee lives on the money fact, never on an event") };
  const h = ID_FIELDS.find((f) => isHypothesisId(row[f]));
  if (h) return { code: "HYPOTHESIS_ID", detail: localize("events.index.a_hypothesis_v1_is_never", "a hypothesis ({v1}) is never held in an event's {h} (K1467)", { v1: String(row[h]), h: String(h) }) };
  return null;
}
/** The columns of a when as held and as rebuilt, compared column by column. @type {readonly ("start" | "end" | "precision" | "zone" | "value" | "attestation_id")[]} */
const WHEN_COLUMNS = Object.freeze(["start", "end", "precision", "zone", "value", "attestation_id"]);
const GATED = ["events", "event_attestations", "event_participants", "event_concerns", "event_relations", "event_uses", "event_unmet"];

/* ---- the instance (K61) ---- */

/** @type {WeakMap<object, Events>} */
const instances = new WeakMap();
/** @type {Set<Events>} */
const made = new Set();    /* R35 (K1563 (1)): every instance this isolate made, for the owner's host-less read */
let ownerRegistered = false;

/* R35 (K1563 (1)): the registry's read: the instance of the `host` it passes through, else the isolate's one instance,
   else a refusal, never a guess between two stores. */
/** @param {NeighboursArgs & {host?: OwnerHost | null}} a @returns {OwnerAnswer} */
function ownerRead(a) {
  const host = a && a.host;
  if (host) {
    const e = instances.get(host.storage ? host.storage : host);
    return e ? e.neighbours(a) : { refused: "OWNER_HOST_UNKNOWN", why: "no events instance is wired for that host" };
  }
  if (made.size === 1) { const [only] = made; if (only) return only.neighbours(a); }
  return { refused: "OWNER_HOST_AMBIGUOUS", why: `this isolate holds ${made.size} events instances and the read names no host` };
}

/** K61: the one Events for this object's storage. `opts` is read on the first call only: `record`, `membership`,
 *  `provenance`, `extraction`, `content`, `entities` (each its module's instance for `ctx`, reached on first use), `now`
 *  (a clock), `view` (the jurisdiction view, or a function answering it; otherwise `jurisdictions.combine` of the
 *  instance's active profiles, record-core R26) and `readHooks` (reading-pipeline's registry for this storage). */
/**
 * @param {EventsContext} ctx a Durable Object state (`{storage}`) or its storage itself
 * @param {EventsOptions} [opts] read on the first call for that storage only
 * @returns {Events} the same instance for every caller over one storage
 */
export function eventsOf(ctx, opts = {}) {
  const storage = ctx && ctx.storage ? ctx.storage : ctx;
  let e = instances.get(storage);
  if (!e) {
    const record = opts.record ?? recordOf(ctx);
    /** @template V @param {V | null | undefined} v @param {() => V} f @returns {V | (() => V)} */
    const lazy = (v, f) => v ?? f;
    e = new Events(storage, { ...opts, record,
      membership: opts.membership ?? membershipOf(ctx, { record }),
      provenance: lazy(opts.provenance, () => provenanceOf(ctx)),
      extraction: lazy(opts.extraction, () => extractionOf(ctx)),
      content: lazy(opts.content, () => contentOf(ctx)),
      entities: lazy(opts.entities, () => entitiesOf(ctx)) });
    instances.set(storage, e);
    e.start(opts.readHooks ?? readHooksOf(ctx));
  }
  return e;
}

export class Events {
  /** @type {EventsSql} */ #sql;
  /** @type {RecordCore} */ #record;
  /** @type {Membership | null} */ #membership;
  /** @type {() => string} */ #now;
  /** @type {EventsView | (() => EventsView) | null} */ #viewOpt;
  /** @type {Deps} */ #deps;
  /** @type {Listener<WhenListener>[]} */ #onWhen = [];
  /** @type {Listener<ChangeListener>[]} */ #onChanged = [];
  /** @type {Listener<SourceFn>[]} */ #sources = [];
  #started = false; #migrated = false;
  /** @type {string | null} */ #actAt = null;
  /** @type {Kept} */
  #kept = { stamp: null, zone: undefined, answers: new Map([]), sets: new Map([]), pending: new Map([]) };

  /**
   * @param {EventsStorage} storage
   * @param {EventsDeps} [deps] the record and the providers, as `eventsOf` hands them
   */
  constructor(storage, { record, membership = null, provenance = null, extraction = null, content = null,
                         entities = null, now = null, view = null } = /** @type {EventsDeps} */ ({})) {
    this.#sql = storage.sql;
    this.#record = record;
    this.#membership = membership;
    this.#deps = { provenance, extraction, content, entities };
    this.#now = typeof now === "function" ? now : () => new Date().toISOString();
    this.#viewOpt = view;
  }

  /** @param {string} q @param {...unknown} a @returns {EventsRow[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /* R16: the one instant of the act running (every row it writes and every telling of it carry it), else the clock's. */
  /** @returns {string} */
  #instant() { return this.#actAt ?? this.#now(); }
  /** @param {string} q @param {...unknown} a @returns {EventsRow | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? r[0] ?? null : null; }
  /* each provider, reached on first use */
  /** @returns {ProvenanceReader | null} */
  get #prov() { const d = this.#deps.provenance; return typeof d === "function" ? (this.#deps.provenance = d()) : d; }
  /** @returns {EntitiesReader | null} */
  get #ents() { const d = this.#deps.entities; return typeof d === "function" ? (this.#deps.entities = d()) : d; }
  /* entities, where a read goes on as reading a member of none would: a TypeError */
  /** @returns {EntitiesReader} @throws {TypeError} when no entities instance is held */
  get #entsHeld() { const e = this.#ents; if (!e) throw new TypeError("Cannot read properties of null (entities)"); return e; }
  /** @returns {ContentReader | null} */
  get #content() { const d = this.#deps.content; return typeof d === "function" ? (this.#deps.content = d()) : d; }
  /** @returns {ExtractionReader | null} */
  get #extraction() { const d = this.#deps.extraction; return typeof d === "function" ? (this.#deps.extraction = d()) : d; }

  /* ---- boot ---- */

  /** This module's tables at every boot, idempotent, and (R40) their declarations once. */
  /** @returns {{ok: true}} @throws {Error} when record-core refuses the tables for any reason but their being declared */
  migrate() {
    const bare = EVENTS_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    for (const st of bare.split(";")) { const t = st.trim(); if (t) this.#sql.exec(t); }
    for (const [table, column, decl] of EVENTS_ADDED_COLUMNS) {
      const have = this.#rows(`PRAGMA table_info(${table})`).map((c) => c.name);
      if (have.length && !have.includes(column)) this.#sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
    }
    if (!this.#migrated) {
      this.#migrated = true;
      const d = this.declareTables();
      if (d && d.ok === false && d.reason !== "TABLE_DECLARED") throw new Error(`events: record-core refused its tables: ${d.reason}`);
      for (const t of GATED) this.#record.registerStoreGate("events", t, oneHome);
    }
    return { ok: true };
  }

  /** R40 (record-core R21, R77): every table declared with its classes. The tables of facts read from captures are
   *  seen as their capture is (`source`); the `when_cache` is derived-rebuildable, its rule `#rebuildWhen` over the tables
   *  it names in `from` (record-core R77); the opt-in set is group-wide; nothing here is expunged but by its capture's
   *  purge. */
  /** @returns {{ok: true} | RecordRefusal} */
  declareTables() {
    /** @param {string} name @param {TableGiven} cls @returns {TableEntry} */
    const t = (name, cls) => ({ name, purge: "clear", expunge: "none", export: "yes", sight: "source", derive: "stored",
                                version_chain: false, ...cls });
    return this.#record.declareTable("events", [
      t("dated_facts", { keys: ["bundle_id"] }),
      t("events", { keys: [] }),
      t("event_attestations", { keys: ["bundle_id"] }),
      t("event_concerns", { keys: [] }),
      t("event_participants", { keys: [] }),
      t("event_relations", { keys: [] }),
      t("event_when_cache", { keys: [], derive: "derived-rebuildable", key: ["event_id"], rebuild: (scope) => this.#rebuildWhen(scope),
                              from: ["events", "event_attestations", "event_choices", "dated_facts"] }),
      t("event_choices", { keys: [], version_chain: true }),
      t("event_aliases", { keys: [], sight: "group" }),
      t("event_changes", { keys: [], version_chain: true }),
      t("event_sources", { keys: [], export: "admin-only" }),
      t("event_uses", { keys: [] }),
      t("event_unmet", { keys: [] }),
      t("event_read_optin", { keys: [], sight: "group", export: "admin-only", version_chain: true }),
    ]);
  }

  /** R4, R35: the after-read hook (once, over the content types whose readings this module reads dates from) and the
   *  connection owner in the default registry (once per process; it reads the instance the plane made last). */
  /** @param {ReadHooks | null | undefined} readHooks @returns {void} */
  start(readHooks) {
    made.add(this);
    if (!ownerRegistered) {
      const r = registerOwner({ owner: "events", kinds: OWNER_KINDS, neighbours: ownerRead });
      ownerRegistered = ("ok" in r && r.ok === true) || ("refused" in r && r.refused === "OWNER_DUPLICATE");
    }
    if (this.#started) return;
    this.#started = true;
    if (readHooks && typeof readHooks.onRead === "function")
      readHooks.onRead("events", (a) => this.afterRead(a), { captureClasses: [...READ_DATE_CLASSES] });
  }

  /* ---- the view (R23, R42) ---- */

  /** @returns {EventsView} the jurisdiction view: the option's, else `combine` of the active profiles, else none */
  view() {
    if (this.#viewOpt) return typeof this.#viewOpt === "function" ? this.#viewOpt() : this.#viewOpt;
    const ids = typeof this.#record.getSetting === "function" ? this.#record.getSetting("jurisdiction_profiles") : null;
    const c = combine(isList(ids) ? ids : []);
    return c && c.ok ? c.view ?? {} : {};
  }
  /* K5292 (jurisdictions R98): the team's governing zone (its stated `team_time_zone`, else the profiles'), else the view's. */
  /** @returns {string | null} */
  zone() {
    try {
      const g = typeof this.#record.getSetting === "function"
        ? governingZone(this.#record.getSetting("jurisdiction_profiles"), this.#record.getSetting("team_time_zone")) : null;
      if (g) return g;
    } catch { /* read the view below */ }
    const z = this.view().time_zone; return z && typeof z.value === "string" ? z.value : null;
  }

  /* ---- sight (R40; membership R43) ---- */

  /* Whether `viewer` may see what a row keyed to `bundleId` holds: a machine or the founder sees all, an absent viewer
     nothing (fail closed), a member through membership's predicate; a null bundle is group-wide. */
  /** @param {unknown} bundleId @param {unknown} viewer @returns {boolean} */
  #sees(bundleId, viewer) {
    const g = viewerPredicate(viewer);
    if (g.scope === "DENY") return false;
    if (g.scope === "member" || bundleId == null) return true;
    return !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id = ? AND (${g.sql})`, bundleId, ...g.args);
  }
  /** @param {unknown} viewer @returns {(bundleId: unknown) => boolean} */
  #seer(viewer) {
    /** @type {Map<unknown, boolean>} */
    const memo = new Map([]);
    return (bundleId) => {
      const k = bundleId ?? "\u0000";
      const held = memo.get(k);
      if (held !== undefined) return held;
      const v = this.#sees(bundleId, viewer);
      memo.set(k, v);
      return v;
    };
  }

  /* The capture's home bundle when the record holds it and `by` may see it, else null (R1: answered alike). */
  /** @param {unknown} captureSha @param {unknown} by @returns {HeldCapture | null} */
  #heldCapture(captureSha, by) {
    const sha = typeof captureSha === "string" ? captureSha.trim().toLowerCase() : "";
    if (!/^[0-9a-f]{64}$/.test(sha)) return null;
    const p = this.#prov;
    const home = p && typeof p.homeOf === "function" ? p.homeOf(sha) : null;
    if (!home) return null;
    if (by != null && !this.#sees(home.bundleId, by)) return null;
    return { sha, bundleId: home.bundleId };
  }
  /** @param {string} sha @returns {string | null} */
  #captureGrade(sha) {
    const p = this.#prov;
    try { const g = p && typeof p.captureGrade === "function" ? p.captureGrade(sha) : null; return g && g.grade ? g.grade : null; }
    catch { return null; }
  }

  /* ===================================================================== *
   * DATED FACTS (R1–R5).
   * ===================================================================== */

  /** R1, R2: a document's own date, cited at its extent. */
  /**
   * @param {{captureSha?: unknown, extent?: unknown, kind?: unknown, value?: unknown, method?: unknown, question?: unknown, by?: unknown}} [args]
   * @returns {DatedFactAnswer}
   */
  recordDatedFact({ captureSha, extent, kind, value, method, question = null, by = null } = {}) {
    if (!(typeof captureSha === "string" && said(captureSha))) return theirs(noSha(localize("events.index.a_dated_fact_is_a", "a dated fact is a captured document's own statement, named by its capture sha256")));
    const held = this.#heldCapture(captureSha, by);
    if (!held) return refuse("CAPTURE_NOT_HELD", localize("events.index.the_record_holds_no_such", "the record holds no such capture you can see"));
    if (!isObj(extent)) return refuse("NO_EXTENT", localize("events.index.a_dated_fact_names_the", "a dated fact names the extent of the capture that states it"));
    const bad = this.#extentRefusal(held.sha, extent);
    if (bad) return bad;
    if (!(typeof kind === "string" && isOneOf(DATED_KINDS, kind))) return refuse("UNKNOWN_DATED_KIND", localize("events.index.a_dated_fact_is_one", "a dated fact is one of {DATED_KINDS}", { DATED_KINDS: String(DATED_KINDS.join(", ")) }), { kinds: [...DATED_KINDS] });
    const d = readDate(value, this.zone());
    if (isBad(d)) return refuse("BAD_DATE", d.bad);
    if (!(typeof method === "string" && said(method))) return refuse("NO_METHOD", localize("events.index.a_dated_fact_says_how", "a dated fact says how its date was read (a member's reading, a reader, OCR, office metadata)"));
    if (question !== null && question !== undefined && !(typeof question === "string" && said(question) && this.#questionSeen(question.trim(), by)))
      return refuse("QUESTION_NOT_HELD", localize("events.index.no_question_with_that_id", "no question with that id is held where you can see it; a question is an inquiry the record holds"));
    return this.#record.transact(() => this.#holdFact({ sha: held.sha, bundleId: held.bundleId, extent, kind, date: d,
      method: method.trim().slice(0, 400), by, question: question == null ? null : String(question).trim() }));
  }

  /* R1, R2: the extent within the capture, by content's own check over the capture's context. */
  /** @param {string} sha @param {Given} extent @returns {Refusal | null} */
  #extentRefusal(sha, extent) {
    /** @type {JsonValue} */
    let bad;
    try {
      const c = this.#content;
      bad = checkContentExtent(extent, c && typeof c.contentContextFor === "function" ? c.contentContextFor(sha) : {});
    } catch (e) { bad = { code: "CONTENT_EXTENT_UNREADABLE", detail: String(e && messageOf(e) || e) }; }
    return bad ? refuse("EXTENT_NOT_IN_CAPTURE", localize("events.index.the_extent_names_no_part", "the extent names no part of that capture"), { extent_refusal: bad }) : null;
  }

  /* R1, R2: one dated fact, inside the caller's transaction; its grade is the capture's own, never above it. */
  /** @param {FactToHold} fact @returns {FactHeld} */
  #holdFact({ sha, bundleId, extent, kind, date, method, by, sourceRow = null, upperBound = false, question = null }) {
    const ext = canonicalExtent(extent);
    const id = sha256HexSync(canonicalJson([sha, ext, sourceRow, kind, date.value, date.precision, date.zone])).slice(0, 32);
    const prior = /** @type {DatedFactRow | null} */ (this.#one(`SELECT * FROM dated_facts WHERE dated_fact_id=?`, id));
    if (prior) return { ok: true, already: true, dated_fact: this.#factView(prior, by) };
    /** @type {DatedFactRow} */
    const row = { dated_fact_id: id, capture_sha: sha, bundle_id: bundleId, extent: ext, source_row: sourceRow, kind,
                  value: date.value, precision: date.precision, zone: date.zone, method, grade: this.#captureGrade(sha),
                  upper_bound: upperBound ? 1 : 0, by_actor: stamp(by), at: this.#instant(), question };
    this.#insert("dated_facts", row);
    return { ok: true, dated_fact: this.#factView(row, by) };
  }

  /** @param {string} table @param {InsertRow} row @returns {number} the new row's rowid @throws {Error} carrying the store gate's `refusal` */
  #insert(table, row) {
    const gate = GATED.includes(table) ? this.#record.storeGate("events", table, row, "insert") : null;
    if (gate) throw Object.assign(new Error("gate"), { refusal: gate });
    const cols = Object.keys(row);
    this.#sql.exec(`INSERT INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`, ...cols.map((c) => row[c]));
    return Number(/** @type {{id: number}} */ (this.#one(`SELECT last_insert_rowid() AS id`)).id);
  }

  /* R48: the question beside the row, to a viewer who may see that inquiry; withheld as absent from any other. */
  /** @param {DatedFactRow} r @param {unknown} [viewer] @returns {DatedFactView} */
  #factView(r, viewer = null) {
    /** @type {{question?: string | null}} */
    let q = {};
    if (r.question == null) q = { question: null }; else if (this.#questionSeen(r.question, viewer)) q = { question: r.question };
    /** @type {{upper_bound?: true, label?: string}} */
    let bound = {};
    if (r.upper_bound) bound = { upper_bound: true, label: word("events.label.text") };
    const view = { dated_fact_id: r.dated_fact_id, capture_sha: r.capture_sha, extent: json(r.extent), source_row: r.source_row ?? null,
                   kind: r.kind, value: r.value, precision: r.precision, zone: r.zone, method: r.method, grade: r.grade,
                   ...bound, by: r.by_actor, at: r.at, ...q };
    return view;
  }
  /* R1, R48: whether `viewer` may see the inquiry bundle a question names (record-core R37's object_type). */
  /** @param {unknown} id @param {unknown} viewer @returns {boolean} */
  #questionSeen(id, viewer) {
    const b = typeof id === "string" && said(id) ? this.#one(`SELECT bundle_id FROM bundles WHERE bundle_id=? AND object_type='inquiry'`, id) : null;
    return !!b && viewer != null && this.#sees(b.bundle_id, viewer);
  }

  /** R4 (K1505 (9)): the capture classes whose readings' stated dates are held after read, an administrator's act. */
  /**
   * @param {{captureClasses?: unknown, by?: unknown}} [args]
   * @returns {OptInAnswer}
   */
  setReadOptIn({ captureClasses, by = null } = {}) {
    const m = this.#membership;
    const member = typeof by === "string" ? by.replace(/^member:/, "") : null;
    const admin = !!member && !!m && typeof m.isAdministrator === "function" && m.isAdministrator(member);
    if (!admin || isMachineIdentity(by)) return notAnAdmin(by, localize("events.index.choosing_which_readings_dates_are", "choosing which readings' dates are held"));
    if (!isList(captureClasses) || !captureClasses.every((c) => typeof c === "string" && said(c)))
      return refuse("NO_CLASSES", localize("events.index.the_opt_in_set_is", "the opt-in set is a list of capture classes (content-type keys), empty for none"));
    const classes = [...new Set(captureClasses.flatMap((c) => (typeof c === "string" ? [c.trim()] : [])))].sort();
    const at = this.#instant();
    this.#sql.exec(`INSERT INTO event_read_optin (classes, by_actor, at) VALUES (?,?,?)`, JSON.stringify(classes), stamp(by), at);
    return { ok: true, captureClasses: classes, by: stamp(by), at,
             unread: classes.filter((c) => !READ_DATE_CLASSES.includes(c)) };
  }
  /** @returns {{ok: true, captureClasses: string[], by: string | null, at: string | null, history: {captureClasses: string[], by: string, at: string}[]}} */
  readOptIn() {
    const r = /** @type {OptInRow | null} */ (this.#one(`SELECT classes, by_actor, at FROM event_read_optin ORDER BY seq DESC LIMIT 1`));
    return { ok: true, captureClasses: r ? classesOf(r.classes) : [], by: r ? r.by_actor : null, at: r ? r.at : null,
             history: /** @type {OptInRow[]} */ (this.#rows(`SELECT classes, by_actor, at FROM event_read_optin ORDER BY seq`))
               .map((x) => ({ captureClasses: classesOf(x.classes), by: x.by_actor, at: x.at })) };
  }

  /** R4: the hook reading-pipeline calls after a reading commits. For a class in the opt-in set it holds each date the
   *  reader states, with the reader's method, as the machine's dated facts; any other class gets nothing (R3). */
  /** @param {AfterReadArgs} [args] @returns {AfterReadAnswer} */
  afterRead({ captureSha, captureClass, reading } = {}) {
    const set = this.readOptIn().captureClasses;
    if (!(typeof captureClass === "string" && isOneOf(set, captureClass))) return { ok: true, held: 0, why: word("events.why.capture_class_opt") };
    const held = this.#heldCapture(captureSha, null);
    if (!held) return { ok: true, held: 0, why: word("events.why.record_holds_capture") };
    /** @type {DatedFactView[]} */
    const out = [];
    this.#record.transact(() => {
      for (const d of datesOfReading(reading, this.zone())) {
        const r = this.#holdFact({ sha: held.sha, bundleId: held.bundleId, extent: { kind: "document" }, kind: d.kind,
          date: d.date, method: d.method, by: "class:daemon" });
        out.push(r.dated_fact);
      }
      return { ok: true };
    });
    return { ok: true, held: out.length, dated_facts: out };
  }

  /** R5: edit acts from office metadata, on request: the created and modified values a captured office file states
   *  about itself, held as dated facts `issued` and `edited`, the method naming the field (and the author as written). */
  /**
   * @param {{captureSha?: unknown, by?: unknown}} [args]
   * @returns {EditActsAnswer}
   */
  recordEditActs({ captureSha, by = null } = {}) {
    if (!(typeof captureSha === "string" && said(captureSha))) return theirs(noSha(localize("events.index.edit_acts_are_read_from", "edit acts are read from a captured office document, named by its capture sha256")));
    const held = this.#heldCapture(captureSha, by);
    if (!held) return refuse("CAPTURE_NOT_HELD", localize("events.index.the_record_holds_no_such", "the record holds no such capture you can see"));
    const c = this.#content;
    const m = c && typeof c.officeMetadataOf === "function" ? c.officeMetadataOf(held.sha) : null;
    if (!m || !m.metadata) return refuse("NO_OFFICE_METADATA", m && m.why ? m.why : localize("events.index.the_capture_s_reading_holds", "the capture's reading holds no office metadata"));
    const md = m.metadata, zone = this.zone();
    /** @type {DatedFactView[]} */
    const out = [];
    /** @type {{field: string, value: string, why: string}[]} */
    const skipped = [];
    return this.#record.transact(() => {
      /** @type {[string, string, string | null | undefined][]} */
      const fields = [["created", "issued", md.author], ["modified", "edited", md.lastModifiedBy]];
      for (const [field, kind, who] of fields) {
        const v = md[field];
        if (v == null || v === "") continue;
        const d = readDate(v, zone);
        if (isBad(d)) { skipped.push({ field, value: v, why: d.bad }); continue; }
        const method = localize("events.index.office_metadata_the_files_field", "office metadata: the file's {field} value{v1}; what the file states about itself, never a finding", { field: String(field), v1: String(typeof who === "string" && said(who) ? word("events.transact.file_writes", { by: field === "created" ? localize("events.index.author", "author") : word("events.transact.last_modified"),
                                                               who: String(who).slice(0, 200) }) : "") });
        out.push(this.#holdFact({ sha: held.sha, bundleId: held.bundleId,
          extent: { kind: "envelope", item: "core-property", name: field }, kind, date: d, method, by }).dated_fact);
      }
      return { ok: true, capture_sha: held.sha, dated_facts: out, skipped };
    });
  }

  /** R27: a capture's dated facts in extent order, answered only to a viewer who may see the capture (R40). */
  /**
   * @param {{captureSha?: unknown, viewer?: unknown}} [args]
   * @returns {DatedFactsAnswer}
   */
  datedFactsFor({ captureSha, viewer = null } = {}) {
    if (!(typeof captureSha === "string" && said(captureSha))) return theirs(noSha(localize("events.index.dated_facts_are_read_for", "dated facts are read for a captured document, by its capture sha256")));
    const rows = /** @type {DatedFactRow[]} */ (this.#rows(`SELECT * FROM dated_facts WHERE capture_sha=? ORDER BY extent, source_row, kind, value`, captureSha.trim().toLowerCase()));
    const sees = this.#seer(viewer);
    const seen = rows.filter((r) => sees(r.bundle_id));
    return { ok: true, capture_sha: captureSha, count: seen.length, dated_facts: seen.map((r) => this.#factView(r, viewer)) };
  }

  /* ===================================================================== *
   * EVENTS, ATTESTATIONS AND THE DERIVED when (R6–R10).
   * ===================================================================== */

  /* An event id resolved through a merge alias to the event it lives on, or null. */
  /** @param {unknown} eventId @returns {string | null} */
  #resolve(eventId) {
    if (!(typeof eventId === "string" && said(eventId))) return null;
    let id = eventId.trim();
    for (let i = 0; i < 64; i++) {
      const r = /** @type {{event_id: string, alias_of: string | null} | null} */ (this.#one(`SELECT event_id, alias_of FROM events WHERE event_id=?`, id));
      if (!r) return null;
      if (!r.alias_of) return r.event_id;
      id = r.alias_of;
    }
    return null;
  }
  /** @param {unknown} eventId @returns {boolean} whether an event with that id, or an alias of one, is held */
  has(eventId) { return this.#resolve(eventId) !== null; }

  /* R7: an attestation as given, read into its row, or a refusal. `by` is the stamp whose sight a capture is asked in. */
  /** @param {unknown} a @param {unknown} by @returns {{ok: true, row: AttestationDraft} | Refusal | NoSuchDatedFact | NoSuchProjectRefusal<unknown>} */
  #attestationFrom(a, by) {
    if (!isObj(a)) return refuse("NO_ATTESTATION", localize("events.index.an_attestation_is_a_held", "an attestation is a held dated fact, a passage of a captured document, or a member's testimony"));
    if (a.datedFactId !== undefined) {
      const f = typeof a.datedFactId === "string" && said(a.datedFactId) ? /** @type {DatedFactRow | null} */ (this.#one(`SELECT * FROM dated_facts WHERE dated_fact_id=?`, a.datedFactId.trim())) : null;
      if (!f || !this.#sees(f.bundle_id, by)) return noSuchDatedFact(typeof a.datedFactId === "string" ? a.datedFactId : null);
      return { ok: true, row: { form: "dated_fact", dated_fact_id: f.dated_fact_id, capture_sha: f.capture_sha, extent: f.extent,
        source_row: f.source_row, statement: null, value: f.value, precision: f.precision, zone: f.zone,
        bundle_id: f.bundle_id, grade: f.grade, upper_bound: f.upper_bound } };
    }
    if (a.captureSha !== undefined) {
      if (!(typeof a.captureSha === "string" && said(a.captureSha))) return theirs(noSha(localize("events.index.an_attestation_from_a_captured", "an attestation from a captured document names its capture sha256")));
      const held = this.#heldCapture(a.captureSha, by);
      if (!held) return refuse("CAPTURE_NOT_HELD", localize("events.index.the_record_holds_no_such", "the record holds no such capture you can see"));
      if (!isObj(a.extent)) return refuse("NO_EXTENT", localize("events.index.a_capture_attestation_names_the", "a capture attestation names the extent that attests the event"));
      const bad = this.#extentRefusal(held.sha, a.extent);
      if (bad) return bad;
      return { ok: true, row: { form: "extent", dated_fact_id: null, capture_sha: held.sha, extent: canonicalExtent(a.extent),
        source_row: typeof a.sourceRow === "number" && isInt(a.sourceRow) ? a.sourceRow : null, statement: null, value: null, precision: null, zone: null,
        bundle_id: held.bundleId, grade: this.#captureGrade(held.sha) } };
    }
    if (a.testimony !== undefined) {
      if (!(typeof a.testimony === "string" && said(a.testimony))) return refuse("NO_STATEMENT", localize("events.index.testimony_carries_the_member_s", "testimony carries the member's own account of the event"));
      if (!(typeof by === "string" && said(by)) || isMachineIdentity(by)) return refuse("MEMBER_ACT_ONLY", localize("events.index.testimony_is_a_member_s", "testimony is a member's own account, never the machine's"));
      /** @type {StatedDate | null} */
      let date = null;
      if (a.value !== undefined && a.value !== null) {
        const d = readDate(a.value, this.zone());
        if (isBad(d)) return refuse("BAD_DATE", d.bad);
        date = d;
      }
      /** @type {string | null} */
      let bundleId = null;
      if (a.project !== undefined && a.project !== null) {
        const p = typeof a.project === "string" && said(a.project) ? /** @type {{bundle_id: string} | null} */ (this.#one(`SELECT bundle_id FROM bundles WHERE bundle_id=? AND object_type='project'`, a.project.trim())) : null;
        if (!p || !this.#sees(p.bundle_id, by)) return noSuchProject(a.project);
        bundleId = p.bundle_id;
      }
      return { ok: true, row: { form: "testimony", dated_fact_id: null, capture_sha: null, extent: null, source_row: null,
        statement: a.testimony.trim().slice(0, 4000), value: date ? date.value : null, precision: date ? date.precision : null,
        zone: date ? date.zone : null, bundle_id: bundleId, grade: TESTIMONY_GRADE } };
    }
    return refuse("NO_ATTESTATION", localize("events.index.an_attestation_is_a_held", "an attestation is a held dated fact, a passage of a captured document, or a member's testimony"));
  }

  /* A relation's citation (R17) is held as `relation:<from>`, so it is never one of the event's own attestations (R9, the
     R37 contract: each capture an attestation OF the event cites). */
  /** @param {string | null} eventId @param {AttestationDraft} row @param {unknown} by @param {string} [serves] @returns {number} */
  #addAttestation(eventId, row, by, serves = "event") {
    const { upper_bound, ...rest } = row;
    return this.#insert("event_attestations", { ...rest, event_id: serves === "relation" ? `relation:${eventId}` : eventId, serves,
                                                by_actor: stamp(by), at: this.#instant() });
  }

  /* R6: a concerns end, an entity or another event; a hypothesis id is never held (R39). */
  /** @param {unknown} end @returns {Refusal | NoSuchEvent | null} */
  #concernRefusal(end) {
    if (!(typeof end === "string" && said(end))) return theirs(noEntity(localize("events.index.an_event_concerns_a_registered", "an event concerns a registered subject or another event, named by its id")));
    if (isHypothesisId(end)) return refuse("HYPOTHESIS_ID", localize("events.index.a_hypothesis_is_never_what", "a hypothesis is never what an event concerns (K1467)"));
    if (EVT_RE.test(end)) return this.has(end) ? null : noSuchEvent(end);
    const e = this.#ents;
    return e && e.has(end) ? null : theirs(noSuchEntity(end, { end: "concerns" }));
  }

  /* R11: a participant's refusals after its event: the entity, the role, the attestation, the vote. */
  /** @param {Given} p @param {{attestationGiven?: boolean}} [opts] @returns {Refusal | null} */
  #participantRefusal({ entityId, role, attestation, voteValue }, { attestationGiven = true } = {}) {
    if (!(typeof entityId === "string" && said(entityId))) return theirs(noEntity(localize("events.index.a_participant_is_a_registered", "a participant is a registered subject, named by its id")));
    if (isHypothesisId(entityId)) return refuse("HYPOTHESIS_ID", localize("events.index.a_hypothesis_is_never_a", "a hypothesis is never a participant (K1467)"));
    const e = this.#ents;
    if (!e || !e.has(entityId)) return theirs(noSuchEntity(entityId));
    if (!(typeof role === "string" && isOneOf(ROLES, role)))
      return refuse("UNKNOWN_ROLE", localize("events.index.a_role_is_one_of", "a role is one of {ROLES}; a payer or payee lives on the money fact, never on an event", { ROLES: String(ROLES.join(", ")) }),
                    { roles: [...ROLES] });
    if (!attestationGiven || attestation === undefined || attestation === null)
      return refuse("NO_ATTESTATION", localize("events.index.a_participant_is_what_a", "a participant is what a document states or a member testifies, never filled from who held an office"));
    if (role === "voted") return this.#voteRefusal(voteValue);
    return null;
  }

  /* R11: the active profiles' vote values (`jurisdictions` R58, `vocabulary.vote_values`); null when none are held. This
     module holds no list of its own. */
  /** @returns {{value: string, label: string | undefined}[] | null} each held entry's value and label, as read */
  #voteEntries() {
    const voc = this.view().vocabulary;
    const list = isObj(voc) && isList(voc.vote_values)
      ? voc.vote_values.flatMap((x) => (isObj(x) && typeof x.value === "string" && said(x.value) ? [{ value: x.value, label: x.label }] : [])) : [];
    return list.length ? list : null;
  }
  /** @returns {string[] | null} */
  #voteValues() { const e = this.#voteEntries(); return e ? e.map((x) => x.value) : null; }
  /* R11: the value held for a vote, or a refusal. A member's value is matched on `value`; a value an import reads from a
     source (`fromSource`, R22) that is no entry's `value` is matched exactly on an entry's `label`, and that entry's
     `value` is held (K1788). With none held, the value is kept as written, unchecked. */
  /** @param {unknown} voteValue @param {{fromSource?: boolean}} [opts] @returns {{ok: true, value: string} | Refusal} */
  #voteMatch(voteValue, { fromSource = false } = {}) {
    if (!(typeof voteValue === "string" && said(voteValue))) return refuse("NO_VOTE_VALUE", localize("events.index.a_vote_is_held_with", "a vote is held with the value the record states"));
    const v = voteValue.trim(), entries = this.#voteEntries();
    if (!entries) return { ok: true, value: v };
    const hit = entries.find((x) => x.value === v) || (fromSource ? entries.find((x) => x.label === v) : null);
    if (hit) return { ok: true, value: hit.value };
    const values = entries.map((x) => x.value);
    return refuse("UNKNOWN_VOTE_VALUE", localize("events.index.a_vote_value_is_one", "a vote value is one of the profile's: {values}", { values: String(values.join(", ")) }), { values });
  }
  /** @param {unknown} voteValue @returns {Refusal | null} */
  #voteRefusal(voteValue) { const m = this.#voteMatch(voteValue); return m.ok ? null : m; }

  /** R6: an event held with at least one attestation, its concerns and its participants, in one transaction. An event
   *  of a use's kind (R43, R44) is held only with its facet, through its own act. */
  /**
   * @param {CreateArgs} [args]
   * @returns {CreateAnswer}
   */
  createEvent(args = {}) {
    const useKind = args && args.kind;
    if (typeof useKind === "string" && isOneOf(USE_KINDS, useKind))
      return refuse("USE_NEEDS_ITS_ACT", localize("events.index.an_event_of_kind_kind", "an event of kind {kind} is held only with its provision, reason and outcome: it is recorded with op={v1}", { kind: String(useKind), v1: String(useKind === "assessment" ? "assessmentrecord" : "discretionrecord") }), { kind: useKind });
    const c = this.#checkCreate(args || {});
    return c.ok ? this.#writeEvent(c) : c;
  }
  /* R6's refusals, in order, writing nothing: the kind, the status, the attestations, the concerns, the participants. */
  /** @param {CreateArgs} [args] @returns {CheckedCreate | Refusal | NoSuchEvent | NoSuchDatedFact | NoSuchProjectRefusal<unknown>} */
  #checkCreate({ kind, status = "EventScheduled", where = null, concerns = [], attestations, participants = [], by = null } = {}) {
    if (!(typeof kind === "string" && isOneOf(EVENT_KINDS, kind))) return refuse("UNKNOWN_EVENT_KIND", localize("events.index.an_event_is_one_of", "an event is one of {EVENT_KINDS}", { EVENT_KINDS: String(EVENT_KINDS.join(", ")) }), { kinds: [...EVENT_KINDS] });
    if (!(typeof status === "string" && isOneOf(STATUSES, status))) return refuse("UNKNOWN_STATUS", localize("events.index.a_status_is_one_of", "a status is one of {STATUSES}", { STATUSES: String(STATUSES.join(", ")) }), { statuses: [...STATUSES] });
    if (!isList(attestations) || !attestations.length)
      return refuse("NO_ATTESTATION", localize("events.index.an_event_is_held_only", "an event is held only with at least one attestation"));
    /** @type {AttestationDraft[]} */
    const rows = [];
    for (const a of attestations) { const r = this.#attestationFrom(a, by); if (!r.ok) return r; rows.push(r.row); }
    /** @type {string[]} */
    const ends = [];
    for (const end of isList(concerns) ? concerns : []) { const r = this.#concernRefusal(end); if (r) return r; ends.push(String(end)); }
    /** @type {PartChecked[]} */
    const parts = [];
    for (const p of isList(participants) ? participants : []) {
      const q = isObj(p) ? p : {};
      const r = this.#participantRefusal(q);
      if (r) return r;
      if (!(typeof q.attestation === "number" && isInt(q.attestation) && q.attestation >= 0 && q.attestation < rows.length))
        return refuse("NO_ATTESTATION", localize("events.index.a_participant_names_the_attestation", "a participant names the attestation that states it, by its index in attestations"));
      /* what #writeEvent reads of it, each member as checked above */
      parts.push({ entityId: String(q.entityId), role: String(q.role), attestation: q.attestation,
                   voteValue: q.role === "voted" ? String(q.voteValue) : null });
    }
    return { ok: true, kind, status, where: typeof where === "string" && said(where) ? where : null, ends, rows, parts, by: stamp(by) };
  }
  /* R6: the checked event written in one transaction; `facet(eventId, attIds)` writes a use's own rows there (R43). */
  /**
   * @param {CheckedCreate} checked
   * @param {((eventId: string, attestationIds: number[]) => void) | null} [facet]
   * @returns {EventWritten | TxRefusal | {id: string}} `{id}` only for an allocation that answered an empty id
   */
  #writeEvent({ kind, status, where, ends, rows, parts, by }, facet = null) {
    return this.#tx(() => {
      const at = this.#instant();
      const id = this.#record.allocId("EVT", at.slice(0, 4));
      if (!id || "ok" in id || !id.id) return id;
      const eventId = id.id;
      this.#insert("events", { event_id: eventId, kind, status, where_text: typeof where === "string" && said(where) ? where.trim().slice(0, 400) : null,
                               by_actor: stamp(by), at, alias_of: null });
      const attIds = rows.map((r) => this.#addAttestation(eventId, r, by));
      for (const end of [...new Set(ends)])
        this.#insert("event_concerns", { event_id: eventId, end_id: end, by_actor: stamp(by), at });
      for (const p of parts)
        this.#insert("event_participants", { event_id: eventId, entity_id: p.entityId, role: p.role,
          vote_value: p.role === "voted" ? String(p.voteValue).trim() : null, attestation_id: attIds[p.attestation], by_actor: stamp(by), at });
      if (facet) facet(eventId, attIds);
      this.#setWhen(eventId);
      return { ok: true, event_id: eventId, attestation_ids: attIds };
    });
  }

  /* The transaction every act runs in: a store-gate refusal or a listener that throws fails the whole write. The act
     takes one instant at its start (R16): its rows and every telling of it carry that instant. */
  /** @template T @param {() => T} fn @returns {T | TxRefusal} */
  #tx(fn) {
    const outer = this.#actAt === null;
    if (outer) this.#actAt = this.#now();
    try {
      return this.#record.transact(() => {
        try { return fn(); }
        catch (e) {
          const thrown = refusalOf(e);
          if (thrown) return thrown;
          if (e instanceof ListenerFailure)
            return refuse("LISTENER_FAILED", localize("events.index.the_write_was_undone_because", "the write was undone because {module}'s listener failed: {message}", { module: String(e.module), message: String(e.message) }), { module: e.module });
          throw e;
        }
      });
    } finally { if (outer) this.#actAt = null; }
  }

  /** R7: one more attestation of a held event. */
  /**
   * @param {{eventId?: unknown, attestation?: unknown, by?: unknown}} [args]
   * @returns {AttestAnswer}
   */
  attest({ eventId, attestation, by = null } = {}) {
    const id = this.#resolve(eventId);
    if (!id) return noSuchEvent(eventId ?? null);
    const r = this.#attestationFrom(attestation, by);
    if (!r.ok) return r;
    const same = this.#sameAttestation(id, r.row);
    if (same) return { ok: true, already: true, event_id: id, attestation_id: same };
    return this.#tx(/** @returns {{ok: true, already?: true, event_id: string, attestation_id: number}} */ () => {
      const aid = this.#addAttestation(id, r.row, by);
      this.#setWhen(id);
      return { ok: true, event_id: id, attestation_id: aid };
    });
  }
  /** @param {string | null} eventId @param {AttestationDraft} row @param {string} [serves] @returns {number | null} */
  #sameAttestation(eventId, row, serves = "event") {
    const r = this.#one(`SELECT attestation_id FROM event_attestations WHERE event_id=? AND serves=? AND form=?
                          AND dated_fact_id IS ? AND capture_sha IS ? AND extent IS ? AND source_row IS ? AND statement IS ?
                          AND value IS ? AND bundle_id IS ?`,
      eventId, serves, row.form, row.dated_fact_id, row.capture_sha, row.extent, row.source_row, row.statement, row.value, row.bundle_id);
    return r ? Number(r.attestation_id) : null;
  }

  /** R8: a member chooses which dated attestation governs; each choice is kept with who, when and why. */
  /**
   * @param {{eventId?: unknown, attestationId?: unknown, reason?: unknown, by?: unknown}} [args]
   * @returns {GoverningAnswer}
   */
  chooseGoverning({ eventId, attestationId, reason = null, by = null } = {}) {
    const id = this.#resolve(eventId);
    if (!id) return noSuchEvent(eventId ?? null);
    const a = /** @type {AttestationRow | null} */ (this.#one(`SELECT * FROM event_attestations WHERE attestation_id=? AND event_id=? AND serves='event'`, Number(attestationId), id));
    if (!a) return refuse("NO_SUCH_ATTESTATION", localize("events.index.that_event_holds_no_such", "that event holds no such attestation"));
    if (a.value == null) return refuse("ATTESTATION_UNDATED", localize("events.index.an_attestation_with_no_date", "an attestation with no date of its own cannot govern when the event happened"));
    return this.#tx(() => {
      this.#sql.exec(`INSERT INTO event_choices (event_id, attestation_id, reason, by_actor, at) VALUES (?,?,?,?,?)`,
                     id, a.attestation_id, typeof reason === "string" && said(reason) ? reason.trim().slice(0, REASON_MAX) : null, stamp(by), this.#instant());
      const w = this.#setWhen(id);
      return { ok: true, event_id: id, governing: Number(a.attestation_id), when: w.after };
    });
  }

  /* R8: the governing attestation of each event: the latest choice still on it, else the first dated attestation. Read
     for many events in a few queries (R35's pages, T36-14), each answer the same as one event's alone. */
  /** @param {readonly (string | null)[]} eventIds @returns {Map<string | null, AttestationRow>} */
  #governingMany(eventIds) {
    const ids = [...new Set(eventIds)];
    /** @type {Map<string | null, AttestationRow>} */
    const out = new Map([]);
    for (let i = 0; i < ids.length; i += SLICE) {
      const part = ids.slice(i, i + SLICE), marks = part.map(() => "?").join(",");
      for (const a of /** @type {(AttestationRow & {chosen_for: string})[]} */ (this.#rows(`SELECT c.event_id AS chosen_for, a.* FROM event_choices c JOIN event_attestations a ON a.attestation_id = c.attestation_id
                                  WHERE c.event_id IN (${marks}) AND a.event_id = c.event_id AND a.serves='event' AND a.value IS NOT NULL
                                  ORDER BY c.choice_id DESC`, ...part))) {
        const { chosen_for, ...row } = a;
        if (!out.has(chosen_for)) out.set(chosen_for, row);
      }
      for (const a of /** @type {AttestationRow[]} */ (this.#rows(`SELECT * FROM event_attestations WHERE event_id IN (${marks}) AND serves='event' AND value IS NOT NULL
                                  ORDER BY attestation_id`, ...part)))
        if (!out.has(a.event_id)) out.set(a.event_id, a);
    }
    return out;
  }
  /** @param {string} eventId @returns {AttestationRow | null} */
  #governing(eventId) { return this.#governingMany([eventId]).get(eventId) ?? null; }
  /* R24: which of these attestations' dated facts are upper bounds. */
  /** @param {AttestationRow[]} atts @returns {Set<string>} */
  #upperBounds(atts) {
    const ids = [...new Set(atts.filter((a) => a && a.dated_fact_id).map((a) => String(a.dated_fact_id)))];
    /** @type {Set<string>} */
    const out = new Set();
    for (let i = 0; i < ids.length; i += SLICE) {
      const part = ids.slice(i, i + SLICE);
      for (const f of /** @type {{dated_fact_id: string}[]} */ (this.#rows(`SELECT dated_fact_id FROM dated_facts WHERE upper_bound=1 AND dated_fact_id IN (${part.map(() => "?").join(",")})`, ...part)))
        out.add(f.dated_fact_id);
    }
    return out;
  }
  /* R9: the when_cache row each event's governing attestation gives (all nulls when no attestation is dated). */
  /** @param {(string | null)[]} eventIds @returns {Map<string | null, WhenCacheRow>} */
  #whenRows(eventIds) {
    const gov = this.#governingMany(eventIds), upper = this.#upperBounds([...gov.values()]);
    /** @type {Map<string | null, WhenCacheRow>} */
    const out = new Map([]);
    for (const eventId of eventIds) {
      const g = gov.get(eventId) ?? null;
      /* a governing attestation is dated: its precision is held with its value */
      const w = g ? whenOf({ value: g.value, precision: String(g.precision), zone: g.zone, upper_bound: upper.has(String(g.dated_fact_id)) ? 1 : 0 }) : null;
      out.set(eventId, { event_id: eventId, start: w ? w.start : null, end: w ? w.end : null, precision: w ? w.precision : null,
                         zone: w ? w.zone : null, value: w ? w.value : null, attestation_id: g ? Number(g.attestation_id) : null });
    }
    return out;
  }
  /** @param {string | null} eventId @returns {WhenCacheRow | undefined} never undefined: the event asked is answered */
  #whenRow(eventId) { return this.#whenRows([eventId]).get(eventId); }
  /* R77 (record-core): the rule the derived table is rebuilt by. */
  /** @param {{[column: string]: string | number} | null} scope @returns {(WhenCacheRow | undefined)[]} */
  #rebuildWhen(scope) {
    const ids = scope && scope.event_id ? [String(scope.event_id)]
      : /** @type {{event_id: string}[]} */ (this.#rows(`SELECT event_id FROM events WHERE alias_of IS NULL ORDER BY event_id`)).map((r) => r.event_id);
    return ids.filter((id) => this.#one(`SELECT 1 AS x FROM events WHERE event_id=? AND alias_of IS NULL`, id)).map((id) => this.#whenRow(id));
  }
  /** @param {WhenCacheRow | null | undefined} r @returns {When | null} */
  static #whenOfRow(r) {
    /* a held when's precision is set wherever its value is (#whenRows) */
    return r && r.value != null ? /** @type {When} */ ({ start: r.start, end: r.end, precision: r.precision, zone: r.zone, value: r.value }) : null;
  }

  /* R9, R15, R16: rebuild an event's when_cache in the caller's transaction; when it moved, the onWhenChanged
     listeners run there (one that throws fails the write) and onEventChanged is told after commit. */
  /** @param {string | null} eventId @returns {{moved: boolean, after: When | null}} */
  #setWhen(eventId) {
    const before = /** @type {WhenCacheRow | null} */ (this.#one(`SELECT * FROM event_when_cache WHERE event_id=?`, eventId));
    const after = /** @type {WhenCacheRow} the event asked is answered */ (this.#whenRow(eventId));
    const same = before && WHEN_COLUMNS
      .every((k) => String(before[k] ?? "") === String(after[k] ?? ""));
    if (same) return { moved: false, after: Events.#whenOfRow(after) };
    this.#sql.exec(`INSERT OR REPLACE INTO event_when_cache (event_id, start, end, precision, zone, value, attestation_id)
                    VALUES (?,?,?,?,?,?,?)`, eventId, after.start, after.end, after.precision, after.zone, after.value, after.attestation_id);
    const b = Events.#whenOfRow(before), a = Events.#whenOfRow(after);
    if (JSON.stringify(b) !== JSON.stringify(a)) {
      for (const l of this.#onWhen) {
        try { l.fn({ eventId, before: b, after: a }); } catch (e) { throw new ListenerFailure(l.module, e); }
      }
      if (before) this.#tell({ eventId, change: "when_moved", before: b, after: a });
    }
    return { moved: true, after: a };
  }
  /* R16: told after commit, with `at`, the instant of the write that made the change, the same for every listener. */
  /** @param {ChangeTold} change @returns {void} */
  #tell(change) {
    const fns = [...this.#onChanged];
    if (!fns.length) return;
    const told = { ...change, at: this.#instant() };
    this.#record.afterCommit(() => { for (const l of fns) { try { l.fn({ ...told }); } catch { /* R16: after commit, the write stands */ } } });
  }

  /* R10: an event's when as read: the held cache, failing closed when it differs from its rebuild. Read for many events
     at once (R35's pages), each answer the same as one event's alone. */
  /** @param {readonly string[]} eventIds @returns {Map<string, WhenRead>} */
  #whensRead(eventIds) {
    const ids = [...new Set(eventIds)];
    /** @type {Map<string | null, WhenCacheRow>} */
    const held = new Map([]);
    /** @type {Map<string, WhenRead>} */
    const out = new Map([]);
    for (let i = 0; i < ids.length; i += SLICE) {
      const part = ids.slice(i, i + SLICE);
      for (const r of /** @type {WhenCacheRow[]} */ (this.#rows(`SELECT * FROM event_when_cache WHERE event_id IN (${part.map(() => "?").join(",")})`, ...part))) held.set(r.event_id, r);
    }
    const rebuilt = this.#whenRows(ids);
    for (const id of ids) {
      const h = held.get(id), r = rebuilt.get(id);
      const stale = (() => { try { return this.#record.readDerived("events", "event_when_cache", id).stale; } catch { return true; } })();
      const same = h && WHEN_COLUMNS.every((k) => {
        if (!r) throw new TypeError("Cannot read properties of undefined");
        return String(h[k] ?? "") === String(r[k] ?? "");
      });
      if (!h || stale || !same) out.set(id, { when: "undetermined", why: reason("events.why.cache_stale"), governing: null });
      else out.set(id, { when: Events.#whenOfRow(h), governing: h.attestation_id });
    }
    return out;
  }
  /** @param {string} eventId @returns {WhenRead} @throws {TypeError} never: the event asked is answered */
  #whenRead(eventId) {
    const w = this.#whensRead([eventId]).get(eventId);
    if (w === undefined) throw new TypeError(`events: no when was read for ${eventId}`);
    return w;
  }

  /* ===================================================================== *
   * PARTICIPANTS (R11–R13).
   * ===================================================================== */

  /** R11: one participant, on an attestation the event holds (its id) or one given here. */
  /**
   * @param {{eventId?: unknown, entityId?: unknown, role?: unknown, attestation?: unknown, voteValue?: unknown, by?: unknown}} [args]
   * @returns {ParticipantAnswer}
   */
  addParticipant({ eventId, entityId, role, attestation, voteValue = null, by = null } = {}) {
    const id = this.#resolve(eventId);
    if (!id) return noSuchEvent(eventId ?? null);
    const r = this.#participantRefusal({ entityId, role, attestation, voteValue });
    if (r) return r;
    /** @type {AttestationDraft | null} */
    let attRow = null;
    /** @type {number | null} */
    let attId = null;
    if (typeof attestation === "number" && isInt(attestation)) {
      const a = this.#one(`SELECT attestation_id FROM event_attestations WHERE attestation_id=? AND event_id=? AND serves='event'`, attestation, id);
      if (!a) return refuse("NO_SUCH_ATTESTATION", localize("events.index.that_event_holds_no_such", "that event holds no such attestation"));
      attId = Number(a.attestation_id);
    } else {
      const x = this.#attestationFrom(attestation, by);
      if (!x.ok) return x;
      attRow = x.row;
      attId = this.#sameAttestation(id, attRow);
    }
    if (attId !== null) {
      const dup = /** @type {{participant_id: number} | null} */ (this.#one(`SELECT participant_id FROM event_participants WHERE event_id=? AND entity_id=? AND role=? AND attestation_id=?
                              AND superseded_by IS NULL`, id, entityId, role, attId));
      if (dup) return { ok: true, already: true, event_id: id, participant_id: Number(dup.participant_id) };
    }
    return this.#tx(/** @returns {{ok: true, already?: true, event_id: string, participant_id: number, attestation_id?: number}} */ () => {
      const aid = attId ?? this.#addAttestation(id, /** @type {AttestationDraft} read above when no id was given */ (attRow), by);
      if (attId === null) this.#setWhen(id);
      const pid = this.#insert("event_participants", { event_id: id, entity_id: String(entityId), role: String(role),
        vote_value: role === "voted" ? String(voteValue).trim() : null, attestation_id: aid, by_actor: stamp(by), at: this.#instant() });
      return { ok: true, event_id: id, participant_id: pid, attestation_id: aid };
    });
  }

  /** R13: a participant re-resolved to another entity; the corrected row stays, superseded with who, when and why. */
  /**
   * @param {{participantId?: unknown, entityId?: unknown, reason?: unknown, by?: unknown}} [args]
   * @returns {CorrectionAnswer}
   */
  correctParticipant({ participantId, entityId, reason, by = null } = {}) {
    if (!(typeof reason === "string" && said(reason))) return refuse("NO_REASON", localize("events.index.a_correction_says_why_the", "a correction says why the participant was wrong; it is kept beside the row"));
    const p = /** @type {ParticipantRow | null} */ (this.#one(`SELECT * FROM event_participants WHERE participant_id=?`, Number(participantId)));
    if (!p) return refuse("NO_SUCH_PARTICIPANT", localize("events.index.no_participant_with_that_id", "no participant with that id is held"));
    if (p.superseded_by != null) return refuse("PARTICIPANT_SUPERSEDED", localize("events.index.that_row_was_already_corrected", "that row was already corrected; correct the row that replaced it"),
                                               { superseded_by: Number(p.superseded_by) });
    if (!(typeof entityId === "string" && said(entityId))) return theirs(noEntity(localize("events.index.a_correction_names_the_subject", "a correction names the subject the participant is, by its id")));
    if (isHypothesisId(entityId)) return refuse("HYPOTHESIS_ID", localize("events.index.a_hypothesis_is_never_a", "a hypothesis is never a participant (K1467)"));
    if (!this.#entsHeld.has(entityId)) return theirs(noSuchEntity(entityId));
    return this.#tx(() => {
      const at = this.#instant();
      const pid = this.#insert("event_participants", { event_id: p.event_id, entity_id: entityId, role: p.role, vote_value: p.vote_value,
        attestation_id: p.attestation_id, by_actor: stamp(by), at });
      this.#sql.exec(`UPDATE event_participants SET superseded_by=?, superseded_actor=?, superseded_at=?, superseded_why=? WHERE participant_id=?`,
                     pid, stamp(by), at, reason.trim().slice(0, REASON_MAX), p.participant_id);
      this.#tell({ eventId: p.event_id, change: "participant_re_resolved", participantId: pid, was: p.entity_id, now: entityId });
      return { ok: true, event_id: p.event_id, participant_id: pid, superseded: Number(p.participant_id) };
    });
  }

  /* ===================================================================== *
   * MERGE AND SPLIT (R14): a member's acts only, recorded, rebuilding every when they touch.
   * ===================================================================== */

  /** @param {unknown} by @returns {Refusal | null} */
  #memberAct(by) {
    return !(typeof by === "string" && said(by)) || isMachineIdentity(by)
      ? refuse("MEMBER_ACT_ONLY", localize("events.index.only_a_member_merges_or", "only a member merges or splits events; the machine's rows are corrected by a member's act")) : null;
  }

  /** R14: `absorb` joins `keep`; `absorb` stays as an alias resolving to `keep`. */
  /**
   * @param {{keep?: unknown, absorb?: unknown, reason?: unknown, by?: unknown}} [args]
   * @returns {MergeAnswer}
   */
  mergeEvents({ keep, absorb, reason, by = null } = {}) {
    const m = this.#memberAct(by); if (m) return m;
    if (!(typeof reason === "string" && said(reason))) return refuse("NO_REASON", localize("events.index.a_merge_says_why_the", "a merge says why the two records are one happening"));
    const k = this.#resolve(keep), a = this.#resolve(absorb);
    if (!k) return noSuchEvent(keep ?? null, { end: "keep" });
    if (!a) return noSuchEvent(absorb ?? null, { end: "absorb" });
    if (k === a) return refuse("SAME_EVENT", localize("events.index.an_event_is_not_merged", "an event is not merged into itself"));
    return this.#tx(() => {
      const at = this.#instant(), why = reason.trim().slice(0, REASON_MAX);
      const g = this.#governing(k);
      if (g) this.#sql.exec(`INSERT INTO event_choices (event_id, attestation_id, reason, by_actor, at) VALUES (?,?,?,?,?)`,
                            k, g.attestation_id, localize("events.index.kept_as_governing_when_another", "kept as governing when another event was merged into this one"), stamp(by), at);
      this.#sql.exec(`UPDATE event_attestations SET event_id=? WHERE event_id=?`, k, a);
      this.#sql.exec(`UPDATE event_participants SET event_id=? WHERE event_id=?`, k, a);
      this.#sql.exec(`UPDATE event_choices SET event_id=? WHERE event_id=?`, k, a);
      this.#sql.exec(`INSERT OR IGNORE INTO event_concerns (event_id, end_id, by_actor, at) SELECT ?, end_id, by_actor, at FROM event_concerns WHERE event_id=?`, k, a);
      this.#sql.exec(`DELETE FROM event_concerns WHERE event_id=?`, a);
      this.#sql.exec(`UPDATE event_concerns SET end_id=? WHERE end_id=?`, k, a);
      this.#sql.exec(`UPDATE event_relations SET from_event=? WHERE from_event=?`, k, a);
      this.#sql.exec(`UPDATE event_relations SET to_event=? WHERE to_event=?`, k, a);
      this.#sql.exec(`UPDATE event_relations SET withdrawn_actor=?, withdrawn_at=?, withdrawn_why=? WHERE from_event=? AND to_event=? AND withdrawn_at IS NULL`,
                     stamp(by), at, localize("events.index.its_two_ends_were_merged", "its two ends were merged into one event"), k, k);
      this.#sql.exec(`UPDATE event_aliases SET event_id=? WHERE event_id=?`, k, a);
      this.#sql.exec(`UPDATE event_sources SET target_id=? WHERE target='event' AND target_id=?`, k, a);
      this.#sql.exec(`UPDATE events SET alias_of=? WHERE event_id=?`, k, a);
      this.#sql.exec(`DELETE FROM event_when_cache WHERE event_id=?`, a);
      for (const [e, o, kind] of [[k, a, "merged_in"], [a, k, "merged_into"]])
        this.#sql.exec(`INSERT INTO event_changes (event_id, kind, other, reason, by_actor, at) VALUES (?,?,?,?,?,?)`, e, kind, o, why, stamp(by), at);
      this.#setWhen(k);
      for (const r of /** @type {{from_event: string}[]} */ (this.#rows(`SELECT DISTINCT from_event FROM event_relations WHERE to_event=? AND kind='within'`, k))) this.#setWhen(r.from_event);
      this.#tell({ eventId: k, change: "merged", absorbed: a });
      return { ok: true, keep: k, absorbed: a, alias: { [a]: k } };
    });
  }

  /** R14: the named attestations (and the participants resting on them) move to a new event of the same kind. */
  /**
   * @param {{eventId?: unknown, attestations?: unknown, reason?: unknown, by?: unknown}} [args]
   * @returns {SplitAnswer}
   */
  splitEvent({ eventId, attestations, reason, by = null } = {}) {
    const m = this.#memberAct(by); if (m) return m;
    if (!(typeof reason === "string" && said(reason))) return refuse("NO_REASON", localize("events.index.a_split_says_why_one", "a split says why one record held two happenings"));
    const id = this.#resolve(eventId);
    if (!id) return noSuchEvent(eventId ?? null);
    const ids = isList(attestations) ? [...new Set(attestations.map(Number))] : [];
    if (!ids.length) return refuse("NO_ATTESTATION", localize("events.index.a_split_names_the_attestations", "a split names the attestations that move to the new event"));
    for (const x of ids)
      if (!this.#one(`SELECT 1 AS y FROM event_attestations WHERE attestation_id=? AND event_id=? AND serves='event'`, x, id))
        return refuse("NO_SUCH_ATTESTATION", localize("events.index.that_event_holds_no_such", "that event holds no such attestation"), { attestation_id: x });
    const left = Number(/** @type {{n: number}} */ (this.#one(`SELECT COUNT(*) AS n FROM event_attestations WHERE event_id=? AND serves='event'`, id)).n);
    if (left <= ids.length) return refuse("SPLIT_EMPTIES", localize("events.index.a_split_leaves_at_least", "a split leaves at least one attestation on the event it splits"));
    const ev = /** @type {EventRow} the event resolved above */ (this.#one(`SELECT * FROM events WHERE event_id=?`, id));
    return this.#tx(() => {
      const at = this.#instant(), why = reason.trim().slice(0, REASON_MAX);
      const nid = this.#record.allocId("EVT", at.slice(0, 4));
      if (!nid || "ok" in nid || !nid.id) return nid;
      this.#insert("events", { event_id: nid.id, kind: ev.kind, status: ev.status, where_text: ev.where_text, by_actor: stamp(by), at, alias_of: null });
      const list = ids.join(",");
      this.#sql.exec(`UPDATE event_attestations SET event_id=? WHERE attestation_id IN (${list})`, nid.id);
      this.#sql.exec(`UPDATE event_participants SET event_id=? WHERE attestation_id IN (${list})`, nid.id);
      this.#sql.exec(`UPDATE event_choices SET event_id=? WHERE attestation_id IN (${list})`, nid.id);
      /* R45: a use's facet is never edited; the event split from it carries the same facet, its question included */
      for (const u of this.#rows(`SELECT * FROM event_uses WHERE event_id=?`, id)) this.#insert("event_uses", { ...u, event_id: nid.id });
      for (const x of /** @type {(EventsRow & {unmet_id: number})[]} */ (this.#rows(`SELECT * FROM event_unmet WHERE event_id=? ORDER BY unmet_id`, id))) {
        const { unmet_id, ...rest } = x;
        this.#insert("event_unmet", { ...rest, event_id: nid.id });
      }
      for (const [e, o, kind] of [[id, nid.id, "split_out"], [nid.id, id, "split_from"]])
        this.#sql.exec(`INSERT INTO event_changes (event_id, kind, other, detail, reason, by_actor, at) VALUES (?,?,?,?,?,?,?)`,
                       e, kind, o, JSON.stringify({ attestations: ids }), why, stamp(by), at);
      this.#setWhen(id);
      this.#setWhen(nid.id);
      this.#tell({ eventId: id, change: "split", into: nid.id });
      return { ok: true, event_id: id, new_event_id: nid.id, moved: ids };
    });
  }

  /* ===================================================================== *
   * LISTENERS (R15, R16) AND EVENT SOURCES (R30).
   * ===================================================================== */

  /* `fn` is any value: membership's check refuses one that is no function (LISTENER_MALFORMED); `isF` then reads the
     function it let through as the slot's kind, and is never false there. */
  /**
   * @template F @param {Listener<F>[]} list @param {string} module @param {unknown} fn @param {{slot: string}} extra
   * @param {(v: unknown) => v is F} isF @returns {{ok: true} | ListenerRefused}
   */
  #listen(list, module, fn, extra, isF) {
    const refused = listenerRefusal(list, module, fn, extra);
    if (refused) return refused;
    if (isF(fn)) list.push({ module, fn, seq: list.length });
    /** @param {string} x @returns {number} */
    const rank = (x) => { const i = MODULE_ORDER.indexOf(x); return i === -1 ? Infinity : i; };
    list.sort((p, q) => (rank(p.module) - rank(q.module)) || (p.seq - q.seq));
    return { ok: true };
  }
  /** R15: run inside the transaction that changes an event's when_cache, with `{eventId, before, after}`. */
  /** @param {string} module @param {unknown} fn a `WhenListener`; any other value is refused @returns {{ok: true} | ListenerRefused} */
  onWhenChanged(module, fn) { return this.#listen(this.#onWhen, module, fn, { slot: "onWhenChanged" }, isWhenListener); }
  /** R16: run after commit, for `when_moved` and `participant_re_resolved` (and merges and splits), with `at`. */
  /** @param {string} module @param {unknown} fn a `ChangeListener`; any other value is refused @returns {{ok: true} | ListenerRefused} */
  onEventChanged(module, fn) { return this.#listen(this.#onChanged, module, fn, { slot: "onEventChanged" }, isChangeListener); }
  /** R30: a later module's own acts, read into the timeline's "what we did" lane. */
  /** @param {string} module @param {unknown} fn a `SourceFn`; any other value is refused @returns {{ok: true} | ListenerRefused} */
  registerEventSource(module, fn) { return this.#listen(this.#sources, module, fn, { slot: "registerEventSource" }, isSourceFn); }

  /* ===================================================================== *
   * RELATIONS (R17–R20).
   * ===================================================================== */

  /* R19: would `from within to` close a loop? It does when `from` is reached walking up from `to`. */
  /** @param {string} from @param {string} to @returns {boolean} */
  #withinLoops(from, to) {
    const seen = new Set([to]);
    let frontier = [to];
    for (let depth = 0; frontier.length && depth < 256; depth++) {
      /** @type {string[]} */
      const next = [];
      for (const n of frontier)
        for (const r of /** @type {{to_event: string}[]} */ (this.#rows(`SELECT to_event FROM event_relations WHERE from_event=? AND kind='within' AND withdrawn_at IS NULL`, n))) {
          if (r.to_event === from) return true;
          if (!seen.has(r.to_event)) { seen.add(r.to_event); next.push(r.to_event); }
        }
      frontier = next;
    }
    return false;
  }

  /** R17–R19: a cited relation between two events. */
  /**
   * @param {{from?: unknown, to?: unknown, kind?: unknown, attestation?: unknown, by?: unknown}} [args]
   * @returns {RelateAnswer}
   */
  relate({ from, to, kind, attestation, by = null } = {}) {
    if (!(typeof kind === "string" && isOneOf(RELATION_KINDS, kind))) return refuse("UNKNOWN_RELATION", localize("events.index.a_relation_is_one_of", "a relation is one of {RELATION_KINDS}", { RELATION_KINDS: String(RELATION_KINDS.join(", ")) }), { kinds: [...RELATION_KINDS] });
    if (!(typeof from === "string" && said(from)) || !(typeof to === "string" && said(to))) return refuse("NO_ENDS", localize("events.index.a_relation_names_two_events", "a relation names two events by id: from and to"));
    if (isHypothesisId(from) || isHypothesisId(to)) return refuse("HYPOTHESIS_ID", localize("events.index.a_hypothesis_is_never_an", "a hypothesis is never an end of an event's relation (K1467)"));
    const f = this.#resolve(from), t = this.#resolve(to);
    if (f && t && f === t) return refuse("SELF_RELATION", localize("events.index.a_relation_is_between_two", "a relation is between two distinct events"));
    if (!f) return noSuchEvent(from, { end: "from" });
    if (!t) return noSuchEvent(to, { end: "to" });
    if (attestation === undefined || attestation === null) return refuse("NO_ATTESTATION", localize("events.index.every_relation_is_cited", "every relation is cited"));
    const machine = isMachineIdentity(by);
    if (kind === "stated_cause") {
      if (machine) return refuse("CAUSE_NOT_MACHINE", localize("events.index.a_stated_cause_is_held", "a stated cause is held only from a named source by a member; the machine never writes one"));
      if (isObj(attestation) && attestation.testimony !== undefined)
        return refuse("CAUSE_NEEDS_SOURCE", localize("events.index.a_cause_is_held_only", "a cause is held only as a named source's claim; a member's own hypothesis is not held here (K1467)"));
    } else if (kind === "precedes") {
      if (machine || !(typeof by === "string" && said(by))) return refuse("MEMBER_ACT_ONLY", localize("events.index.only_a_member_records_which", "only a member records which of two events came first; the machine infers no order (R41)"));
    } else if (machine && kind !== "within")
      return refuse("RELATION_NOT_MACHINE", localize("events.index.the_machine_writes_no_relation", "the machine writes no relation but within (R41)"));
    const x = this.#attestationFrom(attestation, by);
    if (!x.ok) return x;
    if (kind === "within" && this.#withinLoops(f, t)) return refuse("WITHIN_CYCLE", localize("events.index.that_within_would_make_an", "that within would make an event lie within itself"));
    /* R51: an order is cited only where the two events' dates leave it undetermined (R31) at the act */
    if (kind === "precedes") {
      const d = this.#datedOrder(f, t);
      if (d.answer !== "undetermined")
        return refuse("ORDER_ALREADY_DATED", localize("events.index.the_two_events_dates_already", "the two events' dates already answer which came first: {f} {answer} {t}; a cited order is held only for a pair no date settles", { f: String(f), answer: String(d.answer), t: String(t) }), { answer: d.answer });
    }
    const prior = /** @type {{relation_id: number} | null} */ (this.#one(`SELECT r.relation_id FROM event_relations r JOIN event_attestations a ON a.attestation_id = r.attestation_id
                              WHERE r.from_event=? AND r.to_event=? AND r.kind=? AND r.withdrawn_at IS NULL AND a.form=?
                                AND a.dated_fact_id IS ? AND a.capture_sha IS ? AND a.extent IS ? AND a.source_row IS ? AND a.statement IS ?`,
                            f, t, kind, x.row.form, x.row.dated_fact_id, x.row.capture_sha, x.row.extent, x.row.source_row, x.row.statement));
    if (prior) return { ok: true, already: true, relation_id: Number(prior.relation_id) };
    return this.#tx(() => {
      const aid = this.#addAttestation(f, x.row, by, "relation");
      const rid = this.#insert("event_relations", { from_event: f, to_event: t, kind, attestation_id: aid, by_actor: stamp(by), at: this.#instant() });
      return { ok: true, relation: this.#relationView(/** @type {RelationRow} the row just written */ (this.#one(`SELECT * FROM event_relations WHERE relation_id=?`, rid)), "class:admin") };
    });
  }

  /** R20: a relation withdrawn, never deleted. */
  /**
   * @param {{relationId?: unknown, reason?: unknown, by?: unknown}} [args]
   * @returns {WithdrawRelationAnswer}
   */
  withdrawRelation({ relationId, reason, by = null } = {}) {
    if (!(typeof reason === "string" && said(reason))) return refuse("NO_REASON", localize("events.index.a_withdrawal_says_why_the", "a withdrawal says why the relation was wrong; it is kept beside it"));
    const r = /** @type {RelationRow | null} */ (this.#one(`SELECT * FROM event_relations WHERE relation_id=?`, Number(relationId)));
    if (!r) return refuse("NO_SUCH_RELATION", localize("events.index.no_relation_with_that_id", "no relation with that id is held"));
    if (r.withdrawn_at) return { ok: true, already: true, relation: this.#relationView(r, "class:admin") };
    this.#sql.exec(`UPDATE event_relations SET withdrawn_actor=?, withdrawn_at=?, withdrawn_why=? WHERE relation_id=?`,
                   stamp(by), this.#instant(), reason.trim().slice(0, REASON_MAX), r.relation_id);
    return { ok: true, relation: this.#relationView(/** @type {RelationRow} the row just updated */ (this.#one(`SELECT * FROM event_relations WHERE relation_id=?`, r.relation_id)), "class:admin") };
  }

  /* R17, R18: a relation as read: two grades, the assertion's and its ends'; a stated cause in the source's words. */
  /** @param {RelationRow} r @param {unknown} viewer @returns {RelationView} */
  #relationView(r, viewer) {
    const a = /** @type {AttestationRow | null} */ (this.#one(`SELECT * FROM event_attestations WHERE attestation_id=?`, r.attestation_id));
    /** @param {string} id @returns {string | null} */
    const end = (id) => { const g = this.#governing(id); return g ? g.grade : null; };
    const source = a && a.capture_sha ? word("events.text.document_sha", { sha: String(a.capture_sha.slice(0, 12)) }) : word("events.text.member_testimony");
    const attestation = a ? this.#attestationView(a, viewer) : null;
    /** @type {RelationGrade} */
    const grade = { assertion: a ? a.grade : null, ends: [end(r.from_event), end(r.to_event)] };
    /** @type {{says?: string, asserted_by_record?: false}} */
    let cause = {};
    if (r.kind === "stated_cause") cause = { says: word("events.says.states_caused", { source }), asserted_by_record: false };
    const view = { relation_id: Number(r.relation_id), from: r.from_event, to: r.to_event, kind: r.kind, attestation, grade,
                   ...cause, by: r.by_actor, at: r.at,
                   withdrawn: r.withdrawn_at ? { by: r.withdrawn_actor, at: r.withdrawn_at, reason: r.withdrawn_why } : null };
    return view;
  }

  /* ===================================================================== *
   * ACT- ALIASES (R21).
   * ===================================================================== */

  /**
   * @param {{actId?: unknown, eventId?: unknown, by?: unknown}} [args]
   * @returns {AliasAnswer}
   */
  aliasAct({ actId, eventId, by = null } = {}) {
    if (!(typeof actId === "string" && said(actId)) || !ACT_RE.test(actId.trim())) return refuse("NO_ACT", localize("events.index.an_act_is_named_by", "an act is named by its ACT- id"));
    const id = this.#resolve(eventId);
    if (!id) return noSuchEvent(eventId ?? null);
    const held = /** @type {{event_id: string} | null} */ (this.#one(`SELECT event_id FROM event_aliases WHERE alias=?`, actId.trim()));
    if (held && held.event_id === id) return { ok: true, already: true, act_id: actId.trim(), event_id: id };
    if (held) return refuse("ACT_ALIASED", localize("events.index.that_act_already_names_another", "that act already names another event"), { event_id: held.event_id });
    this.#sql.exec(`INSERT INTO event_aliases (alias, event_id, by_actor, at) VALUES (?,?,?,?)`, actId.trim(), id, stamp(by), this.#instant());
    return { ok: true, act_id: actId.trim(), event_id: id };
  }
  /**
   * R21: the event an `ACT-` id names, through its alias.
   * @param {unknown} actId an `ACT-` id; any other value finds none, and is answered back as given
   * @returns {EventForActAnswer}
   */
  eventForAct(actId) {
    try {
      const r = typeof actId === "string" && said(actId) ? /** @type {{event_id: string} | null} */ (this.#one(`SELECT event_id FROM event_aliases WHERE alias=?`, actId.trim())) : null;
      const id = r ? this.#resolve(r.event_id) : null;
      return id ? { ok: true, found: true, act_id: String(actId).trim(), event_id: id } : { ok: true, found: false, act_id: actId ?? null };
    } catch { return { ok: true, found: false, act_id: null }; }
  }

  /* ===================================================================== *
   * THE READS (R26–R34), each through the viewer's sight (R40).
   * ===================================================================== */

  /* The attestations of an event the viewer may see, oldest first. */
  /** @param {string} eventId @param {unknown} viewer @param {string} [serves] @returns {AttestationRow[]} */
  #visibleAttestations(eventId, viewer, serves = "event") {
    const sees = this.#seer(viewer);
    return /** @type {AttestationRow[]} */ (this.#rows(`SELECT * FROM event_attestations WHERE event_id=? AND serves=? ORDER BY attestation_id`, eventId, serves))
      .filter((a) => sees(a.bundle_id));
  }
  /** @param {AttestationRow} a @param {unknown} viewer @returns {AttestationView} */
  #attestationView(a, viewer) {
    const hidden = a.bundle_id != null && !this.#sees(a.bundle_id, viewer);
    /** @type {{statement?: string | null, testimony?: true}} */
    let told = {};
    if (a.form === "testimony") told = { statement: a.statement, testimony: true };
    const view = { attestation_id: Number(a.attestation_id), form: a.form, dated_fact_id: a.dated_fact_id, capture_sha: a.capture_sha,
                   extent: json(a.extent), source_row: a.source_row ?? null, ...told,
                   date: a.value != null ? { value: a.value, precision: a.precision, zone: a.zone } : null,
                   grade: a.grade, by: hidden ? null : a.by_actor, at: a.at };
    return view;
  }
  /* R12: the participant's entity resolution in the attesting capture, the strongest, beside the attestation's grade.
     `memo`, when given, keeps each capture's resolutions for the rest of one read (R50: a timeline's many participants). */
  /**
   * @param {string} entityId
   * @param {{readonly capture_sha: string | null} | null | undefined} a
   * @param {Map<string, ResolutionHeld[]> | null} [memo]
   * @returns {string | null}
   */
  #resolutionGrade(entityId, a, memo = null) {
    if (!a || !a.capture_sha) return null;
    try {
      let list = memo ? memo.get(a.capture_sha) : undefined;
      if (list === undefined) {
        const r = this.#entsHeld.resolutionsFor({ captureSha: a.capture_sha, limit: 5000, viewer: "class:admin" });
        list = (r && r.resolutions) || [];
        if (memo) memo.set(a.capture_sha, list);
      }
      /** @type {string | null} */
      let best = null;
      for (const x of list)
        if (x.entity_id === entityId && (!best || (gradeRank[x.grade] || 0) > (gradeRank[best] || 0))) best = x.grade;
      return best;
    } catch { return null; }
  }
  /**
   * @param {ParticipantRow} p @param {unknown} viewer @param {Map<number, AttestationRow>} attById
   * @param {Map<string, ResolutionHeld[]> | null} [memo]
   * @returns {ParticipantView}
   */
  #participantView(p, viewer, attById, memo = null) {
    const a = attById.get(Number(p.attestation_id)) || /** @type {AttestationRow | null} */ (this.#one(`SELECT * FROM event_attestations WHERE attestation_id=?`, p.attestation_id));
    const checked = p.role === "voted" && this.#voteValues() !== null;
    /** @type {{vote_value?: string | null, vote_value_checked?: boolean, vote_value_why?: Why}} */
    let vote = {};
    if (p.role === "voted") {
      if (checked) vote = { vote_value: p.vote_value, vote_value_checked: checked };
      else vote = { vote_value: p.vote_value, vote_value_checked: checked, vote_value_why: reason("events.vote_value_why") };
    }
    const view = { participant_id: Number(p.participant_id), entity_id: p.entity_id, role: p.role, ...vote,
                   attestation_id: Number(p.attestation_id),
                   grades: { attestation: a ? a.grade : null, resolution: this.#resolutionGrade(p.entity_id, a, memo) },
                   by: p.by_actor, at: p.at,
                   superseded: p.superseded_by != null
                     ? { by_row: Number(p.superseded_by), by: p.superseded_actor, at: p.superseded_at, reason: p.superseded_why } : null };
    return view;
  }

  /* The one event view R26 answers, or null when the viewer may see none of its attestations (R40). */
  /** @param {string} id @param {unknown} viewer @returns {EventView | null} */
  #eventView(id, viewer) {
    const ev = /** @type {EventRow | null} */ (this.#one(`SELECT * FROM events WHERE event_id=?`, id));
    if (!ev) return null;
    const atts = this.#visibleAttestations(id, viewer);
    if (!atts.length) return null;
    const attById = new Map(atts.map((a) => [Number(a.attestation_id), a]));
    const w = this.#whenRead(id);
    /** @type {When | "undetermined" | null} */
    let when = w.when;
    /** @type {Why | null} */
    let why = w.why ?? null;
    if (when !== "undetermined" && w.governing != null && !attById.has(Number(w.governing))) {
      when = null; why = reason("events.why.dated_attestation_see");
    }
    if (when === null && !why) why = reason("events.why.placed_nowhere_attestation");
    const parts = /** @type {ParticipantRow[]} */ (this.#rows(`SELECT * FROM event_participants WHERE event_id=? ORDER BY participant_id`, id))
      .filter((p) => attById.has(Number(p.attestation_id))).map((p) => this.#participantView(p, viewer, attById));
    const sees = this.#seer(viewer);
    /** @param {RelationRow} r */
    const relVisible = (r) => { const a = this.#one(`SELECT bundle_id FROM event_attestations WHERE attestation_id=?`, r.attestation_id); return a && sees(a.bundle_id); };
    const relations = /** @type {RelationRow[]} */ (this.#rows(`SELECT * FROM event_relations WHERE from_event=? OR to_event=? ORDER BY relation_id`, id, id))
      .filter(relVisible).map((r) => ({ ...this.#relationView(r, viewer), direction: /** @type {"out" | "in"} */ (r.from_event === id ? "out" : "in") }));
    const within = relations.filter((r) => r.kind === "within" && r.direction === "out" && !r.withdrawn).map((r) => r.to);
    const concerns = /** @type {{end_id: string}[]} */ (this.#rows(`SELECT end_id FROM event_concerns WHERE event_id=? ORDER BY end_id`, id)).map((r) => r.end_id);
    const changes = /** @type {{kind: string, other: string | null, detail: string | null, reason: string | null, by_actor: string | null, at: string}[]} */ (this.#rows(`SELECT kind, other, detail, reason, by_actor, at FROM event_changes WHERE event_id=? ORDER BY change_id`, id))
      .map((c) => ({ kind: c.kind, other: c.other, detail: json(c.detail), reason: c.reason, by: c.by_actor, at: c.at }));
    const choices = /** @type {{attestation_id: number, reason: string | null, by_actor: string | null, at: string}[]} */ (this.#rows(`SELECT attestation_id, reason, by_actor, at FROM event_choices WHERE event_id=? ORDER BY choice_id`, id))
      .filter((c) => attById.has(Number(c.attestation_id)))
      .map((c) => ({ attestation_id: Number(c.attestation_id), reason: c.reason, by: c.by_actor, at: c.at }));
    /** @type {EventView} */
    /** @type {{why?: Why, use?: never}} the view's why, where its when is undetermined (its use is set below) */
    let told = {};
    if (why) told = { why };
    /** @type {EventView} */
    const view = { event_id: id, kind: ev.kind, status: ev.status, where: ev.where_text, when, ...told,
             governing: when && when !== "undetermined" ? Number(w.governing) : null, concerns, within,
             attestations: atts.map((a) => this.#attestationView(a, viewer)), participants: parts, relations,
             choices, merges_and_splits: changes, by: ev.by_actor, at: ev.at };
    /* R45: a use of a power answers its facet */
    const use = isOneOf(USE_KINDS, ev.kind) ? facetOf(this.#kernel(), id, viewer, view) : null;
    return use ? { ...view, use } : view;
  }

  /** R26: one event, by its id or an alias of it. */
  /**
   * @param {{eventId?: unknown, viewer?: unknown}} [args]
   * @returns {ReadEventAnswer}
   */
  readEvent({ eventId, viewer = null } = {}) {
    if (!(typeof eventId === "string" && said(eventId))) return refuse("NO_EVENT", localize("events.index.an_event_is_read_by", "an event is read by its id (op=event&id=EVT-…)"));
    const id = this.#resolve(eventId);
    const v = id ? this.#eventView(id, viewer) : null;
    if (!id || !v) return { ok: true, found: false, event_id: eventId };
    return { ok: true, found: true, ...(id !== eventId.trim() ? { alias_of: id, asked: eventId.trim() } : {}), event: v };
  }

  /* The live events an entity takes part in (with its roles) or which concern it, each with its when, in sight. Each
     role is kept with the attestation it rests on, so a role is answered only through an attestation in sight (R40). */
  /**
   * @param {string} entity @param {unknown} viewer
   * @param {{kinds?: readonly unknown[] | null, roles?: readonly string[] | null}} [opts]
   * @returns {EventItem[]}
   */
  #eventsOfEntity(entity, viewer, { kinds = null, roles = null } = {}) {
    /** @type {ByEvent} */
    const byEvent = new Map([]);
    /** @param {string} id */
    const entry = (id) => {
      const held = byEvent.get(id);
      if (held) return held;
      const fresh = { parts: /** @type {[string, number][]} */ ([]), concerns: false };
      byEvent.set(id, fresh);
      return fresh;
    };
    for (const p of /** @type {{event_id: string, role: string, attestation_id: number}[]} */ (this.#rows(`SELECT event_id, role, attestation_id FROM event_participants WHERE entity_id=? AND superseded_by IS NULL`, entity))) {
      if (roles && !roles.includes(p.role)) continue;
      entry(p.event_id).parts.push([p.role, Number(p.attestation_id)]);
    }
    if (!roles) for (const c of /** @type {{event_id: string}[]} */ (this.#rows(`SELECT event_id FROM event_concerns WHERE end_id=?`, entity))) entry(c.event_id).concerns = true;
    return this.#itemsFor(byEvent, viewer, kinds);
  }
  /** @param {ByEvent} byEvent @param {unknown} viewer @param {readonly unknown[] | null} kinds @returns {EventItem[]} */
  #itemsFor(byEvent, viewer, kinds) {
    /** @type {EventItem[]} */
    const out = [];
    for (const [id, x] of byEvent) {
      const ev = /** @type {{kind: string, status: string, alias_of: string | null} | null} */ (this.#one(`SELECT kind, status, alias_of FROM events WHERE event_id=?`, id));
      if (!ev || ev.alias_of || (kinds && !kinds.includes(ev.kind))) continue;
      const atts = this.#visibleAttestations(id, viewer);
      if (!atts.length) continue;
      const seen = new Set(atts.map((a) => Number(a.attestation_id)));
      const roles = [...new Set(x.parts.filter(([, a]) => seen.has(a)).map(([role]) => role))];
      if (!roles.length && !x.concerns && x.parts.length) continue;
      const w = this.#whenRead(id);
      const when = w.when === "undetermined" || (w.governing != null && !seen.has(Number(w.governing))) ? null : w.when;
      /** @type {EventItem} */
      /** @type {{why?: Why, use?: never}} the item's why, where its when is undetermined (its use is set below) */
      let told = {};
      if (w.when === "undetermined") told = { why: reason("events.why.cache_stale") };
      /** @type {EventItem} */
      const item = { event_id: id, kind: ev.kind, status: ev.status, when, ...told, roles: roles.sort(), concerns: x.concerns };
      /* R45: a use answers its facet in every list too */
      if (isOneOf(USE_KINDS, ev.kind)) {
        const v = this.#eventView(id, viewer);
        if (v && v.use) item.use = v.use;
      }
      out.push(item);
    }
    return out;
  }
  /** @template {{when?: When | null}} I @param {I[]} items @param {unknown} from @param {unknown} to @returns {{items: I[], bad?: never} | BadDate} */
  #range(items, from, to) {
    const zone = this.zone();
    const f = spanOfBound(from, zone), t = spanOfBound(to, zone);
    if (f && isBad(f)) return { bad: f.bad };
    if (t && isBad(t)) return { bad: t.bad };
    if (!f && !t) return { items };
    return { items: items.filter((i) => i.when && (!f || placeAgainst(i.when, f) !== "before") && (!t || placeAgainst(i.when, t) !== "after")) };
  }
  /** @template {{when?: When | null}} I @param {I[]} items @param {unknown} limit @param {(i: I) => string} idOf @returns {Bounded<I>} */
  #bounded(items, limit, idOf) {
    const cap = clamp(limit);
    const o = orderByWhen(items, idOf);
    const truncated = o.placed.length > cap;
    return { items: o.placed.slice(0, cap), placed_nowhere: o.nowhere.slice(0, cap), limit: cap,
             truncated: truncated || o.nowhere.length > cap };
  }

  /** R27: the events an entity takes part in or that concern it, ordered by R31, bounded. */
  /**
   * @param {{entity?: unknown, kinds?: unknown, from?: unknown, to?: unknown, limit?: unknown, viewer?: unknown}} [args]
   * @returns {EventsForAnswer}
   */
  eventsFor({ entity, kinds = null, from = null, to = null, limit = null, viewer = null } = {}) {
    if (!(typeof entity === "string" && said(entity))) return theirs(noEntity(localize("events.index.events_are_read_for_one", "events are read for one registered subject, named by its id")));
    const ks = isList(kinds) && kinds.length ? kinds : typeof kinds === "string" && kinds ? kinds.split(",") : null;
    const r = this.#range(this.#eventsOfEntity(entity, viewer, { kinds: ks }), from, to);
    if (isBad(r)) return refuse("BAD_DATE", r.bad);
    const b = this.#bounded(r.items, limit, (i) => i.event_id);
    return { ok: true, entity, count: b.items.length + b.placed_nowhere.length, events: b.items, placed_nowhere: b.placed_nowhere, limit: b.limit, truncated: b.truncated };
  }

  /** R28–R30, R53: the world's events concerning or involving an explicit set, apart, what the group's own modules did,
   *  and, apart, the dated facts of a set of captures. `audience` (T45) is `"public"` or absent; this module filters
   *  nothing for it in the first two lanes and passes it to every source unchanged; under `"public"` the dated list is
   *  not answered (R53). */
  /**
   * @param {{set?: unknown, captures?: unknown, from?: unknown, to?: unknown, lanes?: unknown, limit?: unknown, viewer?: string | null, audience?: unknown}} [args]
   * @returns {TimelineAnswer}
   */
  timeline({ set, captures = null, from = null, to = null, lanes = null, limit = null, viewer = null, audience } = {}) {
    const ids = isList(set) ? set.flatMap((s) => (typeof s === "string" && said(s) ? [s.trim()] : []))
      : typeof set === "string" ? set.split(",").filter(said) : [];
    const shas = [...new Set((isList(captures) ? captures : typeof captures === "string" ? captures.split(",") : [])
      .flatMap((s) => (typeof s === "string" && said(s) ? [s.trim().toLowerCase()] : [])))];
    if (!ids.length && !shas.length)
      return refuse("NO_SET", localize("events.index.a_timeline_is_of_an", "a timeline is of an explicit set of entity or event ids, or of captures; a project's or inquiry's scope is resolved by its caller"));
    /* R28: any audience but "public" or none is refused before anything is read */
    if (audience !== undefined && audience !== null && audience !== "public")
      return refuse("AUDIENCE_UNKNOWN", localize("events.index.a_timeline_s_audience_is", "a timeline's audience is \"public\", or none for the team's own reading"), { audiences: ["public"] });
    if (shas.length > CAPTURES_MAX)
      return refuse("TOO_MANY_CAPTURES", localize("events.index.a_timeline_reads_the_dated", "a timeline reads the dated facts of at most {CAPTURES_MAX} captures", { CAPTURES_MAX: String(CAPTURES_MAX) }), { bound: CAPTURES_MAX });
    const told = audience === "public" ? { audience } : {};
    const want = isList(lanes) && lanes.length ? lanes : ["world", "ours", ...(shas.length ? ["dated"] : [])];
    /** @type {Timeline} */
    let answer;
    if (shas.length) answer = { ok: true, set: ids, captures: shas };
    else answer = { ok: true, set: ids };
    if (want.includes("world")) {
      /** @type {Map<string, EventItem & {of: string[]}>} */
      const items = new Map([]);
      for (const id of ids) {
        const list = EVT_RE.test(id) ? this.#eventsAround(id, viewer) : this.#eventsOfEntity(id, viewer);
        for (const it of list) {
          const held = items.get(it.event_id);
          items.set(it.event_id, held ? { ...held, roles: [...new Set([...held.roles, ...it.roles])].sort(), concerns: held.concerns || it.concerns,
                                          of: [...new Set([...held.of, id])] } : { ...it, of: [id] });
        }
      }
      /* R53 (K4310): the events holding an attestation that cites one of the captures, an event the set already found not repeated */
      for (const it of this.#eventsCiting(shas, viewer)) if (!items.has(it.event_id)) items.set(it.event_id, { ...it, of: [] });
      /* R29: `from` and `to` bound the placed items only; every placed-nowhere item of the set is still listed apart */
      const all = [...items.values()];
      const r = this.#range(all.filter((i) => i.when), from, to);
      if (isBad(r)) return refuse("BAD_DATE", r.bad);
      const b = this.#bounded([...r.items, ...all.filter((i) => !i.when)], limit, (i) => i.event_id);
      const drawn = this.#drawn([...b.items, ...b.placed_nowhere].map((i) => i.event_id), viewer);
      /** @template {EventItem & {of: string[]}} I @param {I} i @returns {I & Drawn} */
      const draw = (i) => {
        const f = drawn.get(i.event_id);
        if (!f) throw new TypeError("drawn.get(...) is not a function");
        return { ...i, ...f(i) };
      };
      answer.world = { label: word("screen.timeline.lane.world"), items: b.items.map(draw), placed_nowhere: b.placed_nowhere.map(draw), limit: b.limit, truncated: b.truncated };
    }
    if (want.includes("ours")) {
      const cap = clamp(limit);
      answer.ours = { label: word("screen.timeline.lane.ours"), sources: this.#sources.map((s) => {
        /* R53: a set of no entity or event asks no source (a source reading an empty set might read it as everything) */
        if (!ids.length) return { source: s.module, items: [], truncated: false };
        try {
          /* R30: the source is asked with the timeline's own viewer, unchanged, so one that fails closed answers what
             the reader may see; its lane is truncated when it says so or when the limit cuts its items. Every source is
             told the same audience, "public" or no key at all, and what it answers for it is its own (T45) */
          const got = s.fn({ set: ids, from, to, limit: cap, viewer, ...told });
          const list = isList(got) ? got : got && isList(got.items) ? got.items : [];
          /* a source's own public mark is carried as it gave it, never added or dropped here (R28, R30; T45) */
          const items = list.filter(isObj).map(/** @param {SourceItem} x @returns {OursItem} */ (x) => {
            const at = x.at ?? null, label = x.label ?? null, ref = x.ref ?? null, kind = x.kind ?? null;
            if (x.public === true) return { at, label, ref, kind, public: true };
            return { at, label, ref, kind };
          });
          const zone = this.zone();
          const withWhen = items.map((x) => { const w = spanOfBound(x.at, zone); return { ...x, when: w && !isBad(w) ? w : null }; });
          const o = orderByWhen(withWhen, (x) => `${x.ref}`);
          const all = [...o.placed, ...o.nowhere.map((x) => ({ ...x, placed_nowhere: true }))];
          return { source: s.module, items: all.slice(0, cap).map(({ when, ...x }) => x),
                   truncated: all.length > cap || (isObj(got) && got.truncated === true) };
        } catch (e) { return { source: s.module, error: String(e && messageOf(e) || e).slice(0, 200) }; }
      }) };
    }
    if (want.includes("dated") && audience !== "public") {
      const d = this.#datedLane(shas, from, to, limit, viewer);
      if (isBad(d)) return refuse("BAD_DATE", d.bad);
      answer.dated = d;
    }
    return answer;
  }
  /* R53: the dated facts of `shas` as `datedFactsFor` answers each, in R31's order of their stated dates (R29: an order
     the dates do not settle shown so, a fact whose date cannot be placed listed apart), answered and counted only to a
     viewer who may see the fact's capture (R40); a capture not held and one hidden contribute nothing, answered alike. */
  /**
   * @param {string[]} shas @param {unknown} from @param {unknown} to @param {unknown} limit @param {unknown} viewer
   * @returns {Bounded<DatedItem> | BadDate}
   */
  #datedLane(shas, from, to, limit, viewer) {
    const sees = this.#seer(viewer);
    /** @type {DatedItem[]} */
    const items = [];
    for (let i = 0; i < shas.length; i += SLICE) {
      const part = shas.slice(i, i + SLICE);
      for (const r of /** @type {DatedFactRow[]} */ (this.#rows(`SELECT * FROM dated_facts WHERE capture_sha IN (${part.map(() => "?").join(",")}) ORDER BY extent, source_row, kind, value`, ...part))) {
        if (!sees(r.bundle_id)) continue;
        /** @type {When | null} */
        let w = null;
        try { w = whenOf({ value: r.value, precision: r.precision, zone: r.zone, upper_bound: r.upper_bound }); } catch { w = null; }
        items.push({ ...this.#factView(r, viewer), when: w && (w.start || w.end) ? w : null });
      }
    }
    const r = this.#range(items.filter((i) => i.when), from, to);
    if (isBad(r)) return { bad: r.bad };
    return this.#bounded([...r.items, ...items.filter((i) => !i.when)], limit, (i) => i.dated_fact_id);
  }
  /* R50: what the timeline screen draws for each world item without reading each event: its participants as R26
     answers them (superseded rows left out, at most ITEM_PARTICIPANTS_MAX, with the total), and the grade of its
     governing attestation, or null with why for an item placed nowhere. Only what the viewer may see is answered or
     counted (R40). Answers, for each event id, a function of its item (whose `when` says whether it is placed). */
  /** @param {string[]} eventIds @param {unknown} viewer @returns {Map<string, (item: {when?: When | null, why?: Why}) => Drawn>} */
  #drawn(eventIds, viewer) {
    const gov = this.#governingMany(eventIds), sees = this.#seer(viewer);
    /** @type {Map<string, ResolutionHeld[]>} */
    const memo = new Map([]);
    /** @type {Map<string, (item: {when?: When | null, why?: Why}) => Drawn>} */
    const out = new Map([]);
    for (const id of eventIds) {
      const atts = this.#visibleAttestations(id, viewer);
      const attById = new Map(atts.map((a) => [Number(a.attestation_id), a]));
      const live = /** @type {ParticipantRow[]} */ (this.#rows(`SELECT * FROM event_participants WHERE event_id=? AND superseded_by IS NULL ORDER BY participant_id`, id))
        .filter((p) => attById.has(Number(p.attestation_id)));
      const participants = live.slice(0, ITEM_PARTICIPANTS_MAX).map((p) => this.#participantView(p, viewer, attById, memo));
      /* R57: every recorded relation between this event and another, in the order recorded, withdrawn ones marked; a relation whose citation the viewer may not see is not answered (R40) */
      const relations = /** @type {{kind: string, from_event: string, to_event: string, withdrawn_at: string | null, bundle_id: string | null}[]} */ (this.#rows(`SELECT r.kind, r.from_event, r.to_event, r.withdrawn_at, a.bundle_id FROM event_relations r JOIN event_attestations a ON a.attestation_id = r.attestation_id
                                    WHERE r.from_event=? OR r.to_event=? ORDER BY r.relation_id`, id, id))
        .filter((r) => sees(r.bundle_id)).map((r) => ({ kind: r.kind, other: r.from_event === id ? r.to_event : r.from_event, withdrawn: r.withdrawn_at != null }));
      const g = gov.get(id);
      out.set(id, (item) => {
        const placed = !!item.when && g && attById.has(Number(g.attestation_id));
        /** @type {{grade_why?: Why}} */
        let unplaced = {};
        if (!placed) unplaced = { grade_why: item.why && item.why.key === "events.why.cache_stale"
          ? reason("events.why.grade_time_unread")
          : reason("events.why.grade_placed_nowhere") };
        const drawn = { participants, relations, participants_total: live.length, participants_truncated: live.length > ITEM_PARTICIPANTS_MAX,
                        grade: placed ? g.grade ?? null : null, ...unplaced };
        return drawn;
      });
    }
    return out;
  }

  /* R53 (K4310): the live events holding an attestation, a capture extent or a dated fact, that cites one of `shas`, each
     in sight (R40): an attestation whose capture the viewer may not see is neither read nor counted. A relation's citation
     is never an event's own attestation (`serves`). */
  /** @param {string[]} shas @param {unknown} viewer @returns {EventItem[]} */
  #eventsCiting(shas, viewer) {
    if (!shas.length) return [];
    const sees = this.#seer(viewer);
    /** @type {ByEvent} */
    const byEvent = new Map([]);
    for (let i = 0; i < shas.length; i += SLICE) {
      const part = shas.slice(i, i + SLICE);
      for (const a of /** @type {{event_id: string, bundle_id: string | null}[]} */ (this.#rows(`SELECT event_id, bundle_id FROM event_attestations WHERE serves='event' AND capture_sha IN (${part.map(() => "?").join(",")})`, ...part)))
        if (sees(a.bundle_id) && !byEvent.has(a.event_id)) byEvent.set(a.event_id, { parts: [], concerns: false });
    }
    return this.#itemsFor(byEvent, viewer, null);
  }

  /* An event of the set, with the events within it and those that concern it. */
  /** @param {string} eventId @param {unknown} viewer @returns {EventItem[]} */
  #eventsAround(eventId, viewer) {
    const id = this.#resolve(eventId);
    if (!id) return [];
    /** @type {ByEvent} */
    const byEvent = new Map([[id, { parts: [], concerns: false }]]);
    for (const r of /** @type {{from_event: string}[]} */ (this.#rows(`SELECT from_event FROM event_relations WHERE to_event=? AND kind='within' AND withdrawn_at IS NULL`, id)))
      byEvent.set(r.from_event, { parts: [], concerns: false });
    for (const c of /** @type {{event_id: string}[]} */ (this.#rows(`SELECT event_id FROM event_concerns WHERE end_id=?`, id)))
      byEvent.set(c.event_id, { parts: [], concerns: true });
    return this.#itemsFor(byEvent, viewer, null);
  }

  /* R31: the order two events' whens give, `{answer, why?, stale?}`, from their dates alone. */
  /** @param {string} ia @param {string} ib @returns {{answer: "before" | "after"} | {answer: "undetermined", why: OrderWhy, stale?: true}} */
  #datedOrder(ia, ib) {
    const wa = this.#whenRead(ia), wb = this.#whenRead(ib);
    if (wa.when === "undetermined" || wb.when === "undetermined") return { answer: "undetermined", why: reason("events.why.cache_stale"), stale: true };
    const s = sequenceOf(wa.when, wb.when);
    if (typeof s === "string") return { answer: s };
    return { answer: "undetermined", why: s.why };
  }
  /* R51: the standing `precedes` relations joining `ia` and `ib` directly that `viewer` may see, oldest first, each with
     the order it states (`before`: `ia` came first) and its two grades. Never a chain. */
  /** @param {string} ia @param {string} ib @param {unknown} viewer @returns {{relation_id: number, from: string, to: string, answer: string, grade: RelationGrade}[]} */
  #citedOrders(ia, ib, viewer) {
    const sees = this.#seer(viewer);
    return /** @type {(RelationRow & {bundle_id: string | null})[]} */ (this.#rows(`SELECT r.*, a.bundle_id FROM event_relations r JOIN event_attestations a ON a.attestation_id = r.attestation_id
                       WHERE r.kind='precedes' AND r.withdrawn_at IS NULL AND ((r.from_event=? AND r.to_event=?) OR (r.from_event=? AND r.to_event=?))
                       ORDER BY r.relation_id`, ia, ib, ib, ia))
      .filter((r) => sees(r.bundle_id))
      .map((r) => ({ relation_id: Number(r.relation_id), from: r.from_event, to: r.to_event,
                     answer: r.from_event === ia ? "before" : "after", grade: this.#relationView(r, viewer).grade }));
  }

  /** R31, R51: before, after or undetermined with why; computed on each read, never stored. Where the dates leave the
   *  order undetermined, a standing cited `precedes` relation between the two answers it, `basis: "cited"`; where the
   *  dates settle it, they govern and each such relation is answered beside, agreeing or not. */
  /** @param {{a?: unknown, b?: unknown, viewer?: unknown}} [args] @returns {Sequence | NoSuchEvent} */
  sequence({ a, b, viewer = "class:admin" } = {}) {
    const ia = this.#resolve(a), ib = this.#resolve(b);
    if (!ia || !ib) return noSuchEvent(!ia ? a ?? null : b ?? null);
    const d = this.#datedOrder(ia, ib);
    if ("stale" in d && d.stale) return { ok: true, a: ia, b: ib, answer: "undetermined", why: d.why };
    const cited = this.#citedOrders(ia, ib, viewer);
    if (d.answer !== "undetermined") {
      if (cited.length)
        return { ok: true, a: ia, b: ib, answer: d.answer, basis: "dates", cited: cited.map(({ answer, ...c }) => ({ ...c, agrees: answer === d.answer })) };
      return { ok: true, a: ia, b: ib, answer: d.answer, basis: "dates" };
    }
    const c = cited[0];
    if (!c) return { ok: true, a: ia, b: ib, answer: "undetermined", why: d.why };
    const ids = cited.map((x) => x.relation_id);
    if (new Set(cited.map((x) => x.answer)).size > 1)
      return { ok: true, a: ia, b: ib, answer: "undetermined", why: reason("events.why.cited_orders_disagree"), relation_ids: ids, dates_why: d.why };
    return { ok: true, a: ia, b: ib, answer: c.answer, basis: "cited", relation_id: c.relation_id, grade: c.grade, relation_ids: ids,
             dates_why: d.why, says: word("events.says.cited_relation_states") };
  }

  /** R32: who a communication, issuance or meeting was sent to, copied to, or who was present: never who knew or saw. */
  /**
   * @param {{eventId?: unknown, viewer?: unknown}} [args]
   * @returns {WhoWasSentAnswer}
   */
  whoWasSent({ eventId, viewer = null } = {}) {
    const r = this.readEvent({ eventId, viewer });
    if (!r.ok || !r.found) return r;
    if (!["communication", "issuance", "meeting"].includes(r.event.kind))
      return refuse("NOT_A_COMMUNICATION", localize("events.index.who_was_sent_something_is", "who was sent something is read of a communication, an issuance or a meeting"));
    /** @type {{readonly [role: string]: string | undefined}} */
    const WORDS = { sender: word("events.sent.by"), recipient: word("events.sent.to"), copied: word("events.sent.copied"), present: word("events.sent.present") };
    const list = r.event.participants.filter((p) => !p.superseded && WORDS[p.role])
      .map((p) => ({ entity_id: p.entity_id, role: p.role, words: String(WORDS[p.role]), attestation: r.event.attestations.find((a) => a.attestation_id === p.attestation_id) || null }));
    return { ok: true, event_id: r.event.event_id, kind: r.event.kind, participants: list,
             detail: word("events.sent.detail") };
  }

  /** R33: an entity's statements and communications in R31's order. */
  /**
   * @param {{entity?: unknown, from?: unknown, to?: unknown, limit?: unknown, viewer?: unknown}} [args]
   * @returns {StatementsAnswer}
   */
  statementsOf({ entity, from = null, to = null, limit = null, viewer = null } = {}) {
    if (!(typeof entity === "string" && said(entity))) return theirs(noEntity(localize("events.index.statements_are_read_for_one", "statements are read for one registered subject, named by its id")));
    const items = this.#eventsOfEntity(entity, viewer, { kinds: ["statement", "communication"], roles: ["speaker", "sender", "author", "actor"] });
    const r = this.#range(items, from, to);
    if (isBad(r)) return refuse("BAD_DATE", r.bad);
    const b = this.#bounded(r.items, limit, (i) => i.event_id);
    return { ok: true, entity, count: b.items.length + b.placed_nowhere.length, statements: b.items, placed_nowhere: b.placed_nowhere, limit: b.limit, truncated: b.truncated };
  }

  /** R34: the stage of the profile's flow the proceeding's held events reach on `at`, or undetermined with why. */
  /** @param {{proceeding?: unknown, at?: string | null, viewer?: unknown}} [args] @returns {ProceedingStatus | Refusal} */
  proceedingStatusAt({ proceeding, at, viewer = null } = {}) {
    if (!(typeof proceeding === "string" && said(proceeding))) return theirs(noEntity(localize("events.index.a_proceeding_s_status_is", "a proceeding's status is read by its entity id")));
    const ents = this.#entsHeld;
    if (!ents.has(proceeding)) return theirs(noSuchEntity(proceeding));
    const e = ents.readEntity({ entityId: proceeding, viewer: "class:admin" });
    if (!e || !e.entity || e.entity.kind !== "proceeding")
      /* R52 (K231): the one site minting NOT_A_PROCEEDING is entities' (its R53) */
      return theirs(notAProceeding(localize("events.index.status_as_of_a_date", "status as of a date is read of an entity of kind proceeding"), { entity_id: proceeding }));
    /** @param {string} why @param {{events?: StageEvent[]}} [extra] @returns {ProceedingStatus} */
    const und = (why, extra = {}) => ({ ok: true, proceeding, at: at ?? null, stage: "undetermined", why, ...extra });
    const facet = typeof ents.proceedingOf === "function" ? ents.proceedingOf(proceeding) : (e.entity.proceeding || null);
    const kind = facet && facet.kind;
    if (!kind) return und(localize("events.und.proceeding_kind_held", "the proceeding's kind is not held, so no flow can be read for it"));
    const flows = this.view().proceeding_flows;
    const flow = isList(flows) ? flows.find((f) => f && f.kind === kind) : isObj(flows) ? flows[kind] : null;
    if (!flow || !isList(flow.stages)) return und(localize("events.und.active_profile_holds", "no active profile holds a flow for proceedings of kind {kind}", { kind: String(kind) }));
    const point = spanOfBound(at, this.zone());
    if (!point || isBad(point)) return refuse("BAD_DATE", point && point.bad ? point.bad : localize("events.index.a_status_is_read_as", "a status is read as of a date"));
    const events = this.#eventsOfEntity(proceeding, viewer);
    let reached = /** @type {{i: number, stage: FlowStage} | null} */ (null);
    /** @type {StageEvent[]} */
    let rests = [];
    /** @type {(StageEvent & {i: number})[]} */
    const open = [];
    flow.stages.forEach((st, i) => {
      const bearing = events.filter((ev) => (st.reached_by || []).includes(ev.kind));
      for (const ev of bearing) {
        const place = !ev.when ? "nowhere" : ev.when.end && point.end && ev.when.end <= point.end ? "by" : ev.when.start && point.end && ev.when.start >= point.end ? "after" : "open";
        if (place === "by" && (!reached || reached.i <= i)) { reached = { i, stage: st }; rests = [...rests.filter((x) => x.stage === st.stage), { event_id: ev.event_id, stage: st.stage, when: ev.when }]; }
        else if (place === "open" || place === "nowhere") open.push({ event_id: ev.event_id, stage: st.stage, when: ev.when, i });
      }
    });
    if (!reached && !open.length) return und(localize("events.und.held_event_bears", "no held event bears on this proceeding's flow on that date"));
    const later = open.filter((o) => !reached || o.i > reached.i);
    if (later.length) return und(localize("events.und.order_deciding_events", "the order of the deciding events against that date is undetermined at the precision held"), { events: later.map(({ i, ...x }) => x) });
    const got = reached;
    if (!got) throw new TypeError("Cannot read properties of null (reading 'stage')");
    return { ok: true, proceeding, at, kind, stage: got.stage.stage, label: got.stage.label,
             rests_on: rests.filter((x) => x.stage === got.stage.stage), citation: flow.citation ?? null };
  }

  /** R43: an act of discretion or a waiver, held as an event with its facet (`uses.mjs`). */
  /** @param {DiscretionArgs} [args] @returns {UseRecorded} */
  recordDiscretion(args = {}) { return recordDiscretion(this.#kernel(), args); }
  /** R44: an accreditation or certification assessment, with the standards it found unmet. */
  /** @param {AssessmentArgs} [args] @returns {UseRecorded} */
  recordAssessment(args = {}) { return recordAssessment(this.#kernel(), args); }
  /** R45: a use recorded wrongly, withdrawn and still readable. */
  /** @param {WithdrawArgs} [args] @returns {UseWithdrawn | UseRefusal | NoSuchEvent} */
  withdrawUse(args = {}) { return withdrawUse(this.#kernel(), args); }
  /** R46: the held uses a viewer may see, filtered, in R31's order: a population, never a census. */
  /** @param {UsesQuery} [args] @returns {UsesPage | UseRefusal} */
  usesOf(args = {}) { return usesOf(this.#kernel(), args); }

  /** R49: who recorded each row this module holds that cites an extent of a capture; an in-process read, no arm of R36. */
  /** @param {unknown} [args] `{captureSha, viewer, extent?, limit?}` @returns {RecordedAnswer | RecordedRefused | RecordedUnreadable | NoShaAnswer} */
  recordedBy(args = {}) { return recordedBy(this.#kernel(), args); }

  /* R45: an entity's label as the reader may read it, else its id. */
  /** @param {string} entityId @param {unknown} viewer @returns {string} */
  #entityLabel(entityId, viewer) {
    try {
      const e = this.#entsHeld.readEntity({ entityId, viewer });
      return e && e.entity && typeof e.entity.label === "string" && said(e.entity.label) ? e.entity.label : entityId;
    } catch { return entityId; }
  }

  /** R35: this owner's connections at a node (connection-grammar's contract). */
  /** @param {unknown} args connection-grammar's `NeighboursArgs` @returns {OwnerRead | ViewerMissing} */
  neighbours(args) { return neighboursOf(this.#kernel(), args); }

  /* R35 (T37-11): what the owner's read may keep between calls, or null when nothing may be kept: inside a transaction
     (record-core R66: `afterCommit` runs at once only outside one), since what it read may yet be rolled back, or when
     the store cannot say whether it changed. It is emptied whenever the connection has changed a row since it was
     filled (SQLite's `total_changes()`, any module's write), and when it grows past its bound. */
  /** @returns {Kept | null} */
  #keptNow() {
    let outside = false;
    try { this.#record.afterCommit(() => { outside = true; }); } catch { return null; }
    if (!outside) return null;
    /** @type {number} */
    let n;
    try { n = Number(/** @type {{n: number}} */ (this.#one(`SELECT total_changes() AS n`)).n); } catch { return null; }
    if (!Number.isFinite(n)) return null;
    const c = this.#kept;
    if (c.stamp !== n || c.answers.size + c.pending.size > KEPT_MAX) { c.stamp = n; c.zone = undefined; c.answers.clear(); c.sets.clear(); c.pending.clear(); }
    return c;
  }

  /** R22–R25: the machine's writes from a followed body's Legistar capture (`follow.mjs`). */
  /** @param {ImportArgs} [args] @returns {FollowedImport | TxRefusal | OneAnswer} */
  followedImport(args = {}) { return followedImport(this.#kernel(), args); }
  /** R38: a followed proceeding's register rows as filing and order events (`follow.mjs`). */
  /** @param {RegisterArgs} [args] @returns {FollowedRegister | TxRefusal | OneAnswer} */
  followedRegister(args = {}) { return followedRegister(this.#kernel(), args); }

  /* What the following and owner files reach, and nothing else. */
  /** @returns {Kernel} */
  #kernel() {
    return {
      rows: (q, ...a) => this.#rows(q, ...a), one: (q, ...a) => this.#one(q, ...a), now: () => this.#instant(),
      view: () => this.view(), zone: () => this.zone(), extraction: this.#extraction, entities: this.#ents,
      record: this.#record, heldCapture: (s, by) => this.#heldCapture(s, by), sees: (b, v) => this.#sees(b, v),
      tx: (fn) => this.#tx(fn), holdFact: (x) => this.#holdFact(x), insert: (t, r) => this.#insert(t, r),
      addAttestation: (e, r, by, serves) => this.#addAttestation(e, r, by, serves), sameAttestation: (e, r) => this.#sameAttestation(e, r),
      setWhen: (e) => this.#setWhen(e), resolve: (e) => this.#resolve(e), governing: (e) => this.#governing(e),
      governingMany: (ids) => this.#governingMany(ids), whensRead: (ids) => this.#whensRead(ids), kept: () => this.#keptNow(),
      whenRead: (e) => this.#whenRead(e), visibleAttestations: (e, v) => this.#visibleAttestations(e, v),
      resolutionGrade: (en, a) => this.#resolutionGrade(en, a), captureGrade: (s) => this.#captureGrade(s),
      voteMatch: (v) => this.#voteMatch(v, { fromSource: true }), tell: (c) => this.#tell(c), allocEvent: () => this.#record.allocId("EVT", this.#instant().slice(0, 4)),
      /* the uses (R43–R48) */
      checkCreate: (a) => this.#checkCreate(a), writeEvent: (c, f) => this.#writeEvent(c, f), extentRefusal: (s, e) => this.#extentRefusal(s, e),
      stamp, noSuchEvent, questionSeen: (q, v) => this.#questionSeen(q, v), entityLabel: (e, v) => this.#entityLabel(e, v),
      eventView: (id, v) => this.#eventView(id, v), range: (i, f, t) => this.#range(i, f, t), clamp,
      order: (items) => orderByWhen(items, (i) => i.event_id), facet: (id, v) => { const x = this.#eventView(id, v); return x ? x.use || null : null; },
      mint: ({ bundleId, captureSha, extent, by }) => {
        const c = this.#content;
        try { const r = c && typeof c.mint === "function" ? c.mint({ bundleId, captureSha, extent, mintedBy: stamp(by) || "class:daemon" }) : null; return r && r.ok ? r.content_id : null; }
        catch { return null; }
      },
      passageText: (id) => { const c = this.#content; try { return c && typeof c.passageText === "function" ? c.passageText(id) : null; } catch { return null; } },
    };
  }
}

/* A comma-separated list a url names, or null when it names none. */
/** @param {string | null} v @returns {string[] | null} */
const listParam = (v) => (v ? v.split(",") : null);

/* R36 (K1122): the route arms this module answers, spread into the plane's op map. `url` carries the control plane's
   stamps (`viewer`, `by`); `body` the act's arguments, whose `by` the control plane stamps. One append site per act. */
/**
 * @param {Events} ev
 * @param {URL} url the request's url, carrying the control plane's stamps
 * @param {Given | null} [body] the act's arguments; absent or null, none
 * @returns {EventsOps}
 */
export function eventsOps(ev, url, body) {
  /** @param {string} k */
  const q = (k) => url.searchParams.get(k);
  /* the author is the url's stamp alone: a body's own `by` is never read, and an act with no stamp has no author */
  /** @template A @param {(b: Given & {by: string | null}) => A} fn @returns {() => A} */
  const act = (fn) => () => fn({ ...(body || {}), by: q("by") ?? null });
  return {
    datedfact: act((b) => ev.recordDatedFact(b)),
    editacts: act((b) => ev.recordEditActs(b)),
    readoptin: act((b) => ev.setReadOptIn(b)),
    eventcreate: act((b) => ev.createEvent(b)),
    eventattest: act((b) => ev.attest(b)),
    eventgovern: act((b) => ev.chooseGoverning(b)),
    participantadd: act((b) => ev.addParticipant(b)),
    participantcorrect: act((b) => ev.correctParticipant(b)),
    eventmerge: act((b) => ev.mergeEvents(b)),
    eventsplit: act((b) => ev.splitEvent(b)),
    eventrelate: act((b) => ev.relate(b)),
    eventrelationwithdraw: act((b) => ev.withdrawRelation(b)),
    actalias: act((b) => ev.aliasAct(b)),
    eventimport: act((b) => ev.followedImport(b)),
    registerimport: act((b) => ev.followedRegister(b)),
    discretionrecord: act((b) => ev.recordDiscretion(b)),
    assessmentrecord: act((b) => ev.recordAssessment(b)),
    usewithdraw: act((b) => ev.withdrawUse(b)),
    event: () => ev.readEvent({ eventId: q("id"), viewer: q("viewer") }),
    eventforact: () => ev.eventForAct(q("act")),
    datedfacts: () => ev.datedFactsFor({ captureSha: q("sha256"), viewer: q("viewer") }),
    eventsfor: () => ev.eventsFor({ entity: q("entity"), kinds: q("kinds"), from: q("from"), to: q("to"), limit: q("limit"), viewer: q("viewer") }),
    timeline: () => ev.timeline({ set: q("set"), captures: q("captures") ?? (body && body.captures) ?? null, from: q("from"), to: q("to"), lanes: listParam(q("lanes")),
                                  limit: q("limit"), viewer: q("viewer"), audience: q("audience") ?? undefined }),
    sequence: () => ev.sequence({ a: q("a"), b: q("b"), viewer: q("viewer") }),
    whowassent: () => ev.whoWasSent({ eventId: q("id"), viewer: q("viewer") }),
    statementsof: () => ev.statementsOf({ entity: q("entity"), from: q("from"), to: q("to"), limit: q("limit"), viewer: q("viewer") }),
    usesof: () => ev.usesOf({ provision: q("standard") ? { standard: q("standard"), ...(q("portion") ? { portion: q("portion") } : {}) } : null,
                              decider: q("decider"), subject: q("subject"), kinds: q("kinds"), from: q("from"), to: q("to"),
                              after: q("after"), limit: q("limit"), viewer: q("viewer") }),
    proceedingstatus: () => ev.proceedingStatusAt({ proceeding: q("proceeding"), at: q("at"), viewer: q("viewer") }),
  };
}

/* R55 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/** R55: one declared op: who may send it, whether it writes, its weight, its words and the fields it reads. @typedef {{classes: string[], mutating: boolean, weight: string, description: string, fields: {accepts: string[], requires: string[]}}} DeclaredOp */
/** @type {Readonly<{recorddatedfact: DeclaredOp, createevent: DeclaredOp, addparticipant: DeclaredOp, relate: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  recorddatedfact: { classes: ["admin","member","probe"], mutating: true, weight: "observational", description: localize("events.declared.recorddatedfact", "dated-fact-directed: keyed by (capture, extent); holds a document's own stated date and moves no bundle"),
    fields: { accepts: ["captureSha","extent","kind","value","method","question"], requires: ["captureSha","extent","kind","value","method"] } },
  createevent: { classes: ["admin","member","probe"], mutating: true, weight: "undetermined", description: localize("events.declared.createevent", "event-directed: keyed by a new EVT- id; writes events' rows and moves no bundle"),
    fields: { accepts: ["kind","status","where","concerns","attestations","participants"], requires: ["kind","attestations"] } },
  addparticipant: { classes: ["admin","member","probe"], mutating: true, weight: "undetermined", description: localize("events.declared.addparticipant", "event-directed: keyed by (event, entity, role); writes events' rows and moves no bundle"),
    fields: { accepts: ["eventId","entityId","role","attestation","voteValue"], requires: ["eventId","entityId","role","attestation"] } },
  relate: { classes: ["admin","member","probe"], mutating: true, weight: "reversible", description: localize("events.declared.relate", "event-directed: keyed by the two events; writes a cited relation and moves no bundle"),
    fields: { accepts: ["from","to","kind","attestation"], requires: ["from","to","kind","attestation"] } },
});
