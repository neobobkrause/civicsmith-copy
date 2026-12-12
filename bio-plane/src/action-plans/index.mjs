/* action-plans — the action plan (requirements: `build/requirements/action-plans.md`; `BIO_Action_v0_2.md` §3, §4):
 * a project's working material for deciding what to do about one or more matters, an inquiry still open (suspected)
 * or a determination's outcomes (determined). It holds options the assistant suggests or a member adds, each bound to
 * the matters it serves; the member's choice of which to pursue; any number of scenarios laying the chosen options out
 * over time, with checkpoints a member judges, each in use or set aside; and the link from each started option to the
 * Action it created. Since T45 (`BIO_Action_v0_2.md`) a plan may be paused, offers the infraction's two standing options
 * (R41, R42), holds the re-examination's machine marks apart (R43), and keeps a frozen summary and a note at its close
 * (R20, R44, R45). Since T46 a pause is the document's own state, `paused`, written with its Plan Log entry in one act
 * (R46 (a); record-grammar's `action_plan` states), and the look-again day is read on the place's local day (R46 (b)).
 * Since T47 the date checks are judged on that local day too (R48), and a closed plan's read names its closing instant
 * `closed.at` (R50). Since T48 a member's "Ask the assistant for options" is `planAsk` (R51): it opens the plan's planning
 * run and records no option or proposal of the member's own.
 *
 * A new module (T18, layer 9, last): nothing moves from the legacy modules. Escalation's record-object pattern is the
 * model (its index.mjs and doc.mjs).
 *
 * WHAT IT DECIDES, AND WHAT IT NEVER DOES. Every fact about a matter is read through the module that owns it (an
 * inquiry's state through record-core and the projects drawing on it through `leg-earning`, a determination through
 * `conformance`, a standard through `standards`, an action through `actions`, an escalation through `escalation`, what
 * is available through `filings`, the project's bar through `strength`); support, liveness, phase starts and the checks
 * are derived when read, never stored (R8, R15, R19). A machine proposes (R11, R31) and nothing else (R24, R33): every
 * other act is a named member's. A checkpoint is the group's own intention and never a finding about the government
 * (R23). Nothing here holds a cost, budget, assignee, hours or significance score (R26), and no place is named in its
 * behaviour or text (R28). A plan is never published (R25): it is read only through this module's reads, by a viewer
 * who may see its project, and answered to anyone else as an id that names nothing (R22).
 *
 * THE RECORD OBJECT (R2, R27). A plan is a document of type `action_plan` under a `PLN-` id, promoted through
 * `promotion` like any record object, so it has history, audit and export. Each act is one promotion that appends one
 * entry to the document's Plan Log; the tables are that log's projections, written by the module's registered
 * projection inside the promotion's transaction. The module's registered check refuses any other promotion of a plan
 * document (only a replay restores one), so an act and a raw promotion cannot disagree about what happened. Proposals
 * are stored apart (R11), since any credential may make one, and are never part of the plan's document.
 *
 * REACHED as `actionPlansOf(host, deps)` (K61): one instance per host, created on the first call with `deps`, returned
 * to every later caller. At creation it migrates its tables (idempotent), declares them to purge (R27), registers its
 * step with promotion (R21's check included), and registers its planning-run check and run listener with ai-runs (R30,
 * R32).
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record, membership, promotion   layer 2: `allocId`, `transact`, `head`, `readFile`, `livePaths`, `declarePurge`;
 *                                   `inSight`, `sight`, `existenceAct`, `projectAuthority`, `memberFacts`; `promote`,
 *                                   `registerStep`.
 *   legEarning     `projectsDrawingOn` (its R7; R1: the projects drawing on an inquiry), read directly (K1661).
 *   strength       `projectBar` (Terms: `short` support).
 *   conformance    `determinationRead`, `determinationsFor` (R1, R5, R8); its `noSuchDetermination`.
 *   standards      `standardRead` (R12's `enforces`, R19).
 *   actions        `actionCreate`, `actionRead` (R6, R15, R18); its `contactNotAMember` and `contactId` (its R45; R18);
 *                  `place()` and `zoneOf` (its R68; R46 (b): the zone a plan's day is read in).
 *   clocks         action-clocks' `reminderSet` and `reminderRefused` (its R4; R18, R29).
 *   escalation     `escalationsFor`, `escalationRead` (R6, R15).
 *   filings        `availableActions` (shown beside legal options).
 *   duties         `occurrencesOf`, `transitionsOf`, `readDuty` (R38: a phase started by a duty occurrence's state); its
 *                  `noSuchDuty` (its R25; R38, N601).
 *   aiRuns         `registerOpenCheck`, `onRunOpened`, `runFor`, `read`, `boundOf`, `consumeBound` (R30–R32); `open` in mode
 *                  `plan` (its R46; R51).
 *   now            the instance clock, an ISO string (default: the wall clock, to the second). */

import { recordOf, stampInstant, instantOrder } from "../record-core/index.mjs";
import { membershipOf, noSuchProject, listenerRefusal } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { legEarningOf } from "../leg-earning/index.mjs";
import { strengthOf } from "../strength/index.mjs";
import { basisVersionsOf } from "../basis-versions/index.mjs";
import { conformanceOf, noSuchDetermination } from "../conformance/index.mjs";
import { standardsOf } from "../standards/index.mjs";
import { actionsOf, contactNotAMember, contactId, zoneOf } from "../actions/index.mjs";
import { localDay } from "../civil-time/index.mjs";
import { governingZone } from "../../../jurisdictions/index.mjs";
import { actionClocksOf, reminderRefused } from "../action-clocks/index.mjs";
import { escalationOf } from "../escalation/index.mjs";
import { filingsOf } from "../filings/index.mjs";
import { dutiesOf, noSuchDuty, INTERNAL as DUTIES_INTERNAL } from "../duties/index.mjs";
import { aiRunsOf } from "../ai-runs/index.mjs";
import { runPrincipalGate } from "../run-rules/index.mjs";
import { isMachineIdentity, proposalLabel, normalizeType } from "../record-grammar/index.mjs";
import { ACTION_PLAN, planId, planDoc, appendEntry, logOf, logSection, parseFm, q, tok } from "./doc.mjs";
import { ACTION_PLANS_TABLES, migrateActionPlans } from "./schema.mjs";
import { ACTION_PLAN_CHECKS, PLAN_WORDS, refusal } from "./checks.mjs";
import { CATEGORIES, DISPOSITIONS, NEEDS_REASON, WORK_KINDS, REFUSED_KEYS, TIERS, JUDGEMENTS, TITLE_MAX, REASON_MAX,
         SUMMARY_MAX, DETAIL_MAX, WHY_MAX, NOTE_MAX, SUBJECTS_MAX, DATES_MAX, PLANS_PAGE_MAX, DUE_MAX,
         SOURCES_MAX, isObj, isList, isIn, found, str, isDay, isLine, isToken, normSubject, subjectKey, addresseeArm, addresseeEmptyFields, addresseeOf,
         checkPhases, phaseTimes, unbranched, dayOf, DUTY_STATES, OFFER_KINDS, INFRACTION_OUTCOMES, MARK_KINDS, CLOSE_NOTE_MAX,
         CLOSING_NOTES_MAX, MARKS_MAX } from "./values.mjs";
import { localize, word } from "../setup-words/index.mjs";

/** @import { RecordCore, SqlHandle, Row, JsonValue, AllocatedId, MintExhausted } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { PromoteAnswer, StepCheck, StepProjection, StepContext, Obj } from "../promotion/index.mjs" */
/** @import { LegEarning, LegEarningHost } from "../leg-earning/index.mjs" */
/** @import { Strength } from "../strength/index.mjs" */
/** @import { BasisVersions, BasisVersionsHost } from "../basis-versions/index.mjs" */
/** @import { Conformance, ConformanceHost } from "../conformance/index.mjs" */
/** @import { Standards } from "../standards/index.mjs" */
/** @import { Actions, ActionsHost } from "../actions/index.mjs" */
/** @import { ActionClocks, ActionClocksHost, ClockRefusal } from "../action-clocks/index.mjs" */
/** @import { Escalation } from "../escalation/index.mjs" */
/** @import { Filings, FilingsHost } from "../filings/index.mjs" */
/** @import { Duties, OccurrencesAnswer, Occurrence, OccTrigger, OccDue, Derivation } from "../duties/index.mjs" */
/** @import { Reason } from "../civil-time/kinds.mjs" */
/** @import { AiRuns, RunsHost, RunFacts, OpenAnswer } from "../ai-runs/index.mjs" */
/** @import { FrontMap, FrontValue } from "../record-grammar/frontmatter.mjs" */
/** @import { ProposalLabel } from "../record-grammar/labels.mjs" */

/* ------------------------------------------------------------------ the module's own kinds
 * The kinds of values.mjs and checks.mjs, named here too, so that a user reads every kind of this module's items from
 * index.mjs. */
/** @typedef {import("./values.mjs").ObjRead} ObjRead */
/** @typedef {import("./values.mjs").Category} Category */
/** @typedef {import("./values.mjs").Disposition} Disposition */
/** @typedef {import("./values.mjs").WorkKind} WorkKind */
/** @typedef {import("./values.mjs").Tier} Tier */
/** @typedef {import("./values.mjs").Judgement} Judgement */
/** @typedef {import("./values.mjs").PlanState} PlanState */
/** @typedef {import("./values.mjs").OfferKind} OfferKind */
/** @typedef {import("./values.mjs").MarkKind} MarkKind */
/** @typedef {import("./values.mjs").DutyState} DutyState */
/** @typedef {import("./values.mjs").InquirySubject} InquirySubject */
/** @typedef {import("./values.mjs").OutcomeSubject} OutcomeSubject */
/** @typedef {import("./values.mjs").Subject} Subject */
/** @typedef {import("./values.mjs").Addressee} Addressee */
/** @typedef {import("./values.mjs").DutyRef} DutyRef */
/** @typedef {import("./values.mjs").PhaseStarts} PhaseStarts */
/** @typedef {import("./values.mjs").PhaseStart} PhaseStart */
/** @typedef {import("./values.mjs").Checkpoint} Checkpoint */
/** @typedef {import("./values.mjs").Branches} Branches */
/** @typedef {import("./values.mjs").Phase} Phase */
/** @typedef {import("./values.mjs").PhaseFault} PhaseFault */
/** @typedef {import("./values.mjs").PhaseTime} PhaseTime */
/** @typedef {import("./checks.mjs").Refusal} Refusal */
/** @typedef {import("./checks.mjs").RefusalFields} RefusalFields */
/** @typedef {import("./checks.mjs").RefusalValue} RefusalValue */

/**
 * The host an instance is reached on (K61): a Durable Object's state, stated as the host every provider this module
 * makes on it accepts (ARCH: a user states the host its providers accept). It is also the key of the one instance per
 * host.
 * @typedef {ConformanceHost & LegEarningHost & BasisVersionsHost & ActionsHost & ActionClocksHost & RunsHost & FilingsHost} ActionPlansHost
 */
/** The storage this module's own tables are read through. @typedef {{ readonly sql: SqlHandle }} PlansStorage */
/** The instance clock: an instant, an ISO string. @typedef {() => string} PlansClock */
/**
 * What this module asks of promotion (its class is not exported): the one write path (promotion R39) and the
 * registration of this module's check and projection (R21, R24, R27).
 * @typedef {Object} PlansPromotion
 * @property {(pkg: unknown) => PromoteAnswer} promote
 * @property {(module: unknown, step?: { check?: StepCheck | null, project?: StepProjection | null }) => object} registerStep
 */
/**
 * A provider as `deps` hands it: the module itself, or its factory, called when it is first needed; null where this
 * host has none.
 * @template T
 * @typedef {T | (() => T) | null} Given
 */
/**
 * What `actionPlansOf` is handed on its first call (K61): each module it uses, else that module's factory on the same
 * host; `now` the instance clock.
 * @typedef {Object} ActionPlansDeps
 * @property {PlansStorage} [storage]
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {PlansPromotion} [promotion]
 * @property {Given<LegEarning>} [legEarning]
 * @property {Given<Strength>} [strength]
 * @property {Given<BasisVersions>} [basisVersions]
 * @property {Given<Conformance>} [conformance]
 * @property {Given<Standards>} [standards]
 * @property {Given<Actions>} [actions]
 * @property {Given<ActionClocks>} [clocks]
 * @property {Given<Escalation>} [escalation]
 * @property {Given<Filings>} [filings]
 * @property {Given<Duties>} [duties]
 * @property {Given<AiRuns>} [aiRuns]
 * @property {PlansClock | null} [now]
 */
/**
 * What the class is built from: `ActionPlansDeps` with the three modules every instance holds.
 * @typedef {Object} ActionPlansParts
 * @property {PlansStorage} [storage]
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {PlansPromotion} promotion
 * @property {Given<LegEarning>} [legEarning]
 * @property {Given<Strength>} [strength]
 * @property {Given<BasisVersions>} [basisVersions]
 * @property {Given<Conformance>} [conformance]
 * @property {Given<Standards>} [standards]
 * @property {Given<Actions>} [actions]
 * @property {Given<ActionClocks>} [clocks]
 * @property {Given<Escalation>} [escalation]
 * @property {Given<Filings>} [filings]
 * @property {Given<Duties>} [duties]
 * @property {Given<AiRuns>} [aiRuns]
 * @property {PlansClock | null} [now]
 */

/* The rows of this module's own tables (schema.mjs), as SQLite reads them back. */
/** A `plans` row. @typedef {{ plan_id: string, project_id: string, title: string, state: PlanState, opened_by: string, opened_at: string, closed_by: string | null, closed_at: string | null, close_reason: string | null, log_len: number }} PlanRow */
/** A `plan_subjects` row. @typedef {{ plan_id: string, seq: number, ord: number, skey: string, subject_json: string, added_by: string, added_at: string, removed_seq: number | null }} SubjectRow */
/** A `plan_options` row. @typedef {{ plan_id: string, option_id: string, ord: number, fields_json: string, disposition: Disposition, reminders_json: string | null, chosen_by: string | null, proposal_id: string | null, created_by: string, created_at: string, action_id: string | null, started_by: string | null, started_at: string | null }} OptionRow */
/** A `plan_option_revisions` row. @typedef {{ plan_id: string, option_id: string, rev: number, seq: number, fields_json: string, reason: string | null, author: string, at: string }} RevisionRow */
/** A `plan_option_proposals` row. @typedef {{ proposal_id: string, plan_id: string, n: number, fields_json: string, why: string, proposer: string, machine: number, run: string | null, skill_version: string | null, sources_json: string | null, run_ord: number | null, at: string, adopted_option: string | null, adopted_by: string | null, adopted_at: string | null }} ProposalRow */
/** A `plan_scenarios` row. @typedef {{ plan_id: string, scenario: number, version: number, seq: number, name: string, phases_json: string, author: string, at: string }} ScenarioRow */
/** A `plan_checkpoints` row. @typedef {{ plan_id: string, scenario: number, version: number, phase: string, seq: number, judged: Judgement, note: string | null, author: string, at: string }} CheckpointRow */
/** A `plan_history` row. @typedef {{ plan_id: string, seq: number, kind: string, author: string, at: string, reason: string | null, entry_json: string }} HistoryRow */
/** A `plan_runs` row. @typedef {{ run: string, plan_id: string, project_id: string | null, work_kinds_json: string | null, opened_at: string }} RunRow */
/** A `plan_marks` row. @typedef {{ plan_id: string, n: number, kind: MarkKind, mark_json: string, cause_json: string, at: string }} MarkRow */
/** A count this module asks of its own tables. @typedef {{ n: number }} CountRow */

/* An option and what it carries (R9–R13, R29, R41). */
/** R9: a regulated date and the statute, order or commitment that sets it. @typedef {{ date: string, basis: string }} RegulatedDate */
/** R12: what a lobbying option seeks enforced: a determined subject of the plan, or a standard. @typedef {{ subject: OutcomeSubject, standard?: undefined } | { standard: string, subject?: undefined }} Enforces */
/**
 * R9: an option's fields, as judged and recorded.
 * @typedef {{ summary: string, detail: string | null, category: Category, subjects: Subject[], addressee: Addressee | null,
 *             dates: RegulatedDate[], tier: Tier | null, lobbying: boolean, enforces: Enforces | null }} OptionFields
 */
/** R29: a reminder held with a choice: a regulated date of the option and the day to be reminded. @typedef {{ date: string, on: string }} ChosenReminder */
/** R29: the reminders held with a choice, by option. @typedef {{ [option: string]: ChosenReminder[] }} RemindersBy */
/** R41: the standing offer an option was adopted from: its matter and kind. @typedef {{ subject: Subject, kind: OfferKind }} OfferMade */
/** R20, R44: the closing summary frozen with a plan. @typedef {{ state: "stated", by: string, value: JsonValue } | { state: "undetermined", says: string }} CloseSummary */
/** R1: a subject named by an act, with its R3 key. @typedef {{ subject: Subject, key: string }} SubjectItem */
/**
 * R27: an entry of the Plan Log, as an act writes it and the projection reads it back (each act's own members, by `kind`).
 * @typedef {Object} LogEntry
 * @property {string} kind
 * @property {string} author
 * @property {string} at
 * @property {string | null} [reason]
 * @property {string} [project]
 * @property {string} [title]
 * @property {SubjectItem[]} [subjects]
 * @property {string} [key]
 * @property {Subject} [subject]
 * @property {string} [option]
 * @property {SeenFields} [fields] an option's fields (as a viewer reads them, where the history is read)
 * @property {string} [proposal]
 * @property {OfferMade} [offer]
 * @property {string[]} [options]
 * @property {Disposition} [disposition]
 * @property {RemindersBy} [reminders]
 * @property {number} [scenario]
 * @property {string} [name]
 * @property {Phase[]} [phases]
 * @property {number} [version]
 * @property {string} [phase]
 * @property {Judgement} [judged]
 * @property {string | null} [note]
 * @property {string} [action]
 * @property {string} [why_first]
 * @property {CloseSummary} [summary]
 * @property {string | null} [look_again]
 */
/** R27: a Plan Log entry as `logOf` reads it back: its fields with its `seq`. @typedef {LogEntry & { seq: number }} LoggedEntry */
/** R27: what the write reads of an entry it appends: its kind, author and instant (the rest is written as it is). @typedef {{ readonly kind: string, readonly author: string, readonly at: string }} EntryHead */
/** R6: an act of the plan's history: its entry, with its `seq` and reason as the projection recorded them. @typedef {LogEntry & { seq?: number, reason: string | null }} HistoryEntry */

/* The plan's rows, as the reads and acts hold them. */
/**
 * A plan the viewer may see (`#plan`).
 * @typedef {{ id: string, project: string, title: string, state: PlanState, openedBy: string, openedAt: string,
 *             closedBy: string | null, closedAt: string | null, closeReason: string | null }} PlanHead
 */
/** A plan's close, as `#closedView` reads it. @typedef {{ id: string, closedBy: string | null, closedAt: string | null, closeReason: string | null }} ClosedHead */
/** A subject the plan holds or held (`#subjectsOf`). @typedef {{ key: string, subject: Subject, addedBy: string, addedAt: string, removedSeq: number | null }} HeldSubject */
/**
 * An option the plan holds (`#options`).
 * @typedef {{ id: string, ord: number, fields: OptionFields, disposition: Disposition, reminders: ChosenReminder[] | null,
 *             chosenBy: string | null, proposal: string | null, createdBy: string, createdAt: string, action: string | null,
 *             startedBy: string | null, startedAt: string | null }} HeldOption
 */
/** A scenario's latest version (`#scenarios`). @typedef {{ scenario: number, version: number, name: string, phases: Phase[], author: string, at: string, versions: number }} HeldScenario */
/** R16: a phase's judgement (`#judgements`). @typedef {{ judged: Judgement, note: string | null, author: string, at: string }} HeldJudgement */
/** R39: a scenario set aside, and the act that set it aside. @typedef {{ reason: string | null, by: string, at: string }} SetAside */

/* What the module answers. */
/** An answer of another module this module passes on as it came: a refusal of the act it asked. @typedef {{ readonly ok: false, readonly [field: string]: unknown }} RelayedRefusal */
/** Terms: a subject's support, with why. @typedef {{ support: "established" | "short" | "hypothetical" | "undetermined", why: string }} Support */
/** A subject with its support (R2, R4). @typedef {{ subject: Subject } & Support} SupportedSubject */
/**
 * R8: a subject's liveness: live, superseded (with its successor when the viewer may see it), closed (an inquiry, with
 * its state), or removed from the plan.
 * @typedef {{ state: "live" } | { state: "superseded", successor?: string | null } | { state: "closed", inquiry_state: string }
 *         | { state: "subject_removed" }} Liveness
 */
/** A reason that is stated, or undetermined with why. @typedef {{ state: "undetermined", says: string }} Undetermined */

/* The acts' arguments: each member as the caller hands it; the act checks each one (R1–R54). */
/** @typedef {{ project?: unknown, subjects?: unknown, title?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} PlanOpenArgs */
/** @typedef {{ plan?: unknown, subject?: unknown, reason?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} PlanSubjectArgs */
/**
 * R9's fields as handed in: by `optionAdd`, `optionRevise`, `optionPropose` and `optionAdopt`.
 * @typedef {{ summary?: unknown, detail?: unknown, category?: unknown, subjects?: unknown, addressee?: unknown, dates?: unknown,
 *             tier?: unknown, lobbying?: unknown, enforces?: unknown, readonly [field: string]: unknown }} OptionFieldArgs
 */
/** @typedef {OptionFieldArgs & { plan?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} OptionAddArgs */
/** @typedef {OptionFieldArgs & { plan?: unknown, option?: unknown, reason?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} OptionReviseArgs */
/** @typedef {OptionFieldArgs & { plan?: unknown, why?: unknown, run?: unknown, sources?: unknown, proposer?: unknown, principal?: unknown, viewer?: PlanViewer | undefined }} OptionProposeArgs */
/** @typedef {OptionFieldArgs & { proposal?: unknown, offer?: unknown, plan?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} OptionAdoptArgs */
/** @typedef {{ plan?: unknown, options?: unknown, disposition?: unknown, reason?: unknown, reminders?: unknown, author?: unknown, viewer?: PlanViewer | undefined, readonly [field: string]: unknown }} OptionDisposeArgs */
/** @typedef {{ plan?: unknown, scenario?: unknown, name?: unknown, phases?: unknown, author?: unknown, viewer?: PlanViewer | undefined, readonly [field: string]: unknown }} ScenarioSetArgs */
/** @typedef {{ plan?: unknown, scenario?: unknown, reason?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} ScenarioActArgs */
/** @typedef {{ plan?: unknown, scenario?: unknown, phase?: unknown, judged?: unknown, note?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} CheckpointRecordArgs */
/** @typedef {{ plan?: unknown, option?: unknown, kind?: unknown, contact?: unknown, breach?: unknown, premise_override?: unknown, why_first?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} OptionStartArgs */
/** @typedef {{ id?: unknown, plan?: unknown, reason?: unknown, note?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} PlanCloseArgs */
/** @typedef {{ id?: unknown, plan?: unknown, reason?: unknown, look_again?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} PlanPauseArgs */
/** @typedef {{ project?: string | null, viewer?: PlanViewer | undefined }} ClosingNotesArgs */
/** @typedef {{ plan?: unknown, marks?: unknown, cause?: unknown }} PlanMarkArgs */
/** @typedef {{ nowMs?: number | null | undefined, limit?: unknown }} DueArgs */
/** @typedef {{ id?: unknown, nowMs?: number | null | undefined, viewer?: PlanViewer | undefined }} PlanReadArgs */
/** @typedef {{ project?: unknown, subject?: unknown, state?: unknown, after?: unknown, limit?: unknown, viewer?: PlanViewer | undefined }} PlansForArgs */
/** @typedef {{ plan?: unknown, run?: unknown, viewer?: PlanViewer | undefined }} PlanProposalsArgs */
/** @typedef {{ plan?: unknown, author?: unknown, viewer?: PlanViewer | undefined }} PlanAskArgs */
/** @typedef {{ contextType?: unknown, contextId?: unknown, plan?: unknown, actor?: unknown, viewer?: PlanViewer | undefined }} PlanRunCheckArgs */
/** @typedef {{ run?: unknown }} RunOpenedArgs */
/** R44: the reader of a plan's closing summary, asked at the close. @typedef {(args: { plan: string }) => unknown} CloseReader */
/** Who reads: the caller's stamp as the door hands it; null or absent for an internal read, which sees every plan. @typedef {string | null} PlanViewer */
/**
 * R35: one read's sight of what a plan names, each asked once: whether the viewer may see a subject, an action or a
 * duty; an option's fields, a list of subjects and a scenario's phases with what the viewer may not see withheld whole;
 * and whether anything was.
 * @typedef {Object} Sight
 * @property {boolean} withheld
 * @property {(s: Subject | null | undefined) => boolean} subject
 * @property {(id: string) => boolean} action
 * @property {(list: Subject[]) => Subject[]} subjects
 * @property {(f: OptionFields) => SeenFields} fields
 * @property {(id: string) => boolean} duty
 * @property {(ps: Phase[]) => Phase[]} phases
 */
/** R35: an option's fields as a viewer reads them: an `enforces` naming a subject they may not see is left out. @typedef {{ summary: string, detail: string | null, category: Category, subjects: Subject[], addressee: Addressee | null, dates: RegulatedDate[], tier: Tier | null, lobbying: boolean, enforces?: Enforces | null }} SeenFields */
/** NO_SUCH_PLAN, PLAN_CLOSED or the joined fence (`#openPlan`), or the plan. @typedef {{ r: Refusal | RelayedRefusal, p?: undefined } | { p: PlanHead, r?: undefined }} OpenPlan */

/* The answers of the acts and reads: each `ok: true` with what it did or read, or a refusal (this module's own, or
   another module's passed on as it came). */
/** @template T @typedef {T | Refusal | RelayedRefusal} Answer */
/** R2. @typedef {{ ok: true, id: string, project: string, title: string, state: "open", opened_by: string, at: string, subjects: SupportedSubject[] }} PlanOpened */
/** R4. @typedef {{ ok: true, plan: string, added?: Subject, removed?: Subject, reason: string, author: string, at: string, support?: Support, options_marked?: string[] }} SubjectChanged */
/** R32: an option adopted from a machine proposal: the run, the proposal and its adoption. @typedef {{ assistant: true, run: string | null, proposal: string, adopted_by: string | null, adopted_at: string | null }} Origin */
/**
 * R9, R11, R41: an option added or adopted; one adopted from a machine proposal answers its disclosure and origin (R32).
 * @typedef {{ ok: true, plan: string, option: string, fields: OptionFields, disposition: "open", proposal?: string, offer?: OfferMade,
 *             author: string, at: string, disclosure?: string, origin?: Origin }} OptionAdded
 */
/** R9. @typedef {{ ok: true, plan: string, option: string, fields: OptionFields, reason: string, author: string, at: string }} OptionRevised */
/** R21, R32: a project's `work_kinds` as stated, or undetermined. @typedef {{ state: "stated", kinds: FrontValue[] } | Undetermined} WorkKindsRead */
/**
 * R11, R32: a proposal as answered: its fields (withheld as the viewer reads them), why, label, and a machine's run,
 * skill version, sources, disclosure and `work_kinds`; whether it was adopted, and as what.
 * @typedef {SeenFields & { id: string, plan: string, why: string, label: ProposalLabel<string>, run?: string | null,
 *             skill_version?: string | null, sources?: string[] | null, disclosure?: string, work_kinds?: WorkKindsRead,
 *             at: string, adopted: boolean, adopted_option?: string, adopted_by?: string | null, adopted_at?: string | null }} ProposalView
 */
/** R11. @typedef {{ ok: true, plan: string, proposal: ProposalView, says: string }} ProposalMade */
/** R13, R29. @typedef {{ ok: true, plan: string, options: string[], disposition: Disposition, reason: string | null, author: string, at: string, reminders?: RemindersBy }} OptionsDisposed */
/** R14. @typedef {{ ok: true, plan: string, scenario: number, version: number, name: string, phases: Phase[], author: string, at: string }} ScenarioSet */
/** R39. @typedef {{ ok: true, plan: string, scenario: number, set_aside: boolean, reason: string, author: string, at: string }} ScenarioMoved */
/** R16. @typedef {{ ok: true, plan: string, scenario: number, version: number, phase: string, judged: Judgement, note: string | null, author: string, at: string, leads_to: string[] }} CheckpointRecorded */
/** R29: a reminder set (or that would be set) with a start: the date's entry, the date, the day and who chose it. @typedef {{ entry: number, date: string, on: string, set_by: string }} SetReminder */
/** R18. @typedef {{ ok: true, plan: string, option: string, action: string, reminders: SetReminder[], author: string, at: string }} OptionStarted */
/** R18 (actions R74): the member's premise override as given: its ground and reason, each as the caller handed it. @typedef {{ ground?: unknown, reason: unknown }} PremiseOverride */
/** R37: a leg the previewed action would rest on, and the matters it serves there. @typedef {{ target: string, kind: "rests_on", subjects: SupportedSubject[] }} PreviewLeg */
/**
 * R37: the action R18 would compose.
 * @typedef {{ kind: string | null, addressee: Addressee | null, clock: { date: string, basis: string, status: "pending" }[], legs: PreviewLeg[],
 *             plan: string, option: string, contact: string | null, breach: boolean, premise_override: PremiseOverride | null }} PreviewAction
 */
