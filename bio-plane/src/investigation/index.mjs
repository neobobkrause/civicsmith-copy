// @ts-check
/* investigation (layer 7; T41-33, N820; D1, D15, D16, D19, D20, D27, D30, D48, H27, H28): a project's own working
 * material over its steps and objective. It publishes nothing and writes only its own tables (R10).
 *
 *   milestoneSet, milestoneRevise, milestoneRemove, milestoneItemRemove,   milestones, their state derived on read, and
 *   milestonesOf, milestonesOverdue, milestoneReminder (R1–R5)            the one notice each overdue one gives
 *   reportDraft, reportKeep, reportsOf (R6–R9)                            status reports, drafted by code from the record
 *   interviewForm, interviewKeep, interviewOf (R11–R13)                   the intake interview, kept as narrative
 *   narrativeClaim, claimFindStep, claimFound, claimsOf (R14, R15)        a remembered claim, turned into something to find
 *   firsthandAccount (R16)                                                a member who was there: provenance's testimony
 *   planPropose, planProposals, planAccept (R20)                          the assistant's planning proposals, accepted
 *   quietState, quietPrompts, projectWatch, projectCloseWithGaps,         when the work goes quiet, and where the evidence
 *   watchedProjects, watchArrival, projectStanding (R17–R19)              stands
 *   projectClose (R24)                                                    the owner's close, quiet or not
 *   check (R12)                                                           registered with `promotion`
 *
 * SHAPE (K61). `investigationOf(host, deps)` answers the one instance per host; making it creates and declares the
 * tables (R10) and registers the leg check with `promotion` (its R39). `deps` may give `record`, `membership`,
 * `promotion`, `steps`, `legEarning`, `inquiry`, `basisVersions`, `intent`, `captureRequests`, `provenance` (each
 * otherwise its factory on the same host, reached on first use), `view` (the active jurisdiction view, whose
 * `time_zone` gives the local day), `now` (a clock answering an ISO instant) and `personWarning` (a stand-in for
 * inquiry R59's test, for a test).
 *
 * A viewer, and every act's `by`, is the control plane's stamp; an absent one fails closed. Every act here has a path
 * by hand that needs no AI (R21): the assistant only proposes (`planPropose`, a proposed find step, a drafted
 * interview), and a member's act takes it up. Every refusal is `{ok: false, reason, code, check, translation, detail}`
 * and writes nothing. */
import { isMachineIdentity, ACCEPTANCE_FORMS, acceptanceRecord, lawProposalState, sha256HexSync, isStepId }
  from "../record-grammar/index.mjs";
import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, noSuchProject, listenerRefusal } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { legEarningOf } from "../leg-earning/index.mjs";
import { inquiryOf, personWarning as inquiryPersonWarning } from "../inquiry/index.mjs";
import { basisVersionsOf } from "../basis-versions/index.mjs";
import { captureRequestsOf } from "../capture-requests/index.mjs";
import { stepsOf } from "../steps/index.mjs";
import { INTAKE_QUESTIONS } from "../skilldoctrine.mjs";
import { intentOf, CLOSED_REASONS } from "../intent/index.mjs";
import { localDay, isCalendarDate } from "../civil-time/index.mjs";
import { combine as combineProfiles, governingZone } from "../../../jurisdictions/index.mjs";
import { INVESTIGATION_SCHEMA, INVESTIGATION_TABLES } from "./schema.mjs";
import { INVESTIGATION_CHECKS } from "./checks.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @import { RecordCore, SqlValue, Row, MintExhausted } from "../record-core/index.mjs" */
/** @import { Acceptance } from "../record-grammar/index.mjs" */
/** @import { PromoteAnswer } from "../promotion/index.mjs" */
/** @import { ProposalState } from "../record-grammar/labels.mjs" */
/** @import { Membership, ExistenceRefusal, NoSuchProjectRefusal, NotTheOwnerRefusal, RowRefusal } from "../membership/index.mjs" */
/** @import { Steps, StepsRefusal, StepView, StepPage } from "../steps/index.mjs" */
/** @import { LegEarning, BasisLegRow, BasisAnswer } from "../leg-earning/index.mjs" */
/** @import { PersonWarning, PersonFact, QuestionWaits, DocumentWaits } from "../inquiry/index.mjs" */
/** @import { BasisVersions, ProjectQuestion, ProjectQuestionsPage, ConclusionRecord, ConclusionRecordEntry } from "../basis-versions/index.mjs" */
/** @import { CaptureRequests, RequestPage } from "../capture-requests/index.mjs" */
/** @import { Intent } from "../intent/index.mjs" */
/** @import { InvestigationCode } from "./checks.mjs" */

export { INVESTIGATION_SCHEMA, INVESTIGATION_TABLES, INVESTIGATION_CHECKS };

/* ------------------------------------------------------------------ the kinds this module reads and answers */

/**
 * A plain object a caller hands an act or a read, or a value this module decodes from its own JSON: its fields are
 * checked here, each where it is read.
 * @typedef {{readonly [key: string]: unknown}} Fields
 */
/**
 * Who reads, or who acts (`by`): the control plane's stamp (`member:<id>`, a machine credential, `admin`), read here
 * and by membership; anything else is no one, and fails closed.
 * @typedef {unknown} Viewer
 */
/** A column's value as this module's own tables hand it back. @typedef {string | number | bigint | null} InvValue */
/** A row of the host's storage as SQL answers it, decoded only where this module reads its own tables. @typedef {{readonly [column: string]: InvValue}} InvColumns */
/**
 * The host's SQL handle, the part this module uses: `exec` runs one statement with its bindings and answers its rows;
 * `databaseSize`, where the host gives it, is read by the modules made over the same host.
 * @typedef {{exec: (query: string, ...bindings: unknown[]) => Iterable<InvColumns, undefined, undefined>, readonly databaseSize?: number}} InvSql
 */
/**
 * The host's storage: its SQL, and `transactionSync` where the host gives one, which the modules made over the same
 * host use; it holds no further `storage`.
 * @typedef {{sql: InvSql, transactionSync?: <T>(fn: () => T) => T, storage?: undefined}} InvStorage
 */
/**
 * What `investigationOf` is handed: a Durable Object's state, whose `storage` holds the SQL handle; the modules it is
 * made over are reached on the same host.
 * @typedef {{storage: InvStorage}} InvestigationHost
 */
/** The promotion instance `promotionOf` answers. @typedef {ReturnType<typeof promotionOf>} Promotion */
/** The provenance instance `provenanceOf` answers. @typedef {ReturnType<typeof provenanceOf>} Provenance */
/** The active jurisdiction view, the part the local day reads. @typedef {{readonly time_zone?: {readonly value?: unknown} | null | undefined}} ZoneView */
/** inquiry R59's test, as a test hands it in place of inquiry's own. @typedef {(args: {text: string, viewer: Viewer}) => PersonWarning | null | undefined} PersonWarningFn */
/**
 * The part of `basis-versions` this module reads (its R41 `projectQuestions`, R22 `conclusionRecordOf`).
 * @typedef {Object} BasisVersionsPart
 * @property {(args: {project?: unknown, after?: unknown, limit?: unknown}) => ProjectQuestionsPage} projectQuestions
 * @property {(projectId: unknown, inquiryId: unknown, viewer: unknown) => ConclusionRecord} conclusionRecordOf
 */
/**
 * The part of `inquiry` this module reads (its R55 `questionWaits`, R58 `documentWaits`).
 * @typedef {Object} InquiryPart
 * @property {(args: {question?: unknown, viewer?: unknown, asOf?: unknown}) => QuestionWaits} questionWaits
 * @property {(args: {questions?: unknown, viewer?: unknown}) => DocumentWaits} documentWaits
 * @property {(args: {text?: unknown, subject?: unknown, viewer?: unknown}) => PersonFact[]} [personFacts]
 */
/**
 * The part of `capture-requests` this module reads (its R23 `captureRequests`).
 * @typedef {{captureRequests: (filters: {run?: unknown, target?: unknown, state?: unknown, limit?: unknown, viewer?: unknown}) => RequestPage}} CaptureRequestsPart
 */
/**
 * The part of `intent` this module reads: `progress`, `gaps` and R7's `watchSet`. intent states no type for their
 * answers yet, so each is read here as stored data from another module would be.
 * @typedef {Object} IntentPart
 * @property {(args: {project: string, viewer: Viewer}) => unknown} progress
 * @property {(args: {project: string, viewer: Viewer}) => unknown} gaps
 * @property {(args: {project: string, after: string | null}) => unknown} watchSet
 */
/**
 * What `investigationOf` reads on its first call for a host: each module it uses (the real one on the same host when
 * not given), `view` (the active jurisdiction view), `now` (the clock, an ISO instant) and `personWarning` (a stand-in
 * for inquiry R59's test, for a test).
 * @typedef {Object} InvestigationDeps
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {Promotion} [promotion]
 * @property {Steps | null} [steps]
 * @property {LegEarning | null} [legEarning]
 * @property {InquiryPart | null} [inquiry]
 * @property {BasisVersionsPart | null} [basisVersions]
 * @property {IntentPart | null} [intent]
 * @property {CaptureRequestsPart | null} [captureRequests]
 * @property {Provenance | null} [provenance]
 * @property {(() => ZoneView | null | undefined) | null} [view]
 * @property {(() => string) | null} [now]
 * @property {PersonWarningFn | null} [personWarning]
 */
/**
 * What the class is made with: `investigationOf`'s deps, with the modules reached and the host.
 * @typedef {InvestigationDeps & {record: RecordCore, membership: Membership, promotion: Promotion, host?: InvestigationHost | null}} InvestigationParts
 */
/** steps R9's read of a step's products and looks, as it answers it. @typedef {{ok: true, step: string, products: {kind: string, id: string, by: string | null, at: string}[], looks: Row[]} | StepsRefusal} ProductsRead */

/* ---- this module's own rows, as its tables hold them (./schema.mjs) ---- */

/**
 * An `inv_milestones` row.
 * @typedef {Object} MilestoneRow
 * @property {number} milestone_id
 * @property {string} project_id
 * @property {string} name
 * @property {string} date
 * @property {string | null} removed_by
 * @property {string | null} removed_at
 * @property {string | null} removed_reason
 * @property {string} by_actor
 * @property {string} at
 */
/**
 * An `inv_milestone_items` row.
 * @typedef {Object} ItemRow
 * @property {number} item_id
 * @property {number} milestone_id
 * @property {string} project_id
 * @property {string} kind question | step
 * @property {string} ref
 * @property {string | null} removed_by
 * @property {string | null} removed_at
 * @property {string | null} removed_reason
 * @property {string} by_actor
 * @property {string} at
 */
/** An `inv_milestone_history` row, as a milestone's read takes it. @typedef {{act: string, detail_json: string | null, by_actor: string, at: string}} HistoryRow */
/** A reminder joined with its milestone (R3). @typedef {MilestoneRow & {seq: number, day: string}} ReminderRow */
/**
 * An `inv_reports` row.
 * @typedef {Object} ReportRow
 * @property {number} report_id
 * @property {string} project_id
 * @property {string | null} question_id
 * @property {string} text
 * @property {string} since
 * @property {number | null} corrects
 * @property {string} steps_json
 * @property {string} author
 * @property {string} at
 */
/**
 * An `inv_interviews` row.
 * @typedef {Object} InterviewRow
 * @property {number} interview_id
 * @property {string} project_id
 * @property {string} step_id
 * @property {string} answers_json
 * @property {string | null} acceptance_json
 * @property {string | null} run
 * @property {string | null} warning_json
 * @property {string} author
 * @property {string} at
 */
/**
 * An `inv_claims` row.
 * @typedef {Object} ClaimRow
 * @property {number} claim_id
 * @property {string} project_id
 * @property {string} source_json
 * @property {string} text
 * @property {string | null} about
 * @property {string | null} find_step
 * @property {number | null} find_proposal
 * @property {string | null} found_record
 * @property {string | null} found_by
 * @property {string | null} found_at
 * @property {string | null} warning_json
 * @property {string} author
 * @property {string} at
 */
/**
 * An `inv_plan_proposals` row.
 * @typedef {Object} PlanRow
 * @property {number} proposal_id
 * @property {string} project_id
 * @property {string} kind question | step
 * @property {string} text
 * @property {string | null} question_id
 * @property {string} run
 * @property {string} by_actor
 * @property {string} label_state
 * @property {string} status proposed | accepted | set_aside
 * @property {string | null} form
 * @property {string | null} acceptance_json
 * @property {string | null} made
 * @property {string | null} reason
 * @property {string | null} decided_by
 * @property {string | null} decided_at
 * @property {string} at
 */
/** An `inv_quiet_spells` row. @typedef {{spell_id: number, project_id: string, began_at: string, ended_at: string | null}} SpellRow */
/** A count `MAX(...)` answers over one of its tables, null when it holds none. @typedef {{id: number | null}} MaxRow */

/* ---- what this module answers ---- */

/**
 * The fields a refusal carries beside its row's, each the act's own.
 * @typedef {Object} RefusalFields
 * @property {ItemArg | string | null} [item]
 * @property {number | string | null} [milestone]
 * @property {string | null} [question]
 * @property {number | string} [corrects]
 * @property {number | string | null} [interview]
 * @property {number | string | null} [claim]
 * @property {number | string | null} [proposal]
 * @property {string | null} [run]
 * @property {string | null} [project]
 */
/**
 * Every refusal this module mints (Provides): its row's `check` and `translation`, a `detail`, and the act's fields.
 * @typedef {RefusalFields & {ok: false, reason: InvestigationCode, code: InvestigationCode, check: string, translation: string, detail: string}} InvestigationRefusal
 */
/** The refusal membership mints for a project an act names, handed on as it gives it (membership R44, R55, R122). @typedef {ExistenceRefusal<string> | NoSuchProjectRefusal<string | null> | NotTheOwnerRefusal | (RowRefusal & {project: string | null, act: string, needs: string})} ProjectRefusal */
/** A refusal this module answers: its own, or membership's for the project. @typedef {InvestigationRefusal | ProjectRefusal} Refusal */
/** A read that could not be made whole, so nothing was answered (R6). @typedef {{ok: false, reason: "UNDETERMINED", project: string | null, detail: string}} Undetermined */
/** What a registration is refused with (membership's check, relayed). @typedef {NonNullable<ReturnType<typeof listenerRefusal>>} ListenerRefusal */
/** A registration recorded. @typedef {{ok: true, module: string}} Registered */
/** R20: `ai-runs`' read of a run a machine credential holds: `{principal}` (the member viewer it acts for) or null; `by` is the act's stamp as the act was handed it. @typedef {(by: Viewer, run: string) => unknown} RunHolderFn */
/** R2: a later module's read of a project's own deferral or dismissal of a question. @typedef {(args: {project: string, question: string}) => unknown} DispositionFn */
/** An act's actor, read from its stamp. @typedef {{machine: boolean, by: string, member: string | null, viewer: string}} Actor */
/** An act's gate: its actor, or the refusal it answers. @typedef {{readonly refusal: Refusal, readonly actor: null} | {readonly actor: Actor, readonly refusal: null}} Gate */

/** R1: one item a milestone waits on, as an act names it (or its id alone, a string). @typedef {{kind?: unknown, ref?: unknown, question?: unknown, step?: unknown}} ItemArg */
/** R1: one item a milestone waits on. @typedef {{kind: string, ref: string}} Item */
/** R2: an item's state for a viewer. @typedef {{state: "done" | "open" | "stuck" | "undetermined", why?: string, step_state?: string}} ItemState */
/** R1: an item taken off, with who, when and why. @typedef {{by: string | null, at: string | null, reason: string | null}} ItemRemoved */
/** R2: one item of a milestone as read: live with its state, or removed. @typedef {(Item & ItemState & {removed?: undefined}) | (Item & {removed: ItemRemoved, state?: undefined, why?: undefined})} ItemView */
/** R1: one act of a milestone's history. @typedef {{act: string, detail: unknown, by: string | null, at: string}} HistoryView */
/**
 * R2: a milestone as a viewer reads it: `nearing` and `overdue` null (with `why`) when no time zone is held.
 * @typedef {Object} MilestoneView
 * @property {number} milestone
 * @property {string} project
 * @property {string} name
 * @property {string} date
 * @property {"met" | "open" | "stuck"} state
 * @property {{kind: string, ref: string, why: string | undefined}[]} [stuck_on]
 * @property {boolean | null} nearing
 * @property {boolean | null} overdue
 * @property {string} [why]
 * @property {ItemView[]} items
 * @property {string | null} by
 * @property {string} at
 * @property {HistoryView[]} history
 */
