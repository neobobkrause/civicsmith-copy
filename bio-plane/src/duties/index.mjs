/* duties — the one obligation object (requirements: `build/requirements/duties.md`; plan T33-35; K1431, K1440 as
 * amended by K1453, K1442, K1443, K1444, K1447, K1466, K1470, K1505 (12)). Who owes what, to whom, by when, under which
 * authority. A duty `DUT-` is a duty, a prohibition or a power, held from its source at its version and adopted by a
 * member's act (R1–R8). Its occurrences are derived on read from its trigger, its source in force and the events that
 * meet it (R9–R12); each change of an occurrence's state is recorded, append-only (R13, R14). "Overdue" raises a
 * question, never a violation (R11). Powers are read as the instruments that grant them (R15), and linked to the events
 * that use them (R27). A policy's own review date is held as the body's commitment, an overdue review "Noticed" (R28);
 * an organisation's own policy becomes a duty only where K1440 allows (R29). (T35-34: K1713, K1740, K1799.)
 *
 * No place is named here (R23): the response vocabulary, the rules and the calendar are the active jurisdiction
 * profiles' data, read through the view. No due date is stored (R21): `civil-time` computes it on every read, and
 * nothing here reads "now" for a state: every derivation takes its caller's `asOf` (R9).
 *
 * REACHED as `dutiesOf(host, deps)` (K61): one instance per host, created on the first call with `deps`, which creates
 * and declares its tables (R22) and registers its store gates (R21) and its connection owner (R18). `deps`:
 *   record, membership     the real modules on the same host unless a test passes its own.
 *   entities, standards, events, lines, money, provenance, content
 *                          the services of the modules this one uses, as their requirements state them; `plane` wires
 *                          the real ones (T33-90). A service a call needs and does not have answers undetermined.
 *   localFacts             `local-facts` on the same host (default: its factory, reached on first use), whose
 *                          `governingView()` (its R12) is the view R5 and R30 read: the active profiles combined, with
 *                          the group's confirmed rules added (T45; N858).
 *   view()                 a test's own view in place of `local-facts.governingView` (absent in the plane).
 *   registry               connection-grammar's registry (default: the plane's default registry).
 *   factOf(entry)          a calendar entry's status on this instance (`local-facts`' R2, as `civil-time` R9 takes it;
 *                          plane wires it), so a disputed or corrected closure list moves the due date.
 *   now(), clockMs()       the module's clock for act stamps (an ISO instant) and the transitions' time budget.
 *
 * A read as `INTERNAL` (the scheduler's consumer, an act's own checks) reaches every other module as `SYSTEM_VIEWER`
 * (`class:daemon`, which membership R43 lets see every bundle), never as the symbol itself, which no other module
 * knows (N581): so a law's in-force answer, an event and a registered source's items are read whole (R8, R9, R16). */

import { isMachineIdentity } from "../record-grammar/actors.mjs";
import { canonicalJson, isHypothesisId, sha256HexSync, ISO_TS_RE } from "../record-grammar/index.mjs";
import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, listenerRefusal, MODULE_ORDER } from "../membership/index.mjs";
import { noSuchEntity, noEntity, entitiesOf } from "../entities/index.mjs";
import { noSuchStandard, standardsOf } from "../standards/index.mjs";
import { noSuchEvent, eventsOf } from "../events/index.mjs";
import { linesOf, reasonText } from "../lines/index.mjs";
import { noSuchFact, moneyOf } from "../money/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { contentOf, checkContentExtent } from "../content/index.mjs";
import { localFactsOf } from "../local-facts/index.mjs";
import { noSha } from "../extraction/index.mjs";
import { OBSERVATION_LEVELS } from "../observation-log/index.mjs";
import { compare, bounds, due as civilDue, overdueOn, expandRecurrence, isCalendarDate, validAt as civilValidAt } from "../civil-time/index.mjs";
import { defaultRegistry, derivedId, BOUNDS } from "../connection-grammar/index.mjs";
import { relate } from "../calc-grammar/index.mjs";
import { combine as combineProfiles, governingZone } from "../../../jurisdictions/index.mjs";
import { DUTIES_CHECKS, refusal, reasonWords } from "./checks.mjs";
import { DUTIES_TABLES, migrateDuties } from "./schema.mjs";
import { MODALITIES, SOURCE_KINDS, TRIGGER_KINDS, BASIS_KINDS, OCCURRENCE_STATES, PUBLIC_KINDS, ORGANISATION_KINDS,
         ACTING_LINES, LEVEL_SEARCHED, CONNECTION_KINDS as KIND_VOCAB, OCCURRENCE_KEY_RE, USE_KINDS, NOTICED, STATED_BASIS } from "./vocab.mjs";
import { word, localize } from "../setup-words/index.mjs";

/* ---- the kinds this module's interface states (S4) ---- */

/** @import { SqlValue, JsonValue, JsonRecord, RecordCore, GateRefusal, MintExhausted } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { ListenerRefused } from "../member-roster/index.mjs" */
/** @import { Lines } from "../lines/index.mjs" */
/** @import { ProvenanceService } from "../provenance/index.mjs" */
/** @import { Registry, NeighboursArgs } from "../connection-grammar/index.mjs" */
/** @import { Relation, Undetermined as CalcUndetermined, Refusal as CalcRefusal } from "../calc-grammar/decimal.mjs" */
/** @import { When, DateTime, FactOf, Reason, Due, RuleDue, RuleUndetermined, BasisOf, StatedDue, RuleTrace, StatedTrace, Refusal as CivilRefusal, Undetermined, Lead } from "../civil-time/kinds.mjs" */
/** @import { Validity } from "../civil-time/values.mjs" */
/** @import { Deadline, Vocabulary, TimeZone } from "../../../jurisdictions/types.mjs" */
/** @import { DutiesRefusal, OccurrenceReason } from "./checks.mjs" */
/** @import { NoShaRefusal } from "../extraction/checks.mjs" */
/** @import { Why } from "../standards/index.mjs" */


/** The store's SQL handle this module uses (`storage.sql`, or a test's stand-in).
 *  @typedef {{ exec(query: string, ...bindings: unknown[]): Iterable<{ readonly [column: string]: string | number | bigint | null }, undefined, undefined>, readonly databaseSize?: number }} SqlHandle */
/** The storage a Durable Object hands in: its SQL handle, and its transaction where it has one.
 *  @typedef {{ sql: SqlHandle, transactionSync?: <T>(fn: () => T) => T, storage?: undefined }} DutiesStorage */
/** The host this module is reached on (K61): a Durable Object state. @typedef {{ storage: DutiesStorage }} DutiesHost */

/** A `duty_proposals` row (own channel). @typedef {{ proposal_id: number, fields_json: string, proposed_by: string,
 *    why: string | null, at: string, adopted_duty: string | null }} ProposalRow */
/** A `duties` row (own channel). @typedef {{ duty_id: string, modality: string, obligor: string, obligee: string | null,
 *    enforcer: string | null, arising_in: string | null, version: number, adopted_by: string, adopted_at: string,
 *    clause: string, proposal_id: number | null, withdrawn_at: string | null, withdrawn_by: string | null,
 *    withdraw_reason: string | null }} DutyRow */
/** A `duty_versions` row (own channel). @typedef {{ duty_id: string, version: number, fields_json: string,
 *    reason: string | null, by_member: string, at: string }} VersionRow */
/** A `duty_matches` row (own channel). @typedef {{ seq: number, duty_id: string, occurrence_key: string,
 *    event_id: string | null, exception: number | null, reason: string, by_member: string, at: string }} MatchRow */
/** A `duty_transitions` row (own channel). @typedef {{ seq: number, duty_id: string, occurrence_key: string,
 *    state: string, as_of: string, at: string, cause: string, evidence_json: string | null, by_member: string }} TransitionRow */
/** A `duty_use_links` row (own channel). @typedef {{ seq: number, duty_id: string, event_id: string, act: string,
 *    reason: string, by_member: string, at: string }} UseLinkRow */
/** R3: a duty adopted. @typedef {{ ok: true, duty_id: string, version: 1, adopted_by: string, at: string, clause: string,
 *    proposal_id: number | null, tracked: true }} Adopted */
/** R2, R3: what an adoption or a declaration answers. @typedef {DutiesRefusal | ProviderRefusal | GateRefusal | MintExhausted | Adopted} AdoptAnswer */
/** R6: a duty revised. @typedef {{ ok: true, duty_id: string, version: number, prior_version: number, by: string, at: string, reason: string }} Revised */
/** R6: what a revision answers. @typedef {DutiesRefusal | ProviderRefusal | NoSuchDuty | GateRefusal | Revised} ReviseAnswer */
/** R6: a duty withdrawn, or already withdrawn. @typedef {{ ok: true, duty_id: string, withdrawn_at: string, withdrawn_by: string, reason: string }
 *    | { ok: true, already: true, duty_id: string, withdrawn_at: string, withdrawn_by: string | null }} Withdrawn */
/** R6: what a withdrawal answers. @typedef {DutiesRefusal | NoSuchDuty | Withdrawn} WithdrawAnswer */
/** R8: a duty's source in force at a date, as `standards.inForceAt` answers it, or undetermined with why.
 *  @typedef {{ state: JsonValue, why: JsonValue | Why, version?: JsonValue }} InForce */
/** R7: one version of a duty, kept. @typedef {{ version: number, fields: DutyFields | null, reason: string | null, by: string, at: string }} VersionView */
/** R7: a duty's proposal, with its label. @typedef {{ proposal_id: number, by: string, machine_work: boolean, state: string, why: string | null, at: string }} ProposalView */
/** R7: a duty as read: its fields, versions, proposal, adoption, withdrawal, `in_force` at the date, and its uses (a power).
 *  @typedef {DutyFields & { duty_id: string, version: number, versions: VersionView[], proposal: ProposalView | null,
 *    adoption: { by: string, at: string, clause: string }, withdrawn: Withdrawal | null, in_force: InForce & { date: string },
 *    words: string, uses?: number }} DutyView */
/** R6: a withdrawal, as read. @typedef {{ at: string, by: string | null, reason: string | null }} Withdrawal */
/** R7: what `readDuty` answers. @typedef {DutiesRefusal | { ok: true, found: false, duty_id: string } | { ok: true, found: true, duty: DutyView }} ReadDutyAnswer */
/** R7: what `dutiesOf` reads: the entity, its place (`obligor`, `obligee` or `enforcer`), the date, the bound, the viewer.
 *  @typedef {{ entity?: Given, as?: Given, at?: Given, limit?: Given, viewer?: Viewer }} DutiesOfArgs */
/** R7: what `dutiesOf` answers. @typedef {ProviderRefusal | { ok: false, reason: "BAD_PLACE", detail: string }
 *    | { ok: true, entity: string, as: string, duties: DutyView[], count: number, limit: number, truncated: boolean }} DutiesOfAnswer */
/** R27: the uses of every power, read once per call and shared. @typedef {{ scan?: UsesScan }} UseMemo */
/** R16, R12: a duty as a registered listener is handed it: its id, version and fields. @typedef {DutyFields & { duty_id: string, version: number }} ListenedDuty */
/** R16: what a trigger source is asked: the duty, the window and the reader's stamp. @typedef {{ duty: ListenedDuty, from: Given, to: Given, viewer: Given }} TriggerSourceArgs */
/** R16, R23: an item a trigger source answers: its reference, date and label; the group's own checkpoint is skipped.
 *  @typedef {{ ref?: JsonValue, date?: JsonValue, label?: JsonValue, group_checkpoint?: JsonValue }} TriggerItem */
/** R12: what an evidence source is asked. @typedef {{ duty: ListenedDuty, occurrence: { key: string, trigger: OccTrigger, due: OccDue }, viewer: Given }} EvidenceArgs */
/** R12: measured evidence an evidence source answers, and when it was measured. The evidence is the source's own (a
 *  calculation output, `calculations` R19), cited unread and handed back as it came. @typedef {{ when?: JsonValue, evidence?: object | JsonValue }} EvidenceItem */
/** R9: a trigger instance in the window. @typedef {{ kind: string, ref: Given, date: DateRead, label?: Given, source?: string }} Instance */
/** R9, R16: a source that could not be read in full. @typedef {{ source: string, error: string | Reason, truncated?: true }} SourceError */
/** R9, R18: a due computed by `civil-time`. @typedef {(RuleDue & BasisOf) | StatedDue} DueHeld */
/** R9, R33: a due left undetermined, with why and its member-facing code.
 *  @typedef {{ undetermined: true, why: string | Reason, rc: string, basis_kind?: string, law_set?: boolean, candidates?: string[] }
 *    | (RuleUndetermined & BasisOf & { rc: string }) | (CivilRefusal & { rc: string }) | (CivilRefusal & BasisOf & { rc: string })} DueOpen */
/** R9: an instance's due. @typedef {DueHeld | DueOpen} DueRead */
/** What `civil-time.due` answers. @typedef {((RuleDue | RuleUndetermined | CivilRefusal) & BasisOf) | StatedDue | CivilRefusal} CivilDue */
/** What `civil-time.validAt` answers when the date asked does not settle it. @typedef {Undetermined | CivilRefusal} ValidUndetermined */
/** R10, R33: an occurrence's state and why; an undetermined one with its reason's code.
 *  @typedef {{ state: "undetermined", why: string | Reason, rc: string } | { state: "met" | "met_late" | "pending" | "overdue" | "discharged", why: string }} OccState */
/** R9: an occurrence's trigger. @typedef {{ kind: string, ref: Given, date: DateRead, source?: string, label?: Given }} OccTrigger */
/** R9, R18: an occurrence's due: undetermined with why, or its date, basis kind and trace.
 *  @typedef {{ undetermined: true, why: string | Reason } | { date: Due | When, basis_kind: string, law_set: boolean,
 *    trace: RuleTrace | StatedTrace, extension?: { due: Due, when: string | null, citation: string | null } }} OccDue */
/** R10, R12: an occurrence's evidence: a held exception, a matched event, or measured evidence (or its source's error).
 *  @typedef {{ kind: "exception", exception: JsonValue | null, by: string, at: string, reason: string }
 *    | { kind: "event", event_id: string, when: DateRead, by: string, at: string, reason: string, corrects: number[] }
 *    | { kind: "measured", source: string, error: string }
 *    | { kind: "measured", source: string, evidence: object | JsonValue, when: When | null, says: string }} OccEvidence */
/** R9, R11: how an occurrence was derived. @typedef {{ source_in_force: InForce, trigger_date: DateRead, due_date: Due | When | null,
 *    basis_kind: string | undefined, law_set: boolean, level_searched: string, level_says: string | null }} Derivation */
/** R9–R14, R28, R33: an occurrence as derived on read: its key, trigger, due, evidence and recorded transitions, how it
 *  was derived, its state and why, an undetermined one's reason, and an overdue one's question (a review's "Noticed").
 *  @typedef {{ key: string, trigger: OccTrigger, due: OccDue, evidence: OccEvidence[], transitions: TransitionView[],
 *    derivation?: Derivation, state?: string, why?: string | Reason, reason?: OccurrenceReason | null, label?: string,
 *    question?: string }} Occurrence */
/** R9: a duty's occurrences in a window, the sources that could not be read, and its withdrawal.
 *  @typedef {{ occurrences: Occurrence[], source_errors: SourceError[], withdrawn: Withdrawal | null }} Derived */
/** R9: what `occurrencesOf` reads. @typedef {{ dutyId?: Given, asOf?: Given, from?: Given, to?: Given, viewer?: Viewer }} OccurrencesArgs */
/** R9: what `occurrencesOf` answers. @typedef {DutiesRefusal | NoSuchDuty | (Derived & { ok: true, duty_id: string, version: number,
 *    as_of: string, from: Given, to: Given })} OccurrencesAnswer */
/** R13, R14: a recorded transition, as read. @typedef {{ duty_id: string, occurrence_key: string, state: string, as_of: string,
 *    at: string, cause: string, evidence: JsonValue, by: string, seq: number }} TransitionView */
/** R12: an event or a held exception matched to an occurrence. @typedef {{ ok: true, duty_id: string, occurrence_key: string,
 *    event_id: Given, exception: number | null, by: string, at: string, reason: string }} Matched */
/** R12: what `matchEvent` answers. @typedef {DutiesRefusal | ProviderRefusal | NoSuchDuty | GateRefusal | Matched} MatchAnswer */
/** R13: the scheduler's slice recorded. @typedef {{ ok: true, as_of: string, duties_read: number, recorded: number,
 *    cursor: string | null, done: boolean }} TransitionsRecorded */
/** R13: what `recordTransition` answers. @typedef {DutiesRefusal | NoSuchDuty | GateRefusal | { ok: true, duty_id: string,
 *    occurrence_key: string, state: string, as_of: string, at: string, by: string }} TransitionAnswer */
/** R15, R27: an instrument a power rests on, as `standards` holds it. @typedef {{ kind: JsonValue, standard: JsonValue, portion: JsonValue,
 *    cite: JsonValue, instrument: JsonValue }} Instrument */
/** R15: a power held. @typedef {{ duty_id: string, performance: Performance | undefined, instrument: Instrument | null,
 *    delegation: Instrument | null, in_force: InForce, uses: number }} PowerItem */
/** R15: what `powersOf` answers. @typedef {ProviderRefusal | DutiesRefusal | { ok: true, office: string, at: string, powers: PowerItem[],
 *    undetermined: (PowerItem & { why: JsonValue | Why })[], says: string }} PowersAnswer */

/** R27: every use of a power `events` answers the viewer, and why it could not all be read. @typedef {{ placed: UseRead[],
 *    nowhere: UseRead[], error: JsonValue | null }} UsesScan */
/** R27: an earlier act on a use's link. @typedef {{ act: string, by: string, at: string, reason: string }} UseLinkAct */
/** R27: the governing act on a use's link, and the earlier ones. @typedef {UseLinkAct & { earlier: UseLinkAct[] }} UseLink */
/** R27: whether a use's decider is the power's obligor: true, false, or undetermined with why.
 *  @typedef {{ value: boolean, holding?: SqlValue } | { value: "undetermined", why: string }} DeciderIs */
/** R27: a use of a power. @typedef {{ event_id: unknown, event: UseRead, linked: string[], link?: UseLink,
 *    decider_is_obligor: boolean | "undetermined", decider_why?: string, says: string }} UseItem */
/** R27: what `usesOfPower` reads. @typedef {{ dutyId?: Given, viewer?: Viewer, limit?: Given, from?: Given, to?: Given, after?: Given }} UsesArgs */
/** R27: what `usesOfPower` answers. @typedef {NoSuchDuty | DutiesRefusal | { ok: true, duty_id: string, items: UseItem[],
 *    placed_nowhere: UseItem[], count: number, limit: number, truncated: boolean, total: number,
 *    undetermined?: { why: JsonValue }, says: string }} UsesAnswer */
/** R27: what a link or an unlink answers. @typedef {DutiesRefusal | NoSuchDuty | ProviderRefusal | GateRefusal
 *    | { ok: true, already: true, duty_id: string, event_id: Given, act: string }
 *    | { ok: true, duty_id: string, event_id: Given, act: string, by: string, at: string, reason: string }} LinkAnswer */
/** R31: a duty arising in a named capture, with its occurrences' states. @typedef {{ duty_id: string, arising_in: string | null,
 *    response_kind: JsonValue | undefined, modality: string | undefined, obligor: string | undefined, performance: Performance | undefined,
 *    time: DutyTime | undefined, occurrences: { key: string, trigger: OccTrigger, due: OccDue, state: string | undefined,
 *    why: string | Reason | undefined }[], source_errors?: SourceError[] }} ArisingDuty */
/** R31: what `dutiesArisingIn` answers. @typedef {DutiesRefusal | { ok: true, captures: string[], as_of: string | null,
 *    duties: ArisingDuty[], count: number, all_met: boolean, partial?: true, undetermined?: { why: string } }} ArisingAnswer */
/** R17: a money fact's figure as `calc-grammar.relate` takes it. @typedef {{ readonly precision: JsonValue, readonly sign: string, readonly currency?: JsonValue,
 *    readonly low?: string, readonly high?: string, readonly value?: string }} Figure */
/** What `calc-grammar.relate` answers. @typedef {Relation | CalcUndetermined | CalcRefusal} RelateAnswer */
/** R17: a comparison of a money fact with a term, a labelled computed fact. @typedef {{ relation: string, why?: unknown, label: string }} Comparison */
/** R17: a money fact set against a term. @typedef {{ entity: string, fact: JsonValue | undefined, term: JsonValue, comparison: Comparison,
 *    question: string }} SetAgainstItem */
/** R17: what `setAgainst` answers. @typedef {DutiesRefusal | NoSuchDuty
 *    | { ok: true, duty_id: string, undetermined: true, why: string, items: SetAgainstItem[] }
 *    | { ok: true, duty_id: string, period: Given, items: SetAgainstItem[], undetermined: { entity: string, why: string }[] }} SetAgainstAnswer */
/** R18: what the registry hands `neighbours`, each read loosely, as `connection-grammar` states them.
 *  @typedef {{ node?: unknown, kinds?: unknown, at?: unknown, page?: unknown, viewer?: unknown, scope?: unknown }} NeighboursIn */
/** R18: a connection this module owns, in connection-grammar's shape. @typedef {{ id: string, kind: string, from: string, to: Given,
 *    owner: string, valid: { from: string | null, to: string | null, precision: string, zone: string },
 *    evidence: { readonly [key: string]: Given }[], grade: { assertion: string, ends: string[] },
 *    derived: { method: string, inputs: Given[], as_of: string | null } | null, undetermined?: { why: string | Reason } }} DutyConnection */
/** R18: what `neighbours` answers. @typedef {{ refused: string, why: string } | { items: DutyConnection[], hub: { set_size: number, why: string } }
 *    | { items: DutyConnection[], next?: number }} NeighboursOut */
/** R19: the request's URL, whose query the arms read. @typedef {{ searchParams: { get(name: string): string | null } }} OpsUrl */
/** R19: one route arm per act and read, by op name.
 *  @typedef {{ dutypropose: () => ProposeAnswer, dutyadopt: () => AdoptAnswer, dutydeclare: () => AdoptAnswer,
 *    dutyrevise: () => ReviseAnswer, dutywithdraw: () => WithdrawAnswer, duty: () => ReadDutyAnswer, dutiesof: () => DutiesOfAnswer,
 *    dutyoccurrences: () => OccurrencesAnswer, dutymatch: () => MatchAnswer, dutytransition: () => TransitionAnswer,
 *    dutytransitions: () => { ok: true, transitions: TransitionView[], count: number }, powersof: () => PowersAnswer,
 *    dutysetagainst: () => SetAgainstAnswer, poweruses: () => UsesAnswer, uselink: () => LinkAnswer, useunlink: () => LinkAnswer,
 *    reviewpropose: () => ProposeAnswer | ExtentRefusal, dutyfromresponse: () => ProposeAnswer | ExtentRefusal | ProposalRead | null,
 *    dutiesarising: () => ArisingAnswer }} DutiesOpsTable */
/** R12, R16, R26: a registration recorded, or `membership.listenerRefusal`'s refusal. @typedef {ListenerRefused | { ok: true, module: string }} ListenerAnswer */
/** R30: a `standards` proposal as this module reads it: its id, kind and the standard it was adopted as; or the refusal.
 *  @typedef {{ id: string, kind: JsonValue, adopted: string | null, refused?: undefined } | { refused: DutiesRefusal | ProposalRead, id?: undefined, kind?: undefined, adopted?: undefined }} StandardProposal */
/** A row about to be written, column to value. @typedef {{ [column: string]: unknown }} WriteRow */

/** A value a caller hands in, as JSON carries it through the door, a member it leaves out reading undefined.
 *  @typedef {string | number | boolean | null | undefined | GivenList | GivenRecord} Given */