/**
 * R37: what starting the option would do, writing nothing.
 * @typedef {{ ok: true, plan: string, option: string, preview: true, action: PreviewAction, reminders: PreviewReminder[],
 *             would_start: boolean, refusal?: Refusal | RelayedRefusal, says: string, out_of_view?: true }} StartPreview
 */
/**
 * R29, R37: a reminder the start would set; `set_by` the member who chose the option, else the author the caller names.
 * @typedef {{ entry: number, date: string, on: string, set_by: unknown }} PreviewReminder
 */
/** R20, R44. @typedef {{ ok: true, id: string, state: "closed", reason: string, note: string | null, summary: CloseSummary, closed_by: string, at: string }} PlanClosed */
/** R20, R50: a closed plan's close. @typedef {{ by: string | null, at: string | null, reason: string | null, note: string | null, summary: CloseSummary }} ClosedView */
/** R45: a closed plan's closing note. @typedef {{ plan: string, title: string, closed_by: string | null, closed_at: string | null, reason: string | null, note: string | null }} ClosingNote */
/** R45. @typedef {{ ok: true, project: string | null, items: ClosingNote[] }} ClosingNotes */
/** R43: a mark skipped, and why. @typedef {{ index: number, why: string }} MarkSkipped */
/** R43. @typedef {{ ok: true, plan: string, written: number, skipped: MarkSkipped[], at: string }} PlanMarked */
/** R40. @typedef {{ ok: true, id: string, state: "paused" | "open", reason: string, look_again?: string | null, author: string, at: string }} PlanPaused */
/** R40, R46 (b): a paused plan whose day to look again has come. @typedef {{ plan: string, project: string, title: string, look_again: string, paused_by: string, paused_at: string, reason: string | null, pause: string }} LookAgainItem */
/** R40, R46 (b). @typedef {{ ok: true, as_of: string, day: string | Undetermined, items: LookAgainItem[], truncated: boolean, limit: number }} LookAgain */
/** R17: a checkpoint whose day has come. @typedef {{ plan: string, project: string, scenario: number, version: number, phase: string, set_by: string, due: string, days_since_due: number }} DueCheckpoint */
/** R17. @typedef {{ ok: true, as_of: string, items: DueCheckpoint[], truncated: boolean, limit: number }} CheckpointsDue */
/** R7: a plan as `plansFor` lists it. @typedef {{ id: string, project: string, title: string, state: PlanState, opened_by: string, opened_at: string, subjects: Subject[], closing_note?: string | null, out_of_view?: true }} PlanListed */
/** R7. @typedef {{ ok: true, items: PlanListed[], truncated: boolean, cursor: string | null, limit: number }} PlansPage */
/** R34. @typedef {{ ok: true, plan: string, run: string | null, proposals: ProposalView[], says?: string, out_of_view?: true }} PlanProposals */
/** R51. @typedef {{ ok: true, plan: string, run: string, started: boolean, existed?: true }} PlanAsked */
/** R41: an option adopted from a standing offer, and whether it was started. @typedef {{ option: string, started: boolean }} OfferAdoption */
/** R41: the latest later step on a matter: what it was, when, and what it names. @typedef {{ step: string, at: string, ref: string }} LaterStep */
/**
 * R41: a standing offer of a matter: its kind, default words and key, the options adopted from it, whether a cure
 * could be read, and the later step it is offered again after.
 * @typedef {{ kind: OfferKind, summary: string, category: Category, key: string, adopted: OfferAdoption[], fixed?: Undetermined,
 *             offered_again?: LaterStep }} StandingOffer
 */
/** R41: a matter's standing offers. @typedef {{ subject: Subject, key: string, offers: StandingOffer[] }} MatterOffers */
/** R37: what the preview's transaction answers so that it is rolled back. @typedef {{ ok: false, [PREVIEW]: true }} PreviewRolledBack */
/* What `planRead` answers (R6, R8, R19, R32, R34, R35, R38–R45). */
/** R8, R35: a liveness whose successor the viewer may not see; never answered. @typedef {{ state: "superseded", [WITHHELD]: true }} WithheldLiveness */
/** R5: a determined outcome recorded on a suspected subject's act. @typedef {{ kind: "outcome", determination: string, standard: string, outcome: unknown }} DeterminedSince */
/**
 * R6: a determined subject's escalation with its stage, as escalation answers it, or undetermined.
 * @typedef {{ id: string, state: string, stage: number | null, stage_name: string | null }
 *         | { state: "undetermined", says: string, id?: undefined, stage?: undefined }} EscalationRead
 */
/**
 * R6, R8: a subject of the plan as the viewer reads it.
 * @typedef {{ subject: Subject, key: string, support: "established" | "short" | "hypothetical" | "undetermined", why: string, liveness: Liveness, added_by: string, added_at: string,
 *             determined_since?: DeterminedSince[], escalation?: EscalationRead | null }} SubjectView
 */
/** R40: a started option's action that continues while the plan is paused. @typedef {{ option: string, action: string, state: unknown }} RunningAction */
/** R40: a determined matter's escalation that continues while the plan is paused. @typedef {{ subject: Subject, escalation: string, state: string, stage: number | null | undefined }} RunningEscalation */
/** R40: what a paused plan set running. @typedef {{ actions: RunningAction[], escalations: RunningEscalation[] }} Running */
/** R40: a paused plan's pause. @typedef {{ since: string, by: string, reason: string | null, look_again: string | null, running: Running, says: string }} PauseView */
/** R6, R13: a disposition of the option. @typedef {{ disposition: Disposition | undefined, reason: string | null, author: string, at: string }} DispositionView */
/** R9: a revision of the option. @typedef {{ rev: number, fields: SeenFields, reason: string | null, author: string, at: string }} RevisionView */
/** R6, R18: the action a started option created, with its lifecycle state. @typedef {{ id: string, state: unknown, started_by: string | null, started_at: string | null }} ActionView */
/** R6: what filings makes available for a legal option's determined matter, or undetermined. @typedef {{ determination: string, available?: unknown, state?: "undetermined", says?: string }} AvailableView */
/**
 * R6, R8, R35: an option as the viewer reads it.
 * @typedef {SeenFields & { id: string, disposition: Disposition, dispositions: DispositionView[], revisions: RevisionView[],
 *             subjects_liveness: { key: string, liveness: Liveness }[], says?: string, added_by: string, added_at: string,
 *             proposal: string | null, reminders: ChosenReminder[] | null, disclosure?: string, origin?: Origin,
 *             action?: ActionView | null, available?: AvailableView[] }} OptionView
 */
/**
 * R14–R16, R38: a phase as the viewer reads it, with when it starts and its checkpoint.
 * @typedef {Phase & { started: boolean, started_at: string | null, earliest: string | null, checkpoint_due: string | null,
 *             judgement: HeldJudgement | null, leads_to?: string[], duty_start?: DutyStartRead }} PhaseView
 */
/** R14: an earlier version of a scenario. @typedef {{ version: number, name: string, set_by: string, set_at: string }} ScenarioVersion */
/**
 * R14, R39: a scenario as the viewer reads it.
 * @typedef {{ scenario: number, version: number, versions: number, name: string, set_by: string, set_at: string,
 *             set_aside: SetAside | null, phases: PhaseView[], history: ScenarioVersion[] }} ScenarioView
 */
/**
 * R19, R48: a check, with its reason; it informs and changes nothing.
 * @typedef {{ check: string, option?: string, date?: string, state?: "undetermined", says: string, scenario?: number,
 *             phase?: string, start?: string | null, outcomes?: Judgement[], informs?: string }} PlanCheck
 */
/** R6 (T45): a decision of the plan's history. @typedef {{ decision: string, options?: string[], scenario?: number | undefined, option?: string | undefined, reason: string | null, look_again?: string | null, by: string, at: string }} Decision */
/**
 * R6: the plan as the record stands.
 * @typedef {{ ok: true, id: string, project: string, title: string, state: PlanState, opened_by: string, opened_at: string,
 *             closed?: ClosedView, close_note_prompt?: { key: string, en: string }, pause: PauseView | null, as_of: string,
 *             work_kinds: WorkKindsRead, subjects: SubjectView[], removed_subjects: SubjectItem[], offers: MatterOffers[],
 *             options: OptionView[], proposals: ProposalView[], planning_runs: { run: string, proposals: ProposalView[] }[],
 *             scenarios: ScenarioView[], checks: PlanCheck[], marks: MarkView[], history: HistoryEntry[], decisions: Decision[],
 *             out_of_view?: true }} PlanRead
 */
/**
 * R18: what an action document is composed from: the option's fields, the action's kind as asked, the plan's project,
 * the plan and option, the contact's member id, whether it asserts a breach, the premise override, and the instant.
 * @typedef {{ fields: OptionFields, kind: unknown, project?: string | null, plan: string, option: string, contact: string | null,
 *             breach: boolean, override: PremiseOverride | null, at: string }} ActionDocumentArgs
 */
/**
 * The module's ops, by name (K3, K671), each answering its act's or read's answer.
 * @typedef {Object} ActionPlansOps
 * @property {() => Answer<PlanOpened>} planopen
 * @property {() => Answer<SubjectChanged>} plansubjectadd
 * @property {() => Answer<SubjectChanged>} plansubjectremove
 * @property {() => Answer<PlanRead>} plan
 * @property {() => Answer<PlansPage>} plans
 * @property {() => Answer<OptionAdded>} optionadd
 * @property {() => Answer<OptionRevised>} optionrevise
 * @property {() => Promise<Answer<ProposalMade>>} optionpropose
 * @property {() => Answer<OptionAdded>} optionadopt
 * @property {() => Answer<OptionsDisposed>} optiondispose
 * @property {() => Answer<ScenarioSet>} scenarioset
 * @property {() => Answer<CheckpointRecorded>} checkpointrecord
 * @property {() => Answer<OptionStarted | StartPreview> | null} optionstart
 * @property {() => Answer<OptionStarted | StartPreview> | null} optionstartpreview
 * @property {() => Answer<PlanClosed>} planclose
 * @property {() => Answer<PlanProposals>} planproposals
 * @property {() => Answer<ScenarioMoved>} scenariosetaside
 * @property {() => Answer<ScenarioMoved>} scenariorestore
 * @property {() => Answer<PlanPaused>} planpause
 * @property {() => Answer<PlanPaused>} planresume
 * @property {() => Promise<Answer<PlanAsked> | OpenAnswer>} planask
 */
/** R43: the response that caused a mark. @typedef {{ action: string, ord: number }} MarkCause */
/** R43: a mark as written. @typedef {{ kind: MarkKind, why: string, option?: string, scenario?: number, phase?: string, routes?: string[] }} Mark */
/** R43: a mark as `normMark` writes it from a mark `markFault` passed, each member as the caller handed it. @typedef {{ kind: unknown, why: unknown, option?: unknown, scenario?: number, phase?: unknown, routes?: unknown[] }} MarkWrite */
/** R43: a mark's label: machine work, by the plan's re-examination. @typedef {{ machine_work: true, by: string, says: string }} MarkLabel */
/** R43: a mark as the plan's read answers it. @typedef {Mark & { cause: MarkCause | null, at: string, label: MarkLabel }} MarkView */
/** R40: a plan's current pause. @typedef {{ seq: number, since: string, by: string, reason: string | null, look_again: string | null }} PauseHeld */
/** R38: a recorded transition of a duty occurrence, as a phase's start reads it. @typedef {{ state: string, as_of: string, at: string, cause: string, by: string }} DutyTransitionRead */
/**
 * R38: what a phase's duty start read: the duty and occurrence asked, the state asked, the occurrence's state, whether
 * it holds and since when, and, once an occurrence is read, its trigger, due, where its state was read from, the
 * transition, why, its derivation and question; or what could not be read.
 * @typedef {{ duty: string, occurrence: string | null, state_asked: DutyState | undefined, state: string | null | undefined,
 *             holds: boolean, since: string | null, says?: string, trigger?: OccTrigger, due?: OccDue,
 *             read_from?: "recorded" | "derived", transition?: DutyTransitionRead, why?: string | Reason | undefined,
 *             derivation?: Derivation | undefined, question?: string }} DutyStartRead
 */

export { ACTION_PLANS_SCHEMA, ACTION_PLANS_TABLES } from "./schema.mjs";
export { ACTION_PLAN_CHECKS, PLAN_WORDS } from "./checks.mjs";
export { CATEGORIES, DISPOSITIONS, WORK_KINDS, REFUSED_KEYS, TIERS, JUDGEMENTS, DUTY_STATES, PLAN_STATES, OFFER_KINDS,
         MARK_KINDS } from "./values.mjs";

/** R1, R8: an inquiry still open is live; these states are closed. (`published` is read, never entered.) @type {readonly string[]} */
export const CLOSED_INQUIRY_STATES = Object.freeze(["concluded", "dismissed", "divided", "published"]);
/** R32: the disclosure every machine proposal, and every option adopted from one, answers.
 *  @param {unknown} run @param {unknown} skill @returns {string} */
export const DISCLOSURE = (run, skill) => localize("action-plans.suggested_assistant_machine", "Suggested by the assistant (machine work) in run {run}, under skill version {skill}. It is not the team's decision; it becomes an option only when a member adopts it.", { run: String(run), skill: String(skill ?? "undetermined") });
const PROPOSAL_SAYS = localize("action-plans.proposal_option_stored", "this is a proposal, not an option: it is stored apart from the plan's options and becomes one only when a member adopts it, in their own words for any reason the plan asks.");
const CHECK_SAYS = localize("action-plans.check_informs_refuses", "a check informs; it never refuses or changes anything.");
/* R41: the offers' default words, which a member may change when adopting one; the surface's keyed sentences are the
   design stream's (`plan.offer.document_infraction`, `plan.offer.chance_to_fix`). */
const OFFER_WORDS = Object.freeze({
  document_infraction: Object.freeze({ summary: localize("action-plans.summary.document_infraction", "Document the infraction"), category: "other", key: "plan.offer.document_infraction" }),
  chance_to_fix: Object.freeze({ summary: localize("action-plans.summary.offer_chance_fix", "Offer the chance to fix it"), category: "mitigation", key: "plan.offer.chance_to_fix" }),
});
/* R20, R47: the closing note's prompt, its key and words.json's words for it, read by key (DEC-194). */
const CLOSE_NOTE_PROMPT = Object.freeze({ key: "plan.close.lessons", en: PLAN_WORDS["plan.close.lessons"] });
/* R46 (b): what the look-again read says when no zone is held. */
const LOOK_AGAIN_UNDETERMINED = word("action-plans.time_zone_held");
/* R48: what a date check says when no zone is held. */
const DAY_UNDETERMINED = word("action-plans.time_zone_held_place");
/* R40: what a paused plan's read says of it. */
const PAUSED_SAYS = localize("action-plans.plan_paused_set", "the plan is paused: what it set running continues (its actions' dates, escalations and watches), and its own checkpoints are not due until it is resumed. Every act stays open to members.");
/* R37: the preview's own mode of R18's path, and what it says. */
const PREVIEW = Symbol("action-plans start preview");
const PREVIEW_SAYS = localize("action-plans.preview_starting_option", "a preview of starting this option: what the action would be, the matters it would rest on and the reminders it would set. Nothing was written: no action, no id, no reminder.");
/* R51: the skill version and bounds a member's planning run is opened under (a planning run: no search, ai-runs R46). */
const ASK_SKILL = "planning@1";
const ASK_BOUNDS = Object.freeze([Object.freeze({ bound: "proposals", allowed: 20 }),
                                  Object.freeze({ bound: "wallclock", allowed: 600000 })]);
const DAY_MS = 86400000;
const ACT = Symbol("action-plans act");
/* R35: marks a liveness whose successor was withheld; never answered. */
const WITHHELD = Symbol("action-plans withheld");
/** @type {{ readonly [grade: string]: number }} */
const GRADE_RANK = Object.freeze({ A: 0, B: 1, C: 2, D: 3 });
/* Terms: the axes of a project's bar a determined subject's findings are measured on, and the rank a grade `in`
   GRADE_RANK always has. */
/** @type {readonly ("capture" | "connection")[]} */
const BAR_AXES = ["capture", "connection"];
const NO_RANK = "a grade in GRADE_RANK has its rank";
/* An act of a machine or an unstamped author is refused by its member check, which answers a refusal for every one. */
const MACHINE_REFUSED = "a machine's act is refused";
/** A phase's start as an object, read member by member: `plan_start` names none of `PhaseStarts`' members. @type {Readonly<PhaseStarts>} */
const NO_STARTS = Object.freeze({});
/** A dispose entry that names no reminders. @type {Readonly<RemindersBy>} */
const NO_REMINDERS = Object.freeze({});
/* promotion's step context, read as `c.head.type` and `c.pkg[ACT]` read it: a member of an object or a function, and
   nothing of any other value. */
/** @param {unknown} head promotion's head row of the bundle @returns {unknown} */
const headTypeOf = (head) => ((typeof head === "object" || typeof head === "function") && head !== null && "type" in head ? head.type : undefined);
/** @param {unknown} pkg the package as its caller sent it @returns {unknown} */
const actMarkOf = (pkg) => ((typeof pkg === "object" || typeof pkg === "function") && pkg !== null && ACT in pkg ? pkg[ACT] : undefined);

/** A machine or unstamped author. @param {unknown} who @returns {boolean} */
const isMachine = (who) => str(who) === "" || isMachineIdentity(str(who));
/** A named member's stamp: an author that is not a machine's (`!isMachine`), so a non-empty string.
 *  @param {unknown} who @returns {who is string} */
const isNamed = (who) => !isMachine(who);
/** JSON this module wrote into its own tables, read back; `d` when there is none or it does not parse.
 *  @param {string | null | undefined} s @param {unknown} [d] @returns {unknown} */
const unjson = (s, d = null) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
/** @returns {string} */
const hex8 = () => { const b = new Uint8Array(4); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); };
/** @param {unknown} v @returns {number} */
const msOf = (v) => (typeof v !== "string" || !v ? NaN : /^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(`${v}T00:00:00Z`) : Date.parse(v));
/** @param {number} ms @returns {string} */
const iso = (ms) => stampInstant("second", ms);
/** An answer that is not a refusal: a value that is there, with no `ok` of false (`r && r.ok !== false`).
 *  @template T @param {T} r @returns {r is T & { readonly ok?: true }} */
const ok = (r) => !!r && (typeof r !== "object" || !("ok" in r) || r.ok !== false);
/* A value handed on or read as it is, its kind left unstated where a provider's stated kind cannot yet carry it (ARCH, "A
   conversion leaves unstated what a provider cannot yet take"): escalation's `escalationsFor`, actions' `actionCreate`
   and `actionRiskTier`, and clocks' `reminderSet` state their `ok` a boolean, so `ok` cannot narrow their answers to the
   answer this module reads or the refusal it hands on; the providers' factories state the whole promotion, where this
   module states only the services it uses (`PlansPromotion`); and record-core's `declarePurge` states a mutable list,
   where this module's tables are frozen. Each waits on that provider. */
/** @param v */
const unstated = (v) => v;
/* R1: a subject named by an act, with what its owner answered of it (`#subjects`). */
/** @param {InquirySubject} s @param {{ state: string }} f @returns {{ kind: "inquiry", s: InquirySubject, f: { state: string } }} */
const inquiryFact = (s, f) => ({ kind: "inquiry", s, f });
/** @template D @param {OutcomeSubject} s @param {D} d conformance's answer @returns {{ kind: "outcome", s: OutcomeSubject, d: D }} */
const outcomeFact = (s, d) => ({ kind: "outcome", s, d });
/** The id `record-core.allocId` minted. This module mints only the sequential prefix `PLN`, for which record-core R76
 *  never answers `MINT_EXHAUSTED`; were it to, the act throws and its transaction rolls back.
 *  @param {AllocatedId | MintExhausted} a @returns {string} */
const allocated = (a) => { if ("ok" in a) throw new Error(a.detail); return a.id; };
/** The SQL handle's `exec`, used where the handle is absent as the code always used it. */
const NO_SQL = "Cannot read properties of undefined (reading 'exec')";

export class ActionPlans {
  /* R44: the one reader of a plan's closing summary, `{module, fn}`. */
  /** @type {{ module: string, fn: CloseReader } | null} */
  #closeHolder = null;
  /* R51: the planning runs being opened by a member's ask right now, by plan, each a promise of its run id (or null), so
     two asks at once open one run. */
  /** @type {Map<string, Promise<string | null>>} */
  #asking = new Map(/** @type {[string, Promise<string | null>][]} none yet */ ([]));

  /** @param {ActionPlansParts} deps */
  constructor(deps) {
    this.record = deps.record;
    this.membership = deps.membership;
    this.promotion = deps.promotion;
    /** @type {SqlHandle | undefined} the storage's SQL handle; absent where no storage was handed in */
    this.sql = deps.storage ? deps.storage.sql : undefined;
    this.deps = deps;
    /** @type {PlansClock} */
    this.now = deps.now || (() => stampInstant("second"));
  }

