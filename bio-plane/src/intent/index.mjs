/* intent — what the group is trying to achieve, turned into checkable work (requirements: `build/requirements/intent.md`;
 * Content Framework §12). Aspirations (standing, never close, set priority), goals (bounded pursuits that close) and
 * objectives (a project's aim, with a satisfaction condition the record is measured against). Progress on an objective
 * is computed from the record on every read and never stored or reported (R19); its gaps are the work list. Unasked-
 * for findings arrive as proposals, and only a member's act adopts one, sets it aside with a recorded reason, or (a
 * machine too) opens a question from it (the discovery loop).
 *
 * A new module (K102): C-2.9's objective arm was extracted from `legacy-checks` (`checkProjectExtension`) as R1 here,
 * run at the write as a registered promotion check and in the audit as a registered audit check, so neither loses it
 * (R22); C-2.9's `closed_reason` arm followed in T19 (R29) as this module's grammar (`./grammar.mjs`), registered with
 * record-core's grammar seam in record-grammar's `checkProjectExtension` slot (its `workproduct_state` and
 * `evaluations` arms and C-9.1 retired, K899 (3)). Aspirations and goals are record
 * documents of their own types (R26, `./doc.mjs`), written through `promotion` like every other record object, with
 * history, the gate and authored revisions; this module's
 * registered check holds their state machines (`held → retired`, `open → closed`) and who may write them.
 *
 * REACHED as `intentOf(host, deps)` (K61): one instance per host (the Durable Object's `ctx`), created on the first
 * call with `deps` and returned to every later caller. At creation it registers its check with `promotion` (R39), its
 * audit check with `record-core` (R59), its tables with purge (R24) and its project grammar with record-core's grammar
 * seam (R29, `./grammar.mjs`). `deps`:
 *   record, membership, promotion, entities   the modules it uses, through their factories on the same host unless a
 *                test passes its own.
 *   progressions through its factory on the same host, reached on first use (N179: the plane's own instance, built
 *                with the plane's `env`, is the one read), unless a test passes its own.
 *   inquiry      `dispose` (R17) and `personFacts` (R32: the record's facts for the persons a text names, which
 *                inquiry's pure `personWarning`, its R59, judges); aiRuns `open` (R18); retrieval `selectionCreate` (R17: inquiry's dispose takes a
 *                selection, K198); captureRequests `requestById`, one request's outcome by key (R14, its R43; N291),
 *                and `captureRequests` and `bundlesOf`, a request's address and target (R28). Each through its
 *                factory on the same host, reached lazily on first use, unless a test passes its own.
 *   money        `moneyOf` and `summable` (R31: the `amount` filter over a matched instance's money facts), through
 *                its factory on the same host, reached lazily on first use, unless a test passes its own.
 *   now          the module's clock, an ISO instant (default: the wall clock). */

import { isMachineIdentity, normalizeType } from "../record-grammar/index.mjs";
import { recordOf } from "../record-core/index.mjs";
import { membershipOf, noSuchProject, notAnAdmin } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { entitiesOf, gradeRank, noSuchEntity } from "../entities/index.mjs";
import { progressionsOf } from "../progressions/index.mjs";
import { inquiryOf, personWarning } from "../inquiry/index.mjs";
import { aiRunsOf } from "../ai-runs/index.mjs";
import { retrievalOf } from "../retrieval/index.mjs";
import { captureRequestsOf } from "../capture-requests/index.mjs";
import { moneyOf, kinds as moneyKinds, phases as moneyPhases, LIST_LIMIT_MAX as MONEY_LIST_MAX } from "../money/index.mjs";
import { add } from "../calc-grammar/index.mjs";
import { dec, cmpD, readingOf, isRefusal } from "../calc-grammar/decimal.mjs";
import { INTENT_CHECKS, refusal } from "./checks.mjs";
import { INTENT_TABLES, migrateIntent } from "./schema.mjs";
import { registerProjectGrammar } from "./grammar.mjs";
import { ASPIRATION, GOAL, ASPIRATION_SCOPES, GRADES, TOKEN, quotable, q, parseFm, setField, removeBlock, setBlock,
         appendItem, appendHistory, readSection, setSection, appendSection, logEntry, deadEndsOf, aspirationDoc,
         goalDoc, pursuitId, CONDITION_KEY, AMOUNT_PERIOD_FIELDS, conditionLines, conditionOf } from "./doc.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @import { FrontMap, FrontValue } from "../record-grammar/frontmatter.mjs" */
/** @import { RecordCore, RecordContext, SqlHandle, Row, SqlValue, BundleHead, AuditImage, JsonValue, InlineFile, BlobFile, AllocatedId, MintExhausted } from "../record-core/index.mjs" */
/** @import { Membership, StoreContext, ExistenceRefusal, NoSuchProjectRefusal, NotTheOwnerRefusal, RowRefusal } from "../membership/index.mjs" */
/** @import { PromoteAnswer, StepContext, StepRefusal, Refusal as PromotionRefusal } from "../promotion/index.mjs" */
/** @import { Entities, EntitiesHost, NoSuchEntityRefusal } from "../entities/index.mjs" */
/** @import { GenericRefusal, ProgressionRefusal, NotADisposition } from "../progressions/checks.mjs" */
/** @import { PerItemRefusal } from "../record-core/index.mjs" */
/** @import { Progressions, ProgressionsHost, Instance, ChainLink, ProposalInstance as FeedInstanceOf } from "../progressions/index.mjs" */
/** @import { InquiryHost, PersonWarning, DisposeArgs, Disposed, ActRefusal } from "../inquiry/index.mjs" */
/** @import { RunsHost, OpenAnswer, OpenStarted } from "../ai-runs/index.mjs" */
/** @import { RetrievalHost, SelectionArgs, SelectionMade, SelectionRefused } from "../retrieval/index.mjs" */
/** @import { CaptureRequestsHost } from "../capture-requests/index.mjs" */
/** @import { Money, Ctx as MoneyHost } from "../money/index.mjs" */
/** @import { Figure, Dec, Refusal } from "../calc-grammar/decimal.mjs" */
/** @import { IntentRefusal, RefusalExtra } from "./checks.mjs" */
/** @import { DeadEnd } from "./doc.mjs" */

/* ---- the kinds this module's items accept and hand back ---- */

/** A map read member by member: a caller's argument, a proposal a source answers, a front-matter map (R2's own
 *  channel). @typedef {{ readonly [key: string]: unknown }} Obj */
/** A map this module builds member by member before handing it on (a package for promotion).
 *  @typedef {{ [key: string]: unknown }} Fields */
/** A provider handed whole, or a function answering it on first use (K61). @template T @typedef {T | (() => T)} Lazy */
/** Anything other than the function a registration asks for, which it refuses.
 *  @typedef {string | number | bigint | boolean | symbol | null | undefined | Obj} NotAFunction */
/**
 * What intent asks of `inquiry`: the record's facts for the persons a text names (R32), and its dispose act (R17).
 * @typedef {Object} IntentInquiry
 * @property {(ask: { text: string, subject: string | null, viewer: string | null }) => object[]} personFacts
 * @property {(args: DisposeArgs) => Disposed | ActRefusal} dispose
 */
/** What intent asks of `retrieval`: a selection to dispose through (R17). @typedef {{ selectionCreate: (args: SelectionArgs) => Promise<SelectionMade | SelectionRefused> }} IntentRetrieval */
/** What intent asks of `ai-runs`: a run opened (R18), whose answer it hands back beside its own fields. @typedef {{ open: (args: Obj) => Promise<OpenAnswer> }} IntentAiRuns */
/** R28: a capture request as intent reads it from a list: its address and target question. @typedef {{ request: string, address?: string, target?: string | null }} RequestRef */
/** R14: a capture request's outcome as intent reads it by key. @typedef {{ state: string, code?: string | null, capture_sha?: string | null, captured_at?: string | null }} RequestRead */
/**
 * What intent asks of `capture-requests`: the open requests (R28), one request by key (R14, its R43) and, where it
 * offers it, a request's target (R28).
 * @typedef {Object} IntentCaptureRequests
 * @property {(filters: { viewer: string, state: string, limit: number }) => { requests: RequestRef[] }} captureRequests
 * @property {(ask: { request: string, viewer: unknown }) => RequestRead | null} requestById
 * @property {(request: string) => { target?: string | null } | null} [bundlesOf]
 */
/** The Durable Object storage this module reads its own tables through. @typedef {{ readonly sql: SqlHandle }} IntentStorage */
/**
 * What intent asks of `promotion`: its write (R2, R8–R11, R16, R26) and its step registration (its R39).
 * @typedef {Object} IntentPromotion
 * @property {(pkg: Obj) => PromoteAnswer} promote
 * @property {(module: string, step: { check: (c: StepContext) => unknown, project: (c: StepContext) => unknown }) => unknown} registerStep
 */
/**
 * What `intentOf` is handed on its first call (K61): each module it uses, else that module's factory on the same host;
 * `now` the module's clock, an ISO instant.
 * @typedef {Object} IntentDeps
 * @property {IntentStorage} [storage]
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {IntentPromotion} [promotion]
 * @property {Entities} [entities]
 * @property {Lazy<Progressions>} [progressions]
 * @property {Lazy<IntentInquiry>} [inquiry]
 * @property {Lazy<IntentAiRuns>} [aiRuns]
 * @property {Lazy<IntentRetrieval>} [retrieval]
 * @property {Lazy<IntentCaptureRequests>} [captureRequests]
 * @property {Lazy<Money>} [money]
 * @property {(() => string) | null} [now]
 */
/**
 * What the class is built from: the modules every instance holds, and those it reaches on first use.
 * @typedef {Object} IntentParts
 * @property {IntentStorage} storage
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {IntentPromotion} promotion
 * @property {Entities} entities
 * @property {Lazy<Progressions>} progressions
 * @property {Lazy<IntentInquiry> | null} [inquiry]
 * @property {Lazy<IntentAiRuns> | null} [aiRuns]
 * @property {Lazy<IntentRetrieval> | null} [retrieval]
 * @property {Lazy<IntentCaptureRequests> | null} [captureRequests]
 * @property {Lazy<Money> | null} [money]
 * @property {(() => string) | null} [now]
 */
/** A held document: its head, text and front matter (R26). @typedef {{ id: string, head: BundleHead, text: string | null, fm: FrontMap, type: string }} HeldDoc */
/**
 * R31: a filter's `amount` in its one written shape: at least one bound, each an exact decimal; the currency a bare key;
 * the kinds and phases money's closed lists; the period money's own fields.
 * @typedef {{ min?: string, max?: string, currency: string, kinds?: string[], phases?: string[], period?: AmountPeriod }} AmountFilter
 */
/** R31: the period of an `amount` filter, money's own fields (its R9). @typedef {{ from?: string, to?: string, precision?: string, zone?: string, fiscal?: string, body?: string }} AmountPeriod */
/** R31: what `amountShape` answers. @typedef {{ ok: true, amount: AmountFilter } | { ok: false, why: string }} AmountShape */
/**
 * R2: a condition as a member sets it, once R2's grammar has read it: the flow and entity it measures, the relation
 * read from the entity, the filter, and what an instance meets and what share satisfies it.
 * @typedef {Object} Condition
 * @property {string} progression
 * @property {string} entity
 * @property {string | null} relation
 * @property {{ [key: string]: string | AmountFilter } | null} filter
 * @property {{ grade: string | null, stages: string[] }} required
 * @property {{ share: number }} satisfied
 */
/**
 * R2: the condition a project's document holds, read back from its front matter.
 * @typedef {Object} ReadCondition
 * @property {FrontValue} progression
 * @property {FrontValue} entity
 * @property {FrontValue} relation
 * @property {FrontMap | null} filter
 * @property {{ grade: FrontValue, stages: string[] }} required
 * @property {{ share: FrontValue }} satisfied
 */
/** R2: a held condition, with who set it, when and why (null for one set before the reason was stored).
 *  @typedef {{ condition: ReadCondition, set_by: FrontValue, set_at: FrontValue, set_reason: FrontValue }} HeldCondition */
/** R33: one records request answered that no such record exists, as the registered reader answers it. @typedef {{ action?: string | null, ord?: number | null, at?: string | null }} NoneExistsRow */
/** R33: the reader `actions` registers of records requests answered that no such record exists.
 *  @typedef {(ask: { progression: string, entity: SqlValue | undefined, stage: string, viewer: unknown }) => NoneExistsRow[] | null | undefined} NoneExistsReader */
/** R15: a proposal source's reader, answering its proposals. @typedef {(ask: { project: string | null, viewer: unknown }) => SourceOffer[] | null | undefined} ProposalReader */
/** The Durable Object's state, as every module intent reaches on it takes it (`intentOf`).
 *  @typedef {RecordContext & StoreContext & EntitiesHost & ProgressionsHost & InquiryHost & RunsHost & RetrievalHost & CaptureRequestsHost & MoneyHost & { readonly storage?: IntentStorage }} IntentHost */
/** R31: what `moneyOf` is asked for one instance's `amount` filter.
 *  @typedef {{ entity: SqlValue | undefined, kinds: string[] | undefined, phases: string[] | undefined, period?: AmountPeriod, limit: number }} MoneyAsk */
/** R5: the documents placed at one stage, a bundle id the viewer may not see withheld.
 *  @typedef {{ stage_key: string, documents: { capture_sha: string, bundle_id: string | null, grade: string | null }[] }} StageDocuments */
/** R33: a required stage met by a records request answered that no such record exists.
 *  @typedef {{ stage: string, action: string, ord: number | null, at: string | null, says: string }} NoneExistsMet */
/**
 * R4: one matched instance as progress lists it.
 * @typedef {{ entity_id: SqlValue | undefined, entity_label: string | null, grade: string | null, grade_determined: boolean,
 *             definition_version: number | undefined, amount?: AmountAnswer, none_exists?: NoneExistsMet[] }} MatchedInstance
 */
/** R4: why a short instance is short. @typedef {{ stages_missing: string[] } | { grade_reached: string | null | undefined, grade_required: FrontValue, weakest_link: ChainLink | null }} ShortWhy */
/** R4, R5: a short instance, with why and the documents placed. @typedef {MatchedInstance & { why: ShortWhy, documents: StageDocuments[] }} ShortInstance */
/** R4: an undetermined instance, with why. @typedef {MatchedInstance & { why: string }} UndeterminedInstance */
/** R31: an `amount` filter's bounds and what it rests on. @typedef {{ currency: string, min: string | null, max: string | null, total: Figure | null, facts: (string | null)[] }} AmountBase */
/** R31: an `amount` filter's answer for one instance: whether its total lies within the bounds, or null with why. @typedef {AmountBase & { passes: boolean | null, why?: string, code?: string }} AmountAnswer */
/** R10: an `intent_departures` row as this module wrote it. @typedef {{ aspiration_id: string, reason: string, author: string, at: string }} DepartureRow */
/** R10: a departure in force. @typedef {{ aspiration: string, reason: string, author: string, at: string, notable: true }} Departure */
/** R16: a set-aside act, as `intent_triage` holds it. @typedef {{ proposal_key: string, act: string, project_id: string | null, inquiry_id: string | null, reason: string | null, author: string, at: string }} SetAsideRow */
/** R16: a proposal set aside, with its reason. @typedef {{ key: string, act: string, project: string | null, inquiry: string | null, reason: string | null, author: string, at: string }} SetAside */
/** R15, R16: what `proposals` answers.
 *  @typedef {{ ok: true, project: string | null, proposals: Proposal[], count: number, set_aside: SetAside[], set_aside_limit: number, set_aside_truncated: boolean, projects_limit: number, projects_truncated: boolean } | ProjectRefused} ProposalsAnswer */
/** R16: an `intent_triage` row as this module wrote it.
 *  @typedef {{ proposal_key: string, source: string, kind: string | null, act: string, project_id: string | null, inquiry_id: string | null, reason: string | null, grade: string | null, basis_json: string | null, author: string, at: string }} TriageRow */
/** R28: one subject's open gaps and held aspirations it serves. @typedef {{ kind: string, id: string | null, gaps: string[], aspirations: string[] }} Serves */
/** R28: what `servesOf` answers. @typedef {{ ok: true, serves: Serves[], truncated: boolean, context_truncated: boolean }} ServesAnswer */
/** R11: an aspiration as the record holds it. @typedef {{ id: string, scope: FrontValue, owner: FrontValue, statement: string | null, entities: string[], progressions: string[], state: string, author: FrontValue, at: FrontValue }} AspirationView */
/** R37: a retired aspiration, with what pursuing it taught and its dead ends. @typedef {AspirationView & { taught: string | null, dead_ends: DeadEnd[] }} RetiredAspirationView */
/** R8: an objective a goal names. @typedef {{ project: FrontValue | undefined, by: FrontValue, at: FrontValue }} GoalObjective */
/** R8: a goal as the record holds it. @typedef {{ id: string, statement: string | null, bounds: string | null, aspiration: string | null, objectives: GoalObjective[], state: string, closed_reason: string | null, author: FrontValue, at: FrontValue }} GoalView */
/** R13: two held aspirations naming a common entity or progression. @typedef {{ a: string, b: string, shared: { entities: string[], progressions: string[] }, says: string }} Contact */
/**
 * R6: what a gap rests on: the stages missing, or the weakest link of a short grade.
 * @typedef {{ project: string, progression: FrontValue, entity: SqlValue | undefined, stages_missing: string[], says: string, none_exists?: NoneExistsMet[] }
 *   | { project: string, progression: FrontValue, entity: SqlValue | undefined, grade_reached: string | null | undefined, grade_required: FrontValue, link: ChainLink | null, says: string }} GapBasis
 */
/** R6: the short instance a gap names. @typedef {{ entity_id: SqlValue | undefined, entity_label: string | null, documents: StageDocuments[] }} GapInstance */
/** R6: a gap, a proposal of kind `objective-gap`. @typedef {{ key: string, source: string, kind: string, grade: string | null, basis: GapBasis, instances: GapInstance[], surfaced_by: string }} Gap */
/** R15: a progression proposal's basis (progressions R18). @typedef {{ progression_key: string, stage_key: string, required: string, definition_version: number | undefined, overdue: boolean, overdue_count: number, overdue_undetermined_count: number }} FeedBasis */
/** R15: one proposal a registered source offers. @typedef {{ key?: unknown, kind?: string | null, grade?: string | null, basis?: JsonValue, instances?: JsonValue[], surfaced_by?: string | null }} SourceOffer */
/**
 * R15: a proposal, keyed `<source>::<its key>`, with its grade, basis and instances.
 * @typedef {{ key: string, source: string, source_key: string, kind: string, grade: string | null, grade_determined?: boolean,
 *             basis: FeedBasis | GapBasis | JsonValue, instances: Array<FeedInstanceOf | GapInstance | JsonValue>, surfaced_by: string }} Proposal
 */
/** R3: progress that cannot be computed, with why.
 *  @typedef {{ ok: true, project: string, objective: string | null, condition: ReadCondition | null, computable: false, why: string, matched: null, meeting: null, short: null, undetermined: null, satisfied: null, computed_at: string }} ProgressUncomputable */
/**
 * R4, R5: progress computed from the record on read, never stored.
 * @typedef {{ ok: true, project: string, objective: string | null, condition: ReadCondition, set_by: FrontValue, set_at: FrontValue,
 *             set_reason: FrontValue, computable: true, matched: number, meeting: number, short: ShortInstance[],
 *             undetermined: UndeterminedInstance[], satisfied: boolean | null, satisfied_why?: string, limit: number,
 *             truncated: boolean, instances: { meeting: MatchedInstance[] }, computed_at: string }} ProgressComputed
 */
