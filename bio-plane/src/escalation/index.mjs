/* escalation — the escalation protocol (requirements: `build/requirements/escalation.md`; Design Requirement 7 as
 * amended by K14 and K102; Functional Architecture Layer 3, Functions 3 and 5): the stages a group works through to
 * bring a government act back into conformance, from a live noncompliant determination to its end.
 *
 * A new module (T8, layer 9): nothing moves from the legacy modules. Its stages are fixed (R4–R12), so it keeps its own
 * table and does not reuse `progressions`' declared stages (Suggestions).
 *
 * WHAT IT DECIDES, AND WHAT IT NEVER DOES. Every trigger is a fact about the record read through the module that owns
 * it (the determination through `conformance`, a ledger and a clock through `actions`, what is available through
 * `filings`, what was done about the consequences through `consequences`). The read derives, at the moment of reading,
 * which edges out of the current stage have their trigger met, with the instant each was first met and its age (R2);
 * nothing derived is stored, so the same record read later can propose more. A proposal is the protocol's derivation,
 * stated as such (R17): only a member opens, declines to escalate, advances, declines, attaches, evaluates, suspends,
 * resumes or ends, each act but resuming and ending with the member's reason (R24). An escalation
 * ends only when compliance is restored and the consequences are addressed (R14, Operational Principle 6); suspension
 * never ends it (R15). Nothing here carries a significance, severity, priority, urgency or score (R19), and no place,
 * office or law is named in this module's behaviour or text (R20): offices come from the record and the profile.
 *
 * THE RECORD OBJECT (R21; K108 (3), K171). An escalation is a document of type `escalation` under an `ESC-` id, in its
 * determination's project, promoted through `promotion` like any record object, so it has history, audit and export.
 * Each act is one promotion that appends one entry to the document's Escalation Log (R18); the five tables are that
 * log's projections, written by the module's registered projection inside the promotion's transaction. The module's
 * registered check refuses any other promotion of an escalation document (only a replay restores one), so an act and a
 * raw promotion cannot disagree about what happened.
 *
 * THE PRE-ASSEMBLED REASON (R29; DEC-89 with Bob's addition). `escalationReasonDraft` offers a member the opening
 * reason assembled from the determination's record, each sentence naming the record id it came from, what could not be
 * read stated undetermined; it is labelled machine work and writes nothing. It becomes a reason only when a member
 * sends it, as offered or edited, as R1's `reason`, which is then the member's own.
 *
 * THE DECISION NOT TO ESCALATE (R27, R28; DEC-89). A member may record, in their own words, why the group is not
 * pursuing a live noncompliant determination now: refused as an opening is (R1's order, one shared gate), appended to
 * its own table and never edited. `escalationStatus` answers, from the openings and declines in their order, whether
 * the determination was escalated, declined or neither. Neither is an escalation, so neither is a record object.
 *
 * REACHED as `escalationOf(host, deps)` (K61): one instance per host, created on the first call with `deps`, returned
 * to every later caller. At creation it migrates its tables (idempotent), declares them to purge (R20, K23) and
 * registers its step with promotion. Its route arms are `escalationOps` (`ops.mjs`, R25), which the composition root
 * spreads into its route map.
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record, membership, promotion   layer 2: `allocId`, `transact`, `head`, `readFile`, `getSetting`, `declarePurge`;
 *                                   `inSight`, `projectAuthority`; `promote`, `registerStep`.
 *   conformance    `determinationRead` (its R9), `determinationsFor` (its R11); default `conformanceOf(host)` (K252).
 *                  Its `noSuchDetermination` and `determinationSuperseded` (R19, R20) answer R1's two conditions;
 *                  `noSuchDetermination` also answers R22's unseen determination.
 *   consequences   `addressed` (its R9), `consequencesOf` (its R7, R29's parts); default `consequencesModule(host)` (K250).
 *   actions        `actionRead` (its R29: the ledger, legs, `breach`, counterparty, clock), `actionsFor` (its R30, R29's
 *                  actions resting on the determination); default `actionsOf(host)` (K253).
 *                  Its `actionFacts` (R12, the one clock rule) is imported, a pure function. An action's
 *                  `premise_override` (its R8) is read from its document by its `Actions.overrideOf` (R23).
 *   filings        `filingsFor` (its R13), `availableActions` (its R21); default `filingsOf(host)` (K248, B8).
 *   entities       `readEntity` (its R7): the actor's `office` entity (R4); default `entitiesOf(host)`.
 *   lines          `structureAt` (its R10): the `oversees`, `appoints` and `part_of` lines (R12); default `linesOf(host)`.
 *   events         `registerEventSource` (its R30), called once at creation (R30); default `eventsOf(host)`.
 *   view           the active profiles' combined view (`jurisdictions.combine`, record-core R26), or null.
 *   now            the instance clock, an ISO string (default: the wall clock, to the second).
 *
 * THE ACTOR'S OFFICE AND WHO OVERSEES IT (R4, R12; T33-76, K1442). The determination's actor is resolved to its `office`
 * entity (conformance R25's `entity_id`, read through `entities`); an actor with none held is stated unresolved and
 * still triggers. A stage-7 oversight or audit request lands when its office holds an `oversees` or `appoints` line,
 * valid on the attachment's day, to that entity or to an organisation it is `part_of` (one hop: `lines` walks no
 * chain); such a line governs over the profile's `oversight` flag, which decides only where no line is held. A line
 * undetermined on the day is stated so and never read as held. At stage 7 the read offers the offices holding such a
 * line, each with its line and grades; it offers and never chooses. */

import { recordOf, stampInstant, instantOrder } from "../record-core/index.mjs";
import { membershipOf } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { conformanceOf, noSuchDetermination, determinationSuperseded, determinationVoided } from "../conformance/index.mjs";
import { consequencesModule } from "../consequences/index.mjs";
import { Actions, actionsOf, actionFacts, actionOverdue, localToday, zoneOf, noSuchAction } from "../actions/index.mjs";
import { filingsOf } from "../filings/index.mjs";
import { combine } from "../../../jurisdictions/index.mjs";
import { isMachineIdentity, proposalLabel } from "../record-grammar/index.mjs";
import { entitiesOf } from "../entities/index.mjs";
import { linesOf } from "../lines/index.mjs";
import { eventsOf } from "../events/index.mjs";
import { ESCALATION, escalationId, escalationDoc, appendEntry, logOf, logSection, parseFm } from "./doc.mjs";
import { ESCALATION_TABLES, migrateEscalation } from "./schema.mjs";
import { ESCALATION_CHECKS, refusal } from "./checks.mjs";
import { word, localize } from "../setup-words/index.mjs";

export { ESCALATION_SCHEMA, ESCALATION_TABLES } from "./schema.mjs";
export { ESCALATION_CHECKS, ESCALATION_WORDS } from "./checks.mjs";
export { escalationOps } from "./ops.mjs";

/** @import { RecordCore, SqlHandle, Row, SqlValue } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { PromoteAnswer, StepContext, StepCheck, StepProjection, Refusal as PromotionRefusal, StepRefusal } from "../promotion/index.mjs" */
/** @import { Conformance, ConformanceHost, NoSuchDetermination, DeterminationSuperseded, DeterminationVoid } from "../conformance/index.mjs" */
/** @import { Consequences, ConsequencesHost, PartAnswer, GivenRecord } from "../consequences/index.mjs" */
/** @import { WordVars } from "../setup-words/index.mjs" */
/** @import { ActionsHost, ActionPlace } from "../actions/index.mjs" */
/** @import { NoSuchAction } from "../action-records/index.mjs" */
/** @import { FilingsHost } from "../filings/index.mjs" */
/** @import { Entities } from "../entities/index.mjs" */
/** @import { Lines, DoState } from "../lines/index.mjs" */
/** @import { Events } from "../events/index.mjs" */
/** @import { View } from "../../../jurisdictions/types.mjs" */
/** @import { EscalationRefusal, EscalationRefusalExtra } from "./checks.mjs" */
/** @import { LogEntry, LogFields, LogWrite } from "./doc.mjs" */
/** @import { FrontMap, FrontValue, FrontList } from "../record-grammar/frontmatter.mjs" */
/** @import { ProposalLabel } from "../record-grammar/labels.mjs" */

/* ------------------------------------------------------------------ the module's kinds */

/**
 * An object, read member by member (`isObj`): a value whose members this module reads after checking it is a map.
 * @typedef {{ readonly [key: string]: unknown }} Read
 */
/** The reader's stamp a read or an act is asked as (the control plane's `viewer`), or none: as the modules it reads
 *  through take it. @typedef {string | null | undefined} Viewer */
/** A list this module reads entry by entry, each of a kind it checks. @typedef {readonly unknown[]} List */
/**
 * The host an instance is reached on (K61): a Durable Object's state, whose `storage` holds the SQL handle, stated as
 * the host every provider this module makes on it accepts (conformance, consequences, actions, filings, lines; ARCH: a
 * user states the host its providers accept). It is also the key of the one instance per host.
 * @typedef {ConformanceHost & ConsequencesHost & ActionsHost & FilingsHost & DoState} EscalationHost
 */
/**
 * The storage this module reads its own tables through (`storage.sql`), handed in or the host's own.
 * @typedef {{ readonly sql: SqlHandle }} EscalationStorage
 */
/**
 * What this module asks of promotion: the one write path (R18, R21) and the registration of its check and projection.
 * @typedef {Object} EscalationPromotion
 * @property {(pkg: unknown) => PromoteAnswer} promote
 * @property {(module: unknown, step?: { check?: StepCheck | null, project?: StepProjection | null }) => object} registerStep
 */
/**
 * What this module asks of events (R30): the registration of its timeline source, once, at creation.
 * @typedef {{ registerEventSource: (module: string, fn: (...args: unknown[]) => unknown) => unknown }} EscalationEvents
 */
/**
 * What this module asks of filings (its R13, R21), which states no kinds of its own yet: an action's drafts and packets,
 * and the actions available against a determination, each answered to a viewer.
 * @typedef {Object} EscalationFilings
 * @property {(args: { action: string, viewer: unknown }) => FilingsRead} filingsFor
 * @property {(args: { determination: string, viewer: unknown }) => AvailableRead} availableActions
 */
/** filings R13: an action's filings as `filingsFor` answers them, read by member. @typedef {{ readonly ok?: boolean, readonly drafts?: readonly object[], readonly packets?: readonly object[] } | null | undefined} FilingsRead */
/** filings R21: the actions available against a determination as `availableActions` answers them, handed on as answered. @typedef {{ readonly ok?: boolean } | null | undefined} AvailableRead */
/** R12: the active profiles' combined view this module reads (jurisdictions' `View`), or none. @typedef {View | null} EscalationView */
/**
 * What `escalationOf` is handed on its first call (K61): each module it uses, else that module's factory on the same
 * host; a provider beside this module in layer 9 may be handed as a function answering it, reached when first needed.
 * `view` is the combined view (or a function answering it); `now` the instance clock, an ISO instant.
 * @typedef {{ readonly storage?: EscalationStorage, readonly record?: RecordCore, readonly membership?: Membership,
 *             readonly promotion?: EscalationPromotion,
 *             readonly conformance?: Conformance | (() => Conformance) | null,
 *             readonly consequences?: Consequences | (() => Consequences) | null,
 *             readonly actions?: Actions | (() => Actions) | null,
 *             readonly filings?: EscalationFilings | (() => EscalationFilings) | null,
 *             readonly entities?: Entities | (() => Entities) | null, readonly lines?: Lines | (() => Lines) | null,
 *             readonly events?: EscalationEvents, readonly view?: EscalationView | (() => EscalationView),
 *             readonly now?: () => string }} EscalationDeps
 */
/**
 * What the class is built from: `EscalationDeps` with the three modules every instance holds and its storage.
 * @typedef {{ readonly storage: EscalationStorage, readonly record: RecordCore, readonly membership: Membership,
 *             readonly promotion: EscalationPromotion,
 *             readonly conformance?: Conformance | (() => Conformance) | null,
 *             readonly consequences?: Consequences | (() => Consequences) | null,
 *             readonly actions?: Actions | (() => Actions) | null,
 *             readonly filings?: EscalationFilings | (() => EscalationFilings) | null,
 *             readonly entities?: Entities | (() => Entities) | null, readonly lines?: Lines | (() => Lines) | null,
 *             readonly events?: EscalationEvents, readonly view?: EscalationView | (() => EscalationView),
 *             readonly now?: () => string }} EscalationParts
 */

/** An `escalations` row (R21; this module's own table). @typedef {{ escalation_id: string, project_id: string, determination_id: string, act_id: string | null, standards_json: string, state: string, stage: number, stage_since: string, state_since: string, opened_by: string, opened_at: string, opened_reason: string | null, log_len: number }} EscalationRow */
/** An `escalation_attachments` row (R9, R12; this module's own table). @typedef {{ action_id: string, escalation_id: string, seq: number, stage: number, purpose: string | null, standards_json: string | null, reason: string | null, author: string, at: string }} AttachmentRow */
/** An `escalation_evaluations` row (R10; this module's own table). @typedef {{ escalation_id: string, seq: number, reading: string, response_action: string | null, response_ord: number | null, reason: string, author: string, at: string }} EvaluationRow */
/** An `escalation_declines` row (R13; this module's own table). @typedef {{ escalation_id: string, seq: number, from_stage: number, to_stage: number, reason: string, author: string, at: string }} DeclineRow */
/** An `escalation_declines_to_open` row (R27; this module's own table). @typedef {{ determination_id: string, seq: number, project_id: string, escalations_before: number, reason: string, author: string, at: string }} DeclineToOpenRow */

/**
 * An escalation as its row states it (`#row`): what it pursues and where it stands.
 * @typedef {{ id: string, project: string, determination: string, act: string | null, standards: string[], state: string,
 *             stage: number, stageSince: string, stateSince: string, openedBy: string, openedAt: string,
 *             openedReason: string | null }} EscalationHeld
 */
/** R9, R12: an attachment as its row states it. @typedef {{ action: string, stage: number, purpose: string | null, standards: string[] | null, reason: string | null, author: string, at: string, seq: number }} Attachment */
/** R10: a response an evaluation names: an attached action's received entry. @typedef {{ action: string, ord: number }} ResponseNamed */
/** R10: an evaluation as its row states it. @typedef {{ seq: number, reading: string, response: ResponseNamed | null, reason: string, author: string, at: string }} Evaluation */
/** R13: a decline of an edge as its row states it. @typedef {{ seq: number, from: number, to: number, reason: string, author: string, at: string }} Decline */
/** An entry of an action's correspondence as `actionRead` answers it (actions R25, R29), read by member. @typedef {{ readonly ord?: number, readonly direction?: string, readonly at?: string, readonly recorded_at?: string | null }} CorrespondenceRead */
/** An entry of an action's correspondence ledger as this module reads it (actions R25, R29). @typedef {{ ord: number, direction: string | null, at: string | null, recorded_at: string | null }} LedgerEntry */
/** R2: one alternative of an edge's trigger: the instant it was met (ms; NaN where unread) and the ids that meet it. @typedef {{ ms: number, ids: string[], clock?: string | null }} Alternative */
/**
 * R2: an edge out of the current stage, met (with the ids that meet it and the instant it was first met) or not (with
 * what is missing).
 * @typedef {{ from: number, to: number, met: true, ids: string[], instant: string }
 *         | { from: number, to: number, met: false, ids: string[], missing: string | null }} Trigger
 */
/** R2, R6: a note beside the triggers, on one attached action. @typedef {{ action: string, says: string, reply_owed?: false }} TriggerNote */
/**
 * R2, R13: a met edge, proposed, with its instant, its age at the read and the declines made of it.
 * @typedef {{ from: number, to: number, stage: string | undefined, ids: string[], instant: string, age_ms: number,
 *             declines: DeclineShown[], declined_since_met: boolean, by: "protocol", says: string }} Proposal
 */
/** R13, R26: a decline as a read shows it (without the log's `seq` where an attachment is withheld). @typedef {{ seq?: number, from: number, to: number, reason: string, author: string, at: string }} DeclineShown */
/** R14: a curing act a member linked, its determination standing. @typedef {{ cure: string, link: string | null }} CuredBy */
/**
 * R14: a page of conformance's `determinationsFor` (its R11), which states no kind for it yet, read by member: its
 * determinations, whether more follow, and its cursor; null where none was answered.
 * @typedef {{ readonly ok?: boolean, readonly items?: readonly (DeterminationRead & { readonly id: string })[],
 *             readonly truncated?: boolean, readonly cursor?: string | null } | null | undefined} DeterminationsPageRead
 */
/** R14: a cure link standing on the escalation's determination, as conformance's `curesOf` answers it (its R37), read by member. @typedef {{ readonly standard?: unknown, readonly cure_standing?: unknown, readonly cure?: unknown, readonly link?: string | null }} CureLink */
/** R14: one pursued standard's compliance. @typedef {{ standard: string, met: boolean, ids: string[], cured_by?: CuredBy[], missing?: string }} StandardCompliance */
/**
 * R3, R14: whether compliance is restored, per pursued standard.
 * @typedef {{ state: "undetermined", ids: readonly string[], standards?: undefined, why: string }
 *         | { state: "met" | "not_met", ids: readonly string[], standards: StandardCompliance[], why: string }} ComplianceExit
 */
/**
 * A determination's act as conformance's `determinationRead` answers it (its R25, R26), read by member: its id, its event
 * (null where none is linked), its actor and `when`, and a pre-T33 act's description, date and period.
 * @typedef {{ readonly id?: string | null, readonly event?: string | null, readonly actor?: DeterminationActor, readonly when?: unknown,
 *             readonly at?: string | null, readonly period?: unknown, readonly description?: unknown,
 *             readonly kind?: unknown }} DeterminationAct
 */
/** A determination's actor as conformance answers it (its R25): the office's role and body, and its entity where named.
 *  @typedef {{ readonly role?: string, readonly body?: string, readonly entity_id?: string | null }} DeterminationActor */
/**
 * A determination as conformance's `determinationRead` answers it (its R9, K252), read by member: its outcomes per
 * standard, whether it is live, void or superseded, its act, project and recording instant, its event, standards and
 * findings.
 * @typedef {{ readonly ok?: boolean, readonly outcomes?: readonly { readonly standard: string, readonly outcome: string }[], readonly live?: boolean,
 *             readonly void?: unknown, readonly superseded_by?: string | null, readonly act?: DeterminationAct,
 *             readonly project?: string, readonly at?: string, readonly event?: unknown, readonly standards?: unknown,
 *             readonly findings?: unknown }} DeterminationRead
 */
/** actions R8: an action's premise override as `Actions.overrideOf` answers it. @typedef {{ ground: unknown, reason: string }} PremiseOverride */
/** R23: the override an attachment records. @typedef {{ ground: Read | null, reason: string | null, by: string | null, at: string | null }} OverrideShown */
/**
 * An action as `actions.actionRead` answers it to a viewer (its R25, R29), read by member: its ledger, whether it owes a
 * reply, its counterparty and clock as its document states them, its legs, breach and premise override, its kind, state
 * and resolution, and its scope.
 * @typedef {{ readonly ok?: boolean, readonly correspondence?: readonly CorrespondenceRead[] | null,
 *             readonly reply_owed?: { readonly owed?: boolean } | null, readonly counterparty?: FrontValue,
 *             readonly clock?: FrontList, readonly legs?: readonly { readonly kind?: string, readonly target?: string }[] | null,
 *             readonly breach?: boolean, readonly premise_override?: unknown, readonly kind?: SqlValue,
 *             readonly current_state?: SqlValue | undefined, readonly resolution?: SqlValue,
 *             readonly confidential?: boolean, readonly scope?: unknown }} ActionSeen
 */