/** R3: one notice due. @typedef {{kind: "overdue", milestone: number, project: string, name: string, date: string, state: string, key: string} | {kind: "reminder", milestone: number, project: string, name: string, date: string, key: string}} DueNotice */
/** R6: where a draft's line comes from; a document wait's document as inquiry states it (unknown, its R58). @typedef {{kind: string, id: string | number, step?: string, target?: string, index?: number | null, document?: unknown}} LineSource */
/** R6: one line of a draft. @typedef {{section: string, text: string, source: LineSource}} DraftLine */
/** R6: a draft, composed by code. @typedef {{ok: true, project: string | null, question: string | null, since: string | null, lines: DraftLine[], text: string, drafted_by: "code", machine_work: false}} Draft */
/** R7: one kept report. @typedef {{report: number, question: string | null, text: string, since: string, corrects?: number, author: string | null, at: string}} ReportView */
/** R12: one answer of an interview as kept. @typedef {{index: number, question: string | undefined, answer: string, kind: "narrative", began_as_draft: boolean, kept: "unchanged" | "edited" | null}} KeptAnswer */
/** R12: an interview kept. @typedef {{ok: true, interview: number, project: string, step: string, answers: KeptAnswer[], acceptance?: Readonly<Acceptance>, warning?: PersonWarning, at: string}} InterviewKept */
/**
 * R13: one kept interview, labelled as the member's own account; its answers and records as this module kept them.
 * @typedef {{interview: number, step: string, author: string | null, label: string, evidence: false, answers: KeptAnswer[], acceptance: Readonly<Acceptance> | null, warning?: PersonWarning | null, at: string}} InterviewView
 */
/** R14: a claim's source, as an act names it. @typedef {{own?: unknown, interview?: number | string, answer?: unknown}} SourceArg */
/** R14: a claim's source as kept: her own words, or a quoted span of an interview's answer. @typedef {{own: true} | {interview: number, answer: number}} ClaimSource */
/** R14: a claim kept. @typedef {{ok: true, claim: number, project: string, stated_as: "as_recalled", warning?: PersonWarning, at: string}} ClaimKept */
/** R14, R21: a find step proposed (steps R24's label), already made, or made now. @typedef {{ok: true, claim: number, proposal: number, label: {by: string | null, state: ProposalState, machine_work: boolean}} | {ok: true, claim: number, step: string, already: true} | {ok: true, claim: number, step: string, at: string}} FindStep */
/** R15: where a claim was looked for and not found, as the find step's looks (observation-log's rows) name it. @typedef {{level: SqlValue | undefined, subject_kind: SqlValue | undefined, subject: SqlValue | undefined, state: SqlValue | undefined, at: SqlValue | undefined}} LookWhere */
/** R15: a claim's look. @typedef {{state: "not_yet_looked_for", where?: undefined} | {state: "looked_for_and_not_found", where: LookWhere[]}} Look */
/** R15: one claim as read. @typedef {{claim: number, source: ClaimSource | null, text: string, about: string | null, author: string | null, stated_as: "found" | "as_recalled", label: string, found?: {record: string | null, by: string | null, at: string | null}, look?: Look, find_step: string | null, find_proposal?: number, warning?: PersonWarning | null, at: string}} ClaimView */
/** R20: a proposal's label (record-grammar R42): `by` the proposing credential, as the act was handed it. @typedef {{by: Viewer, state: string, machine_work: boolean}} PlanLabel */
/** R20: a planning proposal stored. @typedef {{ok: true, proposal: number, label: {by: Viewer, state: ProposalState, machine_work: boolean}, at: string}} PlanProposed */
/** R20: a planning proposal accepted (or set aside for her own words): what her act made, and its acceptance record. @typedef {{ok: true, proposal: number, form: string, kind: string, made: string, acceptance: Readonly<Acceptance>, at: string}} PlanAccepted */
/** R20: one planning proposal as read; a decided one says how, by whom and when. @typedef {{proposal: number, project: string, kind: string, text: string, question: string | null, label: PlanLabel, status: string, at: string, form?: string | null, made?: string | null, reason?: string | null, acceptance?: Readonly<Acceptance> | null, decided_by?: string | null, decided_at?: string | null}} PlanView */
/** R17: whether the work is quiet, and why not. @typedef {{quiet: boolean, undetermined?: string, why?: string, reopened?: true}} Quiet */
/** R17: the quiet read. @typedef {{ok: true, project: string, quiet: boolean, display: "quiet" | null, stage: null, undetermined?: string, why?: string}} QuietState */
/**
 * R18: one prompt for a quiet spell. Its objective, condition, progress and gaps are `intent`'s answers as it gives
 * them; intent states no type for them yet.
 * @typedef {{project: string, spell: number, key: string, objective: unknown, condition: unknown, progress: unknown, gaps: unknown, doors: string[]}} QuietPrompt
 */
/** R18: a project's watch whole, as intent R7's `watchSet` pages name it (intent states no type for its members yet). @typedef {{entities: unknown, progressions: unknown, captures: unknown[], truncated: false, cursor: null}} WatchSet */
/** R18: a project's watch read whole, or why not. @typedef {{watch: WatchSet, unread?: undefined} | {watch: null, unread: string}} WatchRead */
/** R18: one project a member chose to watch. @typedef {{project: string, since: string, watch: WatchSet | null, watch_unread?: string}} WatchedProject */
/** R18: a read taken after an arrival, or why it could not be. @typedef {{unread: string}} Unread */
/** R18: an arrival recorded, with the project's reads taken after it. @typedef {{ok: true, project: string, arrival: {source: string, at: string}, reopened: true, reads: {quiet: ProjectRefusal | QuietState | Unread, standing: ProjectRefusal | IntentRefusal | Standing | Unread, milestones: ProjectRefusal | Milestones | Unread}}} ArrivalAnswer */
/**
 * R18, R24: a project closed, with the gaps read at the act (intent's `gaps`, which states no type for them yet).
 * @typedef {{ok: true, project: string, closed_reason: string, gaps: unknown, at: string}} Closed
 */
/** R18, R24: what a close answers: a refusal, the refusal its revision through `promotion` answered, or the close. @typedef {Refusal | PromoteAnswer | Closed} CloseAnswer */
/** R19: one leg as the project page shows it. @typedef {{target: string, grade: string | null, axis: string | null}} StandingLeg */
/** R19: one question the project draws on, with its legs and this project's conclusion beside the bar. @typedef {{question: string, legs: {supporting: StandingLeg[], cutting_against: StandingLeg[]}, conclusion: {state: string, claim: string | null, at: string | null} | null, bar: unknown}} StandingQuestion */
/**
 * R19: the project page. Its objective, condition, progress, bar and gaps are `intent`'s answers as it gives them;
 * intent states no type for them yet.
 * @typedef {{ok: true, project: string, objective: unknown, condition: unknown, progress: unknown, questions: StandingQuestion[], questions_undetermined?: string, gaps: unknown}} Standing
 */
/** R19: intent's refusal of the project's progress, handed on as intent gives it (intent states no type for it yet). @typedef {{readonly ok: false, readonly [key: string]: unknown}} IntentRefusal */
/** R24: a file of the project's bundle carried into the close's revision: inline text, or a blob by its digest. @typedef {{path: string, text: string, sha256: string} | {path: string, blobSha: string | null, sha256: string, bytes: number}} CarriedFile */
/** R12 (promotion R39): one finding as `BASIS_REFUSED` carries it. @typedef {{check: string, code: "INTERVIEW_NOT_A_LEG", severity: "error", translation: string, detail: string, ord: number, target: string}} LegFinding */
/** R12: a leg resting on an interview, refused. @typedef {{ok: false, reason: "BASIS_REFUSED", findings: LegFinding[], detail: string}} BasisRefused */
/** R1: what `milestoneSet` is handed. @typedef {{project?: string | null, name?: unknown, date?: unknown, waitsOn?: unknown, by?: Viewer}} MilestoneSetArgs */
/** R1: a milestone set. @typedef {{ok: true, milestone: number, project: string, at: string}} MilestoneSet */
/** R1: what `milestoneSet` answers. @typedef {Refusal | MilestoneSet} MilestoneSetAnswer */
/** R1: what `milestoneRevise` is handed; a field absent is left as it is. @typedef {{milestone?: number | string | null, name?: unknown, date?: unknown, waitsOn?: unknown, by?: Viewer}} MilestoneReviseArgs */
/** R1: a milestone revised. @typedef {{ok: true, milestone: number, at: string}} MilestoneRevised */
/** R1: what `milestoneRevise` answers. @typedef {Refusal | MilestoneRevised} MilestoneReviseAnswer */
/** R1: what `milestoneRemove` is handed. @typedef {{milestone?: number | string | null, reason?: unknown, by?: Viewer}} MilestoneRemoveArgs */
/** R1: a milestone removed. @typedef {{ok: true, milestone: number, removed: true, at: string}} MilestoneRemoved */
/** R1: what `milestoneRemove` answers. @typedef {Refusal | MilestoneRemoved} MilestoneRemoveAnswer */
/** R1: what `milestoneItemRemove` is handed. @typedef {{milestone?: number | string | null, item?: unknown, reason?: unknown, by?: Viewer}} MilestoneItemRemoveArgs */
/** R1: an item taken off a milestone. @typedef {{ok: true, milestone: number, item: Item, removed: true, at: string}} MilestoneItemRemoved */
/** R1: what `milestoneItemRemove` answers. @typedef {Refusal | MilestoneItemRemoved} MilestoneItemRemoveAnswer */
/** What a read of one project is handed: the project, and who reads it. @typedef {{project?: string | null, viewer?: Viewer}} ProjectReadArgs */
/** R1, R2: a project's milestones as read. @typedef {{ok: true, project: string, milestones: MilestoneView[]}} Milestones */
/** R1, R2: what `milestonesOf` answers. @typedef {ProjectRefusal | Milestones} MilestonesAnswer */
/** R3, R18: what a read of what is due is handed: who reads it, and when. @typedef {{viewer?: Viewer, at?: unknown}} DueReadArgs */
/** R3: what `milestonesOverdue` answers. @typedef {{ok: true, due: DueNotice[], undetermined?: true, why?: string}} OverdueAnswer */
/** R3: what `milestoneReminder` is handed. @typedef {{milestone?: number | string | null, at?: unknown, by?: Viewer}} MilestoneReminderArgs */
/** R3: a reminder a member asked for. @typedef {{ok: true, milestone: number, day: string, at: string}} MilestoneReminded */
/** R3: what `milestoneReminder` answers. @typedef {Refusal | MilestoneReminded} MilestoneReminderAnswer */
/** R6: what `reportDraft` is handed. @typedef {{project?: string | null, question?: string | null, viewer?: Viewer}} ReportDraftArgs */
/** R6: what `reportDraft` answers. @typedef {Refusal | Undetermined | Draft} ReportDraftAnswer */
/** R7: what `reportKeep` is handed. @typedef {{project?: string | null, question?: string | null, text?: unknown, since?: unknown, corrects?: number | string | null, by?: Viewer}} ReportKeepArgs */
/** R7: a report kept. @typedef {{ok: true, report: number, project: string, question: string | null, at: string}} ReportKept */
/** R7: what `reportKeep` answers. @typedef {Refusal | ReportKept} ReportKeepAnswer */
/** R7: a project's kept reports. @typedef {{ok: true, project: string, reports: ReportView[]}} Reports */
/** R7: what `reportsOf` answers. @typedef {ProjectRefusal | Reports} ReportsAnswer */
/** R11: the interview's one page, by hand. @typedef {{ok: true, project: string, questions: {index: number, question: string}[], path: "by_hand"}} InterviewForm */
/** R11: what `interviewForm` answers. @typedef {ProjectRefusal | InterviewForm} InterviewFormAnswer */
/** R12: what `interviewKeep` is handed. @typedef {{project?: string | null, answers?: unknown, from_draft?: unknown, by?: Viewer}} InterviewKeepArgs */
/** R12: what `interviewKeep` answers. @typedef {Refusal | StepsRefusal | MintExhausted | InterviewKept} InterviewKeepAnswer */
/** R13: a project's kept interviews. @typedef {{ok: true, project: string, interviews: InterviewView[]}} Interviews */
/** R13: what `interviewOf` answers. @typedef {ProjectRefusal | Interviews} InterviewsAnswer */
/** R14: what `narrativeClaim` is handed. @typedef {{project?: string | null, source?: SourceArg | null, text?: unknown, about?: unknown, by?: Viewer}} NarrativeClaimArgs */
/** R14: what `narrativeClaim` answers. @typedef {Refusal | ClaimKept} NarrativeClaimAnswer */
/** R14: what `claimFindStep` is handed. @typedef {{claim?: number | string | null, question?: string | null, run?: string | null, by?: Viewer}} ClaimFindStepArgs */
/** R14: what `claimFindStep` answers. @typedef {Refusal | StepsRefusal | MintExhausted | FindStep} ClaimFindStepAnswer */
/** R15: what `claimFound` is handed. @typedef {{claim?: number | string | null, record?: unknown, step?: unknown, by?: Viewer}} ClaimFoundArgs */
/** R15: a claim marked found. @typedef {{ok: true, claim: number, stated_as: "found", record: string, at: string}} ClaimFound */
/** R15: what `claimFound` answers. @typedef {Refusal | StepsRefusal | ClaimFound} ClaimFoundAnswer */
/** R15: a project's claims as read. @typedef {{ok: true, project: string, claims: ClaimView[]}} Claims */
/** R15: what `claimsOf` answers. @typedef {ProjectRefusal | Claims} ClaimsAnswer */
/** R20: what `planPropose` is handed. @typedef {{project?: string | null, kind?: unknown, text?: unknown, question?: string | null, run?: string | null, by?: Viewer}} PlanProposeArgs */
/** R20: what `planPropose` answers. @typedef {Refusal | PlanProposed} PlanProposeAnswer */
/** R20: a project's planning proposals as read. @typedef {{ok: true, project: string, proposals: PlanView[]}} PlanProposals */
/** R20: what `planProposals` answers. @typedef {ProjectRefusal | PlanProposals} PlanProposalsAnswer */
/** R20: what `planAccept` is handed. @typedef {{proposal?: number | string | null, form?: unknown, text?: unknown, reason?: unknown, by?: Viewer}} PlanAcceptArgs */
/** R20: what `planAccept` answers. @typedef {Refusal | StepsRefusal | MintExhausted | PromoteAnswer | PlanAccepted} PlanAcceptAnswer */
/** R17: what `quietState` answers. @typedef {ProjectRefusal | QuietState} QuietStateAnswer */
/** R18: what `quietPrompts` answers. @typedef {{ok: true, prompts: QuietPrompt[]}} QuietPromptsAnswer */
/** R18: what `projectWatch` is handed. @typedef {{project?: string | null, by?: Viewer}} ProjectWatchArgs */
/** R18: a project a member keeps watching. @typedef {{ok: true, project: string, watching: true, at: string}} Watching */
/** R18: what `projectWatch` answers. @typedef {Refusal | Watching} ProjectWatchAnswer */
/** R18: what `watchedProjects` answers. @typedef {{ok: true, projects: WatchedProject[]}} WatchedProjectsAnswer */
/** R18: what `watchArrival` is handed. @typedef {{project?: string | null, source?: unknown, at?: unknown}} WatchArrivalArgs */
/** R18: what `watchArrival` answers. @typedef {InvestigationRefusal | ArrivalAnswer} WatchArrivalAnswer */
/** R18: what `projectCloseWithGaps` is handed. @typedef {{project?: string | null, reason?: unknown, note?: unknown, by?: Viewer}} CloseWithGapsArgs */
/** R24: what `projectClose` is handed. @typedef {{project?: unknown, reason?: unknown, note?: unknown, by?: Viewer}} CloseArgs */
/** R19: what `projectStanding` answers. @typedef {ProjectRefusal | IntentRefusal | Standing} StandingAnswer */

/** The module's name: its tables' declarer and its promotion step. */
export const OWNER = "investigation";
/** R2: a milestone's states, and how near a date reads as nearing (local days). */
export const MILESTONE_STATES = Object.freeze(["met", "open", "stuck"]);
export const NEARING_DAYS = 7;
/** R1: what a milestone waits on. */
export const ITEM_KINDS = Object.freeze(["question", "step"]);
/** R20: what a planning proposal is. */
export const PLAN_KINDS = Object.freeze(["question", "step"]);
/** R15: how a claim stands, and how its look stands. */
export const CLAIM_STATES = Object.freeze(["as_recalled", "found"]);
export const LOOK_STATES = Object.freeze(["not_yet_looked_for", "looked_for_and_not_found"]);
/** R11: the interview's six questions are `skills`' (its R41), read from there and never re-listed. */
export { INTAKE_QUESTIONS };
/** The work an interview's step names (R12) and a claim's find step names (R14). */
export const INTERVIEW_WORK = "Intake interview";
export const FIND_WORK_PREFIX = "Find the record: ";
export const NAME_MAX = 200, REASON_MAX = 2000, REPORT_MAX = 20000, ANSWER_MAX = 20000, CLAIM_MAX = 2000, PLAN_MAX = 500,
  ABOUT_MAX = 500;
/** The plane's own viewer, which sees every record: R17's quiet is judged the same for every reader. */
export const PLANE_VIEWER = "class:daemon";
/** @type {ReadonlyArray<unknown>} */
const STEP_CLOSED = Object.freeze(["ended", "set_aside"]);
/** R18 (N846): the most captures `watchedProjects` carries for one project; past it the project's watch is unread. */
export const WATCH_CAPTURES_MAX = 100000;
const QUESTION_PAGE = 500, QUESTIONS_MAX = 2000, STEP_PAGE = 1000, STEPS_MAX = 5000;