/** R23: the answer a project the viewer may not see gets. @typedef {ExistenceRefusal<string> | NoSuchProjectRefusal<string | null>} ProjectRefused */
/** R3–R5: what `progress` answers. @typedef {ProgressUncomputable | ProgressComputed | ProjectRefused} ProgressAnswer */
/**
 * R6: what `gaps` answers.
 * @typedef {{ ok: true, project: string, condition: ReadCondition | null, gaps: Gap[], why: string }
 *   | { ok: true, project: string, condition: ReadCondition, gaps: Gap[], limit: number, truncated: boolean } | ProjectRefused} GapsAnswer
 */
/**
 * R7: what the condition reads, a page of its captures at a time.
 * @typedef {{ entities: string[], progressions: string[], captures: (SqlValue | undefined)[], limit: number, truncated: boolean, cursor: SqlValue | undefined | null, measure_truncated?: boolean }} WatchSetAnswer
 */
/** R23: a project the viewer may see, or the one answer an absent project gets.
 *  @typedef {{ refused: ProjectRefused, doc?: undefined } | { doc: HeldDoc, refused?: undefined }} ProjectRead */
/** R16: what an act on a proposal answers beside the act: the question it opened, or progressions' disposition.
 *  @typedef {{ inquiry?: string | null, surfaced_by?: string, progressions?: { key: unknown, state: unknown, definition_version: unknown } }} TriageExtra */
/** promotion's refusal of a write, as it answers it. @typedef {PromotionRefusal | StepRefusal} WriteRefused */
/** membership's answers to an act on a project (R23, its R77, R87). @typedef {ProjectRefused | NotTheOwnerRefusal | (RowRefusal & { project: string, act: string, needs: string })} AuthorityRefused */
/** R32: the warning an act carried, recorded with her choice. @typedef {PersonWarning & { act: string, choice: string }} RecordedWarning */
/** R1, R22: what the audit check finds. @typedef {{ check: string, code: string, severity: string, message: string }} IntentAuditFinding */
/** R2: a condition set or removed. @typedef {{ ok: true, project: string, condition: Condition | null, reason: string, set_by: string, at: string, bundleSha: unknown, warning?: {} }} ConditionSet */
/** R2: what `setCondition` answers. @typedef {IntentRefusal | NoSuchEntityRefusal | AuthorityRefused | WriteRefused | ConditionSet} SetConditionAnswer */
/** R8: what `declareGoal` answers. @typedef {IntentRefusal | WriteRefused | { ok: true, goal: string, state: string, aspiration: string | null, author: string, at: string }} DeclareGoalAnswer */
/**
 * R8: what `linkObjective` answers.
 * @typedef {IntentRefusal | AuthorityRefused | WriteRefused | { ok: true, goal: string, project: string, already: true }
 *   | { ok: true, goal: string, project: string, by: string, at: string }} LinkAnswer
 */
/** R8: what `closeGoal` answers. @typedef {IntentRefusal | WriteRefused | { ok: true, goal: string, state: string, reason: string, author: string, at: string }} CloseGoalAnswer */
/** R8: what `readGoal` answers. @typedef {IntentRefusal | { ok: true, goal: GoalView }} ReadGoalAnswer */
/** R10: what `departFrom` answers. @typedef {IntentRefusal | AuthorityRefused | { ok: true, project: string, aspiration: string, reason: string, author: string, at: string, notable: true }} DepartAnswer */
/**
 * R12, R37: what `aspirationsFor` answers: the retired ones, or those in force with the departures from them.
 * @typedef {ProjectRefused | { ok: true, project: string | null, member: unknown, retired: true, aspirations: RetiredAspirationView[], limit: number, truncated: boolean }
 *   | { ok: true, project: string | null, member: unknown, aspirations: AspirationView[], limit: number, truncated: boolean, departures: Departure[],
 *       departures_limit: number, departures_truncated: boolean, precedence: null, says: string }} AspirationsAnswer
 */
/** R13: what `contacts` answers. @typedef {{ ok: true, contacts: Contact[], limit: number, truncated: boolean }} ContactsAnswer */
/** R14: a triage act under an aspiration's goals. @typedef {{ proposal: string, source: string, kind: string | null, act: string, project: string | null, inquiry: string | null, reason: string | null, grade: string | null, basis: JsonValue, author: string, at: string }} TriagedAct */
/**
 * R14: a capture request a triage act named, with its outcome, or why none is shown.
 * @typedef {{ request: string, outcome: null, why: string }
 *   | { request: string, outcome: { state: string, code: string | null, capture_sha: string | null, captured_at: string | null } }} RequestOutcome
 */
/**
 * R14: what `pursuitOf` answers.
 * @typedef {IntentRefusal | { ok: true, aspiration: AspirationView, goals: GoalView[], goals_limit: number, goals_truncated: boolean,
 *   goals_read_limit: number, goals_read_truncated: boolean, triaged: TriagedAct[], triaged_limit: number, triaged_truncated: boolean,
 *   capture_requests: RequestOutcome[], requests_limit: number, requests_truncated: boolean, dead_ends: DeadEnd[], taught: string | null }} PursuitAnswer
 */
/** R15, R33: what a registration answers. @typedef {IntentRefusal | { ok: true }} ReaderRegistered */
/** R15: what `registerSource` answers. @typedef {IntentRefusal | { ok: true, kind: string }} SourceRegistered */
/**
 * R16: what `triage` answers.
 * @typedef {IntentRefusal | AuthorityRefused | WriteRefused | GenericRefusal | ProgressionRefusal | NotADisposition<string> | PerItemRefusal
 *   | (TriageExtra & { ok: true, proposal: string, act: string, project: string | null, reason: string | null, author: string | null, at: string, warning?: RecordedWarning })} TriageAnswer
 */
/** R17: what `ageSurfaced` answers. @typedef {{ ok: true, aged: string[], refused: { id: string, reason: unknown }[], interval_days: number, reason: string, limit: number, truncated: boolean }} AgeingAnswer */
/** R18: what a run working an objective is told. @typedef {{ objective: FrontValue, condition: ReadCondition | null, gaps: Gap[], authority: { kind: string, ref: string }, reason: string }} WorkInstructions */
/** R18: what `workObjective` adds to ai-runs' answer. @typedef {{ project: string, reason: string, instructions: WorkInstructions }} WorkFields */
/** R18: what `workObjective` answers: ai-runs' answer to the open, with these fields beside it. @typedef {IntentRefusal | ProjectRefused | (OpenStarted & WorkFields) | WorkNotOpened} WorkAnswer */
/** R18: ai-runs refused the open, nothing opened: the run named and `started: false`, with ai-runs' further fields as it
 *  gave them and these beside it. @typedef {WorkFields & { run: string | null, started: false }} WorkNotOpened */
/** @typedef {{ project?: unknown, viewer?: unknown }} ProjectArgs */
/** @typedef {{ viewer?: unknown }} ViewerArgs */
/** @typedef {{ project?: unknown, condition?: unknown, reason?: unknown, author?: unknown, viewer?: unknown, personWarningSeen?: unknown }} SetConditionArgs */
/** @typedef {{ project?: unknown, after?: unknown, limit?: unknown }} WatchArgs */
/** @typedef {{ addresses?: unknown, bundles?: unknown, requests?: unknown }} ServesArgs */
/** @typedef {{ statement?: unknown, bounds?: unknown, aspiration?: unknown, author?: unknown, viewer?: unknown }} DeclareGoalArgs */
/** @typedef {{ goal?: unknown, project?: unknown, author?: unknown, viewer?: unknown }} LinkArgs */
/** @typedef {{ goal?: unknown, reason?: unknown, author?: unknown, viewer?: unknown }} CloseGoalArgs */
/** @typedef {{ goal?: unknown, viewer?: unknown }} ReadGoalArgs */
/** @typedef {{ scope?: unknown, owner?: unknown, statement?: unknown, entities?: unknown, progressions?: unknown, author?: unknown, viewer?: unknown }} DeclareAspirationArgs */
/** @typedef {{ project?: unknown, aspiration?: unknown, reason?: unknown, author?: unknown, viewer?: unknown }} DepartArgs */
/** @typedef {{ aspiration?: unknown, note?: unknown, author?: unknown, viewer?: unknown }} DeadEndArgs */
/** @typedef {{ aspiration?: unknown, taught?: unknown, author?: unknown, viewer?: unknown }} RetireArgs */
/** R9–R11, R37: a refusal an act on an aspiration answers: its own, promotion's, or membership's (R9's authority,
 *  through its `projectAuthority` and `notAnAdmin`). @typedef {IntentRefusal | WriteRefused | ExistenceRefusal<string> | (RowRefusal & { project: string, act: string, needs: string })} AspirationActRefused */
/** R9: what `declareAspiration` answers. @typedef {AspirationActRefused | { ok: true, aspiration: string, scope: string, owner: string | null, state: string, author: string, at: string }} DeclareAspirationAnswer */
/** R37: what `recordDeadEnd` answers. @typedef {AspirationActRefused | { ok: true, aspiration: string, note: string, author: string, at: string }} DeadEndAnswer */
/** R11: what `retireAspiration` answers. @typedef {AspirationActRefused | { ok: true, aspiration: string, state: string, taught: string, author: string, at: string }} RetireAnswer */
/** K3: the ops `intentOps` hands the control plane, each answering as its method does.
 *  @typedef {{ objectivecondition: () => SetConditionAnswer, objectiveprogress: () => ProgressAnswer, objectivegaps: () => GapsAnswer,
 *    goaldeclare: () => DeclareGoalAnswer, goallink: () => LinkAnswer, goalclose: () => CloseGoalAnswer, goal: () => ReadGoalAnswer,
 *    aspirationdeclare: () => DeclareAspirationAnswer, aspirationdepart: () => DepartAnswer, aspirationdeadend: () => DeadEndAnswer,
 *    aspirationretire: () => RetireAnswer, aspirations: () => AspirationsAnswer, aspirationcontacts: () => ContactsAnswer,
 *    pursuit: () => PursuitAnswer, intentproposals: () => ProposalsAnswer, triage: () => TriageAnswer,
 *    workobjective: () => Promise<WorkAnswer> }} IntentOps */
/** @typedef {{ project?: unknown, member?: unknown, viewer?: unknown, retired?: unknown }} AspirationsArgs */
/** @typedef {{ aspiration?: unknown, viewer?: unknown }} PursuitArgs */
/** @typedef {{ project?: unknown, viewer?: unknown }} ProposalsArgs */
/** @typedef {{ proposal?: unknown, act?: unknown, project?: unknown, reason?: unknown, author?: unknown, viewer?: unknown, run?: unknown, assistantPrincipal?: unknown, personWarningSeen?: unknown }} TriageArgs */
/** @typedef {{ project?: unknown, reason?: unknown, author?: unknown, viewer?: unknown, run?: unknown }} WorkObjectiveArgs */

export { INTENT_CHECKS } from "./checks.mjs";
export { INTENT_SCHEMA, INTENT_TABLES } from "./schema.mjs";
export { ASPIRATION_SCOPES } from "./doc.mjs";
export { PROJECT_GRAMMAR, CLOSED_REASONS, checkProjectExtension, registerProjectGrammar } from "./grammar.mjs";

/** R9 (N327, DEC-83): the group aspiration's fixed act, and its next step, for `membership.notAnAdmin` (its R84), which
 *  answers `NOT_AN_ADMIN` in place of the retired `GROUP_ASPIRATION_NOT_ADMIN` (C-111.16, its number not reused). */
export const GROUP_ASPIRATION_ACT = localize("intent.index.declaring_revising_retiring_group_aspiration",
  "declaring, revising or retiring an aspiration the whole team holds");
export const GROUP_ASPIRATION_REMEDY = word("intent.ask_active_administrator");
/** R9: an aspiration names one scope, and an owner unless it is the team's; `refuseBadScope` answers the others. */
const ASPIRATION_SCOPE_NAMED = localize("intent.index.aspiration_scope_named",
  "an aspiration is the team's (naming no owner), a project's or a member's (naming which). Nothing was written.");
/** R16: the four acts on a proposal. */
export const TRIAGE_ACTS = Object.freeze(["adopt", "question", "defer", "dismiss"]);
/** R17 (Suggestions): the ageing interval's setting in record-core, and its default in days (C-10.1's staleness age). */
export const AGEING_SETTING = "intent_ageing_days", AGEING_DEFAULT_DAYS = 30;
/** R17: the plane actor the ageing act is taken under, and the machine sight it selects and disposes with (a scheduler's
 *  tick has no member behind it; membership R43 lets a machine credential see every bundle). */
export const PLANE_ACTOR = "plane:intent", PLANE_VIEWER = "class:daemon";
/** R6: the kind a gap is offered as (`queue`'s vocabulary, D-76). */
export const GAP_KIND = "objective-gap";
/** R16: a reason's bound, the restricted grammar's edge reason (a reason may travel into a document's front matter). */
export const REASON_MAX = 160;
/** R33: the words stated beside a required stage met by a records request answered that no such record exists. */
export const NONE_EXISTS_SAYS = word("intent.answered_none_exists");
/** R32: the most entities an adopted proposal's warning asks about (its basis's entity and its instances'), the cap on
 *  persons one warning names elsewhere (K1881's 20). */
export const WARNING_SUBJECTS_MAX = 20;
/** N181: the bound on each read that grows with the record, published in each answer that it can cut, and read one
 *  past so a cut says so. MEASURE_MAX: the instances one condition measures (R4); WATCH_LIMIT_MAX: the captures one
 *  page of `watchSet` answers (R7), followed with its cursor; DEPARTURES_MAX: one project's departures in force (R10);
 *  GOALS_MAX, TRIAGED_MAX: the goals and triage acts one pursuit record answers (R14); SET_ASIDE_MAX: the proposals
 *  set aside that `proposals` lists beside the open ones, newest first (R16); SERVES_MAX: the subjects one `servesOf`
 *  call answers (R28); ASPIRATIONS_MAX: the held aspirations `aspirationsFor` reads and `contacts` pairs, the first in
 *  id order (R12, R13; N209, K338); CONTACTS_MAX: the pairs `contacts` lists (R13). N305 (K367), the internal reads:
 *  CONTEXT_MAX: the held aspirations in force one `servesOf` call measures against, and the projects it walks for
 *  those with a condition, each the first in id order (R28; K391); PROJECTS_MAX: the projects `proposals` reads with no project named, the first in id
 *  order (R15); REQUESTS_MAX: the capture requests one pursuit record reads, in the order the basis names them (R14).
 *  N323 (K408): GOALS_READ_MAX: the goals one pursuit record reads to find the aspiration's, the first in id order
 *  whatever aspiration each names (R14); AGEING_READ_MAX: the questions at `surfaced` the ageing reads judge, those whose
 *  last entry is oldest first (R17, R27). ASPIRATIONS_MAX and CONTEXT_MAX count every aspiration read, held or retired,
 *  of any scope (R12, R13, R28). */
/** R31: the money facts one instance's `amount` filter reads, money's own ceiling on `moneyOf` (its R9); a read it cuts
 *  makes the instance undetermined, never totalled short. */
export const AMOUNT_FACTS_MAX = MONEY_LIST_MAX;
export const MEASURE_MAX = 1000, WATCH_LIMIT_MAX = 1000, DEPARTURES_MAX = 1000, GOALS_MAX = 200, TRIAGED_MAX = 1000,
             SET_ASIDE_MAX = 200, SERVES_MAX = 1000, ASPIRATIONS_MAX = 1000, CONTACTS_MAX = 1000, CONTEXT_MAX = 1000,
             PROJECTS_MAX = 1000, REQUESTS_MAX = 1000, GOALS_READ_MAX = 1000, AGEING_READ_MAX = 1000;

/** An exact decimal a reading or a bound holds (a total `add` wrote, a bound `amountShape` read); a TypeError for none,
 *  as comparing nothing is. @param {Dec | null} d @returns {Dec} */
const exact = (d) => present(d, "exact decimal");
/** What a caught value says, as `e && e.message || e` reads it (R2: a value this module's own code caught).
 *  @param {unknown} e @returns {string} */
const messageOf = (e) => {
  const caught = /** @type {{ message?: unknown } | null | undefined} a caught value, read for its message */ (e);
  return String(caught && caught.message || caught);
};
/** What a call answers, or the value it threw (R2: a value this module's own code caught).
 *  @template T @param {() => T} call @returns {{ threw: false, answer: T } | { threw: true, caught: unknown }} */
const attempt = (call) => {
  try { return { threw: false, answer: call() }; } catch (e) { return { threw: true, caught: e }; }
};
/** The entry at `i` of a list every caller reads below its length; a TypeError past it, as reading a member of nothing
 *  is. @template T @param {readonly T[]} list @param {number} i @returns {T} */
const entryAt = (list, i) => {
  const v = list[i];
  if (v === undefined) throw new TypeError(`intent: no entry ${i}`);
  return v;
};
/** A grade's rank, as `gradeRank[g]` reads it in a comparison: a grade it does not rank compares as `undefined` does,
 *  never higher or lower. @param {unknown} g @returns {number} */
const rankOf = (g) => gradeRank[String(g)] ?? NaN;
/** The id `record-core`'s `allocId` handed out, as reading its `id` reads it: none for a `MINT_EXHAUSTED`, which only an
 *  opaque prefix answers and none of this module's (`ASP`, `GOAL`, `INQ`) is. @param {AllocatedId | MintExhausted} m
 *  @returns {string | undefined} */
const mintedId = (m) => ("id" in m ? m.id : undefined);
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** As `list.includes(v)` reads it, for a list of words. @param {readonly string[]} list @param {unknown} v @returns {v is string} */
const isOneOf = (list, v) => typeof v === "string" && list.includes(v);
/** A file's inline text, as `f?.text` reads it: none for a blob or no file. @param {InlineFile | BlobFile | null} f @returns {string | undefined} */
const textOfFile = (f) => (f && "text" in f ? f.text : undefined);
/** A held document's text, which every document this module writes carries inline; a TypeError for one that does not,
 *  as reading a member of nothing is. @param {HeldDoc} d @returns {string} */
const textOf = (d) => present(d.text, `${d.id}'s bundle.md text`);
/** Whether a provider was handed as the function answering it (K61). @template T @param {Lazy<T> | null} ref @returns {ref is () => T} */
const isMaker = (ref) => typeof ref === "function";
/** A provider the instance holds (`intentOf` hands every one); a TypeError when it holds none, as calling a member of
 *  nothing is. @template T @param {T | null} dep @param {string} name @returns {T} */
const present = (dep, name) => {
  if (dep === null) throw new TypeError(`intent: no ${name} is held`);
  return dep;
};

/* R17, R27: the distinct authors of one question read per statement (`#machineOnly`). */
const AUTHORS_PAGE = 64;
/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" ? v.trim() : "");
/** @param {unknown} v @returns {v is Obj} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** A value read member by member, as `isObj(v) ? v : {}` reads it: none for a value that is not a map.
 *  @param {unknown} v @returns {Obj} */
const mapOf = (v) => (isObj(v) ? v : {});
/** A map's member `k`, as `(isObj(v) ? v : {})[k]` reads it: none for a value that is not a map.
 *  @param {unknown} v @param {string} k @returns {unknown} */
const memberOf = (v, k) => (isObj(v) ? v[k] : undefined);
/** @param {number} n @returns {string} */
const rand = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
/* An empty author is a machine's: nothing a person did (R2's "an empty or machine author"). */
/** @param {unknown} who @returns {boolean} */
const machine = (who) => !str(who) || isMachineIdentity(str(who));
/** @param {unknown} iso @returns {string} */
const second = (iso) => String(iso).replace(/\.\d+Z$/, "Z");
/* R2, R18 (DEC-88): a member's reason, their own words, trimmed; null when absent, not a string or blank. Unbounded, as
   R8's is (K1030). */
