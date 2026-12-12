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

/** @import { Row, SqlValue, SqlHandle, RecordCore } from "../record-core/index.mjs" */
/** @typedef {import("./time.mjs").When} When */
/** @typedef {import("./time.mjs").DateValue} DateValue */
/** @typedef {import("./time.mjs").BadDate} BadDate */
/** @typedef {import("./reasons.mjs").Reason} Reason */
/* The jurisdiction view this module reads, as its owner `jurisdictions` states it (`combine`'s answer). */
/** @typedef {import("../../../jurisdictions/types.mjs").View} View */
/** The merged provenance and extraction instances this module reads (R12, R24; R30). */
/** @typedef {import("../provenance/index.mjs").ProvenanceService} Provenance */
/** @typedef {import("../extraction/index.mjs").Extraction} Extraction */
/** A lazily-resolved provider instance: the instance, a thunk that makes it on first use, or null. @template T @typedef {T | (() => T) | null} Lazy */

/* This module's own tables (R2: it decodes its own channel). Each `@type` of a `SELECT` row below is a use of this. */
/** @typedef {{ event_id: string, kind: string, status: string, where_text: string | null, by_actor: string | null, at: string, alias_of: string | null }} EventRow */
/** @typedef {{ dated_fact_id: string, capture_sha: string, bundle_id: string | null, extent: string, source_row: number | null, kind: string, value: string, precision: string, zone: string | null, method: string, grade: string | null, upper_bound: number, by_actor: string | null, at: string, question: string | null }} DatedFactRow */
/** @typedef {{ attestation_id: number, event_id: string, form: string, serves: string, dated_fact_id: string | null, capture_sha: string | null, extent: string | null, source_row: number | null, statement: string | null, value: string | null, precision: string | null, zone: string | null, bundle_id: string | null, grade: string | null, by_actor: string | null, at: string }} AttestationRow */
/** A governing attestation: a dated event attestation read where `value IS NOT NULL`, so its value and precision are set. @typedef {AttestationRow & { value: string, precision: string }} GoverningRow */
/** R10: an event's when as read — the held cache's when, or "undetermined" with why when it is stale (failing closed). @typedef {{ when: When | "undetermined" | null, why?: Reason, governing: unknown }} WhenRead */
/** A dated fact's row as `#holdFact` writes it: its extent `content`'s canonical form, which a checked extent always has. @typedef {{ dated_fact_id: string, capture_sha: string, extent: string | undefined, source_row: number | null, kind: string, value: string, precision: string, zone: string | null, method: string, grade: string | null, upper_bound: number, by_actor: string | null, at: string, question: string | null }} HeldFactRow */
/** @typedef {{ event_id: string, end_id: string, by_actor: string | null, at: string }} ConcernRow */
/** R6: an event `#checkCreate` found nothing to refuse in, as `#writeEvent` writes it. @typedef {{ ok: true, kind: string, status: string, where: unknown, ends: unknown[], rows: AttestationInput[], parts: { entityId: string, role: string, voteValue: string, attestation: number }[], by: unknown }} CheckedEvent */
/** R7: an attestation's row as `#attestationFrom` makes it from what an act was handed, before it is written. @typedef {{ form: string, dated_fact_id: unknown, capture_sha: unknown, extent: unknown, source_row: unknown, statement: unknown, value: unknown, precision: unknown, zone: unknown, bundle_id: unknown, grade: unknown, upper_bound?: unknown }} AttestationInput */
/** How an event is reached from what a list is read for: the roles held in it, each with the attestation it rests on, and whether it concerns it. @typedef {{ parts: [string, number][], concerns: boolean }} Reach */
/** @typedef {{ participant_id: number, event_id: string, entity_id: string, role: string, vote_value: string | null, attestation_id: number, by_actor: string | null, at: string, superseded_by: number | null, superseded_actor: string | null, superseded_at: string | null, superseded_why: string | null }} ParticipantRow */
/** @typedef {{ relation_id: number, from_event: string, to_event: string, kind: string, attestation_id: number, by_actor: string | null, at: string, withdrawn_actor: string | null, withdrawn_at: string | null, withdrawn_why: string | null }} RelationRow */
/** @typedef {{ event_id: string, start: string | null, end: string | null, precision: string | null, zone: string | null, value: string | null, attestation_id: number | null }} WhenCacheRow */
/** @typedef {{ choice_id: number, event_id: string, attestation_id: number, reason: string | null, by_actor: string | null, at: string }} ChoiceRow */
/** @typedef {{ change_id: number, event_id: string, kind: string, other: string | null, detail: string | null, reason: string | null, by_actor: string | null, at: string }} ChangeRow */
/** @typedef {{ source_key: string, target: string, target_id: string, facts: string, capture_sha: string, at: string }} EventSourceRow */
/** @typedef {{ event_id: string, kind: string, provision_standard: string | null, provision_portion: string | null, reason_stated: number | null, reason: string | null, outcome: string | null, outcome_cite: string | null, scope: string | null, conditions: string | null, expiry: string | null, question: string | null, by_actor: string | null, at: string, withdrawn: number, withdrawn_actor: string | null, withdrawn_at: string | null, withdrawn_why: string | null }} UseRow */
/** @typedef {{ unmet_id: number, event_id: string, provision_standard: string, provision_portion: string | null, cite: string }} UnmetRow */
/** @typedef {{ seq: number, classes: string, by_actor: string, at: string }} ReadOptInRow */
/** @typedef {{ alias: string, event_id: string, by_actor: string | null, at: string }} AliasRow */
/** A registered listener or event source (R15, R16, R30): the module that registered it and its callback. */
/** @typedef {{ module: string, fn: (...args: unknown[]) => unknown, seq: number }} Listener */
/** The shared surface of the instance kernel (`#kernel`) that the helper files (`uses.mjs`, `follow.mjs`) read. The
 *  members that read another module's instance or data hand it back as `unknown` (R2: the owner of the data is its
 *  reader). `#kernel`'s own (richer) return is assignable to this where a helper is called.
 *  @typedef {{
 *    rows: (q: string, ...a: unknown[]) => Row[],
 *    one: (q: string, ...a: unknown[]) => Row | null,
 *    now: () => string,
 *    view: () => Record<string, unknown>,
 *    zone: () => string | null,
 *    extraction: Extraction | null,
 *    entities: { has: (id: unknown) => any, entityByIdentifier: (arg: { scheme: unknown, id: string }) => any } | null,
 *    heldCapture: (captureSha: unknown, by: unknown) => { sha: string, bundleId: string | null } | null,
 *    sees: (bundleId: unknown, viewer: unknown) => boolean,
 *    tx: (fn: () => unknown) => Record<string, unknown>,
 *    holdFact: (args: { sha: string, bundleId: string | null, extent: unknown, kind: string, date: unknown, method: string, by: unknown, sourceRow?: number | null, upperBound?: boolean }) => { dated_fact: Record<string, unknown> } & Record<string, unknown>,
 *    insert: (table: string, row: Record<string, unknown>) => number,
 *    addAttestation: (eventId: string, row: Record<string, unknown>, by: unknown, serves?: string) => number,
 *    sameAttestation: (eventId: string, row: Record<string, unknown>) => number | null,
 *    setWhen: (eventId: string) => { moved: boolean, after: unknown },
 *    resolve: (eventId: unknown) => string | null,
 *    captureGrade: (sha: string) => string | null,
 *    voteMatch: (voteValue: unknown) => Record<string, unknown>,
 *    allocEvent: () => Record<string, unknown>,
 *    checkCreate: (args: Record<string, unknown>) => { ok: unknown } & Record<string, unknown>,
 *    writeEvent: (c: unknown, facet?: ((eventId: string, attIds: number[]) => void) | null) => Record<string, unknown>,
 *    extentRefusal: (sha: string, extent: unknown) => Record<string, unknown> | null,
 *    stamp: (by: unknown) => string | null,
 *    noSuchEvent: (eventId: unknown, extra?: Record<string, unknown> | null) => Record<string, unknown>,
 *    questionSeen: (id: unknown, viewer: unknown) => boolean,
 *    entityLabel: (entityId: unknown, viewer: unknown) => unknown,
 *    eventView: (id: string, viewer: unknown) => ({ event_id: string } & Record<string, unknown>) | null,
 *    range: (items: readonly unknown[], from: unknown, to: unknown) => { bad: string } | { items: unknown[] },
 *    clamp: (limit: unknown) => number,
 *    order: (items: readonly { when: When | null, event_id: string }[]) => { placed: Record<string, unknown>[], nowhere: Record<string, unknown>[] },
 *    mint: (args: { bundleId: string | null, captureSha: string, extent: unknown, by: unknown }) => string | null,
 *    passageText: (id: unknown) => unknown,
 *  }} Kernel */

/* ---- what this module's acts and reads hand back (S4): the kinds its users read ---- */
/** @import { JsonValue } from "../record-grammar/bundle.mjs" */
/** @import { NoShaRefusal } from "../extraction/checks.mjs" */
/** @import { NoEntityRefusal, NoSuchEntityRefusal } from "../entities/index.mjs" */
/** R45: a use's facet as read, and its parts (`uses.mjs`). @typedef {import("./uses.mjs").UseFacet} UseFacet */
/** @typedef {import("./uses.mjs").CitedPassage} CitedPassage */
/** @typedef {import("./uses.mjs").HeldProvision} HeldProvision */
/** @typedef {import("./uses.mjs").UnmetItem} UnmetItem */
/** @typedef {import("./uses.mjs").UseOutcome} UseOutcome */
/** @typedef {import("./uses.mjs").UseWithdrawal} UseWithdrawal */
/** A refusal (Terms): `ok` false, its `reason` and `detail`; one with a catalogue row also carries `code`, `check` and
 *  `translation`. Some carry what they judged: the closed list a value was not on (`kinds`, `statuses`, `outcomes`,
 *  `audiences`), a bound, the listener that failed (`module`), the event or attestation named.
 *  @typedef {{ ok: false, reason: string, detail: string, code?: string, check?: string | null, translation?: string, kinds?: string[], statuses?: string[], outcomes?: string[], audiences?: string[], values?: string[], bound?: number, module?: string, kind?: string, event_id?: string | null, attestation_id?: number }} Refusal */
/** K1569: no event with the id asked is held (`noSuchEvent`); `event_id` is the id as asked when it was a string.
 *  @typedef {{ ok: false, reason: "NO_SUCH_EVENT", code: "NO_SUCH_EVENT", check: string | null, translation: string, event_id: string | null, detail: string }} NoSuchEventRefusal */
/** K1568: no dated fact with the id asked is held where the asker can see it (`noSuchDatedFact`).
 *  @typedef {{ ok: false, reason: "NO_SUCH_DATED_FACT", code: "NO_SUCH_DATED_FACT", check: string | null, translation: string, dated_fact_id: string | null, detail: string }} NoSuchDatedFactRefusal */
/** R1, R27, R48, R53: a dated fact as read. `extent` is the capture extent it cites, in `content`'s canonical form read
 *  back; `question` is absent where the viewer may not see the inquiry it names (R48), null where none was given.
 *  @typedef {{ dated_fact_id: string, capture_sha: string, extent: JsonValue, source_row: number | null, kind: string, value: string, precision: string, zone: string | null, method: string, grade: string | null, upper_bound?: true, label?: string, by: string | null, at: string, question?: string | null }} DatedFact */
/** R1: a dated fact held, or already held (`already`, nothing written). @typedef {{ ok: true, already?: true, dated_fact: DatedFact }} HeldFact */
/** R1: `recordDatedFact`'s answer: the dated fact held, or a refusal. @typedef {HeldFact | NoShaRefusal | Refusal} RecordDatedFactAnswer */
/** R27: a capture's dated facts in extent order. `capture_sha` is the digest as asked.
 *  @typedef {{ ok: true, capture_sha: string, count: number, dated_facts: DatedFact[] } | NoShaRefusal} DatedFactsAnswer */
/** A date an attestation states. @typedef {{ value: string, precision: string | null, zone: string | null }} AttestedDate */
/** R7, R26: one attestation as read; `by` is null where the viewer may not see its capture.
 *  @typedef {{ attestation_id: number, form: string, dated_fact_id: string | null, capture_sha: string | null, extent: JsonValue, source_row: number | null, statement?: string | null, testimony?: true, date: AttestedDate | null, grade: string | null, by: string | null, at: string }} AttestationView */
/** R12: a participant's two grades, never one combined. @typedef {{ attestation: string | null, resolution: string | null }} ParticipantGrades */
/** R13: a corrected participant row, kept. @typedef {{ by_row: number, by: string | null, at: string | null, reason: string | null }} Superseded */
/** R11–R13, R26: one participant as read. A `voted` participant carries its vote value, whether it was checked against
 *  the active profiles, and, when not, why.
 *  @typedef {{ participant_id: number, entity_id: string, role: string, vote_value?: string | null, vote_value_checked?: boolean, vote_value_why?: Reason, attestation_id: number, grades: ParticipantGrades, by: string | null, at: string, superseded: Superseded | null }} ParticipantView */
/** R20: who withdrew a relation, when and why. @typedef {{ by: string | null, at: string | null, reason: string | null }} Withdrawal */
/** R17: a relation's two grades, the assertion's and its two ends'. @typedef {{ assertion: string | null, ends: (string | null)[] }} RelationGrades */
/** R17, R18, R20: one relation as read; a stated cause carries the source's words (`says`) and is never the record's.
 *  @typedef {{ relation_id: number, from: string, to: string, kind: string, attestation: AttestationView | null, grade: RelationGrades, says?: string, asserted_by_record?: false, by: string | null, at: string, withdrawn: Withdrawal | null }} RelationView */
/** R26: a relation of an event, out from it or in to it. @typedef {RelationView & { direction: "out" | "in" }} EventRelation */
/** R14: a merge or split the event took part in. @typedef {{ kind: string, other: string | null, detail: JsonValue, reason: string | null, by: string | null, at: string }} EventChange */
/** R8: a choice of the governing attestation. @typedef {{ attestation_id: number, reason: string | null, by: string | null, at: string }} EventChoice */
/** R9, R10: an event's `when` as read: the held when, `"undetermined"` when its cache is stale (with `why`), or null,
 *  placed nowhere. @typedef {When | "undetermined" | null} EventWhen */
/** R26, R45: one event as read. `governing` is the governing attestation's id where the event is placed.
 *  @typedef {{ event_id: string, kind: string, status: string, where: string | null, when: EventWhen, why?: Reason, governing: number | null, concerns: string[], within: string[], attestations: AttestationView[], participants: ParticipantView[], relations: EventRelation[], choices: EventChoice[], merges_and_splits: EventChange[], by: string | null, at: string, use?: UseFacet }} EventView */
/** R26: `readEvent`'s answer: the event (`alias_of` and `asked` where an alias was asked), `found: false` for an id no
 *  event in sight holds, or `NO_EVENT` for an empty id.
 *  @typedef {{ ok: true, found: false, event_id: string } | FoundEvent | Refusal} ReadEventAnswer */
