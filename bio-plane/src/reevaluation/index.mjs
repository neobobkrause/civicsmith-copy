/* reevaluation — when something a finding rests on changes, which findings are affected and how (requirements:
 * `build/requirements/reevaluation.md`; Content Framework §18.1, State Rules §5.4). It changes nothing a finding rests
 * on: the obligation is DERIVED ON READ from the record's own facts about each target (R1–R6, R16, R17) and from the
 * sides a member's resolution of a contradiction named wrong (R27, `contradiction.tensionsOn`), the pushed notice tells
 * a member when a newer version of a document affects a passage they reference and the member chooses (R14, R15), and
 * later modules are told when a finding's basis changed (R8, R9): a source's rung (R28, heard from `sources`) or an
 * observation's credit level, or an off-the-record capture's attesting member's (R29, R32, told by `ratification`
 * through `levelMoved`) moving included, a case edition withdrawn or contested on its docket (R30, read through the
 * registration `docket` fills, told through `docketActed`), this group's acceptance of another group's finding
 * withdrawn (R31, read through `accepted-work`, told by `case-import` through `acceptanceWithdrawn`), and a cited case's
 * new edition or withdrawal at its publisher (R33, `accepted-work`'s publisher moves, told through `citedCaseMoved`), a
 * held event moved or a participant of it re-resolved (R34, heard from `events`) and a calculation's input changed (R35,
 * heard from `calculations`). R14's notice also arises across addresses, for the same portion of a law held at another
 * address (R36, through `standards`' instrument keys and recodifications).
 *
 * Extracted from the legacy modules (T7, layer 7; K3, K102): `store.mjs` (`#reevalRaisedBy`, now `raise`; the REC-17
 * obligation, `reevaluations`, with `#reevalLegsEarned` and `#reevalMoved`; D-256's `changedFromAudit`; D-394's
 * `versionNotice`, its question arm, calling content's passage notice) and the check catalogue (C-10.1, C-80.1, C-80.2,
 * now `./checks.mjs`). Its tables are `./schema.mjs`. The legacy code's comments moved with it, shortened where they
 * only restated the code. The grammar it reads is record-grammar's, `basis-versions`' (a version name),
 * `inquiry-grammar`'s (a ground label) and `text-chain`'s (`canonicalExtent`); no file of it imports the catalogue (T19).
 *
 * NOTHING IS STORED FOR THE OBLIGATION (R18, P-64), for two reasons that are the item's title rather than an
 * implementation preference: a stored verdict goes stale in both directions (still set after the member looked, still
 * clear after the thing beneath it moved again), and the member decides, not the plane. No verdict here is computed
 * from strength and nothing here alters one (R19): what a reader is handed is the FACT that something moved.
 *
 * REACHED as `reevaluationOf(host, deps)` (K61): one instance per host (the Durable Object's `ctx`), created on the first
 * call with `deps`, returned to every later caller. At creation it creates its tables and declares them to record-core's
 * purge (K23), registers its answer with `inquiry.onRaised` (a deferral, a division, a re-read) and
 * `promotion.onReopened` (a reopening), registers C-10.1 with promotion as a check and with record-core's audit (R22), and
 * listens to provenance's receipts (its R47), each of which makes the notice sweep pending again (R25), and to `events`'
 * and `calculations`' change notices (R34, R35).
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record, membership, promotion   layer 2: `readFile`, `head`, `livePaths`, `transact`, `declarePurge`,
 *                                   `registerAuditCheck`; `viewerPredicate`; `registerStep`, `onReopened`, the facts
 *                                   `publishedRegistry` (R2's ratified edition, R17's frozen pair) and
 *                                   `publishedCaseRegistry` (R16's case editions, N457).
 *   inquiry        `restingOn`, `restsOnLive`, `supersededBy`, `earned`, `onRaised` (its R13, R16, R17, R42).
 *   content        `noticeForRow`, `passageNotice` (its R29–R31); `passageAcross` (its R55), R36's grade.
 *   connections    `edgeSevered` (its R22), read through inquiry's `restingOn`.
 *   provenance     `versionChain` (its R17, R18), `onReceipt` (its R47, R25 here).
 *   strength       `strengthOf` (its R1–R5).
 *   basisVersions  `appendVersion` (its R28).
 *   contradiction  `tensionsOn` (its R27): which sides a member's resolution named wrong (R27 here).
 *   sources        `onDisclosure` (its R10): each rung move of a source, heard and kept (R28 here). Its `rungOf` is
 *                  never called on a read.
 *   acceptedWork   `acceptedFinding`, `acceptanceWithdrawals` (its R2): whether a viewer may see an imported finding
 *                  reference (R1) and the acceptances withdrawn (R31); `publisherMoves` (its R8): the cited cases'
 *                  new editions and withdrawals (R33). `case-import` fills it and tells `acceptanceWithdrawn` after a
 *                  withdrawal commits, `citedCaseMoved` after a docket read that recorded a move commits.
 *   events         `onEventChanged` (its R16, the telling's `at` R34's `since`) and `eventForAct` (its R21), for R34;
 *                  `readEvent` (its R26), whether a viewer sees an event a leg names (R20).
 *   calculations   `onInputChanged` (its R11), for R35.
 *   standards      `standardsWithPortion` and `standardsAt` (its R32: the standards by a portion's content id, and
 *                  at an instrument key and portion, R18) and `addressesOf` (its R24), for R36.
 *   now            the clock for the instants it writes, an ISO string (default: the wall clock, to the second).
 *   env            the instance bindings: `REEVAL_NOTICE_DELAY_MS` (R25).
 *   log            where a sweep tick's one structured line goes (default: the console); a log changes nothing.
 *
 * READ CONTRACTS it joins in its own SQL: record-core's `bundles` (`bundle_id`, `object_type`, `current_state`, `title`,
 * `last_updated`, its R37) and `files` (the D-256 audit's scan, below); inquiry's `inquiry_basis` (`bundle_id`, `ord`,
 * `target_id`, `content_id`, its R40); content's `content` (its R45); provenance's `register` and `captured_locators`
 * (its R48); basis-versions' `inquiry_basis_versions` (`bundle_id`, `name`, `claim`, its R38), R27's claim referents;
 * sources' `source_knocks` (`source_id`, `capture_sha`, its R15), R28's captures of a source; events'
 * `event_attestations` is not read (R34 names the event a leg names, never the documents attesting it). */

import { recordOf, stampInstant, instantOrder } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, listenerRefusal } from "../membership/index.mjs";
import { promotionOf, REOPENABLE_FROM } from "../promotion/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { contentOf, VERSION_NOTICE_STATES, VERSION_NOTICE_GRADES } from "../content/index.mjs";
import { inquiryOf, legCapped } from "../inquiry/index.mjs";
import { basisVersionsOf } from "../basis-versions/index.mjs";
import { strengthOf, GRADE_RANK } from "../strength/index.mjs";
import { contradictionOf, TENSIONS_REFERENTS_MAX } from "../contradiction/index.mjs";
import { sourcesOf } from "../sources/index.mjs";
import { acceptedWorkOf } from "../accepted-work/index.mjs";
import { eventsOf } from "../events/index.mjs";
import { calculationsOf } from "../calculations/index.mjs";
import { standardsOf } from "../standards/index.mjs";
import { normalizeType, parseFrontmatter, isMachineIdentity, MACHINE_CLASS_PREFIX, sha256HexSync }
  from "../record-grammar/index.mjs";
import { VERSION_NAME_RE } from "../basis-versions/index.mjs";
import { GROUND_LABEL_RE, parseImportedFindingRef } from "../inquiry-grammar/index.mjs";
import { canonicalExtent } from "../textchain.mjs";
import { checkReevalPending, REEVAL_SOURCES, VERSION_NOTICE_SUBJECT_CHECKS, REEVALUATION_ACT_CHECKS,
         rowOf } from "./checks.mjs";
import { REEVALUATION_TABLES, migrateReevaluation } from "./schema.mjs";
import { word, localize } from "../setup-words/index.mjs";

export { checkReevalPending, REEVAL_SOURCES, REEVAL_POLICY_AGE_DAYS, VERSION_NOTICE_SUBJECT_CHECKS,
         REEVALUATION_ACT_CHECKS } from "./checks.mjs";
export { REEVALUATION_SCHEMA, REEVALUATION_TABLES } from "./schema.mjs";

/** @import { RecordCore, RecordContext, Row, SqlValue, SqlHandle, AuditImage, JsonRecord, JsonValue, InlineFile, BlobFile, BundleHead } from "../record-core/index.mjs" */
/** @import { Membership, ViewerGate } from "../membership/index.mjs" */
/** @import { ListenerRefused } from "../member-roster/index.mjs" */
/** @import { FactAnswer, ReopenedNotice, StepCheck, StepProjection, StepContext } from "../promotion/index.mjs" */
/** @import { Storage as ProvenanceStorage, ProvenanceService, Version } from "../provenance/index.mjs" */
/** @import { Content, ContentHost, RowNotice, PassageNoticeAnswer } from "../content/index.mjs" */
/** @import { Inquiry, InquiryHost, RegisterAnswer as InquiryRegistered } from "../inquiry/index.mjs" */
/** @import { LegEarningHost, LiveLeg, LiveLegs, Dependent as RestingDependent, CaptureEntry, Earned, RestingOnAnswer } from "../leg-earning/index.mjs" */
/** @import { BasisVersions, BasisVersionsHost, AppendVersionAnswer, AppendVersionArgs } from "../basis-versions/index.mjs" */
/** @import { Strength, StrengthAnswer } from "../strength/index.mjs" */
/** @import { AxisAnswer } from "../strength/arithmetic.mjs" */
/** @import { Contradiction, ContradictionHost, Mark } from "../contradiction/index.mjs" */
/** @import { Sources, SourcesStorage, RegistrationAnswer } from "../sources/index.mjs" */
/** @import { AcceptedWorkService, PublisherMove, WithdrawalsPage, MovesPage, AcceptedFinding, AcceptedWorkAbsent, AcceptedWorkUnreadable } from "../accepted-work/index.mjs" */
/** @import { Events, ReadEventAnswer } from "../events/index.mjs" */
/** @import { Calculations, CalcHost, InputNotice, ListenerAnswer as CalcListenerAnswer } from "../calculations/index.mjs" */
/** @import { Standards, VersionsAnswer, Obj as StandardsObj } from "../standards/index.mjs" */
/** @import { Address, EffectiveAnswer, Addresses, HostRefusal } from "../law-relations/index.mjs" */
/** @import { FrontMap, FrontValue } from "../record-grammar/frontmatter.mjs" */
/** @import { ReevalFinding, SubjectCode, ActCode } from "./checks.mjs" */

/** K61: the host every module this one reaches on it accepts (a Durable Object's state), as each provider's factory
 *  states it: its storage is read by each. @typedef {InquiryHost & ContentHost & LegEarningHost & BasisVersionsHost
 *  & ContradictionHost & CalcHost & RecordContext & {storage: ProvenanceStorage & SourcesStorage}} ReevaluationHost */
/** The storage the instance writes its tables to and reads the read contracts from. @typedef {{sql: SqlHandle}} ReevaluationStorage */
/** R25: the instance bindings it reads. @typedef {{readonly REEVAL_NOTICE_DELAY_MS?: unknown}} ReevaluationEnv */
/** K4428: the one structured line a sweep tick writes. @typedef {{event: "notice_sweep", examined: number, unread: number, raised: number}} SweepLogLine */
/** What the constructor takes: the storage, the three layer-2 modules, and each later module, reached on `host` on
 *  first use unless given; `now` the clock (an ISO string), `env` the instance bindings, `log` where a sweep tick's line
 *  goes (the factory's parts, the four first ones required).
 *  @typedef {ReevaluationFactoryDeps & {storage: ReevaluationStorage, record: RecordCore, membership: Membership,
 *    promotion: ReevaluationPromotion, readonly host?: ReevaluationHost}} ReevaluationOptions */
/** What `reevaluationOf` takes beside the host: the constructor's parts, each optional (the factory fills the rest).
 *  @typedef {Object} ReevaluationFactoryDeps
 * @property {ReevaluationStorage} [storage]
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {ReevaluationPromotion} [promotion]
 * @property {ReevaluationInquiry | null} [inquiry]
 * @property {ReevaluationContent | null} [content]
 * @property {unknown} [connections] not read here: the severance R3 reads comes through inquiry's `restingOn`
 * @property {ReevaluationProvenance | null} [provenance]
 * @property {ReevaluationStrength | null} [strength]
 * @property {ReevaluationBasisVersions | null} [basisVersions]
 * @property {ReevaluationContradiction | null} [contradiction]
 * @property {ReevaluationSources | null} [sources]
 * @property {ReevaluationAcceptedWork | null} [acceptedWork]
 * @property {ReevaluationEvents | null} [events]
 * @property {ReevaluationCalculations | null} [calculations]
 * @property {ReevaluationStandards | null} [standards]
 * @property {(() => unknown) | null} [now]
 * @property {ReevaluationEnv | null} [env]
 * @property {((line: SweepLogLine) => void) | null} [log]
 */
/** The promotion services this module asks: its facts (R40), its reopening listeners (R46) and its steps (R39).
 *  @typedef {{fact: (name: unknown, ...args: unknown[]) => FactAnswer,
 *    onReopened: (module: unknown, fn: ((notice: ReopenedNotice) => unknown) | {} | null | undefined) => unknown,
 *    registerStep: (module: unknown, step?: {check?: StepCheck | null, project?: StepProjection | null}) => unknown}} ReevaluationPromotion */
/** The later modules, each given or made on the host on first use.
 *  @typedef {{host: ReevaluationHost, inquiry: ReevaluationInquiry | null, content: ReevaluationContent | null,
 *    provenance: ReevaluationProvenance | null, strength: ReevaluationStrength | null,
 *    basisVersions: ReevaluationBasisVersions | null, contradiction: ReevaluationContradiction | null,
 *    sources: ReevaluationSources | null, acceptedWork: ReevaluationAcceptedWork | null, events: ReevaluationEvents | null,
 *    calculations: ReevaluationCalculations | null, standards: ReevaluationStandards | null}} ReevaluationDeps */
/* What this module calls of each later module, stated as those members alone (each provider's own stated kinds), so
   that its kinds name no other module's whole class. */
/** inquiry's members it calls (its R13, R16, R17, R42).
 *  @typedef {{earned: (subjectEntity: string | null | undefined, targetIds?: string[], contentIds?: (string | null)[]) => Earned,
 *    onRaised: (module: unknown, fn: unknown) => InquiryRegistered, restingOn: (targetId: string | null | undefined) => RestingOnAnswer,
 *    restsOnLive: (id: string) => LiveLegs, supersededBy: (id: string) => string[]}} ReevaluationInquiry */
/** content's members it calls (its R29–R31, R55): the parts of `passageAcross`'s candidate it reads.
 *  @typedef {{noticeForRow: (row: unknown, viewer: unknown, memo?: unknown) => RowNotice | null,
 *    passageAcross: (row: unknown, captureSha: unknown, memo?: unknown)
 *      => {grade: string, affects: unknown, grade_reason: string, grade_why: string} | null,
 *    passageNotice: (args?: {contentId?: unknown, viewer?: unknown}) => PassageNoticeAnswer}} ReevaluationContent */
/** provenance's members it calls (its R17, R18, R47): the parts of the version chain it reads.
 *  @typedef {{onReceipt: (module: unknown, fn: unknown) => ListenerRefused | {ok: true, module: string} | null,
 *    versionChain: (args?: {addressNorm?: unknown, at?: unknown, limit?: unknown, offset?: unknown, viewer?: unknown})
 *      => {ok: true, at_index: number | null, predecessor: Version | null} | {ok: false}}} ReevaluationProvenance */
/** strength's member it calls (its R1–R5).
 *  @typedef {{strengthOf: (bundleId: string | null | undefined, opts?: {levels?: unknown}) => StrengthAnswer}} ReevaluationStrength */
/** basis-versions' members it calls (its R28), and the tables' migration its users' tests ask of it.
 *  @typedef {{appendVersion: (args?: AppendVersionArgs) => AppendVersionAnswer, migrate: () => void}} ReevaluationBasisVersions */
/** contradiction's member it calls (its R27): the parts of the answer it reads.
 *  @typedef {{tensionsOn: (args?: {referents?: unknown, viewer?: unknown})
 *    => {ok: boolean, undetermined?: boolean, referents?: {marks: Mark[]}[]}}} ReevaluationContradiction */
/** sources' member it calls (its R10). @typedef {{onDisclosure: (module: unknown, fn: unknown) => RegistrationAnswer}} ReevaluationSources */
/** accepted-work's members it calls (its R2, R8).
 *  @typedef {{acceptanceWithdrawals: (args?: unknown) => WithdrawalsPage | AcceptedWorkAbsent | AcceptedWorkUnreadable,
 *    acceptedFinding: (args?: unknown) => AcceptedFinding | null | AcceptedWorkAbsent | AcceptedWorkUnreadable,
 *    publisherMoves: (args?: unknown) => MovesPage | AcceptedWorkAbsent | AcceptedWorkUnreadable}} ReevaluationAcceptedWork */
/** events' members it calls (its R16, R21, R26): the parts of `eventForAct`'s answer it reads.
 *  @typedef {{eventForAct: (actId: unknown) => {ok: boolean, found: boolean, event_id?: string},
 *    onEventChanged: (module: string, fn: (...args: unknown[]) => unknown) => ListenerRefused | {ok: boolean},
 *    readEvent: (args?: {eventId?: unknown, viewer?: unknown}) => ReadEventAnswer}} ReevaluationEvents */
/** calculations' member it calls (its R11).
 *  @typedef {{onInputChanged: (module: string, fn: (notice: InputNotice) => unknown) => CalcListenerAnswer}} ReevaluationCalculations */
/** standards' members it calls (its R24, R32).
 *  @typedef {{addressesOf: (args: StandardsObj) => Addresses | HostRefusal,
 *    standardsAt: (args?: {key?: unknown, portion?: unknown, viewer?: unknown}) => VersionsAnswer,
 *    standardsWithPortion: (args?: {contentId?: unknown, viewer?: unknown}) => VersionsAnswer}} ReevaluationStandards */

/** An instant as a cause, a move or a row states it, or none. @typedef {string | null | undefined} Instant */
/** R3, R20: one viewer's sight of an id: the id when it may be seen, null when not; no id is left as none.
 *  @typedef {(id: string | null | undefined) => string | null} Visible */
/** R15: one ground of an adopted version, with the statement its document authored where it authored one.
 *  @typedef {{readonly ground: string, readonly asserted_by: FrontValue, readonly at: FrontValue}
 *    | {readonly ground: string, readonly asserted_by: FrontValue, readonly at: FrontValue, readonly statement: FrontValue}} GroundRow */
/** R4: the dependent's own authored triple. @typedef {{flag: boolean | null, since: string | null, source: string | null}} StoredTriple */
/** R16: an annotation file, as its writer wrote it; null or anything else holds none of these.
 *  @typedef {{state?: unknown, substantive?: unknown, addressed_at?: unknown, id?: unknown} | null} AnnotationRead */
/** R2, R17: one published edition of a finding, as promotion's fact `publishedRegistry` answers it: its sha, when it
 *  was ratified, and its frozen pair per axis. @typedef {{bundle_sha?: string | null, ratified_at?: string | null,
 *  capture?: FrozenAxis | null, connection?: FrozenAxis | null, testimony?: FrozenAxis | null}} RegistryEdition */
/** R17: one axis of a pair: its state and letter. @typedef {{state?: string | null, grade?: string | null}} FrozenAxis */
/** R2, R17: one finding's published editions, its latest by number. @typedef {{latest?: number | null, editions?: {[edition: string]: RegistryEdition | undefined} | null}} RegistryEntry */
/** R2, R17: the published registry, per finding. @typedef {{[finding: string]: RegistryEntry | undefined}} PublishedRegistry */
/** R16: one published case's editions, as promotion's fact `publishedCaseRegistry` answers them.
 *  @typedef {{[caseId: string]: {editions?: {[edition: string]: {edition?: unknown, ratified_at?: unknown} | null | undefined} | null} | null | undefined}} CaseRegistry */
/** A bundle as record-core's `bundles` holds it (its R37). @typedef {{bundle_id: string, object_type: string, current_state: string, title: string | null, last_updated: string | null}} BundleRow */
/** A target's own row with its prior state (record-core R41). @typedef {BundleRow & {prior_state: string | null}} TargetRow */
/** A basis leg as inquiry's `inquiry_basis` holds it (its R40): the dependent, its ord, the target, the passage.
 *  @typedef {{bundle_id: string, ord: number, target_id: string, content_id?: string | null}} BasisLeg */
/**
 * R2, R16, R17, R27–R35: one cause standing on an obligation: its source (`CAUSE_SOURCES`), the instant it is owed from
 * (null where none is recorded) and its words; the other members are those its source states.
 * @typedef {Object} Cause
 * @property {string} source
 * @property {Instant} since
 * @property {string} detail
 * @property {number} [ord]
 * @property {string | null} [role]
 * @property {string | null} [state]
 * @property {string | null} [case]
 * @property {number | "all" | null} [edition]
 * @property {number[] | undefined} [withdrawn_editions]
 * @property {string | null} [entry]
 * @property {string} [finding]
 * @property {string} [sha]
 * @property {number | null} [cited_edition]
 * @property {string} [ref]
 * @property {string} [withdrawal]
 * @property {string | null} [import]
 * @property {string | null} [group]
 * @property {string} [move]
 * @property {string | null} [kind]
 * @property {number | null} [seq]
 * @property {string | null} [date]
 * @property {string | null} [what_changed]
 * @property {string | null} [reason]
 * @property {boolean | null} [key_listed]
 * @property {TakenBack | null} [taken_back]
 * @property {string} [candidate]
 * @property {string | null} [member]
 * @property {string} [inquiry]
 * @property {string} [act]
 * @property {CorrectedSide} [side]
 * @property {string} [since_why]
 * @property {string} [source_id]
 * @property {string | null} [entry_id]
 * @property {string | null} [rung_before]
 * @property {string} [rung_after]
 * @property {string} [capture_sha]
 * @property {string | undefined} [observation]
 * @property {string} [level_before]
 * @property {string} [level_after]
 * @property {string} [calculation]
 * @property {string | null} [input]
 * @property {string | undefined} [event]
 * @property {string | undefined} [change]
 * @property {number} [superseded_edition]
 * @property {WeakenedAxis[]} [axes]
 * @property {number} [latest_edition]
 * @property {number} [latest_ratified_edition]
 */
/** R16: who closed a cause by a recorded re-evaluation, when, and the note. @typedef {{closed_by: string, closed_at: string, note: string}} ClosedFields */
/** R16: a cause a member's recorded re-evaluation closed. @typedef {Cause & ClosedFields} ClosedCause */
/** R9, R27: a cause a dependent carries on one of its own legs, with that leg's target. @typedef {Cause & {target: string}} TargetedCause */
/** R33: a publisher move taken back. @typedef {{seq: number | null, date: string | null}} TakenBack */
/** R27: the side a corrected cause names: a passage at its capture, or a claimed version of an inquiry.
 *  @typedef {{on: "content", content_id: string, capture_sha: string} | {on: "claim", inquiry: string, version: string}} CorrectedSide */
/** R17: one axis weaker than the edition froze. @typedef {{axis: string, frozen: {state: string, grade: string}, derived: {state: string, grade: string}}} WeakenedAxis */
/** R2, R16: what has moved under a leg naming one target: whether the record holds it (a deletion's cause the one cause
 *  where it does not), its state and type, the causes on its own row, its latest edition (per leg), whether a superseder
 *  was withheld, and the superseders the viewer sees, where any is left.
 *  @typedef {{held: boolean, state: string | null, object_type: string | null, causes: Cause[], edition: MovedEdition | null,
 *    withheld?: boolean, superseded_by?: string[]}} Moved */
/** R2: a target's latest edition, the greater of the ratified and the authored. @typedef {{latest: number, latest_ratified: number, since: Instant}} MovedEdition */
/** R29, R32: a kept level move: of an observation, or (R32) of a capture's attesting member.
 *  @typedef {{observation?: string, capture_sha?: string, level_before: string, level_after: string, case_id: string | null,
 *    edition: number | null, at: string}} LevelMove */
/** R36: what links a notice raised across addresses to the newer version: the two standards, the key and portion, the
 *  relation, and content's comparison. @typedef {{from_standard: string, standard: string, key: string, portion: string,
 *  via: AcrossVia, compared: boolean, reason: string | null, why: string | null}} Across */
/** R36: the relation between the two addresses. @typedef {{type: string | null, relation: string | null, effective: EffectiveAnswer | null}} AcrossVia */
/** R33: one publisher move, checked (`moveOf`). @typedef {{move: string, import: string, group: string | null,
 *  case: string | null, kind: "edition" | "withdrawal", edition: number | "all", seq: number | null, date: string | null,
 *  at: string | null, what_changed: string | null, reason: string | null, key_listed: boolean | null,
 *  taken_back: TakenBack | null}} Move */
/** R26, R30: what a registration's page is asked for. @typedef {{after: string, limit: number}} PageArgs */
/** R26: a page of the cases with a ratified edition, as the registration answers it. @typedef {{cases?: string[] | null, cursor?: string | null}} CasesPage */
/** R26 (K365): one cited part of a case edition, at its pin. @typedef {{bundle_id?: string | null, capture_sha?: string | null} | null} CitedPart */
/** R26: a case edition's cited parts as the registration answers them; `ok` false is a refusal (a case with no ratified
 *  edition). @typedef {{ok?: boolean, case?: string | null, edition?: number | null, project?: string | null, parts?: CitedPart[] | null}} CaseParts */
/** R26 (N210): the two functions a registration of a case edition's cited parts hands in.
 *  @typedef {{parts: (args: {case: string}) => CaseParts | null | undefined, cases: (args: PageArgs) => CasesPage | null | undefined}} CasePartsFns */
/** R26: the one registration held. @typedef {CasePartsFns & {module: unknown}} CasePartsRegistration */
/** R30: one pinned finding of a docket entry, as the registration hands it; an edition is read as a whole number where
 *  it reads as one, and any other value as none. @typedef {{bundle_id?: string | null, sha?: string | null, edition?: JsonValue} | null} DocketPinRead */
/** R30: one withdrawal or contesting entry, as the registration hands it (`docket` R13); each edition is read as a whole
 *  number where it reads as one, and any other value as none.
 *  @typedef {{case?: string | null, project?: string | null, editions?: JsonValue,
 *    edition?: JsonValue, findings?: DocketPinRead[] | null, at?: string | null, seq?: number | string | null,
 *    entry?: string | null}} DocketEntryRead */
/** R30: a page of the docket's withdrawals or contesting entries. @typedef {{withdrawals?: DocketEntryRead[] | null, contested?: DocketEntryRead[] | null, cursor?: string | null}} DocketPage */
/** R30: one of the docket registration's two readers. @typedef {(args: PageArgs) => DocketPage | null | undefined} DocketPageFn */
/** R30 (DEC-116 items 3, 7): the two functions the docket's registration hands in. @typedef {{withdrawals: DocketPageFn, contested: DocketPageFn}} DocketFns */
/** R30: the one registration held. @typedef {DocketFns & {module: unknown}} DocketRegistration */
/** R30: a pinned finding of an entry, checked. @typedef {{bundle_id: string, sha: string, edition: number | null}} DocketPin */
/** R30: a withdrawal, checked. @typedef {{kind: "withdrawal", case: string, project: string | null, editions: number[],
 *  at: string | null, seq: number | string | null, entry: string, findings: DocketPin[]}} DocketWithdrawal */
/** R30: a contesting entry, checked. @typedef {{kind: "contested", case: string, edition: number | null, at: string | null,
 *  entry: string, findings: DocketPin[]}} DocketContest */
/** R30: the docket as one answer reads it. @typedef {{absent: boolean, ok: boolean, byProject: Map<string, DocketWithdrawal[]>,
 *  pinned: Map<string, {w: DocketWithdrawal, f: DocketPin}[]>, contested: Map<string, DocketContest[]>,
 *  entries: Map<string, DocketWithdrawal | DocketContest>}} DocketRead */
/** R21, R30: what an answer states of the docket read: that nothing is registered, that a page could not be read, both,
 *  or neither. @typedef {{} | DocketAbsent | DocketUnread | (DocketAbsent & DocketUnread)} DocketFlags */
/** @typedef {{docket_absent: true, docket_why: string}} DocketAbsent */
/** @typedef {{docket_read: false, docket_read_why: string}} DocketUnread */
/** R30: the docket reader of one answer. @typedef {{get: () => DocketRead, flags: () => DocketFlags}} DocketReader */
/** R16, R21: what an answer states of the work-product read: that no case parts are registered, that a read failed,
 *  both, or neither. @typedef {{} | CasePartsAbsent | WorkProductsUnread | (CasePartsAbsent & WorkProductsUnread)} WorkProductFlags */
/** @typedef {{case_parts_absent: true, case_parts_why: string}} CasePartsAbsent */
/** @typedef {{work_products_read: false, work_products_why: string}} WorkProductsUnread */
/** R16 (N457): the work-product reader of one answer. @typedef {{of: (project: string) => Cause[], flags: () => WorkProductFlags}} WorkProducts */
/** R27–R35: the causes one arm finds on the legs it is handed, keyed `<dependent>\0<target>`. @typedef {{byPair: Map<string, Cause[]>}} ArmCauses */
/** R31: an acceptance withdrawn, checked. @typedef {{withdrawal: string, import: string | null, edition: number, at: string | null, refs: string[]}} AcceptanceWithdrawal */
/** R31: accepted work's withdrawals as one answer reads them. @typedef {{absent: boolean, ok: boolean,
 *  byRefEdition: Map<string, AcceptanceWithdrawal[]>, entries: Map<string, AcceptanceWithdrawal>}} AcceptedRead */
/** R1, R21, R31: what an answer states of accepted work: that none is registered, that a page could not be read, both,
 *  or neither. @typedef {{} | AcceptedWorkAbsentFlag | AcceptanceUnread | (AcceptedWorkAbsentFlag & AcceptanceUnread)} AcceptedFlags */
/** @typedef {{accepted_work_absent: true, accepted_work_why: string}} AcceptedWorkAbsentFlag */
/** @typedef {{acceptance_read: false, acceptance_read_why: string}} AcceptanceUnread */
/** R31: the withdrawals reader of one answer. @typedef {{get: () => AcceptedRead, flags: () => AcceptedFlags}} AcceptedReader */
/** R1: one viewer's sight of imported finding references. @typedef {{seen: (ref: unknown) => boolean, flags: () => AcceptedFlags}} RefSeer */
/** R33: accepted work's publisher moves as one answer reads them. @typedef {{absent: boolean, ok: boolean,
 *  byImport: Map<string, Move[]>, entries: Map<string, Move>, order: Map<string, number>}} MovesRead */
/** R21, R33: what an answer states of the publisher moves: that none are kept, that a page could not be read, both, or
 *  neither. @typedef {{} | AcceptedWorkAbsentFlag | MovesUnread | (AcceptedWorkAbsentFlag & MovesUnread)} MovesFlags */
/** @typedef {{accepted_work_unreadable: true, accepted_work_unreadable_why: string}} MovesUnread */
/** R33: the publisher moves reader of one answer. @typedef {{get: () => MovesRead, flags: () => MovesFlags}} MovesReader */
/** R16: a member's recorded re-evaluation, the latest of its key (`reevaluation_records`).
 *  @typedef {{dependent: string, target: string, source: string, since: string | null, note: string, author: string, at: string}} RecordRow */
/** R4: the dependent's derived pair per axis with its depth bound. @typedef {{capture: AxisAnswer, connection: AxisAnswer, testimony: AxisAnswer, depth_bound: number}} DerivedPair */
/** A passage's capture, as content's `content` holds it (its R45). @typedef {{content_id: string, capture_sha: string | null}} CaptureRow */
/** R27: a claimed version of an inquiry, as basis-versions' `inquiry_basis_versions` holds it (its R38). @typedef {{bundle_id: string, name: string, claim: string}} ClaimRow */
/** R27: a stale mark's members as a cause reads them. @typedef {{candidate: string, at: string | null | undefined,
 *  kind: string | null | undefined, reason: string | null | undefined, member: string | null | undefined,
 *  inquiry: string | null | undefined, act: string | undefined, why: string | undefined}} MarkRead */
/** A capture a document registers, as provenance's `register` holds it (its R48). @typedef {{bundle_id: string, capture_sha: string}} RegisterRow */
/** R28: a capture a source stands behind, as sources' `source_knocks` holds it (its R15). @typedef {{capture_sha: string, source_id: string}} KnockRow */
/** R28: a rung move kept (`reevaluation_source_moves`). @typedef {{move_id: number, source_id: string, entry_id: string | null,
 *  rung_before: string | null, rung_after: string, at: string}} SourceMoveRow */
/** R28, R32, R34, R35: a live leg resting on a target, as the plane reads it. @typedef {{bundle_id: string, ord: number,
 *  role: string | null, state: string | null, target: string}} LegOnTarget */
/** R28: what `sources.onDisclosure` tells (its R10). @typedef {{source?: unknown, entry?: unknown, rung_before?: unknown, rung_after?: unknown}} SourceMoveTelling */
/** R28, R29, R8: `sourceMoved`'s and `levelMoved`'s answer; `listeners_failed` names a listener that failed, once the act commits.
 *  @typedef {{ok: true, moved: false} | {ok: true, moved: true, at: string, dependents: number, listeners_failed?: unknown[]}} MovedAnswer */
/** R7, R29: a live leg resting on a target, as an act's answer or a telling names it. @typedef {{bundle_id: string, ord: number, role: string | null, state: string | null}} LegDependent */
/** R29, R32: what ratification tells (its R36): an observation, or (R32) a capture, its level before and after, the case,
 *  the edition and the instant. @typedef {{observation?: unknown, capture?: unknown, from?: unknown, to?: unknown, case?: unknown,
 *  edition?: unknown, at?: unknown}} LevelTelling */
/** R34: what `events.onEventChanged` tells (its R16). @typedef {{eventId?: unknown, change?: unknown, at?: unknown}} EventTelling */
/** R35: what `calculations.onInputChanged` tells (its R11). @typedef {{calcId?: unknown, input?: unknown, cause?: unknown}} InputTelling */
/** R34, R35: what a telling heard answers; `listeners_failed` names a listener that failed, once the act commits.
 *  @typedef {{ok: true, kept: false, dependents?: number, why?: string} | {ok: true, kept: true, at: string, dependents: number, listeners_failed?: unknown[]}} HeardAnswer */
/** R34, R35: a kept telling (`reevaluation_event_changes`, `reevaluation_input_changes`).
 *  @typedef {{change_id: number, event_id?: string, change?: string, calc_id?: string, input?: string | null, at: string}} HeardRow */
/** R5: a leg resting on a target, as inquiry's `restingOn` answers it (leg-earning R5). @typedef {RestingDependent} RestingLeg */
/** A dependent's own row (record-core's `bundles`). @typedef {{title: string | null, object_type: string | null, current_state: string | null}} DependentRow */
/** R5: an obligation's leg: the raw leg with its target as the walk reads it, then (`#legsEarned`) the published leg,
 *  its letter resolved against what the record can earn. @typedef {{ord: number, role: string | null, grade?: string | null,
 *  grade_axis?: string | null, grade_source?: string | null, target_edition?: FrontValue | null, status: string,
 *  bundle_id?: string, target_id?: string, target_type?: string | null, grade_authored?: string | null,
 *  grade_why?: string | null}} ObligationLeg */
/** R1–R6: an obligation found by the walk, before the recorded re-evaluations are read. @typedef {{bundle_id: string,
 *  title: string | null, object_type: string | null, current_state: string | null, target: string, target_state: string | null,
 *  legs: readonly ObligationLeg[], stored: StoredTriple, strength: DerivedPair | null, superseded_by?: string[],
 *  out_of_view?: boolean}} FoundObligation */