/** @param {unknown} v @returns {string | null} */
const reasonOf = (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
/* A member's own words kept whole in a body section: a line that would open a heading is set in by one space. */
/** @param {unknown} s @returns {string} */
const bodyText = (s) => String(s).trim().replace(/^#/gm, " #");

export class Intent {
  /** @type {Map<string, ProposalReader>} */
  #sources = new Map(/** @type {[string, ProposalReader][]} */ ([]));   // kind -> reader (R15)
  /** @type {NoneExistsReader | null} */
  #noneExists = null;     // R33: the reader of records requests answered that no such record exists

  /** @param {IntentParts} [parts] */
  constructor({ storage, record, membership, promotion, entities, progressions, inquiry = null, aiRuns = null,
                retrieval = null, captureRequests = null, money = null, now = null }
              = /** @type {IntentParts} none handed: the class's own empty parts */ ({})) {
    /** @type {IntentStorage} */
    this.storage = storage;
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {IntentPromotion} */
    this.promotion = promotion;
    /** @type {Entities} */
    this.entities = entities;
    /** @type {Lazy<Progressions>} */
    this.progressionsRef = progressions;
    /** @type {Lazy<IntentInquiry> | null} */
    this.inquiryRef = inquiry;
    /** @type {Lazy<IntentAiRuns> | null} */
    this.aiRunsRef = aiRuns;
    /** @type {Lazy<IntentRetrieval> | null} */
    this.retrievalRef = retrieval;
    /** @type {Lazy<IntentCaptureRequests> | null} */
    this.captureRequests = captureRequests;
    /** @type {Lazy<Money> | null} */
    this.moneyRef = money;
    /** @type {() => string} the module's clock */
    this.now = typeof now === "function" ? now : () => new Date().toISOString();
  }

  /** @param {string} qs @param {...unknown} a @returns {Row[]} */
  #rows(qs, ...a) { return [...this.sql.exec(qs, ...a)]; }
  /** @param {string} qs @param {...unknown} a @returns {Row | null | undefined} */
  #one(qs, ...a) { const r = this.#rows(qs, ...a); return r.length ? r[0] : null; }
  /** @template T @param {Lazy<T> | null} ref @returns {T | null} */
  #lazy(ref) { return isMaker(ref) ? ref() : ref; }
  /* N179: progressions as the host holds it, reached on first use, so the instance the plane builds with its `env`
     (progressions R16's configured clock) is the one read here, whichever module reached the host first. */
  /** @returns {Progressions} */
  get progressions() { return present(this.#lazy(this.progressionsRef), "progressions"); }
  /** @returns {Money} */
  get money() { return present(this.#lazy(this.moneyRef), "money"); }
  /** @returns {string} */
  #when() { return second(this.now()); }

  /** The module's tables (R24). @returns {void} */
  migrate() { migrateIntent({ exec: (query) => this.sql.exec(query) }); }

  /* ===================================================================== *
   * READING THE RECORD
   * ===================================================================== */

  /* A held document: its head, text and front matter; null when the bundle is not held. */
  /** @param {unknown} id @returns {HeldDoc | null} */
  #doc(id) {
    if (typeof id !== "string" || !id) return null;
    const head = this.record.head(id);
    if (!head) return null;
    const f = this.record.readFile(id, "bundle.md");
    const text = f && "text" in f && typeof f.text === "string" ? f.text : null;
    return { id, head, text, fm: parseFm(text) || {}, type: normalizeType(head.type) };
  }

  /* R23: a project the viewer may see, or the one answer an absent project gets. A viewer who sees the project at
     existence only is told so (membership R77, C-70.1), before the absent answer. */
  /** @param {unknown} projectId @param {unknown} viewer @returns {ProjectRead} */
  #project(projectId, viewer) {
    const d = this.#doc(projectId);
    if (d && d.type === "project" && viewer !== null && viewer !== undefined) {
      const seen = this.membership.existenceAct(d.id, viewer);
      if (seen) return { refused: seen };
    }
    if (!d || d.type !== "project" || (viewer !== null && viewer !== undefined && !this.membership.inSight(projectId, viewer)))
      return { refused: noSuchProject(typeof projectId === "string" ? projectId : null) };
    return { doc: d };
  }

  /* An aspiration or goal the viewer may see (R8: absent and unseen are one answer). A project's aspiration is that
     project's material: it is seen only by a viewer who sees the project it names (R23, N199), whatever the
     aspiration's own bundle answers; the group's and a member's are seen by every member (R9). */
  /** @param {unknown} id @param {string} type @param {unknown} viewer @returns {HeldDoc | null} */
  #pursuit(id, type, viewer) {
    const d = this.#doc(id);
    const who = viewer ?? null;
    if (!d || d.type !== type || (who !== null && !this.membership.inSight(id, who))) return null;
    if (who !== null && type === ASPIRATION && d.fm.scope === "project" && this.#project(d.fm.owner, who).refused)
      return null;
    return d;
  }

  /* The member id behind an author (membership R76), null for a machine; the founder's session is `admin` (R9: an
     administrator's act, the founder included). */
  /** @param {unknown} author @returns {string | null} */
  #memberOf(author) {
    if (str(author) === "admin") return "admin";
    return this.membership.positionalMember(str(author), str(author));
  }

  /* ===================================================================== *
   * THE WRITE (R2, R8–R11, R16, R26): every document intent writes goes through `promotion`, whose check runs this
   * module's own (below), so an act and a raw promotion meet one rule.
   * ===================================================================== */

  /** @param {string} id @param {string} type @param {string} text @param {string} author @param {Obj} [extra] @returns {PromoteAnswer} */
  #create(id, type, text, author, extra = {}) {
    const fm = parseFm(text) || {};
    /** @type {Fields} the package, `extra`'s members last, as spreading them reads */
    const pkg = { bundleId: id, base: null, snapKey: `${this.#when().replace(/[-:]/g, "")}_${rand(4)}`,
      author, files: [{ path: "bundle.md", text }],
      meta: { object_type: type, title: fm.title, current_state: fm.current_state, created: fm.created,
              last_updated: fm.last_updated } };
    for (const [k, v] of Object.entries(extra)) pkg[k] = v;
    return this.promotion.promote(pkg);
  }

  /** @param {HeldDoc} d @param {string} text @param {string} author @param {unknown} viewer @param {Obj} [extra] @returns {PromoteAnswer} */
  #revise(d, text, author, viewer, extra = {}) {
    const fm = parseFm(text) || {};
    const carried = present(this.record.livePaths(d.id), "live path").filter((p) => p !== "bundle.md").map(
      /** @param {string} path @returns {{ path: string, text: string, sha256: string } | { path: string, blobSha: string | null, sha256: string, bytes: number }} */
      (path) => {
      const f = present(this.record.readFile(d.id, path), path);
      return "text" in f ? { path, text: f.text, sha256: f.sha256 }
                                        : { path, blobSha: f.blobSha, sha256: f.sha256, bytes: f.bytes };
    });
    const member = this.#memberOf(author);
    /** @type {Fields} the package, `extra`'s members last, as spreading them reads */
    const pkg = { bundleId: d.id, base: d.head.bundleSha,
      snapKey: `${this.#when().replace(/[-:]/g, "")}_${rand(4)}`, author,
      files: [{ path: "bundle.md", text }, ...carried],
      meta: { object_type: d.type, title: fm.title, current_state: fm.current_state, prior_state: fm.prior_state ?? null,
              created: fm.created, last_updated: fm.last_updated },
      actorIdentity: author, actorViewer: viewer ?? author, actorMemberId: member };
    for (const [k, v] of Object.entries(extra)) pkg[k] = v;
    return this.promotion.promote(pkg);
  }

  /* ===================================================================== *
   * THE REGISTERED CHECK (promotion R39): R1, R2's grammar, R9's authority and R26's state machines, at the write.
   * ===================================================================== */

  /** @param {StepContext} c */
  check(c) {
    const type = c.promotedType;
    if (type === "project" && !c.replay) return this.#checkProject(c);
    if (type === ASPIRATION || type === GOAL) return this.#checkPursuit(c, type);
    return null;
  }

  /** @param {StepContext} c */
  #checkProject(c) {
    const fm = c.docFm || {};
    const heldFm = c.head ? parseFm(textOfFile(this.record.readFile(c.bundleId, "bundle.md"))) || {} : null;
    /* R32: the objective and condition as held before this write, for the projection to tell a statement or revision
       of either from one left alone (by projection time the record holds the new bytes) */
    if (c.state && c.state.intent)
      Object.assign(c.state.intent, { priorObjective: heldFm ? str(heldFm.objective) : null,
                                      priorCondition: heldFm ? conditionOf(heldFm)?.condition ?? null : null });
    /* R1, C-2.9's objective arm (K6): moved from the catalogue, the id unchanged. */
    /* DEC-49 REGION is-objective-stated */
    if (typeof fm.objective !== "string" || fm.objective.trim() === "")
      return refusal("NO_OBJECTIVE", "this project's document states no objective, or an empty one (C-2.9). A project "
                     + "says what it is trying to achieve. Nothing was written.");
    /* END DEC-49 REGION is-objective-stated */
    /* R2's grammar, asked when the condition changes (Suggestions): a condition carried unchanged was judged when set. */
    const now = conditionOf(fm);
    const held = heldFm ? conditionOf(heldFm) : null;
    if (now && JSON.stringify(now.condition) !== JSON.stringify(held ? held.condition : null))
      return this.#conditionRefusal(now.condition);
    return null;
  }

  /** @param {StepContext} c @param {string} type */
  #checkPursuit(c, type) {
    const fm = c.docFm || {};
    const author = c.author;
    const who = this.#memberOf(author);
    /* R20: an assistant proposes at any point and declares, revises, closes or retires at none. */
    const notMember = type === GOAL ? goalMachineRefusal(author, !!who) : aspirationMachineRefusal(author, !!who);
    if (notMember) return notMember;
    /* R26: the state machine. A creation starts at the first state; a revision moves only forward, once. */
    const [first, last] = type === GOAL ? ["open", "closed"] : ["held", "retired"];
    const head = c.head;
    /* promotion states the head row and the state named as unknown (its StepContext): the head is record-core's
       BundleHead, a map whenever one is held, read for its `currentState`; the refusal below carries both as they
       came, as the words RefusalExtra names */
    const from = /** @type {string | null} the head's state, or none for a creation */ (head ? (isObj(head) ? head.currentState : undefined) : null);
    const to = /** @type {string | null | undefined} the state the promotion names */ (c.promotedState);
    const legal = c.head ? (to === from || (from === first && to === last)) : to === first;
    /* DEC-49 REGION is-pursuit-state-move */
    if (!legal)
      return refusal("PURSUIT_STATE_MOVE_UNDECLARED",
        `a ${type} ${c.head ? `at '${from}' moves only to '${last}', once` : `is created '${first}'`}, and this `
        + `promotion names '${String(to).slice(0, 40)}'. Nothing was written.`,
        { object_type: type, from, to: to ?? null });
    /* END DEC-49 REGION is-pursuit-state-move */
    const text = typeof c.bundleMd?.text === "string" ? c.bundleMd.text : "";
    if (!readSection(text, "Statement") || (type === GOAL && !readSection(text, "Bounds")))
      return refusePursuitUnstated(`a ${type} states ${type === GOAL ? "what it pursues and its bounds" : "what it holds to"}, `
                     + "in its Statement section. Nothing was written.");
    if (type === GOAL) {
      if (to === "closed" && from !== "closed" && !readSection(text, word("intent.closed")))
        return refuseNoReason("a goal is closed with the reason it closed. Nothing was written.");
      return null;
    }
    if (to === "retired" && from !== "retired" && !readSection(text, "Taught"))
      return refuseNoLesson("retiring an aspiration records what pursuing it taught. Nothing was written.");
    /* R9: who may write it, by its scope (its creation's, which a revision keeps). */
    const heldFm = c.head ? parseFm(textOfFile(this.record.readFile(c.bundleId, "bundle.md"))) || {} : fm;
    if (c.head && (fm.scope !== heldFm.scope || String(fm.owner ?? null) !== String(heldFm.owner ?? null)))
      return refuseBadScope("an aspiration keeps the scope and owner it was declared with. Nothing was written.");
    return this.#aspirationAuthority(heldFm.scope, heldFm.owner ?? null, author, c.pkg?.actorViewer ?? author);
  }

  /* R9: a member's aspiration is that member's; a project's, a member joined in it; the group's, an active administrator's
     (the founder included), anyone else answered through membership's `notAnAdmin` with the next step (N327). */
  /** @param {unknown} scope @param {unknown} owner @param {unknown} author @param {unknown} viewer */
  #aspirationAuthority(scope, owner, author, viewer) {
    const who = this.#memberOf(author);
    if (!isOneOf(ASPIRATION_SCOPES, scope) || (scope !== "group" && !str(owner)) || (scope === "group" && owner != null))
      return refuseBadScope(ASPIRATION_SCOPE_NAMED, { scope: scope ?? null, scopes: ASPIRATION_SCOPES });
    if (scope === "member" && str(owner) !== who)
      /* DEC-49 REGION is-aspiration-yours */
      return refusal("NOT_YOURS", localize("intent.index.a_members_aspiration_is_declared", "a member's aspiration is declared, revised and retired by that member alone. Nothing was written."), { owner });
      /* END DEC-49 REGION is-aspiration-yours */
    if (scope === "project") {
      const p = this.#project(owner, viewer);
      if (p.refused) return p.refused;
      const denied = this.membership.projectAuthority(p.doc.id, author, "joined", "aspiration");
      if (denied) return denied;
    }
    /* R9 through membership R84 (N327) */
    if (scope === "group" && !this.membership.isAdministrator(who))
      return notAnAdmin(str(author) || null, GROUP_ASPIRATION_ACT, { remedy: GROUP_ASPIRATION_REMEDY });
    return null;
  }

  /* R2: the condition's shape, then what it names, in R2's order; null when it is readable and names what exists. */
  /** @param {unknown} c */
  #conditionRefusal(c) {
    const shaped = isObj(c) && TOKEN.test(str(c.progression)) && TOKEN.test(str(c.entity))
      && (c.relation == null || (typeof c.relation === "string" && this.entities.relationKinds().includes(c.relation)))
      && (c.filter == null || (isObj(c.filter) && Object.entries(c.filter).every(([k, v]) => /^[a-z][a-z0-9_]{0,39}$/.test(k)
                                                                && (k === "amount" ? amountShape(v).ok : TOKEN.test(String(v))))))
      && isObj(c.required) && (c.required.stages == null || (isList(c.required.stages)
                                                               && c.required.stages.every((s) => TOKEN.test(String(s)))))
      && isObj(c.satisfied);
    /* DEC-49 REGION is-condition-shaped */
    if (!shaped)
      return refusal("CONDITION_UNREADABLE", localize("intent.index.condition_shape_unreadable",
                       "a condition is {shape}, each name a bare key or id; a filter's `amount` is {amount_shape}, with at least one bound, each an exact decimal. Nothing was written.",
                       { shape: "{progression, entity, relation?, filter?, required: {grade?, stages?}, satisfied: {share}}",
                         amount_shape: "{min?, max?, currency, kinds?, phases?, period?}" }),
                     amountFault(c));
    /* END DEC-49 REGION is-condition-shaped */
    const need = /** @type {{ grade?: unknown, stages?: unknown[] | null }} a map, its stages a list, as read above (R2's own channel) */ (c.required);
    const satisfied = /** @type {Obj} a map, as read above */ (c.satisfied);
    const def = this.progressions.readProgression({ progressionKey: str(c.progression) });
    if (!def || def.ok === false || !def.found)
      return refuseNoSuchProgression("the condition names a flow the record has not declared. Nothing was written.",
                     { progression: str(c.progression) });
    /* N285: entities' one answer to this condition (its R36), in place of C-111.5 */
    if (!this.entities.has(str(c.entity))) return noSuchEntity(str(c.entity));
    const declared = new Set(def.stages.map((s) => s.stage_key));
    const bad = (need.stages || []).map(String).filter((s) => !declared.has(s));
    /* DEC-49 REGION is-condition-stage */
    if (bad.length)
      return refusal("INTENT_BAD_STAGE", `the flow '${str(c.progression)}' declares no stage ${bad.join(", ")}. Nothing was written.`,
                     { stages: bad, declared: [...declared] });
    /* END DEC-49 REGION is-condition-stage */
    /* DEC-49 REGION is-condition-grade */
    if (need.grade != null && !isOneOf(GRADES, need.grade))
      return refusal("CONDITION_BAD_GRADE", "a required grade is one of A, B, C, D. Nothing was written.", { grades: GRADES });
    /* END DEC-49 REGION is-condition-grade */
    const share = satisfied.share;
    /* DEC-49 REGION is-condition-share */
    if (typeof share !== "number" || !Number.isInteger(share) || share < 1 || share > 100)
      return refusal("BAD_SHARE", "a share is a whole number from 1 to 100. Nothing was written.");
    /* END DEC-49 REGION is-condition-share */
    return null;
  }

  /** R32 (D13; promotion R39's projection): a promotion of a project that states its `objective` (its creation) or
   *  revises it, or sets or changes its condition, carries inquiry R59's warning when the objective's text, or the
   *  entity the condition names, names a person in no public role; never refused. The warning is recorded
   *  (`intent_person_warnings`) with her choice, `went_on` when the package says she saw it before the act
   *  (`personWarningSeen: true`), else `warned_at_act`; a machine's promotion records `pending`. A condition removed,
   *  or a revision leaving both alone, asks nothing. Never throws into the promotion: a test that cannot be read warns
   *  of nothing. */
  /** @param {StepContext} c @returns {{ warning: RecordedWarning } | null} */
  project(c) {
    try {
      if (!c || c.promotedType !== "project" || c.replay) return null;
      const fm = c.docFm || {};
      const prior = (c.state && c.state.intent) || {};
      const objective = str(fm.objective);
      const cond = conditionOf(fm)?.condition ?? null;
      const objectiveActed = !c.head || objective !== (prior.priorObjective ?? "");
      const conditionActed = !!cond && JSON.stringify(cond) !== JSON.stringify(prior.priorCondition ?? null);
      if (!objectiveActed && !conditionActed) return null;
      const author = str(c.author);
      const warning = this.#warningFor(objectiveActed ? objective : "", conditionActed ? [str(cond.entity)] : [], author);
      if (!warning) return null;
      const act = [objectiveActed ? "objective" : null, conditionActed ? "condition" : null].filter(Boolean).join("+");
      return { warning: this.#recordWarning(c.bundleId, act, null, warning, author, c.pkg && c.pkg.personWarningSeen) };
    } catch { return null; }
  }

  /* R32: inquiry R59's warning for `text` and the entities `subjects` names (each read as a subject, at most
     WARNING_SUBJECTS_MAX), over the record's facts for the persons named (`inquiry.personFacts`, read as `viewer`);
     null when they name none, or when the test cannot be asked (a warning, never a refusal). */
  /** @param {string} text @param {unknown[]} subjects @param {unknown} viewer */
  #warningFor(text, subjects, viewer) {
    try {
      const inq = this.#lazy(this.inquiryRef);
      if (!inq || typeof inq.personFacts !== "function") return null;
      const who = machine(viewer) ? null : str(viewer);
      const facts = new Map(/** @type {[string, Obj][]} */ ([]));
      /** @param {string} t @param {string | null} subject */
      const ask = (t, subject) => {
        const got = inq.personFacts({ text: t, subject, viewer: who });
        for (const f of Array.isArray(got) ? got : []) if (isObj(f) && typeof f.entity_id === "string") facts.set(f.entity_id, f);
      };
      const named = [...new Set((subjects || []).map(str).filter(Boolean))].slice(0, WARNING_SUBJECTS_MAX);
      if (str(text) || named.length) ask(str(text), named[0] ?? null);
      for (const subject of named.slice(1)) ask("", subject);
      return personWarning({ text: str(text), entities: [...facts.values()], viewer: who }) ?? null;
    } catch { return null; }
  }

  /* R32: the warning recorded with her choice (`went_on` when she saw it before the act, else `warned_at_act`;
     `pending` for a machine), answered with the choice. */
  /** @param {string} project @param {string} act @param {string | null} proposalKey @param {PersonWarning} warning @param {string} author @param {unknown} seen */
  #recordWarning(project, act, proposalKey, warning, author, seen) {
    const choice = machine(author) ? "pending" : seen === true ? "went_on" : "warned_at_act";
    this.sql.exec(`INSERT INTO intent_person_warnings (project_id, act, proposal_key, persons, author, choice, at)
                   VALUES (?,?,?,?,?,?,?)`, project, act, proposalKey, JSON.stringify(warning.persons), author || null,
                  choice, this.#when());
    return { ...warning, act, choice };
  }

  /** record-core R59: C-2.9's objective arm in the audit, beside the grammar's `closed_reason` arm (R29), over the same image
   *  (R22). */
  /** @param {AuditImage | null | undefined} image @returns {IntentAuditFinding[]} */
  auditCheck(image) {
    const md = image && image.files ? image.files.get("bundle.md") : null;
    const fm = parseFm(typeof md === "string" ? md : null);
    if (!fm || fm.object_type !== "project") return [];
    if (typeof fm.objective !== "string" || fm.objective.trim() === "")
      return [{ check: INTENT_CHECKS.NO_OBJECTIVE.check, code: "NO_OBJECTIVE", severity: "error",
                message: "objective is missing or empty" }];
    return [];
  }

  /* ===================================================================== *
   * THE OBJECTIVE (R2–R7)
   * ===================================================================== */

  /** R2: set, replace or (with a null condition) remove a project's satisfaction condition, as a new revision of the
   *  project's document through `promotion`, with the author's reason (DEC-88) carried on that revision's log entry;
   *  the earlier revision stays in history. */
  /** @param {SetConditionArgs} [args] @returns {SetConditionAnswer} */
  setCondition({ project, condition, reason, author, viewer = null, personWarningSeen = false } = {}) {
    /* DEC-49 REGION is-condition-member */
    if (machine(author))
      return refusal("MACHINE_CANNOT_SET_OBJECTIVE", localize("intent.index.objective_measure_member_act",
                     "setting or changing an objective's measure is a named member's act (DEC-24 rule 2). Nothing was written."));
    /* END DEC-49 REGION is-condition-member */
    const p = this.#project(project, viewer);
    if (p.refused) return p.refused;
    const denied = this.membership.projectAuthority(p.doc.id, author, "joined", "setCondition");
    if (denied) return denied;
    /* R2 (DEC-88): why progress is measured this way, in the author's words; a removal too. Asked before the
       condition's shape, so nothing is written. */
    const why = reasonOf(reason);
    if (!why) return refuseNoReason(localize("intent.index.setting_changing_or_removing_an", "setting, changing or removing an objective's measure records why, in your own words. Nothing was written."));
    const given = /** @type {Obj} the caller's condition, read member by member (R2's own channel) */ (condition);
    const c = condition == null ? null
      : /** @type {Condition} read by R2's grammar below, before anything is written (R2's own channel) */ ({ ...given,
          required: isObj(given.required) ? { grade: given.required.grade ?? null,
                                              stages: given.required.stages ?? [] } : given.required,
          relation: given.relation ?? null, filter: given.filter ?? null });
    if (c) { const bad = this.#conditionRefusal(c); if (bad) return bad; }
    /* R31: the amount filter held in its one written shape, so what is set reads back unchanged (R2's grammar has read
       it as one) */
    if (c && isObj(c.filter) && "amount" in c.filter) {
      const amount = amountShape(c.filter.amount);
      if (amount.ok) c.filter = { ...c.filter, amount: amount.amount };
    }
    const at = this.#when();
    let text = removeBlock(textOf(p.doc), CONDITION_KEY);
    if (c) text = setBlock(text, CONDITION_KEY, conditionLines(c, str(author), at, why));
    text = setField(text, "last_updated", q(at));
    text = logEntry(text, at, c ? word("intent.objective_condition_set") : word("intent.objective_condition_removed"), str(author),
                    `${c ? `the objective's satisfaction condition is ${JSON.stringify(c)}.` : "the objective states no condition."}`
                    + `\nReason: ${bodyText(why)}`);
    /* R32: the promotion carries inquiry R59's warning when the condition names a person in no public role */
    const r = this.#revise(p.doc, text, str(author), viewer, { personWarningSeen: personWarningSeen === true });
    if (!r.ok) return r;
    return { ok: true, project: p.doc.id, condition: c, reason: why, set_by: str(author), at, bundleSha: r.bundleSha,
             ...(r.warning ? { warning: r.warning } : {}) };
  }

  /* The matched instances of a condition (R4), each assembled by progressions and judged; derived, never stored. */
  /** @param {ReadCondition} cond @param {unknown} viewer */
  #measure(cond, viewer) {
    const key = str(cond.progression), anchor = str(cond.entity);
    const related = new Set([anchor]);
    if (cond.relation) {
      const e = this.entities.readEntity({ entityId: anchor });
      for (const r of (e && "found" in e && e.found && e.entity && e.entity.relations) || []) {
        if (r.relation !== cond.relation || r.withdrawn) continue;
        /* X stands in the relation to the condition's entity: an edge from X to it; `overlaps` reads both ways. */
        if (r.to_entity === anchor && r.from_entity) related.add(r.from_entity);
        else if (cond.relation === "overlaps" && r.from_entity === anchor && r.to_entity) related.add(r.to_entity);
      }
    }
    /* N181: the instances of the related entities only, at most MEASURE_MAX of them, read one past so a cut says so. */
    const rows = this.#rows(`SELECT DISTINCT entity_id FROM progression_instances WHERE progression_key=?
                               AND entity_id IN (SELECT value FROM json_each(?)) ORDER BY entity_id LIMIT ?`,
                            key, JSON.stringify([...related]), MEASURE_MAX + 1);
    const truncated = rows.length > MEASURE_MAX;
    const threaded = rows.slice(0, MEASURE_MAX).map((r) => r.entity_id);
    const need = cond.required || {};
    const stages = (need.stages || []).map(String);
    /** @type {MatchedInstance[]} */
    const matched = [];
    /** @type {MatchedInstance[]} */
    const meeting = [];
    /** @type {ShortInstance[]} */
    const short = [];
    /** @type {UndeterminedInstance[]} */
    const undetermined = [];
    for (const eid of threaded) {
      const inst = this.progressions.readInstance({ progressionKey: key, entityId: eid, viewer });
      if (!inst || inst.ok === false || !("found" in inst) || !inst.found) continue;
      /* The filter: what the record can evaluate narrows; what it cannot makes the instance undetermined (R4). The
         keys it evaluates are `entity_kind` and `amount` (R31), the money read only once the kind has passed. */
      /** @type {string | null} */
      let unevaluable = null;
      let passes = true;
      /** @type {AmountAnswer | null} */
      let amount = null;
      /** @type {FrontMap} */
      const filter = isObj(cond.filter) ? cond.filter : {};
      for (const [k, v] of Object.entries(filter)) {
        if (k === "entity_kind") { if (!inst.entity || inst.entity.kind !== String(v)) passes = false; }
        else if (k !== "amount" && unevaluable === null)
          unevaluable = word("intent.record_cannot_evaluate", { key: String(k) });
      }
      if (passes && "amount" in filter) {
        amount = this.#amount(eid, filter.amount, viewer);
        if (amount.passes === false) passes = false;
        else if (amount.passes === null && unevaluable === null) unevaluable = word("intent.amount_filter_undetermined", { why: String(amount.why) });
      }
      if (!passes) continue;
      /** @type {MatchedInstance} */
      const row = { entity_id: eid, entity_label: inst.entity ? inst.entity.label : null,
                    grade: inst.grade ?? null, grade_determined: inst.grade_determined === true,
                    definition_version: inst.definition_version };
      if (amount) row.amount = amount;
      matched.push(row);
      if (unevaluable) {
        undetermined.push({ ...row, why: unevaluable });
        continue;
      }
      const placed = new Set((inst.stages || []).filter((s) => s.present).map((s) => s.stage_key));
      /* R33 (H30 (1)): a required stage not placed is met when the record holds a records request for it answered
         that no such record exists, stated beside the instance; met is still computed from the record (R4). */
      /** @type {NoneExistsMet[]} */
      const answered = [];
      for (const s of stages)
        if (!placed.has(s)) { const a = this.#noneExistsFor(key, eid, s, viewer); if (a) answered.push(a); }
      if (answered.length) row.none_exists = answered;
      const missing = stages.filter((s) => !placed.has(s) && !answered.some((a) => a.stage === s));
      /* R4 (K200): a missing required stage is short whatever the grade; the grade decides only once the stages are in. */
      if (missing.length) {
        short.push({ ...row, why: { stages_missing: missing }, documents: this.#documents(inst) });
        continue;
      }
      if (need.grade == null) { meeting.push(row); continue; }
      if (!row.grade_determined || gradeRank[String(row.grade)] === undefined) {
        undetermined.push({ ...row, why: word("intent.why.instance_grade_undetermined") });
        continue;
      }
      if (rankOf(row.grade) >= rankOf(need.grade)) { meeting.push(row); continue; }
      const weakest = (inst.chain || []).find((l) => l.grade === inst.grade) || null;
      short.push({ ...row, why: { grade_reached: inst.grade, grade_required: need.grade, weakest_link: weakest },
                   documents: this.#documents(inst) });
    }
    return { key, related: [...related].sort(), matched, meeting, short, undetermined, truncated };
  }

  /* R33: the first answer the registered reader gives for one stage of one instance, `{stage, action, ord, at, says}`,
     or null: none registered, an empty answer, or a reader that throws or answers otherwise meets no stage. */
  /** @param {string} progression @param {SqlValue | undefined} entity @param {string} stage @param {unknown} viewer */
  #noneExistsFor(progression, entity, stage, viewer) {
    if (!this.#noneExists) return null;
    /** @type {NoneExistsRow[] | null | undefined} */
    let got;
    try { got = this.#noneExists({ progression, entity, stage, viewer: viewer ?? null }); } catch { return null; }
    const first = Array.isArray(got) ? got.find((x) => isObj(x) && typeof x.action === "string" && x.action) : null;
    if (!first) return null;
    /* `first` was found by its action, a string */
    return { stage, action: String(first.action), ord: first.ord ?? null, at: first.at ?? null, says: NONE_EXISTS_SAYS };
  }

  /** R33: `actions` registers, once at start (K31's pattern), its reader of records requests answered that no such
   *  record exists: `reader({progression, entity, stage, viewer})` → `[{action, ord, at}]`. With none registered, or
   *  one answering `[]`, no stage is met this way. */
  /** @param {NoneExistsReader | NotAFunction} reader @returns {ReaderRegistered} */
  registerNoneExistsReader(reader) {
    if (typeof reader !== "function")
      /* DEC-49 REGION is-none-exists-shaped */
      return refusal("NONE_EXISTS_READER_MALFORMED", "the reader of records requests answered that no such record exists "
                     + "is a function of {progression, entity, stage, viewer}.");
      /* END DEC-49 REGION is-none-exists-shaped */
    /* DEC-49 REGION is-none-exists-once */
    if (this.#noneExists)
      return refusal("NONE_EXISTS_READER_DECLARED", "the reader of records requests answered that no such record exists "
                     + "is already registered.");
    /* END DEC-49 REGION is-none-exists-once */
    this.#noneExists = reader;
    return { ok: true };
  }

  /* R5: the documents placed at each stage, with bundle ids the viewer may not see withheld (progressions R13). */
  /** @param {Instance} inst */
  #documents(inst) {
    return (inst.stages || []).filter((s) => s.present)
      .map((s) => ({ stage_key: s.stage_key, documents: (s.documents || []).map((d) => ({ capture_sha: d.capture_sha,
                                                                                       bundle_id: d.bundle_id ?? null,
                                                                                       grade: d.grade ?? null })) }));
  }

  /* R31: one matched instance's `amount` filter, over the money facts `moneyOf` answers for its entity in the named
     kinds, phases and period, totalled in calc-grammar's exact decimals and compared with the bounds, inclusive.
     `passes` is true when the total's reading lies within them, false when it lies outside, and null with why when it
     cannot be settled: a total `summable` refuses, a fact whose period is undetermined, a read `moneyOf` cuts or
     refuses, a currency other than the filter's, an approximate total or a reading across a bound, or no fact held
     (never counted as zero). The total is taken under the plane's sight, so every reader's counts are the same (R5); a
     fact the viewer may not see is listed as null. Derived on read, never stored (R19). */
  /** @param {SqlValue | undefined} entityId @param {unknown} amount @param {unknown} viewer */
  #amount(entityId, amount, viewer) {
    const a = shapedAmount(amount);
    /** @type {AmountBase} */
    const base = { currency: a.currency, min: a.min ?? null, max: a.max ?? null, total: null, facts: [] };
    /** @param {string} why @param {{ code?: string, facts?: (string | null)[], total?: Figure }} [extra] @returns {AmountAnswer} */
    const open = (why, extra = {}) => ({ ...base, ...extra, passes: null, why });
    /** @type {MoneyAsk} */
    const ask = a.period ? { entity: entityId, kinds: a.kinds, phases: a.phases, period: a.period, limit: AMOUNT_FACTS_MAX }
      : { entity: entityId, kinds: a.kinds, phases: a.phases, limit: AMOUNT_FACTS_MAX };
    const readTried = attempt(() => this.#moneyOf(ask, PLANE_VIEWER));
    if (readTried.threw) return open(word("intent.money_answer", { entry: String(messageOf(readTried.caught).slice(0, 120)) }));
    const read = readTried.answer;
    if (!read || read.ok === false) {
      const why = word("intent.money_refuses_read", { read: String(read ? ("reason" in read ? read.reason : undefined) : "no answer"),
                                                      read_2: String(read && "detail" in read && read.detail ? `: ${read.detail}` : "") });
      return read && "reason" in read && read.reason ? open(why, { code: read.reason }) : open(why);
    }
    const ids = (read.facts || []).map((f) => f.fact_id);
    const shown = this.#factsSeen(ask, ids, viewer);
    if (read.truncated)
      return open(word("intent.money_facts_answer", { amount_facts_max: String(AMOUNT_FACTS_MAX) }),
                  { facts: shown });
    if ((read.undetermined || []).length)
      return open(word("intent.money_fact_state", { undetermined: String(read.undetermined.length) }), { facts: shown });
    if (!ids.length)
      return open(word("intent.record_holds_money"));
    const sumTried = attempt(() => this.money.summable({ factIds: ids, viewer: PLANE_VIEWER }));
    if (sumTried.threw) return open(word("intent.money_answer", { entry: String(messageOf(sumTried.caught).slice(0, 120)) }), { facts: shown });
    const sum = sumTried.answer;
    if (!sum || sum.ok !== true) {
      const why = word("intent.facts_summed", { sum: String(sum ? ("reason" in sum ? sum.reason : undefined) : "no answer"),
                                                sum_2: String(sum && "detail" in sum && sum.detail ? `: ${sum.detail}` : "") });
      return sum && "reason" in sum && sum.reason ? open(why, { facts: shown, code: sum.reason }) : open(why, { facts: shown });
    }
    /** @type {Figure | Refusal | null} */
    let sumOf = null;
    for (const f of read.facts) {
      const fig = figureOfFact(f);
      sumOf = sumOf === null ? fig : add(sumOf, fig);
      if (isRefusal(sumOf)) return open(word("intent.facts_amounts_add", { refused: String(sumOf.refused), why: String(sumOf.why) }), { facts: shown });
    }
    /* `ids` is not empty, so the facts summed are not: a total is held */
    const total = present(sumOf, "total");
    const out = { ...base, total, facts: shown };
    if (total.currency !== a.currency)
      return open(word("intent.facts_filter_names", { currency: String(total.currency), currency_2: String(a.currency) }),
                  { total, facts: shown });
    if (total.approximate || total.precision === "approximate")
      return open(word("intent.total_approximate_approximate"), { total, facts: shown });
    const r = readingOf(total);
    const below = a.min != null ? [cmpD(exact(r.hi), exact(dec(a.min))) < 0, cmpD(exact(r.lo), exact(dec(a.min))) >= 0] : [false, true];
    const above = a.max != null ? [cmpD(exact(r.lo), exact(dec(a.max))) > 0, cmpD(exact(r.hi), exact(dec(a.max))) <= 0] : [false, true];
    if (below[0] || above[0]) return { ...out, passes: false };
    if (below[1] && above[1]) return { ...out, passes: true };
    return open(word("intent.total_reading_rounded"), { total, facts: shown });
  }

  /* R31: money's read of the facts `ask` names, as `viewer` (its R9): `ask`'s fields written out, then the viewer. */
  /** @param {MoneyAsk} ask @param {unknown} viewer */
  #moneyOf(ask, viewer) {
    const { entity, kinds, phases, limit } = ask;
    return ask.period ? this.money.moneyOf({ entity, kinds, phases, period: ask.period, limit, viewer })
      : this.money.moneyOf({ entity, kinds, phases, limit, viewer });
  }

  /* R5, R31: the fact ids beside an instance, each null when the viewer may not see that fact. */
  /** @param {MoneyAsk} ask @param {string[]} ids @param {unknown} viewer @returns {(string | null)[]} */
  #factsSeen(ask, ids, viewer) {
    if (viewer == null || viewer === PLANE_VIEWER || !ids.length) return ids;
    const seenTried = attempt(() => this.#moneyOf(ask, viewer));
    const seen = seenTried.threw ? null : seenTried.answer;
    const visible = new Set([...((seen && "facts" in seen && seen.facts) || []),
                             ...((seen && "undetermined" in seen && seen.undetermined) || [])].map((f) => f.fact_id));
    return ids.map((id) => (visible.has(id) ? id : null));
  }

  /** R3–R5: progress on a project's objective, derived on read against its condition and never stored. */
  /** @param {ProjectArgs} [args] @returns {ProgressAnswer} */
  progress({ project, viewer = null } = {}) {
    const p = this.#project(project, viewer);
    if (p.refused) return p.refused;
    const id = p.doc.id;   /* the project asked for, as held */
    const objective = typeof p.doc.fm.objective === "string" ? p.doc.fm.objective : null;
    const held = conditionOf(p.doc.fm);
    const computed_at = this.#when();
    if (!held)
      return { ok: true, project: id, objective, condition: null, computable: false,
               why: word("intent.why.progress_cannot_computed"),
               matched: null, meeting: null, short: null, undetermined: null, satisfied: null, computed_at };
    const bad = this.#conditionRefusal(held.condition);
    if (bad)
      return { ok: true, project: id, objective, condition: held.condition, computable: false,
               why: word("intent.why.progress_cannot_computed_condition", { reason: String(bad.reason) }),
               matched: null, meeting: null, short: null, undetermined: null, satisfied: null, computed_at };
    const m = this.#measure(held.condition, viewer);
    /* R2's grammar has read the share as a whole number; `Number` reads it as the arithmetic below does */
    const n = m.matched.length, k = m.meeting.length, u = m.undetermined.length, share = Number(held.condition.satisfied.share);
    /* R4: reached, cannot be reached even if every undetermined instance met it, or not yet decidable. A measure cut at
       its bound (N181) decides nothing: the instances past the cut could move the share either way. */
    const satisfied = n === 0 || m.truncated ? null
      : k * 100 >= share * n ? true : (k + u) * 100 < share * n ? false : null;
    const why = n === 0 ? word("intent.instance_matches_condition")
      : m.truncated ? word("intent.instances_match_condition", { measure_max: String(MEASURE_MAX) }) : null;
    return { ok: true, project: id, objective, condition: held.condition, set_by: held.set_by, set_at: held.set_at,
             set_reason: held.set_reason,
             computable: true, matched: n, meeting: k, short: m.short, undetermined: m.undetermined, satisfied,
             ...(why ? { satisfied_why: why } : {}), limit: MEASURE_MAX, truncated: m.truncated,
             instances: { meeting: m.meeting }, computed_at };
  }

  /** R6: one gap per short instance, each a proposal of kind `objective-gap`. */
  /** @param {ProjectArgs} [args] @returns {GapsAnswer} */
  gaps({ project, viewer = null } = {}) {
    const pr = this.progress({ project, viewer });
    if (pr.ok === false) return pr;
    if (!pr.computable) return { ok: true, project: pr.project, condition: pr.condition, gaps: [], why: pr.why };
    return { ok: true, project: pr.project, condition: pr.condition, gaps: pr.short.map((s) => this.#gap(pr.project, pr.condition, s)),
             limit: pr.limit, truncated: pr.truncated };
  }

  /** @param {string} project @param {ReadCondition} cond @param {ShortInstance} s @returns {Gap} */
  #gap(project, cond, s) {
    const key = `${project}::${cond.progression}::${s.entity_id}`;
    /** @type {GapBasis} */
    const basis = "stages_missing" in s.why
      ? { project, progression: cond.progression, entity: s.entity_id, stages_missing: s.why.stages_missing,
          says: word("intent.says.records_stages_hold", { stages_missing: String(s.why.stages_missing.join(", ")) }),
          ...(s.none_exists ? { none_exists: s.none_exists } : {}) }
      : { project, progression: cond.progression, entity: s.entity_id, grade_reached: s.why.grade_reached,
          grade_required: s.why.grade_required, link: s.why.weakest_link,
          says: word("intent.says.weakest_link_instance") };
    return { key: `intent::${key}`, source: "intent", kind: GAP_KIND, grade: s.grade_determined ? s.grade : null, basis,
             instances: [{ entity_id: s.entity_id, entity_label: s.entity_label, documents: s.documents }],
             surfaced_by: "machine" };
  }

  /** R7: what the condition reads, so `monitoring` watches exactly those. The captures come a page at a time (N181):
   *  at most `limit` (default and ceiling WATCH_LIMIT_MAX), those after `after` in capture order, with `cursor` the
   *  last one answered and `truncated` whether more follow, so a watcher follows the whole set with the cursor. */
  /** @param {WatchArgs} [args] @returns {WatchSetAnswer} */
  watchSet({ project, after = null, limit = null } = {}) {
    const cap = typeof limit === "number" && Number.isInteger(limit) && limit >= 1 && limit <= WATCH_LIMIT_MAX ? limit : WATCH_LIMIT_MAX;
    /** @type {WatchSetAnswer} */
    const none = { entities: [], progressions: [], captures: [], limit: cap, truncated: false, cursor: null };
    const d = this.#doc(project);
    const held = d && d.type === "project" ? conditionOf(d.fm) : null;
    if (!held || this.#conditionRefusal(held.condition)) return none;
    const m = this.#measure(held.condition, null);
    const rows = this.#rows(`SELECT DISTINCT capture_sha FROM progression_instances WHERE progression_key=?
                               AND entity_id IN (SELECT value FROM json_each(?)) AND capture_sha > ?
                             ORDER BY capture_sha LIMIT ?`,
                            m.key, JSON.stringify(m.matched.map((r) => r.entity_id)), typeof after === "string" ? after : "",
                            cap + 1);
    const truncated = rows.length > cap;
    const captures = rows.slice(0, cap).map((r) => r.capture_sha);
    return { entities: m.related, progressions: [m.key], captures, limit: cap, truncated,
             cursor: truncated ? captures[captures.length - 1] : null, measure_truncated: m.truncated };
  }

  /* ===================================================================== *
   * WHAT A SUBJECT SERVES (R28), for `scheduler`'s rank (its R10): read as the plane, orders work only, never shown.
   * ===================================================================== */

  /** R28: for each named address, bundle and request (at most SERVES_MAX in all, the first in the order given, with
   *  `truncated`), the open gaps it serves in any project and the held aspirations in force for its project that it
   *  serves (member aspirations aside, §12.1). A subject serving nothing, or unknown, answers empty lists. What it
   *  measures against is bounded (N305, K391): `context_truncated` says the held aspirations or the projects walked
   *  for conditions were cut at CONTEXT_MAX. Writes nothing; never throws. */
  /** @param {ServesArgs} [args] @returns {ServesAnswer} */
  servesOf({ addresses = [], bundles = [], requests = [] } = {}) {
    /** @type {{ kind: string, id: string | null }[]} */
    const named = [];
    /** @type {[string, unknown][]} */
    const lists = [["address", addresses], ["bundle", bundles], ["request", requests]];
    for (const [kind, list] of lists)
      for (const id of isList(list) ? list : []) named.push({ kind, id: typeof id === "string" ? id : null });
    const truncated = named.length > SERVES_MAX;
    const subjects = named.slice(0, SERVES_MAX);
    /** @param {{ kind: string, id: string | null }} x @returns {Serves} */
    const empty = (x) => ({ kind: x.kind, id: x.id, gaps: [], aspirations: [] });
    const ctxTried = attempt(() => this.#servesContext());
    if (ctxTried.threw) return { ok: true, serves: subjects.map(empty), truncated, context_truncated: false };
    const ctx = ctxTried.answer;
    const serves = subjects.map((x) => {
      try {
        if (!x.id) return empty(x);
        /** @type {(SqlValue | undefined)[]} */
        const held = x.kind === "bundle" ? [x.id] : x.kind === "address" ? this.#bundlesAt(x.id) : ctx.requestBundles(x.id);
        /** @type {Set<string>} */
        const gaps = new Set();
        /** @type {Set<string>} */
        const aspirations = new Set();
        for (const b of held) {
          for (const g of ctx.gapsOf(b)) gaps.add(g);
          for (const a of ctx.aspirationsOf(b)) aspirations.add(a);
        }
        return { kind: x.kind, id: x.id, gaps: [...gaps].sort(), aspirations: [...aspirations].sort() };
      } catch { return empty(x); }
    });
    return { ok: true, serves, truncated, context_truncated: ctx.cut };
  }

  /* R28: what every subject in one call is measured against, gathered once under the plane's sight: the open gaps by
     the bundles documenting their short instances, and each held group or project aspiration with what it names.
     N305 (K391): of the first CONTEXT_MAX projects in id order, those with a condition; and of the first CONTEXT_MAX
     aspirations in id order, held or retired and of any scope (N323), the held ones of group or project scope; `cut`
     says either walk was cut. */
  #servesContext() {
    const gapsByBundle = new Map(/** @type {[SqlValue | undefined, Set<string>][]} */ ([]));
    /** @type {Gap[]} */
    const all = [];
    const walked = this.#projectsInOrder(PLANE_VIEWER, CONTEXT_MAX);
    for (const pid of walked.ids) {
      const d = this.#doc(pid);
      if (!d || !conditionOf(d.fm)) continue;
      const g = this.gaps({ project: pid, viewer: PLANE_VIEWER });
      if (g.ok) all.push(...g.gaps);
    }
    const decided = this.#decidedAmong(all.map((g) => g.key));
    for (const g of all) {
      if (decided.has(g.key)) continue;
      for (const inst of g.instances || [])
        for (const stage of inst.documents || [])
          for (const d of stage.documents || [])
            if (d.bundle_id) {
              if (!gapsByBundle.has(d.bundle_id)) gapsByBundle.set(d.bundle_id, new Set());
              present(gapsByBundle.get(d.bundle_id) ?? null, "gap set").add(g.key);
            }
    }
    const inForce = this.#heldAspirations(PLANE_VIEWER, CONTEXT_MAX);
    const held = inForce.held.filter((a) => a.scope === "group" || a.scope === "project");
    const departures = new Map(/** @type {[string, Map<string, Departure>][]} */ ([]));
    const concerned = new Map(/** @type {[string, Set<unknown>][]} */ ([]));
    /** @type {{ rows: Map<unknown, RequestRef> | null }} */
    const requestsRead = { rows: null };
    /** @param {string} project */
    const departed = (project) => {
      if (!departures.has(project)) departures.set(project, this.#departures(project).latest);
      return present(departures.get(project) ?? null, "departures");
    };
    /* the bundles a named entity's documents are filed in (entities R15), once per entity per call */
    /** @param {string} entityId */
    const concerns = (entityId) => {
      if (!concerned.has(entityId)) {
        const r = this.entities.concerns({ entityId, limit: 5000, viewer: PLANE_VIEWER });
        concerned.set(entityId, new Set(((r && "documents" in r && r.documents) || []).map((d) => d.bundle_id).filter(Boolean)));
      }
      return present(concerned.get(entityId) ?? null, "documents");
    };
    /** @param {SqlValue | undefined} bundleId @param {string[]} keys */
    const placedIn = (bundleId, keys) => keys.length > 0 && !!this.#one(
      `SELECT 1 AS x FROM progression_instances WHERE bundle_id=? AND progression_key IN (SELECT value FROM json_each(?))
       LIMIT 1`, bundleId, JSON.stringify(keys));
    return {
      cut: walked.truncated || inForce.truncated,
      /** @param {SqlValue | undefined} bundleId @returns {Set<string> | string[]} */
      gapsOf: (bundleId) => gapsByBundle.get(bundleId) || [],
      /* R12's in force for the bundle's project (the group's less its departures, and the project's own); a bundle in
         no project is under the group's alone */
      /** @param {SqlValue | undefined} bundleId @returns {string[]} */
      aspirationsOf: (bundleId) => {
        /* a bundle id is a register row's text (provenance R48) */
        const project = (typeof bundleId === "string" ? this.record.bundleInfo(bundleId) : null)?.project ?? null;
        const gone = project ? departed(project) : new Map(/** @type {[string, Departure][]} */ ([]));
        return held.filter((a) => (a.scope === "group" ? !gone.has(a.id) : project !== null && a.owner === project))
          .filter((a) => placedIn(bundleId, a.progressions) || a.entities.some((e) => concerns(e).has(bundleId)))
          .map((a) => a.id);
      },
      /* a request serves what its address and its target question serve (capture-requests R23, R28) */
      /** @param {string} request @returns {(SqlValue | undefined)[]} */
      requestBundles: (request) => {
        if (requestsRead.rows === null) {
          const read = present(this.#lazy(this.captureRequests), "captureRequests").captureRequests({ viewer: PLANE_VIEWER, state: "requested",
                                                                          limit: 1000 });
          requestsRead.rows = new Map(((read && read.requests) || []).map((r) => [r.request, r]));
        }
        const row = requestsRead.rows.get(request);
        const b = present(this.#lazy(this.captureRequests), "captureRequests").bundlesOf?.(request) ?? null;
        const target = (b && b.target) || (row && row.target) || null;
        return [...(row && row.address ? this.#bundlesAt(row.address) : []), ...(target ? [target] : [])];
      },
    };
  }

  /* R28: the bundles the captures taken from an address are filed in (provenance R48's read contract), at most
     SERVES_MAX of them. */
  /** @param {unknown} address @returns {(SqlValue | undefined)[]} */
  #bundlesAt(address) {
    return this.#rows(`SELECT DISTINCT r.bundle_id FROM captured_locators c JOIN register r ON r.capture_sha = c.capture_sha
                        WHERE c.address_norm = ? OR c.address = ? ORDER BY r.bundle_id LIMIT ?`,
                      address, address, SERVES_MAX).map((r) => r.bundle_id).filter(Boolean);
  }

  /* ===================================================================== *
   * GOALS (R8, R26)
   * ===================================================================== */

  /** R8: declare a goal, bounded, optionally under an aspiration. */
  /** @param {DeclareGoalArgs} [args] @returns {DeclareGoalAnswer} */
  declareGoal({ statement, bounds, aspiration = null, author, viewer = null } = {}) {
    const byMachine = goalMachineRefusal(author);
    if (byMachine) return byMachine;
    if (typeof statement !== "string" || typeof bounds !== "string" || !str(statement) || !str(bounds))
      return refusePursuitUnstated("a goal states what it pursues and what bounds it. Nothing was written.");
    if (aspiration != null && aspiration !== "") {
      const a = this.#pursuit(aspiration, ASPIRATION, viewer ?? author);
      if (!a) return refuseNoSuchAspiration("no aspiration answers to that id here. Nothing was written.",
                             { aspiration });
      if (a.head.currentState === "retired")
        return refusePursuitEnded("a goal is not opened under a retired aspiration. Nothing was written.", { aspiration });
    }
    const at = this.#when();
    const id = pursuitId(mintedId(this.record.allocId("GOAL", at.slice(0, 4))), GOAL);
    /* any other aspiration named was refused above: one named is a held aspiration's id */
    const under = typeof aspiration === "string" && aspiration ? aspiration : null;
    const r = this.#create(id, GOAL, goalDoc({ id, statement, bounds, aspiration: under, author: str(author), at }),
                           str(author));
    if (!r.ok) return r;
    return { ok: true, goal: id, state: "open", aspiration: under, author: str(author), at };
  }

  /** R8: record that a project's objective serves a goal, as the author's dated claim; the author has joined it. */
  /** @param {LinkArgs} [args] @returns {LinkAnswer} */
  linkObjective({ goal, project, author, viewer = null } = {}) {
    const byMachine = goalMachineRefusal(author);
    if (byMachine) return byMachine;
    const g = this.#pursuit(goal, GOAL, viewer ?? author);
    if (!g) return refuseNoSuchGoal("no goal answers to that id here. Nothing was written.", { goal: goal ?? null });
    if (g.head.currentState === "closed")
      return refusePursuitEnded("a closed goal takes no new objective. Nothing was written.", { goal });
    const p = this.#project(project, viewer ?? author);
    if (p.refused) return p.refused;
    const denied = this.membership.projectAuthority(p.doc.id, author, "joined", "linkObjective");
    if (denied) return denied;
    if ((Array.isArray(g.fm.objectives) ? g.fm.objectives : []).some((o) => isObj(o) && o.project === project))
      return { ok: true, goal: g.id, project: p.doc.id, already: true };
    const at = this.#when();
    let text = present(appendItem(textOf(g), "objectives", { project: p.doc.id, by: TOKEN.test(str(author)) ? str(author) : q(author), at: q(at) }),
                       "objectives");
    text = setField(text, "last_updated", q(at));
    text = logEntry(text, at, "Objective linked", str(author), word("intent.objective_serves_goal", { project: String(project) }));
    const r = this.#revise(g, text, str(author), viewer);
    if (!r.ok) return r;
    return { ok: true, goal: g.id, project: p.doc.id, by: str(author), at };
  }

  /** R8: close a goal with its reason; it stays readable with its objectives and reason. */
  /** @param {CloseGoalArgs} [args] @returns {CloseGoalAnswer} */
  closeGoal({ goal, reason, author, viewer = null } = {}) {
    const byMachine = goalMachineRefusal(author);
    if (byMachine) return byMachine;
    const g = this.#pursuit(goal, GOAL, viewer ?? author);
    if (!g) return refuseNoSuchGoal("no goal answers to that id here. Nothing was written.", { goal: goal ?? null });
    if (!str(reason)) return refuseNoReason("a goal is closed with the reason it closed. Nothing was written.");
    if (g.head.currentState === "closed")
      return refusePursuitEnded("this goal is already closed. Nothing was written.", { goal });
    const at = this.#when();
    let text = present(appendHistory(textOf(g), { at, from: "open", to: "closed", blurb: word("intent.blurb.closed_reason_document"),
                                                  author: str(author) }), "state_history");
    text = setField(setField(setField(text, "prior_state", "open"), "current_state", "closed"), "last_updated", q(at));
    text = setSection(text, word("intent.closed"), bodyText(reason));
    text = logEntry(text, at, "Closed", str(author), word("intent.open_closed"));
    const r = this.#revise(g, text, str(author), viewer);
    if (!r.ok) return r;
    return { ok: true, goal: g.id, state: "closed", reason: str(reason), author: str(author), at };
  }

  /** R8: a goal as the record holds it: its statement, bounds, aspiration, the objectives linked (each a project the
   *  viewer may see), its state and, once closed, its reason. No progress figure: its objectives carry theirs. */
  /** @param {ReadGoalArgs} [args] @returns {ReadGoalAnswer} */
  readGoal({ goal, viewer = null } = {}) {
    const g = this.#pursuit(goal, GOAL, viewer);
    if (!g) return refuseNoSuchGoal("no goal answers to that id here.", { goal: goal ?? null });
    return { ok: true, goal: this.#goalView(g, viewer) };
  }

  /** @param {HeldDoc} g @param {unknown} viewer @returns {GoalView} */
  #goalView(g, viewer) {
    const objectives = (Array.isArray(g.fm.objectives) ? g.fm.objectives : []).flatMap((o) => (isObj(o) ? [o] : []))
      .filter((o) => viewer == null || this.membership.inSight(o.project, viewer))
      .map((o) => ({ project: o.project, by: o.by ?? null, at: o.at ?? null }));
    /* R23 (N199): the aspiration pointer is shown only to a viewer who may see that aspiration; to any other it reads
       as a goal opened under none, the answer an absent one gets. */
    const asp = typeof g.fm.aspiration === "string" && g.fm.aspiration ? g.fm.aspiration : null;
    const aspiration = asp && (viewer == null || this.#pursuit(asp, ASPIRATION, viewer)) ? asp : null;
    return { id: g.id, statement: readSection(g.text, "Statement"), bounds: readSection(g.text, "Bounds"),
             aspiration, objectives, state: g.head.currentState,
             closed_reason: g.head.currentState === "closed" ? readSection(g.text, word("intent.closed")) : null,
             author: g.fm.author ?? null, at: g.fm.created ?? null };
  }

  /* ===================================================================== *
   * ASPIRATIONS (R9–R14, R26)
   * ===================================================================== */

  /** R9: declare an aspiration of the group, a project or a member. */
  /** @param {DeclareAspirationArgs} [args] @returns {DeclareAspirationAnswer} */
  declareAspiration({ scope, owner = null, statement, entities = [], progressions = [], author, viewer = null } = {}) {
    const byMachine = aspirationMachineRefusal(author);
    if (byMachine) return byMachine;
    const own = scope === "group" ? null : str(owner) || null;
    if (!isOneOf(ASPIRATION_SCOPES, scope) || (scope !== "group" && !own) || (scope === "group" && str(owner)))
      return refuseBadScope(ASPIRATION_SCOPE_NAMED, { scope: scope ?? null, scopes: ASPIRATION_SCOPES });
    if (typeof statement !== "string" || !str(statement)) return refusePursuitUnstated("an aspiration states what it holds to. Nothing was written.");
    const denied = this.#aspirationAuthority(scope, own, author, viewer ?? author);
    if (denied) return denied;
    const ents = (isList(entities) ? entities : []).map(str).filter(Boolean);
    const progs = (isList(progressions) ? progressions : []).map(str).filter(Boolean);
    const badEnt = ents.find((e) => !TOKEN.test(e) || !this.entities.has(e));
    if (badEnt) return noSuchEntity(badEnt);
    const badProg = progs.find((k) => { const d = TOKEN.test(k) && this.progressions.readProgression({ progressionKey: k });
                                        return !d || d.ok === false || !d.found; });
    if (badProg) return refuseNoSuchProgression("the aspiration names a flow the record has not declared. Nothing "
                                + "was written.", { progression: badProg });
    const at = this.#when();
    const id = pursuitId(mintedId(this.record.allocId("ASP", at.slice(0, 4))), ASPIRATION);
    const r = this.#create(id, ASPIRATION, aspirationDoc({ id, scope, owner: own, statement, entities: ents,
                                                         progressions: progs, author: str(author), at }), str(author),
                           { actorViewer: viewer ?? str(author) });
    if (!r.ok) return r;
    return { ok: true, aspiration: id, scope, owner: own, state: "held", author: str(author), at };
  }

  /** R10: a project records its departure from a held group aspiration, with a reason. */
  /** @param {DepartArgs} [args] @returns {DepartAnswer} */
  departFrom({ project, aspiration, reason, author, viewer = null } = {}) {
    const byMachine = aspirationMachineRefusal(author);
    if (byMachine) return byMachine;
    const p = this.#project(project, viewer ?? author);
    if (p.refused) return p.refused;
    const a = this.#pursuit(aspiration, ASPIRATION, viewer ?? author);
    if (!a) return refuseNoSuchAspiration("no aspiration answers to that id here. Nothing was written.",
                           { aspiration: aspiration ?? null });
    if (a.fm.scope !== "group")
      return refuseBadScope(localize("intent.index.project_departs_group_only", "a project departs only from an aspiration the whole team holds; a project's or a member's own is not held by other projects. Nothing was written."), { scope: a.fm.scope ?? null });
    if (a.head.currentState === "retired")
      return refusePursuitEnded(localize("intent.index.a_retired_aspiration_is_held", "a retired aspiration is held by no project, so there is nothing to depart from. Nothing was written."), { aspiration });
    if (!str(reason)) return refuseNoReason(localize("intent.index.a_departure_from_the_teams", "a departure from the team's aspiration records why. Nothing was written."));
    const denied = this.membership.projectAuthority(p.doc.id, author, "joined", "departFrom");
    if (denied) return denied;
    const at = this.#when();
    this.record.transact(() => this.sql.exec(
      `INSERT INTO intent_departures (project_id, aspiration_id, reason, author, at) VALUES (?,?,?,?,?)`,
      project, aspiration, str(reason).slice(0, 4000), str(author), at));
    return { ok: true, project: p.doc.id, aspiration: a.id, reason: str(reason), author: str(author), at, notable: true };
  }

  /** R11: a dead end, appended to the aspiration's pursuit record, dated and authored, never removed. */
  /** @param {DeadEndArgs} [args] @returns {DeadEndAnswer} */
  recordDeadEnd({ aspiration, note, author, viewer = null } = {}) {
    const byMachine = aspirationMachineRefusal(author);
    if (byMachine) return byMachine;
    const a = this.#pursuit(aspiration, ASPIRATION, viewer ?? author);
    if (!a) return refuseNoSuchAspiration("no aspiration answers to that id here. Nothing was written.",
                           { aspiration: aspiration ?? null });
    /* DEC-49 REGION is-dead-end-noted */
    if (!str(note))
      return refusal("NO_NOTE", "a dead end records what was tried and why it went nowhere. Nothing was written.");
    /* END DEC-49 REGION is-dead-end-noted */
    const denied = this.#aspirationAuthority(a.fm.scope, a.fm.owner ?? null, author, viewer ?? author);
    if (denied) return denied;
    const at = this.#when();
    let text = appendSection(textOf(a), "Dead Ends",
                             `### ${at} | ${str(author)}\n${bodyText(note)}`);
    text = setField(text, "last_updated", q(at));
    text = logEntry(text, at, word("intent.dead_end_recorded"), str(author), word("intent.dead_end_appended"));
    const r = this.#revise(a, text, str(author), viewer);
    if (!r.ok) return r;
    return { ok: true, aspiration: a.id, note: str(note), author: str(author), at };
  }

  /** R11: retire an aspiration with what pursuing it taught; it and its pursuit record stay readable. */
  /** @param {RetireArgs} [args] @returns {RetireAnswer} */
  retireAspiration({ aspiration, taught, author, viewer = null } = {}) {
    const byMachine = aspirationMachineRefusal(author);
    if (byMachine) return byMachine;
    const a = this.#pursuit(aspiration, ASPIRATION, viewer ?? author);
    if (!a) return refuseNoSuchAspiration("no aspiration answers to that id here. Nothing was written.",
                           { aspiration: aspiration ?? null });
    if (a.head.currentState === "retired")
      return refusePursuitEnded("this aspiration is already retired. Nothing was written.", { aspiration });
    if (!str(taught))
      return refuseNoLesson("retiring an aspiration records what pursuing it taught. Nothing was written.");
    const denied = this.#aspirationAuthority(a.fm.scope, a.fm.owner ?? null, author, viewer ?? author);
    if (denied) return denied;
    const at = this.#when();
    let text = present(appendHistory(textOf(a), { at, from: "held", to: "retired", blurb: word("intent.blurb.retired_taught_document"),
                                                  author: str(author) }), "state_history");
    text = setField(setField(setField(text, "prior_state", "held"), "current_state", "retired"), "last_updated", q(at));
    text = setSection(text, "Taught", bodyText(taught));
    text = logEntry(text, at, "Retired", str(author), word("intent.held_retired"));
    const r = this.#revise(a, text, str(author), viewer);
    if (!r.ok) return r;
    return { ok: true, aspiration: a.id, state: "retired", taught: str(taught), author: str(author), at };
  }

  /* R12, R13, R28 (N209, K338, N323): the first `max` aspirations the viewer may see, in id order, held or retired and
     of any scope, walked a page at a time and read one past so a cut says so; answers the held ones among them. An
     aspiration the viewer may not see (a project's, of a project hidden from the viewer) is skipped and never counted,
     so a cut says nothing of it (DEC-36, K391). The retired ones among them are answered beside (R37), each with what
     pursuing it taught and its dead ends. */
  /** @param {unknown} viewer @param {number} [max] */
  #heldAspirations(viewer, max = ASPIRATIONS_MAX) {
    /** @type {AspirationView[]} */
    const out = [];
    /** @type {RetiredAspirationView[]} */
    const gone = [];
    let after = "", read = 0, truncated = false;
    for (;;) {
      const page = this.record.listByType({ type: ASPIRATION, after, limit: 200 });
      for (const id of page.ids) {
        const a = this.#pursuit(id, ASPIRATION, viewer);
        if (!a) continue;
        if (read === max) { truncated = true; break; }
        read += 1;
        if (a.head.currentState === "held") out.push(this.#aspirationView(a));
        else if (a.head.currentState === "retired")
          gone.push({ ...this.#aspirationView(a), taught: readSection(a.text, "Taught"), dead_ends: deadEndsOf(a.text) });
      }
      if (truncated || page.ids.length < 200 || !page.cursor) break;
      after = page.cursor;
    }
    return { held: out, retired: gone, truncated };
  }

  /** @param {HeldDoc} a @returns {AspirationView} */
  #aspirationView(a) {
    /** @param {FrontValue | undefined} v @returns {string[]} */
    const list = (v) => (Array.isArray(v) ? v.map(String).filter((x) => x !== "") : []);
    return { id: a.id, scope: a.fm.scope ?? null, owner: a.fm.owner ?? null, statement: readSection(a.text, "Statement"),
             entities: list(a.fm.entities), progressions: list(a.fm.progressions), state: a.head.currentState,
             author: a.fm.author ?? null, at: a.fm.created ?? null };
  }

  /* R10: the departure in force for each (project, aspiration): the latest recorded, at most DEPARTURES_MAX of them
     (N181), read one past so a cut says so. */
  /** @param {unknown} project @returns {{ latest: Map<string, Departure>, truncated: boolean }} */
  #departures(project) {
    const rows = /** @type {DepartureRow[]} this module's own table (R2) */ (this.#rows(`SELECT d.aspiration_id, d.reason, d.author, d.at FROM intent_departures d
                              WHERE d.project_id=? AND d.seq = (SELECT MAX(x.seq) FROM intent_departures x
                                                                  WHERE x.project_id=d.project_id
                                                                    AND x.aspiration_id=d.aspiration_id)
                              ORDER BY d.seq LIMIT ?`, project, DEPARTURES_MAX + 1));
    const latest = new Map(/** @type {[string, Departure][]} */ ([]));
    for (const r of rows.slice(0, DEPARTURES_MAX))
      latest.set(r.aspiration_id, { aspiration: r.aspiration_id, reason: r.reason, author: r.author, at: r.at, notable: true });
    return { latest, truncated: rows.length > DEPARTURES_MAX };
  }

  /** R12: the aspirations in force for a project, a member, or (neither named) the group, each with its scope. The
   *  group's less any departure, each departure listed with its reason; no precedence is stated or implied. Those in
   *  force are taken among the first ASPIRATIONS_MAX aspirations the viewer may see, held or retired (N323). R37: with
   *  `retired: true` it lists instead the project's retired aspirations and the named member's own, in id order, each
   *  with `taught` and its `dead_ends`, over the same bounded read; the default read is unchanged. */
  /** @param {AspirationsArgs} [args] @returns {AspirationsAnswer} */
  aspirationsFor({ project = null, member = null, viewer = null, retired = false } = {}) {
    if (project != null && project !== "") {
      const p = this.#project(project, viewer);
      if (p.refused) return p.refused;
    }
    /* any other project named was refused above: one named is a held project's id */
    const named = typeof project === "string" && project ? project : null;
    const { held, retired: gone, truncated } = this.#heldAspirations(viewer);
    if (retired === true)
      return { ok: true, project: named, member: member || null, retired: true,
               aspirations: gone.filter((a) => (project && a.scope === "project" && a.owner === project)
                                              || (member && a.scope === "member" && a.owner === str(member))),
               limit: ASPIRATIONS_MAX, truncated };
    const dep = project ? this.#departures(project) : { latest: new Map(/** @type {[string, Departure][]} */ ([])), truncated: false };
    const departed = dep.latest;
    const group = held.filter((a) => a.scope === "group" && !departed.has(a.id));
    const own = project ? held.filter((a) => a.scope === "project" && a.owner === project) : [];
    const mine = member ? held.filter((a) => a.scope === "member" && a.owner === str(member)) : [];
    const departures = [...departed.values()].filter((d) => held.some((a) => a.id === d.aspiration));
    return { ok: true, project: named, member: member || null, aspirations: [...group, ...own, ...mine],
             limit: ASPIRATIONS_MAX, truncated, departures, departures_limit: DEPARTURES_MAX,
             departures_truncated: dep.truncated, precedence: null,
             says: word("intent.says.held_side_side") };
  }

  /** R13: each pair of held aspirations naming a common entity or progression, with what they share. The held ones
   *  among R12's read (the first ASPIRATIONS_MAX the viewer may see, in id order, held or retired; N323) are paired, and
   *  at most CONTACTS_MAX pairs are listed, in the order of their first and then second aspiration's id; `truncated`
   *  says either was cut (N209, K338). */
  /** @param {ViewerArgs} [args] @returns {ContactsAnswer} */
  contacts({ viewer = null } = {}) {
    const { held, truncated: cut } = this.#heldAspirations(viewer);
    /** @type {Contact[]} */
    const pairs = [];
    let truncated = cut;
    outer: for (let i = 0; i < held.length; i++)
      for (let j = i + 1; j < held.length; j++) {
        const a = entryAt(held, i), b = entryAt(held, j);
        const entities = a.entities.filter((e) => b.entities.includes(e));
        const progressions = a.progressions.filter((k) => b.progressions.includes(k));
        if (!entities.length && !progressions.length) continue;
        if (pairs.length === CONTACTS_MAX) { truncated = true; break outer; }
        pairs.push({ a: a.id, b: b.id, shared: { entities, progressions },
                     says: word("intent.says.name_listed_record") });
      }
    return { ok: true, contacts: pairs, limit: CONTACTS_MAX, truncated };
  }

  /** R14: an aspiration's pursuit record: the goals opened under it and their objectives, the proposals triaged under
   *  them with each act and reason, the capture requests named in them with their outcome, and the dead ends. */
  /** @param {PursuitArgs} [args] @returns {PursuitAnswer} */
  pursuitOf({ aspiration, viewer = null } = {}) {
    const a = this.#pursuit(aspiration, ASPIRATION, viewer);
    if (!a) return refuseNoSuchAspiration("no aspiration answers to that id here.", { aspiration: aspiration ?? null });
    /* N323 (K408): the first GOALS_READ_MAX goals held, in id order, whatever aspiration each names, walked a page at a
       time and read one past so a cut says so (a goal is readable by every member, R23, so the cut hides nothing); of
       those naming this aspiration, at most GOALS_MAX are answered, read one past (N181). */
    /** @type {GoalView[]} */
    const goals = [];
    let after = "", read = 0, goalsSeen = 0, goals_read_truncated = false;
    for (;;) {
      const page = this.record.listByType({ type: GOAL, after, limit: 200 });
      for (const id of page.ids) {
        if (read === GOALS_READ_MAX) { goals_read_truncated = true; break; }
        read += 1;
        const g = this.#pursuit(id, GOAL, viewer);
        if (g && g.fm.aspiration === aspiration) { goalsSeen += 1; if (goals.length < GOALS_MAX) goals.push(this.#goalView(g, viewer)); }
        if (goalsSeen > GOALS_MAX) break;
      }
      if (goals_read_truncated || goalsSeen > GOALS_MAX || page.ids.length < 200 || !page.cursor) break;
      after = page.cursor;
    }
    const goals_truncated = goalsSeen > GOALS_MAX;
    /* N181: the triage acts under those goals' projects, oldest first, at most TRIAGED_MAX, read one past. */
    const projects = [...new Set(goals.flatMap((g) => g.objectives.map((o) => o.project)))];
    const acts = projects.length
      ? /** @type {TriageRow[]} this module's own table (R2) */ (this.#rows(`SELECT proposal_key, source, kind, act, project_id, inquiry_id, reason, grade, basis_json, author, at
                      FROM intent_triage WHERE project_id IN (SELECT value FROM json_each(?)) ORDER BY seq LIMIT ?`,
                   JSON.stringify(projects), TRIAGED_MAX + 1))
      : [];
    const triaged_truncated = acts.length > TRIAGED_MAX;
    const triaged = acts.slice(0, TRIAGED_MAX)
      .map((r) => ({ proposal: r.proposal_key, source: r.source, kind: r.kind, act: r.act, project: r.project_id,
                     inquiry: r.inquiry_id, reason: r.reason, grade: r.grade, basis: safeJson(r.basis_json),
                     author: r.author, at: r.at }));
    /* N305: at most REQUESTS_MAX named requests, in the order the basis names them, read one past so a cut says so. */
    /** @type {string[]} */
    const named = [];
    for (const t of triaged) {
      for (const id of captureRequestsNamed(t.basis)) if (!named.includes(id)) named.push(id);
      if (named.length > REQUESTS_MAX) break;
    }
    const requests_truncated = named.length > REQUESTS_MAX;
    named.splice(REQUESTS_MAX);
    /* capture-requests' one read by key (its R43; N291), under the viewer's sight: a request it answers null for is not
       held, or is one the viewer may not see, and reads so; never a guessed outcome. */
    const byId = named.length ? this.#lazy(this.captureRequests) : null;
    const capture_requests = named.map((id) => {
      /** @type {RequestRead | null} */
      let r = null;
      try { r = present(byId, "captureRequests").requestById({ request: id, viewer }); } catch { r = null; }
      if (!r) return { request: id, outcome: null, why: word("intent.why.request_held_see") };
      return { request: id, outcome: { state: r.state, code: r.code ?? null, capture_sha: r.capture_sha ?? null,
                                       captured_at: r.captured_at ?? null } };
    });
    return { ok: true, aspiration: this.#aspirationView(a), goals, goals_limit: GOALS_MAX, goals_truncated,
             goals_read_limit: GOALS_READ_MAX, goals_read_truncated, triaged,
             triaged_limit: TRIAGED_MAX, triaged_truncated, capture_requests, requests_limit: REQUESTS_MAX,
             requests_truncated,
             dead_ends: deadEndsOf(a.text), taught: a.head.currentState === "retired" ? readSection(a.text, "Taught") : null };
  }

  /* ===================================================================== *
   * THE DISCOVERY LOOP (R15–R17)
   * ===================================================================== */

  /** R15: a later module registers a proposal source once, at start (K31's pattern). `reader({project, viewer})`
   *  answers its proposals, `{key, kind, grade, basis, instances, surfaced_by}`. */
  /** @param {unknown} kind @param {ProposalReader | NotAFunction} reader @returns {SourceRegistered} */
  registerSource(kind, reader) {
    if (typeof kind !== "string" || !TOKEN.test(kind) || typeof reader !== "function" || kind === "progressions" || kind === "intent")
      /* DEC-49 REGION is-source-shaped */
      return refusal("SOURCE_MALFORMED", "a source names its kind (a key, not 'progressions' or 'intent', which are read "
                     + "directly) and gives a reader function.", { kind: typeof kind === "string" ? kind : null });
      /* END DEC-49 REGION is-source-shaped */
    /* DEC-49 REGION is-source-once */
    if (this.#sources.has(kind))
      return refusal("SOURCE_DECLARED", `the source '${kind}' is already registered.`, { kind });
    /* END DEC-49 REGION is-source-once */
    this.#sources.set(kind, reader);
    return { ok: true, kind };
  }

  /* Every proposal from every source, open or not, keyed `<source>::<its key>`; with no project named, the gaps of the
     first PROJECTS_MAX projects the viewer may see, in id order (N305), `projects_truncated` saying they were cut. */
  /** @param {string | null} project @param {unknown} viewer */
  #allProposals(project, viewer) {
    /** @type {Proposal[]} */
    const out = [];
    const feed = this.progressions.proposalsFeed(null);
    for (const g of (feed && feed.proposals) || [])
      out.push({ key: `progressions::${g.key}`, source: "progressions", source_key: g.key, kind: "missing_predecessor",
                 grade: g.grade ?? null, grade_determined: g.grade_determined === true,
                 basis: { progression_key: g.progression_key, stage_key: g.stage_key, required: g.required,
                          definition_version: g.definition_version, overdue: g.overdue === true,
                          /* progressions R16 (K1444 (ii)): an overdue it cannot settle is counted apart, never as not
                             overdue */
                          overdue_count: Number.isInteger(g.overdue_count) ? g.overdue_count : 0,
                          overdue_undetermined_count: Number.isInteger(g.overdue_undetermined_count)
                            ? g.overdue_undetermined_count : 0 },
                 instances: g.instances || [], surfaced_by: g.surfaced_by || "machine" });
    for (const [kind, reader] of this.#sources) {
      /** @type {SourceOffer[]} */
      let got = [];
      try { got = reader({ project, viewer }) || []; } catch { got = []; }
      for (const p of Array.isArray(got) ? got : [])
        if (isObj(p) && typeof p.key === "string" && p.key)
          out.push({ key: `${kind}::${p.key}`, source: kind, source_key: p.key, kind: p.kind ?? kind, grade: p.grade ?? null,
                     basis: p.basis ?? null, instances: Array.isArray(p.instances) ? p.instances : [],
                     surfaced_by: p.surfaced_by ?? "machine" });
    }
    const projects = project ? { ids: [project], truncated: false } : this.#projectsInOrder(viewer, PROJECTS_MAX);
    for (const pid of projects.ids) {
      const g = this.gaps({ project: pid, viewer });
      if (g.ok) for (const gap of g.gaps) out.push({ ...gap, source_key: gap.key.slice("intent::".length) });
    }
    return { list: out, projects_truncated: projects.truncated };
  }

  /* N305 (K391): the first `max` projects the viewer may see (every project for a null viewer), in id order, walked a
     page at a time and read one past, so `truncated` says a cut was made. A project the viewer may not see is not
     counted, so a cut says nothing of it (R23, DEC-36). */
  /** @param {unknown} viewer @param {number} max @returns {{ ids: string[], truncated: boolean }} */
  #projectsInOrder(viewer, max) {
    /** @type {string[]} */
    const ids = [];
    let after = "", truncated = false;
    for (;;) {
      const page = this.record.listByType({ type: "project", after, limit: 200 });
      for (const id of page.ids) {
        if (viewer != null && !this.membership.inSight(id, viewer)) continue;
        if (ids.length === max) { truncated = true; break; }
        ids.push(id);
      }
      if (truncated || page.ids.length < 200 || !page.cursor) break;
      after = page.cursor;
    }
    return { ids, truncated };
  }

  /* R16: whether a proposal key has a triage act recorded (any act takes it off the open list); one row, read through
     the key's index (N181 (4)). */
  /** @param {unknown} key @returns {boolean} */
  #isDecided(key) {
    return !!this.#one(`SELECT 1 AS x FROM intent_triage WHERE proposal_key=? LIMIT 1`, typeof key === "string" ? key : "");
  }

  /* R15: which of these keys have a triage act recorded, read through the key's index, as many rows as keys. */
  /** @param {string[]} keys @returns {Set<string>} */
  #decidedAmong(keys) {
    if (!keys.length) return new Set();
    return new Set(/** @type {{ proposal_key: string }[]} this module's own table (R2) */ (this.#rows(`SELECT DISTINCT proposal_key FROM intent_triage
                                WHERE proposal_key IN (SELECT value FROM json_each(?)) LIMIT ?`,
                              JSON.stringify(keys), keys.length)).map((r) => r.proposal_key));
  }

  /* R16, R23 (N199): the project a triage act concerns: the one named with it, else the project a gap's key names
     (`intent::<project>::…`), so a gap set aside without naming its project is still that project's material. */
  /** @param {{ project?: string | null, key?: string }} r @returns {string | null | undefined} */
  #projectOfAct(r) {
    if (r.project) return r.project;
    const m = /^intent::([^:]+)::/.exec(r.key || "");
    return m ? m[1] : null;
  }

  /* R16: the proposals set aside (deferred or dismissed), newest first, at most SET_ASIDE_MAX, read one past so a cut
     says so (N181); an act concerning a project the viewer may not see is not listed to them (R23, N199). */
  /** @param {unknown} viewer */
  #setAside(viewer) {
    const rows = /** @type {SetAsideRow[]} this module's own table (R2) */ (this.#rows(`SELECT proposal_key, act, project_id, inquiry_id, reason, author, at FROM intent_triage
                              WHERE act IN ('defer', 'dismiss') ORDER BY seq DESC LIMIT ?`, SET_ASIDE_MAX + 1));
    const truncated = rows.length > SET_ASIDE_MAX;
    const list = rows.slice(0, SET_ASIDE_MAX)
      .map((r) => ({ key: r.proposal_key, act: r.act, project: r.project_id, inquiry: r.inquiry_id, reason: r.reason,
                     author: r.author, at: r.at }))
      .filter((d) => { const pid = this.#projectOfAct(d);
                       return !pid || viewer == null || !this.#project(pid, viewer).refused; });
    return { list, truncated };
  }

  /** R15, R16: every open proposal from every source, each with its grade and basis; beside them, every proposal set
   *  aside (deferred or dismissed) with its reason, so a decision ages a proposal without hiding it. */
  /** @param {ProposalsArgs} [args] @returns {ProposalsAnswer} */
  proposals({ project = null, viewer = null } = {}) {
    if (project != null && project !== "") {
      const p = this.#project(project, viewer);
      if (p.refused) return p.refused;
    }
    /* any other project named was refused above: one named is a held project's id */
    const named = typeof project === "string" && project ? project : null;
    const all = this.#allProposals(named, viewer);
    const decided = this.#decidedAmong(all.list.map((p) => p.key));
    const open = all.list.filter((p) => !decided.has(p.key));
    const aside = this.#setAside(viewer);
    return { ok: true, project: named, proposals: open, count: open.length, set_aside: aside.list,
             set_aside_limit: SET_ASIDE_MAX, set_aside_truncated: aside.truncated, projects_limit: PROJECTS_MAX,
             projects_truncated: all.projects_truncated };
  }

  /** R16: a member's act on a proposal: adopt it into a project's objective, open a question from it (a machine may
   *  do only this), or defer or dismiss it with a reason. */
  /** @param {TriageArgs} [args] @returns {TriageAnswer} */
  triage({ proposal, act, project = null, reason = null, author = null, viewer = null, run = null,
           assistantPrincipal = null, personWarningSeen = false } = {}) {
    /* DEC-49 REGION is-triage-act */
    if (!isOneOf(TRIAGE_ACTS, act))
      return refusal("TRIAGE_ACT_UNKNOWN", `a proposal is triaged by one of ${TRIAGE_ACTS.join(", ")}. Nothing was written.`,
                     { acts: TRIAGE_ACTS });
    /* END DEC-49 REGION is-triage-act */
    const isMachine = machine(author);
    /* DEC-49 REGION is-triage-member */
    if (isMachine && act !== "question")
      return refusal("MACHINE_CANNOT_TRIAGE", "an assistant may open a question from a proposal and take no other act on "
                     + "it. Nothing was written.");
    /* END DEC-49 REGION is-triage-member */
    /** @type {HeldDoc | null} */
    let proj = null;
    if (project != null && project !== "") {
      const p = this.#project(project, viewer ?? (isMachine ? null : author));
      if (p.refused) return p.refused;
      proj = p.doc;
    }
    const found = this.#isDecided(proposal) ? null
      : this.#allProposals(proj ? proj.id : null, viewer).list.find((p) => p.key === proposal);
    /* DEC-49 REGION is-proposal-open */
    if (!found)
      return refusal("NO_SUCH_PROPOSAL", "no open proposal answers to that key; a decided one stays readable with its "
                     + "reason. Nothing was written.", { proposal: typeof proposal === "string" ? proposal : null });
    /* END DEC-49 REGION is-proposal-open */
    const why = str(reason);
    if ((act === "defer" || act === "dismiss") && !why)
      return refuseNoReason("a proposal is deferred or dismissed with a reason in your own words. Nothing was written.");
    if (act === "adopt" && !proj)
      return noSuchProject(null);
    if (proj && !isMachine) {
      const denied = this.membership.projectAuthority(proj.id, author, "joined", `triage:${act}`);
      if (denied) return denied;
    }
    const at = this.#when();
    /** @type {string | null} */
    let inquiry = null;
    /** @type {TriageExtra} */
    let extra = {};
    /** @type {PersonWarning | null} */
    let warning = null;
    if (act === "adopt") {
      /* R32 (D13): adopting a proposal into the objective carries inquiry R59's warning when the proposal names a person
         in no public role (its question's words, its basis's entity, its instances' entities); never refused. */
      warning = this.#warningFor(questionOf(found), [memberOf(found.basis, "entity"), ...(Array.isArray(found.instances) ? found.instances : [])
        .map((x) => (isObj(x) ? x.entity_id : null))].filter((x) => typeof x === "string"), str(author));
      const target = present(proj, "project");   /* an adoption names its project: one named none was refused above */
      let text = appendItem(textOf(target), "objective_adoptions",
                            { proposal: q(found.key), source: found.source, by: TOKEN.test(str(author)) ? str(author) : q(author),
                              at: q(at) });
      /* DEC-49 REGION is-adoptions-spliceable */
      if (text === null) return refusal("ADOPTIONS_UNSPLICEABLE", "the project's objective_adoptions block is not in a "
                                         + "shape this grammar can extend. Nothing was written.");
      /* END DEC-49 REGION is-adoptions-spliceable */
      text = setField(text, "last_updated", q(at));
      text = logEntry(text, at, "Proposal adopted", str(author), word("intent.proposal_adopted_objective", { key: String(found.key) }));
      const r = this.#revise(target, text, str(author), viewer);
      if (!r.ok) return r;
    } else if (act === "question") {
      const opened = this.#openQuestion(found, author, viewer, run, assistantPrincipal, at);
      if (!opened.ok) return opened;
      inquiry = opened.bundleId;
      extra = { inquiry, surfaced_by: isMachine ? "agent" : "human" };
    } else if (found.source === "progressions") {
      /* A progression proposal is decided through progressions (its R20–R22), which ages its finding there too. */
      /** @type {unknown} the proposal's basis, read for its definition version */
      const basis = found.basis;
      const d = this.progressions.disposeProposal({ key: found.source_key, to: act === "defer" ? "deferred" : "dismissed",
                                                    reason: why, definitionVersion: isObj(basis) ? basis.definition_version : undefined,
                                                    decidedBy: str(author) });
      if (!d || d.ok !== true) return d;
      extra = { progressions: { key: "key" in d ? d.key : undefined, state: "state" in d ? d.state : undefined,
                                definition_version: "definition_version" in d ? d.definition_version : undefined } };
    }
    const recorded = this.record.transact(() => {
      this.sql.exec(
        `INSERT INTO intent_triage (proposal_key, source, kind, act, project_id, inquiry_id, reason, grade, basis_json, author, at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        found.key, found.source, found.kind ?? null, act, proj ? proj.id : this.#projectOfAct({ key: found.key }), inquiry,
        why || null, found.grade ?? null,
        JSON.stringify(found.basis ?? null), str(author) || PLANE_ACTOR, at);
      return warning ? this.#recordWarning(present(proj, "project").id, "adopt", found.key, warning, str(author), personWarningSeen) : null;
    });
    return { ok: true, proposal: found.key, act, project: proj ? proj.id : null, reason: why || null,
             author: str(author) || null, at, ...extra, ...(recorded ? { warning: recorded } : {}) };
  }

  /* R16's `question`: a new inquiry at `surfaced`, through promotion (so inquiry's check and ai-runs' surfacing step,
     its R25, run inside it), the proposal as its basis. */
  /** @param {Proposal} found @param {unknown} author @param {unknown} viewer @param {unknown} run @param {unknown} assistantPrincipal @param {string} at @returns {PromoteAnswer} */
  #openQuestion(found, author, viewer, run, assistantPrincipal, at) {
    const id = `${mintedId(this.record.allocId("INQ", at.slice(0, 4)))}-question`;
    const question = questionOf(found);
    const who = str(author) || PLANE_ACTOR;
    const text = ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: ${q(question.slice(0, 120))}`,
      "current_state: surfaced", "prior_state: null", `created: ${q(at)}`, `last_updated: ${q(at)}`,
      "produced_by:", `  mode: ${machine(author) ? "agent" : "human"}`, "  capability_tier: session", "references: []",
      "state_history: []", "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null",
      "visuals: []", `surfaced_by: ${machine(author) ? "agent" : "human"}`, 'disposition_reason: ""',
      `surfaced_from: ${q(found.key)}`, "---", "", "## Question", "", question, "", word("conformance.rests"), "",
      word("intent.surfaced_proposal", { key: String(found.key), source: String(found.source), kind: String(found.kind ?? "finding"), basis: String(JSON.stringify(found.basis ?? null)) }),
      "", "## Conclusion", "", word("conformance.falsify"), "", "## Session Log", "",
      `### Session ${at} | Surfaced | ${who}`, word("intent.changes_opened_proposal", { key: String(found.key) }), "", "## Review Notes", ""].join("\n");
    /** @type {Fields} the package, its members in the order written */
    const pkg = { bundleId: id, base: null, snapKey: `${at.replace(/[-:]/g, "")}_${rand(4)}`, author: who,
      files: [{ path: "bundle.md", text }],
      meta: { object_type: "inquiry", current_state: "surfaced", created: at, last_updated: at } };
    if (run) pkg.run = run;
    if (str(assistantPrincipal)) pkg.assistantPrincipal = str(assistantPrincipal);
    pkg.actorViewer = viewer ?? null;
    return this.promotion.promote(pkg);
  }

  /** R17 (called by `scheduler`): a question an assistant surfaced that no member has acted on within the instance's
   *  ageing interval moves to `deferred`, with its reason, through inquiry's dispose act under the plane's actor.
   *  Nothing is deleted. It judges the questions R27's bounded read takes, answering `limit` and `truncated` (N323). */
  /** @param {unknown} [now] milliseconds or ISO text; none given is the module's clock @returns {Promise<AgeingAnswer>} */
  async ageSurfaced(now) {
    const nowMs = this.#instantMs(now);
    const days = this.ageingDays();
    const reason = word("intent.surfaced_assistant_member", { days: String(days) });
    /** @type {string[]} */
    const aged = [];
    /** @type {{ id: string, reason: unknown }[]} */
    const refused = [];
    const read = this.#ageable();
    const due = read.list.filter((x) => x.at <= nowMs).map((x) => x.id);
    const inquiry = this.#lazy(this.inquiryRef), retrieval = this.#lazy(this.retrievalRef);
    for (const id of due) {
      /* One question per selection, so one refused question never holds back another (inquiry R22 moves a set whole). */
      const sel = await present(retrieval, "retrieval").selectionCreate({ ids: [id], kind: "enumerated", owner: PLANE_ACTOR, viewer: PLANE_VIEWER });
      if (!sel || !("handle" in sel) || !sel.handle) {
        refused.push({ id, reason: sel && "reason" in sel && sel.reason ? sel.reason : "NO_SELECTION" });
        continue;
      }
      const r = present(inquiry, "inquiry").dispose({ handle: sel.handle, to: "deferred", reason, viewer: PLANE_VIEWER, owner: PLANE_ACTOR,
                                  author: PLANE_ACTOR });
      if (r && r.ok) aged.push(id); else refused.push({ id, reason: r ? r.reason : "DISPOSE_FAILED" });
    }
    return { ok: true, aged, refused, interval_days: days, reason, limit: AGEING_READ_MAX, truncated: read.truncated };
  }

  /* R17, R27: an instant given as milliseconds or ISO text; none given is the module's clock. */
  /** @param {unknown} now @returns {number} */
  #instantMs(now) {
    return now == null || now === "" ? Date.parse(this.now()) : Number.isFinite(Number(now)) ? Number(now) : Date.parse(String(now));
  }

  /* R27 (N323, K408): the first AGEING_READ_MAX questions at `surfaced`, those whose last entry is oldest first (then
     by id), read one past so `truncated` says more follow; among them alone, each ageable one (R17 would move it:
     surfaced by a machine, no member's entry) with its ageing instant, its last entry's time plus the ageing interval,
     in milliseconds. One statement over record-core's `bundles` and `manifest` (its R37 read contract; the manifest's
     rowid ranks a bundle's entries, R16), so the walk itself is bounded; a question past the read is reached once
     earlier ones leave `surfaced` or take a newer entry. */
  /** @returns {{ list: { id: string, at: number }[], truncated: boolean }} */
  #ageable() {
    const span = this.ageingDays() * 86400000;
    const rows = this.#rows(`SELECT id, last FROM (
                               SELECT b.bundle_id AS id, (SELECT m.created FROM manifest m WHERE m.bundle_id = b.bundle_id
                                                           ORDER BY m.rowid DESC LIMIT 1) AS last
                                 FROM bundles b WHERE b.object_type = 'inquiry' AND b.current_state = 'surfaced')
                             ORDER BY julianday(last), last, id LIMIT ?`, AGEING_READ_MAX + 1);
    const truncated = rows.length > AGEING_READ_MAX;
    /** @type {{ id: string, at: number }[]} */
    const out = [];
    for (const { id, last } of rows.slice(0, AGEING_READ_MAX)) {
      const d = this.#doc(id);
      if (!d || d.head.currentState !== "surfaced" || d.fm.surfaced_by !== "agent") continue;
      if (!this.#machineOnly(id)) continue;
      const since = Date.parse(String(last ?? d.fm.created));
      if (Number.isFinite(since)) out.push({ id: d.id, at: since + span });
    }
    return { list: out, truncated };
  }

  /* R17, R27: whether a question has entries and every one of them is a machine's (no member acted on it). Its distinct
     authors are read a page at a time in author order, each statement bounded, stopping at the first member's. */
  /** @param {SqlValue | undefined} id @returns {boolean} */
  #machineOnly(id) {
    /** @type {SqlValue | undefined | null} */
    let after = null;
    let any = false;
    for (;;) {
      /** @type {(SqlValue | undefined)[]} */
      const page = this.#rows(`SELECT DISTINCT author FROM manifest WHERE bundle_id = ? AND (? IS NULL OR author > ?)
                               ORDER BY author LIMIT ?`, id, after, after, AUTHORS_PAGE).map((r) => r.author);
      if (page.some((who) => !machine(who))) return false;
      any = any || page.length > 0;
      if (page.length < AUTHORS_PAGE) return any;
      after = page[page.length - 1];
    }
  }

  /** R27 (for `scheduler`, beside R17 as its tick): the earliest ageing instant of any ageable question among the
   *  bounded read (N323), past or not, in milliseconds; null when there is none. A question R17 tried and could not move is still ageable, so it stays
   *  due and is tried again at a later firing. Writes nothing; never throws. */
  /** @param {unknown} [now] unread: the earliest instant is answered past or not @returns {number | null} */
  ageDue(now) {
    try {
      /** @type {number | null} */
      let best = null;
      for (const x of this.#ageable().list) if (best === null || x.at < best) best = x.at;
      return best;
    } catch { return null; }
  }

  /** R27: the earliest ageing instant later than `now` (milliseconds or ISO; none given is the module's clock), in
   *  milliseconds; null when there is none. One already due is never woken for. Writes nothing; never throws. */
  /** @param {unknown} [now] @returns {number | null} */
  ageWake(now) {
    try {
      const nowMs = this.#instantMs(now);
      if (!Number.isFinite(nowMs)) return null;
      /** @type {number | null} */
      let best = null;
      for (const x of this.#ageable().list) if (x.at > nowMs && (best === null || x.at < best)) best = x.at;
      return best;
    } catch { return null; }
  }

  /** R17: the instance's ageing interval in days, a record-core setting (default 30). */
  /** @returns {number} */
  ageingDays() {
    const v = Number(this.record.getSetting(AGEING_SETTING));
    return Number.isInteger(v) && v > 0 ? v : AGEING_DEFAULT_DAYS;
  }

  /* ===================================================================== *
   * WORKING AN OBJECTIVE (R18)
   * ===================================================================== */

  /** R18: a member sets an assistant to work a project's objective: a run through `ai-runs` with the project as its
   *  context, the objective and its current gaps as its instructions, its looks named under authority kind
   *  `objective`. `run` carries what `ai-runs.open` takes (its id, principals, skill version, bounds, …). The member's
   *  reason (DEC-88 (4)) is recorded on the run's opening as its `label`, which ai-runs stores at the open, never
   *  changes, and answers with the run's budget and context (its R10, R19), and is carried in the instructions. */
  /** @param {WorkObjectiveArgs} [args] @returns {Promise<WorkAnswer>} */
  async workObjective({ project, reason, author, viewer = null, run = {} } = {}) {
    /* DEC-49 REGION is-objective-member */
    if (machine(author))
      return refusal("MACHINE_CANNOT_CHOOSE_THE_QUESTION", localize("intent.index.setting_an_assistant_to_work", "setting an assistant to work an objective is a member's act (DEC-24 rule 2). No run was opened."));
    /* END DEC-49 REGION is-objective-member */
    /* R18 (DEC-88 (4)): why the run is opened, in the member's words, asked before the project is read; no run opened. */
    const why = reasonOf(reason);
    if (!why) return refuseNoReason("setting an assistant to work an objective records why, in your own words. No run "
                                    + "was opened.");
    const p = this.#project(project, viewer ?? author);
    if (p.refused) return p.refused;
    const g = this.gaps({ project, viewer: viewer ?? author });
    /** @type {WorkInstructions} */
    const instructions = { objective: p.doc.fm.objective ?? null, condition: (g.ok === true ? g.condition : undefined) ?? null,
                           gaps: (g.ok === true ? g.gaps : undefined) || [], authority: { kind: "objective", ref: p.doc.id }, reason: why };
    const opened = await present(this.#lazy(this.aiRunsRef), "aiRuns").open({ ...(isObj(run) ? run : {}), contextType: "project",
      contextId: p.doc.id, label: why, state: { instructions }, actor: this.#memberOf(author), viewer: viewer ?? author });
    /* a spread of what is not a map adds nothing, as before; ai-runs states its answer a map */
    const answer = { ...opened, project: p.doc.id, reason: why, instructions };
    return answer;
  }
}

/* DEC-49: a code several acts answer is minted at one site, its own function here, which builds the refusal whole
   from its row (D-484's shape); each act relays it with its own detail. `NO_SUCH_PROJECT` and `NO_SUCH_ENTITY` are not
   among them: each is one condition across modules, answered through membership's `noSuchProject` (its R78; N208,
   K275) and entities' `noSuchEntity` (its R36; N285). */
/** @param {string} detail @param {RefusalExtra} [extra] @returns {IntentRefusal} */
function refuseNoSuchGoal(detail, extra) {
  /* DEC-49 REGION is-goal-held */
  const row = INTENT_CHECKS.NO_SUCH_GOAL;
  return { ok: false, reason: "NO_SUCH_GOAL", code: "NO_SUCH_GOAL", check: row.check,
           translation: row.translation, detail, ...(extra || {}) };
  /* END DEC-49 REGION is-goal-held */
}

/** @param {string} detail @param {RefusalExtra} [extra] @returns {IntentRefusal} */
function refuseNoSuchAspiration(detail, extra) {
  /* DEC-49 REGION is-aspiration-held */
  const row = INTENT_CHECKS.NO_SUCH_ASPIRATION;
  return { ok: false, reason: "NO_SUCH_ASPIRATION", code: "NO_SUCH_ASPIRATION", check: row.check,
           translation: row.translation, detail, ...(extra || {}) };
  /* END DEC-49 REGION is-aspiration-held */
}

/** @param {string} detail @param {RefusalExtra} [extra] @returns {IntentRefusal} */
function refuseNoSuchProgression(detail, extra) {
  /* DEC-49 REGION is-named-progression */
  const row = INTENT_CHECKS.INTENT_NO_SUCH_PROGRESSION;
  return { ok: false, reason: "INTENT_NO_SUCH_PROGRESSION", code: "INTENT_NO_SUCH_PROGRESSION", check: row.check,
           translation: row.translation, detail, ...(extra || {}) };
  /* END DEC-49 REGION is-named-progression */
}

/** @param {string} detail @param {RefusalExtra} [extra] @returns {IntentRefusal} */
function refuseNoReason(detail, extra) {
  /* DEC-49 REGION is-reason-stated */
  const row = INTENT_CHECKS.INTENT_NO_REASON;
  return { ok: false, reason: "INTENT_NO_REASON", code: "INTENT_NO_REASON", check: row.check,
           translation: row.translation, detail, ...(extra || {}) };
  /* END DEC-49 REGION is-reason-stated */
}

/** @param {string} detail @param {RefusalExtra} [extra] @returns {IntentRefusal} */
function refusePursuitUnstated(detail, extra) {
  /* DEC-49 REGION is-pursuit-stated */
  const row = INTENT_CHECKS.PURSUIT_UNSTATED;
  return { ok: false, reason: "PURSUIT_UNSTATED", code: "PURSUIT_UNSTATED", check: row.check,
           translation: row.translation, detail, ...(extra || {}) };
  /* END DEC-49 REGION is-pursuit-stated */
}

/** @param {string} detail @param {RefusalExtra} [extra] @returns {IntentRefusal} */
function refuseNoLesson(detail, extra) {
  /* DEC-49 REGION is-retirement-taught */
  const row = INTENT_CHECKS.NO_LESSON;
  return { ok: false, reason: "NO_LESSON", code: "NO_LESSON", check: row.check,
           translation: row.translation, detail, ...(extra || {}) };
  /* END DEC-49 REGION is-retirement-taught */
}

/** @param {string} detail @param {RefusalExtra} [extra] @returns {IntentRefusal} */
function refuseBadScope(detail, extra) {
  /* DEC-49 REGION is-aspiration-scoped */
  const row = INTENT_CHECKS.BAD_SCOPE;
  return { ok: false, reason: "BAD_SCOPE", code: "BAD_SCOPE", check: row.check,
           translation: row.translation, detail, ...(extra || {}) };
  /* END DEC-49 REGION is-aspiration-scoped */
}

/** @param {string} detail @param {RefusalExtra} [extra] @returns {IntentRefusal} */
function refusePursuitEnded(detail, extra) {
  /* DEC-49 REGION is-pursuit-live */
  const row = INTENT_CHECKS.PURSUIT_ENDED;
  return { ok: false, reason: "PURSUIT_ENDED", code: "PURSUIT_ENDED", check: row.check,
           translation: row.translation, detail, ...(extra || {}) };
  /* END DEC-49 REGION is-pursuit-live */
}

/* R8, R9, R20: a goal's and an aspiration's acts are a named member's. Each answers its refusal when the author is a
   machine (or no one), or is not a member (`member` false, the registered check's case), and null otherwise. */
/** @param {unknown} author @param {boolean} [member] @returns {IntentRefusal | null} */
function goalMachineRefusal(author, member = true) {
  /* DEC-49 REGION is-goal-member */
  if (str(author) && !isMachineIdentity(str(author)) && member) return null;
  const row = INTENT_CHECKS.MACHINE_CANNOT_DECLARE_GOAL;
  return { ok: false, reason: "MACHINE_CANNOT_DECLARE_GOAL", code: "MACHINE_CANNOT_DECLARE_GOAL", check: row.check,
           translation: row.translation,
           detail: "declaring, linking and closing a goal are a named member's acts. Nothing was written." };
  /* END DEC-49 REGION is-goal-member */
}

/** @param {unknown} author @param {boolean} [member] @returns {IntentRefusal | null} */
function aspirationMachineRefusal(author, member = true) {
  /* DEC-49 REGION is-aspiration-member */
  if (str(author) && !isMachineIdentity(str(author)) && member) return null;
  const row = INTENT_CHECKS.MACHINE_CANNOT_DECLARE_ASPIRATION;
  return { ok: false, reason: "MACHINE_CANNOT_DECLARE_ASPIRATION", code: "MACHINE_CANNOT_DECLARE_ASPIRATION",
           check: row.check, translation: row.translation,
           detail: "declaring, departing from, revising and retiring an aspiration are a named member's acts. Nothing "
                 + "was written." };
  /* END DEC-49 REGION is-aspiration-member */
}

/* The capture request ids a proposal's basis names (`capture_request`, `capture_requests`, `requests`). */
/** @param {unknown} basis @returns {string[]} */
function captureRequestsNamed(basis) {
  if (!isObj(basis)) return [];
  /** @type {string[]} */
  const out = [];
  for (const k of ["capture_request", "capture_requests", "requests"]) {
    const v = basis[k];
    for (const x of isList(v) ? v : v == null ? [] : [v]) if (typeof x === "string" && x) out.push(x);
  }
  return out;
}

/** @param {string | null} s an `intent_triage` row's `basis_json` @returns {JsonValue} */
const safeJson = (s) => { try { return s == null ? null : /** @type {JsonValue} this module's own column (R2) */ (JSON.parse(s)); } catch { return null; } };

/* R31: an exact decimal bound, written as a signed decimal string or a safe integer, never another number (a float is
   not exact); its string, or null. */
const BOUND = /^-?\d{1,40}(?:\.\d{1,20})?$/;
/** @param {unknown} v @returns {string | null} */
const boundOf = (v) => (typeof v === "string" && BOUND.test(v.trim()) ? v.trim()
                        : Number.isSafeInteger(v) ? String(v) : null);
const AMOUNT_KEYS = Object.freeze(["min", "max", "currency", "kinds", "phases", "period"]);
/** @type {ReadonlyArray<"min" | "max">} */
const AMOUNT_BOUNDS = ["min", "max"];

/** R31: whether a filter's `amount` has its shape, `{min?, max?, currency, kinds?, phases?, period?}`: at least one bound,
 *  each an exact decimal, `min` no higher than `max`; the currency a bare key; the kinds and phases money's closed lists
 *  (its R17); the period money's own fields (its R9 reads it), each a string the front matter holds. Answers `{ok,
 *  amount}` in its one written shape (absent fields left out), or `{ok: false, why}`. */
/** @param {unknown} v @returns {AmountShape} */
export function amountShape(v) {
  /** @param {string} why @returns {AmountShape} */
  const no = (why) => ({ ok: false, why });
  if (!isObj(v)) return no("the amount filter is a map");
  const extra = Object.keys(v).find((k) => !AMOUNT_KEYS.includes(k));
  if (extra !== undefined) return no(`the amount filter has no field '${String(extra).slice(0, 40)}'`);
  if (typeof v.currency !== "string" || !TOKEN.test(v.currency.trim())) return no("the amount filter names its currency");
  /** @type {{ min?: string, max?: string, currency?: string, kinds?: string[], phases?: string[], period?: AmountPeriod }} */
  const out = {};
  for (const k of AMOUNT_BOUNDS) {
    if (v[k] == null) continue;
    const b = boundOf(v[k]);
    if (b === null) return no(`the amount filter's ${k} is an exact decimal, written as a string`);
    out[k] = b;
  }
  if (out.min === undefined && out.max === undefined) return no("the amount filter states a min, a max or both");
  if (out.min !== undefined && out.max !== undefined && cmpD(exact(dec(out.min)), exact(dec(out.max))) > 0)
    return no("the amount filter's min is above its max");
  const currency = v.currency.trim();
  out.currency = currency;
  /** @type {[("kinds" | "phases"), readonly string[]][]} */
  const lists = [["kinds", moneyKinds()], ["phases", moneyPhases()]];
  for (const [k, closed] of lists) {
    const listed = v[k];
    if (listed == null) continue;
    if (!isList(listed) || listed.some((x) => !isOneOf(closed, x)))
      return no(`the amount filter's ${k} are a list of ${closed.join(", ")}`);
    if (listed.length) out[k] = [.../** @type {Set<string>} each one of money's words, as read above (R2's own channel) */ (new Set(listed))];
  }
  if (v.period != null) {
    if (!isObj(v.period) || !Object.keys(v.period).length) return no("the amount filter's period is a map of money's period fields");
    /** @type {AmountPeriod} */
    const p = {};
    for (const [k, x] of Object.entries(v.period)) {
      if (!isOneOf(AMOUNT_PERIOD_FIELDS, k)) return no(`a period has no field '${String(k).slice(0, 40)}'`);
      if (typeof x !== "string" || !x.trim() || !quotable(x)) return no(`the period's ${k} is a string with no quote or line break`);
    }
    /* every field held is a string, as read above */
    for (const k of AMOUNT_PERIOD_FIELDS) { const x = v.period[k]; if (typeof x === "string") p[k] = x.trim(); }
    out.period = p;
  }
  return { ok: true, amount: { ...out, currency } };
}