/** R26: an event `readEvent` found, `alias_of` and `asked` where an alias was asked. @typedef {{ ok: true, found: true, alias_of?: string, asked?: string, event: EventView }} FoundEvent */
/** R29, R31: where a placed item stands in its list's order: settled, or undetermined against the items named, within
 *  its band. @typedef {{ undetermined: false } | { undetermined: true, with: string[], band: { start: string | null, end: string | null } }} ItemOrder */
/** R27, R33, R45: one event of a list: its when (null where placed nowhere or stale, with `why` when stale), the roles
 *  the entity holds in it, whether it concerns the entity, and a use's facet.
 *  @typedef {{ event_id: string, kind: string, status: string, when: When | null, why?: Reason, roles: string[], concerns: boolean, use?: UseFacet, order?: ItemOrder }} EventItem */
/** R27: `eventsFor`'s answer. `events` are the placed items, `placed_nowhere` the rest, each bounded by `limit`.
 *  @typedef {{ ok: true, entity: string, count: number, events: EventItem[], placed_nowhere: EventItem[], limit: number, truncated: boolean } | NoEntityRefusal | Refusal} EventsForAnswer */
/** R33: `statementsOf`'s answer, as `eventsFor`'s.
 *  @typedef {{ ok: true, entity: string, count: number, statements: EventItem[], placed_nowhere: EventItem[], limit: number, truncated: boolean } | NoEntityRefusal | Refusal} StatementsAnswer */
/** R6: `createEvent`'s answer: the event's id and its attestations' ids, in the order given.
 *  @typedef {{ ok: true, event_id: string, attestation_ids: number[] } | Refusal} CreateEventAnswer */
/** R57: a relation between a timeline item and another event. @typedef {{ kind: string, other: string, withdrawn: boolean }} ItemRelation */
/** R28, R50, R57: one item of the world's lane: the event as a list item, the ids of the set it was found for (`of`),
 *  what the timeline screen draws, and the governing attestation's grade (null with `grade_why` where placed nowhere).
 *  @typedef {EventItem & { of: string[], participants: ParticipantView[], relations: ItemRelation[], participants_total: number, participants_truncated: boolean, grade: string | null, grade_why?: Reason }} WorldItem */
/** R50, R57: what the timeline screen draws for one world item. @typedef {{ participants: ParticipantView[], relations: ItemRelation[], participants_total: number, participants_truncated: boolean, grade: string | null, grade_why?: Reason }} Drawn */
/** R28, R29: the world's lane, placed items apart from those placed nowhere.
 *  @typedef {{ label: string, items: WorldItem[], placed_nowhere: WorldItem[], limit: number, truncated: boolean }} WorldLane */
/** R29, R30: one item of a source's lane as the timeline answers it: `at`, `label`, `ref` and `kind` are the source's
 *  own values exactly as it answered them (each source owns what it answers, R30), `public` its own mark, carried as it
 *  gave it; `placed_nowhere` where its `at` places it nowhere.
 *  @typedef {{ at: unknown, label: unknown, ref: unknown, kind: unknown, public?: true, order?: ItemOrder, placed_nowhere?: true }} SourceLaneItem */
/** R30: one source's lane, or the error it threw. @typedef {{ source: string, items: SourceLaneItem[], truncated: boolean } | { source: string, error: string }} SourceLane */
/** R28, R30: the "what we did" lanes. @typedef {{ label: string, sources: SourceLane[] }} OursLane */
/** R53: the dated facts of the captures asked, each with its stated date as a when (null where it cannot be placed).
 *  @typedef {DatedFact & { when: When | null, order?: ItemOrder }} DatedItem */
/** R53: the dated list. @typedef {{ items: DatedItem[], placed_nowhere: DatedItem[], limit: number, truncated: boolean }} DatedLane */
/** R28–R30, R53: what `timeline` is asked. `set` (entity or event ids) and `captures` (capture sha256s) are lists or
 *  comma-separated text; `lanes` lists `world`, `ours` or `dated`; `audience` is `"public"` or absent, any other value
 *  refused. Each is read as the code checks it, anything else being none.
 *  @typedef {{ set?: unknown, captures?: unknown, from?: unknown, to?: unknown, lanes?: unknown, limit?: unknown, viewer?: unknown, audience?: unknown }} TimelineQuery */
/** R28–R30, R53: `timeline`'s answer: the set and captures read, and each lane asked.
 *  @typedef {{ ok: true, set: string[], captures?: string[], world?: WorldLane, ours?: OursLane, dated?: DatedLane } | Refusal} TimelineAnswer */
/** R31, R51: a cited order beside a dated answer, agreeing with it or not.
 *  @typedef {{ relation_id: number, from: string, to: string, grade: RelationGrades, agrees: boolean }} CitedBeside */
/** R31, R51, R54: `sequence`'s answer: `before`, `after` or `undetermined` with why (a key with its fills, or a reason
 *  `civil-time` answers, passed on as it answers it). `basis` is `"dates"` or `"cited"`;
 *  a cited answer names its relation and grades; disagreeing cited orders name every relation.
 *  @typedef {{ ok: true, a: string, b: string, answer: "before" | "after" | "undetermined", basis?: "dates" | "cited", why?: Reason | string, cited?: CitedBeside[], relation_id?: number, relation_ids?: number[], grade?: RelationGrades, dates_why?: Reason | string, says?: string } | NoSuchEventRefusal} SequenceAnswer */

/** @import { RecordContext } from "../record-core/index.mjs" */
/** @import { ProvenanceHost } from "../provenance/index.mjs" */
/** @import { ContentHost, Content } from "../content/index.mjs" */
/** @import { Entities, EntitiesStorage, ResolutionView, ResolutionsAnswer } from "../entities/index.mjs" */
/** @import { ExtractionStorage } from "../extraction/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { ReadHooks } from "../reading-pipeline/hooks.mjs" */
/** K61: the host `eventsOf` takes, a Durable Object's state; its `storage` keys this module's instance and each
 *  provider's it reaches. @typedef {RecordContext & ProvenanceHost & ContentHost & { readonly storage: EntitiesStorage & ExtractionStorage & { readonly sql: SqlHandle } }} EventsHost */
/** K61: what `eventsOf` is handed on its first call for a storage: each provider's instance (or a thunk making it on
 *  first use), a clock, the jurisdiction view (or a function answering it), and reading-pipeline's registry (one with no
 *  `onRead` registers nothing).
 *  @typedef {{ record?: RecordCore, membership?: Membership, provenance?: Lazy<Provenance>, extraction?: Lazy<Extraction>, content?: Lazy<Content>, entities?: Lazy<Entities>, now?: (() => string) | null, view?: unknown, readHooks?: ReadHooks | { onRead?: undefined } }} EventsOptions */

export { EVENTS_SCHEMA, EVENT_CHECKS, USE_KINDS, OUTCOMES };

/* K1569 (R6, R11, R14, R17, R21): THE ONE ANSWER TO ONE CONDITION, no event with the id asked is held (an alias resolves
   to its kept event first). Every act of any module answering it answers through here (duties among them). `extra` adds
   a caller's own fields (such as `end`) and never replaces these. Writes nothing and never throws. */
const NO_SUCH_EVENT_DETAIL = localize("events.index.no_event_with_that_id", "no event with that id is held; an event is created with op=eventcreate before anything can name it");
const NO_SUCH_DATED_FACT_DETAIL = localize("events.index.no_dated_fact_with_that", "no dated fact with that id is held where the asker can see it; a document's date is held with op=datedfact");
/** A caller's own extra fields, minus the ones this answer fixes; `{}` when none or unreadable.
 * @param {unknown} extra @param {Set<string>} fixed @returns {Record<string, unknown>} */
const own = (extra, fixed) => {
  try {
    return isObj(extra)
      ? Object.fromEntries(Object.entries(extra).filter(([k]) => !fixed.has(k))) : {};
  } catch { return {}; }
};
const FIXED_EVENT = new Set(["ok", "reason", "code", "check", "translation", "event_id", "detail"]);
/** @param {unknown} eventId the id as asked @param {unknown} [extra] the caller's own fields, set beside the refusal's; any of the refusal's own is left out
 *  @returns {NoSuchEventRefusal} */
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
/** @param {unknown} datedFactId the id as asked @param {unknown} [extra] the caller's own fields, set beside the refusal's; any of the refusal's own is left out
 *  @returns {NoSuchDatedFactRefusal} */
export function noSuchDatedFact(datedFactId, extra = null) {
  /* DEC-49 REGION is-dated-fact-held */
  const row = EVENT_CHECKS.NO_SUCH_DATED_FACT;
  return { ok: false, reason: "NO_SUCH_DATED_FACT", code: "NO_SUCH_DATED_FACT", check: row.check, translation: row.translation,
           dated_fact_id: typeof datedFactId === "string" ? datedFactId : null, ...own(extra, FIXED_FACT), detail: NO_SUCH_DATED_FACT_DETAIL };
  /* END DEC-49 REGION is-dated-fact-held */
}

/* ---- the closed vocabularies (Provides, Terms) ---- */
export const DATED_KINDS = Object.freeze(["meeting", "adopted", "effective", "signed", "entered", "issued", "published",
  "received", "hearing", "period_covered", "edited"]);
export const EVENT_KINDS = Object.freeze(["meeting", "vote", "adoption", "enactment", "signing", "award", "payment",
  "transfer", "filing", "order", "hearing", "issuance", "publication", "statement", "communication", "appointment",
  "departure", "inspection", "other", "discretion", "waiver", "assessment"]);
/* schema.org's EventStatusType: a cancelled meeting is one event with status EventCancelled, never a missing one. */
export const STATUSES = Object.freeze(["EventScheduled", "EventCancelled", "EventPostponed", "EventRescheduled",
  "EventMovedOnline"]);
/* K1465. There is no payer or payee role: a payer or payee lives on the money fact. */
export const ROLES = Object.freeze(["actor", "organizer", "mover", "seconder", "voted", "present", "speaker", "sender",
  "recipient", "copied", "signatory", "decider", "author", "implementer", "party", "subject"]);
/* T48 (R51): `precedes` records which came first when no date settles it, cited and read by `sequence`. */
export const RELATION_KINDS = Object.freeze(["authorises", "answers", "amends", "reverses", "stated_cause", "within", "precedes"]);

/* R27, R29: the read bound, as entities' name lookup and the query language's. */
export const LIMIT_DEFAULT = 100;
export const LIMIT_MAX = 500;
export const REASON_MAX = 2000;
/* R50 (T48): at most this many participants are answered on one timeline item, with their total. */
export const ITEM_PARTICIPANTS_MAX = 50;
/* R53 (T50): at most this many captures' dated facts are read by one timeline. */
export const CAPTURES_MAX = 200;
/* R35 (T37-11): at most this many owner answers and waiting batch entries are kept between reads (a hub's votes, their pages and the batches waiting, with room). */
const KEPT_MAX = 20000;
/** @param {unknown} limit @returns {number} */
const clamp = (limit) => Math.max(1, Math.min(Math.trunc(Number(limit)) || LIMIT_DEFAULT, LIMIT_MAX));

/* R47 (record-grammar): `idPattern` answers `null` for a prefix its table does not hold; ACT and EVT are held, so a null
   here would be record-grammar's own error. Read at load as a present pattern, never reached null. */
/** @param {string} prefix @returns {RegExp} */
const idRe = (prefix) => { const re = idPattern(prefix); if (!re) throw new Error(`events: record-grammar holds no ${prefix} id pattern`); return re; };
const ACT_RE = idRe("ACT");
const EVT_RE = idRe("EVT");
/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is string} */
const said = (v) => typeof v === "string" && v.trim() !== "";
/** @param {string} reason @param {string} detail @param {Record<string, unknown>} [extra] @returns {Refusal} */
const refuse = (reason, detail, extra = {}) => ({ ok: false, reason, detail, ...extra });
/** @param {unknown} by @returns {string | null} */
const stamp = (by) => (by == null ? null : String(by).slice(0, 200));
/** A stored JSON column decoded (R2: own channel), or null when it is not JSON. @param {unknown} s @returns {unknown} */
const json = (s) => { try { return JSON.parse(String(s)); } catch { return null; } };

class ListenerFailure extends Error {
  constructor(module, cause) { super(`${module}: ${String(cause && cause.message || cause).slice(0, 200)}`); this.module = module; }
}

/* R39, R78 (record-core): the one-home checks, asked by the store gate before every write to these tables. */
const AMOUNT_KEYS = /^(amount|amounts|total|sum|value_amount|currency)$/i;
const ID_FIELDS = ["event_id", "entity_id", "end_id", "from_event", "to_event", "alias_of", "dated_fact_id"];
/** R39, R78: the one-home refusal a row breaks, or null. @param {unknown} row @returns {{ code: string, detail: string } | null} */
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
const GATED = ["events", "event_attestations", "event_participants", "event_concerns", "event_relations", "event_uses", "event_unmet"];
/* The columns the when_cache holds, compared field by field between a held row and a rebuilt one. */
const WHEN_KEYS = /** @type {const} */ (["start", "end", "precision", "zone", "value", "attestation_id"]);

/* ---- the instance (K61) ---- */

/** @type {WeakMap<object, Events>} */
const instances = new WeakMap();
/** @type {Set<Events>} R35 (K1563 (1)): every instance this isolate made, for the owner's host-less read */
const made = new Set();
let ownerRegistered = false;

/* R35 (K1563 (1)): the registry's read: the instance of the `host` it passes through, else the isolate's one instance,
   else a refusal, never a guess between two stores. */
function ownerRead(a) {
  const host = a && a.host;
  if (host) {
    const e = instances.get(host.storage ? host.storage : host);
    return e ? e.neighbours(a) : { refused: "OWNER_HOST_UNKNOWN", why: "no events instance is wired for that host" };
  }
  if (made.size === 1) return [...made][0].neighbours(a);
  return { refused: "OWNER_HOST_AMBIGUOUS", why: `this isolate holds ${made.size} events instances and the read names no host` };
}

/** K61: the one Events for this object's storage. `opts` is read on the first call only: `record`, `membership`,
 *  `provenance`, `extraction`, `content`, `entities` (each its module's instance for `ctx`, reached on first use), `now`
 *  (a clock), `view` (the jurisdiction view, or a function answering it; otherwise `jurisdictions.combine` of the
 *  instance's active profiles, record-core R26) and `readHooks` (reading-pipeline's registry for this storage).
 *  @param {EventsHost} ctx a Durable Object's state, whose `storage` keys the one instance
 *  @param {EventsOptions} [opts] read on the first call for that storage only
 *  @returns {Events} the same instance for every caller over one storage */