/** R14: a consequence part as `consequences.addressed` answers it (its R9). @typedef {{ id: string, standard: string, part_state: string, causation: string, addressed: string }} AddressedPart */
/** R3, R14: whether the consequences are addressed. @typedef {{ state: string, ids: readonly string[], parts?: AddressedPart[], why: string }} ConsequencesExit */
/** R3, R14: the two exit conditions, answered apart. @typedef {{ compliance: ComplianceExit, consequences: ConsequencesExit, says: string }} Exit */
/** R12: a line as `lines.structureAt` answers it (its R10), read by member. @typedef {{ readonly line_id?: unknown, readonly kind?: unknown, readonly from?: unknown, readonly to?: unknown, readonly assertion?: unknown, readonly ends?: unknown, readonly citation?: unknown }} LineRead */
/** R12: a line `lines.structureAt` answers undetermined on the day, with why, read by member. @typedef {{ readonly line?: LineRead | null, readonly why?: unknown }} LineDoubtRead */
/** R12: a line as the escalation states it. @typedef {{ line_id: unknown, kind: unknown, from: unknown, to: unknown, assertion: unknown, ends: { from: unknown, to: unknown }, citation: unknown }} LineShown */
/** R12: an office that holds an oversight line, with the line (and the `part_of` line it is reached through). @typedef {{ entity: unknown, line: LineShown, via?: LineShown }} Overseer */
/** R12: an oversight line undetermined on the day, with why. @typedef {{ entity: unknown, line: LineShown, via?: LineShown, why: unknown }} OverseerDoubt */
/** R12: an overseer as an attachment's oversight states it (without the entity, which is the action's office). @typedef {{ line: LineShown, via?: LineShown }} OversightLine */
/** R12: an undetermined line as an attachment's oversight states it. @typedef {{ line: LineShown, via?: LineShown, why: unknown }} OversightDoubt */
/**
 * R4: the actor of the escalation's determination, as its office entity: resolved where `entities` holds it as an
 * office, else unresolved with why.
 * @typedef {{ role: string | null, body: string | null, entity_id: string | null, state: "resolved", label: string | null }
 *         | { role?: string | null, body?: string | null, entity_id?: string | null, state: "unresolved", why: string }} Actor
 */
/**
 * R12: what the record holds on whether an office oversees the actor's office on a day.
 * @typedef {{ state: "held", lines: OversightLine[] } | { state: "none", undetermined: OversightDoubt[] }
 *         | { state: "unread", why: string }} OversightRead
 */
/**
 * R12: the offices the record supports at stage 7 as targets for an oversight or audit request, offered, never chosen.
 * @typedef {{ state: string, on: string | null, offices: Overseer[], undetermined: OverseerDoubt[], why?: string, says: string }} Targets
 */
/** R12: an office's flags in the view, each absent where the profile is silent. @typedef {{ elected?: boolean | undefined, oversight?: boolean | undefined }} OfficeFlags */
/**
 * R12, R34: what R9 judges of a stage-7 action's addressee for one purpose.
 * @typedef {{ state: "refused", code: "COUNTERPARTY_NOT_ELECTED" | "COUNTERPARTY_NOT_OVERSIGHT", undetermined?: OversightDoubt[] }
 *         | { state: "admitted", lines: OversightLine[] }
 *         | { state: "admitted", profile: { elected: true } | { oversight: true }, undetermined?: OversightDoubt[] }
 *         | { state: "undetermined", says: string, undetermined?: OversightDoubt[], lines_unread?: string }
 *         | { state: "none_asked", says: string }} CounterpartyJudged
 */
/**
 * R34: a counterparty condition as `attachConditions` answers it: R9's judgment, a refusal carrying its row.
 * @typedef {CounterpartyJudged | { state: "refused", code: string, check: string, translation: string, undetermined?: OversightDoubt[] }} CounterpartyCondition
 */
/**
 * R12, R26: an attached action as the read shows it, with stage 7's statements and stage 5's filings.
 * @typedef {Object} AttachedAction
 * @property {string} action
 * @property {number} stage
 * @property {string | null} reason
 * @property {string} attached_by
 * @property {string} at
 * @property {string | null} [purpose]
 * @property {string[] | null} [standards]
 * @property {{ state: "undetermined", says: string }} [election]
 * @property {{ state: "held", lines: OversightLine[], says: string }
 *           | { state: "undetermined", says: string, undetermined?: OversightDoubt[], lines_unread?: string }
 *           | { state: "profile", profile: boolean, says: string, undetermined?: OversightDoubt[] }} [oversight]
 * @property {{ drafts: readonly object[], packets: readonly object[] } | null} [filings]
 */
/** R32: an evidence-seeking act beside the escalation. @typedef {{ action: string, kind: SqlValue, sent_at: string | null, resolution: string | null, state: SqlValue }} ContextItem */
/** R32: the evidence-seeking acts beside the escalation, or undetermined. @typedef {{ state?: "undetermined", items: ContextItem[], says: string }} Context */
/** R10, R26: an evaluation as a read shows it. @typedef {{ seq?: number, reading: string, response?: ResponseNamed | null, reason: string, author: string, at: string }} EvaluationShown */
/**
 * R2: the arguments of a read of one escalation: its id, the instant it is read at (milliseconds; absent, the instance
 * clock) and the reader's stamp.
 * @typedef {{ id?: unknown, nowMs?: unknown, viewer?: Viewer }} ReadArgs
 */
/**
 * R2: an escalation as the record stands at the read: what it pursues and where it stands, its actor, history,
 * attached actions, evaluations, triggers and proposals, its two exit conditions and the evidence-seeking acts beside
 * it; with its suspension, stop or end, stage 7's targets and stage 5's available actions where they apply, and
 * `out_of_view` where something the viewer may not see was withheld (R26).
 * @typedef {Object} EscalationReadAnswer
 * @property {true} ok
 * @property {string} id
 * @property {string} project
 * @property {string} determination
 * @property {string | null} act
 * @property {string} state
 * @property {number} stage
 * @property {string | undefined} stage_name
 * @property {string} stage_since
 * @property {string} opened_by
 * @property {string} opened_at
 * @property {string | null} opened_reason
 * @property {string} as_of
 * @property {Actor} actor
 * @property {HistoryShown[]} history
 * @property {string[]} standards
 * @property {AttachedAction[]} actions
 * @property {EvaluationShown[]} evaluations
 * @property {Trigger[]} triggers
 * @property {TriggerNote[]} notes
 * @property {Proposal[]} proposed
 * @property {Exit} exit
 * @property {Context} context
 * @property {true} [out_of_view]
 * @property {{ since: string, says: string }} [suspended]
 * @property {{ since: string, stage: number, says: string }} [stopped]
 * @property {{ at: string, says: string }} [ended]
 * @property {Targets} [targets]
 * @property {AvailableRead | { state: "undetermined", says: string }} [available]
 */
/** A live file carried byte for byte into the act's promotion (record-core R13): inline text, or a blob's reference with its size. @typedef {{ path: string, text: string, sha256: string } | { path: string, blobSha: string | null | undefined, sha256: string, bytes: number | undefined }} CarriedFile */
/** R18: an act appended to the escalation's log, at its place. @typedef {{ ok: true, seq: number }} Appended */
/** R18: a refusal an act's write answers: this module's, or promotion's as it refuses the promotion. @typedef {EscalationRefusal | PromotionRefusal | StepRefusal} AppendRefusal */
/**
 * R1, R27: the arguments of an opening, and of a decline to escalate: the determination, the member's reason, who acts
 * and the reader's stamp. Any other field is carried as sent; one judging significance is refused (R19).
 * @typedef {{ readonly viewer?: Viewer, readonly [field: string]: unknown }} OpenArgs
 */
/**
 * R1, R27, R29: what an opening and a decline to escalate both ask, answered: the determination as read, the standards
 * it pursues (its noncompliant ones), its project, its id as asked and the reason given (trimmed).
 * @typedef {{ ok: true, d: DeterminationRead, pursued: string[], project: string | null, determination: string,
 *             reason: string }} Pursuable
 */
/** R1, R27, R29: a refusal of what an opening and a decline to escalate both ask. @typedef {EscalationRefusal | NoSuchDetermination | DeterminationSuperseded | DeterminationVoid} PursuableRefusal */
/**
 * R1: an opening, answered: the new escalation at stage 1, what it pursues, who opened it, when and why, and what the
 * protocol proposes at once.
 * @typedef {{ ok: true, id: string, stage: 1, stage_name: string | undefined, standards: string[], determination: string,
 *             project: string | null, reason: string, opened_by: string, at: string,
 *             proposed: Proposal[] | undefined }} OpenAnswer
 */
/**
 * R9, R12: the arguments of an attachment: the escalation, the action, stage 7's purpose and standards, the member's
 * reason, who acts and the reader's stamp. Any other field is carried as sent; one judging significance is refused.
 * @typedef {{ readonly viewer?: Viewer, readonly [field: string]: unknown }} AttachArgs
 */
/**
 * R9, R12, R18: an attachment's log entry: the action, the stage, the reason, who and when; stage 7's purpose and
 * standards, and the premise override the action states (R23).
 * @typedef {{ kind: "attach", action: string, stage: number, reason: string, author: string, at: string,
 *             premise_override?: OverrideShown, purpose?: string, standards?: string[] }} AttachEntry
 */
/**
 * R9: an attachment, answered: the escalation, the action and the stage, stage 7's purpose and standards, the reason,
 * who and when, and the premise override it records (R23).
 * @typedef {{ ok: true, id: string, action: string, stage: number, purpose?: string | undefined, standards?: string[] | undefined,
 *             reason: string, author: string, at: string, premise_override?: OverrideShown }} AttachAnswer
 */
/**
 * R34: the arguments of `attachConditions`: the escalation, the action, the instant judged at (milliseconds; absent,
 * the instance clock) and the reader's stamp.
 * @typedef {{ readonly id?: unknown, readonly action?: unknown, readonly nowMs?: unknown, readonly viewer?: Viewer }} AttachConditionsArgs
 */
/**
 * R34: R12's counterparty conditions for a stage-7 action's addressee, per accountability purpose, on the day judged;
 * at another stage, `purposes: null`.
 * @typedef {{ ok: true, id: string, action: string, stage: number, on: string | null, purposes: null, says: string }
 *         | { ok: true, id: string, action: string, stage: 7, on: string | null, counterparty: FrontMap | null,
 *             purposes: { [purpose: string]: CounterpartyCondition }, says: string }} AttachConditionsAnswer
 */
/**
 * R10: the arguments of an evaluation: the escalation, the response it reads (an attached action's received entry,
 * `{action, ord}`), the reading, the member's reason, who acts and the reader's stamp. Any other field is carried as
 * sent; one judging significance is refused.
 * @typedef {{ readonly viewer?: Viewer, readonly [field: string]: unknown }} EvaluateArgs
 */
/**
 * R10: an evaluation, answered: the reading, the response it names, the reason, who and when, and what a complied or
 * partial reading says.
 * @typedef {{ ok: true, id: string, reading: string, response: ResponseNamed | null, reason: string, author: string,
 *             at: string, says?: string }} EvaluateAnswer
 */
/**
 * R13: the arguments of an advance or a decline along an edge: the escalation, the stage it moves to (its number, or
 * its name), the member's reason, who acts and the reader's stamp. Any other field is carried as sent; one judging
 * significance is refused.
 * @typedef {{ readonly viewer?: Viewer, readonly [field: string]: unknown }} EdgeArgs
 */
/** R13: an advance, answered: the edge, the stage's name, the reason, who and when, and the trigger it was met by. @typedef {{ ok: true, id: string, from: number, to: number, stage_name: string | undefined, reason: string, author: string, at: string, trigger: { ids: string[], instant: string } }} AdvanceAnswer */
/** R13: a decline of an edge, answered. @typedef {{ ok: true, id: string, from: number, to: number, reason: string, author: string, at: string, says: string }} DeclineAnswer */
/**
 * R14: the arguments of an end: the escalation, who acts and the reader's stamp. Any other field is carried as sent;
 * one judging significance is refused.
 * @typedef {{ readonly viewer?: Viewer, readonly [field: string]: unknown }} EndArgs
 */
/** R14: an end, answered: who ended it, when, and the ids that restore compliance and address the consequences. @typedef {{ ok: true, id: string, state: "ended", ended_by: string, at: string, compliance: readonly string[], consequences: readonly string[] }} EndAnswer */
/**
 * R15, R31: the arguments of a suspension, a resumption, a stop and a reopening: the escalation, the member's reason,
 * who acts and the reader's stamp. Any other field is carried as sent; one judging significance is refused.
 * @typedef {{ readonly viewer?: Viewer, readonly [field: string]: unknown }} StateArgs
 */
/** R15: a suspension, answered. @typedef {{ ok: true, id: string, state: "suspended", stage: number, reason: string, author: string, at: string, says: string }} SuspendAnswer */
/** R15: a resumption, answered. @typedef {{ ok: true, id: string, state: "open", stage: number, author: string, at: string }} ResumeAnswer */
/** R31: a stop, answered. @typedef {{ ok: true, id: string, state: "stopped_pursuing", stage: number, reason: string, author: string, at: string, says: string }} StopAnswer */
/** R31: a reopening, answered. @typedef {{ ok: true, id: string, state: "open", stage: number, reason: string, author: string, at: string }} ReopenAnswer */
/**
 * R16: the arguments of `escalationsDue`: the instant it is read at (milliseconds; absent, the instance clock), the
 * most items it answers (absent, `DUE_MAX`) and the reader's stamp.
 * @typedef {{ readonly nowMs?: unknown, readonly limit?: unknown, readonly viewer?: Viewer }} DueArgs
 */
/** R16: one proposed edge not advanced or declined since its trigger was met. @typedef {{ id: string, project: string, opened_by: string, from: number, to: number, stage: string | undefined, instant: string, age_ms: number, ids: string[], by: "protocol" }} DueItem */
/** R16: the edges due, oldest first, at most `limit`, `truncated` where more are. @typedef {{ ok: true, as_of: string, items: DueItem[], truncated: boolean, limit: number }} DueAnswer */
/** R22, R28: the arguments of a read by determination: its id and the reader's stamp. @typedef {{ readonly determination?: unknown, readonly viewer?: Viewer }} DeterminationArgs */
/** R22: an escalation of a determination, as listed: its id, state, stage and opening. @typedef {{ id: string, state: string, stage: number, stage_name: string | undefined, opened_by: string, opened_at: string, reason: string | null }} EscalationListed */
/** R22: a determination's escalations the viewer may see, oldest first. @typedef {{ ok: true, determination: string, items: EscalationListed[] }} EscalationsForAnswer */
/** R27: a decline to escalate, answered. @typedef {{ ok: true, id: string, determination: string, reason: string, author: string, at: string, says: string }} DeclineToEscalateAnswer */
/** R28: a decline to escalate as the status lists it, with what superseded it (null where nothing has). @typedef {{ id: string, reason: string, author: string, at: string, superseded_by: string | null | undefined }} DeclineToOpenShown */
/**
 * R28: whether the determination was escalated, declined or neither, by the latest of its openings and declines, with
 * every escalation and every decline.
 * @typedef {{ ok: true, determination: string, status: "escalated" | "declined" | "neither", escalations: EscalationListed[],
 *             declines: DeclineToOpenShown[] }} StatusAnswer
 */
/**
 * R29: the arguments of the draft: the determination, the instant it is read at (milliseconds; absent, the instance
 * clock) and the reader's stamp.
 * @typedef {{ readonly determination?: unknown, readonly nowMs?: unknown, readonly viewer?: Viewer }} DraftArgs
 */
/** R29: one sentence of the draft and the record id it was assembled from. @typedef {{ id: string, text: string }} DraftPart */
/**
 * R29: the pre-assembled opening reason, offered and labelled machine work: its text and parts, its length and bound,
 * and what makes it a reason.
 * @typedef {{ ok: true, determination: string, as_of: string, text: string, label: ProposalLabel<"system">,
 *             parts: DraftPart[], length: number, reason_max: number, next: string }} DraftAnswer
 */
/**
 * R30: the arguments of the timeline's source, as events hands them: the set of entity or event ids (a list, or a
 * comma-separated text), the bounds, the most items and the reader's stamp.
 * @typedef {{ readonly set?: unknown, readonly from?: unknown, readonly to?: unknown, readonly limit?: unknown,
 *             readonly viewer?: unknown }} TimelineArgs
 */
/** R30: one act on the timeline's "what we did" lane. @typedef {{ at: string, label: string, ref: string, kind: string, public: boolean }} TimelineItem */
/** R30: the lane's items, oldest first, at most `limit`, `truncated` where more are. @typedef {{ items: TimelineItem[], truncated: boolean, limit: number }} TimelineAnswer */
/** The services that answer PROVIDER_UNAVAILABLE where a provider they read is absent (K248). @typedef {"escalationOpen" | "escalationRead" | "escalationAttach" | "escalationEvaluate" | "escalationAdvance" | "escalationDecline" | "escalationEnd" | "escalationSuspend" | "escalationResume" | "escalationStopPursuing" | "escalationReopen" | "attachConditions" | "escalationsDue" | "escalationsFor" | "declineToEscalate" | "escalationStatus" | "escalationReasonDraft" | "timelineSource"} EscalationService */
/** R18, R26: an entry of the history as a read shows it. @typedef {LogFields & { seq?: number | null }} HistoryShown */

/** The stages, in order (Terms), by number. @type {Readonly<{ [stage: string]: string }>} */
export const STAGES = Object.freeze({ 1: "documentation", 2: "notification", 3: "clock", 4: "response_evaluation",
  5: "legal_tools", 6: "sustained_attention", 7: "political_accountability" });
/** The stage table: the edges a member may advance along (Terms; K14 for 5, 6 and 7), by the stage they leave.
 *  @type {Readonly<{ [stage: string]: readonly number[] }>} */
export const STAGE_TABLE = Object.freeze({ 1: [2], 2: [3], 3: [4], 4: [5, 7], 5: [6, 7], 6: [4], 7: [4] });
/** R9: the stages whose act is an attached breach action. @type {readonly number[]} */
export const ATTACHING_STAGES = Object.freeze([2, 5, 7]);
/** R10: a member's reading of a response. @type {readonly string[]} */
export const READINGS = Object.freeze(["complied", "partial", "denied", "none"]);
/** R12: the five accountability purposes of a stage-7 act. @type {readonly string[]} */
export const ACCOUNTABILITY_PURPOSES = Object.freeze(["official_request", "oversight_request", "audit_request",
  "testimony", "enforcing_legislation"]);
/** R12: the lines by which an office oversees another, and the line from an office to the organisation it is in.
 *  @type {readonly string[]} */
export const OVERSIGHT_KINDS = Object.freeze(["oversees", "appoints"]);
/** R30: the escalation's own acts, as the timeline's "what we did" lane names them (the log's kinds).
 *  @type {readonly string[]} */
export const TIMELINE_KINDS = Object.freeze(["open", "advance", "attach", "evaluate", "decline", "suspend", "resume", "end",
  "stopped_pursuing", "reopened"]);
/** R31: the state a member sets when the group stops pursuing an escalation, beside `open`, `suspended`, `ended`.
 *  @type {"stopped_pursuing"} */
export const STOPPED = "stopped_pursuing";
/** R1, R27, R31: the states in which an escalation of a determination still stands (one at a time).
 *  @type {readonly string[]} */
const STANDING = Object.freeze(["open", "suspended", STOPPED]);
/** R18, R21: the log's kinds that move the escalation's state. @type {readonly string[]} */
const STATE_KINDS = Object.freeze(["open", "suspend", "resume", "end", STOPPED, "reopened"]);
/** R30 (K2850): the acts that are the group's deliberation, answered `public: false` (a resumption with the suspension
 *  it ends); every other act is outward. @type {ReadonlySet<string>} */
const DELIBERATION = new Set(["evaluate", "decline", "suspend", "resume"]);
/** R30: the lane's bound when the timeline states none, and its most (events R27's clamp). @type {number} */
export const TIMELINE_LIMIT = 100;
/** @type {number} */
export const TIMELINE_MAX = 500;
/** R24: a reason's bound (R1, R9, R10, R13, R15, R27). @type {number} */
export const REASON_MAX = 2000;
/** R16: the most items `escalationsDue` answers. @type {number} */
export const DUE_MAX = 500;
/** R19: keys no input or answer carries. @type {readonly string[]} */
export const JUDGMENT_KEYS = Object.freeze(["significance", "severity", "priority", "urgency", "score", "rank"]);

const PROPOSAL_SAYS = word("escalation.proposed_escalation_protocol");
const DAY_MS = 86400000;
const ACT = Symbol("escalation act");
/** @type {ReadonlySet<string>} */
const COMPLETED_READINGS = new Set(["denied", "partial", "none"]);

/** R7 (N462; DEC-36, K913): an evaluation's trigger id, `n` its place (1, 2, …) among this escalation's evaluations,
 *  so it counts no other entry of the log. @param {string} escalation @param {number} n @returns {string} */
const evaluationId = (escalation, n) => `${escalation}/evaluation#${n}`;
/** R27: a decline to escalate's id, `n` its place (1, 2, …) among the determination's declines.
 *  @param {string} determination @param {number} n @returns {string} */