/** R31: an `amount` R2's grammar has read, in its one written shape; a TypeError for one it would refuse, as reading a
 *  member of nothing is. @param {unknown} v @returns {AmountFilter} */
function shapedAmount(v) {
  const shaped = amountShape(v);
  if (!shaped.ok) throw new TypeError(`intent: ${shaped.why}`);
  return shaped.amount;
}

/* CONDITION_UNREADABLE's extra field: why the amount filter is unreadable, when it is. */
/** @param {unknown} c @returns {RefusalExtra} */
function amountFault(c) {
  const f = isObj(c) && isObj(c.filter) && "amount" in c.filter ? amountShape(c.filter.amount) : null;
  return f && !f.ok ? { amount_why: f.why } : {};
}

/* R31: a money fact's amount as calc-grammar's figure, signed: a range's bounds (money answers them unsigned, the sign
   apart) swap under a minus. */
/* `f` is left unstated: money states a fact's `sign` and `precision` as any string, where calc-grammar's figure takes
   its own signs and precisions (its `Sign`, `Precision`). */
/** @returns {Figure} */
function figureOfFact(f) {
  const neg = f.sign === "-";
  if (isObj(f.amount))
    return { low: neg ? `-${f.amount.high}` : f.amount.low, high: neg ? `-${f.amount.low}` : f.amount.high, sign: f.sign,
             precision: "range", currency: f.currency };
  return { value: f.amount, sign: f.sign, precision: f.precision, currency: f.currency };
}