/** @param {unknown} v @returns {v is Fields} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/* A module this one reads, where the act cannot go on without it: a missing one fails the act as reading a member of
   nothing would. */
/** @template T @param {T | null} m @param {string} name @returns {T} */
function needed(m, name) {
  if (m === null) throw new TypeError(`investigation: the ${name} module is not present`);
  return m;
}
/** What a caught error says, for an answer that names why a read failed. @param {unknown} e @returns {string} */
const errorText = (e) => String((e instanceof Error && e.message) || e);
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is string} */
const filled = (v) => typeof v === "string" && v.trim() !== "";
/** @param {unknown} v @returns {string} */
const json = (v) => JSON.stringify(v);
/** @param {string | null | undefined} s @returns {unknown} */
const parse = (s) => { try { return s == null ? null : JSON.parse(s); } catch { return null; } };
/** @param {string} s @returns {number} */
const chars = (s) => [...s].length;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
/** @param {string} d @returns {number} */
const dayNumber = (d) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 86400000;
/** @param {unknown} s @returns {string} */
const yamlString = (s) => `"${String(s).replace(/\\/g, "'").replace(/"/g, "'").replace(/[\r\n]+/g, " ").trim()}"`;

/** Every refusal (Provides): its row's `check` and `translation`, a `detail`, and the caller's fields beside them.
 *  @param {InvestigationCode} code @param {string} detail @param {RefusalFields} [extra] @returns {InvestigationRefusal} */
function refuse(code, detail, extra = {}) {
  const row = INVESTIGATION_CHECKS[code];
  return { ...extra, ok: false, reason: code, code, check: row.check, translation: row.translation, detail };
}

/** @type {WeakMap<object, Investigation>} */
const instances = new WeakMap();
/** A host's storage; a storage handed in bare is its own. @param {InvestigationHost | (InvStorage & {readonly storage?: undefined})} host @returns {InvStorage} */
const storageOf = (host) => (host && host.storage ? host.storage : host);

/** K61: the one instance per host, made on the first call (`deps` read then only).
 *  @param {InvestigationHost} host
 *  @param {InvestigationDeps} [deps]
 *  @returns {Investigation}
 *  @throws {Error} when the registration with `promotion` is refused, or the tables' declaration is (a defect of the
 *  wiring) */
export function investigationOf(host, deps = {}) {
  const storage = storageOf(host);
  let s = instances.get(storage);
  if (!s) {
    const record = deps.record ?? recordOf(host);
    const membership = deps.membership ?? membershipOf(host, { record });
    const promotion = deps.promotion ?? promotionOf(host, { record, membership });
    const made = new Investigation(storage, { ...deps, record, membership, promotion, host });
    s = made;
    instances.set(storage, s);
    s.migrate();
    const r = promotion.registerStep(OWNER, { check: (c) => made.check(c) });
    if (r && r.ok === false) throw new Error(`investigation: registerStep refused: ${r.reason || r.code}`);
  }
  return s;
}

export class Investigation {
  /** @type {InvSql} */ #sql;
  /** @type {RecordCore} */ #record;
  /** @type {Membership} */ #membership;
  /** @type {Promotion} */ #promotion;
  /** @type {InvestigationHost | null} */ #host;
  /* The modules this one reads, each the one `deps` gave or its factory's on the same host, reached on first use. */
  /** @type {Steps | null} */ #stepsMod;
  /** @type {LegEarning | null} */ #legEarningMod;
  /** @type {InquiryPart | null} */ #inquiryMod;
  /** @type {BasisVersionsPart | null} */ #basisVersionsMod;
  /** @type {IntentPart | null} */ #intentMod;
  /** @type {CaptureRequestsPart | null} */ #captureRequestsMod;
  /** @type {Provenance | null} */ #provenanceMod;
  /** @type {(() => ZoneView | null | undefined) | null} */ #viewFn;
  /** @type {() => string} */ #now;
  /** @type {PersonWarningFn | null} */ #personWarning;
  /** @type {{module: string, fn: RunHolderFn} | null} */
  #runHolder = null;                 // R20: {module, fn(by, run) → {principal} | null}
  /** @type {{module: string, fn: DispositionFn} | null} */
  #disposition = null;               // R2: {module, fn({project, question}) → "deferred" | "dismissed" | null}
  #declared = false;

  /** @param {InvStorage} storage @param {InvestigationParts} parts */
  constructor(storage, { record, membership, promotion, host = null, view = null, now = null, personWarning = null, steps = null,
                         legEarning = null, inquiry = null, basisVersions = null, intent = null, captureRequests = null, provenance = null }) {
    this.#sql = storage.sql;
    this.#record = record;
    this.#membership = membership;
    this.#promotion = promotion;
    this.#host = host;
    this.#stepsMod = steps;
    this.#legEarningMod = legEarning;
    this.#inquiryMod = inquiry;
    this.#basisVersionsMod = basisVersions;
    this.#intentMod = intent;
    this.#captureRequestsMod = captureRequests;
    this.#provenanceMod = provenance;
    this.#viewFn = typeof view === "function" ? view : null;
    this.#now = typeof now === "function" ? now : () => new Date().toISOString();
    this.#personWarning = typeof personWarning === "function" ? personWarning : null;
  }

  /* Rows of this module's own tables, as stored data: each read decodes them where it reads them (R2). */
  /** @param {string} q @param {...unknown} a @returns {unknown[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {unknown} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? r[0] : null; }
  /** @returns {string} */
  #at() { return stampInstant("second", Date.parse(this.#now())); }