  /* The providers, reached when first needed (layers 5–9). */
  /** @returns {LegEarning} */
  get legEarning() { return this.#dep(this.deps.legEarning, "legEarning"); }
  /** @returns {Strength} */
  get strength() { return this.#dep(this.deps.strength, "strength"); }
  /** @returns {BasisVersions} */
  get basisVersions() { return this.#dep(this.deps.basisVersions, "basisVersions"); }
  /** @returns {Conformance} */
  get conformance() { return this.#dep(this.deps.conformance, "conformance"); }
  /** @returns {Standards} */
  get standards() { return this.#dep(this.deps.standards, "standards"); }
  /** @returns {Actions} */
  get actions() { return this.#dep(this.deps.actions, "actions"); }
  /** @returns {ActionClocks} */
  get clocks() { return this.#dep(this.deps.clocks, "clocks"); }
  /** @returns {Escalation} */
  get escalation() { return this.#dep(this.deps.escalation, "escalation"); }
  /** @returns {Filings} */
  get filings() { return this.#dep(this.deps.filings, "filings"); }
  /** @returns {Duties} */
  get duties() { return this.#dep(this.deps.duties, "duties"); }
  /** @returns {AiRuns} */
  get aiRuns() { return this.#dep(this.deps.aiRuns, "aiRuns"); }
  /** The provider `deps` holds under `name`, made when it is a factory; `ProviderAbsent` when there is none.
   *  @template T @param {Given<T> | undefined} d @param {string} name @returns {T} */
  #dep(d, name) {
    /** @type {T | null | undefined} */
    let v;
    try { v = typeof d === "function" ? /** @type {() => T} a provider's factory, as `deps` hands it */ (d)() : d; } catch { v = null; }
    if (!v) throw new ProviderAbsent(name);
    return v;
  }

  /** R27: the module's tables; run at creation, and safe to run again. @returns {void} */
  migrate() { migrateActionPlans(found(this.sql, NO_SQL)); }

  /** @param {string} qy @param {...unknown} a the bound values @returns {readonly Row[]} */
  #rows(qy, ...a) { return [...found(this.sql, NO_SQL).exec(qy, ...a)]; }
  /** @param {string} qy @param {...unknown} a the bound values @returns {Row | null} */
  #one(qy, ...a) { return this.#rows(qy, ...a)[0] || null; }
  /** @param {string} qy @param {...unknown} a the bound values @returns {void} */
  #exec(qy, ...a) { found(this.sql, NO_SQL).exec(qy, ...a); }
  /** @param {string} id @returns {string | null} */
  #text(id) { const f = this.record.readFile(id, "bundle.md"); return f && "text" in f && typeof f.text === "string" ? f.text : null; }
  /** @returns {number} */
  #nowMs() { return msOf(this.now()); }

  /* ===================================================================== *
   * READING THE PLAN'S ROWS (R6, R22: absent and unseen are one answer)
   * ===================================================================== */

  /** @param {unknown} project @param {unknown} viewer @returns {boolean} */
  #sees(project, viewer) { return viewer === null || viewer === undefined || this.membership.inSight(project, viewer); }

  /** @param {unknown} id @param {unknown} viewer @returns {PlanHead | null} */
  #plan(id, viewer) {
    if (typeof id !== "string" || !id) return null;
    const r = /** @type {PlanRow | null} this module's own `plans` row */ (this.#one(`SELECT * FROM plans WHERE plan_id=?`, id));
    if (!r || !this.#sees(r.project_id, viewer)) return null;
    return { id: r.plan_id, project: r.project_id, title: r.title, state: r.state, openedBy: r.opened_by,
             openedAt: r.opened_at, closedBy: r.closed_by ?? null, closedAt: r.closed_at ?? null,
             closeReason: r.close_reason ?? null };
  }
  /** @param {string} planId @param {{ all?: boolean }} [opts] @returns {HeldSubject[]} */
  #subjectsOf(planId, { all = false } = {}) {
    return /** @type {readonly SubjectRow[]} this module's own `plan_subjects` rows */ (this.#rows(`SELECT * FROM plan_subjects WHERE plan_id=? ${all ? "" : "AND removed_seq IS NULL"} ORDER BY seq, ord`, planId))
      .map((s) => ({ key: s.skey, subject: /** @type {Subject} the subject this module wrote */ (unjson(s.subject_json, {})), addedBy: s.added_by, addedAt: s.added_at,
                     removedSeq: s.removed_seq ?? null }));
  }
  /** @param {string} planId @returns {HeldOption[]} */
  #options(planId) {
    return /** @type {readonly OptionRow[]} this module's own `plan_options` rows */ (this.#rows(`SELECT * FROM plan_options WHERE plan_id=? ORDER BY ord`, planId)).map((o) => ({
      id: o.option_id, ord: o.ord, fields: /** @type {OptionFields} the fields this module wrote */ (unjson(o.fields_json, {})), disposition: o.disposition,
      reminders: /** @type {ChosenReminder[] | null} the reminders this module wrote */ (unjson(o.reminders_json, null)), chosenBy: o.chosen_by ?? null, proposal: o.proposal_id ?? null,
      createdBy: o.created_by, createdAt: o.created_at, action: o.action_id ?? null, startedBy: o.started_by ?? null,
      startedAt: o.started_at ?? null }));
  }
  /** @param {string} planId @param {unknown} optionId @returns {HeldOption | null} */
  #option(planId, optionId) {
    return typeof optionId === "string" ? this.#options(planId).find((o) => o.id === optionId) || null : null;
  }
  /** @param {string} planId @returns {HeldScenario[]} */
  #scenarios(planId) {
    const rows = /** @type {readonly ScenarioRow[]} this module's own `plan_scenarios` rows */ (this.#rows(`SELECT * FROM plan_scenarios WHERE plan_id=? ORDER BY scenario, version`, planId));
    /** @type {Map<number, HeldScenario>} */
    const out = new Map(/** @type {[number, HeldScenario][]} none yet */ ([]));
    for (const r of rows) out.set(r.scenario, { scenario: r.scenario, version: r.version, name: r.name,
      phases: /** @type {Phase[]} the phases this module wrote */ (unjson(r.phases_json, [])), author: r.author, at: r.at, versions: (out.get(r.scenario)?.versions ?? 0) + 1 });
    return [...out.values()];
  }
  /** @param {string} planId @param {number} scenario @param {number} version @returns {Map<string, HeldJudgement>} */
  #judgements(planId, scenario, version) {
    return new Map(/** @type {readonly CheckpointRow[]} this module's own `plan_checkpoints` rows */ (this.#rows(`SELECT * FROM plan_checkpoints WHERE plan_id=? AND scenario=? AND version=?`,
      planId, scenario, version)).map((j) => [j.phase, { judged: j.judged, note: j.note ?? null, author: j.author, at: j.at }]));
  }
  /** @param {string} planId @returns {HistoryEntry[]} */
  #history(planId) {
    return /** @type {readonly HistoryRow[]} this module's own `plan_history` rows */ (this.#rows(`SELECT * FROM plan_history WHERE plan_id=? ORDER BY seq`, planId))
      .map((h) => ({ .../** @type {LogEntry} the entry this module wrote */ (unjson(h.entry_json, {})), seq: h.seq, kind: h.kind, author: h.author, at: h.at, reason: h.reason ?? null }));
  }

  /* ===================================================================== *
   * THE FACTS OF A SUBJECT (Terms, R1, R5, R8), read through their owners
   * ===================================================================== */

  /* An inquiry the viewer may see: its state; null when absent, unseen or not an inquiry. */
  /** @param {unknown} id @param {PlanViewer | undefined} viewer @returns {{ state: string } | null} */
  #inquiryFacts(id, viewer) {
    const h = typeof id === "string" ? this.record.head(id) : null;
    if (!h || normalizeType(h.type) !== "inquiry") return null;
    if (viewer !== null && viewer !== undefined && !this.membership.inSight(id, viewer)) return null;
    return { state: h.currentState };
  }
  /** @param {string} id @param {string} project @returns {boolean} */
  #inquiryOfProject(id, project) {
    const list = this.legEarning.projectsDrawingOn(id) || [];
    return list.includes(project);
  }
  /** @param {unknown} id @param {PlanViewer | undefined} viewer */
  #determination(id, viewer) {
    const d = typeof id === "string" && id ? this.conformance.determinationRead({ id, viewer }) : null;
    return ok(d) ? d : null;
  }

  /** Terms: a subject's support, with why. `established` and `short` for a determined subject (each finding's frozen
   *  pair against the project's bar, per declared axis); `hypothetical` for a suspected one.
   *  @param {Subject} s @param {string} project @param {PlanViewer | undefined} viewer @returns {Support} */
  #support(s, project, viewer) {
    /* K5131: a question the plan's project has concluded (its stance there, basis-versions R18, R22; its own state stays open) is still a
       suspected matter, but it is not described as open. */
    if (s.kind === "inquiry") return this.basisVersions.conclusionOf(project, s.inquiry, viewer)
      ? { support: "hypothetical", why: localize("action-plans.why.suspected_matter_concluded", "a suspected matter: a question concluded in this project, not yet a determination") }
      : { support: "hypothetical", why: localize("action-plans.why.suspected_matter_inquiry", "a suspected matter: an inquiry still open, not a determination") };
    const d = this.#determination(s.determination, viewer);
    if (!d) return { support: "undetermined", why: localize("escalation.determination_answer_reader", "the determination does not answer to this reader") };
    /* R35: what conformance withheld (its R24) is not measured by its absence; support is never computed over the
       visible findings alone. */
    if (d.out_of_view === true)
      return { support: "short", why: localize("action-plans.why.finding_determination_rests", "a finding the determination rests on is not one you may see, so it is not shown to meet the project's bar") };
    const bar = this.strength.projectBar(project) || {};
    const axes = BAR_AXES.filter((a) => { const b = bar[a]; return typeof b === "string" && b in GRADE_RANK; });
    if (!axes.length) return { support: "established", why: localize("action-plans.why.determined_project_declares", "determined; the project declares no bar, so nothing is measured against one") };
    const findings = Array.isArray(d.findings) ? d.findings : [];
    for (const f of findings) {
      for (const a of axes) {
        const fa = f && f.frozen ? f.frozen[a] : null;
        const g = fa ? fa.grade : null;
        /* a grade is a letter; `in` reads the key a string names (no other kind of grade is ever frozen) */
        if (!(typeof g === "string" && g in GRADE_RANK))
          return { support: "short", why: localize("action-plans.why.finding_grade_graded", "a finding's {first} grade is not graded, so it is not shown to meet the project's bar ({first_2} {bar})", { first: String(a), first_2: String(a), bar: String(bar[a]) }) };
        if (found(GRADE_RANK[g], NO_RANK) > found(GRADE_RANK[String(bar[a])], NO_RANK))
          return { support: "short", why: localize("action-plans.why.finding_grade_short", "a finding's {first} grade {grade} is short of the project's bar ({first_2} {bar})", { first: String(a), grade: String(g), first_2: String(a), bar: String(bar[a]) }) };
      }
    }
    return { support: "established", why: localize("action-plans.why.determined_finding_rests", "determined; every finding it rests on meets the project's bar on each declared axis") };
  }

  /** R8: a subject's liveness, derived when read; null for a subject the viewer may not see, which R35 withholds whole.
   *  A successor the viewer may not see is left out, the key with it (R35); `withheld` says so.
   *  @param {Subject} s @param {PlanViewer | undefined} viewer @returns {Liveness | WithheldLiveness | null} */
  #liveness(s, viewer) {
    if (s.kind === "inquiry") {
      const f = this.#inquiryFacts(s.inquiry, viewer);
      if (!f) return null;
      return CLOSED_INQUIRY_STATES.includes(f.state) ? { state: "closed", inquiry_state: f.state } : { state: "live" };
    }
    const d = this.#determination(s.determination, viewer);
    if (!d) return null;
    if (d.live === true) return { state: "live" };
    if (typeof d.superseded_by !== "string") return { state: "superseded", successor: null };
    if (!this.#determination(d.superseded_by, viewer)) return { state: "superseded", [WITHHELD]: true };
    return { state: "superseded", successor: d.superseded_by };
  }

  /* R35: one read's sight of the objects a plan names, asked once each. `subject(s)` and `action(id)` answer whether the
     viewer may see it; `field(f)` is an option's fields with every unseen subject withheld whole (its `subjects`, an
     `enforces` naming one); `phases(ps)` drops a `when_subject` naming one; `withheld` is set whenever anything is. */
  /** @param {PlanViewer | undefined} viewer @returns {Sight} */
  #sight(viewer) {
    /** @type {Map<string, boolean>} */
    const memo = new Map(/** @type {[string, boolean][]} none yet */ ([]));
    /** @param {string} k @param {() => unknown} f @returns {boolean} */
    const ask = (k, f) => { if (!memo.has(k)) memo.set(k, !!f()); return found(memo.get(k), "an answer asked once is held"); };
    /** @type {Sight} */
    const v = {
      withheld: false,
      subject: (s) => {
        const seen = !s || typeof s !== "object" ? true : ask(`s:${subjectKey(s)}`, () => (s.kind === "inquiry"
          ? this.#inquiryFacts(s.inquiry, viewer) : this.#determination(s.determination, viewer)));
        if (!seen) v.withheld = true;
        return seen;
      },
      action: (id) => ask(`a:${id}`, () => ok(this.actions.actionRead({ id, viewer }))),
      subjects: (list) => (Array.isArray(list) ? list.filter((s) => v.subject(s)) : list),
      fields: (f) => {
        if (!isObj(f)) return f;
        /** @type {SeenFields} */
        const out = { ...f, subjects: v.subjects(f.subjects) };
        if (out.enforces && out.enforces.subject && !v.subject(out.enforces.subject)) delete out.enforces;
        return out;
      },
      duty: (id) => {
        const seen = ask(`d:${id}`, () => { const r = this.duties.readDuty({ dutyId: id, viewer: dutyViewer(viewer) }); return ok(r) && r.found === true; });
        if (!seen) v.withheld = true;
        return seen;
      },
      phases: (ps) => (Array.isArray(ps) ? ps.map((ph) => {
        if (!isObj(ph) || !isObj(ph.starts)) return ph;
        if (ph.starts.when_subject && !v.subject(ph.starts.when_subject)) {
          const { when_subject, ...starts } = ph.starts;
          return { ...ph, starts };
        }
        /* R35, R38: an obligation the viewer may not see is withheld whole, as an unseen matter is. */
        if (ph.starts.when_duty && !v.duty(ph.starts.when_duty.duty)) {
          const { when_duty, ...starts } = ph.starts;
          return { ...ph, starts };
        }
        return ph;
      }) : ps),
    };
    return v;
  }

  /* ===================================================================== *
   * THE SHARED REFUSALS OF AN ACT
   * ===================================================================== */

  /** R1, R4, R20, R24: the plan's own acts are a named member's. @param {unknown} author @returns {Refusal | null} */
  #member(author) { return isMachine(author) ? machineCannotPlan() : null; }
  /** R9, R11: an option is added, revised or adopted by a named member. @param {unknown} author @returns {Refusal | null} */
  #optionMember(author) {
    /* DEC-49 REGION is-option-member */
    if (isMachine(author))
      return refusal("MACHINE_CANNOT_ADD_OPTION", "an option is added, revised or adopted by a named member; a machine "
        + "proposes (op=optionpropose) and never adds. Nothing was written.");
    /* END DEC-49 REGION is-option-member */
    return null;
  }
  /* NO_SUCH_PLAN, PLAN_CLOSED and the joined fence, in that order; `{p}` or a refusal. */
  /** @param {unknown} id @param {unknown} author @param {PlanViewer | undefined} viewer @param {string} act @returns {OpenPlan} */
  #openPlan(id, author, viewer, act) {
    const p = this.#plan(id, viewer);
    if (!p) return { r: noSuchPlan(id) };
    if (p.state === "closed") return { r: refusePlanClosed(p.id) };
    const fence = this.membership.projectAuthority(p.project, author, "joined", act);
    if (fence) return { r: fence };
    return { p };
  }