/* R16: the question a proposal opens, in words a member can read; an obstacle reads as such (Suggestions). */
/** A list's members joined by a comma, as `v.join(", ")` reads it: a TypeError for a value that is not a list.
 *  @param {unknown} v @returns {string} */
function joined(v) {
  if (!isList(v)) throw new TypeError("intent: a gap's stages_missing is not a list");
  return v.join(", ");
}

/* A registered source's basis is any JSON it offers; a gap's `stages_missing` that is present and not a list is a
   TypeError, as joining it was. */
/** @param {Proposal} p @returns {string} */
function questionOf(p) {
  const b = mapOf(p.basis);
  if (p.source === "progressions")
    return word("intent.stage_missing_flow", { stage_key: String(b.stage_key), progression_key: String(b.progression_key) });
  if (p.kind === GAP_KIND)
    return b.stages_missing
      ? word("intent.fill_stages", { stages_missing: joined(b.stages_missing), progression: String(b.progression), entity: String(b.entity) })
      : word("intent.strengthen_weakest_link", { progression: String(b.progression), entity: String(b.entity) });
  return word("intent.finding_show", { key: String(p.key) });
}

/** The ops whose handlers are this module's (K3): the control plane routes, authenticates and stamps them (`author`
 *  in the body; `viewer` in the URL, read after the body so a body cannot set it). The plane's route map spreads them. */