/** R1–R6: an obligation still owed: its flag, from its earliest open cause, the causes still owed and those closed.
 *  @typedef {FoundObligation & {reeval: {flag: true, since: Instant, source: string}, causes: Cause[], closed: ClosedCause[]}} Obligation */
/** R16: a (dependent, target) whose every cause a recorded re-evaluation closed. @typedef {{bundle_id: string, target: string, causes: ClosedCause[]}} ClosedObligation */
/** R1–R6, R20, R21: `reevaluations`' answer: the obligations, those closed, and what the read could not make.
 *  @typedef {({ok: false, reason: "NO_SUCH_BUNDLE", target: string} & AcceptedFlags) | ({ok: true, target?: string,
 *  obligations: Obligation[], count: number, out_of_view?: true, closed: ClosedObligation[], closed_count: number,
 *  editions_read: boolean, editions_why?: string, corrections_read: boolean, corrections_why?: string} & WorkProductFlags
 *  & DocketFlags & AcceptedFlags & MovesFlags)} ReevaluationsAnswer */
/** R8: a listener's answer that is a promise, or anything else with a `then` to call. @typedef {{then: (onFulfilled: null, onRejected: () => void) => unknown}} Pending */
/** R8, R26, R30: a registration recorded. @typedef {{ok: true, module: unknown}} Registration */
/** R8: an answer a listener that failed is named on, once the act commits. @typedef {{listeners_failed?: unknown[]}} Told */
/** R7: what the acts that move a target hand `raise`. @typedef {{target?: unknown, source?: unknown, since?: unknown, edition?: unknown, viewer?: unknown}} RaiseArgs */
/** R7: `raise`'s answer, put whole in the act's reply: the edition where one is named, and `out_of_view` where a
 *  dependent was withheld. @typedef {{source: unknown, since: unknown, raised: LegDependent[], listeners_failed?: unknown[]}
 *  & ({} | {edition: unknown}) & ({} | {out_of_view: true})} RaiseAnswer */
/** R8: one dependent a telling names: a live leg (with its target, and for an imported finding its cited edition, group,
 *  case and words), or a member finding of a contested edition. @typedef {{bundle_id: string, ord?: number | undefined, role?: string | null | undefined,
 *  state?: string | null | undefined, target?: string | undefined, cited_edition?: number | null | undefined,
 *  group?: string | null | undefined, case?: string | null | undefined, detail?: string | undefined}} BasisDependent */
/**
 * R8: what a later module's listener is told, once the act that raised it commits: its kind (`finding`, `source`,
 * `attribution`, `withdrawal`, `contested`, `acceptance`, `cited_case_moved`, `event_changed`,
 * `calculation_input_changed` or `passage`), its subject, the cause's source and instant, its words and the dependents
 * named; the other members are those its kind states.
 * @typedef {(BasisTelling & {kind: "finding"} & ({} | {edition: unknown}))
 *   | (BasisTelling & {kind: "source", rung_before: string | null, rung_after: string})
 *   | (BasisTelling & {kind: "attribution", level_before: string, level_after: string, case: string | null, edition: number | null})
 *   | (BasisTelling & {kind: "event_changed", change: string})
 *   | (BasisTelling & {kind: "calculation_input_changed", input: string | null})
 *   | (BasisTelling & {kind: string, case: string | null}
 *       & ({withdrawn_editions: number[] | undefined} | {edition: number | null | undefined}))
 *   | (BasisTelling & {kind: "acceptance", import: string | null, edition: number | null, refs: string[]})
 *   | (BasisTelling & {kind: "cited_case_moved", import: string | null, group: string | null, case: string | null,
 *       move_kind: string | null, edition: number | "all" | null, seq: number | null, taken_back: TakenBack | null})
 *   | (BasisTelling & {kind: "passage", captures: {cited: string, newer: string}, grade: unknown, affects: unknown, notice: string}
 *       & ({case: {case: string, edition: number | null, project: string | null, owners: (SqlValue | undefined)[]}} | {}
 *          | {across: Across, newer_content: string | undefined}))} BasisEvent
 */
/** R8: what every telling carries: its subject, the cause's source and instant, its words and the dependents named.
 *  @typedef {{subject: string | null, source: unknown, since: unknown, detail: string, dependents: readonly BasisDependent[]}} BasisTelling */
/** R27, R30, R33: what a listing read is asked: the cursor, the bound and the viewer. @typedef {{after?: unknown, limit?: unknown, viewer?: unknown}} ListArgs */
/** R9: one named finding's causes now, or absent. @typedef {{id: string, absent: true} | {id: string, state: string | null,
 *  causes: Cause[], superseded_by?: string[], out_of_view?: boolean}} FindingChange */
/** R9: one named passage's notice now (`content.passageNotice`), or absent. @typedef {{id: string, absent: true} | {id: string,
 *  state: string | undefined, newer: boolean | null | undefined, affects: string | null | undefined,
 *  candidates: {capture_sha: string, grade: string, affects: unknown}[]}} PassageChange */
/** R9: `changesOf`' answer, with why the tensions read was not made where it was not (R21).
 *  @typedef {{ok: true, findings: readonly FindingChange[], contents: PassageChange[],
 *  findings_truncated: boolean, contents_truncated: boolean, limit: number, wrote: false, editions_read: boolean,
 *  corrections_read: boolean} & ({} | {corrections_why: string}) & WorkProductFlags & DocketFlags & AcceptedFlags & MovesFlags} ChangesAnswer */
/** R27: one (dependent, candidate) a standing corrected cause names: the mark's members, its inquiry and act where it
 *  names them, why it states no instant where it states none, and the legs it reaches.
 *  @typedef {{dependent: string, candidate: string | undefined, kind: string | null | undefined,
 *  reason: string | null | undefined, member: string | null | undefined, since: Instant,
 *  legs: {target: string, ord: number | undefined, side: CorrectedSide | undefined}[], detail: string}
 *  & ({} | {inquiry: string}) & ({} | {act: string}) & ({} | {since_why: string})} CorrectedEntry */
/** R27: `correctedDependents`' answer, with why the tensions read was not made where it was not (R21).
 *  @typedef {{ok: true, entries: CorrectedEntry[], count: number, limit: number, truncated: boolean, cursor: string | null,
 *  wrote: false, corrections_read: boolean, says: string} & ({} | {corrections_why: string})} CorrectedDependentsAnswer */
/** R30: one (dependent, entry) a standing withdrawal or contested cause names: the editions withdrawn, or the edition
 *  contested. @typedef {{dependent: string, entry: string, kind: string, case: string | null | undefined, since: Instant,
 *  legs: DocketLegListed[], detail: string} & ({withdrawn_editions: number[] | undefined} | {edition: number | "all" | null | undefined})} DocketEntryListed */
/** R30: one leg a withdrawal reaches. @typedef {{target: string, ord: number | undefined, edition: number | "all" | null | undefined, sha: string | undefined}} DocketLegListed */
/** R30: `docketDependents`' answer. @typedef {{ok: true, entries: DocketEntryListed[], count: number, limit: number,
 *  truncated: boolean, cursor: string | null, wrote: false, says: string} & DocketFlags} DocketDependentsAnswer */
/** R30, R31, R33, R8: what a telling answers: not told, and why; or told, with the dependents counted, and what it could
 *  not read (`listeners_failed` names a listener that failed, once the act commits).
 *  @typedef {{ok: true, told: false, why: string} | DocketTold | AcceptanceTold | CitedTold} ToldAnswer */
/** R30: a docket act told, saying where its entry could not be read. @typedef {{ok: true, told: true, kind: string,
 *  case: string | null, entry: string, dependents: number, listeners_failed?: unknown[]} & ({} | {entry_read: false})
 *  & DocketFlags} DocketTold */
/** R31: an acceptance withdrawal told, saying where it could not be read. @typedef {{ok: true, told: true, kind: "acceptance",
 *  withdrawal: string, dependents: number, listeners_failed?: unknown[]} & ({} | {withdrawal_read: false})
 *  & AcceptedFlags} AcceptanceTold */
/** R33: a publisher move told, saying where it could not be read. @typedef {{ok: true, told: true, kind: string, move: string,
 *  dependents: number, listeners_failed?: unknown[]} & ({} | {move_read: false}) & MovesFlags} CitedTold */
/** R33: one (dependent, move) a standing cited_case_moved cause names: what changed for a new edition, the reason for a
 *  withdrawal. @typedef {{dependent: string, move: string,
 *  import: string | null | undefined, group: string | null | undefined, case: string | null | undefined,
 *  kind: string | null | undefined, edition: number | "all" | null | undefined, seq: number | null | undefined,
 *  date: string | null | undefined, since: Instant, key_listed: boolean | null | undefined,
 *  taken_back: TakenBack | null | undefined, legs: CitedLegListed[], detail: string}
 *  & ({what_changed: string | null | undefined} | {reason: string | null | undefined})} CitedEntryListed */
/** R33: one leg a move reaches. @typedef {{target: string, ord: number, cited_edition: number | null | undefined}} CitedLegListed */
/** R33: `citedCaseDependents`' answer. @typedef {{ok: true, entries: CitedEntryListed[], count: number, limit: number,
 *  truncated: boolean, cursor: string | null, wrote: false, says: string} & MovesFlags & AcceptedFlags} CitedDependentsAnswer */
/** R10 (C-80): a refusal of the notice's subject, with its catalogue row (DEC-49), naming the target where one was asked.
 *  @typedef {SubjectRefusalRow | (SubjectRefusalRow & {target: string})} SubjectRefusal */
/** @typedef {{ok: false, reason: SubjectCode, code: SubjectCode, check: string, translation: string, detail: string}} SubjectRefusalRow */
/** R12, R13: what an audit entry adds where its verdict is undetermined: the ids named, the versions held, or the
 *  version it reads, where it states one. @typedef {{} | {named_all: (string | undefined)[]} | {versions_held: number} | AuditAt} AuditExtra */
/** R12, R13: the version the record holds for a bundle, and its place in its chain. @typedef {{address_norm: string, capture_sha: string, at_index: number | null}} AuditAt */
/** R12, R13: one bundle's "changed from" sentence, checked: undetermined, and why; or right or wrong, against the
 *  predecessor its chain names. @typedef {({bundle_id: string, named: string | null | undefined, verdict: "undetermined",
 *  why: string, predecessor: null} & AuditExtra) | ({bundle_id: string, named: string | null | undefined,
 *  verdict: "wrong" | "right", sole_prior: boolean, predecessor: {bundle_id: string, capture_sha: string,
 *  first_retrieved: string}} & AuditAt)} AuditEntry */
/** R12, R13: `changedFromAudit`'s answer. @typedef {{ok: true, affected: number, wrong: number, right: number,
 *  undetermined: number, bundles: AuditEntry[], count: number, total: number, limit: number, offset: number,
 *  truncated: boolean, wrote: false, note: string}} AuditAnswer */
/** A passage's row, as content's `content` holds it (its R45, the read contract `noticeForRow` takes).
 *  @typedef {{content_id: string | null, capture_sha: string, bundle_id: string, extent_kind: string | null,
 *  extent: string | null, ref: string | null, cited_as: string | null}} ContentRow */
/** R14: a newer capture content's notice answers for a passage, as the sweep reads it.
 *  @typedef {{readonly capture_sha: string, readonly grade?: unknown, readonly affects: unknown, readonly bundle_id?: unknown,
 *  readonly across?: undefined}} NoticeCandidate */
/** R14: content's notice for one row (`noticeForRow`, its R31), as the sweep reads it: its state and newer captures.
 *  @typedef {{readonly state: string, readonly candidates: readonly NoticeCandidate[]}} NoticeRead */
/** R36: a newer version at another address, graded by content's comparison. @typedef {{capture_sha: string,
 *  bundle_id: string, content_id: string, grade: string, affects: string, across: Across}} AcrossCandidate */
/** R36: R14's notice across addresses, for one sweep batch. @typedef {{of: (row: ContentRow | null | undefined) => AcrossCandidate[], read: () => boolean}} AcrossReader */
/** R36: a held standard at a key and portion. @typedef {{id: string, key: string, portion: string, content: string}} HeldStandard */
/** R41: an open notice the sweep regrades. @typedef {{notice_id: string, newer_capture: string, grade: string | null, affects: string}} OpenNoticeRow */
/** R41: an open notice regraded in a tick. @typedef {{notice: string, newer_capture: string, grade_before: string | null,
 *  affects_before: string, grade: unknown, affects: unknown}} Regraded */
/** R26: one cited part of a ratified case edition, graded at its pin. @typedef {{case: string, edition: number | null,
 *  project: string | null, owners: (SqlValue | undefined)[], ord: number, part: string, capture_sha: string,
 *  notice: NoticeRead | null}} CasePart */
/** R26: R14's case half for one batch. @typedef {{absent?: true, parts: CasePart[], cursor: string | null}} CaseHalf */
/** R14, R26: a notice raised in a sweep: on a leg, or (R26) on a case's cited part, told to its owners.
 *  @typedef {{kind?: undefined, notice: string, holder: string, ord: number, content_id: string, target: string,
 *  capture_sha: string, newer_capture: string, grade: unknown, affects: unknown, newer_content?: string, across?: Across}
 *  | {kind: "case", notice: string, case: string, edition: number | null, project: string | null, ord: number,
 *  part: string, capture_sha: string, newer_capture: string, grade: unknown, affects: unknown,
 *  owners: (SqlValue | undefined)[]}} RaisedNotice */
/** R14: `raiseNotices`' answer, with what it states where the held standards could not all be read or no case parts are
 *  registered. @typedef {{ok: true, examined: number, chain_unread: number, raised: RaisedNotice[], count: number,
 *  regraded: Regraded[], limit: number, truncated: boolean, cursor: string | null, says: string,
 *  listeners_failed?: unknown[]} & ({} | {standards_read: false, standards_why: string}) & ({} | CasePartsAbsent)} RaiseNoticesAnswer */
/** R14, R26: a notice as the listing reads it (`reevaluation_notices`, or `reevaluation_case_notices` with its case as
 *  `holder` and its part as `target_id`). @typedef {{kind: "leg" | "case", notice_id: string, holder: string, ord: number,
 *  content_id: string | null, target_id: string, capture_sha: string, newer_capture: string, newer_bundle: string | null,
 *  grade: string | null, affects: string, raised_at: string, state: string, closed_by: string | null,
 *  closed_at: string | null, why: string | null, adopted_version: string | null, edition: number | null,
 *  project: string | null, newer_content: string | null, across: string | null}} NoticeRow */
/** R36: what links a notice to the version at another address, withheld from a viewer who does not see it.
 *  @typedef {{from_standard?: string, standard?: string, key?: string, portion?: string, via?: AcrossVia,
 *  compared: null, reason: null, why: null}} AcrossWithheld */
/** R14, R26: a notice as the listing answers it: the passage at another address and what links them, for a notice
 *  raised across addresses (R36); the case, for a case notice (R26).
 *  @typedef {{notice: string, kind: "leg" | "case", holder: string, ord: number,
 *  content_id: string | null, target: string, capture_sha: string, newer_capture: string | null,
 *  newer_bundle: string | null, grade: string | null, affects: string | null, raised_at: string, state: string,
 *  closed_by: string | null, closed_at: string | null, why: string | null, adopted_version: string | null}
 *  & ({} | {newer_content: string | null, across: Across | AcrossWithheld | null})
 *  & ({} | {case: {case: string, edition: number | null, project: string | null, part: string}})} NoticeView */
/** R14: `notices`' answer. @typedef {{ok: true, notices: NoticeView[], count: number, limit: number, truncated: boolean,
 *  cursor: string | null, state: string}} NoticesAnswer */
/** R25: where the sweep's pass stands (`reevaluation_sweep`). @typedef {{cursor: string | null, pass_began: string | null,
 *  pass_seq: number | null, complete_began: string | null, complete_seq: number | null, receipt_seq: number,
 *  pass_mark: number | null, complete_mark: number | null}} SweepRow */
/** R15, R16: what a refusal of a member's act carries beside its row. @typedef {{notice?: string | null, limit?: number,
 *  state?: string, dependent?: string | null, target?: string | null, source?: string | null}} RefusalExtra */
/** R15, R16 (C-110): a refusal of a member's act, with its catalogue row (DEC-49). @typedef {{ok: false, reason: ActCode,
 *  code: ActCode, check: string, translation: string, detail: string} & RefusalExtra} ActRefusal */
/** R15: what a member's choice names: the notice, the why, and the control plane's author and viewer.
 *  @typedef {{notice?: unknown, why?: unknown, author?: unknown, viewer?: unknown}} ChoiceArgs */
/** R15: one leg of a version as the adoption writes it, field by field. @typedef {{[field: string]: FrontValue | SqlValue | undefined}} LegFields */
/** R15: what the adoption's transaction answers: the new version's sha, basis-versions' own refusal as it came with the
 *  notice's id (R38), or this module's own. @typedef {{readonly ok: true, readonly bundleSha: unknown} | ActRefusal | (AppendVersionAnswer & {ok: false, notice: string})} AdoptWritten */
/** R15: `adoptVersion`'s answer, with the grade not carried where the leg held one.
 *  @typedef {ActRefusal | (AppendVersionAnswer & {ok: false, notice: string}) | ({ok: true,
 *  notice: string, holder: string, ord: number, act: "adopted", author: string, at: string, why: string,
 *  capture_sha: string, newer_capture: string, version: string, state: "suggested", bundleSha: unknown, says: string}
 *  & ({} | {grade_not_carried: {grade: FrontValue | undefined, why: string}}))} AdoptAnswer */
/** R15: `keepVersion`'s answer. @typedef {{ok: true, notice: string, holder: string, ord: number, act: "kept", author: string,
 *  at: string, why: string | null, capture_sha: string, newer_capture: string, says: string}} KeepAnswer */
/** R16: what a recorded re-evaluation names. @typedef {{dependent?: unknown, target?: unknown, source?: unknown, since?: unknown,
 *  note?: unknown, author?: unknown, viewer?: unknown}} RecordArgs */
/** R16: `recordReevaluation`'s answer. @typedef {{ok: true, dependent: string, target: string, source: string, since: Instant,
 *  note: string, author: string, at: string, closed: true, says: string}} RecordAnswer */
/** R22: the promotion check's refusal. @typedef {{ok: false, reason: "REEVAL_PENDING_REFUSED", detail: string,
 *  findings: {check: string, detail: string}[]}} PendingRefused */
/** K3: an op's request body, read member by member. @typedef {{findings?: unknown, contents?: unknown, limit?: unknown,
 *  after?: unknown, notice?: unknown, why?: unknown, dependent?: unknown, target?: unknown, source?: unknown,
 *  since?: unknown, note?: unknown, author?: unknown, viewer?: unknown}} OpBody */
/** R10: content's refusal of a passage's notice (its R29), handed back as it came. @typedef {{readonly ok: boolean}} PassageRefusal */
/** R10, R11: `versionNotice`'s answer: a refusal of its subject, content's own, or the notices.
 *  @typedef {SubjectRefusal | PassageRefusal | {ok: true, target: string | null, content: string | null,
 *  notices: readonly (object | null)[], count: number, limit: number, truncated: boolean, states: typeof VERSION_NOTICE_STATES,
 *  grades: typeof VERSION_NOTICE_GRADES, wrote: false, proposal_only: true, visible_to: string, says: string}} VersionNoticeAnswer */
/** K3: the module's ops, each an arm answering its act. @typedef {{reevaluations: () => ReevaluationsAnswer,
 *  versionnotice: () => VersionNoticeAnswer, changedfromaudit: () => AuditAnswer, reevaluationchanges: () => ChangesAnswer,
 *  reevaluationraise: () => RaiseNoticesAnswer, reevaluationnotices: () => NoticesAnswer, versionadopt: () => AdoptAnswer,
 *  versionkeep: () => ActRefusal | KeepAnswer, reevaluationrecord: () => ActRefusal | RecordAnswer}} ReevaluationOpsTable */
/** R8: a later module's listener, and the module that registered it. @typedef {{module: unknown, fn: (event: BasisEvent) => unknown}} BasisListener */

/** R11: the legs one notice read answers for a question. 200 is the version chain's own default, reused rather than a
 *  new spelling: a question resting on more than two hundred passages is a run's walk, and `truncated` says so. */
export const VERSION_NOTICE_LEGS_MAX = 200;
/** R13: D-256's bound, `op=versionchain`'s 200/1000 pair reused. It bounds the LISTING only: the three totals are
 *  always counted over every affected bundle, because a verdict total cut at N would be the partial count this read
 *  exists to replace. */
export const CHANGED_FROM_AUDIT_LIMIT_DEFAULT = 200;
export const CHANGED_FROM_AUDIT_LIMIT_MAX = 1000;
/** R12: the one literal the pre-2026-08-08 `addGo` wrote, up to the parenthesis that opens the named id. */
export const CHANGED_FROM_SENTENCE = word("reevaluation.record_already_holds");
/** R9: the findings and the passages one `changesOf` read answers, each. */
export const CHANGES_OF_MAX = 200;
/** R14: the basis legs one sweep reads (default and most). */
export const NOTICE_SWEEP_DEFAULT = 200;
export const NOTICE_SWEEP_MAX = 1000;
/** R14: the notices one read lists (default and most). */
export const NOTICES_LIMIT_DEFAULT = 200;
export const NOTICES_LIMIT_MAX = 1000;
/** R25: the notice sweep's delay after `now` while it is pending, unless the instance binding sets another. */
export const REEVAL_NOTICE_DELAY_MS = 1000;
/** R15, R16: the longest why or note a member's act stores. */
export const NOTE_MAX = 500;
/** R15 (DEC-88): the longest why an adoption takes (C-110.29). */
export const ADOPT_WHY_MAX = 2000;
/** R30, R8: the two kinds a docket act tells, each also the source of the cause it raises. */
export const DOCKET_KINDS = Object.freeze(["withdrawal", "contested"]);
/** R31: the withdrawals one page of accepted-work's `acceptanceWithdrawals` is asked for. */
export const ACCEPTANCE_PAGE = 200;
/** R33: the cause a publisher move raises, also the kind R8's listeners are told; the two kinds of entry that are moves
 *  (K1339, K1366 F1: no other docket entry raises a cause here). */
export const CITED_CASE_MOVED = "cited_case_moved";
export const PUBLISHER_MOVE_KINDS = Object.freeze(["edition", "withdrawal"]);
/** R34: the cause a held event's change raises, also the kind R8's listeners are told; the two changes `events` tells
 *  that raise it (its R16; a merge or a split it also tells is not one of them). */
export const EVENT_CHANGED = "event_changed";
export const EVENT_CHANGES = Object.freeze(["when_moved", "participant_re_resolved"]);
/** R35: the cause a calculation's input change raises, also the kind R8's listeners are told (calculations R11). */
export const CALCULATION_INPUT_CHANGED = "calculation_input_changed";
/* R34, R35 and R2: ids naming a row another module holds, never a bundle here: an event (`EVT-`), an act aliasing one
   (`ACT-`, events R21), a calculation (`CALC-`) or a duty occurrence (`occurrence:`). Absent from `bundles` is not a
   deletion for these: whether one is held is its own module's to say. */
const EVENT_REF = /^EVT-/, ACT_REF = /^ACT-/, CALC_REF = /^CALC-/;
/** @param {unknown} id @returns {boolean} */
const isRowTarget = (id) => typeof id === "string" && (EVENT_REF.test(id) || ACT_REF.test(id) || CALC_REF.test(id)
  || id.startsWith("occurrence:"));
/** R34, R21: what `eventChanged` answers when a telling states no instant it can order (events R16 states one). */
const TELLING_UNTIMED = localize("reevaluation.index.telling_untimed", "the telling states no instant of the change, so it cannot be ordered against a dependent's last write and was not kept; that is not the same as no change");
/** R36, R21: what a notice raised across addresses says of its grade where content's comparison of the two captures
 *  (`passageAcross`, its R55) gives no answer. */
export const ACROSS_UNDETERMINED_WHY = localize("reevaluation.index.across_undetermined", "the newer version is held at another address, and content could not compare the passage with it, so whether the change touches this passage is undetermined; that is not the same as unaffected");
/** R33: the moves one page of accepted-work's `publisherMoves` is asked for (its R8's most). */
export const MOVES_PAGE = 200;
/** R33: the (dependent, move) pairs one `citedCaseDependents` read lists (default and most). */
export const CITED_LIMIT_DEFAULT = 200;
export const CITED_LIMIT_MAX = 200;
/** R2, R16: the sources a cause may carry. R2's five are facts about the target's own row; `corrected` is R27's, a fact
 *  about a side the leg rests on; `source` is R28's, a rung move of the source behind a capture the leg rests on;
 *  `attribution` is R29's, a move of the credit level of the observation the leg rests on; `withdrawal` and `contested`
 *  are R30's, a case edition withdrawn or contested on its docket; `acceptance` is R31's, this group's acceptance of
 *  another group's finding withdrawn at the edition the leg names; `cited_case_moved` is R33's; `event_changed` and
 *  `calculation_input_changed` are R34's and R35's, a change heard about a held event or calculation a leg names; §5.4's
 *  four cascade events (C-10.1's
 *  `REEVAL_SOURCES`, `./checks.mjs`) are derived the same way; `weakened` is R17's. */
export const CAUSE_SOURCES = Object.freeze(["supersession", "edition", "deferred", "reopened", "dismissed", "corrected",
  "source", "attribution", ...DOCKET_KINDS, "acceptance", CITED_CASE_MOVED, EVENT_CHANGED, CALCULATION_INPUT_CHANGED,
  ...REEVAL_SOURCES, "weakened"]);
/** R21, R27: what an answer says when a tensions read could not be made. */
const CORRECTIONS_UNREAD = localize("reevaluation.index.corrections_unread", "the contradiction module's tensions read could not be made, so whether a side this rests on was named wrong was not read and no corrected cause could be derived; that is not the same as none");
/** R36, R21: what a sweep says when the held standards, or a provision's other addresses, could not all be read. */
const STANDARDS_UNREAD = localize("reevaluation.index.standards_unread", "the held standards, or the addresses a provision has been held under, could not all be read, so a notice of a newer version at another address may be missing; that is not the same as none");
/** R16, R21 (N457): what an answer says when no module registered a case edition's parts (R26), or a read of the work
 *  products a project owns could not be made. */
const CASE_PARTS_ABSENT = localize("reevaluation.index.case_parts_absent", "no module has registered the cited parts of a case edition, so which cases a project owns was not read and no wp_retraction cause could be derived; that is not the same as none");
const WORK_PRODUCTS_UNREAD = localize("reevaluation.index.work_products_unread", "the cases a project owns, or their ratified editions, could not be read, so a wp_retraction cause may be missing; that is not the same as none");
/** R16 (N457): the cases one page of R26's `cases` is asked for, while the work products a project owns are read. */
export const WORK_PRODUCT_CASES_PAGE = 200;
/** R30: the entries one page of the docket registration's `withdrawals` or `contested` is asked for. */
export const DOCKET_PAGE = 200;
/** R30: the (dependent, entry) pairs one `docketDependents` read lists (default and most). */
export const DOCKET_LIMIT_DEFAULT = 200;
export const DOCKET_LIMIT_MAX = 200;
/** R16, R21, R30: what an answer says when no module registered the docket, or a read of it could not be made. */
const DOCKET_ABSENT = localize("reevaluation.index.docket_absent", "no module has registered the docket, so no withdrawn or contested case edition was read and no withdrawal, contested or withdrawal wp_retraction cause could be derived; that is not the same as none");
const DOCKET_UNREAD = localize("reevaluation.index.docket_unread", "the docket's withdrawals or contesting entries could not all be read, so a withdrawal, contested or wp_retraction cause may be missing; that is not the same as none");
/** R1, R21, R31: what an answer says when no module registered accepted work, or a read of it could not be made. */
const ACCEPTED_WORK_ABSENT_WHY = localize("reevaluation.index.accepted_work_absent", "no module holding another team's work is registered, so no acceptance withdrawal or publisher move was read and no acceptance or cited_case_moved cause could be derived; that is not the same as none");
const ACCEPTANCE_UNREAD = localize("reevaluation.index.acceptance_unread", "the acceptances withdrawn could not all be read, so an acceptance cause may be missing; that is not the same as none");
/** R33, R21: what an answer says when no module keeps the publisher moves, or a read of them could not be made. */
const MOVES_ABSENT_WHY = localize("reevaluation.index.moves_absent", "the module holding another team's work keeps no publisher moves here, so no new edition or withdrawal of a cited case was read and no cited_case_moved cause could be derived; that is not the same as none");
const MOVES_UNREAD = localize("reevaluation.index.moves_unread", "the cited cases' publisher moves could not all be read, so a cited_case_moved cause may be missing; that is not the same as none");
/* R1, R31: an imported finding reference (`inquiry-grammar` R11), as a leg's target names it. */
/** @param {unknown} id @returns {boolean} */
const isRef = (id) => typeof id === "string" && !!parseImportedFindingRef(id);
/** R27: the (dependent, candidate) entries one `correctedDependents` read lists (default and most). */
export const CORRECTED_LIMIT_DEFAULT = 200;
export const CORRECTED_LIMIT_MAX = 200;
/** R14: the grades a notice is raised on (content R31's `affects`); A and B read `unaffected` and never raise one. */
const RAISED_ON = Object.freeze(["affected", "undetermined"]);
/** R26: the sweep cursor's mark once it stands in the case half (`case:<case id>`); `case:` alone is its start. */
export const CASE_CURSOR = "case:";
/* R26: a cited part is graded whole, as a leg on a whole document is (content R46's `document` extent). */
const DOCUMENT_EXTENT = canonicalExtent({ kind: "document" });
/** R17: the axes whose frozen and derived letters are compared. */
/** @type {readonly ("capture" | "connection" | "testimony")[]} */
const PAIR_AXES = Object.freeze(["capture", "connection", "testimony"]);

