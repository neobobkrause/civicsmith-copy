/* conformance — the group's recorded judgment that a named government act is compliant, noncompliant or unclear
 * against named standards, resting on published findings (requirements: `build/requirements/conformance.md`;
 * Functional Architecture v3, Layer 2 "Analysis outputs" and Function 4). A member determines; a machine may prepare
 * the comparison (R12) and never determines (R1, R13). A compliant determination carries the same obligations as a
 * noncompliant one (R5). Nothing here ranks significance (R8): whether a breach warrants action, and how urgently, is a
 * member's judgment made with the consequences in front of them (Bob's ruling 1, K12).
 *
 * A new module (layer 9, K102, K171): nothing moved here from the legacy modules. Its tables are `./schema.mjs`, its
 * refusal rows `./checks.mjs` (family C-113).
 *
 * THE ACT (R25, R26; K1465, K1485). An act is an event `events` holds: what the government did, with its kind, `when`,
 * attestations and participants; the office that did it (`actor`, role and body, carrying the `office` entity it is, or
 * null when none is held), and the content ids that show it. The people who decided, wrote, signed or carried it out are
 * the event's participants, read beside the act and never its actor. Its date is the event's `when` (R3). "The same act"
 * is the event's equality, an `ACT-` alias resolved (`events.eventForAct`). Before T33 the first determination of an act
 * minted an `ACT-` id with a description and a date (K171 (6)); those rows read as recorded, and an id no member has yet
 * aliased to an event reads `act_unaliased: true` and is never determined again until one does. No `ACT-` id is minted.
 *
 * THE RECORD OBJECT (R17). Each determination is a `CONF-` bundle promoted through `promotion`, with history, audit and
 * export like a finding; its document states the act, the standards with their outcomes, the comparison, the pinned
 * findings and the questions. It is never edited: a correction is a new determination that supersedes it (R7), and a
 * step registered with promotion refuses any other write of a determination (R13).
 *
 * REACHED as `conformanceOf(host, deps)` (K61): one instance per host (the Durable Object's `ctx`), created on the first
 * call with `deps`, returned to every later caller. At creation it creates its tables and declares them to record-core's
 * purge (K23), registers its step with promotion (R13, R17) and its listener with reevaluation's `onBasisChanged`
 * (R10). `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record        `allocId`, `transact`, `bundleInfo`, `declarePurge`; `stampInstant`.
 *   membership    `sight`, `existenceAct`, `projectAuthority`, `positionalMember`, `inSight`; `viewerPredicate`,
 *                 `noSuchProject` (its R78: R1's `NO_SUCH_PROJECT`, minted there with its one row, N274).
 *   promotion     `promote`, `registerStep` (R6, R17).
 *   content       `contentRow`, `passageNotice` (R1's evidence, R10); `passageText` (its R46: R21's `text`, N362).
 *   inquiry       `supersededBy`, `stateHistory` (R10); `contradictionLink` (its R48: R12, R21; N345).
 *   strength      `inquiryStrength` (R9).
 *   reevaluation  `onBasisChanged` (R10).
 *   publication   `publishedEditionsOf` (R2, R9, R10; its R37).
 *   standards     `standardRead`, `inForceAt` (R1, R3, R9, R10); `noSuchStandard` (its R17: R1's `NO_SUCH_STANDARD`);
 *                 `bindsAt` (its R43: R27, whether a standard binds the act's body at the act's dates).
 *   calculations  `read` (its R9: R29's measures, their denominators, populations and derivations). Asynchronous, so an
 *                 act with a measure row answers a Promise of its answer (every other act answers synchronously); the
 *                 refusals that need no measure are asked first and answered at once, reading no calculation (R30).
 *   contradiction `candidatesFor` (R21: the two sides of the candidate a contradiction inquiry took up; N345).
 *   events       `readEvent`, `eventForAct` (R25, R26); `noSuchEvent` its one answer to an absent or unseen event.
 *   entities     `readEntity` (R25: whether the actor's entity is an `office`; R28: or an organisation, or a person).
 *   officeEntityOf `({role, body})` → the `office` entity seeded for that office (the bridge, instance-setup R50), or
 *                null; wired by the composition root (as local-facts' `officeOf`). Absent, no office entity is held.
 *   caseCheck     `caseCheckOf`, `heldFindingVersions` (its R2, R3: R31's checked-and-held findings, R33's voiding,
 *                 R34's re-pin; T45).
 *   acceptedWork  `acceptedFinding`, `acceptedLegRefusals`, `publisherMoves` (its R2, R3, R8: R32's accepted findings,
 *                 its refusals minted there, R33's voiding; T45).
 *   caseImport    `importedCase` (its R4: R32's and R39's source identity and declared stake, from the `group_fields` it
 *                 records at import, read as the reading viewer; it answers no edition date, N995).
 *   now           the clock for the instants it writes, an ISO string (default: the wall clock, to the second).
 *
 * T35 (N651; K1723, K1713): a standard that does not bind the act's body is a benchmark (R27): never `noncompliant`
 * against it, never called a violation or nonconforming, its `diverges` read "below the benchmark". A comparison may be
 * of any office's or organisation's act, never a person's (R28); a determination still judges only an office's act. A
 * row may state what was done as a measure (R29), a `CALC-` count or share with its denominator and population, held
 * beside the provision and never as the rule.
 *
 * READ CONTRACTS it joins in its own SQL: record-core's `bundles` (`bundle_id`, `object_type`, its R37), through
 * membership's viewer predicate over a determination's project (R11, R15). */

import { recordOf, stampInstant, instantOrder } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, Membership, noSuchProject } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { contentOf } from "../content/index.mjs";
import { inquiryOf } from "../inquiry/index.mjs";
import { strengthOf } from "../strength/index.mjs";
import { reevaluationOf } from "../reevaluation/index.mjs";
import { publicationOf } from "../publication/index.mjs";
import { standardsOf, noSuchStandard } from "../standards/index.mjs";
import { contradictionOf } from "../contradiction/index.mjs";
import { entitiesOf } from "../entities/index.mjs";
import { eventsOf, noSuchEvent } from "../events/index.mjs";
import { calculationsOf } from "../calculations/index.mjs";
import { caseCheckOf } from "../case-check/index.mjs";
import { acceptedWorkOf } from "../accepted-work/index.mjs";
import { caseImportOf } from "../case-import/index.mjs";
import { localDay, reasonText as civilReasonText } from "../civil-time/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { isMachineIdentity, proposalLabel, normalizeType, deriveInquiryTitle, idPattern } from "../record-grammar/index.mjs";
import { CONFORMANCE_CHECKS, refusal } from "./checks.mjs";
import { CONFORMANCE_TABLES, migrateConformance } from "./schema.mjs";

export { CONFORMANCE_CHECKS, CONFORMANCE_WORDS } from "./checks.mjs";
export { CONFORMANCE_SCHEMA, CONFORMANCE_TABLES } from "./schema.mjs";

/** @import { RecordCore, RecordContext, SqlHandle, Row, SqlValue, BundleInfo, AllocatedId, MintExhausted } from "../record-core/index.mjs" */
/** @import { Content, ContentHost, ContentRowAnswer } from "../content/index.mjs" */
/** @import { Inquiry, InquiryHost, ContradictionLink, ReadRefusal, StateHistory } from "../inquiry/index.mjs" */
/** @import { Strength } from "../strength/index.mjs" */
/** @import { Reevaluation } from "../reevaluation/index.mjs" */
/** @import { Publication } from "../publication/index.mjs" */
/** @import { Standards, BindsAnswer, InForceAtAnswer, Refused as StandardsRefused } from "../standards/index.mjs" */
/** @import { Contradiction, ContradictionHost, Shown, ShownSource, SideKind } from "../contradiction/index.mjs" */
/** @import { ProposalLabel } from "../record-grammar/labels.mjs" */
/** @import { Events } from "../events/index.mjs" */
/** @import { Entities, EntitiesStorage, ReadEntityAnswer } from "../entities/index.mjs" */
/** @import { Calculations, CalcHost, Results, ReadAnswer } from "../calculations/index.mjs" */
/** @import { CaseCheck } from "../case-check/index.mjs" */
/** @import { AcceptedWorkService, LegFinding, PublisherMove, AcceptedFinding, AcceptedWorkAbsent, AcceptedWorkUnreadable } from "../accepted-work/index.mjs" */
/** @import { CaseImport } from "../case-import/index.mjs" */
/** @import { StepCheck, StepContext, PromoteAnswer } from "../promotion/index.mjs" */
/** @import { ConformanceRefusal } from "./checks.mjs" */

/* ---- the kinds this module holds, takes and answers ---- */

/** An object read member by member: a caller's input, a value this module decoded, or a value it was handed.
 *  @typedef {{[key: string]: unknown}} Obj */
/** The storage this module keeps its tables in: its SQL, as record-core states the handle. @typedef {{readonly sql: SqlHandle}} ConformanceStorage */
/** The host one instance is made for (K61, the Durable Object's `ctx`): its storage, as each module reached on it takes it.
 *  @typedef {RecordContext & ContentHost & InquiryHost & ContradictionHost & CalcHost & {storage: EntitiesStorage & ConformanceStorage}} ConformanceHost */
/** What this module asks of `promotion` (R6, R13, R17): a promotion, and the step it registers.
 *  @typedef {{promote(pkg: unknown): PromoteAnswer, registerStep(module: unknown, step?: {check?: StepCheck | null}): object}} PromotionServices */
/** R25: the office entity seeded for an office (instance-setup R50), as the composition root wires it.
 *  @typedef {(office: {role: string, body: string}) => unknown} OfficeEntityOf */
/** What a `Conformance` is made with: its storage and the layer-2 services, and the modules it reaches lazily unless
 *  given (each null or absent: reached on `host`).
 *  @typedef {{storage: ConformanceStorage, record: RecordCore, membership: Membership, promotion: PromotionServices,
 *    readonly host?: ConformanceHost | null, content?: Content | null, inquiry?: Inquiry | null, strength?: Strength | null,
 *    reevaluation?: Reevaluation | null, publication?: Publication | null, standards?: Standards | null,
 *    contradiction?: Contradiction | null, events?: Events | null, entities?: Entities | null,
 *    calculations?: Calculations | null, caseCheck?: CaseCheck | null, acceptedWork?: AcceptedWorkService | null,
 *    caseImport?: CaseImport | null, officeEntityOf?: OfficeEntityOf | null, now?: (() => unknown) | null}} ConformanceDeps */
/** What `conformanceOf` is handed: each service, else reached on the host.
 *  @typedef {{storage?: ConformanceStorage, record?: RecordCore, membership?: Membership, promotion?: PromotionServices,
 *    content?: Content | null, inquiry?: Inquiry | null, strength?: Strength | null,
 *    reevaluation?: Reevaluation | null, publication?: Publication | null, standards?: Standards | null,
 *    contradiction?: Contradiction | null, events?: Events | null, entities?: Entities | null,
 *    calculations?: Calculations | null, caseCheck?: CaseCheck | null, acceptedWork?: AcceptedWorkService | null,
 *    caseImport?: CaseImport | null, officeEntityOf?: OfficeEntityOf | null, now?: (() => unknown) | null}} ConformanceOfDeps */

/* This module's own rows (`./schema.mjs`), as its SQL reads them back; a column added after a row was written reads null. */
/** @typedef {{determination_id: string, project_id: string, act_id: string, act_minted: number, act_description: string,
 *    act_role: string, act_body: string, act_at: string | null, act_from: string | null, act_to: string | null,
 *    act_evidence: string, proposal_id: string | null, supersedes: string | null, reason: string | null, author: string,
 *    at: string, act_event: string | null, act_entity: string | null, act_when: string | null}} DeterminationRow */
/** @typedef {{determination_id: string, ord: number, standard_id: string, outcome: string, in_force: string,
 *    in_force_why: string | null, body: string | null, binds: string | null, binds_basis: string | null}} StandardRow */
/** @typedef {{determination_id: string, ord: number, standard_id: string, requires: string, did: string, reading: string,
 *    content: string, measure: string | null}} ComparisonRowRow */
/** @typedef {{determination_id: string, ord: number, finding_id: string, case_id: string, edition: number,
 *    version_sha: string | null, role: string | null, frozen: string | null, basis: string | null, check_id: string | null,
 *    checked_at: string | null, source_group: string | null, accepted_by: string | null, accepted_at: string | null}} FindingRow */
/** @typedef {{determination_id: string, ord: number, question: string, inquiry_id: string | null, opened: number,
 *    project_id: string}} QuestionRow */
/** @typedef {{superseded: string, superseded_by: string, reason: string, author: string, at: string}} SupersessionRow */
/** @typedef {{determination_id: string, kind: string, subject: string, source: string, since: string,
 *    detail: string | null, at: string}} FlagRow */
/** @typedef {{proposal_id: string, project_id: string, act: string, standards: string, rows: string, questions: string,
 *    proposer: string | null, machine: number, at: string, bindings: string | null}} ProposalRow */
/** @typedef {{determination_id: string, statement: string, evidence: string, author: string, at: string}} CauseRow */
/** @typedef {{link_id: string, determination_id: string, standard_id: string, cure_id: string, reason: string | null,
 *    by: string, at: string}} CureRow */
/** @typedef {{link_id: string, determination_id: string, cure_id: string, reason: string, by: string, at: string}} CureEndRow */
/** A cure link with its ending, when one is recorded. @typedef {CureRow & {end_reason: string | null, end_by: string | null,
 *    end_at: string | null}} CureLinkRow */
/** A row naming a determination, as a page's reads gather them. @typedef {{determination_id: string}} OfDetermination */
/** A determination's act columns, as R7, R11 and R26 resolve its event. @typedef {{act_id: string, act_event?: string | null}} ActColumns */

/* What this module decodes from its own stored text (JSON written by this module). */
/** A measure as stored with a row (R29). @typedef {{calc: string | null, result_key: string | null, [member: string]: unknown}} StoredMeasure */
/** A standard's bindingness basis as stored (R27). @typedef {{why?: unknown, rests_on?: unknown, label?: unknown}} StoredBasis */

/** The act as a determination states it (R25): its event, the office that did it and the content that shows it.
 *  @typedef {{event: string, kind: unknown, when: unknown, why: unknown,
 *    actor: {role: string, body: string, entity_id: string | null}, evidence: string[]}} Act */
/** The act a comparison compares (R28): an office's or an organisation's.
 *  @typedef {{event: string, kind: unknown, when: unknown, why: unknown,
 *    actor: {role: string | null, body: string | null, entity_id: string | null, entity_kind: unknown}, evidence: string[]}} ComparedAct */
/** A date a standard is read at (R3): a day, or null with why. @typedef {{date: string | null, why: string | null}} ActDate */
/** A pinned finding (R2, R31, R32).
 *  @typedef {{basis: "published" | "checked_held" | "accepted", finding: string | null, case: string, edition: number | null,
 *    version_sha: string | null, role: string | null, frozen: unknown, check?: unknown, checked_at?: unknown,
 *    source_group?: string | null, accepted_by?: string | null, accepted_at?: string | null, ok?: undefined}} Pin */
/** A finding as named in the input (R2). @typedef {{finding: string | null, version: string | null, case: string | null, edition: number | null}} FindingNamed */
/** A standard read for a determination (R1, R3, R4, R27).
 *  @typedef {{standard: string, outcome: unknown, outcomes: unknown[], in_force: "undetermined" | "in_force",
 *    in_force_why: unknown, body?: unknown, binds?: boolean | "undetermined", binds_basis?: {why: unknown, rests_on: unknown[], label: string},
 *    label?: string}} StandardRead */
/** A comparison row as a determination states it (R1, R29).
 *  @typedef {{standard: string, requires: string, did: string, reading: string, content: string[], measure: Measure | null}} ComparisonRow */
/** A question of a determination (R6). @typedef {{question: string, inquiry: string | null}} QuestionNamed */
/** A question as written, with its inquiry (R6). @typedef {{question: string, inquiry: string | null, opened: boolean}} QuestionWritten */
/** A cause stated (R22). @typedef {{statement: string, evidence: string[]}} Cause */
/** R7: the supersession asked, its predecessor and reason. @typedef {{ok: true, prev: DeterminationRow | null, reason?: string | null}} Supersession */
/** R27: a standard's bindingness on the act's body, as read.
 *  @typedef {{body: unknown, body_label: unknown, cite: unknown, binds: boolean | "undetermined", why: unknown,
 *    rests_on: unknown[], label: string}} Binding */
/** R29: a measure read. @typedef {{calc: string | null, result_key: string | null, result_key_now: unknown,
 *    result_key_differs: boolean, result: unknown, denominator: unknown, population: unknown,
 *    derivation: {recipe: unknown, method_version: unknown, says: unknown}, computed_at: unknown, says: string}} Measure */
/** R29: a measure's answer: the measure, or its refusal. @typedef {{ok: true, measure: Measure} | Refusal} MeasureAnswer */
/** A refusal this module answers, its own (`./checks.mjs`) or one a provider minted and this module relays.
 *  @typedef {{ok: false, [member: string]: unknown}} Refusal */
/** The determination act's input (R1–R8, R22, R25), as a caller sends it; each part is read and refused as R1 orders.
 *  @typedef {{project?: unknown, act?: unknown, findings?: unknown, standards?: unknown, rows?: unknown, questions?: unknown,
 *    supersedes?: unknown, reason?: unknown, proposal?: unknown, cause?: unknown, author?: unknown, viewer?: unknown,
 *    [key: string]: unknown}} DeterminationInput */
/** The comparison's input (R12, R21, R28), as a caller sends it.
 *  @typedef {{project?: unknown, act?: unknown, standards?: unknown, rows?: unknown, questions?: unknown,
 *    proposer?: unknown, contradiction?: unknown, viewer?: unknown, [key: string]: unknown}} ComparisonInput */
/** R24: one read's sight, noting what it withholds. @typedef {{withheld: boolean, sees(id: string): boolean | undefined,
 *    seesContent(cid: unknown): boolean | undefined, contents(list: unknown): unknown[], mark<A extends object>(answer: A): A & {out_of_view?: true}}} Sight */
/** R10: a cause standing on a determination. @typedef {{kind: string, subject: string, source: string, since: unknown,
 *    detail?: string | null, affects?: unknown}} FlagCause */
/** R33: a void cause. @typedef {{finding: string, cause: string, what: string, date: unknown, check?: string | null,
 *    why?: unknown, edition?: unknown, at?: unknown}} VoidCause */
/** R33: a void determination's parts. @typedef {{causes: VoidCause[], says: string}} VoidRead */
/** A pinned finding's basis as read now (R2, R9, R31–R34). @typedef {{kind: string, case: unknown, edition: unknown, [member: string]: unknown}} Basis */
/** A pinned finding as read now. @typedef {{basis: Basis, frozen?: unknown, live?: unknown, hidden: boolean}} PinRead */
/** R27, R29: a comparison row as a determination's read answers it.
 *  @typedef {{requires: string, did: string | {calc: unknown, result_key: unknown}, reading: string, reading_says?: string,
 *    measure?: StoredMeasure, content: unknown[]}} RowAnswer */
/** R9: one standard of a determination as read: its outcome (undetermined while void, R33, the recorded one beside it),
 *  whether it was in force, its bindingness (R27), its rows and any disagreement with them (R4).
 *  @typedef {{standard: string, outcome: string, recorded_outcome?: string, in_force: string, in_force_why: string | null,
 *    body: string | null, binds: unknown, binds_why: unknown, binds_rests_on: unknown[], label: string | null,
 *    rows: RowAnswer[], disagreement: string | null}} StandardAnswer */
/** R11: what `determinationsFor` takes: the filters, the page, and the viewer, each as a caller sends it.
 *  @typedef {{project?: unknown, act?: unknown, standard?: unknown, finding?: unknown, outcome?: unknown, live?: unknown,
 *    void?: unknown, after?: unknown, limit?: unknown, viewer?: unknown}} DeterminationsQuery */
/** R9, R12: one read by id. @typedef {{id?: unknown, viewer?: unknown}} ReadQuery */
/** R21: what `comparisonFacts` takes. @typedef {{contradiction?: unknown, standardSide?: unknown, viewer?: unknown}} FactsQuery */
/** R36: what `cureLink` takes. @typedef {{determination?: unknown, standard?: unknown, cure?: unknown, reason?: unknown,
 *    author?: unknown, viewer?: unknown}} CureLinkInput */
/** R36: what `cureUnlink` takes. @typedef {{link?: unknown, reason?: unknown, author?: unknown, viewer?: unknown}} CureUnlinkInput */
/** R37: what `curesOf` takes. @typedef {{determination?: unknown, standard?: unknown, viewer?: unknown}} CuresQuery */
/** R12, R29: a comparison row as a proposal holds it. @typedef {{standard: string | null, requires: string | null,
 *    did: string | null, reading: string | null, content: string[], measure?: Measure}} ProposedRow */
/** R27: a standard's bindingness as a proposal stores it. @typedef {{standard: string, body?: unknown, binds?: unknown,
 *    why?: unknown, rests_on?: unknown, label?: unknown}} StoredBinding */
/** R12, R29: a comparison row as a proposal stores it. @typedef {{standard: string | null, requires?: unknown, did?: unknown,
 *    reading?: unknown, content?: unknown, measure?: StoredMeasure}} StoredProposedRow */
/** R12, R21: a contradiction inquiry the viewer may see, and the candidate it took up.
 *  @typedef {{ok: true, inquiry: string, candidate: string, resolution: Obj | null}} ContradictionTaken */
/* ---- the answers of the reads and acts ---- */

/** R25, R26: the actor of a recorded act. @typedef {{role: string, body: string, entity_id: string | null, entity_why?: string}} ActorView */
/** R9, R25, R26: the act as recorded: from T33 its event and `when`; a pre-T33 act its description, date and period, and
 *  `act_unaliased` with the sentence while no event is linked.
 *  @typedef {{id: string, event: string, actor: ActorView, evidence: unknown, when: unknown}
 *    | {id: string, event: string | null, actor: ActorView, evidence: unknown, when: null, description: string,
 *       at: string | null, period: {from: string | null, to: string | null} | null, act_unaliased?: boolean, act_says?: string}} ActView */
/** R11: one determination on a page. @typedef {{id: string, project: string, act: ActView,
 *    outcomes: {standard: string, outcome: string, recorded_outcome?: string}[],
 *    findings: {finding: string, case: unknown, edition: unknown, version_sha: string | null, role: string | null}[],
 *    void?: VoidRead, author: string, at: string, supersedes: string | null, superseded_by: string | null, live: boolean,
 *    out_of_view?: true}} DeterminationItem */
/** R11: `determinationsFor`'s page. @typedef {{ok: true, items: DeterminationItem[], limit: number, truncated: boolean,
 *    cursor: string | null}} DeterminationsPage */
/** R36: a link's ending. @typedef {{reason: string | null, by: string | null, at: string | null}} Ended */
/** R37: one cure link as read, its cure's standing read now. @typedef {{link: string, cure: string, standard: string,
 *    by: string, at: string, reason: string | null, cure_standing: boolean, cure_why?: string}} CureLinkView */
/** R37: per standard, the standing link and the ended ones. @typedef {{standard: string, link: CureLinkView | null,
 *    ended: (CureLinkView & {ended: Ended})[]}} CuredBy */
/** R37: a standing link naming this determination as the cure. @typedef {{link: string, determination: string,
 *    standard: string, by: string, at: string}} CureNaming */
/** R37: `curesOf`'s answer. @typedef {{ok: true, determination: string, standards: CuredBy[], cures: CureNaming[],
 *    out_of_view?: true}} CuresAnswer */
/** R36: `cureLink`'s answer: the cures as read, the link appended (its id as record-core mints it). @typedef {CuresAnswer
 *    & {link: unknown, wrote: true}} CureLinked */