/** @param {Intent} i @param {URL} url @param {unknown} body the op's request body @returns {IntentOps} */
export function intentOps(i, url, body) {
  /** @param {string} k */
  const qp = (k) => url.searchParams.get(k);
  const b = /** @type {Obj} the op's request body, read member by member (R2's own channel) */ (body || {});
  return {
    objectivecondition: () => i.setCondition({ ...b, viewer: qp("viewer") }),
    objectiveprogress: () => i.progress({ project: qp("project"), viewer: qp("viewer") }),
    objectivegaps: () => i.gaps({ project: qp("project"), viewer: qp("viewer") }),
    goaldeclare: () => i.declareGoal({ ...b, viewer: qp("viewer") }),
    goallink: () => i.linkObjective({ ...b, viewer: qp("viewer") }),
    goalclose: () => i.closeGoal({ ...b, viewer: qp("viewer") }),
    goal: () => i.readGoal({ goal: qp("id"), viewer: qp("viewer") }),
    aspirationdeclare: () => i.declareAspiration({ ...b, viewer: qp("viewer") }),
    aspirationdepart: () => i.departFrom({ ...b, viewer: qp("viewer") }),
    aspirationdeadend: () => i.recordDeadEnd({ ...b, viewer: qp("viewer") }),
    aspirationretire: () => i.retireAspiration({ ...b, viewer: qp("viewer") }),
    aspirations: () => i.aspirationsFor({ project: qp("project"), member: qp("member"), viewer: qp("viewer"),
                                          retired: qp("retired") === "true" }),
    aspirationcontacts: () => i.contacts({ viewer: qp("viewer") }),
    pursuit: () => i.pursuitOf({ aspiration: qp("id"), viewer: qp("viewer") }),
    intentproposals: () => i.proposals({ project: qp("project"), viewer: qp("viewer") }),
    triage: () => i.triage({ ...b, viewer: qp("viewer") }),
    workobjective: () => i.workObjective({ ...b, viewer: qp("viewer") }),
  };
}