const declineId = (determination, n) => `${determination}/decline-to-escalate#${n}`;
/* R13's compatibility (N462): the form recorded before R7's id, `<id>/evaluation/<seq>`, `seq` the log's number. */
const OLD_EVALUATION_ID = /^(.+)\/evaluation\/(\d+)$/;

/** @param {unknown} v @returns {string} the trimmed string; "" for any other value */
const str = (v) => (typeof v === "string" ? v.trim() : "");
/** A map, read member by member (not a list). @param {unknown} v @returns {v is Read} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** A list, read entry by entry (`Array.isArray`). @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/* a reason the lines module answers is `{key, vars}` (civil-time's, K3958): a sentence a member reads renders it by key */
/** @param {unknown} r @returns {string} */
const reasonText = (r) => (isObj(r) ? word(r.key, /** @type {WordVars | undefined} lines' reason, read as civil-time's */ (r.vars)) : String(r));
/* A snap key's tail: eight hex digits, the form the catalogue maps a history file to its manifest entry by (C-12.2). */
/** @returns {string} */
const hex8 = () => { const b = new Uint8Array(4); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); };
/** @param {unknown} who @returns {boolean} */
const isMachine = (who) => str(who) === "" || isMachineIdentity(who);
/** @param {unknown} v @returns {string | null} */
const json = (v) => (v === null || v === undefined ? null : JSON.stringify(v));
/** A JSON column of this module's own tables, parsed; `d` when it is empty or does not parse.
 *  @param {string | null} s @param {unknown} [d] @returns {unknown} */
const unjson = (s, d = null) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };

/** A ledger or clock date (`YYYY-MM-DD`) as the instant its day begins; an instant as itself; NaN otherwise.
 *  @param {unknown} v @returns {number} */
const instantMs = (v) => {
  if (typeof v !== "string" || !v) return NaN;
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(`${v}T00:00:00Z`) : Date.parse(v);
};
/** @param {number} ms @returns {string} */
const iso = (ms) => stampInstant("second", ms);
/** R12: the UTC day of an instant (`YYYY-MM-DD`), the day a line is judged on. @param {unknown} v @returns {string | null} */
const dayOf = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10)
  : typeof v === "number" && Number.isFinite(v) ? new Date(v).toISOString().slice(0, 10) : null);
/** R29: words the record holds, quoted as they are held (their line breaks as spaces). @param {unknown} v @returns {string} */
const quoted = (v) => `"${String(v).trim().replace(/\s*\n\s*/g, " ")}"`;
/** R29, R17: who assembles the draft: the plane, a machine, so its label is `machine_proposed`. @type {"system"} */
const DRAFTED_BY = "system";

/** R2, R6 (actions R12, T33-73): the instant a clock entry was first past, by actions' own rule at the office's local
 *  day (and its close of business where the basis says so): the earliest second at which `actionFacts` answers it
 *  overdue, found by halving between two days before its date and `nowMs`, so the age is a fact of the record.
 *  @param {string | null} text the action's document @param {string | null} date the clock entry's date
 *  @param {number} nowMs @param {ActionPlace} place @returns {number} */
function overdueSince(text, date, nowMs, place) {
  /** @param {number} t @returns {boolean} */
  const past = (t) => (actionFacts(text, t, place) || {}).clock_overdue === true;
  let lo = Math.floor((instantMs(date) - 2 * DAY_MS) / 1000), hi = Math.ceil(nowMs / 1000);
  if (past(lo * 1000)) return lo * 1000;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (past(mid * 1000)) hi = mid; else lo = mid;
  }
  return hi * 1000;
}

/** R39 (actions R33, R110): the earliest date among an action's clock entries stored `overdue`, or null.
 *  @param {string | null} text the action's document @returns {string | null} */
function storedOverdueDate(text) {
  const clock = parseFm(text)?.clock;
  const dates = (Array.isArray(clock) ? clock : [])
    .flatMap((e) => (e && typeof e === "object" && !Array.isArray(e) && e.status === "overdue" && typeof e.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
      ? [e.date] : [])).sort();
  return dates[0] ?? null;
}

/** R29 (conformance R25, events R9): an act's event's `when` in words, as the record holds it: a day or instant, a span
 *  with its precision and zone, placed nowhere, or undetermined with why; never a guessed date.
 *  @param {unknown} w the event's `when` as the read holds it @param {string | null} why @returns {string} */
function eventWhenWords(w, why) {
  if (w === null || w === undefined) return word("escalation.date_record_holds");
  if (!isObj(w)) return word("escalation.date_undetermined", { why: String(why ? ` (${why})` : "") });
  const start = str(w.start), end = str(w.end);
  if (!start && !end) return word("escalation.date_record_state");
  /* a day at day precision is held as its half-open span [start, next day): it reads as that day */
  const oneDay = str(w.precision) === "day" && start && end && Date.parse(end) - Date.parse(start) === DAY_MS;
  const at = oneDay ? `on ${start.slice(0, 10)}` : !end || end === start ? `on ${start || end}`
    : !start ? word("screen.timeline.onorbefore", { date: String(end) }) : `between ${start} and ${end}`;
  const how = [str(w.precision) ? `to the ${str(w.precision)}` : "", str(w.zone)].filter(Boolean).join(", ");
  return `${at}${how ? ` (${how})` : ""}`;
}

/** R29: one consequence part (`consequences` R7) in one sentence: what it affects, its measure or that the measure is
 *  undetermined, its period, its state and its causation, as recorded; never a total, never a weight.
 *  @param {PartAnswer} p a part as `consequencesOf` answers it @returns {string} */
function consequenceSentence(p) {
  /** @type {GivenRecord} none stated */
  const none = {};
  const aff = isObj(p.affected) ? p.affected : none;
  const who = str(aff.description) ? `${quoted(aff.description)}${str(aff.kind) ? ` (${str(aff.kind)})` : ""}`
    : word("escalation.record_state_undetermined");
  const m = isObj(p.measure) ? p.measure : null;
  const amount = !m || p.state === "undetermined" ? null
    : Number.isFinite(m.value) ? String(m.value)
    : isObj(m.range) && Number.isFinite(m.range.low) && Number.isFinite(m.range.high) ? `${m.range.low} to ${m.range.high}` : null;
  const measure = amount === null
    ? `its measure is undetermined${isObj(p.undetermined) && str(p.undetermined.why) ? ` (${str(p.undetermined.why)})` : ""}`
    : word("escalation.measure", { amount: String(amount), unit: String(str(m?.unit)), currency: String(str(m?.currency) ? ` (${str(m?.currency)})` : "") });
  const per = isObj(p.period) && str(p.period.from) && str(p.period.to) ? `from ${str(p.period.from)} to ${str(p.period.to)}`
    : word("escalation.period_record_state");
  const cause = isObj(p.causation) && str(p.causation.state) ? str(p.causation.state) : "undetermined";
  return word("escalation.consequence_affects_causation", { id: String(p.id), standard: String(str(p.standard) ? ` (standard ${str(p.standard)})` : ""), who: String(who), measure: String(measure), per: String(per), state: String(str(p.state) || localize("escalation.index.consequence_state_undetermined", "of a state the record does not state (undetermined)")), cause: String(cause) });
}

/* ---- the providers' answers, read in one place each (their Provides) ---- */

/** conformance R9/R11 (K252): a determination's per-standard outcomes `[{standard, outcome}]`, whether it is live,
 *  its act (`{id, actor: {role, body}, ...}`), its project and when it was recorded (`at`; the act's date is `act.at`).
 *  @param {DeterminationRead} d @returns {{ standard: string, outcome: string | null }[]} */
const outcomesOf = (d) => (isList(d.outcomes) ? d.outcomes : [])
  .filter((o) => isObj(o) && typeof o.standard === "string").map((o) => ({ standard: o.standard, outcome: o.outcome ?? null }));
/** @param {DeterminationRead} d @returns {boolean} */
const liveOf = (d) => d.live === true;
/** @param {DeterminationRead} d @returns {DeterminationAct} */
const actOf = (d) => (isObj(d.act) ? d.act : {});
/** @param {DeterminationRead} d @returns {string | null} */
const actIdOf = (d) => actOf(d).id ?? null;
/** @param {DeterminationRead} d @returns {string | null} */
const projectOf = (d) => d.project ?? null;
/** @param {DeterminationRead} d @returns {string | null} */
const recordedAtOf = (d) => d.at ?? null;

/** actions R8 (K600 (a)): the `premise_override` an action's document states, `{reason}`, or null when it states none,
 *  by actions' own rule (`Actions.overrideOf`), read after `actionRead` has answered the action to this viewer. */
/** @param {string | null} text the action's document @returns {PremiseOverride | null} */
const overrideOf = (text) => Actions.overrideOf(parseFm(text));

/** R30 (T45; actions R87): whether `actions` answers an action confidential, by its latest scope statement as the read
 *  carries it (`confidential: true`, or a scope stating it); anything else reads not confidential.
 *  @param {unknown} read `actionRead`'s answer, or none @returns {boolean} */
function isConfidential(read) {
  if (!isObj(read)) return false;
  if (read.confidential === true) return true;
  const sc = read.scope;
  return sc === "confidential" || (isObj(sc) && (sc.confidential === true || sc.scope === "confidential"));
}

/** R23 (T45; actions R8 (c), R74, R25): the override an attachment records and the read shows: its ground, reason, who
 *  and when, from `actionRead`'s `premise_override` (the document's, by actions' rule, where the read lacks a field); a
 *  ground not stated reads null, never filled.
 *  @param {unknown} read `actionRead`'s `premise_override` @param {PremiseOverride | null} fromDoc the document's
 *  @returns {OverrideShown} */
function overrideShown(read, fromDoc) {
  /** @type {Read} */
  const r = isObj(read) ? read : {};
  return { ground: isObj(r.ground) ? r.ground : null, reason: str(r.reason) || (fromDoc && fromDoc.reason) || null,
           by: str(r.by) || null, at: str(r.at) || null };
}

/** actions R25/R29 (K253): an action's correspondence ledger, in order, `[{ord, direction, at, recorded_at}]`.
 *  @param {ActionSeen} block `actionRead`'s answer, read by member @returns {LedgerEntry[]} */
function ledgerOf(block) {
  const raw = isList(block.correspondence) ? block.correspondence : [];
  return raw.flatMap((e, i) => (isObj(e) ? [{ ord: typeof e.ord === "number" && Number.isInteger(e.ord) ? e.ord : i,
    direction: e.direction ?? null, at: e.at ?? null, recorded_at: e.recorded_at ?? null }] : []));
}

export class Escalation {
  /** @param {EscalationParts} deps */
  constructor(deps) {
    /** @type {RecordCore} */
    this.record = deps.record;
    /** @type {Membership} */
    this.membership = deps.membership;
    /** @type {EscalationPromotion} */
    this.promotion = deps.promotion;
    /** @type {SqlHandle} */
    this.sql = (deps.storage || {}).sql;
    /** @type {EscalationParts} */
    this.deps = deps;
    /** @type {() => string} the instance clock, an ISO instant */
    this.now = deps.now || (() => stampInstant("second"));
  }

  /* The providers used beside this module in layer 9, reached when first needed: each handed in, or a function
     answering it; one this instance was not given refuses PROVIDER_UNAVAILABLE (K248). */
  /** @returns {Conformance} */
  get conformance() {
    const d = this.deps.conformance;
    const v = typeof d === "function" ? d() : d;
    if (!v) throw new ProviderAbsent("conformance");
    return v;
  }
  /** @returns {Consequences} */
  get consequences() {
    const d = this.deps.consequences;
    const v = typeof d === "function" ? d() : d;
    if (!v) throw new ProviderAbsent("consequences");
    return v;
  }
  /** @returns {Actions} */
  get actions() {
    const d = this.deps.actions;
    const v = typeof d === "function" ? d() : d;
    if (!v) throw new ProviderAbsent("actions");
    return v;
  }
  /** @returns {EscalationFilings} */
  get filings() {
    const d = this.deps.filings;
    const v = typeof d === "function" ? d() : d;
    if (!v) throw new ProviderAbsent("filings");
    return v;
  }
  /** @returns {Entities} */
  get entities() {
    const d = this.deps.entities;
    const v = typeof d === "function" ? d() : d;
    if (!v) throw new ProviderAbsent("entities");
    return v;
  }
  /** @returns {Lines} */
  get lines() {
    const d = this.deps.lines;
    const v = typeof d === "function" ? d() : d;
    if (!v) throw new ProviderAbsent("lines");
    return v;
  }

  /** The module's tables (R20); run at creation, and safe to run again (each `CREATE ... IF NOT EXISTS`).
   *  @returns {void} */
  migrate() { migrateEscalation(this.sql); }