/** @typedef {readonly Given[]} GivenList */
/** @typedef {{ readonly [key: string]: Given }} GivenRecord */
/** Who reads: a stamp as the door hands it, or `INTERNAL` (every duty, nothing fenced). @typedef {Given | typeof INTERNAL} Viewer */
/** A duty's fields as a caller hands them (Terms), with the act's own words (`by`, `why`, `clause`, `reason`, ids)
 *  beside them, each read loosely. @typedef {{ readonly [field: string]: Given }} FieldsIn */
/** A duty's fields normalised for storing (`#fields`): only the known keys. @typedef {{ [field: string]: Given }} FieldsOut */
/** A duty's source, as stored (R1). @typedef {{ kind?: string, standard?: string, portion?: string, version?: string,
 *    binds?: string, statement?: string, why?: string, standard_proposal?: string, adopted_from?: string }} DutySource */
/** A duty's trigger, as stored (R1): each kind with the parts R1 checked it holds.
 *  @typedef {{ kind: "event", event_kind?: string, entity?: string } | { kind: "recurrence", rrule: string, dtstart: When, zone?: string }
 *    | { kind: "date", date: string | DateTime } | { kind: "source", source: string }} DutyTrigger */
/** A required response's report and the names its issuer goes by (R30). @typedef {{ standard?: string, issuer?: string[] }} ResponseTo */
/** A duty's time, as stored (R1, K1431). @typedef {{ basis?: string, rule?: string, applies_to?: string, office?: string,
 *    date?: string | DateTime, lead?: JsonValue, why?: string, citation?: string | null, response_to?: ResponseTo }} DutyTime */
/** The funds and entities a restriction's scope names (R17). @typedef {{ funds?: JsonValue[], entities?: JsonValue[] }} Scope */
/** The act a duty owes, as stored (R1, R17). @typedef {{ act?: string, money_facts?: JsonValue[], scope?: Scope,
 *    threshold?: JsonValue }} Performance */
/** A reported status quoted from a held passage (R1, R4). @typedef {{ status?: string, extent?: string }} ReportedStatus */
/** A policy's review (R28). @typedef {{ standard?: string, review_due?: JsonValue, cycle?: JsonValue }} Review */
/** The response a duty was proposed from (R30). @typedef {{ kind?: string, quote?: JsonValue }} DutyResponse */
/** The public body an organisation acts for (R1), as the line or the source names it. @typedef {{ line: unknown, kind: unknown, body: unknown }} ActingFor */
/** A source standard's issuer, a registered entity (R1, R29). @typedef {EntityRead & { entity_id: unknown }} IssuerRead */
/** A refusal another module mints for its own condition: `entities`' NO_SUCH_ENTITY and NO_ENTITY, `standards`'
 *  NO_SUCH_STANDARD, `events`' NO_SUCH_EVENT, `money`'s NO_SUCH_FACT, `extraction`'s NO_SHA (K1569).
 *  @typedef {{ ok: boolean, reason: string, code: string, detail: string }} ProviderRefusal */
/** A duty's fields as this module stores them in `fields_json` (own channel), each checked by R1 when it was written.
 *  @typedef {{ modality?: string, obligor?: string, obligee?: string, enforcer?: string, observed_by?: string,
 *    arising_in?: string, project?: string, performance?: Performance, source?: DutySource, trigger?: DutyTrigger,
 *    time?: DutyTime, exceptions?: JsonValue[], reported_status?: ReportedStatus[], delegation?: DutySource,
 *    review?: Review, response?: DutyResponse }} DutyFields */

/** The governing view as this module reads it (jurisdictions' `View`): its deadlines, vocabulary and zone.
 *  @typedef {{ readonly deadlines?: Deadline[], readonly vocabulary?: Vocabulary, readonly time_zone?: TimeZone }} ViewRead */
/** An undetermined date, with why (a sentence, or the reason `events` gave). @typedef {{ undetermined: true, why: JsonValue }} Undet */
/** A date as this module hands it to `civil-time`, or none, or undetermined. @typedef {When | Undet | null} DateRead */

/** An entity as `entities.readEntity` answers it, each member read loosely (unconverted provider).
 *  @typedef {{ kind?: JsonValue, sector?: JsonValue, label?: JsonValue, entity_id?: JsonValue }} EntityRead */
/** The entities services this module reads (unconverted provider).
 *  @typedef {{ readEntity(args: { entityId: string, viewer: string }): ({ ok?: JsonValue, found?: JsonValue, entity?: EntityRead | null } | null | undefined) }} EntitiesServices */
/** A standard as `standards.standardRead` answers it, each member read loosely (unconverted provider).
 *  @typedef {{ ok?: JsonValue, kind?: JsonValue, issuer?: JsonValue, portion?: JsonValue, instrument?: JsonValue, text?: JsonValue,
 *    texts?: unknown, period?: JsonValue, owner?: JsonValue, cite?: JsonValue }} StandardRead */
/** A `standards` proposal as `standardProposalRead` answers it (unconverted provider).
 *  @typedef {{ ok?: JsonValue, proposal?: JsonValue, id?: JsonValue, kind?: JsonValue, adoption?: JsonValue }} ProposalRead */
/** The standards services this module reads (unconverted provider).
 *  @typedef {{ standardRead(args: { id: string, viewer: unknown }): (StandardRead | null | undefined),
 *    bindsAt?: (args: { standard: unknown, body: unknown, date: string, viewer: string }) => ({ ok?: JsonValue, binds?: JsonValue, state?: JsonValue, answer?: JsonValue } | null | undefined),
 *    inForceAt?: (args: { standard: unknown, portion: unknown, date: string, viewer: unknown }) => ({ ok?: JsonValue, state?: JsonValue, why?: JsonValue | Why, version?: JsonValue } | null | undefined),
 *    standardProposalRead?: (args: { proposal: string, viewer: string }) => (ProposalRead | null | undefined) }} StandardsServices */
/** An event as `events` answers it, each member read loosely (`readEvent` and `eventsFor`).
 *  @typedef {{ ok?: JsonValue | undefined, found?: JsonValue | undefined, event?: EventRead | null | undefined, kind?: JsonValue | SqlValue | undefined,
 *    event_id?: JsonValue | undefined, label?: JsonValue | undefined, when?: JsonValue | undefined, why?: JsonValue | undefined,
 *    participants?: JsonValue | undefined, use?: JsonValue | undefined, provision?: JsonValue | undefined }} EventRead */

/** A use of a power as `events.usesOf` answers it, or an event `readEvent` answers: `events` states a use's item as a
 *  record of unknown members, so each member is read as unknown and narrowed where used. @typedef {{ readonly [field: string]: unknown }} UseRead */
/** A page of uses as `usesOf` answers it.
 *  @typedef {{ ok?: JsonValue, detail?: JsonValue, reason?: JsonValue, events?: UseRead[], items?: UseRead[], placed_nowhere?: UseRead[],
 *    truncated?: JsonValue, limit?: JsonValue, next?: JsonValue }} UsesPage */

/** A page of events as `eventsFor` answers it (unconverted provider).
 *  @typedef {{ ok?: JsonValue, detail?: JsonValue, reason?: JsonValue, events?: EventRead[], items?: EventRead[], placed_nowhere?: EventRead[],
 *    truncated?: JsonValue, limit?: JsonValue, next?: JsonValue }} EventsPage */
/** The events services this module reads (unconverted provider).
 *  @typedef {{ readEvent(args: { eventId: string, viewer: unknown }): (EventRead | null | undefined),
 *    eventsFor(args: { entity: unknown, kinds: unknown[], from: unknown, to: unknown, limit: number, viewer: unknown }): (EventsPage | null | undefined),
 *    usesOf?: (args: { from?: string, to?: string, after?: JsonValue, limit: number, viewer: unknown }) => (UsesPage | null | undefined) }} EventsServices */
/** A money fact as `money` answers it, each member read loosely (unconverted provider).
 *  @typedef {{ ok?: JsonValue, found?: JsonValue, fact?: FactRead | null, fact_id?: JsonValue, amount?: JsonValue, sign?: JsonValue,
 *    currency?: JsonValue, precision?: JsonValue, low?: JsonValue, high?: JsonValue }} FactRead */
/** The money services this module reads (unconverted provider).
 *  @typedef {{ readFact(args: { factId: string, viewer: unknown }): (FactRead | null | undefined),
 *    moneyOf(args: { entity: string, period: unknown, limit: number, viewer: unknown }): ({ ok?: JsonValue, facts?: FactRead[], items?: FactRead[], truncated?: JsonValue } | null | undefined) }} MoneyServices */
/** A content row as `content.contentRow` answers it: its columns as stored. @typedef {{ capture_sha?: SqlValue | undefined, bundle_id?: SqlValue | undefined }} ContentRowRead */
/** An extent of a capture as `content.mint` takes it: a record, each member read there defensively.
 *  @typedef {{ readonly [member: string]: unknown } & { readonly rect?: unknown[] }} ExtentRead */
/** A capture's context as `content.contentContextFor` answers it, which `checkContentExtent` reads (each member read there defensively).
 *  @typedef {{ readonly known?: boolean, readonly chain?: unknown[] | null, readonly pageCount?: unknown, readonly pageBoxes?: unknown }} ContextRead */
/** The content services this module reads (unconverted provider).
 *  @typedef {{ contentRow(id: string): (ContentRowRead | null | undefined), contentContextFor(sha: string): ContextRead,

 *    mint(args: { bundleId: string, captureSha: string, extent: ExtentRead, mintedBy: string }): ({ ok?: JsonValue, content_id?: JsonValue } | null | undefined),
 *    passageText(id: string): unknown }} ContentServices */

/** R2: a proposal's label: who proposed it, and whether it is the machine's work. @typedef {{ by: string, machine_work: boolean, state: string }} ProposalLabel */
/** R2: a proposal stored. @typedef {{ ok: true, proposal_id: number, label: ProposalLabel, tracked: false, at: string, says: string }} Proposed */
/** R2, R5, R28, R30: what a proposal answers. @typedef {DutiesRefusal | ProviderRefusal | GateRefusal | Proposed} ProposeAnswer */
/** R28, R30: an extent of a held capture, cited: its capture, the extent and the passage minted for it.
 *  @typedef {{ capture_sha: string, extent: JsonValue, content_id: string }} ExtentCite */
/** R28, R30: an extent refused as `content` refuses one, or a capture the stamp may not see.
 *  @typedef {{ ok: false, reason: string, detail: string, extent_refusal?: unknown, review_due?: string, cycle?: string, quote?: string }} ExtentRefusal */
/** R28, R30: an extent's words, as `content.passageText` reads them, and its citation; or the refusal.
 *  @typedef {{ ok: true, words: unknown, cite: ExtentCite } | DutiesRefusal | NoShaRefusal | ExtentRefusal} ExtentWords */

/** A service, or a function answering it on first use (K1563 (1)). @template S @typedef {S | (() => S) | null | undefined} Dep */
/** What `local-facts.governingView` answers (its R12): `combine`'s `{ok, view, conflicts}`, or a stand-in's view itself.
 *  @typedef {ViewRead & { ok?: boolean, view?: ViewRead }} GoverningAnswer */
/** The local-facts services this module reads. @typedef {{ governingView?: () => (GoverningAnswer | null | undefined) }} LocalFactsServices */
/** The options `dutiesOf` and the constructor read (K61, K1563 (1)).
 *  @typedef {{ storage?: DutiesStorage, record?: RecordCore, membership?: Membership | null, entities?: Dep<EntitiesServices>,
 *    standards?: Dep<StandardsServices>, events?: Dep<EventsServices>, lines?: Dep<Lines>, money?: Dep<MoneyServices>,
 *    provenance?: Dep<ProvenanceService>, content?: Dep<ContentServices>, localFacts?: Dep<LocalFactsServices>,
 *    view?: (() => ViewRead | null | undefined) | null, registry?: Readonly<Registry>, now?: (() => string) | null,
 *    clockMs?: (() => number) | null, factOf?: FactOf | null }} DutiesOpts */

/** The used modules' services as the instance holds them (K1563 (1)).
 *  @typedef {{ entities: Dep<EntitiesServices>, standards: Dep<StandardsServices>, events: Dep<EventsServices>, lines: Dep<Lines>,
 *    money: Dep<MoneyServices>, provenance: Dep<ProvenanceService>, content: Dep<ContentServices>, localFacts: Dep<LocalFactsServices> }} Deps */
/** A registered listener (R12, R16, R26): its module, and the function told or asked. @template A, R @typedef {{ module: string, fn: (args: A) => R }} Listener */

/** A connection kind this module owns, with its members' word (R18). @typedef {{ readonly kind: string, readonly word: string, readonly class: string }} ConnectionKind */

/* the connection kinds with the members' words; `duties.word.owed` and `duties.word.holds_power` are read by key here, since vocab.mjs imports nothing */
/** @type {ReadonlyArray<ConnectionKind>} */
export const CONNECTION_KINDS = Object.freeze(KIND_VOCAB.map((k) => {
  const { kind, class: cls } = k;
  return Object.freeze("wordKey" in k ? { kind, class: cls, word: word(k.wordKey) } : { kind, word: k.word, class: cls });
}));

export { DUTIES_CHECKS, DUTIES_WORDS, DUTIES_REASON_WORDS } from "./checks.mjs";
export { DUTIES_SCHEMA, DUTIES_TABLES, DUTIES_TABLE_NAMES } from "./schema.mjs";
export * from "./vocab.mjs";

export const MODULE = "duties";
/** R7: `dutiesOf`'s bounds. */
export const LIST_DEFAULT = 100, LIST_MAX = 500;
/** R13: the transitions' consumer reads each tracked duty's occurrences from this many days before its adoption. */
export const TRACK_BACK_DAYS = 366;
/** R13: the stamp the scheduler's consumer records under unless its caller stamps its own (DEC-52). */
export const SCHEDULER_STAMP = "class:scheduler";
/** Bounds on a member's words, in characters. */
export const WORDS_MAX = 4000, CLAUSE_MAX = 2000, REASON_MAX = 2000;
/** R31: the captures one `dutiesArisingIn` read names, at most. */
export const CAPTURES_MAX = 200;

/** @param {unknown} v @returns {v is { [key: string]: unknown }} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" ? v.trim() : "");
/** @param {unknown} v @returns {v is string} */
const said = (v) => typeof v === "string" && v.trim() !== "";
/* A copy of a value as JSON carries it: what JSON.stringify writes here, JSON.parse reads back (this module's own text). */
/** @param {Given} v @returns {JsonValue | undefined} */
const clone = (v) => (v === undefined ? undefined : /** @type {JsonValue} */ (JSON.parse(JSON.stringify(v))));
/** @param {GivenRecord} v @returns {JsonRecord} */
const cloneRecord = (v) => (v === undefined ? v : /** @type {JsonRecord} */ (JSON.parse(JSON.stringify(v))));
/** @param {DutyFields} v @returns {DutyFields} */
const cloneFields = (v) => (v === undefined ? v : /** @type {DutyFields} */ (JSON.parse(JSON.stringify(v))));
/** A caught error's message, or the thrown value itself, as text. @param {unknown} e @returns {string} */
const errText = (e) => String((e !== null && (typeof e === "object" || typeof e === "function") && "message" in e ? e.message : undefined) || e);
/** @param {unknown} s @returns {unknown} */
const safeJson = (s) => { try { return s == null ? null : JSON.parse(typeof s === "string" ? s : String(s)); } catch { return null; } };
/** @param {unknown} v @returns {v is object} */
const isThing = (v) => (typeof v === "object" && v !== null) || typeof v === "function";
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/* R1, R9 (K1431): a dependency's stored lead as `civil-time` takes it: a number of days, or the parts of a lead it reads,
   each kept where it holds `civil-time`'s kind; anything else is no lead, which `civil-time` answers as missing. */
/** @param {JsonValue | undefined} v @returns {number | Lead | null} */
function leadOf(v) {
  if (typeof v === "number") return v;
  if (!isObj(v)) return null;
  /** @type {Lead} */
  const l = {};
  if (typeof v.amount === "number") l.amount = v.amount;
  if (typeof v.days === "number") l.days = v.days;
  if (typeof v.count === "string") l.count = v.count;
  if (typeof v.units === "string") l.units = v.units;
  if (typeof v.roll === "boolean") l.roll = v.roll;
  if (typeof v.closures === "string") l.closures = v.closures;
  return l;
}
/** Whether `v` is one of `list`'s words. @param {readonly string[]} list @param {unknown} v @returns {boolean} */
const oneOf = (list, v) => typeof v === "string" && list.includes(v);
/** An undetermined or refused answer, as this module or `civil-time` tells one.
 *  @typedef {{ undetermined: unknown, why?: unknown } | { refused: unknown, why?: unknown }} UndetLike */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const AMOUNT_KEYS = new Set(["amount", "amounts", "sum", "total", "value_amount", "figure", "as_read"]);