/* R34 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  objectivecondition: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("intent.declared.objectivecondition", "objective-directed: sets, replaces or removes a project's satisfaction condition, keyed by project, with the author's reason for measuring progress this way, now required (intent R2, R30; DEC-88: `reasoned`); a new revision of the project's document"),
    fields: { accepts: ["project","condition","reason","personWarningSeen"], requires: ["project","reason"] } },
  goaldeclare: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("intent.declared.goaldeclare", "goal-directed: a member declares a goal, keyed by the new goal; acts on no existing bundle's state"),
    fields: { accepts: ["statement","bounds","aspiration"], requires: ["statement","bounds"] } },
  goallink: { classes: ["admin","member","probe"], mutating: true, weight: "reversible", description: localize("intent.declared.goallink", "goal-directed: the author's dated claim that a project's objective serves a goal, keyed by (goal, project)"),
    fields: { accepts: ["goal","project"], requires: ["goal","project"] } },
  goalclose: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("intent.declared.goalclose", "goal-directed: a member closes a goal with its reason, keyed by goal id"),
    fields: { accepts: ["goal","reason"], requires: ["goal","reason"] } },
  aspirationdeclare: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("intent.declared.aspirationdeclare", "aspiration-directed: a member declares an aspiration of the group, a project or a member, keyed by its scope"),
    fields: { accepts: ["scope","owner","statement","entities","progressions"], requires: ["scope","statement"] } },
  aspirationdepart: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("intent.declared.aspirationdepart", "aspiration-directed: a project records its departure from a held group aspiration with a reason, keyed by (project, aspiration)"),
    fields: { accepts: ["project","aspiration","reason"], requires: ["project","aspiration","reason"] } },
  aspirationdeadend: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("intent.declared.aspirationdeadend", "aspiration-directed: a dead end appended to an aspiration's pursuit record, keyed by aspiration id"),
    fields: { accepts: ["aspiration","note"], requires: ["aspiration","note"] } },
  aspirationretire: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("intent.declared.aspirationretire", "aspiration-directed: a member retires an aspiration with what pursuing it taught, keyed by aspiration id"),
    fields: { accepts: ["aspiration","taught"], requires: ["aspiration","taught"] } },
  triage: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("intent.declared.triage", "proposal-directed: a member adopts, opens a question from, defers or dismisses one proposal, keyed by proposal key"),
    fields: { accepts: ["proposal","act","project","reason","run","personWarningSeen"], requires: ["proposal","act"] } },
});

/** @type {WeakMap<object, Intent>} */
const instances = new WeakMap();