  /* A module this one reads, made by its factory on the same host where `deps` gave none; null where there is no host
     or the factory throws (it is tried again at the next use). */
  /** @template T @param {(h: InvestigationHost) => T} make @returns {T | null} */
  #reach(make) {
    const host = this.#host;
    if (!host) return null;
    try { return make(host); } catch { return null; }
  }
  /** @returns {Steps | null} */
  get #steps() { return this.#stepsMod ??= this.#reach((h) => stepsOf(h)); }
  /** @returns {LegEarning | null} */
  get #legEarning() { return this.#legEarningMod ??= this.#reach((h) => legEarningOf(h)); }
  /** @returns {InquiryPart | null} */
  get #inquiry() { return this.#inquiryMod ??= this.#reach((h) => inquiryOf(h)); }
  /** @returns {BasisVersionsPart | null} */
  get #basisVersions() { return this.#basisVersionsMod ??= this.#reach((h) => basisVersionsOf(h)); }
  /** @returns {IntentPart | null} */
  get #intent() { return this.#intentMod ??= this.#reach((h) => intentOf(h)); }
  /** @returns {CaptureRequestsPart | null} */
  get #captureRequests() { return this.#captureRequestsMod ??= this.#reach((h) => captureRequestsOf(h)); }
  /** @returns {Provenance | null} */
  get #provenance() { return this.#provenanceMod ??= this.#reach((h) => provenanceOf(h)); }

  /* ---- boot (R10) ---- */

  /** The tables, their triggers and their declaration (R10). Idempotent; a refused declaration is a defect of the
   *  wiring and throws. */
  migrate() {
    const bare = INVESTIGATION_SCHEMA.split("\n").map((l) => l.replace(/--.*$/, "")).join("\n");
    for (const part of bare.split(/(?=CREATE TRIGGER)/)) {
      if (part.startsWith("CREATE TRIGGER")) {
        const end = part.indexOf("END;");
        this.#sql.exec(part.slice(0, end + 4));
        for (const st of part.slice(end + 4).split(";")) if (st.trim()) this.#sql.exec(st.trim());
      } else for (const st of part.split(";")) if (st.trim()) this.#sql.exec(st.trim());
    }
    if (this.#declared) return { ok: true, already: true };
    /* R10: working material, never carried in any export to the public; the group's own administrators may export it;
       every row goes with its project. */
    const base = { purge: "clear", expunge: "none", export: "admin-only", sight: "bundle", derive: "stored", version_chain: false };
    const d = this.#record.declareTable(OWNER, INVESTIGATION_TABLES.map((t) => ({ ...base, name: t.name, keys: [...t.keys] })));
    if (d && d.ok === false) throw new Error(`investigation: declareTable refused: ${d.reason}`);
    this.#declared = true;
    return { ok: true };
  }

  /* ---- registrations (R2, R20) ---- */

  /** R20: the read of whether a machine credential holds a run, registered once (as `steps` R1's): `fn(by, run)`
   *  answers `{principal}` (the member viewer the run acts for) or null. */
  /** @param {string} module @param {RunHolderFn} fn @returns {ListenerRefusal | Registered} */
  registerRunHolder(module, fn) {
    const refused = listenerRefusal(this.#runHolder ? { module: this.#runHolder.module } : null, module, fn);
    if (refused) return refused;
    this.#runHolder = { module, fn };
    return { ok: true, module };
  }
  /** R2: a later module that holds a project's own deferral or dismissal of a question (`queue`'s project arm, inquiry
   *  R39) registers its read once: `fn({project, question})` answers `"deferred"`, `"dismissed"` or null. */
  /** @param {string} module @param {DispositionFn} fn @returns {ListenerRefusal | Registered} */
  registerProjectDisposition(module, fn) {
    const refused = listenerRefusal(this.#disposition ? { module: this.#disposition.module } : null, module, fn);
    if (refused) return refused;
    this.#disposition = { module, fn };
    return { ok: true, module };
  }

  /* ---- who is asking ---- */

  /* The act's stamp read: a machine credential, a member (with her viewer stamp), or null (absent, fails closed). */
  /** @param {Viewer} by @returns {Actor | null} */
  #actor(by) {
    if (!filled(by)) return null;
    if (isMachineIdentity(by)) return { machine: true, by, member: null, viewer: by.replace(/\/.*$/, "") };
    /** @type {string | null} */
    let m = null;
    try { m = this.#membership.positionalMember(by); } catch { m = null; }
    return filled(m) ? { machine: false, by, member: m, viewer: `member:${m}` } : null;
  }
  /** @param {Viewer} viewer @returns {string | null} */
  #memberOf(viewer) {
    if (!filled(viewer) || isMachineIdentity(viewer)) return null;
    try { const m = this.#membership.positionalMember(viewer); return filled(m) ? m : null; } catch { return null; }
  }
  /** @param {unknown} member @returns {string | null} */
  #handle(member) {
    try { const f = this.#membership.memberFacts(member); return f && filled(f.handle) ? f.handle : null; } catch { return null; }
  }
  /** @param {string | null} stamp @returns {string | null} */
  #shown(stamp) { const m = this.#memberOf(stamp); return m ? this.#handle(m) : stamp; }

  /* ---- the project (membership R44, R55) ---- */

  /* R1's read gate: a project the viewer sees at FULL; at EXISTENCE C-70.1, otherwise absent. Null to proceed. */
  /** @param {unknown} project @param {Viewer} viewer @returns {ProjectRefusal | null} */
  #projectSeen(project, viewer) {
    const b = filled(project) ? this.#record.bundleInfo(project) : null;
    const ex = b && b.type === "project" && filled(viewer) && filled(project) ? this.#membership.existenceAct(project, viewer) : null;
    if (ex) return ex;
    if (!b || b.type !== "project" || !filled(viewer) || !this.#membership.inSight(project, viewer))
      return noSuchProject(filled(project) ? project : null);
    return null;
  }
  /* An act's gate: a member (`INVESTIGATION_MEMBER_ONLY` for a machine), seeing the project, joined in it. */
  /** @param {unknown} project @param {Viewer} by @param {string} act @returns {Gate} */
  #memberGate(project, by, act) {
    const a = this.#actor(by);
    if (a && a.machine) return { refusal: refuse("INVESTIGATION_MEMBER_ONLY", `${act} is a member's act`), actor: null };
    if (!a) return { refusal: noSuchProject(filled(project) ? project : null), actor: null };
    const seen = this.#projectSeen(project, a.viewer);
    if (seen) return { refusal: seen, actor: null };
    if (!filled(project)) return { refusal: noSuchProject(null), actor: null }; /* never: a project not filled is not seen */
    const bad = this.#membership.projectAuthority(project, a.viewer, "joined", act);
    return bad ? { refusal: bad, actor: null } : { actor: a, refusal: null };
  }

  /* ---- the local day ---- */

  /** @returns {string | null} */
  #zone() {
    /** @type {ZoneView | null | undefined} */
    let view = null;
    try {
      if (this.#viewFn) view = this.#viewFn();
      else {
        const ids = this.#record.getSetting("jurisdiction_profiles");
        const c = Array.isArray(ids) && ids.length ? combineProfiles(ids) : null;
        view = c && c.ok ? c.view : null;
      }
    } catch { view = null; }
    /** @type {string | null} */
    let g = null; /* K5292 (jurisdictions R98): the team's governing zone first */
    try { g = governingZone(this.#record.getSetting("jurisdiction_profiles"), this.#record.getSetting("team_time_zone")); } catch { g = null; }
    const z = g || (view && view.time_zone && typeof view.time_zone.value === "string" ? view.time_zone.value : null);
    if (!z) return null;
    try { return typeof localDay("2026-01-01T00:00:00Z", z) === "string" ? z : null; } catch { return null; }
  }
  /** @param {unknown} instant @returns {string | null} */
  #today(instant) {
    const zone = this.#zone();
    if (!zone || !filled(instant)) return null;
    try { const d = localDay(String(instant).replace(/\.\d+Z$/, "Z"), zone); return typeof d === "string" ? d : null; } catch { return null; }
  }

  /* ---- what the project works on (basis-versions R41, R22; steps R4) ---- */

  /* Every question the project draws on, with this project's stance (basis-versions R41), in id order; null when the
     read fails or passes its bound. Viewer-free: the caller fences the project and each question. */
  /** @param {string} project @returns {ProjectQuestion[] | null} */
  #questionsOf(project) {
    const bv = this.#basisVersions;
    if (!bv || typeof bv.projectQuestions !== "function") return null;
    /** @type {ProjectQuestion[]} */
    const out = [];
    /** @type {string | null} */
    let after = null;
    try {
      for (;;) {
        const r = bv.projectQuestions({ project, after, limit: QUESTION_PAGE });
        if (!isObj(r) || !Array.isArray(r.items)) return null;
        out.push(...r.items);
        if (!filled(r.cursor) || !r.items.length) break;
        if (out.length > QUESTIONS_MAX) return null;
        after = r.cursor;
      }
    } catch { return null; }
    return out;
  }
  /* The project's questions a viewer sees. */
  /** @param {string} project @param {Viewer} viewer @returns {ProjectQuestion[] | null} */
  #questionsSeen(project, viewer) {
    const qs = this.#questionsOf(project);
    return qs === null ? null : qs.filter((q) => this.#seenBundle(q.inquiry, viewer));
  }
  /** @param {string} id @param {Viewer} viewer @returns {boolean} */
  #seenBundle(id, viewer) { try { return !!this.#record.bundleInfo(id) && this.#membership.inSight(id, viewer) === true; } catch { return false; } }

  /* Every page of one of steps' reads (R4), as `viewer`; null when it fails or passes its bound. */
  /** @param {"stepsIn" | "stepsOn"} read @param {{project: string, viewer: Viewer} | {question: string, viewer: Viewer}} args @returns {StepView[] | null} */
  #allSteps(read, args) {
    const s = this.#steps;
    if (!s || typeof s[read] !== "function") return null;
    /** @type {StepView[]} */
    const out = [];
    /** @type {string | null} */
    let after = null;
    try {
      for (;;) {
        /** @type {({ok: true} & StepPage) | StepsRefusal | ExistenceRefusal<string | null> | NoSuchProjectRefusal<string | null>} */
        const r = s[read]({ ...args, after, limit: STEP_PAGE });
        if (!isObj(r) || r.ok === false || !Array.isArray(r.steps)) return null;
        out.push(...r.steps);
        if (!r.truncated) break;
        if (out.length > STEPS_MAX) return null;
        after = r.next && r.next.after;
      }
    } catch { return null; }
    return out;
  }
  /* The project's steps and those on the questions it draws on, each once, as `viewer` sees them; null when a read
     fails. `question` narrows to one question's. */
  /** @param {string} project @param {Viewer} viewer @param {ProjectQuestion[]} questions @param {string | null} [question] @returns {StepView[] | null} */
  #workSteps(project, viewer, questions, question = null) {
    /** @type {[string, StepView][]} */
    const none = [];
    const by = new Map(none);
    const own = question ? [] : this.#allSteps("stepsIn", { project, viewer });
    if (own === null) return null;
    for (const s of own) by.set(s.step, s);
    for (const q of question ? [question] : questions.map((x) => x.inquiry)) {
      const on = this.#allSteps("stepsOn", { question: q, viewer });
      if (on === null) return null;
      for (const s of on) by.set(s.step, s);
    }
    return [...by.values()].sort((a, b) => (a.step < b.step ? -1 : 1));
  }

  /* ---- milestones (R1–R5) ---- */

  /* R1: a `waitsOn` list read for an actor: `[{kind, ref}]`, or a refusal. An item not of this project, or not seen, is
     `MILESTONE_ITEM_UNKNOWN`, answered as absent. */
  /** @param {string} project @param {unknown} waitsOn @param {Viewer} viewer @returns {{readonly refusal: InvestigationRefusal, readonly items: null} | {readonly items: Item[], readonly refusal: null}} */
  #items(project, waitsOn, viewer) {
    if (!isList(waitsOn) || waitsOn.length === 0)
      return { refusal: refuse("MILESTONE_WAITS_ON_NOTHING", "a milestone names at least one question or step it waits on"), items: null };
    const qs = this.#questionsSeen(project, viewer);
    if (qs === null) return { refusal: refuse("MILESTONE_ITEM_UNKNOWN", word("investigation.questions_project_draws")), items: null };
    const qids = new Set(qs.map((q) => q.inquiry));
    /** @type {Item[]} */
    const out = [];
    for (const raw of waitsOn) {
      const it = typeof raw === "string" ? { kind: isStepId(raw.trim()) ? "step" : "question", ref: raw.trim() }
        : isObj(raw) ? { kind: raw.kind, ref: typeof raw.ref === "string" ? raw.ref.trim() : (raw.question ?? raw.step ?? "") } : null;
      if (it && !filled(it.kind) && isObj(raw)) it.kind = raw.question ? "question" : raw.step ? "step" : "";
      if (!it || typeof it.kind !== "string" || !ITEM_KINDS.includes(it.kind) || !filled(it.ref))
        return { refusal: refuse("MILESTONE_ITEM_UNKNOWN", "an item is a question or a step, by id", { item: raw ?? null }), items: null };
      if (it.kind === "question" && !qids.has(it.ref))
        return { refusal: refuse("MILESTONE_ITEM_UNKNOWN", "no question this project draws on by that id that you can see", { item: it.ref }), items: null };
      if (it.kind === "step" && !this.#stepOfProject(it.ref, project, qids, viewer))
        return { refusal: refuse("MILESTONE_ITEM_UNKNOWN", "no step of this project by that id that you can see", { item: it.ref }), items: null };
      if (!out.some((o) => o.kind === it.kind && o.ref === it.ref)) out.push({ kind: it.kind, ref: it.ref });
    }
    return { items: out, refusal: null };
  }
  /* A step the viewer sees, placed in this project or on a question it draws on. */
  /** @param {string} stepId @param {string} project @param {Set<string>} qids @param {Viewer} viewer @returns {boolean} */
  #stepOfProject(stepId, project, qids, viewer) {
    try {
      const steps = this.#steps;
      const s = steps ? steps.step({ step: stepId, viewer }) : null; /* no steps module: no step is seen */
      if (!s || s.ok !== true) return false;
      const place = s.place;
      return ("project" in place && place.project === project) || ("questions" in place && Array.isArray(place.questions) && place.questions.some((q) => qids.has(q)));
    } catch { return false; }
  }

  /** @param {number} milestoneId @param {string} project @param {string} act @param {object | null} detail @param {Viewer} by @param {string} at @returns {void} */
  #history(milestoneId, project, act, detail, by, at) {
    this.#sql.exec(`INSERT INTO inv_milestone_history (milestone_id, project_id, act, detail_json, by_actor, at) VALUES (?,?,?,?,?,?)`,
      milestoneId, project, act, detail === null ? null : json(detail), by, at);
  }

  /** R1: `milestoneSet({project, name, date, waitsOn, by})`, by a joined participant; history kept.
   *  @param {MilestoneSetArgs} [args]
   *  @returns {MilestoneSetAnswer} */
  milestoneSet({ project = null, name = null, date = null, waitsOn = null, by = null } = {}) {
    const g = this.#memberGate(project, by, "milestoneSet");
    if (g.refusal) return g.refusal;
    if (!filled(project)) return noSuchProject(null); /* never: the gate lets only a project it sees through */
    if (!filled(name) || chars(name.trim()) > NAME_MAX) return refuse("MILESTONE_NO_NAME", `a milestone's name is 1–${NAME_MAX} characters`);
    if (!filled(date) || !isCalendarDate(date)) return refuse("MILESTONE_BAD_DATE", "a milestone's date is YYYY-MM-DD");
    const it = this.#items(project, waitsOn, g.actor.viewer);
    if (it.refusal) return it.refusal;
    const at = this.#at();
    return this.#record.transact(() => {
      this.#sql.exec(`INSERT INTO inv_milestones (project_id, name, date, by_actor, at) VALUES (?,?,?,?,?)`, project, name.trim(), date, by, at);
      const id = Number(/** @type {MaxRow} decodes its own table, the row just written */ (this.#one(`SELECT MAX(milestone_id) AS id FROM inv_milestones`)).id);
      for (const i of it.items)
        this.#sql.exec(`INSERT INTO inv_milestone_items (milestone_id, project_id, kind, ref, by_actor, at) VALUES (?,?,?,?,?,?)`, id, project, i.kind, i.ref, by, at);
      this.#history(id, project, "set", { name: name.trim(), date, waitsOn: it.items }, by, at);
      return { ok: true, milestone: id, project, at };
    });
  }

  /* A milestone held and not removed, and the act's gate on its project. */
  /** @param {number | string | null} milestone @param {Viewer} by @param {string} act
   *  @returns {{readonly refusal: Refusal, readonly m: null, readonly actor: null} | {readonly m: MilestoneRow, readonly actor: Actor, readonly refusal: null}} */
  #milestoneGate(milestone, by, act) {
    const m = Number.isSafeInteger(Number(milestone)) && milestone !== null && milestone !== ""
      ? /** @type {MilestoneRow | null | undefined} decodes its own table */ (this.#one(`SELECT * FROM inv_milestones WHERE milestone_id = ? AND removed_at IS NULL`, Number(milestone))) : null;
    const noSuch = refuse("NO_SUCH_MILESTONE", "no milestone by that number is held that you can see", { milestone: milestone ?? null });
    if (!m) return { refusal: noSuch, m: null, actor: null };
    const a = this.#actor(by);
    if (!a || a.machine || this.#projectSeen(m.project_id, a.viewer)) return { refusal: a && a.machine ? refuse("INVESTIGATION_MEMBER_ONLY", `${act} is a member's act`) : noSuch, m: null, actor: null };
    const bad = this.#membership.projectAuthority(m.project_id, a.viewer, "joined", act);
    return bad ? { refusal: bad, m: null, actor: null } : { m, actor: a, refusal: null };
  }

  /** R1: `milestoneRevise({milestone, name?, date?, waitsOn?, by})`: a new name, date or added items, with history.
   *  @param {MilestoneReviseArgs} [args]
   *  @returns {MilestoneReviseAnswer} */
  milestoneRevise({ milestone = null, name = undefined, date = undefined, waitsOn = undefined, by = null } = {}) {
    const g = this.#milestoneGate(milestone, by, "milestoneRevise");
    if (g.refusal) return g.refusal;
    const { m } = g;
    if (name !== undefined && (!filled(name) || chars(name.trim()) > NAME_MAX)) return refuse("MILESTONE_NO_NAME", `a milestone's name is 1–${NAME_MAX} characters`);
    if (date !== undefined && (!filled(date) || !isCalendarDate(date))) return refuse("MILESTONE_BAD_DATE", "a milestone's date is YYYY-MM-DD");
    /** @type {Item[]} */
    let add = [];
    if (waitsOn !== undefined) {
      const it = this.#items(m.project_id, waitsOn, g.actor.viewer);
      if (it.refusal) return it.refusal;
      const held = this.#itemRows(m.milestone_id).filter((r) => !r.removed_at);
      add = it.items.filter((i) => !held.some((h) => h.kind === i.kind && h.ref === i.ref));
    }
    const at = this.#at();
    return this.#record.transact(() => {
      /** @type {{name?: {from: string, to: string}, date?: {from: string, to: string}, added?: Item[]}} */
      const detail = {};
      if (name !== undefined && name.trim() !== m.name) { this.#sql.exec(`UPDATE inv_milestones SET name = ? WHERE milestone_id = ?`, name.trim(), m.milestone_id); detail.name = { from: m.name, to: name.trim() }; }
      if (date !== undefined && date !== m.date) { this.#sql.exec(`UPDATE inv_milestones SET date = ? WHERE milestone_id = ?`, date, m.milestone_id); detail.date = { from: m.date, to: date }; }
      for (const i of add)
        this.#sql.exec(`INSERT INTO inv_milestone_items (milestone_id, project_id, kind, ref, by_actor, at) VALUES (?,?,?,?,?,?)`, m.milestone_id, m.project_id, i.kind, i.ref, by, at);
      if (add.length) detail.added = add;
      this.#history(m.milestone_id, m.project_id, "revise", detail, by, at);
      return { ok: true, milestone: Number(m.milestone_id), at };
    });
  }

  /** R1: `milestoneRemove({milestone, reason, by})`: it leaves every read; its history stays.
   *  @param {MilestoneRemoveArgs} [args]
   *  @returns {MilestoneRemoveAnswer} */
  milestoneRemove({ milestone = null, reason = null, by = null } = {}) {
    const g = this.#milestoneGate(milestone, by, "milestoneRemove");
    if (g.refusal) return g.refusal;
    if (!filled(reason) || chars(reason) > REASON_MAX) return refuse("INVESTIGATION_NO_REASON", `say why, in 1–${REASON_MAX} characters`);
    const at = this.#at();
    return this.#record.transact(() => {
      this.#sql.exec(`UPDATE inv_milestones SET removed_by = ?, removed_at = ?, removed_reason = ? WHERE milestone_id = ?`, by, at, reason.trim(), g.m.milestone_id);
      this.#history(g.m.milestone_id, g.m.project_id, "remove", { reason: reason.trim() }, by, at);
      return { ok: true, milestone: Number(g.m.milestone_id), removed: true, at };
    });
  }

  /** R1, R2: `milestoneItemRemove({milestone, item, reason, by})`: a member takes an item off, recorded.
   *  @param {MilestoneItemRemoveArgs} [args]
   *  @returns {MilestoneItemRemoveAnswer} */
  milestoneItemRemove({ milestone = null, item = null, reason = null, by = null } = {}) {
    const g = this.#milestoneGate(milestone, by, "milestoneItemRemove");
    if (g.refusal) return g.refusal;
    const ref = typeof item === "string" ? item.trim() : isObj(item) ? String(item.ref ?? item.question ?? item.step ?? "").trim() : "";
    const row = this.#itemRows(g.m.milestone_id).find((r) => !r.removed_at && r.ref === ref);
    if (!row) return refuse("MILESTONE_ITEM_UNKNOWN", "this milestone waits on no item by that id", { item: ref || null });
    if (!filled(reason) || chars(reason) > REASON_MAX) return refuse("INVESTIGATION_NO_REASON", `say why, in 1–${REASON_MAX} characters`);
    const at = this.#at();
    return this.#record.transact(() => {
      this.#sql.exec(`UPDATE inv_milestone_items SET removed_by = ?, removed_at = ?, removed_reason = ? WHERE item_id = ?`, by, at, reason.trim(), row.item_id);
      this.#history(g.m.milestone_id, g.m.project_id, "item_remove", { item: { kind: row.kind, ref }, reason: reason.trim() }, by, at);
      return { ok: true, milestone: Number(g.m.milestone_id), item: { kind: row.kind, ref }, removed: true, at };
    });
  }

  /** @param {number} milestoneId @returns {ItemRow[]} */
  #itemRows(milestoneId) { return /** @type {ItemRow[]} decodes its own table */ (this.#rows(`SELECT * FROM inv_milestone_items WHERE milestone_id = ? ORDER BY item_id`, milestoneId)); }

  /* R2: a question's own deferral or dismissal for this project: its own state, or the registered read; null else. */
  /** @param {string} project @param {string} question @returns {"deferred" | "dismissed" | null} */
  #disposed(project, question) {
    try {
      const h = this.#record.head(question);
      if (h && (h.currentState === "deferred" || h.currentState === "dismissed")) return h.currentState;
    } catch { /* read below */ }
    if (!this.#disposition) return null;
    try { const r = this.#disposition.fn({ project, question }); return r === "deferred" || r === "dismissed" ? r : null; } catch { return null; }
  }

  /* R2: one item's state for a viewer: `done`, `open`, `stuck` (naming why) or `undetermined`. */
  /** @param {string} project @param {Item} item @param {Viewer} viewer @param {Map<string, string>} stances @returns {ItemState} */
  #itemState(project, item, viewer, stances) {
    if (item.kind === "question") {
      if (!this.#seenBundle(item.ref, viewer)) return { state: "undetermined", why: word("investigation.why.question_see") };
      const stance = stances.get(item.ref);
      if (stance === "concluded") return { state: "done", why: word("investigation.why.project_concluded") };
      const d = this.#disposed(project, item.ref);
      if (d) return { state: "stuck", why: d };
      /** @type {ItemState} */
      const open = { state: "open" };
      if (stance === undefined) open.why = word("investigation.why.project_longer_draws");
      return open;
    }
    /** @type {({ok: true} & StepView) | StepsRefusal | null} */
    let s = null;
    try { const steps = this.#steps; s = steps ? steps.step({ step: item.ref, viewer }) : null; } catch { s = null; }
    if (!s || s.ok !== true) return { state: "undetermined", why: word("investigation.why.step_see") };
    if (s.state === "ended") return { state: "done", why: "ended" };
    if (s.state === "set_aside") return { state: "stuck", why: "set_aside" };
    return { state: "open", step_state: s.state };
  }

  /* R2: a milestone as a viewer reads it. */
  /** @param {MilestoneRow} m @param {Viewer} viewer @param {string | null} today @param {Map<string, string>} stances @returns {MilestoneView} */
  #milestoneView(m, viewer, today, stances) {
    /** @type {ItemView[]} */
    const items = this.#itemRows(m.milestone_id).map((r) => {
      const base = { kind: r.kind, ref: r.ref };
      if (r.removed_at) return { ...base, removed: { by: this.#shown(r.removed_by), at: r.removed_at, reason: r.removed_reason } };
      return { ...base, ...this.#itemState(m.project_id, r, viewer, stances) };
    });
    const live = items.filter((i) => !i.removed);
    const stuck = live.filter((i) => i.state === "stuck");
    const state = stuck.length ? "stuck" : live.length && live.every((i) => i.state === "done") ? "met" : "open";
    const delta = today ? dayNumber(m.date) - dayNumber(today) : null;
    /** @type {MilestoneView} */
    const view = {
      milestone: Number(m.milestone_id), project: m.project_id, name: m.name, date: m.date, state,
      nearing: delta === null ? null : state !== "met" && delta >= 0 && delta <= NEARING_DAYS,
      overdue: delta === null ? null : state !== "met" && delta < 0,
      items, by: this.#shown(m.by_actor), at: m.at,
      history: /** @type {HistoryRow[]} decodes its own table */ (this.#rows(`SELECT act, detail_json, by_actor, at FROM inv_milestone_history WHERE milestone_id = ? ORDER BY seq`, m.milestone_id))
        .map((h) => ({ act: h.act, detail: parse(h.detail_json), by: this.#shown(h.by_actor), at: h.at })),
    };
    if (stuck.length) view.stuck_on = stuck.map((i) => ({ kind: i.kind, ref: i.ref, why: i.why }));
    if (!today) view.why = word("steps.why.time_zone_held");
    return view;
  }
  /** @param {string} project @returns {Map<string, string>} */
  #stances(project) {
    const qs = this.#questionsOf(project) ?? [];
    return new Map(qs.map((q) => [q.inquiry, q.stance]));
  }

  /** R1, R2, R4: `milestonesOf({project, viewer})`: the project's milestones, to a viewer at FULL sight of it.
   *  @param {ProjectReadArgs} [args]
   *  @returns {MilestonesAnswer} */
  milestonesOf({ project = null, viewer = null } = {}) {
    const seen = this.#projectSeen(project, viewer);
    if (seen) return seen;
    if (!filled(project)) return noSuchProject(null); /* never: a project not filled is not seen */
    try {
      const today = this.#today(this.#now());
      const stances = this.#stances(project);
      const milestones = /** @type {MilestoneRow[]} decodes its own table */ (this.#rows(`SELECT * FROM inv_milestones WHERE project_id = ? AND removed_at IS NULL ORDER BY date, milestone_id`, project))
        .map((m) => this.#milestoneView(m, viewer, today, stances));
      return { ok: true, project, milestones };
    } catch { return noSuchProject(project); }
  }

  /* The projects a member is joined in (membership R120's read contract). */
  /** @param {string} member @returns {string[]} */
  #joinedProjects(member) {
    try { return /** @type {{project_id: string}[]} membership's participants, as its owner writes them */ (this.#rows(`SELECT project_id FROM project_participants WHERE member_id = ? AND state = 'joined' ORDER BY project_id`, member)).map((r) => r.project_id); }
    catch { return []; }
  }

  /** R3: `milestonesOverdue({viewer, at})`, for `notice-producers`: each overdue milestone once to each joined
   *  participant (key per milestone and date), and each reminder she asked for, on its day, to her alone. Nothing
   *  else reminds (DEC-94).
   *  @param {DueReadArgs} [args]
   *  @returns {OverdueAnswer} */
  milestonesOverdue({ viewer = null, at = null } = {}) {
    const member = this.#memberOf(viewer);
    if (!member) return { ok: true, due: [] };
    const today = filled(at) ? this.#today(at) : null;
    if (!today) return { ok: true, due: [], undetermined: true, why: word("steps.why.time_zone_held_group") };
    /** @type {DueNotice[]} */
    const due = [];
    try {
      for (const project of this.#joinedProjects(member)) {
        if (!this.#membership.isJoinedParticipant(project, member) || this.#projectSeen(project, viewer)) continue;
        const stances = this.#stances(project);
        for (const m of /** @type {MilestoneRow[]} decodes its own table */ (this.#rows(`SELECT * FROM inv_milestones WHERE project_id = ? AND removed_at IS NULL AND date < ? ORDER BY milestone_id`, project, today))) {
          const v = this.#milestoneView(m, viewer, today, stances);
          if (v.state === "met") continue;
          due.push({ kind: "overdue", milestone: v.milestone, project, name: v.name, date: v.date, state: v.state,
                     key: sha256HexSync(`investigation:overdue:${v.milestone}:${v.date}`) });
        }
      }
      for (const r of /** @type {ReminderRow[]} decodes its own tables */ (this.#rows(`SELECT r.seq, r.day, m.* FROM inv_milestone_reminders r JOIN inv_milestones m ON m.milestone_id = r.milestone_id
                                   WHERE r.member = ? AND r.day = ? AND m.removed_at IS NULL ORDER BY r.seq`, member, today))) {
        if (this.#projectSeen(r.project_id, viewer)) continue;
        due.push({ kind: "reminder", milestone: Number(r.milestone_id), project: r.project_id, name: r.name, date: r.date,
                   key: sha256HexSync(`investigation:reminder:${r.seq}`) });
      }
    } catch { return { ok: true, due: [] }; }
    return { ok: true, due };
  }

  /** R3: `milestoneReminder({milestone, at, by})`: a reminder she asked for, answered to her alone on that day.
   *  @param {MilestoneReminderArgs} [args]
   *  @returns {MilestoneReminderAnswer} */
  milestoneReminder({ milestone = null, at = null, by = null } = {}) {
    const g = this.#milestoneGate(milestone, by, "milestoneReminder");
    if (g.refusal) return g.refusal;
    if (!filled(at) || !isCalendarDate(at)) return refuse("MILESTONE_BAD_DATE", "a reminder names a calendar day, YYYY-MM-DD");
    const when = this.#at();
    return this.#record.transact(() => {
      this.#sql.exec(`INSERT INTO inv_milestone_reminders (milestone_id, project_id, member, day, at) VALUES (?,?,?,?,?)`,
        g.m.milestone_id, g.m.project_id, g.actor.member, at, when);
      return { ok: true, milestone: Number(g.m.milestone_id), day: at, at: when };
    });
  }

  /* ---- status reports (R6–R9) ---- */

  /* R6: the last report kept for the project (question null) or for that question in the project. */
  /** @param {string} project @param {string | null} question @returns {ReportRow | null | undefined} */
  #lastReport(project, question) {
    return /** @type {ReportRow | null | undefined} decodes its own table */ (question
      ? this.#one(`SELECT * FROM inv_reports WHERE project_id = ? AND question_id = ? ORDER BY report_id DESC LIMIT 1`, project, question)
      : this.#one(`SELECT * FROM inv_reports WHERE project_id = ? AND question_id IS NULL ORDER BY report_id DESC LIMIT 1`, project));
  }
  /* R6: the question a report is on, among the project's questions the viewer sees; a refusal else. */
  /** @param {string} project @param {string | null | undefined} question @param {Viewer} viewer
   *  @returns {{refusal: InvestigationRefusal, question?: undefined, qs?: undefined} | {question: string | null, qs: ProjectQuestion[] | null, refusal?: undefined}} */
  #reportQuestion(project, question, viewer) {
    if (question === undefined || question === null || question === "") return { question: null, qs: this.#questionsSeen(project, viewer) };
    const qs = this.#questionsSeen(project, viewer);
    if (!qs || !qs.some((q) => q.inquiry === question))
      return { refusal: refuse("NO_SUCH_QUESTION", "no question this project draws on by that id that you can see", { question }) };
    return { question, qs };
  }

  /** R6, R8: `reportDraft({project, question?, viewer})` composes, by code and with no AI, from the record since the
   *  last report kept for that project (or that question in it): steps taken and ended, with outcomes and learned
   *  lines; what was found; what is waiting. Each line cites its source; only what the viewer sees enters; handles
   *  appear only as attribution, never counted. It writes nothing.
   *  @param {ReportDraftArgs} [args]
   *  @returns {ReportDraftAnswer} */
  reportDraft({ project = null, question = null, viewer = null } = {}) {
    const seen = this.#projectSeen(project, viewer);
    if (seen) return seen;
    if (!filled(project)) return noSuchProject(null); /* never: a project not filled is not seen */
    const rq = this.#reportQuestion(project, question, viewer);
    if (rq.refusal) return rq.refusal;
    if (rq.qs === null) return { ok: false, reason: "UNDETERMINED", project, detail: "the questions this project draws on could not be read, so no draft was made" };
    return this.#draft(project, rq.question, rq.qs, viewer);
  }

  /** @param {string} project @param {string | null} question @param {ProjectQuestion[]} qs @param {Viewer} viewer @returns {Undetermined | Draft} */
  #draft(project, question, qs, viewer) {
    const last = this.#lastReport(project, question);
    const since = last ? last.at : null;
    /** @type {unknown} */
    const kept = last ? parse(last.steps_json) ?? {} : {};
    const before = /** @type {{readonly [step: string]: unknown}} decodes its own column, the steps' states it was kept against */ (kept);
    /** @param {string | null} t @returns {boolean} */
    const after = (t) => filled(t) && (since === null || t > since);
    const steps = this.#workSteps(project, viewer, qs, question);
    if (steps === null) return { ok: false, reason: "UNDETERMINED", project, detail: "the steps could not be read, so no draft was made" };
    /** @type {DraftLine[]} */
    const lines = [];
    /** @param {string} section @param {string} text @param {LineSource} source @returns {number} */
    const line = (section, text, source) => lines.push({ section, text, source });
    /** @type {{readonly [outcome: string]: string | undefined}} */
    const outcomeWords = { helped: "helped", dead_end: word("investigation.dead_end"), undetermined: word("investigation.judged") };
    /** @type {StepView[]} */
    const ended = [];
    for (const s of steps) {
      const doer = s.doer === "system" ? "the system" : s.doer;
      if (after(s.at)) line("taken", word("investigation.took_step", { doer: String(doer), work: String(s.work) }), { kind: "step", id: s.step });
      if (STEP_CLOSED.includes(s.state) && !STEP_CLOSED.includes(before[s.step])) {
        ended.push(s);
        const outs = (s.outcomes ?? []).map((o) => `${o.question ? `for ${o.question} ` : ""}${outcomeWords[o.outcome] ?? o.outcome}`).join("; ");
        line("ended", `${s.state === "ended" ? "Ended" : "Set aside"}: ${s.work}${outs ? ` (${outs})` : ""}`, { kind: "step", id: s.step });
        for (const l of s.learned ?? []) line("ended", word("investigation.wrote_learned", { by: String(l.by ?? "a member"), text: String(l.text) }), { kind: "step", id: s.step });
      }
    }
    /* what was found: products of the steps taken or ended since, legs added, the project's conclusions and withdrawals */
    const touched = steps.filter((s) => after(s.at) || ended.includes(s));
    for (const s of touched) {
      /** @type {ProductsRead | null} */
      let p = null;
      try { const st = this.#steps; p = st ? st.productsOf({ step: s.step, viewer }) : null; } catch { p = null; }
      for (const x of (p && p.ok ? p.products : [])) line("found", word("investigation.step_produced", { work: String(s.work), kind: String(x.kind), id: String(x.id) }), { kind: x.kind, id: x.id, step: s.step });
    }
    const scope = question ? qs.filter((q) => q.inquiry === question) : qs;
    for (const q of scope) {
      /** @type {BasisAnswer | null} */
      let b = null;
      try { const le = this.#legEarning; b = le ? le.basisFor(q.inquiry) : null; } catch { b = null; }
      for (const l of (b && b.ok ? b.legs : [])) {
        if (!after(l.at) || !this.#legSeen(l, viewer)) continue;
        line("found", word("investigation.leg_added_resting", { role: String(l.role === "cuts_against" ? "cutting against" : "supporting"), inquiry: String(q.inquiry), target_id: String(l.target_id), grade: String(l.grade ? ` at grade ${l.grade}` : "") }),
          { kind: "leg", id: q.inquiry, target: l.target_id });
      }
      /** @type {ConclusionRecord | null} */
      let rec = null;
      try { const bv = this.#basisVersions; rec = bv ? bv.conclusionRecordOf(project, q.inquiry, viewer) : null; } catch { rec = null; }
      for (const h of (rec && Array.isArray(rec.history) ? rec.history : [])) {
        if (!after(h.at)) continue;
        if (h.act === "concluded") line("found", word("investigation.project_concluded", { inquiry: String(q.inquiry), claim: String(h.claim ?? word("investigation.claim_cannot_read")) }), { kind: "conclusion", id: q.inquiry });
        else if (h.act === "withdrawn") line("found", word("investigation.project_withdrew_conclusion", { inquiry: String(q.inquiry) }), { kind: "conclusion", id: q.inquiry });
      }
    }
    /* what is waiting: step waits, the questions' waits (inquiry R55, R58), open milestones */
    for (const s of steps) {
      if (STEP_CLOSED.includes(s.state)) continue;
      for (const w of s.waits ?? []) {
        if (w.met === true) continue;
        const wo = w.on;
        const on = "step" in wo && wo.step ? `the step ${wo.step}` : "date" in wo && wo.date ? `the date ${wo.date}` : "arrival" in wo && wo.arrival ? `${wo.arrival.kind} ${wo.arrival.id}` : word("investigation.something_cannot_see");
        line("waiting", localize("investigation.index.work_waits_on_on", "\"{work}\" waits on {on}", { work: String(s.work), on: String(on) }), { kind: "step", id: s.step });
      }
    }
    for (const q of scope) {
      /** @type {QuestionWaits | null} */
      let w = null;
      try { const iq = this.#inquiry; w = iq ? iq.questionWaits({ question: q.inquiry, viewer }) : null; } catch { w = null; }
      for (const x of (w && Array.isArray(w.waits) ? w.waits : []))
        if (x.state !== "ended") line("waiting", `${q.inquiry} waits on ${x.text}${x.date ? ` by ${x.date}` : ""}`, { kind: "wait", id: q.inquiry, index: x.index });
    }
    /** @type {DocumentWaits | null} */
    let dw = null;
    try { const iq = this.#inquiry; dw = scope.length && iq ? iq.documentWaits({ questions: scope.map((q) => q.inquiry), viewer }) : null; } catch { dw = null; }
    for (const e of (dw && "questions" in dw && Array.isArray(dw.questions) ? dw.questions : []))
      for (const x of (Array.isArray(e.waits) ? e.waits : [])) line("waiting", word("investigation.waits_document_set", { question: String(e.question), document: String(x.document) }), { kind: "document-wait", id: e.question, document: x.document });
    if (!question) {
      const today = this.#today(this.#now());
      const stances = new Map(qs.map((q) => [q.inquiry, q.stance]));
      for (const m of /** @type {MilestoneRow[]} decodes its own table */ (this.#rows(`SELECT * FROM inv_milestones WHERE project_id = ? AND removed_at IS NULL ORDER BY date, milestone_id`, project))) {
        const v = this.#milestoneView(m, viewer, today, stances);
        if (v.state !== "met") line("waiting", word("investigation.milestone", { name: String(v.name), date: String(v.date), state: String(v.state) }), { kind: "milestone", id: v.milestone });
      }
    }
    /** @type {[string, string][]} */
    const heads = [["taken", "Steps taken"], ["ended", "Steps ended"], ["found", word("investigation.found")], ["waiting", word("investigation.waiting")]];
    const text = heads.map(([k, h]) => {
      const ls = lines.filter((l) => l.section === k);
      return ls.length ? `${h}\n${ls.map((l) => `- ${l.text} [${l.source.kind} ${l.source.id}]`).join("\n")}` : null;
    }).filter(Boolean).join("\n\n");
    return { ok: true, project, question, since, lines, text, drafted_by: "code", machine_work: false };
  }
  /* A leg the viewer may see: one on a bundle she sees, or on a target that is no bundle (a passage, a derived
     connection), which the inquiry's own sight covers. */
  /** @param {BasisLegRow} leg @param {Viewer} viewer @returns {boolean} */
  #legSeen(leg, viewer) {
    const t = leg && typeof leg.target_id === "string" ? leg.target_id : "";
    if (!t) return false;
    try { return this.#record.bundleInfo(t) ? this.#membership.inSight(t, viewer) === true : true; } catch { return false; }
  }

  /** R7, R9: `reportKeep({project, question?, text, since, corrects?, by})`, by a joined participant: kept as she keeps
   *  it, dated, with its author, never edited after; a later report may correct it. Nothing requires or schedules one.
   *  @param {ReportKeepArgs} [args]
   *  @returns {ReportKeepAnswer} */
  reportKeep({ project = null, question = null, text = null, since = null, corrects = null, by = null } = {}) {
    const g = this.#memberGate(project, by, "reportKeep");
    if (g.refusal) return g.refusal;
    if (!filled(project)) return noSuchProject(null); /* never: the gate lets only a project it sees through */
    const rq = this.#reportQuestion(project, question, g.actor.viewer);
    if (rq.refusal) return rq.refusal;
    if (!filled(text) || chars(text) > REPORT_MAX) return refuse("REPORT_NO_TEXT", `a report is 1–${REPORT_MAX} characters`);
    const at = this.#at();
    if (since !== null && since !== undefined && (!filled(since) || !ISO.test(since) || Date.parse(since) > Date.parse(at) + 1000))
      return refuse("REPORT_BAD_SINCE", "since is an ISO instant no later than now");
    /** @type {{report_id: number} | null | undefined} */
    let corr = null;
    if (corrects !== null && corrects !== undefined) {
      corr = /** @type {{report_id: number} | null | undefined} decodes its own table */ (this.#one(`SELECT report_id FROM inv_reports WHERE report_id = ? AND project_id = ?`, Number(corrects), project));
      if (!corr) return refuse("REPORT_NO_TEXT", "the report it corrects is not one of this project's", { corrects });
    }
    const steps = rq.qs === null ? null : this.#workSteps(project, g.actor.viewer, rq.qs, rq.question);
    const snapshot = Object.fromEntries((steps ?? []).map((s) => [s.step, s.state]));
    const last = this.#lastReport(project, rq.question);
    const from = filled(since) ? since : last ? last.at : at;
    return this.#record.transact(() => {
      this.#sql.exec(`INSERT INTO inv_reports (project_id, question_id, text, since, corrects, steps_json, author, at) VALUES (?,?,?,?,?,?,?,?)`,
        project, rq.question, text, from, corr ? Number(corr.report_id) : null, json(snapshot), g.actor.member, at);
      return { ok: true, report: Number(/** @type {MaxRow} decodes its own table, the row just written */ (this.#one(`SELECT MAX(report_id) AS id FROM inv_reports`)).id), project, question: rq.question, at };
    });
  }

  /** R7: `reportsOf({project, viewer})`: the kept reports, newest first, to the project's participants.
   *  @param {ProjectReadArgs} [args]
   *  @returns {ReportsAnswer} */
  reportsOf({ project = null, viewer = null } = {}) {
    const seen = this.#projectSeen(project, viewer);
    if (seen) return seen;
    if (!filled(project)) return noSuchProject(null); /* never: a project not filled is not seen */
    /** @type {ReportView[]} */
    const reports = /** @type {ReportRow[]} decodes its own table */ (this.#rows(`SELECT * FROM inv_reports WHERE project_id = ? ORDER BY report_id DESC LIMIT 500`, project))
      .filter((r) => !r.question_id || this.#seenBundle(r.question_id, viewer))
      .map((r) => {
        /** @type {ReportView} */
        const v = { report: Number(r.report_id), question: r.question_id ?? null, text: r.text, since: r.since, author: this.#handle(r.author), at: r.at };
        if (r.corrects) v.corrects = Number(r.corrects);
        return v;
      });
    return { ok: true, project, reports };
  }

  /* ---- the warning about a person in no public role (R22) ---- */

  /* inquiry R59's test over `text`, for `viewer`: null when it names no person in no public role, or when the test
     cannot be asked (a warning, never a refusal). */
  /** @param {string} text @param {Viewer} viewer @returns {PersonWarning | null} */
  #warning(text, viewer) {
    try {
      if (this.#personWarning) return this.#personWarning({ text, viewer }) ?? null;
      const inq = this.#inquiry;
      const facts = inq && typeof inq.personFacts === "function" ? inq.personFacts({ text, viewer }) : [];
      return inquiryPersonWarning({ text, entities: facts, viewer }) ?? null;
    } catch { return null; }
  }

  /* ---- the intake interview (R11–R13) ---- */

  /** R11: `interviewForm({project, viewer})`: the one page the by-hand path asks, the six questions as `skills` holds
   *  them.
   *  @param {ProjectReadArgs} [args]
   *  @returns {InterviewFormAnswer} */
  interviewForm({ project = null, viewer = null } = {}) {
    const seen = this.#projectSeen(project, viewer);
    if (seen) return seen;
    if (!filled(project)) return noSuchProject(null); /* never: a project not filled is not seen */
    return { ok: true, project, questions: INTAKE_QUESTIONS.map((q, i) => ({ index: i, question: q })), path: "by_hand" };
  }

  /* R12: six answers read from an array of strings or of `{answer}`; null when not six strings. */
  /** @param {unknown} a @returns {string[] | null} */
  static #answers(a) {
    if (!isList(a) || a.length !== INTAKE_QUESTIONS.length) return null;
    const out = a.map((x) => (typeof x === "string" ? x : isObj(x) && typeof x.answer === "string" ? x.answer : null));
    if (out.some((x) => x === null || chars(x) > ANSWER_MAX) || !out.some((x) => x !== null && x.trim() !== "")) return null;
    return out.map((x) => (x ?? "").trim()); /* none is null here: the check above refused it */
  }

  /** R12, R22: `interviewKeep({project, answers, from_draft?, by})`, by a joined participant, after she checks them:
   *  each answer kept in her words as narrative, with whether it began as the assistant's draft and was kept unchanged
   *  or edited (record-grammar R52). The interview is a project-placed step of the project, its record the step's
   *  product, held here.
   *  @param {InterviewKeepArgs} [args]
   *  @returns {InterviewKeepAnswer} */
  interviewKeep({ project = null, answers = null, from_draft = null, by = null } = {}) {
    const g = this.#memberGate(project, by, "interviewKeep");
    if (g.refusal) return g.refusal;
    if (!filled(project)) return noSuchProject(null); /* never: the gate lets only a project it sees through */
    const mine = Investigation.#answers(answers);
    if (!mine) return refuse("INTERVIEW_BAD_ANSWERS", `six answers, each 0–${ANSWER_MAX} characters, at least one written`);
    /** @type {string[] | null} */
    let draft = null;
    if (from_draft !== null && from_draft !== undefined) {
      draft = isObj(from_draft) ? Investigation.#answers(from_draft.answers) : null;
      if (!draft) return refuse("INTERVIEW_BAD_ANSWERS", "the assistant's draft holds the same six answers");
    }
    const drafted = draft;
    /** @type {KeptAnswer[]} */
    const kept = mine.map((answer, i) => {
      const began = !!drafted && drafted[i] !== "";
      return { index: i, question: INTAKE_QUESTIONS[i], answer, kind: "narrative", began_as_draft: began,
               kept: began ? (drafted && drafted[i] === answer ? "unchanged" : "edited") : null };
    });
    const warning = this.#warning(mine.join("\n"), g.actor.viewer);
    const at = this.#at();
    return this.#record.transact(() => {
      const s = needed(this.#steps, "steps");
      const made = s.stepCreate({ place: { project }, work: INTERVIEW_WORK, project, by });
      if (!made || made.ok !== true) return made;
      const st = s.stepStart({ step: made.step, by });
      if (!st || st.ok !== true) return st;
      const en = s.stepEnd({ step: made.step, end: "ended", by });
      if (!en || en.ok !== true) return en;
      const acceptance = draft
        ? acceptanceRecord({ proposal: `interview-draft:${made.step}`, form: kept.every((k) => !k.began_as_draft || k.kept === "unchanged") ? "as_proposed" : "edited",
                             by, at, kind: "interview" })
        : null;
      this.#sql.exec(`INSERT INTO inv_interviews (project_id, step_id, answers_json, acceptance_json, run, warning_json, author, at) VALUES (?,?,?,?,?,?,?,?)`,
        project, made.step, json(kept), acceptance ? json(acceptance) : null, draft && isObj(from_draft) && filled(from_draft.run) ? from_draft.run : null,
        warning ? json(warning) : null, g.actor.member, at);
      const id = Number(/** @type {MaxRow} decodes its own table, the row just written */ (this.#one(`SELECT MAX(interview_id) AS id FROM inv_interviews`)).id);
      return { ok: true, interview: id, project, step: made.step, answers: kept, ...(acceptance ? { acceptance } : {}),
               ...(warning ? { warning } : {}), at };
    });
  }

  /** R13: `interviewOf({project, viewer})`: the kept interviews, each labelled as the member's own account.
   *  @param {ProjectReadArgs} [args]
   *  @returns {InterviewsAnswer} */
  interviewOf({ project = null, viewer = null } = {}) {
    const seen = this.#projectSeen(project, viewer);
    if (seen) return seen;
    if (!filled(project)) return noSuchProject(null); /* never: a project not filled is not seen */
    /** @type {InterviewView[]} */
    const interviews = /** @type {InterviewRow[]} decodes its own table */ (this.#rows(`SELECT * FROM inv_interviews WHERE project_id = ? ORDER BY interview_id`, project)).map((r) => {
      const handle = this.#handle(r.author);
      /** @type {InterviewView} */
      const v = { interview: Number(r.interview_id), step: r.step_id, author: handle,
               label: word("investigation.label.account_words_narrative", { handle: String(handle ?? "a member") }),
               evidence: false, answers: /** @type {KeptAnswer[] | null} decodes its own column */ (parse(r.answers_json)) ?? [],
               acceptance: /** @type {Readonly<Acceptance> | null} decodes its own column */ (parse(r.acceptance_json)), at: r.at };
      if (r.warning_json) v.warning = /** @type {PersonWarning | null} decodes its own column, inquiry's warning as kept */ (parse(r.warning_json));
      return v;
    });
    return { ok: true, project, interviews };
  }

  /* ---- narrative claims (R14, R15) ---- */

  /** R14, R22: `narrativeClaim({project, source, text, about?, by})`: a claim in a member's narrative about what a
   *  public body said or did, a quoted span of an interview answer (`{interview, answer}`) or her own words
   *  (`{own: true}`).
   *  @param {NarrativeClaimArgs} [args]
   *  @returns {NarrativeClaimAnswer} */
  narrativeClaim({ project = null, source = null, text = null, about = null, by = null } = {}) {
    const g = this.#memberGate(project, by, "narrativeClaim");
    if (g.refusal) return g.refusal;
    if (!filled(project)) return noSuchProject(null); /* never: the gate lets only a project it sees through */
    if (!filled(text) || chars(text.trim()) > CLAIM_MAX) return refuse("CLAIM_NO_TEXT", `a claim is 1–${CLAIM_MAX} characters`);
    if (about !== null && about !== undefined && (!filled(about) || chars(about) > ABOUT_MAX)) return refuse("CLAIM_NO_TEXT", `what it is about is 1–${ABOUT_MAX} characters`);
    /** @type {ClaimSource} */
    let src;
    if (isObj(source) && source.own === true && Object.keys(source).length === 1) src = { own: true };
    else if (isObj(source) && source.interview !== undefined && typeof source.answer === "number" && Number.isInteger(source.answer)) {
      const iv = /** @type {InterviewRow | null | undefined} decodes its own table */ (this.#one(`SELECT * FROM inv_interviews WHERE interview_id = ? AND project_id = ?`, Number(source.interview), project));
      if (!iv) return refuse("NO_SUCH_INTERVIEW", "no interview of this project by that number", { interview: source.interview });
      /** @type {unknown} */
      const held = parse(iv.answers_json) ?? [];
      const a = /** @type {KeptAnswer[]} decodes its own column */ (held)[source.answer];
      if (!a || typeof a.answer !== "string" || !a.answer.includes(text.trim()))
        return refuse("CLAIM_BAD_SOURCE", "the claim is not a quoted span of that answer");
      src = { interview: Number(iv.interview_id), answer: source.answer };
    } else return refuse("CLAIM_BAD_SOURCE", "a claim's source is {interview, answer} or {own: true}");
    const warning = this.#warning(`${text}\n${about ?? ""}`, g.actor.viewer);
    const at = this.#at();
    return this.#record.transact(() => {
      this.#sql.exec(`INSERT INTO inv_claims (project_id, source_json, text, about, warning_json, author, at) VALUES (?,?,?,?,?,?,?)`,
        project, json(src), text.trim(), filled(about) ? about.trim() : null, warning ? json(warning) : null, g.actor.member, at);
      const id = Number(/** @type {MaxRow} decodes its own table, the row just written */ (this.#one(`SELECT MAX(claim_id) AS id FROM inv_claims`)).id);
      /** @type {ClaimKept} */
      const kept = { ok: true, claim: id, project, stated_as: "as_recalled", at };
      if (warning) kept.warning = warning;
      return kept;
    });
  }

  /** @param {number | string | null} claim @returns {ClaimRow | null | undefined} */
  #claimRow(claim) {
    return Number.isSafeInteger(Number(claim)) && claim !== null && claim !== "" ? /** @type {ClaimRow | null | undefined} decodes its own table */ (this.#one(`SELECT * FROM inv_claims WHERE claim_id = ?`, Number(claim))) : null;
  }

  /** R14, R21: `claimFindStep({claim, question?, run?, by})`: a member creates the "find the record" step, on the
   *  claim's question (one the project draws on) or in the project; the assistant proposes it (`steps` R24).
   *  @param {ClaimFindStepArgs} [args]
   *  @returns {ClaimFindStepAnswer} */
  claimFindStep({ claim = null, question = null, run = null, by = null } = {}) {
    const c = this.#claimRow(claim);
    const a = this.#actor(by);
    const noSuch = refuse("NO_SUCH_CLAIM", "no claim by that number is held that you can see", { claim: claim ?? null });
    if (!c || !a) return noSuch;
    const viewer = a.machine ? this.#principal(by, run) : a.viewer;
    if (!viewer) return refuse("PLAN_NOT_YOUR_RUN", "the assistant proposes only for a run it holds", { run: run ?? null });
    if (this.#projectSeen(c.project_id, viewer)) return noSuch;
    if (filled(question)) {
      const qs = this.#questionsSeen(c.project_id, viewer);
      if (!qs || !qs.some((q) => q.inquiry === question)) return refuse("NO_SUCH_QUESTION", "no question this project draws on by that id that you can see", { question });
    }
    const place = filled(question) ? { questions: [question] } : { project: c.project_id };
    const work = `${FIND_WORK_PREFIX}${c.text}`.slice(0, 500);
    if (a.machine) {
      const p = needed(this.#steps, "steps").stepPropose({ place, work, why: word("investigation.why.member_recalls_record"), run, by: a.by });
      if (!p || p.ok !== true) return p;
      this.#sql.exec(`UPDATE inv_claims SET find_proposal = ? WHERE claim_id = ?`, Number(p.proposal), c.claim_id);
      return { ok: true, claim: Number(c.claim_id), proposal: p.proposal, label: p.label };
    }
    if (c.find_step) return { ok: true, claim: Number(c.claim_id), step: c.find_step, already: true };
    return this.#record.transact(() => {
      const made = needed(this.#steps, "steps").stepCreate({ place, work, project: c.project_id, by });
      if (!made || made.ok !== true) return made;
      this.#sql.exec(`UPDATE inv_claims SET find_step = ? WHERE claim_id = ?`, made.step, c.claim_id);
      return { ok: true, claim: Number(c.claim_id), step: made.step, at: made.at };
    });
  }

  /** R15: `claimFound({claim, record, by})`: a member ties the record to the claim's find step (`steps` R9) and marks
   *  the claim found.
   *  @param {ClaimFoundArgs} [args]
   *  @returns {ClaimFoundAnswer} */
  claimFound({ claim = null, record = null, step = null, by = null } = {}) {
    const c = this.#claimRow(claim);
    const a = this.#actor(by);
    if (a && a.machine) return refuse("INVESTIGATION_MEMBER_ONLY", "marking a claim found is a member's act");
    if (!c || !a || this.#projectSeen(c.project_id, a.viewer)) return refuse("NO_SUCH_CLAIM", "no claim by that number is held that you can see", { claim: claim ?? null });
    /* a find step the assistant proposed and a member accepted is named by `step` */
    const find = c.find_step ?? (filled(step) ? step : null);
    if (!find) return refuse("CLAIM_NO_FIND_STEP", "the claim has no find step yet");
    const at = this.#at();
    return this.#record.transact(() => {
      const t = needed(this.#steps, "steps").stepProduct({ step: find, record, by });
      if (!t || t.ok !== true) return t;
      this.#sql.exec(`UPDATE inv_claims SET find_step = ?, found_record = ?, found_by = ?, found_at = ? WHERE claim_id = ?`,
        find, t.product.id, a.member, at, c.claim_id);
      return { ok: true, claim: Number(c.claim_id), stated_as: "found", record: t.product.id, at };
    });
  }

  /* R15: a claim's look: the find step's looks (observation-log), "looked for and not found" naming where. */
  /** @param {ClaimRow} c @param {Viewer} viewer @returns {Look} */
  #look(c, viewer) {
    if (!c.find_step) return { state: "not_yet_looked_for" };
    /** @type {ProductsRead | null} */
    let p = null;
    try { const st = this.#steps; p = st ? st.productsOf({ step: c.find_step, viewer }) : null; } catch { p = null; }
    const absent = (p && p.ok && Array.isArray(p.looks) ? p.looks : []).filter((l) => l.state === "LOOKED_ABSENT" || l.state === "LOOKED_INDETERMINATE");
    if (!absent.length) return { state: "not_yet_looked_for" };
    return { state: "looked_for_and_not_found", where: absent.map((l) => ({ level: l.level, subject_kind: l.subject_kind, subject: l.subject, state: l.state, at: l.at })) };
  }

  /** R15: `claimsOf({project, viewer})`: each claim as recalled until found, with its look; never shown as what the body
   *  said while it is as recalled.
   *  @param {ProjectReadArgs} [args]
   *  @returns {ClaimsAnswer} */
  claimsOf({ project = null, viewer = null } = {}) {
    const seen = this.#projectSeen(project, viewer);
    if (seen) return seen;
    if (!filled(project)) return noSuchProject(null); /* never: a project not filled is not seen */
    /** @type {ClaimView[]} */
    const claims = /** @type {ClaimRow[]} decodes its own table */ (this.#rows(`SELECT * FROM inv_claims WHERE project_id = ? ORDER BY claim_id`, project)).map((c) => {
      const handle = this.#handle(c.author);
      const found = !!c.found_record && this.#recordSeen(c.found_record, viewer);
      return { claim: Number(c.claim_id), source: /** @type {ClaimSource | null} decodes its own column */ (parse(c.source_json)), text: c.text, about: c.about ?? null, author: handle,
               stated_as: found ? "found" : "as_recalled",
               label: found ? word("investigation.label.found_record", { found_record: String(c.found_record) }) : word("investigation.label.recalls_body_said", { handle: String(handle ?? "a member") }),
               ...(found ? { found: { record: c.found_record, by: this.#handle(c.found_by), at: c.found_at } } : { look: this.#look(c, viewer) }),
               find_step: c.find_step ?? null, ...(c.find_proposal ? { find_proposal: Number(c.find_proposal) } : {}),
               ...(c.warning_json ? { warning: /** @type {PersonWarning | null} decodes its own column, inquiry's warning as kept */ (parse(c.warning_json)) } : {}), at: c.at };
    });
    return { ok: true, project, claims };
  }
  /** @param {string} id @param {Viewer} viewer @returns {boolean} */
  #recordSeen(id, viewer) { try { return this.#record.bundleInfo(id) ? this.#membership.inSight(id, viewer) === true : true; } catch { return false; } }

  /* ---- a firsthand account (R16) ---- */

  /** R16: `firsthandAccount({words, observedAt, title?, by})`: a member who was present records it through the built
   *  `testify` path (`provenance` R28), testimony graded and labelled as hers; this module grades nothing and keeps
   *  nothing of it. Its answer is provenance's `testify`'s, which states no answer type yet.
   *  @param {{words?: unknown, observedAt?: unknown, title?: unknown, by?: Viewer}} [args] */
  firsthandAccount({ words = null, observedAt = null, title = null, by = null } = {}) {
    const a = this.#actor(by);
    if (!a || a.machine) return refuse("INVESTIGATION_MEMBER_ONLY", "a firsthand account is a person's own word");
    const r = needed(this.#provenance, "provenance").testify({ words, observedAt, title, author: by });
    if (!r || r.ok !== true) return r;
    const handle = this.#handle(a.member);
    return { ...r, label: word("investigation.label.firsthand_account_testimony", { handle: String(handle ?? "a member") }) };
  }

  /* ---- planning proposals (R20) ---- */

  /** @param {Viewer} by @param {unknown} run @returns {string | null} */
  #principal(by, run) {
    /** @type {unknown} */
    let held = null;
    try { held = this.#runHolder && filled(run) ? this.#runHolder.fn(by, run) : null; } catch { held = null; }
    return isObj(held) && filled(held.principal) ? held.principal : null;
  }

  /** R20, R21: `planPropose({project, kind, text, question?, run, by})`, from mode `enquire`: a proposed question or step
   *  drawn from a member's words, stored apart and labelled the system's; never a question or step until accepted.
   *  @param {PlanProposeArgs} [args]
   *  @returns {PlanProposeAnswer} */
  planPropose({ project = null, kind = null, text = null, question = null, run = null, by = null } = {}) {
    if (!isMachineIdentity(by)) return refuse("PLAN_NOT_A_MACHINE", "a proposal is the assistant's; a member writes her own");
    const viewer = this.#principal(by, run);
    if (!viewer) return refuse("PLAN_NOT_YOUR_RUN", "the assistant proposes only for a run it holds", { run: run ?? null });
    const seen = this.#projectSeen(project, viewer);
    if (seen) return seen;
    if (!filled(project)) return noSuchProject(null); /* never: a project not filled is not seen */
    if (typeof kind !== "string" || !PLAN_KINDS.includes(kind)) return refuse("PLAN_BAD_KIND", `a proposal is a ${PLAN_KINDS.join(" or a ")}`);
    if (!filled(text) || chars(text.trim()) > PLAN_MAX) return refuse("PLAN_NO_TEXT", `1–${PLAN_MAX} characters`);
    if (filled(question)) {
      const qs = this.#questionsSeen(project, viewer);
      if (!qs || !qs.some((q) => q.inquiry === question)) return refuse("NO_SUCH_QUESTION", "no question this project draws on by that id", { question });
    }
    const at = this.#at();
    const state = lawProposalState(by);
    return this.#record.transact(() => {
      this.#sql.exec(`INSERT INTO inv_plan_proposals (project_id, kind, text, question_id, run, by_actor, label_state, status, at) VALUES (?,?,?,?,?,?,?,?,?)`,
        project, kind, text.trim(), filled(question) ? question : null, run, by, state, "proposed", at);
      const id = Number(/** @type {MaxRow} decodes its own table, the row just written */ (this.#one(`SELECT MAX(proposal_id) AS id FROM inv_plan_proposals`)).id);
      return { ok: true, proposal: id, label: { by, state, machine_work: state === "machine_proposed" }, at };
    });
  }

  /** @param {PlanRow} p @returns {PlanView} */
  #planView(p) {
    /** @type {PlanView} */
    const v = { proposal: Number(p.proposal_id), project: p.project_id, kind: p.kind, text: p.text, question: p.question_id ?? null,
             label: { by: p.by_actor, state: p.label_state, machine_work: p.label_state === "machine_proposed" }, status: p.status, at: p.at };
    if (p.status !== "proposed") {
      v.form = p.form;
      v.made = p.made;
      v.reason = p.reason;
      v.acceptance = /** @type {Readonly<Acceptance> | null} decodes its own column */ (parse(p.acceptance_json));
      v.decided_by = this.#handle(p.decided_by);
      v.decided_at = p.decided_at;
    }
    return v;
  }

  /** R20: `planProposals({project, viewer})`: the project's proposals, a set-aside one with her reason.
   *  @param {ProjectReadArgs} [args]
   *  @returns {PlanProposalsAnswer} */
  planProposals({ project = null, viewer = null } = {}) {
    const seen = this.#projectSeen(project, viewer);
    if (seen) return seen;
    if (!filled(project)) return noSuchProject(null); /* never: a project not filled is not seen */
    return { ok: true, project, proposals: /** @type {PlanRow[]} decodes its own table */ (this.#rows(`SELECT * FROM inv_plan_proposals WHERE project_id = ? ORDER BY proposal_id`, project)).map((p) => this.#planView(p)) };
  }

  /** R20: `planAccept({proposal, form, text?, reason?, by})`: the member's one accepting act (record-grammar R52): a
   *  question by her own promotion, a step by `steps` R1 in her name; `own_instead` sets the proposal aside for her own
   *  words. Nothing becomes a question or step without it. R23: a proposal absent or unseen is refused with this
   *  module's own `NO_SUCH_PLANNING_PROPOSAL` (C-146.21), never intent's `NO_SUCH_PROPOSAL`.
   *  @param {PlanAcceptArgs} [args]
   *  @returns {PlanAcceptAnswer} */
  planAccept({ proposal = null, form = null, text = null, reason = null, by = null } = {}) {
    const p = Number.isSafeInteger(Number(proposal)) && proposal !== null && proposal !== ""
      ? /** @type {PlanRow | null | undefined} decodes its own table */ (this.#one(`SELECT * FROM inv_plan_proposals WHERE proposal_id = ?`, Number(proposal))) : null;
    const a = this.#actor(by);
    if (a && a.machine) return refuse("INVESTIGATION_MEMBER_ONLY", "accepting a proposal is a member's act");
    if (!p || !a || this.#projectSeen(p.project_id, a.viewer)) return refuse("NO_SUCH_PLANNING_PROPOSAL", "no planning proposal by that number is held that you can see", { proposal: proposal ?? null });
    const g = this.#memberGate(p.project_id, by, "planAccept");
    if (g.refusal) return g.refusal;
    if (p.status !== "proposed") return refuse("PLAN_DECIDED", `this proposal was ${p.status === "accepted" ? "taken up" : "set aside"}`, { proposal: Number(p.proposal_id) });
    if (typeof form !== "string" || !ACCEPTANCE_FORMS.includes(form)) return refuse("PLAN_BAD_FORM", `the form is one of ${ACCEPTANCE_FORMS.join(", ")}`);
    const words = form === "as_proposed" ? p.text : text;
    if (!filled(words) || chars(words.trim()) > PLAN_MAX) return refuse("PLAN_NO_TEXT", `1–${PLAN_MAX} characters`);
    if (reason !== null && reason !== undefined && (!filled(reason) || chars(reason) > REASON_MAX)) return refuse("INVESTIGATION_NO_REASON", `1–${REASON_MAX} characters`);
    const at = this.#at();
    return this.#record.transact(() => {
      /** @type {string} */
      let made;
      if (p.kind === "step") {
        const r = needed(this.#steps, "steps").stepCreate({ place: p.question_id ? { questions: [p.question_id] } : { project: p.project_id }, work: words.trim(), project: p.project_id, by });
        if (!r || r.ok !== true) return r;
        made = r.step;
      } else {
        const r = this.#openQuestion(words.trim(), p, by, a.viewer, at);
        if (!r || r.ok !== true) return r;
        made = r.bundleId;
      }
      const acceptance = acceptanceRecord({ proposal: `plan:${p.proposal_id}`, form, by, at, kind: `plan-${p.kind}` });
      this.#sql.exec(`UPDATE inv_plan_proposals SET status = ?, form = ?, acceptance_json = ?, made = ?, reason = ?, decided_by = ?, decided_at = ? WHERE proposal_id = ?`,
        form === "own_instead" ? "set_aside" : "accepted", form, json(acceptance), made, filled(reason) ? reason.trim() : null, a.member, at, p.proposal_id);
      return { ok: true, proposal: Number(p.proposal_id), form, kind: p.kind, made, acceptance, at };
    });
  }

  /* R20: a question opened by the member's own promotion, at `surfaced`, in her name. */
  /** @param {string} question @param {PlanRow} p @param {Viewer} by @param {string} viewer @param {string} at @returns {MintExhausted | PromoteAnswer} */
  #openQuestion(question, p, by, viewer, at) {
    /* `INQ` is a sequential prefix, so record-core answers it an id and never `MINT_EXHAUSTED` (its R76 is opaque prefixes') */
    const minted = this.#record.allocId("INQ", at.slice(0, 4));
    if (!("id" in minted)) return minted;
    const id = `${minted.id}-question`;
    const text = ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: ${yamlString(question.slice(0, 120))}`,
      "current_state: surfaced", "prior_state: null", `created: "${at}"`, `last_updated: "${at}"`,
      "produced_by:", "  mode: human", "  capability_tier: session", "references: []", "state_history: []",
      "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []",
      "surfaced_by: human", 'disposition_reason: ""', "---", "", "## Question", "", question, "", word("conformance.rests"), "",
      word("investigation.taken_member_planning", { by_actor: String(p.by_actor), run: String(p.run) }), "", "## Conclusion", "",
      word("conformance.falsify"), "", "## Session Log", "", `### Session ${at} | Surfaced | ${by}`,
      word("investigation.changes_opened_member"), "", "## Review Notes", ""].join("\n");
    return this.#promotion.promote({ bundleId: id, base: null, snapKey: `${at.replace(/[-:]/g, "")}_plan${p.proposal_id}`, author: by,
      files: [{ path: "bundle.md", text }], meta: { object_type: "inquiry", current_state: "surfaced", created: at, last_updated: at },
      actorIdentity: by, actorViewer: viewer, actorMemberId: this.#memberOf(by) });
  }

  /* ---- when the work goes quiet (R17, R18) ---- */

  /* R17: whether the project's work is quiet, judged as the plane (the same for every reader): `{quiet}` or
     `{quiet: false, undetermined: why}`. A project with no step has not gone quiet: its work has not begun. */
  /** @param {string} project @returns {Quiet} */
  #quiet(project) {
    const qs = this.#questionsOf(project);
    if (qs === null) return { quiet: false, undetermined: word("investigation.questions_project_draws") };
    const steps = this.#workSteps(project, PLANE_VIEWER, qs);
    if (steps === null) return { quiet: false, undetermined: word("investigation.steps_read") };
    if (!steps.length) return { quiet: false, why: word("investigation.why.step_taken") };
    /* R18 (K2524): something arrived from a watched source, and no step has been taken since: the work is reopened */
    const arrival = /** @type {{at: string} | null | undefined} decodes its own table */ (this.#one(`SELECT at FROM inv_watch_arrivals WHERE project_id = ? ORDER BY seq DESC LIMIT 1`, project));
    if (arrival && !steps.some((s) => s.at >= arrival.at)) return { quiet: false, why: word("investigation.why.something_arrived_watched"), reopened: true };
    if (steps.some((s) => !STEP_CLOSED.includes(s.state))) return { quiet: false, why: word("investigation.why.step_open") };
    for (const q of qs) {
      /** @type {QuestionWaits | null} */
      let w = null;
      try { const iq = this.#inquiry; w = iq ? iq.questionWaits({ question: q.inquiry, viewer: PLANE_VIEWER }) : null; } catch { w = null; }
      if (!w || !Array.isArray(w.waits)) return { quiet: false, undetermined: word("investigation.question_waits_read") };
      if (w.waits.some((x) => x.state !== "ended")) return { quiet: false, why: word("investigation.why.dated_wait_awaited") };
      for (const state of ["requested", "draining"]) {
        /** @type {RequestPage | null} */
        let r = null;
        try { const cr = this.#captureRequests; r = cr ? cr.captureRequests({ target: q.inquiry, state, limit: 1, viewer: PLANE_VIEWER }) : null; } catch { r = null; }
        const rows = r && (Array.isArray(r.requests) ? r.requests : "rows" in r && isList(r.rows) ? r.rows : null);
        if (!rows) return { quiet: false, undetermined: word("investigation.capture_requests_read") };
        if (rows.length) return { quiet: false, why: word("investigation.why.capture_request_open") };
      }
    }
    return { quiet: true };
  }
  /* R18: the open spell of quiet for a project, opened or closed to match `quiet`; its id, or null. */
  /** @param {string} project @param {boolean} quiet @returns {number | null} */
  #spell(project, quiet) {
    const open = /** @type {SpellRow | null | undefined} decodes its own table */ (this.#one(`SELECT * FROM inv_quiet_spells WHERE project_id = ? AND ended_at IS NULL ORDER BY spell_id DESC LIMIT 1`, project));
    try {
      if (quiet && !open) {
        this.#sql.exec(`INSERT INTO inv_quiet_spells (project_id, began_at) VALUES (?, ?)`, project, this.#at());
        return Number(/** @type {MaxRow} decodes its own table, the row just written */ (this.#one(`SELECT MAX(spell_id) AS id FROM inv_quiet_spells WHERE project_id = ?`, project)).id);
      }
      if (!quiet && open) { this.#sql.exec(`UPDATE inv_quiet_spells SET ended_at = ? WHERE spell_id = ?`, this.#at(), open.spell_id); return null; }
    } catch { /* a spell not recorded changes no answer */ }
    return open ? Number(open.spell_id) : null;
  }

  /** R17: `quietState({project, viewer})`: `quiet: true` when every step of the project and of its questions is ended
   *  or set aside and nothing is awaited; a display, never a stage.
   *  @param {ProjectReadArgs} [args]
   *  @returns {QuietStateAnswer} */
  quietState({ project = null, viewer = null } = {}) {
    const seen = this.#projectSeen(project, viewer);
    if (seen) return seen;
    if (!filled(project)) return noSuchProject(null); /* never: a project not filled is not seen */
    const q = this.#quiet(project);
    this.#spell(project, q.quiet);
    /** @type {QuietState} */
    const state = { ok: true, project, quiet: q.quiet, display: q.quiet ? "quiet" : null, stage: null };
    if (q.undetermined) state.undetermined = q.undetermined;
    if (q.why) state.why = q.why;
    return state;
  }

  /** R18: `quietPrompts({viewer, at})`, for `notice-producers`: once per quiet spell, to each joined participant, the
   *  objective, its condition, progress and gaps, and the doors open to the members. Nothing more is asked in that
   *  spell once a member acted on it. No member act declares the objective met (H28).
   *  @param {DueReadArgs} [args]
   *  @returns {QuietPromptsAnswer} */
  quietPrompts({ viewer = null, at = null } = {}) {
    void at;
    const member = this.#memberOf(viewer);
    if (!member) return { ok: true, prompts: [] };
    /** @type {QuietPrompt[]} */
    const prompts = [];
    for (const project of this.#joinedProjects(member)) {
      try {
        if (!this.#membership.isJoinedParticipant(project, member) || this.#projectSeen(project, viewer)) continue;
        const q = this.#quiet(project);
        const spell = this.#spell(project, q.quiet);
        if (!q.quiet || spell === null) continue;
        if (this.#one(`SELECT 1 AS x FROM inv_quiet_acts WHERE project_id = ? AND spell_id = ? LIMIT 1`, project, spell)) continue;
        const intent = this.#intent;
        if (!intent) continue; /* no intent module: the project cannot be read, so it is not prompted */
        const progress = intent.progress({ project, viewer });
        const gaps = intent.gaps({ project, viewer });
        const answered = isObj(progress) && progress.ok !== false ? progress : null;
        const satisfied = answered !== null && answered.satisfied === true;
        prompts.push({ project, spell, key: sha256HexSync(`investigation:quiet:${project}:${spell}`),
                       objective: answered ? answered.objective : null,
                       condition: answered ? answered.condition : null, progress,
                       gaps: isObj(gaps) && gaps.ok !== false ? gaps.gaps : null,
                       doors: satisfied ? ["write_up_and_act"] : ["watch", "close_with_gaps", "revise_objective"] });
      } catch { /* a project that cannot be read is not prompted */ }
    }
    return { ok: true, prompts };
  }

  /* R18: a door's gate: a joined participant, on a project whose work is quiet; the spell, or a refusal. */
  /** @param {unknown} project @param {Viewer} by @param {string} act @returns {Gate} */
  #doorGate(project, by, act) {
    const g = this.#memberGate(project, by, act);
    if (g.refusal) return g;
    if (!filled(project)) return { refusal: noSuchProject(null), actor: null }; /* never: the gate lets only a project it sees through */
    const q = this.#quiet(project);
    if (!q.quiet) return { refusal: refuse("QUIET_NOT_QUIET", q.undetermined ?? q.why ?? "the work has not gone quiet", { project }), actor: null };
    return { actor: g.actor, refusal: null };
  }

  /** R18: `projectWatch({project, by})`: keep watching the sources `intent` R7 names (`monitoring` reads
   *  `watchedProjects`) and reopen the work when something arrives.
   *  @param {ProjectWatchArgs} [args]
   *  @returns {ProjectWatchAnswer} */
  projectWatch({ project = null, by = null } = {}) {
    const g = this.#doorGate(project, by, "projectWatch");
    if (g.refusal) return g.refusal;
    if (!filled(project)) return noSuchProject(null); /* never: the gate lets only a project it sees through */
    const at = this.#at();
    return this.#record.transact(() => {
      this.#sql.exec(`INSERT INTO inv_quiet_acts (project_id, spell_id, act, by_actor, at) VALUES (?,?,?,?,?)`, project, this.#spell(project, true), "watch", by, at);
      return { ok: true, project, watching: true, at };
    });
  }

  /** R18: `watchedProjects()` (in-process, for `monitoring`): each project a member chose to watch, with every source
   *  `intent` R7 names for it, its `cursor` followed to the end (T42, N846). A project whose sources cannot be read
   *  whole answers `watch: null` with `watch_unread` naming why, never a partial set as whole.
   *  @returns {WatchedProjectsAnswer} */
  watchedProjects() {
    /** @type {WatchedProject[]} */
    const out = [];
    for (const r of /** @type {{project_id: string, at: string}[]} decodes its own table */ (this.#rows(`SELECT project_id, MAX(at) AS at FROM inv_quiet_acts WHERE act = 'watch' GROUP BY project_id ORDER BY project_id`))) {
      if (!this.#watched(r.project_id)) continue;
      const w = this.#watchSetWhole(r.project_id);
      /** @type {WatchedProject} */
      const watched = { project: r.project_id, since: r.at, watch: w.watch };
      if (w.unread) watched.watch_unread = w.unread;
      out.push(watched);
    }
    return { ok: true, projects: out };
  }

  /* R18 (N846): intent R7's `watchSet` for `project`, every page: `{watch}` with its captures whole and `cursor` null, or
     `{watch: null, unread}`. Its entities and progressions are the same on every page; a page that repeats its cursor,
     an answer not of R7's shape, a measure intent says it cut (`measure_truncated`) or more than WATCH_CAPTURES_MAX
     captures cannot be read whole. */
  /** @param {string} project @returns {WatchRead} */
  #watchSetWhole(project) {
    const intent = this.#intent;
    if (!intent || typeof intent.watchSet !== "function") return { watch: null, unread: "no intent module is present to name the sources" };
    /** @type {{entities: unknown, progressions: unknown} | null} */
    let first = null;
    /** @type {string | null} */
    let after = null;
    /** @type {unknown[]} */
    const captures = [];
    try {
      for (let page = 1; ; page++) {
        const r = intent.watchSet({ project, after });
        const pageCaptures = isObj(r) ? r.captures : null;
        if (!isObj(r) || !isList(pageCaptures) || !isList(r.entities) || !isList(r.progressions))
          return { watch: null, unread: `intent's watch set, page ${page}, could not be read` };
        if (r.measure_truncated === true) return { watch: null, unread: "intent cut the condition's measure, so its entities are not whole" };
        first = first ?? { entities: r.entities, progressions: r.progressions };
        captures.push(...pageCaptures);
        if (captures.length > WATCH_CAPTURES_MAX) return { watch: null, unread: `more than ${WATCH_CAPTURES_MAX} captures are watched` };
        const cursor = r.cursor;
        if (r.truncated !== true && !filled(cursor)) break;
        if (!filled(cursor) || cursor === after) return { watch: null, unread: `intent's watch set, page ${page}, names no next page` };
        after = cursor;
      }
    } catch (e) { return { watch: null, unread: `intent's watch set could not be read: ${errorText(e).slice(0, 160)}` }; }
    return { watch: { entities: first.entities, progressions: first.progressions, captures, truncated: false, cursor: null } };
  }

  /* R18: whether a member's latest door on the project is to watch it. */
  /** @param {string} project @returns {boolean} */
  #watched(project) {
    const r = /** @type {{act: string} | null | undefined} decodes its own table */ (this.#one(`SELECT act FROM inv_quiet_acts WHERE project_id = ? ORDER BY seq DESC LIMIT 1`, project));
    return !!r && r.act === "watch";
  }

  /** R18 (K2524): `watchArrival({project, source, at})`, for `monitoring` only: a source a watched project keeps
   *  watching brought something new. The project's work reads reopened (no longer quiet, so a later quiet spell
   *  prompts again), and the arrival is answered with the project's reads. A project not watched is refused, writing
   *  nothing. (T42, N846) Once the arrival is written it never throws: each read is taken after the write, one that
   *  fails answered `{unread}` in its place; a refusal, or a failure before the write, records nothing.
   *  @param {WatchArrivalArgs} [args]
   *  @returns {WatchArrivalAnswer} */
  watchArrival({ project = null, source = null, at = null } = {}) {
    const src = typeof source === "string" ? source.trim() : isObj(source) ? json(source) : "";
    if (!src || chars(src) > REASON_MAX || !filled(at) || !ISO.test(at)) return refuse("ARRIVAL_BAD", "an arrival is {project, source, at: an ISO instant}");
    const b = filled(project) ? this.#record.bundleInfo(project) : null;
    if (!b || b.type !== "project" || !filled(project) || !this.#watched(project))
      return refuse("PROJECT_NOT_WATCHED", "no member chose to watch this project's sources", { project: filled(project) ? project : null });
    const when = this.#at();
    const done = this.#record.transact(/** @returns {{ok: true}} */ () => {
      this.#sql.exec(`INSERT INTO inv_watch_arrivals (project_id, source, arrived_at, at) VALUES (?,?,?,?)`, project, src, at, when);
      this.#spell(project, false);
      return { ok: true };
    });
    /* R18 (T42, N846): the arrival is written; from here nothing throws. Each read is taken after the write, and a read
       that fails is answered `{unread}` in its place: one that throws, or one that refuses the plane's own viewer, who
       sees every record of a project that exists (`milestonesOf` answers a failed read as absent). */
    /** @template T @param {() => T} fn @returns {T | Unread} */
    const read = (fn) => {
      try {
        const x = fn();
        return isObj(x) && x.ok === false ? { unread: String(x.detail || x.reason || word("investigation.read_refused")).slice(0, 160) } : x;
      } catch (e) { return { unread: String((e instanceof Error && e.message) || e || word("case-disclosures.why.read_failed")).slice(0, 160) }; }
    };
    return { ok: true, project, arrival: { source: src, at }, reopened: true,
             reads: { quiet: read(() => this.quietState({ project, viewer: PLANE_VIEWER })),
                      standing: read(() => this.projectStanding({ project, viewer: PLANE_VIEWER })),
                      milestones: read(() => this.milestonesOf({ project, viewer: PLANE_VIEWER })) } };
  }

  /** R18: `projectCloseWithGaps({project, reason, note?, by})`: the project closes with `closed_reason` `reason`
   *  (`intent` R29), the gaps read at the act kept beside it as what remains unknown. The quiet path.
   *  @param {CloseWithGapsArgs} [args]
   *  @returns {CloseAnswer} */
  projectCloseWithGaps({ project = null, reason = null, note = null, by = null } = {}) {
    const g = this.#doorGate(project, by, "projectCloseWithGaps");
    if (g.refusal) return g.refusal;
    if (!filled(project)) return noSuchProject(null); /* never: the gate lets only a project it sees through */
    return this.#closeKept(project, reason, note, by, g.actor, () => this.#spell(project, true));
  }

  /** R24 (amends R18; C65): `projectClose({project, reason, note?, by})`: the owner's recorded close, whether or not the
   *  work has gone quiet. Refusals are R18's but never `QUIET_NOT_QUIET`, and `PROJECT_ACT_NOT_THE_OWNER` (membership
   *  R122) for a joined participant who does not own the project.
   *  @param {CloseArgs} [args]
   *  @returns {CloseAnswer} */
  projectClose({ project = null, reason = null, note = null, by = null } = {}) {
    const g = this.#memberGate(project, by, "projectClose");
    if (g.refusal) return g.refusal;
    if (!filled(project)) return noSuchProject(null); /* never: the gate lets only a project it sees through */
    const notOwner = this.#membership.projectAuthority(project, g.actor.viewer, "owner", "projectClose");
    if (notOwner) return notOwner;
    /* a spell already open is the one the close belongs to; none is opened for it */
    return this.#closeKept(project, reason, note, by, g.actor, () => {
      const open = /** @type {{spell_id: number} | null | undefined} decodes its own table */ (this.#one(`SELECT spell_id FROM inv_quiet_spells WHERE project_id = ? AND ended_at IS NULL ORDER BY spell_id DESC LIMIT 1`, project));
      return open ? Number(open.spell_id) : null;
    });
  }

  /* R18, R24: the close both doors make, past each one's gate: the reason and note checked, the gaps read at the act, the
     document revised through `promotion`, the act kept with the gaps beside it. */
  /** @param {string} project @param {unknown} reason @param {unknown} note @param {Viewer} by @param {Actor} actor @param {() => number | null} spellOf @returns {CloseAnswer} */
  #closeKept(project, reason, note, by, actor, spellOf) {
    if (typeof reason !== "string" || !CLOSED_REASONS.includes(reason)) return refuse("CLOSE_BAD_REASON", `the reason is one of ${CLOSED_REASONS.join(", ")}`);
    if (note !== null && note !== undefined && (!filled(note) || chars(note) > REASON_MAX)) return refuse("INVESTIGATION_NO_REASON", `1–${REASON_MAX} characters`);
    const gaps = needed(this.#intent, "intent").gaps({ project, viewer: actor.viewer });
    /* kept as JSON, where a `why` intent did not give is left out */
    /** @type {{gaps: unknown, why: unknown}} */
    const kept = isObj(gaps) && gaps.ok !== false ? { gaps: gaps.gaps ?? [], why: gaps.why ? gaps.why : undefined } : { gaps: null, why: word("investigation.why.gaps_read") };
    const at = this.#at();
    return this.#record.transact(() => {
      const w = this.#closeProject(project, reason, note, by, actor.viewer, at);
      if (!w || w.ok !== true) return w;
      this.#sql.exec(`INSERT INTO inv_quiet_acts (project_id, spell_id, act, closed_reason, note, gaps_json, by_actor, at) VALUES (?,?,?,?,?,?,?,?)`,
        project, spellOf(), "close", reason, filled(note) ? note.trim() : null, json(kept), by, at);
      return { ok: true, project, closed_reason: reason, gaps: kept.gaps, at };
    });
  }

  /* R18: the project's close as a revision of its document through `promotion`: `closed`, `closed_reason`, an entry. */
  /** @param {string} project @param {string} reason @param {unknown} note @param {Viewer} by @param {string} viewer @param {string} at @returns {ProjectRefusal | PromoteAnswer} */
  #closeProject(project, reason, note, by, viewer, at) {
    const head = this.#record.head(project);
    const f = this.#record.readFile(project, "bundle.md");
    if (!head || !f || !("text" in f) || typeof f.text !== "string") return noSuchProject(project);
    const from = head.currentState;
    let text = f.text;
    const lines = text.split("\n");
    const end = lines.indexOf("---", 1);
    if (lines[0] !== "---" || end === -1) return noSuchProject(project);
    /** @param {string} key @param {string} value @returns {void} */
    const set = (key, value) => {
      const ls = text.split("\n"); const e = ls.indexOf("---", 1);
      for (let i = 1; i < e; i++) if (ls[i]?.startsWith(`${key}:`)) /* each line below the first `---` is held */ { ls[i] = `${key}: ${value}`; text = ls.join("\n"); return; }
      ls.splice(e, 0, `${key}: ${value}`); text = ls.join("\n");
    };
    set("current_state", "closed");
    set("prior_state", from);
    set("closed_reason", reason);
    set("last_updated", `"${at}"`);
    const entry = [`  - timestamp: "${at}"`, `    from_state: ${from}`, "    to_state: closed",
                   `    blurb: ${yamlString(`closed with the gaps recorded as what remains unknown${filled(note) ? `: ${note}` : ""}`)}`, `    author: ${by}`];
    const ls = text.split("\n"); const e = ls.indexOf("---", 1);
    const at0 = ls.findIndex((l, i) => i > 0 && i < e && /^state_history:/.test(l));
    if (at0 === -1) ls.splice(e, 0, "state_history:", ...entry);
    else if (ls[at0]?.slice("state_history:".length).trim() === "[]") ls.splice(at0, 1, "state_history:", ...entry);
    else { let last = at0; for (let i = at0 + 1; i < e && /^\s/.test(ls[i] ?? "") && ls[i]?.trim() !== ""; i++) last = i; ls.splice(last + 1, 0, ...entry); }
    text = ls.join("\n");
    const carried = (typeof this.#record.livePaths === "function" ? needed(this.#record.livePaths(project), "record's paths") : []).filter((p) => p !== "bundle.md").map(/** @returns {CarriedFile} */ (path) => {
      const x = needed(this.#record.readFile(project, path), "record's file");
      return "text" in x ? { path, text: x.text, sha256: x.sha256 } : { path, blobSha: x.blobSha, sha256: x.sha256, bytes: x.bytes };
    });
    return this.#promotion.promote({ bundleId: project, base: head.bundleSha, snapKey: `${at.replace(/[-:]/g, "")}_close`, author: by,
      files: [{ path: "bundle.md", text }, ...carried],
      meta: { object_type: head.type, title: head.title, current_state: "closed", prior_state: from, last_updated: at },
      actorIdentity: by, actorViewer: viewer, actorMemberId: this.#memberOf(by) });
  }

  /* ---- the project page (R19) ---- */

  /** R19: `projectStanding({project, viewer})`: the objective and its condition, progress (or that it cannot be
   *  computed), each question the project draws on with its legs grouped as supporting or cutting against and this
   *  project's conclusion beside the bar, and the gaps. No score, and no member's share.
   *  @param {ProjectReadArgs} [args]
   *  @returns {StandingAnswer} */
  projectStanding({ project = null, viewer = null } = {}) {
    const seen = this.#projectSeen(project, viewer);
    if (seen) return seen;
    if (!filled(project)) return noSuchProject(null); /* never: a project not filled is not seen */
    const intent = needed(this.#intent, "intent");
    const progress = intent.progress({ project, viewer });
    if (isObj(progress) && progress.ok === false) return { ...progress, ok: false };
    const gaps = intent.gaps({ project, viewer });
    const qs = this.#questionsSeen(project, viewer);
    const condition = isObj(progress) ? progress.condition : null;
    const required = isObj(condition) ? condition.required : null;
    const bar = isObj(required) ? required.grade ?? null : null;
    /** @type {StandingQuestion[]} */
    const questions = (qs ?? []).map((q) => {
      /** @type {BasisAnswer | null} */
      let b = null;
      try { const le = this.#legEarning; b = le ? le.basisFor(q.inquiry) : null; } catch { b = null; }
      const legs = (b && b.ok ? b.legs : []).filter((l) => this.#legSeen(l, viewer))
        .map((l) => ({ target: l.target_id, grade: l.grade ?? null, axis: l.grade_axis ?? null }));
      const roles = (b && b.ok ? b.legs : []).filter((l) => this.#legSeen(l, viewer)).map((l) => l.role);
      /** @type {ConclusionRecordEntry | null} */
      let stance = null;
      try { const bv = this.#basisVersions; const r = bv ? bv.conclusionRecordOf(project, q.inquiry, viewer) : null; stance = r && r.stance ? r.stance : null; } catch { stance = null; }
      return { question: q.inquiry,
               legs: { supporting: legs.filter((_, i) => roles[i] !== "cuts_against"), cutting_against: legs.filter((_, i) => roles[i] === "cuts_against") },
               conclusion: stance ? { state: stance.state, claim: stance.claim ?? null, at: stance.at ?? null } : null, bar };
    });
    /** @type {Standing} */
    const standing = { ok: true, project, objective: isObj(progress) ? progress.objective ?? null : null, condition: condition ?? null,
             progress: isObj(progress) && progress.computable === false ? { computable: false, why: progress.why ?? word("investigation.why.cannot_computed") } : progress,
             questions, gaps: isObj(gaps) && gaps.ok !== false ? gaps.gaps : null };
    if (qs === null) standing.questions_undetermined = word("investigation.questions_project_draws");
    return standing;
  }

  /* ---- registered with promotion (R12) ---- */

  /** R12 (promotion R39): no leg's target is an interview, refused inside `BASIS_REFUSED` as `INTERVIEW_NOT_A_LEG`
   *  (T42, N843: hypotheses' `NARRATIVE_NOT_A_LEG` names a shared note).
   *  @param {unknown} c @returns {BasisRefused | null} */
  check(c) {
    if (!isObj(c) || !isObj(c.docFm) || !isList(c.docFm.basis)) return null;
    /** @type {LegFinding[]} */
    const findings = [];
    c.docFm.basis.forEach((leg, ord) => {
      const target = isObj(leg) && typeof leg.target === "string" ? leg.target.trim() : null;
      if (!target || !isStepId(target)) return;
      if (!this.#one(`SELECT 1 AS x FROM inv_interviews WHERE step_id = ? LIMIT 1`, target)) return;
      const row = INVESTIGATION_CHECKS.INTERVIEW_NOT_A_LEG;
      findings.push({ check: row.check, code: "INTERVIEW_NOT_A_LEG", severity: "error", translation: row.translation,
                      detail: localize("investigation.index.basis_ord_rests_on_target", "basis[{ord}] rests on {target}, an intake interview: a member's narrative is never evidence (D20)", { ord: String(ord), target: String(target) }), ord, target });
    });
    return findings.length ? { ok: false, reason: "BASIS_REFUSED", findings, detail: "a leg rests on an interview, which is narrative and never evidence. Nothing was written." } : null;
  }
}