/** Whether `v` is a list (`Array.isArray`), stated as a yes or no, so that a value of a stated kind keeps it.
 *  @param {unknown} v @returns {boolean} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {string | null} */
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** @param {SweepLogLine} line @returns {void} */
const defaultLog = (line) => { try { console.log(JSON.stringify(line)); } catch { /* a log changes nothing */ } };
const MACHINE_ADMIN = `${MACHINE_CLASS_PREFIX}admin`;
const UNSTORABLE = /["\\\n\r]/;
/* R26 (K365): a pinned capture is a whole sha-256, as publication R41 answers it. */
const SHA256_HEX = /^[0-9a-fA-F]{64}$/;
/** @param {unknown} v @returns {string[]} */
const asList = (v) => {
  if (isList(v)) return /** @type {readonly unknown[]} a list, as its caller handed it */ (v).map((x) => String(x ?? "").trim()).filter(Boolean);
  if (typeof v === "string") return v.split(",").map((x) => x.trim()).filter(Boolean);
  return [];
};
/** @param {unknown} v @param {number} dflt @param {number} max @returns {number} */
const clamp = (v, dflt, max) => Math.max(1, Math.min(max, Math.floor(Number(v) || dflt)));
/** The list `map` holds under `key`, an empty one put there first when it holds none.
 *  @template K, V @param {Map<K, V[]>} map @param {K} key @returns {V[]} */
function listOf(map, key) {
  let list = map.get(key);
  if (!list) map.set(key, list = []);
  return list;
}
/** What `map` holds under `key`, a key this module put there itself; one it does not hold throws, as reading a member
 *  of nothing does. @template K, V @param {Map<K, V>} map @param {K} key @returns {V} */
function held(map, key) {
  const v = map.get(key);
  if (v === undefined) throw new TypeError(`nothing is held under ${String(key)}`);
  return v;
}
/** The element `list` holds at `i`, an index this module knows it holds; one it does not throws, as reading a member of
 *  nothing does. @template V @param {readonly V[]} list @param {number} i @returns {V} */
function nth(list, i) {
  const v = list[i];
  if (v === undefined) throw new TypeError(`nothing is held at ${i}`);
  return v;
}
/** `v`, which this module knows is there; none throws, as reading a member of nothing does.
 *  @template V @param {V | null | undefined} v @returns {V} */
function there(v) {
  if (v === null || v === undefined) throw new TypeError("nothing is there");
  return v;
}

/* R15: one ground of an adopted version, as the live document authored it, else asserted by the adopting member now. */
/** @param {string} ground @param {FrontMap | undefined} authored @param {string} who @param {string} when
 *  @returns {GroundRow} */
function groundRow(ground, authored, who, when) {
  /** @type {FrontMap} */
  const d = authored || {};
  return { ground, asserted_by: d.asserted_by ?? who, at: d.at ?? when, ...(d.statement ? { statement: d.statement } : {}) };
}

/* A cause's `since` against a recorded one: closed when the cause is not later (R16). Two nulls are the same instant;
   an unreadable pair is compared as text, never read as later. */
/** @param {Instant} since @param {Instant} recorded @returns {boolean} */
function notLater(since, recorded) {
  if (since == null || recorded == null) return since == null && recorded == null;
  const o = instantOrder(since, recorded);
  return Number.isNaN(o) ? String(since) <= String(recorded) : o <= 0;
}

/* R28, R29: whether a move's instant comes after a dependent's last write; a dependent with no stamp counts every move. An
   unreadable pair is compared as text. */
/** @param {Instant} at @param {Instant} written @returns {boolean} */
function laterThan(at, written) {
  if (written == null) return true;
  const o = instantOrder(at, written);
  return Number.isNaN(o) ? String(at) > String(written) : o > 0;
}

/* R8: whether a listener's answer is a promise, or anything else with a `then` to call. */
/** @param {unknown} r @returns {r is Pending} */
function isPending(r) {
  return !!r && (typeof r === "object" || typeof r === "function") && "then" in r && typeof r.then === "function";
}

/* R29: the move, in the words a cause and an event share: both levels, the case and the edition, never an author. */
/** @param {LevelMove} m @returns {string} */
function attributionDetail(m) {
  /* R32: a capture's attesting member is never named, only the capture. */
  if (m.capture_sha)
    return word("reevaluation.credit_level_member", { capture_sha: String(m.capture_sha.slice(0, 12)), level_before: String(m.level_before), level_after: String(m.level_after), case_id: String(m.case_id ? ` in case ${m.case_id}` : ""), edition: String(m.edition != null ? ` at edition ${m.edition}` : ""), at: String(m.at) });
  return word("reevaluation.credit_level_observation", { observation: String(m.observation), level_before: String(m.level_before), level_after: String(m.level_after), case_id: String(m.case_id ? ` in case ${m.case_id}` : ""), edition: String(m.edition != null ? ` at edition ${m.edition}` : ""), at: String(m.at) });
}

/* Whether an answer says it is a refusal (`ok: false`), whatever kind it is stated as. */
/** @param {{readonly ok?: boolean}} a @returns {boolean} */
function refused(a) {
  return a.ok === false;
}

/* What `fn` answers, or `otherwise` when it throws: a read that may fail, taken as one answer. */
/** @template T, U @param {() => T} fn @param {U} otherwise @returns {T | U} */
function attempt(fn, otherwise) {
  try { return fn(); } catch { return otherwise; }
}

/* R16: a `<dependent>\0<target>` key's two ids. */
/** @param {string} k @returns {[string, string]} */
function pairOf(k) {
  const parts = k.split("\u0000");
  return [nth(parts, 0), nth(parts, 1)];
}

/* R27: a stale mark's members as a cause reads them, each absent where the mark's kind carries none. */
/** @param {Mark} m @returns {MarkRead} */
function markRead(m) {
  return { candidate: m.candidate, at: "at" in m ? m.at : undefined, kind: "kind" in m ? m.kind : undefined,
           reason: "reason" in m ? m.reason : undefined, member: "member" in m ? m.member : undefined,
           inquiry: "inquiry" in m ? m.inquiry : undefined, act: "act" in m ? m.act : undefined,
           why: "why" in m ? m.why : undefined };
}

/* R36: a notice's `across`, as stored. */
/** @param {string} v @returns {Across | null} */
function parseAcross(v) {
  try { const o = /** @type {Across | null} the across `raiseNotices` stored */ (JSON.parse(v)); return o && typeof o === "object" ? o : null; } catch { return null; }
}

/* R33: one publisher move as accepted-work's R8 answers it, checked; null when it cannot be one (a kind that is not a
   move, an edition that is neither a positive whole number nor `all`, no id or import). */
/** @param {PublisherMove} x @returns {Move | null} */
function moveOf(x) {
  const move = str(x.move), imp = str(x.import);
  const edition = x.edition === "all" ? "all" : Number.isInteger(x.edition) && x.edition > 0 ? x.edition : null;
  if (!move || !imp || !PUBLISHER_MOVE_KINDS.includes(x.kind) || edition === null) return null;
  if (x.kind === "edition" && edition === "all") return null;
  const tb = x.taken_back && typeof x.taken_back === "object"
    ? { seq: x.taken_back.seq ?? null, date: typeof x.taken_back.date === "string" ? x.taken_back.date : null } : null;
  /** @param {unknown} v @returns {string | null} */
  const text = (v) => (typeof v === "string" ? v : null);
  /** @type {unknown} the entry's seq, as the page hands it */
  const seq = x.seq;
  return { move, import: imp.toLowerCase(), group: str(x.group), case: str(x.case), kind: x.kind, edition,
           seq: Number.isFinite(Number(seq)) && seq !== null && seq !== "" ? Number(seq) : null,
           date: text(x.date), at: str(x.at), what_changed: text(x.what_changed), reason: text(x.reason),
           key_listed: typeof x.key_listed === "boolean" ? x.key_listed : null, taken_back: tb };
}

/* R33: whether move `m` raises a cause on a leg citing edition `n`, among `moves`, the same import's: (a) an edition
   move naming m > n; (b) a withdrawal naming n, or naming `all` at seq s unless an edition move naming n has a greater
   seq (that edition was published again after everything was withdrawn). */
/** @param {Move} m @param {number} n @param {Move[]} moves @returns {boolean} */
function movesCited(m, n, moves) {
  if (m.kind === "edition") return m.edition !== "all" && m.edition > n;
  if (m.edition === n) return true;
  if (m.edition !== "all") return false;
  return !moves.some((e) => e.kind === "edition" && e.edition === n && e.seq !== null && m.seq !== null && e.seq > m.seq);
}

/* R33: the cause's words: the group and case (where they may be stated), the cited edition, what moved, the entry's
   seq and date, the words it gives, whether its key is one the case file lists, and a take-back. */
/** @param {string} ref @param {number} n @param {Move} m @param {string | null} group @param {string | null} kase @returns {string} */
function movedDetail(ref, n, m, group, kase) {
  const what = m.kind === "edition" ? `published edition ${m.edition}`
    : m.edition === "all" ? word("reevaluation.withdrew_edition") : `withdrew edition ${m.edition}`;
  const words = m.kind === "edition" ? m.what_changed : m.reason;
  const keyListed = m.key_listed === false ? localize("reevaluation.index.key_not_listed", "The entry's signing key is not among the keys the imported case file lists.") : "";
  const takenBack = m.taken_back ? localize("reevaluation.index.taken_back", "The publisher has since taken this entry back (entry {seq}{date}); the cause still stands.", { seq: String(m.taken_back.seq ?? "unnumbered"), date: m.taken_back.date ? `, dated ${m.taken_back.date}` : "" }) : "";
  return word("reevaluation.leg_rests_group", { ref: String(ref), n: String(n), kase: String(kase ? `, of case ${kase}` : ""), group: String(group ? ` by ${group}` : ""), what: String(what), seq: String(m.seq ?? "unnumbered"), date: String(m.date ? `, dated ${m.date}` : ""), words: String(words ? `: "${words}"` : ""), key_listed: String(keyListed ? ` ${keyListed}` : ""), taken_back: String(takenBack ? ` ${takenBack}` : "") });
}

export class Reevaluation {
  /** @type {ReevaluationDeps} */
  #deps;
  /** @type {BasisListener[]} */
  #listeners = [];     // R8: {module, fn}, in registration order
  /** @type {CasePartsRegistration | null} */
  #caseParts = null;   // R26: {module, parts, cases}, publication's, one registration
  /** @type {DocketRegistration | null} */
  #docketReg = null;   // R30: {module, withdrawals, contested}, docket's, one registration

  /** @param {ReevaluationOptions} [options] */
  constructor({ storage, record, membership, promotion, host = null, inquiry = null, content = null,
                connections = null, provenance = null, strength = null, basisVersions = null, contradiction = null,
                sources = null, acceptedWork = null, events = null, calculations = null, standards = null, now = null,
                env = null, log = null } = {}) {
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {ReevaluationPromotion} */
    this.promotion = promotion;
    this.#deps = { host, inquiry, content, provenance, strength, basisVersions, contradiction, sources, acceptedWork,
                   events, calculations, standards };
    /** @type {() => unknown} the clock for the instants it writes */
    this.now = typeof now === "function" ? now : () => stampInstant("second");
    /** @type {ReevaluationEnv} */
    this.env = env && typeof env === "object" ? env : {};
    /** @type {(line: SweepLogLine) => void} */
    this.log = typeof log === "function" ? log : defaultLog;
  }

  /* The modules reached lazily: each is created on the same host on first use, unless a test passed its own. */
  /** @returns {ReevaluationInquiry} */
  get inquiry() { return this.#deps.inquiry ||= inquiryOf(this.#deps.host); }
  /** @returns {ReevaluationContent} */
  get content() { return this.#deps.content ||= contentOf(this.#deps.host); }
  /** @returns {ReevaluationProvenance} */
  get provenance() { return this.#deps.provenance ||= provenanceOf(this.#deps.host); }
  /** @returns {ReevaluationStrength} */
  get strength() { return this.#deps.strength ||= strengthOf(this.#deps.host); }
  /** @returns {ReevaluationBasisVersions} */
  get basisVersions() { return this.#deps.basisVersions ||= basisVersionsOf(this.#deps.host); }
  /** @returns {ReevaluationContradiction} */
  get contradiction() { return this.#deps.contradiction ||= contradictionOf(this.#deps.host); }
  /** @returns {ReevaluationSources} */
  get sources() { return this.#deps.sources ||= sourcesOf(this.#deps.host); }
  /** @returns {ReevaluationEvents} */
  get events() { return this.#deps.events ||= eventsOf(this.#deps.host); }
  /** @returns {ReevaluationCalculations} */
  get calculations() { return this.#deps.calculations ||= calculationsOf(this.#deps.host); }
  /** @returns {ReevaluationStandards} */
  get standards() { return this.#deps.standards ||= standardsOf(this.#deps.host, undefined); }
  /** @returns {ReevaluationAcceptedWork} */
  get acceptedWork() {
    return this.#deps.acceptedWork ||= acceptedWorkOf(this.#deps.host, { record: this.record, promotion: this.promotion });
  }

  /** @returns {void} */
  migrate() { migrateReevaluation({ exec: (query) => this.sql.exec(query) }); }

  /* The store's rows a statement reads (this module's own tables, and the read contracts of the header), each as the
     columns the statement names: its receiver states them (`T`, the raw columns by default). */
  /** @template [T=Row] @param {string} q @param {...unknown} a @returns {T[]} */
  #rows(q, ...a) { return /** @type {T[]} the rows, as the statement's columns name them */ ([...this.sql.exec(q, ...a)]); }
  /** @template [T=Row] @param {string} q @param {...unknown} a @returns {T | null} */
  #one(q, ...a) {
    /** @type {T[]} */
    const rows = this.#rows(q, ...a);
    return rows[0] ?? null;
  }
  /** @returns {string} */
  #when() { const w = this.now(); return typeof w === "string" && w ? w : stampInstant("second"); }

  /* R20: whether the viewer may see one bundle, by membership's one rule (its R43); absent and unseen are one answer. */
  /** @param {string | null | undefined} id @param {unknown} viewer @returns {boolean} */
  #visible(id, viewer) {
    if (!id) return false;
    const g = viewerPredicate(viewer);
    return !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id=? AND (${g.sql})`, id, ...g.args);
  }

  /* R3, R20: the same question of ONE id, as a function: a visible id passes, an unseen one answers null, a value naming
     no bundle is left alone. Memoised for the one answer it serves. */
  /** @param {unknown} viewer @returns {Visible} */
  #redactor(viewer) {
    const g = viewerPredicate(viewer);
    if (g.scope === "member") return (id) => id ?? null;          /* a machine credential: not filtered */
    if (g.scope === "DENY") return (id) => (id ? null : id ?? null);
    /** @type {Map<string, boolean>} */
    const memo = new Map(/** @type {[string, boolean][]} */ ([]));
    return (id) => {
      if (!id) return id ?? null;
      if (!memo.has(id))
        memo.set(id, !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id=? AND (${g.sql})`, id, ...g.args));
      return memo.get(id) ? id : null;
    };
  }

  /* A bundle's live frontmatter, parsed from its bundle.md (record-core R13), or null. */
  /** @param {string} bundleId @returns {FrontMap | null} */
  #frontmatterOf(bundleId) {
    /** @type {InlineFile | BlobFile | null} */
    let md = null;
    try { md = this.record.readFile(bundleId, "bundle.md"); } catch { md = null; }
    if (!md || !("text" in md) || typeof md.text !== "string") return null;
    try { return parseFrontmatter(md.text).data || null; } catch { return null; }
  }

  /* The authored basis legs of a bundle, by ord: the fields `inquiry_basis` does not project (`target_edition`). A leg
     that is not a map reads as one naming nothing. */
  /** @param {FrontMap | null} fm @returns {FrontMap[]} */
  #basisFrontmatter(fm) {
    const legs = fm && Array.isArray(fm.basis) ? fm.basis : [];
    return legs.map((l) => (l && typeof l === "object" && !Array.isArray(l) ? l : {}));
  }

  /* R4: the dependent's OWN authored triple, as its document states it (a legacy boolean is the flag alone). */
  /** @param {FrontMap | null} fm @returns {StoredTriple} */
  #storedTriple(fm) {
    const rp = fm ? fm.reeval_pending : undefined;
    if (typeof rp === "boolean") return { flag: rp, since: null, source: null };
    if (rp && typeof rp === "object" && !Array.isArray(rp))
      return { flag: typeof rp.flag === "boolean" ? rp.flag : null,
               since: typeof rp.since === "string" ? rp.since : null,
               source: typeof rp.source === "string" ? rp.source : null };
    return { flag: null, since: null, source: null };
  }

  /* R2, R17: promotion's fact `publishedRegistry` for these ids (the published registry, per finding), or null when no
     module provides it: then no edition is read, and the answer says so (R21). */
  /** @param {(string | null | undefined)[]} ids @returns {PublishedRegistry | null} */
  #registry(ids) {
    const list = [...new Set(ids.filter(Boolean))];
    if (!list.length) return {};
    const f = this.promotion.fact("publishedRegistry", null, list);
    const value = f && f.ok ? /** @type {PublishedRegistry | null | undefined} the published editions by finding, as the fact answers them */ (f.value) : null;
    return value && typeof value === "object" ? value : null;
  }

  /* A target's own row, read through record-core: its `bundles` columns (R37) and its prior state (`head`, R41). */
  /** @param {string} id @returns {TargetRow | null} */
  #targetRow(id) {
    /** @type {BundleRow | null} */
    const row = this.#one(`SELECT bundle_id, object_type, current_state, title, last_updated FROM bundles WHERE bundle_id=?`, id);
    if (!row) return null;
    /** @type {BundleHead | null} */
    let head = null;
    try { head = this.record.head(id); } catch { head = null; }
    return { ...row, prior_state: head ? head.priorState ?? null : null };
  }

  /* R16, the `annotation` cascade event: the latest annotation on the target addressed with a substantive change. */
  /** @param {string} id @returns {{id: unknown, at: string | null} | null} */
  #addressedAnnotation(id) {
    /** @type {string[] | null} */
    let paths = null;
    try { paths = this.record.livePaths(id); } catch { paths = null; }
    /** @type {{id: unknown, at: string | null} | null} */
    let latest = null;
    for (const p of Array.isArray(paths) ? paths : []) {
      if (!p.startsWith("annotations/") || !p.endsWith(".json")) continue;
      /** @type {AnnotationRead} */
      let a = null;
      try { const f = this.record.readFile(id, p); a = f && "text" in f && typeof f.text === "string" ? /** @type {AnnotationRead} an annotation file, as its writer wrote it */ (JSON.parse(f.text)) : null; }
      catch { a = null; }
      if (!a || a.state !== "addressed" || a.substantive !== true) continue;
      const when = typeof a.addressed_at === "string" ? a.addressed_at : null;
      if (!latest || (when && (!latest.at || String(when) > String(latest.at)))) latest = { id: a.id ?? p, at: when };
    }
    return latest;
  }

  /** R2, R16: one target's own row, answered as "has anything moved under a leg naming it?". `null` when nothing has,
   *  which is the common case and what keeps the untargeted sweep cheap. `reg` is the published registry (null unread);
   *  `wp` the answer's work-product reader (`#workProducts`), `dk` its docket reader (`#docket`). */
  /** @param {string} targetId @param {Visible} visible @param {PublishedRegistry | null} reg @param {WorkProducts} [wp]
   *  @param {DocketReader} [dk] @returns {Moved | null} */
  #moved(targetId, visible, reg, wp = this.#workProducts(), dk = this.#docket()) {
    /* R1, R31: an imported finding reference is held by another group's case, never a bundle here: no row of its own
       moves, so it carries no cause of its own (and never a deletion); R31's arm is per leg. */
    if (isRef(targetId)) return null;
    /* R34, R35: an event, an act, a calculation or an occurrence is a row its own module holds; nothing of it moves here
       but what R34's and R35's arms hear, per leg, and its absence from `bundles` is not a deletion. */
    if (isRowTarget(targetId)) return null;
    const row = this.#targetRow(targetId);
    /* §5.4's gated deletion: a leg naming what the record no longer holds. When it went is not recorded here. */
    if (!row)
      return { held: false, state: null, object_type: null, edition: null,
               causes: /** @type {Cause[]} */ ([{ source: "deletion", since: null,
                          detail: `${targetId} is not held by this record: it was deleted, or was never held. A claim `
                                + `resting on it names something the record cannot show, and when it went is not `
                                + `recorded here, so no instant is stated.` }]) };
    /** @type {Cause[]} */
    const causes = [];
    /* SUPERSESSION, from inquiry's reverse index and not from a walk. The superseding ids are BACK-REFERENCES: one the
       viewer may not see is withheld whole, never a null in its place, the key is left out when none is left, and the
       fact that this bundle was superseded still stands (REC-30; R2, R20, DEC-36). `withheld` says one was. */
    const sup = this.inquiry.supersededBy(targetId) || [];
    /** @type {string[] | null} */
    let supersededBy = null, withheld = false;
    if (sup.length) {
      supersededBy = sup.filter((id) => visible(id) !== null);
      withheld = supersededBy.length < sup.length;
      /* D-443: ONE json_each value — a question's successors are bounded by no cap (D-36). */
      /** @type {{m: string | null} | null} */
      const when = this.#one(
        `SELECT MAX(last_updated) AS m FROM bundles WHERE bundle_id IN (SELECT value FROM json_each(?))`,
        JSON.stringify(sup));
      causes.push({ source: "supersession", since: (when && when.m) || row.last_updated,
                    detail: `${targetId} has been superseded. The question it asked is carried forward by `
                          + `what supersedes it, and a leg naming ${targetId} was not re-pointed by that `
                          + `act — nothing here re-points it for you.` });
    }
    /* THE LIFECYCLE ARMS (D-5), off the target's own state pair; the reversible acts RAISE rather than refuse. */
    if (row.current_state === "deferred")
      causes.push({ source: "deferred", since: row.last_updated,
                    detail: localize("reevaluation.index.targetid_has_been_set_down", "{targetId} has been set down. It is reversible and the team may pick it back up, and until it does, a claim resting on it rests on a question nobody is working.", { targetId: String(targetId) }) });
    else if (row.current_state === "dismissed")
      causes.push({ source: "dismissed", since: row.last_updated,
                    detail: `${targetId} was abandoned. A claim resting on it names a question that will `
                          + `not be answered.` });
    /* CASE-4 / DEC-72: `concluded` joins the prior states that mean "reopened". `concluded -> open` is refused by
       reopen for every finding that is not a case member, so a document at `open` with `prior_state: concluded` can
       only have got there by a case member being picked back up. */
    else if (row.current_state === "open"
             && ((row.prior_state !== null && REOPENABLE_FROM.includes(row.prior_state)) || row.prior_state === "concluded"))
      causes.push({ source: "reopened", since: row.last_updated,
                    detail: `${targetId} was picked back up from ${row.prior_state}. What it concluded is `
                          + `being worked again, which is a reason to look at what rests on it.` });
    /* R16: §5.4's cascade events, each a fact the record states about the target (the obligation is derived on read,
       never a flag a cascade sets). */
    const type = normalizeType(row.object_type);
    const own = reg ? reg[targetId] : undefined;
    const fm = type === "information" || (reg && own && (own.latest ?? 0) > 0)
      ? this.#frontmatterOf(targetId) : null;
    if (type === "information" && fm && (fm.source_status === "modified" || fm.source_status === "removed"))
      causes.push({ source: "source_status", since: row.last_updated,
                    detail: fm.source_status === "removed"
                      ? `the source of ${targetId} no longer serves it (source_status: removed). What a claim quotes `
                        + `from it can no longer be checked against the source.`
                      : `the source of ${targetId} has changed since it was captured (source_status: modified); both `
                        + `versions are kept, and a claim resting on it rests on the earlier one.` });
    /* N457: a project's work product is its case editions (DEC-72), read through R26's registration and promotion's
       fact; no document field is read for it (`workproduct_state` is retired, K899 (3)). A case edition withdrawn on its
       docket raises it too, read through R30's registration (DEC-116 item 7). */
    if (type === "project") causes.push(...wp.of(targetId), ...this.#withdrawnProject(targetId, dk));
    const ann = this.#addressedAnnotation(targetId);
    if (ann)
      causes.push({ source: "annotation", since: ann.at,
                    detail: `an annotation on ${targetId} was addressed with a substantive change (${ann.id}). What `
                          + `a claim took from it may have changed with it.` });
    /* THE EDITION ARM is per LEG (it depends on which edition the leg named), so what is computed here is the target's
       latest edition: the greater of what has been RATIFIED and what the working document now says, both reported so
       neither is implied. The document is read only where it could carry an edition at all (a ratified one exists). */
    const entry = reg ? reg[targetId] : null;
    const latestRatified = entry && Number.isFinite(Number(entry.latest)) ? Number(entry.latest) : 0;
    const authored = latestRatified > 0 && fm && typeof fm.edition === "number" && Number.isInteger(fm.edition) ? fm.edition : 0;
    const latest = Math.max(latestRatified, authored);
    const edition = latest > 1 ? { latest, latest_ratified: latestRatified, since: row.last_updated } : null;
    if (!causes.length && !edition) return null;
    const moved = { held: true, state: row.current_state, object_type: row.object_type, causes, edition, withheld,
                    ...(supersededBy && supersededBy.length ? { superseded_by: supersededBy } : {}) };
    return moved;
  }

  /** R16 (N457, K901): the `wp_retraction` causes, read once per answer. A project's work product is a case it owns
   *  (DEC-72); the cause stands on the project when such a case has a ratified edition superseded by a later ratified
   *  one (a correction is a new edition, publication R24), one cause per case, `since` the latest edition's
   *  ratification. The cases and their owning project come through R26's registration (`cases`, `parts`' `project`),
   *  their editions through promotion's fact `publishedCaseRegistry`, never a later module's service (P4). A withdrawn
   *  edition is R30's half of the cause (`#withdrawnProject`), read through the docket's registration. Answers `{of(project), flags()}`: `of` the causes
   *  on one project, the cases paged through on its first call; `flags` what the answer states when the read could not
   *  be made (R21): `case_parts_absent` with none registered, `work_products_read: false` when a read failed. */
  /** @returns {WorkProducts} */
  #workProducts() {
    /** @type {{asked: boolean, absent: boolean, read: boolean, owned: Map<string, string[]> | null, causes: Map<string, Cause[]>}} */
    const state = { asked: false, absent: false, read: true, owned: null, causes: new Map(/** @type {[string, Cause[]][]} */ ([])) };
    /** @param {CasePartsRegistration} reg @returns {Map<string, string[]>} */
    const owned = (reg) => {
      /** @type {Map<string, string[]>} */
      const byProject = new Map(/** @type {[string, string[]][]} */ ([]));
      let after = "";
      for (;;) {
        /** @type {CasesPage | null | undefined} */
        let page = null;
        try { page = reg.cases({ after, limit: WORK_PRODUCT_CASES_PAGE }); } catch { page = null; }
        if (!page || !Array.isArray(page.cases)) { state.read = false; break; }
        const ids = page.cases.filter((c) => typeof c === "string" && c);
        for (const id of ids) {
          /** @type {CaseParts | null | undefined} */
          let a = null;
          try { a = reg.parts({ case: id }); } catch { a = null; }
          if (!a) { state.read = false; continue; }
          /* a case with no ratified edition answers a refusal: it owns no edition yet, so it is no work product */
          const project = a.ok === false ? null : str(a.project);
          if (!project) continue;
          const list = listOf(byProject, project);
          if (!list.includes(id)) list.push(id);
        }
        const next = typeof page.cursor === "string" ? page.cursor : null;
        if (!ids.length || next === null || next <= after) break;
        after = next;
      }
      return byProject;
    };
    /** @param {string} project @returns {Cause[]} */
    const of = (project) => {
      state.asked = true;
      if (state.causes.has(project)) return held(state.causes, project);
      const reg = this.#caseParts;
      if (!reg) { state.absent = true; return []; }
      if (!state.owned) state.owned = owned(reg);
      const ids = [...(state.owned.get(project) || [])].sort();
      /** @type {Cause[]} */
      const out = [];
      if (ids.length) {
        const f = this.promotion.fact("publishedCaseRegistry", ids);
        const read = f && f.ok ? /** @type {CaseRegistry | null | undefined} the published cases' editions, as the fact answers them */ (f.value) : null;
        const value = read && typeof read === "object" ? read : null;
        if (!value) state.read = false;
        for (const id of value ? ids : []) {
          const e = value ? value[id] : undefined;
          const eds = (e && e.editions && typeof e.editions === "object" ? Object.values(e.editions) : [])
            .flatMap((x) => (x && Number.isInteger(Number(x.edition)) && typeof x.ratified_at === "string" && x.ratified_at
              ? [{ edition: x.edition, ratified_at: x.ratified_at }] : []))
            .sort((x, y) => Number(x.edition) - Number(y.edition));
          if (eds.length < 2) continue;
          const latest = nth(eds, eds.length - 1), prior = nth(eds, eds.length - 2);
          out.push({ source: "wp_retraction", since: latest.ratified_at, case: id, edition: Number(latest.edition),
                     superseded_edition: Number(prior.edition),
                     detail: `case ${id}, a work product of ${project}, was corrected: its ratified edition `
                       + `${Number(prior.edition)} is superseded by edition ${Number(latest.edition)}, ratified at `
                       + `${latest.ratified_at}. Edition ${Number(prior.edition)} keeps answering as it was signed, and what `
                       + `a claim took from the work product may no longer be what its authors stand behind.` });
        }
      }
      state.causes.set(project, out);
      return out;
    };
    /** @returns {WorkProductFlags} */
    const flags = () => !state.asked ? {} : {
      ...(state.absent ? { case_parts_absent: true, case_parts_why: CASE_PARTS_ABSENT } : {}),
      ...(state.read ? {} : { work_products_read: false, work_products_why: WORK_PRODUCTS_UNREAD }) };
    return { of, flags };
  }

  /** R30: the docket as one answer reads it, through the registration `docket` fills (its R13): every withdrawal and
   *  every contesting record entry, each paged through once, on first use. A withdrawal is `{case, project, editions,
   *  findings: [{bundle_id, sha, edition}], at, seq, entry}` (`findings` each member finding of each withdrawn edition at
   *  its pin; `at` the signing instant); a contesting entry `{case, edition, findings: [{bundle_id, sha}], at, entry}`
   *  (`at` the filing instant). An entry naming no `entry` is named `<case>#<seq>`. Answers `{get(), flags()}`: `get`
   *  the read (`byProject`, `pinned` and `contested` keyed by project and finding, `entries` by `<kind>\0<entry>`);
   *  `flags` what the answer states when nothing is registered (`docket_absent`) or a page could not be read
   *  (`docket_read: false`), R21. */
  /** @returns {DocketReader} */
  #docket() {
    /** @type {DocketRead | null} */
    let read = null;
    /** @returns {DocketRead} */
    const get = () => {
      if (read) return read;
      const reg = this.#docketReg;
      /** @type {DocketRead} */
      const d = { absent: !reg, ok: true, byProject: new Map(/** @type {[string, DocketWithdrawal[]][]} */ ([])),
                  pinned: new Map(/** @type {[string, {w: DocketWithdrawal, f: DocketPin}[]][]} */ ([])),
                  contested: new Map(/** @type {[string, DocketContest[]][]} */ ([])),
                  entries: new Map(/** @type {[string, DocketWithdrawal | DocketContest][]} */ ([])) };
      read = d;
      if (!reg) return read;
      /** @param {DocketPageFn} fn @param {"withdrawals" | "contested"} key @returns {DocketEntryRead[]} */
      const pageAll = (fn, key) => {
        /** @type {DocketEntryRead[]} */
        const items = [];
        /** @type {Set<string>} */
        const seen = new Set();
        let after = "";
        for (;;) {
          /** @type {DocketPage | null | undefined} */
          let page = null;
          try { page = fn({ after, limit: DOCKET_PAGE }); } catch { page = null; }
          const list = page ? page[key] : undefined;
          if (!page || !Array.isArray(list)) { d.ok = false; break; }
          items.push(...list.filter((x) => x && typeof x === "object"));
          const next = typeof page.cursor === "string" ? page.cursor : null;
          if (!list.length || next === null || seen.has(next)) break;
          seen.add(next);
          after = next;
        }
        return items;
      };
      /** @template V @param {Map<string, V[]>} map @param {string} k @param {V} v @returns {void} */
      const push = (map, k, v) => { listOf(map, k).push(v); };
      /** @param {unknown} v @returns {number | null} */
      const int = (v) => (Number.isInteger(Number(v)) && v !== null && v !== "" ? Number(v) : null);
      /** @param {DocketEntryRead} x @param {string | null} c @returns {string | null} */
      const named = (x, c) => str(x.entry) ?? (x.seq != null ? `${c}#${x.seq}` : null);
      /** @param {DocketEntryRead} x @returns {DocketPin[]} */
      const pins = (x) => (Array.isArray(x.findings) ? x.findings : []).map((f) => ({
        bundle_id: f ? str(f.bundle_id) : null, sha: f ? str(f.sha) : null, edition: f ? int(f.edition) : null }))
        .flatMap((f) => (f.bundle_id && f.sha ? [{ bundle_id: f.bundle_id, sha: f.sha, edition: f.edition }] : []));
      for (const x of pageAll(reg.withdrawals, "withdrawals")) {
        const c = str(x.case), entry = named(x, c), at = str(x.at);
        if (!c || !entry) { d.ok = false; continue; }
        const editions = [...new Set((Array.isArray(x.editions) ? x.editions : [x.editions]).map(int).filter((e) => e !== null))]
          .sort((a, b) => a - b);
        /** @type {DocketWithdrawal} */
        const w = { kind: "withdrawal", case: c, project: str(x.project), editions, at, seq: x.seq ?? null, entry,
                    findings: pins(x) };
        d.entries.set(`withdrawal\u0000${entry}`, w);
        if (w.project) push(d.byProject, w.project, w);
        for (const f of w.findings) push(d.pinned, f.bundle_id, { w, f });
      }
      for (const x of pageAll(reg.contested, "contested")) {
        const c = str(x.case), entry = named(x, c), at = str(x.at);
        if (!c || !entry) { d.ok = false; continue; }
        /** @type {DocketContest} */
        const e = { kind: "contested", case: c, edition: int(x.edition), at, entry, findings: pins(x) };
        d.entries.set(`contested\u0000${entry}`, e);
        for (const id of new Set(e.findings.map((f) => f.bundle_id))) push(d.contested, id, e);
      }
      return read;
    };
    /** @returns {DocketFlags} */
    const flags = () => {
      const d = get();
      return { ...(d.absent ? { docket_absent: true, docket_why: DOCKET_ABSENT } : {}),
               ...(d.ok ? {} : { docket_read: false, docket_read_why: DOCKET_UNREAD }) };
    };
    return { get, flags };
  }

  /** R16 (N520; DEC-116 item 7): the `wp_retraction` causes a project carries for each withdrawal of an edition of a case
   *  it owns, the owning project as the docket names it, `since` the signing instant, `detail` naming the case, the
   *  edition or editions withdrawn and the entry. None while nothing is registered (the answer says so). */
  /** @param {string} project @param {DocketReader} dk @returns {Cause[]} */
  #withdrawnProject(project, dk) {
    return (dk.get().byProject.get(project) || []).map(/** @returns {Cause} */ (w) => ({
      source: "wp_retraction", since: w.at, case: w.case, withdrawn_editions: w.editions, entry: w.entry,
      detail: `case ${w.case}, a work product of ${project}, was withdrawn on its docket: `
        + `${w.editions.length === 1 ? `edition ${w.editions[0]}` : `editions ${w.editions.join(", ")}`} `
        + `(entry ${w.entry}, signed at ${w.at}). The edition keeps answering as it was signed, and its authors no longer `
        + `stand behind it; what a claim took from the work product is worth a second look.` }));
  }

  /** R30 (a): the `withdrawal` causes on `legs` (`inquiry_basis` rows), for a viewer's visible dependents. A live leg
   *  (R7) carries one per withdrawal pinning its target, a member finding of the withdrawn edition, at the sha the leg
   *  rests on: the edition of the finding the leg names (`target_edition`), published with that `bundle_sha`
   *  (`publishedRegistry`), or, naming none, the finding's live head at that sha. `only` keeps one entry's. Answers
   *  `{byPair}` keyed `<dependent>\0<target>`, each list in (ord, entry) order. Reads only; regrades nothing (R19). */
  /** @param {BasisLeg[]} legs @param {Visible} visible @param {DocketReader} dk @param {string | null} [only]
   *  @returns {{byPair: Map<string, (Cause & {ord: number, entry: string})[]>}} */
  #withdrawn(legs, visible, dk, only = null) {
    /** @type {Map<string, (Cause & {ord: number, entry: string})[]>} */
    const byPair = new Map(/** @type {[string, (Cause & {ord: number, entry: string})[]][]} */ ([]));
    const pinned = dk.get().pinned;
    if (!pinned.size) return { byPair };
    const rows = legs.filter((l) => l && l.bundle_id && pinned.has(l.target_id) && visible(l.bundle_id) !== null);
    if (!rows.length) return { byPair };
    const targets = [...new Set(rows.map((l) => l.target_id))];
    const reg = this.#registry(targets) || {};
    /** @type {Map<string, string | null>} */
    const heads = new Map(/** @type {[string, string | null][]} */ ([]));
    /** @param {string} id @returns {string | null | undefined} */
    const headOf = (id) => {
      if (!heads.has(id)) { const h = attempt(() => this.record.head(id), null); heads.set(id, h ? h.bundleSha ?? null : null); }
      return heads.get(id);
    };
    /** @type {Map<string, FrontMap[]>} */
    const fms = new Map(/** @type {[string, FrontMap[]][]} */ ([]));
    /** @param {BasisLeg} l @returns {number | null} */
    const citedOf = (l) => {
      if (!fms.has(l.bundle_id)) fms.set(l.bundle_id, this.#basisFrontmatter(this.#frontmatterOf(l.bundle_id)));
      const leg = held(fms, l.bundle_id)[l.ord];
      return leg && leg.target === l.target_id && leg.target_edition != null ? Number(leg.target_edition) : null;
    };
    /** @type {{l: BasisLeg, w: DocketWithdrawal, f: DocketPin, cited: number | null}[]} */
    const hits = [];
    for (const l of rows) {
      const cited = citedOf(l);
      const at = cited === null ? headOf(l.target_id)
        : reg[l.target_id]?.editions?.[String(cited)]?.bundle_sha ?? null;
      if (!at) continue;
      for (const { w, f } of held(pinned, l.target_id))
        if (f.sha === at && (!only || w.entry === only)) hits.push({ l, w, f, cited });
    }
    if (!hits.length) return { byPair };
    const live = this.#liveOn(hits.map((h) => h.l.target_id));
    for (const { l, w, f, cited } of hits) {
      const x = held(live, l.target_id).get(`${l.bundle_id}\u0000${l.ord}`);
      if (!x) continue;
      const pk = `${l.bundle_id}\u0000${l.target_id}`;
      const list = listOf(byPair, pk);
      if (list.some((c) => c.ord === l.ord && c.entry === w.entry)) continue;
      list.push({
        source: "withdrawal", since: w.at, ord: l.ord, role: x.role ?? null, state: x.state ?? null, case: w.case,
        edition: f.edition, withdrawn_editions: w.editions, entry: w.entry, finding: l.target_id, sha: f.sha,
        cited_edition: cited,
        detail: `this leg rests on ${l.target_id} at ${f.sha.slice(0, 12)}, a member finding of case ${w.case}`
          + `${f.edition != null ? ` edition ${f.edition}` : ""}, which was withdrawn on its docket (entry ${w.entry}, `
          + `signed at ${w.at}). The finding keeps answering as it was signed and the leg's grade is unchanged; whether `
          + `this finding still stands is the members' to decide.` });
    }
    for (const list of byPair.values())
      list.sort((a, b) => (a.ord - b.ord) || (a.entry < b.entry ? -1 : a.entry > b.entry ? 1 : 0));
    return { byPair };
  }

  /** R30 (b): the `contested` causes a member finding carries, one per contesting record entry naming an edition it is
   *  a member of, `since` the filing instant, in entry order. Its own target, as R17's `weakened` is. Reads only. */
  /** @param {string} finding @param {DocketReader} dk @param {string | null} [only] @returns {(Cause & {entry: string})[]} */
  #contestedOn(finding, dk, only = null) {
    return (dk.get().contested.get(finding) || []).filter((e) => !only || e.entry === only)
      .map(/** @returns {Cause & {entry: string}} */ (e) => ({
        source: "contested", since: e.at, case: e.case, edition: e.edition, entry: e.entry,
        detail: `${finding} is a member finding of case ${e.case}${e.edition != null ? ` edition ${e.edition}` : ""}, `
          + `and a response filed on its docket contests that edition (entry ${e.entry}, filed at ${e.at}). Nothing `
          + `was moved and no entry is evidence; whether this finding still stands is the members' to decide.` }))
      .sort((a, b) => (a.entry < b.entry ? -1 : a.entry > b.entry ? 1 : 0));
  }

  /** R31 (DEC-96 item 1): accepted work's withdrawals as one answer reads them, through `accepted-work`'s
   *  `acceptanceWithdrawals` (its R2), paged through each `cursor` to null on first use. A withdrawal is `{withdrawal,
   *  import, edition, refs, at}`. Answers `{get(), flags()}`: `get` the read (`byRefEdition` keyed `<ref>\0<edition>`,
   *  `entries` by withdrawal id); `flags` what the answer states when nothing is registered (`accepted_work_absent`) or a
   *  page could not be read (`acceptance_read: false`), R21. */
  /** @returns {AcceptedReader} */
  #accepted() {
    /** @type {AcceptedRead | null} */
    let read = null;
    /** @returns {AcceptedRead} */
    const get = () => {
      if (read) return read;
      /** @type {AcceptedRead} */
      const r = { absent: false, ok: true, byRefEdition: new Map(/** @type {[string, AcceptanceWithdrawal[]][]} */ ([])),
                  entries: new Map(/** @type {[string, AcceptanceWithdrawal][]} */ ([])) };
      read = r;
      /** @type {Set<string>} */
      const seen = new Set();
      let after = "";
      for (;;) {
        /** @type {WithdrawalsPage | AcceptedWorkAbsent | AcceptedWorkUnreadable | null} */
        let page = null;
        try { page = this.acceptedWork.acceptanceWithdrawals({ after, limit: ACCEPTANCE_PAGE }); } catch { page = null; }
        if (page && typeof page === "object" && "absent" in page && page.absent === true) { r.absent = true; break; }
        if (!page || !(typeof page === "object" && "withdrawals" in page) || !Array.isArray(page.withdrawals)) { r.ok = false; break; }
        for (const x of page.withdrawals) {
          const id = x && typeof x === "object" ? str(x.withdrawal) : null;
          const edition = x && typeof x.edition === "number" && Number.isInteger(x.edition) && x.edition > 0 ? x.edition : null;
          if (!id || edition === null) { r.ok = false; continue; }
          /** @type {AcceptanceWithdrawal} */
          const w = { withdrawal: id, import: str(x.import), edition, at: str(x.at),
                      refs: [...new Set((Array.isArray(x.refs) ? x.refs : []).map(str).flatMap((v) => (v !== null && isRef(v) ? [v] : [])))].sort() };
          r.entries.set(id, w);
          for (const ref of w.refs) {
            const k = `${ref}\u0000${edition}`;
            listOf(r.byRefEdition, k).push(w);
          }
        }
        const next = typeof page.cursor === "string" ? page.cursor : null;
        if (!page.withdrawals.length || next === null || seen.has(next)) break;
        seen.add(next);
        after = next;
      }
      return read;
    };
    /** @returns {AcceptedFlags} */
    const flags = () => {
      const a = get();
      return { ...(a.absent ? { accepted_work_absent: true, accepted_work_why: ACCEPTED_WORK_ABSENT_WHY } : {}),
               ...(a.ok ? {} : { acceptance_read: false, acceptance_read_why: ACCEPTANCE_UNREAD }) };
    };
    return { get, flags };
  }

  /* R1, R31: the edition each leg on a ref names (`target_edition`, authored on the leg and not projected), keyed
     `<bundle>\0<ord>`; a leg whose document no longer names that target there names none. */
  /** @param {BasisLeg[]} legs @returns {Map<string, number | null>} */
  #citedEditions(legs) {
    /** @type {Map<string, FrontMap[]>} */
    const fms = new Map(/** @type {[string, FrontMap[]][]} */ ([]));
    /** @type {Map<string, number | null>} */
    const out = new Map(/** @type {[string, number | null][]} */ ([]));
    for (const l of legs) {
      if (!fms.has(l.bundle_id)) fms.set(l.bundle_id, this.#basisFrontmatter(this.#frontmatterOf(l.bundle_id)));
      const leg = held(fms, l.bundle_id)[l.ord];
      const e = leg && typeof leg.target === "string" && leg.target.trim() === l.target_id ? Number(leg.target_edition) : NaN;
      out.set(`${l.bundle_id}\u0000${l.ord}`, Number.isInteger(e) && e > 0 ? e : null);
    }
    return out;
  }

  /** R1 (N522): whether a viewer may see an imported finding reference: `accepted-work.acceptedFinding` answers a
   *  finding at some edition a leg on it names. Answers `{seen(ref), flags()}`: `seen` true or false, memoised for the
   *  answer; a machine credential is not filtered, as for a bundle; with nothing registered, or the read unreadable,
   *  the ref is not seen (whether it may be cannot be read, R20). `flags` states `accepted_work_absent` when nothing is
   *  registered, and a failed read nothing more (R1, R20; K1312). */
  /** @param {unknown} viewer @returns {RefSeer} */
  #refSeer(viewer) {
    const g = viewerPredicate(viewer);
    /** @type {Map<unknown, boolean>} */
    const memo = new Map(/** @type {[unknown, boolean][]} */ ([]));
    const state = { absent: false };
    /** @param {unknown} ref @returns {boolean} */
    const seen = (ref) => {
      if (!isRef(ref)) return false;
      if (g.scope === "member") return true;
      if (g.scope === "DENY") return false;
      if (memo.has(ref)) return held(memo, ref);
      /** @type {BasisLeg[]} */
      const legs = this.#rows(`SELECT bundle_id, ord, target_id FROM inquiry_basis WHERE target_id = ? ORDER BY bundle_id, ord`, ref);
      const editions = [...new Set([...this.#citedEditions(legs).values()].filter((e) => e !== null))].sort((a, b) => a - b);
      let ok = false;
      for (const edition of editions) {
        /** @type {AcceptedWorkAbsent | AcceptedWorkUnreadable | AcceptedFinding | {unreadable: true} | null} */
        let a = null;
        try { a = this.acceptedWork.acceptedFinding({ ref, edition, viewer }); } catch { a = { unreadable: true }; }
        if (a && typeof a === "object" && "absent" in a && a.absent === true) { state.absent = true; break; }
        if (a && typeof a === "object" && "unreadable" in a && a.unreadable === true) continue;
        if (a && typeof a === "object") { ok = true; break; }
      }
      memo.set(ref, ok);
      return ok;
    };
    /** @returns {AcceptedFlags} */
    const flags = () => (state.absent ? { accepted_work_absent: true, accepted_work_why: ACCEPTED_WORK_ABSENT_WHY } : {});
    return { seen, flags };
  }

  /** R31 (DEC-96 item 1): the `acceptance` causes on `legs` (`inquiry_basis` rows), for a viewer's visible dependents.
   *  A live leg (R7) on an imported finding reference carries one per withdrawal naming that ref at the edition the leg
   *  names, `since` the withdrawal's instant, `detail` the source group, case and edition (read through
   *  `acceptedFinding`; null where it answers none) and the withdrawal. A read path asks for its `viewer`, a viewer never
   *  sent asked as nobody, so an import's group and case read null to whom `case-import` R4, R16 do not show them; the
   *  telling (`plane`) asks with no viewer, the plane reading for itself (N531). `only` keeps one withdrawal's. Answers
   *  `{byPair}` keyed `<dependent>\0<target>`, each list in (ord, withdrawal) order. Reads only; regrades nothing (R19). */
  /** @param {BasisLeg[]} legs @param {Visible} visible @param {AcceptedReader} aw @param {unknown} viewer
   *  @param {string | null} [only] @param {{plane?: boolean}} [how]
   *  @returns {{byPair: Map<string, (Cause & {ord: number, withdrawal: string})[]>}} */
  #acceptanceOn(legs, visible, aw, viewer, only = null, { plane = false } = {}) {
    const asking = plane ? null : (viewer ?? "");
    /** @type {Map<string, (Cause & {ord: number, withdrawal: string})[]>} */
    const byPair = new Map(/** @type {[string, (Cause & {ord: number, withdrawal: string})[]][]} */ ([]));
    const index = aw.get().byRefEdition;
    if (!index.size) return { byPair };
    const rows = legs.filter((l) => l && l.bundle_id && isRef(l.target_id) && visible(l.bundle_id) !== null);
    if (!rows.length) return { byPair };
    const cited = this.#citedEditions(rows);
    /** @type {{l: BasisLeg, w: AcceptanceWithdrawal, edition: number}[]} */
    const hits = [];
    for (const l of rows) {
      const edition = held(cited, `${l.bundle_id}\u0000${l.ord}`);
      if (edition === null) continue;
      for (const w of index.get(`${l.target_id}\u0000${edition}`) || [])
        if (!only || w.withdrawal === only) hits.push({ l, w, edition });
    }
    if (!hits.length) return { byPair };
    const live = this.#liveOn(hits.map((h) => h.l.target_id));
    /** @type {Map<string, {group: string | null, case: string | null}>} */
    const source = new Map(/** @type {[string, {group: string | null, case: string | null}][]} */ ([]));
    /** @param {string} ref @param {number} edition @returns {{group: string | null, case: string | null}} */
    const sourceOf = (ref, edition) => {
      const k = `${ref}\u0000${edition}`;
      if (!source.has(k)) {
        /** @type {AcceptedWorkAbsent | AcceptedWorkUnreadable | AcceptedFinding | null} */
        let a = null;
        try { a = this.acceptedWork.acceptedFinding({ ref, edition, viewer: asking }); } catch { a = null; }
        source.set(k, a && typeof a === "object" && !("absent" in a && a.absent) && !("unreadable" in a && a.unreadable)
          ? { group: str("group" in a ? a.group : undefined), case: str("case" in a ? a.case : undefined) } : { group: null, case: null });
      }
      return held(source, k);
    };
    for (const { l, w, edition } of hits) {
      const x = held(live, l.target_id).get(`${l.bundle_id}\u0000${l.ord}`);
      if (!x) continue;
      const pk = `${l.bundle_id}\u0000${l.target_id}`;
      const list = listOf(byPair, pk);
      if (list.some((c) => c.ord === l.ord && c.withdrawal === w.withdrawal)) continue;
      const s = sourceOf(l.target_id, edition);
      list.push({
        source: "acceptance", since: w.at, ord: l.ord, role: x.role ?? null, state: x.state ?? null, ref: l.target_id,
        edition, withdrawal: w.withdrawal, import: w.import, group: s.group, case: s.case,
        detail: localize("reevaluation.index.this_leg_rests_on_another", "this leg rests on another team's finding {target_id} at edition {edition}{v1}{v2}, and this team's acceptance of that edition was withdrawn ({withdrawal}{v3}). The finding keeps answering as that team published it and the leg is unchanged; whether this finding still stands is the members' to decide.", { target_id: String(l.target_id), edition: String(edition), v1: String(s.case ? `, of case ${s.case}` : ""), v2: String(s.group ? ` by ${s.group}` : ""), withdrawal: String(w.withdrawal), v3: String(w.at ? `, at ${w.at}` : "") }) });
    }
    for (const list of byPair.values())
      list.sort((a, b) => (a.ord - b.ord) || (a.withdrawal < b.withdrawal ? -1 : a.withdrawal > b.withdrawal ? 1 : 0));
    return { byPair };
  }

  /** R33 (DEC-101 (3); DEC-116 item 8): the cited cases' publisher moves as one answer reads them, through
   *  `accepted-work`'s `publisherMoves` (its R8), paged through each `cursor` to null on first use, in the order this copy
   *  recorded them. A move is `{move, import, group, case, kind, edition, seq, date, at, what_changed, reason, key_listed,
   *  taken_back}`, `kind` `edition` or `withdrawal` (no other entry is a move, K1366 F1), `edition` a number or `all`.
   *  Answers `{get(), flags()}`: `get` the read (`byImport` keyed by import, each list in recorded order; `entries` by
   *  move id; `order` each move's place); `flags` what the answer states when nothing is registered
   *  (`accepted_work_absent`) or a page could not be read (`accepted_work_unreadable`), R21. */
  /** @returns {MovesReader} */
  #publisherMoves() {
    /** @type {MovesRead | null} */
    let read = null;
    /** @returns {MovesRead} */
    const get = () => {
      if (read) return read;
      /** @type {MovesRead} */
      const r = { absent: false, ok: true, byImport: new Map(/** @type {[string, Move[]][]} */ ([])),
                  entries: new Map(/** @type {[string, Move][]} */ ([])), order: new Map(/** @type {[string, number][]} */ ([])) };
      read = r;
      /** @type {Set<string>} */
      const seen = new Set();
      let after = "";
      for (;;) {
        /** @type {AcceptedWorkAbsent | AcceptedWorkUnreadable | MovesPage | null} */
        let page = null;
        try { page = this.acceptedWork.publisherMoves({ after, limit: MOVES_PAGE }); } catch { page = null; }
        if (page && typeof page === "object" && "absent" in page && page.absent === true) { r.absent = true; break; }
        if (!page || !(typeof page === "object" && "moves" in page) || !Array.isArray(page.moves)) { r.ok = false; break; }
        for (const x of page.moves) {
          const m = x && typeof x === "object" ? moveOf(x) : null;
          if (!m) { r.ok = false; continue; }
          if (r.entries.has(m.move)) continue;
          r.order.set(m.move, r.order.size);
          r.entries.set(m.move, m);
          listOf(r.byImport, m.import).push(m);
        }
        const next = typeof page.cursor === "string" ? page.cursor : null;
        if (!page.moves.length || next === null || seen.has(next)) break;
        seen.add(next);
        after = next;
      }
      return read;
    };
    /** @returns {MovesFlags} */
    const flags = () => {
      const m = get();
      /* nothing registered at all is said as R1 and R31 say it; a registration without `moves` is said as its own */
      let whole = false;
      if (m.absent) try { const p = this.acceptedWork.acceptanceWithdrawals({ after: "", limit: 1 }); whole = !!p && typeof p === "object" && "absent" in p && p.absent === true; } catch { whole = false; }
      return { ...(m.absent ? { accepted_work_absent: true, accepted_work_why: whole ? ACCEPTED_WORK_ABSENT_WHY : MOVES_ABSENT_WHY } : {}),
               ...(m.ok ? {} : { accepted_work_unreadable: true, accepted_work_unreadable_why: MOVES_UNREAD }) };
    };
    return { get, flags };
  }

  /** R33: the `cited_case_moved` causes on `legs` (`inquiry_basis` rows), for a viewer's visible dependents. A live leg
   *  (R7) on an imported finding reference at `target_edition` n carries one per move of the same import that is (a) an
   *  `edition` move naming m > n, or (b) a `withdrawal` naming n, or naming `all` at `seq` s unless an `edition` move
   *  naming n has a greater `seq`. `since` is the move's `at`; a move taken back still stands, and its detail says so.
   *  `named(ref)` says whether the group and case may be stated for that ref (R20: a read path states them only to a
   *  viewer the import is answered for; the telling, the plane's own, always). `only` keeps one move's. Answers
   *  `{byPair}` keyed `<dependent>\0<target>`, each list in (ord, move order). Reads only; regrades nothing (R19). */
  /** @param {BasisLeg[]} legs @param {Visible} visible @param {MovesReader} mv @param {(ref: string) => boolean} named
   *  @param {string | null} [only] @returns {{byPair: Map<string, (Cause & {ord: number, move: string})[]>}} */
  #citedMovedOn(legs, visible, mv, named, only = null) {
    /** @type {Map<string, (Cause & {ord: number, move: string})[]>} */
    const byPair = new Map(/** @type {[string, (Cause & {ord: number, move: string})[]][]} */ ([]));
    const { byImport, order } = mv.get();
    if (!byImport.size) return { byPair };
    const rows = legs.filter((l) => l && l.bundle_id && isRef(l.target_id) && visible(l.bundle_id) !== null);
    if (!rows.length) return { byPair };
    const cited = this.#citedEditions(rows);
    /** @type {{l: BasisLeg, m: Move, n: number}[]} */
    const hits = [];
    for (const l of rows) {
      const n = held(cited, `${l.bundle_id}\u0000${l.ord}`);
      if (n === null) continue;
      const moves = byImport.get(there(parseImportedFindingRef(l.target_id)).import.toLowerCase()) || [];
      for (const m of moves) {
        if (only && m.move !== only) continue;
        if (movesCited(m, n, moves)) hits.push({ l, m, n });
      }
    }
    if (!hits.length) return { byPair };
    const live = this.#liveOn(hits.map((h) => h.l.target_id));
    for (const { l, m, n } of hits) {
      const x = held(live, l.target_id).get(`${l.bundle_id}\u0000${l.ord}`);
      if (!x) continue;
      const pk = `${l.bundle_id}\u0000${l.target_id}`;
      const list = listOf(byPair, pk);
      if (list.some((c) => c.ord === l.ord && c.move === m.move)) continue;
      const say = named(l.target_id);
      const group = say ? m.group : null, kase = say ? m.case : null;
      list.push({
        source: CITED_CASE_MOVED, since: m.at, ord: l.ord, role: x.role ?? null, state: x.state ?? null, ref: l.target_id,
        cited_edition: n, move: m.move, import: m.import, group, case: kase, kind: m.kind, edition: m.edition, seq: m.seq,
        date: m.date, ...(m.kind === "edition" ? { what_changed: m.what_changed } : { reason: m.reason }),
        key_listed: m.key_listed, taken_back: m.taken_back,
        detail: movedDetail(l.target_id, n, m, group, kase) });
    }
    for (const list of byPair.values())
      list.sort((a, b) => (a.ord - b.ord) || (held(order, a.move) - held(order, b.move)));
    return { byPair };
  }

  /* R16: the recorded re-evaluations of the (dependent, target) pairs one answer lists, keyed (dependent, target,
     source): the LATEST record of each key, which is the one with the latest `since`, because a record is only written
     for a cause still owed, whose `since` is later than every earlier record's (`recordReevaluation`). So the read is
     one row per key, at most one per cause source per pair, and its `LIMIT` says so (N182 (2)). */
  /** @param {[string, string][]} pairs @returns {Map<string, RecordRow>} */
  #records(pairs) {
    const keys = [...new Map(pairs.map(([d, t]) => [`${d}\u0000${t}`, { d, t }])).values()];
    if (!keys.length) return new Map(/** @type {[string, RecordRow][]} */ ([]));
    /** @type {RecordRow[]} */
    const rows = this.#rows(
      `SELECT dependent, target, source, since, note, author, at FROM reevaluation_records
        WHERE record_id IN (
          SELECT MAX(r.record_id) FROM reevaluation_records r
            JOIN json_each(?) k ON r.dependent = json_extract(k.value, '$.d') AND r.target = json_extract(k.value, '$.t')
           GROUP BY r.dependent, r.target, r.source)
        ORDER BY record_id LIMIT ?`, JSON.stringify(keys), keys.length * CAUSE_SOURCES.length);
    return new Map(rows.map((r) => [`${r.dependent}\u0000${r.target}\u0000${r.source}`, r]));
  }

  /* R16: split one obligation's causes into those still owed and those a member's recorded re-evaluation closed. */
  /** @template {Cause} C @param {string} dependent @param {string} target @param {C[]} causes
   *  @param {Map<string, RecordRow>} records @returns {{open: C[], closed: (C & ClosedFields)[]}} */
  #split(dependent, target, causes, records) {
    /** @type {C[]} */
    const open = [];
    /** @type {(C & ClosedFields)[]} */
    const closed = [];
    for (const c of causes) {
      const r = records.get(`${dependent}\u0000${target}\u0000${c.source}`);
      if (r && notLater(c.since, r.since))
        closed.push({ ...c, closed_by: r.author, closed_at: r.at, note: r.note });
      else open.push(c);
    }
    return { open, closed };
  }

  /* R4: the dependent's pair per axis with its depth bound (`strength.strengthOf`), unaltered. */
  /** @param {string} bundleId @returns {DerivedPair | null} */
  #strengthOf(bundleId) {
    /** @type {StrengthAnswer | null} */
    let s = null;
    try { s = this.strength.strengthOf(bundleId); } catch { s = null; }
    if (!s || s.ok === false) return null;
    return { capture: s.capture, connection: s.connection, testimony: s.testimony, depth_bound: s.depth_bound };
  }

  /** R17: a dependent at a published edition whose derived pair now reads weaker on an axis than that edition's frozen
   *  pair: the cause `weakened`, naming both per axis. Weaker is both graded and the derived letter ranking below the
   *  frozen one; an axis either side leaves ungraded is not compared. Neither pair is altered. */
  /** @param {string} dependent @param {PublishedRegistry | null} reg @returns {Cause | null} */
  #weakened(dependent, reg) {
    const e = reg ? reg[dependent] : null;
    const latest = e && Number(e.latest) > 0 ? Number(e.latest) : 0;
    if (!e || !latest) return null;
    const frozen = e.editions ? e.editions[String(latest)] : null;
    if (!frozen) return null;
    const derived = this.#strengthOf(dependent);
    if (!derived) return null;
    /** @type {WeakenedAxis[]} */
    const axes = [];
    for (const axis of PAIR_AXES) {
      const f = frozen[axis], d = derived[axis];
      if (!f || !d || f.state !== "graded" || d.state !== "graded" || !f.grade || !d.grade) continue;
      if (typeof f.grade !== "string" || typeof d.grade !== "string" || !(f.grade in GRADE_RANK) || !(d.grade in GRADE_RANK)) continue;
      if ((GRADE_RANK[d.grade] ?? 0) < (GRADE_RANK[f.grade] ?? 0))
        axes.push({ axis, frozen: { state: f.state, grade: f.grade }, derived: { state: d.state, grade: d.grade } });
    }
    if (!axes.length) return null;
    return {
      source: "weakened", since: frozen.ratified_at ?? null, edition: latest, axes,
      detail: localize("reevaluation.index.dependent_now_derives_weaker_than", "{dependent} now derives weaker than edition {latest} froze: {map}. The signed edition keeps its own pair and nothing here changes either; a new edition stays the authors' choice (DEC-12, DEC-69).", { dependent: String(dependent), latest: String(latest), map: String(axes.map((a) => `${a.axis} ${a.derived.grade} where the edition says ${a.frozen.grade}`).join("; ")) }),
    };
  }

  /** R27: the `corrected` causes on `legs` (`inquiry_basis` rows: `bundle_id`, `ord`, `target_id`, `content_id`), for a
   *  viewer. A live leg (R7's) carries one per stale mark `contradiction.tensionsOn` answers on a referent the leg rests
   *  on: its content row at that row's capture (a leg or an extent side on the same row, the stale leg's own inquiry
   *  included), and, when its target is an inquiry, each claimed version of that inquiry. A stance side is never marked
   *  stale (contradiction R33, R36 refuse a CORRECTED kind on K5), so none is asked. Answers `{byPair, read}`: `byPair`
   *  keyed `<dependent>\0<target>`, each cause list in (ord, candidate) order; `read` false when a tensions read could
   *  not be made, so no answer reads "none corrected" that did not read it (R21). Reads only. */
  /** @param {BasisLeg[]} legs @param {unknown} viewer @param {Visible} visible @returns {ArmCauses & {read: boolean}} */
  #corrected(legs, viewer, visible) {
    /** @type {Map<string, (Cause & {ord: number, candidate: string})[]>} */
    const byPair = new Map(/** @type {[string, (Cause & {ord: number, candidate: string})[]][]} */ ([]));
    const rows = legs.filter((l) => l && l.bundle_id && l.target_id && visible(l.bundle_id) !== null);
    if (!rows.length) return { byPair, read: true };
    const cids = [...new Set(rows.map((l) => l.content_id).filter(Boolean))];
    /** @type {CaptureRow[]} */
    const capRows = cids.length
      ? this.#rows(`SELECT content_id, capture_sha FROM content WHERE content_id IN (SELECT value FROM json_each(?)) LIMIT ?`,
                   JSON.stringify(cids), cids.length)
      : [];
    const caps = new Map(capRows.flatMap(/** @returns {[string, string][]} */ (r) => (r.capture_sha ? [[r.content_id, r.capture_sha]] : [])));
    const tids = [...new Set(rows.map((l) => l.target_id))];
    /** @type {Map<string, {name: string, ref: string, version: string}[]>} */
    const claims = new Map(/** @type {[string, {name: string, ref: string, version: string}[]][]} */ ([]));
    for (const v of /** @type {ClaimRow[]} */ (this.#rows(
      `SELECT bundle_id, name, claim FROM inquiry_basis_versions
        WHERE bundle_id IN (SELECT value FROM json_each(?)) AND claim IS NOT NULL AND claim <> ''
        ORDER BY bundle_id, name`, JSON.stringify(tids)))) {
      listOf(claims, v.bundle_id).push({ name: v.name, ref: `${v.bundle_id}|${v.name}`, version: sha256HexSync(String(v.claim)) });
    }
    /* Each referent asked once, in chunks of contradiction's own bound (its R27, C-60.3). */
    /** @param {string} ref @param {string} version @returns {string} */
    const key = (ref, version) => `${ref}\u0000${version}`;
    /** @type {Map<string, {ref: string, version: string}>} */
    const asked = new Map(/** @type {[string, {ref: string, version: string}][]} */ ([]));
    for (const [cid, cap] of caps) asked.set(key(cid, cap), { ref: cid, version: cap });
    for (const list of claims.values()) for (const c of list) asked.set(key(c.ref, c.version), { ref: c.ref, version: c.version });
    /** @type {Map<string, Mark[]>} */
    const stale = new Map(/** @type {[string, Mark[]][]} */ ([]));
    let read = true;
    const all = [...asked.entries()];
    for (let i = 0; i < all.length; i += TENSIONS_REFERENTS_MAX) {
      const chunk = all.slice(i, i + TENSIONS_REFERENTS_MAX);
      const t = attempt(() => this.contradiction.tensionsOn({ referents: chunk.map(([, r]) => r), viewer }), null);
      if (!t || t.ok !== true || t.undetermined || !Array.isArray(t.referents) || t.referents.length !== chunk.length) {
        read = false; continue;
      }
      const referents = t.referents;
      chunk.forEach(([k], j) => {
        const r = referents[j];
        /** @type {Mark[]} */
        const marks = (r && Array.isArray(r.marks) ? r.marks : [])
          .filter((m) => m && m.mark === "stale" && m.candidate);
        if (marks.length) stale.set(k, marks);
      });
    }
    if (!stale.size) return { byPair, read };
    /* Only a LIVE leg rests on anything (R7): a divided citer and a severed leg carry no cause. Asked only of the
       targets a stale side was found under. */
    /** @param {BasisLeg} l @returns {{m: Mark, side: CorrectedSide}[]} */
    const hitOn = (l) => {
      /** @type {{m: Mark, side: CorrectedSide}[]} */
      const out = [];
      const cap = l.content_id ? caps.get(l.content_id) : null;
      if (l.content_id && cap) for (const m of stale.get(key(l.content_id, cap)) || [])
        out.push({ m, side: { on: "content", content_id: l.content_id, capture_sha: cap } });
      for (const c of claims.get(l.target_id) || [])
        for (const m of stale.get(key(c.ref, c.version)) || [])
          out.push({ m, side: { on: "claim", inquiry: l.target_id, version: c.name } });
      return out;
    };
    const hits = rows.map((l) => ({ l, found: hitOn(l) })).filter((h) => h.found.length);
    /** @type {Map<string, Set<string>>} */
    const live = new Map(/** @type {[string, Set<string>][]} */ ([]));
    for (const t of new Set(hits.map((h) => h.l.target_id))) {
      /** @type {LiveLegs | null} */
      let r = null;
      try { r = this.inquiry.restsOnLive(t); } catch { r = null; }
      live.set(t, new Set((r && Array.isArray(r.all) ? r.all : []).map((x) => `${x.bundle_id}\u0000${x.ord}`)));
    }
    for (const { l, found } of hits) {
      if (!held(live, l.target_id).has(`${l.bundle_id}\u0000${l.ord}`)) continue;
      const pk = `${l.bundle_id}\u0000${l.target_id}`;
      const list = listOf(byPair, pk);
      for (const { m: mark, side } of found) {
        const m = markRead(mark);
        const what = side.on === "content"
          ? word("reevaluation.passage_leg_rests", { content_id: String(side.content_id), capture_sha: String(side.capture_sha.slice(0, 12)) })
          : word("reevaluation.claim_version_leg", { inquiry: String(side.inquiry), version: String(side.version) });
        list.push({
          source: "corrected", since: m.at ?? null, ord: l.ord, candidate: m.candidate, kind: m.kind ?? null,
          reason: m.reason ?? null, member: m.member ?? null,
          ...(m.inquiry ? { inquiry: m.inquiry } : {}), ...(m.act ? { act: m.act } : {}), side,
          /* N359: a mark carries its marking act's instant (a member's `one_wrong`, or R36's concluding act); only a
             conclusion reached by basis-versions' own door has none, and the mark says why. */
          ...(m.at ? {} : { since_why: localize("reevaluation.index.no_instant_for_mark", "{why}the tensions read states no instant for this mark, and none is invented here", { why: typeof m.why === "string" && m.why ? `${m.why}; ` : "" }) }),
          detail: `${what} was named wrong by a member's resolution of contradiction ${m.candidate}`
            + `${m.reason ? ` (${m.reason})` : ""}. It still resolves and says it was corrected; nothing resting on it `
            + `was moved, and whether this finding still stands is the members' to decide.`,
        });
      }
    }
    for (const list of byPair.values())
      list.sort((a, b) => (a.ord - b.ord) || (a.candidate < b.candidate ? -1 : a.candidate > b.candidate ? 1 : 0));
    return { byPair, read };
  }

  /* R28: the captures each leg rests on, keyed `<bundle>\0<ord>`: its content row's capture (content R45), or, on a
     leg naming no passage, each capture its target registers (provenance's `register`, R48). */
  /** @param {BasisLeg[]} legs @returns {Map<string, string[]>} */
  #legCaptures(legs) {
    /** @type {Map<string, string[]>} */
    const out = new Map(/** @type {[string, string[]][]} */ ([]));
    const cids = [...new Set(legs.map((l) => l.content_id).filter(Boolean))];
    /** @type {CaptureRow[]} */
    const capRows = cids.length
      ? this.#rows(`SELECT content_id, capture_sha FROM content WHERE content_id IN (SELECT value FROM json_each(?)) LIMIT ?`,
                   JSON.stringify(cids), cids.length) : [];
    const byCid = new Map(capRows.flatMap(/** @returns {[string, string][]} */ (r) => (r.capture_sha ? [[r.content_id, r.capture_sha]] : [])));
    const whole = [...new Set(legs.filter((l) => !l.content_id).map((l) => l.target_id))];
    /** @type {Map<string, string[]>} */
    const byTarget = new Map(/** @type {[string, string[]][]} */ ([]));
    for (const r of whole.length
      ? /** @type {RegisterRow[]} */ (this.#rows(`SELECT DISTINCT bundle_id, capture_sha FROM register WHERE bundle_id IN (SELECT value FROM json_each(?))
                     ORDER BY bundle_id, capture_sha`, JSON.stringify(whole))) : []) {
      listOf(byTarget, r.bundle_id).push(r.capture_sha);
    }
    for (const l of legs)
      out.set(`${l.bundle_id}\u0000${l.ord}`, l.content_id ? (byCid.has(l.content_id) ? [held(byCid, l.content_id)] : [])
                                                            : byTarget.get(l.target_id) || []);
    return out;
  }

  /* R7's live legs, as a set of `<bundle>\0<ord>` per target (`inquiry.restsOnLive`). */
  /** @param {string[]} targets @returns {Map<string, Map<string, LiveLeg>>} */
  #liveOn(targets) {
    /** @type {Map<string, Map<string, LiveLeg>>} */
    const live = new Map(/** @type {[string, Map<string, LiveLeg>][]} */ ([]));
    for (const t of new Set(targets)) {
      /** @type {LiveLegs | null} */
      let r = null;
      try { r = this.inquiry.restsOnLive(t); } catch { r = null; }
      live.set(t, new Map((r && Array.isArray(r.all) ? r.all : []).map((x) => [`${x.bundle_id}\u0000${x.ord}`, x])));
    }
    return live;
  }

  /** R28: the `source` causes on `legs` (`inquiry_basis` rows), for a viewer's visible dependents. A live leg carries one
   *  per heard rung move of a source standing behind a capture it rests on (`source_knocks`, sources R15), when the move
   *  came after the dependent's last write (`bundles.last_updated`). Answers `{byPair}` keyed `<dependent>\0<target>`,
   *  each list latest move first, then ord. Reads only; `rungOf` is never called here. */
  /** @param {BasisLeg[]} legs @param {Visible} visible @returns {ArmCauses} */
  #sourceMoves(legs, visible) {
    /** @type {Map<string, (Cause & {ord: number, since: string})[]>} */
    const byPair = new Map(/** @type {[string, (Cause & {ord: number, since: string})[]][]} */ ([]));
    if (!this.#one(`SELECT 1 AS x FROM reevaluation_source_moves LIMIT 1`)) return { byPair };
    const rows = legs.filter((l) => l && l.bundle_id && l.target_id && visible(l.bundle_id) !== null);
    if (!rows.length) return { byPair };
    const caps = this.#legCaptures(rows);
    const allCaps = [...new Set([...caps.values()].flat())];
    if (!allCaps.length) return { byPair };
    /** @type {Map<string, string[]>} */
    const sourcesOn = new Map(/** @type {[string, string[]][]} */ ([]));
    for (const k of /** @type {KnockRow[]} */ (this.#rows(`SELECT DISTINCT capture_sha, source_id FROM source_knocks
                                 WHERE capture_sha IN (SELECT value FROM json_each(?)) ORDER BY capture_sha, source_id`,
                               JSON.stringify(allCaps)))) {
      listOf(sourcesOn, k.capture_sha).push(k.source_id);
    }
    const srcs = [...new Set([...sourcesOn.values()].flat())];
    if (!srcs.length) return { byPair };
    /** @type {Map<string, SourceMoveRow[]>} */
    const movesOf = new Map(/** @type {[string, SourceMoveRow[]][]} */ ([]));
    for (const m of /** @type {SourceMoveRow[]} */ (this.#rows(`SELECT move_id, source_id, entry_id, rung_before, rung_after, at FROM reevaluation_source_moves
                                 WHERE source_id IN (SELECT value FROM json_each(?)) ORDER BY source_id, move_id`,
                               JSON.stringify(srcs)))) {
      listOf(movesOf, m.source_id).push(m);
    }
    const deps = [...new Set(rows.map((l) => l.bundle_id))];
    const written = this.#written(deps);
    /** @type {{l: BasisLeg, cap: string, m: SourceMoveRow}[]} */
    const hits = [];
    for (const l of rows)
      for (const cap of caps.get(`${l.bundle_id}\u0000${l.ord}`) || [])
        for (const src of sourcesOn.get(cap) || [])
          for (const m of movesOf.get(src) || [])
            if (laterThan(m.at, written.get(l.bundle_id))) hits.push({ l, cap, m });
    if (!hits.length) return { byPair };
    const live = this.#liveOn(hits.map((h) => h.l.target_id));
    for (const { l, cap, m } of hits) {
      if (!held(live, l.target_id).has(`${l.bundle_id}\u0000${l.ord}`)) continue;
      const pk = `${l.bundle_id}\u0000${l.target_id}`;
      listOf(byPair, pk).push({
        source: "source", since: m.at, ord: l.ord, source_id: m.source_id, entry: m.entry_id ?? null,
        rung_before: m.rung_before ?? null, rung_after: m.rung_after, capture_sha: cap,
        detail: localize("reevaluation.index.the_source_of_capture_cap", "the source of capture {cap}, which this leg rests on, moved from {v1} to {rung_after} at {at}: what the team knows of who gave it has changed. The leg's grade is unchanged; whether this finding still stands is the members' to decide.", { cap: String(cap.slice(0, 12)), v1: String(m.rung_before ?? "an unstated rung"), rung_after: String(m.rung_after), at: String(m.at) }),
      });
    }
    for (const list of byPair.values())
      list.sort((a, b) => (a.since < b.since ? 1 : a.since > b.since ? -1 : 0) || (a.ord - b.ord));
    return { byPair };
  }

  /* R28: the live legs resting on any capture `sourceId` stands behind, each `{bundle_id, ord, role, state, target}`, as
     the plane reads them (a listener is the plane's own; no viewer is asked). */
  /** @param {string} sourceId @returns {LegOnTarget[]} */
  #legsOnSource(sourceId) {
    return this.#legsOnCaptures(/** @type {{capture_sha: string}[]} */ (this.#rows(`SELECT DISTINCT capture_sha FROM source_knocks WHERE source_id = ?
                                              ORDER BY capture_sha`, sourceId)).map((r) => r.capture_sha));
  }

  /* R28, R32: the live legs resting on any of `caps` (a passage's capture, or a capture a whole target registers), each
     `{bundle_id, ord, role, state, target}`, as the plane reads them. */
  /** @param {string[]} caps @returns {LegOnTarget[]} */
  #legsOnCaptures(caps) {
    if (!caps.length) return [];
    /** @type {BasisLeg[]} */
    const legs = this.#rows(
      `SELECT ib.bundle_id AS bundle_id, ib.ord AS ord, ib.target_id AS target_id FROM inquiry_basis ib
         JOIN content c ON c.content_id = ib.content_id
        WHERE c.capture_sha IN (SELECT value FROM json_each(?))
       UNION
       SELECT ib.bundle_id, ib.ord, ib.target_id FROM inquiry_basis ib JOIN register r ON r.bundle_id = ib.target_id
        WHERE (ib.content_id IS NULL OR ib.content_id = '') AND r.capture_sha IN (SELECT value FROM json_each(?))
       ORDER BY bundle_id, ord`, JSON.stringify(caps), JSON.stringify(caps));
    const live = this.#liveOn(legs.map((l) => l.target_id));
    /** @type {LegOnTarget[]} */
    const out = [];
    for (const l of legs) {
      const x = held(live, l.target_id).get(`${l.bundle_id}\u0000${l.ord}`);
      if (x) out.push({ bundle_id: l.bundle_id, ord: l.ord, role: x.role ?? null, state: x.state ?? null, target: l.target_id });
    }
    return out;
  }

  /* The dependents' last writes (`bundles.last_updated`), by dependent. */
  /** @param {string[]} deps @returns {Map<string, string | null>} */
  #written(deps) {
    return new Map(/** @type {{bundle_id: string, last_updated: string | null}[]} */ (this.#rows(`SELECT bundle_id, last_updated FROM bundles WHERE bundle_id IN (SELECT value FROM json_each(?)) LIMIT ?`,
                                       JSON.stringify(deps), deps.length)).map((r) => [r.bundle_id, r.last_updated]));
  }

  /** R28, R8: the listener registered with `sources.onDisclosure` (its R10), called after each disclosure, link or
   *  consent commits with `{source, entry, rung_before, rung_after}`. A move whose rung changed is kept as one row (R18),
   *  then told to R8's listeners as `kind: "source"`; one whose rung did not change writes nothing. It carries no value
   *  (sources R13) and regrades nothing. */
  /** @param {SourceMoveTelling} [move] @returns {MovedAnswer} */
  sourceMoved({ source = null, entry = null, rung_before = null, rung_after = null } = {}) {
    const id = str(source);
    if (!id || typeof rung_after !== "string" || !rung_after || rung_before === rung_after) return { ok: true, moved: false };
    const before = typeof rung_before === "string" && rung_before ? rung_before : null;
    const at = this.#when();
    this.sql.exec(`INSERT INTO reevaluation_source_moves (source_id, entry_id, rung_before, rung_after, at) VALUES (?,?,?,?,?)`,
                  id, str(entry), before, rung_after, at);
    /** @type {LegOnTarget[]} */
    let dependents = [];
    try { dependents = this.#legsOnSource(id); } catch { dependents = []; }
    /** @type {MovedAnswer} */
    const out = { ok: true, moved: true, at, dependents: dependents.length };
    this.#tellAfterCommit({ kind: "source", subject: id, source: "source", since: at,
      detail: `the source ${id} moved from ${before ?? "an unstated rung"} to ${rung_after}; `
        + `${dependents.length ? "what rests on its captures is named" : "nothing here rests on its captures"}`,
      rung_before: before, rung_after, dependents }, out);
    return out;
  }

  /** R29, R32: the `attribution` causes on `legs` (`inquiry_basis` rows), for a viewer's visible dependents. A live leg
   *  carries one per kept level move of the observation it names as its target, or (R32) of the attesting member of a
   *  capture of the document it targets (R28's captures: its passage's, or each its whole target registers), when the move came after the
   *  dependent's last write (`bundles.last_updated`). Answers `{byPair}` keyed `<dependent>\0<target>`, each list latest
   *  move first, then ord. Reads only; it names no author and regrades nothing. */
  /** @param {BasisLeg[]} legs @param {Visible} visible @returns {ArmCauses} */
  #levelMoves(legs, visible) {
    /** @type {Map<string, (Cause & {ord: number, since: string})[]>} */
    const byPair = new Map(/** @type {[string, (Cause & {ord: number, since: string})[]][]} */ ([]));
    const anyObs = !!this.#one(`SELECT 1 AS x FROM reevaluation_level_moves LIMIT 1`);
    const anyCap = !!this.#one(`SELECT 1 AS x FROM reevaluation_capture_level_moves LIMIT 1`);
    if (!anyObs && !anyCap) return { byPair };
    const rows = legs.filter((l) => l && l.bundle_id && l.target_id && visible(l.bundle_id) !== null);
    if (!rows.length) return { byPair };
    const obs = [...new Set(rows.map((l) => l.target_id))];
    /** @type {Map<string, LevelMove[]>} */
    const movesOf = new Map(/** @type {[string, LevelMove[]][]} */ ([]));
    for (const m of /** @type {(LevelMove & {observation: string})[]} */ (this.#rows(`SELECT move_id, observation, level_before, level_after, case_id, edition, at
                                  FROM reevaluation_level_moves WHERE observation IN (SELECT value FROM json_each(?))
                                 ORDER BY observation, move_id`, JSON.stringify(obs)))) {
      listOf(movesOf, m.observation).push(m);
    }
    /* R32: a capture's attesting member's moves, on the legs targeting a document whose capture it is (R28's captures). */
    /** @type {Map<string, LevelMove[]>} */
    const capMoves = new Map(/** @type {[string, LevelMove[]][]} */ ([]));
    /** @type {Map<string, string[]>} */
    const caps = anyCap ? this.#legCaptures(rows) : new Map(/** @type {[string, string[]][]} */ ([]));
    const allCaps = [...new Set([...caps.values()].flat())];
    for (const m of allCaps.length ? /** @type {(LevelMove & {capture_sha: string})[]} */ (this.#rows(`SELECT move_id, capture_sha, level_before, level_after, case_id, edition, at
                                                   FROM reevaluation_capture_level_moves
                                                  WHERE capture_sha IN (SELECT value FROM json_each(?))
                                                  ORDER BY capture_sha, move_id`, JSON.stringify(allCaps))) : []) {
      listOf(capMoves, m.capture_sha).push(m);
    }
    /** @param {BasisLeg} l @returns {LevelMove[]} */
    const movesOn = (l) => [...(movesOf.get(l.target_id) || []),
      ...(caps.get(`${l.bundle_id}\u0000${l.ord}`) || []).flatMap((c) => capMoves.get(c) || [])];
    if (!movesOf.size && !capMoves.size) return { byPair };
    const deps = [...new Set(rows.filter((l) => movesOn(l).length).map((l) => l.bundle_id))];
    const written = this.#written(deps);
    /** @type {{l: BasisLeg, m: LevelMove}[]} */
    const hits = [];
    for (const l of rows)
      for (const m of movesOn(l))
        if (laterThan(m.at, written.get(l.bundle_id))) hits.push({ l, m });
    if (!hits.length) return { byPair };
    const live = this.#liveOn(hits.map((h) => h.l.target_id));
    for (const { l, m } of hits) {
      if (!held(live, l.target_id).has(`${l.bundle_id}\u0000${l.ord}`)) continue;
      const pk = `${l.bundle_id}\u0000${l.target_id}`;
      listOf(byPair, pk).push({
        source: "attribution", since: m.at, ord: l.ord,
        ...(m.capture_sha ? { capture_sha: m.capture_sha } : { observation: m.observation }),
        level_before: m.level_before, level_after: m.level_after, case: m.case_id ?? null, edition: m.edition ?? null,
        detail: localize("reevaluation.index.attributiondetail_this_leg_rests_on", "{attributionDetail} This leg rests on it. The leg's grade is unchanged and the weight the new level gives is strength's to judge; whether this finding still stands is the members' to decide.", { attributionDetail: String(attributionDetail(m)) }),
      });
    }
    for (const list of byPair.values())
      list.sort((a, b) => (a.since < b.since ? 1 : a.since > b.since ? -1 : 0) || (a.ord - b.ord));
    return { byPair };
  }

  /** R29, R8: told by ratification (its R36), in its commit's transaction, when a ratified case edition states a credit
   *  level for an observation other than the one in force at the case's previous ratified edition. Keeps one row per
   *  call (R18: no author, no text), then tells R8's listeners `kind: "attribution"` once, after the act commits. A call
   *  naming no observation, a level missing on either side or the same level twice writes nothing. `at` is the move's
   *  instant (the commit's); one that does not read as an instant is replaced by now. It regrades nothing. R32: `capture`
   *  (a whole sha-256) in place of `observation`, for an off-the-record capture's attesting member; a call naming both,
   *  or a capture that is not one, writes nothing. */
  /** @param {LevelTelling} [move] @returns {MovedAnswer} */
  levelMoved({ observation = null, capture = null, from = null, to = null, case: caseId = null, edition = null,
                at = null } = {}) {
    const before = str(from), after = str(to);
    /* R32: `capture` in place of `observation` (one of the two, never both), a whole sha-256. */
    const cap = typeof capture === "string" && SHA256_HEX.test(capture.trim()) ? capture.trim().toLowerCase() : null;
    if (capture != null && observation != null) return { ok: true, moved: false };
    if (capture != null) {
      if (!cap || !before || !after || before === after) return { ok: true, moved: false };
      return this.#captureLevelMoved(cap, before, after, caseId, edition, at);
    }
    const id = str(observation);
    if (!id || !before || !after || before === after) return { ok: true, moved: false };
    const when = typeof at === "string" && at.trim() && Number.isFinite(Date.parse(at.trim())) ? at.trim() : this.#when();
    const ed = typeof edition === "number" && Number.isInteger(edition) ? edition
      : typeof edition === "string" && /^\d+$/.test(edition.trim()) ? Number(edition.trim()) : null;
    /** @type {LevelMove} */
    const m = { observation: id, level_before: before, level_after: after, case_id: str(caseId), edition: ed, at: when };
    this.sql.exec(`INSERT INTO reevaluation_level_moves (observation, level_before, level_after, case_id, edition, at)
                   VALUES (?,?,?,?,?,?)`, id, before, after, m.case_id, ed, when);
    /** @type {LiveLegs | null} */
    let live = null;
    try { live = this.inquiry.restsOnLive(id); } catch { live = null; }
    /** @type {LegDependent[]} */
    const dependents = (live && Array.isArray(live.all) ? live.all : [])
      .map((l) => ({ bundle_id: l.bundle_id, ord: l.ord, role: l.role ?? null, state: l.state ?? null }));
    /** @type {MovedAnswer} */
    const out = { ok: true, moved: true, at: when, dependents: dependents.length };
    this.#tellAfterCommit({ kind: "attribution", subject: id, source: "attribution", since: when,
      detail: `${attributionDetail(m)} ${dependents.length ? "What rests on it is named." : "Nothing here rests on it."}`,
      level_before: before, level_after: after, case: m.case_id, edition: ed, dependents }, out);
    return out;
  }

  /* R32 (DEC-119 (3)): `levelMoved` for an off-the-record capture's attesting member, called by ratification R36. One
     row per call (the capture, both levels, the case, the edition and the instant; no member, no text), then R8's
     listeners told `kind: "attribution"`, `subject` the capture, with the live legs targeting a document whose capture
     it is. It names no member and regrades nothing. */
  /** @param {string} cap @param {string} before @param {string} after @param {unknown} caseId @param {unknown} edition
   *  @param {unknown} at @returns {MovedAnswer} */
  #captureLevelMoved(cap, before, after, caseId, edition, at) {
    const when = typeof at === "string" && at.trim() && Number.isFinite(Date.parse(at.trim())) ? at.trim() : this.#when();
    const ed = typeof edition === "number" && Number.isInteger(edition) ? edition
      : typeof edition === "string" && /^\d+$/.test(edition.trim()) ? Number(edition.trim()) : null;
    /** @type {LevelMove} */
    const m = { capture_sha: cap, level_before: before, level_after: after, case_id: str(caseId), edition: ed, at: when };
    this.sql.exec(`INSERT INTO reevaluation_capture_level_moves (capture_sha, level_before, level_after, case_id, edition, at)
                   VALUES (?,?,?,?,?,?)`, cap, before, after, m.case_id, ed, when);
    /** @type {LegDependent[]} */
    let dependents = [];
    try { dependents = this.#legsOnCaptures([cap]).map(({ target, ...l }) => l); } catch { dependents = []; }
    /** @type {MovedAnswer} */
    const out = { ok: true, moved: true, at: when, dependents: dependents.length };
    this.#tellAfterCommit({ kind: "attribution", subject: cap, source: "attribution", since: when,
      detail: `${attributionDetail(m)} ${dependents.length ? "What rests on it is named." : "Nothing here rests on it."}`,
      level_before: before, level_after: after, case: m.case_id, edition: ed, dependents }, out);
    return out;
  }

  /* ---------------------------------------------------------------- R34, R35: an event or a calculation changed */

  /* R34: the event an id a leg names stands for: an `EVT-` id itself, or the event `events.eventForAct` answers for an
     `ACT-` id (its R21); null for any other id, or when events cannot say. Memoised in `memo` for one answer. */
  /** @param {string} id @param {Map<string, string | null>} [memo] @returns {string | null} */
  #eventOf(id, memo = new Map(/** @type {[string, string | null][]} */ ([]))) {
    if (memo.has(id)) return held(memo, id);
    /** @type {string | null} */
    let e = null;
    if (EVENT_REF.test(id)) e = id;
    else if (ACT_REF.test(id)) {
      const a = attempt(() => this.events.eventForAct(id), null);
      e = a && a.found === true && typeof a.event_id === "string" && a.event_id ? a.event_id : null;
    }
    memo.set(id, e);
    return e;
  }

  /* R34: the ids a basis leg may name for one event: the event and every `ACT-` id a leg names that aliases it. */
  /** @param {string} eventId @returns {string[]} */
  #namesOfEvent(eventId) {
    const acts = /** @type {{target_id: string}[]} */ (this.#rows(`SELECT DISTINCT target_id FROM inquiry_basis WHERE target_id LIKE 'ACT-%' ORDER BY target_id`))
      .map((r) => r.target_id);
    /** @type {Map<string, string | null>} */
    const memo = new Map(/** @type {[string, string | null][]} */ ([]));
    return [eventId, ...acts.filter((a) => this.#eventOf(a, memo) === eventId)];
  }

  /* R34, R35: the live legs (R7) resting on any of `targets`, each `{bundle_id, ord, role, state, target}`, as the plane
     reads them (a listener is the plane's own; no viewer is asked). Direct dependents only: a dependent's own
     dependents are not walked (Choices 19). */
  /** @param {string[]} targets @returns {LegOnTarget[]} */
  #liveLegsOn(targets) {
    const live = this.#liveOn(targets);
    /** @type {LegOnTarget[]} */
    const out = [];
    for (const t of new Set(targets))
      for (const x of held(live, t).values())
        out.push({ bundle_id: x.bundle_id, ord: x.ord, role: x.role ?? null, state: x.state ?? null, target: t });
    return out.sort((a, b) => (a.bundle_id < b.bundle_id ? -1 : a.bundle_id > b.bundle_id ? 1 : 0) || (a.ord - b.ord));
  }

  /** R34, R8: the listener registered with `events.onEventChanged` (its R16), called after an event's change commits with
   *  `{eventId, change, at, …}`. A `when_moved` or `participant_re_resolved` telling about an event some basis leg names
   *  (itself, or an `ACT-` id aliasing it) is kept as one row (R18: the event, the change and the telling's instant; no
   *  value), then told to R8's listeners as `kind: "event_changed"` with the live legs resting on it, direct dependents
   *  only. The instant is the `at` events states (the instant of the write that made the change, N591), never this
   *  module's clock, so a dependent written between the change and its telling is ordered by when the event changed. A
   *  telling stating no readable `at` breaks events' R16 and is not kept, the answer saying why (R21). Any other change,
   *  or a telling nothing rests on, writes nothing. It moves nothing and never throws. */
  /** @param {EventTelling} [telling] @returns {HeardAnswer} */
  eventChanged({ eventId = null, change = null, at = null } = {}) {
    try {
      const id = str(eventId);
      if (!id || typeof change !== "string" || !EVENT_CHANGES.includes(change)) return { ok: true, kept: false };
      const names = this.#namesOfEvent(id);
      if (!this.#one(`SELECT 1 AS x FROM inquiry_basis WHERE target_id IN (SELECT value FROM json_each(?)) LIMIT 1`,
                     JSON.stringify(names)))
        return { ok: true, kept: false, dependents: 0 };
      const told = str(at);
      if (!told || Number.isNaN(instantOrder(told, told))) return { ok: true, kept: false, why: TELLING_UNTIMED };
      at = told;
      this.sql.exec(`INSERT INTO reevaluation_event_changes (event_id, change, at) VALUES (?,?,?)`, id, change, at);
      /** @type {LegOnTarget[]} */
      let dependents = [];
      try { dependents = this.#liveLegsOn(names); } catch { dependents = []; }
      /** @type {HeardAnswer} */
      const out = { ok: true, kept: true, at: told, dependents: dependents.length };
      this.#tellAfterCommit({ kind: EVENT_CHANGED, subject: id, source: EVENT_CHANGED, since: at, change,
        detail: localize("reevaluation.index.the_event_id_v1_v2", "the event {id} {v1}; {v2}", { id: String(id), v1: String(change === "when_moved" ? "moved in time" : "had a participant re-resolved"), v2: String(dependents.length ? localize("reevaluation.index.event_rests_directly", "what rests on it directly is named") : localize("reevaluation.index.event_nothing_live", "nothing live here rests on it")) }),
        dependents }, out);
      return out;
    } catch { return { ok: true, kept: false }; }
  }

  /** R35, R8: the listener registered with `calculations.onInputChanged` (its R11), called after an input change commits
   *  with `{calcId, input, cause}`. A telling about a calculation some basis leg names is kept as one row (R18: the
   *  calculation, the input and this module's instant; no value), then told to R8's listeners as
   *  `kind: "calculation_input_changed"` with the live legs resting on it, direct dependents only. Nothing is recomputed
   *  here. A telling nothing rests on writes nothing. It never throws. */
  /** @param {InputTelling} [telling] @returns {HeardAnswer} */
  inputChanged({ calcId = null, input = null } = {}) {
    try {
      const id = str(calcId);
      if (!id) return { ok: true, kept: false };
      if (!this.#one(`SELECT 1 AS x FROM inquiry_basis WHERE target_id = ? LIMIT 1`, id))
        return { ok: true, kept: false, dependents: 0 };
      const at = this.#when();
      const inp = input == null ? null : String(input);
      this.sql.exec(`INSERT INTO reevaluation_input_changes (calc_id, input, at) VALUES (?,?,?)`, id, inp, at);
      /** @type {LegOnTarget[]} */
      let dependents = [];
      try { dependents = this.#liveLegsOn([id]); } catch { dependents = []; }
      /** @type {HeardAnswer} */
      const out = { ok: true, kept: true, at, dependents: dependents.length };
      this.#tellAfterCommit({ kind: CALCULATION_INPUT_CHANGED, subject: id, source: CALCULATION_INPUT_CHANGED, since: at,
        input: inp,
        detail: `an input of the calculation ${id}${inp ? ` (${inp})` : ""} changed; the calculation is recomputed only `
          + `by its own module's act; ${dependents.length ? "what rests on it directly is named" : "nothing live here rests on it"}`,
        dependents }, out);
      return out;
    } catch { return { ok: true, kept: false }; }
  }

  /** R34, R35: the `event_changed` and `calculation_input_changed` causes on `legs` (`inquiry_basis` rows), for a
   *  viewer's visible dependents. A live leg (R7) naming an event (or an `ACT-` id `eventForAct` answers as one) carries
   *  one per kept telling about that event, and a live leg naming a calculation one per kept telling about it, when the
   *  telling came after the dependent's last write (`bundles.last_updated`). Answers `{byPair}` keyed
   *  `<dependent>\0<target>`, each list latest telling first, then ord. Reads only; moves nothing (R19). */
  /** @param {BasisLeg[]} legs @param {Visible} visible @returns {ArmCauses} */
  #heardChanges(legs, visible) {
    /** @type {Map<string, (Cause & {ord: number, since: string})[]>} */
    const byPair = new Map(/** @type {[string, (Cause & {ord: number, since: string})[]][]} */ ([]));
    const anyEvent = !!this.#one(`SELECT 1 AS x FROM reevaluation_event_changes LIMIT 1`);
    const anyInput = !!this.#one(`SELECT 1 AS x FROM reevaluation_input_changes LIMIT 1`);
    if (!anyEvent && !anyInput) return { byPair };
    const rows = legs.filter((l) => l && l.bundle_id && l.target_id && visible(l.bundle_id) !== null
      && (EVENT_REF.test(l.target_id) || ACT_REF.test(l.target_id) || CALC_REF.test(l.target_id)));
    if (!rows.length) return { byPair };
    /** @type {Map<string, string | null>} */
    const memo = new Map(/** @type {[string, string | null][]} */ ([]));
    /** @type {Map<string, string>} */
    const eventOf = new Map(/** @type {[string, string][]} */ ([]));
    if (anyEvent)
      for (const t of new Set(rows.map((l) => l.target_id).filter((t) => !CALC_REF.test(t)))) {
        const e = this.#eventOf(t, memo);
        if (e) eventOf.set(t, e);
      }
    /** @param {HeardRow[]} list @param {"event_id" | "calc_id"} key @returns {Map<string | undefined, HeardRow[]>} */
    const group = (list, key) => {
      /** @type {Map<string | undefined, HeardRow[]>} */
      const m = new Map(/** @type {[string | undefined, HeardRow[]][]} */ ([]));
      for (const x of list) listOf(m, x[key]).push(x);
      return m;
    };
    const evIds = [...new Set(eventOf.values())];
    const evMoves = group(evIds.length ? this.#rows(`SELECT change_id, event_id, change, at FROM reevaluation_event_changes
      WHERE event_id IN (SELECT value FROM json_each(?)) ORDER BY event_id, change_id`, JSON.stringify(evIds)) : [], "event_id");
    const calcIds = anyInput ? [...new Set(rows.map((l) => l.target_id).filter((t) => CALC_REF.test(t)))] : [];
    const inMoves = group(calcIds.length ? this.#rows(`SELECT change_id, calc_id, input, at FROM reevaluation_input_changes
      WHERE calc_id IN (SELECT value FROM json_each(?)) ORDER BY calc_id, change_id`, JSON.stringify(calcIds)) : [], "calc_id");
    /** @param {BasisLeg} l @returns {HeardRow[]} */
    const movesOn = (l) => (CALC_REF.test(l.target_id) ? inMoves.get(l.target_id) || []
      : evMoves.get(eventOf.get(l.target_id)) || []);
    const deps = [...new Set(rows.filter((l) => movesOn(l).length).map((l) => l.bundle_id))];
    if (!deps.length) return { byPair };
    const written = this.#written(deps);
    /** @type {{l: BasisLeg, m: HeardRow}[]} */
    const hits = [];
    for (const l of rows)
      for (const m of movesOn(l))
        if (laterThan(m.at, written.get(l.bundle_id))) hits.push({ l, m });
    if (!hits.length) return { byPair };
    const live = this.#liveOn(hits.map((h) => h.l.target_id));
    for (const { l, m } of hits) {
      if (!held(live, l.target_id).has(`${l.bundle_id}\u0000${l.ord}`)) continue;
      const pk = `${l.bundle_id}\u0000${l.target_id}`;
      const list = listOf(byPair, pk);
      if (m.calc_id)
        list.push({
          source: CALCULATION_INPUT_CHANGED, since: m.at, ord: l.ord, calculation: m.calc_id, input: m.input ?? null,
          detail: `an input of the calculation ${m.calc_id}${m.input ? ` (${m.input})` : ""}, which this leg rests on, `
            + `changed at ${m.at}. The calculation is recomputed only by its own module's act (at acceptance, at `
            + `publication and in the checker), never here, and the leg is unchanged; whether this finding still stands is `
            + `the members' to decide.` });
      else
        list.push({
          source: EVENT_CHANGED, since: m.at, ord: l.ord, event: m.event_id, change: m.change,
          ...(l.target_id !== m.event_id ? { act: l.target_id } : {}),
          detail: `the event ${m.event_id}${l.target_id !== m.event_id ? ` (named on this leg as ${l.target_id})` : ""}, `
            + `which this leg rests on, ${m.change === "when_moved" ? "moved in time: when the record places it changed"
              : "had a participant re-resolved: who the record says took part changed"}, at ${m.at}. Only what rests on `
            + `the event directly is told; a finding resting on this one takes its own second look. The leg is unchanged; `
            + `whether this finding still stands is the members' to decide.` });
    }
    for (const list of byPair.values())
      list.sort((a, b) => (a.since < b.since ? 1 : a.since > b.since ? -1 : 0) || (a.ord - b.ord));
    return { byPair };
  }

  /* R20 (R34): whether a viewer may see an event a leg names (itself, or an `ACT-` id aliasing it), by events' own read
     (its R26): an event it does not answer for this viewer is not seen. A machine credential is not filtered. */
  /** @param {string} id @param {unknown} viewer @param {Map<string, string | null>} [memo] @returns {boolean} */
  #eventSeen(id, viewer, memo = new Map(/** @type {[string, string | null][]} */ ([]))) {
    if (viewerPredicate(viewer).scope === "member") return true;
    const e = this.#eventOf(id, memo);
    if (!e) return false;
    const r = attempt(() => this.events.readEvent({ eventId: e, viewer }), null);
    return !!r && typeof r === "object" && !("ok" in r && r.ok === false) && "found" in r && r.found === true;
  }

  /* R1, R20: whether a viewer may see a target: a ref through accepted work (R1), an event through events (R34), a
     bundle through membership; any other row (a calculation, an occurrence) is not seen by a member, since no read here
     can say it may be (fail closed), and is seen by a machine credential. */
  /** @param {unknown} viewer @param {RefSeer} [refs] @returns {(t: string) => boolean} */
  #targetSeer(viewer, refs = this.#refSeer(viewer)) {
    const visible = this.#redactor(viewer);
    /** @type {Map<string, string | null>} */
    const memo = new Map(/** @type {[string, string | null][]} */ ([]));
    return (t) => (isRef(t) ? refs.seen(t) : EVENT_REF.test(t) || ACT_REF.test(t) ? this.#eventSeen(t, viewer, memo)
      : visible(t) !== null);
  }

  /* ---------------------------------------------------------------- R1–R6, R16, R17: the obligation */

  /** R1–R6: the re-evaluation obligation, derived on read. With `target`, the dependents of one moved thing (and, R17,
   *  that thing itself if its derivation weakened under a published edition); with none, every id a basis leg names. */
  /** @param {{target?: unknown, viewer?: unknown}} [args] @returns {ReevaluationsAnswer} */
  reevaluations({ target = null, viewer = null } = {}) {
    const t0 = str(target);
    /* R1 (N522): an imported finding reference is a target, seen when accepted work answers it for this viewer. */
    const refs = this.#refSeer(viewer);
    /* R20 (R34): an event or an act aliasing one is seen as events answers it for this viewer. */
    const seenTarget = this.#targetSeer(viewer, refs);
    if (t0 && !(isRef(t0) || EVENT_REF.test(t0) || ACT_REF.test(t0) ? seenTarget(t0) : this.#visible(t0, viewer)))
      return { ok: false, reason: "NO_SUCH_BUNDLE", target: t0, ...refs.flags() };
    /* Bounded by the number of DISTINCT basis targets rather than by the corpus: the same index read the other way, and
       each costs one row read before it is dismissed as unmoved. */
    const targets = t0 ? [t0]
      : /** @type {{target_id: string}[]} */ (this.#rows(`SELECT DISTINCT target_id FROM inquiry_basis ORDER BY target_id`)).map((r) => r.target_id);
    const dependents = t0 ? [t0]
      : /** @type {{bundle_id: string}[]} */ (this.#rows(`SELECT DISTINCT bundle_id FROM inquiry_basis ORDER BY bundle_id`)).map((r) => r.bundle_id);
    const visible = this.#redactor(viewer);
    const reg = this.#registry([...targets, ...dependents]);
    const wp = this.#workProducts();
    const dk = this.#docket();
    const aw = this.#accepted();
    const mv = this.#publisherMoves();
    /** @type {Obligation[]} */
    const obligations = [];
    /** @type {ClosedObligation[]} */
    const closedOnly = [];
    /* Each obligation found is held with its causes, and the recorded re-evaluations of exactly those pairs are read
       once after the walk (R16), so that read is bounded by the answer. */
    /** @type {{o: FoundObligation, causes: Cause[]}[]} */
    const found = [];
    /* R20: whether this answer withheld a dependent or a superseder; stated only of one target. */
    let withheld = false;
    /** @param {FoundObligation} o @param {Cause[]} causes @returns {number} */
    const place = (o, causes) => found.push({ o, causes });
    /* R27, R28, R29: the corrected, source and attribution causes, over the legs resting on these targets, read once for the answer. */
    /** @type {BasisLeg[]} */
    const onTargets = this.#rows(`SELECT bundle_id, ord, target_id, content_id FROM inquiry_basis
                   WHERE target_id IN (SELECT value FROM json_each(?)) ORDER BY bundle_id, ord`, JSON.stringify(targets));
    /* R27–R30 are read for every dependent: the walk below withholds one the viewer may not see, and so knows that it did
       (R20's `out_of_view` on one target), where a dependent filtered out here would leave its target unwalked. */
    /** @type {Visible} */
    const all = (id) => id ?? null;
    const corr = this.#corrected(onTargets, viewer, all);
    const srcm = this.#sourceMoves(onTargets, all);
    const lvlm = this.#levelMoves(onTargets, all);
    /* R30 (a): the withdrawal causes, over the same legs. */
    const wdr = this.#withdrawn(onTargets, all, dk);
    /* R31: the acceptance causes, over the same legs. */
    const acc = this.#acceptanceOn(onTargets, all, aw, viewer);
    /* R33: the cited_case_moved causes, over the same legs; the group and case stated where the viewer sees the ref. */
    const cmv = this.#citedMovedOn(onTargets, all, mv, (ref) => refs.seen(ref));
    /* R34, R35: the event_changed and calculation_input_changed causes, over the same legs. */
    const hrd = this.#heardChanges(onTargets, all);
    const correctedOn = new Set([...corr.byPair.keys(), ...srcm.byPair.keys(), ...lvlm.byPair.keys(), ...wdr.byPair.keys(),
                                 ...acc.byPair.keys(), ...cmv.byPair.keys(), ...hrd.byPair.keys()]
      .map((k) => k.slice(k.indexOf("\u0000") + 1)));
    for (const t of targets) {
      const moved = this.#moved(t, visible, reg, wp, dk);
      if (!moved && !correctedOn.has(t)) continue;
      /* R20: in the listing, an obligation whose target the viewer may not see is withheld whole, as strength R6
         withholds an unseen leg's member. A target the record no longer holds is no one's to see: its deletion cause
         is a fact about the leg naming it, and stands (§5.4). */
      if (!t0 && !(moved && moved.held === false) && !seenTarget(t)) continue;
      if (moved && moved.withheld) withheld = true;
      /* A target whose only causes are R27's–R35's is read for its own state and type here, as `#moved` reads one (an
         event or a calculation is no bundle: both read null). */
      /** @type {{state: string | null, object_type: string | null}} */
      const own = moved ? { state: moved.state, object_type: moved.object_type }
        : this.#one(`SELECT current_state AS state, object_type FROM bundles WHERE bundle_id=?`, t)
          || { state: null, object_type: null };
      const rest = this.inquiry.restingOn(t);
      const legs = rest && rest.ok !== false && Array.isArray(rest.dependents) ? rest.dependents : [];
      /** @type {Map<string, RestingLeg[]>} */
      const byBundle = new Map(/** @type {[string, RestingLeg[]][]} */ ([]));
      for (const l of legs) {
        /* The row IS about this dependent, so an invisible one is withheld whole and no count of the withheld is
           reported, because that count is the leak (R3). */
        if (visible(l.bundle_id) === null) { withheld = true; continue; }
        listOf(byBundle, l.bundle_id).push(l);
      }
      for (const [bundleId, mine] of byBundle) {
        /** @type {DependentRow | null} */
        const dep = this.#one(`SELECT title, object_type, current_state FROM bundles WHERE bundle_id=?`, bundleId);
        /* The leg's OWN cited edition comes from the dependent's document: `target_edition` is authored on the leg
           (DEC-12) and inquiry_basis does not project it. */
        const fm = this.#frontmatterOf(bundleId);
        const fmBasis = this.#basisFrontmatter(fm);
        /* REC-160 / DEC-70: SEVERANCE DISCHARGES SUPPORT, NEVER CONNECTION. A withdrawn leg still RECEIVES the
           obligation, and the read marks it (connections' one severance predicate, through inquiry's `restingOn`). */
        const legStatus = mine.some((l) => l.status === "severed") ? "severed" : "confirmed";
        /** @type {Cause[]} */
        const causes = moved ? [...moved.causes] : [];
        const edition = moved ? moved.edition : null;
        if (moved && edition) {
          for (const l of mine) {
            const leg = fmBasis[l.ord];
            const cited = leg && leg.target_edition != null
              ? Number(leg.target_edition) : null;
            if (cited === null || cited < edition.latest)
              causes.push({ source: "edition", since: edition.since, ord: l.ord,
                            cited_edition: cited, latest_edition: edition.latest,
                            latest_ratified_edition: edition.latest_ratified,
                            detail: legStatus === "severed"
                              ? localize("reevaluation.index.v1_a_withdrawn_leg_supports", "{v1} A withdrawn leg supports nothing here: it adds nothing to strength, gates nothing and counts toward no bar. It is listed because the connection still informs a second look (DEC-70).", { v1: String(cited === null
                                ? `this leg was WITHDRAWN (severed) and named no edition of ${t}, which `
                                  + `now stands at edition ${edition.latest}.`
                                : `this leg was WITHDRAWN (severed) and named edition ${cited} of ${t}, `
                                  + `which now stands at edition ${edition.latest}.`) })
                              : cited === null
                              ? localize("reevaluation.index.this_leg_names_no_edition", "this leg names no edition of {t}, which now stands at edition {latest}. A leg keeps citing the edition it names (DEC-12) and this one names none, so which edition it rests on cannot be read off the record.", { t: String(t), latest: String(edition.latest) })
                              : localize("reevaluation.index.this_leg_rests_on_edition", "this leg rests on edition {cited} of {t}, which now stands at edition {latest}. Edition {cited_2} keeps answering with its own signature and its own frozen strength; nothing here follows the case forward on your behalf (DEC-12).", { cited: String(cited), t: String(t), latest: String(edition.latest), cited_2: String(cited) }) });
          }
        }
        causes.push(...(corr.byPair.get(`${bundleId}\u0000${t}`) || []), ...(srcm.byPair.get(`${bundleId}\u0000${t}`) || []),
                    ...(lvlm.byPair.get(`${bundleId}\u0000${t}`) || []), ...(wdr.byPair.get(`${bundleId}\u0000${t}`) || []),
                    ...(acc.byPair.get(`${bundleId}\u0000${t}`) || []), ...(cmv.byPair.get(`${bundleId}\u0000${t}`) || []),
                    ...(hrd.byPair.get(`${bundleId}\u0000${t}`) || []));
        if (!causes.length) continue;
        const found = {
          bundle_id: bundleId, title: dep?.title ?? null,
          object_type: dep?.object_type ?? null, current_state: dep?.current_state ?? null,
          target: t, target_state: own.state,
          /* The RAW rows travel here and the PUBLISHED leg shape is composed once, in `#legsEarned`, after the whole
             answer is built, so the registry is asked ONCE for the page. */
          legs: mine.map((l) => ({ ...l, target_id: t, target_type: own.object_type,
                                   target_edition: fmBasis[l.ord]?.target_edition ?? null, status: legStatus })),
          stored: this.#storedTriple(fm),
          strength: this.#strengthOf(bundleId),
          ...(moved && moved.superseded_by ? { superseded_by: moved.superseded_by } : {}),
          /* R20: its `superseded_by` withheld a superseder (stated on the obligation, in a listing too). */
          ...(moved && moved.withheld ? { out_of_view: true } : {}),
        };
        place(found, causes);
      }
    }
    /* R17: each visible dependent at a published edition whose derivation weakened; R30 (b): each visible member finding
       of a contested edition. Both are the finding's own target, one obligation for both. */
    const contestedIds = t0 ? (dk.get().contested.has(t0) ? [t0] : []) : [...dk.get().contested.keys()];
    for (const d of [...new Set([...dependents, ...contestedIds])].sort()) {
      if (visible(d) === null) continue;
      /** @type {Cause[]} */
      const own = [];
      const w = this.#weakened(d, reg);
      if (w) own.push(w);
      own.push(...this.#contestedOn(d, dk));
      if (!own.length) continue;
      /** @type {DependentRow | null} */
      const dep = this.#one(`SELECT title, object_type, current_state FROM bundles WHERE bundle_id=?`, d);
      if (!dep) continue;
      place({ bundle_id: d, title: dep.title ?? null, object_type: dep.object_type ?? null,
              current_state: dep.current_state ?? null, target: d, target_state: dep.current_state ?? null,
              legs: [], stored: this.#storedTriple(this.#frontmatterOf(d)), strength: this.#strengthOf(d) }, own);
    }
    const records = this.#records(found.map(({ o }) => [o.bundle_id, o.target]));
    for (const { o, causes } of found) {
      const { open, closed } = this.#split(o.bundle_id, o.target, causes, records);
      if (open.length) obligations.push({ ...o, reeval: { flag: true, since: nth(open, 0).since, source: nth(open, 0).source },
                                          causes: open, closed });
      else if (closed.length) closedOnly.push({ bundle_id: o.bundle_id, target: o.target, causes: closed });
    }
    /** @param {{bundle_id: string, target: string}} a @param {{bundle_id: string, target: string}} b @returns {number} */
    const order = (a, b) => (a.bundle_id < b.bundle_id ? -1 : a.bundle_id > b.bundle_id ? 1
                            : a.target < b.target ? -1 : a.target > b.target ? 1 : 0);
    obligations.sort(order);
    closedOnly.sort(order);
    this.#legsEarned(obligations);
    return { ok: true, ...(t0 ? { target: t0 } : {}), obligations, count: obligations.length,
             ...(t0 && withheld ? { out_of_view: true } : {}),
             closed: closedOnly, closed_count: closedOnly.length,
             editions_read: reg !== null,
             ...(reg === null ? { editions_why: localize("reevaluation.index.editions_absent", "no module provides the published registry, so no edition was read and no edition cause could be derived; that is not the same as none") } : {}),
             corrections_read: corr.read,
             ...(corr.read ? {} : { corrections_why: CORRECTIONS_UNREAD }), ...wp.flags(), ...dk.flags(),
             ...refs.flags(), ...aw.flags(), ...mv.flags() };
  }

  /** R5 (REC-118 / D-410): an obligation's leg letters, resolved against what the record can earn, so the two halves of
   *  one answer stop disagreeing. It publishes what the record can SUPPORT, never erases what a member AUTHORED, and
   *  says why they differ; the rule is inquiry's `legCapped`, never a second policy. Capture axis only, a leg actually
   *  carrying a letter, a target that is not an inquiry. ONE registry call for the whole answer. Both derived fields
   *  are always present. It mutates `obligations` in place. */
  /** @param {Obligation[]} obligations @returns {void} */
  #legsEarned(obligations) {
    if (!obligations.length) return;
    /** @param {ObligationLeg} l @returns {boolean} */
    const bounded = (l) => !!l && l.grade_axis === "capture" && l.grade != null
      && typeof l.target_id === "string" && !!l.target_id && normalizeType(l.target_type) !== "inquiry";
    /** @type {Set<string>} */
    const targets = new Set();
    for (const o of obligations) for (const l of o.legs) if (bounded(l) && l.target_id) targets.add(l.target_id);
    /** @type {{[target: string]: CaptureEntry}} */
    let cap = {};
    if (targets.size) {
      try { cap = this.inquiry.earned(null, [...targets])?.earned?.capture || {}; } catch { cap = {}; }
    }
    for (const o of obligations) {
      o.legs = o.legs.map(/** @returns {ObligationLeg} */ (l) => {
        const res = bounded(l) && l.target_id ? legCapped(l.grade, cap[l.target_id], l.target_id) : null;
        return { ord: l.ord, role: l.role || null,
                 grade: res ? res.grade : (l.grade ?? null),
                 grade_axis: l.grade_axis ?? null,
                 grade_source: l.grade_source ?? null,
                 target_edition: l.target_edition ?? null,
                 status: l.status === "severed" ? "severed" : "confirmed",
                 grade_authored: l.grade ?? null,
                 grade_why: res ? res.why : null };
      });
    }
  }

  /* ---------------------------------------------------------------- R7, R8: raise and the listeners */

  /** R8: a later module's listener, registered once at start, told of every R7 raise and every R14 notice raised,
   *  after the act commits. A second registration by one module is `LISTENER_DECLARED`. */
  /** @param {unknown} module the registering module's name @param {(event: BasisEvent) => unknown} fn the listener
   *  @returns {ListenerRefused | Registration} */
  onBasisChanged(module, fn) {
    /* Both refusals are minted at membership's one site (its R81; K231). */
    const refused = listenerRefusal(this.#listeners, module, fn);
    if (refused) return refused;
    this.#listeners.push({ module, fn });
    return { ok: true, module };
  }

  /** R26 (N210): the one registration of a case edition's cited parts (publication R41): `parts({case, edition?})`
   *  answers `{case, edition, project, parts: [{bundle_id, capture_sha}]}` (K365), and `cases({after, limit})` the cases with a
   *  ratified edition, `{cases, cursor}`, which the sweep's case half pages through (a case is no bundle, so only its
   *  holder can list them). Both refusals are membership's (its R81): a registration missing either function is
   *  malformed; a second, by any module, is declared. */
  /** @param {unknown} module the registering module's name @param {CasePartsFns} fns @returns {ListenerRefused | Registration} */
  registerCaseParts(module, fns) {
    const ok = !!fns && typeof fns === "object" && typeof fns.parts === "function" && typeof fns.cases === "function";
    const refused = listenerRefusal(this.#caseParts, module, ok ? fns.parts : null);
    if (refused) return refused;
    this.#caseParts = { module, parts: fns.parts, cases: fns.cases };
    return { ok: true, module };
  }

  /** R30 (DEC-116 items 3, 7): the one registration of a case's docket (`docket` R13): `withdrawals({after, limit})`
   *  answers `{withdrawals, cursor}` and `contested({after, limit})` answers `{contested, cursor}`, in the shapes
   *  `#docket` reads. Both refusals are membership's (its R81), as R26's: a registration missing either function is
   *  malformed; a second, by any module, is declared. */
  /** @param {unknown} module the registering module's name @param {DocketFns} fns @returns {ListenerRefused | Registration} */
  registerDocket(module, fns) {
    const ok = !!fns && typeof fns === "object" && typeof fns.withdrawals === "function"
      && typeof fns.contested === "function";
    const refused = listenerRefusal(this.#docketReg, module, ok ? fns.withdrawals : null);
    if (refused) return refused;
    this.#docketReg = { module, withdrawals: fns.withdrawals, contested: fns.contested };
    return { ok: true, module };
  }

  /* R8: every listener once, in registration order; one that throws or rejects changes nothing, and is named. */
  /** @param {BasisEvent} event @returns {unknown[]} */
  #tell(event) {
    /** @type {unknown[]} */
    const failed = [];
    for (const l of this.#listeners) {
      try {
        const r = l.fn(event);
        if (isPending(r)) r.then(null, () => {});
      } catch { failed.push(l.module); }
    }
    return failed;
  }

  /* R8 (N406, K598): the listeners are told once what raised the event has committed, through record-core's
     `afterCommit` (its R66): at once outside any transaction; inside one, just after the outermost commits and before
     it returns; never when it, or the savepoint holding this call, rolls back. A listener that failed is named on
     `out`, the answer already handed back, as `listeners_failed` (absent while none has). */
  /** @param {BasisEvent} event @param {Told} out @returns {void} */
  #tellAfterCommit(event, out) {
    this.record.afterCommit(() => {
      const failed = this.#tell(event);
      if (!failed.length) return;
      const named = out.listeners_failed || (out.listeners_failed = []);
      for (const m of failed) if (!named.includes(m)) named.push(m);
    });
  }

  /** R7: the live legs resting on `target` (`inquiry.restsOnLive`), each `{bundle_id, ord, role, state}`, a dependent
   *  the viewer may not see withheld and not counted, no titles, answered at once. Called by the acts that move a
   *  target; the act puts the answer in its reply as `reevaluation`, whole. R8's listeners are told after the act
   *  commits, and any that failed are written onto this answer then (N406). */
  /** @param {RaiseArgs} [args] @returns {RaiseAnswer} */
  raise({ target = null, source = null, since = null, edition = null, viewer = null } = {}) {
    const t = str(target);
    const visible = this.#redactor(viewer);
    /** @type {LiveLegs | null} */
    let live = null;
    try { live = t ? this.inquiry.restsOnLive(t) : null; } catch { live = null; }
    const all = live && Array.isArray(live.all) ? live.all : [];
    /** @type {LegDependent[]} */
    const raised = all.filter((l) => visible(l.bundle_id) !== null)
      .map((l) => ({ bundle_id: l.bundle_id, ord: l.ord, role: l.role ?? null, state: l.state ?? null }));
    /* R20: `out_of_view` states only that a dependent was withheld; the listener's detail is the plane's own. */
    /** @type {RaiseAnswer} */
    const out = { source, since, ...(edition != null ? { edition } : {}), raised,
                  ...(raised.length < all.length ? { out_of_view: true } : {}) };
    if (t) this.#tellAfterCommit({ kind: "finding", subject: t, source, since, ...(edition != null ? { edition } : {}),
                                   detail: `${t} moved (${source}); ${raised.length ? "what rests on it is named" : "nothing visible here rests on it"}`,
                                   dependents: raised }, out);
    return out;
  }

  /* ---------------------------------------------------------------- R9: the recovery read */

  /** R9: now, the causes standing on each named finding (R2's arms and §5.4's, the finding as target, R17's, and R27's
   *  `corrected`, R28's `source`, R29's `attribution`, R30's, R31's `acceptance`, R33's `cited_case_moved` and R34's and
   *  R35's `event_changed` and `calculation_input_changed` causes the finding carries on its
   *  own legs, each naming its target, less those a recorded re-evaluation closed) and each named passage's `affects` (`content.passageNotice`). Ids the viewer may not see
   *  answer as absent. Writes nothing. */
  /** @param {{findings?: unknown, contents?: unknown, viewer?: unknown}} [args] @returns {ChangesAnswer} */
  changesOf({ findings = null, contents = null, viewer = null } = {}) {
    const F = asList(findings), C = asList(contents);
    const fl = F.slice(0, CHANGES_OF_MAX), cl = C.slice(0, CHANGES_OF_MAX);
    const visible = this.#redactor(viewer);
    const seen = fl.filter((id) => this.#visible(id, viewer));
    const reg = this.#registry(seen);
    const wp = this.#workProducts();
    const dk = this.#docket();
    const aw = this.#accepted();
    const mv = this.#publisherMoves();
    const corr = this.#standingCorrected(seen, viewer, visible, { withSource: true, dk, aw, mv });
    const outF = fl.map(/** @returns {FindingChange} */ (id) => {
      if (!seen.includes(id)) return { id, absent: true };
      const moved = this.#moved(id, visible, reg, wp, dk);
      /** @type {Cause[]} */
      const causes = moved ? [...moved.causes] : [];
      const edition = moved ? moved.edition : null;
      if (moved && edition)
        causes.push({ source: "edition", since: edition.since, latest_edition: edition.latest,
                      latest_ratified_edition: edition.latest_ratified,
                      detail: `${id} now stands at edition ${edition.latest}; a leg naming an earlier edition, or `
                            + `none, rests on an edition that is no longer its latest.` });
      const w = this.#weakened(id, reg);
      if (w) causes.push(w);
      causes.push(...(corr.byDependent.get(id) || []));
      /** @type {{current_state: string | null} | null} */
      const state = this.#one(`SELECT current_state FROM bundles WHERE bundle_id=?`, id);
      const change = { id, state: state ? state.current_state : null, causes,
                       ...(moved && moved.superseded_by ? { superseded_by: moved.superseded_by } : {}),
                       ...(moved && moved.withheld ? { out_of_view: true } : {}) };
      return change;
    });
    const outC = cl.map(/** @returns {PassageChange} */ (cid) => {
      const n = attempt(() => this.content.passageNotice({ contentId: cid, viewer }), null);
      if (!n || !n.ok) return { id: cid, absent: true };
      return { id: cid, state: "state" in n ? n.state : undefined, newer: "newer" in n ? n.newer : undefined,
               affects: "affects" in n ? n.affects : undefined,
               candidates: (("candidates" in n ? n.candidates : undefined) || []).map((c) => ({ capture_sha: c.capture_sha, grade: c.grade,
                                                                affects: c.affects })) };
    });
    return { ok: true, findings: outF, contents: outC,
             findings_truncated: F.length > fl.length, contents_truncated: C.length > cl.length,
             limit: CHANGES_OF_MAX, wrote: false,
             ...(reg === null ? { editions_read: false } : { editions_read: true }),
             corrections_read: corr.read, ...(corr.read ? {} : { corrections_why: CORRECTIONS_UNREAD }), ...wp.flags(),
             ...dk.flags(), ...aw.flags(), ...mv.flags() };
  }

  /* R9, R27 (and R28–R31, R33–R35 `withSource`): the corrected (and source, attribution, withdrawal, contested,
     acceptance, cited_case_moved, event_changed and calculation_input_changed) causes the
     named dependents carry on their own legs, each with its `target`, less those a recorded re-evaluation closed (R16).
     `byDependent` keyed by dependent, in (target, ord, candidate) order, each target's source causes after its corrected
     ones, its attribution causes after those, then its withdrawal, acceptance, cited_case_moved and heard (R34, R35)
     causes; a contested
     cause names the finding itself
     as its target. */
  /** @param {string[]} dependents @param {unknown} viewer @param {Visible} visible
   *  @param {{withSource?: boolean, dk?: DocketReader | null, aw?: AcceptedReader | null, mv?: MovesReader | null}} [how]
   *  @returns {{byDependent: Map<string, TargetedCause[]>, read: boolean}} */
  #standingCorrected(dependents, viewer, visible, { withSource = false, dk = null, aw = null, mv = null } = {}) {
    /** @type {Map<string, TargetedCause[]>} */
    const byDependent = new Map(/** @type {[string, TargetedCause[]][]} */ ([]));
    if (!dependents.length) return { byDependent, read: true };
    /** @type {BasisLeg[]} */
    const legs = this.#rows(`SELECT bundle_id, ord, target_id, content_id FROM inquiry_basis
                   WHERE bundle_id IN (SELECT value FROM json_each(?)) ORDER BY bundle_id, target_id, ord`,
                 JSON.stringify(dependents));
    const corr = this.#corrected(legs, viewer, visible);
    if (withSource) {
      /* R33 (R20): the group and case of a move are stated where the viewer sees the ref, as R31's are (N531). */
      const refs = this.#refSeer(viewer);
      const moved = [this.#sourceMoves(legs, visible), this.#levelMoves(legs, visible),
                     ...(dk ? [this.#withdrawn(legs, visible, dk)] : []),
                     ...(aw ? [this.#acceptanceOn(legs, visible, aw, viewer)] : []),
                     ...(mv ? [this.#citedMovedOn(legs, visible, mv, (ref) => refs.seen(ref))] : []),
                     this.#heardChanges(legs, visible)];
      for (const moves of moved)
        for (const [k, list] of moves.byPair) corr.byPair.set(k, [...(corr.byPair.get(k) || []), ...list]);
      for (const d of dk ? dependents : []) {
        const own = this.#contestedOn(d, there(dk));
        if (own.length) corr.byPair.set(`${d}\u0000${d}`, [...(corr.byPair.get(`${d}\u0000${d}`) || []), ...own]);
      }
    }
    const pairs = [...corr.byPair.keys()].sort().map(pairOf);
    const records = this.#records(pairs);
    for (const [d, t] of pairs) {
      const { open } = this.#split(d, t, held(corr.byPair, `${d}\u0000${t}`), records);
      if (!open.length) continue;
      listOf(byDependent, d).push(...open.map((c) => ({ ...c, target: t })));
    }
    return { byDependent, read: corr.read };
  }

  /* ---------------------------------------------------------------- R27: the corrected side, listed */

  /** R27: each (dependent, candidate) a standing `corrected` cause names, in dependent then candidate order after
   *  `after` (`<dependent>#<candidate>`), at most `limit` (1–200, default 200), with `truncated` and `cursor` (the last
   *  entry's key when more follow). A cause a recorded re-evaluation closed is not listed (R16). A dependent the viewer
   *  may not see is withheld and not counted (R20). For `queue`'s `side-corrected` item (its R44). Writes nothing. */
  /** @param {ListArgs} [args] @returns {CorrectedDependentsAnswer} */
  correctedDependents({ after = null, limit = null, viewer = null } = {}) {
    const cap = clamp(limit, CORRECTED_LIMIT_DEFAULT, CORRECTED_LIMIT_MAX);
    const aft = String(after ?? "");
    const cut = aft.lastIndexOf("#");
    const [aDep, aCand] = cut >= 0 ? [aft.slice(0, cut), aft.slice(cut + 1)] : [aft, ""];
    const visible = this.#redactor(viewer);
    /* Dependents are read a page at a time, in id order, until one entry past the limit is found or none are left, so
       the read is bounded by the answer rather than by the corpus. */
    /** @type {CorrectedEntry[]} */
    const entries = [];
    let read = true, from = aDep, first = true;
    while (entries.length <= cap) {
      const deps = /** @type {{bundle_id: string}[]} */ (this.#rows(`SELECT DISTINCT bundle_id FROM inquiry_basis WHERE bundle_id ${first ? ">=" : ">"} ?
                                ORDER BY bundle_id LIMIT ?`, from, CORRECTED_LIMIT_MAX)).map((r) => r.bundle_id);
      if (!deps.length) break;
      first = false;
      from = nth(deps, deps.length - 1);
      const corr = this.#standingCorrected(deps, viewer, visible);
      if (!corr.read) read = false;
      for (const d of [...corr.byDependent.keys()].sort()) {
        /** @type {Map<string | undefined, TargetedCause[]>} */
        const byCand = new Map(/** @type {[string | undefined, TargetedCause[]][]} */ ([]));
        for (const c of held(corr.byDependent, d)) {
          listOf(byCand, c.candidate).push(c);
        }
        for (const cand of [...byCand.keys()].sort()) {
          if (d < aDep || (d === aDep && cand !== undefined && cand <= aCand)) continue;
          const cs = held(byCand, cand), m = nth(cs, 0);
          entries.push({ dependent: d, candidate: cand, kind: m.kind, reason: m.reason, member: m.member, since: m.since,
                         ...(m.inquiry ? { inquiry: m.inquiry } : {}), ...(m.act ? { act: m.act } : {}),
                         ...(m.since_why ? { since_why: m.since_why } : {}),
                         legs: cs.map((c) => ({ target: c.target, ord: c.ord, side: c.side })),
                         detail: m.detail });
        }
      }
      if (deps.length < CORRECTED_LIMIT_MAX) break;
    }
    const listed = entries.slice(0, cap);
    const truncated = entries.length > cap;
    return { ok: true, entries: listed, count: listed.length, limit: cap, truncated,
             cursor: truncated ? `${nth(listed, listed.length - 1).dependent}#${nth(listed, listed.length - 1).candidate}` : null,
             wrote: false, corrections_read: read, ...(read ? {} : { corrections_why: CORRECTIONS_UNREAD }),
             says: localize("reevaluation.index.corrected_says", "each finding listed rests on a side a member's resolution named wrong; that side still resolves and says it was corrected, nothing resting on it was moved, and a recorded re-evaluation closes the cause") };
  }

  /* ---------------------------------------------------------------- R30: a case edition withdrawn or contested */

  /** R30: each (dependent, entry) a standing `withdrawal` or `contested` cause names, in dependent then entry order after
   *  `after` (`<dependent>#<entry>`, split at the first `#`, which no bundle id holds), at most `limit` (1–200, default
   *  200), with `truncated` and `cursor` (the last entry's key when more follow). A cause a recorded re-evaluation closed
   *  is not listed (R16). A dependent the viewer may not see is withheld and not counted (R20). Writes nothing. */
  /** @param {ListArgs} [args] @returns {DocketDependentsAnswer} */
  docketDependents({ after = null, limit = null, viewer = null } = {}) {
    const cap = clamp(limit, DOCKET_LIMIT_DEFAULT, DOCKET_LIMIT_MAX);
    const aft = String(after ?? "");
    const cut = aft.indexOf("#");
    const [aDep, aEntry] = cut >= 0 ? [aft.slice(0, cut), aft.slice(cut + 1)] : [aft, ""];
    const visible = this.#redactor(viewer);
    const dk = this.#docket();
    const d = dk.get();
    const pinned = [...d.pinned.keys()];
    /** @type {BasisLeg[]} */
    const legs = pinned.length
      ? this.#rows(`SELECT bundle_id, ord, target_id FROM inquiry_basis WHERE target_id IN (SELECT value FROM json_each(?))
                     ORDER BY bundle_id, ord`, JSON.stringify(pinned)) : [];
    /** @type {Map<string, (Cause & {entry: string})[]>} */
    const byPair = new Map(this.#withdrawn(legs, visible, dk).byPair);
    for (const f of d.contested.keys())
      if (visible(f) !== null && this.#one(`SELECT 1 AS x FROM bundles WHERE bundle_id=?`, f))
        byPair.set(`${f}\u0000${f}`, [...(byPair.get(`${f}\u0000${f}`) || []), ...this.#contestedOn(f, dk)]);
    const pairs = [...byPair.keys()].map(pairOf);
    const records = this.#records(pairs);
    /** @type {Map<string, DocketEntryListed>} */
    const byKey = new Map(/** @type {[string, DocketEntryListed][]} */ ([]));
    for (const [dep, t] of pairs) {
      for (const c of this.#split(dep, t, held(byPair, `${dep}\u0000${t}`), records).open) {
        const k = `${dep}\u0000${c.entry}`;
        if (!byKey.has(k)) byKey.set(k, { dependent: dep, entry: c.entry, kind: c.source, case: c.case, since: c.since,
          ...(c.source === "withdrawal" ? { withdrawn_editions: c.withdrawn_editions } : { edition: c.edition }),
          legs: /** @type {DocketLegListed[]} */ ([]), detail: c.detail });
        if (c.source === "withdrawal") held(byKey, k).legs.push({ target: t, ord: c.ord, edition: c.edition, sha: c.sha });
      }
    }
    /** @param {string} a @param {string} b @returns {number} */
    const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    const entries = [...byKey.values()]
      .filter((e) => e.dependent > aDep || (e.dependent === aDep && e.entry > aEntry))
      .sort((a, b) => cmp(a.dependent, b.dependent) || cmp(a.entry, b.entry));
    for (const e of entries) e.legs.sort((a, b) => cmp(a.target, b.target) || (Number(a.ord) - Number(b.ord)));
    const listed = entries.slice(0, cap);
    const truncated = entries.length > cap;
    return { ok: true, entries: listed, count: listed.length, limit: cap, truncated,
             cursor: truncated ? `${nth(listed, listed.length - 1).dependent}#${nth(listed, listed.length - 1).entry}` : null,
             wrote: false, ...dk.flags(),
             says: localize("reevaluation.index.docket_says", "each finding listed rests on a member finding of a case edition withdrawn on its docket, or is a member finding of an edition a filed response contests; nothing was moved or regraded, no docket entry is evidence, and a recorded re-evaluation closes the cause") };
  }

  /** R30, R8: told by `docket` after its withdrawal or contesting act commits (its R13). Tells R8's listeners once, as
   *  `kind: "withdrawal"` or `kind: "contested"`, `subject` the entry, with the dependents R30's arm answers for that
   *  entry now, as the plane reads them (no viewer: a listener is the plane's own, R28's precedent): for a withdrawal the
   *  live legs resting on its pinned findings, each `{bundle_id, ord, role, state, target}`; for a contesting entry its
   *  member findings, each `{bundle_id}`. Writes nothing and never throws; a kind it does not know tells nothing. */
  /** @param {{kind?: unknown, case?: unknown, entry?: unknown}} [telling] @returns {ToldAnswer} */
  docketActed({ kind = null, case: caseId = null, entry = null } = {}) {
    try {
      const e = str(entry), c = str(caseId);
      if (typeof kind !== "string" || !DOCKET_KINDS.includes(kind) || !e)
        return { ok: true, told: false, why: word("reevaluation.why.withdrawal_contesting_entry") };
      const dk = this.#docket();
      const rec = dk.get().entries.get(`${kind}\u0000${e}`);
      const found = !!rec && (!c || rec.case === c);
      /** @type {BasisDependent[]} */
      let dependents = [];
      if (found && kind === "withdrawal") {
        const pinned = [...new Set(rec.findings.map((f) => f.bundle_id))];
        /** @type {BasisLeg[]} */
        const legs = pinned.length
          ? this.#rows(`SELECT bundle_id, ord, target_id FROM inquiry_basis WHERE target_id IN (SELECT value FROM json_each(?))
                         ORDER BY bundle_id, ord`, JSON.stringify(pinned)) : [];
        /* the pair's key holds the dependent */
        dependents = [...this.#withdrawn(legs, (id) => id ?? null, dk, e).byPair.entries()]
          .flatMap(([k, list]) => list.map((x) => ({ bundle_id: pairOf(k)[0], ord: x.ord, role: x.role,
                                                     state: x.state, target: x.finding })));
      } else if (found)
        dependents = [...new Set(rec.findings.map((f) => f.bundle_id))].sort().map((bundle_id) => ({ bundle_id }));
      const since = found && rec.at ? rec.at : this.#when();
      /** @type {DocketTold} */
      const out = { ok: true, told: true, kind, case: c ?? rec?.case ?? null, entry: e, dependents: dependents.length,
                    ...(found ? {} : { entry_read: false }), ...dk.flags() };
      this.#tellAfterCommit({ kind, subject: e, source: kind, since, case: out.case,
        ...(kind === "withdrawal" ? { withdrawn_editions: found ? ("editions" in rec ? rec.editions : undefined) : [] }
          : { edition: found ? ("edition" in rec ? rec.edition : undefined) : null }),
        detail: `${kind === "withdrawal" ? "a case edition was withdrawn" : "a filed response contests a case edition"} `
          + `on the docket of case ${out.case ?? "(unnamed)"} (entry ${e}); `
          + `${dependents.length ? "what rests on it is named" : "nothing here rests on it"}`,
        dependents }, out);
      return out;
    } catch { return { ok: true, told: false, why: word("reevaluation.why.docket_read") }; }
  }

  /* ---------------------------------------------------------------- R31: an acceptance withdrawn */

  /** R31, R8 (DEC-96 item 1): told by `case-import` after its withdrawal of an acceptance commits (its R7). Tells R8's
   *  listeners once, as `kind: "acceptance"`, `subject` the withdrawal, with the dependents R31's arm answers for that
   *  withdrawal now, as the plane reads them (no viewer: a listener is the plane's own, R28's precedent; N531), each
   *  `{bundle_id, ord, role, state, target, group, case, detail}`, the detail naming the source group and case.
   *  `withdrawal` is its id (or an object carrying one). Writes nothing and never throws; a withdrawal accepted work does
   *  not answer is still told, with no dependents, and says so. */
  /** @param {{withdrawal?: unknown}} [telling] @returns {ToldAnswer} */
  acceptanceWithdrawn({ withdrawal = null } = {}) {
    try {
      const id = str(withdrawal && typeof withdrawal === "object" ? ("withdrawal" in withdrawal ? withdrawal.withdrawal : undefined) : withdrawal);
      if (!id) return { ok: true, told: false, why: word("reevaluation.why.named_withdrawal_told") };
      const aw = this.#accepted();
      const rec = aw.get().entries.get(id) || null;
      /** @type {BasisDependent[]} */
      let dependents = [];
      if (rec && rec.refs.length) {
        /** @type {BasisLeg[]} */
        const legs = this.#rows(`SELECT bundle_id, ord, target_id FROM inquiry_basis WHERE target_id IN (SELECT value FROM json_each(?))
                                  ORDER BY bundle_id, ord`, JSON.stringify(rec.refs));
        dependents = [...this.#acceptanceOn(legs, (x) => x ?? null, aw, null, id, { plane: true }).byPair.entries()]
          .flatMap(([k, list]) => list.map((x) => ({ bundle_id: pairOf(k)[0], ord: x.ord, role: x.role,
                                                     state: x.state, target: x.ref, group: x.group, case: x.case,
                                                     detail: x.detail })));
      }
      const since = rec && rec.at ? rec.at : this.#when();
      /** @type {AcceptanceTold} */
      const out = { ok: true, told: true, kind: "acceptance", withdrawal: id, dependents: dependents.length,
                    ...(rec ? {} : { withdrawal_read: false }), ...aw.flags() };
      this.#tellAfterCommit({ kind: "acceptance", subject: id, source: "acceptance", since,
        import: rec ? rec.import : null, edition: rec ? rec.edition : null, refs: rec ? rec.refs : [],
        detail: localize("reevaluation.index.this_teams_acceptance_of_another", "this team's acceptance of another team's work was withdrawn ({id}{v1}); {v2}", { id: String(id), v1: String(rec ? `, edition ${rec.edition}` : ""), v2: String(dependents.length ? localize("reevaluation.index.acceptance_rests_on_it", "what rests on it is named") : localize("reevaluation.index.acceptance_nothing_here", "nothing here rests on it")) }),
        dependents }, out);
      return out;
    } catch { return { ok: true, told: false, why: word("reevaluation.why.accepted_work_read") }; }
  }

  /* ---------------------------------------------------------------- R33: a cited edition moved at its publisher */

  /* R33: the live legs on an imported finding reference, read for the listing and the telling (every ref leg, in
     (dependent, ord) order; the arm keeps those of a moved import). */
  /** @returns {BasisLeg[]} */
  #refLegs() {
    return /** @type {BasisLeg[]} */ (this.#rows(`SELECT bundle_id, ord, target_id FROM inquiry_basis WHERE target_id LIKE 'imported:%'
                        ORDER BY bundle_id, ord`)).filter((l) => isRef(l.target_id));
  }

  /** R33: each (dependent, move) a standing `cited_case_moved` cause names, in dependent then move order (the order this
   *  copy recorded the moves) after `after` (`<dependent>#<move>`, split at the first `#`, which no bundle id holds), at
   *  most `limit` (1–200, default 200), with `truncated` and `cursor` (the last entry's key when more follow). Each entry
   *  names the legs the move reaches. A cause a recorded re-evaluation closed is not listed (R16). A dependent the viewer
   *  may not see is withheld and not counted (R20); the group and case are stated where the viewer sees the ref. For
   *  `queue-producers`' findings (its R32). Writes nothing. */
  /** @param {ListArgs} [args] @returns {CitedDependentsAnswer} */
  citedCaseDependents({ after = null, limit = null, viewer = null } = {}) {
    const cap = clamp(limit, CITED_LIMIT_DEFAULT, CITED_LIMIT_MAX);
    const aft = String(after ?? "");
    const cut = aft.indexOf("#");
    const [aDep, aMove] = cut >= 0 ? [aft.slice(0, cut), aft.slice(cut + 1)] : [aft, ""];
    const visible = this.#redactor(viewer);
    const refs = this.#refSeer(viewer);
    const mv = this.#publisherMoves();
    const { order } = mv.get();
    const byPair = this.#citedMovedOn(this.#refLegs(), visible, mv, (ref) => refs.seen(ref)).byPair;
    const pairs = [...byPair.keys()].map(pairOf);
    const records = this.#records(pairs);
    /** @type {Map<string, CitedEntryListed>} */
    const byKey = new Map(/** @type {[string, CitedEntryListed][]} */ ([]));
    for (const [dep, t] of pairs) {
      for (const c of this.#split(dep, t, held(byPair, `${dep}\u0000${t}`), records).open) {
        const k = `${dep}\u0000${c.move}`;
        if (!byKey.has(k)) byKey.set(k, { dependent: dep, move: c.move, import: c.import, group: c.group, case: c.case,
          kind: c.kind, edition: c.edition, seq: c.seq, date: c.date, since: c.since,
          ...(c.kind === "edition" ? { what_changed: c.what_changed } : { reason: c.reason }),
          key_listed: c.key_listed, taken_back: c.taken_back, legs: /** @type {CitedLegListed[]} */ ([]), detail: c.detail });
        held(byKey, k).legs.push({ target: t, ord: c.ord, cited_edition: c.cited_edition });
      }
    }
    /** @param {string} a @param {string} b @returns {number} */
    const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    /* a move the cursor names that is not read now is passed whole, so nothing is listed twice */
    const aIdx = aMove ? (order.has(aMove) ? held(order, aMove) : Infinity) : -1;
    const entries = [...byKey.values()]
      .filter((e) => e.dependent > aDep || (e.dependent === aDep && held(order, e.move) > aIdx))
      .sort((a, b) => cmp(a.dependent, b.dependent) || (held(order, a.move) - held(order, b.move)));
    for (const e of entries) e.legs.sort((a, b) => cmp(a.target, b.target) || (a.ord - b.ord));
    const listed = entries.slice(0, cap);
    const truncated = entries.length > cap;
    return { ok: true, entries: listed, count: listed.length, limit: cap, truncated,
             cursor: truncated ? `${nth(listed, listed.length - 1).dependent}#${nth(listed, listed.length - 1).move}` : null,
             wrote: false, ...mv.flags(), ...refs.flags(),
             says: localize("reevaluation.index.acceptance_says", "each finding listed rests on another team's finding at an edition its publisher has since replaced or withdrawn; nothing was moved or regraded, the finding keeps answering as that edition published it, and a recorded re-evaluation closes the cause") };
  }

  /** R33, R8 (DEC-101 (3)): told by `case-import` after a docket read that recorded the move commits (its R18). Tells
   *  R8's listeners once, as `kind: "cited_case_moved"`, `subject` the move, with the dependents R33's arm answers for
   *  that move now, as the plane reads them (no viewer: a listener is the plane's own, R28's precedent), each
   *  `{bundle_id, ord, role, state, target, cited_edition, group, case, detail}`. `move` is its id (or an object
   *  carrying one). Writes nothing and never throws; a move accepted work does not answer is still told, with no
   *  dependents, and says so. */
  /** @param {{move?: unknown}} [telling] @returns {ToldAnswer} */
  citedCaseMoved({ move = null } = {}) {
    try {
      const id = str(move && typeof move === "object" ? ("move" in move ? move.move : undefined) : move);
      if (!id) return { ok: true, told: false, why: word("reevaluation.why.named_move_told") };
      const mv = this.#publisherMoves();
      const rec = mv.get().entries.get(id) || null;
      /** @type {BasisDependent[]} */
      const dependents = !rec ? []
        : [...this.#citedMovedOn(this.#refLegs(), (x) => x ?? null, mv, () => true, id).byPair.entries()]
          .flatMap(([k, list]) => list.map((x) => ({ bundle_id: pairOf(k)[0], ord: x.ord, role: x.role,
                                                     state: x.state, target: x.ref, cited_edition: x.cited_edition,
                                                     group: x.group, case: x.case, detail: x.detail })));
      const since = rec && rec.at ? rec.at : this.#when();
      /** @type {CitedTold} */
      const out = { ok: true, told: true, kind: CITED_CASE_MOVED, move: id, dependents: dependents.length,
                    ...(rec ? {} : { move_read: false }), ...mv.flags() };
      const what = !rec ? "moved" : rec.kind === "edition" ? `published edition ${rec.edition}`
        : rec.edition === "all" ? word("reevaluation.withdrew_edition") : `withdrew edition ${rec.edition}`;
      this.#tellAfterCommit({ kind: CITED_CASE_MOVED, subject: id, source: CITED_CASE_MOVED, since,
        import: rec ? rec.import : null, group: rec ? rec.group : null, case: rec ? rec.case : null,
        move_kind: rec ? rec.kind : null, edition: rec ? rec.edition : null, seq: rec ? rec.seq : null,
        taken_back: rec ? rec.taken_back : null,
        detail: `the publisher of a cited case ${what}${rec && rec.case ? ` (case ${rec.case})` : ""} (move ${id}); `
          + `${dependents.length ? "what rests on it is named" : "nothing here rests on it"}`,
        dependents }, out);
      return out;
    } catch { return { ok: true, told: false, why: word("reevaluation.why.accepted_work_read") }; }
  }

  /* ---------------------------------------------------------------- R10, R11: the cross-version notice (D-394) */

  /** R10–R11: one question (`target=`: every leg of it, those resting on a passage carrying content's notice) or one
   *  passage (`content=`). A READ that writes nothing. `limit` bounds the legs answered for a question, clamped to
   *  1–200, and the applied figure is what is published, with `truncated`. */
  /** @param {{target?: unknown, content?: unknown, limit?: unknown, viewer?: unknown}} [args] @returns {VersionNoticeAnswer} */
  versionNotice({ target = null, content = null, limit = null, viewer = null } = {}) {
    /** @param {SubjectCode} code @param {string} detail @param {{target: string}} [extra] @returns {SubjectRefusal} */
    const refusal = (code, detail, extra) => {
      const row = VERSION_NOTICE_SUBJECT_CHECKS[code];
      return { ok: false, reason: code, code, check: row.check, translation: row.translation,
               detail, ...(extra || {}) };
    };
    const tgt = String(target ?? "").trim();
    const cid = String(content ?? "").trim();
    /** @type {{ord: number, target: string, content_id: string | null}[]} */
    let legs = [];
    /** @type {object[]} */
    let rows = [];
    let truncated = false;
    /** @type {string | null} */
    let inquiry = null;
    /* DEC-49 REGION is-version-notice-subject */
    if ((tgt && cid) || (!tgt && !cid))
      return refusal("VERSION_NOTICE_NO_SUBJECT",
        tgt ? "pass target=<INQ-…> OR content=<content id>, not both: a notice is about one subject."
            : "pass target=<INQ-…> (every passage a question rests on) or content=<content id> (one passage).");
    if (tgt) {
      /** @type {{bundle_id: string, object_type: string | null} | null} */
      const b = this.#one(`SELECT bundle_id, object_type FROM bundles WHERE bundle_id=?`, tgt);
      if (!b || normalizeType(b.object_type) !== "inquiry" || !this.#visible(b.bundle_id, viewer))
        return refusal("VERSION_NOTICE_NO_INQUIRY",
          `no question by the id '${tgt.slice(0, 60)}' is readable here. A question you may not see `
          + `answers exactly as one that does not exist.`, { target: tgt });
      inquiry = b.bundle_id;
    } else {
      const passage = this.content.passageNotice({ contentId: cid, viewer });
      if (!passage.ok) return passage;
      if ("states" in passage) {
        const { ok, states, grades, wrote, proposal_only, visible_to, ...notice } = passage;
        rows = [notice];
      } else {
        const { ok, ...notice } = passage;
        rows = [notice];
      }
    }
    /* END DEC-49 REGION is-version-notice-subject */
    const max = clamp(limit, VERSION_NOTICE_LEGS_MAX, VERSION_NOTICE_LEGS_MAX);
    if (inquiry) {
      /** @type {{ord: number, target: string, content_id: string | null}[]} */
      const page = this.#rows(
        `SELECT b.ord AS ord, b.target_id AS target, b.content_id AS content_id
           FROM inquiry_basis b WHERE b.bundle_id=? ORDER BY b.ord LIMIT ?`, inquiry, max + 1);
      truncated = page.length > max;
      legs = page.slice(0, max);
      const ids = [...new Set(legs.map((l) => l.content_id).filter(Boolean))];
      /* `LIMIT ?` at the id count: the set is already bounded by the leg cap above, and saying so in the SQL is what
         lets a bounds census see it. */
      rows = ids.length
        ? this.#rows(`SELECT content_id, capture_sha, bundle_id, extent_kind, extent, ref, cited_as FROM content
                       WHERE content_id IN (SELECT value FROM json_each(?)) LIMIT ?`, JSON.stringify(ids), ids.length)
        : [];
    }
    const memo = new Map(/** @type {[unknown, unknown][]} */ ([]));
    const byId = new Map(rows.map((r) => ["content_id" in r ? r.content_id : undefined, inquiry ? this.content.noticeForRow(r, viewer, memo) : r]));
    const notices = inquiry
      ? legs.map(/** @returns {object} */ (l) => l.content_id && byId.has(l.content_id)
          ? { ord: l.ord, target: l.target, ...byId.get(l.content_id) }
          : { ord: l.ord, target: l.target, content_id: null, state: "not_asked", newer: null,
              says: null, affects: null,
              why: localize("reevaluation.index.no_cited_passage", "this leg rests on no cited passage (it cites another question, or a document this record holds no bytes of), so there is no capture whose newer versions could be asked about") })
      : [...byId.values()];
    return {
      ok: true, target: inquiry, content: inquiry ? null : cid,
      notices, count: notices.length, limit: inquiry ? max : 1, truncated,
      states: VERSION_NOTICE_STATES, grades: VERSION_NOTICE_GRADES,
      wrote: false, proposal_only: true,
      visible_to: localize("reevaluation.index.visible_to_chains", "the version chains here are the ones visible to you; a version filed in a project you were not invited to is not in them"),
      says: word("reevaluation.says.notice_computed_stored"),
    };
  }

  /* ---------------------------------------------------------------- R12, R13: the "changed from" audit (D-256) */

  /** R12–R13: every "changed from" sentence already written, checked against the version chain, and not one byte of any
   *  body rewritten (BOB #31, 2026-09-23 22:22Z: the bodies stay as written and the correction is the READ). The
   *  bundle's own version is found from the record (its `register` rows joined to `captured_locators`), never from its
   *  prose; the frontmatter's `content_hash` only breaks a tie. It reads the LIVE bundle.md of every bundle and matches
   *  the literal the writer emitted, so a sentence present only in a superseded snapshot, or retyped in other words, is
   *  not counted. Undetermined is never evidence the sentence was right. */
  /** @param {{limit?: unknown, offset?: unknown}} [args] @returns {AuditAnswer} */
  changedFromAudit({ limit = null, offset = 0 } = {}) {
    const cap = clamp(limit, CHANGED_FROM_AUDIT_LIMIT_DEFAULT, CHANGED_FROM_AUDIT_LIMIT_MAX);
    const from = Math.max(0, Math.floor(Number(offset) || 0));
    const lit = CHANGED_FROM_SENTENCE;
    const named = new RegExp(lit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^()\\s]+)\\)", "g");
    /** @type {{bundle_id: string, content: string}[]} */
    const rows = this.#rows(
      `SELECT bundle_id, content FROM files WHERE path = 'bundle.md' AND instr(content, ?) > 0
        ORDER BY bundle_id`, lit);
    const out = { wrong: 0, right: 0, undetermined: 0 };
    const all = rows.map(/** @returns {AuditEntry} */ (r) => {
      const ids = [...new Set([...String(r.content).matchAll(named)].map((m) => m[1]))];
      const base = { bundle_id: r.bundle_id, named: ids.length === 1 ? ids[0] : null };
      /** @param {string} why @param {AuditExtra} [extra] @returns {AuditEntry} */
      const undetermined = (why, extra = {}) =>
        ({ ...base, verdict: "undetermined", why, predecessor: null, ...extra });
      if (ids.length !== 1) return undetermined(ids.length ? "several_named" : "no_named_id", { named_all: ids });
      /** @type {{address_norm: string, capture_sha: string}[]} */
      const pairs = this.#rows(
        `SELECT DISTINCT cl.address_norm AS address_norm, cl.capture_sha AS capture_sha
           FROM register r JOIN captured_locators cl ON cl.capture_sha = r.capture_sha
          WHERE r.bundle_id = ? ORDER BY cl.address_norm, cl.capture_sha`, r.bundle_id);
      let pair = pairs.length === 1 ? pairs[0] : null;
      if (pairs.length > 1) {
        const h = /^\s*content_hash:\s*"?([0-9a-fA-F]{64})"?\s*$/m.exec(String(r.content));
        const hits = h ? pairs.filter((p) => p.capture_sha === there(h[1]).toLowerCase()) : [];
        pair = hits.length === 1 ? hits[0] : null;
        if (!pair) return undetermined("several_versions_held", { versions_held: pairs.length });
      }
      if (!pair) return undetermined("no_version_held");
      const c = this.provenance.versionChain({ addressNorm: pair.address_norm, at: pair.capture_sha, limit: 1,
                                               viewer: MACHINE_ADMIN });
      if (!c || !c.ok) return undetermined("no_version_held");
      const at = { address_norm: pair.address_norm, capture_sha: pair.capture_sha, at_index: c.at_index };
      if (!c.predecessor) return undetermined("no_prior_version", at);
      const predecessor = { bundle_id: c.predecessor.bundle_id, capture_sha: c.predecessor.capture_sha,
                            first_retrieved: c.predecessor.first_retrieved };
      return { ...base, verdict: c.predecessor.bundle_id === ids[0] ? "right" : "wrong",
               ...at, sole_prior: c.at_index === 1, predecessor };
    });
    for (const a of all) out[a.verdict]++;
    const listed = all.slice(from, from + cap);
    return {
      ok: true,
      affected: all.length,
      wrong: out.wrong, right: out.right, undetermined: out.undetermined,
      bundles: listed, count: listed.length, total: all.length,
      limit: cap, offset: from, truncated: from + listed.length < all.length,
      wrote: false,
      note: "read-only: every body stays as written (BOB #31, 2026-09-23 22:22Z); this answer is the correction. "
        + "'undetermined' is the chain unable to check a sentence, never evidence it was right.",
    };
  }

  /* ---------------------------------------------------------------- R14: the pushed notice (REC-222) */

  /** R14: a bounded sweep over the basis legs that rest on a passage (inquiry R40), in (holder, ord) order after
   *  `after` (`<holder>#<ord>`). For each, content's notice is read as the record holds it (a machine viewer); each
   *  newer capture graded affected or undetermined raises ONE notice per (holder, reference, newer capture), never for A
   *  or B, and never where the chain could not be read (`chain_unread`, K102: a pushed notice needs a newer capture to
   *  exist; the pull read keeps answering it as undetermined by name). A notice once raised, open or closed, is never
   *  raised again; a yet newer capture raises its own. A divided holder's legs are frozen history and raise nothing.
   *  R8's listeners are told of each notice raised, after the sweep's writes commit. */
  /** @param {{limit?: unknown, after?: unknown}} [args] @returns {RaiseNoticesAnswer} */
  raiseNotices({ limit = null, after = null } = {}) {
    const cap = clamp(limit, NOTICE_SWEEP_DEFAULT, NOTICE_SWEEP_MAX);
    const aft = String(after ?? "");
    const inCases = aft.startsWith(CASE_CURSOR);
    const m = inCases ? null : /^(.*)#(\d+)$/.exec(aft);
    const [aHolder, aOrd] = m ? [m[1], Number(m[2])] : ["", -1];
    /** @type {{holder: string, ord: number, target_id: string, content_id: string}[]} */
    const page = inCases ? [] : this.#rows(
      `SELECT ib.bundle_id AS holder, ib.ord AS ord, ib.target_id AS target_id, ib.content_id AS content_id
         FROM inquiry_basis ib
        WHERE ib.content_id IS NOT NULL AND ib.content_id <> ''
          AND (ib.bundle_id > ? OR (ib.bundle_id = ? AND ib.ord > ?))
        ORDER BY ib.bundle_id, ib.ord LIMIT ?`, aHolder, aHolder, aOrd, cap + 1);
    let truncated = page.length > cap;
    const legs = page.slice(0, cap);
    const holders = [...new Set(legs.map((l) => l.holder))];
    const divided = new Set(holders.length
      ? /** @type {{bundle_id: string}[]} */ (this.#rows(`SELECT bundle_id FROM bundles WHERE bundle_id IN (SELECT value FROM json_each(?))
                     AND current_state = 'divided' LIMIT ?`, JSON.stringify(holders), holders.length)).map((r) => r.bundle_id)
      : []);
    const ids = [...new Set(legs.map((l) => l.content_id))];
    const rows = new Map((ids.length
      ? /** @type {ContentRow[]} */ (this.#rows(`SELECT content_id, capture_sha, bundle_id, extent_kind, extent, ref, cited_as FROM content
                     WHERE content_id IN (SELECT value FROM json_each(?)) LIMIT ?`, JSON.stringify(ids), ids.length))
      : []).map((r) => [r.content_id, r]));
    /** @type {Map<unknown, unknown>} */
    const memo = new Map(/** @type {[unknown, unknown][]} */ ([]));
    /** @type {Map<string, NoticeRead | null>} */
    const noticeMemo = new Map(/** @type {[string, NoticeRead | null][]} */ ([]));
    /* R36: the held standards' portions, read once for the batch and only when it holds a leg; each leg's newer versions
       at other addresses read once per passage. */
    const across = this.#acrossReader(legs.length > 0, memo);
    /* R26: the case half runs once the legs are read to their end, with what is left of this batch's limit. */
    const cases = truncated ? null : this.#caseHalf(inCases ? aft.slice(CASE_CURSOR.length) : "", cap - legs.length, memo);
    const when = this.#when();
    /** @type {RaisedNotice[]} */
    const raised = [];
    /** @type {Regraded[]} */
    const regraded = [];
    let examined = 0, unread = 0;
    this.record.transact(() => {
      for (const l of legs) {
        const row = rows.get(l.content_id);
        if (!row || divided.has(l.holder)) continue;
        examined++;
        let n = noticeMemo.get(l.content_id);
        if (!n) {
          try { n = this.content.noticeForRow(row, MACHINE_ADMIN, memo); } catch { n = null; }
          noticeMemo.set(l.content_id, n);
        }
        /* A chain that could not be read raises nothing along it (K102); R36's other addresses are read apart. */
        const chained = !!n && n.state !== "chain_unread";
        if (!chained) unread++;
        /* R41: the notices of this leg still open, by the newer capture each waits on. */
        const open = new Map(/** @type {OpenNoticeRow[]} */ (this.#rows(
          `SELECT notice_id, newer_capture, grade, affects FROM reevaluation_notices
            WHERE holder=? AND ord=? AND content_id=? AND state='open'`, l.holder, l.ord, l.content_id))
          .map((o) => [o.newer_capture, o]));
        for (const c of [...(chained && n ? n.candidates || [] : []), ...across.of(row)]) {
          const cur = open.get(c.capture_sha);
          if (cur) {
            this.#regrade("reevaluation_notices", cur, c, regraded);
            continue;
          }
          if (typeof c.affects !== "string" || !RAISED_ON.includes(c.affects)) continue;
          const id = `RN-${sha256HexSync(`${l.holder}\u0000${l.ord}\u0000${l.content_id}\u0000${c.capture_sha}`).slice(0, 24)}`;
          if (this.#one(`SELECT 1 AS x FROM reevaluation_notices WHERE notice_id=?`, id)) continue;
          this.sql.exec(
            `INSERT INTO reevaluation_notices (notice_id, holder, ord, content_id, target_id, capture_sha, newer_capture,
                                               newer_bundle, grade, affects, raised_at, state, newer_content, across)
             VALUES (?,?,?,?,?,?,?,?,?,?,?, 'open', ?, ?)`,
            id, l.holder, l.ord, l.content_id, l.target_id, row.capture_sha, c.capture_sha, c.bundle_id ?? null,
            c.grade ?? null, c.affects, when, c.across ? c.content_id : null, c.across ? JSON.stringify(c.across) : null);
          raised.push({ notice: id, holder: l.holder, ord: l.ord, content_id: l.content_id, target: l.target_id,
                        capture_sha: row.capture_sha, newer_capture: c.capture_sha, grade: c.grade ?? null,
                        affects: c.affects, ...(c.across ? { newer_content: c.content_id, across: c.across } : {}) });
        }
      }
      for (const p of cases ? cases.parts : []) {
        examined++;
        const n = p.notice;
        if (!n || n.state === "chain_unread") { unread++; continue; }
        const open = new Map(/** @type {OpenNoticeRow[]} */ (this.#rows(
          `SELECT notice_id, newer_capture, grade, affects FROM reevaluation_case_notices
            WHERE case_id=? AND part=? AND capture_sha=? AND state='open'`, p.case, p.part, p.capture_sha))
          .map((o) => [o.newer_capture, o]));
        for (const c of n.candidates || []) {
          const cur = open.get(c.capture_sha);
          if (cur) {
            this.#regrade("reevaluation_case_notices", cur, c, regraded);
            continue;
          }
          if (typeof c.affects !== "string" || !RAISED_ON.includes(c.affects)) continue;
          const id = `RC-${sha256HexSync(`${p.case}\u0000${p.part}\u0000${p.capture_sha}\u0000${c.capture_sha}`).slice(0, 24)}`;
          if (this.#one(`SELECT 1 AS x FROM reevaluation_case_notices WHERE notice_id=?`, id)) continue;
          this.sql.exec(
            `INSERT INTO reevaluation_case_notices (notice_id, case_id, edition, project, ord, part, capture_sha,
                                                    newer_capture, newer_bundle, grade, affects, owners, raised_at, state)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'open')`,
            id, p.case, p.edition, p.project, p.ord, p.part, p.capture_sha, c.capture_sha,
            c.bundle_id ?? null, c.grade ?? null, c.affects, JSON.stringify(p.owners), when);
          raised.push({ notice: id, kind: "case", case: p.case, edition: p.edition, project: p.project, ord: p.ord,
                        part: p.part, capture_sha: p.capture_sha, newer_capture: c.capture_sha,
                        grade: c.grade ?? null, affects: c.affects, owners: p.owners });
        }
      }
      return null;
    });
    const last = legs.length ? legs[legs.length - 1] : null;
    let cursor = truncated && last ? `${last.holder}#${last.ord}` : null;
    if (cases && cases.cursor !== null) { truncated = true; cursor = `${CASE_CURSOR}${cases.cursor}`; }
    /** @type {RaiseNoticesAnswer} */
    const out = { ok: true, examined, chain_unread: unread, raised, count: raised.length, regraded, limit: cap, truncated, cursor,
                  ...(across.read() ? {} : { standards_read: false, standards_why: STANDARDS_UNREAD }),
                  ...(cases && cases.absent ? { case_parts_absent: true, case_parts_why: localize("reevaluation.index.case_parts_no_owner_told", "no module has registered the cited parts of a case edition, so no case's owners were told of a newer version of what it cites; that is not the same as none") } : {}),
                  says: localize("reevaluation.index.notices_says", "a notice is raised once per question, leg and newer capture, and once per case, cited part and newer capture to that case's owners, only where the newer version affects the passage or whether it does is undetermined; nothing was moved, and only a member's act moves a reference") };
    /* R8 (N406): each notice raised is told once the sweep's writes have committed, and a caller's transaction around
       it has too; a rolled-back sweep raised nothing and tells nothing. */
    for (const r of raised) {
      /** @type {BasisEvent} */
      const told = r.kind === "case"
        ? { kind: "passage", subject: r.part, source: "newer_capture", since: when,
            detail: `a newer capture of ${r.part} (${r.newer_capture.slice(0, 12)}), cited by case ${r.case}, grades it `
                  + `${r.grade ?? "undetermined"} (${r.affects})`,
            dependents: [], case: { case: r.case, edition: r.edition, project: r.project, owners: r.owners },
            captures: { cited: r.capture_sha, newer: r.newer_capture }, grade: r.grade, affects: r.affects, notice: r.notice }
        : { kind: "passage", subject: r.content_id, source: "newer_capture", since: when,
            detail: r.across
              ? `a newer version of the same portion of law (${r.across.key}, ${r.across.portion}) is held at another `
                + `address (${r.newer_capture.slice(0, 12)}); compared with this passage it grades `
                + `${r.grade ?? "undetermined"} (${r.affects})`
              : `a newer capture of ${r.target} (${r.newer_capture.slice(0, 12)}) grades `
                + `this passage ${r.grade ?? "undetermined"} (${r.affects})`,
            dependents: [{ bundle_id: r.holder, ord: r.ord }],
            captures: { cited: r.capture_sha, newer: r.newer_capture },
            grade: r.grade, affects: r.affects, notice: r.notice,
            ...(r.across ? { across: r.across, newer_content: r.newer_content } : {}) };
      this.#tellAfterCommit(told, out);
    }
    return out;
  }

  /* R41: an OPEN notice follows the sweep's newest reading of the newer capture it waits on: its stored grade and
     `affects` become `content`'s answer for that reading, in the same tick, whatever they now are (an unchanged reading
     writes nothing). It stays open and is not told again (R8: one telling per raise); only a member's act closes it
     (R15). A settled notice is never in `cur`, so it keeps the grade it was settled with. */
  /** @param {string} table @param {OpenNoticeRow} cur @param {NoticeCandidate | AcrossCandidate} c @param {Regraded[]} regraded @returns {void} */
  #regrade(table, cur, c, regraded) {
    const grade = c.grade ?? null;
    if ((cur.grade ?? null) === grade && cur.affects === c.affects) return;
    this.sql.exec(`UPDATE ${table} SET grade=?, affects=? WHERE notice_id=? AND state='open'`, grade, c.affects, cur.notice_id);
    regraded.push({ notice: cur.notice_id, newer_capture: c.capture_sha, grade_before: cur.grade ?? null,
                    affects_before: cur.affects, grade, affects: c.affects });
  }

  /** R36 (X73, K1446; N589, N590): R14's notice across addresses, for one sweep batch. A reference pinned to a held
   *  standard's portion (its content id is the portion's content id, `standards` R18) has a newer version at another
   *  address when `standards` holds the same instrument key and portion at another capture, or holds the key and portion
   *  a member-recorded renumbering or recodification names (`addressesOf`, its R24), and that capture was first
   *  retrieved after the pinned one (provenance's `captured_locators`, R48) and is held at none of the addresses the
   *  pinned capture is: an address is never matched to another by its text. The standards are read where they are
   *  needed, through `standards.standardsWithPortion` (the passage's own standards) and `standards.standardsAt` (those
   *  at a key and portion), its R32, never by paging `standardsIn`; an answer `standards` marks `truncated` (or one that
   *  fails) leaves `read` false, so the sweep says by name that a notice may be missing (R21). Whether the newer version
   *  is newer and the same work and portion is decided here; how it touches the passage is content's comparison of the
   *  two captures (`passageAcross`, its R55), its grade, reason and why kept, and `undetermined` by name where it gives
   *  no answer (R21), never A or B by default. `enabled` false reads nothing. Answers `{of(row), read()}`: `of` the
   *  candidates for one content row, each `{capture_sha, bundle_id, content_id, grade, affects, across}`. Reads only. */
  /** @param {boolean} enabled @param {Map<unknown, unknown>} [memo] @returns {AcrossReader} */
  #acrossReader(enabled, memo = new Map(/** @type {[unknown, unknown][]} */ ([]))) {
    let ok = true;
    /** @param {VersionsAnswer | null} a @returns {HeldStandard[]} */
    const asStandards = (a) => {
      if (!a || refused(a) || !Array.isArray(a.items)) { ok = false; return []; }
      if (a.truncated) ok = false;
      /** @type {HeldStandard[]} */
      const out = [];
      for (const it of a.items) {
        const key = it ? str(it.instrument) : null;
        const portion = it && it.portion ? str(it.portion.path) : null;
        const content = it && it.portion ? str(it.portion.content_id) : null;
        if (key && portion && content && str(it.id)) out.push({ id: it.id, key, portion, content });
      }
      return out;
    };
    /** @type {Map<string, HeldStandard[]>} */
    const atMemo = new Map(/** @type {[string, HeldStandard[]][]} */ ([]));
    /** @param {string} key @param {string} portion @returns {HeldStandard[]} */
    const at = (key, portion) => {
      const k = `${key}\u0000${portion}`;
      if (!atMemo.has(k)) {
        /** @type {VersionsAnswer | null} */
        let a = null;
        try { a = this.standards.standardsAt({ key, portion, viewer: MACHINE_ADMIN }); } catch { a = null; }
        atMemo.set(k, asStandards(a));
      }
      return held(atMemo, k);
    };
    /** @param {string} capture @returns {{addresses: Set<string>, first: string | null}} */
    const placed = (capture) => {
      /** @type {{address_norm: string, first: string | null}[]} */
      const rows = this.#rows(`SELECT address_norm, MIN(first_retrieved) AS first FROM captured_locators WHERE capture_sha=?
                                GROUP BY address_norm ORDER BY address_norm`, capture);
      const firsts = rows.map((r) => r.first).filter((x) => typeof x === "string" && x).sort();
      return { addresses: new Set(rows.map((r) => r.address_norm).filter(Boolean)), first: firsts[0] ?? null };
    };
    /** @type {Map<string, AcrossCandidate[]>} */
    const seen = new Map(/** @type {[string, AcrossCandidate[]][]} */ ([]));
    /** @param {ContentRow | null | undefined} row @returns {AcrossCandidate[]} */
    const of = (row) => {
      if (!enabled || !row || !row.content_id) return [];
      if (seen.has(row.content_id)) return held(seen, row.content_id);
      /** @type {AcrossCandidate[]} */
      const out = [];
      seen.set(row.content_id, out);
      /** @type {VersionsAnswer | null} */
      let w = null;
      try { w = this.standards.standardsWithPortion({ contentId: row.content_id, viewer: MACHINE_ADMIN }); } catch { w = null; }
      const own = asStandards(w);
      if (!own.length) return out;
      /** @type {Map<string, {from: HeldStandard, to: HeldStandard, via: AcrossVia}>} */
      const cands = new Map(/** @type {[string, {from: HeldStandard, to: HeldStandard, via: AcrossVia}][]} */ ([]));
      /** @param {HeldStandard} from @param {HeldStandard} to @param {AcrossVia} via @returns {void} */
      const add = (from, to, via) => { if (to.id !== from.id && !cands.has(to.content)) cands.set(to.content, { from, to, via }); };
      for (const sd of own) {
        for (const o of at(sd.key, sd.portion)) add(sd, o, { type: "same_instrument", relation: null, effective: null });
        const a = attempt(() => this.standards.addressesOf({ key: sd.key, portion: sd.portion }), null);
        const list = a ? /** @type {readonly Address[] | null | undefined} the addresses `standards` answers (law-relations R3) */ (a.addresses) : null;
        if (!a || !isList(list) || !list) { ok = false; continue; }
        if (a.truncated) ok = false;
        for (const x of list) {
          const via = { type: x.via ? x.via.type ?? null : null, relation: x.via ? x.via.relation ?? null : null,
                        effective: x.via ? x.via.effective ?? null : null };
          /* the standard the relation names, and every other held at its key and portion */
          if (x.key && x.portion) for (const o of at(x.key, x.portion)) add(sd, o, via);
        }
      }
      if (!cands.size) return out;
      const pinned = placed(row.capture_sha);
      const rows = new Map(/** @type {{content_id: string, capture_sha: string | null, bundle_id: string}[]} */ (this.#rows(`SELECT content_id, capture_sha, bundle_id FROM content
                                        WHERE content_id IN (SELECT value FROM json_each(?)) LIMIT ?`,
                                      JSON.stringify([...cands.keys()]), cands.size)).map((r) => [r.content_id, r]));
      for (const [content, { from, to, via }] of [...cands.entries()].sort((x, y) => (x[0] < y[0] ? -1 : 1))) {
        const r = rows.get(content);
        if (!r || !r.capture_sha || r.capture_sha === row.capture_sha) continue;
        const there = placed(r.capture_sha);
        if (!there.addresses.size || [...there.addresses].some((x) => pinned.addresses.has(x))) continue;
        if (!there.first || !pinned.first || !laterThan(there.first, pinned.first)) continue;
        const c = attempt(() => this.content.passageAcross(row, r.capture_sha, memo), null);
        const graded = !!c && typeof c === "object" && typeof c.grade === "string" && typeof c.affects === "string";
        out.push({ capture_sha: r.capture_sha, bundle_id: r.bundle_id, content_id: content,
                   grade: graded && c ? c.grade : "UNDETERMINED", affects: graded && c && typeof c.affects === "string" ? c.affects : "undetermined",
                   across: { from_standard: from.id, standard: to.id, key: to.key, portion: to.portion, via,
                             compared: graded, reason: graded && c ? c.grade_reason ?? null : null,
                             why: graded && c ? c.grade_why ?? null : ACROSS_UNDETERMINED_WHY } });
      }
      return out;
    };
    return { of, read: () => ok };
  }

  /* R26: R14's case half for one batch: the ratified cases after `afterCase`, one counting one toward `budget`, each
     cited part graded at the capture the edition pinned (its `capture_sha`, K365). Reads only; the caller writes. `cursor` is the last case read when more
     may follow (`""` when the budget is spent before the first), else null; `absent` when nothing is registered. */
  /** @param {string} afterCase @param {number} budget @param {Map<unknown, unknown>} memo @returns {CaseHalf} */
  #caseHalf(afterCase, budget, memo) {
    const reg = this.#caseParts;
    if (!reg) return { absent: true, parts: [], cursor: null };
    if (budget <= 0) return { parts: [], cursor: afterCase };
    /** @type {CasesPage | null | undefined} */
    let list = null;
    try { list = reg.cases({ after: afterCase, limit: budget }); } catch { list = null; }
    const ids = (list && Array.isArray(list.cases) ? list.cases : []).filter((c) => typeof c === "string" && c)
      .slice(0, budget);
    /** @type {CasePart[]} */
    const parts = [];
    for (const caseId of ids) {
      /** @type {CaseParts | null | undefined} */
      let a = null;
      try { a = reg.parts({ case: caseId }); } catch { a = null; }
      if (!a || a.ok === false || !Array.isArray(a.parts)) continue;
      const pa = a;
      const project = str(a.project);
      /** @type {(SqlValue | undefined)[]} */
      let owners = [];
      try { owners = project ? this.membership.projectOwners(project) || [] : []; } catch { owners = []; }
      a.parts.forEach((p, ord) => {
        const part = p ? str(p.bundle_id) : null;
        const capture = p && typeof p.capture_sha === "string" && SHA256_HEX.test(p.capture_sha.trim())
          ? p.capture_sha.trim().toLowerCase() : null;
        if (!part || !capture) return;
        parts.push({ case: caseId, edition: typeof pa.edition === "number" && Number.isInteger(pa.edition) ? pa.edition : null, project, owners, ord,
                     part, capture_sha: capture, notice: this.#gradeWhole(part, capture, memo) });
      });
    }
    /* A full page may have more after it; a short one is the end. */
    return { parts, cursor: ids.length === budget ? nth(ids, ids.length - 1) : null };
  }

  /* R26: content's notice for the whole of one capture of a part, as the record holds it (a machine viewer). */
  /** @param {string} part @param {string} capture @param {Map<unknown, unknown>} memo @returns {NoticeRead | null} */
  #gradeWhole(part, capture, memo) {
    const row = { content_id: null, capture_sha: capture, bundle_id: part, extent_kind: "document",
                  extent: DOCUMENT_EXTENT, ref: null, cited_as: null };
    try { return this.content.noticeForRow(row, MACHINE_ADMIN, memo); } catch { return null; }
  }

  /** @param {NoticeRow} r @returns {NoticeView} */
  #noticeView(r) {
    return { notice: r.notice_id, kind: r.kind, holder: r.holder, ord: r.ord, content_id: r.content_id,
             target: r.target_id, capture_sha: r.capture_sha, newer_capture: r.newer_capture, newer_bundle: r.newer_bundle,
             grade: r.grade, affects: r.affects, raised_at: r.raised_at, state: r.state,
             closed_by: r.closed_by, closed_at: r.closed_at, why: r.why, adopted_version: r.adopted_version,
             /* R36: a notice raised across addresses names the passage there and what links the two addresses. */
             ...(r.across ? { newer_content: r.newer_content ?? null, across: parseAcross(r.across) } : {}),
             ...(r.kind === "case" ? { case: { case: r.holder, edition: r.edition, project: r.project,
                                               part: r.target_id } } : {}) };
  }

  /* R14, R26: the two kinds of notice as one listing. A leg notice is seen through its holder; a case notice only by
     the owners it told (and a machine credential, which is not filtered), so nobody else is told. */
  /** @param {ViewerGate} g @param {string} where @param {unknown[]} args @param {string} tail @param {unknown[]} tailArgs
   *  @returns {NoticeRow[]} */
  #noticeRows(g, where, args, tail, tailArgs) {
    const seeAll = g.scope === "member" ? 1 : 0;
    return this.#rows(
      `SELECT * FROM (
         SELECT 'leg' AS kind, n.notice_id, n.holder, n.ord, n.content_id, n.target_id, n.capture_sha, n.newer_capture,
                n.newer_bundle, n.grade, n.affects, n.raised_at, n.state, n.closed_by, n.closed_at, n.why,
                n.adopted_version, NULL AS edition, NULL AS project, n.newer_content, n.across
           FROM reevaluation_notices n JOIN bundles b ON b.bundle_id = n.holder WHERE (${g.sql})
         UNION ALL
         SELECT 'case' AS kind, c.notice_id, c.case_id, c.ord, NULL, c.part, c.capture_sha, c.newer_capture,
                c.newer_bundle, c.grade, c.affects, c.raised_at, c.state, c.closed_by, c.closed_at, c.why,
                NULL, c.edition, c.project, NULL, NULL
           FROM reevaluation_case_notices c
          WHERE ? = 1 OR EXISTS (SELECT 1 FROM json_each(c.owners) o WHERE o.value = ?)
       ) WHERE ${where} ${tail}`, ...g.args, seeAll, g.member ?? null, ...args, ...tailArgs);
  }

  /* R14 (N200): whether the viewer sees a capture, by the gate `versionChain` reads it through (provenance R17): some
     bundle registering it is one the viewer may see. Memoised for the one answer it serves. */
  /** @param {unknown} viewer @returns {(sha: string | null | undefined) => boolean} */
  #captureSeer(viewer) {
    const g = viewerPredicate(viewer);
    if (g.scope === "member") return () => true;          /* a machine credential: not filtered */
    if (g.scope === "DENY") return () => false;
    /** @type {Map<string, boolean>} */
    const memo = new Map(/** @type {[string, boolean][]} */ ([]));
    return (sha) => {
      if (!sha) return false;
      if (!memo.has(sha))
        memo.set(sha, !!this.#one(`SELECT 1 AS x FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id
                                    WHERE r.capture_sha=? AND (${g.sql}) LIMIT 1`, sha, ...g.args));
      return held(memo, sha);
    };
  }

  /** R14: the notices raised, for the queue that renders them: by holder or all, open unless `state` names another,
   *  in holder then id order after `after`, at most `limit` (default 200, most 1,000), `truncated`. A notice whose holder
   *  the viewer may not see is withheld and not counted; its newer bundle, if unseen, is null. A viewer who does not
   *  see the newer capture's project is given its `newer_capture`, `grade` and `affects` as absent, as
   *  `op=versionnotice` withholds that version (N200, K224). */
  /** @param {{holder?: unknown, state?: unknown, after?: unknown, limit?: unknown, viewer?: unknown}} [args] @returns {NoticesAnswer} */
  notices({ holder = null, state = "open", after = null, limit = null, viewer = null } = {}) {
    const cap = clamp(limit, NOTICES_LIMIT_DEFAULT, NOTICES_LIMIT_MAX);
    const h = str(holder);
    const st = typeof state === "string" && ["open", "adopted", "kept", "all"].includes(state) ? state : "open";
    const g = viewerPredicate(viewer);
    const rows = this.#noticeRows(g, `(? IS NULL OR holder = ?) AND (? = 'all' OR state = ?) AND notice_id > ?`,
      [h, h, st, st, String(after ?? "")], `ORDER BY notice_id LIMIT ?`, [cap + 1]);
    const visible = this.#redactor(viewer);
    const seesCapture = this.#captureSeer(viewer);
    const list = rows.slice(0, cap).map(/** @returns {NoticeView} */ (r) => ({ ...this.#noticeView(r), newer_bundle: visible(r.newer_bundle),
      ...(seesCapture(r.newer_capture) ? {} : { newer_capture: null, grade: null, affects: null,
                                                /* R36: content's reason and why read the version withheld */
                                                ...(r.across ? { newer_content: null, across: { ...parseAcross(r.across),
                                                  compared: null, reason: null, why: null } } : {}) }) }));
    return { ok: true, notices: list, count: list.length, limit: cap, truncated: rows.length > cap,
             cursor: rows.length > cap ? nth(list, list.length - 1).notice : null, state: st };
  }

  /* ---------------------------------------------------------------- R25: the notice sweep's due, wake and tick */

  /* R25: where the pass stands (`reevaluation_sweep`); an absent row is no pass yet complete and no receipt counted. */
  /** @returns {SweepRow} */
  #sweepRow() {
    return this.#one(`SELECT cursor, pass_began, pass_seq, complete_began, complete_seq, receipt_seq, pass_mark, complete_mark
                        FROM reevaluation_sweep WHERE id = 1 LIMIT 1`)
      || { cursor: null, pass_began: null, pass_seq: null, complete_began: null, complete_seq: null, receipt_seq: 0,
           pass_mark: null, complete_mark: null };
  }

  /** @param {SweepRow} row @returns {void} */
  #sweepWrite(row) {
    this.sql.exec(`INSERT INTO reevaluation_sweep (id, cursor, pass_began, pass_seq, complete_began, complete_seq, receipt_seq,
                                                   pass_mark, complete_mark)
                   VALUES (1,?,?,?,?,?,?,?,?)
                   ON CONFLICT(id) DO UPDATE SET cursor=excluded.cursor, pass_began=excluded.pass_began,
                     pass_seq=excluded.pass_seq, complete_began=excluded.complete_began,
                     complete_seq=excluded.complete_seq, receipt_seq=excluded.receipt_seq,
                     pass_mark=excluded.pass_mark, complete_mark=excluded.complete_mark`,
                  row.cursor, row.pass_began, row.pass_seq, row.complete_began, row.complete_seq, row.receipt_seq,
                  row.pass_mark ?? null, row.complete_mark ?? null);
  }

  /* R25 (G66): the filing mark, the highest `register` row now (provenance R48's read contract). A capture joins a page's
     version chain when a document holding it is filed (provenance R17: a receipt and a register row), and a filing is
     not a receipt, so the sweep that ran between a capture's receipt and its filing found nothing newer and, without
     this, was never pending again. A row appended raises it, a row purged moves it (one pass more, never fewer); an
     empty register, or one this host does not hold, reads 0. */
  /** @returns {number} */
  #filingMark() {
    try { return Number(there(/** @type {{m: unknown} | null} */ (this.#one(`SELECT COALESCE(MAX(rowid), 0) AS m FROM register`))).m) || 0; } catch { return 0; }
  }

  /* R25: a receipt was written: the count moves. Not a service: it is the listener the factory registers with
     provenance's `onReceipt`, run inside the receipt's own transaction. */
  /** @returns {void} */
  receiptSeen() {
    this.sql.exec(`INSERT INTO reevaluation_sweep (id, receipt_seq) VALUES (1, 1)
                   ON CONFLICT(id) DO UPDATE SET receipt_seq = receipt_seq + 1`);
  }

  /* R41, R25: whether an open notice raised undetermined now reads otherwise: the copy it waits on has been read since, which
     is neither a receipt nor a filing. Asked of content as the sweep asks it (a machine viewer), once per passage, only for
     the open undetermined leg notices (at most one page of them); an unread chain or an unchanged grade is not owed. Reads
     only. */
  /** @returns {boolean} */
  #regradeOwed() {
    /** @type {{content_id: string, newer_capture: string, grade: string | null}[]} */
    const open = this.#rows(`SELECT content_id, newer_capture, grade FROM reevaluation_notices
                              WHERE state='open' AND affects='undetermined' AND across IS NULL ORDER BY notice_id LIMIT ?`,
                            NOTICE_SWEEP_MAX);
    if (!open.length) return false;
    const ids = [...new Set(open.map((o) => o.content_id))];
    const rows = new Map(/** @type {ContentRow[]} */ (this.#rows(`SELECT content_id, capture_sha, bundle_id, extent_kind, extent, ref, cited_as FROM content
                                      WHERE content_id IN (SELECT value FROM json_each(?)) LIMIT ?`, JSON.stringify(ids), ids.length))
      .map((r) => [r.content_id, r]));
    /** @type {Map<unknown, unknown>} */
    const memo = new Map(/** @type {[unknown, unknown][]} */ ([]));
    /** @type {Map<string, NoticeRead | null>} */
    const noticeMemo = new Map(/** @type {[string, NoticeRead | null][]} */ ([]));
    for (const o of open) {
      const row = rows.get(o.content_id);
      if (!row) continue;
      let n = noticeMemo.get(o.content_id);
      if (n === undefined) {
        try { n = this.content.noticeForRow(row, MACHINE_ADMIN, memo); } catch { n = null; }
        noticeMemo.set(o.content_id, n);
      }
      const c = n && n.state !== "chain_unread" ? (n.candidates || []).find((x) => x.capture_sha === o.newer_capture) : null;
      if (c && (c.affects !== "undetermined" || (c.grade ?? null) !== (o.grade ?? null))) return true;
    }
    return false;
  }

  /* R25: pending while a pass is part-way, when a receipt was counted or a document was filed (G66: a register row
     written or purged) since the last complete pass began, or, with no pass yet complete, when any basis leg rests on a passage. A
     pass written before the filing mark existed holds none, which reads as one pass owed. */
  /** @param {SweepRow} [row] @returns {boolean} */
  #sweepPending(row = this.#sweepRow()) {
    if (row.pass_began !== null) return true;
    if (row.complete_began !== null)
      return Number(row.receipt_seq) > Number(row.complete_seq ?? 0)
        || row.complete_mark === null || this.#filingMark() !== Number(row.complete_mark) || this.#regradeOwed();
    return !!this.#one(`SELECT 1 AS x FROM inquiry_basis WHERE content_id IS NOT NULL AND content_id <> '' LIMIT 1`);
  }

  /* R25: the sweep delay, the instance binding `REEVAL_NOTICE_DELAY_MS` when it reads as a number >= 0. */
  /** @returns {number} */
  #sweepDelayMs() {
    const raw = this.env.REEVAL_NOTICE_DELAY_MS;
    const v = raw === null || raw === undefined || String(raw).trim() === "" ? NaN : Number(raw);
    return Number.isFinite(v) && v >= 0 ? v : REEVAL_NOTICE_DELAY_MS;
  }

  /** R25: `now` while the sweep is pending, else null. Synchronous; writes nothing; never throws. */
  /** @param {number} now @returns {number | null} */
  noticeSweepDue(now) {
    try { return this.#sweepPending() ? now : null; } catch { return null; }
  }

  /** R25: `now` plus the sweep delay while the sweep is pending, else null. Synchronous; writes nothing; never throws. */
  /** @param {number} now @returns {number | null} */
  noticeSweepWake(now) {
    try { return this.#sweepPending() ? Number(now) + this.#sweepDelayMs() : null; } catch { return null; }
  }

  /** R25: one batch of R14's sweep at the default limit, where the pass stands (a pass begins when none is part-way),
   *  answered as that batch's `raiseNotices` answer; a batch whose `cursor` is null completes the pass. Not pending, it
   *  runs nothing and answers `{pending: false}`. `now` (ms) stamps when a pass began. */
  /** @param {number} now @returns {{pending: false} | RaiseNoticesAnswer} */
  noticeSweep(now) {
    const row = this.#sweepRow();
    if (!this.#sweepPending(row)) return { pending: false };
    const ms = Number(now);
    const began = row.pass_began !== null ? row.pass_began
      : Number.isFinite(ms) ? stampInstant("second", ms) : this.#when();
    /* A pass keeps the marks it began at (a receipt or a filing during it stays counted); one part-way when the mark
       column was added holds none, and reads as the mark now. */
    const pass = row.pass_began !== null
      ? { began, seq: row.pass_seq ?? 0, mark: row.pass_mark ?? this.#filingMark(), after: row.cursor }
      : { began, seq: Number(row.receipt_seq) || 0, mark: this.#filingMark(), after: null };
    const batch = this.raiseNotices({ after: pass.after });
    /* The count read now: a receipt counted during the batch stays counted. */
    const seq = this.#sweepRow().receipt_seq;
    this.#sweepWrite(batch.cursor
      ? { ...row, receipt_seq: seq, cursor: batch.cursor, pass_began: pass.began, pass_seq: pass.seq, pass_mark: pass.mark }
      : { ...row, receipt_seq: seq, cursor: null, pass_began: null, pass_seq: null, pass_mark: null,
          complete_began: pass.began, complete_seq: pass.seq, complete_mark: pass.mark });
    /* K4428: what each tick read and raised, one structured line, so a notice that never comes can be told from a tick
       that never ran. */
    this.log({ event: "notice_sweep", examined: batch.examined, unread: batch.chain_unread, raised: batch.count });
    return batch;
  }

  /* ---------------------------------------------------------------- R15: the member's choice (REC-223) */

  /* C-110's refusal with its row. */
  /** @param {ActCode} code @param {string} detail @param {RefusalExtra} [extra] @returns {ActRefusal} */
  #refuse(code, detail, extra = {}) {
    const row = there(rowOf(code));
    return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, ...extra };
  }

  /* R15: the notice an act names, seen through its holder; a machine is refused first. Answers the refusal itself, or
     `{ok: true, who, r}`, so every outcome carries its verdict (DEC-49; N242). */
  /** @param {"MACHINE_CANNOT_ADOPT_VERSION" | "MACHINE_CANNOT_KEEP_VERSION"} machineCode @param {unknown} notice
   *  @param {unknown} author @param {unknown} viewer @param {unknown} [why] @returns {ActRefusal | {ok: true, who: string, r: NoticeRow}} */
  #choiceSubject(machineCode, notice, author, viewer, why = undefined) {
    const who = String(author ?? "").trim();
    /* DEC-49 REGION is-version-choice */
    if (!who || isMachineIdentity(who))
      return this.#refuse(machineCode,
        who ? `'${who.slice(0, 60)}' is a machine identity.` : "no member is named as the one choosing.");
    /* R15 (DEC-88): an adoption's why, asked straight after the machine refusal (a keep passes none and is not asked). */
    if (machineCode === "MACHINE_CANNOT_ADOPT_VERSION"
        && (typeof why !== "string" || !why.trim() || why.trim().length > ADOPT_WHY_MAX))
      return this.#refuse("VERSION_ADOPT_NO_REASON",
        typeof why !== "string" || !why.trim()
          ? "pass why=<your words on why the finding should rest on the newer version>."
          : `the reason is ${why.trim().length} characters; at most ${ADOPT_WHY_MAX}.`,
        { notice: String(notice ?? "").trim() || null, limit: ADOPT_WHY_MAX });
    const id = String(notice ?? "").trim();
    /* R26: a case notice answers only to the owners it told; any other viewer reads it as absent. */
    const r = !id ? null
      : this.#noticeRows(viewerPredicate(viewer), `notice_id = ?`, [id], `LIMIT 1`, [])[0] ?? null;
    if (!r)
      return this.#refuse("VERSION_NOTICE_NOT_FOUND",
        `no notice by the id '${id.slice(0, 60)}' is readable here.`, { notice: id || null });
    if (r.state !== "open")
      return this.#refuse("VERSION_NOTICE_CLOSED",
        `${id} was answered ${r.state === "adopted" ? "by adopting the newer version" : "by keeping the earlier version"} `
        + `by ${r.closed_by} at ${r.closed_at}.`, { notice: id, state: r.state });
    /* END DEC-49 REGION is-version-choice */
    return { ok: true, who, r };
  }

  /** R15: ADOPT writes a new version of the reference pinned to the newer capture, the old staying readable: for a
   *  basis leg, a new basis version through `basis-versions` (its R28), holding the question's live legs as written with
   *  this one re-pinned (its grade is not carried: it was given to the earlier passage). The live basis is untouched.
   *  R37: the version's `author` is the adopting member, so it reads as a member's own at `versionAccept` (its R49).
   *  R38: a refusal of `appendVersion` (a divided question's among them) comes back unchanged with the notice's id, and
   *  the notice stays open.
   *  The version and the notice's closing land together or neither does. It requires `why`, the member's words on why
   *  the newer version is adopted (DEC-88), asked after the machine refusal and before anything is read for writing;
   *  the why is recorded with the new version (its description and Session Log entry) and on the notice's closure. */
  /** @param {ChoiceArgs} [args] @returns {AdoptAnswer} */
  adoptVersion({ notice = null, why = null, author = null, viewer = null } = {}) {
    const s = this.#choiceSubject("MACHINE_CANNOT_ADOPT_VERSION", notice, author, viewer, why);
    if (!s.ok) return s;
    const { who, r } = s;
    const text = String(why).trim();
    if (r.kind === "case")
      return this.#refuse("VERSION_ADOPT_UNWRITABLE",
        localize("reevaluation.index.notice_id_is_about_a", "{notice_id} is about a part case {holder} cites at its pin; a case edition keeps the bytes it was signed over, and resting a case on the newer version is a new edition, which is the case's authors' act. Nothing was written.", { notice_id: String(r.notice_id), holder: String(r.holder) }), { notice: r.notice_id });
    const fm = this.#frontmatterOf(r.holder);
    const legs = this.#basisFrontmatter(fm);
    const leg = legs[r.ord];
    /* DEC-49 REGION is-version-adoptable */
    if (!fm || !leg || leg.target !== r.target_id)
      return this.#refuse("VERSION_ADOPT_UNWRITABLE",
        `${r.holder} no longer holds leg ${r.ord} on ${r.target_id} as this notice read it, so there is no reference to `
        + `move. Nothing was written.`, { notice: r.notice_id });
    /** @type {{extent_kind: string | null, extent: string | null} | null} */
    const old = this.#one(`SELECT extent_kind, extent FROM content WHERE content_id=?`, r.content_id);
    /** @type {JsonRecord | null} */
    let extent = null;
    try { extent = old && old.extent ? /** @type {JsonRecord | null} an extent, as content stored it */ (JSON.parse(old.extent)) : null; } catch { extent = null; }
    /* The newer capture's home: the version chain is per address, so the newer version may be filed in another bundle,
       and a leg names the document its capture is held in (content R27). */
    const home = r.newer_bundle || r.target_id;
    /* R36: a notice raised across addresses names the passage at the new address itself (the standard's portion there),
       which is the reference the leg is re-pinned to. */
    /** @type {{content_id: string} | null} */
    const kept = r.newer_content ? { content_id: r.newer_content }
      : old ? this.#one(`SELECT content_id FROM content WHERE capture_sha=? AND extent=? AND bundle_id=?
                          ORDER BY content_id LIMIT 1`, r.newer_capture, old.extent, home) : null;
    const when = this.#when();
    /* Every leg as the live basis holds it; the adopted one re-pinned. A content id is a hash over its capture, so the
       adopted leg names the newer capture's row where the record holds one at the same extent, else the extent itself
       with `extent_capture` (inquiry R5: never both). */
    const KEEP = ["target", "role", "grade", "grade_axis", "grade_source", "note", "date", "author", "ground",
                  "target_edition", "content_id", "extent_capture"];
    /** @param {FrontMap} l @returns {LegFields} */
    const copy = (l) => {
      /** @type {LegFields} */
      const o = {};
      for (const [k, v] of Object.entries(l)) if ((KEEP.includes(k) || k.startsWith("extent_")) && v !== undefined && v !== null && v !== "") o[k] = v;
      return o;
    };
    const vlegs = legs.map(/** @returns {LegFields} */ (l, i) => {
      if (i !== r.ord) return copy(l);
      /** @type {LegFields} */
      const o = { target: home };
      for (const k of ["role", "note", "ground", ...(home === l.target ? ["target_edition"] : [])])
        if (l[k] !== undefined && l[k] !== null && l[k] !== "") o[k] = l[k];
      if (kept) o.content_id = kept.content_id;
      else {
        const kind = (extent && extent.kind) || old?.extent_kind || "document";
        if (kind !== "document") {
          o.extent_kind = kind;
          for (const [k, v] of Object.entries(extent || {})) if (k !== "kind" && v !== undefined && v !== null) o[`extent_${k}`] = v;
        }
        o.extent_capture = r.newer_capture;
      }
      return o;
    });
    /* A version carries its partition (C-25.5): the live grounds as authored, or every leg in one ground the adopting
       member asserts, composing as `and`. */
    const labels = new Set(vlegs.map((l) => (typeof l.ground === "string" ? l.ground.trim() : "")).filter(Boolean));
    /** @type {GroundRow[]} */
    let grounds;
    if (labels.size && vlegs.every((l) => typeof l.ground === "string" && l.ground.trim())) {
      const rowsG = Array.isArray(fm.grounds) ? fm.grounds.flatMap((g) => (g && typeof g === "object" && !Array.isArray(g) ? [g] : [])) : [];
      grounds = [...labels].map((g) => groundRow(g, rowsG.find((x) => String(x.ground ?? "").trim() === g), who, when));
    } else {
      for (const l of vlegs) l.ground = "all";
      labels.clear(); labels.add("all");
      grounds = [{ ground: "all", asserted_by: who, at: when,
                   statement: word("reevaluation.leg_needed_live") }];
    }
    if (![...labels].every((g) => GROUND_LABEL_RE.test(g)))
      return this.#refuse("VERSION_ADOPT_UNWRITABLE",
        localize("reevaluation.index.holder_s_grounds_carry_a", "{holder}'s grounds carry a label a version cannot hold, so the newer version could not be written. Nothing was written.", { holder: String(r.holder) }), { notice: r.notice_id });
    const names = new Set((Array.isArray(fm.basis_versions) ? fm.basis_versions : [])
      .map((v) => String(v && typeof v === "object" && !Array.isArray(v) && v.name ? v.name : "").trim().toLowerCase()));
    let name = `adopt-${r.newer_capture.slice(0, 8)}-${r.ord}`;
    for (let k = 2; names.has(name.toLowerCase()); k++) name = `adopt-${r.newer_capture.slice(0, 8)}-${r.ord}-${k}`;
    if (!VERSION_NAME_RE.test(name))
      return this.#refuse("VERSION_ADOPT_UNWRITABLE", `no version name could be formed for ${r.holder}.`, { notice: r.notice_id });
    /* END DEC-49 REGION is-version-adoptable */
    /* The why on one line: a line break in it would open a heading of its own in the Session Log. */
    const line = text.replace(/\s*[\r\n]+\s*/g, " ");
    const description = word("reevaluation.adopts_newer_version", { target_id: String(r.target_id), home: String(home !== r.target_id ? ` (held as ${home})` : ""), newer_content: String(r.newer_content ? ", at another address" : ""), ord: String(r.ord), newer_capture: String(r.newer_capture.slice(0, 12)), capture_sha: String(r.capture_sha.slice(0, 12)), notice_id: String(r.notice_id), line: String(line) });
    const answer = this.record.transact(/** @returns {AdoptWritten} */ () => {
      const w = this.basisVersions.appendVersion({
        target: r.holder, version: { name, description, relationship: labels.size > 1 ? "or" : "and", author: who },
        grounds, legs: vlegs, author: who, at: when,
        log: `### Session ${when} | Newer version adopted | ${who}\n`
           + `Trigger: adoptVersion on ${r.notice_id}\n`
           + `Changes: reading '${name}' added, in state suggested: leg ${r.ord} pinned to capture ${r.newer_capture}; `
           + `the live basis is unchanged.\n`
           + `Why: ${line}\n` });
      /* basis-versions' own refusal passes through as it came; no answer at all is this module's C-110.9 (N182 (4)). */
      if (w && !w.ok) return { ...w, ok: false, notice: r.notice_id };
      if (!w) return this.#refuse("VERSION_ADOPT_UNWRITABLE", localize("reevaluation.index.the_newer_version_of_holder", "the newer version of {holder} could not be written. Nothing was written.", { holder: String(r.holder) }), { notice: r.notice_id });
      this.sql.exec(`UPDATE reevaluation_notices SET state='adopted', closed_by=?, closed_at=?, why=?, adopted_version=?
                      WHERE notice_id=? AND state='open'`, who, when, text, name, r.notice_id);
      return { ok: true, bundleSha: w.bundleSha ?? null };
    });
    if (!answer.ok) return answer;
    return { ok: true, notice: r.notice_id, holder: r.holder, ord: r.ord, act: "adopted", author: who, at: when, why: text,
             capture_sha: r.capture_sha, newer_capture: r.newer_capture, version: name, state: "suggested",
             bundleSha: answer.bundleSha,
             ...(nth(legs, r.ord).grade ? { grade_not_carried: { grade: nth(legs, r.ord).grade,
               why: localize("reevaluation.index.grade_not_carried", "the grade was given to the passage in the earlier capture; the newer passage is not graded until a member grades it") } } : {}),
             says: word("reevaluation.says.new_reading_rests", { holder: String(r.holder), ord: String(r.ord) }) };
  }

  /** R15: KEEP records "stays on the earlier version" with who, when, the optional why and both captures. */
  /** @param {ChoiceArgs} [args] @returns {ActRefusal | KeepAnswer} */
  keepVersion({ notice = null, why = null, author = null, viewer = null } = {}) {
    const s = this.#choiceSubject("MACHINE_CANNOT_KEEP_VERSION", notice, author, viewer);
    if (!s.ok) return s;
    const { who, r } = s;
    const text = why == null ? null : String(why).trim() || null;
    if (text !== null && (text.length > NOTE_MAX || UNSTORABLE.test(text)))
      return this.#refuse("VERSION_CHOICE_WHY_MALFORMED",
        `the reason is ${text.length} characters (at most ${NOTE_MAX}), or holds a quote, backslash or line break.`,
        { notice: r.notice_id, limit: NOTE_MAX });
    const when = this.#when();
    this.sql.exec(`UPDATE ${r.kind === "case" ? "reevaluation_case_notices" : "reevaluation_notices"}
                      SET state='kept', closed_by=?, closed_at=?, why=? WHERE notice_id=? AND state='open'`,
                  who, when, text, r.notice_id);
    return { ok: true, notice: r.notice_id, holder: r.holder, ord: r.ord, act: "kept", author: who, at: when,
             why: text, capture_sha: r.capture_sha, newer_capture: r.newer_capture,
             says: word("reevaluation.says.stays_earlier_version", { kind: String(r.kind === "case" ? localize("reevaluation.index.kind_case_part", "case {holder}'s cited part {target}", { holder: String(r.holder), target: String(r.target_id) }) : `${r.holder}'s leg ${r.ord}`), capture_sha: String(r.capture_sha.slice(0, 12)), newer_capture: String(r.newer_capture.slice(0, 12)) }) };
  }

  /* ---------------------------------------------------------------- R16: a recorded re-evaluation */

  /** R16: a member's recorded re-evaluation of `dependent` against one standing cause (`target`, `source`, and, when
   *  given, its `since`), closing that cause for that dependent until the target moves again (a later `since`). The
   *  cause is read now, from the obligation; the caller's `since` only confirms which one is meant. */
  /** @param {RecordArgs} [args] @returns {ActRefusal | RecordAnswer} */
  recordReevaluation({ dependent = null, target = null, source = null, since = null, note = null, author = null,
                       viewer = null } = {}) {
    const who = String(author ?? "").trim();
    /* DEC-49 REGION is-reevaluation-record */
    if (!who || isMachineIdentity(who))
      return this.#refuse("MACHINE_CANNOT_RECORD_REEVALUATION",
        who ? `'${who.slice(0, 60)}' is a machine identity.` : "no member is named as the one who looked again.");
    const text = String(note ?? "").trim();
    if (!text || text.length > NOTE_MAX || UNSTORABLE.test(text))
      return this.#refuse("REEVALUATION_NOTE_MALFORMED",
        !text ? "pass note=<what was looked at and what was decided>."
              : `the note is ${text.length} characters (at most ${NOTE_MAX}), or holds a quote, backslash or line break.`,
        { limit: NOTE_MAX });
    const dep = str(dependent), tgt = str(target), src = str(source);
    /** @param {string} detail @returns {ActRefusal} */
    const noCause = (detail) => this.#refuse("REEVALUATION_NO_SUCH_CAUSE", detail,
      { dependent: dep, target: tgt, source: src });
    if (!dep || !tgt || !src || !CAUSE_SOURCES.includes(src))
      return noCause("pass dependent=<the finding looked at>, target=<what moved under it> and source=<one of "
                     + `${CAUSE_SOURCES.join(", ")}>.`);
    if (!this.#visible(dep, viewer)) return noCause(`no finding by the id '${dep.slice(0, 60)}' is readable here.`);
    const ob = (this.#targetSeer(viewer)(tgt) || tgt === dep)
      ? this.reevaluations({ target: tgt, viewer }) : { ok: true, obligations: [] };
    const hit = ob.ok ? (ob.obligations || []).find((o) => o.bundle_id === dep && o.target === tgt) : null;
    const cause = hit ? hit.causes.find((c) => c.source === src && (since == null || String(c.since) === String(since))) : null;
    if (!cause)
      return noCause(`nothing owed on ${dep} for ${tgt} (${src}${since != null ? ` since ${since}` : ""}) is standing now.`);
    /* END DEC-49 REGION is-reevaluation-record */
    const when = this.#when();
    this.sql.exec(`INSERT INTO reevaluation_records (dependent, target, source, since, note, author, at)
                   VALUES (?,?,?,?,?,?,?)`, dep, tgt, src, cause.since ?? null, text, who, when);
    return { ok: true, dependent: dep, target: tgt, source: src, since: cause.since ?? null, note: text,
             author: who, at: when, closed: true,
             says: word("reevaluation.says.cause_recorded_looked", { src: String(src), dep: String(dep), tgt: String(tgt), who: String(who), tgt_2: String(tgt) }) };
  }

  /* ---------------------------------------------------------------- R22: C-10.1 at the write and in the audit */

  /** R22: the promotion check (promotion R39): C-10.1's errors refuse a promotion that is not a replay; its warnings and
   *  infos are the audit's. */
  /** @param {StepContext | null | undefined} c @returns {PendingRefused | null} */
  check(c) {
    if (!c || c.replay || (c.pkg && c.pkg.replay)) return null;
    const md = isList(c.files) ? c.files.find((f) => f && f.path === "bundle.md") : null;
    if (!md || typeof md.text !== "string") return null;
    /** @type {FrontMap | null} */
    let fm = null;
    try { fm = parseFrontmatter(md.text).data; } catch { fm = null; }
    if (!fm) return null;
    const errs = checkReevalPending(fm, { nowMs: Date.parse(this.#when()) || Date.now() })
      .filter((x) => x.severity === "error");
    if (!errs.length) return null;
    return { ok: false, reason: "REEVAL_PENDING_REFUSED",
             detail: "the document's reeval_pending field is not a shape the record can read. Nothing was written.",
             findings: errs.map((x) => ({ check: x.check, detail: x.message })) };
  }

  /** R22: the audit check (record-core R59) over one image: every C-10.1 finding of its bundle.md. */
  /** @param {AuditImage | null | undefined} image @returns {ReevalFinding[]} */
  audit(image) {
    const files = image && image.files instanceof Map ? image.files : null;
    const md = /** @type {string | Uint8Array | null | undefined} a file's text, or its bytes */ (files ? files.get("bundle.md") : null);
    const text = typeof md === "string" ? md : md instanceof Uint8Array ? new TextDecoder().decode(md) : null;
    if (text === null) return [];
    /** @type {FrontMap | null} */
    let fm = null;
    try { fm = parseFrontmatter(text).data; } catch { fm = null; }
    return fm ? checkReevalPending(fm) : [];
  }
}

/** @type {WeakMap<object, Reevaluation>} */
const instances = new WeakMap();

/** K61: the one instance per host, created on the first call with `deps`. It creates its tables and declares them to
 *  purge (K23), fills the registrations `inquiry` and `promotion` offer (R7), and registers C-10.1 (R22). */
/** @param {ReevaluationHost} host the Durable Object's state @param {ReevaluationFactoryDeps | null} [deps] read on the first
 *  call for that host only @returns {Reevaluation} the same instance for every caller over one host */
export function reevaluationOf(host, deps) {
  let r = instances.get(host);
  if (!r) {
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host, { record, membership });
    r = new Reevaluation({ ...d, host, storage, record, membership, promotion });
    instances.set(host, r);
    r.migrate();
    record.declarePurge("reevaluation", [...REEVALUATION_TABLES]);
    /* R7, R8: a deferral, a division and a re-read, through inquiry's registration (its R42): it answers `raise`'s answer
       whole, so R8's `listeners_failed` reaches the act's reply (N292). */
    const made = r;
    made.inquiry.onRaised("reevaluation", /** @param {{target?: unknown, cause?: unknown, since?: unknown, viewer?: unknown}} raised */ ({ target, cause, since, viewer }) =>
      made.raise({ target, source: cause, since, viewer }));
    /* R7: a reopening, through promotion's (its R46): the answer joins reopen's reply under this module's id. */
    promotion.onReopened("reevaluation", ({ target, at, viewer }) => made.raise({ target, source: "reopened", since: at, viewer }));
    promotion.registerStep("reevaluation", { check: (c) => made.check(c) });
    record.registerAuditCheck("reevaluation", (image) => [...made.audit(image)]);
    /* R25: a receipt makes the notice sweep pending again (provenance R47). */
    made.provenance.onReceipt("reevaluation", () => made.receiptSeen());
    /* R28: each rung move of a source is heard and kept (sources R10). */
    made.sources.onDisclosure("reevaluation", /** @param {SourceMoveTelling} move */ (move) => made.sourceMoved(move));
    /* R34: each change of a held event, heard after it commits (events R16). R35: each change of a calculation's input,
       heard after it commits (calculations R11). A telling that is not an object reads as one naming nothing. */
    made.events.onEventChanged("reevaluation", (e) => made.eventChanged(e && typeof e === "object" ? e : {}));
    made.calculations.onInputChanged("reevaluation", /** @param {InputTelling | null | undefined} e */ (e) => made.inputChanged(e || {}));
  }
  return r;
}

/** Which purge declaration names one of this module's tables (record-core R21: each owner declares its own). */
/** @param {string | {name?: unknown} | null | undefined} t a table's name, or its declaration @returns {boolean} */
export function reevaluationOwns(t) {
  const name = typeof t === "string" ? t : t && t.name;
  return REEVALUATION_TABLES.some((x) => x.name === name);
}

/** The module's ops (K3), as entries of the plane's op map (`src/plane/store.mjs`). `viewer` and `author` are the
 *  control plane's stamps, read from the query after the body, so a caller's own copy never wins. */
/** @param {Reevaluation} r @param {URL} url the request, its query read by name @param {unknown} body the request's body
 *  @returns {ReevaluationOpsTable} */
export function reevaluationOps(r, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  /** @type {OpBody} the op's request body, read member by member (its own channel) */
  const b = body && typeof body === "object" ? body : {};
  return {
    reevaluations: () => r.reevaluations({ target: q("target"), viewer: q("viewer") }),
    versionnotice: () => r.versionNotice({ target: q("target"), content: q("content"), limit: q("limit"),
                                           viewer: q("viewer") }),
    changedfromaudit: () => r.changedFromAudit({ limit: q("limit"), offset: q("offset") }),
    reevaluationchanges: () => r.changesOf({ findings: b.findings ?? q("findings"), contents: b.contents ?? q("contents"),
                                             viewer: q("viewer") }),
    reevaluationraise: () => r.raiseNotices({ limit: q("limit") ?? b.limit, after: q("after") ?? b.after }),
    reevaluationnotices: () => r.notices({ holder: q("holder"), state: q("state") || "open", after: q("after"),
                                           limit: q("limit"), viewer: q("viewer") }),
    versionadopt: () => r.adoptVersion({ notice: b.notice ?? q("notice"), why: b.why ?? q("why"), author: q("author"),
                                         viewer: q("viewer") }),
    versionkeep: () => r.keepVersion({ notice: b.notice ?? q("notice"), why: b.why ?? q("why"), author: q("author"),
                                       viewer: q("viewer") }),
    reevaluationrecord: () => r.recordReevaluation({ ...b, dependent: b.dependent ?? q("dependent"),
                                                     target: b.target ?? q("target"), source: b.source ?? q("source"),
                                                     since: b.since ?? q("since"), note: b.note ?? q("note"),
                                                     author: q("author"), viewer: q("viewer") }),
  };
}

/* R39 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  versionnotice: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("reevaluation.declared.versionnotice", "read: whether the document a citation rests on has a newer version at its address, and whether a passage at the same extent is in it — a candidate or UNDETERMINED — and whether the update AFFECTS the cited part, graded A/B (unaffected), C/NOT_FOUND (affected) or UNDETERMINED with its reason; moves nothing and writes nothing (D-394, REC-221)"),
    fields: { accepts: ["target","content","limit"], requires: [["target","content"]] } },
  adoptversion: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("reevaluation.declared.adoptversion", "notice-directed: adopts the newer capture a version notice names, keyed by notice, with the member's reason for adopting it, now required (reevaluation R15; DEC-88: `reasoned`); travels with the notice (reevaluation R14)"),
    fields: { accepts: ["notice","why"], requires: ["notice","why"] } },
  keepversion: { classes: ["admin","member","probe"], mutating: true, weight: "reversible", description: localize("reevaluation.declared.keepversion", "notice-directed: keeps a reference on the earlier capture, keyed by notice; travels with the notice (reevaluation R14)"),
    fields: { accepts: ["notice","why"], requires: ["notice"] } },
  reevaluationrecord: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("reevaluation.declared.reevaluationrecord", "cause-directed: a member records a re-evaluation of a dependent against one standing cause, keyed by (dependent, cause), with its note"),
    fields: { accepts: ["dependent","target","source","since","note"], requires: ["dependent","target","source","note"] } },
  reevaluations: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: "act.reevaluations.label.question",
    fields: { accepts: ["target"], requires: [] } },
});