/** K61: the one instance per host, created on the first call with `deps`. It registers its check with promotion
 *  (R39; and its projection, R32's warning), its audit check with record-core (R59), its tables with purge (R24) and
 *  its project grammar, C-2.9's
 *  `closed_reason` arm, in record-grammar's `checkProjectExtension` slot (R29). */
/** @param {IntentHost} host the Durable Object's state @param {IntentDeps} [deps] @returns {Intent} */
export function intentOf(host, deps) {
  let i = instances.get(host);
  if (!i) {
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host, { record, membership });
    const made = new Intent({ ...d, storage, record, membership, promotion,
                     entities: d.entities || entitiesOf(host, { record, membership }),
                     progressions: d.progressions || (() => progressionsOf(host, { record })),
                     inquiry: d.inquiry || (() => inquiryOf(host)), aiRuns: d.aiRuns || (() => aiRunsOf(host)),
                     retrieval: d.retrieval || (() => retrievalOf(host)),
                     captureRequests: d.captureRequests || (() => captureRequestsOf(host)),
                     money: d.money || (() => moneyOf(host)) });
    i = made;
    instances.set(host, made);
    record.declarePurge("intent", [...INTENT_TABLES]);
    promotion.registerStep("intent", { check: (c) => made.check(c), project: (c) => made.project(c) });
    record.registerAuditCheck("intent", (image) => made.auditCheck(image));
    registerProjectGrammar(record);
  }
  return i;
}