  /* workerd's `sql.exec` answers a cursor, never an array: every read is spread into one (LEGACY-TESTS #6 J2). */
  /** @param {string} q @param {...unknown} a @returns {readonly Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  #one(q, ...a) { return this.#rows(q, ...a)[0] || null; }

  /* The active profiles' combined view (record-core R26, jurisdictions R12–R16), or null: undetermined wherever a
     local fact is needed (jurisdictions R27). */
  /** @returns {View | null | undefined} */
  #view() {
    if (this.deps.view !== undefined) return typeof this.deps.view === "function" ? this.deps.view() : this.deps.view;
    const ids = this.record.getSetting("jurisdiction_profiles");
    const c = combine(Array.isArray(ids) ? ids : []);
    return c.ok ? c.view : null;
  }

  /* actions R12: the place its clock rule reads (actions' own `place()`, else the combined view), or null. */
  /** @returns {ActionPlace} */
  #place() {
    try { if (typeof this.actions.place === "function") return this.actions.place(); } catch { /* fall through */ }
    return this.#view();
  }

  /* ===================================================================== *
   * READING AN ESCALATION (R2, R20: absent and unseen are one answer)
   * ===================================================================== */

  /** @param {unknown} id @param {unknown} viewer @returns {EscalationHeld | null} */
  #row(id, viewer) {
    if (typeof id !== "string" || !id) return null;
    const r = /** @type {EscalationRow | null} this module's own row */ (this.#one(`SELECT * FROM escalations WHERE escalation_id=?`, id));
    if (!r) return null;
    if (viewer !== null && viewer !== undefined && !this.membership.inSight(r.project_id, viewer)) return null;
    return { id: r.escalation_id, project: r.project_id, determination: r.determination_id, act: r.act_id,
             standards: /** @type {string[]} this module's own column, written as a list of texts */ (unjson(r.standards_json, [])), state: r.state, stage: r.stage, stageSince: r.stage_since,
             stateSince: r.state_since, openedBy: r.opened_by, openedAt: r.opened_at, openedReason: r.opened_reason ?? null };
  }

  /** @param {string} id @returns {Attachment[]} */
  #attachments(id) {
    return /** @type {readonly AttachmentRow[]} this module's own rows */ (this.#rows(`SELECT * FROM escalation_attachments WHERE escalation_id=? ORDER BY seq`, id)).map((a) => ({
      action: a.action_id, stage: a.stage, purpose: a.purpose ?? null,
      standards: /** @type {string[] | null} this module's own column, written as a list of texts or none */ (unjson(a.standards_json, null)),
      reason: a.reason ?? null, author: a.author, at: a.at, seq: a.seq }));
  }

  /** @param {string} id @returns {Evaluation[]} */
  #evaluations(id) {
    return /** @type {readonly EvaluationRow[]} this module's own rows */ (this.#rows(`SELECT * FROM escalation_evaluations WHERE escalation_id=? ORDER BY seq`, id)).map((v) => ({
      seq: v.seq, reading: v.reading, response: v.response_action ? { action: v.response_action, ord: /** @type {number} written with its action */ (v.response_ord) } : null,
      reason: v.reason, author: v.author, at: v.at }));
  }

  /** @param {string} id @returns {Decline[]} */
  #declines(id) {
    return /** @type {readonly DeclineRow[]} this module's own rows */ (this.#rows(`SELECT * FROM escalation_declines WHERE escalation_id=? ORDER BY seq`, id)).map((d) => ({
      seq: d.seq, from: d.from_stage, to: d.to_stage, reason: d.reason, author: d.author, at: d.at }));
  }

  /** @param {string} id @returns {string | null} */
  #text(id) {
    const f = this.record.readFile(id, "bundle.md");
    return f && "text" in f && typeof f.text === "string" ? f.text : null;
  }

  /* An action's ledger as `actions` answers it to this viewer; null when it does not answer one. */
  /** @param {string} action @param {unknown} viewer @returns {LedgerEntry[] | null} */
  #ledger(action, viewer) {
    const r = this.actions.actionRead({ id: action, viewer });
    return r && r.ok !== false ? ledgerOf(r) : null;
  }

  /* R6 (T45; actions R82): whether an action owes a reply: false only when it states `reply_owed: false`, as `actionRead`
     answers it (`reply_owed: {owed, ...}`) or, where the read carries no such answer, as its document states it; absent
     reads owed. */
  /** @param {string} action @param {ActionSeen | null | undefined} read @returns {boolean} */
  #replyOwed(action, read) {
    if (isObj(read) && isObj(read.reply_owed) && typeof read.reply_owed.owed === "boolean") return read.reply_owed.owed;
    const fm = parseFm(this.#text(action));
    return !(fm && fm.reply_owed === false);
  }

  /* R26 (K903 (4), DEC-36): each attached action as `actions` answers it to this viewer, read once per attachment and
     shared by the triggers and the actions; null where `actionRead` refuses it, which withholds it whole. */
  /** @param {readonly Attachment[]} attached @param {unknown} viewer @returns {Map<string, ActionSeen | null>} */
  #sight(attached, viewer) {
    /** @type {[string, ActionSeen | null][]} */
    const none = [];
    const seen = new Map(none);
    for (const a of attached) {
      if (seen.has(a.action)) continue;
      const r = this.actions.actionRead({ id: a.action, viewer });
      seen.set(a.action, r && r.ok !== false ? r : null);
    }
    return seen;
  }


  /* ===================================================================== *
   * THE TRIGGERS (R2, R4–R12): each edge out of the current stage, met or not, from the record at `nowMs`.
   * An edge with alternatives is first met at its earliest alternative met; an alternative's instant is the latest
   * date of the ids that meet it (a ledger date is its day's start; a clock's is the day after its date).
   * ===================================================================== */

  /** @param {readonly Alternative[]} alts @returns {Alternative | null} */
  #met(alts) {
    const ok = alts.filter((a) => Number.isFinite(a.ms));
    if (!ok.length) return null;
    return ok.reduce((m, a) => (a.ms < m.ms ? a : m));
  }

  /** @param {EscalationHeld} e @param {number} nowMs @param {unknown} viewer
   *  @param {Map<string, ActionSeen | null> | null} [sight] @returns {{ triggers: Trigger[], notes: TriggerNote[] }} */
  #triggers(e, nowMs, viewer, sight = null) {
    const edges = STAGE_TABLE[e.stage] || [];
    const all = this.#attachments(e.id);
    const seen = sight || this.#sight(all, viewer);
    /* R26: an action the viewer may not see drives none of their triggers and is named in none of their notes. */
    const attached = all.filter((a) => seen.get(a.action));
    const evaluations = this.#evaluations(e.id);
    /** @type {TriggerNote[]} */
    const notes = [];
    /** @type {Trigger[]} */
    const out = [];
    /** @param {number} to @param {readonly Alternative[]} alts @param {string | null} missing @param {{}} [extra] */
    const edge = (to, alts, missing, extra = {}) => {
      const m = this.#met(alts);
      /** @type {string[]} */
      const none = [];
      out.push(m ? { from: e.stage, to, met: true, ids: m.ids, instant: iso(m.ms), ...extra }
                 : { from: e.stage, to, met: false, ids: none, missing, ...extra });
    };
    /** @param {number} s */
    const stageActs = (s) => attached.filter((a) => a.stage === s);
    /** @param {string} action */
    const ledger = (action) => { const r = seen.get(action); return r ? ledgerOf(r) : null; };
    /** @param {string} action */
    const firstSent = (action) => {
      const l = ledger(action);
      if (!l) return null;
      const i = l.findIndex((x) => x.direction === "sent");
      const entry = l[i];
      return i === -1 || entry === undefined ? null : { ledger: l, index: i, entry };
    };
    const latest = evaluations.at(-1) || null;
    /* R7, R8: the evaluation named by its place among the evaluations, never by the log's `seq`, which counts every
       act (an attachment the viewer may not see among them, R26). */
    /** @param {Evaluation | null} ev @returns {Alternative[]} */
    const byEvaluation = (ev) => (ev && COMPLETED_READINGS.has(ev.reading)
      ? [{ ms: instantMs(ev.at), ids: [evaluationId(e.id, evaluations.indexOf(ev) + 1)] }] : []);
    /** @param {Evaluation | null} ev @param {string} scope @returns {string} */
    const evalMissing = (ev, scope) => (!ev ? `no evaluation ${scope}`
      : ev.reading === "complied" ? word("escalation.evaluation_force_reads")
      : word("escalation.evaluation_reads_denied", { scope: String(scope) }));

    /* actions R12 (T33-73): a clock entry is past on the office's local day, so its rule reads the place (the view) */
    const place = e.stage === 3 ? this.#place() : null;
    if (e.stage === 1) {
      /* R4: the determination is live, and its act's actor is an office. */
      const d = this.conformance.determinationRead({ id: e.determination, viewer });
      /** @type {string | null} */
      let missing = null;
      if (!d || d.ok === false) missing = word("escalation.determination_answer_reader");
      else if (!liveOf(d)) missing = word("escalation.determination_superseded");
      else {
        /** @type {DeterminationActor} */
        const actor = actOf(d).actor || {};
        if (!str(actor.role) || !str(actor.body)) missing = word("escalation.act_actor_names");
      }
      edge(2, missing || !d || d.ok === false ? [] : [{ ms: instantMs(recordedAtOf(d)), ids: [e.determination] }], missing);
    } else if (e.stage === 2) {
      /* R5: a stage-2 action's ledger holds a `sent` entry. */
      const acts = stageActs(2);
      /** @type {Alternative[]} */
      const alts = [];
      for (const a of acts) {
        const s = firstSent(a.action);
        if (s) alts.push({ ms: instantMs(s.entry.at), ids: [a.action, `${a.action}#${s.entry.ord}`] });
      }
      edge(3, alts, acts.length ? word("escalation.notification_action_attached")
                                : word("escalation.breach_action_attached"));
    } else if (e.stage === 3) {
      /* R6: after the sent entry, a received or no_response entry; or the clock's earliest pending entry is past. */
      const acts = stageActs(2);
      /** @type {Alternative[]} */
      const alts = [];
      for (const a of acts) {
        const s = firstSent(a.action);
        /* R6 (T45; actions R82): an action stating reply_owed: false owes no reply, so neither its clock nor the lack of
           a reply (a no_response entry) triggers; a reply that does come (received) still does. */
        const owed = this.#replyOwed(a.action, seen.get(a.action));
        if (s) {
          const reply = s.ledger.slice(s.index + 1)
            .find((x) => x.direction === "received" || (owed && x.direction === "no_response"));
          if (reply) alts.push({ ms: Math.max(instantMs(s.entry.at), instantMs(reply.at)),
                                 ids: [a.action, `${a.action}#${s.entry.ord}`, `${a.action}#${reply.ord}`] });
        }
        if (!owed) {
          notes.push({ action: a.action, reply_owed: false, says: word("escalation.says.reply_owed_notification") });
          continue;
        }
        const facts = actionFacts(this.#text(a.action), nowMs, place) || {};
        /* R39 (actions R110): `clock_overdue` is tested first; a stored `overdue` entry makes it true with no entry pending. */
        const stored = storedOverdueDate(this.#text(a.action));
        if (facts.clock_overdue && (stored || facts.clock_next)) {
          /* a stored overdue entry holds no instant of its own: it was past by its day, which is the age we can state */
          const date = stored && (!facts.clock_next || stored <= facts.clock_next) ? stored : facts.clock_next;
          alts.push({ ms: stored && date === stored ? instantMs(stored) : overdueSince(this.#text(a.action), facts.clock_next, nowMs, place),
                      ids: [a.action], clock: date });
        } else if (!facts.clock_next && !stored)
          notes.push({ action: a.action, says: word("escalation.says.notification_action_pending") });
        else if (facts.clock_overdue === null)
          notes.push({ action: a.action, says: localize("escalation.index.clock_entry_past_undetermined", "whether this action's clock entry is past is undetermined (actions R12: no time zone is held for the office's local day, or the entry's day cannot be read), so stage 3 is not triggered by time on it") });
      }
      edge(4, alts, acts.length ? word("escalation.reply_response_entry")
                                : word("escalation.notification_action_attached_stage"));
    } else if (e.stage === 4) {
      /* R7: the latest evaluation made since the escalation entered stage 4. */
      const since = evaluations.filter((v) => instantOrder(v.at, e.stageSince) >= 0).at(-1) || null;
      const missing = evalMissing(since, word("escalation.escalation_entered_stage"));
      edge(5, byEvaluation(since), missing);
      edge(7, byEvaluation(since), missing);
    } else if (e.stage === 5) {
      /* R8: a stage-5 action's ledger holds a sent entry; to 7 as R7's, from the evaluation in force. */
      const acts = stageActs(5);
      /** @type {Alternative[]} */
      const alts = [];
      for (const a of acts) {
        const s = firstSent(a.action);
        if (s) alts.push({ ms: instantMs(s.entry.at), ids: [a.action, `${a.action}#${s.entry.ord}`] });
      }
      edge(6, alts, acts.length ? word("escalation.action_attached_stage")
                                : word("escalation.breach_action_attached_stage"));
      edge(7, byEvaluation(latest), evalMissing(latest, "in force"));
    } else if (e.stage === 6 || e.stage === 7) {
      /* R11, R12: a received entry on an attached action recorded after the latest evaluation. */
      /** @type {Alternative[]} */
      const alts = [];
      for (const a of attached) {
        const l = ledger(a.action) || [];
        for (const x of l) {
          if (x.direction !== "received") continue;
          if (latest && !(instantOrder(x.recorded_at, latest.at) > 0)) continue;
          alts.push({ ms: instantMs(x.at), ids: [a.action, `${a.action}#${x.ord}`] });
        }
      }
      edge(4, alts, latest ? word("escalation.received_entry_attached")
                           : word("escalation.received_entry_attached_action"));
    }
    for (const t of out) if (!edges.includes(t.to)) throw new Error("escalation: an edge outside the table");
    return { triggers: out, notes };
  }

  /* R2, R13: the met edges, each with its instant, age and the declines made of it since its trigger was met. */
  /** @param {EscalationHeld} e @param {readonly Trigger[]} triggers @param {number} nowMs @returns {Proposal[]} */
  #proposed(e, triggers, nowMs) {
    const declines = this.#declines(e.id);
    return triggers.filter((t) => t.met).map((t) => {
      const mine = declines.filter((d) => d.from === t.from && d.to === t.to && instantOrder(d.at, e.stageSince) >= 0);
      const since = mine.filter((d) => instantOrder(d.at, t.instant) >= 0);
      return { from: t.from, to: t.to, stage: STAGES[t.to], ids: t.ids, instant: t.instant,
               age_ms: Math.max(0, nowMs - instantMs(t.instant)), declines: mine, declined_since_met: since.length > 0,
               by: "protocol", says: PROPOSAL_SAYS };
    });
  }

  /* R3, R14: the two exit conditions, answered apart and never composed. */
  /** @param {EscalationHeld} e @param {Viewer} viewer @returns {Exit} */
  #exit(e, viewer) {
    return { compliance: this.#compliance(e, viewer), consequences: this.#consequencesState(e, viewer),
             says: word("escalation.says.escalation_ends_hold") };
  }

  /** @param {EscalationHeld} e @param {unknown} viewer @returns {ComplianceExit} */
  #compliance(e, viewer) {
    if (!e.act) return { state: "undetermined", ids: [], why: word("escalation.why.determination_names_act") };
    /** @type {StandardCompliance[]} */
    const per = [];
    /* R14 (T45; conformance R37): the cure links standing on the escalation's determination, per standard */
    const cures = this.#cures(e, viewer);
    for (const standard of e.standards) {
      /** @type {string[]} */
      const found = [];
      /** @type {unknown} */
      let after = null;
      for (let page = 0; page < 50; page++) {
        /** @type {DeterminationsPageRead} */
        const r = this.conformance.determinationsFor({ act: e.act, standard, outcome: "compliant", live: true, after, viewer });
        if (!r || r.ok === false) return { state: "undetermined", ids: [], why: word("escalation.why.determinations_act_read") };
        for (const d of r.items || []) {
          if (this.#restores(d, standard, e, viewer)) found.push(d.id);
        }
        if (!r.truncated) break;
        after = r.cursor ?? (r.items || []).at(-1)?.id ?? null;
        if (!after) break;
      }
      /* a curing act: a later act of the same office a member linked as the cure, its determination standing */
      /** @type {CuredBy[]} */
      const cured = [];
      for (const link of cures.filter((c) => c.standard === standard && c.cure_standing === true && typeof c.cure === "string")) {
        const cure = link.cure;
        if (typeof cure !== "string") continue;
        const d = this.conformance.determinationRead({ id: cure, viewer });
        if (d && d.ok !== false && this.#restores(d, standard, e, viewer, true)) cured.push({ cure, link: link.link ?? null });
      }
      const ids = [...found, ...cured.map((c) => c.cure).filter((c) => !found.includes(c))];
      /** @type {StandardCompliance} */
      const item = { standard, met: ids.length > 0, ids };
      if (cured.length) item.cured_by = cured;
      if (!ids.length) item.missing = word("escalation.live_compliant_determination");
      per.push(item);
    }
    const lacking = per.filter((p) => !p.met).map((p) => p.standard);
    return { state: lacking.length ? "not_met" : "met", ids: per.flatMap((p) => p.ids), standards: per,
             why: lacking.length ? word("escalation.why.live_compliant_determination", { lacking: String(lacking.join(", ")) })
                                 : word("escalation.why.standard_pursued_live") };
  }

  /* R14: a determination that restores compliance for `standard`: live, compliant for it, recorded after the escalation
     opened, and of the same act; or, for a cure, of a later act of the same office (conformance R36's rule: equal
     office entity, else, where either is not named, equal role and body). */
  /** @param {DeterminationRead} d @param {string} standard @param {EscalationHeld} e @param {unknown} viewer
   *  @param {boolean} [cure] @returns {boolean} */
  #restores(d, standard, e, viewer, cure = false) {
    const o = outcomesOf(d).find((x) => x.standard === standard);
    if (!o || o.outcome !== "compliant" || !liveOf(d) || isObj(d.void)) return false;
    if (!(instantOrder(recordedAtOf(d), e.openedAt) > 0)) return false;
    if (!cure) return actIdOf(d) === e.act;
    if (actIdOf(d) === e.act) return true;
    const mine = this.conformance.determinationRead({ id: e.determination, viewer });
    /** @type {DeterminationRead} none read: a refusal states no act (conformance R19) */
    const none = {};
    const mineActor = actOf(mine && mine.ok !== false ? mine : none).actor, dActor = actOf(d).actor;
    const a = isObj(mineActor) ? mineActor : null, b = isObj(dActor) ? dActor : null;
    if (!a || !b) return false;
    if (str(a.entity_id) && str(b.entity_id)) return a.entity_id === b.entity_id;
    return str(a.role) !== "" && a.role === b.role && a.body === b.body;
  }

  /* R14 (T45; conformance R37, K2850): the standing cure links on the escalation's determination as `curesOf` answers
     them to this viewer, `{standards: [{standard, link, ended}]}`, `link` the standing link `{link, cure, standard, by,
     at, cure_standing}` or null; none where conformance holds no such read yet or answers none, so only the same act
     can restore compliance (never read as restored). */
  /** @param {EscalationHeld} e @param {unknown} viewer @returns {CureLink[]} */
  #cures(e, viewer) {
    if (typeof this.conformance.curesOf !== "function") return [];
    const r = this.conformance.curesOf({ determination: e.determination, viewer });
    if (!r || r.ok === false || !Array.isArray(r.standards)) return [];
    return r.standards.filter(/** @param {unknown} x */ (x) => isObj(x) && isObj(x.link) && typeof x.link.cure === "string")
      .map(/** @param {{ readonly standard?: unknown, readonly link: CureLink }} x */ (x) => ({ ...x.link, standard: x.link.standard ?? x.standard }));
  }

  /** @param {EscalationHeld} e @param {Viewer} viewer @returns {ConsequencesExit} */
  #consequencesState(e, viewer) {
    const r = this.consequences.addressed({ determination: e.determination, viewer });
    if (!r || r.ok === false) return { state: "undetermined", ids: [], why: word("escalation.why.consequences_read") };
    const parts = Array.isArray(r.parts) ? r.parts : [];
    /** @type {readonly unknown[]} each part read by member, its id where it names one */
    const held = parts;
    const ids = held.flatMap((p) => { const x = isObj(p) ? p.id ?? p.part ?? null : p; return typeof x === "string" ? [x] : []; });
    const state = r.state === "addressed" ? "met" : r.state === "not_addressed" ? "not_met" : "undetermined";
    const why = state === "met" ? word("escalation.live_consequence_part")
      : state === "not_met" ? word("escalation.consequence_part_addressed")
      : parts.length ? word("escalation.consequence_part_undetermined") : word("escalation.consequence_recorded");
    return { state, ids, parts, why };
  }

  /* The escalation's attached actions as the reader sees them, with stage 7's statements and R12's undetermined
     election or oversight. */
  /** @param {EscalationHeld} e @param {unknown} viewer @param {Map<string, ActionSeen | null>} seen @param {Actor} actor
   *  @returns {AttachedAction[]} */
  #actionsOf(e, viewer, seen, actor) {
    const view = this.#view();
    /* R26: one the viewer may not see is withheld whole, with its stage, attacher, time, purpose, standards and
       filings: no id, no placeholder, no count. */
    return this.#attachments(e.id).flatMap((a) => {
      const visible = seen.get(a.action);
      if (!visible) return [];
      /** @type {AttachedAction} */
      const item = { action: a.action, stage: a.stage, reason: a.reason, attached_by: a.author, at: a.at };
      if (a.stage === 7) {
        item.purpose = a.purpose;
        item.standards = a.standards;
        const office = this.#office(visible.counterparty, view);
        if (a.purpose === "official_request" && office.elected === undefined)
          item.election = { state: "undetermined", says: word("escalation.says.active_profiles_say") };
        if (a.purpose === "oversight_request" || a.purpose === "audit_request") {
          /* R12 (K1442): a line held on the attachment's day governs, named with its grades; with none, the profile's
             flag; with neither, undetermined. A line undetermined on that day is stated, never read as held. */
          const target = isObj(visible.counterparty) ? str(visible.counterparty.entity_id) || null : null;
          const l = this.#oversightLines(target, actor, dayOf(a.at), viewer);
          /** @type {{ undetermined?: OversightDoubt[] }} */
          let doubt = {};
          if (l.state === "none" && l.undetermined.length) doubt = { undetermined: l.undetermined };
          /** @type {{ lines_unread?: string }} */
          let unread = {};
          if (l.state === "unread") unread = { lines_unread: l.why };
          if (l.state === "held")
            item.oversight = { state: "held", lines: l.lines, says: word("escalation.says.office_holds_line") };
          else if (office.oversight === undefined)
            item.oversight = { state: "undetermined", says: word("escalation.says.line_held_attachment"),
              ...doubt, ...unread };
          else if (doubt.undetermined)
            item.oversight = { state: "profile", profile: office.oversight, says: word("escalation.says.line_held_attachment_day"), ...doubt };
        }
      }
      if (a.stage === 5) {
        const f = this.filings.filingsFor({ action: a.action, viewer });
        item.filings = f && f.ok !== false ? { drafts: f.drafts ?? [], packets: f.packets ?? [] } : null;
      }
      return [item];
    });
  }

  /* R12: an action's counterparty office in the view, `{elected?, oversight?}`; undefined where the profile is silent. */
  /** @param {unknown} cp the action's counterparty as its document states it @param {View | null | undefined} view
   *  @returns {OfficeFlags} */
  #office(cp, view) {
    if (!isObj(cp) || !str(cp.role) || !str(cp.body) || !view || !Array.isArray(view.counterparties)) return {};
    const o = view.counterparties.find((c) => isObj(c) && c.role === cp.role && c.body === cp.body);
    if (!o) return {};
    return { elected: typeof o.elected === "boolean" ? o.elected : undefined,
             oversight: typeof o.oversight === "boolean" ? o.oversight : undefined };
  }

  /* R4 (T33-76): the act's actor as its office entity, `{role, body, entity_id, state, why?}`: `resolved` when the
     determination names an entity (conformance R25's `entity_id`) that `entities` holds as an `office`, else
     `unresolved` with why. Unresolved never stops R4's trigger; it is stated. */
  /** @param {DeterminationRead} d @param {unknown} viewer @returns {Actor} */
  #actor(d, viewer) {
    const actor = actOf(d).actor;
    /** @type {DeterminationActor} */
    const a = isObj(actor) ? actor : {};
    const base = { role: str(a.role) || null, body: str(a.body) || null, entity_id: str(a.entity_id) || null };
    if (!base.entity_id)
      return { ...base, state: "unresolved", why: word("escalation.why.determination_names_office") };
    const r = this.entities.readEntity({ entityId: base.entity_id, viewer });
    if (!r || r.ok === false || !r.found || !isObj(r.entity))
      return { ...base, state: "unresolved", why: word("escalation.why.actor_entity_held") };
    if (r.entity.kind !== "office")
      return { ...base, state: "unresolved", why: word("escalation.why.actor_entity_kind", { kind: String(r.entity.kind) }) };
    return { ...base, state: "resolved", label: r.entity.label ?? null };
  }

  /* R12: a line as the escalation states it: its id, kind, ends, both grade axes apart (never composed), and its basis. */
  /** @param {LineRead} l @returns {LineShown} */
  static #line(l) {
    return { line_id: l.line_id, kind: l.kind, from: l.from, to: l.to, assertion: l.assertion ?? null,
             ends: isObj(l.ends) ? { from: l.ends.from ?? null, to: l.ends.to ?? null } : { from: null, to: null },
             citation: l.citation ?? null };
  }

  /* R12 (K1442): who holds an `oversees` or `appoints` line, valid on `day`, to the office entity `office` or to an
     organisation it is `part_of` (one hop), as `viewer` may see the lines (`lines.structureAt`). Answers `{held:
     [{entity, line, via?}], undetermined: [{entity?, line, via?, why}]}`; a line undetermined on the day, or one reached
     through a `part_of` line undetermined on it, is listed apart and never read as held. */
  /** @param {string | null} office @param {string | null} day @param {unknown} viewer
   *  @returns {{ held: Overseer[], undetermined: OverseerDoubt[] }} */
  #overseers(office, day, viewer) {
    /** @type {Overseer[]} */
    const held = [];
    /** @type {OverseerDoubt[]} */
    const undetermined = [];
    /** @param {unknown} entity @param {string[]} kinds */
    const at = (entity, kinds) => {
      const r = this.lines.structureAt({ entity, at: day, kinds, viewer });
      return r && r.ok !== false ? r : { held: [], undetermined: [] };
    };
    /** @param {unknown} entity @param {LineShown | null} via @param {string | null} doubt */
    const intoOver = (entity, via, doubt) => {
      const s = at(entity, [...OVERSIGHT_KINDS]);
      /** @type {{ via?: LineShown }} */
      let through = {};
      if (via) through = { via };
      for (const l of /** @type {readonly LineRead[]} lines' held lines, read by member */ (s.held || []))
        if (OVERSIGHT_KINDS.some((k) => k === l.kind) && l.to === entity && l.from !== office) {
          const item = { entity: l.from, line: Escalation.#line(l), ...through };
          if (doubt) undetermined.push({ ...item, why: doubt });
          else held.push(item);
        }
      for (const u of /** @type {readonly LineDoubtRead[]} lines' undetermined lines, read by member */ (s.undetermined || []))
        if (isObj(u.line) && OVERSIGHT_KINDS.some((k) => k === u.line?.kind) && u.line.to === entity && u.line.from !== office)
          undetermined.push({ entity: u.line.from, line: Escalation.#line(u.line), ...through,
                              why: doubt ? localize("escalation.index.doubt_and_reason", "{doubt}; and {why}", { doubt, why: reasonText(u.why) }) : u.why });
    };
    intoOver(office, null, null);
    const parts = at(office, ["part_of"]);
    for (const l of /** @type {readonly LineRead[]} lines' held lines, read by member */ (parts.held || []))
      if (l.kind === "part_of" && l.from === office) intoOver(l.to, Escalation.#line(l), null);
    for (const u of /** @type {readonly LineDoubtRead[]} lines' undetermined lines, read by member */ (parts.undetermined || []))
      if (isObj(u.line) && u.line.kind === "part_of" && u.line.from === office)
        intoOver(u.line.to, Escalation.#line(u.line), word("escalation.office_part_line", { day: String(day), why: reasonText(u.why) }));
    return { held, undetermined };
  }

  /* R4: the actor of the escalation's determination as this viewer reads it (R12's attachment check). */
  /** @param {EscalationHeld} e @param {unknown} viewer @returns {Actor} */
  #actorOf(e, viewer) {
    const d = this.conformance.determinationRead({ id: e.determination, viewer });
    return d && d.ok !== false ? this.#actor(d, viewer)
      : { state: "unresolved", why: word("escalation.determination_answer_reader") };
  }

  /* R12: what the record holds on whether `target` (the stage-7 action's office entity, actions R9) oversees the actor's
     office on `day`: `{state: "held", lines}` when it holds such a line; else `{state: "none", undetermined}` (with the
     lines undetermined on the day, if any); `{state: "unread", why}` when either office entity is not held, so no line
     can be read and the profile's flag alone speaks. */
  /** @param {string | null} target @param {Actor} actor @param {string | null} day @param {unknown} viewer
   *  @returns {OversightRead} */
  #oversightLines(target, actor, day, viewer) {
    if (!target) return { state: "unread", why: word("escalation.why.action_office_names") };
    if (actor.state !== "resolved") return { state: "unread", why: word("escalation.why.act_actor_unresolved", { why: String(actor.why) }) };
    const o = this.#overseers(actor.entity_id, day, viewer);
    const held = o.held.filter((h) => h.entity === target);
    if (held.length) return { state: "held", lines: held.map(({ entity: _, ...h }) => h) };
    return { state: "none", undetermined: o.undetermined.filter((u) => u.entity === target).map(({ entity: _, ...u }) => u) };
  }

  /* R12: at stage 7 the offices the record supports as targets for an oversight or audit request, at `day`, each with
     its line; offered, never chosen. */
  /** @param {Actor} actor @param {string | null} day @param {unknown} viewer @returns {Targets} */
  #targets(actor, day, viewer) {
    const says = localize("escalation.index.offices_holding_an_oversees_or", "offices holding an oversees or appoints line to the actor's office, or to an organisation it is part of, valid on this day: the targets the record supports. They are offered; a member chooses, and the profile is read only where no line is held.");
    if (actor.state !== "resolved")
      return { state: "undetermined", on: day, offices: [], undetermined: [], why: word("escalation.why.act_actor_unresolved", { why: String(actor.why) }), says };
    const o = this.#overseers(actor.entity_id, day, viewer);
    return { state: o.held.length ? "held" : "none", on: day, offices: o.held, undetermined: o.undetermined, says };
  }

  /* The history: every act on the escalation, oldest first, from its document's log (R18). R13's compatibility (N462):
     a trigger id recorded in the old form `<id>/evaluation/<seq>` is answered in R7's form when that log entry is an
     evaluation, and left as recorded when it names none; the document is never edited. */
  /** @param {string} id @returns {HistoryShown[]} */
  #history(id) {
    const log = logOf(this.#text(id));
    /** @type {Map<number | null, number>} */
    const ordinal = new Map(log.filter((x) => x.kind === "evaluate" && !x.unreadable).map((x, i) => [x.seq, i + 1]));
    /** @param {string} t @returns {string} */
    const current = (t) => {
      const m = typeof t === "string" ? OLD_EVALUATION_ID.exec(t) : null;
      const n = m && m[1] === id ? ordinal.get(Number(m[2])) : undefined;
      return n !== undefined ? evaluationId(id, n) : t;
    };
    return log.map((x) => (isObj(x.trigger) && Array.isArray(x.trigger.ids)
      ? { ...x, trigger: { ...x.trigger, ids: x.trigger.ids.map(current) } } : x));
  }

  /** R26 (K903 (4), DEC-36): the read with every attached action the viewer may not see withheld whole, in the history
   *  and the evaluations as in `actions` and `notes` (withheld at their source): its attachment entry leaves the
   *  history, an id naming it or one of its ledger entries (`<id>`, `<id>#<ord>`) leaves an advance's trigger ids, and
   *  a response naming it loses the key. With one withheld, no entry carries the log's `seq` (K913). The escalation's own acts stand. `out_of_view: true` says only that something
   *  was withheld; with nothing withheld the answer is as before, with no such key. */
  /** @param {EscalationReadAnswer} answer @param {readonly Attachment[]} attached
   *  @param {Map<string, ActionSeen | null>} seen @returns {EscalationReadAnswer} */
  #withhold(answer, attached, seen) {
    const hidden = new Set(attached.filter((a) => !seen.get(a.action)).map((a) => a.action));
    if (!hidden.size) return answer;
    /** @param {string} x */
    const names = (x) => typeof x === "string" && (hidden.has(x) || hidden.has(x.replace(/#\d+$/, "")));
    /* The same withholding for a history entry and for an evaluation, each stated for its own kind. */
    /** @param {HistoryShown} v @returns {HistoryShown} */
    const response = (v) => {
      if (!isObj(v.response) || !hidden.has(v.response.action)) return v;
      const { response: _, ...rest } = v;
      return rest;
    };
    /** @param {EvaluationShown} v @returns {EvaluationShown} */
    const evaluationResponse = (v) => {
      if (!isObj(v.response) || !hidden.has(v.response.action)) return v;
      const { response: _, ...rest } = v;
      return rest;
    };
    /* K913: the log's `seq` numbers every act, a withheld attachment among them, so a gap would count it. Every entry
       numbered from that one sequence (the history, the evaluations, the declines) is answered in its order without it.
       The same for each, stated for its own kind. */
    /** @param {HistoryShown} v @returns {HistoryShown} */
    const unnumbered = (v) => { const { seq: _, ...rest } = v; return rest; };
    /** @param {EvaluationShown} v @returns {EvaluationShown} */
    const unnumberedEvaluation = (v) => { const { seq: _, ...rest } = v; return rest; };
    /** @param {DeclineShown} v @returns {DeclineShown} */
    const unnumberedDecline = (v) => { const { seq: _, ...rest } = v; return rest; };
    const history = answer.history.filter((h) => !(h.kind === "attach" && typeof h.action === "string" && hidden.has(h.action))).map((h) => {
      const x = unnumbered(response(h));
      return isObj(x.trigger) && Array.isArray(x.trigger.ids)
        ? { ...x, trigger: { ...x.trigger, ids: x.trigger.ids.filter((i) => !names(i)) } } : x;
    });
    const proposed = answer.proposed.map((p) => ({ ...p, declines: p.declines.map(unnumberedDecline) }));
    return { ...answer, history, evaluations: answer.evaluations.map((v) => unnumberedEvaluation(evaluationResponse(v))), proposed,
             out_of_view: true };
  }

  /** R2: the escalation as the record stands at `nowMs`.
   *  @param {ReadArgs} [args] @returns {EscalationReadAnswer | EscalationRefusal} */
  escalationRead({ id, nowMs, viewer } = {}) {
    const e = this.#row(id, viewer);
    if (!e) return refuseNoSuchEscalation();
    const at = typeof nowMs === "number" && Number.isFinite(nowMs) ? nowMs : instantMs(this.now());
    const attached = this.#attachments(e.id);
    const seen = this.#sight(attached, viewer);
    const { triggers, notes } = this.#triggers(e, at, viewer, seen);
    /* R31: a stopped escalation proposes nothing; its triggers are answered as facts of the record. */
    const proposed = e.state === STOPPED ? [] : this.#proposed(e, triggers, at);
    /* R4: the actor's office entity, which stage 2's notice and stage 7's targets read. */
    const d = this.conformance.determinationRead({ id: e.determination, viewer });
    /** @type {Actor} */
    const actor = d && d.ok !== false ? this.#actor(d, viewer)
      : { role: null, body: null, entity_id: null, state: "unresolved", why: word("escalation.determination_answer_reader") };
    /** @type {EscalationReadAnswer} */
    let answer = {
      ok: true, id: e.id, project: e.project, determination: e.determination, act: e.act, state: e.state,
      stage: e.stage, stage_name: STAGES[e.stage], stage_since: e.stageSince, opened_by: e.openedBy, opened_at: e.openedAt,
      opened_reason: e.openedReason,
      as_of: iso(at), actor, history: this.#history(e.id), standards: e.standards, actions: this.#actionsOf(e, viewer, seen, actor),
      evaluations: this.#evaluations(e.id), triggers, notes, proposed, exit: this.#exit(e, viewer),
      context: this.#context(e, d && d.ok !== false ? d : null, viewer),
    };
    answer = this.#withhold(answer, attached, seen);
    if (e.state === "suspended")
      answer.suspended = { since: e.stateSince, says: word("escalation.says.suspended_proposals_reported") };
    if (e.state === STOPPED)
      answer.stopped = { since: e.stateSince, stage: e.stage, says: word("escalation.says.stopped_pursuing_group") };
    if (e.state === "ended") answer.ended = { at: e.stateSince, says: word("escalation.says.ended_compliance_restored") };
    if (e.stage === 7) answer.targets = this.#targets(actor, dayOf(at), viewer);
    if (e.stage === 5) {
      const av = this.filings.availableActions({ determination: e.determination, viewer });
      answer.available = av && av.ok !== false ? av
        : { state: "undetermined", says: word("escalation.says.actions_available_against") };
    }
    return answer;
  }

  /* ===================================================================== *
   * THE WRITE (R18, R21): every act is one promotion of the escalation's document through `promotion`.
   * ===================================================================== */

  /** @returns {string} */
  #snap() { return `${this.now().replace(/[-:]/g, "").replace(/\.\d+/, "")}_${hex8()}`; }

  /** @param {EscalationHeld} e @param {LogWrite} entry
   *  @param {{ stage?: number, state?: string, blurb: string }} change @returns {Appended | AppendRefusal} */
  #append(e, entry, { stage, state, blurb }) {
    const head = this.record.head(e.id);
    const text = this.#text(e.id);
    if (!head || text === null) return refuseNoSuchEscalation();
    const seq = logOf(text).length + 1;
    const next = appendEntry(text, { entry, seq, stage, state, fromState: head.currentState, blurb });
    /* DEC-49 REGION is-escalation-spliceable */
    if (next === null)
      return refusal("UNSPLICEABLE_ESCALATION", "the escalation's document cannot be extended in place. Nothing was written.");
    /* END DEC-49 REGION is-escalation-spliceable */
    /* A bundle whose head is held has its live paths and files held (record-core R13, R41); were one missing, the read
       fails as reading a member of none does. */
    const paths = this.record.livePaths(e.id);
    if (paths === null) throw new TypeError("Cannot read properties of null (reading 'filter')");
    const carried = paths.filter((p) => p !== "bundle.md").map(/** @returns {CarriedFile} */ (path) => {
      const f = this.record.readFile(e.id, path);
      if (f === null) throw new TypeError("Cannot read properties of null (reading 'text')");
      return "text" in f && typeof f.text === "string" ? { path, text: f.text, sha256: f.sha256 }
                                                       : { path, blobSha: "blobSha" in f ? f.blobSha : undefined, sha256: f.sha256,
                                                           bytes: "bytes" in f ? f.bytes : undefined };
    });
    /** @type {FrontMap} */
    const fm = parseFm(next) || {};
    const r = this.promotion.promote({ bundleId: e.id, base: head.bundleSha, snapKey: this.#snap(), author: entry.author,
      files: [{ path: "bundle.md", text: next }, ...carried],
      meta: { object_type: ESCALATION, title: fm.title, current_state: fm.current_state, prior_state: fm.prior_state ?? null,
              created: fm.created, last_updated: fm.last_updated },
      [ACT]: true });
    return r.ok ? { ok: true, seq } : r;
  }

  /* ---- the registered step (promotion R39) ---- */

  /** R17, R18, R21: an escalation document changes only through this module's acts, never by a machine, and its log
   *  only grows; a replay restores one as it was.
   *  @param {StepContext} c promotion's step context (its R39) @returns {EscalationRefusal | null} */
  check(c) {
    const type = c.promotedType;
    const headType = isObj(c.head) ? c.head.type : null;
    if (type !== ESCALATION && headType !== ESCALATION) return null;
    if (c.replay) return null;
    /* DEC-49 REGION is-escalation-member */
    if (isMachine(c.author))
      return refusal("MACHINE_CANNOT_WRITE_ESCALATION", "an escalation is written only by a member's act; a machine "
                     + "prepares and never acts (Design Requirement 12). Nothing was written.");
    /* END DEC-49 REGION is-escalation-member */
    /* DEC-49 REGION is-escalation-act */
    if (!c.pkg || !(ACT in c.pkg) || c.pkg[ACT] !== true)
      return refusal("ESCALATION_BY_ACT_ONLY", "an escalation changes only through its acts (open, attach, evaluate, "
                     + "advance, decline, suspend, resume, stop pursuing, reopen, end), so its log and its tables never disagree. Nothing was written.");
    /* END DEC-49 REGION is-escalation-act */
    if (c.head) {
      const held = logSection(this.#text(c.bundleId)) || "";
      const now = logSection(c.bundleMd && c.bundleMd.text) || "";
      /* DEC-49 REGION is-escalation-append-only */
      if (!now.startsWith(held))
        return refusal("ESCALATION_HISTORY_REWRITTEN", "an escalation's log is append-only. Nothing was written.");
      /* END DEC-49 REGION is-escalation-append-only */
    }
    return null;
  }

  /** R21: the tables, projected from the promoted document in the promotion's transaction.
   *  @param {StepContext} c promotion's step context (its R39) @returns {null} */
  project(c) {
    if (c.promotedType !== ESCALATION || !c.bundleMd || typeof c.bundleMd.text !== "string") return null;
    const id = c.bundleId, text = c.bundleMd.text;
    /** @type {FrontMap} */
    const fm = parseFm(text) || {};
    const log = logOf(text).filter((x) => !x.unreadable);
    const held = /** @type {{ log_len: number } | null} this module's own row */ (this.#one(`SELECT log_len FROM escalations WHERE escalation_id=?`, id));
    const from = held ? held.log_len : 0;
    /** @type {LogFields} none, where the log holds no opening */
    const none = {};
    /** @type {LogFields} */
    const open = log.find((x) => x.kind === "open") || none;
    /** @type {LogFields} */
    const stageAt = log.filter((x) => x.kind === "open" || x.kind === "advance").at(-1) || open;
    /** @type {LogFields} */
    const stateAt = log.filter((x) => STATE_KINDS.some((k) => k === x.kind)).at(-1) || open;
    this.#rows(`INSERT OR REPLACE INTO escalations (escalation_id, project_id, determination_id, act_id, standards_json,
                state, stage, stage_since, state_since, opened_by, opened_at, opened_reason, log_len)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, String(fm.project ?? open.project ?? ""), String(fm.determination ?? open.determination ?? ""),
      fm.act === null || fm.act === undefined || fm.act === "null" ? null : String(fm.act),
      JSON.stringify(Array.isArray(fm.standards) ? fm.standards.map(String) : (open.standards || [])),
      String(fm.current_state ?? "open"), Number(fm.stage ?? 1), stageAt.at ?? "", stateAt.at ?? "",
      open.author ?? "", open.at ?? "", typeof open.reason === "string" ? open.reason : null, log.length);
    /* a readable entry always carries its place (`logOf`), so only an unreadable one, filtered out above, has none */
    for (const x of log.filter((y) => y.seq !== null && y.seq > from)) {
      if (x.kind === "advance" || STATE_KINDS.some((k) => k === x.kind))
        this.#rows(`INSERT OR REPLACE INTO escalation_moves (escalation_id, seq, kind, from_stage, to_stage, reason,
                    trigger_json, author, at) VALUES (?,?,?,?,?,?,?,?,?)`,
          id, x.seq, x.kind, x.from ?? null, x.to ?? null, x.reason ?? null, json(x.trigger), x.author, x.at);
      else if (x.kind === "evaluate")
        this.#rows(`INSERT OR REPLACE INTO escalation_evaluations (escalation_id, seq, reading, response_action,
                    response_ord, reason, author, at) VALUES (?,?,?,?,?,?,?,?)`,
          id, x.seq, x.reading, x.response ? x.response.action : null, x.response ? x.response.ord : null, x.reason,
          x.author, x.at);
      else if (x.kind === "attach")
        this.#rows(`INSERT OR REPLACE INTO escalation_attachments (action_id, escalation_id, seq, stage, purpose,
                    standards_json, reason, author, at) VALUES (?,?,?,?,?,?,?,?,?)`,
          x.action, id, x.seq, x.stage, x.purpose ?? null, json(x.standards),
          typeof x.reason === "string" ? x.reason : null, x.author, x.at);
      else if (x.kind === "decline")
        this.#rows(`INSERT OR REPLACE INTO escalation_declines (escalation_id, seq, from_stage, to_stage, reason, author, at)
                    VALUES (?,?,?,?,?,?,?)`, id, x.seq, x.from, x.to, x.reason, x.author, x.at);
    }
    return null;
  }

  /* ===================================================================== *
   * THE ACTS
   * ===================================================================== */


  /** R1, R27, R29: what an opening and a decline to escalate both ask, in R1's order after the machine's refusal (each
   *  act mints its own): R19's judged input, the author's reason (R24), the determination absent or unseen
   *  (conformance R19), superseded (conformance R20), not noncompliant, the author not joined in its project, and an
   *  escalation of it open or suspended. Answers `{ok: true, d, pursued, project, reason}` or the refusal; writes
   *  nothing. R29's draft (`act` "escalationReasonDraft") is asked the three conditions on the determination only, so
   *  each code is still minted at one site (DEC-49), and is answered `{ok: true, d, pursued, project}`. Each answer also
   *  carries the determination's id as asked (`determination`), and the draft's the reason it was asked with (none).
   *  @param {OpenArgs} args @param {string} act @returns {Pursuable | PursuableRefusal} */
  #pursuable(args, act) {
    const { determination, reason, author, viewer } = args;
    /* R29: the draft is asked R1's three conditions on the determination only (no act, no author, no reason). */
    const draft = act === "escalationReasonDraft";
    if (!draft) {
      const judged = refuseJudgment(args);
      if (judged) return judged;
      const bad = refuseReason(reason);
      if (bad) return bad;
    }
    const asked = typeof determination === "string" && determination ? determination : null;
    const d = asked ? this.conformance.determinationRead({ id: asked, viewer }) : null;
    /* conformance R19: absent and unseen are one answer, the id as asked (with none asked, none is read). */
    if (asked === null || !d || d.ok === false) return noSuchDetermination(asked);
    /* conformance R20: its successor named only when this viewer can read it. */
    if (!liveOf(d)) {
      const by = typeof d.superseded_by === "string" && d.superseded_by ? d.superseded_by : null;
      const next = by ? this.conformance.determinationRead({ id: by, viewer }) : null;
      return determinationSuperseded(determination, next && next.ok !== false ? by : null);
    }
    /* R1, R27 (T45; conformance R33; K2850): a void determination, answered by conformance's one site, after the
       supersession and before NOT_NONCOMPLIANT. */
    if (isObj(d.void))
      return determinationVoided(determination, isList(d.void.causes) ? d.void.causes : []);
    const pursued = outcomesOf(d).filter((o) => o.outcome === "noncompliant").map((o) => o.standard);
    /* DEC-49 REGION is-determination-noncompliant */
    if (!pursued.length)
      return refusal("NOT_NONCOMPLIANT", "no standard's outcome in that determination is noncompliant, so there is no "
                     + "breach to pursue. Nothing was written.");
    /* END DEC-49 REGION is-determination-noncompliant */
    const project = projectOf(d);
    if (draft) return { ok: true, d, pursued, project, determination: asked, reason: str(reason) };
    const fence = this.membership.projectAuthority(project, author, "joined", act);
    /* DEC-49 REGION is-open-joined */
    if (fence)
      return refusal("ESCALATION_NOT_A_PARTICIPANT", "an escalation is opened, or declined, by a member who has joined the "
                     + "determination's project. Nothing was written.", { project, membership: fence.reason });
    /* END DEC-49 REGION is-open-joined */
    const held = /** @type {{ escalation_id: string } | null} this module's own row */ (this.#one(`SELECT escalation_id FROM escalations WHERE determination_id=? AND state IN (${STANDING.map(() => "?").join(",")})
                            ORDER BY escalation_id LIMIT 1`, determination, ...STANDING));
    /* DEC-49 REGION is-one-escalation */
    if (held)
      return refusal("ALREADY_OPEN", `the escalation ${held.escalation_id} of this determination is not ended; there is `
                     + "one open, suspended or stopped escalation per determination (a stopped one is reopened, never "
                     + "replaced), and no decline to escalate is recorded while it stands. Nothing was written.",
                     { escalation: held.escalation_id });
    /* END DEC-49 REGION is-one-escalation */
    return { ok: true, d, pursued, project, determination: asked, reason: str(reason) };
  }

  /** R1: open an escalation of a live noncompliant determination, at stage 1, with the author's reason.
   *  @param {OpenArgs} [args] @returns {OpenAnswer | PursuableRefusal | AppendRefusal} */
  escalationOpen(args = {}) {
    const { author, viewer } = args;
    /* DEC-49 REGION is-open-member */
    if (typeof author !== "string" || isMachine(author))
      return refusal("MACHINE_CANNOT_OPEN", "an escalation is opened by a named member; a machine prepares and never acts. Nothing was written.");
    /* END DEC-49 REGION is-open-member */
    const g = this.#pursuable(args, "escalationOpen");
    if (!g.ok) return g;
    const { d, pursued, project, reason, determination } = g;
    const at = this.now();
    const actId = actIdOf(d);
    const r = this.record.transact(/** @returns {{ ok: true, id: string } | PromotionRefusal | StepRefusal} */ () => {
      const minted = this.record.allocId("ESC", at.slice(0, 4));
      /* record-core answers `{id}`; its refusal is an opaque prefix's alone, which `ESC` is not (R21). */
      if ("ok" in minted) throw new Error(minted.detail);
      const id = escalationId(minted.id);
      const entry = { kind: "open", to: 1, determination, project, standards: pursued, reason, author, at };
      const text = escalationDoc({ id, project, determination, act: actId, standards: pursued, author, at, entry });
      /** @type {FrontMap} */
      const fm = parseFm(text) || {};
      const p = this.promotion.promote({ bundleId: id, base: null, snapKey: this.#snap(), author,
        files: [{ path: "bundle.md", text }],
        meta: { object_type: ESCALATION, title: fm.title, current_state: fm.current_state, created: fm.created,
                last_updated: fm.last_updated }, [ACT]: true });
      return p.ok ? { ok: true, id } : p;
    });
    if (!r.ok) return r;
    const read = this.escalationRead({ id: r.id, viewer });
    return { ok: true, id: r.id, stage: 1, stage_name: STAGES[1], standards: pursued, determination, project, reason,
             opened_by: author, at, proposed: read.ok ? read.proposed : undefined };
  }

  /** R9, R12: attach a breach action to the current stage (2, 5 or 7).
   *  @param {AttachArgs} [args] @returns {AttachAnswer | EscalationRefusal | NoSuchAction | AppendRefusal} */
  escalationAttach(args = {}) {
    const { id, action, purpose, standards, reason, author, viewer } = args;
    /* DEC-49 REGION is-attach-member */
    if (typeof author !== "string" || isMachine(author))
      return refusal("MACHINE_CANNOT_ATTACH", "an action is attached to an escalation by a named member. Nothing was written.");
    /* END DEC-49 REGION is-attach-member */
    const judged = refuseJudgment(args);
    if (judged) return judged;
    /* R9, R24 (DEC-88): the attacher's reason for attaching this action, asked before the escalation is read. */
    const bad = refuseReason(reason);
    if (bad) return bad;
    const e = this.#row(id, viewer);
    if (!e) return refuseNoSuchEscalation();
    if (e.state === "ended") return refuseEnded();
    const asked = typeof action === "string" && action ? action : null;
    const a = asked ? this.actions.actionRead({ id: asked, viewer }) : null;
    /* actions R43 (N217, K275): the one answer to an action absent, unseen or not an action, minted there (with none
       asked, none is read). */
    if (asked === null || !a || a.ok === false) return noSuchAction(action);
    const override = overrideOf(this.#text(asked));
    const legs = Array.isArray(a.legs) ? a.legs : [];
    const restsHere = legs.some((l) => isObj(l) && l.kind === "rests_on" && l.target === e.determination);
    /* R23 (T45; actions R8 (d); K600 (a) revised): refused only while the action has no rests_on leg naming this
       escalation's determination; once a member's revision adds one, it attaches, the override shown with it. */
    /* DEC-49 REGION is-premise-established */
    if (override && !restsHere)
      return refusal("ACTION_PREMISE_OVERRIDDEN", "that action states a premise_override: it was recorded without a "
                     + "determined breach to rest on, and an escalation pursues a determined breach only. Nothing was written.",
                     { action: asked, premise_override: override });
    /* END DEC-49 REGION is-premise-established */
    /* DEC-49 REGION is-breach-action */
    if (a.breach !== true || !restsHere)
      return refusal("NOT_A_BREACH_ACTION", "an escalation's act is an action whose document states breach: true and "
                     + "that rests on this escalation's determination. Nothing was written.", { determination: e.determination });
    /* END DEC-49 REGION is-breach-action */
    /* DEC-49 REGION is-attaching-stage */
    if (!ATTACHING_STAGES.includes(e.stage))
      return refusal("STAGE_TAKES_NO_ACTION", `stage ${e.stage} (${STAGES[e.stage]}) takes no attached action; stages `
                     + "2, 5 and 7 do. Nothing was written.", { stage: e.stage });
    /* END DEC-49 REGION is-attaching-stage */
    const held = /** @type {{ escalation_id: string, stage: number } | null} this module's own row */ (this.#one(`SELECT escalation_id, stage FROM escalation_attachments WHERE action_id=?`, action));
    /* R34 (T46; N931; R26): refused whatever the viewer may see, and answered within their sight: the escalation and
       stage already attached are named only where the viewer may see that escalation; otherwise nothing of it (no id,
       stage or count), one answer. */
    const there = held ? this.#row(held.escalation_id, viewer) : null;
    /** @type {EscalationRefusalExtra} */
    let named = {};
    if (there && held) named = { escalation: there.id, stage: held.stage };
    /* DEC-49 REGION is-attached-once */
    if (held)
      return refusal("ALREADY_ATTACHED", "that action is already attached to an escalation, at one stage. Nothing was written.",
                     named);
    /* END DEC-49 REGION is-attached-once */
    /** @type {AttachEntry} */
    const entry = { kind: "attach", action: asked, stage: e.stage, reason: str(reason), author, at: this.now() };
    if (override) entry.premise_override = overrideShown(a.premise_override, override);
    if (e.stage === 7) {
      const knownPurpose = ACCOUNTABILITY_PURPOSES.find((x) => x === purpose);
      /* DEC-49 REGION is-accountability-purpose */
      if (knownPurpose === undefined)
        return refusal("NOT_ACCOUNTABILITY", "a stage-7 act states one accountability purpose: "
                       + `${ACCOUNTABILITY_PURPOSES.join(", ")}. Policy advocacy and candidate support have none. Nothing was written.`,
                       { purposes: ACCOUNTABILITY_PURPOSES });
      /* END DEC-49 REGION is-accountability-purpose */
      const named = isList(standards) ? standards.flatMap((s) => (typeof s === "string" && s ? [s] : [])) : [];
      const foreign = named.filter((s) => !e.standards.includes(s));
      /** @type {EscalationRefusalExtra} */
      let breach = { pursued: e.standards };
      if (foreign.length) breach = { pursued: e.standards, not_pursued: foreign };
      /* DEC-49 REGION is-pursued-standard */
      if (!named.length || foreign.length)
        return refusal("NOT_THE_BREACH", "a stage-7 act names at least one of the escalation's noncompliant standards as "
                       + "the requirement it seeks enforced, and no other. Nothing was written.",
                       breach);
      /* END DEC-49 REGION is-pursued-standard */
      const c = this.#counterparty(e, a, knownPurpose, entry.at.slice(0, 10), viewer);
      /** @type {EscalationRefusalExtra} */
      let doubted = {};
      if (c.state === "refused" && c.undetermined) doubted = { undetermined: c.undetermined };
      /* DEC-49 REGION is-elected-office */
      if (c.state === "refused" && c.code === "COUNTERPARTY_NOT_ELECTED")
        return refusal("COUNTERPARTY_NOT_ELECTED", "an official request asks an elected office to act on the breach, and "
                       + "the active profiles mark this action's office not elected. Nothing was written.");
      /* END DEC-49 REGION is-elected-office */
      /* DEC-49 REGION is-oversight-office */
      if (c.state === "refused" && c.code === "COUNTERPARTY_NOT_OVERSIGHT")
        return refusal("COUNTERPARTY_NOT_OVERSIGHT", "an oversight or audit request is addressed to an office that "
                       + "oversees the actor's office: no line held on this day shows this action's office overseeing or "
                       + "appointing it, or an organisation it is part of, and the active profiles mark the office not an "
                       + "oversight or audit body. Nothing was written.",
                       doubted);
      /* END DEC-49 REGION is-oversight-office */
      Object.assign(entry, { purpose: knownPurpose, standards: [...new Set(named)] });
    }
    const w = this.#append(e, entry, { blurb: "Action attached" });
    if (!w.ok) return w;
    return { ok: true, id: e.id, action: asked, stage: e.stage, ...(e.stage === 7 ? { purpose: entry.purpose, standards: entry.standards } : {}),
             reason: entry.reason, author, at: entry.at, ...(entry.premise_override ? { premise_override: entry.premise_override } : {}) };
  }

  /* R12, R34: what R9 judges of a stage-7 action's addressee for one accountability purpose, on `day`: `{state:
     "admitted"}` (with the line held, or the profile's flag, that admits it), `{state: "refused", code}`, `{state:
     "undetermined"}` (R9 then lands it, and the read states it), or `{state: "none_asked"}` for testimony and
     enforcing legislation. One judgment, read by the attachment (R9) and by `attachConditions` (R34), so they agree. */
  /** @param {EscalationHeld} e @param {ActionSeen} a the action as `actionRead` answers it @param {string} purpose
   *  @param {string | null} day @param {unknown} viewer @returns {CounterpartyJudged} */
  #counterparty(e, a, purpose, day, viewer) {
    const office = this.#office(a.counterparty, this.#view());
    if (purpose === "official_request") {
      if (office.elected === false) return { state: "refused", code: "COUNTERPARTY_NOT_ELECTED" };
      if (office.elected === true) return { state: "admitted", profile: { elected: true } };
      return { state: "undetermined", says: word("escalation.says.active_profiles_say_whether") };
    }
    if (purpose === "oversight_request" || purpose === "audit_request") {
      /* R12 (K1442): a line held on the day by which the office oversees the actor's office governs; only with none
         does the profile's flag refuse. A line undetermined on that day is named, never read as held. */
      const l = this.#oversightLines(isObj(a.counterparty) ? str(a.counterparty.entity_id) || null : null,
                                     this.#actorOf(e, viewer), day, viewer);
      if (l.state === "held") return { state: "admitted", lines: l.lines };
      /** @type {{ undetermined?: OversightDoubt[] }} */
      let doubt = {};
      if (l.state === "none" && l.undetermined.length) doubt = { undetermined: l.undetermined };
      /** @type {{ lines_unread?: string }} */
      let unread = {};
      if (l.state === "unread") unread = { lines_unread: l.why };
      if (office.oversight === false) return { state: "refused", code: "COUNTERPARTY_NOT_OVERSIGHT", ...doubt };
      if (office.oversight === true) return { state: "admitted", profile: { oversight: true }, ...doubt };
      return { state: "undetermined", says: word("escalation.says.line_held_day"), ...doubt, ...unread };
    }
    return { state: "none_asked", says: word("escalation.says.purpose_asks_condition") };
  }

  /** R34 (T46; N931; affordances R51): for an action and an escalation at stage 7, R12's counterparty conditions for the
   *  action's addressee per accountability purpose, as R9 would judge them on the day read (`nowMs`, else the instance
   *  clock). It writes nothing and chooses nothing; it refuses as R9 does for an absent or invisible escalation or
   *  action. At another stage R9 asks no counterparty condition, and it answers `purposes: null`.
   *  @param {AttachConditionsArgs} [args] @returns {AttachConditionsAnswer | EscalationRefusal | NoSuchAction} */
  attachConditions({ id, action, nowMs, viewer } = {}) {
    const e = this.#row(id, viewer);
    if (!e) return refuseNoSuchEscalation();
    const asked = typeof action === "string" && action ? action : null;
    const a = asked ? this.actions.actionRead({ id: asked, viewer }) : null;
    if (asked === null || !a || a.ok === false) return noSuchAction(action);
    const at = typeof nowMs === "number" && Number.isFinite(nowMs) ? nowMs : instantMs(this.now());
    const day = dayOf(at);
    if (e.stage !== 7)
      return { ok: true, id: e.id, action: asked, stage: e.stage, on: day, purposes: null,
               says: word("escalation.says.counterparty_conditions_judged") };
    /** @type {{ [purpose: string]: CounterpartyCondition }} each purpose's condition, in the purposes' order */
    const purposes = {};
    for (const p of ACCOUNTABILITY_PURPOSES) {
      const c = this.#counterparty(e, a, p, day, viewer);
      purposes[p] = c.state === "refused" ? { state: "refused", code: c.code, check: ESCALATION_CHECKS[c.code].check,
                                              translation: ESCALATION_CHECKS[c.code].translation,
                                              ...(c.undetermined ? { undetermined: c.undetermined } : {}) } : c;
    }
    return { ok: true, id: e.id, action: asked, stage: 7, on: day, counterparty: isObj(a.counterparty) ? a.counterparty : null,
             purposes, says: word("escalation.says.attachment_judge_action") };
  }

  /** R10: a member's reading of a response, at stage 4.
   *  @param {EvaluateArgs} [args] @returns {EvaluateAnswer | EscalationRefusal | AppendRefusal} */
  escalationEvaluate(args = {}) {
    const { id, response, reading, reason, author, viewer } = args;
    /* DEC-49 REGION is-evaluate-member */
    if (typeof author !== "string" || isMachine(author))
      return refusal("MACHINE_CANNOT_EVALUATE", "a response is evaluated by a named member. Nothing was written.");
    /* END DEC-49 REGION is-evaluate-member */
    const judged = refuseJudgment(args);
    if (judged) return judged;
    const e = this.#row(id, viewer);
    if (!e) return refuseNoSuchEscalation();
    /* DEC-49 REGION is-evaluation-stage */
    if (e.stage !== 4)
      return refusal("NOT_IN_EVALUATION", `the escalation stands at stage ${e.stage} (${STAGES[e.stage]}); a response is `
                     + "evaluated at stage 4. Nothing was written.", { stage: e.stage });
    /* END DEC-49 REGION is-evaluation-stage */
    if (e.state === "ended") return refuseEnded();
    const known = READINGS.find((x) => x === reading);
    /* DEC-49 REGION is-reading-known */
    if (known === undefined)
      return refusal("READING_UNKNOWN", `a reading is one of ${READINGS.join(", ")}. Nothing was written.`, { readings: READINGS });
    /* END DEC-49 REGION is-reading-known */
    /** @type {ResponseNamed | null} */
    let named = null;
    if (response !== undefined && response !== null) {
      if (!(isObj(response) && typeof response.action === "string" && typeof response.ord === "number"
        && Number.isInteger(response.ord)
        && this.#attachments(e.id).some((a) => a.action === response.action)
        && (this.#ledger(response.action, viewer) || []).some((x) => x.ord === response.ord && x.direction === "received")))
        return refuseNoSuchResponse("the response named is not a received entry of an action attached to this escalation.");
      named = { action: response.action, ord: response.ord };
    } else if (known !== "none")
      return refuseNoSuchResponse(`a ${known} reading names the received entry it reads.`);
    /* DEC-49 REGION is-none-unnamed */
    if (named && known === "none")
      return refusal("RESPONSE_FOR_NONE", "a none reading says nothing came back by the clock, so it names no response. Nothing was written.");
    /* END DEC-49 REGION is-none-unnamed */
    const bad = refuseReason(reason);
    if (bad) return bad;
    const entry = { kind: "evaluate", reading: known, response: named, reason: str(reason), author, at: this.now() };
    const w = this.#append(e, entry, { blurb: word("escalation.blurb.response_evaluated") });
    if (!w.ok) return w;
    return { ok: true, id: e.id, reading: known, response: named, reason: entry.reason, author, at: entry.at,
             ...(known === "complied" ? { says: word("escalation.says.complied_reading_proposes") } : {}),
             ...(known === "partial" ? { says: word("escalation.says.partial_compliance_recorded") } : {}) };
  }

  /** @param {"advance" | "decline"} kind @param {EdgeArgs} edge @param {EdgeArgs} args
   *  @returns {{ ok: true, e: EscalationHeld, target: number, author: string } | EscalationRefusal} */
  #edgeArgs(kind, { id, to, reason, author, viewer }, args) {
    /* DEC-49 REGION is-edge-member */
    if (typeof author !== "string" || isMachine(author))
      return refusal(kind === "advance" ? "MACHINE_CANNOT_ADVANCE" : "MACHINE_CANNOT_DECLINE",
        `an escalation's stage is ${kind === "advance" ? "advanced" : "declined"} by a named member; a proposal is the `
        + "protocol's derivation, never an act. Nothing was written.");
    /* END DEC-49 REGION is-edge-member */
    const judged = refuseJudgment(args);
    if (judged) return judged;
    const e = this.#row(id, viewer);
    if (!e) return refuseNoSuchEscalation();
    if (e.state !== "open") return refuseNotOpen(e.state, "its stage moves only while it is open");
    const bad = refuseReason(reason);
    if (bad) return bad;
    const target = typeof to === "string" && /^\d$/.test(to) ? Number(to)
      : typeof to === "string" ? Number(Object.keys(STAGES).find((k) => STAGES[k] === to)) : to;
    const legal = STAGE_TABLE[e.stage] || [];
    const stage = legal.find((s) => s === target);
    /* DEC-49 REGION is-edge-legal */
    if (stage === undefined)
      return refusal("ILLEGAL_STAGE", `stage ${e.stage} (${STAGES[e.stage]}) moves to ${legal.join(" or ")} only. Nothing was written.`,
                     { from: e.stage, legal });
    /* END DEC-49 REGION is-edge-legal */
    return { ok: true, e, target: stage, author };
  }

  /** R13: advance along a proposed edge.
   *  @param {EdgeArgs} [args] @returns {AdvanceAnswer | EscalationRefusal | AppendRefusal} */
  escalationAdvance(args = {}) {
    const a = this.#edgeArgs("advance", args, args);
    if (!a.ok) return a;
    const { e, target, author } = a;
    const nowMs = instantMs(this.now());
    const { triggers } = this.#triggers(e, nowMs, args.viewer);
    const t = triggers.find((x) => x.to === target);
    /* DEC-49 REGION is-trigger-met */
    if (!t || !t.met)
      return refusal("TRIGGER_NOT_MET", `the trigger for stage ${target} (${STAGES[target]}) is not met: ${t ? t.missing : "no trigger"}. Nothing was written.`,
                     { from: e.stage, to: target, missing: t ? t.missing : null });
    /* END DEC-49 REGION is-trigger-met */
    const entry = { kind: "advance", from: e.stage, to: target, reason: str(args.reason), author,
                    at: this.now(), trigger: { ids: t.ids, instant: t.instant } };
    const w = this.#append(e, entry, { stage: target, blurb: word("escalation.blurb.advanced_stage", { target: String(target) }) });
    if (!w.ok) return w;
    return { ok: true, id: e.id, from: e.stage, to: target, stage_name: STAGES[target], reason: entry.reason,
             author: entry.author, at: entry.at, trigger: entry.trigger };
  }

  /** R13: record that a member chose not to advance along a proposed edge now.
   *  @param {EdgeArgs} [args] @returns {DeclineAnswer | EscalationRefusal | AppendRefusal} */
  escalationDecline(args = {}) {
    const a = this.#edgeArgs("decline", args, args);
    if (!a.ok) return a;
    const { e, target, author } = a;
    const { triggers } = this.#triggers(e, instantMs(this.now()), args.viewer);
    const t = triggers.find((x) => x.to === target);
    /* DEC-49 REGION is-edge-proposed */
    if (!t || !t.met)
      return refusal("EDGE_NOT_PROPOSED", `stage ${target} (${STAGES[target]}) is not proposed: ${t ? t.missing : "no trigger"}. Nothing was written.`,
                     { from: e.stage, to: target });
    /* END DEC-49 REGION is-edge-proposed */
    const entry = { kind: "decline", from: e.stage, to: target, reason: str(args.reason), author, at: this.now() };
    const w = this.#append(e, entry, { blurb: `Declined stage ${target}` });
    if (!w.ok) return w;
    return { ok: true, id: e.id, from: e.stage, to: target, reason: entry.reason, author: entry.author, at: entry.at,
             says: word("escalation.says.proposal_stays_read") };
  }

  /** R14: end an escalation, only when compliance is restored and the consequences are addressed.
   *  @param {EndArgs} [args] @returns {EndAnswer | EscalationRefusal | AppendRefusal} */
  escalationEnd(args = {}) {
    const { id, author, viewer } = args;
    /* DEC-49 REGION is-end-member */
    if (typeof author !== "string" || isMachine(author))
      return refusal("MACHINE_CANNOT_END", "an escalation is ended by a named member. Nothing was written.");
    /* END DEC-49 REGION is-end-member */
    const judged = refuseJudgment(args);
    if (judged) return judged;
    const e = this.#row(id, viewer);
    if (!e) return refuseNoSuchEscalation();
    /* DEC-49 REGION is-end-once */
    if (e.state === "ended")
      return refusal("ALREADY_ENDED", "this escalation has ended; an ended escalation is never reopened. Nothing was written.");
    /* END DEC-49 REGION is-end-once */
    /* R31: a stopped escalation is never ended; it is reopened first, and ends only by R14's two conditions. */
    if (e.state === STOPPED) return refuseNotOpen(e.state, "a stopped escalation is never ended; it is reopened first");
    const c = this.#compliance(e, viewer);
    /* DEC-49 REGION is-compliance-restored */
    if (c.state !== "met")
      return refusal("COMPLIANCE_NOT_RESTORED", `compliance is not restored: ${c.why}. Nothing was written.`,
                     { ids: c.ids, standards: c.standards ?? [] });
    /* END DEC-49 REGION is-compliance-restored */
    const q = this.#consequencesState(e, viewer);
    /* DEC-49 REGION is-consequences-addressed */
    if (q.state === "not_met")
      return refusal("CONSEQUENCES_NOT_ADDRESSED", `the consequences are not addressed: ${q.why}. Nothing was written.`, { ids: q.ids });
    /* END DEC-49 REGION is-consequences-addressed */
    /* DEC-49 REGION is-consequences-determined */
    if (q.state !== "met")
      return refusal("CONSEQUENCES_UNDETERMINED", localize("escalation.index.whether_the_consequences_are_addressed", "whether the consequences are addressed is undetermined: {why}. A team that judges the breach had no consequence records an assessed part saying so and addresses it. Nothing was written.", { why: String(q.why) }),
                     { ids: q.ids });
    /* END DEC-49 REGION is-consequences-determined */
    const entry = { kind: "end", from: e.stage, author, at: this.now(), compliance: c.ids, consequences: q.ids };
    const w = this.#append(e, entry, { state: "ended", blurb: "Escalation ended" });
    if (!w.ok) return w;
    return { ok: true, id: e.id, state: "ended", ended_by: author, at: entry.at, compliance: c.ids, consequences: q.ids };
  }

  /** R15: suspend an open escalation, with a reason.
   *  @param {StateArgs} [args] @returns {SuspendAnswer | EscalationRefusal | AppendRefusal} */
  escalationSuspend(args = {}) {
    const { id, reason, author, viewer } = args;
    /* DEC-49 REGION is-suspend-member */
    if (typeof author !== "string" || isMachine(author))
      return refusal("MACHINE_CANNOT_SUSPEND", "an escalation is suspended by a named member. Nothing was written.");
    /* END DEC-49 REGION is-suspend-member */
    const judged = refuseJudgment(args);
    if (judged) return judged;
    const e = this.#row(id, viewer);
    if (!e) return refuseNoSuchEscalation();
    if (e.state === "ended") return refuseEnded();
    /* DEC-49 REGION is-suspend-once */
    if (e.state === "suspended")
      return refusal("ALREADY_SUSPENDED", `this escalation has been suspended since ${e.stateSince}; it is resumed before it is `
                     + "suspended again. Nothing was written.", { since: e.stateSince });
    /* END DEC-49 REGION is-suspend-once */
    if (e.state === STOPPED) return refuseNotOpen(e.state, "a stopped escalation is reopened, not suspended");
    const bad = refuseReason(reason);
    if (bad) return bad;
    const entry = { kind: "suspend", from: e.stage, reason: str(reason), author, at: this.now() };
    const w = this.#append(e, entry, { state: "suspended", blurb: word("escalation.blurb.escalation_suspended") });
    if (!w.ok) return w;
    return { ok: true, id: e.id, state: "suspended", stage: e.stage, reason: entry.reason, author, at: entry.at,
             says: word("escalation.says.suspended_ended_proposals") };
  }

  /** R15: resume a suspended escalation at the same stage.
   *  @param {StateArgs} [args] @returns {ResumeAnswer | EscalationRefusal | AppendRefusal} */
  escalationResume(args = {}) {
    const { id, reason, author, viewer } = args;
    /* DEC-49 REGION is-resume-member */
    if (typeof author !== "string" || isMachine(author))
      return refusal("MACHINE_CANNOT_RESUME", "an escalation is resumed by a named member. Nothing was written.");
    /* END DEC-49 REGION is-resume-member */
    const judged = refuseJudgment(args);
    if (judged) return judged;
    const e = this.#row(id, viewer);
    if (!e) return refuseNoSuchEscalation();
    if (e.state === "ended") return refuseEnded();
    /* DEC-49 REGION is-resume-suspended */
    if (e.state !== "suspended")
      return refusal("NOT_SUSPENDED", "this escalation is open, not suspended, so there is nothing to resume. Nothing was written.",
                     { state: e.state });
    /* END DEC-49 REGION is-resume-suspended */
    const entry = { kind: "resume", from: e.stage, reason: str(reason) || null, author, at: this.now() };
    const w = this.#append(e, entry, { state: "open", blurb: word("escalation.blurb.escalation_resumed") });
    if (!w.ok) return w;
    return { ok: true, id: e.id, state: "open", stage: e.stage, author, at: entry.at };
  }

  /** R31: the group stops pursuing an escalation, open or suspended, with a member's reason: its state becomes
   *  `stopped_pursuing` at the stage it stands at. It is never ended and never a success; it proposes nothing until a
   *  member reopens it (R2, R16).
   *  @param {StateArgs} [args] @returns {StopAnswer | EscalationRefusal | AppendRefusal} */
  escalationStopPursuing(args = {}) {
    const { reason } = args;
    const s = this.#stopArgs(args, "escalationStopPursuing");
    if (!s.ok) return s;
    const { e, author } = s;
    if (e.state !== "open" && e.state !== "suspended")
      return refuseNotOpen(e.state, "only an open or suspended escalation is stopped; an ended one never moves, and a stopped one is not stopped twice");
    const bad = refuseReason(reason);
    if (bad) return bad;
    const entry = { kind: STOPPED, from: e.stage, reason: str(reason), author, at: this.now() };
    const w = this.#append(e, entry, { state: STOPPED, blurb: "Stopped pursuing" });
    if (!w.ok) return w;
    return { ok: true, id: e.id, state: STOPPED, stage: e.stage, reason: entry.reason, author, at: entry.at,
             says: word("escalation.says.stopped_pursuing_ended") };
  }

  /** R31: a stopped escalation returned to `open` at the stage where it stopped, with a member's reason.
   *  @param {StateArgs} [args] @returns {ReopenAnswer | EscalationRefusal | AppendRefusal} */
  escalationReopen(args = {}) {
    const { reason } = args;
    const s = this.#stopArgs(args, "escalationReopen");
    if (!s.ok) return s;
    const { e, author } = s;
    /* DEC-49 REGION is-reopen-stopped */
    if (e.state !== STOPPED)
      return refusal("NOT_STOPPED", `this escalation is ${e.state}, not stopped, so there is nothing to reopen. Nothing was written.`,
                     { state: e.state });
    /* END DEC-49 REGION is-reopen-stopped */
    const bad = refuseReason(reason);
    if (bad) return bad;
    const entry = { kind: "reopened", from: e.stage, reason: str(reason), author, at: this.now() };
    const w = this.#append(e, entry, { state: "open", blurb: "Reopened" });
    if (!w.ok) return w;
    return { ok: true, id: e.id, state: "open", stage: e.stage, reason: entry.reason, author, at: entry.at };
  }

  /* R31: what stopping and reopening both ask first: a member (MACHINE_CANNOT_STOP for both), no judgment (R19), an
     escalation the viewer may see. */
  /** @param {StateArgs} args @param {string} act
   *  @returns {{ ok: true, e: EscalationHeld, author: string } | EscalationRefusal} */
  #stopArgs(args, act) {
    const { id, author, viewer } = args;
    /* DEC-49 REGION is-stop-member */
    if (typeof author !== "string" || isMachine(author))
      return refusal("MACHINE_CANNOT_STOP", `${act === "escalationReopen" ? "reopening" : "stopping"} the pursuit of an `
                     + "escalation is a named member's decision, with a reason; a machine prepares and never acts. Nothing was written.");
    /* END DEC-49 REGION is-stop-member */
    const judged = refuseJudgment(args);
    if (judged) return judged;
    const e = this.#row(id, viewer);
    if (!e) return refuseNoSuchEscalation();
    return { ok: true, e, author };
  }

  /** R16: every open escalation with a proposed edge not advanced or declined since its trigger was met, oldest first.
   *  @param {DueArgs} [args] @returns {DueAnswer | EscalationRefusal} */
  escalationsDue({ nowMs, limit, viewer } = {}) {
    const at = typeof nowMs === "number" && Number.isFinite(nowMs) ? nowMs : instantMs(this.now());
    const cap = typeof limit === "number" && Number.isInteger(limit) && limit > 0 ? Math.min(limit, DUE_MAX) : DUE_MAX;
    /** @type {DueItem[]} */
    const items = [];
    for (const r of this.#rows(`SELECT escalation_id FROM escalations WHERE state='open' ORDER BY escalation_id`)) {
      const e = this.#row(r.escalation_id, viewer);
      if (!e) continue;
      const { triggers } = this.#triggers(e, at, viewer);
      for (const p of this.#proposed(e, triggers, at))
        if (!p.declined_since_met)
          items.push({ id: e.id, project: e.project, opened_by: e.openedBy, from: p.from, to: p.to, stage: p.stage, instant: p.instant,
                       age_ms: p.age_ms, ids: p.ids, by: "protocol" });
    }
    items.sort((a, b) => instantOrder(a.instant, b.instant) || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.to - b.to));
    return { ok: true, as_of: iso(at), items: items.slice(0, cap), truncated: items.length > cap, limit: cap };
  }

  /** R22: every escalation of a determination the viewer may see, oldest first, each with its id, state and stage.
   *  Writes nothing.
   *  @param {DeterminationArgs} [args] @returns {EscalationsForAnswer | NoSuchDetermination | EscalationRefusal} */
  escalationsFor({ determination, viewer } = {}) {
    const asked = this.#seenDetermination(determination, viewer);
    if (!asked.ok) return asked;
    return { ok: true, determination: asked.id, items: this.#escalationsOf(asked.id, viewer) };
  }

  /* R22, R28: the determination named, when this viewer may read it, `{ok: true, id}`; else conformance R19's one
     answer for absent and unseen, the id as asked. */
  /** @param {unknown} determination @param {unknown} viewer @returns {{ ok: true, id: string } | NoSuchDetermination} */
  #seenDetermination(determination, viewer) {
    const asked = typeof determination === "string" && determination ? determination : null;
    const d = asked ? this.conformance.determinationRead({ id: asked, viewer }) : null;
    return asked === null || !d || d.ok === false ? noSuchDetermination(asked) : { ok: true, id: asked };
  }

  /* R22, R28: the determination's escalations this viewer may see, oldest first, each with its opening reason. */
  /** @param {string} determination @param {unknown} viewer @returns {EscalationListed[]} */
  #escalationsOf(determination, viewer) {
    /** @type {EscalationListed[]} */
    const items = [];
    for (const r of this.#rows(`SELECT escalation_id FROM escalations WHERE determination_id=?
                                ORDER BY opened_at, escalation_id`, determination)) {
      const e = this.#row(r.escalation_id, viewer);
      if (e) items.push({ id: e.id, state: e.state, stage: e.stage, stage_name: STAGES[e.stage], opened_by: e.openedBy,
                          opened_at: e.openedAt, reason: e.openedReason });
    }
    return items;
  }

  /* R27, R28: the determination's declines to escalate, oldest first, as recorded. */
  /** @param {string} determination
   *  @returns {{ id: string, seq: number, before: number, reason: string, author: string, at: string }[]} */
  #declinesToOpen(determination) {
    return /** @type {readonly DeclineToOpenRow[]} this module's own rows */ (this.#rows(`SELECT * FROM escalation_declines_to_open WHERE determination_id=? ORDER BY seq`, determination))
      .map((x) => ({ id: declineId(determination, x.seq), seq: x.seq, before: x.escalations_before, reason: x.reason,
                     author: x.author, at: x.at }));
  }

  /** R27 (DEC-89 (2)): a member records, in their own words, why the group is not pursuing a live noncompliant
   *  determination now. Refused as R1 refuses an opening, in R1's order, the machine's refusal its own; so none is
   *  recorded while an escalation of the determination is open or suspended. Appended, never edited: a later decline,
   *  or a later opening, supersedes it, and every decline stays readable (R28).
   *  @param {OpenArgs} [args] @returns {DeclineToEscalateAnswer | PursuableRefusal} */
  declineToEscalate(args = {}) {
    const { author } = args;
    /* DEC-49 REGION is-decline-member */
    if (typeof author !== "string" || isMachine(author))
      return refusal("MACHINE_CANNOT_DECLINE_TO_ESCALATE", "a decline to escalate is recorded by a named member, in their "
                     + "own words; a machine prepares and never acts. Nothing was written.");
    /* END DEC-49 REGION is-decline-member */
    const g = this.#pursuable(args, "declineToEscalate");
    if (!g.ok) return g;
    const { determination } = g;
    const at = this.now();
    const seq = this.record.transact(() => {
      const n = /** @type {{ n: number }} this module's own row: an aggregate answers one */ (this.#one(`SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM escalation_declines_to_open WHERE determination_id=?`,
                          determination)).n;
      const before = /** @type {{ n: number }} this module's own row: an aggregate answers one */ (this.#one(`SELECT COUNT(*) AS n FROM escalations WHERE determination_id=?`, determination)).n;
      this.#rows(`INSERT INTO escalation_declines_to_open (determination_id, seq, project_id, escalations_before, reason,
                  author, at) VALUES (?,?,?,?,?,?,?)`, determination, n, String(g.project ?? ""), before, g.reason, author, at);
      return n;
    });
    return { ok: true, id: declineId(determination, seq), determination, reason: g.reason, author, at,
             says: word("escalation.says.recorded_group_decline") };
  }

  /** R28 (DEC-89): whether the determination was escalated, declined or neither, by the latest of its openings and
   *  declines to escalate, with every escalation (as R22) and every decline, each naming what superseded it, oldest
   *  first. Writes nothing.
   *  @param {DeterminationArgs} [args] @returns {StatusAnswer | NoSuchDetermination | EscalationRefusal} */
  escalationStatus({ determination, viewer } = {}) {
    const asked = this.#seenDetermination(determination, viewer);
    if (!asked.ok) return asked;
    const escalations = this.#escalationsOf(asked.id, viewer);
    const declines = this.#declinesToOpen(asked.id);
    /* One timeline, exact: a decline recorded after `before` openings follows the `before`th escalation and precedes
       the next (openings in their order, R22's). */
    /** @type {{ kind: "escalated" | "declined", id: string }[]} */
    const timeline = [];
    let i = 0;
    for (const x of declines) {
      while (i < x.before && i < escalations.length) { const held = escalations[i++]; if (held) timeline.push({ kind: "escalated", id: held.id }); }
      timeline.push({ kind: "declined", id: x.id });
    }
    while (i < escalations.length) { const held = escalations[i++]; if (held) timeline.push({ kind: "escalated", id: held.id }); }
    const next = new Map(timeline.map((t, k) => [t.id, timeline[k + 1]?.id ?? null]));
    return { ok: true, determination: asked.id, status: timeline.at(-1)?.kind ?? "neither", escalations,
             declines: declines.map(({ seq: _, before: __, ...x }) => ({ ...x, superseded_by: next.get(x.id) })) };
  }

  /** R29 (DEC-89 with Bob's addition; K1019): the opening reason (R1) pre-assembled from the determination's record and
   *  offered to a member, writing nothing. Each sentence is one part, naming the record id it was assembled from: the
   *  determination and the noncompliant standards it pursues, each with its basis as the determination holds it
   *  (`conformance.determinationRead`); the act determined; each action resting on the determination that the viewer
   *  may see (`actions.actionsFor`, each read through `actionRead`), with its clock entries and every date passed
   *  without a response at `nowMs` (the caller's, else the instance clock; `actions` R12's rule); and the consequences
   *  recorded on it (`consequences.consequencesOf`). What could not be read is stated undetermined, never filled; the
   *  text states only what the record holds and carries no significance, severity, priority, urgency or score (R19).
   *  It is labelled machine work (`proposalLabel` for `escalation_reason`, in the state `machine_proposed`) and is
   *  never a reason until a member sends it, as offered or edited, as R1's `reason` (R17). Refusals, as R1 asks them:
   *  `NO_SUCH_DETERMINATION`, `DETERMINATION_SUPERSEDED`, `NOT_NONCOMPLIANT`.
   *  @param {DraftArgs} [args] @returns {DraftAnswer | PursuableRefusal} */
  escalationReasonDraft({ determination, nowMs, viewer } = {}) {
    const g = this.#pursuable({ determination, viewer }, "escalationReasonDraft");
    if (!g.ok) return g;
    const { d, pursued } = g;
    const at = typeof nowMs === "number" && Number.isFinite(nowMs) ? nowMs : instantMs(this.now());
    /** @type {DraftPart[]} */
    const parts = [];
    /** @param {string} id @param {string} text */
    const say = (id, text) => parts.push({ id, text });
    const D = g.determination;

    /* The determination and the standards it pursues, each with its basis. */
    say(D, word("escalation.determination_finds_act", { date: String(D), pursued: String(pursued.length === 1 ? "one standard" : `${pursued.length} standards`), pursued_2: String(pursued.join(", ")) }));
    const act = actOf(d);
    const actor = isObj(act.actor) && str(act.actor.role) && str(act.actor.body)
      ? `${str(act.actor.role)}, ${str(act.actor.body)}` : word("escalation.office_record_name");
    /* conformance R25 (T33-70): an act is an event, worded from its kind and its `when` (events R9: `{start, end,
       precision, zone}`, null when placed nowhere, `undetermined` when its cache is stale); a pre-T33 act keeps its
       description, date and period (conformance R26). */
    const ev = isObj(d.event) ? d.event : null;
    const eventWhen = act.when !== undefined && act.when !== null ? act.when : ev ? ev.when ?? null : null;
    const when = str(act.at) ? `on ${str(act.at)}`
      : isObj(act.period) && str(act.period.from) && str(act.period.to) ? `from ${str(act.period.from)} to ${str(act.period.to)}`
      : str(act.event) || ev ? eventWhenWords(eventWhen, ev && str(ev.why) ? str(ev.why) : null)
      : word("escalation.date_record_state");
    const kind = str(act.kind) || (ev ? str(ev.kind) : "");
    const what = str(act.description) ? quoted(act.description)
      : str(act.event) ? `the event ${str(act.event)}${kind ? ` (${kind})` : ""}`
      : word("escalation.description_read_undetermined");
    say(actIdOf(d) ?? D, word("escalation.act_determined", { act_id_of: String(actIdOf(d) ? ` (${actIdOf(d)})` : ""), what: String(what), actor: String(actor), when: String(when) }));
    const held = isList(d.standards) ? d.standards.flatMap((x) => (isObj(x) ? [x] : [])) : [];
    for (const standard of pursued) {
      const st = held.find((x) => x.standard === standard);
      const rows = st && isList(st.rows) ? st.rows.flatMap((x) => (isObj(x) ? [x] : [])) : [];
      if (!rows.length || !st) { say(standard, word("escalation.standard_breached_basis", { standard: String(standard) })); continue; }
      const basis = rows.map((r) => word("escalation.requires_act_reading", { requires: String(str(r.requires) ? quoted(r.requires) : word("escalation.record_state_undetermined")), did: String(str(r.did) ? quoted(r.did) : word("escalation.record_state_undetermined")), reading: String(str(r.reading) || "undetermined"), content: String(isList(r.content) && r.content.length ? `; content ${r.content.join(", ")}` : "") })).join("; and ");
      const force = st.in_force === "in_force" ? word("escalation.force_act_date")
        : word("escalation.whether_force_act", { in_force_why: String(str(st.in_force_why) ? ` (${str(st.in_force_why)})` : "") });
      say(standard, word("escalation.standard_breached", { standard: String(standard), basis: String(basis), force: String(force), disagreement: String(str(st.disagreement) ? localize("escalation.index.determination_states", " The determination states: {disagreement}.", { disagreement: str(st.disagreement) }) : "") }));
    }

    /* The actions resting on it that the viewer may see, each with its clock and every date passed without a response. */
    const listed = this.#actionsResting(D, viewer);
    if (!listed) say(D, word("escalation.actions_resting_determination"));
    else {
      /* actions R12 (T33-73): the office's local day, through actions' own rule and zone */
      const place = this.#place();
      const today = localToday(at, zoneOf(place));
      let shown = 0;
      for (const id of listed) {
        const a = this.actions.actionRead({ id, viewer, now: at });
        if (!a || a.ok === false) continue;
        shown++;
        const cp = isObj(a.counterparty) && str(a.counterparty.role) && str(a.counterparty.body)
          ? `${str(a.counterparty.role)}, ${str(a.counterparty.body)}` : word("escalation.office_record_name");
        say(id, word("escalation.action_rests_determination", { id: String(id), kind: String(str(a.kind) ? ` (${str(a.kind)})` : ""), cp: String(cp), current_state: String(str(a.current_state) ? localize("escalation.index.its_state_is", "; its state is {state}", { state: str(a.current_state) }) : "") }));
        const clock = Array.isArray(a.clock) ? a.clock.flatMap((c) => (isObj(c) && !Array.isArray(c) ? [c] : [])) : [];
        if (!clock.length) say(id, word("escalation.action_states_clock", { id: String(id) }));
        for (const c of clock) {
          const what = str(c.text) || str(c.description);
          const date = typeof c.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.date) ? c.date : null;
          say(id, word("escalation.action_clock_entry", { id: String(id), what: String(what ? quoted(what) : word("escalation.text_undetermined")), date: String(date ?? localize("escalation.index.date_undetermined", "on a date the record does not state (undetermined)")), basis: String(str(c.basis) ? quoted(c.basis) : localize("escalation.index.basis_undetermined", "the record does not state (undetermined)")), status: String(str(c.status) || "its status undetermined") }));
          /* actions R12's rule, entry by entry: past once the office's local day after it has begun (or its close of
             business, where the basis says so); undetermined, and said, where no zone is held. */
          if (c.status === "pending" && date) {
            /** @type {boolean | null} */
            let past = null;
            try { past = actionOverdue({ counterparty: a.counterparty, clock: [c] }, at, place); } catch { past = null; }
            if (past === true)
              say(id, word("escalation.date_action_passed", { date: String(date), id: String(id), today: String(today ?? word("escalation.day_reading")) }));
            else if (past === null)
              say(id, word("escalation.whether_date_action", { date: String(date), id: String(id) }));
          }
        }
      }
      if (!shown) say(D, word("escalation.action_resting_determination"));
    }

    /* The consequences recorded on it. */
    const q = this.consequences.consequencesOf({ determination: D, viewer });
    if (!q || q.ok === false) say(D, word("escalation.consequences_breach_read"));
    else {
      const recorded = Array.isArray(q.parts) ? q.parts.filter(isObj) : [];
      if (!recorded.length) say(D, word("escalation.consequence_breach_recorded"));
      for (const p of recorded) say(p.id, consequenceSentence(p));
    }

    const text = parts.map((p) => p.text).join("\n");
    return { ok: true, determination: D, as_of: iso(at), text, label: proposalLabel(DRAFTED_BY, "escalation_reason"),
             parts, length: [...text].length, reason_max: REASON_MAX,
             next: "a member sends it, as offered or edited, as the reason of an opening (op=escalationopen); the reason "
                 + "then recorded is the member's own. Nothing was written." };
  }

  /** R30 (EVENTS 2a; K1494): this module's source for `events.timeline`'s "what we did" lane. For an explicit set of
   *  entity or event ids, each act recorded on the escalations `viewer` may see whose determination's act event or
   *  actor office entity is in the set: `{at, label, ref, kind}`, `kind` the log's (an opening, a stage move, an
   *  attachment, an evaluation, a decline, a suspension or resumption, an end), `ref` the escalation, oldest first,
   *  within `from`–`to` (a day bound covers the whole day), bounded by `limit` (1–500, default 100) with `truncated`.
   *  An attachment of an action the viewer may not see is withheld (R26). With no viewer named it answers no item,
   *  never every escalation (R20). Writes nothing.
   *  @param {TimelineArgs} [args] @returns {TimelineAnswer | EscalationRefusal} */
  timelineSource({ set, from = null, to = null, limit = null, viewer = null } = {}) {
    const ids = new Set((isList(set) ? set : typeof set === "string" ? set.split(",") : []).map(str).filter(Boolean));
    const n = Number(limit);
    const cap = Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), TIMELINE_MAX) : TIMELINE_LIMIT;
    if (viewer === null || viewer === undefined || viewer === "" || !ids.size) return { items: [], truncated: false, limit: cap };
    const lo = str(from) ? instantMs(str(from)) : -Infinity;
    const hiRaw = str(to);
    const hi = !hiRaw ? Infinity : /^\d{4}-\d{2}-\d{2}$/.test(hiRaw) ? instantMs(hiRaw) + DAY_MS - 1 : instantMs(hiRaw);
    /** @type {[string, boolean][]} */
    const none = [];
    const read = new Map(none);
    /** @param {string} determination */
    const concerned = (determination) => {
      if (!read.has(determination)) {
        const d = this.conformance.determinationRead({ id: determination, viewer });
        /** @type {DeterminationAct} */
        const act = d && d.ok !== false ? actOf(d) : {};
        /** @type {DeterminationActor} */
        const actor = isObj(act.actor) ? act.actor : {};
        read.set(determination, [str(act.event), str(actor.entity_id)].some((x) => x && ids.has(x)));
      }
      return read.get(determination);
    };
    /** @type {TimelineItem[]} */
    const items = [];
    for (const r of this.#rows(`SELECT escalation_id FROM escalations ORDER BY escalation_id`)) {
      const e = this.#row(r.escalation_id, viewer);
      if (!e || !concerned(e.determination)) continue;
      const attached = this.#attachments(e.id);
      const seen = this.#sight(attached, viewer);
      /* R30 (T45; actions R87, v0.2 rule 15): an escalation every attached action of which is confidential is not
         answered at all (one with none attached is answered), and a confidential action's attachment never is */
      const secret = new Set(attached.filter((a) => isConfidential(seen.get(a.action))).map((a) => a.action));
      if (attached.length && secret.size === new Set(attached.map((a) => a.action)).size) continue;
      for (const x of this.#history(e.id)) {
        const kind = TIMELINE_KINDS.find((k) => k === x.kind);
        if (x.unreadable || kind === undefined) continue;
        if (x.kind === "attach" && (typeof x.action !== "string" || !seen.get(x.action) || secret.has(x.action))) continue;
        /* an entry with no instant of its own reads NaN, inside no bound */
        if (typeof x.at !== "string") continue;
        const t = instantMs(x.at);
        if (!(t >= lo && t <= hi)) continue;
        /* case-authoring R57, v0.2 rule 15 (K2850): an outward act is public, the group's deliberation (evaluation,
           decline, suspension) is not; a label names no person and no reason */
        items.push({ at: x.at, label: timelineLabel(e.id, x), ref: e.id, kind, public: !DELIBERATION.has(kind) });
      }
    }
    items.sort((a, b) => instantOrder(a.at, b.at) || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0));
    return { items: items.slice(0, cap), truncated: items.length > cap, limit: cap };
  }

  /* R32 (T45; S1 §C 13): the evidence-seeking acts beside the escalation: the actions the viewer may see that rest on its
     determination or on one of its findings and are not breach actions, each with its kind, first sent date and
     resolution, in id order. Never an attachment, never a trigger. `undetermined` where they could not be read. */
  /** @param {EscalationHeld} e @param {DeterminationRead | null} d the determination as read, or none where it was refused
   *  @param {unknown} viewer @returns {Context} */
  #context(e, d, viewer) {
    const targets = [e.determination, ...(d && d.ok !== false && isList(d.findings)
      ? d.findings.map((f) => (isObj(f) ? str(f.finding) : "")).filter(Boolean) : [])];
    /** @type {Set<string>} */
    const ids = new Set();
    for (const t of [...new Set(targets)]) {
      const listed = this.#actionsResting(t, viewer);
      if (!listed) return { state: "undetermined", items: [], says: word("escalation.says.actions_resting_determination") };
      listed.forEach((id) => ids.add(id));
    }
    /** @type {ContextItem[]} */
    const items = [];
    for (const id of [...ids].sort()) {
      const a = this.actions.actionRead({ id, viewer });
      if (!a || a.ok === false || a.breach === true) continue;
      const sent = ledgerOf(a).find((x) => x.direction === "sent");
      items.push({ action: id, kind: a.kind ?? null, sent_at: sent ? sent.at : null,
                   resolution: typeof a.resolution === "string" ? a.resolution : null, state: a.current_state ?? null });
    }
    return { items, says: word("escalation.says.evidence_seeking_acts") };
  }

  /* R29: the ids of the actions resting on the determination that `viewer` may see (`actions.actionsFor`, its R30),
     every page in id order; null when they could not be read. */
  /** @param {string} determination @param {unknown} viewer @returns {string[] | null} */
  #actionsResting(determination, viewer) {
    /** @type {string[]} */
    const ids = [];
    /** @type {string | null} */
    let after = null;
    for (let page = 0; page < 50; page++) {
      const r = this.actions.actionsFor({ determination, after, viewer });
      if (!r || r.ok === false || !Array.isArray(r.items)) return null;
      for (const x of r.items) if (isObj(x) && typeof x.id === "string") ids.push(x.id);
      if (!r.truncated) return ids;
      after = r.cursor ?? ids.at(-1) ?? null;
      if (!after) return ids;
    }
    return null;
  }
}

/** R30: one act on an escalation in a line a member reads; it names the escalation, the stages and the action as the
 *  record holds them, and no person (who acted is in the escalation's own read).
 *  @param {string} id @param {HistoryShown} x @returns {string} */
function timelineLabel(id, x) {
  /** @param {number | undefined} n */
  const st = (n) => `stage ${n} (${STAGES[String(n)] ?? "unknown"})`;
  switch (x.kind) {
    case "open": return word("escalation.escalation_opened", { id: String(id), value: String(st(1)) });
    case "advance": return word("escalation.escalation_advanced", { id: String(id), from: String(st(x.from)), to: String(st(x.to)) });
    case "attach": return word("escalation.action_attached_escalation", { action: String(x.action), id: String(id), stage: String(st(x.stage)), purpose: String(x.purpose ? `, its purpose ${x.purpose}` : "") });
    case "evaluate": return word("escalation.response_evaluated_escalation", { id: String(id), reading: String(x.reading) });
    case "decline": return word("escalation.escalation_move_declined", { id: String(id), from: String(st(x.from)), to: String(st(x.to)) });
    case "suspend": return word("escalation.escalation_suspended", { id: String(id), from: String(st(x.from)) });
    case "resume": return word("escalation.escalation_resumed", { id: String(id), from: String(st(x.from)) });
    case STOPPED: return word("escalation.escalation_group_stopped", { id: String(id), from: String(st(x.from)) });
    case "reopened": return word("escalation.escalation_reopened", { id: String(id), from: String(st(x.from)) });
    default: return `Escalation ${id} ended`;
  }
}

/* ===================================================================== *
 * THE CODES SEVERAL ACTS ANSWER, each minted once (DEC-49's one code, one site; K231)
 * ===================================================================== */

/** R2, R20: absent and unseen are one answer. @returns {EscalationRefusal} */
export function refuseNoSuchEscalation() {
  /* DEC-49 REGION is-escalation-seen */
  return refusal("NO_SUCH_ESCALATION", "no escalation answers to that id here; one in a project you may not see is "
    + "answered exactly as one that does not exist.");
  /* END DEC-49 REGION is-escalation-seen */
}

/** R13, R31: an act that needs the escalation open (an edge) or standing (a stop) refused for its state, naming it.
 *  @param {string} state the escalation's state @param {string} why what the act needs @returns {EscalationRefusal} */
export function refuseNotOpen(state, why) {
  /* DEC-49 REGION is-escalation-open */
  return refusal("NOT_OPEN", `this escalation is ${state}: ${why}. Nothing was written.`, { state });
  /* END DEC-49 REGION is-escalation-open */
}

/** R14: an ended escalation is never reopened, so nothing is added to it. @returns {EscalationRefusal} */
export function refuseEnded() {
  /* DEC-49 REGION is-escalation-ended */
  return refusal("ESCALATION_ENDED", localize("escalation.index.this_escalation_has_ended_nothing", "this escalation has ended; nothing is added to it and it is never reopened. Nothing was written."));
  /* END DEC-49 REGION is-escalation-ended */
}

/** R10: the evaluation names a received entry of an attached action, or none for `none`.
 *  @param {string} why the sentence that names what is wrong @returns {EscalationRefusal} */
export function refuseNoSuchResponse(why) {
  /* DEC-49 REGION is-named-response */
  return refusal("NO_SUCH_RESPONSE", `${why} An evaluation names a received entry of an action attached to this escalation, `
    + "or no response for a none reading. Nothing was written.");
  /* END DEC-49 REGION is-named-response */
}

/** R24 (R1, R9, R10, R13, R15, R27): a reason of 1 to 2,000 characters, counted trimmed; null when it is one.
 *  @param {unknown} reason the reason as given @returns {EscalationRefusal | null}
 *  @bound reason: 1 to REASON_MAX characters, trimmed */
export function refuseReason(reason) {
  const r = str(reason);
  /* DEC-49 REGION is-reason-given */
  if (!r || r.length > REASON_MAX)
    return refusal("ESCALATION_NO_REASON", `a reason of 1 to ${REASON_MAX} characters is required. Nothing was written.`);
  /* END DEC-49 REGION is-reason-given */
  return null;
}

/** R19: an input carrying a judgment of significance is refused; null when it carries none.
 *  @param {unknown} args an act's arguments as given @returns {EscalationRefusal | null} */
export function refuseJudgment(args) {
  const found = isObj(args) ? JUDGMENT_KEYS.filter((k) => k in args) : [];
  /* DEC-49 REGION is-no-judgment */
  if (found.length)
    return refusal("ESCALATION_CARRIES_NO_JUDGMENT", "an escalation records no significance, severity, priority, urgency, "
      + "rank or score: whether a breach warrants action, and how urgently, is a member's judgment, made with the "
      + "consequences in front of them. Nothing was written.", { keys: found });
  /* END DEC-49 REGION is-no-judgment */
  return null;
}

/** K248: a provider built beside this module in layer 9 that this host has not been given. The act or read that needs
 *  it refuses, naming it, and never answers as though its part were empty.
 *  @param {string} provider the module's name @returns {EscalationRefusal} */
export function refuseProviderUnavailable(provider) {
  /* DEC-49 REGION is-provider-present */
  return refusal("PROVIDER_UNAVAILABLE", `this answer reads the ${provider} module, which this instance does not have yet; `
    + "nothing is answered in its place.", { provider });
  /* END DEC-49 REGION is-provider-present */
}

class ProviderAbsent extends Error {
  /** @param {string} provider */
  constructor(provider) {
    super(localize("escalation.index.escalation_provider_was_not_given", "escalation: {provider} was not given", { provider: String(provider) }));
    /** @type {string} */
    this.provider = provider;
  }
}

/* Every service answers PROVIDER_UNAVAILABLE, rather than throwing or answering in part, when a provider it reads is
   absent (K248). */
/** K248: one service, `name`, made to answer PROVIDER_UNAVAILABLE where its `f` throws for an absent provider.
 *  @template {unknown[]} A @template R
 *  @param {EscalationService} name @param {(this: Escalation, ...args: A) => R} f @returns {void} */
function guard(name, f) {
  Object.defineProperty(Escalation.prototype, name, { configurable: true, writable: true,
    value: /** @type {(this: Escalation, ...a: A) => R | EscalationRefusal} */ (function (...a) {
      try { return f.apply(this, a); }
      catch (e) { if (e instanceof ProviderAbsent) return refuseProviderUnavailable(e.provider); throw e; }
    }) });
}
guard("escalationOpen", Escalation.prototype.escalationOpen);
guard("escalationRead", Escalation.prototype.escalationRead);
guard("escalationAttach", Escalation.prototype.escalationAttach);
guard("escalationEvaluate", Escalation.prototype.escalationEvaluate);
guard("escalationAdvance", Escalation.prototype.escalationAdvance);
guard("escalationDecline", Escalation.prototype.escalationDecline);
guard("escalationEnd", Escalation.prototype.escalationEnd);
guard("escalationSuspend", Escalation.prototype.escalationSuspend);
guard("escalationResume", Escalation.prototype.escalationResume);
guard("escalationStopPursuing", Escalation.prototype.escalationStopPursuing);
guard("escalationReopen", Escalation.prototype.escalationReopen);
guard("attachConditions", Escalation.prototype.attachConditions);
guard("escalationsDue", Escalation.prototype.escalationsDue);
guard("escalationsFor", Escalation.prototype.escalationsFor);
guard("declineToEscalate", Escalation.prototype.declineToEscalate);
guard("escalationStatus", Escalation.prototype.escalationStatus);
guard("escalationReasonDraft", Escalation.prototype.escalationReasonDraft);
guard("timelineSource", Escalation.prototype.timelineSource);

/* A value handed on as it is, its kind left unstated where the provider's stated domain cannot yet take what this module
   holds (ARCH, "A conversion leaves unstated what a provider cannot yet take"): consequences states the conformance it
   is handed as its own `ConformanceReads`, whose `determinationRead` answers a `Given`, which conformance's answer (with
   its `unknown` members) is not. */
/** @param v */
const unstated = (v) => v;

/** @type {WeakMap<EscalationHost, Escalation>} */
const instances = new WeakMap();

/** K61: the one instance per host, created on the first call with `deps`. It migrates its tables, so a purge that
 *  reads their declaration finds them (K267), declares them to purge (R20) and registers its check and projection with
 *  promotion (R17, R18, R21).
 *  @param {EscalationHost} host the Durable Object's state @param {EscalationDeps} [deps] read on the first call for that
 *  host only @returns {Escalation} the same instance for every caller on one host */
export function escalationOf(host, deps) {
  let i = instances.get(host);
  if (!i) {
    /** @type {EscalationDeps} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host, { record, membership });
    /* A provider merged into the tranche is reached through its factory on the same host unless given (K248, K250);
       one not yet merged stays an injected dep, and its absence refuses (PROVIDER_UNAVAILABLE). */
    const conformance = d.conformance || (() => conformanceOf(host, { record, membership, promotion }));
    const actions = d.actions || (() => actionsOf(host, { record, membership, promotion }));
    const filings = d.filings || (() => filingsOf(host, { record, membership, promotion }));
    const consequences = d.consequences
      || (() => consequencesModule(host, { record, membership, promotion,
                                           conformance: unstated(typeof conformance === "function" ? conformance() : conformance) }));
    const entities = d.entities || (() => entitiesOf(host, { record, membership }));
    const lines = d.lines || (() => linesOf(host, { record }));
    const made = new Escalation({ ...d, storage, record, membership, promotion, conformance, consequences, actions, filings,
                                  entities, lines });
    i = made;
    instances.set(host, made);
    made.migrate();
    /* record-core only reads the list it is handed (its `declarePurge` copies each entry): a copy holds the same entries. */
    record.declarePurge("escalation", [...ESCALATION_TABLES]);
    promotion.registerStep("escalation", { check: (c) => made.check(c), project: (c) => made.project(c) });
    /* R30: registered once, at start (events R30; membership's listener rule refuses a second registration). */
    const events = d.events || eventsOf(host, { record, membership });
    events.registerEventSource("escalation",
      (q) => made.timelineSource(/** @type {TimelineArgs | undefined} the query events hands its sources (events R30) */ (q)));
  }
  return i;
}