const DUE_KEYS = new Set(["due", "due_date", "due_at_date", "deadline_date"]);
/* membership R43's recognised viewers; any other string sees nothing (fail closed). */
const KNOWN_VIEWER = /^(class:(admin|member|probe|daemon|ai)|member:[A-Za-z0-9._:-]{1,128}|admin)$/;
/** @param {unknown} by @returns {boolean} */
const isMember = (by) => said(by) && !isMachineIdentity(str(by));
/** @param {unknown} x @returns {x is UndetLike} */
const isUndet = (x) => !!(x && typeof x === "object" && ("undetermined" in x && x.undetermined || "refused" in x && x.refused));
/** @param {string} instant @returns {string} */
const minusSecond = (instant) => new Date(Date.parse(instant) - 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
/** @param {string} day @param {number} n @returns {string} */
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/* Every string value anywhere in `v`, and every key, walked once (R21's one-home checks). */
/** @param {unknown} v @param {(key: string | null, v: unknown) => void} fn @param {string | null} [key] @returns {void} */
function walk(v, fn, key = null) {
  fn(key, v);
  if (isList(v)) for (const x of v) walk(x, fn, null);
  else if (isObj(v)) for (const [k, x] of Object.entries(v)) walk(x, fn, k);
}

/* ===================================================================== *
 * Refusals answered at one site each (DEC-49)
 * ===================================================================== */

/** R2, R3, R6, R12, R13: an act only a member makes. @param {unknown} by @param {string} act @returns {DutiesRefusal | null} */
function memberOnly(by, act) {
  /* DEC-49 REGION is-duty-member */
  if (isMember(by)) return null;
  return refusal("DUTY_MEMBER_ACT_ONLY", localize("duties.index.act_is_a_members_own", "{act} is a member's own act; the machine may only propose.", { act: String(act) }), { by: said(by) ? str(by) : null });
  /* END DEC-49 REGION is-duty-member */
}
/** R2, R3: adoption names its clause. @param {unknown} clause @returns {DutiesRefusal | null} */
function noClause(clause) {
  /* DEC-49 REGION is-duty-clause */
  if (said(clause) && clause.length <= CLAUSE_MAX) return null;
  return refusal("NO_CLAUSE", localize("duties.index.name_the_clause_the_obligation", "name the clause the obligation rests on, in 1 to {CLAUSE_MAX} characters.", { CLAUSE_MAX: String(CLAUSE_MAX) }), { max: CLAUSE_MAX });
  /* END DEC-49 REGION is-duty-clause */
}
/** R6, R12: a reason in the member's words. @param {unknown} reason @returns {DutiesRefusal | null} */
function noReason(reason) {
  /* DEC-49 REGION is-duty-reason */
  if (said(reason) && reason.length <= REASON_MAX) return null;
  return refusal("DUTY_NO_REASON", localize("duties.index.give_your_reason_in_1", "give your reason, in 1 to {REASON_MAX} characters.", { REASON_MAX: String(REASON_MAX) }), { max: REASON_MAX });
  /* END DEC-49 REGION is-duty-reason */
}
/** R7: a request naming no duty. @returns {DutiesRefusal} */
function noDuty() {
  /* DEC-49 REGION is-duty-named */
  return refusal("NO_DUTY", localize("duties.index.an_obligation_is_named_by", "an obligation is named by its id (DUT-...)."));
  /* END DEC-49 REGION is-duty-named */
}
/* R25 (N601, K1650): THE ONE ANSWER TO ONE CONDITION, no duty the caller may see answers to `dutyId` (absent, or not
   visible to the viewer, answered alike, R22). Every read and act of this module that answers that condition answers
   through here (R6, R9, R12–R14, R17), and a later module that answers it without reading a duty (`action-plans`)
   calls it, so `NO_SUCH_DUTY` is minted at one site and its one row is this module's (C-133.23); `entities.noSuchEntity`'s
   pattern (K1569). The detail is one fixed sentence, the same for every caller. `extra` adds a caller's own fields beside
   these and never replaces one of them. Writes nothing and never throws. */
/** R25's answer: `NO_SUCH_DUTY`, its row, the id as asked and the fixed detail; a caller's own fields sit beside them.
 *  @typedef {{ ok: false, reason: "NO_SUCH_DUTY", code: "NO_SUCH_DUTY", check: string, translation: string,
 *    duty_id: Given, detail: string }} NoSuchDuty */
const NO_SUCH_DUTY_DETAIL = "no obligation you can see answers to that id";
const NO_SUCH_DUTY_FIXED = new Set(["ok", "reason", "code", "check", "translation", "duty_id", "detail"]);

/** R25: the one answer to "no duty the caller may see answers to that id".
 *  @param {Given} dutyId the id as asked
 *  @param {unknown} [extra] the caller's own fields, set beside the answer's own and never replacing one of them
 *  @returns {NoSuchDuty} */
export function noSuchDuty(dutyId, extra = null) {
  /** @type {[string, unknown][]} */
  let own = [];
  try {
    if (isObj(extra))
      own = Object.entries(extra).filter(([k]) => !NO_SUCH_DUTY_FIXED.has(k));
  } catch { own = []; }
  /* DEC-49 REGION is-duty-held */
  const row = DUTIES_CHECKS.NO_SUCH_DUTY;
  return { ok: false, reason: "NO_SUCH_DUTY", code: "NO_SUCH_DUTY", check: row.check, translation: row.translation,
           duty_id: dutyId ?? null, ...Object.fromEntries(own), detail: NO_SUCH_DUTY_DETAIL };
  /* END DEC-49 REGION is-duty-held */
}

/* ===================================================================== *
 * The module
 * ===================================================================== */

export class Duties {
  /** @type {Listener<TriggerSourceArgs, readonly TriggerItem[] | null | undefined>[]} R16 */
  #sources = [];
  /** @type {Deps} the used modules' services, each an instance or a function answering it on first use */
  #deps = { entities: null, standards: null, events: null, lines: null, money: null, provenance: null, content: null, localFacts: null };
  /** @type {Listener<EvidenceArgs, EvidenceItem | readonly EvidenceItem[] | null | undefined>[]} R12 */
  #evidence = [];
  /** @type {Listener<{ duty: string }, unknown>[]} R26 */
  #tracked = [];

  /** @param {DutiesOpts & { storage: DutiesStorage, record: RecordCore }} opts */
  constructor({ storage, record, membership = null, entities = null, standards = null, events = null, lines = null,
                money = null, provenance = null, content = null, localFacts = null, view = null, registry = defaultRegistry,
                now = null, clockMs = null, factOf = null }) {
    /** @type {DutiesStorage} */
    this.storage = storage;
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership | null} */
    this.membership = membership;
    this.#deps = { entities, standards, events, lines, money, provenance, content, localFacts };
    /** @type {Readonly<Registry>} */
    this.registry = registry;
    /** @type {FactOf | null} */
    this.factOf = typeof factOf === "function" ? factOf : null;
    /** @type {(() => ViewRead | null | undefined) | null} */
    this.viewFn = typeof view === "function" ? view : null;
    /** @type {() => string} */
    this.now = typeof now === "function" ? now : () => new Date().toISOString();
    /** @type {() => number} */
    this.clockMs = typeof clockMs === "function" ? clockMs : () => Date.now();
    migrateDuties(this.sql);
  }

  /* Each used service, answered on first use (K1563 (1)): the instance, or null when none was given. */
  /** @returns {EntitiesServices | null} */
  get entities() { const d = this.#deps.entities; return typeof d === "function" ? (this.#deps.entities = d()) : d ?? null; }
  /** @returns {StandardsServices | null} */
  get standards() { const d = this.#deps.standards; return typeof d === "function" ? (this.#deps.standards = d()) : d ?? null; }
  /** @returns {EventsServices | null} */
  get events() { const d = this.#deps.events; return typeof d === "function" ? (this.#deps.events = d()) : d ?? null; }
  /** @returns {Lines | null} */
  get lines() { const d = this.#deps.lines; return typeof d === "function" ? (this.#deps.lines = d()) : d ?? null; }
  /** @returns {MoneyServices | null} */
  get money() { const d = this.#deps.money; return typeof d === "function" ? (this.#deps.money = d()) : d ?? null; }
  /** @returns {ProvenanceService | null} */
  get provenance() { const d = this.#deps.provenance; return typeof d === "function" ? (this.#deps.provenance = d()) : d ?? null; }
  /** @returns {ContentServices | null} */
  get content() { const d = this.#deps.content; return typeof d === "function" ? (this.#deps.content = d()) : d ?? null; }
  /** @returns {LocalFactsServices | null} */
  get localFacts() { const d = this.#deps.localFacts; return typeof d === "function" ? (this.#deps.localFacts = d()) : d ?? null; }

  /* N581: the viewer this module's reads of other modules carry: the caller's own, or `SYSTEM_VIEWER` for an internal
     read (`INTERNAL`) or an act's own checks (no viewer). */
  /** @param {unknown} viewer @returns {unknown} */
  static #reader(viewer) { return viewer === INTERNAL || viewer === null || viewer === undefined ? SYSTEM_VIEWER : viewer; }
  /* the same viewer, as a registered listener is handed it (R12, R16) */
  /** @param {Viewer | null} viewer @returns {Given} */
  static #listenerViewer(viewer) { return viewer === INTERNAL || viewer === null || viewer === undefined ? SYSTEM_VIEWER : viewer; }

  /* R2: this module's own tables; reading their rows back is a read of its own channel, each row decoded as its table's. */
  /** @param {string} q @param {...unknown} a @returns {{ readonly [column: string]: string | number | bigint | null }[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {DutyRow[]} */
  #dutyRows(q, ...a) { return /** @type {DutyRow[]} */ (this.#rows(q, ...a)); }
  /** @param {string} q @param {...unknown} a @returns {DutyRow | null} */
  #dutyOne(q, ...a) { return this.#dutyRows(q, ...a)[0] || null; }
  /** @param {string} q @param {...unknown} a @returns {ProposalRow | null} */
  #proposalOne(q, ...a) { return /** @type {ProposalRow[]} */ (this.#rows(q, ...a))[0] || null; }
  /** @param {string} q @param {...unknown} a @returns {VersionRow[]} */
  #versionRows(q, ...a) { return /** @type {VersionRow[]} */ (this.#rows(q, ...a)); }
  /** @param {string} q @param {...unknown} a @returns {MatchRow[]} */
  #matchRows(q, ...a) { return /** @type {MatchRow[]} */ (this.#rows(q, ...a)); }
  /** @param {string} q @param {...unknown} a @returns {TransitionRow[]} */
  #transitionRows(q, ...a) { return /** @type {TransitionRow[]} */ (this.#rows(q, ...a)); }
  /** @param {string} q @param {...unknown} a @returns {UseLinkRow[]} */
  #useLinkRows(q, ...a) { return /** @type {UseLinkRow[]} */ (this.#rows(q, ...a)); }
  /** @returns {string} */
  #stamp() { return stampInstant("second", Date.parse(this.now())); }
  /** @returns {void} */
  migrate() { migrateDuties(this.sql); }

  /** R5 (T45; N858): the view every rule, calendar and vocabulary here is read from: `local-facts.governingView()` (its
   *  R12), the active profiles combined with the group's confirmed rules added, so a group's confirmed rule governs here
   *  as in `action-clocks`; with no group rule it equals `combine`'s. Where no `local-facts` answers (a store built
   *  without it), the active profiles combined (record-core R26, jurisdictions R12–R16). `{}` when none combines.
   *  @returns {ViewRead} */
  view() {
    if (this.viewFn) { try { return this.viewFn() || {}; } catch { return {}; } }
    const lf = this.localFacts;
    if (lf && typeof lf.governingView === "function") {
      /* combine's answer, `{ok, view, conflicts}`: its view, or nothing when it does not combine */
      try { const v = lf.governingView(); return !isObj(v) || v.ok === false ? {} : v.ok === true ? (isObj(v.view) ? v.view : {}) : v; } catch { return {}; }
    }
    const ids = this.record.getSetting("jurisdiction_profiles");
    if (!Array.isArray(ids) || !ids.length) return {};
    const c = combineProfiles(ids);
    return c && c.ok ? /** @type {ViewRead} */ (c.view) : {};
  }
  /* K5292 (jurisdictions R98): the team's governing zone (its stated `team_time_zone`, else the profiles'), else the view's. */
  /** @param {ViewRead} [view] @returns {string} */
  #zone(view = this.view()) {
    try {
      const g = governingZone(this.record.getSetting("jurisdiction_profiles"), this.record.getSetting("team_time_zone"));
      if (g) return g;
    } catch { /* read the view below */ }
    return view.time_zone && typeof view.time_zone.value === "string" ? view.time_zone.value : "UTC";
  }

  /* A date-time as civil-time takes it: a `YYYY-MM-DD` day in the view's zone, an instant, or a date-time object. */
  /** @param {unknown} v @param {string} [zone] @returns {When | null} */
  #dt(v, zone = this.#zone()) {
    if (typeof v === "string") {
      if (DAY_RE.test(v)) return isCalendarDate(v) ? { value: v, precision: "day", zone } : null;
      return ISO_TS_RE.test(v) ? v : null;
    }
    if (isObj(v) && typeof v.value === "string" && typeof v.precision === "string")
      return { value: v.value, precision: v.precision, zone: typeof v.zone === "string" ? v.zone : zone };
    return null;
  }
  /* An event's `when` (events R9) as a date-time; null for "placed nowhere", `{undetermined, why}` for a stale cache. */
  /** @param {EventRead | null | undefined} ev @returns {DateRead} */
  #whenOf(ev) {
    if (!ev) return null;
    const w = ev.when;
    if (w === null || w === undefined) return null;
    if (w === "undetermined") return { undetermined: true, why: ev.why || word("duties.why.event_date_undetermined") };
    const held = isObj(w) ? w : null;
    if (held && isUndet(w)) return { undetermined: true, why: held.why || word("duties.why.event_date_undetermined_2") };
    /* events' `when.zone` and `when.precision` are events' data, read as events hands them (R2) */
    if (typeof w === "string" || (isObj(w) && typeof w.value === "string")) return this.#dt(w, isObj(w) && w.zone ? /** @type {string} */ (w.zone) : this.#zone());
    if (isObj(w) && typeof w.start === "string") {
      const p = w.precision || "day";
      /** @type {{ readonly [key: string]: number }} */
      const cuts = { day: 10, minute: 16, second: 19 };
      const cut = cuts[/** @type {string} */ (p)];
      const value = cut ? w.start.slice(0, cut) : w.start;
      return this.#dt({ value, precision: cut ? p : "edtf", zone: w.zone || this.#zone() });
    }
    return { undetermined: true, why: word("duties.why.event_date_form") };
  }

  /* ---- other modules' services, each optional: an absent one answers null ---- */
  /** @param {unknown} id @returns {EntityRead | null | undefined} */
  #entity(id) {
    if (!said(id) || !this.entities) return null;
    try { const r = this.entities.readEntity({ entityId: id, viewer: SYSTEM_VIEWER }); return r && r.ok && r.found ? r.entity : null; } catch { return null; }
  }
  /** @param {unknown} id @param {unknown} [viewer] @returns {StandardRead | null} */
  #standard(id, viewer = null) {
    if (!said(id) || !this.standards) return null;
    try { const r = this.standards.standardRead({ id, viewer: Duties.#reader(viewer) }); return r && r.ok !== false ? r : null; } catch { return null; }
  }
  /** @param {unknown} id @param {unknown} [viewer] @returns {EventRead | null} */
  #event(id, viewer = null) {
    if (!said(id) || !this.events) return null;
    try { const r = this.events.readEvent({ eventId: id, viewer: Duties.#reader(viewer) }); return r && r.ok !== false && r.found !== false ? (r.event || r) : null; } catch { return null; }
  }
  /** @param {unknown} id @param {unknown} [viewer] @returns {FactRead | null} */
  #fact(id, viewer = null) {
    if (!said(id) || !this.money) return null;
    try { const r = this.money.readFact({ factId: id, viewer: Duties.#reader(viewer) }); return r && r.ok !== false && r.found !== false ? (r.fact || r) : null; } catch { return null; }
  }
  /** @param {EntityRead | null | undefined} e @returns {boolean} */
  #isPublic(e) {
    if (!e) return false;
    if (e.kind === "office") return true;
    return oneOf(ORGANISATION_KINDS, e.kind) && e.sector === "government";
  }

  /* ===================================================================== *
   * R1: the refusals for a duty's fields, in order
   * ===================================================================== */

  /** R1 (and R4, R22): `null` when the fields stand, else the first refusal. The fields are normalised into `out`.
   *  @param {FieldsIn} f @param {{ acting_for?: ActingFor }} [out] @param {{ pending?: boolean }} [opts]
   *  @returns {DutiesRefusal | ProviderRefusal | null} */
  fieldRefusal(f, out = {}, { pending = false } = {}) {
    const view = this.view();
    /* DEC-49 REGION is-duty-modality */
    if (!oneOf(MODALITIES, f.modality))
      return refusal("UNKNOWN_MODALITY", localize("duties.index.a_modality_is_one_of", "a modality is one of {MODALITIES}.", { MODALITIES: String(MODALITIES.join(", ")) }), { modalities: [...MODALITIES] });
    /* END DEC-49 REGION is-duty-modality */
    /* DEC-49 REGION is-duty-obligor */
    if (!said(f.obligor)) return refusal("NO_OBLIGOR", localize("duties.index.an_obligation_names_its_obligor", "an obligation names its obligor (an entity id)."));
    /* END DEC-49 REGION is-duty-obligor */
    const obligor = this.#entity(f.obligor);
    if (!obligor) return noSuchEntity(f.obligor, { end: "obligor" });
    for (const end of ["obligee", "enforcer", "observed_by"]) {
      if (f[end] === undefined || f[end] === null) continue;
      if (!said(f[end]) || !this.#entity(f[end])) return noSuchEntity(f[end] ?? null, { end });
    }
    /** @type {FieldsIn} */
    const src = isObj(f.source) ? f.source : {};
    /* R29 (K1440 as amended by K1453): a source whose standard an organisation outside government issued is that
       organisation's own policy, held and measured in `standards`; it becomes a duty only where its obligor acts for a
       public body and an enforcer is named. */
    const issuer = this.#issuerOf(src);
    const ownPolicy = issuer && oneOf(ORGANISATION_KINDS, issuer.kind) && issuer.sector !== "government" ? issuer : null;
    const stays = ownPolicy ? localize("duties.index.the_policy_of_v1_stays", " The policy of {v1} stays held as a standard and may be compared with what the organisation does (calculations); it is not tracked here as an obligation.", { v1: String(ownPolicy.label ?? src.standard) }) : "";
    if (ownPolicy && (obligor.kind === "person" || oneOf(PUBLIC_KINDS, obligor.kind) || this.#isPublic(obligor))
        && !(obligor.kind !== "person" && this.#bindsObligor(src, f.obligor))) {
      /* DEC-49 REGION is-duty-public */
      return refusal("NOT_ACTING_FOR_PUBLIC", localize("duties.index.an_organisations_own_policy_binds", "an organisation's own policy binds no public body or person as an obligation here unless an adoption puts it in force for that body.{stays}", { stays: String(stays) }),
        { obligor: f.obligor, issuer: /** @type {JsonValue} */ (src.standard ?? null) });
      /* END DEC-49 REGION is-duty-public */
    }
    if (obligor.kind === "person") {
      /* DEC-49 REGION is-duty-person */
      if (!oneOf(["standard", "court"], src.kind) || !said(src.binds))
        return refusal("PERSON_OBLIGOR_NEEDS_LAW", localize("duties.index.a_person_owes_an_obligation", "a person owes an obligation only where a held law or court order binds them by name or role: cite it as the source and say what it binds (source.binds)."));
      /* END DEC-49 REGION is-duty-person */
    } else if (!oneOf(PUBLIC_KINDS, obligor.kind) && !this.#isPublic(obligor)) {
      /* R1: a held acting line, or a source naming the public body it acts for (its standard issued by that body) */
      const acting = oneOf(ORGANISATION_KINDS, obligor.kind)
        ? this.#actingFor(f.obligor) || (issuer && this.#isPublic(issuer) ? { line: null, kind: "source", body: issuer.entity_id } : null)
        : null;
      /* DEC-49 REGION is-duty-public */
      if (!acting)
        return refusal("NOT_ACTING_FOR_PUBLIC", (oneOf(ORGANISATION_KINDS, obligor.kind)
          ? localize("duties.index.sector_no_acting_line", "this organisation's sector is {sector}, and no {lines} line, and no source it rests on, ties it to a public body.", { sector: String(obligor.sector ?? "undetermined"), lines: String(ACTING_LINES.join(" or ")) })
          : localize("duties.index.entity_kind_owes_no_obligation", "an entity of kind {kind} owes no obligation.", { kind: String(obligor.kind) })) + stays, { obligor: f.obligor });
      /* END DEC-49 REGION is-duty-public */
      /* DEC-49 REGION is-duty-enforcer */
      if (!said(f.enforcer))
        return refusal("NO_ENFORCER", localize("duties.index.an_obligation_owed_by_an", "an obligation owed by an organisation outside government names the office that enforces it (enforcer).{stays}", { stays: String(stays) }));
      /* END DEC-49 REGION is-duty-enforcer */
      out.acting_for = acting;
    }
    const s = this.#sourceRefusal(src, pending);
    if (s) return s;
    const t = this.#triggerRefusal(isObj(f.trigger) ? f.trigger : {}, view);
    if (t) return t;
    /** @type {FieldsIn} */
    const tm = isObj(f.time) ? f.time : {};
    /* DEC-49 REGION is-duty-basis */
    if (!oneOf(BASIS_KINDS, tm.basis))
      return refusal("UNKNOWN_BASIS_KIND", localize("duties.index.a_due_dates_basis_is", "a due date's basis is one of {BASIS_KINDS}.{v1}", { BASIS_KINDS: String(BASIS_KINDS.join(", ")), v1: String(tm.basis === STATED_BASIS
        ? localize("duties.index.stated_basis_team_deadline", " A deadline the other side has stated is a deadline on the team, as are the team's own obligations to a venue: they are the team's own deadlines on its actions, never a body's obligation here.") : "") }), { bases: [...BASIS_KINDS] });
    /* END DEC-49 REGION is-duty-basis */
    /* DEC-49 REGION is-duty-time */
    if (tm.basis === "rule" && !said(tm.rule) && !isObj(tm.response_to))
      return refusal("BAD_TIME", localize("duties.index.a_rule_basis_names_the", "a rule basis names the rule (time.rule) it is computed from."));
    if ((tm.basis === "commitment" || tm.basis === "window") && tm.date !== undefined && !this.#dt(tm.date))
      return refusal("BAD_TIME", localize("duties.index.a_commitments_or_windows_date", "a commitment's or window's date is a calendar day or a date-time."));
    if (tm.basis === "dependency" && (tm.lead === undefined || tm.lead === null || !said(tm.why)))
      return refusal("BAD_TIME", localize("duties.index.a_dependency_names_its_lead", "a dependency names its lead (time.lead) and why (time.why)."));
    /* END DEC-49 REGION is-duty-time */
    /* DEC-49 REGION is-duty-performance */
    if (!isObj(f.performance) || !said(f.performance.act) || f.performance.act.length > WORDS_MAX)
      return refusal("NO_PERFORMANCE", localize("duties.index.say_the_act_owed_in", "say the act owed, in 1 to {WORDS_MAX} characters (performance.act).", { WORDS_MAX: String(WORDS_MAX) }));
    /* END DEC-49 REGION is-duty-performance */
    const a = this.#amountRefusal(f);
    if (a) return a;
    for (const id of isList(f.performance.money_facts) ? f.performance.money_facts : []) {
      if (!this.#fact(id)) return noSuchFact(typeof id === "string" ? id.slice(0, 80) : null);
    }
    if (f.arising_in !== undefined && f.arising_in !== null) {
      const ai = f.arising_in;
      const proc = said(ai) && /^ENT-/.test(ai) ? this.#entity(ai) : null;
      const home = said(ai) && /^[0-9a-f]{64}$/.test(ai) && this.provenance ? this.provenance.homeOf(ai) : null;
      /* DEC-49 REGION is-duty-arising */
      if (!(proc && proc.kind === "proceeding") && !home)
        return refusal("ARISING_IN_NOT_HELD", localize("duties.index.arising_in_names_a_registered", "arising_in names a registered proceeding or a held capture."), { arising_in: said(ai) ? ai.slice(0, 80) : null });
      /* END DEC-49 REGION is-duty-arising */
    }
    /* R1, R4 (N561): the active profiles' `response_statuses` (`jurisdictions` R58, a `vocabulary` key); none held, none accepted */
    const held = view.vocabulary && Array.isArray(view.vocabulary.response_statuses) ? view.vocabulary.response_statuses : [];
    const statuses = held.map((x) => x && x.status).filter(said);
    for (const rs of isList(f.reported_status) ? f.reported_status : f.reported_status === undefined ? [] : [f.reported_status]) {
      /* DEC-49 REGION is-duty-reported */
      if (!isObj(rs) || !oneOf(statuses, rs.status))
        return refusal("UNKNOWN_REPORTED_STATUS", statuses.length
          ? localize("duties.index.a_reported_status_is_one", "a reported status is one of the profile's response vocabulary: {statuses}.", { statuses: String(statuses.join(", ")) })
          : localize("duties.index.the_active_jurisdiction_profiles_hold", "the active jurisdiction profiles hold no response vocabulary, so no status can be quoted."), { statuses });
      /* END DEC-49 REGION is-duty-reported */
      const row = said(rs.extent) && this.content ? this.content.contentRow(rs.extent) : null;
      /* DEC-49 REGION is-duty-extent */
      if (!row) return refusal("EXTENT_NOT_HELD", localize("duties.index.a_reported_status_quotes_a", "a reported status quotes a held passage (its content id)."), { extent: said(rs.extent) ? rs.extent.slice(0, 80) : null });
      /* END DEC-49 REGION is-duty-extent */
    }
    /* R28: a review duty is the body's own commitment over the policy it reviews, never a rule */
    if (f.review !== undefined && f.review !== null
        && (!isObj(f.review) || f.review.standard !== src.standard || src.kind !== "standard" || tm.basis !== "commitment"))
      return refusal("BAD_TIME", localize("duties.index.a_policys_review_is_the", "a policy's review is the body's own commitment (time.basis commitment) over the standard it reviews (review.standard is the source's)."));
    if (f.project !== undefined && f.project !== null && !(said(f.project) && this.record.bundleInfo(f.project)))
      return refusal("ARISING_IN_NOT_HELD", localize("duties.index.the_project_named_is_not", "the project named is not held."), { project: said(f.project) ? f.project.slice(0, 80) : null });
    return null;
  }

  /* K1440, K1505 (12): a live `acts_for` or `contracts_with` line from the organisation to a public body, or null. */
  /** @param {string} entity @returns {ActingFor | null} */
  #actingFor(entity) {
    const read = this.lines;
    if (!read) return null;
    let threw = false;
    const r = (() => { try { return read.linesOf({ entity, kinds: [...ACTING_LINES], direction: "both", limit: LIST_MAX, viewer: SYSTEM_VIEWER }); } catch { threw = true; return null; } })();
    if (threw) return null;
    /** @type {readonly unknown[]} the lines as `lines` answers them (lines' own kind; read loosely here) */
    const lines = r && "lines" in r && isList(r.lines) ? r.lines : r && "items" in r && isList(r.items) ? r.items : [];
    for (const l of lines) {
      if (!isObj(l) || l.withdrawn || !oneOf(ACTING_LINES, l.kind)) continue;
      const other = l.from === entity ? l.to : l.kind === "contracts_with" && l.to === entity ? l.from : null;
      if (other && this.#isPublic(this.#entity(other))) return { line: l.line_id ?? null, kind: l.kind, body: other };
    }
    return null;
  }

  /* R1, R29: the source standard's issuer, when it is a registered entity (`standards` R39); else null. */
  /** @param {FieldsIn} src @returns {IssuerRead | null} */
  #issuerOf(src) {
    if (!isObj(src) || !oneOf(["standard", "court"], src.kind)) return null;
    const std = this.#standard(src.standard);
    const iss = std ? std.issuer : null;
    const id = said(iss) ? iss.trim() : isObj(iss) && said(iss.entity_id) ? iss.entity_id : isObj(iss) && said(iss.entity) ? iss.entity : null;
    if (!id || !/^ENT-/.test(id)) return null;
    const e = this.#entity(id);
    return e ? { ...e, entity_id: e.entity_id ?? id } : null;
  }
  /* R29: whether `standards.bindsAt` answers that the source binds the obligor today (an adoption puts an
     organisation's own policy in force for a body, `standards` R40, R43); false when it cannot answer. */
  /** @param {FieldsIn} src @param {string} obligor @returns {boolean} */
  #bindsObligor(src, obligor) {
    if (!this.standards || typeof this.standards.bindsAt !== "function") return false;
    try {
      const r = this.standards.bindsAt({ standard: src.standard, body: obligor, date: this.#stamp().slice(0, 10), viewer: SYSTEM_VIEWER });
      return !!r && r.ok !== false && (r.binds === true || r.state === "binds" || r.answer === "binds");
    } catch { return false; }
  }

  /* R1: the source union. */
  /** @param {FieldsIn} src @param {boolean} [pending] @returns {DutiesRefusal | ProviderRefusal | null} */
  #sourceRefusal(src, pending = false) {
    /* DEC-49 REGION is-duty-source */
    if (!oneOf(SOURCE_KINDS, src.kind))
      return refusal("UNKNOWN_SOURCE_KIND", localize("duties.index.a_source_is_one_of", "a source is one of {SOURCE_KINDS}.", { SOURCE_KINDS: String(SOURCE_KINDS.join(", ")) }), { kinds: [...SOURCE_KINDS] });
    /* END DEC-49 REGION is-duty-source */
    /* R30: a promise resting on a `standards` R9 proposal not yet adopted is held only as a proposal here */
    if (src.kind === "standard" && !said(src.standard) && said(src.standard_proposal)) {
      if (pending) return null;
      /* DEC-49 REGION is-duty-source-held */
      return refusal("DUTY_SOURCE_NOT_HELD", localize("duties.index.the_commitment_this_obligation_rests", "the commitment this obligation rests on is still a proposal; adopt it as a standard first."),
                     { standard_proposal: src.standard_proposal.slice(0, 80) });
      /* END DEC-49 REGION is-duty-source-held */
    }
    if (src.kind === "standard" || src.kind === "court") {
      const std = this.#standard(src.standard);
      if (!std) return noSuchStandard(said(src.standard) ? src.standard : null);
      if (src.kind === "court" && std.kind !== "court")
        return refusal("UNKNOWN_SOURCE_KIND", localize("duties.index.a_court_source_names_a", "a court source names a standard of kind court (an order, decree, or recommendation held as one)."));
      const held = said(std.portion) ? std.portion : isObj(std.portion) && said(std.portion.path) ? std.portion.path : null;
      /* DEC-49 REGION is-duty-portion */
      if (src.portion !== undefined && src.portion !== null
          && (!said(src.portion) || (held && src.portion !== held && !src.portion.startsWith(`${held}/`))))
        return refusal("NO_PORTION", localize("duties.index.the_portion_named_is_not", "the portion named is not one the standard holds."), { portion: said(src.portion) ? src.portion.slice(0, 200) : null, held });
      /* END DEC-49 REGION is-duty-portion */
      if (src.version !== undefined && src.version !== null) {
        const v = this.#standard(src.version);
        /** @param {StandardRead | null} x @returns {string | null} */
        const key = (x) => (!x ? null : said(x.instrument) ? x.instrument : isObj(x.instrument) && said(x.instrument.key) ? x.instrument.key : null);
        /* DEC-49 REGION is-duty-version */
        if (!v || (key(std) ? key(std) !== key(v) : src.version !== src.standard))
          return refusal("VERSION_NOT_HELD", localize("duties.index.the_version_named_is_not", "the version named is not a held version of the standard's instrument."), { version: said(src.version) ? src.version.slice(0, 80) : null });
        /* END DEC-49 REGION is-duty-version */
      }
      return null;
    }
    if (src.kind === "practice" && !said(src.statement))
      return refusal("UNKNOWN_SOURCE_KIND", localize("duties.index.a_practice_source_states_the", "a practice source states the measured practice (source.statement)."));
    if (src.kind === "dependency" && !said(src.why))
      return refusal("UNKNOWN_SOURCE_KIND", localize("duties.index.a_dependency_source_says_why", "a dependency source says why the obligation must precede its event (source.why)."));
    return null;
  }

  /* A recurrence's expansion as `civil-time` answers it, or RRULE_UNREADABLE where it throws (R1, R9). */
  /** @template T @param {() => T} fn @returns {T | { refused: string, why: string }} */
  static #orUnreadable(fn) {
    try { return fn(); } catch (e) { return { refused: "RRULE_UNREADABLE", why: errText(e) }; }
  }

  /* R1: the trigger union. */
  /** @param {FieldsIn} t @param {ViewRead} view @returns {DutiesRefusal | ProviderRefusal | null} */
  #triggerRefusal(t, view) {
    /* DEC-49 REGION is-duty-trigger */
    if (!oneOf(TRIGGER_KINDS, t.kind))
      return refusal("UNKNOWN_TRIGGER", localize("duties.index.a_trigger_is_one_of", "a trigger is one of {TRIGGER_KINDS}.", { TRIGGER_KINDS: String(TRIGGER_KINDS.join(", ")) }), { kinds: [...TRIGGER_KINDS] });
    if (t.kind === "event" && !said(t.event_kind))
      return refusal("UNKNOWN_TRIGGER", localize("duties.index.an_event_trigger_names_the", "an event trigger names the event kind (trigger.event_kind) and the entity it concerns."));
    if (t.kind === "source" && !said(t.source))
      return refusal("UNKNOWN_TRIGGER", localize("duties.index.a_source_trigger_names_the", "a source trigger names the module whose items start it (trigger.source)."));
    if (t.kind === "date" && !this.#dt(t.date))
      return refusal("UNKNOWN_TRIGGER", localize("duties.index.a_date_trigger_states_its", "a date trigger states its date (a calendar day or a date-time)."));
    /* END DEC-49 REGION is-duty-trigger */
    if (t.kind === "event" && !this.#entity(t.entity)) return noSuchEntity(t.entity ?? null, { end: "trigger" });
    if (t.kind === "recurrence") {
      /* the caller's `dtstart` and `zone` handed to civil-time as given: civil-time's own checks refuse them (R1) */
      const r = Duties.#orUnreadable(() => (typeof t.rrule === "string" && t.dtstart !== undefined
          ? expandRecurrence({ rrule: t.rrule, dtstart: /** @type {When} */ (t.dtstart), zone: /** @type {string} */ (t.zone || this.#zone(view)), from: "2000-01-01", to: "2000-01-02" })
          : { refused: "RRULE_MISSING", why: word("duties.why.recurrence_names_rrule") }));
      /* DEC-49 REGION is-duty-recurrence */
      if ("refused" in r && r.refused) return refusal("BAD_RECURRENCE", r.why, { civil_time: r.refused });
      /* END DEC-49 REGION is-duty-recurrence */
    }
    return null;
  }

  /* R1, R21: a duty never holds an amount (INT C-7); a pay duty cites money facts. */
  /** @param {FieldsIn} f @returns {DutiesRefusal | null} */
  #amountRefusal(f) {
    /** @type {string | null} */
    let found = null;
    walk(f, (k) => { if (!found && k && AMOUNT_KEYS.has(k)) found = k; });
    /* DEC-49 REGION is-duty-amount */
    if (found) return refusal("HOLDS_AMOUNT", localize("duties.index.the_field_found_holds_an", "the field '{found}' holds an amount; cite money facts (performance.money_facts) instead.", { found: String(found) }), { field: found });
    /* END DEC-49 REGION is-duty-amount */
    return null;
  }

  /** R21: the one-home checks every write to the module's tables asks (record-core R78's store gate). */
  /** @param {unknown} row the row about to be written, with its `table` @param {{ op?: unknown }} [ctx] @returns {DutiesRefusal | null} */
  oneHome(row, { op } = {}) {
    if (op !== "insert" && (isObj(row) && (row.table === "duty_transitions" || row.table === "duty_versions" || row.table === "duty_matches" || row.table === "duty_use_links")))
      return refusal("APPEND_ONLY", localize("duties.index.table_is_appended_to_and", "{table} is appended to and never {v1}.", { table: String(row.table), v1: String(op === "delete" ? "deleted from" : "updated") }));
    const fields = isObj(row) && row.fields_json ? safeJson(row.fields_json) : null;
    /** @type {string | null} */
    let hyp = null;
    /** @type {string | null} */
    let dueKey = null;
    /** @type {string | null} */
    let amount = null;
    walk(row, (k, v) => {
      if (!hyp && typeof v === "string") for (const tok of v.split(/[^A-Za-z0-9-]+/)) if (isHypothesisId(tok)) { hyp = tok; break; }
    });
    if (fields) walk(fields, (k, v) => {
      if (!dueKey && k && DUE_KEYS.has(k)) dueKey = k;
      if (!amount && k && AMOUNT_KEYS.has(k)) amount = k;
      if (!hyp && typeof v === "string") for (const tok of v.split(/[^A-Za-z0-9-]+/)) if (isHypothesisId(tok)) { hyp = tok; break; }
    });
    /* DEC-49 REGION is-duty-no-hypothesis */
    if (hyp) return refusal("HOLDS_HYPOTHESIS", localize("duties.index.a_hypothesis_id_is_held", "a hypothesis id is held in a field."), { id: hyp });
    /* END DEC-49 REGION is-duty-no-hypothesis */
    /* DEC-49 REGION is-duty-no-due */
    if (dueKey) return refusal("HOLDS_DUE_DATE", localize("duties.index.the_field_duekey_would_store", "the field '{dueKey}' would store a due date.", { dueKey: String(dueKey) }), { field: dueKey });
    /* END DEC-49 REGION is-duty-no-due */
    if (amount) return refusal("HOLDS_AMOUNT", localize("duties.index.the_field_amount_holds_an", "the field '{amount}' holds an amount.", { amount: String(amount) }), { field: amount });
    return null;
  }

  /* Every write goes through here: the store gate asked first, inside the caller's transaction (R21, R19's one site). */
  /** @param {string} table @param {WriteRow} row @param {string} [op] @returns {GateRefusal | null} */
  #write(table, row, op = "insert") {
    const g = this.record.storeGate(MODULE, table, { table, ...row }, op);
    if (g) return g;
    if (op !== "insert") throw new Error(`duties writes ${table} only by insert or by its pointer columns`);
    const cols = Object.keys(row);
    this.sql.exec(`INSERT INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`, ...cols.map((c) => row[c]));
    return null;
  }

  /* The fields a duty holds (Terms), normalised: only the known keys, never a due date or an amount (R21). */
  /** @param {FieldsIn} f @returns {FieldsOut} */
  static #fields(f) {
    const keys = ["modality", "obligor", "obligee", "performance", "source", "trigger", "time", "exceptions", "enforcer",
                  "observed_by", "arising_in", "reported_status", "delegation", "project", "review", "response"];
    /** @type {FieldsOut} */
    const out = {};
    for (const k of keys) if (f[k] !== undefined && f[k] !== null) out[k] = clone(f[k]);
    if (!Array.isArray(out.exceptions)) out.exceptions = out.exceptions === undefined ? [] : [out.exceptions];
    if (out.reported_status !== undefined && !Array.isArray(out.reported_status)) out.reported_status = [out.reported_status];
    return out;
  }

  /* ===================================================================== *
   * R2, R3, R5: propose, adopt, declare
   * ===================================================================== */

  /** R2: a duty a rule computed or the machine (or a member) proposed, stored apart and labelled, never tracked.
   *  @param {FieldsIn} [a] the duty's fields, `by` (the proposer's stamp) and `why` @returns {ProposeAnswer} */
  propose(a = {}) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    if (!said(b.by)) { const m = memberOnly(b.by, localize("duties.index.proposing_obligation_no_stamp", "proposing an obligation with no stamp")); if (m) return m; }
    const fields = Duties.#fields(b);
    const r = this.fieldRefusal(fields, {}, { pending: true });
    if (r) return r;
    const at = this.#stamp();
    return this.record.transact(() => {
      const g = this.#write("duty_proposals", { fields_json: canonicalJson(fields), proposed_by: str(b.by), why: said(b.why) ? b.why.slice(0, WORDS_MAX) : null, at });
      if (g) return g;
      const id = /** @type {{ id: number }} */ (this.#rows(`SELECT last_insert_rowid() AS id`)[0] || null).id;
      return { ok: true, proposal_id: id, label: Duties.#label(str(b.by)), tracked: false, at,
               says: word("duties.says.proposed_obligation_stored") };
    });
  }

  /** @param {string} by @returns {ProposalLabel} */
  static #label(by) {
    const machine = isMachineIdentity(by);
    return { by, machine_work: machine, state: machine ? "machine_proposed" : "member_proposed" };
  }

  /** R5: a profile deadline proposed as a generic duty of the office the rule names, triggered through a registered
   *  source (R16), its due computed by the rule (`time.basis: rule`). The caller names the office's entity and the
   *  held standard the rule comes from; the rule must be held by the active profiles.
   *  @param {FieldsIn} [a] `rule`, `applies_to`, `office`, `obligee`, `act`, `source`, `trigger_source`, `office_role`, `by`
   *  @returns {ProposeAnswer} */
  proposeFromRule(a = {}) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    const view = this.view();
    const rules = Array.isArray(view.deadlines) ? view.deadlines : [];
    const rule = rules.find((d) => d && d.rule === b.rule && (!said(b.applies_to) || d.applies_to === b.applies_to));
    if (!rule) return refusal("BAD_TIME", localize("duties.index.the_active_jurisdiction_profiles_hold_2", "the active jurisdiction profiles hold no such rule."), { rule: said(b.rule) ? b.rule : null });
    return this.propose({
      modality: "duty", obligor: b.office, obligee: b.obligee ?? null,
      performance: { act: said(b.act) ? b.act : word("duties.act.respond_requires", { rule: String(rule.citation || rule.rule) }) },
      source: b.source, trigger: { kind: "source", source: b.trigger_source },
      time: { basis: "rule", rule: rule.rule, applies_to: rule.applies_to, ...(said(b.office_role) ? { office: b.office_role } : {}) },
      by: b.by, why: word("duties.why.computed_profile_rule", { rule: String(rule.rule), citation: String(rule.citation || "no citation") }),
    });
  }

  /** R28: a policy's own review date held as the body's own commitment: a proposal (R2) of one duty of the policy's
   *  owner to review it, its date read from the cited passage of the policy's text (`reviewDue`), recurring by the
   *  cited revision cycle (`cycle`) when one is given. Refused under R1 and R29 as any duty is.
   *  @param {FieldsIn} [a] `standard`, `owner`, `reviewDue` and `cycle` (each `{captureSha, extent}`), `why`, `by`
   *  @returns {ProposeAnswer | ExtentRefusal} */
  proposeReview(a = {}) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    if (!said(b.by)) { const m = memberOnly(b.by, localize("duties.index.proposing_review_no_stamp", "proposing a review with no stamp")); if (m) return m; }
    const std = this.#standard(b.standard);
    if (!std) return noSuchStandard(said(b.standard) ? b.standard : null);
    const due = this.#policyWords(std, b.reviewDue, "review_due", b.by);
    if (!due.ok) return due;
    const day = reviewDay(due.words);
    /* DEC-49 REGION is-duty-review-date */
    if (!day.ok) return refusal("REVIEW_DATE_UNREAD", due.words === null ? localize("duties.index.the_extents_words_are_not", "the extent's words are not held as read text.")
                                  : localize("duties.index.why_the_words_are_kept", "{why}; the words are kept as written: \"{String}\".", { why: String(day.why), String: String(String(due.words).slice(0, 200)) }),
                                { review_due: due.cite, words: due.words === null ? null : String(due.words).slice(0, 500) });
    /* END DEC-49 REGION is-duty-review-date */
    /** @type {{ kind: string, date?: string, rrule?: string, dtstart?: string }} */
    let trigger = { kind: "date", date: day.date };
    /** @type {ExtentCite | null} */
    let cycle = null;
    if (b.cycle !== undefined && b.cycle !== null) {
      const cy = this.#policyWords(std, b.cycle, "cycle", b.by);
      if (!cy.ok) return cy;
      const rr = reviewCycle(cy.words);
      /* DEC-49 REGION is-duty-recurrence */
      if (!rr.ok) return refusal("BAD_RECURRENCE", `${rr.why}: "${String(cy.words ?? "").slice(0, 200)}".`, { cycle: cy.cite });
      /* END DEC-49 REGION is-duty-recurrence */
      trigger = { kind: "recurrence", rrule: rr.rrule, dtstart: day.date };
      cycle = cy.cite;
    }
    return this.propose({
      modality: "duty", obligor: b.owner, performance: { act: word("duties.act.review_policy") },
      source: { kind: "standard", standard: b.standard }, trigger,
      time: { basis: "commitment", citation: due.cite.content_id },
      review: { standard: b.standard, review_due: due.cite, cycle },
      by: b.by, why: said(b.why) ? b.why : word("duties.why.policy_review_date", { date: String(day.date) }),
    });
  }

  /* R28 (K1941, K1965): the words of an extent of the standard's own held text, `{captureSha, extent}` (a found match's
     `capture_sha` passing as it is), refused as `content` refuses an extent; minted through `content.mint` and read with
     `content.passageText`. `{ok, words, cite}` or the refusal. */
  /** @param {StandardRead} std @param {Given} cite @param {string} field @param {Given} by @returns {ExtentWords} */
  #policyWords(std, cite, field, by) {
    return this.#extentWords(cite, field, by, (sha) => {
      const content = this.content;
      /** @type {Given[]} */
      const ids = Array.isArray(std.text) ? std.text : isList(std.texts) ? std.texts.map((t) => (isObj(t) && said(t.content_id) ? t.content_id : null)) : [];

      const held = new Set(ids.map((id) => { const r = said(id) && content ? content.contentRow(id) : null; return r ? r.capture_sha : null; }).filter(Boolean));
      /* DEC-49 REGION is-duty-review-extent */
      if (!held.has(sha))
        return refusal("REVIEW_EXTENT_NOT_HELD", localize("duties.index.field_cites_a_capture_that", "{field} cites a capture that is not the policy's held text.", { field: String(field) }), { [field]: sha.slice(0, 80) });
      /* END DEC-49 REGION is-duty-review-extent */
      return null;
    });
  }

  /* R28, R30 (K1941, K1965): the words of an extent `{captureSha, extent}` of a held capture the stamp may see, refused
     as `content` refuses an extent, then by `own(sha)` (the caller's test that the capture is the one it must be);
     minted through `content.mint` and read with `content.passageText`. `{ok, words, cite}` or the refusal. */
  /** @param {Given} cite @param {string} field @param {Given} by @param {(sha: string) => DutiesRefusal | null} own @returns {ExtentWords} */
  #extentWords(cite, field, by, own) {
    /** @type {FieldsIn} */
    const c = isObj(cite) ? cite : {};
    const sha = str(c.captureSha ?? c.capture_sha).toLowerCase();
    if (!sha) return noSha(`${field} cites an extent of the policy's text, named by its capture sha256`);
    const home = /^[0-9a-f]{64}$/.test(sha) && this.provenance ? this.provenance.homeOf(sha) : null;
    if (!home || (this.membership && !this.membership.inSight(home.bundleId, isMember(by) ? str(by) : SYSTEM_VIEWER)))
      return { ok: false, reason: "CAPTURE_NOT_HELD", detail: localize("duties.index.capture_not_seen", "the record holds no such capture you can see"), [field]: sha.slice(0, 80) };
    if (!isObj(c.extent)) return { ok: false, reason: "NO_EXTENT", detail: localize("duties.index.field_names_the_extent_of", "{field} names the extent of the capture that states it", { field: String(field) }) };
    /** @type {unknown} */
    let bad;
    try { bad = checkContentExtent(c.extent, /** @type {ContentServices} */ (this.content).contentContextFor(sha)); }
    catch (e) { bad = { code: "CONTENT_EXTENT_UNREADABLE", detail: errText(e).slice(0, 200) }; }
    if (bad) return { ok: false, reason: "EXTENT_NOT_IN_CAPTURE", detail: localize("duties.index.extent_names_no_part", "the extent names no part of that capture"), extent_refusal: bad };
    const mine = own(sha);
    if (mine) return mine;
    /* `content` answered `contentContextFor` above, so it is held here */
    const content = this.content;
    if (!content) return { ok: false, reason: "EXTENT_NOT_IN_CAPTURE", detail: localize("duties.index.extent_names_no_part", "the extent names no part of that capture"), extent_refusal: null };
    const m = content.mint({ bundleId: home.bundleId, captureSha: sha, extent: c.extent, mintedBy: str(by) });
    if (!m || m.ok === false || !said(m.content_id))
      return { ok: false, reason: "EXTENT_NOT_IN_CAPTURE", detail: localize("duties.index.extent_names_no_part", "the extent names no part of that capture"), extent_refusal: m || null };
    /** @type {unknown} */
    let words = null;
    try { words = content.passageText(m.content_id); } catch { words = null; }

    return { ok: true, words, cite: { capture_sha: sha, extent: cloneRecord(c.extent), content_id: m.content_id } };
  }

  /** R30 (T45; Actions D7; v0.2 rule 16): a proposal (R2) of one duty from a body's reply (`promise`) or a report
   *  (`required_response`), arising in its held capture (R4), quoting an extent of it word for word. A promise is the
   *  body's commitment, dated by the whole calendar date its words state, resting on a held `commitment` standard or a
   *  `standards` R9 proposal (adoption then waits on that proposal's). A required response rests on the report held as
   *  a `court` standard, its date by the governing view's rule (R5) for a body answering that report, else undetermined.
   *  Refused under R1 and R29 as any duty is.
   *  @param {FieldsIn} [a] `kind` (one of `RESPONSE_KINDS`), `arisingIn`, `quote` (`{captureSha, extent}`), `obligor`,
   *    `performance`, `standard` or `standardProposal`, `rule`, `why`, `by`
   *  @returns {ProposeAnswer | ExtentRefusal | ProposalRead | null} standards' own refusal of the proposal named; null
   *    only where the report's standard reads differently on a second read (R1's own check then passes it) */
  proposeFromResponse(a = {}) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    if (!said(b.by)) { const m = memberOnly(b.by, localize("duties.index.proposing_response_no_stamp", "proposing an obligation from a response with no stamp")); if (m) return m; }
    /* DEC-49 REGION is-duty-response-kind */
    if (!oneOf(RESPONSE_KINDS, b.kind))
      return refusal("RESPONSE_KIND_UNKNOWN", localize("duties.index.the_kind_is_one_of", "the kind is one of {RESPONSE_KINDS}.", { RESPONSE_KINDS: String(RESPONSE_KINDS.join(", ")) }), { kinds: [...RESPONSE_KINDS] });
    /* END DEC-49 REGION is-duty-response-kind */
    const ai = str(b.arisingIn).toLowerCase();
    const home = /^[0-9a-f]{64}$/.test(ai) && this.provenance ? this.provenance.homeOf(ai) : null;
    /* DEC-49 REGION is-duty-arising */
    if (!home || (this.membership && !this.membership.inSight(home.bundleId, isMember(b.by) ? str(b.by) : SYSTEM_VIEWER)))
      return refusal("ARISING_IN_NOT_HELD", localize("duties.index.arisingin_names_the_held_capture", "arisingIn names the held capture of the reply or report."), { arising_in: said(b.arisingIn) ? b.arisingIn.slice(0, 80) : null });
    /* END DEC-49 REGION is-duty-arising */
    const q = this.#extentWords(b.quote, "quote", b.by, (sha) => {
      /* DEC-49 REGION is-duty-response-extent */
      if (sha !== ai) return refusal("RESPONSE_EXTENT_NOT_IN", localize("duties.index.the_quote_is_an_extent", "the quote is an extent of another capture than the one the obligation arises in."),
                                     { quote: sha.slice(0, 80), arising_in: ai });
      /* END DEC-49 REGION is-duty-response-extent */
      return null;
    });
    if (!q.ok) return q;
    const base = { modality: "duty", obligor: b.obligor, performance: isObj(b.performance) ? b.performance : { act: b.performance },
                   arising_in: ai, response: { kind: b.kind, quote: q.cite }, by: b.by };
    if (b.kind === "promise") {
      const day = reviewDay(q.words);
      /* DEC-49 REGION is-duty-promise-date */
      if (!day.ok) return refusal("PROMISE_DATE_UNREAD", q.words === null ? localize("duties.index.the_quotes_words_are_not", "the quote's words are not held as read text.")
                                    : localize("duties.index.why_the_words_are_kept_2", "{why}; the words are kept as written: \"{String}\".", { why: String(day.why), String: String(String(q.words).slice(0, 200)) }),
                                  { quote: q.cite, words: q.words === null ? null : String(q.words).slice(0, 500) });
      /* END DEC-49 REGION is-duty-promise-date */
      /** @type {GivenRecord} */
      let source;
      if (said(b.standard)) {
        const std = this.#standard(b.standard);
        if (!std) return noSuchStandard(b.standard);
        const k = commitmentRefusal(std.kind, b.standard);
        if (k) return k;
        source = { kind: "standard", standard: b.standard };
      } else if (said(b.standardProposal)) {
        const sp = this.#standardProposal(b.standardProposal);
        if (sp.refused) return sp.refused;
        source = sp.adopted ? { kind: "standard", standard: sp.adopted } : { kind: "standard", standard_proposal: sp.id };
        const k = commitmentRefusal(sp.adopted ? (this.#standard(sp.adopted) || {}).kind : sp.kind ?? "commitment", sp.adopted || sp.id);
        if (k) return k;
      } else return noSuchStandard(null, { why: word("duties.why.promise_rests_held") });
      return this.propose({ ...base, source, trigger: { kind: "date", date: day.date }, time: { basis: "commitment", citation: q.cite.content_id },
                            why: said(b.why) ? b.why : word("duties.why.body_promise_reply", { date: String(day.date) }) });
    }
    const std = said(b.standard) ? this.#standard(b.standard) : null;
    /* a standard is read only for a named one */
    if (!std || !said(b.standard)) return noSuchStandard(said(b.standard) ? b.standard : null);
    if (std.kind !== "court") return this.#sourceRefusal({ kind: "court", standard: b.standard });
    const from = isObj(std.period) && typeof std.period.from === "string" ? std.period.from.slice(0, 10) : null;
    /* DEC-49 REGION is-duty-trigger */
    if (!from || !isCalendarDate(from))
      return refusal("UNKNOWN_TRIGGER", localize("duties.index.a_required_response_is_started", "a required response is started by the report's date, and the report held as a standard states none (its period's start)."),
                     { standard: b.standard });
    /* END DEC-49 REGION is-duty-trigger */
    /** @type {GivenRecord} */
    const time = { basis: "rule", response_to: { standard: b.standard, issuer: issuerNames(std) } };
    if (said(b.rule)) {
      const named = responseRules(this.view(), time.response_to).find((d) => d.rule === b.rule);
      /* DEC-49 REGION is-duty-time */
      if (!named) return refusal("BAD_TIME", localize("duties.index.the_rule_named_is_not", "the rule named is not one the governing view holds for a body answering this report."), { rule: b.rule.slice(0, 80) });
      /* END DEC-49 REGION is-duty-time */
      Object.assign(time, { rule: named.rule, ...(said(named.applies_to) ? { applies_to: named.applies_to } : {}) });
    }
    return this.propose({ ...base, source: { kind: "court", standard: b.standard }, trigger: { kind: "date", date: from }, time,
                          why: said(b.why) ? b.why : word("duties.why.response_report_requires") });
  }

  /* R30 (K2806): a `standards` R9 proposal, read through `standards.standardProposalRead` (its R54): `{id, kind, adopted}`,
     or `{refused}` with standards' own `STANDARD_NO_SUCH_PROPOSAL`; failing closed when standards cannot answer. */
  /** @param {string} id @returns {StandardProposal} */
  #standardProposal(id) {
    const s = this.standards;
    /** @type {ProposalRead | null | undefined} */
    let r = null;
    if (s && typeof s.standardProposalRead === "function") { try { r = s.standardProposalRead({ proposal: id, viewer: SYSTEM_VIEWER }); } catch { r = null; } }
    if (r && r.ok === false) return { refused: r };
    /** @type {ProposalRead | null | undefined} standards' proposal, its members read loosely */
    const p = r && isObj(r.proposal) ? r.proposal : r;
    const pid = isObj(p) ? p.id ?? id : undefined;
    if (!isObj(p) || !said(pid)) {
      /* DEC-49 REGION is-duty-source-held */
      return { refused: refusal("DUTY_SOURCE_NOT_HELD", localize("duties.index.the_proposed_commitment_cannot_be", "the proposed commitment cannot be read here, so whether it is adopted is not known."),
                                { standard_proposal: String(id).slice(0, 80) }) };
      /* END DEC-49 REGION is-duty-source-held */
    }
    const ad = isObj(p.adoption) ? p.adoption : null;
    return { id: pid, kind: p.kind ?? null, adopted: ad && said(ad.standard) ? ad.standard : null };
  }

  /* R30: at adoption, a duty resting on a standards proposal names the standard it was adopted as, or is refused. */
  /** @param {FieldsOut} fields @returns {DutiesRefusal | null} */
  #heldSource(fields) {
    const src = isObj(fields.source) ? fields.source : null;
    if (!src || said(src.standard) || !said(src.standard_proposal)) return null;
    const sp = this.#standardProposal(src.standard_proposal);
    if (sp.adopted) {
      const k = commitmentRefusal((this.#standard(sp.adopted) || {}).kind, sp.adopted);
      if (k) return k;
      fields.source = { kind: "standard", standard: sp.adopted, adopted_from: src.standard_proposal };
      return null;
    }
    /* DEC-49 REGION is-duty-source-held */
    return refusal("DUTY_SOURCE_NOT_HELD", localize("duties.index.the_commitment_standard_proposal_is", "the commitment {standard_proposal} is still a proposal; adopt it as a standard first.", { standard_proposal: String(src.standard_proposal) }),
                   { standard_proposal: src.standard_proposal });
    /* END DEC-49 REGION is-duty-source-held */
  }

  /** R2, R3: a member adopts a proposal in one act, naming the clause.
   *  @param {FieldsIn} [a] `proposalId`, `clause`, `by` @returns {AdoptAnswer} */
  adopt(a = {}) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    const m = memberOnly(b.by, "adopting an obligation");
    if (m) return m;
    const c = noClause(b.clause);
    if (c) return c;
    const p = this.#proposalOne(`SELECT * FROM duty_proposals WHERE proposal_id=?`, Number(b.proposalId));
    /* DEC-49 REGION is-duty-proposal */
    if (!p) return refusal("DUTY_NO_SUCH_PROPOSAL", localize("duties.index.no_proposal_answers_to_that", "no proposal answers to that id."), { proposal_id: /** @type {JsonValue} */ (b.proposalId ?? null) });
    if (p.adopted_duty) return refusal("ALREADY_ADOPTED", localize("duties.index.the_proposal_was_adopted", "the proposal was adopted."), { duty_id: p.adopted_duty });
    /* END DEC-49 REGION is-duty-proposal */
    /* R2: a proposal's `fields_json` is this module's own column; decoding it is a read of its own channel */
    const fields = /** @type {FieldsOut} */ (safeJson(p.fields_json));
    const held = this.#heldSource(fields);
    if (held) return held;
    const r = this.fieldRefusal(fields);
    if (r) return r;
    return this.#adoptFields(fields, { by: str(b.by), clause: str(b.clause), proposal: p.proposal_id });
  }

  /** R3: a member's own declaration is its adoption in the same act.
   *  @param {FieldsIn} [a] the duty's fields, `clause` and `by` @returns {AdoptAnswer} */
  declare(a = {}) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    const m = memberOnly(b.by, "declaring an obligation");
    if (m) return m;
    const c = noClause(b.clause);
    if (c) return c;
    const fields = Duties.#fields(b);
    const r = this.fieldRefusal(fields);
    if (r) return r;
    return this.#adoptFields(fields, { by: str(b.by), clause: str(b.clause), proposal: null });
  }

  /* R3: allocates `DUT-<year>-NNNN`, records who, when and the clause, version 1. */
  /* `clause` reaches here checked by `noClause` (a non-blank string); passed trimmed, trimmed again as it always was. */
  /** @param {FieldsOut} fields @param {{ by: string, clause: string, proposal: number | null }} who @returns {AdoptAnswer} */
  #adoptFields(fields, { by, clause, proposal }) {
    const at = this.#stamp();
    return this.#told(() => this.record.transact(() => {
      const alloc = this.record.allocId("DUT", at.slice(0, 4));
      /* record-core's refusal (`MINT_EXHAUSTED`) carries `ok` and an id none (its R76: `"ok" in` tells the two apart) */
      if ("ok" in alloc) return alloc;
      const id = alloc.id;
      let g = this.#write("duties", { duty_id: id, modality: fields.modality, obligor: fields.obligor, obligee: fields.obligee ?? null,
                                      enforcer: fields.enforcer ?? null, arising_in: Duties.capturedIn(fields), version: 1, adopted_by: by, adopted_at: at, clause: clause.trim(),
                                      proposal_id: proposal });
      if (g) return g;
      g = this.#write("duty_versions", { duty_id: id, version: 1, fields_json: canonicalJson(fields), reason: null, by_member: by, at });
      if (g) return g;
      if (proposal !== null) this.sql.exec(`UPDATE duty_proposals SET adopted_duty=? WHERE proposal_id=? AND adopted_duty IS NULL`, id, proposal);
      return { ok: true, duty_id: id, version: 1, adopted_by: by, at, clause: clause.trim(), proposal_id: proposal, tracked: true };
    }));
  }

  /* ===================================================================== *
   * R6: revise, withdraw
   * ===================================================================== */

  /** R6: a new version with who, when and why; R1 re-checked; every earlier version kept.
   *  @param {FieldsIn} [a] `dutyId`, the fields changed, `reason`, `by` @returns {ReviseAnswer} */
  revise(a = {}) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    const m = memberOnly(b.by, "revising an obligation");
    if (m) return m;
    const n = noReason(b.reason);
    if (n) return n;
    if (!said(b.dutyId)) return noDuty();
    const d = this.#dutyOne(`SELECT * FROM duties WHERE duty_id=?`, b.dutyId);
    if (!d) return noSuchDuty(b.dutyId);
    /* DEC-49 REGION is-duty-live */
    if (d.withdrawn_at) return refusal("DUTY_WITHDRAWN", localize("duties.index.a_withdrawn_obligation_is_not", "a withdrawn obligation is not revised."), { duty_id: d.duty_id });
    /* END DEC-49 REGION is-duty-live */
    const cur = this.#fieldsOf(d.duty_id, d.version);
    const changes = Duties.#fields(b);
    const next = Duties.#fields({ ...cur, ...changes });
    const r = this.fieldRefusal(next);
    if (r) return r;
    const at = this.#stamp();
    return this.#told(() => this.record.transact(() => {
      const v = d.version + 1;
      const g = this.#write("duty_versions", { duty_id: d.duty_id, version: v, fields_json: canonicalJson(next), reason: str(b.reason), by_member: str(b.by), at });
      if (g) return g;
      this.sql.exec(`UPDATE duties SET version=?, obligee=?, enforcer=?, obligor=?, modality=?, arising_in=? WHERE duty_id=?`,
                    v, next.obligee ?? null, next.enforcer ?? null, next.obligor, next.modality, Duties.capturedIn(next), d.duty_id);
      return { ok: true, duty_id: d.duty_id, version: v, prior_version: d.version, by: str(b.by), at, reason: str(b.reason) };
    }));
  }

  /** R6: a withdrawn duty remains, shown withdrawn, and derives no further occurrences.
   *  @param {FieldsIn} [a] `dutyId`, `reason`, `by` @returns {WithdrawAnswer} */
  withdraw(a = {}) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    const m = memberOnly(b.by, "withdrawing an obligation");
    if (m) return m;
    const n = noReason(b.reason);
    if (n) return n;
    if (!said(b.dutyId)) return noDuty();
    const d = this.#dutyOne(`SELECT * FROM duties WHERE duty_id=?`, b.dutyId);
    if (!d) return noSuchDuty(b.dutyId);
    if (d.withdrawn_at) return { ok: true, already: true, duty_id: d.duty_id, withdrawn_at: d.withdrawn_at, withdrawn_by: d.withdrawn_by };
    const at = this.#stamp();
    return this.#told(() => this.record.transact(() => {
      this.sql.exec(`UPDATE duties SET withdrawn_at=?, withdrawn_by=?, withdraw_reason=? WHERE duty_id=? AND withdrawn_at IS NULL`,
                    at, str(b.by), str(b.reason), d.duty_id);
      return { ok: true, duty_id: d.duty_id, withdrawn_at: at, withdrawn_by: str(b.by), reason: str(b.reason) };
    }));
  }

  /* ===================================================================== *
   * R26: the arming notice
   * ===================================================================== */

  /** R26 (N605, K1666): one listener per module, told `{duty}` (the duty's id) once, after a duty is adopted, declared,
   *  revised or withdrawn, so `scheduler` re-arms its wake for R13's consumer. A malformed or second registration is
   *  refused through `membership.listenerRefusal`. */
  /** @param {string} module @param {(args: { duty: string }) => unknown} fn @returns {ListenerAnswer} */
  onDutyTracked(module, fn) {
    const r = listenerRefusal(this.#tracked, module, fn, { slot: "duty_tracked" });
    if (r) return r;
    this.#tracked.push({ module, fn });
    return { ok: true, module };
  }
  /* R26: runs the act (its transaction whole), then tells each listener once when it stood; a listener that throws
     never undoes the act, nor stops the others, and the notice writes nothing. */
  /** @template R @param {() => R} act @returns {R} */
  #told(act) {
    const r = act();
    if (isObj(r) && r.ok === true && said(r.duty_id))
      for (const l of this.#tracked) { try { l.fn({ duty: r.duty_id }); } catch { /* the act stands (R26) */ } }
    return r;
  }

  /** R20 (K1563): the capture a duty's source item rests on, for the read contract's `arising_in`; else null. */
  /** @param {FieldsOut} fields @returns {string | null} */
  static capturedIn(fields) {
    return said(fields.arising_in) && /^[0-9a-f]{64}$/.test(fields.arising_in) ? fields.arising_in : null;
  }

  /* R2: a version's `fields_json` is this module's own column; decoding it is a read of its own channel. */
  /*    Every duty holds its versions' rows (R3, R6), each written whole by this module, so its fields are read as held. */
  /** @param {string} dutyId @param {number} version @returns {DutyFields} */
  #fieldsOf(dutyId, version) {
    const v = this.#versionRows(`SELECT fields_json FROM duty_versions WHERE duty_id=? AND version=?`, dutyId, version)[0] || null;
    return /** @type {DutyFields} */ (v ? safeJson(v.fields_json) : null);
  }

  /* ===================================================================== *
   * R7, R8, R22: reads, sight, in force
   * ===================================================================== */

  /** R22: whether `viewer` may see a duty: every bundle its fields name (its project, the capture it arises in, each
   *  quoted passage's) must be in the viewer's sight; one with none follows its source, group-wide. An absent viewer
   *  sees nothing (internal callers pass `INTERNAL`).
   *  @param {DutyFields | null} fields @param {unknown} viewer a stamp, or `INTERNAL` @returns {boolean} */
  visible(fields, viewer) {
    if (viewer === INTERNAL) return true;
    if (typeof viewer !== "string" || !KNOWN_VIEWER.test(viewer) || !fields) return false;
    /** @type {unknown[]} */
    const bundles = [];
    if (said(fields.project)) bundles.push(fields.project);
    if (said(fields.arising_in) && /^[0-9a-f]{64}$/.test(fields.arising_in)) {
      const h = this.provenance ? this.provenance.homeOf(fields.arising_in) : null;
      bundles.push(h ? h.bundleId : null);
    }
    for (const rs of Array.isArray(fields.reported_status) ? fields.reported_status : []) {
      const row = this.content && said(rs.extent) ? this.content.contentRow(rs.extent) : null;
      if (!row) bundles.push(null);
      else if (row.bundle_id) bundles.push(row.bundle_id);
    }
    return bundles.every((bid) => said(bid) && !!this.membership && this.membership.inSight(bid, viewer));
  }

  /** R8: `in_force` derived at `date`, never stored.
   *  @param {DutyFields} fields @param {string} date @param {unknown} [viewer] @returns {InForce} */
  inForce(fields, date, viewer = null) {
    /** @type {DutySource} */
    const src = fields.source || {};
    if (src.kind === "practice") return { state: word("duties.state.held_practice"), why: word("duties.why.measured_practice_held") };
    if (src.kind === "dependency") return { state: word("duties.state.held_dependency"), why: word("duties.why.dependency_held_dependency") };
    if (!this.standards || typeof this.standards.inForceAt !== "function")
      return { state: "undetermined", why: word("duties.why.standards_service_available") };
    try {
      const r = this.standards.inForceAt({ standard: src.standard, portion: src.portion, date, viewer: Duties.#reader(viewer) });
      if (!r || !r.state) return { state: "undetermined", why: word("duties.why.standard_force_answer") };
      return { state: r.state, why: r.why ?? null, ...(r.version ? { version: r.version } : {}) };
    } catch (e) { return { state: "undetermined", why: word("duties.why.force_read_failed", { e: String(errText(e).slice(0, 200)) }) }; }
  }

  /** @param {DutyRow} d @param {unknown} viewer @param {string} date @param {UseMemo} [memo] @returns {DutyView} */
  #dutyView(d, viewer, date, memo = {}) {
    const fields = this.#fieldsOf(d.duty_id, d.version);
    /* R2: each version's `fields_json`, this module's own column, decoded as held */
    const versions = this.#versionRows(`SELECT version, fields_json, reason, by_member, at FROM duty_versions WHERE duty_id=? ORDER BY version`, d.duty_id)
      .map((v) => ({ version: v.version, fields: /** @type {DutyFields | null} */ (safeJson(v.fields_json)), reason: v.reason, by: v.by_member, at: v.at }));
    const p = d.proposal_id === null ? null : this.#proposalOne(`SELECT * FROM duty_proposals WHERE proposal_id=?`, d.proposal_id);
    return {
      duty_id: d.duty_id, ...fields, version: d.version, versions,
      proposal: p ? { proposal_id: p.proposal_id, ...Duties.#label(p.proposed_by), why: p.why, at: p.at } : null,
      adoption: { by: d.adopted_by, at: d.adopted_at, clause: d.clause },
      withdrawn: d.withdrawn_at ? { at: d.withdrawn_at, by: d.withdrawn_by, reason: d.withdraw_reason } : null,
      in_force: { date, ...this.inForce(fields, date, viewer) },
      words: fields.modality === "power" ? "power" : "obligation",
      ...(fields.modality === "power" ? { uses: this.#useCount(d, fields, viewer, memo) } : {}),
    };
  }

  /** R7: every field, its versions, its proposal and adoption, and `in_force` at the read's date.
   *  @param {{ dutyId?: Given, at?: Given, viewer?: Viewer }} [a] @returns {ReadDutyAnswer} */
  readDuty(a = {}) {
    /** @type {{ dutyId?: Given, at?: Given, viewer?: Viewer }} */
    const b = isObj(a) ? a : {};
    if (!said(b.dutyId)) return noDuty();
    const d = this.#dutyOne(`SELECT * FROM duties WHERE duty_id=?`, b.dutyId);
    if (!d || !this.visible(this.#fieldsOf(d.duty_id, d.version), b.viewer)) return { ok: true, found: false, duty_id: b.dutyId };
    const date = said(b.at) ? b.at.slice(0, 10) : this.#stamp().slice(0, 10);
    return { ok: true, found: true, duty: this.#dutyView(d, b.viewer, date) };
  }

  /** R7: the duties by the entity's place in them, bounded 1–500, from the index `duties (obligor)`.
   *  @param {DutiesOfArgs} [a] @returns {DutiesOfAnswer} */
  dutiesOf(a = {}) {
    /** @type {DutiesOfArgs} */
    const b = isObj(a) ? a : {};
    if (!said(b.entity)) return noEntity("duties are listed for one entity, named by its id");
    const as = b.as === undefined || b.as === null ? "obligor" : b.as;
    if (typeof as !== "string" || !oneOf(["obligor", "obligee", "enforcer"], as))
      return { ok: false, reason: "BAD_PLACE", detail: localize("duties.index.place_one_of", "as is one of obligor, obligee, enforcer") };
    const n = Number(b.limit);
    const limit = Number.isInteger(n) ? Math.min(Math.max(n, 1), LIST_MAX) : LIST_DEFAULT;
    const date = said(b.at) ? b.at.slice(0, 10) : this.#stamp().slice(0, 10);
    /** @type {DutyView[]} */
    const out = [];
    /** @type {UseMemo} */
    const memo = {};
    let truncated = false;
    for (const d of this.#dutyRows(`SELECT * FROM duties WHERE ${as}=? ORDER BY duty_id`, b.entity)) {
      if (!this.visible(this.#fieldsOf(d.duty_id, d.version), b.viewer)) continue;
      if (out.length === limit) { truncated = true; break; }
      out.push(this.#dutyView(d, b.viewer, date, memo));
    }
    return { ok: true, entity: b.entity, as, duties: out, count: out.length, limit, truncated };
  }

  /* ===================================================================== *
   * R9–R12, R16: occurrences derived on read
   * ===================================================================== */

  /** R16: a later module registers once; `fn({duty, from, to})` answers its items that trigger an occurrence.
   *  @param {string} module @param {(args: TriggerSourceArgs) => (readonly TriggerItem[] | null | undefined)} fn @returns {ListenerAnswer} */
  registerTriggerSource(module, fn) {
    const r = listenerRefusal(this.#sources, module, fn, { slot: "trigger_source" });
    if (r) return r;
    this.#sources.push({ module, fn });
    Duties.#order(this.#sources);
    return { ok: true, module };
  }
  /** R12: a later module registers once; `fn({duty, occurrence})` answers measured evidence R10 reads as a match.
   *  @param {string} module @param {(args: EvidenceArgs) => (EvidenceItem | readonly EvidenceItem[] | null | undefined)} fn @returns {ListenerAnswer} */
  registerOccurrenceEvidence(module, fn) {
    const r = listenerRefusal(this.#evidence, module, fn, { slot: "occurrence_evidence" });
    if (r) return r;
    this.#evidence.push({ module, fn });
    Duties.#order(this.#evidence);
    return { ok: true, module };
  }
  /** @param {{ module: string }[]} list @returns {void} */
  static #order(list) {
    /** @param {string} m @returns {number} */
    const rank = (m) => { const i = MODULE_ORDER.indexOf(m); return i < 0 ? MODULE_ORDER.length : i; };
    list.sort((x, y) => rank(x.module) - rank(y.module));
  }

  /* R9: the occurrence key, deterministic from the duty, its version and its trigger instance. */
  /** @param {string} dutyId @param {number} version @param {string} kind @param {Given} ref @returns {string} */
  static occurrenceKey(dutyId, version, kind, ref) {
    return `OCC-${sha256HexSync(canonicalJson({ duty: dutyId, version, trigger: kind, ref })).slice(0, 32)}`;
  }

  /* R9, R16: the trigger instances in the window, each `{kind, ref, date, label?}`; `sourceErrors` beside. */
  /** @param {string} dutyId @param {number} version @param {DutyFields} fields @param {Given} from @param {Given} to
   *  @param {Viewer | null} viewer @returns {{ instances: Instance[], errors: SourceError[] }} */
  #instances(dutyId, version, fields, from, to, viewer) {
    /** @type {DutyTrigger | { kind?: undefined }} */
    const t = fields.trigger || {};
    const zone = this.#zone();
    /** @type {Instance[]} */
    const out = [];
    /** @type {SourceError[]} */
    const errors = [];
    /* an unread bound is handed to `compare` as it reads, which throws for it, as it always has */
    /** @param {DateRead} dt @returns {boolean} */
    const inWindow = (dt) => {
      if (!dt || isUndet(dt)) return true;
      const a = compare(dt, /** @type {When} */ (this.#dt(from, zone))), b = compare(dt, /** @type {When} */ (this.#dt(to, zone)));
      return a !== "before" && b !== "after";
    };
    if (t.kind === "event") {
      /** @type {EventsPage | null | undefined} */
      let r = null;
      try { r = this.events ? this.events.eventsFor({ entity: t.entity, kinds: [t.event_kind], from, to, limit: LIST_MAX, viewer: Duties.#reader(viewer) }) : null; } catch (e) { errors.push({ source: "events", error: errText(e).slice(0, 200) }); }
      const evs = r ? [...(Array.isArray(r.events) ? r.events : Array.isArray(r.items) ? r.items : []),
                       ...(Array.isArray(r.placed_nowhere) ? r.placed_nowhere : [])] : [];
      if (r && r.truncated) errors.push({ source: "events", error: localize("duties.index.the_events_read_stopped_at", "the events read stopped at its bound of {v1}", { v1: String(r.limit ?? LIST_MAX) }), truncated: true });
      if (!this.events) errors.push({ source: "events", error: localize("duties.index.events_not_available", "the events service is not available") });
      for (const ev of evs) {
        if (ev.kind !== undefined && ev.kind !== t.event_kind) continue;
        const date = this.#whenOf(ev);
        if (!inWindow(date)) continue;
        out.push({ kind: "event", ref: ev.event_id, date, label: ev.label ?? null });
      }
    } else if (t.kind === "recurrence") {
      const r = Duties.#orUnreadable(() => expandRecurrence({ rrule: t.rrule, dtstart: t.dtstart, zone: t.zone || zone, from: String(from).slice(0, 10), to: String(to).slice(0, 10) }));
      if (("refused" in r && r.refused) || ("undetermined" in r && r.undetermined) || !("instances" in r)) errors.push({ source: "recurrence", error: r.why });
      else {
        for (const i of r.instances) out.push({ kind: "recurrence", ref: i.value, date: { value: i.value, precision: i.precision, zone: i.zone } });
        if (r.truncated) errors.push({ source: "recurrence", error: localize("duties.index.expansion_stopped_at_bound", "the expansion stopped at its bound (24 months or 500 instances)"), truncated: true });
      }
    } else if (t.kind === "date") {
      const date = this.#dt(t.date, zone);
      if (inWindow(date)) out.push({ kind: "date", ref: typeof t.date === "string" ? t.date : t.date.value, date });
    } else if (t.kind === "source") {
      const s = this.#sources.find((x) => x.module === t.source);
      if (!s) errors.push({ source: t.source, error: localize("duties.index.trigger_source_unregistered", "no module has registered this trigger source") });
      else {
        /** @type {readonly TriggerItem[] | null | undefined} */
        let items;
        /* R16 (N595, K1649): the source reads as its reader does, so a member's read sees what the member may see */
        try { items = s.fn({ duty: { duty_id: dutyId, version, ...cloneFields(fields) }, from, to, viewer: Duties.#listenerViewer(viewer) }); }
        catch (e) { errors.push({ source: t.source, error: errText(e).slice(0, 200) }); items = []; }
        for (const it of isList(items) ? items : []) {
          /* R23: the group's own checkpoint is never an occurrence of a body's duty */
          if (!isObj(it) || it.group_checkpoint === true || !said(it.ref)) continue;
          /** @type {DateRead} */
          const date = it.date === undefined || it.date === null ? null : this.#dt(it.date, zone) || { undetermined: true, why: word("duties.why.source_item_date") };
          if (!inWindow(date)) continue;
          out.push({ kind: "source", source: t.source, ref: it.ref, date, label: it.label ?? null });
        }
      }
    }
    return { instances: out, errors };
  }

  /* R9, R18 (K1431): the due date of one instance, `{due, basis_kind, law_set, trace}` or undetermined. */
  /** @param {DutyFields} fields @param {DateRead} date @param {ViewRead} view @returns {DueRead} */
  #dueOf(fields, date, view) {
    /** @type {DutyTime} */
    const tm = fields.time || {};
    if (!date) return { undetermined: true, why: word("duties.why.trigger_date_placed"), rc: "trigger_undated" };
    if (isUndet(date)) return { undetermined: true, why: word("duties.why.trigger_date_undetermined", { why: String(date.why) }), rc: "trigger_undated" };
    try {
      if (tm.basis === "rule") {
        const rules = Array.isArray(view.deadlines) ? view.deadlines : [];
        /** @type {Deadline | undefined} */
        let rule;
        if (said(tm.rule)) {
          const found = rules.find((d) => d && d.rule === tm.rule && (!said(tm.applies_to) || d.applies_to === tm.applies_to));
          if (!found) return { undetermined: true, why: word("duties.why.active_jurisdiction_profiles", { rule: String(tm.rule), applies_to: String(said(tm.applies_to) ? ` for ${tm.applies_to}` : "") }), basis_kind: "rule", law_set: true, rc: "deadline_not_held" };
          rule = found;
        } else {
          /* R30: a report's required response, its rule chosen on each read from the governing view (R5): the deadlines
             a body owes, started by the report's issuer; one is used, several or none leave the date undetermined */
          const c = responseRules(view, tm.response_to);
          /* R33: none held is `deadline_not_held`; several held and none named, `due_not_computed` (K3243) */
          if (c.length !== 1 || !c[0]) return { undetermined: true, basis_kind: "rule", law_set: true, ...(c.length ? { candidates: c.map((d) => d.rule) } : {}),
            rc: c.length ? "due_not_computed" : "deadline_not_held",
            why: c.length ? word("duties.why.active_jurisdiction_profiles_hold", { c: String(c.length), response_to: String(responseWho(tm.response_to)), rule: String(c.map((d) => d.rule).join(", ")) })
                          : word("duties.why.active_jurisdiction_profiles_hold_deadline", { response_to: String(responseWho(tm.response_to)) }) };
          rule = c[0];
        }
        /* each arm above holds its rule here: found, or the one the view holds for the report */
        return computed(civilDue({ basis: "rule", rule, anchor: date, view, office: tm.office ?? null, factOf: this.factOf }));
      }
      if (tm.basis === "commitment" || tm.basis === "window") {
        const d = tm.date !== undefined ? this.#dt(tm.date) : date;
        return computed(civilDue({ basis: tm.basis, date: d, citation: tm.citation ?? null }));
      }
      if (tm.basis === "dependency") return computed(civilDue({ basis: "dependency", precedes: date, lead: leadOf(tm.lead), why: tm.why, view, factOf: this.factOf }));
    } catch (e) { return { undetermined: true, why: word("duties.why.due_date_computed", { e: String(errText(e).slice(0, 200)) }), rc: "due_not_computed" }; }
    return { undetermined: true, why: word("duties.why.due_date_basis"), rc: "due_not_computed" };
  }

  /* R10: met, met late, or undetermined, for a match dated `when` against `due`. */
  /** @param {DateRead} when @param {Due | When} due @returns {OccState} */
  static #metState(when, due) {
    if (!when || isUndet(when)) return { state: "undetermined", why: isUndet(when) ? word("duties.why.matched_event_date", { why: String(when.why) }) : word("duties.why.matched_event_placed"), rc: "match_undated" };
    const b = bounds(when);
    if (isUndet(b) || b.earliest === null || b.latest === null) return { state: "undetermined", why: word("duties.why.matched_event_date_open"), rc: "match_undated" };
    const onTime = overdueOn({ due, at: minusSecond(b.latest), side: "body" });
    if (onTime === "not_overdue") return { state: "met", why: word("duties.why.matching_event_falls") };
    const late = overdueOn({ due, at: b.earliest, side: "body" });
    if (late === "overdue") return { state: "met_late", why: word("duties.why.matching_event_falls_due") };
    return { state: "undetermined", why: word("duties.why.matching_event_falls_due_date", { say: String(isObj(onTime) ? onTime.why : isObj(late) ? late.why : word("duties.why.precision_held_say")) }),
             rc: hasCandidates(due) ? "due_between_days" : "order_unsettled" };
  }

  /** R9–R12: each occurrence in the window, its state as of `asOf`, why, its evidence and its recorded transitions.
   *  @param {OccurrencesArgs} [a] @returns {OccurrencesAnswer} */
  occurrencesOf(a = {}) {
    /** @type {OccurrencesArgs} */
    const b = isObj(a) ? a : {};
    if (!said(b.dutyId)) return noDuty();
    /* DEC-49 REGION is-duty-as-of */
    if (!said(b.asOf) || !ISO_TS_RE.test(b.asOf)) return refusal("NO_AS_OF", localize("duties.index.asof_is_an_instant_yyyy", "asOf is an instant (YYYY-MM-DDTHH:MM:SSZ); nothing reads now itself."));
    /* END DEC-49 REGION is-duty-as-of */
    const d = this.#dutyOne(`SELECT * FROM duties WHERE duty_id=?`, b.dutyId);
    if (!d) return noSuchDuty(b.dutyId);
    const fields = this.#fieldsOf(d.duty_id, d.version);
    if (!this.visible(fields, b.viewer)) return noSuchDuty(b.dutyId);
    const from = b.from ?? addDays(d.adopted_at.slice(0, 10), -TRACK_BACK_DAYS), to = b.to ?? b.asOf.slice(0, 10);
    return { ok: true, duty_id: d.duty_id, version: d.version, as_of: b.asOf, from, to, ...this.#derive(d, fields, from, to, b.asOf, b.viewer) };
  }

  /** @param {DutyRow} d @param {DutyFields} fields @param {Given} from @param {Given} to @param {string} asOf @param {Viewer | null} viewer
   *  @returns {Derived} */
  #derive(d, fields, from, to, asOf, viewer) {
    const view = this.view();
    const { instances, errors } = this.#instances(d.duty_id, d.version, fields, from, to, viewer);
    /** @type {Occurrence[]} */
    const occurrences = [];
    const inForce = this.inForce(fields, asOf.slice(0, 10), viewer);
    for (const inst of instances) {
      /* R6: a withdrawn duty derives no occurrence triggered after its withdrawal */
      if (d.withdrawn_at && inst.date && !isUndet(inst.date) && compare(inst.date, d.withdrawn_at) === "after") continue;
      const key = Duties.occurrenceKey(d.duty_id, d.version, inst.kind, inst.ref);
      occurrences.push(this.#occurrence(d, fields, inst, key, asOf, view, inForce, viewer));
    }
    return { occurrences, source_errors: errors, withdrawn: d.withdrawn_at ? { at: d.withdrawn_at, by: d.withdrawn_by, reason: d.withdraw_reason } : null };
  }

  /** @param {DutyRow} d @param {DutyFields} fields @param {Instance} inst @param {string} key @param {string} asOf
   *  @param {ViewRead} view @param {InForce} inForce @param {Viewer | null} viewer @returns {Occurrence} */
  #occurrence(d, fields, inst, key, asOf, view, inForce, viewer) {
    const due = this.#dueOf(fields, inst.date, view);
    const dueUndet = isUndet(due);
    const basis = fields.time?.basis;
    /** @type {Occurrence} */
    const occ = {
      key, trigger: { kind: inst.kind, ref: inst.ref, date: inst.date, ...(inst.source ? { source: inst.source } : {}), ...(inst.label ? { label: inst.label } : {}) },
      due: dueUndet ? { undetermined: true, why: due.why } : { date: due.due, basis_kind: due.basis_kind, law_set: due.law_set, trace: due.trace,
                                                              ...("extension" in due && due.extension ? { extension: due.extension } : {}) },
      evidence: [], transitions: this.#transitions(d.duty_id, key),
    };
    occ.derivation = { source_in_force: inForce, trigger_date: inst.date, due_date: dueUndet ? null : due.due,
                       basis_kind: basis, law_set: basis === "rule", level_searched: LEVEL_SEARCHED,
                       level_says: OBSERVATION_LEVELS[LEVEL_SEARCHED] ? word("duties.level_says") : null };
    /* R12: the governing match, as known on asOf (the latest act recorded on or before it) */
    const acts = this.#matchRows(`SELECT * FROM duty_matches WHERE duty_id=? AND occurrence_key=? AND at<=? ORDER BY seq`, d.duty_id, key, asOf);
    const latest = acts.length ? acts[acts.length - 1] : null;
    /** @type {OccState | null} */
    let state = null;
    if (latest && latest.exception !== null && latest.exception !== undefined) {
      const ex = (fields.exceptions || [])[latest.exception];
      occ.evidence.push({ kind: "exception", exception: ex ?? null, by: latest.by_member, at: latest.at, reason: latest.reason });
      state = { state: "discharged", why: word("duties.why.held_exception_applies", { by_member: String(latest.by_member), at: String(latest.at.slice(0, 10)) }) };
    } else if (latest && latest.event_id) {
      const ev = this.#event(latest.event_id, viewer);
      /** @type {DateRead} */
      const when = ev ? this.#whenOf(ev) : { undetermined: true, why: word("duties.why.matched_event_readable") };
      occ.evidence.push({ kind: "event", event_id: latest.event_id, when, by: latest.by_member, at: latest.at, reason: latest.reason,
                          corrects: acts.length > 1 ? acts.slice(0, -1).map((x) => x.seq) : [] });
      state = dueUndet ? { state: "undetermined", why: word("duties.why.event_matched_due", { why: String(due.why) }), rc: due.rc } : Duties.#metState(when, due.due);
    }
    if (!state) {
      for (const { module, fn } of this.#evidence) {
        /** @type {EvidenceItem | readonly EvidenceItem[] | null | undefined} */
        let got;
        try { got = fn({ duty: { duty_id: d.duty_id, version: d.version, ...cloneFields(fields) }, occurrence: { key, trigger: occ.trigger, due: occ.due }, viewer: Duties.#listenerViewer(viewer) }); }
        catch (e) { occ.evidence.push({ kind: "measured", source: module, error: errText(e).slice(0, 200) }); continue; }
        for (const g of isList(got) ? got : got ? [got] : []) {
          const when = g.when ? this.#dt(g.when) : null;
          occ.evidence.push({ kind: "measured", source: module, evidence: g.evidence ?? null, when, says: word("duties.says.measured_evidence_cited") });
          if (!state && when) state = dueUndet ? { state: "undetermined", why: word("duties.why.measured_evidence_held", { why: String(due.why) }), rc: due.rc } : Duties.#metState(when, due.due);
        }
      }
    }
    if (!state) {
      if (dueUndet) state = { state: "undetermined", why: due.why, rc: due.rc };
      else {
        const o = overdueOn({ due: due.due, at: asOf, side: "body" });
        if (o === "not_overdue") state = { state: "pending", why: word("duties.why.due_date_passed") };
        else if (o === "overdue") state = { state: "overdue", why: word("duties.why.due_date_passed_matching") };
        /* R10, R33: between candidate days (the "possibly overdue" band), or a due held at a precision that does not
           settle the day asked: either way the due date's day is what the record does not settle (K3243) */
        else state = { state: "undetermined", why: o && o.why ? o.why : word("duties.why.due_date_passed_settled"), rc: "due_between_days" };
      }
    }
    occ.state = state.state;
    occ.why = state.why;
    /* R33: beside `why`, which stays for the record, the member-facing reason of an undetermined occurrence */
    occ.reason = state.state === "undetermined" ? reasonWords(state.rc) : null;
    /* an overdue occurrence's due is held (an undetermined one is never overdue) */
    const held = "due" in due ? due.due : undefined;
    const heldValue = isObj(held) && "value" in held ? held.value : undefined;
    if (occ.state === "overdue" && isObj(fields.review) && basis === "commitment") {
      /* R28 (K1431, D241): the body's own review date passed with no review recorded: noticed, never a legal deadline */
      occ.label = NOTICED;
      occ.why = word("duties.why.body_review_date");
      occ.question = word("duties.question.policy_reviewed_date", { date: String(held && heldValue ? heldValue : word("duties.text.stated_review_date")) });
    } else if (occ.state === "overdue") {
      /* a due uncertain between days holds two candidates or more (civil-time R17) */
      const dueWords = typeof held === "string" ? held : held && heldValue ? heldValue
        : isObj(held) && "candidates" in held && held.candidates ? `${/** @type {DateTime} */ (held.candidates[0]).value}–${/** @type {DateTime} */ (held.candidates[1]).value}` : word("duties.text.due_date");
      if (basis === "dependency")
        occ.question = word("duties.question.fact_sequence_record", { due_words: String(dueWords) });
      else occ.question = word("duties.question.record_holds_matching", { act: String(fields.performance?.act), due_words: String(dueWords), as_of: String(asOf.slice(0, 10)) });
    }
    return occ;
  }

  /* ===================================================================== *
   * R12: matching an event to an occurrence (a member's act)
   * ===================================================================== */

  /* An occurrence key the duty derives in a broad window around `asOf` (two years either side), or null. */
  /** @param {DutyRow} d @param {DutyFields} fields @param {string} key @param {string} asOf @returns {Instance | null} */
  #occurrenceAt(d, fields, key, asOf) {
    const day = asOf.slice(0, 10);
    const { instances } = this.#instances(d.duty_id, d.version, fields, addDays(day, -731), addDays(day, 731), INTERNAL);
    for (const inst of instances) if (Duties.occurrenceKey(d.duty_id, d.version, inst.kind, inst.ref) === key) return inst;
    return null;
  }

  /** R12: a member matches an event (or a held exception) to an occurrence, recorded with who, when and why, and
   *  correctable by a later act that keeps this one.
   *  @param {FieldsIn} [a] `dutyId`, `occurrenceKey`, `eventId` or `exception` (a held exception's index), `reason`, `by`, `viewer`
   *  @returns {MatchAnswer} */
  matchEvent(a = {}) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    const m = memberOnly(b.by, localize("duties.index.matching_event_to_obligation", "matching an event to an obligation"));
    if (m) return m;
    const n = noReason(b.reason);
    if (n) return n;
    if (!said(b.dutyId)) return noDuty();
    const d = this.#dutyOne(`SELECT * FROM duties WHERE duty_id=?`, b.dutyId);
    if (!d) return noSuchDuty(b.dutyId);
    const fields = this.#fieldsOf(d.duty_id, d.version);
    const exception = b.exception === undefined || b.exception === null ? null : Number(b.exception);
    if (exception !== null && !(Number.isInteger(exception) && exception >= 0 && exception < (fields.exceptions || []).length))
      return noSuchEvent(null, { exception: b.exception });
    if (exception === null && !this.#event(b.eventId, b.viewer ?? null)) return noSuchEvent(said(b.eventId) ? b.eventId.slice(0, 80) : null);
    const at = this.#stamp();
    /* DEC-49 REGION is-duty-occurrence */
    if (!said(b.occurrenceKey) || !OCCURRENCE_KEY.test(b.occurrenceKey) || !this.#occurrenceAt(d, fields, b.occurrenceKey, at))
      return refusal("NO_SUCH_OCCURRENCE", localize("duties.index.no_occurrence_of_this_obligation", "no occurrence of this obligation answers to that key."), { occurrence_key: said(b.occurrenceKey) ? b.occurrenceKey.slice(0, 80) : null });
    /* END DEC-49 REGION is-duty-occurrence */
    const occurrenceKey = b.occurrenceKey;
    return this.record.transact(() => {
      const g = this.#write("duty_matches", { duty_id: d.duty_id, occurrence_key: occurrenceKey, event_id: exception === null ? b.eventId : null,
                                              exception, reason: str(b.reason), by_member: str(b.by), at });
      if (g) return g;
      return { ok: true, duty_id: d.duty_id, occurrence_key: occurrenceKey, event_id: exception === null ? b.eventId : null, exception,
               by: str(b.by), at, reason: str(b.reason) };
    });
  }

  /* ===================================================================== *
   * R13, R14: transitions, recorded append-only
   * ===================================================================== */

  /** @param {string} dutyId @param {string} key @returns {TransitionView[]} */
  #transitions(dutyId, key) {
    return this.#transitionRows(`SELECT * FROM duty_transitions WHERE duty_id=? AND occurrence_key=? ORDER BY at, seq`, dutyId, key).map(Duties.#transitionView);
  }
  /* R2: a transition's `evidence_json` is this module's own column, written by `canonicalJson`; decoded as JSON */
  /** @param {TransitionRow} t @returns {TransitionView} */
  static #transitionView(t) {
    return { duty_id: t.duty_id, occurrence_key: t.occurrence_key, state: t.state, as_of: t.as_of, at: t.at, cause: t.cause,
             evidence: /** @type {JsonValue} */ (safeJson(t.evidence_json)), by: t.by_member, seq: t.seq };
  }

  /** R13: the scheduler's consumer: each tracked occurrence's state as of `asOf`, appended only where it differs from
   *  the last recorded, in slices within `budgetMs` with a cursor.
   *  @param {{ asOf?: Given, by?: Given, budgetMs?: Given, cursor?: Given }} [a] @returns {DutiesRefusal | TransitionsRecorded} */
  recordTransitions(a = {}) {
    /** @type {{ asOf?: Given, by?: Given, budgetMs?: Given, cursor?: Given }} */
    const b = isObj(a) ? a : {};
    if (!said(b.asOf) || !ISO_TS_RE.test(b.asOf)) return refusal("NO_AS_OF", localize("duties.index.asof_is_an_instant_yyyy_2", "asOf is an instant (YYYY-MM-DDTHH:MM:SSZ)."));
    const by = said(b.by) ? str(b.by) : SCHEDULER_STAMP;
    const budget = Number.isFinite(Number(b.budgetMs)) && Number(b.budgetMs) > 0 ? Number(b.budgetMs) : 1000;
    const start = this.clockMs();
    const duties = this.#dutyRows(`SELECT * FROM duties WHERE duty_id > ? ORDER BY duty_id`, said(b.cursor) ? b.cursor : "");
    let recorded = 0, read = 0;
    /** @type {string | null} */
    let cursor = null;
    const at = this.#stamp();
    for (let i = 0; i < duties.length; i++) {
      /* i is within the list, and i - 1 is once one duty is read */
      const d = duties[i];
      if (!d) continue;
      const prev = duties[i - 1];
      if (read > 0 && this.clockMs() - start >= budget && prev) { cursor = prev.duty_id; break; }
      read++;
      const fields = this.#fieldsOf(d.duty_id, d.version);
      const { occurrences } = this.#derive(d, fields, addDays(d.adopted_at.slice(0, 10), -TRACK_BACK_DAYS), b.asOf.slice(0, 10), b.asOf, INTERNAL);
      for (const o of occurrences) {
        const last = o.transitions.length ? o.transitions[o.transitions.length - 1] : null;
        if (last && last.state === o.state) continue;
        const g = this.record.transact(() => this.#write("duty_transitions", {
          duty_id: d.duty_id, occurrence_key: o.key, state: o.state, as_of: b.asOf, at, cause: o.why,
          evidence_json: canonicalJson({ derivation: o.derivation, evidence: o.evidence }), by_member: by }));
        if (!g) recorded++;
      }
    }
    return { ok: true, as_of: b.asOf, duties_read: read, recorded, cursor, done: cursor === null };
  }

  /** R13: a member's own recording of an occurrence's state.
   *  @param {FieldsIn} [a] `dutyId`, `occurrenceKey`, `state`, `cause`, `asOf`, `evidence`, `by` @returns {TransitionAnswer} */
  recordTransition(a = {}) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    const m = memberOnly(b.by, "recording an occurrence's state");
    if (m) return m;
    /* DEC-49 REGION is-duty-state */
    if (typeof b.state !== "string" || !oneOf(OCCURRENCE_STATES, b.state)) return refusal("UNKNOWN_STATE", localize("duties.index.a_state_is_one_of", "a state is one of {OCCURRENCE_STATES}.", { OCCURRENCE_STATES: String(OCCURRENCE_STATES.join(", ")) }), { states: [...OCCURRENCE_STATES] });
    /* END DEC-49 REGION is-duty-state */
    /* DEC-49 REGION is-duty-cause */
    if (!said(b.cause)) return refusal("NO_CAUSE", localize("duties.index.say_why_in_your_own", "say why, in your own words (cause)."));
    /* END DEC-49 REGION is-duty-cause */
    if (!said(b.asOf) || !ISO_TS_RE.test(b.asOf)) return refusal("NO_AS_OF", localize("duties.index.asof_is_an_instant_yyyy_3", "asOf is an instant (YYYY-MM-DDTHH:MM:SSZ)."));
    if (!said(b.dutyId)) return noDuty();
    const d = this.#dutyOne(`SELECT * FROM duties WHERE duty_id=?`, b.dutyId);
    if (!d) return noSuchDuty(b.dutyId);
    const fields = this.#fieldsOf(d.duty_id, d.version);
    if (!said(b.occurrenceKey) || !OCCURRENCE_KEY.test(b.occurrenceKey) || !this.#occurrenceAt(d, fields, b.occurrenceKey, b.asOf))
      return refusal("NO_SUCH_OCCURRENCE", localize("duties.index.no_occurrence_of_this_obligation_2", "no occurrence of this obligation answers to that key."), { occurrence_key: said(b.occurrenceKey) ? b.occurrenceKey.slice(0, 80) : null });
    const at = this.#stamp();
    const occurrenceKey = b.occurrenceKey, state = b.state, asOf = b.asOf;
    return this.record.transact(() => {
      const g = this.#write("duty_transitions", { duty_id: d.duty_id, occurrence_key: occurrenceKey, state, as_of: asOf, at,
                                                  cause: str(b.cause).slice(0, WORDS_MAX), evidence_json: canonicalJson(b.evidence ?? null), by_member: str(b.by) });
      if (g) return g;
      return { ok: true, duty_id: d.duty_id, occurrence_key: occurrenceKey, state, as_of: asOf, at, by: str(b.by) };
    });
  }

  /** R14: the recorded transitions in order of `at`, never rewritten, for `action-plans` to condition a step on.
   *  @param {{ dutyId?: Given, occurrenceKey?: Given, viewer?: Viewer }} [a]
   *  @returns {{ ok: true, transitions: TransitionView[], count: number }} */
  transitionsOf(a = {}) {
    /** @type {{ dutyId?: Given, occurrenceKey?: Given, viewer?: Viewer }} */
    const b = isObj(a) ? a : {};
    /** @type {string[]} */
    const where = [];
    /** @type {string[]} */
    const args = [];
    if (said(b.dutyId)) { where.push("duty_id=?"); args.push(b.dutyId); }
    if (said(b.occurrenceKey)) { where.push("occurrence_key=?"); args.push(b.occurrenceKey); }
    const rows = this.#transitionRows(`SELECT * FROM duty_transitions ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY at, seq`, ...args);
    const seen = new Map(/** @type {[string, boolean][]} */ ([]));
    /** @type {TransitionView[]} */
    const out = [];
    for (const t of rows) {
      if (!seen.has(t.duty_id)) {
        const d = this.#dutyOne(`SELECT * FROM duties WHERE duty_id=?`, t.duty_id);
        seen.set(t.duty_id, !!d && this.visible(this.#fieldsOf(d.duty_id, d.version), b.viewer));
      }
      if (seen.get(t.duty_id)) out.push(Duties.#transitionView(t));
    }
    return { ok: true, transitions: out, count: out.length };
  }

  /* ===================================================================== *
   * R15: powers read as instruments
   * ===================================================================== */

  /** R15: the duties of modality `power` whose obligor is the office, in force at `at`, each with its instrument and any
   *  delegation instrument held; undetermined ones apart, with why. Never whether an act was within a power.
   *  @param {{ office?: Given, at?: Given, viewer?: Viewer }} [a] @returns {PowersAnswer} */
  powersOf(a = {}) {
    /** @type {{ office?: Given, at?: Given, viewer?: Viewer }} */
    const b = isObj(a) ? a : {};
    if (!said(b.office)) return noEntity("powers are read for one office, named by its entity id");
    const e = this.#entity(b.office);
    if (!e) return noSuchEntity(b.office);
    /* DEC-49 REGION is-duty-office */
    if (e.kind !== "office") return refusal("NOT_AN_OFFICE", localize("duties.index.powers_are_read_for_an", "powers are read for an office."), { entity_id: b.office, kind: /** @type {JsonValue} */ (e.kind) });
    /* END DEC-49 REGION is-duty-office */
    const date = said(b.at) ? b.at.slice(0, 10) : this.#stamp().slice(0, 10);
    /** @type {PowerItem[]} */
    const powers = [];
    /** @type {(PowerItem & { why: JsonValue | Why })[]} */
    const undetermined = [];
    /** @type {UseMemo} */
    const memo = {};
    for (const d of this.#dutyRows(`SELECT * FROM duties WHERE obligor=? AND modality='power' ORDER BY duty_id`, b.office)) {
      const fields = this.#fieldsOf(d.duty_id, d.version);
      if (!this.visible(fields, b.viewer)) continue;
      if (d.withdrawn_at && d.withdrawn_at.slice(0, 10) <= date) continue;
      const inForce = this.inForce(fields, date, b.viewer);
      /** @param {DutySource | undefined} x @returns {Instrument | null} */
      const instrument = (x) => {
        if (!isObj(x)) return null;
        const std = x.standard ? this.#standard(x.standard, b.viewer) : null;
        return { kind: x.kind ?? null, standard: x.standard ?? null, portion: x.portion ?? null, cite: std ? std.cite ?? null : null,
                 instrument: !std ? null : said(std.instrument) ? std.instrument : isObj(std.instrument) && std.instrument.key ? std.instrument.key : null };
      };
      const item = { duty_id: d.duty_id, performance: fields.performance, instrument: instrument(fields.source),
                     delegation: fields.delegation ? instrument(fields.delegation) : null, in_force: inForce,
                     uses: this.#useCount(d, fields, b.viewer, memo) };
      if (inForce.state === "in_force") powers.push(item);
      else if (inForce.state === "not_in_force") continue;
      else undetermined.push({ ...item, why: inForce.why ?? `in force: ${inForce.state}` });
    }
    return { ok: true, office: b.office, at: date, powers, undetermined,
             says: word("duties.says.powers_held_force") };
  }

  /* ===================================================================== *
   * R27: a power held, linked to the events that use it
   * ===================================================================== */

  /* R27: every use of a power `events` answers this viewer (`events.usesOf`, R46), paged through whole in events' own
     order: `{placed, nowhere, error}`. Read once per call and shared by every power the call answers. */
  /** @param {unknown} viewer @param {string | null} [from] @param {string | null} [to] @returns {UsesScan} */
  #scanUses(viewer, from = null, to = null) {
    if (!this.events || typeof this.events.usesOf !== "function")
      return { placed: [], nowhere: [], error: localize("duties.index.events_cannot_answer_uses", "the events service cannot answer the uses of a power") };
    /** @type {UseRead[]} */
    const placed = [];
    const nowhere = new Map(/** @type {[unknown, UseRead][]} */ ([]));
    /** @type {JsonValue | undefined} */
    let after;
    for (let page = 0; page < 1000; page++) {
      /** @type {UsesPage | null | undefined} */
      let r;
      try {
        r = this.events.usesOf({ ...(from ? { from } : {}), ...(to ? { to } : {}), ...(after ? { after } : {}), limit: LIST_MAX,
                                 viewer: Duties.#reader(viewer) });
      } catch (e) { return { placed, nowhere: [...nowhere.values()], error: errText(e).slice(0, 200) }; }
      if (!r || r.ok === false) return { placed, nowhere: [...nowhere.values()], error: r && (r.detail || r.reason) || localize("duties.index.uses_could_not_be_read", "the uses could not be read") };
      const items = Array.isArray(r.items) ? r.items : Array.isArray(r.events) ? r.events : [];
      placed.push(...items);
      for (const x of Array.isArray(r.placed_nowhere) ? r.placed_nowhere : []) if (x && x.event_id) nowhere.set(x.event_id, x);
      if (!r.truncated || !said(r.next)) break;
      after = r.next;
    }
    return { placed, nowhere: [...nowhere.values()], error: null };
  }

  /* R27: the member links of a power, the latest act per event governing: Map event_id → {act, by, at, reason, earlier}. */
  /** @param {string} dutyId @returns {Map<unknown, UseLink>} */
  #useLinks(dutyId) {
    const out = new Map(/** @type {[unknown, UseLink][]} */ ([]));
    for (const r of this.#useLinkRows(`SELECT * FROM duty_use_links WHERE duty_id=? ORDER BY seq`, dutyId)) {
      const prev = out.get(r.event_id);
      out.set(r.event_id, { act: r.act, by: r.by_member, at: r.at, reason: r.reason, earlier: prev ? [...prev.earlier, { act: prev.act, by: prev.by, at: prev.at, reason: prev.reason }] : [] });
    }
    return out;
  }

  /* R27: how an event is linked to the power: `provision` when its provision key names the power's source standard
     (and portion, or a portion within it, where the source names one), `member` when a member's link stands. */
  /** @param {DutyFields} fields @param {UseRead | null} ev @param {Map<unknown, UseLink>} links @returns {string[]} */
  static #linkedBy(fields, ev, links) {
    /** @type {string[]} */
    const how = [];
    /** @type {DutySource} */
    const src = fields.source || {};
    const prov = ev && (isObj(ev.use) && isObj(ev.use.provision) ? ev.use.provision : isObj(ev.provision) ? ev.provision : null);
    if (prov && said(prov.standard) && oneOf(["standard", "court"], src.kind) && prov.standard === src.standard
        && (!said(src.portion) || (said(prov.portion) && (prov.portion === src.portion || prov.portion.startsWith(`${src.portion}/`)))))
      how.push("provision");
    const l = links.get(ev && ev.event_id);
    if (l && l.act === "link") how.push("member");
    return how;
  }

  /* R27: whether the event's decider participant is the power's obligor, a fact about the record: true, false, or
     undetermined with why (a person decider and no holding of the office at the event's when held). */
  /** @param {UseRead} ev @param {string} obligor @param {unknown} viewer @returns {DeciderIs} */
  #deciderIsObligor(ev, obligor, viewer) {
    /* each participant kept by the filter is an object; read so here */
    const deciders = (isList(ev.participants) ? ev.participants : [])
      .filter((p) => isObj(p) && p.role === "decider" && !p.superseded).map((p) => (isObj(p) ? p.entity ?? p.entity_id : undefined)).filter(said);
    if (!deciders.length) return { value: "undetermined", why: word("duties.why.decider_recorded") };
    if (deciders.includes(obligor)) return { value: true };
    const obl = this.#entity(obligor);
    /** @type {string | null} */
    let why = null;
    for (const dec of deciders) {
      const e = this.#entity(dec);
      if (!e || e.kind !== "person") continue;
      if (!obl || obl.kind !== "office") continue;
      if (!this.lines || typeof this.lines.holderAt !== "function") { why = word("duties.why.holder_office_read"); continue; }
      const at = ev.when && ev.when !== "undetermined" && !isUndet(ev.when) ? ev.when : null;
      if (!at) { why = word("duties.why.event_date_recorded"); continue; }
      const read = this.lines;
      const h = (() => { try { return read.holderAt({ office: obligor, at, viewer: Duties.#reader(viewer) }); } catch { return null; } })();
      if (h && h.ok !== false && "holder" in h && said(h.holder)) { if (h.holder === dec) return { value: true, holding: "line" in h && h.line ? h.line.line_id ?? null : null }; continue; }
      /* lines R24: an undetermined holder carries its reason as a key; read it into words here */
      const undetermined = h && h.ok !== false && "undetermined" in h && h.undetermined === true ? reasonText(h.why) : null;
      why = h && "lines" in h && isList(h.lines) && h.lines.length && undetermined !== null
        ? word("duties.text.decider_person_held", { undetermined })
        : word("duties.text.decider_person_holding", { undetermined: undetermined !== null ? ` (${undetermined})` : "" });
    }
    return why ? { value: "undetermined", why } : { value: false };
  }

  /* R27: the uses of one power from a scan, each `{event, linked, link?, decider_is_obligor, decider_why?}`. */
  /** @param {DutyRow} d @param {DutyFields} fields @param {{ placed: UseRead[], nowhere: UseRead[] }} scan @param {unknown} viewer
   *  @returns {{ placed: UseItem[], nowhere: UseItem[] }} */
  #usesFrom(d, fields, scan, viewer) {
    const links = this.#useLinks(d.duty_id);
    /** @param {UseRead} ev @returns {UseItem | null} */
    const item = (ev) => {
      const how = Duties.#linkedBy(fields, ev, links);
      if (!how.length) return null;
      const dio = this.#deciderIsObligor(ev, d.obligor, viewer);
      const l = links.get(ev.event_id);
      return { event_id: ev.event_id, event: ev, linked: how, ...(l ? { link: l } : {}),
               decider_is_obligor: dio.value, ...("why" in dio && dio.why ? { decider_why: dio.why } : {}),
               says: word("duties.says.held_use_power") };
    };
    return { placed: scan.placed.map(item).filter((x) => x !== null), nowhere: scan.nowhere.map(item).filter((x) => x !== null) };
  }

  /* R27: a duty that is a power the viewer may see, or the refusal. */
  /** @param {Given} dutyId @param {unknown} [viewer] absent: no sight asked (a member's act checks its own)
   *  @returns {{ refused: NoSuchDuty | DutiesRefusal, d?: undefined, fields?: undefined } | { d: DutyRow, fields: DutyFields, refused?: undefined }} */
  #power(dutyId, viewer) {
    if (!said(dutyId)) return { refused: noSuchDuty(dutyId ?? null) };
    const d = this.#dutyOne(`SELECT * FROM duties WHERE duty_id=?`, dutyId);
    const fields = d ? this.#fieldsOf(d.duty_id, d.version) : null;
    if (!d || (viewer !== undefined && !this.visible(fields, viewer)) || !fields) return { refused: noSuchDuty(dutyId) };
    /* DEC-49 REGION is-duty-power */
    if (d.modality !== "power") return { refused: refusal("NOT_A_POWER", localize("duties.index.the_uses_of_a_power", "the uses of a power are read for a duty of modality power."), { duty_id: d.duty_id, modality: d.modality }) };
    /* END DEC-49 REGION is-duty-power */
    return { d, fields };
  }

  /** R27: the events of kinds discretion, waiver and assessment that use the power, each with how it is linked and
   *  whether its decider is the power's obligor; paged as `events.usesOf` pages. Never whether an act was within it.
   *  @param {UsesArgs} [a] @returns {UsesAnswer} */
  usesOfPower(a = {}) {
    /** @type {UsesArgs} */
    const b = isObj(a) ? a : {};
    const p = this.#power(b.dutyId, b.viewer ?? null);
    if (p.refused) return p.refused;
    const n = Number(b.limit);
    const limit = Number.isInteger(n) ? Math.min(Math.max(n, 1), LIST_MAX) : LIST_DEFAULT;
    const scan = this.#scanUses(b.viewer ?? null, said(b.from) ? b.from : null, said(b.to) ? b.to : null);
    const { placed, nowhere } = this.#usesFrom(p.d, p.fields, scan, b.viewer ?? null);
    let start = 0;
    if (said(b.after)) { const i = placed.findIndex((x) => x.event_id === b.after); start = i < 0 ? placed.length : i + 1; }
    const items = placed.slice(start, start + limit);
    return { ok: true, duty_id: p.d.duty_id, items, placed_nowhere: nowhere, count: items.length, limit,
             truncated: start + limit < placed.length, total: placed.length + nowhere.length,
             ...(scan.error ? { undetermined: { why: scan.error } } : {}),
             says: word("duties.says.held_uses_power") };
  }

  /* R27: the count of uses `usesOfPower` would answer the viewer, from a shared scan. */
  /** @param {DutyRow} d @param {DutyFields} fields @param {unknown} viewer @param {UseMemo} memo @returns {number} */
  #useCount(d, fields, viewer, memo) {
    if (!memo.scan) memo.scan = this.#scanUses(viewer ?? null);
    const u = this.#usesFrom(d, fields, memo.scan, viewer ?? null);
    return u.placed.length + u.nowhere.length;
  }

  /** R27: a member links an event to the power it uses (a use recorded without a provision, or one the provision key
   *  does not name). @param {FieldsIn} [a] `dutyId`, `eventId`, `reason`, `by`, `viewer` @returns {LinkAnswer} */
  linkUse(a = {}) { return this.#linkAct(a, "link"); }
  /** R27: a member unlinks it; the link is kept, shown unlinked with who, when and why.
   *  @param {FieldsIn} [a] `dutyId`, `eventId`, `reason`, `by`, `viewer` @returns {LinkAnswer} */
  unlinkUse(a = {}) { return this.#linkAct(a, "unlink"); }

  /** @param {FieldsIn} a @param {"link" | "unlink"} act @returns {LinkAnswer} */
  #linkAct(a, act) {
    /** @type {FieldsIn} */
    const b = isObj(a) ? a : {};
    const m = memberOnly(b.by, act === "link" ? localize("duties.index.linking_use_to_power", "linking a use to a power") : localize("duties.index.unlinking_use_from_power", "unlinking a use from a power"));
    if (m) return m;
    const p = this.#power(b.dutyId);
    if (p.refused) return p.refused;
    const ev = this.#event(b.eventId, b.viewer ?? null);
    if (!ev || (ev.kind !== undefined && !oneOf(USE_KINDS, ev.kind)))
      return noSuchEvent(said(b.eventId) ? b.eventId.slice(0, 80) : null,
                         ev ? { why: word("duties.why.event_kind", { kind: String(ev.kind), use_kinds: String(USE_KINDS.join(", ")) }) } : undefined);
    const n = noReason(b.reason);
    if (n) return n;
    const cur = this.#useLinks(p.d.duty_id).get(ev.event_id ?? b.eventId);
    if (act === "link" ? cur && cur.act === "link" : !cur || cur.act !== "link")
      return { ok: true, already: true, duty_id: p.d.duty_id, event_id: b.eventId, act };
    const at = this.#stamp();
    return this.record.transact(() => {
      const g = this.#write("duty_use_links", { duty_id: p.d.duty_id, event_id: b.eventId, act, reason: str(b.reason), by_member: str(b.by), at });
      if (g) return g;
      return { ok: true, duty_id: p.d.duty_id, event_id: b.eventId, act, by: str(b.by), at, reason: str(b.reason) };
    });
  }

  /* ===================================================================== *
   * R31: the duties arising in named captures, and whether all are met
   * ===================================================================== */

  /** R31 (T45; N855; Actions D6d; v0.2 rule 17): the adopted, unwithdrawn duties whose `arising_in` is one of
   *  `captures`, each with its occurrences' states as R9 derives them as of `asOf`, and `all_met`: at least one such
   *  duty, every one with at least one occurrence, every occurrence `met` or `met_late` (a promise kept late is kept).
   *  A duty the viewer may not see is neither answered nor counted (`partial: true`). Writes nothing; never throws.
   *  @param {{ captures?: Given, asOf?: Given, viewer?: Viewer }} [a] @returns {ArisingAnswer} */
  dutiesArisingIn(a = {}) {
    try {
      /** @type {{ captures?: Given, asOf?: Given, viewer?: Viewer }} */
      const b = isObj(a) ? a : {};
      const caps = isList(b.captures) ? b.captures : null;
      /* DEC-49 REGION is-duty-captures */
      if (!caps || caps.length < 1 || caps.length > CAPTURES_MAX || !caps.every((c) => said(c) && /^[0-9a-f]{64}$/.test(c)))
        return refusal("BAD_CAPTURES", localize("duties.index.name_1_to_captures_max", "name 1 to {CAPTURES_MAX} captures, each by its sha256.", { CAPTURES_MAX: String(CAPTURES_MAX) }), { max: CAPTURES_MAX });
      /* END DEC-49 REGION is-duty-captures */
      if (!said(b.asOf) || !ISO_TS_RE.test(b.asOf)) return refusal("NO_AS_OF", localize("duties.index.asof_is_an_instant_yyyy_4", "asOf is an instant (YYYY-MM-DDTHH:MM:SSZ); nothing reads now itself."));
      /* each capture is a sha256, checked above */
      const set = [...new Set(caps.filter(said))];
      const rows = this.#dutyRows(`SELECT * FROM duties WHERE arising_in IN (${set.map(() => "?").join(",")}) AND withdrawn_at IS NULL ORDER BY duty_id`, ...set);
      /** @type {ArisingDuty[]} */
      const duties = [];
      let partial = false;
      for (const d of rows) {
        const fields = this.#fieldsOf(d.duty_id, d.version);
        if (!this.visible(fields, b.viewer)) { partial = true; continue; }
        const from = addDays(d.adopted_at.slice(0, 10), -TRACK_BACK_DAYS), to = b.asOf.slice(0, 10);
        const { occurrences, source_errors } = this.#derive(d, fields, from, to, b.asOf, b.viewer);
        duties.push({ duty_id: d.duty_id, arising_in: d.arising_in, response_kind: isObj(fields.response) ? fields.response.kind : null,
                      modality: fields.modality, obligor: fields.obligor,
                      performance: fields.performance, time: fields.time,
                      occurrences: occurrences.map((o) => ({ key: o.key, trigger: o.trigger, due: o.due, state: o.state, why: o.why })),
                      ...(source_errors.length ? { source_errors } : {}) });
      }
      const all_met = duties.length > 0
        && duties.every((x) => x.occurrences.length > 0 && x.occurrences.every((o) => o.state === "met" || o.state === "met_late"));
      return { ok: true, captures: set, as_of: b.asOf, duties, count: duties.length, all_met, ...(partial ? { partial: true } : {}) };
    } catch (e) {
      return { ok: true, captures: [], as_of: null, duties: [], count: 0, all_met: false, undetermined: { why: word("duties.why.read_failed", { e: String(errText(e).slice(0, 200)) }) } };
    }
  }

  /* ===================================================================== *
   * R17: restrictions and thresholds set against money facts
   * ===================================================================== */

  /** R17: the money facts in the duty's scope and period, each compared to the cited term as a computed fact, and a
   *  question; never "breach" or "unauthorised" (D275).
   *  @param {{ dutyId?: Given, period?: Given, viewer?: Viewer }} [a] @returns {SetAgainstAnswer} */
  setAgainst(a = {}) {
    /** @type {{ dutyId?: Given, period?: Given, viewer?: Viewer }} */
    const b = isObj(a) ? a : {};
    if (!said(b.dutyId)) return noDuty();
    const d = this.#dutyOne(`SELECT * FROM duties WHERE duty_id=?`, b.dutyId);
    if (!d) return noSuchDuty(b.dutyId);
    const fields = this.#fieldsOf(d.duty_id, d.version);
    if (!this.visible(fields, b.viewer)) return noSuchDuty(b.dutyId);
    /** @type {Performance} */
    const p = fields.performance || {};
    const scope = isObj(p.scope) ? [...(p.scope.funds || []), ...(p.scope.entities || [])].filter(said) : [];
    const terms = Array.isArray(p.money_facts) ? p.money_facts : [];
    /* DEC-49 REGION is-duty-scope */
    if (!(fields.modality === "prohibition" || p.threshold === true) || !scope.length || !terms.length)
      return refusal("NOT_A_SET_AGAINST", localize("duties.index.a_prohibition_or_threshold_whose", "a prohibition or threshold whose terms cite money facts and name funds or entities."), { duty_id: d.duty_id });
    /* END DEC-49 REGION is-duty-scope */
    if (!this.money) return { ok: true, duty_id: d.duty_id, undetermined: true, why: word("duties.why.money_service_available"), items: [] };
    const termFacts = terms.map((id) => ({ id, fact: this.#fact(id, b.viewer) }));
    /** @type {SetAgainstItem[]} */
    const items = [];
    /** @type {{ entity: string, why: string }[]} */
    const undetermined = [];
    for (const ent of scope) {
      /** @type {{ facts?: FactRead[], items?: FactRead[], truncated?: JsonValue } | null | undefined} */
      let r;
      try { r = this.money.moneyOf({ entity: ent, period: b.period ?? null, limit: LIST_MAX, viewer: Duties.#reader(b.viewer) }); } catch (e) { undetermined.push({ entity: ent, why: errText(e).slice(0, 200) }); continue; }
      for (const f of r && Array.isArray(r.facts) ? r.facts : r && Array.isArray(r.items) ? r.items : []) {
        if (f.fact_id !== undefined && terms.includes(f.fact_id)) continue;
        for (const t of termFacts) {
          const comparison = t.fact ? Duties.#compareFacts(f, t.fact) : { relation: "undetermined", why: word("duties.why.term_money_fact"), label: "computed fact" };
          items.push({ entity: ent, fact: f.fact_id, term: t.id, comparison,
                       question: word("duties.question.how_stand_against", { fact_id: String(f.fact_id), id: String(t.id) }) });
        }
      }
      if (r && r.truncated) undetermined.push({ entity: ent, why: word("duties.why.money_facts_truncated") });
    }
    return { ok: true, duty_id: d.duty_id, period: b.period ?? null, items, undetermined };
  }

  /* calc-grammar's comparison of two money facts' figures (its R10): a labelled computed fact. */
  /** @param {FactRead} a @param {FactRead} b @returns {Comparison} */
  static #compareFacts(a, b) {
    /** @param {FactRead} f @returns {Figure} */
    const fig = (f) => {
      if (isObj(f.amount)) return { precision: "range", sign: f.sign === "-" ? "-" : "+", low: String(f.amount.low), high: String(f.amount.high),
                                    ...(f.currency ? { currency: f.currency } : {}) };
      const amt = String(f.amount ?? "");
      const neg = amt.startsWith("-") || f.sign === "-";
      const abs = amt.replace(/^[+-]/, "");
      /** @type {Figure} */
      const out = { precision: f.precision || "exact", sign: neg ? "-" : "+", ...(f.currency ? { currency: f.currency } : {}) };
      if (out.precision === "range") return { ...out, low: String(f.low ?? ""), high: String(f.high ?? "") };
      return { ...out, value: abs };
    };
    /** @type {RelateAnswer | { undetermined: true, why: string }} */
    let r;
    try { r = relate(fig(a), fig(b)); } catch (e) { r = { undetermined: true, why: errText(e) }; }
    if (typeof r === "string") return { relation: r, label: "computed fact" };
    return { relation: "undetermined", why: r.why || ("refused" in r ? r.refused : undefined), label: "computed fact" };
  }

  /* ===================================================================== *
   * R18: the connection owner
   * ===================================================================== */

  /** R18: the connections at `node` as of `at`, in connection-grammar's shape, paged by its bounds.
   *  @param {NeighboursIn} [a] as the registry hands them, each read loosely @returns {NeighboursOut} */
  neighbours(a = {}) {
    /** @type {NeighboursIn} */
    const b = isObj(a) ? a : {};
    if (b.viewer === undefined || b.viewer === null || b.viewer === "")
      return { refused: "VIEWER_MISSING", why: word("duties.why.read_names_member") };
    const kinds = isList(b.kinds) ? b.kinds : CONNECTION_KINDS.map((k) => k.kind);
    const at = b.at;
    const zone = this.#zone();
    /** @type {DutyConnection[]} */
    const all = [];
    const node = String(b.node || "");
    const dutyRows = node.startsWith("DUT-") ? this.#dutyRows(`SELECT * FROM duties WHERE duty_id=?`, node)
      : node.startsWith("ENT-") ? this.#dutyRows(`SELECT * FROM duties WHERE obligor=? OR obligee=? ORDER BY duty_id`, node, node) : [];
    /** @param {string} iso @returns {string} */
    const day = (iso) => iso.slice(0, 10);
    for (const d of dutyRows) {
      const fields = this.#fieldsOf(d.duty_id, d.version);
      if (!this.visible(fields, b.viewer)) continue;
      const valid = { from: day(d.adopted_at), to: d.withdrawn_at ? day(d.withdrawn_at) : null, precision: "day", zone };
      const evidence = [{ source: fields.source && fields.source.standard ? fields.source.standard : `${d.duty_id} (${fields.source?.kind})`,
                          clause: d.clause }];
      const base = { evidence, grade: { assertion: "D", ends: ["D", "D"] }, derived: null, valid, owner: MODULE };
      /** @param {string} kind @param {string} from @param {string} to @returns {number} */
      const push = (kind, from, to) => all.push({ id: `${d.duty_id}:${kind}`, kind, from, to, ...base });
      if (fields.modality === "power") push("holds_power", d.obligor, d.duty_id);
      else push("owes", d.obligor, d.duty_id);
      if (said(d.obligee)) push("owed_to", d.duty_id, d.obligee);
    }
    if (at !== undefined && at !== null && (node.startsWith("DUT-") || node.startsWith("EVT-"))) {
      const matches = node.startsWith("DUT-")
        ? this.#matchRows(`SELECT * FROM duty_matches WHERE duty_id=? AND event_id IS NOT NULL ORDER BY seq`, node)
        : this.#matchRows(`SELECT * FROM duty_matches WHERE event_id=? ORDER BY seq`, node);
      const asOfDay = typeof at === "string" ? at.slice(0, 10) : isObj(at) && at.value ? /** @type {string} */ (at.value).slice(0, 10) : null;
      const governing = new Map(/** @type {[string, MatchRow][]} */ ([]));
      for (const m of matches) if (!asOfDay || m.at.slice(0, 10) <= asOfDay) governing.set(`${m.duty_id}|${m.occurrence_key}`, m);
      for (const m of governing.values()) {
        const d = this.#dutyOne(`SELECT * FROM duties WHERE duty_id=?`, m.duty_id);
        if (!d || !this.visible(this.#fieldsOf(d.duty_id, d.version), b.viewer) || !m.event_id) continue;
        const method = "duties/met-by/1: a member's match of the event to the occurrence, governing as of the date";
        const as_of = asOfDay;
        /* an `at` with no day of its own is hashed as it always was (connection-grammar takes it as text) */
        all.push({ id: derivedId({ kind: "met_by", from: m.duty_id, to: m.event_id, as_of: /** @type {string} */ (as_of), method }), kind: "met_by", from: m.duty_id, to: m.event_id,
                   owner: MODULE, valid: { from: as_of, to: as_of, precision: "day", zone },
                   evidence: [{ source: m.event_id, occurrence_key: m.occurrence_key, by: m.by_member, reason: m.reason }],
                   grade: { assertion: "D", ends: ["D", "D"] }, derived: { method, inputs: [m.duty_id, m.event_id, m.occurrence_key], as_of } });
      }
    }
    /* R27: "used in", a power to an event that uses it, derived on read with how it is linked */
    if (at !== undefined && at !== null && kinds.includes("used_in") && (node.startsWith("DUT-") || node.startsWith("EVT-"))) {
      const asOfDay = typeof at === "string" ? at.slice(0, 10) : isObj(at) && at.value ? /** @type {string} */ (at.value).slice(0, 10) : null;
      const powers = node.startsWith("DUT-") ? this.#dutyRows(`SELECT * FROM duties WHERE duty_id=? AND modality='power'`, node)
        : this.#dutyRows(`SELECT * FROM duties WHERE modality='power' ORDER BY duty_id`);
      /** @type {{ placed: UseRead[], nowhere: UseRead[] } | null} */

      let scan = null;
      if (node.startsWith("EVT-")) {
        const ev = this.#event(node, b.viewer);
        scan = { placed: ev && oneOf(USE_KINDS, ev.kind) && !(isObj(ev.use) && ev.use.withdrawn) ? [ev] : [], nowhere: [] };
      } else if (powers.length) scan = this.#scanUses(b.viewer);
      for (const d of powers) {
        const fields = this.#fieldsOf(d.duty_id, d.version);
        /* a power is read here only where a scan was made: of the event named, or of every use */
        if (!this.visible(fields, b.viewer) || !scan) continue;
        const u = this.#usesFrom(d, fields, scan, b.viewer);
        for (const x of [...u.placed, ...u.nowhere]) {
          /* `events` states a use's id loosely; an event's id is its text */
          const eventId = x.event_id;
          if (typeof eventId !== "string") continue;
          const method = `duties/used-in/1: the event's ${x.linked.join(" and ")} link to the power, as of the date`;
          all.push({ id: derivedId({ kind: "used_in", from: d.duty_id, to: eventId, as_of: /** @type {string} */ (asOfDay), method }), kind: "used_in",
                     from: d.duty_id, to: eventId, owner: MODULE, valid: { from: asOfDay, to: asOfDay, precision: "day", zone },
                     evidence: [{ source: eventId, linked: x.linked }], grade: { assertion: "D", ends: ["D", "D"] },
                     derived: { method, inputs: [d.duty_id, eventId], as_of: asOfDay } });
        }
      }
    }
    let items = all.filter((c) => kinds.includes(c.kind) && (c.from === node || c.to === node));
    /** @type {DutyConnection[]} */
    const marked = [];
    for (const c of items) {
      /** @type {"in" | "out" | ValidUndetermined | { undetermined: true, why: string }} */
      let v;
      try { v = at === undefined ? "in" : validAtOf(c, at); } catch { v = { undetermined: true, why: word("duties.why.date_asked_readable") }; }
      if (v === "out") continue;
      marked.push(v === "in" ? c : { ...c, undetermined: { why: v.why || word("duties.why.undetermined_date_asked") } });
    }
    items = marked.sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    if (items.length > BOUNDS.hub) return { items: [], hub: { set_size: items.length, why: word("duties.why.connections_node", { hub: String(BOUNDS.hub) }) } };
    const offset = typeof b.page === "number" && Number.isInteger(b.page) && b.page > 0 ? b.page : 0;
    const page = items.slice(offset, offset + BOUNDS.fanout);
    const next = offset + BOUNDS.fanout < items.length ? offset + BOUNDS.fanout : undefined;
    return next === undefined ? { items: page } : { items: page, next };
  }
}

/** A standard not held: read as one with no members. @type {StandardRead} */
const NO_STANDARD = {};

/* R24: the occurrence key's form, `vocab.mjs`'s own pattern, held as a pattern of its own here (a copy of it, the same
   source and flags; `vocab.mjs` freezes its value). */
const OCCURRENCE_KEY = new RegExp(OCCURRENCE_KEY_RE);


/** The stamp duties' own reads of other modules carry when no member is reading (a machine credential sees every bundle,
 *  membership R43): the R1 checks at an act, and the scheduler's consumer. A member's read passes the member's own. */
const SYSTEM_VIEWER = "class:daemon";

/** The viewer an internal caller (the scheduler's consumer) reads as: every duty, nothing fenced. Never sent by a
 *  route: the ops map always passes the control plane's stamp. */
export const INTERNAL = Symbol("duties-internal-reader");

/** R30: the kinds of response a duty may be proposed from. */
export const RESPONSE_KINDS = Object.freeze(["promise", "required_response"]);

/* R30: a promise rests on a standard of kind commitment. */
/** @param {JsonValue | undefined} kind @param {Given} id @returns {DutiesRefusal | null} */
function commitmentRefusal(kind, id) {
  if (kind === "commitment") return null;
  /* DEC-49 REGION is-duty-source */
  return refusal("UNKNOWN_SOURCE_KIND", localize("duties.index.a_promise_rests_on_a", "a promise rests on a standard of kind commitment, and {String} is of kind {v1}.", { String: String(String(id).slice(0, 80)), v1: String(kind ?? "undetermined") }),
                 { standard: String(id).slice(0, 80), kind: kind ?? null });
  /* END DEC-49 REGION is-duty-source */
}
/* R30: the names a report's issuer goes by in the record (its issuer as held, its owner's label). */
/** @param {StandardRead} std @returns {string[]} */
function issuerNames(std) {
  /** @type {Set<string>} */
  const out = new Set();
  /** @param {unknown} v @returns {void} */
  const add = (v) => { if (said(v)) out.add(v.trim()); };
  add(typeof std.issuer === "string" ? std.issuer : null);
  if (isObj(std.issuer)) { add(std.issuer.label); add(std.issuer.name); }
  if (isObj(std.owner)) { add(std.owner.issuer); add(std.owner.label); }
  return [...out];
}
/* R30 (jurisdictions R26, R75): the deadlines of the view a body owes, started by the report's issuer (`starter`). */
/** @param {ViewRead} view @param {unknown} rt @returns {Deadline[]} */
function responseRules(view, rt) {
  const names = new Set(isObj(rt) && isList(rt.issuer) ? rt.issuer.map((x) => String(x).toLowerCase()) : []);
  return (Array.isArray(view.deadlines) ? view.deadlines : []).filter((d) => d && d.owed_by === "body" && isObj(d.starter)
    && [d.starter.body, d.starter.role].some((n) => said(n) && names.has(n.trim().toLowerCase())));
}
/** @param {unknown} rt @returns {unknown} */
const responseWho = (rt) => (isObj(rt) && isList(rt.issuer) && rt.issuer.length ? rt.issuer[0] : word("duties.text.report_issuer"));

/* R33: a computed due date as civil-time answers it; an undetermined one (its R16 causes) is `due_not_computed`. */
/** @param {CivilDue} r @returns {DueRead} */
function computed(r) { return isUndet(r) ? { ...r, rc: "due_not_computed" } : r; }
/* R33: a due date uncertain between candidate days (civil-time R17). */
/** @param {unknown} due @returns {boolean} */
const hasCandidates = (due) => isObj(due) && isList(due.candidates) && due.candidates.length > 0;

/** @param {{ valid: Validity }} c @param {unknown} at @returns {"in" | "out" | ValidUndetermined} */
function validAtOf(c, at) { return civilValidAt({ valid: c.valid, basis: null }, at); }

/* ===================================================================== *
 * R28: a review date and a revision cycle read from a policy's own words
 * ===================================================================== */

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
/** @param {string} w @returns {number} */
const monthOf = (w) => MONTHS.findIndex((m) => m.startsWith(w.toLowerCase().slice(0, 3))) + 1;
/** @param {number} n @returns {string} */
const pad = (n) => String(n).padStart(2, "0");

/** R28: the one whole calendar date the words state (`YYYY-MM-DD`, "June 30, 2027", "30 June 2027"), or why not: no
 *  date, a placeholder, a month or year alone, or more than one date. Never completes or guesses a date. */
/** @param {unknown} words @returns {{ ok: true, date: string } | { ok: false, why: string }} */
export function reviewDay(words) {
  if (typeof words !== "string" || !words.trim()) return { ok: false, why: word("duties.why.passage_holds_words") };
  /** @type {Set<string>} */
  const found = new Set();
  for (const m of words.matchAll(/(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?![\d-])/g)) found.add(`${m[1]}-${m[2]}-${m[3]}`);
  for (const m of words.matchAll(new RegExp(`\\b${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, "gi")))
    found.add(`${m[3]}-${pad(monthOf(m[1] ?? ""))}-${pad(Number(m[2]))}`);
  for (const m of words.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}\\.?,?\\s+(\\d{4})\\b`, "gi")))
    found.add(`${m[3]}-${pad(monthOf(m[2] ?? ""))}-${pad(Number(m[1]))}`);
  const dates = [...found];
  if (dates.length === 0) return { ok: false, why: word("duties.why.words_state_whole") };
  if (dates.length > 1) return { ok: false, why: word("duties.why.words_state_date", { sort: String(dates.sort().join(", ")) }) };
  /* one date is held here */
  const date = dates[0] ?? "";
  if (!isCalendarDate(date)) return { ok: false, why: word("duties.why.calendar_date", { dates: String(date) }) };
  return { ok: true, date };
}

/** @type {{ readonly [key: string]: number }} */
const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
/** @type {ReadonlyArray<readonly [RegExp, string, number]>} */
const CYCLE_WORDS = [[/\bsemi-?annual(?:ly)?\b/i, "MONTHLY", 6], [/\bbiennial(?:ly)?\b/i, "YEARLY", 2], [/\btriennial(?:ly)?\b/i, "YEARLY", 3],
                     [/\b(?<!semi-?)annual(?:ly)?\b|\byearly\b/i, "YEARLY", 1], [/\bquarterly\b/i, "MONTHLY", 3], [/\bmonthly\b/i, "MONTHLY", 1]];

/** R28: the revision cycle the words state, in whole years, months, weeks or days, as a `civil-time` RRULE; a cycle
 *  of days not a whole number of weeks, none, or more than one, is not read. */
/** @param {unknown} words @returns {{ ok: true, rrule: string } | { ok: false, why: string }} */
export function reviewCycle(words) {
  if (typeof words !== "string" || !words.trim()) return { ok: false, why: word("duties.why.passage_holds_words_read") };
  /** @type {Set<string>} */
  const found = new Set();
  const num = `(\\d{1,3}|${Object.keys(NUMBER_WORDS).join("|")})`;
  /** @param {string | number | undefined} n @param {string | undefined} unit @returns {void} */
  const add = (n, unit) => {
    const k = Number.isInteger(Number(n)) ? Number(n) : NUMBER_WORDS[String(n).toLowerCase()];
    if (!k) return;
    /* every pattern below captures its unit */
    const u = (unit ?? "").toLowerCase();
    if (u.startsWith("year")) found.add(`FREQ=YEARLY;INTERVAL=${k}`);
    else if (u.startsWith("month")) found.add(`FREQ=MONTHLY;INTERVAL=${k}`);
    else if (u.startsWith("week")) found.add(`FREQ=WEEKLY;INTERVAL=${k}`);
    else found.add(k % 7 === 0 ? `FREQ=WEEKLY;INTERVAL=${k / 7}` : `DAYS:${k}`);
  };
  for (const m of words.matchAll(new RegExp(`\\b(?:every|each)\\s+${num}\\s+(years?|months?|weeks?|days?)\\b`, "gi"))) add(m[1], m[2]);
  for (const m of words.matchAll(new RegExp(`\\b(?:every|each)\\s+(year|month|week)\\b`, "gi"))) add(1, m[1]);
  for (const m of words.matchAll(new RegExp(`\\b${num}[- ](year|month|week|day)\\s+(?:review\\s+|revision\\s+)?(?:cycle|interval|period)`, "gi"))) add(m[1], m[2]);
  for (const [re, freq, n] of CYCLE_WORDS) if (re.test(words)) found.add(`FREQ=${freq};INTERVAL=${n}`);
  const all = [...found];
  if (all.length === 0) return { ok: false, why: word("duties.why.words_state_revision") };
  if (all.length > 1) return { ok: false, why: word("duties.why.words_state_revision_cycle") };
  /* one cycle is held here */
  const rrule = all[0] ?? "";
  if (rrule.startsWith("DAYS:")) return { ok: false, why: word("duties.why.cycle_days_whole", { all: String(rrule.slice(5)) }) };
  return { ok: true, rrule };
}

/* ===================================================================== *
 * R19: the ops map
 * ===================================================================== */

/** R19: one route arm per act and read; the control plane routes, authenticates and stamps (`by` and `viewer` in the
 *  query, read after the body so a body cannot set them). Op names are provisional until op-declarations (T33-88). */
/** @param {Duties} s @param {OpsUrl} url @param {Given} body @returns {DutiesOpsTable} */
export function dutiesOps(s, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  /** @type {GivenRecord} */
  const b = isObj(body) ? body : {};
  /** @param {GivenRecord} [extra] @returns {FieldsIn} */
  const act = (extra = {}) => ({ ...b, ...extra, by: q("by"), viewer: q("viewer") });
  return {
    dutypropose: () => s.propose(act()),
    dutyadopt: () => s.adopt(act()),
    dutydeclare: () => s.declare(act()),
    dutyrevise: () => s.revise(act()),
    dutywithdraw: () => s.withdraw(act()),
    duty: () => s.readDuty({ dutyId: q("id"), at: q("at"), viewer: q("viewer") }),
    dutiesof: () => s.dutiesOf({ entity: q("entity"), as: q("as"), at: q("at"), limit: q("limit") === null ? undefined : Number(q("limit")), viewer: q("viewer") }),
    dutyoccurrences: () => s.occurrencesOf({ dutyId: q("id"), from: q("from") ?? undefined, to: q("to") ?? undefined, asOf: q("as_of"), viewer: q("viewer") }),
    dutymatch: () => s.matchEvent(act()),
    dutytransition: () => s.recordTransition(act()),
    dutytransitions: () => s.transitionsOf({ dutyId: q("id"), occurrenceKey: q("key"), viewer: q("viewer") }),
    powersof: () => s.powersOf({ office: q("office"), at: q("at"), viewer: q("viewer") }),
    dutysetagainst: () => s.setAgainst({ dutyId: q("id"), period: b.period ?? null, viewer: q("viewer") }),
    poweruses: () => s.usesOfPower({ dutyId: q("id"), from: q("from") ?? undefined, to: q("to") ?? undefined, after: q("after") ?? undefined,
                                     limit: q("limit") === null ? undefined : Number(q("limit")), viewer: q("viewer") }),
    uselink: () => s.linkUse(act()),
    useunlink: () => s.unlinkUse(act()),
    reviewpropose: () => s.proposeReview(act()),
    dutyfromresponse: () => s.proposeFromResponse(act()),
    dutiesarising: () => s.dutiesArisingIn({ captures: (q("captures") || "").split(",").filter(Boolean), asOf: q("as_of"), viewer: q("viewer") }),
  };
}

/* R34 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  declare: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reversible", description: localize("duties.declared.declare", "duty-directed: keyed by a new DUT- id; writes duties' rows and moves no bundle"),
    fields: { accepts: ["clause","modality","obligor","obligee","performance","source","trigger","time","exceptions","enforcer","observed_by","arising_in","reported_status","delegation","project","review","response"], requires: ["clause","modality","obligor","source","trigger","time","performance"] } },
});

/** @type {WeakMap<object, Duties>} */
const instances = new WeakMap();
/** @type {Set<Duties>} */
const live = new Set();

/** R18 (K1563 (1)): the read registered at load. With `host` it answers that host's instance; without one, the
 *  registering instance when it registered into a registry of its own, else the isolate's one instance; else it
 *  refuses OWNER_HOST_AMBIGUOUS, never guessing a store. */
/** @param {Duties | null} bound @returns {(args: NeighboursArgs) => NeighboursOut} */
function neighboursRead(bound) {
  return (args) => {
    /** @type {NeighboursIn & { host?: unknown }} */
    const a = isObj(args) ? args : {};
    const { host, ...rest } = a;
    const s = host !== undefined && host !== null ? (isThing(host) ? instances.get(host) : undefined) : bound || (live.size === 1 ? [...live][0] : null);
    if (!s) return { refused: "OWNER_HOST_AMBIGUOUS", why: host !== undefined && host !== null
      ? "no duties instance answers for the host named" : "several stores hold duties in this isolate; the read names its host" };
    return s.neighbours(rest);
  };
}

/** K61: the one instance per host, created on the first call with `deps`: its tables created and declared (R22), its
 *  store gates registered (R21) and its connection owner registered once (R18). */
/** @param {DutiesHost} host @param {DutiesOpts | null} [deps] @returns {Duties} */
export function dutiesOf(host, deps) {
  let s = instances.get(host);
  if (!s) {
    /** @type {DutiesOpts} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    /* K1563 (1): the real modules by default, each reached on first use on the same host */
    const real = {
      entities: () => entitiesOf(host, { record, membership }),
      standards: () => standardsOf(host, { record, membership }),
      events: () => eventsOf(host, { record, membership }),
      lines: () => linesOf(host, { record }),
      money: () => moneyOf(host, { record, membership }),
      provenance: () => provenanceOf(host, { record, membership }),
      content: () => contentOf(host, { record, membership }),
      localFacts: () => localFactsOf(host, { record, membership }),
    };
    /* each given service, else the real one (`pick`) */
    const made = new Duties({ ...d, storage, record, membership,
                     entities: d.entities !== undefined ? d.entities : real.entities, standards: d.standards !== undefined ? d.standards : real.standards,
                     events: d.events !== undefined ? d.events : real.events, lines: d.lines !== undefined ? d.lines : real.lines,
                     money: d.money !== undefined ? d.money : real.money, provenance: d.provenance !== undefined ? d.provenance : real.provenance,
                     content: d.content !== undefined ? d.content : real.content, localFacts: d.localFacts !== undefined ? d.localFacts : real.localFacts });
    s = made;
    instances.set(host, made);
    if (made.registry === defaultRegistry) live.add(made);   /* the plane's instances, which the default registry serves */
    record.declareTable(MODULE, DUTIES_TABLES.map((t) => ({ ...t })));
    for (const t of DUTIES_TABLES) record.registerStoreGate(MODULE, t.name, (row, ctx) => made.oneHome(row, ctx));
    const reg = made.registry;
    if (reg && typeof reg.registerOwner === "function" && !(reg.owners().some((o) => o.owner === MODULE)))
      reg.registerOwner({ owner: MODULE, kinds: CONNECTION_KINDS.map((k) => ({ ...k })), neighbours: neighboursRead(reg === defaultRegistry ? null : made) });
  }
  return s;
}