export function eventsOf(ctx, opts = {}) {
  const storage = ctx.storage;
  let e = instances.get(storage);
  if (!e) {
    const record = opts.record ?? recordOf(ctx);
    /** @template T @param {T | (() => T) | null | undefined} v @param {() => T} f @returns {T | (() => T)} */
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
  /** @type {SqlHandle} */ #sql;
  /** @type {RecordCore} */ #record;
  #membership;
  /** @type {() => string} */ #now;
  /* the view option is the jurisdiction view (a civil-time wait: its interface surfaces only part), read as unknown */
  #viewOpt;
  /** @type {{ provenance: Lazy<Provenance>, extraction: Lazy<Extraction>, content: any, entities: any }} */
  #deps;
  /** @type {Listener[]} */ #onWhen = [];
  /** @type {Listener[]} */ #onChanged = [];
  /** @type {Listener[]} */ #sources = [];
  #started = false; #migrated = false; #actAt = null;
  #kept = { stamp: null, zone: undefined, answers: new Map(), sets: new Map(), pending: new Map() };

  /** @param {{ sql: SqlHandle }} storage
   *  @param {{ record?: any, membership?: any, provenance?: Lazy<Provenance>, extraction?: Lazy<Extraction>, content?: any,
   *            entities?: any, now?: any, view?: any }} [opts] */
  constructor(storage, { record, membership = null, provenance = null, extraction = null, content = null,
                         entities = null, now = null, view = null } = {}) {
    this.#sql = storage.sql;
    this.#record = record;
    this.#membership = membership;
    this.#deps = { provenance, extraction, content, entities };
    this.#now = typeof now === "function" ? now : () => new Date().toISOString();
    this.#viewOpt = view;
  }

  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /* R16: the one instant of the act running (every row it writes and every telling of it carry it), else the clock's. */
  /** @returns {string} */
  #instant() { return this.#actAt ?? this.#now(); }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? r[0] : null; }
  /** @returns {Provenance | null} */
  get #prov() { const d = this.#deps.provenance; return typeof d === "function" ? (this.#deps.provenance = d()) : d; }
  get #ents() { const d = this.#deps.entities; return typeof d === "function" ? (this.#deps.entities = d()) : d; }
  get #content() { const d = this.#deps.content; return typeof d === "function" ? (this.#deps.content = d()) : d; }
  /** @returns {Extraction | null} */
  get #extraction() { const d = this.#deps.extraction; return typeof d === "function" ? (this.#deps.extraction = d()) : d; }

  /* ---- boot ---- */

  /** This module's tables at every boot, idempotent, and (R40) their declarations once. */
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
  declareTables() {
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

  view() {
    if (this.#viewOpt) return typeof this.#viewOpt === "function" ? this.#viewOpt() : this.#viewOpt;
    const ids = typeof this.#record.getSetting === "function" ? this.#record.getSetting("jurisdiction_profiles") : null;
    const c = combine(Array.isArray(ids) ? ids : []);
    return c && c.ok ? c.view : {};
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
  /** @param {SqlValue} bundleId a bundle id as a stored column holds it (R2) @param {unknown} viewer @returns {boolean} */
  #sees(bundleId, viewer) {
    const g = viewerPredicate(viewer);
    if (g.scope === "DENY") return false;
    if (g.scope === "member" || bundleId == null) return true;
    return !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id = ? AND (${g.sql})`, bundleId, ...g.args);
  }
  /** @param {unknown} viewer @returns {(bundleId: SqlValue) => boolean} */
  #seer(viewer) {
    /** @type {Map<SqlValue, boolean>} */
    const memo = new Map();
    return (bundleId) => {
      const k = bundleId ?? "\u0000";
      const held = memo.get(k);
      if (held !== undefined) return held;
      const seen = this.#sees(bundleId, viewer);
      memo.set(k, seen);
      return seen;
    };
  }

  /* The capture's home bundle when the record holds it and `by` may see it, else null (R1: answered alike). */
  /** @param {unknown} captureSha @param {unknown} by @returns {{ sha: string, bundleId: string | null } | null} */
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

  /** R1, R2: a document's own date, cited at its extent.
   *  @param {{ captureSha?: unknown, extent?: unknown, kind?: unknown, value?: unknown, method?: unknown, question?: unknown, by?: unknown }} [args]
   *  @returns {RecordDatedFactAnswer} */
  recordDatedFact({ captureSha, extent, kind, value, method, question = null, by = null } = {}) {
    if (!said(captureSha)) return noSha(localize("events.index.a_dated_fact_is_a", "a dated fact is a captured document's own statement, named by its capture sha256"));
    const held = this.#heldCapture(captureSha, by);
    if (!held) return refuse("CAPTURE_NOT_HELD", localize("events.index.the_record_holds_no_such", "the record holds no such capture you can see"));
    if (!isObj(extent)) return refuse("NO_EXTENT", localize("events.index.a_dated_fact_names_the", "a dated fact names the extent of the capture that states it"));
    const bad = this.#extentRefusal(held.sha, extent);
    if (bad) return bad;
    if (!(typeof kind === "string" && DATED_KINDS.includes(kind))) return refuse("UNKNOWN_DATED_KIND", localize("events.index.a_dated_fact_is_one", "a dated fact is one of {DATED_KINDS}", { DATED_KINDS: String(DATED_KINDS.join(", ")) }), { kinds: [...DATED_KINDS] });
    const d = readDate(value, this.zone());
    if ("bad" in d) return refuse("BAD_DATE", d.bad);
    if (!said(method)) return refuse("NO_METHOD", localize("events.index.a_dated_fact_says_how", "a dated fact says how its date was read (a member's reading, a reader, OCR, office metadata)"));
    if (question !== null && question !== undefined && !(said(question) && this.#questionSeen(question.trim(), by)))
      return refuse("QUESTION_NOT_HELD", localize("events.index.no_question_with_that_id", "no question with that id is held where you can see it; a question is an inquiry the record holds"));
    return this.#record.transact(() => this.#holdFact({ sha: held.sha, bundleId: held.bundleId, extent, kind, date: d,
      method: method.trim().slice(0, 400), by, question: said(question) ? question.trim() : null }));
  }

  /* R1, R2: the extent within the capture, by content's own check over the capture's context. */
  /** @param {string} sha @param {unknown} extent */
  #extentRefusal(sha, extent) {
    let bad;
    try {
      const c = this.#content;
      bad = checkContentExtent(extent, c && typeof c.contentContextFor === "function" ? c.contentContextFor(sha) : {});
    } catch (e) { bad = { code: "CONTENT_EXTENT_UNREADABLE", detail: String(e && e.message || e) }; }
    return bad ? refuse("EXTENT_NOT_IN_CAPTURE", localize("events.index.the_extent_names_no_part", "the extent names no part of that capture"), { extent_refusal: bad }) : null;
  }

  /* R1, R2: one dated fact, inside the caller's transaction; its grade is the capture's own, never above it. */
  /** @param {{ sha: string, bundleId: string | null, extent: unknown, kind: string, date: DateValue, method: string, by: unknown, sourceRow?: number | null, upperBound?: boolean, question?: string | null }} args
   *  @returns {HeldFact} */
  #holdFact({ sha, bundleId, extent, kind, date, method, by, sourceRow = null, upperBound = false, question = null }) {
    const ext = canonicalExtent(extent);
    const id = sha256HexSync(canonicalJson([sha, ext, sourceRow, kind, date.value, date.precision, date.zone])).slice(0, 32);
    const prior = /** @type {DatedFactRow | null} (R2: own dated_facts table) */ (this.#one(`SELECT * FROM dated_facts WHERE dated_fact_id=?`, id));
    if (prior) return { ok: true, already: true, dated_fact: this.#factView(prior, by) };
    const row = { dated_fact_id: id, capture_sha: sha, bundle_id: bundleId, extent: ext, source_row: sourceRow, kind,
                  value: date.value, precision: date.precision, zone: date.zone, method, grade: this.#captureGrade(sha),
                  upper_bound: upperBound ? 1 : 0, by_actor: stamp(by), at: this.#instant(), question };
    this.#insert("dated_facts", row);
    return { ok: true, dated_fact: this.#factView(row, by) };
  }

  #insert(table, row) {
    const gate = GATED.includes(table) ? this.#record.storeGate("events", table, row, "insert") : null;
    if (gate) throw Object.assign(new Error("gate"), { refusal: gate });
    const cols = Object.keys(row);
    this.#sql.exec(`INSERT INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`, ...cols.map((c) => row[c]));
    return Number(this.#one(`SELECT last_insert_rowid() AS id`)?.id);
  }

  /* R48: the question beside the row, to a viewer who may see that inquiry; withheld as absent from any other. */
  /** @param {DatedFactRow | HeldFactRow} r @param {unknown} [viewer] @returns {DatedFact} */
  #factView(r, viewer = null) {
    const q = r.question == null ? { question: null } : this.#questionSeen(r.question, viewer) ? { question: r.question } : {};
    return { dated_fact_id: r.dated_fact_id, capture_sha: r.capture_sha, extent: /** @type {JsonValue} (R2: own column, content's canonical form) */ (json(r.extent)), source_row: r.source_row ?? null,
             kind: r.kind, value: r.value, precision: r.precision, zone: r.zone, method: r.method, grade: r.grade,
             ...(r.upper_bound ? { upper_bound: true, label: word("events.label.text") } : {}), by: r.by_actor, at: r.at, ...q };
  }
  /* R1, R48: whether `viewer` may see the inquiry bundle a question names (record-core R37's object_type). */
  /** @param {unknown} id @param {unknown} [viewer] @returns {boolean} */
  #questionSeen(id, viewer) {
    const b = said(id) ? this.#one(`SELECT bundle_id FROM bundles WHERE bundle_id=? AND object_type='inquiry'`, id) : null;
    return !!b && viewer != null && this.#sees(b.bundle_id, viewer);
  }

  /** R4 (K1505 (9)): the capture classes whose readings' stated dates are held after read, an administrator's act.
   *  @param {{ captureClasses?: unknown, by?: unknown }} [args] */
  setReadOptIn({ captureClasses, by = null } = {}) {
    const m = this.#membership;
    const member = typeof by === "string" ? by.replace(/^member:/, "") : null;
    const admin = !!member && !!m && typeof m.isAdministrator === "function" && m.isAdministrator(member);
    if (!admin || isMachineIdentity(by)) return notAnAdmin(by, localize("events.index.choosing_which_readings_dates_are", "choosing which readings' dates are held"));
    if (!Array.isArray(captureClasses) || !captureClasses.every(said))
      return refuse("NO_CLASSES", localize("events.index.the_opt_in_set_is", "the opt-in set is a list of capture classes (content-type keys), empty for none"));
    const classes = [...new Set(captureClasses.map((c) => c.trim()))].sort();
    const at = this.#instant();
    this.#sql.exec(`INSERT INTO event_read_optin (classes, by_actor, at) VALUES (?,?,?)`, JSON.stringify(classes), stamp(by), at);
    return { ok: true, captureClasses: classes, by: stamp(by), at,
             unread: classes.filter((c) => !READ_DATE_CLASSES.includes(c)) };
  }
  readOptIn() {
    const r = this.#one(`SELECT classes, by_actor, at FROM event_read_optin ORDER BY seq DESC LIMIT 1`);
    return { ok: true, captureClasses: r ? json(r.classes) || [] : [], by: r ? r.by_actor : null, at: r ? r.at : null,
             history: this.#rows(`SELECT classes, by_actor, at FROM event_read_optin ORDER BY seq`)
               .map((x) => ({ captureClasses: json(x.classes) || [], by: x.by_actor, at: x.at })) };
  }

  /** R4: the hook reading-pipeline calls after a reading commits. For a class in the opt-in set it holds each date the
   *  reader states, with the reader's method, as the machine's dated facts; any other class gets nothing (R3).
   *  @param {{ captureSha?: unknown, captureClass?: unknown, reading?: unknown }} [args] */
  afterRead({ captureSha, captureClass, reading } = {}) {
    const set = this.readOptIn().captureClasses;
    if (!set.includes(captureClass)) return { ok: true, held: 0, why: word("events.why.capture_class_opt") };
    const held = this.#heldCapture(captureSha, null);
    if (!held) return { ok: true, held: 0, why: word("events.why.record_holds_capture") };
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
   *  about itself, held as dated facts `issued` and `edited`, the method naming the field (and the author as written).
   *  @param {{ captureSha?: unknown, by?: unknown }} [args] */
  recordEditActs({ captureSha, by = null } = {}) {
    if (!said(captureSha)) return noSha(localize("events.index.edit_acts_are_read_from", "edit acts are read from a captured office document, named by its capture sha256"));
    const held = this.#heldCapture(captureSha, by);
    if (!held) return refuse("CAPTURE_NOT_HELD", localize("events.index.the_record_holds_no_such", "the record holds no such capture you can see"));
    const c = this.#content;
    const m = c && typeof c.officeMetadataOf === "function" ? c.officeMetadataOf(held.sha) : null;
    if (!m || !m.metadata) return refuse("NO_OFFICE_METADATA", m && m.why ? m.why : localize("events.index.the_capture_s_reading_holds", "the capture's reading holds no office metadata"));
    const md = m.metadata, zone = this.zone(), out = [], skipped = [];
    return this.#record.transact(() => {
      for (const [field, kind, who] of [["created", "issued", md.author], ["modified", "edited", md.lastModifiedBy]]) {
        const v = md[field];
        if (v == null || v === "") continue;
        const d = readDate(v, zone);
        if ("bad" in d) { skipped.push({ field, value: v, why: d.bad }); continue; }
        const method = localize("events.index.office_metadata_the_files_field", "office metadata: the file's {field} value{v1}; what the file states about itself, never a finding", { field: String(field), v1: String(said(who) ? word("events.transact.file_writes", { by: field === "created" ? localize("events.index.author", "author") : word("events.transact.last_modified"),
                                                               who: String(who).slice(0, 200) }) : "") });
        out.push(this.#holdFact({ sha: held.sha, bundleId: held.bundleId,
          extent: { kind: "envelope", item: "core-property", name: field }, kind, date: d, method, by }).dated_fact);
      }
      return { ok: true, capture_sha: held.sha, dated_facts: out, skipped };
    });
  }

  /** R27: a capture's dated facts in extent order, answered only to a viewer who may see the capture (R40).
   *  @param {{ captureSha?: unknown, viewer?: unknown }} [args]
   *  @returns {DatedFactsAnswer} */
  datedFactsFor({ captureSha, viewer = null } = {}) {
    if (!said(captureSha)) return noSha(localize("events.index.dated_facts_are_read_for", "dated facts are read for a captured document, by its capture sha256"));
    const rows = /** @type {DatedFactRow[]} (R2: own dated_facts table) */ (this.#rows(`SELECT * FROM dated_facts WHERE capture_sha=? ORDER BY extent, source_row, kind, value`, captureSha.trim().toLowerCase()));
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
    if (!said(eventId)) return null;
    let id = eventId.trim();
    for (let i = 0; i < 64; i++) {
      const r = /** @type {{ event_id: string, alias_of: string | null } | null} (R2: own events table) */ (this.#one(`SELECT event_id, alias_of FROM events WHERE event_id=?`, id));
      if (!r) return null;
      if (!r.alias_of) return r.event_id;
      id = r.alias_of;
    }
    return null;
  }
  /** @param {unknown} eventId @returns {boolean} */
  has(eventId) { return this.#resolve(eventId) !== null; }

  /* R7: an attestation as given, read into its row, or a refusal. `by` is the stamp whose sight a capture is asked in. */
  /** @param {unknown} a @param {unknown} by */
  #attestationFrom(a, by) {
    /** @param {AttestationInput} row @returns {{ ok: true, row: AttestationInput }} */
    const rowHeld = (row) => ({ ok: true, row });
    if (!isObj(a)) return refuse("NO_ATTESTATION", localize("events.index.an_attestation_is_a_held", "an attestation is a held dated fact, a passage of a captured document, or a member's testimony"));
    if (a.datedFactId !== undefined) {
      const f = said(a.datedFactId) ? this.#one(`SELECT * FROM dated_facts WHERE dated_fact_id=?`, a.datedFactId.trim()) : null;
      if (!f || !this.#sees(f.bundle_id, by)) return noSuchDatedFact(typeof a.datedFactId === "string" ? a.datedFactId : null);
      return rowHeld({ form: "dated_fact", dated_fact_id: f.dated_fact_id, capture_sha: f.capture_sha, extent: f.extent,
        source_row: f.source_row, statement: null, value: f.value, precision: f.precision, zone: f.zone,
        bundle_id: f.bundle_id, grade: f.grade, upper_bound: f.upper_bound });
    }
    if (a.captureSha !== undefined) {
      if (!said(a.captureSha)) return noSha(localize("events.index.an_attestation_from_a_captured", "an attestation from a captured document names its capture sha256"));
      const held = this.#heldCapture(a.captureSha, by);
      if (!held) return refuse("CAPTURE_NOT_HELD", localize("events.index.the_record_holds_no_such", "the record holds no such capture you can see"));
      if (!isObj(a.extent)) return refuse("NO_EXTENT", localize("events.index.a_capture_attestation_names_the", "a capture attestation names the extent that attests the event"));
      const bad = this.#extentRefusal(held.sha, a.extent);
      if (bad) return bad;
      return rowHeld({ form: "extent", dated_fact_id: null, capture_sha: held.sha, extent: canonicalExtent(a.extent),
        source_row: Number.isInteger(a.sourceRow) ? a.sourceRow : null, statement: null, value: null, precision: null, zone: null,
        bundle_id: held.bundleId, grade: this.#captureGrade(held.sha) });
    }
    if (a.testimony !== undefined) {
      if (!said(a.testimony)) return refuse("NO_STATEMENT", localize("events.index.testimony_carries_the_member_s", "testimony carries the member's own account of the event"));
      if (!said(by) || isMachineIdentity(by)) return refuse("MEMBER_ACT_ONLY", localize("events.index.testimony_is_a_member_s", "testimony is a member's own account, never the machine's"));
      let date = null;
      if (a.value !== undefined && a.value !== null) {
        const d = readDate(a.value, this.zone());
        if ("bad" in d) return refuse("BAD_DATE", d.bad);
        date = d;
      }
      let bundleId = null;
      if (a.project !== undefined && a.project !== null) {
        const p = said(a.project) ? this.#one(`SELECT bundle_id FROM bundles WHERE bundle_id=? AND object_type='project'`, a.project.trim()) : null;
        if (!p || !this.#sees(p.bundle_id, by)) return noSuchProject(a.project);
        bundleId = p.bundle_id;
      }
      return rowHeld({ form: "testimony", dated_fact_id: null, capture_sha: null, extent: null, source_row: null,
        statement: a.testimony.trim().slice(0, 4000), value: date ? date.value : null, precision: date ? date.precision : null,
        zone: date ? date.zone : null, bundle_id: bundleId, grade: TESTIMONY_GRADE });
    }
    return refuse("NO_ATTESTATION", localize("events.index.an_attestation_is_a_held", "an attestation is a held dated fact, a passage of a captured document, or a member's testimony"));
  }

  /* A relation's citation (R17) is held as `relation:<from>`, so it is never one of the event's own attestations (R9, the
     R37 contract: each capture an attestation OF the event cites). */
  /** @param {Record<string, unknown>} row @param {unknown} by @param {string} [serves] @returns {number} */
  #addAttestation(eventId, row, by, serves = "event") {
    const { upper_bound, ...rest } = row;
    return this.#insert("event_attestations", { ...rest, event_id: serves === "relation" ? `relation:${eventId}` : eventId, serves,
                                                by_actor: stamp(by), at: this.#instant() });
  }

  /* R6: a concerns end, an entity or another event; a hypothesis id is never held (R39). */
  /** @param {unknown} end */
  #concernRefusal(end) {
    if (!said(end)) return noEntity(localize("events.index.an_event_concerns_a_registered", "an event concerns a registered subject or another event, named by its id"));
    if (isHypothesisId(end)) return refuse("HYPOTHESIS_ID", localize("events.index.a_hypothesis_is_never_what", "a hypothesis is never what an event concerns (K1467)"));
    if (EVT_RE.test(end)) return this.has(end) ? null : noSuchEvent(end);
    const e = this.#ents;
    return e && e.has(end) ? null : noSuchEntity(end, { end: "concerns" });
  }

  /* R11: a participant's refusals after its event: the entity, the role, the attestation, the vote. */
  /** @param {{ entityId?: unknown, role?: unknown, attestation?: unknown, voteValue?: unknown }} p @param {{ attestationGiven?: boolean }} [opts] */
  #participantRefusal({ entityId, role, attestation, voteValue }, { attestationGiven = true } = {}) {
    if (!said(entityId)) return noEntity(localize("events.index.a_participant_is_a_registered", "a participant is a registered subject, named by its id"));
    if (isHypothesisId(entityId)) return refuse("HYPOTHESIS_ID", localize("events.index.a_hypothesis_is_never_a", "a hypothesis is never a participant (K1467)"));
    const e = this.#ents;
    if (!e || !e.has(entityId)) return noSuchEntity(entityId);
    if (!(typeof role === "string" && ROLES.includes(role)))
      return refuse("UNKNOWN_ROLE", localize("events.index.a_role_is_one_of", "a role is one of {ROLES}; a payer or payee lives on the money fact, never on an event", { ROLES: String(ROLES.join(", ")) }),
                    { roles: [...ROLES] });
    if (!attestationGiven || attestation === undefined || attestation === null)
      return refuse("NO_ATTESTATION", localize("events.index.a_participant_is_what_a", "a participant is what a document states or a member testifies, never filled from who held an office"));
    if (role === "voted") return this.#voteRefusal(voteValue);
    return null;
  }

  /* R11: the active profiles' vote values (`jurisdictions` R58, `vocabulary.vote_values`); null when none are held. This
     module holds no list of its own. */
  #voteEntries() {
    const voc = this.view().vocabulary;
    const list = isObj(voc) && Array.isArray(voc.vote_values) ? voc.vote_values.filter((x) => isObj(x) && said(x.value)) : [];
    return list.length ? list : null;
  }
  #voteValues() { const e = this.#voteEntries(); return e ? e.map((x) => x.value) : null; }
  /* R11: the value held for a vote, or a refusal. A member's value is matched on `value`; a value an import reads from a
     source (`fromSource`, R22) that is no entry's `value` is matched exactly on an entry's `label`, and that entry's
     `value` is held (K1788). With none held, the value is kept as written, unchecked. */
  /** @param {unknown} voteValue @param {{ fromSource?: boolean }} [opts] @returns {{ ok: true, value: string } | Refusal} */
  #voteMatch(voteValue, { fromSource = false } = {}) {
    if (!said(voteValue)) return refuse("NO_VOTE_VALUE", localize("events.index.a_vote_is_held_with", "a vote is held with the value the record states"));
    const v = voteValue.trim(), entries = this.#voteEntries();
    if (!entries) return { ok: true, value: v };
    const hit = entries.find((x) => x.value === v) || (fromSource ? entries.find((x) => x.label === v) : null);
    if (hit) return { ok: true, value: hit.value };
    const values = entries.map((x) => x.value);
    return refuse("UNKNOWN_VOTE_VALUE", localize("events.index.a_vote_value_is_one", "a vote value is one of the profile's: {values}", { values: String(values.join(", ")) }), { values });
  }
  /** @param {unknown} voteValue */
  #voteRefusal(voteValue) { const m = this.#voteMatch(voteValue); return m.ok ? null : m; }

  /** R6: an event held with at least one attestation, its concerns and its participants, in one transaction. An event
   *  of a use's kind (R43, R44) is held only with its facet, through its own act. */
  /** @param {Record<string, unknown>} [args] @returns {CreateEventAnswer} */
  createEvent(args = {}) {
    if (args && typeof args.kind === "string" && USE_KINDS.includes(args.kind))
      return refuse("USE_NEEDS_ITS_ACT", localize("events.index.an_event_of_kind_kind", "an event of kind {kind} is held only with its provision, reason and outcome: it is recorded with op={v1}", { kind: String(args.kind), v1: String(args.kind === "assessment" ? "assessmentrecord" : "discretionrecord") }), { kind: args.kind });
    const c = this.#checkCreate(args || {});
    return c.ok ? this.#writeEvent(c) : c;
  }
  /* R6's refusals, in order, writing nothing: the kind, the status, the attestations, the concerns, the participants. */
  /** @param {Record<string, unknown>} [args] */
  #checkCreate({ kind, status = "EventScheduled", where = null, concerns = [], attestations, participants = [], by = null } = {}) {
    if (!(typeof kind === "string" && EVENT_KINDS.includes(kind))) return refuse("UNKNOWN_EVENT_KIND", localize("events.index.an_event_is_one_of", "an event is one of {EVENT_KINDS}", { EVENT_KINDS: String(EVENT_KINDS.join(", ")) }), { kinds: [...EVENT_KINDS] });
    if (!(typeof status === "string" && STATUSES.includes(status))) return refuse("UNKNOWN_STATUS", localize("events.index.a_status_is_one_of", "a status is one of {STATUSES}", { STATUSES: String(STATUSES.join(", ")) }), { statuses: [...STATUSES] });
    if (!Array.isArray(attestations) || !attestations.length)
      return refuse("NO_ATTESTATION", localize("events.index.an_event_is_held_only", "an event is held only with at least one attestation"));
    const rows = [];
    for (const a of attestations) { const r = this.#attestationFrom(a, by); if (!r.ok) return r; rows.push(r.row); }
    const ends = Array.isArray(concerns) ? concerns : [];
    for (const end of ends) { const r = this.#concernRefusal(end); if (r) return r; }
    const parts = Array.isArray(participants) ? participants : [];
    for (const p of parts) {
      const r = this.#participantRefusal(isObj(p) ? p : {});
      if (r) return r;
      if (!(Number.isInteger(p.attestation) && p.attestation >= 0 && p.attestation < rows.length))
        return refuse("NO_ATTESTATION", localize("events.index.a_participant_names_the_attestation", "a participant names the attestation that states it, by its index in attestations"));
    }
    /** @type {CheckedEvent} */
    const checked = { ok: true, kind, status, where, ends, rows, parts, by };
    return checked;
  }
  /* R6: the checked event written in one transaction; `facet(eventId, attIds)` writes a use's own rows there (R43). */
  /** @param {CheckedEvent} checked @param {((eventId: string, attIds: number[]) => void) | null} [facet] */
  #writeEvent({ kind, status, where, ends, rows, parts, by }, facet = null) {
    return this.#tx(() => {
      const at = this.#instant();
      const id = this.#record.allocId("EVT", at.slice(0, 4));
      if ("ok" in id) return id;
      const eventId = String(id.id);
      this.#insert("events", { event_id: eventId, kind, status, where_text: said(where) ? where.trim().slice(0, 400) : null,
                               by_actor: stamp(by), at, alias_of: null });
      const attIds = rows.map((r) => this.#addAttestation(eventId, r, by));
      for (const end of [...new Set(ends)])
        this.#insert("event_concerns", { event_id: eventId, end_id: end, by_actor: stamp(by), at });
      for (const p of parts)
        this.#insert("event_participants", { event_id: eventId, entity_id: p.entityId, role: p.role,
          vote_value: p.role === "voted" ? p.voteValue.trim() : null, attestation_id: attIds[p.attestation], by_actor: stamp(by), at });
      if (facet) facet(eventId, attIds);
      this.#setWhen(eventId);
      return { ok: true, event_id: eventId, attestation_ids: attIds };
    });
  }

  /* The transaction every act runs in: a store-gate refusal or a listener that throws fails the whole write. The act
     takes one instant at its start (R16): its rows and every telling of it carry that instant. */
  #tx(fn) {
    const outer = this.#actAt === null;
    if (outer) this.#actAt = this.#now();
    try {
      return this.#record.transact(() => {
        try { return fn(); }
        catch (e) {
          if (e && e.refusal) return e.refusal;
          if (e instanceof ListenerFailure)
            return refuse("LISTENER_FAILED", localize("events.index.the_write_was_undone_because", "the write was undone because {module}'s listener failed: {message}", { module: String(e.module), message: String(e.message) }), { module: e.module });
          throw e;
        }
      });
    } finally { if (outer) this.#actAt = null; }
  }

  /** R7: one more attestation of a held event.
   *  @param {{ eventId?: unknown, attestation?: unknown, by?: unknown }} [args] */
  attest({ eventId, attestation, by = null } = {}) {
    const id = this.#resolve(eventId);
    if (!id) return noSuchEvent(eventId ?? null);
    const r = this.#attestationFrom(attestation, by);
    if (!r.ok) return r;
    const same = this.#sameAttestation(id, r.row);
    if (same) return { ok: true, already: true, event_id: id, attestation_id: same };
    return this.#tx(() => {
      const aid = this.#addAttestation(id, r.row, by);
      this.#setWhen(id);
      return { ok: true, event_id: id, attestation_id: aid };
    });
  }
  /** @param {string} eventId @param {AttestationInput} row @param {string} [serves] @returns {number | null} */
  #sameAttestation(eventId, row, serves = "event") {
    const r = this.#one(`SELECT attestation_id FROM event_attestations WHERE event_id=? AND serves=? AND form=?
                          AND dated_fact_id IS ? AND capture_sha IS ? AND extent IS ? AND source_row IS ? AND statement IS ?
                          AND value IS ? AND bundle_id IS ?`,
      eventId, serves, row.form, row.dated_fact_id, row.capture_sha, row.extent, row.source_row, row.statement, row.value, row.bundle_id);
    return r ? Number(r.attestation_id) : null;
  }

  /** R8: a member chooses which dated attestation governs; each choice is kept with who, when and why.
   *  @param {{ eventId?: unknown, attestationId?: unknown, reason?: unknown, by?: unknown }} [args] */
  chooseGoverning({ eventId, attestationId, reason = null, by = null } = {}) {
    const id = this.#resolve(eventId);
    if (!id) return noSuchEvent(eventId ?? null);
    const a = this.#one(`SELECT * FROM event_attestations WHERE attestation_id=? AND event_id=? AND serves='event'`, Number(attestationId), id);
    if (!a) return refuse("NO_SUCH_ATTESTATION", localize("events.index.that_event_holds_no_such", "that event holds no such attestation"));
    if (a.value == null) return refuse("ATTESTATION_UNDATED", localize("events.index.an_attestation_with_no_date", "an attestation with no date of its own cannot govern when the event happened"));
    return this.#tx(() => {
      this.#sql.exec(`INSERT INTO event_choices (event_id, attestation_id, reason, by_actor, at) VALUES (?,?,?,?,?)`,
                     id, a.attestation_id, said(reason) ? reason.trim().slice(0, REASON_MAX) : null, stamp(by), this.#instant());
      const w = this.#setWhen(id);
      return { ok: true, event_id: id, governing: Number(a.attestation_id), when: w.after };
    });
  }

  /* R8: the governing attestation of each event: the latest choice still on it, else the first dated attestation. Read
     for many events in a few queries (R35's pages, T36-14), each answer the same as one event's alone. */
  /** @param {readonly string[]} eventIds @returns {Map<string, GoverningRow>} */
  #governingMany(eventIds) {
    const ids = [...new Set(eventIds)];
    /** @type {Map<string, GoverningRow>} */
    const out = new Map();
    for (let i = 0; i < ids.length; i += SLICE) {
      const part = ids.slice(i, i + SLICE), marks = part.map(() => "?").join(",");
      for (const a of this.#rows(`SELECT c.event_id AS chosen_for, a.* FROM event_choices c JOIN event_attestations a ON a.attestation_id = c.attestation_id
                                  WHERE c.event_id IN (${marks}) AND a.event_id = c.event_id AND a.serves='event' AND a.value IS NOT NULL
                                  ORDER BY c.choice_id DESC`, ...part).map((row) => /** @type {GoverningRow & { chosen_for: string }} (R2: own tables; value IS NOT NULL) */ (row))) {
        const { chosen_for, ...row } = a;
        if (!out.has(chosen_for)) out.set(chosen_for, row);
      }
      for (const a of this.#rows(`SELECT * FROM event_attestations WHERE event_id IN (${marks}) AND serves='event' AND value IS NOT NULL
                                  ORDER BY attestation_id`, ...part).map((row) => /** @type {GoverningRow} (R2: own event_attestations table; value IS NOT NULL) */ (row)))
        if (!out.has(a.event_id)) out.set(a.event_id, a);
    }
    return out;
  }
  /** @param {string} eventId @returns {GoverningRow | null} */
  #governing(eventId) { return this.#governingMany([eventId]).get(eventId) ?? null; }
  /* R24: which of these attestations' dated facts are upper bounds. */
  /** @param {readonly GoverningRow[]} atts @returns {Set<string>} */
  #upperBounds(atts) {
    const ids = [...new Set(atts.map((a) => a.dated_fact_id).filter(said))];
    /** @type {Set<string>} */
    const out = new Set();
    for (let i = 0; i < ids.length; i += SLICE) {
      const part = ids.slice(i, i + SLICE);
      for (const f of this.#rows(`SELECT dated_fact_id FROM dated_facts WHERE upper_bound=1 AND dated_fact_id IN (${part.map(() => "?").join(",")})`, ...part).map((row) => /** @type {{ dated_fact_id: string }} (R2: own dated_facts table) */ (row)))
        out.add(f.dated_fact_id);
    }
    return out;
  }
  /* R9: the when_cache row each event's governing attestation gives (all nulls when no attestation is dated). */
  /** @param {readonly string[]} eventIds @returns {Map<string, WhenCacheRow>} */
  #whenRows(eventIds) {
    const gov = this.#governingMany(eventIds), upper = this.#upperBounds([...gov.values()]);
    /** @type {Map<string, WhenCacheRow>} */
    const out = new Map();
    for (const eventId of eventIds) {
      const g = gov.get(eventId) ?? null;
      const w = g ? whenOf({ value: g.value, precision: g.precision, zone: g.zone, upper_bound: g.dated_fact_id != null && upper.has(g.dated_fact_id) ? 1 : 0 }) : null;
      out.set(eventId, { event_id: eventId, start: w ? w.start : null, end: w ? w.end : null, precision: w ? w.precision : null,
                         zone: w ? w.zone : null, value: w ? w.value : null, attestation_id: g ? Number(g.attestation_id) : null });
    }
    return out;
  }
  /** @param {string} eventId @returns {WhenCacheRow | undefined} */
  #whenRow(eventId) { return this.#whenRows([eventId]).get(eventId); }
  /* R77 (record-core): the rule the derived table is rebuilt by. */
  /** @param {{ event_id?: unknown } | null | undefined} scope */
  #rebuildWhen(scope) {
    const ids = scope && said(scope.event_id) ? [scope.event_id]
      : this.#rows(`SELECT event_id FROM events WHERE alias_of IS NULL ORDER BY event_id`).map((r) => /** @type {{ event_id: string }} (R2: own events table) */ (r).event_id);
    return ids.filter((id) => this.#one(`SELECT 1 AS x FROM events WHERE event_id=? AND alias_of IS NULL`, id)).map((id) => this.#whenRow(id));
  }
  /** @param {WhenCacheRow | null | undefined} r @returns {{ start: string | null, end: string | null, precision: string | null, zone: string | null, value: string | null } | null} */
  /** @param {WhenCacheRow | null | undefined} r @returns {When | null} */
  static #whenOfRow(r) {
    return r && r.value != null && r.precision != null ? { start: r.start, end: r.end, precision: r.precision, zone: r.zone, value: r.value } : null;
  }

  /* R9, R15, R16: rebuild an event's when_cache in the caller's transaction; when it moved, the onWhenChanged
     listeners run there (one that throws fails the write) and onEventChanged is told after commit. */
  /** @param {string} eventId */
  #setWhen(eventId) {
    const before = /** @type {WhenCacheRow | null} (R2: own event_when_cache table) */ (this.#one(`SELECT * FROM event_when_cache WHERE event_id=?`, eventId));
    const after = this.#whenRow(eventId);
    if (!after) return { moved: false, after: null };
    const same = before && WHEN_KEYS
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
  /** @param {Record<string, unknown>} change */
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
    /** @type {Map<string, WhenCacheRow>} */
    const held = new Map();
    /** @type {Map<string, WhenRead>} */
    const out = new Map();
    for (let i = 0; i < ids.length; i += SLICE) {
      const part = ids.slice(i, i + SLICE);
      for (const r of this.#rows(`SELECT * FROM event_when_cache WHERE event_id IN (${part.map(() => "?").join(",")})`, ...part).map((row) => /** @type {WhenCacheRow} (R2: own event_when_cache table) */ (row))) held.set(r.event_id, r);
    }
    const rebuilt = this.#whenRows(ids);
    for (const id of ids) {
      const h = held.get(id), r = rebuilt.get(id);
      const stale = (() => { try { return this.#record.readDerived("events", "event_when_cache", id).stale; } catch { return true; } })();
      const same = h && WHEN_KEYS.every((k) => String(h[k] ?? "") === String(r?.[k] ?? ""));
      out.set(id, !h || stale || !same ? { when: "undetermined", why: reason("events.why.cache_stale"), governing: null }
                                         : { when: Events.#whenOfRow(h), governing: h.attestation_id });
    }
    return out;
  }
  /** @param {string} eventId @returns {WhenRead} */
  #whenRead(eventId) { return this.#whensRead([eventId]).get(eventId) ?? { when: null, governing: null }; }

  /* ===================================================================== *
   * PARTICIPANTS (R11–R13).
   * ===================================================================== */

  /** R11: one participant, on an attestation the event holds (its id) or one given here.
   *  @param {{ eventId?: unknown, entityId?: unknown, role?: unknown, attestation?: unknown, voteValue?: unknown, by?: unknown }} [args] */
  addParticipant({ eventId, entityId, role, attestation, voteValue = null, by = null } = {}) {
    const id = this.#resolve(eventId);
    if (!id) return noSuchEvent(eventId ?? null);
    const r = this.#participantRefusal({ entityId, role, attestation, voteValue });
    if (r) return r;
    let attRow = null, attId = null;
    if (typeof attestation === "number" && Number.isInteger(attestation)) {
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
      const dup = this.#one(`SELECT participant_id FROM event_participants WHERE event_id=? AND entity_id=? AND role=? AND attestation_id=?
                              AND superseded_by IS NULL`, id, String(entityId), String(role), attId);
      if (dup) return { ok: true, already: true, event_id: id, participant_id: Number(dup.participant_id) };
    }
    return this.#tx(() => {
      const aid = attId ?? this.#addAttestation(id, attRow ?? {}, by);
      if (attId === null) this.#setWhen(id);
      const pid = this.#insert("event_participants", { event_id: id, entity_id: entityId, role,
        vote_value: role === "voted" && said(voteValue) ? voteValue.trim() : null, attestation_id: aid, by_actor: stamp(by), at: this.#instant() });
      return { ok: true, event_id: id, participant_id: pid, attestation_id: aid };
    });
  }

  /** R13: a participant re-resolved to another entity; the corrected row stays, superseded with who, when and why.
   *  @param {{ participantId?: unknown, entityId?: unknown, reason?: unknown, by?: unknown }} [args] */
  correctParticipant({ participantId, entityId, reason, by = null } = {}) {
    if (!said(reason)) return refuse("NO_REASON", localize("events.index.a_correction_says_why_the", "a correction says why the participant was wrong; it is kept beside the row"));
    const p = this.#one(`SELECT * FROM event_participants WHERE participant_id=?`, Number(participantId));
    if (!p) return refuse("NO_SUCH_PARTICIPANT", localize("events.index.no_participant_with_that_id", "no participant with that id is held"));
    if (p.superseded_by != null) return refuse("PARTICIPANT_SUPERSEDED", localize("events.index.that_row_was_already_corrected", "that row was already corrected; correct the row that replaced it"),
                                               { superseded_by: Number(p.superseded_by) });
    if (!said(entityId)) return noEntity(localize("events.index.a_correction_names_the_subject", "a correction names the subject the participant is, by its id"));
    if (isHypothesisId(entityId)) return refuse("HYPOTHESIS_ID", localize("events.index.a_hypothesis_is_never_a", "a hypothesis is never a participant (K1467)"));
    if (!this.#ents.has(entityId)) return noSuchEntity(entityId);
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

  /** @param {unknown} by */
  #memberAct(by) {
    return !said(by) || isMachineIdentity(by)
      ? refuse("MEMBER_ACT_ONLY", localize("events.index.only_a_member_merges_or", "only a member merges or splits events; the machine's rows are corrected by a member's act")) : null;
  }

  /** R14: `absorb` joins `keep`; `absorb` stays as an alias resolving to `keep`.
   *  @param {{ keep?: unknown, absorb?: unknown, reason?: unknown, by?: unknown }} [args] */
  mergeEvents({ keep, absorb, reason, by = null } = {}) {
    const m = this.#memberAct(by); if (m) return m;
    if (!said(reason)) return refuse("NO_REASON", localize("events.index.a_merge_says_why_the", "a merge says why the two records are one happening"));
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
      for (const r of this.#rows(`SELECT DISTINCT from_event FROM event_relations WHERE to_event=? AND kind='within'`, k)) this.#setWhen(String(r.from_event));
      this.#tell({ eventId: k, change: "merged", absorbed: a });
      return { ok: true, keep: k, absorbed: a, alias: { [a]: k } };
    });
  }

  /** R14: the named attestations (and the participants resting on them) move to a new event of the same kind.
   *  @param {{ eventId?: unknown, attestations?: unknown, reason?: unknown, by?: unknown }} [args] */
  splitEvent({ eventId, attestations, reason, by = null } = {}) {
    const m = this.#memberAct(by); if (m) return m;
    if (!said(reason)) return refuse("NO_REASON", localize("events.index.a_split_says_why_one", "a split says why one record held two happenings"));
    const id = this.#resolve(eventId);
    if (!id) return noSuchEvent(eventId ?? null);
    const ids = Array.isArray(attestations) ? [...new Set(attestations.map(Number))] : [];
    if (!ids.length) return refuse("NO_ATTESTATION", localize("events.index.a_split_names_the_attestations", "a split names the attestations that move to the new event"));
    for (const x of ids)
      if (!this.#one(`SELECT 1 AS y FROM event_attestations WHERE attestation_id=? AND event_id=? AND serves='event'`, x, id))
        return refuse("NO_SUCH_ATTESTATION", localize("events.index.that_event_holds_no_such", "that event holds no such attestation"), { attestation_id: x });
    const left = Number(this.#one(`SELECT COUNT(*) AS n FROM event_attestations WHERE event_id=? AND serves='event'`, id)?.n);
    if (left <= ids.length) return refuse("SPLIT_EMPTIES", localize("events.index.a_split_leaves_at_least", "a split leaves at least one attestation on the event it splits"));
    const ev = /** @type {EventRow} (R2: own events table; the event `id` resolved to) */ (this.#one(`SELECT * FROM events WHERE event_id=?`, id));
    return this.#tx(() => {
      const at = this.#instant(), why = reason.trim().slice(0, REASON_MAX);
      const nid = this.#record.allocId("EVT", at.slice(0, 4));
      if ("ok" in nid) return nid;
      this.#insert("events", { event_id: nid.id, kind: ev.kind, status: ev.status, where_text: ev.where_text, by_actor: stamp(by), at, alias_of: null });
      const list = ids.join(",");
      this.#sql.exec(`UPDATE event_attestations SET event_id=? WHERE attestation_id IN (${list})`, nid.id);
      this.#sql.exec(`UPDATE event_participants SET event_id=? WHERE attestation_id IN (${list})`, nid.id);
      this.#sql.exec(`UPDATE event_choices SET event_id=? WHERE attestation_id IN (${list})`, nid.id);
      /* R45: a use's facet is never edited; the event split from it carries the same facet, its question included */
      for (const u of this.#rows(`SELECT * FROM event_uses WHERE event_id=?`, id)) this.#insert("event_uses", { ...u, event_id: nid.id });
      for (const x of this.#rows(`SELECT * FROM event_unmet WHERE event_id=? ORDER BY unmet_id`, id)) {
        const { unmet_id, ...rest } = x;
        this.#insert("event_unmet", { ...rest, event_id: nid.id });
      }
      for (const [e, o, kind] of [[id, nid.id, "split_out"], [nid.id, id, "split_from"]])
        this.#sql.exec(`INSERT INTO event_changes (event_id, kind, other, detail, reason, by_actor, at) VALUES (?,?,?,?,?,?,?)`,
                       e, kind, o, JSON.stringify({ attestations: ids }), why, stamp(by), at);
      this.#setWhen(id);
      this.#setWhen(String(nid.id));
      this.#tell({ eventId: id, change: "split", into: nid.id });
      return { ok: true, event_id: id, new_event_id: nid.id, moved: ids };
    });
  }

  /* ===================================================================== *
   * LISTENERS (R15, R16) AND EVENT SOURCES (R30).
   * ===================================================================== */

  /** @param {Listener[]} list @param {string} module @param {(...args: unknown[]) => unknown} fn @param {{ slot: string }} extra */
  #listen(list, module, fn, extra) {
    const refused = listenerRefusal(list, module, fn, extra);
    if (refused) return refused;
    list.push({ module, fn, seq: list.length });
    /** @param {string} x */
    const rank = (x) => { const i = MODULE_ORDER.indexOf(x); return i === -1 ? Infinity : i; };
    list.sort((p, q) => (rank(p.module) - rank(q.module)) || (p.seq - q.seq));
    return { ok: true };
  }
  /** R15: run inside the transaction that changes an event's when_cache, with `{eventId, before, after}`.
   *  @param {string} module @param {(...args: unknown[]) => unknown} fn */
  onWhenChanged(module, fn) { return this.#listen(this.#onWhen, module, fn, { slot: "onWhenChanged" }); }
  /** R16: run after commit, for `when_moved` and `participant_re_resolved` (and merges and splits), with `at`.
   *  @param {string} module @param {(...args: unknown[]) => unknown} fn */
  onEventChanged(module, fn) { return this.#listen(this.#onChanged, module, fn, { slot: "onEventChanged" }); }
  /** R30: a later module's own acts, read into the timeline's "what we did" lane.
   *  @param {string} module @param {(...args: unknown[]) => unknown} fn */
  registerEventSource(module, fn) { return this.#listen(this.#sources, module, fn, { slot: "registerEventSource" }); }

  /* ===================================================================== *
   * RELATIONS (R17–R20).
   * ===================================================================== */

  /* R19: would `from within to` close a loop? It does when `from` is reached walking up from `to`. */
  /** @param {string} from @param {string} to @returns {boolean} */
  #withinLoops(from, to) {
    const seen = new Set([to]);
    /** @type {string[]} */
    let frontier = [to];
    for (let depth = 0; frontier.length && depth < 256; depth++) {
      /** @type {string[]} */
      const next = [];
      for (const n of frontier)
        for (const r of this.#rows(`SELECT to_event FROM event_relations WHERE from_event=? AND kind='within' AND withdrawn_at IS NULL`, n).map((row) => /** @type {{ to_event: string }} (R2: own event_relations table) */ (row))) {
          if (r.to_event === from) return true;
          if (!seen.has(r.to_event)) { seen.add(r.to_event); next.push(r.to_event); }
        }
      frontier = next;
    }
    return false;
  }

  /** R17–R19: a cited relation between two events.
   *  @param {{ from?: unknown, to?: unknown, kind?: unknown, attestation?: unknown, by?: unknown }} [args] */
  relate({ from, to, kind, attestation, by = null } = {}) {
    if (!(typeof kind === "string" && RELATION_KINDS.includes(kind))) return refuse("UNKNOWN_RELATION", localize("events.index.a_relation_is_one_of", "a relation is one of {RELATION_KINDS}", { RELATION_KINDS: String(RELATION_KINDS.join(", ")) }), { kinds: [...RELATION_KINDS] });
    if (!said(from) || !said(to)) return refuse("NO_ENDS", localize("events.index.a_relation_names_two_events", "a relation names two events by id: from and to"));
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
      if (machine || !said(by)) return refuse("MEMBER_ACT_ONLY", localize("events.index.only_a_member_records_which", "only a member records which of two events came first; the machine infers no order (R41)"));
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
    const prior = this.#one(`SELECT r.relation_id FROM event_relations r JOIN event_attestations a ON a.attestation_id = r.attestation_id
                              WHERE r.from_event=? AND r.to_event=? AND r.kind=? AND r.withdrawn_at IS NULL AND a.form=?
                                AND a.dated_fact_id IS ? AND a.capture_sha IS ? AND a.extent IS ? AND a.source_row IS ? AND a.statement IS ?`,
                            f, t, kind, x.row.form, x.row.dated_fact_id, x.row.capture_sha, x.row.extent, x.row.source_row, x.row.statement);
    if (prior) return { ok: true, already: true, relation_id: Number(prior.relation_id) };
    return this.#tx(() => {
      const aid = this.#addAttestation(f, x.row, by, "relation");
      const rid = this.#insert("event_relations", { from_event: f, to_event: t, kind, attestation_id: aid, by_actor: stamp(by), at: this.#instant() });
      return { ok: true, relation: this.#relationView(/** @type {RelationRow} (R2: own event_relations table; the row just written) */ (this.#one(`SELECT * FROM event_relations WHERE relation_id=?`, rid)), "class:admin") };
    });
  }

  /** R20: a relation withdrawn, never deleted.
   *  @param {{ relationId?: unknown, reason?: unknown, by?: unknown }} [args] */
  withdrawRelation({ relationId, reason, by = null } = {}) {
    if (!said(reason)) return refuse("NO_REASON", localize("events.index.a_withdrawal_says_why_the", "a withdrawal says why the relation was wrong; it is kept beside it"));
    const r = /** @type {RelationRow | null} (R2: own event_relations table) */ (this.#one(`SELECT * FROM event_relations WHERE relation_id=?`, Number(relationId)));
    if (!r) return refuse("NO_SUCH_RELATION", localize("events.index.no_relation_with_that_id", "no relation with that id is held"));
    if (r.withdrawn_at) return { ok: true, already: true, relation: this.#relationView(r, "class:admin") };
    this.#sql.exec(`UPDATE event_relations SET withdrawn_actor=?, withdrawn_at=?, withdrawn_why=? WHERE relation_id=?`,
                   stamp(by), this.#instant(), reason.trim().slice(0, REASON_MAX), r.relation_id);
    return { ok: true, relation: this.#relationView(/** @type {RelationRow} (R2: own event_relations table; the row just updated) */ (this.#one(`SELECT * FROM event_relations WHERE relation_id=?`, r.relation_id)), "class:admin") };
  }

  /* R17, R18: a relation as read: two grades, the assertion's and its ends'; a stated cause in the source's words. */
  /** @param {RelationRow} r @param {unknown} viewer @returns {RelationView} */
  #relationView(r, viewer) {
    const a = /** @type {AttestationRow | null} (R2: own event_attestations table) */ (this.#one(`SELECT * FROM event_attestations WHERE attestation_id=?`, r.attestation_id));
    /** @param {string} id */
    const end = (id) => { const g = this.#governing(id); return g ? g.grade : null; };
    const source = a && a.capture_sha ? word("events.text.document_sha", { sha: String(a.capture_sha.slice(0, 12)) }) : word("events.text.member_testimony");
    return { relation_id: Number(r.relation_id), from: r.from_event, to: r.to_event, kind: r.kind,
             attestation: a ? this.#attestationView(a, viewer) : null,
             grade: { assertion: a ? a.grade : null, ends: [end(r.from_event), end(r.to_event)] },
             ...(r.kind === "stated_cause" ? { says: word("events.says.states_caused", { source }), asserted_by_record: false } : {}),
             by: r.by_actor, at: r.at,
             withdrawn: r.withdrawn_at ? { by: r.withdrawn_actor, at: r.withdrawn_at, reason: r.withdrawn_why } : null };
  }

  /* ===================================================================== *
   * ACT- ALIASES (R21).
   * ===================================================================== */

  /** @param {{ actId?: unknown, eventId?: unknown, by?: unknown }} [args] */
  aliasAct({ actId, eventId, by = null } = {}) {
    if (!said(actId) || !ACT_RE.test(actId.trim())) return refuse("NO_ACT", localize("events.index.an_act_is_named_by", "an act is named by its ACT- id"));
    const id = this.#resolve(eventId);
    if (!id) return noSuchEvent(eventId ?? null);
    const held = this.#one(`SELECT event_id FROM event_aliases WHERE alias=?`, actId.trim());
    if (held && held.event_id === id) return { ok: true, already: true, act_id: actId.trim(), event_id: id };
    if (held) return refuse("ACT_ALIASED", localize("events.index.that_act_already_names_another", "that act already names another event"), { event_id: held.event_id });
    this.#sql.exec(`INSERT INTO event_aliases (alias, event_id, by_actor, at) VALUES (?,?,?,?)`, actId.trim(), id, stamp(by), this.#instant());
    return { ok: true, act_id: actId.trim(), event_id: id };
  }
  /** @param {unknown} actId */
  eventForAct(actId) {
    try {
      const r = said(actId) ? this.#one(`SELECT event_id FROM event_aliases WHERE alias=?`, actId.trim()) : null;
      const id = r ? this.#resolve(r.event_id) : null;
      return id ? { ok: true, found: true, act_id: said(actId) ? actId.trim() : "", event_id: id } : { ok: true, found: false, act_id: actId ?? null };
    } catch { return { ok: true, found: false, act_id: null }; }
  }

  /* ===================================================================== *
   * THE READS (R26–R34), each through the viewer's sight (R40).
   * ===================================================================== */

  /* The attestations of an event the viewer may see, oldest first. */
  /** @param {string} eventId @param {unknown} viewer @param {string} [serves] @returns {AttestationRow[]} */
  #visibleAttestations(eventId, viewer, serves = "event") {
    const sees = this.#seer(viewer);
    return this.#rows(`SELECT * FROM event_attestations WHERE event_id=? AND serves=? ORDER BY attestation_id`, eventId, serves)
      .map((a) => /** @type {AttestationRow} (R2: own event_attestations table) */ (a)).filter((a) => sees(a.bundle_id));
  }
  /** @param {AttestationRow} a @param {unknown} viewer @returns {AttestationView} */
  #attestationView(a, viewer) {
    const hidden = a.bundle_id != null && !this.#sees(a.bundle_id, viewer);
    return { attestation_id: Number(a.attestation_id), form: a.form, dated_fact_id: a.dated_fact_id, capture_sha: a.capture_sha,
             extent: /** @type {JsonValue} (R2: own column, content's canonical form) */ (json(a.extent)), source_row: a.source_row ?? null,
             ...(a.form === "testimony" ? { statement: a.statement, testimony: true } : {}),
             date: a.value != null ? { value: a.value, precision: a.precision, zone: a.zone } : null,
             grade: a.grade, by: hidden ? null : a.by_actor, at: a.at };
  }
  /* R12: the participant's entity resolution in the attesting capture, the strongest, beside the attestation's grade.
     `memo`, when given, keeps each capture's resolutions for the rest of one read (R50: a timeline's many participants). */
  /** @param {string} entityId @param {AttestationRow | null | undefined} a @param {Map<string, ResolutionView[]> | null} [memo] @returns {string | null} */
  #resolutionGrade(entityId, a, memo = null) {
    if (!a || !a.capture_sha) return null;
    try {
      let list = memo ? memo.get(a.capture_sha) : undefined;
      if (list === undefined) {
        /** @type {ResolutionsAnswer | null} */
        const r = this.#ents.resolutionsFor({ captureSha: a.capture_sha, limit: 5000, viewer: "class:admin" });
        list = (r && r.ok ? r.resolutions : null) || [];
        if (memo) memo.set(a.capture_sha, list);
      }
      let best = null;
      for (const x of list)
        if (x.entity_id === entityId && (!best || (gradeRank[x.grade] || 0) > (gradeRank[best] || 0))) best = x.grade;
      return best;
    } catch { return null; }
  }
  /** @param {ParticipantRow} p @param {unknown} viewer @param {Map<number, AttestationRow>} attById @param {Map<string, ResolutionView[]> | null} [memo] @returns {ParticipantView} */
  #participantView(p, viewer, attById, memo = null) {
    const a = attById.get(Number(p.attestation_id)) || /** @type {AttestationRow | null} (R2: own event_attestations table) */ (this.#one(`SELECT * FROM event_attestations WHERE attestation_id=?`, p.attestation_id));
    const checked = p.role === "voted" && this.#voteValues() !== null;
    return { participant_id: Number(p.participant_id), entity_id: p.entity_id, role: p.role,
             ...(p.role === "voted" ? { vote_value: p.vote_value, vote_value_checked: checked,
                 ...(checked ? {} : { vote_value_why: reason("events.vote_value_why") }) } : {}),
             attestation_id: Number(p.attestation_id),
             grades: { attestation: a ? a.grade : null, resolution: this.#resolutionGrade(p.entity_id, a, memo) },
             by: p.by_actor, at: p.at,
             superseded: p.superseded_by != null
               ? { by_row: Number(p.superseded_by), by: p.superseded_actor, at: p.superseded_at, reason: p.superseded_why } : null };
  }

  /* The one event view R26 answers, or null when the viewer may see none of its attestations (R40). */
  /** @param {string} id @param {unknown} viewer @returns {EventView | null} */
  #eventView(id, viewer) {
    const ev = /** @type {EventRow | null} (R2: own events table) */ (this.#one(`SELECT * FROM events WHERE event_id=?`, id));
    if (!ev) return null;
    const atts = this.#visibleAttestations(id, viewer);
    if (!atts.length) return null;
    const attById = new Map(atts.map((a) => [Number(a.attestation_id), a]));
    const w = this.#whenRead(id);
    let when = w.when, why = w.why ?? null;
    if (when !== "undetermined" && w.governing != null && !attById.has(Number(w.governing))) {
      when = null; why = reason("events.why.dated_attestation_see");
    }
    if (when === null && !why) why = reason("events.why.placed_nowhere_attestation");
    const parts = this.#rows(`SELECT * FROM event_participants WHERE event_id=? ORDER BY participant_id`, id)
      .map((p) => /** @type {ParticipantRow} (R2: own event_participants table) */ (p))
      .filter((p) => attById.has(Number(p.attestation_id))).map((p) => this.#participantView(p, viewer, attById));
    const sees = this.#seer(viewer);
    /** @param {RelationRow} r */
    const relVisible = (r) => { const a = this.#one(`SELECT bundle_id FROM event_attestations WHERE attestation_id=?`, r.attestation_id); return !!a && sees(a.bundle_id); };
    /** @type {EventRelation[]} */
    const relations = this.#rows(`SELECT * FROM event_relations WHERE from_event=? OR to_event=? ORDER BY relation_id`, id, id)
      .map((r) => /** @type {RelationRow} (R2: own event_relations table) */ (r))
      .filter(relVisible).map((r) => ({ ...this.#relationView(r, viewer), direction: r.from_event === id ? "out" : "in" }));
    const within = relations.filter((r) => r.kind === "within" && r.direction === "out" && !r.withdrawn).map((r) => r.to);
    const concerns = this.#rows(`SELECT end_id FROM event_concerns WHERE event_id=? ORDER BY end_id`, id).map((r) => /** @type {ConcernRow} (R2: own event_concerns table) */ (r).end_id);
    /** @type {EventChange[]} */
    const changes = this.#rows(`SELECT kind, other, detail, reason, by_actor, at FROM event_changes WHERE event_id=? ORDER BY change_id`, id)
      .map((row) => /** @type {ChangeRow} (R2: own event_changes table) */ (row))
      .map((c) => ({ kind: c.kind, other: c.other, detail: /** @type {JsonValue} (R2: own column) */ (json(c.detail)), reason: c.reason, by: c.by_actor, at: c.at }));
    /** @type {EventChoice[]} */
    const choices = this.#rows(`SELECT attestation_id, reason, by_actor, at FROM event_choices WHERE event_id=? ORDER BY choice_id`, id)
      .map((row) => /** @type {ChoiceRow} (R2: own event_choices table) */ (row))
      .filter((c) => attById.has(Number(c.attestation_id)))
      .map((c) => ({ attestation_id: Number(c.attestation_id), reason: c.reason, by: c.by_actor, at: c.at }));
    /** @type {EventView} */
    const view = { event_id: id, kind: ev.kind, status: ev.status, where: ev.where_text, when, ...(why ? { why } : {}),
             governing: when && when !== "undetermined" ? Number(w.governing) : null, concerns, within,
             attestations: atts.map((a) => this.#attestationView(a, viewer)), participants: parts, relations,
             choices, merges_and_splits: changes, by: ev.by_actor, at: ev.at };
    /* R45: a use of a power answers its facet */
    const use = USE_KINDS.includes(ev.kind) ? facetOf(this.#kernel(), id, viewer, view) : null;
    return use ? { ...view, use } : view;
  }

  /** R26: one event, by its id or an alias of it. @param {{ eventId?: unknown, viewer?: unknown }} [args] @returns {ReadEventAnswer} */
  readEvent({ eventId, viewer = null } = {}) {
    if (!said(eventId)) return refuse("NO_EVENT", localize("events.index.an_event_is_read_by", "an event is read by its id (op=event&id=EVT-…)"));
    const id = this.#resolve(eventId);
    const v = id ? this.#eventView(id, viewer) : null;
    if (!v || !id) return { ok: true, found: false, event_id: eventId };
    return { ok: true, found: true, ...(id !== eventId.trim() ? { alias_of: id, asked: eventId.trim() } : {}), event: v };
  }

  /* The live events an entity takes part in (with its roles) or which concern it, each with its when, in sight. Each
     role is kept with the attestation it rests on, so a role is answered only through an attestation in sight (R40). */
  /** @param {string} entity @param {unknown} viewer @param {{ kinds?: readonly string[] | null, roles?: readonly string[] | null }} [opts] @returns {EventItem[]} */
  #eventsOfEntity(entity, viewer, { kinds = null, roles = null } = {}) {
    /** @type {Map<string, Reach>} */
    const byEvent = new Map();
    /** @param {string} id @returns {Reach} */
    const entry = (id) => { const held = byEvent.get(id); if (held) return held; const made = { parts: [], concerns: false }; byEvent.set(id, made); return made; };
    for (const p of this.#rows(`SELECT event_id, role, attestation_id FROM event_participants WHERE entity_id=? AND superseded_by IS NULL`, entity).map((row) => /** @type {ParticipantRow} (R2: own event_participants table) */ (row))) {
      if (roles && !roles.includes(p.role)) continue;
      entry(p.event_id).parts.push([p.role, Number(p.attestation_id)]);
    }
    if (!roles) for (const c of this.#rows(`SELECT event_id FROM event_concerns WHERE end_id=?`, entity).map((row) => /** @type {ConcernRow} (R2: own event_concerns table) */ (row))) entry(c.event_id).concerns = true;
    return this.#itemsFor(byEvent, viewer, kinds);
  }
  /** @param {Map<string, Reach>} byEvent @param {unknown} viewer @param {readonly string[] | null} kinds @returns {EventItem[]} */
  #itemsFor(byEvent, viewer, kinds) {
    /** @type {EventItem[]} */
    const out = [];
    for (const [id, x] of byEvent) {
      const ev = /** @type {EventRow | null} (R2: own events table) */ (this.#one(`SELECT kind, status, alias_of FROM events WHERE event_id=?`, id));
      if (!ev || ev.alias_of || (kinds && !kinds.includes(ev.kind))) continue;
      const atts = this.#visibleAttestations(id, viewer);
      if (!atts.length) continue;
      const seen = new Set(atts.map((a) => Number(a.attestation_id)));
      const roles = [...new Set(x.parts.filter(([, a]) => seen.has(a)).map(([role]) => role))];
      if (!roles.length && !x.concerns && x.parts.length) continue;
      const w = this.#whenRead(id);
      const when = w.when === "undetermined" || (w.governing != null && !seen.has(Number(w.governing))) ? null : w.when;
      /** @type {EventItem} */
      const item = { event_id: id, kind: ev.kind, status: ev.status, when, ...(w.when === "undetermined" ? { why: reason("events.why.cache_stale") } : {}),
                     roles: roles.sort(), concerns: x.concerns };
      /* R45: a use answers its facet in every list too */
      if (USE_KINDS.includes(ev.kind)) {
        const v = this.#eventView(id, viewer);
        if (v && v.use) item.use = v.use;
      }
      out.push(item);
    }
    return out;
  }
  /** R29: the items `from` and `to` bound, or why a bound cannot be read.
   *  @template {{ when: When | null }} I @param {I[]} items @param {unknown} from @param {unknown} to
   *  @returns {{ bad: string, items?: undefined } | { bad?: undefined, items: I[] }} */
  #range(items, from, to) {
    const zone = this.zone();
    const f = spanOfBound(from, zone), t = spanOfBound(to, zone);
    if ((f && "bad" in f) || (t && "bad" in t)) return { bad: f && "bad" in f ? f.bad : t && "bad" in t ? t.bad : "" };
    if (!f && !t) return { items };
    return { items: items.filter((i) => i.when && (!f || placeAgainst(i.when, f) !== "before") && (!t || placeAgainst(i.when, t) !== "after")) };
  }
  /** R27, R29, R31: the items in order, the placed and those placed nowhere apart, each list cut to the clamped limit.
   *  @template {{ when: When | null, event_id?: string }} I @param {I[]} items @param {unknown} limit @param {(i: I) => string} [idOf]
   *  @returns {{ items: Array<I & { order: ItemOrder }>, placed_nowhere: I[], limit: number, truncated: boolean }} */
  #bounded(items, limit, idOf = (i) => String(i.event_id)) {
    const cap = clamp(limit);
    const o = orderByWhen(items, idOf);
    const truncated = o.placed.length > cap;
    return { items: o.placed.slice(0, cap), placed_nowhere: o.nowhere.slice(0, cap), limit: cap,
             truncated: truncated || o.nowhere.length > cap };
  }

  /** R27: the events an entity takes part in or that concern it, ordered by R31, bounded.
   *  @param {{ entity?: unknown, kinds?: unknown, from?: unknown, to?: unknown, limit?: unknown, viewer?: unknown }} [args]
   *  @returns {EventsForAnswer} */
  eventsFor({ entity, kinds = null, from = null, to = null, limit = null, viewer = null } = {}) {
    if (!said(entity)) return noEntity(localize("events.index.events_are_read_for_one", "events are read for one registered subject, named by its id"));
    /** @type {string[] | null} the kinds asked, a list or comma-separated text */
    const ks = Array.isArray(kinds) && kinds.length ? kinds : typeof kinds === "string" && kinds ? kinds.split(",") : null;
    const r = this.#range(this.#eventsOfEntity(entity, viewer, { kinds: ks }), from, to);
    if (r.items === undefined) return refuse("BAD_DATE", r.bad);
    const b = this.#bounded(r.items, limit);
    return { ok: true, entity, count: b.items.length + b.placed_nowhere.length, events: b.items, placed_nowhere: b.placed_nowhere, limit: b.limit, truncated: b.truncated };
  }

  /** R28–R30, R53: the world's events concerning or involving an explicit set, apart, what the group's own modules did,
   *  and, apart, the dated facts of a set of captures. `audience` (T45) is `"public"` or absent; this module filters
   *  nothing for it in the first two lanes and passes it to every source unchanged; under `"public"` the dated list is
   *  not answered (R53).
   *  @param {TimelineQuery} [query] @returns {TimelineAnswer} */
  timeline({ set, captures = null, from = null, to = null, lanes = null, limit = null, viewer = null, audience } = {}) {
    const ids = Array.isArray(set) ? set.filter(said).map((s) => s.trim()) : typeof set === "string" ? set.split(",").filter(said) : [];
    const shas = [...new Set((Array.isArray(captures) ? captures : typeof captures === "string" ? captures.split(",") : [])
      .filter(said).map((s) => s.trim().toLowerCase()))];
    if (!ids.length && !shas.length)
      return refuse("NO_SET", localize("events.index.a_timeline_is_of_an", "a timeline is of an explicit set of entity or event ids, or of captures; a project's or inquiry's scope is resolved by its caller"));
    /* R28: any audience but "public" or none is refused before anything is read */
    if (audience !== undefined && audience !== null && audience !== "public")
      return refuse("AUDIENCE_UNKNOWN", localize("events.index.a_timeline_s_audience_is", "a timeline's audience is \"public\", or none for the team's own reading"), { audiences: ["public"] });
    if (shas.length > CAPTURES_MAX)
      return refuse("TOO_MANY_CAPTURES", localize("events.index.a_timeline_reads_the_dated", "a timeline reads the dated facts of at most {CAPTURES_MAX} captures", { CAPTURES_MAX: String(CAPTURES_MAX) }), { bound: CAPTURES_MAX });
    const told = audience === "public" ? { audience } : {};
    /** @type {readonly unknown[]} */
    const want = Array.isArray(lanes) && lanes.length ? lanes : ["world", "ours", ...(shas.length ? ["dated"] : [])];
    /** @type {{ ok: true, set: string[], captures?: string[], world?: WorldLane, ours?: OursLane, dated?: DatedLane }} */
    const answer = { ok: true, set: ids, ...(shas.length ? { captures: shas } : {}) };
    if (want.includes("world")) {
      /** @type {Map<string, EventItem & { of: string[] }>} */
      const items = new Map();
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
      if (r.items === undefined) return refuse("BAD_DATE", r.bad);
      const b = this.#bounded([...r.items, ...all.filter((i) => !i.when)], limit);
      const drawn = this.#drawn([...b.items, ...b.placed_nowhere].map((i) => i.event_id), viewer);
      /** @param {EventItem & { of: string[] }} i @returns {WorldItem} */
      const draw = (i) => {
        const f = drawn.get(i.event_id);
        if (!f) throw new TypeError(`events: no drawing was made for ${i.event_id}`);
        return { ...i, ...f(i) };
      };
      answer.world = { label: word("screen.timeline.lane.world"), items: b.items.map(draw), placed_nowhere: b.placed_nowhere.map(draw), limit: b.limit, truncated: b.truncated };
    }
    if (want.includes("ours")) {
      const cap = clamp(limit);
      answer.ours = { label: word("screen.timeline.lane.ours"), sources: this.#sources.map(/** @returns {SourceLane} */ (s) => {
        /* R53: a set of no entity or event asks no source (a source reading an empty set might read it as everything) */
        if (!ids.length) return { source: s.module, items: [], truncated: false };
        try {
          /* R30: the source is asked with the timeline's own viewer, unchanged, so one that fails closed answers what
             the reader may see; its lane is truncated when it says so or when the limit cuts its items. Every source is
             told the same audience, "public" or no key at all, and what it answers for it is its own (T45) */
          const got = s.fn({ set: ids, from, to, limit: cap, viewer, ...told });
          const list = Array.isArray(got) ? got : isObj(got) && Array.isArray(got.items) ? got.items : [];
          /* a source's own public mark is carried as it gave it, never added or dropped here (R28, R30; T45) */
          /* a source's items are its own data, read as unknown here (R30: each source owns what it answers) */
          /** @type {Array<{ at: unknown, label: unknown, ref: unknown, kind: unknown, public?: true }>} */
          const items = list.filter(isObj).map((x) => ({ at: x.at ?? null, label: x.label ?? null, ref: x.ref ?? null, kind: x.kind ?? null,
                                                         ...(x.public === true ? { public: true } : {}) }));
          const zone = this.zone();
          const withWhen = items.map((x) => { const w = spanOfBound(x.at, zone); return { ...x, when: w && !("bad" in w) ? w : null }; });
          const o = orderByWhen(withWhen, (x) => String(x.ref));
          /** @type {Array<SourceLaneItem & { when: When | null }>} */
          const all = [...o.placed, ...o.nowhere.map(/** @returns {SourceLaneItem & { when: When | null }} */ (x) => ({ ...x, placed_nowhere: true }))];
          return { source: s.module, items: all.slice(0, cap).map(({ when, ...x }) => x),
                   truncated: all.length > cap || (isObj(got) && got.truncated === true) };
        } catch (e) { return { source: s.module, error: String(e && e.message || e).slice(0, 200) }; }
      }) };
    }
    if (want.includes("dated") && audience !== "public") {
      const d = this.#datedLane(shas, from, to, limit, viewer);
      if ("bad" in d) return refuse("BAD_DATE", d.bad);
      answer.dated = d;
    }
    return answer;
  }
  /* R53: the dated facts of `shas` as `datedFactsFor` answers each, in R31's order of their stated dates (R29: an order
     the dates do not settle shown so, a fact whose date cannot be placed listed apart), answered and counted only to a
     viewer who may see the fact's capture (R40); a capture not held and one hidden contribute nothing, answered alike. */
  /** @param {string[]} shas @param {unknown} from @param {unknown} to @param {unknown} limit @param {unknown} viewer @returns {DatedLane | { bad: string }} */
  #datedLane(shas, from, to, limit, viewer) {
    const sees = this.#seer(viewer);
    /** @type {DatedItem[]} */
    const items = [];
    for (let i = 0; i < shas.length; i += SLICE) {
      const part = shas.slice(i, i + SLICE);
      for (const r of /** @type {DatedFactRow[]} (R2: own dated_facts table) */ (this.#rows(`SELECT * FROM dated_facts WHERE capture_sha IN (${part.map(() => "?").join(",")}) ORDER BY extent, source_row, kind, value`, ...part))) {
        if (!sees(r.bundle_id)) continue;
        let w = null;
        try { w = whenOf({ value: r.value, precision: r.precision, zone: r.zone, upper_bound: r.upper_bound }); } catch { w = null; }
        items.push({ ...this.#factView(r, viewer), when: w && (w.start || w.end) ? w : null });
      }
    }
    const r = this.#range(items.filter((i) => i.when), from, to);
    if (r.items === undefined) return { bad: r.bad };
    return this.#bounded([...r.items, ...items.filter((i) => !i.when)], limit, (i) => i.dated_fact_id);
  }
  /* R50: what the timeline screen draws for each world item without reading each event: its participants as R26
     answers them (superseded rows left out, at most ITEM_PARTICIPANTS_MAX, with the total), and the grade of its
     governing attestation, or null with why for an item placed nowhere. Only what the viewer may see is answered or
     counted (R40). Answers, for each event id, a function of its item (whose `when` says whether it is placed). */
  /** @param {string[]} eventIds @param {unknown} viewer @returns {Map<string, (item: EventItem) => Drawn>} */
  #drawn(eventIds, viewer) {
    const gov = this.#governingMany(eventIds), sees = this.#seer(viewer);
    /** @type {Map<string, ResolutionView[]>} */
    const memo = new Map();
    /** @type {Map<string, (item: EventItem) => Drawn>} */
    const out = new Map();
    for (const id of eventIds) {
      const atts = this.#visibleAttestations(id, viewer);
      const attById = new Map(atts.map((a) => [Number(a.attestation_id), a]));
      const live = this.#rows(`SELECT * FROM event_participants WHERE event_id=? AND superseded_by IS NULL ORDER BY participant_id`, id)
        .map((p) => /** @type {ParticipantRow} (R2: own event_participants table) */ (p)).filter((p) => attById.has(Number(p.attestation_id)));
      const participants = live.slice(0, ITEM_PARTICIPANTS_MAX).map((p) => this.#participantView(p, viewer, attById, memo));
      /* R57: every recorded relation between this event and another, in the order recorded, withdrawn ones marked; a relation whose citation the viewer may not see is not answered (R40) */
      const relations = this.#rows(`SELECT r.kind, r.from_event, r.to_event, r.withdrawn_at, a.bundle_id FROM event_relations r JOIN event_attestations a ON a.attestation_id = r.attestation_id
                                    WHERE r.from_event=? OR r.to_event=? ORDER BY r.relation_id`, id, id)
        .map((r) => /** @type {{ kind: string, from_event: string, to_event: string, withdrawn_at: string | null, bundle_id: string | null }} (R2: own event_relations and event_attestations tables) */ (r))
        .filter((r) => sees(r.bundle_id)).map((r) => ({ kind: r.kind, other: r.from_event === id ? r.to_event : r.from_event, withdrawn: r.withdrawn_at != null }));
      const g = gov.get(id);
      out.set(id, (item) => {
        const placed = !!item.when && g && attById.has(Number(g.attestation_id));
        return { participants, relations, participants_total: live.length, participants_truncated: live.length > ITEM_PARTICIPANTS_MAX,
                 grade: placed ? g.grade ?? null : null,
                 ...(placed ? {} : { grade_why: item.why && item.why.key === "events.why.cache_stale"
                   ? reason("events.why.grade_time_unread")
                   : reason("events.why.grade_placed_nowhere") }) };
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
    /** @type {Map<string, Reach>} */
    const byEvent = new Map();
    for (let i = 0; i < shas.length; i += SLICE) {
      const part = shas.slice(i, i + SLICE);
      for (const a of this.#rows(`SELECT event_id, bundle_id FROM event_attestations WHERE serves='event' AND capture_sha IN (${part.map(() => "?").join(",")})`, ...part)
        .map((row) => /** @type {{ event_id: string, bundle_id: string | null }} (R2: own event_attestations table) */ (row)))
        if (sees(a.bundle_id) && !byEvent.has(a.event_id)) byEvent.set(a.event_id, { parts: [], concerns: false });
    }
    return this.#itemsFor(byEvent, viewer, null);
  }

  /* An event of the set, with the events within it and those that concern it. */
  /** @param {string} eventId @param {unknown} viewer @returns {EventItem[]} */
  #eventsAround(eventId, viewer) {
    const id = this.#resolve(eventId);
    if (!id) return [];
    /** @type {Map<string, Reach>} */
    const byEvent = new Map([[id, { parts: [], concerns: false }]]);
    for (const r of this.#rows(`SELECT from_event FROM event_relations WHERE to_event=? AND kind='within' AND withdrawn_at IS NULL`, id)
      .map((row) => /** @type {{ from_event: string }} (R2: own event_relations table) */ (row)))
      byEvent.set(r.from_event, { parts: [], concerns: false });
    for (const c of this.#rows(`SELECT event_id FROM event_concerns WHERE end_id=?`, id).map((row) => /** @type {ConcernRow} (R2: own event_concerns table) */ (row)))
      byEvent.set(c.event_id, { parts: [], concerns: true });
    return this.#itemsFor(byEvent, viewer, null);
  }

  /* R31: the order two events' whens give, `{answer, why?, stale?}`, from their dates alone. */
  /** @param {string} ia @param {string} ib
   *  @returns {{ answer: "before" | "after", why?: undefined, stale?: undefined } | { answer: "undetermined", why: Reason | string, stale?: true }} */
  #datedOrder(ia, ib) {
    const wa = this.#whenRead(ia), wb = this.#whenRead(ib);
    if (wa.when === "undetermined" || wb.when === "undetermined") return { answer: "undetermined", why: reason("events.why.cache_stale"), stale: true };
    const s = sequenceOf(wa.when, wb.when);
    return typeof s === "string" ? { answer: s } : { answer: "undetermined", why: s.why };
  }
  /* R51: the standing `precedes` relations joining `ia` and `ib` directly that `viewer` may see, oldest first, each with
     the order it states (`before`: `ia` came first) and its two grades. Never a chain. */
  /** @param {string} ia @param {string} ib @param {unknown} viewer
   *  @returns {{ relation_id: number, from: string, to: string, answer: "before" | "after", grade: RelationGrades }[]} */
  #citedOrders(ia, ib, viewer) {
    const sees = this.#seer(viewer);
    return this.#rows(`SELECT r.*, a.bundle_id FROM event_relations r JOIN event_attestations a ON a.attestation_id = r.attestation_id
                       WHERE r.kind='precedes' AND r.withdrawn_at IS NULL AND ((r.from_event=? AND r.to_event=?) OR (r.from_event=? AND r.to_event=?))
                       ORDER BY r.relation_id`, ia, ib, ib, ia)
      .map((r) => /** @type {RelationRow & { bundle_id: string | null }} (R2: own event_relations and event_attestations tables) */ (r)).filter((r) => sees(r.bundle_id))
      .map((r) => ({ relation_id: Number(r.relation_id), from: r.from_event, to: r.to_event,
                     answer: r.from_event === ia ? "before" : "after", grade: this.#relationView(r, viewer).grade }));
  }

  /** R31, R51: before, after or undetermined with why; computed on each read, never stored. Where the dates leave the
   *  order undetermined, a standing cited `precedes` relation between the two answers it, `basis: "cited"`; where the
   *  dates settle it, they govern and each such relation is answered beside, agreeing or not.
   *  @param {{ a?: unknown, b?: unknown, viewer?: unknown }} [args]
   *  @returns {SequenceAnswer} */
  sequence({ a, b, viewer = "class:admin" } = {}) {
    const ia = this.#resolve(a), ib = this.#resolve(b);
    if (!ia || !ib) return noSuchEvent(!ia ? a ?? null : b ?? null);
    const d = this.#datedOrder(ia, ib);
    /** @type {{ ok: true, a: string, b: string }} */
    const base = { ok: true, a: ia, b: ib };
    if (d.stale) return { ...base, answer: "undetermined", why: d.why };
    const cited = this.#citedOrders(ia, ib, viewer);
    if (d.answer !== "undetermined")
      return { ...base, answer: d.answer, basis: "dates",
               ...(cited.length ? { cited: cited.map(({ answer, ...c }) => ({ ...c, agrees: answer === d.answer })) } : {}) };
    if (!cited.length) return { ...base, answer: "undetermined", why: d.why };
    const ids = cited.map((c) => c.relation_id);
    if (new Set(cited.map((c) => c.answer)).size > 1)
      return { ...base, answer: "undetermined", why: reason("events.why.cited_orders_disagree"), relation_ids: ids, dates_why: d.why };
    const c = cited[0];
    return { ...base, answer: c.answer, basis: "cited", relation_id: c.relation_id, grade: c.grade, relation_ids: ids,
             dates_why: d.why, says: word("events.says.cited_relation_states") };
  }

  /** R32: who a communication, issuance or meeting was sent to, copied to, or who was present: never who knew or saw.
   *  @param {{ eventId?: unknown, viewer?: unknown }} [args] */
  whoWasSent({ eventId, viewer = null } = {}) {
    const r = this.readEvent({ eventId, viewer });
    if (!r.ok || !r.found) return r;
    if (!["communication", "issuance", "meeting"].includes(r.event.kind))
      return refuse("NOT_A_COMMUNICATION", localize("events.index.who_was_sent_something_is", "who was sent something is read of a communication, an issuance or a meeting"));
    /** @type {Record<string, string>} */
    const WORDS = { sender: word("events.sent.by"), recipient: word("events.sent.to"), copied: word("events.sent.copied"), present: word("events.sent.present") };
    const list = r.event.participants.filter((p) => !p.superseded && WORDS[p.role])
      .map((p) => ({ entity_id: p.entity_id, role: p.role, words: WORDS[p.role], attestation: r.event.attestations.find((a) => a.attestation_id === p.attestation_id) || null }));
    return { ok: true, event_id: r.event.event_id, kind: r.event.kind, participants: list,
             detail: word("events.sent.detail") };
  }

  /** R33: an entity's statements and communications in R31's order.
   *  @param {{ entity?: unknown, from?: unknown, to?: unknown, limit?: unknown, viewer?: unknown }} [args]
   *  @returns {StatementsAnswer} */
  statementsOf({ entity, from = null, to = null, limit = null, viewer = null } = {}) {
    if (!said(entity)) return noEntity(localize("events.index.statements_are_read_for_one", "statements are read for one registered subject, named by its id"));
    const items = this.#eventsOfEntity(entity, viewer, { kinds: ["statement", "communication"], roles: ["speaker", "sender", "author", "actor"] });
    const r = this.#range(items, from, to);
    if (r.items === undefined) return refuse("BAD_DATE", r.bad);
    const b = this.#bounded(r.items, limit);
    return { ok: true, entity, count: b.items.length + b.placed_nowhere.length, statements: b.items, placed_nowhere: b.placed_nowhere, limit: b.limit, truncated: b.truncated };
  }

  /** R34: the stage of the profile's flow the proceeding's held events reach on `at`, or undetermined with why.
   *  @param {{ proceeding?: unknown, at?: unknown, viewer?: unknown }} [args] */
  proceedingStatusAt({ proceeding, at, viewer = null } = {}) {
    if (!said(proceeding)) return noEntity(localize("events.index.a_proceeding_s_status_is", "a proceeding's status is read by its entity id"));
    const ents = this.#ents;
    if (!ents.has(proceeding)) return noSuchEntity(proceeding);
    const e = ents.readEntity({ entityId: proceeding, viewer: "class:admin" });
    if (!e || !e.entity || e.entity.kind !== "proceeding")
      /* R52 (K231): the one site minting NOT_A_PROCEEDING is entities' (its R53) */
      return notAProceeding(localize("events.index.status_as_of_a_date", "status as of a date is read of an entity of kind proceeding"), { entity_id: proceeding });
    const und = (why, extra = {}) => ({ ok: true, proceeding, at: at ?? null, stage: "undetermined", why, ...extra });
    const facet = typeof ents.proceedingOf === "function" ? ents.proceedingOf(proceeding) : (e.entity.proceeding || null);
    const kind = facet && facet.kind;
    if (!kind) return und(localize("events.und.proceeding_kind_held", "the proceeding's kind is not held, so no flow can be read for it"));
    const flows = this.view().proceeding_flows;
    const flow = Array.isArray(flows) ? flows.find((f) => f && f.kind === kind) : isObj(flows) ? flows[kind] : null;
    if (!flow || !Array.isArray(flow.stages)) return und(localize("events.und.active_profile_holds", "no active profile holds a flow for proceedings of kind {kind}", { kind: String(kind) }));
    const point = spanOfBound(at, this.zone());
    if (!point || "bad" in point) return refuse("BAD_DATE", point && "bad" in point ? point.bad : localize("events.index.a_status_is_read_as", "a status is read as of a date"));
    const events = this.#eventsOfEntity(proceeding, viewer);
    let reached = null, rests = [], open = [];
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
    return { ok: true, proceeding, at, kind, stage: reached.stage.stage, label: reached.stage.label,
             rests_on: rests.filter((x) => x.stage === reached.stage.stage), citation: flow.citation ?? null };
  }

  /** R43: an act of discretion or a waiver, held as an event with its facet (`uses.mjs`). @param {Record<string, unknown>} [args] */
  recordDiscretion(args = {}) { return recordDiscretion(this.#kernel(), args); }
  /** R44: an accreditation or certification assessment, with the standards it found unmet. @param {Record<string, unknown>} [args] */
  recordAssessment(args = {}) { return recordAssessment(this.#kernel(), args); }
  /** R45: a use recorded wrongly, withdrawn and still readable. @param {Record<string, unknown>} [args] */
  withdrawUse(args = {}) { return withdrawUse(this.#kernel(), args); }
  /** R46: the held uses a viewer may see, filtered, in R31's order: a population, never a census. @param {Record<string, unknown>} [args] */
  usesOf(args = {}) { return usesOf(this.#kernel(), args); }

  /** R49: who recorded each row this module holds that cites an extent of a capture; an in-process read, no arm of R36. @param {Record<string, unknown>} [args] */
  recordedBy(args = {}) { return recordedBy(this.#kernel(), args); }

  /* R45: an entity's label as the reader may read it, else its id. */
  /** @param {unknown} entityId @param {unknown} viewer */
  #entityLabel(entityId, viewer) {
    try {
      const e = this.#ents.readEntity({ entityId, viewer });
      return e && e.entity && said(e.entity.label) ? e.entity.label : entityId;
    } catch { return entityId; }
  }

  /** R35: this owner's connections at a node (connection-grammar's contract). @param {unknown} args */
  neighbours(args) { return neighboursOf(this.#kernel(), args); }

  /* R35 (T37-11): what the owner's read may keep between calls, or null when nothing may be kept: inside a transaction
     (record-core R66: `afterCommit` runs at once only outside one), since what it read may yet be rolled back, or when
     the store cannot say whether it changed. It is emptied whenever the connection has changed a row since it was
     filled (SQLite's `total_changes()`, any module's write), and when it grows past its bound. */
  #keptNow() {
    let outside = false;
    try { this.#record.afterCommit(() => { outside = true; }); } catch { return null; }
    if (!outside) return null;
    let n;
    try { n = Number(this.#one(`SELECT total_changes() AS n`)?.n); } catch { return null; }
    if (!Number.isFinite(n)) return null;
    const c = this.#kept;
    if (c.stamp !== n || c.answers.size + c.pending.size > KEPT_MAX) { c.stamp = n; c.zone = undefined; c.answers.clear(); c.sets.clear(); c.pending.clear(); }
    return c;
  }

  /** R22–R25: the machine's writes from a followed body's Legistar capture (`follow.mjs`). @param {Record<string, unknown>} [args] */
  followedImport(args = {}) { return followedImport(this.#kernel(), args); }
  /** R38: a followed proceeding's register rows as filing and order events (`follow.mjs`). @param {Record<string, unknown>} [args] */
  followedRegister(args = {}) { return followedRegister(this.#kernel(), args); }

  /* What the following and owner files reach, and nothing else. */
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
      order: (/** @type {readonly { when: When | null, event_id: string }[]} */ items) => orderByWhen(items, (i) => i.event_id), facet: (id, v) => { const x = this.#eventView(id, v); return x ? x.use || null : null; },
      mint: ({ bundleId, captureSha, extent, by }) => {
        const c = this.#content;
        try { const r = c && typeof c.mint === "function" ? c.mint({ bundleId, captureSha, extent, mintedBy: stamp(by) || "class:daemon" }) : null; return r && r.ok ? r.content_id : null; }
        catch { return null; }
      },
      passageText: (id) => { const c = this.#content; try { return c && typeof c.passageText === "function" ? c.passageText(id) : null; } catch { return null; } },
    };
  }
}

/* R36 (K1122): the route arms this module answers, spread into the plane's op map. `url` carries the control plane's
   stamps (`viewer`, `by`); `body` the act's arguments, whose `by` the control plane stamps. One append site per act. */
export function eventsOps(ev, url, body) {
  const q = (k) => url.searchParams.get(k);
  /* the author is the url's stamp alone: a body's own `by` is never read, and an act with no stamp has no author */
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
    timeline: () => ev.timeline({ set: q("set"), captures: q("captures") ?? (body && body.captures) ?? null, from: q("from"), to: q("to"), lanes: q("lanes") ? q("lanes").split(",") : null,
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