/** R36: `cureUnlink`'s answer. @typedef {{ok: true, wrote: boolean, link: string, ended: Ended}} CureUnlinked */
/** R12, R27: a proposal's standard's bindingness as read at the proposal. @typedef {{standard: string, body: unknown,
 *    binds: unknown, binds_why: unknown, binds_rests_on: unknown[], label: unknown}} ProposalBinding */
/** R12, R24: a proposal as the viewer may see it. @typedef {{id: string, project: string, act: unknown, standards: string[],
 *    bindings: ProposalBinding[], rows: unknown[], questions: unknown[], proposer: string | null,
 *    label: ProposalLabel<string | null>, machine_work: boolean, at: string, says: string,
 *    drawn_on_by: {determination: string, at: string}[], contradiction?: string | null, out_of_view?: true}} ProposalView */
/** R12: `comparisonRead`'s answer. @typedef {{ok: true, proposal: ProposalView}} ComparisonAnswer */
/** R21: one side of the candidate, as a fact. @typedef {{kind: SideKind, text: string | null, note: unknown,
 *    source: ShownSource, content_id: unknown, ref: unknown, date: string | null, doctype: string | null,
 *    capture_sha: unknown, stale: boolean | null}} SideFact */
/** R21: `comparisonFacts`' answer. @typedef {{ok: true, wrote: false, contradiction: string, candidate: string,
 *    standard_side: "a" | "b", rows: {requires: SideFact, did: SideFact, origin: "record", machine_work: false}[],
 *    resolution: Obj | null, concluded: boolean, says: string}} FactsAnswer */
/** A memo of a page's reads, each asked once (R11). @typedef {Map<string, unknown>} Memo */

/** R1, R4: the three outcomes, each given per standard by the member. @type {readonly string[]} */
export const OUTCOMES = Object.freeze(["compliant", "noncompliant", "unclear"]);
/** R1: a comparison row's reading. @type {readonly string[]} */
export const READINGS = Object.freeze(["aligns", "diverges", "open"]);
/** R8: the keys no input or answer carries. @type {readonly string[]} */
export const SIGNIFICANCE_KEYS = Object.freeze(["significance", "severity", "priority", "urgency", "rank", "score"]);
/** R7: the longest reason a supersession carries. @type {number} */
export const REASON_MAX = 500;
/** R11: the most determinations one page lists. @type {number} */
export const DETERMINATIONS_PAGE_MAX = 200;
/** The most of each part one determination or comparison carries (bounds, so every write and read is bounded). @type {Readonly<{findings: number, standards: number, rows: number, questions: number, evidence: number}>} */
export const LIMITS = Object.freeze({ findings: 50, standards: 50, rows: 200, questions: 20, evidence: 50 });
/** Whether `v` is one of `list`'s members (`includes`, over a value of any kind). @param {readonly unknown[]} list @param {unknown} v @returns {boolean} */
const has = (list, v) => list.includes(v);
/* LIMITS by part, read by a part's name. */
const LIMIT_OF = new Map(Object.entries(LIMITS));
/** The longest text of one part (a description, a row's `requires` or `did`, a question), in characters. @type {number} */
export const TEXT_MAX = 4000;
/** R12: the sentence every proposal is answered with. @type {string} */
export const PROPOSAL_SAYS = word("conformance.comparison_determination_sets");
/** R10: the sentence beside the flag. @type {string} */
export const FLAG_SAYS = word("conformance.notice_something_determination");
/** R22: the longest cause statement, in characters. @type {number} */
export const CAUSE_MAX = 2000;
/** R22: the sentence a determination with no cause reads. @type {string} */
export const CAUSE_NOT_ESTABLISHED = word("conformance.cause_established");
/** R22: the keys no determination carries: a recommendation is a proposed action, recorded by `actions`. @type {readonly string[]} */
export const RECOMMENDATION_KEYS = Object.freeze(["recommendation", "policy"]);
/** R21: the sentence every answer of `comparisonFacts` carries. @type {string} */
export const FACTS_SAY = word("conformance.facts_record_holds");
/** R9: the sentence beside `outcomes_differ` (DEC-84 item 3): a statement, with no duty. @type {string} */
export const OUTCOMES_DIFFER_SAYS = word("conformance.outcomes_differ_standard");

/** R25: the event roles read beside the act as who took part in it (K1465), never as its actor. @type {readonly string[]} */
export const ACT_ROLES = Object.freeze(["decider", "author", "signatory", "implementer"]);
/** R25: the sentence beside those participants. @type {string} */
export const PARTICIPANTS_SAY = word("conformance.people_record_states");
/** R25: the sentence an actor with no office entity carries. @type {string} */
export const NO_OFFICE_ENTITY = localize("conformance.index.no_office_entity_is_held", "no office entity is held for this role and body, so the actor stands as the office's role and body only");
/** R26: the sentence an actor recorded before T33 carries (no actor then carried an entity). @type {string} */
export const ACTOR_BEFORE_ENTITIES = word("conformance.actor_recorded_act");
/** R26: the sentence an act no member has yet linked to an event carries. @type {string} */
export const UNALIASED_SAYS = word("conformance.act_recorded_acts");

/** R28: the entity kinds a comparison's actor may be: an office, or an organisation of any sector (K1453). @type {readonly string[]} */
export const ACTOR_KINDS = Object.freeze(["office", "institution", "body", "movement"]);
/** R27 (K1723): the words never used of an act against a standard that does not bind its body (whole words, any case). @type {readonly string[]} */
export const NONCONFORMING_WORDS = Object.freeze(["violated", "violates", "violation", "nonconforming", "non-conforming",
  "nonconformity", "nonconformance"]);
const NONCONFORMING_RE = new RegExp(`(?<![A-Za-z0-9-])(${NONCONFORMING_WORDS.join("|")})(?![A-Za-z0-9-])`, "i");
/** R27: how a `diverges` reading against a benchmark is answered (never as a breach). @type {string} */
export const BELOW_BENCHMARK = word("conformance.below_benchmark");
/** R27: a standard's bindingness on a determination recorded before bindingness was read. @type {string} */
export const BINDS_NOT_READ = word("conformance.recorded_whether_standard");
/** R29: the sentence beside a measure (DEC-145 (8): what the office does, never "practice"). @type {string} */
export const MEASURE_SAYS = word("conformance.office_measured_calculation");
/** R29: what a measure row's `did` holds in words. */
/** @param {unknown} calc @returns {string} */
const measureWords = (calc) => word("conformance.office_measured", { calc: String(calc) });

/** A value read as it is, its kind left unstated where stating it would be refused only until a provider states its own
 *  code, or until this module's code or tests change at run time (ARCH: a conversion leaves unstated what a provider
 *  cannot yet take). @param v */
const unstated = (v) => v;
const ACT_RE = unstated(idPattern("ACT"));
/** R32: an accepted finding's label. @type {string} */
export const ACCEPTED_SAYS = word("conformance.group_finding_accepted");
/** R32 (K2832; DEC-328 (6)): what an accepted finding reads while the source's identity and stake are not recorded at
 *  import; the key `case-import.group_fields_none`, read by key (plan rule 6). @type {string} */
export const SOURCE_FACTS_UNRECORDED = word("case-import.group_fields_none");
/** R39 (N951; DEC-328 (6)): the label beside an accepted finding's identity and stake read from what case-import
 *  recorded at import; the key `case-import.group_fields_label`, read by key. @type {string} */
export const SOURCE_DECLARATION_SAYS = word("case-import.group_fields_label");
/** R33: the sentence beside a void determination. @type {string} */
export const VOID_SAYS = word("conformance.finding_determination_rests");
/* R33: the most pages of publisher moves one read takes (200 each). */
const MOVE_PAGES_MAX = 50;
/* R11, R33: the most batches of 200 one page filtered by `void` reads. */
const VOID_SCAN_BATCHES = 50;
const THREW = Symbol("threw");
/** R35 (T45): the input keys that would adopt another group's determination. @type {readonly string[]} */
export const ADOPTION_KEYS = Object.freeze(["adopts", "imported_determination", "source_determination"]);
/** R2 (T45): the three kinds of finding a determination rests on. @type {readonly string[]} */
export const FINDING_KINDS = Object.freeze(["published", "checked_held", "accepted"]);
/* R32: an imported finding reference, as inquiry-grammar R11 spells it (`imported:<import>/<finding>`); its import. */
const IMPORTED_REF_RE = /^imported:([^/\s]+)\/(\S+)$/;
/** @param {unknown} v @returns {boolean} */
const isImportedRef = (v) => typeof v === "string" && IMPORTED_REF_RE.test(v);
/** @param {unknown} v @returns {string | null} */
const importOfRef = (v) => (IMPORTED_REF_RE.exec(String(v ?? "")) || [])[1] ?? null;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
/** @param {unknown} v @returns {string | null} */
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** The ids `list` names, each read as `str` reads it, the empty ones left out. @param {readonly unknown[]} list @returns {string[]} */
const strs = (list) => list.map(str).filter((x) => x !== null);
/** An object, not a list, read member by member: a caller's input, this module's own decoded text, or a value it was
 *  handed (R2). @param {unknown} v @returns {v is Obj} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** The id `record-core.allocId` minted. This module mints only sequential prefixes (`CONF`, `INQ`, `CMP`, `CURE`), for
 *  which record-core R76 never answers `MINT_EXHAUSTED`; were it to, the act throws and its transaction rolls back.
 *  @param {AllocatedId | MintExhausted} a @returns {string} */
const allocated = (a) => { if ("ok" in a) throw new Error(a.detail); return a.id; };
/** @param {unknown} v @returns {string | null} */
const text = (v) => (typeof v === "string" && v.trim() && v.length <= TEXT_MAX ? v.trim() : null);
/** @param {unknown} v @returns {boolean} */
const isDate = (v) => typeof v === "string" && DATE_RE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
  && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
/** @param {unknown} s @returns {string} */
const q = (s) => `"${String(s ?? "").replace(/[\r\n]+/g, " ").replace(/["\\]/g, "'")}"`;
/** @param {unknown} s @returns {string} */
const oneLine = (s) => String(s ?? "").replace(/[\r\n]+/g, " ").trim();
/** This module's own stored JSON text, parsed; `dflt` when absent or unreadable. Shaped where it is read (R2).
 *  @param {string | null | undefined} s @param {unknown} [dflt] @returns {unknown} */
const safeJson = (s, dflt = null) => { try { return s == null ? dflt : JSON.parse(s); } catch { return dflt; } };
/** @param {number} n @returns {string} */
const rand = (n) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, "0");

/* R8: every key anywhere in `v` (objects and lists, nested) named one of SIGNIFICANCE_KEYS, compared lower-cased; the
   walk is bounded, and a value past the bound is not read further (the input's own bounds refuse it first). */
/** @param {unknown} v @param {Set<string>} [found] @param {number} [depth] @returns {Set<string>} */
function significanceKeys(v, found = new Set(), depth = 0) {
  if (depth > 12 || found.size > 20) return found;
  if (Array.isArray(v)) {
    /** @type {readonly unknown[]} */
    const list = v;
    for (const x of list.slice(0, 500)) significanceKeys(x, found, depth + 1);
    return found;
  }
  if (isObj(v))
    for (const [k, x] of Object.entries(v).slice(0, 200)) {
      if (SIGNIFICANCE_KEYS.includes(String(k).toLowerCase())) found.add(k);
      significanceKeys(x, found, depth + 1);
    }
  return found;
}

/* R22: every key anywhere in `v` named one of RECOMMENDATION_KEYS, compared lower-cased, bounded as R8's walk is. */
/** @param {unknown} v @param {Set<string>} [found] @param {number} [depth] @returns {Set<string>} */
function recommendationKeys(v, found = new Set(), depth = 0) {
  if (depth > 12 || found.size > 20) return found;
  if (Array.isArray(v)) {
    /** @type {readonly unknown[]} */
    const list = v;
    for (const x of list.slice(0, 500)) recommendationKeys(x, found, depth + 1);
    return found;
  }
  if (isObj(v))
    for (const [k, x] of Object.entries(v).slice(0, 200)) {
      if (RECOMMENDATION_KEYS.includes(String(k).toLowerCase())) found.add(k);
      recommendationKeys(x, found, depth + 1);
    }
  return found;
}

/* R12: whether a proposal names an outcome anywhere (an `outcome` or `outcomes` key, at any depth). */
/** @param {unknown} v @param {number} [depth] @returns {boolean} */
function namesOutcome(v, depth = 0) {
  if (depth > 12) return false;
  if (Array.isArray(v)) {
    /** @type {readonly unknown[]} */
    const list = v;
    return list.slice(0, 500).some((x) => namesOutcome(x, depth + 1));
  }
  if (isObj(v))
    return Object.entries(v).slice(0, 200).some(([k, x]) =>
      ["outcome", "outcomes", "verdict"].includes(String(k).toLowerCase()) || namesOutcome(x, depth + 1));
  return false;
}

/* The answer's view of one strength axis: its state and grade, never composed with another axis (DEC-44). */
/** @param {unknown} a @returns {{state: unknown, grade: unknown} | null} */
const axisOf = (a) => (isObj(a) ? { state: a.state ?? null, grade: a.grade ?? null } : null);

export class Conformance {
  /** @type {{host: ConformanceHost | null, content: Content | null, inquiry: Inquiry | null, strength: Strength | null,
   *    reevaluation: Reevaluation | null, publication: Publication | null, standards: Standards | null,
   *    contradiction: Contradiction | null, events: Events | null, entities: Entities | null,
   *    calculations: Calculations | null, caseCheck: CaseCheck | null, acceptedWork: AcceptedWorkService | null,
   *    caseImport: CaseImport | null}} */
  #deps;
  /** @type {Set<string>} */
  #writing = new Set();   // R13, R17: the determination ids this module is promoting now