  /** R1, R3, R4: the subjects named, judged stage by stage across the list (malformed, unseen, of the project, live,
   *  free), so two faults at once answer the earlier code. `{items: [{subject, key}]}` or a refusal.
   *  @param {string} project @param {unknown} list @param {PlanViewer | undefined} viewer @param {{ plan?: string | null }} [opts] */
  #subjects(project, list, viewer, { plan = null } = {}) {
    if (!isList(list) || !list.length || list.length > SUBJECTS_MAX)
      return refuseNoSubject(`a plan is about 1 to ${SUBJECTS_MAX} matters. Nothing was written.`,
        isList(list) ? list.length : null);
    /** @type {SubjectItem[]} */
    const items = [];
    /** @type {Set<string>} */
    const keys = new Set();
    for (let i = 0; i < list.length; i++) {
      const s = normSubject(list[i]);
      if (!s)
        return refuseMalformed(localize("action-plans.index.matter_is_neither", "matter {i} is neither {kind: inquiry, inquiry} nor {kind: outcome, determination, standard}. Nothing was written.", { i }), i);
      const key = subjectKey(s);
      if (keys.has(key))
        return refuseMalformed(localize("action-plans.index.matter_named_twice", "matter {i} is named twice. Nothing was written.", { i }), i);
      keys.add(key);
      items.push({ subject: s, key });
    }
    /* each subject with what its owner answered of it, in the list's order */
    const facts = [];
    for (const [i, item] of items.entries()) {
      const s = item.subject;
      if (s.kind === "inquiry") {
        const f = this.#inquiryFacts(s.inquiry, viewer);
        if (!f) return refuseNoSuchInquiry(s.inquiry, { index: i });
        facts.push(inquiryFact(s, f));
      } else {
        const d = this.#determination(s.determination, viewer);
        if (!d) return noSuchDetermination(s.determination, { index: i });
        if (!(Array.isArray(d.outcomes) ? d.outcomes : []).some((o) => o && o.standard === s.standard))
          return refuseMalformed(`matter ${i} names a standard that determination does not measure. Nothing was written.`, i);
        facts.push(outcomeFact(s, d));
      }
    }
    for (const [i, x] of facts.entries()) {
      const mine = x.kind === "inquiry" ? this.#inquiryOfProject(x.s.inquiry, project) : x.d.project === project;
      /* DEC-49 REGION is-subject-of-project */
      if (!mine)
        return refusal("SUBJECT_NOT_OF_PROJECT", x.kind === "inquiry"
          ? `matter ${i}: the project does not draw on that question. Nothing was written.`
          : `matter ${i}: that determination was made by another project. Nothing was written.`, { index: i });
      /* END DEC-49 REGION is-subject-of-project */
    }
    for (const [i, x] of facts.entries()) {
      const live = x.kind === "inquiry" ? !CLOSED_INQUIRY_STATES.includes(x.f.state) : x.d.live === true;
      /* DEC-49 REGION is-subject-live */
      if (!live)
        return refusal("SUBJECT_NOT_LIVE", x.kind === "inquiry"
          ? `matter ${i}: the question is ${x.f.state}, no longer open. Nothing was written.`
          : `matter ${i}: the determination has been superseded. Nothing was written.`,
          { index: i, ...(x.kind === "outcome" ? { superseded_by: this.#determination(x.d.superseded_by, viewer) ? x.d.superseded_by : null } : {}) });
      /* END DEC-49 REGION is-subject-live */
    }
    for (const [i, item] of items.entries()) {
      const held = /** @type {{ plan_id: string } | null} this module's own `plan_subjects` row */ (this.#one(`SELECT s.plan_id FROM plan_subjects s JOIN plans p ON p.plan_id = s.plan_id
                              WHERE s.skey=? AND s.removed_seq IS NULL AND p.project_id=? AND p.state<>'closed'
                              ORDER BY s.plan_id LIMIT 1`, item.key, project));
      /* DEC-49 REGION is-subject-free */
      if (held)
        return refusal("SUBJECT_IN_ACTIVE_PLAN", localize("action-plans.index.matter_i_is_already_in", "matter {i} is already in the open plan {plan_id} of this project. Nothing was written.", { i: String(i), plan_id: String(held.plan_id) }), { index: i, plan: held.plan_id, ...(plan && held.plan_id === plan ? { this_plan: true } : {}) });
      /* END DEC-49 REGION is-subject-free */
    }
    /** @type {{ items: SubjectItem[], ok?: undefined }} */
    const named = { items };
    return named;
  }

  /** R9, R10, R12: an option's fields, judged in R9's order after the act's own refusals. `{fields}` or a refusal.
   *  @param {OptionFieldArgs} a @param {PlanHead} p @param {PlanViewer | undefined} viewer */
  #optionFields(a, p, viewer) {
    const summary = typeof a.summary === "string" ? a.summary.trim() : "";
    /* DEC-49 REGION is-option-summary */
    if (!summary || summary.length > SUMMARY_MAX)
      return refusal("OPTION_NO_SUMMARY", `an option has a summary of 1 to ${SUMMARY_MAX} characters. Nothing was written.`,
        { max: SUMMARY_MAX });
    /* END DEC-49 REGION is-option-summary */
    const detail = a.detail === undefined || a.detail === null ? null : String(a.detail);
    /* DEC-49 REGION is-option-detail */
    if (detail !== null && detail.length > DETAIL_MAX)
      return refusal("OPTION_DETAIL_TOO_LONG", `an option's detail is at most ${DETAIL_MAX} characters; this is `
        + `${detail.length}. Nothing was written.`, { max: DETAIL_MAX, length: detail.length });
    /* END DEC-49 REGION is-option-detail */
    /* DEC-49 REGION is-option-category */
    if (!isIn(CATEGORIES, a.category))
      return refusal("CATEGORY_UNKNOWN", `a category is one of ${CATEGORIES.join(", ")}. Nothing was written.`,
        { categories: CATEGORIES });
    /* END DEC-49 REGION is-option-category */
    const category = a.category;
    /** @type {Map<string, Subject>} */
    const held = new Map(this.#subjectsOf(p.id).map((s) => [s.key, s.subject]));
    const named = isList(a.subjects) ? a.subjects : [];
    /** @type {Subject[]} */
    const subjects = [];
    /** @type {unknown} */
    let foreign = null;
    for (const x of named) {
      const s = typeof x === "string" ? held.get(x) : normSubject(x);
      if (!s || !held.has(subjectKey(s))) { foreign = x; break; }
      if (!subjects.some((y) => subjectKey(y) === subjectKey(s))) subjects.push(s);
    }
    /* DEC-49 REGION is-option-subject */
    if (!subjects.length || foreign !== null)
      return refusal("OPTION_NO_SUBJECT", foreign !== null ? "the option names a matter the plan is not about. Nothing was written."
        : "an option serves at least one of the plan's matters. Nothing was written.");
    /* END DEC-49 REGION is-option-subject */
    /** @type {Addressee | null} */
    let addressee = null;
    if (a.addressee !== undefined && a.addressee !== null) {
      /* DEC-49 REGION is-option-addressee */
      const empty = addresseeEmptyFields(a.addressee);
      if (empty.length)
        return refusal("ADDRESSEE_INCOMPLETE", localize("action-plans.index.addressee_left_part_empty", "an addressee's {empty} was left empty; state it. Nothing was written.",
          { empty: empty.join(" and ") }), { empty });
      if (!addresseeArm(a.addressee))
        return refusal("ADDRESSEE_REFUSED", "an addressee is {state: named, kind?: office, role, body}, {state: named, "
          + "kind: press | organisation | group, role, organisation} or {state: audience, description}; never a private "
          + "individual. Nothing was written.");
      /* END DEC-49 REGION is-option-addressee */
      addressee = addresseeOf(a.addressee);
    }
    /** @type {RegulatedDate[]} */
    const dates = [];
    if (a.dates !== undefined && a.dates !== null) {
      const list = isList(a.dates) ? a.dates : null;
      const bad = !list || list.length > DATES_MAX
        || list.some((d) => !isObj(d) || !isDay(d.date) || !isLine(d.basis, NOTE_MAX));
      /* DEC-49 REGION is-option-date */
      if (bad)
        return refusal("DATE_REFUSED", localize("action-plans.index.regulated_dates_list", "regulated dates are a list of at most {max} {date: YYYY-MM-DD, basis}, each basis naming the statute, order or commitment that sets it. Nothing was written.", { max: DATES_MAX }));
      /* END DEC-49 REGION is-option-date */
      /* every date was judged above; each is read as it was judged */
      for (const d of list) if (isObj(d) && isDay(d.date) && isLine(d.basis, NOTE_MAX)) dates.push({ date: d.date, basis: d.basis });
    }
    const t = a.tier;
    const given = t !== undefined && t !== null;
    const tier = !given ? undefined : /^[123]$/.test(String(t)) ? Number(t) : t;
    /* DEC-49 REGION is-option-tier */
    if ((given && a.category !== "legal") || (given && !isIn(TIERS, tier)))
      return refusal("TIER_REFUSED", a.category !== "legal" ? "a tier is stated only on a legal option. Nothing was written."
        : "a tier is 1, 2, 3 or undetermined. Nothing was written.", { tiers: TIERS });
    /* END DEC-49 REGION is-option-tier */
    const lobbying = a.lobbying === true;
    /** @type {Enforces | null} */
    let enforces = null;
    if (a.enforces !== undefined && a.enforces !== null) enforces = this.#enforces(a.enforces, held, viewer);
    /* DEC-49 REGION is-lobbying-enforces */
    if ((lobbying && !enforces) || (a.enforces !== undefined && a.enforces !== null && !enforces))
      return refusal("LOBBYING_NO_REQUIREMENT", "an option marked lobbying names, in enforces, the standard you can read or "
        + "the determined matter of the plan whose requirement it seeks enforced or restored. Nothing was written.");
    /* END DEC-49 REGION is-lobbying-enforces */
    const keys = refuseKeys(a);
    if (keys) return keys;
    /* a legal option's tier passed the check above when one was given (so it is one of TIERS), else it reads undetermined */
    /** @type {{ fields: OptionFields, ok?: undefined }} */
    const judged = { fields: { summary, detail, category, subjects, addressee, dates,
                               tier: category === "legal" ? (isIn(TIERS, tier) ? tier : "undetermined") : null, lobbying, enforces } };
    return judged;
  }
  /* R12: `enforces` names a standard the reader can read, or a determined subject of the plan; null otherwise. */
  /** @param {unknown} x @param {Map<string, Subject>} held @param {PlanViewer | undefined} viewer @returns {Enforces | null} */
  #enforces(x, held, viewer) {
    if (typeof x === "string" && held.has(x)) {
      const h = found(held.get(x), "Cannot read properties of undefined (reading 'kind')");
      return h.kind === "outcome" ? { subject: h } : null;
    }
    if (isObj(x)) {
      const s = normSubject(x);
      return s && s.kind === "outcome" && held.has(subjectKey(s)) ? { subject: s } : null;
    }
    if (typeof x !== "string" || !isToken(x)) return null;
    const r = this.standards.standardRead({ id: x, viewer });
    return ok(r) ? { standard: x } : null;
  }

  /* ===================================================================== *
   * THE WRITE (R2, R27): every act is one promotion of the plan's document through `promotion`
   * ===================================================================== */

  /** @returns {string} */
  #snap() { return `${this.now().replace(/[-:]/g, "").replace(/\.\d+/, "")}_${hex8()}`; }

  /** @param {PlanHead} p @param {EntryHead} entry @param {{ state?: PlanState, blurb: string }} how */
  #append(p, entry, { state, blurb }) {
    const head = this.record.head(p.id);
    const text = this.#text(p.id);
    if (!head || text === null) return noSuchPlan(p.id);
    const seq = logOf(text).length + 1;
    const next = appendEntry(text, { entry, seq, state, fromState: head.currentState, blurb });
    /* DEC-49 REGION is-plan-spliceable */
    if (next === null)
      return refusal("UNSPLICEABLE_PLAN", "the plan's document cannot be extended in place. Nothing was written.");
    /* END DEC-49 REGION is-plan-spliceable */
    const carried = (this.record.livePaths(p.id) || []).filter((x) => x !== "bundle.md").map((path) => {
      const f = found(this.record.readFile(p.id, path), "Cannot read properties of null (reading 'text')");
      return "text" in f && typeof f.text === "string" ? { path, text: f.text, sha256: f.sha256 }
        : { path, blobSha: "blobSha" in f ? f.blobSha : undefined, sha256: f.sha256, bytes: "bytes" in f ? f.bytes : undefined };
    });
    /** @type {FrontMap} */
    const fm = parseFm(next) || {};
    const r = this.promotion.promote({ bundleId: p.id, base: head.bundleSha, snapKey: this.#snap(), author: entry.author,
      files: [{ path: "bundle.md", text: next }, ...carried],
      meta: { object_type: ACTION_PLAN, title: fm.title, current_state: fm.current_state, prior_state: fm.prior_state ?? null,
              created: fm.created, last_updated: fm.last_updated },
      [ACT]: true });
    /** @type {{ ok: true, seq: number }} */
    const appended = { ok: true, seq };
    return r.ok ? appended : r;
  }

  /* ---- the registered step (promotion R39) ---- */

  /** R24, R27: a plan's document changes only through this module's acts, never by a machine, and its log only grows;
   *  a replay restores one as it was. R21: a project's `work_kinds`.
   *  @param {StepContext} c @returns {Refusal | RelayedRefusal | null} */
  check(c) {
    const type = normalizeType(c.promotedType);
    const headType = c.head ? normalizeType(headTypeOf(c.head)) : null;
    if (type === "project" || headType === "project") return this.#workKindsCheck(c);
    if (type !== ACTION_PLAN && headType !== ACTION_PLAN) return null;
    if (c.replay) return null;
    /* DEC-49 REGION is-plan-doc-member */
    if (isMachine(c.author))
      return refusal("MACHINE_CANNOT_WRITE_PLAN", "an action plan is written only by a member's act; a machine proposes "
        + "and never acts. Nothing was written.");
    /* END DEC-49 REGION is-plan-doc-member */
    /* DEC-49 REGION is-plan-doc-act */
    if (!c.pkg || actMarkOf(c.pkg) !== true)
      return refusal("PLAN_BY_ACT_ONLY", "an action plan changes only through its acts, so its log and its tables never "
        + "disagree. Nothing was written.");
    /* END DEC-49 REGION is-plan-doc-act */
    if (c.head) {
      const held = logSection(this.#text(c.bundleId)) || "";
      const now = logSection(c.bundleMd && c.bundleMd.text) || "";
      /* DEC-49 REGION is-plan-append-only */
      if (!now.startsWith(held))
        return refusal("PLAN_HISTORY_REWRITTEN", "an action plan's log is append-only. Nothing was written.");
      /* END DEC-49 REGION is-plan-append-only */
    }
    return null;
  }

  /** R21: a project document's `work_kinds`, from the vocabulary, set or changed by an owner only. A replay is not
   *  asked; a project's creation is its creator's, who becomes its owner in the same act.
   *  @param {StepContext} c @returns {Refusal | RelayedRefusal | null} */
  #workKindsCheck(c) {
    if (c.replay) return null;
    const mdFile = (c.files || []).find((f) => f && f.path === "bundle.md");
    const md = c.bundleMd && typeof c.bundleMd.text === "string" ? c.bundleMd.text
      : mdFile ? mdFile.text : undefined;
    /** @type {Obj | FrontMap} promotion's parsed front matter, or the document's own as record-grammar parses it */
    const next = (c.docFm && typeof c.docFm === "object" ? c.docFm : parseFm(md)) || {};
    /** @type {FrontMap} */
    const heldFm = c.head ? parseFm(this.#text(c.bundleId)) || {} : {};
    /** @param {unknown} v @returns {string | undefined} */
    const norm = (v) => JSON.stringify(v === undefined || v === null ? null : v);
    if (norm(next.work_kinds) === norm(heldFm.work_kinds)) return null;
    /* DEC-49 REGION is-work-kind-member */
    if (isMachine(c.author))
      return refusal("MACHINE_CANNOT_SET_WORK_KIND", "a project's kinds of work are set by an owner of the project; a "
        + "machine credential cannot set or change them. Nothing was written.");
    /* END DEC-49 REGION is-work-kind-member */
    const kinds = next.work_kinds;
    const bad = kinds !== undefined && kinds !== null
      && (!isList(kinds) || kinds.some((k) => !isIn(WORK_KINDS, k)));
    /* DEC-49 REGION is-work-kind-known */
    if (bad)
      return refusal("WORK_KIND_UNKNOWN", `work_kinds is a list drawn from ${WORK_KINDS.join(", ")}. Nothing was written.`,
        { kinds: WORK_KINDS });
    /* END DEC-49 REGION is-work-kind-known */
    if (c.head) {
      const fence = this.membership.projectAuthority(c.bundleId, c.author, "owner", "setting work_kinds");
      if (fence) return fence;
    }
    return null;
  }

  /** R27: the tables, projected from the promoted document in the promotion's transaction.
   *  @param {StepContext} c @returns {null} */
  project(c) {
    if (normalizeType(c.promotedType) !== ACTION_PLAN || !c.bundleMd || typeof c.bundleMd.text !== "string") return null;
    const id = c.bundleId, text = c.bundleMd.text;
    const log = logOf(text).filter((x) => !x.unreadable);
    const heldRow = /** @type {{ log_len: number } | null} this module's own `plans` row */ (this.#one(`SELECT log_len FROM plans WHERE plan_id=?`, id));
    const from = heldRow ? heldRow.log_len : 0;
    /* an entry with no seq reads as seq 0 in the comparison, as `null > from` does */
    for (const x of log.filter((y) => (y.seq ?? 0) > from)) this.#apply(id, /** @type {LoggedEntry} an entry of this module's own Plan Log */ (x));
    /** @type {FrontMap} */
    const fm = parseFm(text) || {};
    /* R40, R46 (a): the plan's state is its document's `current_state` (open, paused or closed), which each act writes
       with its Plan Log entry; it is never derived from the log. */
    this.#exec(`UPDATE plans SET state=?, log_len=? WHERE plan_id=?`, String(fm.current_state ?? "open"), log.length, id);
    return null;
  }

  /** @param {string} id @param {LoggedEntry} x @returns {void} */
  #apply(id, x) {
    const reason = typeof x.reason === "string" ? x.reason : null;
    const { seq, ...body } = x;
    this.#exec(`INSERT OR REPLACE INTO plan_history (plan_id, seq, kind, author, at, reason, entry_json) VALUES (?,?,?,?,?,?,?)`,
      id, seq, String(x.kind), String(x.author ?? ""), String(x.at ?? ""), reason, JSON.stringify(body));
    /** @param {SubjectItem} s @param {number} ord @returns {void} */
    const addSubject = (s, ord) => this.#exec(`INSERT OR REPLACE INTO plan_subjects (plan_id, seq, ord, skey, subject_json,
        added_by, added_at, removed_seq) VALUES (?,?,?,?,?,?,?,NULL)`, id, seq, ord, s.key, JSON.stringify(s.subject), x.author, x.at);
    switch (x.kind) {
      case "open":
        this.#exec(`INSERT OR REPLACE INTO plans (plan_id, project_id, title, state, opened_by, opened_at, log_len)
                       VALUES (?,?,?,?,?,?,0)`, id, String(x.project), String(x.title), "open", x.author, x.at);
        (x.subjects || []).forEach((s, i) => addSubject(s, i));
        break;
      case "subject_add": addSubject(/** @type {SubjectItem} a subject_add entry's own key and subject */ ({ key: x.key, subject: x.subject }), 0); break;
      case "subject_remove":
        this.#exec(`UPDATE plan_subjects SET removed_seq=? WHERE plan_id=? AND skey=? AND removed_seq IS NULL`, seq, id, x.key);
        break;
      case "option_add": {
        const ord = (/** @type {CountRow | null} this module's own count */ (this.#one(`SELECT COUNT(*) AS n FROM plan_options WHERE plan_id=?`, id)) || { n: 0 }).n;
        this.#exec(`INSERT OR REPLACE INTO plan_options (plan_id, option_id, ord, fields_json, disposition, proposal_id,
                       created_by, created_at) VALUES (?,?,?,?,'open',?,?,?)`,
          id, x.option, ord, JSON.stringify(x.fields), x.proposal ?? null, x.author, x.at);
        this.#exec(`INSERT OR REPLACE INTO plan_option_revisions (plan_id, option_id, rev, seq, fields_json, reason, author, at)
                       VALUES (?,?,1,?,?,NULL,?,?)`, id, x.option, seq, JSON.stringify(x.fields), x.author, x.at);
        if (x.proposal)
          this.#exec(`UPDATE plan_option_proposals SET adopted_option=?, adopted_by=?, adopted_at=? WHERE proposal_id=?`,
            x.option, x.author, x.at, x.proposal);
        break;
      }
      case "option_revise": {
        const rr = /** @type {{ r: number | null } | null} this module's own `plan_option_revisions` row */ (this.#one(`SELECT MAX(rev) AS r FROM plan_option_revisions WHERE plan_id=? AND option_id=?`, id, x.option));
        const rev = (rr ? rr.r : undefined) || 0;
        this.#exec(`UPDATE plan_options SET fields_json=? WHERE plan_id=? AND option_id=?`, JSON.stringify(x.fields), id, x.option);
        this.#exec(`INSERT OR REPLACE INTO plan_option_revisions (plan_id, option_id, rev, seq, fields_json, reason, author, at)
                       VALUES (?,?,?,?,?,?,?,?)`, id, x.option, rev + 1, seq, JSON.stringify(x.fields), reason, x.author, x.at);
        break;
      }
      case "dispose":
        for (const o of x.options || []) {
          const rem = x.disposition === "chosen" ? (x.reminders || NO_REMINDERS)[o] ?? [] : null;
          this.#exec(`UPDATE plan_options SET disposition=?, reminders_json=?, chosen_by=? WHERE plan_id=? AND option_id=?`,
            x.disposition, rem === null ? null : JSON.stringify(rem), x.disposition === "chosen" ? x.author : null, id, o);
        }
        break;
      case "scenario_set": {
        const vr = /** @type {{ v: number | null } | null} this module's own `plan_scenarios` row */ (this.#one(`SELECT MAX(version) AS v FROM plan_scenarios WHERE plan_id=? AND scenario=?`, id, x.scenario));
        const v = (vr ? vr.v : undefined) || 0;
        this.#exec(`INSERT OR REPLACE INTO plan_scenarios (plan_id, scenario, version, seq, name, phases_json, author, at)
                       VALUES (?,?,?,?,?,?,?,?)`, id, x.scenario, v + 1, seq, x.name, JSON.stringify(x.phases), x.author, x.at);
        break;
      }
      case "checkpoint":
        this.#exec(`INSERT OR REPLACE INTO plan_checkpoints (plan_id, scenario, version, phase, seq, judged, note, author, at)
                       VALUES (?,?,?,?,?,?,?,?,?)`, id, x.scenario, x.version, x.phase, seq, x.judged, x.note ?? null, x.author, x.at);
        break;
      case "start":
        this.#exec(`UPDATE plan_options SET action_id=?, started_by=?, started_at=? WHERE plan_id=? AND option_id=?`,
          x.action, x.author, x.at, id, x.option);
        break;
      case "close":
        this.#exec(`UPDATE plans SET closed_by=?, closed_at=?, close_reason=? WHERE plan_id=?`, x.author, x.at, reason, id);
        break;
      default: break;
    }
  }

  /* ===================================================================== *
   * THE ACTS
   * ===================================================================== */

  /** R1–R3: open a plan in a project, about one or more matters.
   *  @param {PlanOpenArgs} [args] @returns {Answer<PlanOpened>} */
  planOpen(args = {}) {
    const { project, subjects, title, author, viewer } = args;
    if (!isNamed(author)) return machineCannotPlan();
    /* DEC-49 REGION is-plan-titled */
    if (!isLine(title, TITLE_MAX))
      return refusal("PLAN_NO_TITLE", `a plan's title is 1 to ${TITLE_MAX} characters with no quotation mark, backslash `
        + "or line break. Nothing was written.", { max: TITLE_MAX });
    /* END DEC-49 REGION is-plan-titled */
    const h = typeof project === "string" && project ? this.record.head(project) : null;
    /* a head is read only for a project named by a non-empty string */
    if (h && typeof project === "string" && normalizeType(h.type) === "project") {
      const seen = this.membership.existenceAct(project, viewer);
      if (seen) return seen;
    }
    if (typeof project !== "string" || !h || normalizeType(h.type) !== "project" || !this.#sees(project, viewer))
      return noSuchProject(typeof project === "string" && project ? project : null);
    const fence = this.membership.projectAuthority(project, author, "joined", "planOpen");
    if (fence) return fence;
    const s = this.#subjects(project, subjects, viewer);
    if (s.ok === false) return s;
    const at = this.now();
    const r = this.record.transact(() => {
      const id = planId(allocated(this.record.allocId("PLN", at.slice(0, 4))));
      /* an entry of the Plan Log (`LogEntry`), written as `#append` takes it */
      const entry = { kind: "open", project, title: title.trim(), subjects: s.items, author, at };
      const text = planDoc({ id, project, title: title.trim(), author, at, entry });
      /** @type {FrontMap} */
      const fm = parseFm(text) || {};
      const p = this.promotion.promote({ bundleId: id, base: null, snapKey: this.#snap(), author,
        files: [{ path: "bundle.md", text }],
        meta: { object_type: ACTION_PLAN, title: fm.title, current_state: fm.current_state, created: fm.created,
                last_updated: fm.last_updated }, [ACT]: true });
      /** @type {{ ok: true, id: string }} */
      const made = { ok: true, id };
      return p.ok ? made : p;
    });
    if (!r.ok) return r;
    return { ok: true, id: r.id, project, title: title.trim(), state: "open", opened_by: author, at,
             subjects: s.items.map((x) => ({ subject: x.subject, ...this.#support(x.subject, project, viewer) })) };
  }

  /** R4: add a matter to an open plan. @param {PlanSubjectArgs} [args] @returns {Answer<SubjectChanged>} */
  planSubjectAdd(args = {}) { return this.#subjectAct("add", args); }
  /** R4: remove a matter from an open plan; options serving it keep it and read `subject_removed` (R8).
   *  @param {PlanSubjectArgs} [args] @returns {Answer<SubjectChanged>} */
  planSubjectRemove(args = {}) { return this.#subjectAct("remove", args); }
  /** @param {"add" | "remove"} kind @param {PlanSubjectArgs} [args] @returns {Answer<SubjectChanged>} */
  #subjectAct(kind, { plan, subject, reason, author, viewer } = {}) {
    if (!isNamed(author)) return machineCannotPlan();
    const o = this.#openPlan(plan, author, viewer, kind === "add" ? "planSubjectAdd" : "planSubjectRemove");
    if (o.r) return o.r;
    const p = o.p;
    const bad = refuseReason(reason, true);
    if (bad) return bad;
    /** @type {{ kind: string, subject: Subject, key: string }} */
    let named;
    if (kind === "add") {
      const s = this.#subjects(p.project, [subject], viewer, { plan: p.id });
      if (s.ok === false) return s;
      const first = found(s.items[0], "Cannot read properties of undefined (reading 'subject')");
      named = { kind: "subject_add", subject: first.subject, key: first.key };
    } else {
      const s = normSubject(subject);
      const held = this.#subjectsOf(p.id);
      const key = s ? subjectKey(s) : typeof subject === "string" ? subject : null;
      if (!key || !held.some((x) => x.key === key))
        return refuseMalformed("the plan is not about that matter, so it cannot be removed. Nothing was written.", 0);
      if (held.length === 1)
        return refuseNoSubject(localize("action-plans.index.a_plan_is_about_at", "a plan is about at least one matter, and that is its last. Close the plan instead. Nothing was written."), 0);
      named = { kind: "subject_remove", key, subject: found(held.find((x) => x.key === key), "Cannot read properties of undefined (reading 'subject')").subject };
    }
    /* the reason passed R4's text rule above, so it is a line; `str` trims it */
    const entry = Object.assign(named, { reason: str(reason), author, at: this.now() });
    const w = this.#append(p, entry, { blurb: kind === "add" ? "Matter added" : "Matter removed" });
    if (!w.ok) return w;
    const served = kind === "remove" ? this.#options(p.id).filter((x) => (x.fields.subjects || []).some((y) => subjectKey(y) === entry.key))
      .map((x) => x.id) : [];
    return { ok: true, plan: p.id, [kind === "add" ? "added" : "removed"]: entry.subject, reason: entry.reason, author,
             at: entry.at, ...(kind === "add" ? { support: this.#support(entry.subject, p.project, viewer) } : { options_marked: served }) };
  }

  /** R9: add an option. @param {OptionAddArgs} [args] @returns {Answer<OptionAdded>} */
  optionAdd(args = {}) {
    const { plan, author, viewer } = args;
    if (!isNamed(author)) return found(this.#optionMember(author), MACHINE_REFUSED);
    const o = this.#openPlan(plan, author, viewer, "optionAdd");
    if (o.r) return o.r;
    const f = this.#optionFields(args, o.p, viewer);
    if (f.ok === false) return f;
    return this.#addOption(o.p, f.fields, { author });
  }

  /** @param {PlanHead} p @param {OptionFields} fields @param {{ author: string, proposal?: string | null, offer?: OfferMade | null }} by
   *  @returns {Answer<OptionAdded>} */
  #addOption(p, fields, { author, proposal = null, offer = null }) {
    const n = (/** @type {CountRow | null} this module's own count */ (this.#one(`SELECT COUNT(*) AS n FROM plan_options WHERE plan_id=?`, p.id)) || { n: 0 }).n + 1;
    const option = `opt-${n}`;
    /* an entry of the Plan Log (`LogEntry`) */
    const entry = { kind: "option_add", option, fields, ...(proposal ? { proposal } : {}), ...(offer ? { offer } : {}),
                    author, at: this.now() };
    const w = this.#append(p, entry, { blurb: proposal || offer ? "Option adopted" : "Option added" });
    if (!w.ok) return w;
    return { ok: true, plan: p.id, option, fields, disposition: "open", ...(proposal ? { proposal } : {}),
             ...(offer ? { offer } : {}), author, at: entry.at };
  }

  /** R9: revise an option, with a reason; earlier revisions stay readable. @param {OptionReviseArgs} [args]
   *  @returns {Answer<OptionRevised>} */
  optionRevise(args = {}) {
    const { plan, option, reason, author, viewer } = args;
    if (!isNamed(author)) return found(this.#optionMember(author), MACHINE_REFUSED);
    const o = this.#openPlan(plan, author, viewer, "optionRevise");
    if (o.r) return o.r;
    const held = this.#option(o.p.id, option);
    if (!held) return refuseNoSuchOption(option);
    const bad = refuseReason(reason, true);
    if (bad) return bad;
    const cur = held.fields;
    /** @param {"summary" | "detail" | "category" | "addressee" | "dates" | "lobbying"} k @returns {unknown} */
    const pick = (k) => (Object.prototype.hasOwnProperty.call(args, k) ? args[k] : cur[k]);
    /** @type {OptionFieldArgs} */
    const merged = { ...args, summary: pick("summary"), detail: pick("detail"), category: pick("category"),
      subjects: Object.prototype.hasOwnProperty.call(args, "subjects") ? args.subjects : cur.subjects,
      addressee: pick("addressee"), dates: pick("dates"),
      tier: Object.prototype.hasOwnProperty.call(args, "tier") ? args.tier
        : (pick("category") === "legal" && cur.tier !== "undetermined" ? cur.tier : undefined),
      lobbying: pick("lobbying"),
      enforces: Object.prototype.hasOwnProperty.call(args, "enforces") ? args.enforces
        : cur.enforces ? (cur.enforces.standard ?? cur.enforces.subject) : undefined };
    const f = this.#optionFields(merged, o.p, viewer);
    if (f.ok === false) return f;
    /* the reason passed R4's text rule above; `str` trims it */
    const entry = { kind: "option_revise", option: held.id, fields: f.fields, reason: str(reason), author, at: this.now() };
    const w = this.#append(o.p, entry, { blurb: "Option revised" });
    if (!w.ok) return w;
    return { ok: true, plan: o.p.id, option: held.id, fields: f.fields, reason: entry.reason, author, at: entry.at };
  }

  /** R11, R31: a proposal, by any credential, stored apart from the options. A machine's names its planning run. Two
   *  stamps, neither from the body: `proposer` names the caller for the label and says whether it is machine work;
   *  `principal` is the caller as a run's principal (`<principal>/<tokenId>`), compared with the run's own (N432). */
  /* `gate` is asked for a machine's proposal only, so a gate is held exactly when the proposal is machine work. */
  /** @param {OptionProposeArgs} [args] @returns {Promise<Answer<ProposalMade>>} */
  async optionPropose(args = {}) {
    const { plan, why, run, sources, proposer, principal, viewer } = args;
    const who = str(proposer);
    /* DEC-49 REGION is-proposer-stamped */
    if (!who)
      return refusal("PROPOSAL_NO_PROPOSER", localize("action-plans.index.a_proposal_names_who_made", "a proposal names who made it, and this one came with no stamped caller. Nothing was written."));
    /* END DEC-49 REGION is-proposer-stamped */
    const p = this.#plan(plan, viewer);
    if (!p) return noSuchPlan(plan);
    if (p.state === "closed") return refusePlanClosed(p.id);
    const machine = isMachineIdentity(who);
    const gate = machine ? this.#runGate(run, p, principal, viewer) : null;
    if (gate && !gate.ok) return gate;
    const f = this.#optionFields(args, p, viewer);
    if (f.ok === false) return f;
    /* DEC-49 REGION is-proposal-why */
    if (typeof why !== "string" || !why.trim() || why.length > WHY_MAX)
      return refusal("PROPOSAL_WHY_REFUSED", `a proposal says why it is offered, in 1 to ${WHY_MAX} characters. Nothing was written.`,
        { max: WHY_MAX });
    /* END DEC-49 REGION is-proposal-why */
    /** @type {string[] | null} */
    let srcs = null;
    if (machine) {
      const s = this.#sources(sources, viewer);
      if (!s.ok) return s;
      srcs = s.sources;
    }
    /** @type {unknown} the run's skill version, as ai-runs reads its session */
    let skill = null;
    if (gate) {
      try { const r = await this.aiRuns.read({ run: gate.run.run, viewer }); skill = r && r.session && r.session.principal ? r.session.principal.skill ?? null : null; }
      catch { skill = null; }
    }
    const at = this.now();
    const r = this.record.transact(() => {
      /* R31: the run is asked again inside the transaction, so a bound reached meanwhile is not passed. */
      if (machine) { const again = this.#runGate(run, p, principal, viewer); if (!again.ok) return again; }
      const n = (/** @type {CountRow | null} this module's own count */ (this.#one(`SELECT COUNT(*) AS n FROM plan_option_proposals WHERE plan_id=?`, p.id)) || { n: 0 }).n + 1;
      const id = `${p.id}/proposal/${n}`;
      const ord = gate ? (/** @type {CountRow | null} this module's own count */ (this.#one(`SELECT COUNT(*) AS n FROM plan_option_proposals WHERE run=?`, gate.run.run)) || { n: 0 }).n + 1 : null;
      this.#exec(`INSERT INTO plan_option_proposals (proposal_id, plan_id, n, fields_json, why, proposer, machine, run,
                     skill_version, sources_json, run_ord, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, p.id, n, JSON.stringify(f.fields), why.trim(), who, machine ? 1 : 0, gate ? gate.run.run : null, skill,
        srcs ? JSON.stringify(srcs) : null, ord, at);
      if (gate) { const c = this.aiRuns.consumeBound(gate.run.run, "proposals", 1); if (c) return c; }
      /** @type {{ ok: true, id: string }} */
      const made = { ok: true, id };
      return made;
    });
    if (!r.ok) return r;
    return { ok: true, plan: p.id, proposal: this.#proposalView(found(this.#proposalRow(r.id), "Cannot read properties of null (reading 'machine')")), says: PROPOSAL_SAYS };
  }

  /* R31: the run a machine's proposal names, in R31's order; `{ok, run}` or a refusal. `caller` is the `principal`
     stamp (R11), never the `proposer` label: an agent's label (`class:ai/<tokenId>`) is not its run's principal. */
  /** @param {unknown} run @param {PlanHead} p @param {unknown} caller @param {PlanViewer | undefined} viewer */
  #runGate(run, p, caller, viewer) {
    const r = typeof run === "string" && run.trim() ? this.aiRuns.runFor(run.trim(), viewer) : null;
    /* DEC-49 REGION is-proposal-run */
    if (!r)
      return refusal("PROPOSAL_NO_RUN", "a machine's proposal names the planning run it was made under, one this caller "
        + "can see. Nothing was written.", { run: typeof run === "string" ? run : null });
    /* END DEC-49 REGION is-proposal-run */
    /* DEC-49 REGION is-proposal-run-running */
    if (r.status !== "running")
      return refusal("PROPOSAL_RUN_NOT_RUNNING", `run ${r.run} is ${r.status}, not running. Nothing was written.`,
        { run: r.run, status: r.status });
    /* END DEC-49 REGION is-proposal-run-running */
    if (r.mode !== "plan" || r.plan !== p.id) return refuseRunOtherPlan(r.run);
    const np = runPrincipalGate({ caller: str(caller), principal: r.principal_plane, act: "proposing an option under a planning run" });
    if (np) return np;
    const b = this.aiRuns.boundOf(r.run, "proposals");
    /* DEC-49 REGION is-proposal-bound */
    if (!b || b.consumed >= b.allowed)
      return refusal("PROPOSAL_BOUND_REACHED", `run ${r.run} has made ${b ? b.consumed : 0} of the ${b ? b.allowed : 0} `
        + "proposals it declared. Nothing was written.", { run: r.run, allowed: b ? b.allowed : 0, consumed: b ? b.consumed : 0 });
    /* END DEC-49 REGION is-proposal-bound */
    /** @type {{ ok: true, run: RunFacts }} */
    const gated = { ok: true, run: r };
    return gated;
  }

  /* R31: what a machine's proposal rests on, each something the viewer can see. `{ok, sources}` or a refusal. */
  /** @param {unknown} list @param {PlanViewer | undefined} viewer */
  #sources(list, viewer) {
    const named = isList(list) ? list : [];
    /** @type {unknown} */
    let hidden = null;
    for (const s of named) {
      if (!this.#sourceSeen(s, viewer)) { hidden = s; break; }
    }
    /* DEC-49 REGION is-proposal-sourced */
    if (!named.length || named.length > SOURCES_MAX || hidden !== null)
      return refusal("PROPOSAL_NO_SOURCE", !named.length || named.length > SOURCES_MAX
        ? `a machine's proposal names 1 to ${SOURCES_MAX} sources it rests on. Nothing was written.`
        : localize("action-plans.index.a_source_named_is_not", "a source named is not a finding, determination, standard, consequence, plan or option this caller can see. Nothing was written."), { max: SOURCES_MAX, ...(hidden !== null && typeof hidden === "string" ? { source: hidden.slice(0, 120) } : {}) });
    /* END DEC-49 REGION is-proposal-sourced */
    /* every source named was seen, so each is a string (`#sourceSeen`) */
    /** @type {{ ok: true, sources: string[] }} */
    const sourced = { ok: true, sources: [...new Set(named)].filter((x) => typeof x === "string") };
    return sourced;
  }
  /** @param {unknown} s @param {PlanViewer | undefined} viewer @returns {boolean} */
  #sourceSeen(s, viewer) {
    if (typeof s !== "string" || !s) return false;
    const m = /^(PLN-[^#]+)(?:#(opt-\d+))?$/.exec(s);
    if (m) {
      const p = this.#plan(m[1], viewer);
      return !!p && (!m[2] || !!this.#option(p.id, m[2]));
    }
    if (/^CONF-/.test(s)) return !!this.#determination(s, viewer);
    if (/^STD-/.test(s)) return ok(this.standards.standardRead({ id: s, viewer }));
    const h = this.record.head(s);
    if (!h || !isIn(["inquiry", "consequence"], normalizeType(h.type))) return false;
    return viewer === null || viewer === undefined || this.membership.inSight(s, viewer);
  }

  /** @param {unknown} id @returns {ProposalRow | null} */
  #proposalRow(id) { return typeof id === "string" ? /** @type {ProposalRow | null} this module's own `plan_option_proposals` row */ (this.#one(`SELECT * FROM plan_option_proposals WHERE proposal_id=?`, id)) : null; }
  /* R11, R32: a proposal as answered: labelled, with its why and sources; a machine's with its disclosure and the
     project's work_kinds as they stood when its run opened; never a score. Read through a plan (`see`, R35), a subject or
     source the viewer may not see is withheld whole; the proposer's own answer is given as stored. */
  /** @param {ProposalRow} r @param {Sight | null} [see] @param {PlanViewer | undefined} [viewer] @returns {ProposalView} */
  #proposalView(r, see = null, viewer = null) {
    const machine = r.machine === 1;
    const kinds = machine ? this.#runRow(r.run) : null;
    const fields = /** @type {OptionFields} the fields this module wrote */ (unjson(r.fields_json, {}));
    let sources = machine ? /** @type {string[] | null} the sources this module wrote */ (unjson(r.sources_json, [])) : null;
    if (see && Array.isArray(sources)) {
      const kept = sources.filter((x) => this.#sourceSeen(x, viewer));
      if (kept.length !== sources.length) { see.withheld = true; sources = kept; }
    }
    return { id: r.proposal_id, plan: r.plan_id, ...(see ? see.fields(fields) : fields), why: r.why,
             label: proposalLabel(r.proposer, "plan_option"),
             ...(machine ? { run: r.run, skill_version: r.skill_version ?? null, sources,
                             disclosure: DISCLOSURE(r.run, r.skill_version),
                             work_kinds: kinds && kinds.work_kinds_json !== null && kinds.work_kinds_json !== undefined
                               ? { state: "stated", kinds: /** @type {FrontValue[]} the kinds this module wrote */ (unjson(kinds.work_kinds_json, [])) }
                               : { state: "undetermined", says: localize("action-plans.says.project_work_kinds", "the project's work_kinds when this run opened were not recorded") } }
                         : {}),
             at: r.at, adopted: !!r.adopted_option,
             ...(r.adopted_option ? { adopted_option: r.adopted_option, adopted_by: r.adopted_by, adopted_at: r.adopted_at } : {}) };
  }
  /** @param {unknown} run @returns {RunRow | null} */
  #runRow(run) { return typeof run === "string" ? /** @type {RunRow | null} this module's own `plan_runs` row */ (this.#one(`SELECT * FROM plan_runs WHERE run=?`, run)) : null; }

  /** R11: a member adopts a proposal as an option, once. @param {OptionAdoptArgs} [args] @returns {Answer<OptionAdded>} */
  optionAdopt(args = {}) {
    const { proposal, author, viewer } = args;
    if (!isNamed(author)) return found(this.#optionMember(author), MACHINE_REFUSED);
    if (args.offer !== undefined && args.offer !== null) return this.#adoptOffer(args, author);
    const row = this.#proposalRow(proposal);
    const p = row ? this.#plan(row.plan_id, viewer) : null;
    if (!row || !p)
      return refuseNoSuchProposal("no proposal answers to that id in a plan this caller may see. Nothing was written.",
        { proposal: typeof proposal === "string" ? proposal : null });
    if (p.state === "closed") return refusePlanClosed(p.id);
    const fence = this.membership.projectAuthority(p.project, author, "joined", "optionAdopt");
    if (fence) return fence;
    /* DEC-49 REGION is-proposal-once */
    if (row.adopted_option)
      return refusal("PROPOSAL_ADOPTED", `that proposal was adopted as ${row.adopted_option}. Nothing was written.`,
        { option: row.adopted_option });
    /* END DEC-49 REGION is-proposal-once */
    const base = /** @type {OptionFields} the fields this module wrote */ (unjson(row.fields_json, {}));
    /** @type {{ [field: string]: unknown }} */
    const merged = { ...base, enforces: base.enforces ? (base.enforces.standard ?? base.enforces.subject) : undefined,
                     tier: base.category === "legal" && base.tier !== "undetermined" ? base.tier : undefined };
    for (const k of Object.keys(args)) if (!["proposal", "author", "viewer", "plan"].includes(k)) merged[k] = args[k];
    const f = this.#optionFields(merged, p, viewer);
    if (f.ok === false) return f;
    const r = this.#addOption(p, f.fields, { author, proposal: row.proposal_id });
    if (!r.ok) return r;
    return { ...r, ...this.#origin(this.#proposalRow(row.proposal_id)) };
  }
  /* R41: a member adopts one of a matter's standing offers as an option (R11's act): the offer's default words, which the
     member may change, through R9's fields. An offer the plan does not stand ready to make answers as an unknown
     proposal does. An offer may be adopted as often as a member chooses; the option records the offer it came from. */
  /** @param {OptionAdoptArgs} args @param {string} author the act's named member (`optionAdopt` asked it) @returns {Answer<OptionAdded>} */
  #adoptOffer(args, author) {
    const { plan, offer, viewer } = args;
    const p = this.#plan(plan, viewer);
    if (!p) return noSuchPlan(plan);
    if (p.state === "closed") return refusePlanClosed(p.id);
    const fence = this.membership.projectAuthority(p.project, author, "joined", "optionAdopt");
    if (fence) return fence;
    const given = isObj(offer) ? offer : null;
    const s = given ? (typeof given.subject === "string" ? subjectOfKey(given.subject) : normSubject(given.subject)) : null;
    /* a subject is read only from an offer that is an object, so `given` is held wherever `held` is */
    const held = s ? this.#subjectsOf(p.id).find((x) => x.key === subjectKey(s)) : null;
    const kind = given ? given.kind : undefined;
    if (!(held && given && isIn(OFFER_KINDS, kind) && this.#mayBeInfraction(held.subject, viewer)
      && (kind !== "chance_to_fix" || this.#fixed(held.subject, viewer) !== true)))
      return refuseNoSuchProposal("the plan stands ready to make no such offer: an offer names a matter of the plan that may "
        + "be an infraction, and document_infraction or chance_to_fix (while the matter is not fixed). Nothing was written.",
        { offer: given ? { kind: typeof given.kind === "string" ? given.kind.slice(0, 40) : null } : null });
    /** @type {{ [field: string]: unknown }} */
    const merged = { summary: OFFER_WORDS[kind].summary, category: OFFER_WORDS[kind].category, subjects: [held.subject] };
    for (const k of Object.keys(args)) if (!["proposal", "offer", "author", "viewer", "plan"].includes(k)) merged[k] = args[k];
    const f = this.#optionFields(merged, p, viewer);
    if (f.ok === false) return f;
    return this.#addOption(p, f.fields, { author, offer: { subject: held.subject, kind } });
  }

  /* R41: whether a matter may be an infraction: a suspected matter naming standards, or a determined outcome
     noncompliant or unclear. */
  /** @param {Subject} s @param {PlanViewer | undefined} viewer @returns {boolean} */
  #mayBeInfraction(s, viewer) {
    if (s.kind === "inquiry") return Array.isArray(s.standards) && s.standards.length > 0;
    const d = this.#determination(s.determination, viewer);
    const o = d && Array.isArray(d.outcomes) ? d.outcomes.find((x) => x && x.standard === s.standard) : null;
    return !!o && INFRACTION_OUTCOMES.includes(o.outcome);
  }
  /* R41: whether a determined matter is fixed (a standing cure, conformance R37); null when it cannot be read, which
     never withdraws the offer. A suspected matter is never fixed. */
  /** @param {Subject} s @param {PlanViewer | undefined} viewer @returns {boolean | null} */
  #fixed(s, viewer) {
    if (s.kind !== "outcome") return false;
    const c = this.conformance;
    if (typeof c.curesOf !== "function") return null;
    try {
      const r = c.curesOf({ determination: s.determination, standard: s.standard, viewer });
      if (!ok(r)) return null;
      /* conformance R37: per standard, `link` the standing cure or null; the ended links are apart. */
      return (Array.isArray(r.standards) ? r.standards : []).some((x) => x && x.standard === s.standard && isObj(x.link));
    } catch { return null; }
  }
  /* R41, R42: each option adopted from an offer, by option id, `{subject, kind}`; from the history. */
  /** @param {string} planId @returns {Map<string | undefined, OfferMade>} */
  #offerOptions(planId) {
    /** @type {Map<string | undefined, OfferMade>} */
    const out = new Map(/** @type {[string | undefined, OfferMade][]} none yet */ ([]));
    for (const h of /** @type {readonly { entry_json: string }[]} this module's own `plan_history` rows */ (this.#rows(`SELECT entry_json FROM plan_history WHERE plan_id=? AND kind='option_add' ORDER BY seq`, planId))) {
      const e = /** @type {LogEntry} an entry this module wrote */ (unjson(h.entry_json, {}));
      if (isObj(e.offer)) out.set(e.option, e.offer);
    }
    return out;
  }
  /* R41: the standing offers of each matter the viewer sees that may be an infraction, derived on read, never stored:
     `document_infraction` first, then `chance_to_fix` while the matter is not fixed, with `offered_again` after the
     latest later step on the matter. */
  /** @param {PlanHead} p @param {{ subject: Subject, key: string }[]} subjects @param {HeldOption[]} held
   *  @param {PlanViewer | undefined} viewer @param {Sight} see @returns {MatterOffers[]} */
  #offers(p, subjects, held, viewer, see) {
    const adopted = this.#offerOptions(p.id);
    /** @type {MatterOffers[]} */
    const out = [];
    for (const s of subjects) {
      if (!this.#mayBeInfraction(s.subject, viewer)) continue;
      /** @param {OfferKind} kind @returns {OfferAdoption[]} */
      const from = (kind) => held.filter((o) => { const f = adopted.get(o.id); return f && f.kind === kind && subjectKey(f.subject) === s.key; })
        .map((o) => ({ option: o.id, started: !!o.action }));
      /** @type {StandingOffer[]} */
      const offers = [{ kind: "document_infraction", ...OFFER_WORDS.document_infraction, adopted: from("document_infraction") }];
      const fixed = this.#fixed(s.subject, viewer);
      if (fixed !== true) {
        const again = this.#laterStep(p, s.subject, held, viewer, see);
        offers.push({ kind: "chance_to_fix", ...OFFER_WORDS.chance_to_fix, adopted: from("chance_to_fix"),
                      ...(fixed === null && s.subject.kind === "outcome" ? { fixed: { state: "undetermined", says: localize("action-plans.says.whether_cure_stands", "whether a cure stands could not be read; the offer stands") } } : {}),
                      ...(again ? { offered_again: again } : {}) });
      }
      out.push({ subject: s.subject, key: s.key, offers });
    }
    return out;
  }
  /* R41: the latest later step on a matter: an action of the plan serving it sent, a filing on one sent, or its
     escalation's stage advanced; null when none. A step the viewer may not read is not counted. */
  /** @param {PlanHead} p @param {Subject} subj @param {HeldOption[]} held @param {PlanViewer | undefined} viewer
   *  @param {Sight} see @returns {LaterStep | null} */
  #laterStep(p, subj, held, viewer, see) {
    const key = subjectKey(subj);
    /** @type {LaterStep | null} */
    let best = null;
    /** @param {string} step @param {unknown} at @param {string} ref @returns {void} */
    const take = (step, at, ref) => { if (typeof at === "string" && at && (!best || instantOrder(at, best.at) > 0)) best = { step, at, ref }; };
    for (const o of held) {
      if (!o.action || !(o.fields.subjects || []).some((x) => subjectKey(x) === key) || !see.action(o.action)) continue;
      try {
        const a = this.actions.actionRead({ id: o.action, viewer });
        for (const c of ok(a) && Array.isArray(a.correspondence) ? a.correspondence : [])
          if (c && c.direction === "sent") take("action_sent", c.recorded_at ?? c.at, o.action);
      } catch (e) { if (e instanceof ProviderAbsent) throw e; }
      const fl = this.deps.filings ? this.filings : null;
      if (fl && typeof fl.filingsFor === "function") {
        try {
          const r = fl.filingsFor({ action: o.action, viewer });
          for (const d of ok(r) && Array.isArray(r.drafts) ? r.drafts : [])
            if (d && d.sending) take("filing_sent", d.sending.at ?? d.sending.sent_on, d.filing ?? o.action);
        } catch (e) { if (e instanceof ProviderAbsent) throw e; }
      }
    }
    if (subj.kind === "outcome") {
      try {
        const l = unstated(this.escalation.escalationsFor({ determination: subj.determination, viewer }));
        for (const e of ok(l) ? l.items || [] : []) {
          const r = this.escalation.escalationRead({ id: e.id, viewer });
          for (const h of ok(r) ? r.history || [] : []) if (h && h.kind === "advance") take("escalation_advanced", h.at, e.id);
        }
      } catch (e) { if (e instanceof ProviderAbsent) throw e; }
    }
    return best;
  }

  /* R32: an option adopted from a machine proposal answers its disclosure and origin, for as long as the plan is read. */
  /** @param {ProposalRow | null} row @returns {{ disclosure?: string, origin?: Origin }} */
  #origin(row) {
    if (!row || row.machine !== 1) return {};
    return { disclosure: DISCLOSURE(row.run, row.skill_version),
             origin: { assistant: true, run: row.run, proposal: row.proposal_id, adopted_by: row.adopted_by, adopted_at: row.adopted_at } };
  }

  /** R13, R29: dispose of one or more options, all or none; choosing a dated option holds its reminders.
   *  @param {OptionDisposeArgs} [args] @returns {Answer<OptionsDisposed>} */
  optionDispose(args = {}) {
    const { plan, options, disposition, reason, reminders, author, viewer } = args;
    /* DEC-49 REGION is-dispose-member */
    if (!isNamed(author))
      return refusal("MACHINE_CANNOT_DISPOSE", "an option is chosen, declined or marked by a named member; a machine "
        + "proposes and never decides. Nothing was written.");
    /* END DEC-49 REGION is-dispose-member */
    const o = this.#openPlan(plan, author, viewer, "optionDispose");
    if (o.r) return o.r;
    /* DEC-49 REGION is-disposition-known */
    if (!isIn(DISPOSITIONS, disposition))
      return refusal("DISPOSITION_UNKNOWN", `a disposition is one of ${DISPOSITIONS.join(", ")}. Nothing was written.`,
        { dispositions: DISPOSITIONS });
    /* END DEC-49 REGION is-disposition-known */
    const ids = isList(options) ? options : typeof options === "string" ? [options] : [];
    if (!ids.length) return refuseNoSuchOption(null);
    /** @type {Map<unknown, HeldOption>} */
    const held = new Map(this.#options(o.p.id).map((x) => [x.id, x]));
    const unknown = ids.find((x) => !held.has(x));
    if (unknown !== undefined) return refuseNoSuchOption(unknown);
    const bad = refuseReason(reason, NEEDS_REASON.includes(disposition));
    if (bad) return bad;
    /* every option named is one the plan holds, so each is its id, a string */
    const unique = [...new Set(ids)].filter((x) => typeof x === "string");
    const rem = this.#reminders(reminders, disposition, unique, held);
    if (rem.r) return rem.r;
    const keys = refuseKeys(args);
    if (keys) return keys;
    /* an entry of the Plan Log (`LogEntry`) */
    const entry = { kind: "dispose", options: unique, disposition, reason: str(reason) || null,
                    ...(disposition === "chosen" ? { reminders: rem.by } : {}), author, at: this.now() };
    const w = this.#append(o.p, entry, { blurb: `Options ${disposition}` });
    if (!w.ok) return w;
    return { ok: true, plan: o.p.id, options: unique, disposition, reason: entry.reason ?? null, author, at: entry.at,
             ...(disposition === "chosen" ? { reminders: rem.by } : {}) };
  }
  /* R29: the reminders the member asked for, held with the choice: `{date, on, option?}` each naming a date of its
     option and a day; an option named once may omit `option`. `{by: {option: [{date, on}]}}` or `{r: refusal}`, the
     refusal action-clocks' own, through its one site (`reminderRefused`, its R4; N427), judged before any action exists
     and never by a write. */
  /** @param {unknown} list @param {Disposition} disposition @param {string[]} ids the act's options, each once
   *  @param {Map<unknown, HeldOption>} held @returns {{ by: RemindersBy, r?: undefined } | { r: ClockRefusal, by?: undefined }} */
  #reminders(list, disposition, ids, held) {
    const none = list === undefined || list === null || (isList(list) && !list.length);
    /** @type {RemindersBy} */
    const by = {};
    for (const x of new Set(ids)) by[x] = [];
    if (none) return { by };
    /** @param {string} arm @param {string} detail @param {unknown} [extra] @returns {{ r: ClockRefusal }} */
    const refused = (arm, detail, extra) => ({ r: reminderRefused(arm, `${detail} Nothing was written.`, extra) });
    if (disposition !== "chosen")
      return refused("entry", "reminders are set when an option is chosen, and this act does not choose one.", { disposition });
    if (!isList(list))
      return refused("entry", "reminders are a list of {date, on}, each naming a regulated date of the option and a day.");
    const one = new Set(ids).size === 1 ? ids[0] : null;
    for (const [i, r] of list.entries()) {
      const opt = isObj(r) ? (r.option ?? one) : null;
      /* the act's options are named by their ids, so an option named by anything but a string is none of them */
      const mine = typeof opt === "string" ? by[opt] : undefined;
      if (!isObj(r) || !opt || !mine)
        return refused("entry", `reminder ${i} names no option of this act; with several options, each names its option.`,
          { index: i });
      const dates = found(held.get(opt), "Cannot read properties of undefined (reading 'fields')").fields.dates || [];
      const entry = dates.findIndex((d) => d.date === r.date);
      const hit = dates[entry];
      if (entry === -1 || !hit)
        return refused("entry", `reminder ${i} names no regulated date of ${opt}.`, { index: i, option: opt });
      if (!isDay(r.on))
        return refused("on", `reminder ${i}'s on is the day to be reminded, written YYYY-MM-DD.`, { index: i, option: opt });
      /* `hit.date` is the date the reminder named (`d.date === r.date`) */
      if (!mine.some((x) => x.date === r.date && x.on === r.on)) mine.push({ date: hit.date, on: r.on });
    }
    return { by };
  }
  /** R14: set one scenario whole, keeping the earlier version in history. @param {ScenarioSetArgs} [args] @returns {Answer<ScenarioSet>} */
  scenarioSet(args = {}) {
    const { plan, scenario, name, phases, author, viewer } = args;
    /* DEC-49 REGION is-scenario-member */
    if (!isNamed(author))
      return refusal("MACHINE_CANNOT_SCHEDULE", "a scenario is set by a named member; a machine proposes options and "
        + "never schedules. Nothing was written.");
    /* END DEC-49 REGION is-scenario-member */
    const o = this.#openPlan(plan, author, viewer, "scenarioSet");
    if (o.r) return o.r;
    const n = /^[0-9]+$/.test(String(scenario ?? "")) ? Number(scenario) : NaN;
    /* DEC-49 REGION is-scenario-numbered */
    if (!(Number.isSafeInteger(n) && n >= 1))
      return refusal("SCENARIO_OUT_OF_RANGE", "a scenario is numbered with a positive whole number (1, 2, 3 and on); a plan "
        + "holds any number of them. Nothing was written.");
    /* END DEC-49 REGION is-scenario-numbered */
    /* DEC-49 REGION is-scenario-named */
    if (!isLine(name, TITLE_MAX))
      return refusal("SCENARIO_NAME_REFUSED", `a scenario's name is 1 to ${TITLE_MAX} characters with no quotation mark, `
        + "backslash or line break. Nothing was written.", { max: TITLE_MAX });
    /* END DEC-49 REGION is-scenario-named */
    const ph = this.#scenarioPhases(o.p, phases, viewer);
    if (ph.ok === false) return ph;
    const keys = refuseKeys(args) || (isList(phases) ? phases.map((x) => refuseKeys(x)).find(Boolean) : null);
    if (keys) return keys;
    /* an entry of the Plan Log (`LogEntry`) */
    const entry = { kind: "scenario_set", scenario: n, name: name.trim(), phases: ph.phases, author, at: this.now() };
    const w = this.#append(o.p, entry, { blurb: `Scenario ${n} set` });
    if (!w.ok) return w;
    const v = this.#scenarios(o.p.id).find((x) => x.scenario === n);
    return { ok: true, plan: o.p.id, scenario: n, version: v ? v.version : 1, name: entry.name, phases: ph.phases,
             author, at: entry.at };
  }
  /** R39: set a scenario aside, with a reason; it is kept whole and readable, its checkpoints never due (R17) and its
   *  checks not run (R19). @param {ScenarioActArgs} [args] @returns {Answer<ScenarioMoved>} */
  scenarioSetAside(args = {}) { return this.#scenarioAct("aside", args); }
  /** R39: restore a scenario set aside, with a reason; its checkpoints are due again. @param {ScenarioActArgs} [args]
   *  @returns {Answer<ScenarioMoved>} */
  scenarioRestore(args = {}) { return this.#scenarioAct("restore", args); }
  /** @param {"aside" | "restore"} kind @param {ScenarioActArgs} [args] @returns {Answer<ScenarioMoved>} */
  #scenarioAct(kind, { plan, scenario, reason, author, viewer } = {}) {
    if (!isNamed(author)) return machineCannotPlan();
    const o = this.#openPlan(plan, author, viewer, kind === "aside" ? "scenarioSetAside" : "scenarioRestore");
    if (o.r) return o.r;
    const n = /^[0-9]+$/.test(String(scenario ?? "")) ? Number(scenario) : NaN;
    const held = this.#scenarios(o.p.id).some((x) => x.scenario === n);
    /* DEC-49 REGION is-scenario-held */
    if (!held)
      return refusal("NO_SUCH_SCENARIO", localize("action-plans.index.the_plan_holds_no_scenario", "the plan holds no scenario {String}. Nothing was written.", { String: String(String(scenario ?? "(none named)").slice(0, 40)) }), { scenario: Number.isFinite(n) ? n : null });
    /* END DEC-49 REGION is-scenario-held */
    const bad = refuseReason(reason, true);
    if (bad) return bad;
    const aside = this.#asides(o.p.id).get(n) || null;
    /* DEC-49 REGION is-scenario-in-use */
    if (kind === "aside" && aside)
      return refusal("SCENARIO_ALREADY_SET_ASIDE", `scenario ${n} was set aside on ${aside.at} by ${aside.by}. Nothing was written.`,
        { scenario: n });
    /* END DEC-49 REGION is-scenario-in-use */
    /* DEC-49 REGION is-scenario-aside */
    if (kind === "restore" && !aside)
      return refusal("SCENARIO_NOT_SET_ASIDE", `scenario ${n} is in use, not set aside. Nothing was written.`, { scenario: n });
    /* END DEC-49 REGION is-scenario-aside */
    /* the reason passed R4's text rule above; `str` trims it */
    const entry = { kind: kind === "aside" ? "scenario_set_aside" : "scenario_restore", scenario: n, reason: str(reason),
                    author, at: this.now() };
    const w = this.#append(o.p, entry, { blurb: kind === "aside" ? localize("action-plans.blurb.scenario_set_aside", "Scenario {n} set aside", { n: String(n) }) : `Scenario ${n} restored` });
    if (!w.ok) return w;
    return { ok: true, plan: o.p.id, scenario: n, set_aside: kind === "aside", reason: entry.reason, author, at: entry.at };
  }
  /* R39: the scenarios set aside now, each with the act that set it aside; derived from the history. */
  /** @param {string} planId @returns {Map<number | undefined, SetAside>} */
  #asides(planId) {
    /** @type {Map<number | undefined, SetAside>} */
    const out = new Map(/** @type {[number | undefined, SetAside][]} none yet */ ([]));
    for (const h of /** @type {readonly HistoryRow[]} this module's own `plan_history` rows */ (this.#rows(`SELECT * FROM plan_history WHERE plan_id=? AND kind IN ('scenario_set_aside', 'scenario_restore')
                                ORDER BY seq`, planId))) {
      const e = /** @type {LogEntry} an entry this module wrote */ (unjson(h.entry_json, {}));
      if (h.kind === "scenario_set_aside") out.set(e.scenario, { reason: h.reason ?? null, by: h.author, at: h.at });
      else out.delete(e.scenario);
    }
    return out;
  }

  /** @param {PlanHead} p @param {unknown} phases @param {PlanViewer | undefined} viewer */
  #scenarioPhases(p, phases, viewer) {
    const chosen = new Set(this.#options(p.id).filter((x) => x.disposition === "chosen").map((x) => x.id));
    const subjects = new Map(this.#subjectsOf(p.id).map((s) => [s.key, s.subject]));
    const checked = checkPhases(phases, { chosen, subjects });
    /** @type {PhaseFault} */
    let r;
    if (checked.phases) {
      const d = this.#dutyPhases(checked.phases, viewer);
      if (d.ok === false) return d;
      if (d.phases) return d;
      r = d;
    } else r = checked;
    const at = { index: r.index, ...(r.phase ? { phase: r.phase } : {}), ...(r.option ? { option: r.option } : {}) };
    /* DEC-49 REGION is-phase-shaped */
    if (r.fault === "malformed")
      return refusal("PHASE_MALFORMED", localize("action-plans.index.phase_v1_is_not_a", "phase {v1} is not a phase this scenario can hold: {detail}. Nothing was written.", { v1: String(r.index ?? "list"), detail: String(r.detail) }), at);
    /* END DEC-49 REGION is-phase-shaped */
    /* DEC-49 REGION is-phase-option-chosen */
    if (r.fault === "not_chosen")
      return refusal("PHASE_OPTION_NOT_CHOSEN", localize("action-plans.index.phase_index_holds_an_option", "phase {index} holds an option the team has not chosen: {detail}. Nothing was written.", { index: String(r.index), detail: String(r.detail) }), at);
    /* END DEC-49 REGION is-phase-option-chosen */
    /* DEC-49 REGION is-branch-known */
    if (r.fault === "branch")
      return refusal("BRANCH_UNKNOWN", localize("action-plans.index.phase_index_names_a_phase", "phase {index} names a phase or a matter this scenario does not hold: {detail}. Nothing was written.", { index: String(r.index), detail: String(r.detail) }), at);
    /* END DEC-49 REGION is-branch-known */
    /* DEC-49 REGION is-phase-acyclic */
    return refusal("PHASE_CYCLE", `following when each phase starts leads back to where it began: ${r.detail}, and no `
      + "phase can start after itself. Nothing was written.",
      at);
    /* END DEC-49 REGION is-phase-acyclic */
  }

  /* R38: each phase started by a duty occurrence's state names a held duty the author may see, else NO_SUCH_DUTY,
     answered through duties' own site (`noSuchDuty`, its R25; N601), one answer for absent and unseen, with the phase's
     index; and an occurrence named is one of its own (else R14's malformed fault, minted at its one site). `{phases}`,
     a refusal, or a fault. */
  /** @param {Phase[]} phases @param {PlanViewer | undefined} viewer */
  #dutyPhases(phases, viewer) {
    const asOf = this.now();
    for (const [i, phase] of phases.entries()) {
      const s = phase.starts;
      if (!isObj(s) || !s.when_duty) continue;
      const { duty, occurrence } = s.when_duty;
      const held = this.duties.readDuty({ dutyId: duty, viewer: dutyViewer(viewer) });
      if (!ok(held) || held.found !== true) return noSuchDuty(duty, { index: i });
      if (occurrence === undefined) continue;
      /* the window reaches two years ahead, so a key of an instance already dated in the record (a dated trigger, a
         recurrence) is one of its own before it falls due */
      const r = this.duties.occurrencesOf({ dutyId: duty, asOf, to: dayOf(msOf(asOf) + 731 * DAY_MS), viewer: dutyViewer(viewer) });
      if (!ok(r)) return r.code === "NO_SUCH_DUTY" ? noSuchDuty(duty, { index: i }) : r;
      const keys = new Set((r.occurrences || []).map((x) => x.key));
      const tr = this.duties.transitionsOf({ dutyId: duty, viewer: dutyViewer(viewer) });
      for (const t of (tr ? tr.transitions : undefined) || []) keys.add(t.occurrence_key);
      if (!keys.has(occurrence)) {
        /** @type {PhaseFault & { ok?: undefined }} */
        const fault = { fault: "malformed", index: i, detail: `occurrence ${occurrence} is not one of that obligation's occurrences` };
        return fault;
      }
    }
    /** @type {{ phases: Phase[], ok?: undefined }} */
    const held = { phases };
    return held;
  }

  /* R14–R16, R38: a scenario version's phases with when each starts and its checkpoint, read at `nowMs`; `starts` maps a
     phase started by an obligation to what R38 read of it. */
  /** @param {PlanHead} p @param {HeldScenario} sc @param {PlanViewer | undefined} viewer @param {number} [nowMs] */
  #timed(p, sc, viewer, nowMs = this.#nowMs()) {
    const judged = this.#judgements(p.id, sc.scenario, sc.version);
    /** @type {Map<string, DutyStartRead>} */
    const starts = new Map(/** @type {[string, DutyStartRead][]} none yet */ ([]));
    const times = phaseTimes(sc.phases, { setAt: sc.at, judged, track: (s) => this.#track(p, s, viewer),
      duty: (ph, anchor) => { const d = this.#dutyStart(ph.starts, anchor, nowMs, viewer); starts.set(ph.id, d); return d.holds ? d.since : null; } });
    for (const ph of sc.phases)
      if (isObj(ph.starts) && ph.starts.when_duty && !starts.has(ph.id))
        starts.set(ph.id, { duty: ph.starts.when_duty.duty, occurrence: ph.starts.when_duty.occurrence ?? null, state_asked: ph.starts.state,
                            state: null, holds: false, since: null, says: localize("action-plans.says.phase_leads_here_not_led", "the phase that leads here has not led here yet, so no occurrence is read") });
    return { judged, times, starts };
  }

  /** R38: whether a phase's duty start holds, derived when read and never stored. The occurrence is the one named, else
   *  the first triggered on or after `anchor`'s day; its state is its latest transition recorded by the read's instant
   *  (duties R14), else its state derived as of the read (duties R9, R10), as duties answers it: a question with its
   *  derivation, never a violation. `since` is when the state began to hold, never before `anchor` or after the read. */
  /** @param {PhaseStart} starts @param {string} anchor @param {number} nowMs @param {PlanViewer | undefined} viewer
   *  @returns {DutyStartRead} */
  #dutyStart(starts, anchor, nowMs, viewer) {
    /* asked only of a phase started by an obligation */
    const s = typeof starts === "string" ? NO_STARTS : starts;
    const { duty, occurrence } = found(s.when_duty, "Cannot destructure property 'duty' of 's.when_duty' as it is undefined.");
    const asOf = iso(nowMs);
    /* every answer begins with the duty, the occurrence asked and the state asked */
    /** @param {string} says @returns {DutyStartRead} */
    const none = (says) => ({ duty, occurrence: occurrence ?? null, state_asked: s.state, state: null, holds: false, since: null, says });
    /** @type {OccurrencesAnswer} */
    let r;
    try {
      r = this.duties.occurrencesOf({ dutyId: duty, asOf, ...(occurrence ? {} : { from: anchor.slice(0, 10) }), viewer: dutyViewer(viewer) });
    } catch (e) { if (e instanceof ProviderAbsent) throw e; return none(localize("action-plans.obligation_occurrences_read", "the obligation's occurrences could not be read")); }
    if (!ok(r)) return none(localize("action-plans.obligation_answer_reader", "the obligation does not answer to this reader"));
    const list = Array.isArray(r.occurrences) ? r.occurrences : [];
    /* the occurrences sorted each have a trigger day (the filter keeps only those) */
    /** @param {Occurrence} x @returns {string} */
    const triggerDay = (x) => dayIn(x.trigger.date) ?? "";
    const occ = occurrence ? list.find((x) => x.key === occurrence)
      : list.filter((x) => { const d = dayIn(x.trigger && x.trigger.date); return d !== null && d >= anchor.slice(0, 10); })
          .sort((a, b) => (triggerDay(a) < triggerDay(b) ? -1 : triggerDay(a) > triggerDay(b) ? 1 : 0))[0];
    if (!occ) return none(occurrence ? localize("action-plans.occurrence_obligation_derived", "that occurrence of the obligation is not derived as of this read")
      : localize("action-plans.occurrence_obligation_triggered", "no occurrence of the obligation has been triggered since the phase began to wait"));
    const tr = this.duties.transitionsOf({ dutyId: duty, occurrenceKey: occ.key, viewer: dutyViewer(viewer) });
    const recorded = ((tr ? tr.transitions : undefined) || [])
      .filter((t) => typeof t.at === "string" && msOf(t.at) <= nowMs);
    const last = recorded.at(-1) || null;
    const state = last ? last.state : occ.state;
    const holds = state === s.state;
    /** @type {string | null} */
    let since = null;
    if (holds) {
      let t = last ? msOf(last.as_of) : derivedSince(occ, nowMs);
      if (!Number.isFinite(t) || t > nowMs) t = nowMs;
      since = iso(Math.max(t, msOf(anchor)));
    }
    return { duty, occurrence: occ.key, state_asked: s.state, trigger: occ.trigger, due: occ.due, state, read_from: last ? "recorded" : "derived",
             ...(last ? { transition: { state: last.state, as_of: last.as_of, at: last.at, cause: last.cause, by: last.by } } : {}),
             why: last ? last.cause : occ.why, derivation: occ.derivation, ...(occ.question ? { question: occ.question } : {}),
             holds, since };
  }

  /** R15: the instant another subject's track met its point (its escalation reached the stage, or the action started
   *  from an option serving it was resolved), from R6's reads; null when it has not, or cannot be read. */
  /** @param {PlanHead} p @param {PhaseStarts} s @param {PlanViewer | undefined} viewer @returns {FrontValue | null} */
  #track(p, s, viewer) {
    const given = s.when_subject;
    try {
      const subj = found(given, "Cannot read properties of undefined (reading 'kind')");
      if (s.reaches === "stage") {
        if (subj.kind !== "outcome") return null;
        const l = unstated(this.escalation.escalationsFor({ determination: subj.determination, viewer }));
        if (!ok(l)) return null;
        /** @type {string | null} */
        let first = null;
        for (const e of l.items || []) {
          const r = this.escalation.escalationRead({ id: e.id, viewer });
          if (!ok(r)) continue;
          for (const h of r.history || [])
            if ((h.kind === "open" || h.kind === "advance") && h.to === s.stage && h.at && (!first || instantOrder(h.at, first) < 0)) first = h.at;
        }
        return first;
      }
      const key = subjectKey(subj);
      /** @type {FrontValue | null} */
      let first = null;
      for (const o of this.#options(p.id)) {
        if (!o.action || !(o.fields.subjects || []).some((x) => subjectKey(x) === key)) continue;
        const a = this.actions.actionRead({ id: o.action, viewer });
        if (!ok(a) || a.current_state !== "resolved") continue;
        const at = (a.state_history || []).filter((h) => h.state === "resolved").map((h) => h.at).at(-1) || null;
        if (at && (!first || instantOrder(at, first) < 0)) first = at;
      }
      return first;
    } catch (e) { if (e instanceof ProviderAbsent) throw e; return null; }
  }

  /** R16: a member's judgement of a due checkpoint. @param {CheckpointRecordArgs} [args] @returns {Answer<CheckpointRecorded>} */
  checkpointRecord(args = {}) {
    const { plan, scenario, phase, judged, note, author, viewer } = args;
    /* DEC-49 REGION is-judge-member */
    if (!isNamed(author))
      return refusal("MACHINE_CANNOT_JUDGE", "a checkpoint is judged by a named member; the module never judges a "
        + "condition and a machine never does. Nothing was written.");
    /* END DEC-49 REGION is-judge-member */
    const o = this.#openPlan(plan, author, viewer, "checkpointRecord");
    if (o.r) return o.r;
    const n = /^[0-9]+$/.test(String(scenario ?? "")) ? Number(scenario) : NaN;
    const sc = this.#scenarios(o.p.id).find((x) => x.scenario === n) || null;
    const ph = sc ? sc.phases.find((x) => x.id === phase) : null;
    /* DEC-49 REGION is-checkpoint-named */
    if (!sc || !ph || !ph.checkpoint || !isIn(JUDGEMENTS, judged)
        || (note !== undefined && note !== null && (typeof note !== "string" || note.length > NOTE_MAX)))
      return refusal("CHECKPOINT_REFUSED", !sc ? "the plan holds no scenario of that number. Nothing was written."
        : !ph ? "the scenario holds no phase of that id. Nothing was written."
        : !ph.checkpoint ? "that phase has no checkpoint. Nothing was written."
        : !isIn(JUDGEMENTS, judged) ? "a judgement is met or not_met. Nothing was written."
        : `a note is at most ${NOTE_MAX} characters. Nothing was written.`);
    /* END DEC-49 REGION is-checkpoint-named */
    const { judged: held, times } = this.#timed(o.p, sc, viewer);
    const t = found(times.get(ph.id), "Cannot read properties of undefined (reading 'due')");
    const nowMs = this.#nowMs();
    const aside = this.#asides(o.p.id).has(sc.scenario);
    /* DEC-49 REGION is-checkpoint-due */
    if (aside || !t.due || msOf(t.due) > nowMs)
      return refusal("CHECKPOINT_NOT_DUE", aside ? "the scenario is set aside, and its checkpoints are never due until it is "
        + "restored. Nothing was written." : t.started ? `the checkpoint is due ${t.due}. Nothing was written.`
        : "the phase has not started, so its checkpoint is not due. Nothing was written.", { due: aside ? null : t.due });
    /* END DEC-49 REGION is-checkpoint-due */
    /* DEC-49 REGION is-checkpoint-once */
    const was = held.get(ph.id);
    if (held.has(ph.id) && was)
      return refusal("CHECKPOINT_JUDGED", localize("action-plans.index.that_checkpoint_was_judged_judged", "that checkpoint was judged {judged} by {author}. Nothing was written.", { judged: String(was.judged), author: String(was.author) }), { judged: was.judged });
    /* END DEC-49 REGION is-checkpoint-once */
    /* an entry of the Plan Log (`LogEntry`) */
    const entry = { kind: "checkpoint", scenario: sc.scenario, version: sc.version, phase: ph.id, judged,
                    note: typeof note === "string" && note.trim() ? note : null, author, at: this.now() };
    const w = this.#append(o.p, entry, { blurb: "Checkpoint judged" });
    if (!w.ok) return w;
    const leads = this.#leadsTo(ph, sc.phases, judged);
    return { ok: true, plan: o.p.id, scenario: sc.scenario, version: sc.version, phase: ph.id, judged, note: entry.note,
             author, at: entry.at, leads_to: leads };
  }
  /** @param {Phase} ph @param {Phase[]} phases @param {Judgement} judged @returns {string[]} */
  #leadsTo(ph, phases, judged) {
    /** @type {Set<string>} */
    const out = new Set();
    const to = ph.branches ? ph.branches[judged] : undefined;
    if (to) out.add(to);
    for (const o of phases) if (o.starts && typeof o.starts !== "string" && o.starts.branch_of === ph.id && o.starts.when === judged) out.add(o.id);
    return [...out];
  }

  /** R18, R29: start a chosen option: compose its action, promote it, set the reminders asked with the choice, and link
   *  them, in one act; a refusal of either leaves neither. `mode` is this module's own: R37's preview runs this same
   *  path in a transaction it rolls back.
   *  @param {OptionStartArgs} [args] @param {unknown} [mode] none for a start; R37's preview hands its own
   *  @returns {Answer<OptionStarted | StartPreview> | null} */
  optionStart(args = {}, mode = null) {
    const { plan, option, kind, contact, breach, premise_override: override, author, viewer } = args;
    const preview = mode === PREVIEW;
    /** @param {Refusal | RelayedRefusal | null} r */
    const done = (r) => (preview ? this.#previewOf(args, r) : r);
    /* DEC-49 REGION is-start-member */
    if (!isNamed(author))
      return done(refusal("MACHINE_CANNOT_START", "an option is started by a named member; a machine never creates an action "
        + "from a plan. Nothing was written."));
    /* END DEC-49 REGION is-start-member */
    const o = this.#openPlan(plan, author, viewer, "optionStart");
    if (o.r) return done(o.r);
    const p = o.p;
    const opt = this.#option(p.id, option);
    if (!opt) return done(refuseNoSuchOption(option));
    /* DEC-49 REGION is-start-chosen */
    if (opt.disposition !== "chosen")
      return done(refusal("OPTION_NOT_CHOSEN", `${opt.id} is ${opt.disposition}, not chosen. Nothing was written.`,
        { disposition: opt.disposition }));
    /* END DEC-49 REGION is-start-chosen */
    /* DEC-49 REGION is-start-once */
    if (opt.action)
      return done(refusal("OPTION_STARTED", `${opt.id} was started as ${opt.action}. Nothing was written.`, { action: opt.action }));
    /* END DEC-49 REGION is-start-once */
    /* R18: asked before any write, as actions' write asks it (its R45), and answered through its one site. */
    const member = contactId(contact);
    if (contact !== undefined && contact !== null) {
      let facts = null;
      if (member) { try { facts = this.membership.memberFacts(member); } catch { facts = null; } }
      if (!facts) return done(contactNotAMember());
    }
    /* R42: an outward option serving a matter that may be an infraction whose documentation is not started takes the
       member's reason for going first; documenting is the default, never a gate. */
    const whyFirst = args.why_first;
    const first = this.#documentFirst(p, opt, viewer);
    const givenWhy = whyFirst !== undefined && whyFirst !== null && whyFirst !== "";
    /* DEC-49 REGION is-document-first */
    if ((first.length && !givenWhy) || (givenWhy && !isLine(whyFirst, REASON_MAX)))
      return done(refusal("DOCUMENT_FIRST_NO_REASON", localize("action-plans.index.id_goes_outside_the_team", "{id} goes outside the team before the infraction it serves is documented; say why it goes first, in 1 to {REASON_MAX} characters with no quotation mark, backslash or line break. Nothing was written.", { id: String(opt.id), REASON_MAX: String(REASON_MAX) }), { max: REASON_MAX, matters: first.length }));
    /* END DEC-49 REGION is-document-first */
    const at = this.now();
    const doc = actionDocument({ fields: opt.fields, kind, project: p.project, plan: p.id, option: opt.id, contact: member,
                                 breach: breach === true, override: overrideOf(override), at });
    const r = this.record.transact(/** @returns {{ ok: true, action: string, reminders: SetReminder[] } | PreviewRolledBack | Refusal | RelayedRefusal} */ () => {
      const a = unstated(this.actions.actionCreate({ document: doc, author, viewer }));
      if (!ok(a)) return a;
      /* R54: the tier the option states is the action's first risk-tier history entry, by the starter, in this transaction */
      if (isIn([1, 2, 3], opt.fields.tier)) {
        const t = unstated(this.actions.actionRiskTier({ target: a.id, tier: opt.fields.tier, author, viewer,
          reason: localize("action-plans.index.tier_stated_by_the_option", "the tier option {option} of plan {plan} states", { option: String(opt.id), plan: String(p.id) }) }));
        if (!ok(t)) return t;
      }
      /** @type {SetReminder[]} */
      const set = [];
      for (const rem of opt.reminders || []) {
        const entry = (opt.fields.dates || []).findIndex((d) => d.date === rem.date);
        const s = unstated(this.clocks.reminderSet({ target: a.id, entry, on: rem.on, author: opt.chosenBy || author, viewer }));
        if (!ok(s)) return s;
        set.push({ entry, date: rem.date, on: rem.on, set_by: opt.chosenBy || author });
      }
      /* a reason to go first passed R42's text rule above, so it is a line; `str` trims it */
      const entry = { kind: "start", option: opt.id, action: a.id, ...(first.length && givenWhy ? { why_first: str(whyFirst) } : {}),
                      author, at };
      const w = this.#append(p, entry, { blurb: "Option started" });
      if (!w.ok) return w;
      /* R37: the act went through whole; the preview rolls every row of it back, so no id is spent. */
      if (preview) {
        /** @type {PreviewRolledBack} */
        const rolled = { ok: false, [PREVIEW]: true };
        return rolled;
      }
      /** @type {{ ok: true, action: string, reminders: SetReminder[] }} */
      const started = { ok: true, action: a.id, reminders: set };
      return started;
    });
    /* in a preview the transaction answers its roll-back or a refusal, never a start */
    if (preview) return done(r && (PREVIEW in r || r.ok === true) ? null : r);
    if (!ok(r)) return r;
    return { ok: true, plan: p.id, option: opt.id, action: r.action, reminders: r.reminders, author, at };
  }

  /* R42: the matters of R41 an option going outward would get ahead of: it addresses someone, it is not itself a
     documentation option, and a matter it serves that may be an infraction has no started documentation option. */
  /** @param {PlanHead} p @param {HeldOption} opt @param {PlanViewer | undefined} viewer @returns {Subject[]} */
  #documentFirst(p, opt, viewer) {
    if (!opt.fields.addressee) return [];
    const offers = this.#offerOptions(p.id);
    const own = offers.get(opt.id);
    if (own && own.kind === "document_infraction") return [];
    const started = this.#options(p.id).filter((o) => { const f = offers.get(o.id); return o.action && (f ? f.kind : undefined) === "document_infraction"; })
      .map((o) => subjectKey(found(offers.get(o.id), "Cannot read properties of undefined (reading 'subject')").subject));
    return (opt.fields.subjects || []).filter((s) => !started.includes(subjectKey(s)) && this.#mayBeInfraction(s, viewer));
  }

  /** R37: what `optionStart` (R18) would do with the same arguments, at this instant, writing nothing: R18's own path,
   *  run in a transaction that is rolled back, so no id is allocated, no reminder set and nothing promoted.
   *  @param {OptionStartArgs} [args] @returns {Answer<OptionStarted | StartPreview> | null} */
  optionStartPreview(args = {}) { return this.optionStart(args, PREVIEW); }

  /* R37: the preview's answer. `refused` is R18's refusal, or null when the start would land. A plan or option the
     viewer may not see is answered exactly as R18 answers it; otherwise the action R18 would compose, the reminders
     R29 would set, and `would_start` or the refusal. A matter the viewer may not see is withheld whole (R35). */
  /** @param {OptionStartArgs} args @param {Refusal | RelayedRefusal | null} refused @returns {StartPreview | Refusal | RelayedRefusal | null} */
  #previewOf(args, refused) {
    const { plan, option, kind, contact, breach, premise_override: override, author, viewer } = args;
    const p = this.#plan(plan, viewer);
    const opt = p ? this.#option(p.id, option) : null;
    if (!p || !opt) return refused;
    const see = this.#sight(viewer);
    const fields = see.fields(opt.fields);
    const stated = overrideOf(override);
    /** @type {PreviewLeg[]} */
    const legs = [];
    for (const s of fields.subjects || []) {
      const target = s.kind === "inquiry" ? s.inquiry : s.determination;
      let leg = legs.find((l) => l.target === target);
      if (!leg) legs.push(leg = { target, kind: "rests_on", subjects: [] });
      leg.subjects.push({ subject: s, ...this.#support(s, p.project, viewer) });
    }
    /** @type {PreviewReminder[]} */
    const reminders = (opt.reminders || []).map((rem) => ({ entry: (opt.fields.dates || []).findIndex((d) => d.date === rem.date),
      date: rem.date, on: rem.on, set_by: opt.chosenBy || author }));
    return {
      ok: true, plan: p.id, option: opt.id, preview: true,
      action: { kind: typeof kind === "string" ? kind : null, addressee: fields.addressee ?? null,
                clock: (fields.dates || []).map((d) => ({ date: d.date, basis: d.basis, status: "pending" })), legs,
                plan: p.id, option: opt.id, contact: contact === undefined || contact === null ? null : contactId(contact) || null,
                breach: breach === true, premise_override: stated },
      reminders, would_start: refused === null, ...(refused === null ? {} : { refusal: refused }),
      says: PREVIEW_SAYS, ...(see.withheld ? { out_of_view: true } : {}),
    };
  }

  /** R20: a member closes a plan, with a reason. @param {PlanCloseArgs} [args] @returns {Answer<PlanClosed>} */
  planClose(args = {}) {
    const { id, plan, reason, author, viewer } = args;
    /* DEC-49 REGION is-close-member */
    if (!isNamed(author))
      return refusal("MACHINE_CANNOT_CLOSE_PLAN", "a plan is closed by a named member with a reason; it never closes "
        + "itself. Nothing was written.");
    /* END DEC-49 REGION is-close-member */
    const o = this.#openPlan(id ?? plan, author, viewer, "planClose");
    if (o.r) return o.r;
    const bad = refuseReason(reason, true);
    if (bad) return bad;
    const { note } = args;
    const noted = note !== undefined && note !== null && note !== "";
    /* DEC-49 REGION is-close-note */
    if (noted && (typeof note !== "string" || !note.trim() || note.length > CLOSE_NOTE_MAX))
      return refusal("CLOSE_NOTE_TOO_LONG", `a closing note is words of 1 to ${CLOSE_NOTE_MAX} characters. Nothing was written.`,
        { max: CLOSE_NOTE_MAX });
    /* END DEC-49 REGION is-close-note */
    const r = this.record.transact(() => {
      /* R44: the registered reader's answer at the instant of closing, frozen with the plan; never a refusal. A reason
         passed R4's text rule above (`str` trims it), and a note given is a string. */
      /* an entry of the Plan Log (`LogEntry`) */
      const entry = { kind: "close", reason: str(reason), note: noted && typeof note === "string" ? note : null, summary: this.#closeSummary(o.p.id),
                      author, at: this.now() };
      const w = this.#append(o.p, entry, { state: "closed", blurb: "Plan closed" });
      /** @type {{ ok: true, entry: typeof entry }} */
      const closed = { ok: true, entry };
      return w.ok ? closed : w;
    });
    if (!r.ok) return r;
    return { ok: true, id: o.p.id, state: "closed", reason: r.entry.reason, note: r.entry.note, summary: r.entry.summary,
             closed_by: author, at: r.entry.at };
  }

  /** R44: the one reader of a plan's closing summary (`plan-work` R7 fills it). A second registration is refused.
   *  @param {string} module the registering module's name @param {CloseReader} fn the reader
   *  @returns {Answer<{ ok: true, module: string }>} */
  registerCloseSnapshot(module, fn) {
    const refused = listenerRefusal(this.#closeHolder ? { module: this.#closeHolder.module } : null, module, fn);
    if (refused) return refused;
    this.#closeHolder = { module, fn };
    return { ok: true, module };
  }
  /* R20, R44: the summary the reader answers now, as JSON, or undetermined with why; a throwing reader never undoes the
     close. */
  /** @param {string} planId @returns {CloseSummary} */
  #closeSummary(planId) {
    const h = this.#closeHolder;
    if (!h) return { state: "undetermined", says: localize("action-plans.says.reader_plan_stands", "no reader of where the plan stands is registered, so no summary was kept") };
    try {
      const v = h.fn({ plan: planId });
      if (v === undefined) throw new Error("no answer");
      return { state: "stated", by: h.module, value: /** @type {JsonValue} JSON this module wrote itself */ (JSON.parse(JSON.stringify(v))) };
    } catch {
      return { state: "undetermined", says: localize("action-plans.says.plan_stands_read", "where the plan stands could not be read at the close, so no summary was kept") };
    }
  }
  /* R20, R50: a closed plan's close: `at` the instant the close was recorded (the one field naming the plan's closing
     instant, which other modules read), who, why, the note and the frozen summary. */
  /** @param {ClosedHead} p @returns {ClosedView} */
  #closedView(p) {
    const h = /** @type {HistoryRow | null} this module's own `plan_history` row */ (this.#one(`SELECT * FROM plan_history WHERE plan_id=? AND kind='close' ORDER BY seq DESC LIMIT 1`, p.id));
    const e = h ? /** @type {LogEntry} an entry this module wrote */ (unjson(h.entry_json, {})) : null;
    return { by: p.closedBy, at: p.closedAt, reason: p.closeReason, note: (e ? e.note : undefined) ?? null,
             summary: (e ? e.summary : undefined) ?? { state: "undetermined", says: localize("action-plans.says.plan_closed_closing", "this plan was closed before closing summaries were kept") } };
  }

  /** R45: the closing notes of the project's closed plans the viewer may see, newest first, at most 50; the planning run
   *  reads them when the group plans again. @param {ClosingNotesArgs} [args] @returns {Answer<ClosingNotes>} */
  closingNotesOf({ project, viewer } = {}) {
    if (typeof project !== "string" || !project || !this.#sees(project, viewer)) return { ok: true, project: project ?? null, items: [] };
    const items = /** @type {readonly PlanRow[]} this module's own `plans` rows */ (this.#rows(`SELECT * FROM plans WHERE project_id=? AND state='closed' ORDER BY closed_at DESC, plan_id DESC LIMIT ?`,
      project, CLOSING_NOTES_MAX)).map((r) => {
      const c = this.#closedView({ id: r.plan_id, closedBy: r.closed_by, closedAt: r.closed_at, closeReason: r.close_reason });
      return { plan: r.plan_id, title: r.title, closed_by: c.by, closed_at: c.at, reason: c.reason, note: c.note };
    });
    return { ok: true, project, items };
  }

  /** R43 (in process, for `plan-work` R10 only): write the re-examination's machine marks on a plan, each labelled
   *  machine work with its cause, the response recorded (`{action, ord}`, or `"<action>#<ord>"`). A mark decides
   *  nothing: it never changes a disposition, scenario, judgement or start (R24), and is answered apart. A mark that is
   *  not one is skipped and named, never written. @param {PlanMarkArgs} [args] @returns {Answer<PlanMarked>} */
  planMark({ plan, marks, cause } = {}) {
    const p = this.#plan(plan, null);
    if (!p) return noSuchPlan(plan);
    if (p.state === "closed") return refusePlanClosed(p.id);
    const c = causeOf(cause);
    const list = isList(marks) ? marks.slice(0, MARKS_MAX) : [];
    /** @type {MarkSkipped[]} */
    const skipped = [];
    /** @type {MarkWrite[]} */
    const good = [];
    list.forEach((m, index) => {
      const why = c ? markFault(m) : "a mark names the response that caused it: {action, ord}";
      /* a mark with no fault is an object (`markFault`) */
      if (why) skipped.push({ index, why }); else if (isObj(m)) good.push(normMark(m));
    });
    if (isList(marks) && marks.length > MARKS_MAX) skipped.push({ index: MARKS_MAX, why: localize("action-plans.why.marks_act", "at most {marks_max} marks in one act", { marks_max: String(MARKS_MAX) }) });
    const at = this.now();
    this.record.transact(() => {
      const held = /** @type {{ n: number | null } | null} this module's own `plan_marks` row */ (this.#one(`SELECT MAX(n) AS n FROM plan_marks WHERE plan_id=?`, p.id));
      let n = (held ? held.n : undefined) || 0;
      for (const m of good)
        this.#exec(`INSERT INTO plan_marks (plan_id, n, kind, mark_json, cause_json, at) VALUES (?,?,?,?,?,?)`,
          p.id, ++n, m.kind, JSON.stringify(m), JSON.stringify(c), at);
    });
    return { ok: true, plan: p.id, written: good.length, skipped, at };
  }
  /* R43: the plan's marks, apart from what members decided, oldest first; one about an option or a phase the viewer
     reads with the plan. */
  /** @param {string} planId @returns {MarkView[]} */
  #marksView(planId) {
    return /** @type {readonly MarkRow[]} this module's own `plan_marks` rows */ (this.#rows(`SELECT * FROM plan_marks WHERE plan_id=? ORDER BY n`, planId)).map((r) => ({
      .../** @type {Mark} a mark this module wrote */ (unjson(r.mark_json, {})), cause: /** @type {MarkCause | null} a cause this module wrote */ (unjson(r.cause_json, null)), at: r.at, label: MARK_LABEL }));
  }

  /** R40: a member pauses an open plan, with a reason and perhaps a day to look at it again. What the plan set running
   *  (its actions' clocks, escalations, watches) continues; its own checkpoints are not due (R17).
   *  @param {PlanPauseArgs} [args] @returns {Answer<PlanPaused>} */
  planPause(args = {}) { return this.#pauseAct("pause", args); }
  /** R40: a member resumes a paused plan, with a reason. @param {PlanPauseArgs} [args] @returns {Answer<PlanPaused>} */
  planResume(args = {}) { return this.#pauseAct("resume", args); }
  /** @param {"pause" | "resume"} kind @param {PlanPauseArgs} [args] @returns {Answer<PlanPaused>} */
  #pauseAct(kind, { id, plan, reason, look_again: lookAgain, author, viewer } = {}) {
    if (!isNamed(author)) return machineCannotPlan();
    const o = this.#openPlan(id ?? plan, author, viewer, kind === "pause" ? "planPause" : "planResume");
    if (o.r) return o.r;
    const bad = refuseReason(reason, true);
    if (bad) return bad;
    const given = lookAgain !== undefined && lookAgain !== null && lookAgain !== "";
    /* DEC-49 REGION is-look-again-day */
    if (given && (kind !== "pause" || !isDay(lookAgain)))
      return refusal("LOOK_AGAIN_REFUSED", kind !== "pause" ? "a day to look again is set when a plan is paused. Nothing was written."
        : "look_again is a day written YYYY-MM-DD. Nothing was written.");
    /* END DEC-49 REGION is-look-again-day */
    /* DEC-49 REGION is-plan-pausable */
    if (kind === "pause" && o.p.state !== "open")
      return refusal("PLAN_NOT_OPEN", `plan ${o.p.id} is ${o.p.state}, not open. Nothing was written.`, { state: o.p.state });
    /* END DEC-49 REGION is-plan-pausable */
    /* DEC-49 REGION is-plan-paused */
    if (kind === "resume" && o.p.state !== "paused")
      return refusal("PLAN_NOT_PAUSED", `plan ${o.p.id} is ${o.p.state}, not paused. Nothing was written.`, { state: o.p.state });
    /* END DEC-49 REGION is-plan-paused */
    /* a reason passed R4's text rule above (`str` trims it); a day given to a pause passed `isDay` */
    const lookAt = given && typeof lookAgain === "string" ? lookAgain : null;
    /* an entry of the Plan Log (`LogEntry`) */
    const entry = { kind, reason: str(reason), ...(kind === "pause" ? { look_again: lookAt } : {}),
                    author, at: this.now() };
    /* R46 (a): the document's state moves along record-grammar's edge in the same act as its Plan Log entry. */
    const w = this.#append(o.p, entry, { state: kind === "pause" ? "paused" : "open", blurb: kind === "pause" ? "Plan paused" : "Plan resumed" });
    if (!w.ok) return w;
    return { ok: true, id: o.p.id, state: kind === "pause" ? "paused" : "open", reason: entry.reason,
             ...(kind === "pause" ? { look_again: lookAt } : {}), author, at: entry.at };
  }
  /* R40: the plan's current pause (the latest pause act, when the plan is paused), else null. */
  /** @param {PlanHead} p @returns {PauseHeld | null} */
  #pause(p) {
    if (p.state !== "paused") return null;
    const h = /** @type {HistoryRow | null} this module's own `plan_history` row */ (this.#one(`SELECT * FROM plan_history WHERE plan_id=? AND kind='pause' ORDER BY seq DESC LIMIT 1`, p.id));
    if (!h) return null;
    const e = /** @type {LogEntry} an entry this module wrote */ (unjson(h.entry_json, {}));
    return { seq: h.seq, since: h.at, by: h.author, reason: h.reason ?? null, look_again: e.look_again ?? null };
  }

  /** R40, R46 (b): each paused plan whose `look_again` day has come at `nowMs`, oldest day first, for `action-producers`
   *  (`plan-look-again`). One item per pause (`pause` names it), so a reader tells it once. The day is `nowMs`'s local
   *  day in the plan's zone (actions' `place()` and `zoneOf`, its R68; K1444 (iii)), never the UTC day; with no zone held
   *  it is undetermined and no plan is answered due by it. Writes nothing. @param {DueArgs} [args] @returns {Answer<LookAgain>} */
  plansToLookAgain({ nowMs, limit } = {}) {
    const now = typeof nowMs === "number" && Number.isFinite(nowMs) ? nowMs : this.#nowMs();
    const cap = typeof limit === "number" && Number.isInteger(limit) && limit > 0 ? Math.min(limit, DUE_MAX) : DUE_MAX;
    const today = this.#localDay(now, this.#zone());
    if (today === null)
      return { ok: true, as_of: iso(now), day: { state: "undetermined", says: LOOK_AGAIN_UNDETERMINED }, items: [], truncated: false, limit: cap };
    /** @type {LookAgainItem[]} */
    const items = [];
    for (const r of /** @type {readonly { plan_id: string }[]} this module's own `plans` rows */ (this.#rows(`SELECT plan_id FROM plans WHERE state='paused' ORDER BY plan_id`))) {
      /* every plan reads for an internal read */
      const p = found(this.#plan(r.plan_id, null), "Cannot read properties of null (reading 'state')");
      const pz = this.#pause(p);
      if (!pz || !pz.look_again || pz.look_again > today) continue;
      items.push({ plan: p.id, project: p.project, title: p.title, look_again: pz.look_again, paused_by: pz.by,
                   paused_at: pz.since, reason: pz.reason, pause: `${p.id}#${pz.seq}` });
    }
    items.sort((a, b) => (a.look_again < b.look_again ? -1 : a.look_again > b.look_again ? 1 : a.plan < b.plan ? -1 : 1));
    return { ok: true, as_of: iso(now), day: today, items: items.slice(0, cap), truncated: items.length > cap, limit: cap };
  }
  /* R46 (b), R48: the team's governing zone (jurisdictions R98, K5292: its stated `team_time_zone`, else the profiles'), else the
     zone the place states (actions R68), or null when none is held. */
  /** @returns {string | null} */
  #zone() {
    /** @type {string | null} */
    let g = null;
    try { g = governingZone(this.record.getSetting("jurisdiction_profiles"), this.record.getSetting("team_time_zone")); } catch { g = null; }
    return g || zoneOf(this.actions.place()) || null;
  }
  /* R46 (b), R48: the local day of `ms` in `zone`, or null when no zone is held or the day cannot be read (K1444 (iii):
     never the UTC day in its place). */
  /** @param {number} ms @param {string | null} zone @returns {string | null} */
  #localDay(ms, zone) {
    if (!zone || !Number.isFinite(ms)) return null;
    /** @type {unknown} civil-time's local day */
    let d;
    try { d = localDay(iso(ms), zone); } catch { return null; }
    return typeof d === "string" && isDay(d) ? d : null;
  }

  /* ===================================================================== *
   * THE READS
   * ===================================================================== */

  /** R6, R8, R19, R32, R34: the plan as the record stands at `nowMs`; R35: what the viewer may not see withheld whole,
   *  and `out_of_view: true` when anything was. @param {PlanReadArgs} [args] @returns {Answer<PlanRead>} */
  planRead({ id, nowMs, viewer } = {}) {
    const p = this.#plan(id, viewer);
    if (!p) return noSuchPlan(id);
    const now = typeof nowMs === "number" && Number.isFinite(nowMs) ? nowMs : this.#nowMs();
    const see = this.#sight(viewer);
    const all = this.#subjectsOf(p.id, { all: true });
    const current = all.filter((s) => s.removedSeq === null);
    const inPlan = new Set(current.map((s) => s.key));
    /** @type {Map<string, Liveness>} */
    const live = new Map(/** @type {[string, Liveness][]} none yet */ ([]));
    const subjects = current.filter((s) => see.subject(s.subject)).map((s) => {
      /* a subject the viewer sees has a liveness (`#sight` asked the same reads) */
      const read = found(this.#liveness(s.subject, viewer), "Cannot read properties of null (reading 'Symbol(action-plans withheld)')");
      /** @type {Liveness} */
      let lv = read;
      if (WITHHELD in read) { see.withheld = true; lv = { state: read.state }; }
      live.set(s.key, lv);
      /** @type {SubjectView} */
      const out = { subject: s.subject, key: s.key, ...this.#support(s.subject, p.project, viewer), liveness: lv,
                    added_by: s.addedBy, added_at: s.addedAt };
      if (s.subject.kind === "inquiry" && s.subject.act) {
        const since = this.#determinedSince(s.subject, inPlan, viewer);
        if (since.length) out.determined_since = since;
      }
      if (s.subject.kind === "outcome") out.escalation = this.#escalationOf(s.subject, viewer);
      return out;
    });
    const held = this.#options(p.id);
    const options = held.map((o) => this.#optionView(p, o, live, viewer, see));
    const scenarios = this.#scenarios(p.id).map((sc) => this.#scenarioView(p, sc, viewer, see, now));
    const proposals = /** @type {readonly ProposalRow[]} this module's own `plan_option_proposals` rows */ (this.#rows(`SELECT * FROM plan_option_proposals WHERE plan_id=? AND machine=0 ORDER BY n`, p.id))
      .map((r) => this.#proposalView(r, see, viewer));
    const runs = this.#planRuns(p.id).map((run) => ({ run, proposals: this.#tray(p.id, run, see, viewer) }));
    const removed = all.filter((s) => s.removedSeq !== null && !inPlan.has(s.key) && see.subject(s.subject))
      .map((s) => ({ subject: s.subject, key: s.key }));
    const checks = this.#checks(p, options, scenarios, live, now, viewer, new Map(held.map((o) => [o.id, o.fields])));
    const history = this.#historyView(p.id, see);
    const pz = this.#pause(p);
    return {
      ok: true, id: p.id, project: p.project, title: p.title, state: p.state, opened_by: p.openedBy, opened_at: p.openedAt,
      ...(p.state === "closed" ? { closed: this.#closedView(p) } : { close_note_prompt: CLOSE_NOTE_PROMPT }),
      pause: pz ? { since: pz.since, by: pz.by, reason: pz.reason, look_again: pz.look_again,
                    running: this.#running(options, subjects), says: PAUSED_SAYS } : null,
      as_of: iso(now), work_kinds: this.#workKinds(p.project), subjects, removed_subjects: removed,
      offers: this.#offers(p, subjects, held, viewer, see),
      options, proposals, planning_runs: runs, scenarios, checks, marks: this.#marksView(p.id), history,
      decisions: decisionsOf(history), ...(see.withheld ? { out_of_view: true } : {}),
    };
  }

  /* R40: what a paused plan set running and which continues: its started options' actions not yet ended, with their
     states, and its determined matters' escalations not ended. Watches are `plan-work`'s (its R7, R9). */
  /** @param {OptionView[]} options @param {SubjectView[]} subjects @returns {Running} */
  #running(options, subjects) {
    /** @type {RunningAction[]} */
    const actions = [];
    for (const o of options) if (o.action && !isIn(["resolved", "abandoned"], o.action.state))
      actions.push({ option: o.id, action: o.action.id, state: o.action.state });
    /** @type {RunningEscalation[]} */
    const escalations = [];
    for (const s of subjects) if (s.escalation && s.escalation.id && s.escalation.state !== "ended")
      escalations.push({ subject: s.subject, escalation: s.escalation.id, state: s.escalation.state, stage: s.escalation.stage });
    return { actions, escalations };
  }

  /* R6, R35: the plan's history as the viewer may read it. An act about a subject the viewer may not see leaves the
     list; an unseen subject, action or track leaves the entry that names it. When an act is withheld, no entry carries
     its `seq`, so the gap counts nothing. */
  /** @param {string} planId @param {Sight} see @returns {HistoryEntry[]} */
  #historyView(planId, see) {
    let dropped = false;
    /** @type {HistoryEntry[]} */
    const out = [];
    for (const h of this.#history(planId)) {
      if ((h.kind === "subject_add" || h.kind === "subject_remove") && !see.subject(h.subject)) { dropped = true; continue; }
      const e = { ...h };
      if (h.kind === "open" && Array.isArray(h.subjects)) e.subjects = h.subjects.filter((x) => see.subject(x && x.subject));
      /* an entry's fields are the fields an act recorded (`OptionFields`) */
      if (h.fields) e.fields = see.fields(/** @type {OptionFields} an entry this module wrote */ (h.fields));
      if (h.phases) e.phases = see.phases(h.phases);
      if (h.kind === "start" && typeof h.action === "string" && !see.action(h.action)) { delete e.action; see.withheld = true; }
      out.push(e);
    }
    return dropped ? out.map(({ seq, ...e }) => e) : out;
  }

  /** R21: the project's `work_kinds` as its document states them, or undetermined; it gates, filters and orders nothing.
   *  @param {string} project @returns {WorkKindsRead} */
  #workKinds(project) {
    /** @type {FrontMap} */
    const fm = parseFm(this.#text(project)) || {};
    return Array.isArray(fm.work_kinds) ? { state: "stated", kinds: fm.work_kinds }
      : { state: "undetermined", says: localize("action-plans.says.project_states_kinds", "the project states no kinds of work") };
  }

  /* R5: the outcomes of determinations recorded on a suspected subject's act, beside it; nothing is added without a member. */
  /** @param {InquirySubject} s @param {Set<string>} inPlan @param {PlanViewer | undefined} viewer @returns {DeterminedSince[]} */
  #determinedSince(s, inPlan, viewer) {
    /** @type {DeterminedSince[]} */
    const out = [];
    /** @type {unknown} the page's cursor, as conformance answers it */
    let after = null;
    for (let page = 0; page < 10; page++) {
      const r = this.conformance.determinationsFor({ act: s.act, live: true, after, viewer });
      if (!ok(r)) break;
      for (const d of r.items || [])
        for (const o of Array.isArray(d.outcomes) ? d.outcomes : []) {
          if (!o || typeof o.standard !== "string") continue;
          if (s.standards && !s.standards.includes(o.standard)) continue;
          /** @type {OutcomeSubject} */
          const sub = { kind: "outcome", determination: d.id, standard: o.standard };
          if (!inPlan.has(subjectKey(sub))) out.push({ ...sub, outcome: o.outcome ?? null });
        }
      if (!r.truncated) break;
      after = r.cursor ?? (r.items || []).at(-1)?.id ?? null;
      if (!after) break;
    }
    return out;
  }

  /* R6: a determined subject's escalation with its stage (escalation R22). */
  /** @param {OutcomeSubject} s @param {PlanViewer | undefined} viewer @returns {EscalationRead | null} */
  #escalationOf(s, viewer) {
    const l = unstated(this.escalation.escalationsFor({ determination: s.determination, viewer }));
    if (!ok(l)) return { state: "undetermined", says: localize("action-plans.says.escalations_determination_read", "the escalations of that determination could not be read") };
    const items = l.items || [];
    const cur = items.filter((e) => e.state !== "ended").at(-1) || items.at(-1) || null;
    return cur ? { id: cur.id, state: cur.state, stage: cur.stage, stage_name: cur.stage_name ?? null } : null;
  }

  /* R6, R8, R35: one option as the viewer may read it: a subject they may not see leaves its `subjects`,
     `subjects_liveness` and `available`, and an action they may not see leaves the `action` key. Whether every matter it
     serves is no longer live is said only when every one is seen. */
  /** @param {PlanHead} p @param {HeldOption} o @param {Map<string, Liveness>} live @param {PlanViewer | undefined} viewer
   *  @param {Sight} see @returns {OptionView} */
  #optionView(p, o, live, viewer, see) {
    const f = see.fields(o.fields);
    const whole = (o.fields.subjects || []).length === (f.subjects || []).length;
    /** @type {{ key: string, liveness: Liveness }[]} */
    const bound = (f.subjects || []).map((s) => ({ key: subjectKey(s), liveness: live.get(subjectKey(s)) || { state: "subject_removed" } }));
    const anyLive = !whole || bound.some((b) => b.liveness.state === "live");
    const revisions = /** @type {readonly RevisionRow[]} this module's own `plan_option_revisions` rows */ (this.#rows(`SELECT * FROM plan_option_revisions WHERE plan_id=? AND option_id=? ORDER BY rev`, p.id, o.id))
      .map((r) => ({ rev: r.rev, fields: see.fields(/** @type {OptionFields} the fields this module wrote */ (unjson(r.fields_json, {}))), reason: r.reason ?? null, author: r.author, at: r.at }));
    const dispositions = /** @type {readonly HistoryRow[]} this module's own `plan_history` rows */ (this.#rows(`SELECT * FROM plan_history WHERE plan_id=? AND kind='dispose' ORDER BY seq`, p.id))
      .map((h) => ({ .../** @type {LogEntry} an entry this module wrote */ (unjson(h.entry_json, {})), seq: h.seq })).filter((e) => (e.options || []).includes(o.id))
      .map((e) => ({ disposition: e.disposition, reason: e.reason ?? null, author: e.author, at: e.at }));
    /** @type {OptionView} */
    const out = { id: o.id, ...f, disposition: o.disposition, dispositions, revisions, subjects_liveness: bound,
                  ...(anyLive ? {} : { says: localize("action-plans.says.matter_option_serves", "every matter this option serves is no longer live") }),
                  added_by: o.createdBy, added_at: o.createdAt, proposal: o.proposal,
                  reminders: o.disposition === "chosen" ? o.reminders ?? [] : null };
    Object.assign(out, this.#origin(o.proposal ? this.#proposalRow(o.proposal) : null));
    if (o.action) {
      const a = this.actions.actionRead({ id: o.action, viewer });
      if (ok(a)) out.action = { id: o.action, state: a.current_state ?? null, started_by: o.startedBy, started_at: o.startedAt };
      else see.withheld = true;
    } else out.action = null;
    if (f.category === "legal") {
      out.available = (f.subjects || []).filter((s) => s.kind === "outcome").map((s) => {
        const av = this.filings.availableActions({ determination: s.determination, viewer });
        return { determination: s.determination, ...(ok(av) ? { available: av } : { state: "undetermined", says: localize("action-plans.says.available_actions_read", "the available actions could not be read") }) };
      });
    }
    return out;
  }

  /** @param {PlanHead} p @param {HeldScenario} sc @param {PlanViewer | undefined} viewer @param {Sight} see @param {number} now
   *  @returns {ScenarioView} */
  #scenarioView(p, sc, viewer, see, now) {
    const { judged, times, starts } = this.#timed(p, sc, viewer, now);
    const shown = see.phases(sc.phases);
    const aside = this.#asides(p.id).get(sc.scenario) || null;
    return { scenario: sc.scenario, version: sc.version, versions: sc.versions, name: sc.name, set_by: sc.author, set_at: sc.at,
             set_aside: aside,
             phases: shown.map((ph) => {
               const t = found(times.get(ph.id), "Cannot read properties of undefined (reading 'started')"), j = judged.get(ph.id) || null;
               /* R38: a duty start with its occurrence, state, derivation and whether it holds; withheld with its duty (R35). */
               const d = isObj(ph.starts) && ph.starts.when_duty ? starts.get(ph.id) : null;
               return { ...ph, started: t.started, started_at: t.at, earliest: t.earliest, checkpoint_due: t.due,
                        judgement: j, ...(j ? { leads_to: this.#leadsTo(ph, sc.phases, j.judged) } : {}), ...(d ? { duty_start: d } : {}) };
             }),
             history: /** @type {readonly ScenarioRow[]} this module's own `plan_scenarios` rows (four of their columns) */ (this.#rows(`SELECT version, name, author, at FROM plan_scenarios WHERE plan_id=? AND scenario=? ORDER BY version`,
               p.id, sc.scenario)).map((r) => ({ version: r.version, name: r.name, set_by: r.author, set_at: r.at })) };
  }

  /** R19: the checks, each with its reason; derived on read, they refuse and change nothing. */
  /* `held` maps an option to its fields as recorded: whether an option rests only on suspected matters is the plan's own
     fact, asked of every subject it serves, seen or not (R35 withholds the subject, not what the plan says of it). */
  /** @param {PlanHead} p @param {OptionView[]} options @param {ScenarioView[]} scenarios @param {Map<string, Liveness>} live
   *  @param {number} now @param {PlanViewer | undefined} viewer @param {Map<string, OptionFields>} held @returns {PlanCheck[]} */
  #checks(p, options, scenarios, live, now, viewer, held) {
    /** @type {PlanCheck[]} */
    const out = [];
    /* R48: the date checks compare on the plan's local day (R46 (b)'s zone), never the UTC day; with no zone held each is
       answered undetermined with its reason, never computed on the UTC day and never left out. */
    const zone = this.#zone();
    const today = this.#localDay(now, zone);
    /** @param {OptionView} o @returns {boolean} */
    const outward = (o) => !!o.addressee;
    /** @param {OptionView} o @returns {boolean} */
    const pending = (o) => !["declined", "done"].includes(o.disposition) && !o.action;
    for (const o of options) {
      /* A declined option is set aside: no check is asked of it. */
      if (o.disposition === "declined") continue;
      if (pending(o)) for (const d of o.dates || []) {
        if (today === null)
          out.push({ check: "date_past", option: o.id, date: d.date, state: "undetermined",
                     says: localize("action-plans.says.whether_regulated_date", "whether {id}'s regulated date {date} has passed cannot be told: {day_undetermined}", { id: String(o.id), date: String(d.date), day_undetermined: String(DAY_UNDETERMINED) }) });
        else if (d.date < today) out.push({ check: "date_past", option: o.id, date: d.date, says: localize("action-plans.says.regulated_date_passed", "{id}'s regulated date {date} has passed ({basis})", { id: String(o.id), date: String(d.date), basis: String(d.basis) }) });
      }
      const states = (o.subjects_liveness || []).map((b) => b.liveness.state);
      if (states.length && !states.includes("live") && o.says)
        out.push({ check: "subjects_not_live", option: o.id, says: localize("action-plans.says.matter_serves_longer", "every matter {id} serves is no longer live", { id: String(o.id) }) });
      const hypothetical = ((held.get(o.id) || o).subjects || []).every((s) => s.kind === "inquiry");
      if (outward(o) && hypothetical)
        out.push({ check: "outward_on_hypothesis", option: o.id, says: localize("action-plans.says.addresses_someone_outside", "{id} addresses someone outside the team and rests only on suspected matters: nothing it serves is determined yet", { id: String(o.id) }) });
      if (o.lobbying && o.enforces) {
        let superseded = false;
        if (o.enforces.standard) {
          const s = this.standards.standardRead({ id: o.enforces.standard, viewer });
          superseded = ok(s) && !!(s.superseded_by ?? ("supersededBy" in s ? s.supersededBy : undefined));
        } else if (o.enforces.subject) {
          const d = this.#determination(o.enforces.subject.determination, viewer);
          superseded = !!d && d.live === false;
        }
        if (superseded) out.push({ check: "enforces_superseded", option: o.id, says: localize("action-plans.says.requirement_seeks_enforced", "the requirement {id} seeks enforced has been superseded", { id: String(o.id) }) });
      }
    }
    const byId = new Map(options.map((o) => [o.id, o]));
    /* R39: a scenario set aside is not checked. */
    for (const sc of scenarios.filter((x) => !x.set_aside)) {
      for (const ph of sc.phases) {
        const start = ph.earliest ? this.#localDay(msOf(ph.earliest), zone) : null;
        for (const oid of ph.options) {
          const o = byId.get(oid);
          if (o && ph.earliest && start === null) for (const d of o.dates || [])
            out.push({ check: "date_before_phase", scenario: sc.scenario, phase: ph.id, option: oid, date: d.date, start: null, state: "undetermined",
              says: localize("action-plans.says.whether_regulated_date_falls", "whether {oid}'s regulated date {date} falls before phase {id} can start cannot be told: {day_undetermined}", { oid: String(oid), date: String(d.date), id: String(ph.id), day_undetermined: String(DAY_UNDETERMINED) }) });
          if (o && start) for (const d of o.dates || [])
            if (d.date < start) out.push({ check: "date_before_phase", scenario: sc.scenario, phase: ph.id, option: oid, date: d.date, start,
              says: localize("action-plans.says.regulated_date_falls", "{oid}'s regulated date {date} falls before phase {id} can start ({start})", { oid: String(oid), date: String(d.date), id: String(ph.id), start: String(start) }) });
        }
        const miss = unbranched(ph, sc.phases);
        if (miss.length) out.push({ check: "unbranched", scenario: sc.scenario, phase: ph.id, outcomes: miss,
          says: localize("action-plans.says.phase_checkpoint_leads", "phase {id}'s checkpoint leads nowhere when judged {miss}", { id: String(ph.id), miss: String(miss.join(" or ")) }) });
        const hostile = ph.options.some((x) => { const bx = byId.get(x); return bx && outward(bx); });
        if (hostile && !(ph.checkpoint && !unbranched(ph, sc.phases).includes("not_met")))
          out.push({ check: "no_hostile_branch", scenario: sc.scenario, phase: ph.id,
            says: localize("action-plans.index.phase_id_addresses_someone_outside", "phase {id} addresses someone outside the team and has no branch for a hostile response (a refusal, obstruction or retaliation): give it a checkpoint whose not_met judgement leads somewhere", { id: String(ph.id) }) });
      }
    }
    return out.map((c) => ({ ...c, informs: CHECK_SAYS }));
  }

  /** R7: the plans the viewer may see, in id order, at most 200 per page. @param {PlansForArgs} [args] @returns {Answer<PlansPage>} */
  plansFor({ project = null, subject = null, state = null, after = null, limit = null, viewer } = {}) {
    const cap = Number.isInteger(Number(limit)) && Number(limit) > 0 ? Math.min(Number(limit), PLANS_PAGE_MAX) : PLANS_PAGE_MAX;
    const ns = normSubject(subject);
    const s = subject === null || subject === undefined || subject === "" ? null
      : typeof subject === "string" ? subject : (ns ? subjectKey(ns) : "\u0000");
    const see = this.#sight(viewer);
    /* R35: a matter the viewer may not see finds nothing, so a plan's holding it is not told. */
    const asked = s === null ? null : subjectOfKey(s);
    if (asked && !see.subject(asked)) return { ok: true, items: [], truncated: false, cursor: null, limit: cap };
    /** @type {string[]} */
    const where = [];
    /** @type {unknown[]} */
    const args = [];
    if (project) { where.push("p.project_id=?"); args.push(String(project)); }
    if (state) { where.push("p.state=?"); args.push(String(state)); }
    if (s !== null) { where.push("EXISTS (SELECT 1 FROM plan_subjects x WHERE x.plan_id=p.plan_id AND x.skey=? AND x.removed_seq IS NULL)"); args.push(s); }
    let cursor = after ? String(after) : "";
    /** @type {PlanListed[]} */
    const items = [];
    let truncated = false;
    for (;;) {
      const rows = /** @type {readonly PlanRow[]} this module's own `plans` rows */ (this.#rows(`SELECT * FROM plans p WHERE p.plan_id > ? ${where.length ? `AND ${where.join(" AND ")}` : ""}
                               ORDER BY p.plan_id LIMIT ?`, cursor, ...args, cap + 1));
      for (const r of rows) {
        cursor = r.plan_id;
        if (!this.#sees(r.project_id, viewer)) continue;
        if (items.length === cap) { truncated = true; break; }
        const held = this.#subjectsOf(r.plan_id).map((x) => x.subject);
        const shown = see.subjects(held);
        /* R45: a closed plan's closing note answers here too, so the planning run reads it through the read it has. */
        const closing = r.state === "closed" ? { closing_note: this.#closedView({ id: r.plan_id, closedBy: r.closed_by,
          closedAt: r.closed_at, closeReason: r.close_reason }).note } : {};
        items.push({ id: r.plan_id, project: r.project_id, title: r.title, state: r.state, opened_by: r.opened_by,
                     opened_at: r.opened_at, subjects: shown, ...closing, ...(shown.length !== held.length ? { out_of_view: true } : {}) });
      }
      if (truncated || rows.length <= cap) break;
    }
    return { ok: true, items, truncated, cursor: truncated ? found(items.at(-1), "Cannot read properties of undefined (reading 'id')").id : null, limit: cap };
  }

  /** R17: for open plans, the checkpoints whose day has come and that no member has judged, oldest first.
   *  @param {DueArgs} [args] @returns {Answer<CheckpointsDue>} */
  checkpointsDue({ nowMs, limit } = {}) {
    const now = typeof nowMs === "number" && Number.isFinite(nowMs) ? nowMs : this.#nowMs();
    const cap = typeof limit === "number" && Number.isInteger(limit) && limit > 0 ? Math.min(limit, DUE_MAX) : DUE_MAX;
    /** @type {DueCheckpoint[]} */
    const items = [];
    for (const r of /** @type {readonly { plan_id: string }[]} this module's own `plans` rows */ (this.#rows(`SELECT plan_id FROM plans WHERE state='open' ORDER BY plan_id`))) {
      /* every plan reads for an internal read */
      const p = found(this.#plan(r.plan_id, null), "Cannot read properties of null (reading 'id')");
      const asides = this.#asides(p.id);
      for (const sc of this.#scenarios(p.id).filter((x) => !asides.has(x.scenario))) {
        const { judged, times } = this.#timed(p, sc, null, now);
        for (const ph of sc.phases) {
          const t = found(times.get(ph.id), "Cannot read properties of undefined (reading 'due')");
          if (!t.due || msOf(t.due) > now || judged.has(ph.id)) continue;
          items.push({ plan: p.id, project: p.project, scenario: sc.scenario, version: sc.version, phase: ph.id,
                       set_by: sc.author, due: t.due, days_since_due: Math.floor((now - msOf(t.due)) / DAY_MS) });
        }
      }
    }
    items.sort((a, b) => instantOrder(a.due, b.due) || (a.plan < b.plan ? -1 : a.plan > b.plan ? 1 : 0)
      || a.scenario - b.scenario || (a.phase < b.phase ? -1 : a.phase > b.phase ? 1 : 0));
    return { ok: true, as_of: iso(now), items: items.slice(0, cap), truncated: items.length > cap, limit: cap };
  }

  /* R34: the plan's planning runs, oldest first: those recorded at their open, and any that proposed. */
  /** @param {string} planId @returns {string[]} */
  #planRuns(planId) {
    const runs = /** @type {readonly RunRow[]} this module's own `plan_runs` rows (two of their columns) */ (this.#rows(`SELECT run, opened_at FROM plan_runs WHERE plan_id=?`, planId)).map((r) => ({ run: r.run, at: r.opened_at }));
    for (const r of /** @type {readonly { run: string, at: string }[]} this module's own `plan_option_proposals` rows */ (this.#rows(`SELECT run, MIN(at) AS at FROM plan_option_proposals WHERE plan_id=? AND run IS NOT NULL GROUP BY run`, planId)))
      if (!runs.some((x) => x.run === r.run)) runs.push({ run: r.run, at: r.at });
    return runs.sort((a, b) => instantOrder(a.at, b.at) || (a.run < b.run ? -1 : 1)).map((r) => r.run);
  }
  /* R34: every proposal of a planning run, in the run's order (R31's submission order, the assistant's order of
     strength, strongest first), with no cut-off and no paging (Actions D17, K2443). */
  /** @param {string} planId @param {string} run @param {Sight} see @param {PlanViewer | undefined} viewer @returns {ProposalView[]} */
  #tray(planId, run, see, viewer) {
    return /** @type {readonly ProposalRow[]} this module's own `plan_option_proposals` rows */ (this.#rows(`SELECT * FROM plan_option_proposals WHERE plan_id=? AND run=? ORDER BY run_ord`, planId, run))
      .map((r) => this.#proposalView(r, see, viewer));
  }

  /** R34: the tray: every proposal of a planning run, in the run's order, strongest first; the order is the only sign
   *  of strength, and nothing is cut off or paged. @param {PlanProposalsArgs} [args] @returns {Answer<PlanProposals>} */
  planProposals({ plan, run, viewer } = {}) {
    const p = this.#plan(plan, viewer);
    if (!p) return noSuchPlan(plan);
    const runs = this.#planRuns(p.id);
    const named = typeof run === "string" && run.trim() ? run.trim() : null;
    if (named && !runs.includes(named)) return refuseRunOtherPlan(named);
    const r = named ?? runs.at(-1) ?? null;
    if (!r) return { ok: true, plan: p.id, run: null, proposals: [] };
    const see = this.#sight(viewer);
    return { ok: true, plan: p.id, run: r, proposals: this.#tray(p.id, r, see, viewer),
             says: localize("action-plans.says.assistant_proposals_order", "every one of the assistant's proposals in its own order, strongest first; no score is recorded or answered"),
             ...(see.withheld ? { out_of_view: true } : {}) };
  }

  /** R51: a member asks the assistant for options on one plan. It opens the plan's planning run (`ai-runs.open`, mode
   *  `plan`, its R46; the run's proposals reach the tray, R31, R34), over the plan's project, the member its actor, as
   *  `plan-work` opens its re-examination run. While a planning run of this plan is running it opens none and answers
   *  that run (`existed: true`). It records no option, proposal or disposition: a member's own proposal is
   *  `optionPropose` (R11). A refusal of `ai-runs.open` is passed through unchanged. */
  /** @param {PlanAskArgs} [args] @returns {Promise<Answer<PlanAsked> | OpenAnswer>} */
  async planAsk(args = {}) {
    const { plan, author, viewer } = args;
    if (!isNamed(author)) return machineCannotPlan();
    const p = this.#plan(plan, viewer);
    if (!p) return noSuchPlan(plan);
    if (p.state === "closed") return refusePlanClosed(p.id);
    /** @type {string | null} */
    let held = this.#runningRun(p.id);
    if (!held && this.#asking.has(p.id)) {
      const run = await this.#asking.get(p.id);
      if (run) held = run;
    }
    if (held) {
      const fence = this.membership.projectAuthority(p.project, author, "joined", "planAsk");
      if (fence) return fence;
      return { ok: true, plan: p.id, run: held, started: false, existed: true };
    }
    const ai = this.aiRuns;
    const who = str(author);
    const run = `RUN-${hex8()}${hex8()}`;
    const opening = ai.open({ run, contextType: "project", contextId: p.project, mode: "plan", plan: p.id,
      label: localize("action-plans.label.asking_assistant_options", "asking the assistant for options on a plan"), principalPlane: who, principalClaude: who, skillVersion: ASK_SKILL,
      bounds: ASK_BOUNDS.map((b) => ({ ...b })), actor: who, viewer: who });
    this.#asking.set(p.id, Promise.resolve(opening).then((r) => (r && r.started === true && ("ok" in r ? r.ok : undefined) !== false ? run : null), () => null));
    /** @type {OpenAnswer} */
    let r;
    try { r = await opening; }
    finally { this.#asking.delete(p.id); }
    if (!r || r.started !== true || ("ok" in r ? r.ok : undefined) === false) return r;
    return { ok: true, plan: p.id, run: r.run ?? run, started: true };
  }
  /* R51: a planning run of the plan that is running now (recorded at its open, R32), or null. */
  /** @param {string} planId @returns {string | null} */
  #runningRun(planId) {
    for (const r of /** @type {readonly { run: string }[]} this module's own `plan_runs` rows */ (this.#rows(`SELECT run FROM plan_runs WHERE plan_id=? ORDER BY opened_at DESC, run DESC`, planId))) {
      /** @type {RunFacts | null} */
      let live = null;
      try { live = this.aiRuns.runFor(r.run, null); } catch (e) { if (e instanceof ProviderAbsent) throw e; }
      if (live && live.status === "running") return r.run;
    }
    return null;
  }

  /** R30 (fills ai-runs R47): a planning run is opened over an open plan of its project, by a member who has joined it.
   *  @param {PlanRunCheckArgs} [args] @returns {Refusal | RelayedRefusal | null} */
  planRunCheck({ contextType, contextId, plan, actor, viewer } = {}) {
    const p = this.#plan(plan, viewer);
    if (!p) return noSuchPlan(typeof plan === "string" ? plan : null);
    /* DEC-49 REGION is-plan-of-context */
    if (contextType !== "project" || contextId !== p.project)
      return refusal("PLAN_NOT_OF_PROJECT", `plan ${p.id} belongs to ${p.project}, and the run is opened over `
        + `${String(contextId ?? "").slice(0, 80) || "no project"}. Nothing was written.`, { plan: p.id });
    /* END DEC-49 REGION is-plan-of-context */
    if (p.state === "closed") return refusePlanClosed(p.id);
    return this.membership.projectAuthority(p.project, actor, "joined", "opening a planning run") || null;
  }

  /** R32: a planning run's opening, recorded with the project's `work_kinds` as they stood then (ai-runs R43).
   *  @param {RunOpenedArgs} [args] @returns {void} */
  runOpened({ run } = {}) {
    try {
      const r = this.aiRuns.runFor(run, null);
      if (!r || r.mode !== "plan" || typeof r.plan !== "string") return;
      const p = this.#plan(r.plan, null);
      if (!p) return;
      const wk = this.#workKinds(p.project);
      this.#exec(`INSERT OR IGNORE INTO plan_runs (run, plan_id, project_id, work_kinds_json, opened_at) VALUES (?,?,?,?,?)`,
        r.run, p.id, p.project, wk.state === "stated" ? JSON.stringify(wk.kinds) : null, this.now());
    } catch { /* a listener never changes the run (ai-runs R43) */ }
  }
}

/* R38: duties' reader for a viewer: an internal read (no viewer) is duties' own internal reader. */
/** @param {PlanViewer | undefined} viewer @returns {string | typeof DUTIES_INTERNAL} */
const dutyViewer = (viewer) => (viewer === null || viewer === undefined ? DUTIES_INTERNAL : viewer);
/* R38: the day a civil-time date or due date names (its latest candidate when uncertain), or null. */
/** @param {unknown} d @returns {string | null} */
function dayIn(d) {
  if (typeof d === "string") return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null;
  if (!isObj(d) || d.undetermined) return null;
  if (isList(d.candidates) && d.candidates.length) return dayIn(d.candidates[d.candidates.length - 1]);
  return dayIn(d.value ?? d.date ?? null);
}
/* R38: when a derived state began to hold: overdue the day after the due date (after its latest candidate, K1444 (i)),
   met or met late the matched event's day; otherwise the read itself. */
/** @param {Occurrence} occ @param {number} nowMs @returns {number} */
function derivedSince(occ, nowMs) {
  if (occ.state === "overdue") { const d = dayIn(occ.due && "date" in occ.due ? occ.due.date : undefined); return d ? Date.parse(`${d}T00:00:00Z`) + DAY_MS : nowMs; }
  if (occ.state === "met" || occ.state === "met_late") {
    const ev = (occ.evidence || []).find((e) => e && "when" in e && e.when);
    const d = ev && "when" in ev ? dayIn(ev.when) : null;
    return d ? Date.parse(`${d}T00:00:00Z`) : nowMs;
  }
  return nowMs;
}

/* R6 (T45): the decision log, from the history as the viewer reads it: each choice and decline, scenario set aside or
   restored, pause and resume, start-first reason and the close, with its reason and date, oldest first. */
/** @param {HistoryEntry[]} history @returns {Decision[]} */
function decisionsOf(history) {
  /** @type {Decision[]} */
  const out = [];
  /* each decision ends with who made it and when (`by`, `at`) */
  for (const h of history) {
    if (h.kind === "dispose" && (h.disposition === "chosen" || h.disposition === "declined"))
      out.push({ decision: h.disposition, options: h.options || [], reason: h.reason ?? null, by: h.author, at: h.at });
    else if (h.kind === "scenario_set_aside" || h.kind === "scenario_restore")
      out.push({ decision: h.kind === "scenario_set_aside" ? "set_aside" : "restored", scenario: h.scenario, reason: h.reason ?? null, by: h.author, at: h.at });
    else if (h.kind === "pause")
      out.push({ decision: "paused", reason: h.reason ?? null, look_again: h.look_again ?? null, by: h.author, at: h.at });
    else if (h.kind === "resume")
      out.push({ decision: "resumed", reason: h.reason ?? null, by: h.author, at: h.at });
    else if (h.kind === "start" && typeof h.why_first === "string")
      out.push({ decision: "started_first", option: h.option, reason: h.why_first, by: h.author, at: h.at });
    else if (h.kind === "close")
      out.push({ decision: "closed", reason: h.reason ?? null, by: h.author, at: h.at });
  }
  return out;
}

/* R43: a mark's label: machine work, written by the plan's re-examination; it decides nothing. */
/** @type {Readonly<MarkLabel>} */
const MARK_LABEL = Object.freeze({ machine_work: true, by: "plan-work", says: word("action-plans.says.marked_plan_examination") });
/* R43: the response that caused a mark, `{action, ord}`; null when it is not one. */
/** @param {unknown} c @returns {MarkCause | null} */
function causeOf(c) {
  if (typeof c === "string") { const m = /^([^#\s]{1,120})#(\d{1,6})$/.exec(c); return m ? { action: found(m[1], "a matched group is held"), ord: Number(m[2]) } : null; }
  return isObj(c) && isToken(c.action) && Number.isInteger(Number(c.ord)) && Number(c.ord) >= 0 ? { action: c.action, ord: Number(c.ord) } : null;
}
/* R43: what is wrong with a mark, or null. */
/** @param {unknown} m @returns {string | null} */
function markFault(m) {
  if (!isObj(m) || !isIn(MARK_KINDS, m.kind)) return `a mark's kind is one of ${MARK_KINDS.join(", ")}`;
  if (typeof m.why !== "string" || !m.why.trim() || m.why.length > WHY_MAX) return `a mark says why, in 1 to ${WHY_MAX} characters`;
  if (m.kind === "option_changed" && !isToken(m.option)) return "an option_changed mark names the option";
  if (m.kind === "phase_start_holds" && !(Number.isSafeInteger(Number(m.scenario)) && Number(m.scenario) >= 1 && isToken(m.phase)))
    return "a phase_start_holds mark names the scenario and the phase";
  if (m.kind === "next_routes" && !(isList(m.routes) && m.routes.length >= 1 && m.routes.length <= 20 && m.routes.every((r) => isLine(r, 200))))
    return "a next_routes mark names 1 to 20 routes";
  return null;
}
/* A next_routes mark that passed `markFault` names its routes in a list. */
/** @param {ObjRead} m a mark `markFault` passed @returns {MarkWrite} */
function normMark(m) {
  return { kind: m.kind, why: m.why, ...(m.kind === "option_changed" ? { option: m.option } : {}),
           ...(m.kind === "phase_start_holds" ? { scenario: Number(m.scenario), phase: m.phase } : {}),
           ...(m.kind === "next_routes" && isList(m.routes) ? { routes: [...m.routes] } : {}) };
}

/* R7, R35: the subject a key (R3's identity) names; null for a string that is not one. */
/** @param {string} k @returns {Subject | null} */
function subjectOfKey(k) {
  const m = /^inquiry:(.+)$/.exec(k) || /^outcome:([^#]+)#(.+)$/.exec(k);
  if (!m) return null;
  return k.startsWith("inquiry:") ? normSubject({ kind: "inquiry", inquiry: m[1] })
    : normSubject({ kind: "outcome", determination: m[1], standard: m[2] });
}

/* ===================================================================== *
 * THE ACTION AN OPTION STARTS (R18)
 * ===================================================================== */

/* R18 (actions R74): the member's premise override as given, `{ground, reason}` (a bare string is its reason); null
   when none. The ground is passed to the action as stated: actions judges it (OVERRIDE_NO_GROUND, OVERRIDE_GROUND_REFUSED). */
/** @param {unknown} o @returns {PremiseOverride | null} */
function overrideOf(o) {
  if (o === undefined || o === null) return null;
  if (!isObj(o)) return { reason: String(o) };
  return { ...(o.ground !== undefined ? { ground: o.ground } : {}), reason: typeof o.reason === "string" ? o.reason : o.reason ?? null };
}
/* R18: a ground's lines in the action's front matter, as actions writes them (`ground_kind`, `ground_citation`, ...); a
   ground that is not a flat map is written as its kind, for actions to refuse, never dropped. */
/** @param {unknown} g @returns {string[]} */
function groundLines(g) {
  /** @param {unknown} v @returns {string} */
  const word = (v) => q(typeof v === "string" ? v : JSON.stringify(v ?? ""));
  if (!isObj(g)) return [`  ground_kind: ${word(g)}`];
  return Object.entries(g).filter(([k]) => /^[a-z]{1,20}$/.test(k)).map(([k, v]) => `  ground_${k}: ${word(v)}`);
}

/** R18: the action document composed from a chosen option: its kind, the option's addressee, its regulated dates as
 *  pending clock entries with their bases, a `rests_on` leg to each subject's inquiry or determination, `plan` and
 *  `option`, `contact`, `breach` and `premise_override` when given; and the plan's `project`, so the action is fenced
 *  by the plan's project's sight (promotion R53; R25, DEC-36; K2851). A machine proposal's disclosure is not carried
 *  (R32): the member's adoption made the option the group's.
 *  @param {ActionDocumentArgs} args @returns {string} */
export function actionDocument({ fields, kind, project = null, plan, option, contact, breach, override, at }) {
  const legs = [...new Set((fields.subjects || []).map((s) => (s.kind === "inquiry" ? s.inquiry : s.determination)))];
  const a = fields.addressee;
  const cp = a ? ["counterparty:", ...Object.entries(a).map(([k, v]) => `  ${k}: ${q(v)}`)] : [];
  const clock = (fields.dates || []).length
    ? ["clock:", ...fields.dates.flatMap((d) => [`  - text: ${q(fields.summary)}`, `    description: ${q(`regulated date: ${d.basis}`)}`,
        `    date: "${d.date}"`, `    basis: ${q(d.basis)}`, "    status: pending"])] : ["clock: []"];
  const basis = legs.length ? ["action_basis:", ...legs.flatMap((t) => [`  - target: ${t}`, "    kind: rests_on"])] : ["action_basis: []"];
  return ["---", "id: PENDING", "object_type: action", `title: ${q(fields.summary)}`, "current_state: planned",
    `created: "${at}"`, `last_updated: "${at}"`, ...(project ? [`project: ${tok(project)}`] : []),
    `action_kind: ${q(typeof kind === "string" ? kind : "")}`, ...cp, ...clock,
    ...basis, `plan: ${plan}`, `option: ${option}`, ...(contact ? [`contact: ${contact}`] : []),
    ...(breach ? ["breach: true"] : []),
    ...(override ? ["premise_override:", ...(override.ground !== undefined ? groundLines(override.ground) : []),
                    `  reason: ${q(override.reason ?? "")}`] : []),
    "correspondence: []", "---", "", "## Action", "", fields.detail ? fields.detail.replace(/\r/g, "") : fields.summary, ""].join("\n");
}

/* ===================================================================== *
 * THE CODES SEVERAL ACTS ANSWER, each minted once (DEC-49's one code, one site; K231)
 * ===================================================================== */

const NO_SUCH_PLAN_DETAIL = "no action plan answers to that id here. A plan in a project you may not see is answered "
  + "exactly as one that does not exist, so this is not a hint either way.";
const NO_SUCH_PLAN_FIXED = new Set(["ok", "reason", "code", "check", "translation", "plan", "detail"]);
/** R22: the one answer to "no plan the caller may read answers to this id", in `standards` R17's form. Writes nothing
 *  and never throws. */
/** @param {unknown} planIdAsked @param {RefusalFields | null} [extra] @returns {Refusal} */
export function noSuchPlan(planIdAsked, extra = null) {
  /** @type {[string, RefusalValue][]} */
  let own = [];
  try {
    if (extra && typeof extra === "object" && !Array.isArray(extra))
      own = Object.entries(extra).filter(([k]) => !NO_SUCH_PLAN_FIXED.has(k));
  } catch { own = []; }
  /** @type {string | null} */
  let plan = null;
  try { plan = planIdAsked === undefined || planIdAsked === null ? null : String(planIdAsked); } catch { plan = null; }
  /* DEC-49 REGION is-plan-seen */
  const row = ACTION_PLAN_CHECKS.NO_SUCH_PLAN;
  return { ok: false, reason: "NO_SUCH_PLAN", code: "NO_SUCH_PLAN", check: row.check, translation: row.translation, plan,
           ...Object.fromEntries(own), detail: NO_SUCH_PLAN_DETAIL };
  /* END DEC-49 REGION is-plan-seen */
}

/** R1, R4, R33, R39, R40 (K2851): the one site that mints MACHINE_CANNOT_PLAN (C-124.1, K231): a plan's own acts are a
 *  named member's. `plan-work` answers through it. Writes nothing and never throws. */
/** @param {RefusalFields | null} [extra] @returns {Refusal} */
export function machineCannotPlan(extra = null) {
  /* DEC-49 REGION is-plan-member */
  return refusal("MACHINE_CANNOT_PLAN", "an action plan is opened, changed and closed by a named member; a machine "
    + "proposes and never acts. Nothing was written.",
    isObj(extra) ? Object.fromEntries(Object.entries(extra).filter(([k]) => !["ok", "reason", "detail"].includes(k))) : {});
  /* END DEC-49 REGION is-plan-member */
}

/** R1: an inquiry absent or unseen is one answer. */
/** @param {unknown} inquiry @param {RefusalFields | null} [extra] @returns {Refusal} */
export function refuseNoSuchInquiry(inquiry, extra = null) {
  /* DEC-49 REGION is-inquiry-seen */
  return refusal("NO_SUCH_INQUIRY", "no question answers to that id here; one you may not see is answered exactly as one "
    + "that does not exist. Nothing was written.", { inquiry: typeof inquiry === "string" ? inquiry : null, ...(extra || {}) });
  /* END DEC-49 REGION is-inquiry-seen */
}

/** R1, R4: a plan is about 1 to 50 matters; `count` is how many the act would leave or name. */
/** @param {string} detail @param {number | null} [count] @returns {Refusal} */
export function refuseNoSubject(detail, count) {
  /* DEC-49 REGION is-plan-subjects */
  return refusal("PLAN_NO_SUBJECT", detail || `a plan is about 1 to ${SUBJECTS_MAX} matters. Nothing was written.`,
    { count: count ?? null, max: SUBJECTS_MAX });
  /* END DEC-49 REGION is-plan-subjects */
}

/** R1, R4: a matter that is not one, named twice, measured by no standard named, or not in the plan. */
/** @param {string} detail @param {number | null} [index] @returns {Refusal} */
export function refuseMalformed(detail, index) {
  /* DEC-49 REGION is-subject-shaped */
  return refusal("SUBJECT_MALFORMED", detail || word("refusal.SUBJECT_MALFORMED"), { index: index ?? null });
  /* END DEC-49 REGION is-subject-shaped */
}

/** R4, R9, R13, R14, R16, R18, R20, R30: a closed plan takes no act. */
/** @param {string} plan @returns {Refusal} */
export function refusePlanClosed(plan) {
  /* DEC-49 REGION is-plan-open */
  return refusal("PLAN_CLOSED", "this plan is closed; it stays readable and nothing is added to it. Nothing was written.",
    { plan });
  /* END DEC-49 REGION is-plan-open */
}

/** R4's text rule: a reason of 1 to 500 characters with no quote, backslash or line break; `needed` says whether one is
 *  required (one given where it is not is still held to the rule). Null when it passes. */
/** @param {unknown} reason @param {boolean} needed @returns {Refusal | null} */
export function refuseReason(reason, needed) {
  const given = reason !== undefined && reason !== null && reason !== "";
  /* DEC-49 REGION is-reason-given */
  if ((needed && !given) || (given && !isLine(reason, REASON_MAX)))
    return refusal("PLAN_NO_REASON", `a reason of 1 to ${REASON_MAX} characters, with no quotation mark, backslash or `
      + "line break, is required here. Nothing was written.", { max: REASON_MAX });
  /* END DEC-49 REGION is-reason-given */
  return null;
}

/** R26: an input carrying a cost, budget, assignee, hours or significance score is refused; null when it carries none. */
/** @param {unknown} args @returns {Refusal | null} */
export function refuseKeys(args) {
  const found = isObj(args) ? REFUSED_KEYS.filter((k) => k in args) : [];
  /* DEC-49 REGION is-no-cost-or-score */
  if (found.length)
    return refusal("OPTION_KEY_REFUSED", `a plan holds no ${found.join(", ")}: no cost, budget, money to be spent, `
      + "assignee, hours or significance score. Nothing was written.", { keys: found });
  /* END DEC-49 REGION is-no-cost-or-score */
  return null;
}

/** R13, R9, R18: the first option the plan does not hold. */
/* `option` is left unstated: the refusal echoes the caller's value as it came (`option ?? null`), which `RefusalValue`
   cannot carry without a run-time change here (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param option the option as named @returns {Refusal} */
export function refuseNoSuchOption(option) {
  /* DEC-49 REGION is-option-held */
  return refusal("NO_SUCH_OPTION", `the plan holds no option ${option === null || option === undefined ? "(none named)"
    : String(option).slice(0, 80)}. Nothing was written.`, { option: option ?? null });
  /* END DEC-49 REGION is-option-held */
}

/** R11, R41: no proposal, or no standing offer, of a plan the caller may see answers to what was named. */
/** @param {string} detail @param {RefusalFields | null} [extra] @returns {Refusal} */
export function refuseNoSuchProposal(detail, extra = null) {
  /* DEC-49 REGION is-proposal-seen */
  return refusal("NO_SUCH_PLAN_PROPOSAL", detail || "no proposal answers to that id in a plan this caller may see. Nothing was "
    + "written.", extra || {});
  /* END DEC-49 REGION is-proposal-seen */
}

/** R31, R34: a run that is not a planning run of this plan. */
/** @param {string | null | undefined} run @returns {Refusal} */
export function refuseRunOtherPlan(run) {
  /* DEC-49 REGION is-run-of-plan */
  return refusal("PROPOSAL_RUN_OTHER_PLAN", localize("action-plans.index.run_string_is_not_a", "run {String} is not a planning run of this plan. Nothing was written.", { String: String(String(run ?? "").slice(0, 80)) }), { run: run ?? null });
  /* END DEC-49 REGION is-run-of-plan */
}

/** K248: a provider this host has not been given. The act or read that needs it refuses, naming it, and never answers
 *  as though its part were empty. */
/** @param {string} provider @returns {Refusal} */
export function refuseProviderUnavailable(provider) {
  /* DEC-49 REGION is-provider-present */
  return refusal("PLAN_PROVIDER_UNAVAILABLE", `this answer reads the ${provider} module, which this instance does not have `
    + "yet; nothing is answered in its place.", { provider });
  /* END DEC-49 REGION is-provider-present */
}

class ProviderAbsent extends Error {
  /** @param {string} provider */
  constructor(provider) { super(localize("action-plans.index.action_plans_provider_was_not", "action-plans: {provider} was not given", { provider: String(provider) })); /** @type {string} */ this.provider = provider; }
}

/* Every service answers PROVIDER_UNAVAILABLE, rather than throwing or answering in part, when a provider it reads is
   absent (K248). */
for (const name of ["planOpen", "planSubjectAdd", "planSubjectRemove", "planRead", "plansFor", "optionAdd", "optionRevise",
                    "optionAdopt", "optionDispose", "scenarioSet", "checkpointRecord", "optionStart", "optionStartPreview", "planClose",
                    "checkpointsDue", "planProposals", "planRunCheck", "scenarioSetAside", "scenarioRestore", "planPause",
                    "planResume", "plansToLookAgain", "planMark", "closingNotesOf"]) {
  const f = ActionPlans.prototype[name];
  Object.defineProperty(ActionPlans.prototype, name, { configurable: true, writable: true, value: function (...a) {
    try { return f.apply(this, a); }
    catch (e) { if (e instanceof ProviderAbsent) return refuseProviderUnavailable(e.provider); throw e; }
  } });
}
for (const name of ["optionPropose", "planAsk"]) {
  const f = ActionPlans.prototype[name];
  Object.defineProperty(ActionPlans.prototype, name, { configurable: true, writable: true, value: async function (...a) {
    try { return await f.apply(this, a); }
    catch (e) { if (e instanceof ProviderAbsent) return refuseProviderUnavailable(e.provider); throw e; }
  } });
}

/** @type {WeakMap<ActionPlansHost, ActionPlans>} */
const instances = new WeakMap();

/** A provider handed in, else its factory, called when it is first needed (`#dep`).
 *  @template T @param {Given<T> | undefined} given @param {() => T} make @returns {Given<T>} */
const lazy = (given, make) => (given !== undefined ? given : () => make());

/** K61: the one instance per host, created on the first call with `deps`. It migrates its tables, declares them to
 *  purge (R27), registers its check and projection with promotion (R21, R24, R27), and its planning-run check and run
 *  listener with ai-runs (R30, R32).
 *  @param {ActionPlansHost} host the Durable Object's state @param {ActionPlansDeps | null} [deps] read on the first call
 *  for that host only @returns {ActionPlans} the same instance for every caller on one host */
export function actionPlansOf(host, deps) {
  let i = instances.get(host);
  if (!i) {
    /** @type {ActionPlansDeps} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host, { record, membership });
    const base = { record, membership, promotion };
    const made = new ActionPlans({ ...d, storage, record, membership, promotion,
      legEarning: lazy(d.legEarning, () => legEarningOf(host, unstated(base))),
      strength: lazy(d.strength, () => strengthOf(host, unstated(base))),
      basisVersions: lazy(d.basisVersions, () => basisVersionsOf(host, unstated(base))),
      conformance: lazy(d.conformance, () => conformanceOf(host, unstated(base))),
      standards: lazy(d.standards, () => standardsOf(host, base)),
      actions: lazy(d.actions, () => actionsOf(host, base)),
      clocks: lazy(d.clocks, () => actionClocksOf(host, unstated(base))),
      escalation: lazy(d.escalation, () => escalationOf(host, base)),
      filings: lazy(d.filings, () => filingsOf(host, base)),
      duties: lazy(d.duties, () => dutiesOf(host, base)),
      aiRuns: lazy(d.aiRuns, () => aiRunsOf(host)) });
    i = made;
    instances.set(host, made);
    made.migrate();
    record.declarePurge("action-plans", unstated(ACTION_PLANS_TABLES));
    promotion.registerStep("action-plans", { check: (c) => made.check(c), project: (c) => made.project(c) });
    /** @type {AiRuns | null} */
    let runs = null;
    try { runs = made.aiRuns; } catch { runs = null; }
    if (runs) {
      runs.registerOpenCheck("action-plans", "plan", /** @param {PlanRunCheckArgs} a */ (a) => made.planRunCheck(a));
      runs.onRunOpened("action-plans", /** @param {RunOpenedArgs} e */ (e) => made.runOpened(e));
    }
  }
  return i;
}

/** Which purge declaration names one of this module's tables (record-core R21). A table is named by a string or by an
 *  object's `name`. @param {unknown} t @returns {boolean} */
export function actionPlansOwns(t) {
  const name = typeof t === "string" ? t : (typeof t === "object" || typeof t === "function") && t !== null && "name" in t ? t.name : undefined;
  return ACTION_PLANS_TABLES.some((x) => x.name === name);
}

/** The module's ops (K3, K671), as entries of the plane's op map; `plane`'s store (`src/plane/store.mjs`) spreads them
 *  into its dispatch. `viewer`, `author`, `proposer` and `principal` are the control plane's stamps, read from the
 *  query and set after the body, so a caller's own copy never wins.
 *  @param {ActionPlans} m @param {URL} url the request's URL, its query the stamps and named fields @param {unknown} body
 *  the request's body (this module's own op's request, R2) @returns {ActionPlansOps} */
export function actionPlansOps(m, url, body) {
  /** @param {string} k @returns {string | null} */
  const qp = (k) => url.searchParams.get(k);
  /** @type {ObjRead} */
  const b = isObj(body) ? body : {};
  /** @param {string} k @returns {unknown} */
  const pick = (k) => (url.searchParams.has(k) ? qp(k) : b[k] ?? null);
  /** @param {ObjRead} [extra] */
  const stamped = (extra = {}) => ({ ...b, ...extra, author: qp("author"), viewer: qp("viewer") });
  /** @returns {number | undefined} */
  const now = () => { const n = Number(qp("now")); return Number.isFinite(n) && qp("now") !== null ? n : undefined; };
  return {
    planopen: () => m.planOpen(stamped({ project: pick("project"), title: pick("title") })),
    plansubjectadd: () => m.planSubjectAdd(stamped({ plan: pick("plan"), reason: pick("reason") })),
    plansubjectremove: () => m.planSubjectRemove(stamped({ plan: pick("plan"), reason: pick("reason") })),
    plan: () => m.planRead({ id: pick("id") ?? pick("plan"), nowMs: now(), viewer: qp("viewer") }),
    plans: () => m.plansFor({ project: pick("project"), subject: b.subject ?? qp("subject"), state: pick("state"),
                              after: pick("after"), limit: pick("limit"), viewer: qp("viewer") }),
    optionadd: () => m.optionAdd(stamped({ plan: pick("plan") })),
    optionrevise: () => m.optionRevise(stamped({ plan: pick("plan"), option: pick("option") })),
    optionpropose: () => m.optionPropose({ ...b, plan: pick("plan"), run: pick("run"), proposer: qp("proposer"),
                                                   principal: qp("principal"), viewer: qp("viewer") }),
    optionadopt: () => m.optionAdopt(stamped({ proposal: pick("proposal") })),
    optiondispose: () => m.optionDispose(stamped({ plan: pick("plan"), disposition: pick("disposition") })),
    scenarioset: () => m.scenarioSet(stamped({ plan: pick("plan"), scenario: pick("scenario") })),
    checkpointrecord: () => m.checkpointRecord(stamped({ plan: pick("plan"), scenario: pick("scenario"), phase: pick("phase"),
                                                         judged: pick("judged") })),
    optionstart: () => m.optionStart(stamped({ plan: pick("plan"), option: pick("option"), kind: pick("kind") })),
    optionstartpreview: () => m.optionStartPreview(stamped({ plan: pick("plan"), option: pick("option"), kind: pick("kind") })),
    planclose: () => m.planClose(stamped({ id: pick("id") ?? pick("plan"), reason: pick("reason") })),
    planproposals: () => m.planProposals({ plan: pick("plan"), run: pick("run"), viewer: qp("viewer") }),
    scenariosetaside: () => m.scenarioSetAside(stamped({ plan: pick("plan"), scenario: pick("scenario"), reason: pick("reason") })),
    scenariorestore: () => m.scenarioRestore(stamped({ plan: pick("plan"), scenario: pick("scenario"), reason: pick("reason") })),
    planpause: () => m.planPause(stamped({ id: pick("id") ?? pick("plan"), reason: pick("reason"), look_again: pick("look_again") })),
    planresume: () => m.planResume(stamped({ id: pick("id") ?? pick("plan"), reason: pick("reason") })),
    planask: () => m.planAsk(stamped({ plan: pick("plan") })),
  };
}

/* R52 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  planopen: { classes: ["admin","member","probe"], mutating: true, weight: "reversible", description: localize("action-plans.declared.planopen", "project-directed: a member opens a plan for one project over named subjects, keyed by project; writes a PLN- record object"),
    fields: { accepts: ["project","subjects","title"], requires: ["project","title","subjects"] } },
  plansubjectadd: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("action-plans.declared.plansubjectadd", "plan-directed: a member adds a subject to a plan with a reason, keyed by (plan, subject); kept in the plan's history"),
    fields: { accepts: ["plan","subject","reason"], requires: ["plan","subject","reason"] } },
  planclose: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("action-plans.declared.planclose", "plan-directed: a member closes a plan with a reason, keyed by plan id; the plan stays readable"),
    fields: { accepts: ["id","plan","reason","note"], requires: [["id","plan"],"reason"] } },
  optionadd: { classes: ["admin","member","probe"], mutating: true, weight: "undetermined", description: localize("action-plans.declared.optionadd", "plan-directed: a member adds an option to a plan, keyed by plan; writes an option row"),
    fields: { accepts: ["plan","summary","detail","category","subjects","addressee","dates","tier","lobbying","enforces"], requires: ["plan","summary","category","subjects"] } },
  optionadopt: { classes: ["admin","member","probe"], mutating: true, weight: "undetermined", description: localize("action-plans.declared.optionadopt", "proposal-directed: a member adopts a proposal as an option, keyed by proposal; at most once"),
    fields: { accepts: ["proposal","offer","plan","summary","detail","category","subjects","addressee","dates","tier","lobbying","enforces"], requires: [["proposal","offer"]] } },
  optiondispose: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("action-plans.declared.optiondispose", "option-directed: a member disposes of one or more options (open, chosen, declined, done, blocked), keyed by (plan, options); every change kept in the option's history"),
    fields: { accepts: ["plan","options","disposition","reason","reminders"], requires: ["plan","options","disposition"] } },
  scenarioset: { classes: ["admin","member","probe"], mutating: true, weight: "reversible", description: localize("action-plans.declared.scenarioset", "plan-directed: a member sets one of a plan's scenarios whole, keyed by (plan, scenario); the earlier version kept in history"),
    fields: { accepts: ["plan","scenario","name","phases"], requires: ["plan","scenario","name","phases"] } },
  checkpointrecord: { classes: ["admin","member","probe"], mutating: true, weight: "undetermined", description: localize("action-plans.declared.checkpointrecord", "scenario-directed: a member judges a phase's checkpoint met or not met, keyed by (plan, scenario, phase); judged once"),
    fields: { accepts: ["plan","scenario","phase","judged","note"], requires: ["plan","scenario","phase","judged"] } },
  optionstart: { classes: ["admin","member","probe"], mutating: true, weight: "undetermined", description: localize("action-plans.declared.optionstart", "option-directed: a member starts a chosen option as an action, keyed by (plan, option); composes and promotes the action"),
    fields: { accepts: ["plan","option","kind","contact","breach","premise_override","why_first"], requires: ["plan","option","kind"] } },
  optionstartpreview: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("action-plans.declared.optionstartpreview", "read: what starting a chosen option would do at this instant, keyed by (plan, option) — the action it would compose, the reminders it would set, and whether it would start or the refusal it would answer; allocates no id, sets no reminder and writes nothing"),
    fields: { accepts: ["plan","option","kind","contact","breach","premise_override","why_first"], requires: ["plan","option","kind"] } },
  planask: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reversible", description: localize("action-plans.declared.planask", "plan-directed: keyed by a plan; a member asks the assistant for options on it, opening one planning run whose proposals reach the member's tray; writes no option and moves no bundle"),
    fields: { accepts: ["plan"], requires: ["plan"] } },
});