  /** @param {ConformanceDeps} deps */
  constructor({ storage, record, membership, promotion, host = null, content = null, inquiry = null, strength = null,
                reevaluation = null, publication = null, standards = null, contradiction = null, events = null,
                entities = null, calculations = null, caseCheck = null, acceptedWork = null, caseImport = null,
                officeEntityOf = null, now = null } = /** @type {ConformanceDeps} none given: the storage is read below */ ({})) {
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {PromotionServices} */
    this.promotion = promotion;
    this.#deps = { host, content, inquiry, strength, reevaluation, publication, standards, contradiction, events, entities,
                   calculations, caseCheck, acceptedWork, caseImport };
    /** @type {OfficeEntityOf | null} */
    this.officeEntityOf = typeof officeEntityOf === "function" ? officeEntityOf : null;
    /** @type {() => unknown} */
    this.now = typeof now === "function" ? now : () => stampInstant("second");
  }

  /* The modules reached lazily: each is created on the same host on first use, unless a test passed its own. */
  get content() { return this.#deps.content ||= contentOf(unstated(this.#deps.host)); }
  get inquiry() { return this.#deps.inquiry ||= inquiryOf(unstated(this.#deps.host)); }
  get strength() { return this.#deps.strength ||= strengthOf(unstated(this.#deps.host)); }
  get reevaluation() { return this.#deps.reevaluation ||= reevaluationOf(unstated(this.#deps.host)); }
  get publication() { return this.#deps.publication ||= publicationOf(unstated(this.#deps.host)); }
  get standards() { return this.#deps.standards ||= unstated(standardsOf)(this.#deps.host); }
  get contradiction() { return this.#deps.contradiction ||= contradictionOf(unstated(this.#deps.host)); }
  get events() { return this.#deps.events ||= eventsOf(unstated(this.#deps.host)); }
  get entities() { return this.#deps.entities ||= entitiesOf(unstated(this.#deps.host)); }
  get calculations() { return this.#deps.calculations ||= calculationsOf(unstated(this.#deps.host)); }
  get caseCheck() { return this.#deps.caseCheck ||= caseCheckOf(unstated(this.#deps.host)); }
  get acceptedWork() { return this.#deps.acceptedWork ||= acceptedWorkOf(unstated(this.#deps.host)); }
  get caseImport() { return this.#deps.caseImport ||= caseImportOf(unstated(this.#deps.host)); }

  /** @returns {void} */
  migrate() { migrateConformance(this.sql); }

  /** @param {string} sql @param {...unknown} a @returns {readonly Row[]} */
  #rows(sql, ...a) { return [...this.sql.exec(sql, ...a)]; }
  /** @param {string} sql @param {...unknown} a @returns {Row | null} */
  #one(sql, ...a) { for (const r of this.sql.exec(sql, ...a)) return r; return null; }
  /** @returns {string} */
  #when() { const w = this.now(); return typeof w === "string" && w ? w : stampInstant("second"); }

  /* ===================================================================== *
   * THE REFUSALS THE ACTS SHARE (R1's head, R8, R15)
   * ===================================================================== */

  /* R1, R13: an empty or machine author. */
  /** @param {unknown} author @returns {ConformanceRefusal & {author: string | null} | null} */
  #refuseMachine(author) {
    /* DEC-49 REGION is-determination-member */
    if (!str(author) || isMachineIdentity(author))
      return refusal("MACHINE_CANNOT_DETERMINE", "a determination is a member's judgment; this act names no member "
        + "author, or a machine credential. A machine may prepare a comparison (comparisonPropose). Nothing was written.",
        { author: str(author) });
    /* END DEC-49 REGION is-determination-member */
    return null;
  }

  /* R1, R15 (membership R44): a project the viewer sees only at existence answers membership's own refusal; one not
     seen, absent or not a project, one answer: membership's `noSuchProject` (its R78, N274), whose row is its own. */
  /** @param {string | null} project @param {unknown} viewer @returns {Refusal | null} */
  #projectRefusal(project, viewer) {
    const id = str(project);
    const existence = id ? this.membership.existenceAct(id, viewer) : null;
    if (existence) return existence;
    const info = id ? this.record.bundleInfo(id) : null;
    if (!info || normalizeType(info.type) !== "project" || this.membership.sight(id, viewer) !== Membership.SIGHT_FULL)
      return noSuchProject(id);
    return null;
  }

  /* R1: the author has joined the project (membership R55), translated to this module's code in one line (K171 (11)).
     An author naming no member (the founder's session included) has not joined. */
  /** @param {string | null} project @param {unknown} author @returns {Refusal | null} */
  #participantRefusal(project, author) {
    const member = this.membership.positionalMember(null, author);
    const denied = member ? this.membership.projectAuthority(project, author, "joined", "determine") : true;
    /* DEC-49 REGION is-project-joined */
    if (denied)
      return refusal("DETERMINATION_NOT_A_PARTICIPANT", localize("conformance.index.only_a_member_who_has", "only a member who has joined the project records its determinations. Nothing was written."), { project, author: str(author) });
    /* END DEC-49 REGION is-project-joined */
    return null;
  }

  /* The bounds every determination and comparison keeps (LIMITS). `of` names what the part belongs to when it is not
     the act or the determination itself (R22's cause). */
  /** @param {{findings?: unknown, standards?: unknown, rows?: unknown, questions?: unknown, evidence?: unknown, [part: string]: unknown}} parts
   *  @param {string | null} [of] @returns {Refusal | null} */
  #sizeRefusal(parts, of = null) {
    for (const [part, v] of Object.entries(parts)) {
      const n = Array.isArray(v) ? v.length : 0;
      /* DEC-49 REGION is-within-bounds */
      const max = LIMIT_OF.get(part);   // every part named is one LIMITS holds; `n > undefined` is false, as this reads
      if (max !== undefined && n > max)
        return refusal("DETERMINATION_TOO_LARGE", `${n} ${part}${of ? ` of the ${of}` : ""} is more than one carries (at `
          + `most ${max}). Nothing was written.`, of ? { part, count: n, max, of } : { part, count: n, max });
      /* END DEC-49 REGION is-within-bounds */
    }
    return null;
  }

  /* R8: no significance, severity, priority, urgency, rank or score, anywhere in the input. */
  /** @param {unknown} input @returns {Refusal | null} */
  #refuseSignificance(input) {
    const keys = [...significanceKeys(input)];
    /* DEC-49 REGION is-significance-absent */
    if (keys.length)
      return refusal("SIGNIFICANCE_IS_A_MEMBERS_JUDGMENT", `the input carries ${keys.join(", ")}: whether and how much a `
        + "breach matters is a member's judgment made with the consequences in front of them, and this module records "
        + "none. Nothing was written.", { keys });
    /* END DEC-49 REGION is-significance-absent */
    return null;
  }

  /* R22: a cause, when one is given, is a statement of the member's own with evidence the author may see; a cause not
     yet shown stays in the working inquiry and never enters the determination. Absent (undefined or null) is no cause.
     Answers `{ok, cause}` (cause null when none) or the refusal, in R22's order. */
  /** @param {unknown} cause @param {unknown} author @returns {{ok: true, cause: Cause | null} | Refusal} */
  #causeRefusal(cause, author) {
    if (cause === undefined || cause === null) return { ok: true, cause: null };
    const c = isObj(cause) ? cause : {};
    const statement = typeof c.statement === "string" ? c.statement.trim() : "";
    /* DEC-49 REGION is-cause-stated */
    if (!statement || statement.length > CAUSE_MAX)
      return refusal("CAUSE_UNSTATED", `a cause is stated as text of your own, of at most ${CAUSE_MAX} characters; this `
        + `${statement ? `is ${statement.length}` : "states none"}. Nothing was written.`, { max: CAUSE_MAX });
    /* END DEC-49 REGION is-cause-stated */
    /** @type {unknown[]} */
    const list = Array.isArray(c.evidence) ? c.evidence : typeof c.evidence === "string" ? [c.evidence] : [];
    const ids = list.map(str);
    const unseen = ids.filter((cid) => {
      if (!cid) return true;
      /** @type {ContentRowAnswer | null} */
      let row = null;
      try { row = this.content.contentRow(cid); } catch { row = null; }
      return !row || !this.membership.inSight(row.bundle_id, author);
    });
    /* DEC-49 REGION is-cause-evidenced */
    if (!ids.length || unseen.length)
      return refusal("CAUSE_NOT_EVIDENCED", ids.length
        ? "the cause names evidence you may not see, or that the record does not hold. A cause not yet shown stays in "
          + "the question where it is worked out. Nothing was written."
        : "the cause names no evidence. A cause not yet shown stays in the question where it is worked out, and the "
          + "determination says the cause is not established. Nothing was written.",
        { unresolved: unseen.filter(Boolean).slice(0, 20) });
    /* END DEC-49 REGION is-cause-evidenced */
    const shown = ids.filter((cid) => cid !== null);   // all of them: none is null, refused above
    return { ok: true, cause: { statement, evidence: [...new Set(shown)] } };
  }

  /* R35 (T45; Actions D16a): another group's determination is never adopted as this group's: an input naming one (a
     key ADOPTION_KEYS names, or a `supersedes` that is an imported reference) is refused, writing nothing. */
  /** @param {unknown} input @returns {Refusal | null} */
  #refuseAdoption(input) {
    const keys = ADOPTION_KEYS.filter((k) => isObj(input) && input[k] !== undefined && input[k] !== null);
    const imported = isObj(input) && typeof input.supersedes === "string" && /^imported:/.test(input.supersedes.trim());
    /* DEC-49 REGION is-own-determination */
    if (keys.length || imported)
      return refusal("DETERMINATION_NOT_ADOPTABLE", localize("conformance.index.another_teams_determination_is_never", "another team's determination is never adopted as this team's: a member of this team determines, against standards in this team's record. Nothing was written."),
        { keys: imported ? [...keys, "supersedes"] : keys });
    /* END DEC-49 REGION is-own-determination */
    return null;
  }

  /* R22: no recommendation or policy, anywhere in the input: a recommendation is a proposed action, recorded by
     `actions`, never a policy position held here. */
  /** @param {unknown} input @returns {Refusal | null} */
  #refuseRecommendation(input) {
    const keys = [...recommendationKeys(input)];
    /* DEC-49 REGION is-recommendation-absent */
    if (keys.length)
      return refusal("RECOMMENDATION_IS_AN_ACTION", `the input carries ${keys.join(", ")}: a determination records what `
        + "was required, what was done and why, never what should be done. Propose an action instead. Nothing was "
        + "written.", { keys });
    /* END DEC-49 REGION is-recommendation-absent */
    return null;
  }

  /* R12, R21 (inquiry R48): a contradiction inquiry the viewer may see, and the candidate it took up. Absent, unseen
     and a plain inquiry are one answer. */
  /** @param {unknown} id @param {unknown} viewer @returns {ContradictionTaken | Refusal} */
  #contradictionInquiry(id, viewer) {
    const iid = str(id);
    /** @type {BundleInfo | null} */
    let info = null;
    /** @type {ContradictionLink | null} */
    let link = null;
    try { info = iid ? this.record.bundleInfo(iid) : null; } catch { info = null; }
    const seen = !!info && normalizeType(info.type) === "inquiry" && this.membership.inSight(iid, viewer);
    if (seen) { try { link = this.inquiry.contradictionLink(iid); } catch { link = null; } }
    /* DEC-49 REGION is-contradiction-inquiry-seen */
    const candidate = isObj(link) ? str(link.candidate) : null;
    if (!seen || !iid || !isObj(link) || !candidate)
      return refusal("NO_SUCH_CONTRADICTION_INQUIRY", "no question you may see answers to that id as one taken up from "
        + "a contradiction. One you may not see answers exactly as one that does not exist. Nothing was written.",
        { contradiction: iid });
    /* END DEC-49 REGION is-contradiction-inquiry-seen */
    return { ok: true, inquiry: iid, candidate, resolution: isObj(link.resolution) ? link.resolution : null };
  }

  /* ===================================================================== *
   * THE PARTS OF A DETERMINATION (R1–R4, R6, R7)
   * ===================================================================== */

  /* R25, R26, then R1's ACT_INCOMPLETE: the act `{event, actor: {role, body, entity_id?}, evidence}`. `event` (or a
     pre-T33 `id`) may be an `ACT-` id, resolved through `events.eventForAct`: aliased, it is its event; not, it is
     `ACT_NOT_AN_EVENT` when this project recorded it and an absent event otherwise. With `supersedes` and no act, the act
     is the predecessor's (R7); a pre-T33 act named by its `ACT-` id alone takes the actor and evidence it was recorded
     with. The event is read as `viewer` reads it (`NO_SUCH_EVENT`, absent and unseen alike, events' one answer). An
     `entity_id` given is an `office` entity or `ACTOR_NOT_AN_OFFICE`; absent, it is the office entity seeded for that
     role and body (`officeEntityOf`), or null, stated so on the read. */
  /* Answers `{ok: true, act: Act}` or a refusal (events' `noSuchEvent` among them, relayed as events states it). */
  /** @param {unknown} act @param {string | null} project @param {unknown} supersedes @param {unknown} viewer */
  #actOf(act, project, supersedes, viewer) {
    /** @type {Obj | null} */
    let a = isObj(act) ? act : null;
    if (!a && str(supersedes)) {
      const prev = /** @type {DeterminationRow | null} this module's own row */ (this.#one(`SELECT * FROM determinations WHERE determination_id=? AND project_id=?`, str(supersedes), project));
      if (prev) a = { event: prev.act_event ?? prev.act_id, evidence: safeJson(prev.act_evidence, []),
                      actor: { role: prev.act_role, body: prev.act_body, ...(prev.act_entity ? { entity_id: prev.act_entity } : {}) } };
    }
    const given = a || {};
    /** @param {string} part @param {string} detail @param {Obj} [extra] */
    const incomplete = (part, detail, extra = {}) => {
      /* DEC-49 REGION is-act-complete */
      const missing = { part, ...extra };
      return refusal("ACT_INCOMPLETE", `${detail} The act names its event, the office that did it and the content that `
        + "shows it. Nothing was written.", missing);
      /* END DEC-49 REGION is-act-complete */
    };
    const e = this.#actEvent(given, project, viewer);
    if (!("event" in e)) return e;   // a refusal: only the read carries its event
    a = e.act;
    const ev = e.event;
    const actor = isObj(a.actor) ? a.actor : {};
    /** @type {string | null} */
    let entity = null;
    if (actor.entity_id !== undefined && actor.entity_id !== null) {
      entity = str(actor.entity_id);
      /* DEC-49 REGION is-actor-office */
      if (!this.#isOffice(entity))
        return refusal("ACTOR_NOT_AN_OFFICE", `${String(actor.entity_id).slice(0, 60)} is not an office entity: the actor `
          + "is the office, and the people who took part are the event's participants. Nothing was written.",
          { entity_id: entity });
      /* END DEC-49 REGION is-actor-office */
    }
    const role = text(actor.role), body = text(actor.body);
    if (!role || !body)
      return incomplete("actor", "the act names the office that did it by its official role and body, never by a person.");
    /** @type {(string | null)[]} */
    const ev0 = Array.isArray(a.evidence) ? a.evidence.map(str) : [];
    if (!ev0.length || ev0.some((x) => !x)) return incomplete("evidence", "the act names the content that shows it.");
    const held = ev0.filter((x) => x !== null);   // all of them: none is null, refused above
    const unheld = [...new Set(held)].filter((cid) => { try { return !this.content.contentRow(cid); } catch { return true; } });
    if (unheld.length)
      return incomplete("evidence", "the act names content the record does not hold.", { unresolved: unheld.slice(0, 20) });
    if (!entity && this.officeEntityOf) {
      /** @type {string | null} */
      let found = null;
      try { found = str(this.officeEntityOf({ role, body })); } catch { found = null; }
      if (found && this.#isOffice(found)) entity = found;
    }
    /** @type {{ok: true, act: Act}} */
    const made = { ok: true, act: { event: ev.event_id, kind: ev.kind ?? null, when: ev.when ?? null, why: ev.why ?? null,
                                    actor: { role, body, entity_id: entity }, evidence: [...new Set(held)] } };
    return made;
  }

  /* R25, R26 (and R28's comparison): the act's event. `event` (or a pre-T33 `id`) may be an `ACT-` id, resolved through
     `events.eventForAct`: aliased, it is its event; not, it is `ACT_NOT_AN_EVENT` when this project recorded it and an
     absent event otherwise. A pre-T33 act named by its `ACT-` id alone takes the actor and evidence it was recorded
     with. The event is read as `viewer` reads it (`NO_SUCH_EVENT`, absent and unseen alike, events' one answer).
     Answers `{ok, act, event}` or the refusal. */
  /** @param {Obj} a @param {string | null} project @param {unknown} viewer */
  #actEvent(a, project, viewer) {
    const named = str(a.event) ?? str(a.id);
    /* DEC-49 REGION is-act-event-named */
    if (!named)
      return refusal("ACT_NO_EVENT", localize("conformance.index.the_act_names_no_event", "the act names no event: a government act is the event that records what was done. Nothing was written."), { part: "event" });
    /* END DEC-49 REGION is-act-event-named */
    let eventId = named;
    if (ACT_RE.test(named)) {
      let f = null;
      try { f = this.events.eventForAct(named); } catch { f = null; }
      const recorded = /** @type {DeterminationRow | null} this module's own row */ (this.#one(`SELECT * FROM determinations WHERE act_id=? AND project_id=? ORDER BY determination_id DESC
                                  LIMIT 1`, named, project));
      if (!f || !f.found || !("event_id" in f) || !f.event_id || !str(f.event_id)) {
        if (!recorded) return noSuchEvent(named, { act: named });
        /* DEC-49 REGION is-act-aliased */
        return refusal("ACT_NOT_AN_EVENT", `${named} was recorded before acts were events, and no event is linked to it `
          + "yet. A member links it to its event first. Nothing was written.", { act: named });
        /* END DEC-49 REGION is-act-aliased */
      }
      eventId = f.event_id;
      if (recorded && a.actor === undefined && a.evidence === undefined)
        a = { ...a, evidence: safeJson(recorded.act_evidence, []),
              actor: { role: recorded.act_role, body: recorded.act_body,
                       ...(recorded.act_entity ? { entity_id: recorded.act_entity } : {}) } };
    }
    let read = null;
    try { read = this.events.readEvent({ eventId, viewer }); } catch { read = null; }
    if (!read || read.ok === false || !("found" in read) || !read.found || !("event" in read) || !isObj(read.event))
      return noSuchEvent(named);
    return { ok: true, act: a, event: read.event };
  }

  /* R28: the act a comparison compares, `{event, actor: {role?, body?, entity_id?}, evidence?}`: R25's event, then the
     actor, which may be an office or an organisation of any sector (`ACTOR_KINDS`), never a person. An actor names its
     entity, or its role and body (`ACT_INCOMPLETE` otherwise); a role and body with no entity take the office entity
     seeded for them, as a determination's do. Evidence is optional on a comparison and kept as given. */
  /** @param {unknown} act @param {string | null} project @param {unknown} viewer */
  #comparedAct(act, project, viewer) {
    const e = this.#actEvent(isObj(act) ? act : {}, project, viewer);
    if (!("event" in e)) return e;   // a refusal: only the read carries its event
    const actor = isObj(e.act.actor) ? e.act.actor : {};
    const role = text(actor.role), body = text(actor.body);
    /** @type {string | null} */
    let entity = null;
    /** @type {string | null} */
    let kind = null;
    if (actor.entity_id !== undefined && actor.entity_id !== null) {
      entity = str(actor.entity_id);
      kind = this.#entityKind(entity);
      /* DEC-49 REGION is-actor-not-a-person */
      if (kind === "person")
        return refusal("ACTOR_IS_A_PERSON", `${String(actor.entity_id).slice(0, 60)} is a person: an act is compared as the `
          + "act of an office or an organisation, and the people who took part are the event's participants. Nothing was "
          + "written.", { entity_id: entity });
      /* END DEC-49 REGION is-actor-not-a-person */
      /* DEC-49 REGION is-actor-office-or-organisation */
      if (!has(ACTOR_KINDS, kind))
        return refusal("ACTOR_NOT_AN_OFFICE_OR_ORGANISATION", `${String(actor.entity_id).slice(0, 60)} is not an office or `
          + "an organisation the record holds. Name the office or organisation whose act this is. Nothing was written.",
          { entity_id: entity });
      /* END DEC-49 REGION is-actor-office-or-organisation */
    } else if (!role || !body) {
      /* DEC-49 REGION is-act-complete */
      return refusal("ACT_INCOMPLETE", "the act names the office or organisation that did it, by its entity or by its "
        + "role and body, never by a person. Nothing was written.", { part: "actor" });
      /* END DEC-49 REGION is-act-complete */
    } else if (this.officeEntityOf) {
      /** @type {string | null} */
      let found = null;
      try { found = str(this.officeEntityOf({ role, body })); } catch { found = null; }
      if (found && this.#isOffice(found)) { entity = found; kind = "office"; }
    }
    const ev = e.event;
    const evidence = Array.isArray(e.act.evidence) ? strs(e.act.evidence) : [];
    /** @type {{ok: true, act: ComparedAct}} */
    const made = { ok: true, act: { event: ev.event_id, kind: ev.kind ?? null, when: ev.when ?? null, why: ev.why ?? null,
                                    actor: { role, body, entity_id: entity, entity_kind: kind }, evidence: [...new Set(evidence)] } };
    return made;
  }

  /* R25, R28: the kind of the entity `id` names, or null when the record holds none. */
  /** @param {string | null} id */
  #entityKind(id) {
    if (!id) return null;
    /** @type {ReadEntityAnswer | null} */
    let r = null;
    try { r = this.entities.readEntity({ entityId: id, viewer: "class:daemon" }); } catch { r = null; }
    return r && r.ok !== false && r.found !== false && isObj(r.entity) ? r.entity.kind ?? null : null;
  }

  /* R25: whether `id` names an `office` entity (an absent one is not). */
  /** @param {string | null} id @returns {boolean} */
  #isOffice(id) { return this.#entityKind(id) === "office"; }

  /* The act as recorded (R9, R25, R26); with `seen` (R24), an evidence content id the viewer may not see leaves the list.
     From T33 it is `{id, event, actor: {role, body, entity_id, entity_why?}, evidence, when}`, `when` the event's as the
     author read it. A pre-T33 act keeps its description, date and period; aliased, `event` is its event, otherwise null
     with `act_unaliased: true` and the sentence saying so. */
  /** @param {DeterminationRow} r @param {Sight | null} [seen] @param {Map<string, string | null> | null} [acts] */
  #actView(r, seen = null, acts = null) {
    const all = safeJson(r.act_evidence, []);
    const evidence = seen ? seen.contents(all) : all;
    const actor = { role: r.act_role, body: r.act_body, entity_id: r.act_entity ?? null,
                    ...(r.act_entity ? {} : { entity_why: r.act_event ? NO_OFFICE_ENTITY : ACTOR_BEFORE_ENTITIES }) };
    if (r.act_event) return { id: r.act_id, event: r.act_event, actor, evidence, when: safeJson(r.act_when, null) };
    const event = this.#aliasOf(r.act_id, acts);
    return { id: r.act_id, event, actor, evidence, when: null, description: r.act_description, at: r.act_at ?? null,
             period: r.act_at ? null : { from: r.act_from, to: r.act_to },
             ...(event ? {} : { act_unaliased: true, act_says: UNALIASED_SAYS }) };
  }

  /* R25 (R24): the act's event as `viewer` reads it, with its participants in ACT_ROLES labelled as who took part; null
     when the viewer sees none of it (`seen` notes the withholding), or when the act names no event (R26). A participant
     events withholds from the viewer is left out whole, noted by comparing with the machine's read (only the flag says
     so). */
  /** @param {string | null} eventId @param {unknown} viewer @param {Sight} seen */
  #eventRead(eventId, viewer, seen) {
    if (!eventId) return null;
    let r = null;
    try { r = this.events.readEvent({ eventId, viewer }); } catch { r = null; }
    if (!r || r.ok === false || !("found" in r) || !r.found || !("event" in r) || !isObj(r.event)) { seen.withheld = true; return null; }
    const e = r.event;
    /** @template {{entity_id?: unknown, role?: unknown, attestation_id?: unknown, grades?: unknown, superseded?: unknown}} P
     *  @param {{readonly participants?: P[] | null}} x @returns {P[]} */
    const took = (x) => (Array.isArray(x.participants) ? x.participants : [])
      .filter((p) => isObj(p) && has(ACT_ROLES, p.role) && !p.superseded);
    const parts = took(e).map((p) => ({ entity_id: p.entity_id, role: p.role,
      attestation: (e.attestations || []).find((x) => x.attestation_id === p.attestation_id) || null,
      grades: p.grades ?? null }));
    let all = null;
    try { all = this.events.readEvent({ eventId, viewer: "class:daemon" }); } catch { all = null; }
    if (all && "found" in all && all.found && "event" in all && isObj(all.event) && took(all.event).length > parts.length)
      seen.withheld = true;
    return { id: e.event_id, kind: e.kind, status: e.status ?? null, when: e.when ?? null, ...(e.why ? { why: e.why } : {}),
             attestations: Array.isArray(e.attestations) ? e.attestations : [], participants: parts,
             participants_say: PARTICIPANTS_SAY };
  }

  /* R24 (K903 (4), DEC-36): one read's sight. Each filter keeps what `viewer` may see and leaves the rest out whole (no
     id, no placeholder, no count), noting that something was withheld; the read then states `out_of_view: true`, and
     nothing more. An id or content id the record does not hold (a proposal's free words) is authored, and stands. */
  /** @param {unknown} viewer @param {Map<string, boolean> | null} [memo] @returns {Sight} */
  #sight(viewer, memo = null) {
    const self = this;
    /* R11: with `memo`, a page's, each id's sight is asked once for the page; each item still notes its own withholding */
    /** @param {string} key @param {() => boolean} ask @returns {boolean | undefined} undefined never: asked and set first */
    const once = (key, ask) => {
      if (!memo) return ask();
      if (!memo.has(key)) memo.set(key, ask());
      return memo.get(key);
    };
    return {
      withheld: false,
      sees(id) {
        const v = once(`b:${id}`, () => {
          if (self.membership.inSight(id, viewer)) return true;
          /** @type {BundleInfo | null} */
          let info = null;
          try { info = self.record.bundleInfo(id); } catch { info = null; }
          return !info;
        });
        if (!v) this.withheld = true;
        return v;
      },
      seesContent(cid) {
        const v = once(`c:${cid}`, () => {
          /** @type {ContentRowAnswer | null} */
          let row = null;
          try { row = self.content.contentRow(cid); } catch { row = null; }
          return !row || self.membership.inSight(row.bundle_id, viewer);
        });
        if (!v) this.withheld = true;
        return v;
      },
      contents(list) {
        /** @type {readonly unknown[]} */
        const all = Array.isArray(list) ? list : [];
        return all.filter((cid) => this.seesContent(cid));
      },
      mark(answer) { return this.withheld ? { ...answer, out_of_view: true } : answer; },
    };
  }

  /* R3: the days a standard is read at: the act event's `when` on its local day, or each end of a band in its zone (the
     end exclusive). An end the `when` does not state (an upper bound's start; a `when` placed nowhere or undetermined)
     is `{date: null, why}`, read as undetermined. */
  /** @param {{when: unknown, why?: unknown}} act the act, its event's `when` and why @returns {ActDate[]} */
  static datesOf(act) {
    const w = act.when;
    /** @param {string} why @returns {ActDate[]} */
    const nowhere = (why) => [{ date: null, why }];
    if (w === null || w === undefined)
      return nowhere(word("conformance.act_event_placed", { why: String(act.why ? ` (${reasonText(act.why)})` : ": no attestation of it is dated") }));
    if (!isObj(w)) return nowhere(word("conformance.act_event_date", { why: String(act.why ? ` (${reasonText(act.why)})` : "") }));
    /** @param {unknown} instant @param {boolean} [back] @returns {string | null} */
    const day = (instant, back = false) => {
      if (typeof instant !== "string" || !w.zone) return null;
      const t = Date.parse(instant);
      if (Number.isNaN(t)) return null;
      const at = new Date(back ? t - 1000 : t).toISOString().replace(/\.\d{3}Z$/, "Z");
      try { const d = localDay(at, unstated(w.zone)); return typeof d === "string" ? d : null; } catch { return null; }
    };
    if (has(["day", "minute", "second"], w.precision) && typeof w.value === "string" && isDate(w.value.slice(0, 10)))
      return [{ date: w.value.slice(0, 10), why: null }];
    if (w.precision === "upper_bound") {
      const end = typeof w.value === "string" && isDate(w.value.slice(0, 10)) ? w.value.slice(0, 10) : day(w.end, true);
      return [{ date: null, why: word("conformance.why.act_event_held") },
              end ? { date: end, why: null } : { date: null, why: word("conformance.why.act_event_latest") }];
    }
    const from = day(w.start), to = day(w.end, true);
    return [from ? { date: from, why: null } : { date: null, why: word("conformance.why.start_act_event") },
            to ? { date: to, why: null } : { date: null, why: word("conformance.why.end_act_event") }];
  }

  /* R2 (T45: three kinds), R31, R32: each finding, pinned. An item is an id or `{finding, version?, case?, edition?}`
     (an accepted finding: `{ref | finding, edition}`). Asked in this order, the first kind that holds is pinned:
     PUBLISHED, a ratified edition of `project` (publication R37), of the editions left the latest edition of the last
     case; CHECKED AND HELD (R31), a check of `project` reading `held` that pins the version (case-check R3, read again
     through its R2), the latest; ACCEPTED (R32), an imported finding reference (`imported:<import>/<finding>`,
     inquiry-grammar R11) at the edition named, with an acceptance in force there (accepted-work R2), its refusals
     minted by accepted-work (its R3), never copied. None of the three is FINDING_NOT_PUBLISHED. */
  /** @param {unknown} findings @param {string | null} project @param {unknown} viewer
   *  @returns {{ok: true, pins: Pin[]} | Refusal} */
  #pinFindings(findings, project, viewer) {
    /** @type {unknown[]} */
    const list = Array.isArray(findings) ? findings : [];
    /* DEC-49 REGION is-finding-named */
    if (!list.length)
      return refusal("NO_FINDINGS", localize("conformance.index.a_determination_rests_on_at", "a determination rests on at least one finding: published, checked and held, or accepted from another team (R14). Nothing was written."));
    /* END DEC-49 REGION is-finding-named */
    /** @type {Pin[]} */
    const pins = [];
    /** @type {Set<string | null>} */
    const seen = new Set();
    for (const item of list) {
      /** @type {FindingNamed} */
      const f = isObj(item) ? { finding: str(item.finding ?? item.ref ?? item.id), version: str(item.version),
                                 case: str(item.case), edition: item.edition == null ? null : Number(item.edition) }
                            : { finding: str(item), version: null, case: null, edition: null };
      /** @type {Pin | null} */
      let pin = null;
      if (f.finding && isImportedRef(f.finding)) {
        const a = this.#acceptedPin(f, viewer);
        if (a && a.ok === false) return a;
        pin = a;
      } else if (f.finding) {
        pin = this.#publishedPin(f, project) || this.#heldPin(f, project);
      }
      /* DEC-49 REGION is-finding-published */
      if (!pin)
        return refusal("FINDING_NOT_PUBLISHED", `${String(f.finding ?? "a finding named").slice(0, 80)} is none of the `
          + "three kinds a determination rests on: a finding this project published in a ratified case edition, one "
          + "checked for publication and held unsigned by this project, or another team's finding accepted at the "
          + "edition named. A finding published only by another project is not one. Nothing was written.",
          { finding: f.finding, kinds: [...FINDING_KINDS] });
      /* END DEC-49 REGION is-finding-published */
      if (seen.has(f.finding)) continue;
      seen.add(f.finding);
      pins.push(pin);
    }
    return { ok: true, pins };
  }

  /* R2: the published pin, or null. */
  /** @param {FindingNamed} f @param {string | null} project @returns {Pin | null} */
  #publishedPin(f, project) {
    let r = null;
    try { r = this.publication.publishedEditionsOf({ finding: f.finding, version: f.version, project }); } catch { r = null; }
    const items = (r && r.ok !== false && Array.isArray(r.items) ? r.items : [])
      .filter((i) => i.project === project && (!f.case || i.case === f.case) && (f.edition == null || i.edition === f.edition));
    let pick = null;
    for (const i of items) if (!pick || i.case > pick.case || (i.case === pick.case && i.edition > pick.edition)) pick = i;
    if (!pick) return null;
    return { basis: "published", finding: f.finding, case: pick.case, edition: pick.edition,
             version_sha: pick.version_sha ?? null, role: pick.role ?? null, frozen: pick.strength ?? null };
  }

  /* R31: the checked-and-held pin, or null: case-check R3's items of `project` (the version and any case or edition
     named kept), each read again through its R2, which must answer `held`; the latest check. */
  /** @param {FindingNamed} f @param {string | null} project @returns {Pin | null} */
  #heldPin(f, project) {
    let r = null;
    try { r = this.caseCheck.heldFindingVersions({ finding: f.finding, version: f.version, project }); } catch { r = null; }
    const items = (r && r.ok !== false && Array.isArray(r.items) ? r.items : [])
      .filter((i) => i.project === project && (!f.case || i.case === f.case) && (f.edition == null || i.edition === f.edition))
      .filter((i) => {
        let st = null;
        try { st = this.caseCheck.caseCheckOf({ check: i.check }); } catch { st = null; }
        return isObj(st) && "state" in st && st.state === "held";
      });
    if (!items.length) return null;
    const pick = items.reduce((best, i) => (instantOrder(i.checked_at, best.checked_at) > 0 ? i : best));
    return { basis: "checked_held", finding: f.finding, case: pick.case, edition: pick.edition,
             version_sha: pick.version_sha ?? null, role: pick.role ?? null, frozen: null, check: pick.check,
             checked_at: pick.checked_at };
  }

  /* R32: the accepted pin, or accepted-work's refusal (its R3: absent or unreadable is C-21.5, an acceptance not in
     force at the edition C-21.4). The pair is the source edition's as accepted-work answers it, never raised. */
  /** @param {FindingNamed} f @param {unknown} viewer @returns {Pin | Refusal | null} */
  #acceptedPin(f, viewer) {
    const edition = f.edition;
    /** @type {readonly (LegFinding | {code: "ACCEPTED_WORK_UNREADABLE", check: null, translation: null, detail: string})[] | null} */
    let found = [];
    try { found = this.acceptedWork.acceptedLegRefusals({ legs: [{ target: f.finding, target_edition: edition, ord: 0 }],
                                                            viewer }); } catch { found = null; }
    if (!Array.isArray(found)) found = [{ code: "ACCEPTED_WORK_UNREADABLE", check: null, translation: null,
                                          detail: word("reevaluation.why.accepted_work_read") }];
    for (const x of found) {   // the first refusal, accepted-work's own (its R3)
      return { ok: false, reason: x.code, code: x.code, check: x.check, translation: x.translation,
               detail: `${x.detail}. Nothing was written.`, finding: f.finding, edition: edition ?? null };
    }
    /** @type {AcceptedFinding | AcceptedWorkAbsent | AcceptedWorkUnreadable | null} */
    let a = null;
    try { a = this.acceptedWork.acceptedFinding({ ref: f.finding, edition, viewer }); } catch { a = null; }
    if (!isObj(a) || !("acceptance" in a) || !isObj(a.acceptance)) return null;
    return { basis: "accepted", finding: f.finding, case: str(a.case) ?? "", edition, version_sha: null, role: null,
             frozen: isObj(a.pair) ? a.pair : null, source_group: str(a.group), accepted_by: str(a.acceptance.by),
             accepted_at: str(a.acceptance.at) };
  }

  /* R1, R3, R4: the standards, each read through `standards.inForce` at the act's dates; the outcome is checked later,
     in R1's order (OUTCOME_UNKNOWN after ROWS_INCOMPLETE). */
  /** @param {unknown} standards @param {Act} act @param {unknown} viewer */
  #readStandards(standards, act, viewer) {
    /** @type {unknown[]} */
    const list = Array.isArray(standards) ? standards : [];
    /* DEC-49 REGION is-standard-named */
    if (!list.length)
      return refusal("NO_STANDARDS", localize("conformance.index.a_determination_measures_the_act", "a determination measures the act against at least one standard the record holds (R14). Nothing was written."));
    /* END DEC-49 REGION is-standard-named */
    /** @type {StandardRead[]} */
    const out = [];
    /** @type {Map<string, StandardRead>} */
    const byId = new Map();
    for (const item of list) {
      const id = isObj(item) ? str(item.standard ?? item.id) : str(item);
      const outcome = isObj(item) ? item.outcome : undefined;
      let read = null;
      try { read = id ? this.standards.standardRead({ id, viewer }) : null; } catch { read = null; }
      /* R1 (standards R17): one answer, standards' own, whatever the read said. */
      if (!id || !read || read.ok === false) return noSuchStandard(id);
      const answers = Conformance.datesOf(act).map((d) => (d.date ? this.#inForce(id, d.date, viewer)
                                                                  : { date: null, answer: "undetermined", why: d.why }));
      const not = answers.find((x) => x.answer === "not_in_force");
      /* DEC-49 REGION is-standard-in-force */
      if (not)
        return refusal("STANDARD_NOT_IN_FORCE", localize("conformance.index.id_was_not_in_force", "{id} was not in force on {date}{v1}. Nothing was written.", { id: String(id), date: String(not.date), v1: String(not.why ? ` (${not.why})` : "") }), { standard: id, date: not.date });
      /* END DEC-49 REGION is-standard-in-force */
      const und = answers.find((x) => x.answer !== "in_force");
      const known = byId.get(id);
      if (known) { known.outcomes.push(outcome); continue; }
      /** @type {StandardRead} */
      const s = { standard: id, outcome, outcomes: [outcome], in_force: und ? "undetermined" : "in_force",
                  in_force_why: und ? (und.date ? `on ${und.date}: ${und.why ?? "the record does not decide it"}` : und.why) : null };
      byId.set(id, s);
      out.push(s);
    }
    return { ok: true, standards: out };
  }

  /* R27 (K1723): whether each standard binds the act's body, read through `standards.bindsAt` at each of R3's dates, as
     the viewer reads it; never taken from a caller. The body is the actor's `body` as given (an entity id or the issuer's
     name, as `bindsAt` matches an issuer), or for an organisation named only by its entity, that entity. Every date
     `binds`: `true`; every date `benchmark`: `false`; anything else (a date or an answer undetermined, a read refused,
     the two ends disagreeing) `"undetermined"` with why. Answers a Map from standard id to `{body, binds, why, rests_on,
     label}`. */
  /** @param {(string | null)[]} ids @param {{actor: {body: string | null, entity_id: string | null}, when: unknown, why?: unknown}} act
   *  @param {unknown} viewer @returns {Map<string | null, Binding>} */
  #bindings(ids, act, viewer) {
    const body = act.actor.body ?? act.actor.entity_id ?? null;
    /** @type {unknown} */
    let bodyLabel = body;
    if (body) {
      /** @type {ReadEntityAnswer | null} */
      let e = null;
      try { e = this.entities.readEntity({ entityId: body, viewer: "class:daemon" }); } catch { e = null; }
      if (e && e.ok !== false && e.found !== false && isObj(e.entity) && str(e.entity.label)) bodyLabel = e.entity.label;
    }
    const dates = Conformance.datesOf(act);
    /** @type {Map<string | null, Binding>} */
    const out = new Map();
    for (const id of ids) {
      if (out.has(id)) continue;
      /** @type {{state: string, why: unknown, rests_on: unknown[], date?: string}[]} */
      const answers = dates.map((d) => {
        if (!d.date) return { state: "undetermined", why: d.why, rests_on: [] };
        if (!body) return { state: "undetermined", why: word("conformance.why.act_names_body"), rests_on: [] };
        /** @type {BindsAnswer | null} */
        let r = null;
        try { r = this.standards.bindsAt({ standard: id, body, date: d.date, viewer }); } catch { r = null; }
        if (!isObj(r) || r.ok === false || !has(["binds", "benchmark", "undetermined"], r.state))
          return { state: "undetermined", rests_on: [],
                   why: word("conformance.why.whether_binds_body", { id: String(id), row: String(isObj(r) && "detail" in r && r.detail ? ` (${oneLine(r.detail)})` : "") }) };
        return { state: r.state, why: r.why ?? null, rests_on: Array.isArray(r.rests_on) ? r.rests_on : [], date: d.date };
      });
      /** @param {string} state @returns {boolean} */
      const all = (state) => answers.every((x) => x.state === state);
      const binds = all("binds") ? true : all("benchmark") ? false : "undetermined";
      const open = answers.find((x) => x.state === "undetermined");
      /** @type {unknown} */
      const why = binds === "undetermined"
        ? (open ? open.why : word("conformance.binds_body_end"))
        : answers.map((x) => x.why).filter(Boolean).join("; ") || null;
      let std = null;
      try { std = this.standards.standardRead({ id, viewer }); } catch { std = null; }
      out.set(id, { body, body_label: bodyLabel, cite: std && std.ok !== false && str(std.cite) ? std.cite : null, binds, why,
                    rests_on: answers.flatMap((x) => x.rests_on).slice(0, 20),
                    label: bindingLabel(binds, bodyLabel ?? "the body") });
    }
    return out;
  }

  /* R27: no row text or question of a standard that does not bind the body calls the act a violation or nonconforming.
     `items` are `{standard, texts}`; the standards are those whose `binds` is `false`. */
  /** @param {{standard: string | null, texts: readonly unknown[]}[]} items @param {Map<string | null, Binding>} bindings
   *  @returns {Refusal | null} */
  #benchmarkWords(items, bindings) {
    for (const { standard, texts } of items) {
      const b = standard ? bindings.get(standard) : null;
      if (!b || b.binds !== false) continue;
      for (const t of texts) {
        const m = typeof t === "string" ? NONCONFORMING_RE.exec(t) : null;
        /* DEC-49 REGION is-benchmark-worded */
        if (m)
          return refusal("BENCHMARK_CALLED_NONCONFORMING", `${standard} does not bind ${b.body}, so the comparison does not `
            + `call the act "${m[1]}": say how it compares (below, slower than, or above). Nothing was written.`,
            { standard, body: b.body, word: m[1] });
        /* END DEC-49 REGION is-benchmark-worded */
      }
    }
    return null;
  }

  /* R29: the measures `rows` state as what was done, each read through `calculations.read` as `viewer` reads it, in row
     order: an entry per row, null for a row whose `did` is words, else `{ok, measure}` or its refusal. A read; writes
     nothing. */
  /** @param {unknown} rows @param {unknown} viewer @returns {Promise<(MeasureAnswer | null)[]>} */
  async #measures(rows, viewer) {
    /** @type {unknown[]} */
    const list = Array.isArray(rows) ? rows.slice(0, LIMITS.rows) : [];
    /** @type {(MeasureAnswer | null)[]} */
    const out = [];
    for (const r of list) out.push(isObj(r) && isObj(r.did) ? await this.#measureOf(r.did, viewer) : null);
    return out;
  }

  /* R29: one measure `{calc, result_key}`: the calculation's result (its `output`), its denominator (an application
     recipe's, or a ratio's or share's own), its population (an application recipe's frozen uses, or the frozen record
     sets it counts) and its derivation (the recipe and method version), each from the calculation and never composed
     here. A calculation absent or unseen answers as calculations answers it, alike; one with no denominator or no
     population is `MEASURE_NO_DENOMINATOR`. A result key that differs from the calculation's is stated, not refused. */
  /* `viewer` is left unstated: calculations' `read` takes only its own `Given`, and a viewer is any value a caller sent. */
  /** @param {Obj} did @returns {Promise<MeasureAnswer>} */
  async #measureOf(did, viewer) {
    const calc = str(did.calc);
    /** @type {ReadAnswer | null} */
    let r = null;
    try { r = calc ? await this.calculations.read({ calcId: calc, viewer }) : null; } catch { r = null; }
    if (!isObj(r) || r.ok === false || !r.found)
      return { ok: false, reason: "NO_SUCH_CALCULATION", code: "NO_SUCH_CALCULATION", calc,
               detail: "no calculation answers to that id here, or it is not one you may see. Nothing was written." };
    /** @type {Results | {application?: undefined, output?: undefined}} */
    const res = isObj(r.results) ? r.results : /** @type {{application?: undefined, output?: undefined}} */ ({});
    const app = isObj(res.application) ? res.application : null;
    const output = res.output ?? null;
    const denominator = app && app.denominator != null ? app.denominator
      : isObj(output) && output.denominator != null ? output.denominator : null;
    const inputs = isObj(r.calculation) && Array.isArray(r.calculation.inputs) ? r.calculation.inputs : [];
    const sets = inputs.filter((i) => isObj(i) && i.kind === "set");
    const population = app && Array.isArray(app.population) && app.population.length ? app.population
      : sets.length ? sets.map((i) => ({ input: i.name, set: (i.kind === "set" ? i.set : null) ?? null, sha: i.sha ?? null })) : null;
    /* DEC-49 REGION is-measure-denominated */
    if (denominator == null || !population)
      return refusal("MEASURE_NO_DENOMINATOR", `${calc} states ${denominator == null ? "no denominator" : "no population"}: `
        + "a measure of what the office does is shown with what it counted and out of how many. Nothing was written.",
        { calc, missing: denominator == null ? "denominator" : "population" });
    /* END DEC-49 REGION is-measure-denominated */
    const key = str(did.result_key);
    return { ok: true, measure: { calc, result_key: key, result_key_now: r.result_key ?? null,
      result_key_differs: !!key && key !== r.result_key, result: output, denominator, population,
      derivation: { recipe: r.calculation ? r.calculation.recipe ?? null : null, method_version: r.method_version ?? null,
                    says: app && str(app.derivation) ? app.derivation : word("conformance.says.recipe_stored_calculation") },
      computed_at: r.computed_at ?? null, says: MEASURE_SAYS } };
  }

  /* R3: standards R20's answer (`{state, why, standard, version}`) as a word and why. A refusal or an unreadable answer
     is undetermined, never in force. */
  /** @param {string} id @param {string} date @param {unknown} viewer
   *  @returns {{date: string | null, answer: unknown, why: unknown}} */
  #inForce(id, date, viewer) {
    /** @type {StandardsRefused | InForceAtAnswer | null} */
    let r = null;
    try { r = this.standards.inForceAt({ standard: id, date, viewer }); } catch { r = null; }
    const got = r;
    const ok = isObj(got) && got.ok !== false;
    const answer = ok && has(["in_force", "not_in_force", "undetermined"], got.state) ? got.state : "undetermined";
    return { date, answer, why: ok ? (got.why ?? null) : (isObj(got) && got.ok === false ? (got.detail ?? got.reason ?? null) : word("conformance.why.standards_answer")) };
  }

  /* R1: every standard has a row, and every row states what the standard requires, what was done and its reading. R29:
     what was done may be a measure, read beforehand (`measures`, in row order); its refusal is answered here. */
  /** @param {unknown} rows @param {StandardRead[]} standards @param {(MeasureAnswer | null)[] | null} [measures]
   *  @returns {{ok: true, rows: ComparisonRow[]} | Refusal} */
  #readRows(rows, standards, measures = null) {
    /** @type {unknown[]} */
    const list = Array.isArray(rows) ? rows : [];
    const named = new Set(standards.map((s) => s.standard));
    /** @type {ComparisonRow[]} */
    const out = [];
    /** @param {string} detail @param {Obj} [extra] */
    const incomplete = (detail, extra = {}) => {
      /* DEC-49 REGION is-comparison-complete */
      const where = { ...extra };
      return refusal("ROWS_INCOMPLETE", `${detail} Each standard named has a row stating what it requires, what was `
        + "done and its reading. Nothing was written.", where);
      /* END DEC-49 REGION is-comparison-complete */
    };
    for (const [i, r] of list.entries()) {
      const row = isObj(r) ? r : {};
      const standard = str(row.standard), requires = text(row.requires);
      let did = text(row.did);
      /** @type {Measure | null} */
      let measure = null;
      const reading = typeof row.reading === "string" && READINGS.includes(row.reading) ? row.reading : null;
      if (!standard || !named.has(standard))
        return incomplete(`row ${i} names no standard this determination names.`, { row: i });
      if (isObj(row.did)) {
        const m = measures ? measures[i] : null;
        if (m && m.ok === false) return { ...m, row: i };
        if (m && m.ok) { measure = m.measure; did = measureWords(m.measure.calc); }
      }
      if (!requires || !did || !reading)
        return incomplete(`row ${i} states ${[!requires && "what the standard requires", !did && "what was done",
          !reading && `a reading (${READINGS.join(", ")})`].filter(Boolean).join(", ")}: each is required.`, { row: i });
      const one = str(row.content);
      const content = Array.isArray(row.content) ? strs(row.content).slice(0, LIMITS.evidence)
        : one ? [one] : [];
      out.push({ standard, requires, did, reading, content, measure });
    }
    const bare = standards.find((s) => !out.some((r) => r.standard === s.standard));
    if (bare) return incomplete(`${bare.standard} has no row: each standard named is compared.`, { standard: bare.standard });
    return { ok: true, rows: out };
  }

  /* R6: the questions, each `{question, inquiry?}`: an inquiry the author may see, or a new one opened in the act. */
  /** @param {unknown} questions @param {unknown[]} outcomes @param {unknown} author
   *  @returns {{ok: true, questions: QuestionNamed[]} | Refusal} */
  #readQuestions(questions, outcomes, author) {
    /** @type {unknown[]} */
    const list = Array.isArray(questions) ? questions : [];
    /** @type {QuestionNamed[]} */
    const out = [];
    /** @param {string} detail @param {Obj} [extra] */
    const bad = (detail, extra = {}) => {
      /* DEC-49 REGION is-question-named */
      const which = { ...extra };
      return refusal("UNCLEAR_NO_QUESTION", `${detail} Each question is sent back to an inquiry the author may see, or `
        + "to a new one opened with this determination. Nothing was written.", which);
      /* END DEC-49 REGION is-question-named */
    };
    for (const [i, x] of list.entries()) {
      /** @type {Obj} */
      const item = isObj(x) ? x : { question: x };
      const question = text(item.question);
      if (!question) return bad(`question ${i} states no question.`, { question: i });
      const inquiry = str(item.inquiry);
      if (inquiry) {
        const info = this.record.bundleInfo(inquiry);
        if (!info || normalizeType(info.type) !== "inquiry" || !this.membership.inSight(inquiry, author))
          return bad(`question ${i} names no inquiry you may see.`, { question: i });
      }
      out.push({ question, inquiry });
    }
    if (outcomes.includes("unclear") && !out.length)
      return bad("an unclear outcome names at least one open question, each sent back to an inquiry.");
    return { ok: true, questions: out };
  }

  /* R7: `supersedes` names an earlier determination of the same act in the same project, not yet superseded, with a
     reason: an absent one is `CONFORMANCE_NO_REASON`, one over REASON_MAX characters or not text
     `CONFORMANCE_BAD_REASON` (N233, K264; R23: this module's own codes, never progressions' `NO_REASON`/`BAD_REASON`). */
  /** @param {unknown} supersedes @param {unknown} reason @param {Act} act @param {string | null} project @param {unknown} viewer
   *  @returns {Supersession | Refusal} */
  #supersession(supersedes, reason, act, project, viewer) {
    const id = str(supersedes);
    if (!id) return { ok: true, prev: null };
    const prev = /** @type {DeterminationRow | null} this module's own row */ (this.#one(`SELECT * FROM determinations WHERE determination_id=?`, id));
    if (!prev || prev.project_id !== project || this.membership.sight(prev.project_id, viewer) !== Membership.SIGHT_FULL)
      return noSuchDetermination(id, { supersedes: id });
    /* R7, R25: the same act is the same event, an `ACT-` alias resolved; a predecessor whose act no member has linked
       to an event is no act this one can be shown to be. */
    const prevEvent = this.#eventOfRow(prev);
    /* DEC-49 REGION is-same-act */
    if (act.event !== prevEvent)
      return refusal("SUPERSEDES_ANOTHER_ACT", localize("conformance.index.id_is_a_determination_of", "{id} is a determination of {act_id}, and this names {event}. Nothing was written.", { id: String(id), act_id: String(prev.act_id), event: String(act.event) }), { supersedes: id, act: act.event, predecessor_act: prevEvent ?? prev.act_id });
    /* END DEC-49 REGION is-same-act */
    const why = Conformance.#reason(reason);
    const bad = this.#reasonRefusal(why, "superseding a determination", { supersedes: id });
    if (bad) return bad;
    /* R7, R20: superseded at most once; the successor is in the same project, which the viewer sees in full. */
    const by = /** @type {{superseded_by: string} | null} this module's own row */ (this.#one(`SELECT superseded_by FROM determination_supersessions WHERE superseded=?`, id));
    if (by) return determinationSuperseded(id, by.superseded_by, { supersedes: id });
    return { ok: true, prev, reason: why };
  }

  /* R7, R11, R26: the event a determination's act is, an `ACT-` id resolved through its alias; null for one not aliased. */
  /** @param {ActColumns} r @param {Map<string, string | null> | null} [acts] @returns {string | null} */
  #eventOfRow(r, acts = null) {
    if (r.act_event) return r.act_event;
    if (!ACT_RE.test(String(r.act_id ?? ""))) return r.act_id ?? null;
    return this.#aliasOf(r.act_id, acts);
  }

  /* R26: the event an `ACT-` id is an alias of (`events.eventForAct`), or null when none is linked. With `acts`, a
     page's memo (R11), each distinct id is asked once. */
  /** @param {string} actId @param {Map<string, string | null> | null} [acts] @returns {string | null} */
  #aliasOf(actId, acts = null) {
    const known = acts ? acts.get(actId) : undefined;   // a held alias is a string or null, never undefined
    if (acts && acts.has(actId)) return known ?? null;
    let f = null;
    try { f = this.events.eventForAct(actId); } catch { f = null; }
    const event = f && f.found && "event_id" in f && f.event_id && str(f.event_id) ? f.event_id : null;
    if (acts) acts.set(actId, event);
    return event;
  }

  /* ===================================================================== *
   * R1–R8, R13, R14, R16, R17: determine
   * ===================================================================== */

  /** R1–R8: a member's determination that `act` is compliant, noncompliant or unclear against each named standard,
   *  resting on findings `project` has published. Refusals in R1's order, then R12's proposal and R7's supersession. The
   *  determination and every inquiry it opens land together or not at all (R6). */
  /* Its answer is left unstated (the conversion's ARCH rule): it relays events' `noSuchEvent`, whose answer events does not
     yet state. It answers the determination as `determinationRead` reads it with `wrote: true`, or a refusal; a Promise of
     that when a row states a measure (R29). */
  /** @param {DeterminationInput} [input] */
  determine(input = {}) {
    /** @type {unknown[]} */
    const rows = isObj(input) && Array.isArray(input.rows) ? input.rows : [];
    if (!rows.some((r) => isObj(r) && isObj(r.did))) return this.#determine(input, null);
    /* R30: every refusal that needs no measure is asked first, and answered at once, so a refused act reads no
       calculation. R29: then the measures are read (calculations' read is asynchronous), and the act runs as every
       other does, asking R1's refusals again in their order (the record may have moved while the measures were read). */
    const head = this.#determineHead(input);
    if (head) return head;
    const viewer = input.viewer != null ? input.viewer : input.author ?? null;
    return unstated(this.#measures(rows, viewer).then((m) => this.#determine(input, m)));
  }

  /* R1's refusals that need no measure, in R1's order (R30): a machine or empty author, the project unseen, the author
     not joined, then R18's size cap (the cause's evidence with it). Answers the first refusal, or null. */
  /** @param {DeterminationInput} input @returns {Refusal | null} */
  #determineHead(input) {
    /** @type {DeterminationInput} */
    const given = isObj(input) ? input : {};
    const { project = null, act = null, findings = null, standards = null, rows = null, questions = null, cause = null,
            author = null } = given;
    const viewer = input && input.viewer != null ? input.viewer : author;
    const byMachine = this.#refuseMachine(author);
    if (byMachine) return byMachine;
    const pid = str(project);
    const unseen = this.#projectRefusal(pid, viewer);
    if (unseen) return unseen;
    const notJoined = this.#participantRefusal(pid, author);
    if (notJoined) return notJoined;
    return this.#sizeRefusal({ findings, standards, rows, questions, evidence: isObj(act) ? act.evidence : null })
      || this.#sizeRefusal({ evidence: isObj(cause) && Array.isArray(cause.evidence) ? cause.evidence : null }, "cause");
  }

  /** @param {DeterminationInput} input @param {(MeasureAnswer | null)[] | null} measures */
  #determine(input, measures) {
    /** @type {DeterminationInput} */
    const given = isObj(input) ? input : {};
    const { project = null, act = null, findings = null, standards = null, rows = null, questions = null,
            supersedes = null, reason = null, proposal = null, cause = null, author = null } = given;
    const viewer = input && input.viewer != null ? input.viewer : author;
    const head = this.#determineHead(input);
    if (head) return head;
    const pid = str(project);
    const adopted = this.#refuseAdoption(input);
    if (adopted) return adopted;
    const a = this.#actOf(act, pid, supersedes, viewer);
    if (!a.ok || !("act" in a)) return a;
    const f = this.#pinFindings(findings, pid, viewer);
    if (!f.ok) return f;
    const s = this.#readStandards(standards, a.act, viewer);
    if (!s.ok) return s;
    const r = this.#readRows(rows, s.standards, measures);
    if (!r.ok) return r;
    for (const x of s.standards) {
      const outcomes = [...new Set(x.outcomes)];
      /* DEC-49 REGION is-outcome-stated */
      if (outcomes.length !== 1 || !has(OUTCOMES, outcomes[0]))
        return refusal("OUTCOME_UNKNOWN", `${x.standard} carries ${outcomes.length > 1 ? "two outcomes" : "no outcome"}: `
          + `each standard carries one of ${OUTCOMES.join(", ")}. Nothing was written.`, { standard: x.standard });
      /* END DEC-49 REGION is-outcome-stated */
      x.outcome = outcomes[0];
    }
    /* R27 (K1723): bindingness read, never taken from the input; a noncompliant outcome only against a standard that
       binds the body: a benchmark is `STANDARD_NOT_BINDING`, an undetermined bindingness `STANDARD_BINDING_UNDETERMINED`
       (R43) until a member settles it in `standards` */
    const bindings = this.#bindings(s.standards.map((x) => x.standard), a.act, viewer);
    for (const x of s.standards) {
      const b = bindings.get(x.standard);
      Object.assign(x, { body: b.body, binds: b.binds, binds_basis: { why: b.why, rests_on: b.rests_on, label: b.label },
                         label: b.label });
      /* DEC-49 REGION is-standard-binding */
      if (x.outcome === "noncompliant" && b.binds === false)
        return refusal("STANDARD_NOT_BINDING", `${b.cite ?? x.standard} does not bind ${b.body_label ?? b.body} (${b.label}), so the act is not found noncompliant against it: record `
            + "the comparison as a benchmark (below, slower than, or above). Nothing was written.", { standard: x.standard, body: b.body, binds: b.binds });
      /* END DEC-49 REGION is-standard-binding */
      /* R43 (walk E C2a): a bindingness Civicsmith cannot tell is its own refusal, never read as a benchmark */
      /* DEC-49 REGION is-standard-binding-determined */
      if (x.outcome === "noncompliant" && b.binds !== true)
        return refusal("STANDARD_BINDING_UNDETERMINED",
          localize("conformance.index.whether_standard_binds_v1_is", "whether {standard} binds {v1} is undetermined ({v2}), and an act is found noncompliant only against a standard that binds its body: settle it on the standard's page first. Nothing was written.", { standard: String(b.cite ?? x.standard), v1: String(b.body_label ?? b.body ?? "the body"), v2: String(b.why ? reasonText(b.why) : "not recorded") }), { standard: x.standard, body: b.body, binds: b.binds });
      /* END DEC-49 REGION is-standard-binding-determined */
    }
    /** @type {unknown[]} */
    const asked = Array.isArray(questions) ? questions : [];
    const said = asked.map((x) => (isObj(x) ? x.question : x));
    const worded = this.#benchmarkWords([...r.rows.map((x) => ({ standard: x.standard, texts: [x.requires, x.measure ? null : x.did] })),
      ...s.standards.map((x) => ({ standard: x.standard, texts: said }))], bindings);
    if (worded) return worded;
    const qs = this.#readQuestions(questions, s.standards.map((x) => x.outcome), author);
    if (!qs.ok) return qs;
    const sig = this.#refuseSignificance(input);
    if (sig) return sig;
    const why = this.#causeRefusal(cause, author);
    if (!why.ok) return why;
    const rec = this.#refuseRecommendation(input);
    if (rec) return rec;
    const drew = str(proposal);
    if (drew && !this.#one(`SELECT proposal_id FROM comparison_proposals WHERE proposal_id=? AND project_id=?`, drew, pid))
      return refuseNoSuchComparison(drew);
    const sup = this.#supersession(supersedes, reason, a.act, pid, viewer);
    if (!sup.ok) return sup;
    return this.#write({ project: pid, act: a, pins: f.pins, standards: s.standards, rows: r.rows,
                         questions: qs.questions, sup: sup, proposal: drew, cause: why.cause, author: str(author), viewer });
  }

  /* R6, R16, R17: one outer transaction: each new inquiry, then the determination's own promotion, then this module's
     rows. A refused promotion refuses the whole act, and nothing is written, no id spent (record-core R32). */
  /** @param {{project: string | null, act: {act: Act}, pins: Pin[], standards: StandardRead[], rows: ComparisonRow[],
   *    questions: QuestionNamed[], sup: Supersession, proposal: string | null, cause: Cause | null, author: string | null,
   *    viewer: unknown}} parts */
  #write({ project, act, pins, standards, rows, questions, sup, proposal, cause, author, viewer }) {
    const at = this.#when();
    const year = at.slice(0, 4);
    /** @type {string | null} */
    let id = null;
    const out = this.record.transact(() => {
      id = `${allocated(this.record.allocId("CONF", year))}-determination`;
      const theAct = { ...act.act, id: act.act.event };
      /** @type {QuestionWritten[]} */
      const qs = [];
      for (const x of questions) {
        if (x.inquiry) { qs.push({ ...x, opened: false }); continue; }
        const opened = this.#openInquiry(x.question, id, project, author, viewer, at);
        if (!opened.ok) return { ...opened, question: x.question };
        qs.push({ question: x.question, inquiry: opened.bundleId, opened: true });
      }
      this.#writing.add(id);
      /** @type {PromoteAnswer | undefined} */
      let p;
      try {
        p = this.promotion.promote({ bundleId: id, base: null, snapKey: `${at.replace(/[-:]/g, "")}_${rand(4)}`, author,
          files: [{ path: "bundle.md", text: determinationDoc({ id, project, act: theAct, pins, standards, rows,
                                                                    questions: qs, sup, proposal, cause, author,
                                                                    at }) }],
          meta: { object_type: "determination", current_state: "recorded", created: at, last_updated: at },
          actorIdentity: author, actorViewer: viewer });
      } finally { this.#writing.delete(id); }
      if (!p || !p.ok) return p || { ok: false, reason: "PROMOTION_FAILED" };
      this.sql.exec(
        `INSERT INTO determinations (determination_id, project_id, act_id, act_minted, act_description, act_role, act_body,
           act_at, act_from, act_to, act_evidence, proposal_id, supersedes, reason, author, at, act_event, act_entity,
           act_when) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, project, theAct.event, 0, "", theAct.actor.role, theAct.actor.body, null, null, null,
        JSON.stringify(theAct.evidence), proposal, sup.prev ? sup.prev.determination_id : null,
        sup.prev ? sup.reason : null, author, at, theAct.event, theAct.actor.entity_id,
        JSON.stringify(theAct.when ?? null));
      standards.forEach((x, i) => this.sql.exec(
        `INSERT INTO determination_standards (determination_id, ord, standard_id, outcome, in_force, in_force_why, body,
           binds, binds_basis) VALUES (?,?,?,?,?,?,?,?,?)`, id, i, x.standard, x.outcome, x.in_force, x.in_force_why,
        x.body, JSON.stringify(x.binds), JSON.stringify(x.binds_basis)));
      rows.forEach((x, i) => this.sql.exec(
        `INSERT INTO determination_rows (determination_id, ord, standard_id, requires, did, reading, content, measure)
         VALUES (?,?,?,?,?,?,?,?)`, id, i, x.standard, x.requires, x.did, x.reading, JSON.stringify(x.content),
        x.measure ? JSON.stringify(x.measure) : null));
      pins.forEach((x, i) => this.sql.exec(
        `INSERT INTO determination_findings (determination_id, ord, finding_id, case_id, edition, version_sha, role, frozen,
           basis, check_id, checked_at, source_group, accepted_by, accepted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, i, x.finding, x.case, x.edition, x.version_sha, x.role, x.frozen ? JSON.stringify(x.frozen) : null, x.basis,
        x.check ?? null, x.checked_at ?? null, x.source_group ?? null, x.accepted_by ?? null, x.accepted_at ?? null));
      qs.forEach((x, i) => this.sql.exec(
        `INSERT INTO determination_questions (determination_id, ord, question, inquiry_id, opened, project_id)
         VALUES (?,?,?,?,?,?)`, id, i, x.question, x.inquiry, x.opened ? 1 : 0, project));
      if (sup.prev)
        this.sql.exec(`INSERT INTO determination_supersessions (superseded, superseded_by, reason, author, at)
                       VALUES (?,?,?,?,?)`, sup.prev.determination_id, id, sup.reason, author, at);
      if (proposal)
        this.sql.exec(`INSERT INTO comparison_proposal_uses (proposal_id, determination_id, at) VALUES (?,?,?)`,
                      proposal, id, at);
      if (cause)
        this.sql.exec(`INSERT INTO determination_causes (determination_id, statement, evidence, author, at)
                       VALUES (?,?,?,?,?)`, id, cause.statement, JSON.stringify(cause.evidence), author, at);
      return { ok: true };
    });
    if (!out || !out.ok) return out;
    return { ...this.determinationRead({ id, viewer }), wrote: true };
  }

  /* R6: a new inquiry, `open`, titled from the question, through promotion (so inquiry's own check runs), in `project`:
     its front matter states it (promotion R53), so membership fences it by that project's sight (R15, R24), as well as
     this module's rows and its Session Log naming it. */
  /** @param {string} question @param {unknown} determination @param {string | null} project @param {string | null} author
   *  @param {unknown} viewer @param {string} at @returns {PromoteAnswer} */
  #openInquiry(question, determination, project, author, viewer, at) {
    const id = `${allocated(this.record.allocId("INQ", at.slice(0, 4)))}-question`;
    const title = deriveInquiryTitle(question) ?? question.slice(0, 120);
    const md = ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: ${q(title)}`,
      "current_state: open", "prior_state: null", `created: ${q(at)}`, `last_updated: ${q(at)}`, `project: ${project}`,
      "produced_by:", "  mode: human", "  capability_tier: session", "references: []", "state_history: []",
      "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []",
      "surfaced_by: human", 'disposition_reason: ""', "---", "", "## Question", "", question, "",
      word("conformance.rests"), "", "## Conclusion", "", word("conformance.falsify"), "", "## Session Log", "",
      `### Session ${at} | Opened | ${oneLine(author)}`,
      word("conformance.changes_opened_determination", { determination: String(determination), project: String(project) }), "", "## Review Notes", ""].join("\n");
    return this.promotion.promote({ bundleId: id, base: null, snapKey: `${at.replace(/[-:]/g, "")}_${rand(4)}`, author,
      files: [{ path: "bundle.md", text: md }],
      meta: { object_type: "inquiry", current_state: "open", created: at, last_updated: at },
      actorIdentity: author, actorViewer: viewer });
  }

  /* ===================================================================== *
   * R9, R10, R15: the reads
   * ===================================================================== */

  /* R2, R9, R24, R31–R34 (T45): each pinned finding's basis as read now, and R33's void causes, for one determination
     (`r`) as `viewer` reads it. `memo` (a page's, R11) holds each check's state, each import edition's facts and the
     publisher moves, read once per page. With `sourceFacts` (R9's read, R39), an accepted finding's source identity and
     stake are read from case-import as `viewer`; a list (R11) answers no basis and reads none. Answers `{pins:
     Map(finding row → {basis, frozen?, hidden}), causes}`. Every read is fail-closed: one that cannot complete is a
     cause `unreadable`, never not-void. Writes nothing. */
  /** @param {{project_id: string, at: string}} r @param {readonly FindingRow[]} findingRows @param {unknown} viewer @param {Memo} [memo]
   *  @param {boolean} [sourceFacts] @returns {{pins: Map<FindingRow, PinRead>, causes: VoidCause[]}} */
  #bases(r, findingRows, viewer, memo = new Map(), sourceFacts = false) {
    /** @param {string} key @param {() => unknown} ask @returns {unknown} */
    const once = (key, ask) => {
      if (!memo.has(key)) {
        /** @type {unknown} */
        let v;
        try { v = ask(); } catch { v = THREW; }
        memo.set(key, v);
      }
      return memo.get(key);
    };
    /** @type {VoidCause[]} */
    const causes = [];
    /** @type {Map<FindingRow, PinRead>} */
    const pins = new Map();
    for (const x of findingRows) {
      const kind = x.basis || "published";
      if (kind === "published") {
        pins.set(x, { basis: { kind: "published", case: x.case_id, edition: Number(x.edition) }, hidden: false });
        continue;
      }
      if (kind === "checked_held") {
        const check = { check: x.check_id, checked_at: x.checked_at };
        const st = once(`check:${x.check_id}`, () => this.caseCheck.caseCheckOf({ check: x.check_id }));
        const fenced = viewer == null ? null
          : once(`check:${x.check_id}:${viewer}`, () => this.caseCheck.caseCheckOf({ check: x.check_id, viewer }));
        const hidden = viewer != null && (fenced === THREW || !isObj(fenced) || fenced.ok === false);
        /** @type {Basis} */
        const held = { kind: "checked_held", case: x.case_id, edition: Number(x.edition), check: x.check_id, checked_at: x.checked_at };
        if (st === THREW || !isObj(st) || st.ok === false) {
          causes.push({ finding: x.finding_id, cause: "unreadable", what: word("conformance.held_check_read"), date: null });
          pins.set(x, { basis: held, hidden });
        } else if (st.state === "published") {
          /* R34: the check's edition is published; read as published when it holds the same pinned version */
          const eds = once(`eds:${x.finding_id}:${x.version_sha}:${r.project_id}`, () =>
            this.publication.publishedEditionsOf({ finding: x.finding_id, version: x.version_sha, project: r.project_id }));
          const item = isObj(eds) && Array.isArray(eds.items) ? eds.items.find((i) => i.case === x.case_id
            && i.edition === Number(st.published_edition ?? x.edition) && i.version_sha === x.version_sha) : null;
          if (item) pins.set(x, { basis: { kind: "published", case: item.case, edition: item.edition, from_check: check },
                                  frozen: item.strength ?? null, hidden });
          else {
            causes.push({ finding: x.finding_id, cause: "published_version_differs", check: x.check_id, date: null,
                          what: word("conformance.case_edition_published") });
            pins.set(x, { basis: held, hidden });
          }
        } else if (st.state === "held") pins.set(x, { basis: held, hidden });
        else {
          causes.push({ finding: x.finding_id, cause: st.state === "void" ? "check_void" : "check_undetermined",
                        check: x.check_id, ...(Array.isArray(st.why) ? { why: st.why } : {}), date: null,
                        what: st.state === "void" ? word("conformance.check_held_voided")
                          : word("conformance.whether_check_held") });
          pins.set(x, { basis: held, hidden });
        }
        continue;
      }
      /* accepted (R32, R33) */
      const ed = Number(x.edition);
      const imp = importOfRef(x.finding_id);
      const declared = sourceFacts && viewer != null ? this.#sourceFacts(imp, ed, viewer, once) : null;
      const seenBy = viewer == null ? null
        : once(`acc:${x.finding_id}:${ed}:${viewer}`, () => this.acceptedWork.acceptedFinding({ ref: x.finding_id, edition: ed, viewer }));
      const hidden = viewer != null && seenBy === null;
      const live = isObj(seenBy) && isObj(seenBy.pair) ? seenBy.pair : null;
      pins.set(x, { basis: { kind: "accepted", group: x.source_group ?? null, case: x.case_id, edition: ed,
                             edition_date: null, accepted_at: x.accepted_at ?? null, accepted_by: x.accepted_by ?? null,
                             ...(declared ? { identity: declared.identity, stake: declared.stake, matter_stake: declared.matter_stake,
                                          identity_label: SOURCE_DECLARATION_SAYS }
                                          : { identity: null, stake: "undetermined", matter_stake: "undetermined",
                                              identity_says: SOURCE_FACTS_UNRECORDED }),
                             says: ACCEPTED_SAYS }, live, hidden });
      const moves = once("moves", () => this.#allMoves());
      if (!Array.isArray(moves)) {
        causes.push({ finding: x.finding_id, cause: "unreadable", what: word("conformance.source_group_moves"), date: null });
        continue;
      }
      for (const m of moves) {
        if (m.import !== imp || m.taken_back || !m.at || instantOrder(m.at, r.at) <= 0) continue;
        if (m.kind === "withdrawal" && (m.edition === "all" || Number(m.edition) === ed))
          causes.push({ finding: x.finding_id, cause: "source_withdrawn", edition: m.edition, date: m.date ?? null, at: m.at,
                        what: word("conformance.source_group_withdrew") });
        else if (m.kind === "edition" && typeof m.edition === "number" && m.edition > ed) {
          const acc = once(`acc:${x.finding_id}:${m.edition}:`, () =>
            this.acceptedWork.acceptedFinding({ ref: x.finding_id, edition: m.edition, viewer: null }));
          if (acc === THREW || (isObj(acc) && (acc.absent || acc.unreadable)))
            causes.push({ finding: x.finding_id, cause: "unreadable", what: word("conformance.whether_revision_accepted"), date: null });
          else if (!isObj(acc) || !isObj(acc.acceptance))
            causes.push({ finding: x.finding_id, cause: "source_revised", edition: m.edition, date: m.date ?? null, at: m.at,
                          what: word("conformance.source_group_published") });
        }
      }
    }
    return { pins, causes };
  }

  /* R32, R39 (N951), R41 (T50; N933): the source group's identity, declared stake and matter stake for an accepted edition, mapped field by field from
     the `group_fields` `case-import.importedCase` (its R4) answers for that edition, read as `viewer` (R4 answers a
     viewer who is not an active member as if no import exists). `identity` is `{group, name, domain,
     domain_verified_at, read_at}`, `stake` `group_fields.stake` as answered (null when the source declared none; a
     stake not answered at all is undetermined, never read as none declared), never raised or re-read here; `matter_stake` (R41) is `group_fields.matter_stake` as answered, null when the source
     recorded none (an edition imported before T50); nothing is composed and no `identity` key is expected of the answer. Null when
     `group_fields` is null, the import cannot be read, or the read throws (the caller then answers identity null, stake
     undetermined, matter_stake undetermined). (N995, K3038) R4 answers no date of the source edition, so no `edition_date` is read here. */
  /** @param {string | null} imp @param {number} ed @param {unknown} viewer @param {(key: string, ask: () => unknown) => unknown} once */
  #sourceFacts(imp, ed, viewer, once) {
    const facts = once(`imp:${imp}:${ed}:${viewer}`, () => this.caseImport.importedCase({ import: imp, edition: ed, viewer }));
    const e = facts !== THREW && isObj(facts) && facts.ok !== false && isObj(facts.edition) ? facts.edition : null;
    const gf = e && Number(e.edition) === ed && isObj(e.group_fields) ? e.group_fields : null;
    if (!gf) return null;
    /** @param {string} k @returns {unknown} */
    const field = (k) => (Object.hasOwn(gf, k) && gf[k] !== undefined ? gf[k] : null);
    return { identity: { group: field("group"), name: field("name"), domain: field("domain"),
                         domain_verified_at: field("domain_verified_at"), read_at: field("read_at") },
             stake: Object.hasOwn(gf, "stake") && gf.stake !== undefined ? gf.stake : "undetermined",
             matter_stake: field("matter_stake") };
  }

  /* R33: every publisher move this copy recorded (accepted-work R8), page by page, bounded; null when they cannot be
     read (none registered, a failed read, or more than the bound). */
  /** @returns {PublisherMove[] | null} */
  #allMoves() {
    /** @type {PublisherMove[]} */
    const out = [];
    /** @type {unknown} */
    let after = null;
    for (let page = 0; page < MOVE_PAGES_MAX; page++) {
      const r = this.acceptedWork.publisherMoves({ after, limit: 200 });
      if (!isObj(r) || ("absent" in r && r.absent) || ("unreadable" in r && r.unreadable) || !("moves" in r)
          || !Array.isArray(r.moves)) return null;
      out.push(...r.moves);
      if (!r.cursor) return out;
      after = r.cursor;
    }
    return null;
  }

  /* R33: the void answer's parts, or null when nothing voids it. */
  /** @param {VoidCause[]} causes @returns {VoidRead | null} */
  static voidOf(causes) { return causes.length ? { causes, says: VOID_SAYS } : null; }

  /* R15: the determination's row when the viewer sees its project in full, else null (absent and unseen alike). */
  /** @param {unknown} id @param {unknown} viewer @returns {DeterminationRow | null} */
  #seen(id, viewer) {
    const r = str(id) ? /** @type {DeterminationRow | null} this module's own row */ (this.#one(`SELECT * FROM determinations WHERE determination_id=?`, str(id))) : null;
    return r && this.membership.sight(r.project_id, viewer) === Membership.SIGHT_FULL ? r : null;
  }

  /** R9: one determination: the act, each standard with its outcome, whether it was in force and its rows (with any
   *  disagreement stated, R4), each finding's pinned edition with its frozen pair beside its live pair per axis (never
   *  composed), the questions, the author and time, the supersession links and R10's flag. THE ONE SHAPE (K248), which
   *  `consequences`, `actions`, `filings` and `escalation` read, and of which each R11 item is a subset:
   *    {ok, id, project, act: {id, event, actor: {role, body, entity_id, entity_why?}, evidence, when} (R25; a pre-T33
   *     act also carries description, at and period, and `act_unaliased`, `act_says` when no event is linked, R26),
   *     event: null | {id, kind, status, when, why?, attestations, participants: [{entity_id, role, attestation,
   *     grades}], participants_say} (R25: who took part, never the actor), outcomes: [{standard,
   *     outcome}], standards: [{standard, outcome, in_force, in_force_why, rows: [{requires, did, reading, content}],
   *     disagreement}], findings: [{finding, case, edition, version_sha, role, frozen, live}], questions: [{question,
   *     inquiry?, opened}], author, at, supersedes, reason, superseded_by, live, proposal,
   *     basis_changed: null | {causes: [{kind, subject, source, since, detail?, affects?}], says},
   *     cause: null | {statement, evidence: [content id]}, cause_says: null | "cause not established",
   *     outcomes_differ, outcomes_differ_says: null | sentence, out_of_view?: true}
   *  R24 (DEC-36): what the viewer may not see is withheld whole: the act's event, a participant of it, a pinned
   *  finding, a standard with its outcome, rows and disagreement, a question's `inquiry` key, an evidence content id of
   *  the act, a row or the cause, and a cause of the flag whose subject is one; `out_of_view: true` says only that
   *  something was. What is authored on the determination stands: `outcomes_differ` is over every standard (DEC-84 item
   *  3: a statement, with no duty), and `basis_changed` stands while any cause is left. */
  /* Its answer is left unstated (the conversion's ARCH rule): `event` is events' read, whose kind events does not yet state. */
  /** @param {ReadQuery} [query] */
  determinationRead({ id = null, viewer = null } = {}) {
    const r = this.#seen(id, viewer);
    if (!r) return noSuchDetermination(str(id));
    const did = r.determination_id;
    const seen = this.#sight(viewer);
    const rows = /** @type {readonly ComparisonRowRow[]} this module's own rows */ (this.#rows(`SELECT * FROM determination_rows WHERE determination_id=? ORDER BY ord LIMIT ?`,
                            did, LIMITS.rows));
    const all = /** @type {readonly StandardRow[]} this module's own rows */ (this.#rows(`SELECT * FROM determination_standards WHERE determination_id=? ORDER BY ord LIMIT ?`,
                           did, LIMITS.standards));
    const differ = new Set(all.map((s) => s.outcome)).size > 1;
    const standards = all.filter((s) => seen.sees(s.standard_id)).map((s) => {
      const mine = rows.filter((x) => x.standard_id === s.standard_id);
      const readings = mine.map((x) => x.reading);
      /* R4: the member's outcome stands; a disagreement with the rows is stated beside it, never corrected. */
      const disagreement = s.outcome === "noncompliant" && readings.length && readings.every((x) => x === "aligns")
        ? word("conformance.row_reads_aligns")
        : s.outcome === "compliant" && readings.includes("diverges")
          ? word("conformance.row_reads_diverges") : null;
      const b = bindingRead(s);
      /** @type {StandardAnswer} */
      const answer = { standard: s.standard_id, outcome: s.outcome, in_force: s.in_force, in_force_why: s.in_force_why,
               body: b.body, binds: b.binds, binds_why: b.binds_why, binds_rests_on: b.binds_rests_on, label: b.label,
               rows: mine.map((x) => rowRead(x, b.binds, seen)), disagreement };
      return answer;
    });
    const pinned = /** @type {readonly FindingRow[]} this module's own rows */ (this.#rows(`SELECT * FROM determination_findings WHERE determination_id=? ORDER BY ord LIMIT ?`,
                              did, LIMITS.findings));
    const bases = this.#bases(r, pinned, viewer, new Map(), true);
    /** @param {unknown} p */
    const pair = (p) => (isObj(p) ? { capture: axisOf(p.capture), connection: axisOf(p.connection), testimony: axisOf(p.testimony) }
                                  : null);
    const findings = pinned.filter((x) => seen.sees(x.finding_id)).filter((x) => {
      if (bases.pins.get(x).hidden) { seen.withheld = true; return false; }
      return true;
    }).map((x) => {
      const b = bases.pins.get(x);
      /** @type {unknown} */
      let live = null;
      if (b.basis.kind === "accepted") live = b.live ?? null;
      else { try { live = this.strength.inquiryStrength({ id: x.finding_id, viewer: unstated(viewer) }); } catch { live = null; } }
      const frozen = b.frozen !== undefined ? b.frozen : safeJson(x.frozen, null);
      return { finding: x.finding_id, case: b.basis.case, edition: b.basis.edition, version_sha: x.version_sha,
               role: x.role, frozen: pair(frozen), live: isObj(live) && live.ok !== false ? pair(live) : null, basis: b.basis };
    });
    const voided = Conformance.voidOf(bases.causes);
    /* A question's text is authored on the determination and stands; an inquiry the viewer may not see loses its key. */
    const questions = /** @type {readonly QuestionRow[]} this module's own rows */ (this.#rows(`SELECT * FROM determination_questions WHERE determination_id=? ORDER BY ord LIMIT ?`,
                                 did, LIMITS.questions)).map((x) => {
      if (x.inquiry_id && !seen.sees(x.inquiry_id)) return { question: x.question, opened: x.opened === 1 };
      return { question: x.question, inquiry: x.inquiry_id, opened: x.opened === 1 };
    });
    const by = /** @type {SupersessionRow | null} this module's own row */ (this.#one(`SELECT * FROM determination_supersessions WHERE superseded=?`, did));
    const flag = this.#flag(r, viewer);
    if (flag.withheld) seen.withheld = true;
    const act = this.#actView(r, seen);
    const event = this.#eventRead(act.event, viewer, seen);
    const cz = /** @type {{statement: string, evidence: string} | null} this module's own row */ (this.#one(`SELECT statement, evidence FROM determination_causes WHERE determination_id=?`, did));
    const cause = cz ? { statement: cz.statement,
                         evidence: seen.contents(/** @type {string[]} this module's own JSON */ (safeJson(cz.evidence, [])).slice(0, LIMITS.evidence)) } : null;
    if (voided) for (const s of standards) Object.assign(s, { outcome: "undetermined", recorded_outcome: s.outcome });
    const cures = this.#curesRead(did, viewer, seen);
    return seen.mark({ ok: true, id: did, project: r.project_id, act, event,
             outcomes: standards.map((s) => ({ standard: s.standard, outcome: s.outcome,
                                               ...(voided ? { recorded_outcome: s.recorded_outcome } : {}) })),
             standards, findings, ...(voided ? { void: voided } : {}), cured_by: cures.cured_by, cures: cures.cures,
             questions, author: r.author, at: r.at, supersedes: r.supersedes ?? null, reason: r.reason ?? null,
             superseded_by: by ? by.superseded_by : null, live: !by, proposal: r.proposal_id ?? null,
             basis_changed: flag.causes.length ? { causes: flag.causes, says: FLAG_SAYS } : null,
             cause, cause_says: cause ? null : CAUSE_NOT_ESTABLISHED,
             outcomes_differ: differ, outcomes_differ_says: differ ? OUTCOMES_DIFFER_SAYS : null });
  }

  /* R10: every cause standing on the determination: what reevaluation told (its R8, recorded as it came), and what the
     record answers now (a finding reopened or superseded since, or published in a later edition of its case; a
     standard superseded; a newer capture of a text or evidence passage that does not carry it, or may not). Each once.
     R24: a cause whose subject `viewer` may not see (a finding, a standard, a passage) is left out whole, its detail with
     it, as is every cause of a standard whose read is refused; a superseding standard the viewer may not see takes the
     cause's `detail` with it. `withheld` says something was left out. Answers `{causes, withheld}`. */
  /** @param {DeterminationRow} r @param {unknown} viewer @returns {{causes: FlagCause[], withheld: boolean}} */
  #flag(r, viewer) {
    /** @type {FlagCause[]} */
    const causes = [];
    /** @type {Set<string>} */
    const keys = new Set();
    const seen = this.#sight(viewer);
    /** @param {FlagCause} c */
    const visible = (c) => (c.kind === "passage" ? seen.seesContent(c.subject) : seen.sees(c.subject));
    /** @param {FlagCause} c */
    const add = (c) => {
      const k = `${c.kind}|${c.subject}|${c.source}`;
      if (keys.has(k) || !visible(c)) return;
      keys.add(k);
      causes.push(c);
    };
    /* reevaluation names a finding's supersession `supersession` (its R2); the record's answer below names it
       `superseded`, so the one cause is named once, in this module's word. The notice is stored as it was told. */
    for (const x of /** @type {readonly FlagRow[]} this module's own rows */ (this.#rows(`SELECT * FROM determination_flags WHERE determination_id=? ORDER BY at, kind, subject
                                LIMIT 200`, r.determination_id)))
      add({ kind: x.kind, subject: x.subject,
            source: x.kind === "finding" && x.source === "supersession" ? "superseded" : x.source,
            since: x.since || null, detail: x.detail ?? null });
    const pins = /** @type {readonly FindingRow[]} this module's own rows */ (this.#rows(`SELECT * FROM determination_findings WHERE determination_id=? ORDER BY ord LIMIT ?`,
                            r.determination_id, LIMITS.findings));
    for (const p of pins) {
      if (!seen.sees(p.finding_id)) continue;
      let by = [];
      try { by = this.inquiry.supersededBy(p.finding_id) || []; } catch { by = []; }
      if (by.length) add({ kind: "finding", subject: p.finding_id, source: "superseded", since: null,
                           detail: `${p.finding_id} is superseded` });
      /** @type {ReadRefusal | StateHistory | null} */
      let h = null;
      try { h = this.inquiry.stateHistory(p.finding_id); } catch { h = null; }
      const reopened = (h && h.ok && Array.isArray(h.transitions) ? h.transitions : [])
        .filter((t) => has(["open", "surfaced"], t.to) && t.from && t.from !== t.to && t.at
                       && instantOrder(t.at, r.at) >= 0).pop();
      if (reopened) add({ kind: "finding", subject: p.finding_id, source: "reopened", since: reopened.at,
                          detail: `${p.finding_id} was reopened` });
      let eds = null;
      try { eds = this.publication.publishedEditionsOf({ finding: p.finding_id, project: r.project_id }); } catch { eds = null; }
      const later = (eds && Array.isArray(eds.items) ? eds.items : [])
        .filter((i) => i.case === p.case_id && i.edition > Number(p.edition)).pop();
      if (later) add({ kind: "finding", subject: p.finding_id, source: "edition", since: null,
                       detail: `${p.case_id} is published at edition ${later.edition}; this determination pins edition `
                             + `${p.edition}` });
    }
    /** @type {Set<string>} */
    const passages = new Set(/** @type {string[]} this module's own JSON */ (safeJson(r.act_evidence, [])));
    for (const s of /** @type {readonly {standard_id: string}[]} this module's own rows */ (this.#rows(`SELECT standard_id FROM determination_standards WHERE determination_id=? ORDER BY ord
                                LIMIT ?`, r.determination_id, LIMITS.standards))) {
      if (!seen.sees(s.standard_id)) continue;
      let read = null;
      try { read = this.standards.standardRead({ id: s.standard_id, viewer }); } catch { read = null; }
      if (!read || read.ok === false) { seen.withheld = true; continue; }
      const next = str(read.superseded_by);
      if (next)
        add({ kind: "standard", subject: s.standard_id, source: "superseded", since: null,
              ...(this.membership.inSight(next, viewer) ? { detail: `${s.standard_id} is superseded by ${next}` }
                                                         : (seen.withheld = true, {})) });
      /** @type {readonly unknown[]} */
      const texts = Array.isArray(read.text) ? read.text : [];
      for (const t of texts.slice(0, LIMITS.evidence)) {
        const named = isObj(t) ? str(t.content_id ?? t.id) : null;
        if (typeof t === "string") passages.add(t); else if (isObj(t) && named) passages.add(named);
      }
    }
    for (const cid of [...passages].slice(0, 2 * LIMITS.evidence)) {
      if (!seen.seesContent(cid)) continue;
      let n = null;
      try { n = this.content.passageNotice({ contentId: cid, viewer }); } catch { n = null; }
      if (n && n.ok !== false && "newer" in n && n.newer && "affects" in n && has(["affected", "undetermined"], n.affects))
        add({ kind: "passage", subject: cid, source: "newer_capture", since: null, affects: n.affects,
              detail: n.affects === "affected" ? "a newer capture of its document does not carry this passage"
                                               : "a newer capture of its document may not carry this passage" });
    }
    return { causes, withheld: seen.withheld };
  }

  /** R11: the determinations the filters admit, in id order, at most 200 a page (a lower `limit` honoured), `truncated`
   *  measured by reading one past; only those in projects the viewer sees in full (R15). A page's reads do not grow
   *  with its items (N841): supersessions, standards and findings are read once for the page, each `ACT-` alias and
   *  each id's sight once per distinct id. */
  /* Its answer is left unstated (the conversion's ARCH rule): stated, `DeterminationsPage | Refusal`, the module's tests read it
     without narrowing, which only a run-time change to them would add. */
  /** @param {DeterminationsQuery} [query] */
  determinationsFor({ project = null, act = null, standard = null, finding = null, outcome = null, live = null,
                      void: voidAsked = null, after = null, limit = null, viewer = null } = {}) {
    const pid = str(project);
    if (pid) { const unseen = this.#projectRefusal(pid, viewer); if (unseen) return unseen; }
    const cap = Number.isInteger(Number(limit)) && Number(limit) >= 1
      ? Math.min(Number(limit), DETERMINATIONS_PAGE_MAX) : DETERMINATIONS_PAGE_MAX;
    const gate = viewerPredicate(viewer);
    const where = [`d.determination_id > ?`, `(${gate.sql})`];
    const start = str(after) ?? "";
    /** @type {unknown[]} */
    const args = [start, ...gate.args];
    if (pid) { where.push(`d.project_id = ?`); args.push(pid); }
    /** @type {Map<string, string | null>} */
    const acts = new Map();   // R11: the page's `ACT-` aliases, each distinct id asked once
    const actId = str(act);
    if (actId) {
      const ids = this.#actIds(actId, acts);
      where.push(`d.act_id IN (${ids.map(() => "?").join(",")})`);
      args.push(...ids);
    }
    if (str(standard)) {
      where.push(`EXISTS (SELECT 1 FROM determination_standards s WHERE s.determination_id = d.determination_id
                          AND s.standard_id = ?)`);
      args.push(str(standard));
    }
    if (str(outcome)) {
      where.push(`EXISTS (SELECT 1 FROM determination_standards s WHERE s.determination_id = d.determination_id
                          AND s.outcome = ?)`);
      args.push(str(outcome));
    }
    if (str(finding)) {
      where.push(`EXISTS (SELECT 1 FROM determination_findings f WHERE f.determination_id = d.determination_id
                          AND f.finding_id = ?)`);
      args.push(str(finding));
    }
    if (live === true || live === "true" || live === "1")
      where.push(`NOT EXISTS (SELECT 1 FROM determination_supersessions x WHERE x.superseded = d.determination_id)`);
    /* R33 (T45): `void` keeps the determinations whose derived state matches; the state is read for each item (once per
       page for each check, import edition and the publisher moves), so with the filter the page is read in batches
       until it is full, bounded (VOID_SCAN_BATCHES): a page cut short by the bound is truncated at the last read. */
    const wantVoid = voidAsked === true || voidAsked === "true" || voidAsked === "1" ? true
      : voidAsked === false || voidAsked === "false" || voidAsked === "0" ? false : null;
    /** @type {Memo} */
    const memo = new Map();
    /** This module's own rows, each naming its determination, by determination; each caller states the rows' kind.
     *  @param {string} sql @param {string[]} ids @returns {Map<string, OfDetermination[]>} */
    const byItem = (sql, ids) => {
      /** @type {Map<string, OfDetermination[]>} */
      const out = new Map();
      if (!ids.length) return out;
      for (const x of /** @type {readonly OfDetermination[]} this module's own rows */ (this.#rows(sql, JSON.stringify(ids)))) {
        const held = out.get(x.determination_id);
        if (held) held.push(x); else out.set(x.determination_id, [x]);
      }
      return out;
    };
    const FINDINGS_SQL = `SELECT * FROM determination_findings WHERE determination_id IN (SELECT value FROM json_each(?))
                          ORDER BY determination_id, ord`;
    /** @param {string} from @param {number} n @returns {readonly DeterminationRow[]} */
    const select = (from, n) => /** @type {readonly DeterminationRow[]} this module's own rows */ (this.#rows(
      `SELECT d.* FROM determinations d JOIN bundles b ON b.bundle_id = d.project_id
        WHERE ${where.join(" AND ")} ORDER BY d.determination_id LIMIT ?`, from, ...args.slice(1), n));
    /** @type {DeterminationRow[]} */
    let listed = [];
    let truncated = false;
    /** @type {Map<string, FindingRow[]>} */
    let findingsOf = new Map();
    /** @type {Map<string, VoidCause[]>} */
    const causesOf = new Map();
    /** @type {string | null} */
    let scanCursor = null;
    if (wantVoid === null) {
      const page = select(start, cap + 1);
      truncated = page.length > cap;
      listed = page.slice(0, cap);
      findingsOf = /** @type {Map<string, FindingRow[]>} this module's own rows */ (byItem(FINDINGS_SQL, listed.map((r) => r.determination_id)));
    } else {
      let from = start;
      for (let batch = 0; ; batch++) {
        if (batch >= VOID_SCAN_BATCHES) { truncated = true; scanCursor = from; break; }
        const rows = select(from, DETERMINATIONS_PAGE_MAX);
        const fo = /** @type {Map<string, FindingRow[]>} this module's own rows */ (byItem(FINDINGS_SQL, rows.map((r) => r.determination_id)));
        for (const r of rows) {
          const causes = this.#bases(r, (fo.get(r.determination_id) || []).slice(0, LIMITS.findings), null, memo).causes;
          if ((causes.length > 0) !== wantVoid) continue;
          if (listed.length === cap) { truncated = true; break; }
          listed.push(r);
          findingsOf.set(r.determination_id, fo.get(r.determination_id) || []);
          causesOf.set(r.determination_id, causes);
        }
        if (truncated || rows.length < DETERMINATIONS_PAGE_MAX) break;
        from = rows[rows.length - 1].determination_id;
      }
    }
    /* R11 (N841): the page's supersessions, standards and findings are each read once for the page, never per item */
    const ids = listed.map((r) => r.determination_id);
    const supersededBy = /** @type {Map<string, {determination_id: string, superseded_by: string}[]>} this module's own rows */ (byItem(`SELECT superseded AS determination_id, superseded_by FROM determination_supersessions
                                 WHERE superseded IN (SELECT value FROM json_each(?))`, ids));
    const outcomesOf = /** @type {Map<string, {determination_id: string, standard_id: string, outcome: string}[]>} this module's own rows */ (byItem(`SELECT determination_id, standard_id, outcome FROM determination_standards
                               WHERE determination_id IN (SELECT value FROM json_each(?)) ORDER BY determination_id, ord`, ids));
    /** @type {Map<string, boolean>} */
    const sight = new Map();
    /* R24: each item withholds whole what the viewer may not see and states `out_of_view: true` itself; the page never. */
    const items = listed.map((r) => {
      const [by] = supersededBy.get(r.determination_id) || [];
      const seen = this.#sight(viewer, sight);
      const pinned = (findingsOf.get(r.determination_id) || []).slice(0, LIMITS.findings);
      const bases = this.#bases(r, pinned, viewer, memo);
      const voided = Conformance.voidOf(causesOf.get(r.determination_id) ?? bases.causes);
      return seen.mark({ id: r.determination_id, project: r.project_id, act: this.#actView(r, seen, acts),
               outcomes: (outcomesOf.get(r.determination_id) || []).slice(0, LIMITS.standards)
                 .filter((s) => seen.sees(s.standard_id)).map((s) => {
                   if (voided) return { standard: s.standard_id, outcome: "undetermined", recorded_outcome: s.outcome };
                   return { standard: s.standard_id, outcome: s.outcome };
                 }),
               findings: pinned.filter((f) => seen.sees(f.finding_id))
                 .filter((f) => { if (bases.pins.get(f).hidden) { seen.withheld = true; return false; } return true; })
                 .map((f) => { const b = bases.pins.get(f).basis;
                   return { finding: f.finding_id, case: b.case, edition: b.edition, version_sha: f.version_sha, role: f.role }; }),
               ...(voided ? { void: voided } : {}),
               author: r.author, at: r.at, supersedes: r.supersedes ?? null,
               superseded_by: by ? by.superseded_by : null, live: !by });
    });
    const cursor = truncated ? (items.length ? items[items.length - 1].id : null) : null;
    return unstated({ ok: true, items, limit: cap, truncated, cursor: scanCursor && (!cursor || scanCursor > cursor) ? scanCursor : cursor });
  }

  /* R11, R26: the act ids that name the same act as `act`: the event an `ACT-` alias resolves to, and every pre-T33
     `ACT-` id this module holds that resolves to that event (bounded); an id not aliased names only itself. */
  /** @param {string} act @param {Map<string, string | null> | null} [acts] @returns {string[]} */
  #actIds(act, acts = null) {
    /** @type {string | null} */
    let event = act;
    if (ACT_RE.test(act)) {
      event = this.#aliasOf(act, acts);
      if (!event) return [act];
    }
    const out = new Set([act, event]);
    for (const r of /** @type {readonly ActColumns[]} this module's own rows */ (this.#rows(`SELECT DISTINCT act_id FROM determinations WHERE act_event IS NULL AND act_id LIKE 'ACT-%'
                                ORDER BY act_id LIMIT 1000`)))
      if (this.#eventOfRow(r, acts) === event) out.add(r.act_id);
    return [...out];
  }

  /* ===================================================================== *
   * R12: the comparison proposed
   * ===================================================================== */

  /** R12: a comparison a machine prepared or a member suggested, stored apart from determinations, labelled with who
   *  made it and whether it is machine work, and answered with the sentence that it is not a determination. It carries
   *  rows and questions and never an outcome. It may name `contradiction`, the contradiction inquiry it came from
   *  (inquiry R48, N345): the proposal records the link, and still carries no outcome. */
  /* Its answer is left unstated (the conversion's ARCH rule): it relays events' `noSuchEvent`, whose answer events does not
     yet state. It answers `{ok: true, proposal, wrote: true}` or a refusal; a Promise of that when a row states a measure. */
  /** @param {ComparisonInput} [input] */
  comparisonPropose(input = {}) {
    /** @type {unknown[]} */
    const rows = isObj(input) && Array.isArray(input.rows) ? input.rows : [];
    if (!rows.some((r) => isObj(r) && isObj(r.did))) return this.#propose(input, null);
    /* R30: the project and the cap are asked first, and answered at once, so a refused comparison reads no calculation;
       R29: then the measures are read (calculations' read is asynchronous) */
    const head = this.#proposeHead(input);
    if (head) return head;
    const viewer = input.viewer != null ? input.viewer : input.proposer ?? null;
    return unstated(this.#measures(rows, viewer).then((m) => this.#propose(input, m)));
  }

  /* R12's refusals that need no measure, in order (R30): the project unseen, then R18's cap. Answers one, or null. */
  /** @param {ComparisonInput} input @returns {Refusal | null} */
  #proposeHead(input) {
    /** @type {ComparisonInput} */
    const given = isObj(input) ? input : {};
    const { project = null, act = null, standards = null, rows = null, questions = null, proposer = null } = given;
    const viewer = input && input.viewer != null ? input.viewer : proposer;
    return this.#projectRefusal(str(project), viewer)
      || this.#sizeRefusal({ standards, rows, questions, evidence: isObj(act) ? act.evidence : null });
  }

  /** @param {ComparisonInput} input @param {(MeasureAnswer | null)[] | null} measures */
  #propose(input, measures) {
    /** @type {ComparisonInput} */
    const given = isObj(input) ? input : {};
    const { project = null, act = null, standards = null, rows = null, questions = null, proposer = null,
            contradiction = null } = given;
    const viewer = input && input.viewer != null ? input.viewer : proposer;
    const pid = str(project);
    const head = this.#proposeHead(input);
    if (head) return head;
    /* DEC-49 REGION is-proposal-outcomeless */
    if (namesOutcome(input))
      return refusal("PROPOSAL_CANNOT_DETERMINE", "a comparison carries rows and questions and never an outcome: only a "
        + "member's determination records whether the act complied. Nothing was written.");
    /* END DEC-49 REGION is-proposal-outcomeless */
    const sig = this.#refuseSignificance(input);
    if (sig) return sig;
    /** @type {ContradictionTaken | Refusal | null} */
    let from = null;
    if (contradiction !== null && contradiction !== undefined) {
      from = this.#contradictionInquiry(contradiction, viewer);
      if (!from.ok) return from;
    }
    /* R25, R28: the act read as a determination reads it, its actor an office or an organisation, never a person */
    const a = this.#comparedAct(act, pid, viewer);
    if (!a.ok || !("act" in a)) return a;
    const theAct = a.act;
    /** @type {unknown[]} */
    const stdList = Array.isArray(standards) ? standards : [];
    const stds = stdList.map((x) => (isObj(x) ? str(x.standard ?? x.id) : str(x)))
      .filter((x) => x !== null);
    /** @type {ProposedRow[]} */
    const rs = [];
    /** @type {unknown[]} */
    const rowList = Array.isArray(rows) ? rows : [];
    for (const [i, x] of rowList.entries()) {
      if (!isObj(x)) continue;
      let did = text(x.did);
      /** @type {Measure | null} */
      let measure = null;
      if (isObj(x.did)) {
        const m = measures ? measures[i] : null;
        if (m && m.ok === false) return { ...m, row: i };
        if (m && m.ok) { measure = m.measure; did = measureWords(m.measure.calc); }
      }
      rs.push({ standard: str(x.standard), requires: text(x.requires), did,
                reading: typeof x.reading === "string" && READINGS.includes(x.reading) ? x.reading : null,
                content: Array.isArray(x.content) ? strs(x.content).slice(0, LIMITS.evidence) : [],
                ...(measure ? { measure } : {}) });
    }
    /** @type {unknown[]} */
    const qList = Array.isArray(questions) ? questions : [];
    const qs = qList.map(/** @returns {Obj} */ (x) => (isObj(x) ? x : { question: x }))
      .map((x) => ({ question: text(x.question), inquiry: str(x.inquiry) })).filter((x) => x.question);
    /* R27: each standard's bindingness on the act's body, read here and never taken from the proposal */
    const bindings = this.#bindings(stds, theAct, viewer);
    const worded = this.#benchmarkWords([...rs.map((x) => ({ standard: x.standard, texts: [x.requires, x.measure ? null : x.did] })),
      ...stds.map((sid) => ({ standard: sid, texts: qs.map((x) => x.question) }))], bindings);
    if (worded) return worded;
    const held = [...bindings.entries()].map(([standard, b]) => ({ standard, body: b.body, binds: b.binds, why: b.why,
                                                                   rests_on: b.rests_on, label: b.label }));
    const at = this.#when();
    const who = str(proposer);
    /** @type {unknown} */
    let id = null;
    this.record.transact(() => {
      id = allocated(this.record.allocId("CMP", at.slice(0, 4)));
      this.sql.exec(`INSERT INTO comparison_proposals (proposal_id, project_id, act, standards, rows, questions, proposer,
                       machine, at, bindings) VALUES (?,?,?,?,?,?,?,?,?,?)`,
                    id, pid, JSON.stringify(theAct), JSON.stringify(stds), JSON.stringify(rs), JSON.stringify(qs), who,
                    proposalLabel(who, "comparison").machine_work ? 1 : 0, at, JSON.stringify(held));
      if (from)
        this.sql.exec(`INSERT INTO comparison_proposal_contradictions (proposal_id, inquiry_id, candidate, at)
                       VALUES (?,?,?,?)`, id, from.inquiry, from.candidate, at);
      return { ok: true };
    });
    const written = /** @type {ProposalRow} this module's own row, written above */ (this.#one(`SELECT * FROM comparison_proposals WHERE proposal_id=?`, id));
    return { ok: true, proposal: this.#proposalView(written, viewer), wrote: true };
  }

  /** R12: one proposal, its label and the determinations that drew on it; absent, unseen and another project's alike. */
  /* Its answer is left unstated (the conversion's ARCH rule): stated, `ComparisonAnswer | (ConformanceRefusal & {proposal:
     string | null})`, the module's tests read it without narrowing, which only a run-time change to them would add. */
  /** @param {ReadQuery} [query] */
  comparisonRead({ id = null, viewer = null } = {}) {
    const r = str(id) ? /** @type {ProposalRow | null} this module's own row */ (this.#one(`SELECT * FROM comparison_proposals WHERE proposal_id=?`, str(id))) : null;
    if (!r || this.membership.sight(r.project_id, viewer) !== Membership.SIGHT_FULL) return refuseNoSuchComparison(id);
    return unstated({ ok: true, proposal: this.#proposalView(r, viewer) });
  }

  /* R12, R24: a proposal as `viewer` may see it. A standard the viewer may not see leaves `standards`, its rows with it;
     an evidence content id of the act or a row, and a question's `inquiry`, the same; a `contradiction` the viewer may
     not see is left out (not null) and the proposal states `out_of_view: true`. One naming none keeps `contradiction:
     null`. */
  /** @param {ProposalRow} r @param {unknown} viewer @returns {ProposalView} */
  #proposalView(r, viewer) {
    const label = proposalLabel(r.proposer ?? null, "comparison");
    const uses = /** @type {readonly {determination_id: string, at: string}[]} this module's own rows */ (this.#rows(`SELECT determination_id, at FROM comparison_proposal_uses WHERE proposal_id=?
                             ORDER BY determination_id LIMIT ?`, r.proposal_id, DETERMINATIONS_PAGE_MAX));
    const from = /** @type {{inquiry_id: string} | null} this module's own row */ (this.#one(`SELECT inquiry_id FROM comparison_proposal_contradictions WHERE proposal_id=?`, r.proposal_id));
    const seen = this.#sight(viewer);
    /* this module's own JSON, as `#propose` stores it */
    const act = /** @type {Obj | null} */ (safeJson(r.act, null));
    const hidden = new Set(/** @type {string[]} */ (safeJson(r.standards, [])).filter((s) => !seen.sees(s)));
    /* R27: each standard's bindingness as read at the proposal (one proposed before T35 read none: undetermined) */
    const held = /** @type {StoredBinding[] | null} */ (safeJson(r.bindings, null));
    const bindings = /** @type {string[]} */ (safeJson(r.standards, [])).filter((sid) => !hidden.has(sid)).map((sid) => {
      const b = Array.isArray(held) ? held.find((x) => isObj(x) && x.standard === sid) : null;
      return b ? { standard: sid, body: b.body ?? null, binds: b.binds, binds_why: b.why ?? null,
                   binds_rests_on: Array.isArray(b.rests_on) ? b.rests_on : [], label: b.label ?? null }
        : { standard: sid, body: null, binds: "undetermined", binds_why: BINDS_NOT_READ, binds_rests_on: [], label: null };
    });
    /** @param {string | null} sid */
    const bindsOf = (sid) => bindings.find((b) => b.standard === sid)?.binds;
    const rows = /** @type {StoredProposedRow[]} */ (safeJson(r.rows, [])).filter((x) => !isObj(x) || !x.standard || (!hidden.has(x.standard) && seen.sees(x.standard)))
      .map((x) => {
        if (!isObj(x)) return x;
        const says = readingSays(x.reading, bindsOf(x.standard));
        const { measure, ...rest } = x;
        return { ...rest, ...(measure ? { did: { calc: measure.calc, result_key: measure.result_key }, measure } : {}),
                 ...(says ? { reading_says: says } : {}),
                 ...(Array.isArray(x.content) ? { content: seen.contents(x.content) } : {}) };
      });
    const questions = /** @type {{question: unknown, inquiry?: string | null}[]} */ (safeJson(r.questions, [])).map((x) => {
      if (!isObj(x) || !x.inquiry || seen.sees(x.inquiry)) return x;
      const { inquiry: _i, ...rest } = x;
      return rest;
    });
    const link = from ? (seen.sees(from.inquiry_id) ? { contradiction: from.inquiry_id } : {}) : { contradiction: null };
    return seen.mark({ id: r.proposal_id, project: r.project_id,
             act: isObj(act) ? { ...act, evidence: seen.contents(act.evidence) } : act,
             standards: /** @type {string[]} */ (safeJson(r.standards, [])).filter((s) => !hidden.has(s)), bindings,
             rows, questions, proposer: r.proposer ?? null, label,
             machine_work: label.machine_work, at: r.at, says: PROPOSAL_SAYS,
             drawn_on_by: uses.map((u) => ({ determination: u.determination_id, at: u.at })), ...link });
  }

  /** R21 (N345; DEC-76 item 3, DEC-84 item 10): the rows a comparison may start from, as facts: `requires` from the
   *  side of the contradiction inquiry's candidate named `standardSide` (`a` or `b`, the member's, never defaulted) and
   *  `did` from the other, each with its source, content id, date and `text` (the passage's words, `#sideText`; N362),
   *  labelled the record's and never an outcome; and
   *  the question's resolution when it is concluded. R12's refusal applies. It writes nothing.
   *    {ok, wrote: false, contradiction, candidate, standard_side, rows: [{requires, did, origin: "record",
   *     machine_work: false}], resolution: null | {kind, …}, concluded, says} */
  /* Its answer is left unstated (the conversion's ARCH rule): stated, `FactsAnswer | ContradictionTaken | Refusal`, the
     module's tests read it without narrowing, which only a run-time change to them would add. */
  /** @param {FactsQuery} [query] */
  comparisonFacts({ contradiction = null, standardSide = null, viewer = null } = {}) {
    const from = this.#contradictionInquiry(contradiction, viewer);
    if (!from.ok) return from;
    const side = typeof standardSide === "string" ? standardSide : null;
    /* DEC-49 REGION is-standard-side-named */
    if (side !== "a" && side !== "b")
      return refusal("STANDARD_SIDE_UNNAMED", localize("conformance.index.name_which_side_of_the", "name which side of the question states what the standard requires, a or b: your team's Civicsmith never chooses it. Nothing was written."), { contradiction: from.inquiry });
    /* END DEC-49 REGION is-standard-side-named */
    let listed = null;
    try { listed = this.contradiction.candidatesFor({ on: { candidate: from.candidate }, viewer }); } catch { listed = null; }
    const cand = listed && Array.isArray(listed.candidates)
      ? listed.candidates.find((x) => x && x.candidate === from.candidate) : null;
    /* A candidate whose two sides the viewer may not both see is no question they may see as one taken up from a
       contradiction (contradiction R10): one answer, which says nothing of an unseen side. */
    if (!cand || !isObj(cand.a) || !isObj(cand.b)) return this.#contradictionInquiry(null, viewer);
    /** @param {Shown} x */
    const fact = (x) => ({ kind: x.kind ?? null, text: this.#sideText(x), note: x.note ?? null, source: x.source ?? null,
                           content_id: x.content_id ?? null, ref: x.ref ?? null, date: x.date ?? null,
                           doctype: x.doctype ?? null, capture_sha: x.capture_sha ?? null, stale: x.stale ?? null });
    return unstated({ ok: true, wrote: false, contradiction: from.inquiry, candidate: from.candidate, standard_side: side,
             rows: [{ requires: fact(side === "a" ? cand.a : cand.b), did: fact(side === "a" ? cand.b : cand.a), origin: "record",
                      machine_work: false }],
             resolution: from.resolution, concluded: !!from.resolution, says: FACTS_SAY });
  }

  /* R21 (N362, K569): a side's `text`. A side naming a content id (a leg or an extent) carries the passage's words as
     `content.passageText` answers them (its R46), `null` where it answers `null` (a stale row, text not held whole);
     a claim or stance side names no passage and keeps its claim's words as contradiction shows them. Asked only of a
     side this viewer already sees (the caller's R12 gate); a read that throws is `null`, never guessed. */
  /** @param {Shown} x @returns {string | null} */
  #sideText(x) {
    const cid = str(x.content_id);
    if (!cid) return typeof x.text === "string" ? x.text : null;
    try { const t = this.content.passageText(cid); return typeof t === "string" ? t : null; } catch { return null; }
  }

  /* ===================================================================== *
   * R33, R36, R37 (T45): void, and the cure
   * ===================================================================== */

  /* R33: the void causes of determination row `r`, read as the plane (the state is the record's, never a viewer's). */
  /** @param {DeterminationRow} r @param {Memo} [memo] @returns {VoidCause[]} */
  #voidCauses(r, memo = new Map()) {
    const pins = /** @type {readonly FindingRow[]} this module's own rows */ (this.#rows(`SELECT * FROM determination_findings WHERE determination_id=? ORDER BY ord LIMIT ?`,
                            r.determination_id, LIMITS.findings));
    return this.#bases(r, pins, null, memo).causes;
  }

  /* R36: the dates an act row is read at (R3's reading of its event's `when`; a pre-T33 act its recorded date or period). */
  /** @param {DeterminationRow} r @returns {(string | null)[]} */
  static #actDates(r) {
    if (r.act_event) return Conformance.datesOf({ when: safeJson(r.act_when, null) }).map((d) => d.date);
    if (r.act_at) return [r.act_at];
    return [r.act_from ?? null, r.act_to ?? null];
  }

  /* R36: an empty or machine author. */
  /** @param {unknown} author @returns {Refusal | null} */
  #refuseCureMachine(author) {
    /* DEC-49 REGION is-cure-member */
    if (!str(author) || isMachineIdentity(author))
      return refusal("MACHINE_CANNOT_LINK_CURE", "naming a later act as the cure of a breach is a member's judgment; this "
        + "act names no member author, or a machine credential. Nothing was written.", { author: str(author) });
    /* END DEC-49 REGION is-cure-member */
    return null;
  }

  /* R36: the refusals that compare the two determinations, in order, each over rows already seen and live. */
  /** @param {DeterminationRow} t @param {DeterminationRow} c @param {string | null} standard @returns {Refusal | null} */
  #cureRefusal(t, c, standard) {
    /** @param {string} id */
    const outcomeOf = (id) => /** @type {{outcome: string} | null} this module's own row */ (this.#one(`SELECT outcome FROM determination_standards WHERE determination_id=? AND
                                          standard_id=? ORDER BY ord LIMIT 1`, id, standard));
    const target = outcomeOf(t.determination_id), cure = outcomeOf(c.determination_id);
    /* DEC-49 REGION is-cure-target-noncompliant */
    if (!target || target.outcome !== "noncompliant")
      return refusal("CURE_TARGET_NOT_NONCOMPLIANT", `${t.determination_id} is not noncompliant against ${standard}: only a `
        + "noncompliant outcome is cured. Nothing was written.", { determination: t.determination_id, standard });
    /* END DEC-49 REGION is-cure-target-noncompliant */
    /* DEC-49 REGION is-cure-compliant */
    if (!cure || cure.outcome !== "compliant")
      return refusal("CURE_NOT_COMPLIANT", `${c.determination_id} ${cure ? "is not compliant against" : "does not name"} `
        + `${standard}: the curing act is one determined compliant against the same standard. Nothing was written.`,
        { cure: c.determination_id, standard });
    /* END DEC-49 REGION is-cure-compliant */
    const same = t.act_entity && c.act_entity ? t.act_entity === c.act_entity
      : t.act_role === c.act_role && t.act_body === c.act_body;
    /* DEC-49 REGION is-cure-same-office */
    if (!same)
      return refusal("CURE_OTHER_OFFICE", "the act named as the cure is another office's: a breach is cured by a later act "
        + "of the same office. Nothing was written.", { determination: t.determination_id, cure: c.determination_id });
    /* END DEC-49 REGION is-cure-same-office */
    const td = Conformance.#actDates(t), cd = Conformance.#actDates(c);
    const known = td.length && cd.length && td.every(Boolean) && cd.every(Boolean);
    const tds = td.filter((d) => d !== null), cds = cd.filter((d) => d !== null);   // when known, each list whole
    const later = known && cds.reduce((a, b) => (a < b ? a : b)) > tds.reduce((a, b) => (a > b ? a : b));
    /* DEC-49 REGION is-cure-later */
    if (!later)
      return refusal("CURE_NOT_LATER", known
        ? "the act named as the cure is not after the act it would cure, by the dates the record holds. Nothing was written."
        : "the order of the two acts is undetermined: the date of one of them is not known, so the cure is not shown to "
          + "be later. Nothing was written.", { determination: t.determination_id, cure: c.determination_id,
                                                 order: known ? "not_later" : "undetermined" });
    /* END DEC-49 REGION is-cure-later */
    const standing = this.#standingLink(t.determination_id, standard);
    /* DEC-49 REGION is-cure-unlinked */
    if (standing)
      return refusal("CURE_LINKED", `${standing.link_id} already names a cure of ${t.determination_id} against ${standard}. `
        + "End it first, saying why. Nothing was written.", { link: standing.link_id, determination: t.determination_id,
                                                             standard });
    /* END DEC-49 REGION is-cure-unlinked */
    return null;
  }

  /* R36: the link standing for a determination and standard (appended and not ended), or null. */
  /** @param {string} determination @param {string | null} standard @returns {CureRow | null} */
  #standingLink(determination, standard) {
    return /** @type {CureRow | null} this module's own row */ (this.#one(`SELECT * FROM determination_cures c WHERE c.determination_id=? AND c.standard_id=? AND NOT EXISTS
                      (SELECT 1 FROM determination_cure_ends e WHERE e.link_id=c.link_id) ORDER BY c.link_id DESC LIMIT 1`,
                     determination, standard));
  }

  /** R36: a member records that the live determination `cure` is the curing act of `determination`'s noncompliant
   *  outcome for `standard`. Refusals in R36's order, each writing nothing; the link is appended, never edited. */
  /* Its answer is left unstated (the conversion's ARCH rule): stated, `CureLinked | Refusal`, the module's tests read it
     without narrowing, which only a run-time change to them would add. */
  /** @param {CureLinkInput} [input] */
  cureLink({ determination = null, standard = null, cure = null, reason = undefined, author = null, viewer = null } = {}) {
    const v = viewer ?? author;
    const byMachine = this.#refuseCureMachine(author);
    if (byMachine) return byMachine;
    const t = this.#seen(determination, v);
    if (!t) return noSuchDetermination(str(determination));
    const c = this.#seen(cure, v);
    if (!c) return noSuchDetermination(str(cure), { cure: str(cure) });
    const notJoined = this.#participantRefusal(t.project_id, author);
    if (notJoined) return notJoined;
    for (const x of [t, c]) {
      const by = this.#one(`SELECT superseded_by FROM determination_supersessions WHERE superseded=?`, x.determination_id);
      if (by) return determinationSuperseded(x.determination_id,
                                             this.#seen(by.superseded_by, v) ? by.superseded_by : null);
    }
    const memo = new Map();
    for (const x of [t, c]) {
      const causes = this.#voidCauses(x, memo);
      if (causes.length) return determinationVoided(x.determination_id, causes);
    }
    const sid = str(standard);
    const unfit = this.#cureRefusal(t, c, sid);
    if (unfit) return unfit;
    /** @type {string | null} */
    let why = null;
    if (reason !== undefined && reason !== null) {
      /* the optional reason, when given, is R7's form; a blank one is none */
      why = Conformance.#reason(reason);
      const bad = why === "" ? null : this.#reasonRefusal(why, "linking a cure", { determination: t.determination_id });
      if (bad) return bad;
      why = why || null;
    }
    const at = this.#when();
    /** @type {unknown} */
    let id = null;
    this.record.transact(() => {
      id = allocated(this.record.allocId("CURE", at.slice(0, 4)));
      this.sql.exec(`INSERT INTO determination_cures (link_id, determination_id, standard_id, cure_id, reason, by, at)
                     VALUES (?,?,?,?,?,?,?)`, id, t.determination_id, sid, c.determination_id, why, str(author), at);
      return { ok: true };
    });
    return unstated({ ...this.curesOf({ determination: t.determination_id, standard: sid, viewer: v }), link: id, wrote: true });
  }

  /* R7, R23, R36: a reason as given: trimmed text, "" when absent, null when not text. */
  /** @param {unknown} reason @returns {string | null} */
  static #reason(reason) { return typeof reason === "string" ? reason.trim() : reason == null ? "" : null; }

  /* R7, R23, R36: the one site of this module's reason codes: an absent reason is `CONFORMANCE_NO_REASON`, one over
     REASON_MAX characters or not text `CONFORMANCE_BAD_REASON` (N233, K264; never progressions' NO_REASON/BAD_REASON).
     `why` is `#reason`'s answer; `act` names the act in the detail. */
  /** @param {string | null} why @param {string} act @param {Obj} extra @returns {Refusal | null} */
  #reasonRefusal(why, act, extra) {
    /* DEC-49 REGION is-reason-given */
    if (why === "")
      return refusal("CONFORMANCE_NO_REASON", `${act} says why; this names no reason. Nothing was written.`,
        { ...extra, max: REASON_MAX });
    /* END DEC-49 REGION is-reason-given */
    /* DEC-49 REGION is-reason-stated */
    if (why === null || why.length > REASON_MAX)
      return refusal("CONFORMANCE_BAD_REASON", `${act} says why, as text of at most ${REASON_MAX} characters. Nothing was `
        + "written.", { ...extra, max: REASON_MAX });
    /* END DEC-49 REGION is-reason-stated */
    return null;
  }

  /** R36: a member ends a cure link, saying why (R7's reason). The ending is appended; the link stays readable. A link
   *  absent or on a determination the viewer may not see answers through `noSuchDetermination`; one already ended
   *  answers its ending and writes nothing. */
  /* Its answer is left unstated (the conversion's ARCH rule): stated, `CureUnlinked | Refusal`, the module's tests read it
     without narrowing, which only a run-time change to them would add. */
  /** @param {CureUnlinkInput} [input] */
  cureUnlink({ link = null, reason = undefined, author = null, viewer = null } = {}) {
    const v = viewer ?? author;
    const byMachine = this.#refuseCureMachine(author);
    if (byMachine) return byMachine;
    const l = str(link) ? /** @type {CureRow | null} this module's own row */ (this.#one(`SELECT * FROM determination_cures WHERE link_id=?`, str(link))) : null;
    const t = l ? this.#seen(l.determination_id, v) : null;
    if (!l || !t) return noSuchDetermination(null, { link: str(link) });
    const notJoined = this.#participantRefusal(t.project_id, author);
    if (notJoined) return notJoined;
    const why = Conformance.#reason(reason);
    const bad = this.#reasonRefusal(why, "ending a cure link", { link: l.link_id });
    if (bad) return bad;
    const ended = /** @type {CureEndRow | null} this module's own row */ (this.#one(`SELECT * FROM determination_cure_ends WHERE link_id=?`, l.link_id));
    if (ended) return { ok: true, wrote: false, link: l.link_id, ended: endedView(ended) };
    const at = this.#when();
    this.record.transact(() => {
      this.sql.exec(`INSERT INTO determination_cure_ends (link_id, determination_id, cure_id, reason, by, at)
                     VALUES (?,?,?,?,?,?)`, l.link_id, l.determination_id, l.cure_id, why, str(author), at);
      return { ok: true };
    });
    return unstated({ ok: true, wrote: true, link: l.link_id,
             ended: endedView(/** @type {CureEndRow} this module's own row, written above */ (this.#one(`SELECT * FROM determination_cure_ends WHERE link_id=?`, l.link_id))) });
  }

  /* R37: one link as answered, its cure's standing read now (superseded or void: not standing, with why). */
  /** @param {CureRow} l @param {unknown} viewer @param {Memo} memo @returns {CureLinkView} */
  #linkView(l, viewer, memo) {
    const c = /** @type {DeterminationRow | null} this module's own row */ (this.#one(`SELECT * FROM determinations WHERE determination_id=?`, l.cure_id));
    const by = this.#one(`SELECT superseded_by FROM determination_supersessions WHERE superseded=?`, l.cure_id);
    const causes = c ? this.#voidCauses(c, memo) : [];
    const why = !c ? word("conformance.curing_determination_held") : by ? word("conformance.curing_determination_superseded")
      : causes.length ? word("conformance.curing_determination_void") : null;
    if (why) return { link: l.link_id, cure: l.cure_id, standard: l.standard_id, by: l.by, at: l.at, reason: l.reason ?? null,
                      cure_standing: !why, cure_why: why };
    return { link: l.link_id, cure: l.cure_id, standard: l.standard_id, by: l.by, at: l.at, reason: l.reason ?? null,
             cure_standing: !why };
  }

  /* R9, R37: `cured_by` (per standard, the standing link and the ended ones) and `cures` (the standing links naming this
     determination as the cure), as `viewer` may see them: a link whose other determination the viewer may not see is
     withheld whole (R24). */
  /** @param {string} did @param {unknown} viewer @param {Sight} seen @param {string | null} [standard]
   *  @returns {{cured_by: CuredBy[], cures: CureNaming[]}} */
  #curesRead(did, viewer, seen, standard = null) {
    /** @type {Memo} */
    const memo = new Map();
    const stds = /** @type {readonly {standard_id: string}[]} this module's own rows */ (this.#rows(`SELECT standard_id FROM determination_standards WHERE determination_id=? ORDER BY ord LIMIT ?`,
                            did, LIMITS.standards)).map((x) => x.standard_id)
      .filter((sid, i, a) => a.indexOf(sid) === i && (!standard || sid === standard) && seen.sees(sid));
    const links = /** @type {readonly CureLinkRow[]} this module's own rows */ (this.#rows(`SELECT c.*, e.reason AS end_reason, e.by AS end_by, e.at AS end_at FROM determination_cures c
                              LEFT JOIN determination_cure_ends e ON e.link_id=c.link_id WHERE c.determination_id=?
                              ORDER BY c.link_id LIMIT 1000`, did));
    /** @param {string} id */
    const visible = (id) => { const ok = !!this.#seen(id, viewer); if (!ok) seen.withheld = true; return ok; };
    const cured_by = stds.map((sid) => {
      const mine = links.filter((l) => l.standard_id === sid && visible(l.cure_id));
      const standing = mine.find((l) => !l.end_at);
      return { standard: sid, link: standing ? this.#linkView(standing, viewer, memo) : null,
               ended: mine.filter((l) => l.end_at).map((l) => ({ ...this.#linkView(l, viewer, memo),
                 ended: { reason: l.end_reason, by: l.end_by, at: l.end_at } })) };
    });
    const cures = /** @type {readonly CureRow[]} this module's own rows */ (this.#rows(`SELECT * FROM determination_cures c WHERE c.cure_id=? AND NOT EXISTS (SELECT 1 FROM
                               determination_cure_ends e WHERE e.link_id=c.link_id) ORDER BY c.link_id LIMIT 1000`, did))
      .filter((l) => visible(l.determination_id))
      .map((l) => ({ link: l.link_id, determination: l.determination_id, standard: l.standard_id, by: l.by, at: l.at }));
    return { cured_by, cures };
  }

  /** R37: per standard of `determination` (or the one named), the standing cure link or null, and the ended links
   *  apart with their reasons; a cure the viewer may not see is withheld whole (R24). Writes nothing. */
  /* Its answer is left unstated (the conversion's ARCH rule): stated, `CuresAnswer | NoSuchDetermination`, the module's tests read it
     without narrowing, which only a run-time change to them would add. */
  /** @param {CuresQuery} [query] */
  curesOf({ determination = null, standard = null, viewer = null } = {}) {
    const r = this.#seen(determination, viewer);
    if (!r) return noSuchDetermination(str(determination));
    const seen = this.#sight(viewer);
    const { cured_by, cures } = this.#curesRead(r.determination_id, viewer, seen, str(standard));
    return unstated(seen.mark({ ok: true, determination: r.determination_id, standards: cured_by, cures }));
  }

  /* ===================================================================== *
   * R10: the notice reevaluation gives (its R8); R13, R17: the step promotion runs
   * ===================================================================== */

  /** R10: reevaluation's `onBasisChanged` listener. A finding's move flags every determination pinning it; a passage's
   *  newer capture (affected or undetermined) flags every determination whose act it evidences. Recorded once; the
   *  determination itself is not touched. */
  /** @param {unknown} event reevaluation's notice (its R8) @returns {{flagged: number}} */
  basisChanged(event) {
    if (!isObj(event) || !str(event.subject)) return { flagged: 0 };
    const kind = event.kind === "passage" ? "passage" : "finding";
    if (kind === "passage" && !has(["affected", "undetermined"], event.affects)) return { flagged: 0 };
    const subject = str(event.subject);
    const ids = kind === "finding"
      ? /** @type {readonly OfDetermination[]} this module's own rows */ (this.#rows(`SELECT DISTINCT determination_id FROM determination_findings WHERE finding_id=?
                    ORDER BY determination_id LIMIT 1000`, subject))
      : /** @type {readonly OfDetermination[]} this module's own rows */ (this.#rows(`SELECT d.determination_id FROM determinations d, json_each(d.act_evidence) e WHERE e.value=?
                    ORDER BY d.determination_id LIMIT 1000`, subject));
    const at = this.#when();
    const source = str(event.source) ?? (kind === "passage" ? "newer_capture" : "changed");
    const since = str(event.since) ?? "";
    const detail = typeof event.detail === "string" ? event.detail.slice(0, 500) : null;
    this.record.transact(() => {
      for (const { determination_id } of ids)
        this.sql.exec(`INSERT INTO determination_flags (determination_id, kind, subject, source, since, detail, at)
                       VALUES (?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`, determination_id, kind, subject, source, since,
                      detail, at);
      return { ok: true };
    });
    return { flagged: ids.length };
  }

  /** R13, R17 (promotion R39): a determination is written only by `determine`, and never revised: any other promotion
   *  of a `determination` (a raw `op=promote`, a revision) is refused. A migration replay is not asked. */
  /** @param {StepContext} c the promotion's context @returns {ConformanceRefusal & {bundleId: string} | null} */
  check(c) {
    const type = normalizeType(c && c.promotedType);
    if (type !== "determination" || c.replay || this.#writing.has(c.bundleId)) return null;
    /* DEC-49 REGION is-determination-act */
    return refusal("DETERMINATION_ONLY_BY_ITS_ACT", "a determination is recorded by the determination act and never "
      + "revised: a correction is a new determination that supersedes it. Nothing was written.",
      { bundleId: c.bundleId ?? null });
    /* END DEC-49 REGION is-determination-act */
  }
}

/* R3, R27: a `why` in words. A reason is `{key, vars}` (events R54, civil-time's), drawn by its key through the word
   table; a string is already words; nothing is never `[object Object]`. */
/** @param {unknown} why @returns {string} */
function reasonText(why) {
  if (typeof why === "string") return why;
  if (isObj(why) && typeof why.key === "string") {
    try { return word(why.key, unstated(why.vars ?? {})); } catch { return civilReasonText(unstated(why)); }
  }
  return "";
}

/* R27 (DEC-145 (2)): a standard's bindingness on the body in the members' words. */
/** @param {unknown} binds @param {unknown} bodyLabel @returns {string} */
function bindingLabel(binds, bodyLabel) {
  if (binds === true) return `Standard · binds ${bodyLabel}`;
  if (binds === false) return word("standard.binding.benchmark", { body: String(bodyLabel) });
  return word("standard.binding.unknown", { body: String(bodyLabel) });
}

/* R27: a determination's standard's bindingness as recorded (a row written before T35 read none: undetermined). */
/** @param {StandardRow} s @returns {{body: string | null, binds: unknown, binds_why: unknown, binds_rests_on: unknown[], label: string | null}} */
function bindingRead(s) {
  if (s.binds == null) return { body: null, binds: "undetermined", binds_why: BINDS_NOT_READ, binds_rests_on: [], label: null };
  const binds = safeJson(s.binds, "undetermined");
  const basis = /** @type {StoredBasis} this module's own JSON, as `#write` stores it */ (safeJson(s.binds_basis, {}) || {});
  return { body: s.body ?? null, binds, binds_why: basis.why ?? null,
           binds_rests_on: Array.isArray(basis.rests_on) ? basis.rests_on : [],
           label: str(basis.label) ?? bindingLabel(binds, s.body ?? "the body") };
}

/* R1, R27, R29: one comparison row as answered: a `diverges` against a benchmark says so (`reading_says`); a measure
   is answered with its calculation's result, denominator, population and derivation as held. */
/** @param {ComparisonRowRow} x @param {unknown} binds @param {Sight} seen @returns {RowAnswer} */
function rowRead(x, binds, seen) {
  const measure = /** @type {StoredMeasure | null} this module's own JSON, as `#write` stores it */ (safeJson(x.measure, null));
  const says = readingSays(x.reading, binds);
  return { requires: x.requires, did: measure ? { calc: measure.calc, result_key: measure.result_key } : x.did,
           reading: x.reading, ...(says ? { reading_says: says } : {}), ...(measure ? { measure } : {}),
           content: seen.contents(safeJson(x.content, [])) };
}

/* R27: a row's reading as answered: `diverges` against a benchmark is "below the benchmark", never a breach. */
/** @param {unknown} reading @param {unknown} binds @returns {string | null} */
const readingSays = (reading, binds) => (binds === false && reading === "diverges" ? BELOW_BENCHMARK : null);

/* R19, R20: each code's fixed fields; a caller's `extra` adds its own and never replaces one of these. */
const NO_SUCH_DETERMINATION_DETAIL = "no determination answers to that id here. One you may not see is answered exactly "
  + "as one that does not exist, so this is not a hint either way.";
const DETERMINATION_SUPERSEDED_DETAIL = "that determination has been superseded, and a determination is superseded once "
  + "and not acted on once superseded. The one that superseded it is the determination to use.";
const NO_SUCH_DETERMINATION_FIXED = ["ok", "reason", "code", "check", "translation", "determination", "detail"];
const DETERMINATION_SUPERSEDED_FIXED = [...NO_SUCH_DETERMINATION_FIXED, "superseded_by"];
/** @param {unknown} v @returns {string | null} */
const asId = (v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null);
/** @param {unknown} extra @param {readonly string[]} fixed @returns {{[key: string]: unknown}} */
function ownFields(extra, fixed) {
  try {
    return extra && typeof extra === "object" && !Array.isArray(extra)
      ? Object.fromEntries(Object.entries(extra).filter(([k]) => !fixed.includes(k))) : {};
  } catch { return {}; }
}

/** R19 (N309, K275): the one answer to "no determination the caller may see answers to `determinationId`", absent and
 *  unseen alike (R9, R15). Every module that answers this condition answers through it; it writes nothing and never
 *  throws. `determination` is the id as asked (null when none); `detail` is fixed, the same for every caller. */
/** @typedef {{ok: false, reason: "NO_SUCH_DETERMINATION", code: "NO_SUCH_DETERMINATION", check: string,
 *    translation: string | undefined, determination: string | null, detail: string, [member: string]: unknown}} NoSuchDetermination */
/** @param {unknown} determinationId the id as asked @param {unknown} [extra] a caller's own fields, beside the fixed ones
 *  @returns {NoSuchDetermination} */
export function noSuchDetermination(determinationId, extra = null) {
  const own = ownFields(extra, NO_SUCH_DETERMINATION_FIXED);
  /* DEC-49 REGION is-determination-seen */
  const row = CONFORMANCE_CHECKS.NO_SUCH_DETERMINATION;
  return { ok: false, reason: "NO_SUCH_DETERMINATION", code: "NO_SUCH_DETERMINATION", check: row.check,
           translation: row.translation, determination: asId(determinationId), ...own,
           detail: NO_SUCH_DETERMINATION_DETAIL };
  /* END DEC-49 REGION is-determination-seen */
}

/** R20 (N309, N312, K275): the one answer to "the determination `determinationId` names has been superseded" (not live,
 *  R10). `superseded_by` is the determination that superseded it, as the caller passes it (null when the caller cannot
 *  read it). R7's second supersession and every later module's act on a superseded determination answer through it; it
 *  writes nothing and never throws. */
/** @typedef {{ok: false, reason: "DETERMINATION_SUPERSEDED", code: "DETERMINATION_SUPERSEDED", check: string,
 *    translation: string | undefined, determination: string | null, superseded_by: string | null, detail: string,
 *    [member: string]: unknown}} DeterminationSuperseded */
/** @param {unknown} determinationId @param {unknown} [supersededBy] @param {unknown} [extra] a caller's own fields
 *  @returns {DeterminationSuperseded} */
export function determinationSuperseded(determinationId, supersededBy = null, extra = null) {
  const own = ownFields(extra, DETERMINATION_SUPERSEDED_FIXED);
  /* DEC-49 REGION is-determination-live */
  const row = CONFORMANCE_CHECKS.DETERMINATION_SUPERSEDED;
  return { ok: false, reason: "DETERMINATION_SUPERSEDED", code: "DETERMINATION_SUPERSEDED", check: row.check,
           translation: row.translation, determination: asId(determinationId), superseded_by: asId(supersededBy),
           ...own, detail: DETERMINATION_SUPERSEDED_DETAIL };
  /* END DEC-49 REGION is-determination-live */
}

/* R33: a void determination's fixed sentence. */
const DETERMINATION_VOID_DETAIL = "that determination reads undetermined: a finding it rests on no longer stands. It is not "
  + "acted on until a member supersedes it with a determination resting on findings that stand.";
const DETERMINATION_VOID_FIXED = [...NO_SUCH_DETERMINATION_FIXED, "causes"];

/** R33 (T45): the one answer to "the determination `determinationId` names is void" (a finding it rests on no longer
 *  stands). `causes` as R9 answers them (a list; anything else is answered as none given). Every later act that refuses
 *  a void determination answers through it; it writes nothing and never throws. */
/** @typedef {{ok: false, reason: "DETERMINATION_VOID", code: "DETERMINATION_VOID", check: string,
 *    translation: string | undefined, determination: string | null, causes: unknown[], detail: string,
 *    [member: string]: unknown}} DeterminationVoid */
/** @param {unknown} determinationId @param {unknown} [causes] R9's causes; anything but a list is none given
 *  @param {unknown} [extra] a caller's own fields @returns {DeterminationVoid} */
export function determinationVoided(determinationId, causes = null, extra = null) {
  const own = ownFields(extra, DETERMINATION_VOID_FIXED);
  /** @type {unknown[]} */
  let list = [];
  try { list = Array.isArray(causes) ? causes.slice(0, LIMITS.findings * 4) : []; } catch { list = []; }
  /* DEC-49 REGION is-determination-standing */
  const row = CONFORMANCE_CHECKS.DETERMINATION_VOID;
  return { ok: false, reason: "DETERMINATION_VOID", code: "DETERMINATION_VOID", check: row.check,
           translation: row.translation, determination: asId(determinationId), causes: list, ...own,
           detail: DETERMINATION_VOID_DETAIL };
  /* END DEC-49 REGION is-determination-standing */
}

/* R36: a link's ending as answered. */
/** @param {Ended} e @returns {Ended} */
const endedView = (e) => ({ reason: e.reason, by: e.by, at: e.at });

/* R18: the one "no such comparison" answer, absent, unseen and another project's alike. */
/** @param {unknown} id @returns {ConformanceRefusal & {proposal: string | null}} */
function refuseNoSuchComparison(id) {
  /* DEC-49 REGION is-comparison-seen */
  return refusal("NO_SUCH_COMPARISON", "no comparison answers to that id in this project. One you may not see answers "
    + "exactly as one that does not exist. Nothing was written.", { proposal: str(id) });
  /* END DEC-49 REGION is-comparison-seen */
}

/* R3, R17: the act event's `when` in words, as the author read it. */
/** @param {unknown} w @param {unknown} why @returns {string} */
function whenWords(w, why) {
  if (w === null || w === undefined) return `placed nowhere${why ? ` (${oneLine(reasonText(why))})` : ""}`;
  if (!isObj(w)) return `its date undetermined${why ? ` (${oneLine(reasonText(why))})` : ""}`;
  if (w.precision === "upper_bound") return `on or before ${w.value}${w.zone ? ` (${w.zone})` : ""}`;
  return `${w.precision === "day" || w.precision === "edtf" ? "in" : "at"} ${w.value}${w.zone ? ` (${w.zone})` : ""}`;
}

/* R17: the determination's own document, the record's word on it, as promotion stores it (history, audit, export). Its
   front matter carries the core fields every record document states; its body states every part in words. */
/** The parts a determination's document states (R17). @typedef {{id: unknown, project: string | null, act: Act & {id: string},
 *    pins: Pin[], standards: StandardRead[], rows: ComparisonRow[], questions: QuestionWritten[], sup: Supersession,
 *    proposal: string | null, cause?: Cause | null, author: string | null, at: string}} DeterminationDocParts */
/** @param {DeterminationDocParts} parts @returns {string} the document, as promotion stores it */
export function determinationDoc({ id, project, act, pins, standards, rows, questions, sup, proposal, cause = null, author,
                                   at }) {
  const title = `Determination: the ${oneLine(act.kind ?? "act")} ${act.event}`;
  const lines = ["---", `id: ${id}`, "object_type: determination", "schema: determination@1", `title: ${q(title)}`,
    "current_state: recorded", "prior_state: null", `created: ${q(at)}`, `last_updated: ${q(at)}`,
    `project: ${project}`, `act_id: ${act.id}`, `act_event: ${act.event}`, `author: ${q(author)}`,
    ...(sup && sup.prev ? [`supersedes: ${sup.prev.determination_id}`] : []),
    ...(proposal ? [`drew_on: ${proposal}`] : []),
    "produced_by:", "  mode: human", "  capability_tier: session", "references: []", "state_history: []",
    "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []", "---", "",
    "## Act", "", word("conformance.the", { kind: String(oneLine(act.kind ?? "act")), event: String(act.event), when: String(whenWords(act.when, act.why)) }), "",
    word("conformance.done_office_shown", { role: String(oneLine(act.actor.role)), body: String(oneLine(act.actor.body)), entity_id: String(act.actor.entity_id ? ` (${act.actor.entity_id})` : ` (${NO_OFFICE_ENTITY})`), evidence: String(act.evidence.join(", ")) }), "",
    word("conformance.standards_outcomes"), "",
    ...standards.map((s) => `- ${s.standard}: ${s.outcome}${s.label ? ` (${oneLine(s.label)})` : ""}${s.in_force === "undetermined"
      ? ` (whether it was in force is undetermined: ${oneLine(s.in_force_why)})` : ""}`), "",
    "## Comparison", "",
    ...rows.map((r) => {
      const binds = standards.find((s) => s.standard === r.standard)?.binds;
      return word("conformance.requires_done_reading", { standard: String(r.standard), requires: String(oneLine(r.requires)), did: String(oneLine(r.did)), measure: String(r.measure ? ` (${r.measure.calc}${r.measure.result_key ? `, result ${r.measure.result_key}` : ""})` : ""), reading_says: String(readingSays(r.reading, binds) ?? r.reading), content: String(r.content.length ? ` Shown by: ${r.content.join(", ")}.` : "") });
    }), "",
    "## Findings", "",
    ...pins.map((p) => word("conformance.pinned_edition", { finding: String(p.finding), case: String(p.case), edition: String(p.edition), version_sha: String(p.version_sha ? ` (${p.version_sha})` : "") })),
    "", "## Open Questions", "",
    ...(questions.length ? questions.map((x) => `- ${oneLine(x.question)} (${x.inquiry})`) : ["None."]), "",
    "## Cause", "", ...(cause ? [oneLine(cause.statement), "", `Shown by: ${cause.evidence.join(", ")}.`]
                                : [`${CAUSE_NOT_ESTABLISHED[0].toUpperCase()}${CAUSE_NOT_ESTABLISHED.slice(1)}.`]), "",
    ...(sup && sup.prev ? ["## Supersedes", "", `${sup.prev.determination_id}: ${oneLine(sup.reason)}`, ""] : []),
    "## Session Log", "", `### Session ${at} | Determined | ${oneLine(author)}`,
    word("conformance.changes_determination_recorded", { project: String(project) }), ""];
  return lines.join("\n");
}

/** @type {WeakMap<ConformanceHost, Conformance>} */
const instances = new WeakMap();

/** K61: the one instance per host. At creation: its tables, their purge declaration (K23), its step with promotion
 *  (R13, R17) and its listener with reevaluation (R10).
 *  @param {ConformanceHost} host the Durable Object's `ctx` @param {ConformanceOfDeps | null} [deps] read on the first call
 *  for that host only @returns {Conformance} the same instance for every caller over one host */
export function conformanceOf(host, deps) {
  let c = instances.get(host);
  if (!c) {
    /** @type {ConformanceOfDeps} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host, { record, membership });
    const made = new Conformance({ ...d, host, storage, record, membership, promotion });
    c = made;
    instances.set(host, made);
    made.migrate();
    record.declarePurge("conformance", unstated(CONFORMANCE_TABLES));
    promotion.registerStep("conformance", { check: (x) => made.check(x) });
    made.reevaluation.onBasisChanged("conformance", /** @param {unknown} e */ (e) => made.basisChanged(e));
  }
  return c;
}

/** Which purge declaration names one of this module's tables (record-core R21: each owner declares its own). */
/** @param {string | {name?: unknown} | null | undefined} t a table purge names: its name, or its entry @returns {boolean} */
export function conformanceOwns(t) {
  const name = typeof t === "string" ? t : t && t.name;
  return CONFORMANCE_TABLES.some((x) => x.name === name);
}

/** The module's ops (K3), as entries of the plane's op map (`plane`'s store, `src/plane/store.mjs`, spreads them).
 *  `author`, `viewer` are the control plane's stamps, read from the query after the body, so a caller's own copy never
 *  wins. */
/** The ops' table (K3): each op's arm, answering as the method it calls answers. `determine`, `determination` and
 *  `comparisonpropose` answer what their methods answer, left unstated until events states its event read and
 *  `noSuchEvent`.
 *  @typedef {{determine: () => unknown, determination: () => unknown, determinations: () => DeterminationsPage | Refusal,
 *    curelink: () => CureLinked | Refusal, cureunlink: () => CureUnlinked | Refusal,
 *    cures: () => CuresAnswer | NoSuchDetermination, comparisonpropose: () => unknown,
 *    comparison: () => ComparisonAnswer | (ConformanceRefusal & {proposal: string | null}),
 *    comparisonfacts: () => FactsAnswer | ContradictionTaken | Refusal}} ConformanceOpsTable */
/** The request's URL, whose query the arms read. @typedef {{searchParams: {get(name: string): string | null}}} OpsUrl */
/** @param {Conformance} c the instance the arms call @param {OpsUrl} url the request, carrying the control plane's stamps
 *  @param {unknown} body the request's body, as the door parsed it @returns {ConformanceOpsTable} */
export function conformanceOps(c, url, body) {
  /** @param {string} k */
  const qp = (k) => url.searchParams.get(k);
  /* the op's own request body, as JSON carries it (R2: this module's own door) */
  const b = /** @type {DeterminationInput & ComparisonInput} */ (body && typeof body === "object" ? body
    : /** @type {DeterminationInput & ComparisonInput} */ ({}));
  const stamped = { author: qp("author"), viewer: qp("viewer") };
  return {
    determine: () => c.determine({ ...b, author: stamped.author, viewer: stamped.viewer }),
    determination: () => c.determinationRead({ id: qp("id") ?? b.id, viewer: qp("viewer") }),
    determinations: () => c.determinationsFor({ project: qp("project"), act: qp("act"), standard: qp("standard"),
                                                finding: qp("finding"), outcome: qp("outcome"), live: qp("live"),
                                                void: qp("void"),
                                                after: qp("after"), limit: qp("limit"), viewer: qp("viewer") }),
    /* R36, R37 (T45): the cure link, its ending and its read */
    curelink: () => c.cureLink({ determination: b.determination ?? qp("determination"), standard: b.standard ?? qp("standard"),
                                 cure: b.cure ?? qp("cure"), reason: b.reason, author: stamped.author, viewer: stamped.viewer }),
    cureunlink: () => c.cureUnlink({ link: b.link ?? qp("link"), reason: b.reason, author: stamped.author, viewer: stamped.viewer }),
    cures: () => c.curesOf({ determination: qp("determination") ?? b.determination, standard: qp("standard") ?? b.standard ?? null,
                             viewer: qp("viewer") }),
    comparisonpropose: () => c.comparisonPropose({ ...b, proposer: qp("author"), viewer: qp("viewer") }),
    comparison: () => c.comparisonRead({ id: qp("id") ?? b.id, viewer: qp("viewer") }),
    comparisonfacts: () => c.comparisonFacts({ contradiction: qp("contradiction") ?? b.contradiction ?? null,
                                               standardSide: qp("standardSide") ?? b.standardSide ?? null,
                                               viewer: qp("viewer") }),
  };
}

/* R42 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/** An op's declaration (op-declarations R80). @typedef {{classes: string[], mutating: boolean, weight: string, description: string,
 *    fields: {accepts: string[], requires: string[]}}} DeclaredOp */
/** @type {Readonly<{determine: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  determine: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("conformance.declared.determine", "act-directed: a member determines a government act against named standards on published findings, keyed by (project, act); writes a CONF- bundle"),
    fields: { accepts: ["project","act","findings","standards","rows","questions","supersedes","reason","proposal","cause"], requires: ["project","act","findings","standards","rows"] } },
});
