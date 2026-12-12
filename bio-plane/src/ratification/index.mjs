/* ratification — the two signing ceremonies and what they judge (requirements: `build/requirements/ratification.md`;
 * Membership v2 §7, BIO_Publication_v0_1.md §2–§4). Publication takes two signatures: an owner signs the case document
 * (`op=caseratify`), and each finding and the evidence it rests on crosses by its own signature (`op=ratify`). This
 * module holds both ceremonies: whether the project's conclusion a case document records still stands (R1), whether
 * the document is well-formed (the case-document catalogue, R8, in `./checks.mjs`), what may cross and under whose
 * authority (R3–R5), and the facts the signer's gate reads (R7). It commits through `publication`, which holds the
 * record; it authors nothing and owns no table.
 *
 * Extracted from the legacy modules (T8, layer 8; K3, K6, K57, K61, K83 (3), K93 (3), K94, K102): from `store.mjs`, the
 * case-conclusion comparison (`CASE_BEARING_STATES`, `#caseConclusionFor`, `#editionsRecordingConclusion` and its three
 * statics, with the one writer of a `case_conclusions` row), `ratifyCaseDocument`, `gateFacts`, `publish` and their
 * dispatch entries; from `index.mjs`, the two handlers (now `./ops.mjs`, the Worker half); from `bio-checks.mjs`, the
 * catalogue and rows in `./checks.mjs`. The legacy code's comments moved with it, shortened where they only restated
 * the code; the commit's own SQL is `publication`'s (its R22) and its comments went with it. In T18 (N400, K636) the
 * bulk release (`Store.release`, R20–R27) moved here from `store.mjs` as `./release.mjs`, and in T19 (K653 BOB-3) the
 * bulk retirement (`Store.retire`, R28–R31, R33) as `./retire.mjs`. In T51 (G54, R57) `./casefile.mjs` holds the case-file
 * sweep (`caseFileSweep`, `caseFileWake`), which builds the case file of a complete edition every completing path left owed.
 *
 * REACHED as `ratificationOf(host, deps)` (K61): one instance per host (the Durable Object's `ctx`), created on the
 * first call. At creation it creates `publish-schedule` and registers R42 as its publisher (its R2; R43 here), and it
 * registers the case-document catalogue with `promotion` (its R47; R8 here), the
 * case-member arm of C-2.8 as a promotion check and a record-core audit check (R9), and its mint-ledger seed sources
 * (`cases`, `case_documents`) with record-core (its R70; K783).
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record, membership, promotion   layer 2: `head`, `transact`, `registerAuditCheck`, `registerMintSeed`,
 *                                   `evidenceStore`; `caseAuthority`, `inSight`, `existenceAct`; `runGate`,
 *                                   `runCaseGate`, `registerCaseCatalogue`, `registerStep`, `promote`.
 *   credentials    `attestingKeys` (its R11; R7's signers, R18's NO_ATTESTING_KEY; K757).
 *   provenance     `registeredFor` (the gate's register rows), `registerHolds` (R4's gate probe).
 *   inquiry        `earned`, `subjectEntityOf` (R7's earned registry).
 *   basisVersions  `conclusionOf`, `conclusionRecordOf`, `noProjectConclusionOf`, `projectsDrawingOn` (R1),
 *                  `testimonyReach` (R7).
 *   publication    the case documents, the pins, the registries, and the two commits (its R2, R7, R22).
 *   caseTensions   `observationsNamingAuthor`, `attributionStatedFor`, `attributionFacts` (its R5; R2, R7, R35) and
 *                  `dischargeCaseFlags` (its R2; R3), read directly, never through publication (T35-57, N597; K1643).
 *   retrieval      `selectionResolve` (R21, R29: the bulk release's and retirement's selection).
 *   connections    `citesInto` (its R22; R29: the retirement's live citers, `./retire.mjs`).
 *   contradiction  `candidatesFor` (its R25, R26; R22's contested arm). capture: `registerReader` (its R78; R34).
 *   strength       `testimonyCorroboration` (its R30; R35). reevaluation: `levelMoved` (its R29; R36).
 *   networkNotices `openSeals` (its R17; R37), after the case commit.
 *   publishSchedule `scheduleEdition`, `scheduledEditions`, `registerScheduledPublisher` (its R1, R4, R2; R40, R3, R43):
 *                  the waiting editions of "Publish at…" (T41, N823; publication's until its third split, K2438).
 *
 * READ CONTRACTS it reads in its own SQL: publication's `case_documents` and `cases` (its R40), record-core's `manifest`
 * and `history` (`gateFacts`' manifest and history lists, as they were), inquiry's `inquiry_basis` (`bundle_id`,
 * `target_id`, its R40), and connections' `refs` (`gateFacts`' `dangling` list, kept as it was; its R58). */

import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { provenanceOf, partsHeld, withRegisterChecks } from "../provenance/index.mjs";
import { inquiryOf } from "../inquiry/index.mjs";
import { basisVersionsOf } from "../basis-versions/index.mjs";
import { publicationOf } from "../publication/index.mjs";
import { caseTensionsOf } from "../case-tensions/index.mjs";
import { retrievalOf } from "../retrieval/index.mjs";
import { connectionsOf } from "../connections/index.mjs";
import { credentialsOf } from "../credentials/index.mjs";
import { contradictionOf } from "../contradiction/index.mjs";
import { strengthOf } from "../strength/index.mjs";
import { reevaluationOf } from "../reevaluation/index.mjs";
import { captureOf } from "../capture/index.mjs";
import { networkNoticesOf } from "../network-notices/index.mjs";
import { publishScheduleOf } from "../publish-schedule/index.mjs";
import { peopleOf } from "../people/index.mjs";
import { moneyOf } from "../money/index.mjs";
import { parseFrontmatter, normalizeType, isMachineIdentity, MACHINE_CLASS_PREFIX } from "../record-grammar/index.mjs";
import { approvalSubjectSha, approvalsOf } from "../case-grammar/index.mjs";
import { checkCaseDocument, caseMemberFindings, caseMemberImageFindings, completenessFields,
         RATIFY_SCOPE_CHECKS, rowOf, withCaseMemberChecks } from "./checks.mjs";
import { operatorCaseRefusal, machineCaseRefusal, testimonyCaseRefusal, attributionUnchosenRefusal,
         attributionStaleRefusal, conclusionMovedRefusal, noAttestingKeyRefusal,
         anonymousTestimonyRefusal, approvalMissingRefusal, approvalsRead, approvalsNotCarried } from "./refusals.mjs";
import { release, examineMember, PLANE_VIEWER } from "./release.mjs";
import { retire } from "./retire.mjs";
import { checkedOf, checkedDiffers, scheduleUncheckableRefusal, scheduledStop, refusedStop, commitStops,
         unreadableStop } from "./schedule.mjs";
import { copyMaterials } from "./ops.mjs";
import { findingFactsRefusal, findingShas, findingPublishArgs, copyFinding, reuseCheck, statedIn,
         editionsToAssemble, owesCaseFile, assembleEdition, priorOf, errorText } from "./finding.mjs";
import { sweepCaseFiles, wakeOfCaseFiles, outcomeOf } from "./casefile.mjs";
import { verifySshsig, caseRatifyStatement, ratifyStatement, NS_RATIFY } from "../sshsig.mjs";
import * as casefile from "../publication/worker.mjs";
import { combine as combineProfiles } from "../../../jurisdictions/index.mjs";
import { word, localize } from "../setup-words/index.mjs";

export * from "./checks.mjs";
export { RELEASE_ACK_MAX, CLASS_REASONS } from "./release.mjs";
export { EDGE_REASON_MAX } from "./retire.mjs";
export { CHECKED_PARTS, keyFingerprint } from "./schedule.mjs";
export { CASEFILE_SWEEP_EDITIONS, CASEFILE_SWEEP_FILES, CASEFILE_SWEEP_BYTES } from "./casefile.mjs";

/** @import { RecordCore, SqlHandle, Row, SqlValue, BundleImage, AuditImage, AuditFinding } from "../record-core/index.mjs" */
/** @import { Membership, ExistenceRefusal, NotTheOwnerRefusal, RowRefusal as MembershipRefusal,
 *    SqlBinding } from "../membership/index.mjs" */
/** @import { Refusal as PromotionRefusal, Registered, StepCheck, StepContext, PromoteAnswer } from "../promotion/index.mjs" */
/** @import { CaseCatalogue, CaseGateArgs, GateArgs, GateVerdict, CaptureProbe, GateFinding, CaseFinding,
 *    RegisterRow as GateRegisterRow } from "../gate.mjs" */
/** @import { RegisteredRow, Holds, CheckedVerdict, HeldPart } from "../provenance/index.mjs" */
/** @import { Resolve } from "../provenance/register-checks.mjs" */
/** @import { InquiryHost } from "../inquiry/index.mjs" */
/** @import { ConcludedRecordEntry, ConclusionRecord, NoProjectConclusion, ProjectsDrawing } from "../basis-versions/index.mjs" */
/** @import { CaseTensionsHost, AttributionStatement, PromotionServices as TensionPromotion } from "../case-tensions/index.mjs" */
/** @import { RetrievalHost, ZoneRead } from "../retrieval/index.mjs" */
/** @import { AttestingKey } from "../credentials/index.mjs" */
/** @import { CorroborationAnswer } from "../strength/index.mjs" */
/** @import { FrontMap, FrontValue, ParsedFrontmatter } from "../record-grammar/frontmatter.mjs" */
/** @import { AttributionFacts, ApprovalsAnswer, ApprovalReader, RowRefusal, FenceRefusal, TestimonyCaseRefusal,
 *    UnchosenRefusal, StaleRefusal, AnonymousTestimonyRefusal, ConclusionMovedRefusal, NoAttestingKeyRefusal,
 *    ApprovalMissingRefusal, Uncorroborated, MovedMember, CarriedApproval, Approval } from "./refusals.mjs" */
/** @import { ScheduleReads, CheckedAnswer, HoldRead, StopEntry, StopRefusal, ScheduleUncheckableRefusal, SourceKey,
 *    AcceptedWorkStanding, ListAnswer, TieRead, MoneyFactRead, Changed } from "./schedule.mjs" */
/** @import { CodeRow } from "./checks.mjs" */
/** @import { SelectionServices, CandidateServices, ReleaseArgs, ReleaseAnswer, MovePackage } from "./release.mjs" */
/** @import { CitationServices, RetireArgs, RetireAnswer } from "./retire.mjs" */
/** @import { GateFacts, FactsRow, FactsRegister, PublishArgs, PublishAnswer, CaseState, RatifyEnv, DoStub, Assemble,
 *    RecordFailure, ReuseRead, AskInit, ImageSha, FindingCopy, ReuseReport, Unanswered, CaseContainer } from "./finding.mjs" */
/** @import { SweepOutcome, EditionOutcome, WorkerReach, OwedEdition, SweepAttempt } from "./casefile.mjs" */
/** @import { MaterialItem } from "./ops.mjs" */
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

/* ---- the kinds this module reads, holds and answers ---- */

/** The storage this module reads its read contracts in: its SQL, as record-core states it. @typedef {{sql: SqlHandle}} RatificationStorage */
/** What this module asks of `promotion` for the bulk release and retirement (R24, R30; `./release.mjs`, `./retire.mjs`).
 *  @typedef {{promote(pkg: MovePackage): PromoteAnswer}} PromoteServices */
/** R57: what this module asks of `publication` (the ledger, `./casefile.mjs`): the owed editions (a list, or `{editions}`),
 *  the recording of an attempt, and the earliest next try (a number of ms, or a date's text), or null.
 *  @typedef {{caseFilesOwed(args: {now: number, limit: number}): OwedEdition[] | {editions: OwedEdition[]},
 *    recordCaseFileAttempt(args: SweepAttempt): unknown, caseFileNextAt(): number | string | null}} SweepPublication */
/** The host one instance is made for (K61): its storage, and what the modules reached on the same host take.
 *  @typedef {CaseTensionsHost & InquiryHost & RetrievalHost & {storage: RatificationStorage}} RatificationHost */

/** What this module asks of `promotion` (R4's gate, R2's catalogue, R8's and R9's registrations, and `promote` for R24,
 *  R30), and what `case-tensions`, reached here, asks of it.
 *  @typedef {PromoteServices & TensionPromotion & {runGate(args: GateArgs): Promise<GateVerdict>, runCaseGate(args: CaseGateArgs | null): GateVerdict,
 *    registerCaseCatalogue(module: unknown, fn: CaseCatalogue): PromotionRefusal | Registered,
 *    registerStep(module: unknown, step: {check?: StepCheck | null}): PromotionRefusal | Registered}} PromotionServices */
/** What this module asks of `provenance` (R7's register rows, R4's gate probe and the C-18 arms' resolver).
 *  @typedef {{registeredFor(bundleId: unknown): RegisteredRow[], registerHolds(args: {sha?: unknown, bundle?: unknown}): Holds,
 *    containerResolver(): Resolve}} ProvenanceServices */
/** What this module asks of `inquiry` (R7's earned registry).
 *  @typedef {{earned(subjectEntity: string | null | undefined, targetIds?: string[]): unknown,
 *    subjectEntityOf(bundleId: unknown): string | null}} InquiryServices */
/** What this module asks of `basis-versions` (R1's conclusions, R7's testimony reach).
 *  @typedef {{conclusionOf(projectId: unknown, inquiryId: unknown, viewer: unknown): ConcludedRecordEntry | null,
 *    conclusionRecordOf(projectId: unknown, inquiryId: unknown, viewer: unknown): ConclusionRecord,
 *    noProjectConclusionOf(inquiryId: string): NoProjectConclusion | null,
 *    projectsDrawingOn(inquiryId: unknown, viewer: unknown): ProjectsDrawing,
 *    testimonyReach(ids: unknown[] | null | undefined): {self: string[], via: {finding: string, observation: string}[]}}} BasisServices */
/** What this module asks of `case-tensions` (its R5: R2, R7, R35; its R2: R3).
 *  @typedef {{observationsNamingAuthor(ids: unknown): string[], attributionStatedFor(observation: unknown): boolean,
 *    attributionFacts(doc: {case_id: string, edition: unknown, text?: string | null}): AttributionFacts & {current: AttributionStatement[]},
 *    dischargeCaseFlags(caseId: string, edition: number | null | undefined, by: string | null | undefined, when: string): number}} TensionServices */
/** What this module asks of `retrieval`: R21's and R29's selection, and R44's zone.
 *  @typedef {SelectionServices & {zone(options?: {why?: unknown}): ZoneRead | string | null}} RetrievalServices */
/** What this module asks of `credentials` (R7's signers, R18's NO_ATTESTING_KEY). @typedef {{attestingKeys(): AttestingKey[]}} CredentialServices */
/** What this module asks of `strength` (R35). @typedef {{testimonyCorroboration(args: {inquiry?: unknown, version?: unknown,
 *  levels?: unknown, viewer?: string}): CorroborationAnswer}} StrengthServices */
/** What this module asks of `money` (R41's money facts). @typedef {{readFact(args: {factId: string | undefined,
 *  viewer: string}): MoneyFactRead}} MoneyServices */
/** What this module asks of `reevaluation` (R36). @typedef {{levelMoved(args: {[key: string]: string | number | undefined}): unknown}} ReevaluationServices */
/** What this module asks of `network-notices` (R37). @typedef {{openSeals(args: {case: string, edition: number}): SealsRead
 *  | Promise<SealsRead>}} NoticeServices */
/** What this module asks of `people` (R41's ties). @typedef {{tiesConcerning(args: {entities: (string | null | undefined)[],
 *  member: string | null, viewer: string}): ListAnswer<TieRead>}} PeopleServices */
/** What this module asks of `capture` (R34). @typedef {{registerReader(kind: string, module: string,
 *  reader: (id: string) => Examination): unknown}} CaptureServices */
/** A waiting edition as `publish-schedule` holds it (its R1) and hands it to R42.
 *  @typedef {{case?: unknown, case_id?: unknown, edition?: unknown, doc_sha?: string | null, docSha?: string | null,
 *    signature?: unknown, sig_armored?: unknown, delivered_by?: string | null, deliveredBy?: string | null,
 *    signer?: unknown, signer_key?: string | null, at?: ScheduleAt | string | null, publish_at?: string | null,
 *    checked?: HeldChecked | null}} WaitingEntry */
/** R41, R52: what a waiting edition holds of signing's reads: the parts, and the sitting's members.
 *  @typedef {{[part: string]: string | HeldSittingMember[] | undefined, members?: HeldSittingMember[]}} HeldChecked */
/** R52: one member of a sitting, held with the waiting edition. @typedef {{id?: unknown, sha?: unknown, signature?: unknown}} HeldSittingMember */
/** `publish-schedule`'s set time, as its R1 and R4 answer it: the date and time as set, with the zone they were read in.
 *  @typedef {{date: string, time: string, zone: string}} ScheduleAt */
/** A page of `publish-schedule`'s waiting editions (its R4), or its refusal, which carries no editions and no cursor.
 *  @typedef {{ok?: boolean, editions?: WaitingEntry[] | null, cursor?: string | null, reason?: string,
 *    detail?: string}} WaitingPage */
/** `publish-schedule` R1's arguments. @typedef {{case: string, edition: number, docSha: string, signature: string,
 *  signer: string | null, deliveredBy: string | null, at: {date: unknown, time: unknown}, by: string | null,
 *  checked: HeldChecked | null}} ScheduleArgs */
/** What `publish-schedule` R1 answers. @typedef {{ok?: boolean, reason?: string}} ScheduleAnswer */
/** R42: what R43 registers with `publish-schedule` (its R2). @typedef {{publishScheduled(entry: WaitingEntry | null | undefined,
 *  now: unknown): Promise<ScheduledOutcome>}} ScheduledPublisher */
/** What this module asks of `publish-schedule` (R40, R3, R43).
 *  @typedef {{scheduleEdition(args: ScheduleArgs): ScheduleAnswer,
 *    scheduledEditions(args: {case: string, state: "waiting", after: string | null, limit: number}): WaitingPage | null,
 *    registerScheduledPublisher(publisher: ScheduledPublisher): unknown}} ScheduleServices */

/** A case document's row (publication R40's read contract). @typedef {{doc_sha: SqlValue, text: SqlValue,
 *  sig_armored: SqlValue, ratified_at: SqlValue}} CaseDocumentRow */
/** R2: the facts `publication` reads for the case gate. @typedef {{ok: true, doc: {doc_sha: string, case_id: string,
 *  edition: unknown, text: string}, memberBasis?: MemberBasis | null, priorCase?: PriorCase | null}
 *  | {ok: false, reason: string, detail?: string}} CaseDocumentFacts */
/** C-21.1: the previous ratified edition's `published_cases` row. @typedef {{edition?: SqlValue, completeness?: SqlValue,
 *  bias_acknowledgement?: SqlValue}} PriorCase */
/** C-2.8: each roster member's basis and references at its pin. @typedef {{[member: string]: {basis: FrontValue[],
 *  references: FrontValue[]}}} MemberBasis */
/** One pin of a ratified case edition, as `publication` answers it. @typedef {{case_id: string, edition: unknown}} PinnedEdition */
/** D-431 (b): one finding of a ratified case resting on a bundle. @typedef {{project: string | null, finding: string,
 *  case_id: string}} RestingFinding */
/** R39's materials, as `publication` answers them: a list, or `{materials}`. @typedef {readonly MaterialRead[]
 *  | {readonly materials?: readonly MaterialRead[] | null} | null | undefined} HeldMaterials */
/** R39: one material held outside the record's inline text. @typedef {{sha: string, held: string}} CopiedMaterial */
/** R3: publication R22's case commit's answer: committed (or a retry's `existed`), or refused.
 *  @typedef {{ok: true, existed?: boolean, materials?: HeldMaterials, state?: CaseState | null,
 *    awaiting?: readonly string[] | null}
 *    | {ok?: false, reason?: string, detail?: string} | null | undefined} CaseCommit */
/** R3: publication R22's case commit's arguments, from the signed bytes only (R13), the act's own facts beside them.
 *  @typedef {{case: string, edition: number, project: string | null, at: string, scope: string | null,
 *    completeness: CaseCompleteness | null, biasAcknowledgement: string | null, bar: FrontMap | FrontValue[] | null,
 *    roster: RosterEntry[], sigArmored: unknown, attestorKey: unknown, attestorMember: string | null, gateVersion: unknown,
 *    deliveredBy: string | null}} CaseCommitArgs */
/** R5: the finding's commit's arguments, as `publish` hands them to publication R22.
 *  @typedef {{bundleId: string, bundleSha: string, edition?: number, title: unknown, completeness: unknown,
 *    strength: unknown, memberCarriesBlocks: boolean, group: unknown, edges: unknown, shas: readonly unknown[], attestorKey: string,
 *    attestorMember: string | null, gateVersion: string, sigArmored: string, deliveredBy: string | null,
 *    at: string}} EditionCommitArgs */
/** What this module asks of `publication` (its R2, R7, R22, R38, R40, R57, R59, R60).
 *  @typedef {SweepPublication & {caseDocumentFacts(caseId: unknown, edition: unknown, viewer: unknown,
 *      secretSha: unknown): CaseDocumentFacts | null,
 *    publishedRegistryFor(bundleId: unknown, targets: (SqlValue | undefined)[]): unknown, caseClaimsOf(bundleId: unknown): unknown,
 *    publishedCaseRegistryFor(claims: unknown): unknown,
 *    caseCarriage: {sourcesLapsed(text: string, at: string): readonly SourceKey[],
 *      acceptedWorkLapsed(fm: FrontMap, signer: string | null): AcceptedWorkStanding},
 *    stampsOf(args: {case: string, edition: number}): ListAnswer<unknown>,
 *    caseEditionState?: ((caseId: string, edition: number, group: FrontValue) => CaseState | null) | undefined,
 *    heldMaterialsOf?: ((caseId: string, edition: number) => HeldMaterials) | undefined,
 *    commitCaseEdition(args: CaseCommitArgs): CaseCommit,
 *    pinnedCaseEditionsOf(bundleId: string, bundleSha: string): PinnedEdition[],
 *    ratifiedFindingsRestingOn(bundleId: string, page: {after: string | null}): {findings: RestingFinding[],
 *      cursor?: string | null},
 *    commitEdition(args: EditionCommitArgs): PublishAnswer}} PublicationServices */

/** The Worker's reach, handed in by the plane's assembly (R6, R39, R57): each part may be missing, and public-read's
 *  assembly and recorder of a failure, where the Worker hands its own. @typedef {WorkerReach & {assembleCaseContainer?:
 *  Assemble | null, recordCaseFileFailure?: RecordFailure | null}} RatificationWorker */
/** What a `Ratification` is made with: its storage and layer-2 services, and the modules it reaches lazily unless given.
 *  @typedef {{storage: RatificationStorage, record: RecordCore, membership: Membership, promotion: PromotionServices,
 *    host?: RatificationHost | null, provenance?: ProvenanceServices | null, inquiry?: InquiryServices | null,
 *    basisVersions?: BasisServices | null, publication?: PublicationServices | null, retrieval?: RetrievalServices | null,
 *    connections?: CitationServices | null, credentials?: CredentialServices | null,
 *    contradiction?: CandidateServices | null, strength?: StrengthServices | null,
 *    reevaluation?: ReevaluationServices | null, networkNotices?: NoticeServices | null, people?: PeopleServices | null,
 *    money?: MoneyServices | null, caseTensions?: TensionServices | null, publishSchedule?: ScheduleServices | null,
 *    worker?: RatificationWorker | null}} RatificationDeps */
/** What `ratificationOf` is handed: each service, else reached on the host, and `capture` (R34).
 *  @typedef {{storage?: RatificationStorage, record?: RecordCore, membership?: Membership, promotion?: PromotionServices,
 *    provenance?: ProvenanceServices | null, inquiry?: InquiryServices | null, basisVersions?: BasisServices | null,
 *    publication?: PublicationServices | null, retrieval?: RetrievalServices | null, connections?: CitationServices | null,
 *    credentials?: CredentialServices | null, contradiction?: CandidateServices | null, strength?: StrengthServices | null,
 *    reevaluation?: ReevaluationServices | null, networkNotices?: NoticeServices | null, people?: PeopleServices | null,
 *    money?: MoneyServices | null, caseTensions?: TensionServices | null, publishSchedule?: ScheduleServices | null,
 *    worker?: RatificationWorker | null, capture?: CaptureServices | null}} RatificationFactoryDeps */

/** R1: a conclusion's claim, as a case document records it. @typedef {{state: string, text: string | null,
 *  version: string | null, detail: string | null}} ConclusionClaim */
/** R1: who set a falsifier aside, and when. @typedef {{by: string | null, at: string | null}} FalsifierOverride */
/** R1: the publishing project's own conclusion. @typedef {{state: "concluded", relationship: "project", project: string,
 *  inquiry: string, version: string | null, claim: ConclusionClaim, falsifier: string,
 *  falsifier_override: FalsifierOverride | null, by: string | null, at: string | null, detail: string}} ProjectConclusion */
/** R1: the question's own conclusion, the no-project relationship's (§7.1 item 5). @typedef {{state: "concluded",
 *  relationship: "no_project", project: null, inquiry: string, version: string | null, claim: ConclusionClaim,
 *  falsifier: string, falsifier_override: null, by: null, at: null, detail: string}} QuestionConclusion */
/** R1: a project that has concluded elsewhere on the same question. @typedef {{project: string, version: string | null,
 *  at: string | null}} ConcludedElsewhere */
/** R1: why the question is not concluded for this relationship, and what any other project did.
 *  @typedef {{state: "not_concluded", relationship: "project" | "no_project", project: string | null, inquiry: string,
 *    why: string, claim: ConclusionClaim, stance: {act: string, version: string | null, at: string | null} | null,
 *    history_length: number, inquiry_state: string | null, concluded_elsewhere: ConcludedElsewhere[],
 *    concluded_elsewhere_bounds: {projects_bound: number | null, projects_truncated: boolean | null,
 *    detail: string}}} NotConcluded */
/** R1: a concluded answer of `caseConclusionFor`. @typedef {ProjectConclusion | QuestionConclusion} RecordedConclusion */
/** R1: `caseConclusionFor`'s answer. @typedef {RecordedConclusion | NotConcluded} CaseConclusion */
/** What `caseConclusionRowLines` writes a row from: a conclusion, each field it does not hold written `null`.
 *  @typedef {{relationship: string, project?: string | null, version?: string | null,
 *    claim?: {state: string, text?: string | null, detail?: string | null} | null, falsifier?: string | null,
 *    falsifier_override?: {by?: string | null, at?: string | null} | null, by?: string | null,
 *    at?: string | null}} ConclusionRowSource */
/** R1: what an edition recorded for a member, as the act answers it. @typedef {{relationship: string, project: string | null,
 *  version: string | null, claim_state: string | null, claim: string | null, concluded_by: string | null,
 *  concluded_at: string | null}} RecordedSummary */
/** REC-157: one edition pinning a finding. @typedef {{case_id: string, edition: number, state: string}} PinningEdition `ratified` or `prepared` */
/** REC-157: one edition, with what it recorded and whether it is the conclusion this act would record.
 *  @typedef {PinningEdition & {recorded: RecordedSummary | null, same: boolean}} PinningRecord */
/** REC-157: case-tensions' `caseRelation`, as the caller holds it. @typedef {{pinned?: readonly {case_id: string,
 *  edition: unknown}[] | null, prepared?: {case_id: string, edition: unknown} | null} | null | undefined} CaseRelationRead */
/** C-65.1: what the project stands on now, for a member whose conclusion moved.
 *  @typedef {{state: "concluded", relationship: "project" | "no_project", project: string | null, version: string | null,
 *    claim: string | null, concluded_by: string | null, concluded_at: string | null}
 *    | {state: "not_concluded", relationship: "project" | "no_project", project: string | null, why: string,
 *    stance: {act: string, version: string | null, at: string | null} | null}} StandsNow */
/** C-65.1: a roster member whose project conclusion is not the one the text records.
 *  @typedef {{target: string, recorded: RecordedSummary | null, now: StandsNow}} MovedConclusion */

/** R7: the facts `op=ratify`'s gate reads, with the lists older readers consumed.
 *  @typedef {GateFacts & {manifest: Row[], history: Row[], dangling: (SqlValue | undefined)[]}} GateFactsRead */
/** R7: a bundle the viewer cannot see, answered as a never-minted id. @typedef {{ok: false, reason: "ABSENT",
 *  bundleId: string | null | undefined}} AbsentRefusal */
/** R7: `gateFacts`' answer. @typedef {GateFactsRead | AbsentRefusal | ExistenceRefusal<string | null | undefined>} GateFactsAnswer */
/** R4: what the Worker hands `op=ratify`'s gate, read under the ratifier's sight. @typedef {{bundleId?: string,
 *  image?: BundleImage | null, knownIds?: readonly string[] | null, registers?: GateRegisterRow[] | null, publishedRegistry?: unknown,
 *  publishedCaseRegistry?: unknown, earnedRegistry?: unknown}} RatifyGateArgs */
/** R4: a whole-hash register row the gate admitted as held in parts, with the parts the record names.
 *  @typedef {[string, HeldPart[]]} PartedRow */
/** R4: the gate's verdict, with the C-18 register arms and the rows held in parts. @typedef {CheckedVerdict & {parted: PartedRow[]}} RatifyGateAnswer */
/** R2: `caseGate`'s arguments. @typedef {{caseId?: string | null, edition?: number, docSha?: string | null,
 *  viewer?: string | null, secretSha?: string | null}} CaseGateQuery */
/** R2: the case document moved since it was reviewed. @typedef {{ok: false, reason: "CASE_RATIFY_STALE", expected: string,
 *  got: string | null, detail: string}} CaseStaleRefusal */

/** R18: a viewer as the control plane stamps it, or the stamp with a minted agent credential.
 *  @typedef {string | {stamp?: unknown, aiCred?: unknown} | null | undefined} PreflightViewer */
/** R18: the gate's findings, as the act's GATE_REFUSED. @typedef {{ok: false, reason: "GATE_REFUSED",
 *  gateVersion: string | null, findings: GateFinding[]}} PreflightGateRefusal */
/** R18: a refusal the pre-flight lists. @typedef {FenceRefusal | TestimonyCaseRefusal | UnchosenRefusal | StaleRefusal
 *  | AnonymousTestimonyRefusal | ApprovalMissingRefusal | NoAttestingKeyRefusal | CaseAuthorityRefusal
 *  | ConclusionMovedRefusal | PreflightGateRefusal} PreflightRefusal */
/** R44: whether the ceremony's last step offers "Publish at…", in which zone, and where it came from.
 *  @typedef {{offered: true, zone: string, source: string | null} | {offered: false, zone: null,
 *    reason: "PUBLISH_AT_NO_ZONE", source: string | null, why: string | null}} PublishAtOffer */
/** R18's answer. @typedef {{ok: true, ready: boolean, refusals: PreflightRefusal[], publish_at: PublishAtOffer}
 *  | {ok: false, reason: "PREFLIGHT_UNDETERMINED", detail: string}} PreflightAnswer */
/** `membership`'s `caseAuthority` refusal of the project's authority (its R122 and `projectAuthority`), as this module
 *  relays it. @typedef {NotTheOwnerRefusal | (MembershipRefusal & {project: SqlBinding, act: string, needs: string})}
 *  ProjectAuthorityRefusal */
/** `membership`'s `caseAuthority` refusal of a finding's signer (R5), carrying the finding's bundle this module hands
 *  it as `extra`. @typedef {MembershipRefusal & {bundleId: string} & {project: SqlBinding, signer: SqlBinding}}
 *  FindingAuthorityRefusal */
/** `membership`'s `caseAuthority` refusal, as this module relays it: the signer's arm carries the case and edition
 *  (R3, R18) or the finding's bundle (R5) this module hands it as `extra`.
 *  @typedef {ProjectAuthorityRefusal
 *    | (MembershipRefusal & {caseId: string | null, edition: number | null} & {project: SqlBinding, signer: SqlBinding})
 *    | FindingAuthorityRefusal} CaseAuthorityRefusal */

/** R49: one document's approval digest, R50's reading there, and APPROVAL_MISSING or null.
 *  @typedef {{sha: string | null, read: ApprovalsAnswer | null, refusal: ApprovalMissingRefusal | null}} ApprovalCheck */
/** R50 (K2533): the approvals in force. @typedef {{ok: true, rule: {approvers: (string | null)[] | undefined} | null,
 *  approvals: Approval[] | undefined, missing: (string | null)[] | undefined}
 *  | {ok: false, reason: "APPROVALS_UNREADABLE", detail: string}} ApprovalsInForce */
/** A reader registered once at start, or refused. @typedef {{ok: true} | {ok: false, reason: string, detail: string}} ReaderRegistration */
/** R45: the reader of litigation holds (`actions`, its R58). @typedef {{holdsOn(args: {project: string}): HoldRead}} HoldReader */
/** R34: R22's examination of one document, as `capture`'s `batch-examination` reader reads it.
 *  @typedef {{eligible: false, class: string, reason: string} | {eligible: true}} Examination */
/** R1: a roster member as the commit writes it. @typedef {{bundle_id: string, role: string | null,
 *  version_sha: string | null}} RosterEntry */
/** D-150: one acknowledgement row, committed from the signed bytes. @typedef {{kind: FrontValue, by: FrontValue,
 *  recipient: FrontValue, at: FrontValue, draft?: string}} Acknowledgement */
/** REC-212, D-150, REC-217: the completeness assertion as the signed bytes state it.
 *  @typedef {{statement: string | null, subject_justification: string | null, excluded: string,
 *    subject_position: FrontValue, author: FrontValue, statement_by: string | null, statement_by_stated: string,
 *    at: FrontValue, acknowledgements: Acknowledgement[] | null,
 *    draft?: {draft_id: string, named_by: FrontValue, named_at: FrontValue},
 *    acknowledgements_truncated: boolean | null}} CaseCompleteness */
/** R3 (DEC-147): an edition that waits, answered with `publish-schedule`'s PUBLISH_AT_ALREADY_SET.
 *  @typedef {{ok: false, reason: "PUBLISH_AT_ALREADY_SET", caseId: string, edition: number, at: ScheduleAt | string | null,
 *    publish_at: string | null, waiting: WaitingEntry, detail: string}} WaitingRefusal */
/** R3: the checks before the commit, passed: what `#commitPlan` commits, read from the stored document's bytes only.
 *  @typedef {{plan: true, reason?: never, id: string, ed: number, doc: Row, fm: FrontMap, roster: string[], rows: RosterRole[],
 *    project: string | null, stmtWriter: {by: string | null, stated: string}, completeness: CaseCompleteness | null}} CasePlan */
/** R3: one `case_roles` row, read from the signed bytes. @typedef {{target: string, role: string,
 *  version_sha: string | null}} RosterRole */
/** R40, R3: the act's arguments, the signature's facts as the Worker verified them.
 *  @typedef {{caseId?: unknown, edition?: unknown, docSha?: string | null, sigArmored?: string | null,
 *    attestorKey?: string | null, attestorMember?: string | null, gateVersion?: string | null, deliveredBy?: string | null,
 *    at?: {date?: unknown, time?: unknown} | null, members?: unknown}} CaseActArgs */
/** R3: the act's own facts, beside the signed bytes. @typedef {{sigArmored: string, attestorKey: string | null,
 *  attestorMember?: string | null | undefined, gateVersion: string | null, deliveredBy?: string | null | undefined}} CaseSigning */
/** R37: the sealed weeks' opening, held for after the commit. @typedef {{seals: Promise<SealsAnswer> | null}} SealsHold */
/** R37: `network-notices`' `openSeals` answer, as this module reads it. @typedef {{ok?: boolean, opened?: boolean | readonly string[],
 *  reason?: string, detail?: string} | null | undefined} SealsRead */
/** R37: the opening's answer, or the failure stated. @typedef {{ok?: boolean, opened?: boolean | readonly string[], reason?: string,
 *  detail?: string}} SealsAnswer */
/** R3: a malformed act. @typedef {{ok: false, reason: "MALFORMED", plan?: never}} MalformedRefusal */
/** R3: an act carrying no signature. @typedef {{ok: false, reason: "CASE_UNSIGNED", caseId: string, edition: number,
 *  detail: string}} UnsignedRefusal */
/** R3, R39: a retry of the same signature, answered `existed`, with what the commit held to re-copy.
 *  @typedef {{ok: true, existed: true, caseId: string, edition: number, evidenceMaterials: CopiedMaterial[],
 *    completedCase?: CaseState | null, plan?: never, reason?: never}} ExistedAnswer */
/** R3's refusals before its commit, and a retry's `existed`.
 *  @typedef {({ok: false, reason: "NO_CASE_DOCUMENT", caseId: string, edition: number}
 *    | {ok: false, reason: "CASE_RATIFY_STALE", caseId: string, edition: number, expected: SqlValue | undefined,
 *      got: string, detail: string}
 *    | {ok: false, reason: "CASE_EDITION_ALREADY_RATIFIED" | "CASE_PRODUCTION_DIVERGED", caseId: string, edition: number,
 *      detail: string, declared?: SqlValue | undefined, signed?: string | null}
 *    | CaseAuthorityRefusal | ConclusionMovedRefusal) & {plan?: never} | ExistedAnswer} CasePlanRefusal */
/** R3: the commit through publication refused, as it answered. @typedef {{ok?: false, reason?: string, detail?: string,
 *  caseId?: string, edition?: number, existed?: never, plan?: never}} CaseCommitRefusal */
/** R3: the edition committed. @typedef {{ok: true, existed?: never, caseId: string, edition: number, project: string | null,
 *  roster: string[], statement: {author: FrontValue, by: string | null, stated: string}, completedCase?: CaseState,
 *  evidenceMaterials: CopiedMaterial[], members: RosterEntry[], ratified_at: string, awaiting: readonly string[]}} CaseCommitted */
/** R3's commit's answer. @typedef {CaseCommitRefusal | ExistedAnswer | CaseCommitted} CommitPlanAnswer */
/** R5: the finding's commit's arguments, as `publish` is handed them (R52's sitting, the Worker's body).
 *  @typedef {{bundleId?: string, bundleSha?: string, attestorKey?: string, attestorMember?: string | null,
 *    gateVersion?: string, sigArmored?: string, shas?: unknown, edition?: unknown, title?: unknown, completeness?: unknown,
 *    strength?: unknown, edges?: unknown, group?: unknown, deliveredBy?: string | null,
 *    memberCarriesBlocks?: boolean}} FindingCommitArgs */
/** R5: a finding outside every ratified case (C-58.2, C-58.3). @typedef {{ok: false, reason: string, code: string,
 *  check: string, translation: string, detail: string, bundleId: string}} ScopeRefusal */
/** R5's answer; null only where `caseAuthority`, asked again of a project it refused, answered otherwise.
 *  @typedef {MalformedRefusal | ProjectAuthorityRefusal | FindingAuthorityRefusal | ScopeRefusal | PublishAnswer | null}
 *  PublishResult */
/** R52: one member's commit after the case. @typedef {{bundleId: string | undefined, pub: PublishAnswer}} MemberCommitDone */
/** R52: the sitting's commits, or the first refusal naming its member. @typedef {{ok: true, commits: MemberCommitDone[],
 *  reason?: never} | {ok: false, member: string | null, reason?: string, code?: string,
 *  detail?: string | PublishAnswer | null}} MembersCommit */
/** R52 in R42: a held member checked again and prepared for its commit and copy. @typedef {{shas: ImageSha[],
 *  partShaSet: Set<string | null>, partedRows: Map<string, HeldPart[]>, args: PublishArgs}} PreparedMember */
/** R42, R52: the cause a stop names, with the sitting's member it is about. @typedef {{code?: string, check?: string,
 *  translation?: string, detail?: string, findings?: readonly GateFinding[], what?: string[],
 *  member?: string | null}} MemberCause */
/** R42: one entry of a stop, naming the sitting's member where it is about one. @typedef {CodeRow & {cause?: MemberCause,
 *  changed?: readonly Changed[]}} MemberStop */
/** R52 in R42: a held member's stop, or what it commits. @typedef {{stop: MemberStop, prepared?: never}
 *  | {prepared: PreparedMember, stop?: never}} HeldMemberAnswer */
/** R42: what a member's copy did after the commit. @typedef {{bundleId: string | undefined, edition: number | null,
 *  existed: boolean, published?: {shas: number, copied: number, alreadyPresent: number, r2: string, parts?: unknown}
 *    | {ok: false, reason: "COPY_FAILED", detail: string}, reuse?: ReuseReport | {ok: false, reason: string, op?: string,
 *    detail: string, note?: string} | ReuseFailed}} MemberAfter */
/** R42: what happened after the commit, none of which changes the answer. @typedef {{seals: SealsAnswer | null,
 *  materials_copied?: {copied: number, present: number, missing: string[]} | {ok: false, reason: "COPY_FAILED",
 *  detail: string, missing?: never}, members?: MemberAfter[], containers?: EditionOutcome[], container?: CaseContainer,
 *  not_done?: {materials: number, container: boolean, members?: (string | undefined)[], detail: string}}} AfterCommit */
/** R42's commit inside its transaction: stopped, or committed with the sitting's members.
 *  @typedef {{ok: false, stopped: MemberStop[]} | (CaseCommitted & {memberCommits?: MemberCommitDone[]})} ScheduledCommit */
/** R42: the reuse check that threw. @typedef {{ok: false, reason: string, detail: string}} ReuseFailed */
/** R42's answer: stopped, one entry per cause, or published. @typedef {{stopped: MemberStop[]} | {published: true,
 *  published_at: string, caseId: string, edition: number, after: AfterCommit}} ScheduledOutcome */
/** R39: one material as `publication` answers it. @typedef {{readonly sha?: unknown, readonly held?: unknown} | null
 *  | undefined} MaterialRead */
/** The internal request's body, as this module's ops read it (its own door). @typedef {CaseActArgs & FindingCommitArgs
 *  & RatifyGateArgs & {caseId?: string | null, edition?: unknown, docSha?: string | null, secretSha?: unknown,
 *  members?: readonly RatifyGateArgs[] | null, handle?: unknown, acknowledgment?: unknown, mitigation?: unknown,
 *  reason?: unknown}} OpBody */
/** R2's gate's answer. @typedef {GateVerdict | CaseStaleRefusal | {ok: false, reason: string, detail?: string}} CaseGateAnswer */
/** R40's answer. @typedef {MalformedRefusal | UnsignedRefusal | CasePlanRefusal | ScheduleAnswer | ScheduleUncheckableRefusal
 *  | CaseCommitRefusal | MembersCommit} PublishAtAnswer */
/** R3's answer. @typedef {MalformedRefusal | UnsignedRefusal | WaitingRefusal | MembersCommit
 *  | ((CasePlanRefusal | CommitPlanAnswer) & {memberCommits?: MemberCommitDone[], seals?: SealsAnswer})} RatifyCaseAnswer */
/** R32: the module's store-half op arms. @typedef {{gatefacts: () => GateFactsAnswer,
 *  ratifygate: () => Promise<RatifyGateAnswer | {members: RatifyGateAnswer[]}>, casegate: () => CaseGateAnswer,
 *  caseratify: () => Promise<RatifyCaseAnswer>, publishat: () => PublishAtAnswer, casetestimony: () => StoreHalfAnswer,
 *  caseapproval: () => StoreHalfAnswer, publish: () => PublishResult, release: () => ReleaseAnswer,
 *  retire: () => RetireAnswer}} RatificationArms */
/** R35, R49 in R2: the act's store half. @typedef {{ok: true, refusal: AnonymousTestimonyRefusal | ApprovalMissingRefusal
 *  | null}} StoreHalfAnswer */

/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/* A front-matter value read for its named members: a map, or a list, which holds none of the names this module reads,
   so it reads as a map whose every member is absent (the inline `x && typeof x === "object"` it stands for). */
/** @param {FrontValue | undefined} v @returns {v is FrontMap} */
const isFields = (v) => !!v && typeof v === "object";
/* A thrown value's `message`, where it has one, else undefined (a value this module's own code caught). */
/** @param {unknown} e @returns {unknown} */
const messageOf = (e) => (e && (typeof e === "object" || typeof e === "function") && "message" in e ? e.message : undefined);

/** @param {unknown} v @returns {v is number} */
const isWhole = (v) => Number.isInteger(v);
/* A reader handed to `registerHoldReader` (R45) or `registerApprovalReader` (R50): its doors functions. It is read here as
   this module's own door (ARCH: unknown values a module reads from its own channel, case 4). */
/** @param {{readonly holdsOn?: unknown} | null | undefined} v @returns {v is HoldReader} */
const isHoldReader = (v) => !!v && typeof v.holdsOn === "function";
/** @param {{readonly rule?: unknown, readonly approvals?: unknown} | null | undefined} v @returns {v is ApprovalReader} */
const isApprovalReader = (v) => !!v && typeof v.rule === "function" && typeof v.approvals === "function";

/* An act's arguments, from a sitting's member as the Worker hands it: an object, which `publish` checks itself (its own
   door, ARCH: unknown values a module reads from its own channel, case 1). */
/** @param {unknown} m @returns {m is FindingCommitArgs} */
const isArgs = (m) => !!m && typeof m === "object";
/* A store reply's `ok`, where it has one, else undefined (the same as reading the member). */
/** @param {object} v @returns {unknown} */
const okOf = (v) => ("ok" in v ? v.ok : undefined);

/* The viewer stamp membership mints for an organisation-scoped agent credential (`aiCredentialMint`'s principal). */
const AGENT_ORGANISATION_STAMP = `${MACHINE_CLASS_PREFIX}ai`;

/* Frontmatter-safe (once legacy-store's `#fmSafe`, the rule `caseConclusionRowLines` writes under): the restricted grammar
   has no escapes, and these strings are DERIVED rather than authored, so they are sanitised rather than refused. */
/** @param {unknown} s @returns {string} */
export function fmSafe(s) {
  return String(s ?? "").replace(/[\r\n]+/g, " ").replace(/["\\]/g, "'").trim();
}


/* REC-135 / REC-157 — ONE MEMBER'S ROW OF `case_conclusions`, THE ONE WRITER OF IT.
   MOVED HERE BYTE FOR BYTE from `#caseDocumentText` (REC-135 wrote it inline) and
   changed in nothing: the document calls this for every roster member, and
   `editionsRecordingConclusion` calls it to render what a NEW edition would
   record so the comparison is between two rows written by one function and
   read back by one parser — never between a row and a hand-copied idea of one.
   `c` null writes the row a member with no recorded conclusion gets. */
/** @param {string} m the member's id @param {ConclusionRowSource | null} c @returns {string[]} */
export function caseConclusionRowLines(m, c) {
  return [
    `  - target: ${m}`,
    `    relationship: ${c ? c.relationship : "null"}`,
    `    project: ${c && c.project ? c.project : "null"}`,
    `    version: ${c && c.version ? c.version : "null"}`,
    `    claim_state: ${c && c.claim ? c.claim.state : "null"}`,
    `    claim: "${fmSafe(c && c.claim && c.claim.text ? c.claim.text : "")}"`,
    `    claim_detail: "${fmSafe(c && c.claim && c.claim.detail ? c.claim.detail : "")}"`,
    `    falsifier: "${fmSafe(c && c.falsifier ? c.falsifier : "")}"`,
    `    falsifier_override_by: ${c && c.falsifier_override ? c.falsifier_override.by : "null"}`,
    `    falsifier_override_at: "${fmSafe(c && c.falsifier_override ? c.falsifier_override.at : "")}"`,
    `    concluded_by: ${c && c.by ? c.by : "null"}`,
    `    concluded_at: "${fmSafe(c && c.at ? c.at : "")}"`];}

export class Ratification {
  /** @type {{host: RatificationHost | null, provenance: ProvenanceServices | null, inquiry: InquiryServices | null,
   *    basisVersions: BasisServices | null, publication: PublicationServices | null, retrieval: RetrievalServices | null,
   *    connections: CitationServices | null, credentials: CredentialServices | null, contradiction: CandidateServices | null,
   *    strength: StrengthServices | null, reevaluation: ReevaluationServices | null, networkNotices: NoticeServices | null,
   *    people: PeopleServices | null, money: MoneyServices | null, caseTensions: TensionServices | null,
   *    publishSchedule: ScheduleServices | null, worker: RatificationWorker | null}} */
  #deps;
  /** @type {HoldReader | null} */
  #holdReader = null;   /* R45: the one reader of litigation holds, registered once at start (`actions`) */
  /** @type {ApprovalReader | null} */
  #approvalReader = null;   /* R50: the one reader of the group's approvals, registered once at start (`review`) */

  /** @param {RatificationDeps} deps */
  constructor({ storage, record, membership, promotion, host = null, provenance = null, inquiry = null,
                basisVersions = null, publication = null, retrieval = null, connections = null,
                credentials = null, contradiction = null, strength = null, reevaluation = null,
                networkNotices = null, people = null, money = null, caseTensions = null, publishSchedule = null,
                worker = null } = /** @type {RatificationDeps} none given: the storage is read below */ ({})) {
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {PromotionServices} */
    this.promotion = promotion;
    this.#deps = { host, provenance, inquiry, basisVersions, publication, retrieval, connections, credentials,
                   contradiction, strength, reevaluation, networkNotices, people, money, caseTensions, publishSchedule,
                   worker };
  }

  /* The host the lazily reached modules are made on; a test that passes its own modules passes no host. */
  /** @returns {RatificationHost} */
  #onHost() { return /** @type {RatificationHost} its null left unstated: reached only when no module was given */ (this.#deps.host); }

  /* The modules reached lazily: each is created on the same host on first use, unless a test passed its own. */
  /** @returns {ProvenanceServices} */
  get provenance() { return this.#deps.provenance ||= provenanceOf(this.#onHost()); }
  /** @returns {InquiryServices} */
  get inquiry() { return this.#deps.inquiry ||= inquiryOf(this.#onHost()); }
  /** @returns {BasisServices} */
  get basisVersions() { return this.#deps.basisVersions ||= basisVersionsOf(this.#onHost()); }
  /** @returns {PublicationServices} */
  /* unstated: waits on publication stating its answers (caseDocumentFacts, stampsOf; ok inferred as boolean) */
  get publication() { return this.#deps.publication ||= unstated(publicationOf(this.#onHost())); }
  /* case-tensions, one per host: publication is reached first, since its factory creates case-tensions and registers
     the provider case-tensions reads its tables through (publication R61). */
  /** @returns {TensionServices} */
  get caseTensions() {
    return this.#deps.caseTensions ||= (void this.publication,
      caseTensionsOf(this.#onHost(), { record: this.record, membership: this.membership, promotion: this.promotion }));
  }
  /** @returns {RetrievalServices} */
  get retrieval() { return this.#deps.retrieval ||= retrievalOf(this.#onHost()); }
  /** @returns {CitationServices} */
  get connections() { return this.#deps.connections ||= connectionsOf(this.#onHost()); }
  /** @returns {CandidateServices} */
  get contradiction() { return this.#deps.contradiction ||= contradictionOf(this.#onHost()); }
  /** @returns {StrengthServices} */
  get strength() { return this.#deps.strength ||= strengthOf(this.#onHost()); }
  /** @returns {ReevaluationServices} */
  get reevaluation() { return this.#deps.reevaluation ||= reevaluationOf(this.#onHost()); }
  /** @returns {NoticeServices} */
  get networkNotices() {
    return this.#deps.networkNotices ||= networkNoticesOf(this.#onHost(), { record: this.record, membership: this.membership });
  }
  /** @returns {PeopleServices} */
  get people() { return this.#deps.people ||= peopleOf(this.#onHost(), { record: this.record, membership: this.membership }); }
  /** @returns {MoneyServices} */
  get money() { return this.#deps.money ||= moneyOf(this.#onHost()); }
  /* publish-schedule (N823), one per host: created here, by its first user, after publication (its Suggestions). */
  /** @returns {ScheduleServices} */
  get publishSchedule() {
    /* unstated: publication as handed on waits on ARCH (narrowing PublicationServices to publish-schedule's PublicationDoors) */
    return this.#deps.publishSchedule ||= publishScheduleOf(this.#onHost(),
      { record: this.record, membership: this.membership, publication: unstated(this.publication) });
  }
  /** @returns {CredentialServices} */
  get credentials() {
    return this.#deps.credentials ||= credentialsOf(this.#onHost(), { record: this.record, membership: this.membership });
  }

  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  #one(q, ...a) { for (const r of this.sql.exec(q, ...a)) return r; return null; }

  /* publication R40's read contract: a case document's row, unfenced (in-process; the Worker asked standing), and a
     case's owning project (`cases`, keyed on `case_id` alone; null for a case older than DEC-72, `null` row for none). */
  /** @param {string} caseId @param {unknown} edition @returns {Row | null} */
  #caseDocumentRow(caseId, edition) {
    return this.#one(`SELECT doc_sha, text, sig_armored, ratified_at FROM case_documents WHERE case_id=? AND edition=?`,
                     caseId, Number(edition));
  }
  /** @param {string} caseId @returns {Row | null} */
  #caseOwner(caseId) { return this.#one(`SELECT project_id FROM cases WHERE case_id=?`, caseId); }


  /* ===== REC-135 / INVESTIGATIVE-SESSION.md §7.1 item 4 (BOB #15, 2026-09-18) —
   * IS THIS QUESTION CONCLUDED, AND FOR WHOSE RELATIONSHIP? THE ONE READER THE
   * CASE PATH ASKS.
   *
   * "Everything that asked 'is this inquiry concluded?' asks it FOR A PROJECT."
   * Before this, publishCase() asked bundles.current_state === 'concluded' —
   * the INQUIRY'S OWN SHARED STATE — which is the single stance §7 forbids: on a
   * shared question one team's conclusion admitted every team's case, and a team
   * that HAD concluded through op=conclude&project= could not publish at all,
   * because the project arm deliberately never moves the inquiry's state
   * (conclude(), THE PROJECT'S CONCLUSION IS WRITTEN ON THE PROJECT AND NOWHERE
   * ELSE). Both halves of that are corrected here.
   *
   * IT CALLS THE EXISTING READERS AND COPIES NEITHER. basis-versions' `conclusionOf` is the
   * project half (REC-124/REC-136: the stance, and only while it is a conclusion
   * — a withdrawal is never a standing answer) and `noProjectConclusionOf` is the
   * inquiry's-own-bytes half (REC-124 item 5, REC-136 item 6). BOB #16's
   * one-reader rule at REC-144: two reads of one quantity must be the same
   * function, or the record can disagree with itself about what a project
   * concluded.
   *
   * THE DISJUNCTION IS A PROVISIONAL AND IT IS ARGUED RATHER THAN ASSUMED, and
   * the alternative is named so reversing it is one edit. §7.1 item 8 says a
   * no-project conclusion is visible as information and is never read as P's,
   * and read strictly that refuses publication to every project whose finding was
   * concluded before the project arm existed — which is EVERY published case in
   * this record and every publishing caller the old test battery had, since op=conclude had
   * no project arm before 2026-09-18. Item 5 rules the opposite way about the
   * same bytes: they are read as the conclusion of the relationship that
   * concluded them, or of the no-project relationship where none can be
   * established — STATED AS SUCH. So the no-project conclusion still admits a
   * case, and what makes that honest rather than lax is the second half of this
   * item: WHICH relationship the case rests on is written into the case document
   * and into this act's answer, PER MEMBER, instead of being left to a reader to
   * assume it was the publisher's. Tightening later is one arm of this function
   * and a refusal message; it is not a migration.
   * (Item 6's aside — a case needs a project (DEC-72), so a no-project conclusion
   * is never published — is FALSE of the code as built, and is reported to BOB
   * rather than quietly made true in either direction.)
   *
   * not_concluded IS NOT ONE FACT AND IS NEVER RETURNED AS ONE (CLAUDE.md §2:
   * sparse is normal, and saying WHICH is a first-class obligation). The project
   * may have concluded and WITHDRAWN (REC-136's history), may have written an act
   * this plane does not recognise (undetermined, never guessed), may have done
   * nothing — and another project may have concluded the same shared question,
   * which is information and is never this project's stance (item 8). Each is
   * named, and the other-projects read publishes its own bound, because an
   * ABSENCE over a truncated set is not a finding.
   *
   * THE STATE FLOOR SURVIVES, and dropping it would have been this item opening a
   * hole while closing one. current_state no longer decides whether the
   * relationship concluded, but it still decides whether the QUESTION can bear a
   * case at all: conclude() refuses a deferred, dismissed or divided question,
   * yet a project's conclusions[] row written while the question was open
   * SURVIVES the group later setting it down or dividing it (DEC-28: divided is
   * terminal and its legs were re-homed onto children). A case asserted over one
   * of those would rest on a question the group has carried forward or put away,
   * which the old expression refused as a side effect and this refuses on
   * purpose. */
  /** @type {(string | null | undefined)[]} the states a question bears a case in; any other state, or none, bears none */
  static CASE_BEARING_STATES = ["open", "surfaced", "concluded"];

  /** @param {unknown} projectId @param {unknown} inquiryId @param {unknown} viewer
   *  @param {string | null | undefined} currentState the question's own state, as the record holds it
   *  @returns {CaseConclusion} */
  caseConclusionFor(projectId, inquiryId, viewer, currentState) {
    const pid = String(projectId ?? "").trim();
    const inq = String(inquiryId ?? "").trim();
    const bearing = Ratification.CASE_BEARING_STATES.includes(currentState);

    const own = pid && bearing ? this.basisVersions.conclusionOf(pid, inq, viewer) : null;
    if (own)
      return { state: "concluded", relationship: "project", project: pid, inquiry: inq,
               version: own.version ?? null,
               claim: { state: own.claim ? "adopted" : "undetermined", text: own.claim ?? null,
                        version: own.version ?? null, detail: null },
               falsifier: own.falsifier ?? "", falsifier_override: own.falsifier_override ?? null,
               by: own.by ?? null, at: own.at ?? null,
               detail: localize("ratification.index.pid_concluded_this_question_on", "{pid} concluded this question on reading '{v1}' and still stands on it, so this case records that project's own adopted claim (7.1 items 1-2).", { pid: String(pid), v1: String(own.version ?? "(unnamed)") }) };

    const np = bearing ? this.basisVersions.noProjectConclusionOf(inq) : null;
    if (np)
      return { state: "concluded", relationship: "no_project", project: null, inquiry: inq,
               version: np.claim && np.claim.version ? np.claim.version : null,
               claim: { state: np.claim ? np.claim.state : "undetermined",
                        text: np.claim && np.claim.state === "adopted" ? np.claim.text : null,
                        version: np.claim && np.claim.version ? np.claim.version : null,
                        detail: np.claim && np.claim.state !== "adopted" ? np.claim.detail ?? null : null },
               falsifier: np.falsifier ?? "", falsifier_override: null, by: null, at: null,
               detail: np.relationship_detail };

    /* WHY IT IS NOT CONCLUDED FOR THIS RELATIONSHIP — the states the project
       could be in, and what any OTHER project has done, kept apart. */
    const rec = pid ? this.basisVersions.conclusionRecordOf(pid, inq, viewer) : { history: [], stance: null };
    const st = rec.stance;
    const why = !bearing ? "question_not_case_bearing"
              : !pid ? "no_project_named"
              : !st ? "project_has_never_concluded"
              : st.act === "withdrawn" ? "project_withdrew_its_conclusion"
              : st.act === "concluded" ? "project_has_never_concluded"
              : "project_stance_undetermined";
    /** @type {ConcludedElsewhere[]} */
    const others = [];
    /** @type {number | null} */
    let othersBound = null;
    /** @type {boolean | null} */
    let othersTruncated = null;
    if (bearing) {
      const drawing = this.basisVersions.projectsDrawingOn(inq, viewer);
      othersBound = drawing.bound ?? null;
      othersTruncated = drawing.truncated === true;
      for (const p of drawing) {
        if (p.id === pid) continue;
        const c = this.basisVersions.conclusionOf(p.id, inq, viewer);
        if (c) others.push({ project: p.id, version: c.version ?? null, at: c.at ?? null });
      }
    }
    return { state: "not_concluded", relationship: pid ? "project" : "no_project", project: pid || null,
             inquiry: inq, why, claim: { state: "undetermined", text: null, version: null, detail: null },
             stance: st ? { act: st.act, version: st.version ?? null, at: st.at ?? null } : null,
             history_length: rec.history.length,
             inquiry_state: currentState ?? null,
             concluded_elsewhere: others,
             concluded_elsewhere_bounds: { projects_bound: othersBound, projects_truncated: othersTruncated,
                                           detail: localize("ratification.index.a_bounded_number_of_projects", "a bounded number of projects drawing on this question are read, and only those this viewer may see. A conclusion reported here is still true; an ABSENCE over a truncated or gated set is not.") } };
  }

  /* ===== REC-157 / INVESTIGATIVE-SESSION.md §7.1 item 9 (BOB #19, 2026-09-21) —
   * WHICH CASE EDITIONS PINNING THESE BYTES ALREADY RECORD THE CONCLUSION THIS ACT
   * WOULD RECORD? THE ONE COMPARISON `case-authoring`'s `publishCase` (ALREADY_A_CASE_MEMBER) AND THE
   * `publish` AFFORDANCE (affordances' `#editionWarrantedForJoinedProjectOf`) BOTH ASK.
   *
   * WHY IT EXISTS. `ALREADY_A_CASE_MEMBER` used to compare the finding's BYTES alone
   * (the `caseRelation` pin, now case-tensions'), which answered "would a new edition say anything
   * different" correctly only while a case recorded nothing but those bytes. Since
   * REC-135 (IC-166) an edition also records the conclusion it rests on — WHOSE, on
   * which reading, with the claim verbatim — and a project's conclusion lives on the
   * PROJECT, so it moves while the finding's bytes do not. Item 9: *"a new edition is
   * warranted when the publishing project's latest conclusion is not the one the
   * pinned edition recorded, whether or not `bundle_sha` moved. The refusal compares
   * the RELATIONSHIP, exactly as `NOT_CONCLUDED` does."*
   *
   * WHAT IS ASKED. `rel` is case-tensions' `caseRelation(bundleId)` as the caller holds it; `conc`
   * is `caseConclusionFor`'s CONCLUDED answer — in `publishCase` the very object the
   * case document will record, carried on `prepared` and never re-read. The editions
   * are every RATIFIED edition whose roster pins this finding at its CURRENT sha
   * (`rel.pinned`, across every case: DEC-72 clause 6 lets a finding serve many) and
   * the unratified preparation that pins it (`rel.prepared`). An edition pinning an
   * OLDER version is not asked: the finding moved since, and the pin already says so.
   *
   * WHAT "ALREADY RECORDS IT" MEANS, per the relationship this act would record:
   *   - THE PROJECT'S OWN conclusion: the edition's row names the relationship
   *     `project` and the same ENTRY of that project's history — the project, the
   *     reading, the claim state, the claim verbatim, the falsifier or its stated
   *     override, who concluded and when. A conclusion is a dated, authored ACT (§7.1
   *     item 1), so one re-taken after a withdrawal is a different conclusion even
   *     where it adopts the same claim, and the history already says so (DEC-19).
   *     Both rows come from `caseConclusionRowLines` and back through the one
   *     parser, so they are compared in ONE spelling.
   *   - THE NO-PROJECT relationship (a question concluded in its own bytes, §7.1 item
   *     5): the edition's row says `no_project`, OR it recorded no conclusion at all
   *     (every edition before REC-135, and every one before the case document
   *     existed). Here the comparison IS THE PIN, not the fields: that conclusion is
   *     written in the finding's own bytes and this edition pins exactly those bytes,
   *     so it is the same conclusion by hash. An edition that recorded nothing rested
   *     on the question's own `concluded` state — the gate before REC-135 read nothing
   *     else — which is this relationship in these bytes. Comparing FIELDS here would
   *     let a later rewording of the READER (basis-versions' `noProjectConclusionOf`) warrant an
   *     edition of bytes nobody moved, which is the liar's direction.
   *   - ANYTHING ELSE an edition recorded — another relationship, another project's
   *     row, a value this plane does not write — is not this conclusion.
   *
   * WHAT IT CANNOT SEE, stated so the next reader does not have to test it:
   *   - two conclusion acts identical in content, author AND second (the record's
   *     timestamps are second-grained) are indistinguishable in the record and read as
   *     one; a new edition would then record byte-identical rows, so the refusal's own
   *     sentence stays true of what the case would say;
   *   - a reading NAME the frontmatter grammar coerces (`null`, a bare number) is
   *     compared AS COERCED on both sides, one writer and one parser, so equal inputs
   *     stay equal — the coercion is REC-135's unquoted `version:` field, unchanged;
   *   - a case document with no readable text counts as recording NOTHING, which then
   *     compares by the pin as above. */
  /** @type {string[]} */
  static #CONCLUSION_ENTRY_FIELDS = ["project", "version", "claim_state", "claim", "falsifier",
    "falsifier_override_by", "falsifier_override_at", "concluded_by", "concluded_at"];

  /** @param {string} bundleId @param {CaseRelationRead} rel case-tensions' `caseRelation(bundleId)`
   *  @param {ConclusionRowSource | null} conc `caseConclusionFor`'s concluded answer
   *  @returns {{same: PinningRecord[], pinned: PinningRecord[]}} */
  editionsRecordingConclusion(bundleId, rel, conc) {
    /** @type {PinningEdition[]} */
    const editions = [
      ...(rel && isList(rel.pinned) ? rel.pinned : [])
        .map((p) => ({ case_id: p.case_id, edition: Number(p.edition), state: "ratified" })),
      ...(rel && rel.prepared
        ? [{ case_id: rel.prepared.case_id, edition: Number(rel.prepared.edition), state: "prepared" }] : []),
    ];
    const want = Ratification.#conclusionRowParsed(bundleId, conc);
    /** @type {PinningRecord[]} */
    const pinned = [];
    for (const e of editions) {
      const d = this.#caseDocumentRow(e.case_id, e.edition);
      const had = Ratification.#recordedRowIn(d ? d.text : null, bundleId);
      pinned.push({ ...e, recorded: Ratification.#recordedConclusionSummary(had),
                    same: Ratification.#sameRecordedConclusion(had, want) });
    }
    return { same: pinned.filter((e) => e.same), pinned };
  }

  /* The `case_conclusions` row one document's text records for a member, or null (no readable text, or no row). */
  /** @param {unknown} text @param {string} bundleId @returns {FrontMap | null} */
  static #recordedRowIn(text, bundleId) {
    const rows = typeof text === "string" ? (parseFrontmatter(text).data || {}).case_conclusions : null;
    return isList(rows)
      ? rows.find(/** @param {FrontValue} r @returns {r is FrontMap} */ (r) => isFields(r)
                  && String(r.target ?? "") === String(bundleId)) || null
      : null;
  }

  /* REC-167 / C-65.1's question, asked of one document's TEXT: for each roster member, is the question concluded for
     the document's project (`caseConclusionFor`, read for the signer), and is that conclusion the one the text
     records (item 9's comparison, `#sameRecordedConclusion`, the one `editionsRecordingConclusion` makes)? It
     answers the members that fail, each with what the text recorded and what the project stands on now. The commit
     asks it of the stored document it is about to sign, and R18's pre-flight of the unsigned text it is given, so the
     two answer alike. */
  /** @param {unknown} text @param {string | null} project @param {readonly string[]} roster
   *  @param {string | null | undefined} signerMember @returns {MovedConclusion[]} */
  #conclusionsMoved(text, project, roster, signerMember) {
    const concViewer = signerMember ? `member:${signerMember}` : null;
    /** @type {MovedConclusion[]} */
    const moved = [];
    for (const m of roster) {
      const bm = this.record.head(m);
      const conc = this.caseConclusionFor(project, m, concViewer, bm ? bm.currentState : null);
      const had = Ratification.#recordedRowIn(text, m);
      if (conc.state === "concluded"
          && Ratification.#sameRecordedConclusion(had, Ratification.#conclusionRowParsed(m, conc))) continue;
      moved.push({ target: m, recorded: Ratification.#recordedConclusionSummary(had),
                   now: conc.state === "concluded"
                     ? { state: "concluded", relationship: conc.relationship, project: conc.project,
                         version: conc.version ?? null, claim: conc.claim ? conc.claim.text ?? null : null,
                         concluded_by: conc.by ?? null, concluded_at: conc.at ?? null }
                     : { state: "not_concluded", relationship: conc.relationship, project: conc.project,
                         why: conc.why, stance: conc.stance ?? null } });
    }
    return moved;
  }

  /* What a NEW edition would record for this member, rendered by the one writer and
     read back by the one parser — the same path an edition's own row took. */
  /** @param {string} bundleId @param {ConclusionRowSource | null} c @returns {FrontMap | null} */
  static #conclusionRowParsed(bundleId, c) {
    const text = ["---", "case_conclusions:", ...caseConclusionRowLines(bundleId, c), "---", ""].join("\n");
    const rows = (parseFrontmatter(text).data || {}).case_conclusions;
    return isList(rows) && isFields(rows[0]) ? rows[0] : null;
  }

  /** @param {FrontMap | null} had @param {FrontMap | null} want @returns {boolean} */
  static #sameRecordedConclusion(had, want) {
    if (!want) return false;
    /** @param {FrontMap | null} r @returns {string | null} */
    const relOf = (r) => (r && typeof r.relationship === "string" ? r.relationship : null);
    const hadRel = relOf(had);
    /* THE PIN IS THE COMPARISON for the no-project relationship — the header says why. */
    if (want.relationship === "no_project") return hadRel === "no_project" || hadRel === null;
    if (want.relationship !== "project" || hadRel !== "project") return false;
    /** @param {FrontValue | undefined} x @returns {string | null} */
    const v = (x) => (x === undefined || x === null ? null : String(x));
    return Ratification.#CONCLUSION_ENTRY_FIELDS.every((k) => v(had?.[k]) === v(want[k]));
  }

  /* What an edition RECORDED, for the act's answer — null where it recorded nothing. */
  /** @param {FrontMap | null} had @returns {RecordedSummary | null} */
  static #recordedConclusionSummary(had) {
    if (!had || typeof had.relationship !== "string") return null;
    /** @param {FrontValue | undefined} x @returns {string | null} */
    const v = (x) => (x === undefined || x === null || x === "" ? null : String(x));
    return { relationship: had.relationship, project: v(had.project), version: v(had.version),
             claim_state: v(had.claim_state), claim: v(had.claim),
             concluded_by: v(had.concluded_by), concluded_at: v(had.concluded_at) };
  }
  /* ---- R7: the facts `op=ratify`'s gate reads that are not in the image ----

     The gate and the signature check run at the control plane (`./ops.mjs`); this hands out the facts and commits.
     The manifest and history lists are still answered because older readers consumed them; plane-gate/1.0 reads all
     of that out of the image instead, since the catalogue wants the bundle as a filesystem.

     REC-140 (D-429): SIGHT FIRST, AND ONE ANSWER FOR ABSENT AND HIDDEN. A bundle the viewer cannot see answers with
     the SAME object a never-minted id does, through ONE condition. Before, the facts were read with no viewer and the
     hidden bundle leaked twice: RATIFY_STALE echoed its real sha, and the ratifier-scoped image came back empty and
     was reported as "bundle.md is missing". A viewer that was NOT SENT (null) is not asked: every other reader of
     these facts is a tool, not a caller. */
  /** @param {string | null | undefined} bundleId @param {unknown} [viewer] the control plane's stamp; null is not asked
   *  @returns {GateFactsAnswer} */
  gateFacts(bundleId, viewer = null) {
    const head = bundleId ? this.record.head(bundleId) : null;
    /* `bundleId` is set wherever `head` is, so the row's id is the one asked */
    const row = head && bundleId ? { bundle_id: bundleId, object_type: head.type, current_state: head.currentState,
                         bundle_sha: head.bundleSha } : null;
    /* REC-149: EXISTENCE answers C-70.1 (ratify is an act on the bundle); NONE is the line below, unchanged. */
    { const existence = row ? this.membership.existenceAct(bundleId, viewer) : null; if (existence) return existence; }
    if (!row || (viewer !== null && viewer !== undefined && !this.membership.inSight(bundleId, viewer)))
      return { ok: false, reason: "ABSENT", bundleId };
    const targets = this.#rows(`SELECT target_id FROM inquiry_basis WHERE bundle_id=?`, bundleId).map((r) => r.target_id);
    const testimony = this.basisVersions.testimonyReach([bundleId]);
    return {
      ok: true, row,
      /* REC-182: on a `created` tie the prior promotion is the one WRITTEN first (`rowid`, D-171). */
      manifest: this.#rows(`SELECT snap_key, kind, base, created FROM manifest WHERE bundle_id=? ORDER BY created, rowid`, bundleId),
      history: this.#rows(`SELECT snap_key, sha256 FROM history WHERE bundle_id=? AND path='bundle.md'`, bundleId),
      registers: this.provenance.registeredFor(bundleId)
        .map((r) => ({ capture_sha: r.capture_sha, path: r.path, bytes: r.bytes })),
      /* MK-1 (A): whether this bundle IS, or RESTS ON, a member's authored observation — the publication fence's
         one fact (C-53.10/.11). */
      testimony,
      /* MK-7: which of the observations this bundle is or rests on still name their author in their own files
         (§4.1 keeps those fenced), and — for an observation — whether a RATIFIED case document states a chosen level
         for it, which its words may not cross without. */
      testimonyLegacy: this.caseTensions.observationsNamingAuthor([...testimony.self, ...testimony.via.map((v) => v.observation)]),
      attributionStated: this.caseTensions.attributionStatedFor(bundleId),
      dangling: this.#rows(
        `SELECT r.target_id FROM refs r LEFT JOIN bundles b ON b.bundle_id=r.target_id
         WHERE r.bundle_id=? AND b.bundle_id IS NULL`, bundleId).map((r) => r.target_id),
      signers: this.credentials.attestingKeys(),   /* credentials R11: the ONE predicate (D-158; K757) */
      /* REC-14: the two facts the catalogue cannot get from the bundle — what THIS case asserted at its previous
         edition (C-21.1) and what the cases beneath it FROZE (C-21.2), read with the rows so the gate and the write
         path see the same published record. */
      publishedRegistry: this.publication.publishedRegistryFor(bundleId, targets),
      /* REC-44, D-309: C-21.1's fact is a CASE fact, for EVERY case this document is pinned or prepared into, read
         from the document's own claim and never from a request. */
      publishedCaseRegistry: this.publication.publishedCaseRegistryFor(this.publication.caseClaimsOf(bundleId)),
      /* REC-18: what each basis target EARNS, so an earned grade is confirmed at the ratification gate and not only at
         the write. The subject comes from the PROJECTION here (the document is already promoted). */
      /* unstated: waits on inquiry taking the refs rows' target ids as record-core hands them (SqlValue) */
      earnedRegistry: this.inquiry.earned(this.inquiry.subjectEntityOf(bundleId), unstated(targets)),
    };
  }

  /* ---- R4: `op=ratify`'s gate, on the promotion instance (N417, K691) ----

     `op=ratify`'s gate runs here, in the Durable Object, for `caseGate`'s reason (K233): `promotion.runGate` runs the
     type grammars later modules registered with record-core (C-2.7 among them), and those registrations live on this
     host; the Worker has none. The Worker hands what it already read under the ratifier's sight (the image, the known
     ids, the gate facts' registries and register rows); the register rows' bytes are probed here, in-process: the
     evidence store (record-core R38), then provenance's `registerHolds` (R5) and, for parts the bundle's record names,
     `partsHeld` (D-533, D-556). No evidence store bound is every row absent, as the Worker's unbound bucket was. The
     answer is the gate's verdict and `parted`, the whole-hash rows the gate admitted as held in parts with the parts
     the record names, which the Worker publishes part by part. */
  /** @param {RatifyGateArgs} [args] @returns {Promise<RatifyGateAnswer>} */
  async ratifyGate({ bundleId, image, knownIds, registers, publishedRegistry, publishedCaseRegistry,
                     earnedRegistry } = {}) {
    const evidence = this.record.evidenceStore();
    /** @type {PartedRow[]} */
    const parted = [];
    /* unstated: the bundle id waits on promotion's runGate taking an absent one; hasCapture's answer waits on promotion's
       CaptureProbe stating the unreadable parts (`{why}`) it is handed, and `h.size` on record-core stating the head's answer */
    const gate = await this.promotion.runGate({
      bundleId: unstated(bundleId), image: image || {}, knownIds: new Set(isList(knownIds) ? knownIds : []),
      registers: isList(registers) ? registers : [],
      publishedRegistry: publishedRegistry ?? null, publishedCaseRegistry: publishedCaseRegistry ?? null,
      earnedRegistry: earnedRegistry ?? null,
      hasCapture: unstated(async (/** @type {string} */ sha) => {
        if (!evidence) return { present: false, bytes: 0 };
        const h = await evidence.head(sha);
        if (h) return { present: true, bytes: unstated(h).size };
        /* D-530: a miss on the whole-hash key is not absence; D-556: the parts this bundle's record names are each
           headed and their digests verified, and the gate admits the row only when all are present and verify. */
        const held = this.provenance.registerHolds({ sha, bundle: bundleId });
        const named = held ? held.parts : null;
        if (named?.state === "unreadable") return { present: false, bytes: 0, parts: { why: named.why } };
        if (named?.state === "named") {
          const v = await partsHeld(evidence, (s) => s, named.parts);
          if (!v.missing.length && !v.disagree.length && !v.unverified.length) parted.push([sha, named.parts]);
          return { present: false, bytes: 0, parts: { named: named.parts, ...v } };
        }
        return { present: false, bytes: 0, ...(held && held.acquired === true ? { heldInParts: true } : {}) };
      }),
    });
    /* B5 (T51; K4219; provenance R66): the C-18 register arms run here, where this host's provenance is, with its resolver,
       so a member's recorded decision on a capture's authority is read before the document's own. The Worker holds no
       provenance and runs no register arm of its own. */
    return { ...withRegisterChecks(image || {}, gate, this.provenance.containerResolver()), parted };
  }

  /* ---- R2: the case document's catalogue, on the promotion instance (K233) ----

     `op=caseratify`'s gate runs here, in the Durable Object, because the catalogue this module registered (R8) lives
     on the promotion instance of this host; the Worker has none. THE CATALOGUE, over the bytes the signature covers
     and over nothing else: the document is re-read at the `docSha` the Worker verified the signature over, and a
     document that moved since answers CASE_RATIFY_STALE. `priorCase` is C-21.1's fact at case altitude and comes from
     the one facts read that has the rows — passing null would not soften C-21.1, it would blind it. */
  /** @param {CaseGateQuery} [query] @returns {CaseGateAnswer} */
  caseGate({ caseId, edition, docSha, viewer = null, secretSha = null } = {}) {
    const facts = this.publication.caseDocumentFacts(caseId, edition, viewer, secretSha);
    if (!facts || !facts.ok) return facts || { ok: false, reason: "NO_CASE_DOCUMENT" };
    if (facts.doc.doc_sha !== docSha)
      return { ok: false, reason: "CASE_RATIFY_STALE", expected: facts.doc.doc_sha, got: docSha ?? null,
               detail: localize("ratification.index.the_case_document_has_changed_since", "the case document has changed since it was reviewed; read it again and re-sign") };
    /* D-442 / BIO_Publication_v0_1.md §3 rule 12 (d): the body (C-3.1's section) and each member's basis at the
       pinned bytes (C-2.8's testimony and per-ground arms), both from the one facts read. */
    return this.#caseGateOver(facts.doc.case_id, Number(facts.doc.edition), parseFrontmatter(facts.doc.text),
                              facts.memberBasis || null, facts.priorCase);
  }

  /* The one call to promotion's case gate (R8's registered catalogue), for the act's gate and R18's pre-flight alike:
     `priorCase` is publication's `published_cases` row for the previous ratified edition, or null. */
  /** @param {string | null} caseId @param {number | null} edition @param {ParsedFrontmatter} parsed
   *  @param {MemberBasis | null | undefined} memberBasis @param {PriorCase | Row | null | undefined} priorCase
   *  @returns {GateVerdict} */
  #caseGateOver(caseId, edition, parsed, memberBasis, priorCase) {
    /* unstated: waits on promotion's runCaseGate taking a null case id and edition */
    return this.promotion.runCaseGate({
      caseId: unstated(caseId), edition: unstated(edition),
      body: typeof parsed.body === "string" ? parsed.body : null,
      memberBasis,
      fm: parsed.data || {},
      priorCase: priorCase
        ? { edition: priorCase.edition,
            statement: priorCase.completeness ? (JSON.parse(priorCase.completeness).statement ?? null) : null,
            bias_acknowledgement: priorCase.bias_acknowledgement ?? null }
        : null });
  }

  /* ---- R18 (N364; DEC-80 items 3 and 4): THE CASE CEREMONY'S PRE-FLIGHT ----

     What `op=caseratify` (R2) and its commit (R3) would refuse, asked over an unsigned case document's bytes before
     anybody signs, so the ceremony can say so before its first screen (case-authoring R34). Every refusal that holds
     is listed, each asked on its own and never stopping at the first, in R18's order:
       C-32.13 and C-32.15, the credential fences, read from the control plane's `viewer` stamp: every machine
         identity (REC-46's predicate) holds both (the act answers the first; lifted, the second would answer) but an
         operator's bearer stamp `class:<cls>`, which holds C-32.15 alone; a member's or the founder's session holds
         neither; an absent viewer, an internal caller, is not asked. A viewer `{stamp, aiCred}` carrying a minted agent
         credential holds both, whatever its stamp (N407: a member-scoped agent's stamp is its minter's);
       C-53.12, C-92.10, C-92.11 over publication's attribution facts for these bytes;
       NO_ATTESTING_KEY, the pre-flight's own: `signer` (a member id, or `member:<id>`) holds no key
         `credentials.attestingKeys` answers (its R11; R19 here: whatever the key's origin);
       CASE_SIGNER_NOT_AN_OWNER through `membership.caseAuthority`, the deliverer not asked (it is fixed only when the
         act is delivered);
       C-65.1, the commit's own comparison (`#conclusionsMoved`) over these bytes, read for the signer;
       the case gate's findings, as the act's GATE_REFUSED: the catalogue over these bytes, with the previous ratified
         edition (publication R40's `published_cases`) and each member's basis at its pin (record-core R60).
     Each is built by the function the act answers through (`./refusals.mjs`, membership's `caseAuthority`), so it is
     the act's own; the act's envelope (`store`, `tokenClass` after the payload's refusals, the HTTP status) is the
     Worker's and is not here. It writes nothing and never throws: a part it cannot read makes the whole answer
     PREFLIGHT_UNDETERMINED, never a partial list read as a clear one. */
  /** @param {{text?: unknown, signer?: unknown, viewer?: PreflightViewer}} [args] @returns {PreflightAnswer} */
  caseRatifyPreflight({ text = null, signer = null, viewer = null } = {}) {
    try {
      const src = typeof text === "string" ? text : "";
      const parsed = parseFrontmatter(src);
      const fm = parsed.data || {};
      const caseId = fm.case_id === undefined || fm.case_id === null ? null : String(fm.case_id).trim();
      const edition = isWhole(fm.case_edition) ? fm.case_edition : null;
      const project = typeof fm.case_project === "string" && fm.case_project !== "null" ? fm.case_project.trim() : null;
      const roster = (isList(fm.case_findings) ? fm.case_findings : [])
        .map((x) => String(x ?? "").trim()).filter(Boolean);
      /** @type {PreflightRefusal[]} */
      const refusals = [];

      /* N385 (K601): the predicate decides C-32.13, never a word in the name. Every identity `isMachineIdentity`
         answers is refused C-32.13 but one: an operator's bearer, whose stamp is `class:<cls>` alone, which the act
         answers C-32.15 only (it has no agent credential). A `class:` stamp is an agent credential's only in the
         shapes the plane mints for one: the act's `class:<cls>/<tokenId>`, and membership's organisation principal
         `class:ai` (`aiCredentialMint`), matched as the whole stamp. */
      /* N407 (K649 (4)): the viewer carries the agent credential. A viewer is the control plane's stamp, or
         `{stamp, aiCred}` when the caller is a minted agent credential (admission stamps it, layer 11). A member-scoped
         agent's stamp is its minter's (`member:<minter>`, membership R28), so the stamp alone cannot tell it from its
         member; `aiCred` does, as it does for the act (`./ops.mjs`), which answers such a caller C-32.13 and, lifted,
         C-32.15 (class `ai`, never through a session). */
      const carried = viewer && typeof viewer === "object" ? viewer : null;
      const aiCred = carried && carried.aiCred && typeof carried.aiCred === "object" ? carried.aiCred : null;
      const v = carried ? String(carried.stamp ?? "").trim()
        : viewer === null || viewer === undefined ? "" : String(viewer).trim();
      if (aiCred) refusals.push(machineCaseRefusal("ai"), operatorCaseRefusal("ai"));
      else if (v && isMachineIdentity(v)) {
        const stamped = v.toLowerCase().startsWith(MACHINE_CLASS_PREFIX);
        const rest = stamped ? v.slice(MACHINE_CLASS_PREFIX.length) : v;
        const cls = stamped ? rest.split("/")[0] : v;
        const bearer = stamped && !rest.includes("/") && v.toLowerCase() !== AGENT_ORGANISATION_STAMP;
        if (!bearer) refusals.push(machineCaseRefusal(cls));
        refusals.push(operatorCaseRefusal(cls));
      }

      /* unstated: waits on case-tensions' attributionFacts taking a null case id */
      const attr = this.caseTensions.attributionFacts(unstated({ text: src, case_id: caseId, edition }));
      for (const r of [testimonyCaseRefusal(caseId, edition, attr.legacy),
                       attributionUnchosenRefusal(caseId, edition, attr),
                       attributionStaleRefusal(caseId, edition, attr),
                       anonymousTestimonyRefusal(caseId, edition, this.#uncorroborated(src, attr))])
        if (r) refusals.push(r);

      /* R49 (D60; K2528, K2533): APPROVAL_MISSING, where the act asks it after CASE_RATIFY_STALE, over these bytes'
         approval digest; approvals that cannot be read make the answer undetermined, never a clear one. */
      const approval = this.#approvalCheck(caseId, edition, src);
      if (approval.read && approval.read.unreadable) throw new Error(approval.read.unreadable);
      if (approval.refusal) refusals.push(approval.refusal);

      const signerMember = signer === null || signer === undefined || isMachineIdentity(signer) ? null
        : String(signer).trim().replace(/^member:/, "") || null;
      if (!signerMember || !this.credentials.attestingKeys().some((k) => k.member_id === signerMember))
        refusals.push(noAttestingKeyRefusal(signerMember));

      const denied = this.membership.caseAuthority({ project, deliveredBy: null, signer: signerMember,
        act: "caseratify", subject: `case ${caseId} edition ${edition}`, extra: { caseId, edition } });
      if (denied) refusals.push(denied);

      const moved = conclusionMovedRefusal(caseId, edition, project,
                                           this.#conclusionsMoved(src, project, roster, signerMember));
      if (moved) refusals.push(moved);

      const priorCase = caseId && edition !== null
        ? this.#one(`SELECT edition, completeness, bias_acknowledgement FROM published_cases
                      WHERE case_id=? AND edition<? AND ratified_at IS NOT NULL ORDER BY edition DESC LIMIT 1`,
                    caseId, edition)
        : null;
      const gate = this.#caseGateOver(caseId, edition, parsed, this.#memberBasisAtPins(fm), priorCase);
      if (!gate || !gate.ok)
        refusals.push({ ok: false, reason: "GATE_REFUSED", gateVersion: gate ? gate.gateVersion : null,
                        findings: gate && isList(gate.findings) ? gate.findings : [] });

      return { ok: true, ready: refusals.length === 0, refusals, publish_at: this.#publishAtOffer() };
    } catch {
      return { ok: false, reason: "PREFLIGHT_UNDETERMINED",
               detail: localize("ratification.index.part_of_what_signing_would", "part of what signing would be refused for could not be read, so whether this document can be signed is undetermined; nothing is claimed either way, and nothing was written. Ask again.") };
    }
  }

  /* R44 (DEC-147; T50, N1203): whether the ceremony's last step offers "Publish at…", and in which zone: the group's
     governing zone as `publish-schedule` R1 reads it, which is `retrieval` R69's (`local-facts`' governing value of
     `time_zone` first, else the active profiles' through `jurisdictions.combine`). Should retrieval be unreadable, the
     profiles alone answer, as before. No zone held offers only "Publish now"; the time is never read as UTC.
     R58 (T51 fix round 7, G62; K4736): the answer also says where an offered zone came from (`source`: retrieval's
     `local-facts` or `profiles`, `profiles` also when retrieval was unreadable) and, when none is offered, why (`source`
     `none`, `why` retrieval's own, or `UNREADABLE`); one structured log line says the same, never the zone's text. A
     zone retrieval answers none for is final: two profiles that govern different zones govern none, and `publish-schedule`
     R1 would refuse a time offered in one of them. */
  /** @returns {PublishAtOffer} */
  #publishAtOffer() {
    /** @type {ZoneRead | string | null} */
    let got = null;
    let unreadable = false;
    try {
      got = this.retrieval.zone({ why: true });
    } catch {
      unreadable = true;
    }
    /* retrieval's answer, a bare zone read as one with no source; null when it was unreadable */
    const read = unreadable ? null : got && typeof got === "object" ? got : { zone: got, source: null, why: null };
    /** @type {string | null} */
    let zone = read ? read.zone : null;
    /** @type {string | null} */
    let source = read ? read.source : null;
    /** @type {string | null} */
    let why = read ? read.why : "UNREADABLE";
    if (unreadable) {
      try {
        const list = this.record.getSetting("jurisdiction_profiles");
        const c = combineProfiles(isList(list) ? list : []);
        zone = c && c.ok && c.view && c.view.time_zone ? c.view.time_zone.value : null;
        if (typeof zone === "string" && zone) { source = "profiles"; why = null; }
      } catch { zone = null; }
    }
    zone = typeof zone === "string" && zone ? zone : null;
    source = zone ? (typeof source === "string" && source ? source : null) : "none";
    why = typeof why === "string" && why ? why : null;
    try { console.log(JSON.stringify({ event: "publish_at", offered: !!zone, source, why })); } catch { /* a log changes nothing */ }
    return zone ? { offered: true, zone, source }
                : { offered: false, zone: null, reason: "PUBLISH_AT_NO_ZONE", source, why };
  }

  /* R35 (DEC-102 items 1, 2; K1074): each roster member's testimony legs on an observation whose level in force for
     this edition (publication's attribution facts) is `group` or `project` that strength answers uncorroborated (its
     R30), as `{member, observation}`, and its legs on a document whose off-the-record capture's attesting member is at
     those levels (publication R60, strength R34; DEC-119 (3)), as `{member, document}`; judged at its pinned bytes: the reading the document records for it
     (`case_conclusions[].version`), its live basis only where it records none. Read as the plane: the pre-flight runs
     before a signer exists and must answer as the act does. No such level asks nothing. */
  /** @param {unknown} text @param {AttributionFacts | null | undefined} attr @returns {Uncorroborated[]} */
  #uncorroborated(text, attr) {
    const fm = parseFrontmatter(String(text ?? "")).data || {};
    const levels = Object.fromEntries((attr && isList(attr.current) ? attr.current : [])
      .filter((x) => x.level).map((x) => [x.observation || x.capture, x.level]));
    if (!Object.values(levels).some((l) => l === "group" || l === "project")) return [];
    /** @type {Uncorroborated[]} */
    const out = [];
    for (const m of (isList(fm.case_findings) ? fm.case_findings : []).map((x) => String(x ?? "").trim())) {
      const version = Ratification.#recordedRowIn(text, m)?.version;
      const a = this.strength.testimonyCorroboration({ inquiry: m, levels, viewer: PLANE_VIEWER,
        version: version === undefined || version === null || version === "null" ? null : String(version) });
      for (const l of a && a.ok && isList(a.legs) ? a.legs : [])
        if (l.state === "uncorroborated")
          /* unstated: waits on strength stating a leg's target_id (it hands unknown) */
          out.push(l.kind === "evidence" ? { member: m, document: unstated(l.target_id) } : { member: m, observation: unstated(l.target_id) });
    }
    return out;
  }

  /** R35 in R2: the act's store half, asked by the Worker after C-92.11 (`./ops.mjs`): C-58.5 over the stored case
   *  document, the pre-flight's own refusal, or null. */
  /** @param {{caseId?: string | null, edition?: unknown}} [args] @returns {StoreHalfAnswer} */
  caseTestimony({ caseId = null, edition = null } = {}) {
    const doc = this.#caseDocumentRow(String(caseId ?? ""), edition);
    if (!doc) return { ok: true, refusal: null };
    /* unstated: waits on case-tensions taking the row's text as record-core hands it, and a null case id */
    const attr = this.caseTensions.attributionFacts(unstated({ text: doc.text, case_id: caseId, edition: Number(edition) }));
    return { ok: true, refusal: anonymousTestimonyRefusal(caseId, Number(edition),
                                                          this.#uncorroborated(doc.text, attr)) };
  }

  /* ===== THE GROUP'S APPROVALS BEFORE SIGNING (T41; D60, N820; R49, R50) ================================== */

  /** R50: the reader of the group's approval rule and the approvals given (`review`, its R32), registered once at start;
   *  a second is refused. With none, no rule is in force and R49 asks nothing. */
  /** @param {{readonly rule?: unknown, readonly approvals?: unknown} | null | undefined} reader
   *  @returns {ReaderRegistration} */
  registerApprovalReader(reader) {
    if (this.#approvalReader)
      return { ok: false, reason: "APPROVAL_READER_DECLARED",
               detail: localize("ratification.index.a_reader_of_the_teams_approvals", "a reader of the team's approvals is already registered; there is one, registered once at start") };
    if (!isApprovalReader(reader))
      return { ok: false, reason: "MALFORMED", detail: "registerApprovalReader takes {rule(), approvals({case, edition, docSha})}" };
    this.#approvalReader = reader;
    return { ok: true };
  }

  /* R50's reading at an approval digest (`./refusals.mjs` `approvalsRead`). */
  /** @param {string | null} caseId @param {number | null} edition @param {string | null} approvalSha @returns {ApprovalsAnswer | null} */
  #approvals(caseId, edition, approvalSha) {
    return approvalsRead(this.#approvalReader, { caseId, edition, docSha: approvalSha });
  }

  /* R49 over one document's text: its approval digest (`case-grammar` R26's `approvalSubjectSha`, K2528), R50's reading
     there, and APPROVAL_MISSING when an approver has not approved it or a held approval is not carried in the text's own
     `approvals:` block (K2533); `refusal` null with no rule in force. */
  /** @param {string | null} caseId @param {number | null} edition @param {unknown} text @returns {ApprovalCheck} */
  #approvalCheck(caseId, edition, text) {
    const sha = approvalSubjectSha(text);
    const read = this.#approvals(caseId, edition, sha);
    const carried = (approvalsOf(parseFrontmatter(String(text ?? "")).data || {}) || {}).approvals ?? [];
    return { sha, read, refusal: approvalMissingRefusal(caseId, edition, sha, read, approvalsNotCarried(read, carried)) };
  }

  /** R50 (K2533): the approvals in force for a case edition's document at its approval digest `docSha`, for
   *  `case-authoring` R68: `{ok: true, rule, approvals, missing}` (`rule` null, nothing missing, with no rule in force), or
   *  `{ok: false}` when they cannot be read. Writes nothing; never throws. */
  /** @param {{case?: string | null, caseId?: string | null, edition?: unknown, docSha?: string | null}} [args]
   *  @returns {ApprovalsInForce} */
  approvalsInForce({ case: caseArg = null, caseId = null, edition = null, docSha = null } = {}) {
    try {
      const read = this.#approvals(caseArg ?? caseId, Number(edition), docSha ?? null);
      if (read && read.unreadable)
        return { ok: false, reason: "APPROVALS_UNREADABLE", detail: localize("ratification.index.unreadable_could_not_be_read", "{unreadable} could not be read", { unreadable: String(read.unreadable) }) };
      return read ? { ok: true, rule: { approvers: read.approvers }, approvals: read.approvals, missing: read.missing }
                  : { ok: true, rule: null, approvals: [], missing: [] };
    } catch (e) {
      return { ok: false, reason: "APPROVALS_UNREADABLE", detail: String(messageOf(e) || e).slice(0, 160) };
    }
  }

  /** R49 in R2: the act's store half, asked by the Worker after CASE_RATIFY_STALE (`./ops.mjs`), over the stored
   *  document at the `doc_sha` the Worker read: APPROVAL_MISSING (C-58.11) or null. */
  /** @param {{caseId?: string | null, edition?: unknown, docSha?: unknown}} [args] @returns {StoreHalfAnswer} */
  caseApproval({ caseId = null, edition = null, docSha = null } = {}) {
    const doc = this.#caseDocumentRow(String(caseId ?? ""), edition);
    if (!doc || doc.doc_sha !== docSha) return { ok: true, refusal: null };   /* the act's own refusals answer it */
    return { ok: true, refusal: this.#approvalCheck(caseId, Number(edition), doc.text).refusal };
  }

  /* ===== PUBLISHING AT A SET TIME (DEC-147; R40–R45, R48) ==================================================
     "Publish at…" signs now and publishes later: the signed statement is the same as "Publish now"'s, the time is not
     signed, and the edition waits in `publish-schedule` (its R1) until the one publisher this module registers (R43) checks
     it again at its time and commits it only if nothing changed (R42, R48). */

  /** R45: the reader of litigation holds in place over a project (`actions`, its R58), registered once at start; a
   *  second is refused. With none, R41's `holds` cannot be read, so `op=publishat` is refused and R42 stops. */
  /** @param {{readonly holdsOn?: unknown} | null | undefined} reader @returns {ReaderRegistration} */
  registerHoldReader(reader) {
    if (this.#holdReader)
      return { ok: false, reason: "HOLD_READER_DECLARED",
               detail: localize("ratification.index.a_reader_of_litigation_holds", "a reader of litigation holds is already registered; there is one, registered once at start") };
    if (!isHoldReader(reader))
      return { ok: false, reason: "MALFORMED", detail: "registerHoldReader takes {holdsOn({project})}" };
    this.#holdReader = reader;
    return { ok: true };
  }

  /* R41's reads, as signing and the publisher both make them. */
  /** @returns {ScheduleReads} */
  #scheduleReads() {
    const carriage = this.publication.caseCarriage;
    const reader = this.#holdReader;
    return {
      sourcesLapsed: (text, at) => carriage.sourcesLapsed(text, at),
      acceptedWorkLapsed: (fm, signer) => carriage.acceptedWorkLapsed(fm, signer),
      tiesConcerning: (a) => this.people.tiesConcerning(a),
      readFact: (a) => this.money.readFact(a),
      holdsOn: reader ? (a) => reader.holdsOn(a) : null,
      stampsOf: (a) => this.publication.stampsOf(a),
      ratifiedEditions: (caseId) => this.#rows(`SELECT edition FROM case_documents WHERE case_id=? AND ratified_at IS NOT NULL
                                                ORDER BY edition`, caseId).map((r) => Number(r.edition)),
    };
  }

  /* R41 over a plan (the stored document's bytes), at `at`, for the signing member and the verified key; with R50's
     approvals at the plan's approval digest. */
  /** @param {CasePlan} plan @param {unknown} signer @param {string | null | undefined} keyB64 @param {string} at
   *  @returns {CheckedAnswer} */
  #checkedNow(plan, signer, keyB64, at) {
    /* unstated: the document's text waits on record-core stating a TEXT column's value as a string */
    return checkedOf({ text: unstated(plan.doc.text), fm: plan.fm, caseId: plan.id, project: plan.project,
                       signer: signer === null || signer === undefined ? null : String(signer).replace(/^member:/, ""),
                       keyB64, at, reads: { ...this.#scheduleReads(),
                                            approvals: () => this.#approvals(plan.id, plan.ed,
                                                                             approvalSubjectSha(plan.doc.text)) } });
  }

  /* `publish-schedule` R1's waiting entry for a case edition, or null (read as the plane, its R4). */
  /** @param {string} id @param {number} ed @returns {WaitingEntry | null} */
  #waitingEntry(id, ed) {
    for (let after = /** @type {string | null} */ (null); ;) {
      const page = this.publishSchedule.scheduledEditions({ case: id, state: "waiting", after, limit: 500 });
      const list = page && isList(page.editions) ? page.editions : [];
      const hit = list.find((e) => Number(e.edition) === ed);
      if (hit) return hit;
      if (!page || page.cursor === null || page.cursor === undefined) return null;
      after = page.cursor;
    }
  }

  /* R3 (DEC-147): an edition that waits is answered with `publish-schedule`'s PUBLISH_AT_ALREADY_SET, naming its set
     time. */
  /** @param {string} id @param {number} ed @returns {WaitingRefusal | null} */
  #waitingRefusal(id, ed) {
    const w = this.#waitingEntry(id, ed);
    if (!w) return null;
    return { ok: false, reason: "PUBLISH_AT_ALREADY_SET", caseId: id, edition: ed, at: w.at ?? null,
             publish_at: w.publish_at ?? null, waiting: w,
             detail: localize("ratification.index.case_id_edition_ed_is", "case {id} edition {ed} is signed and waits to be published at its set time. To publish it now, an owner cancels the set time (op=publishatcancel) and signs again. Nothing was written.", { id: String(id), ed: String(ed) }) };
  }

  /* R6, R57 for a retry: a complete edition whose case file is still owed (its container never assembled, as after R42's
     commit without the Worker, or an attempt that did not end built). */
  /** @param {string} id @param {number} ed @returns {{completedCase?: CaseState | null}} */
  #completedCase(id, ed) {
    const st = this.#editionState(id, ed);
    return owesCaseFile(st) ? { completedCase: st } : {};
  }

  /* An edition's state as the commit answers it, which names the publishing group: the `group` field of the first roster
     member's bytes at its pin (publication R22). The assembly writes it into the case file's manifest, so a state read
     any other way would build a manifest of another group. Null when the edition is unknown or unreadable. */
  /** @param {string} id @param {number} ed @returns {CaseState | null} */
  #editionState(id, ed) {
    try {
      if (typeof this.publication.caseEditionState !== "function") return null;
      const doc = this.#caseDocumentRow(id, ed);
      /* unstated: the row's text waits on record-core stating a TEXT column as a string */
      const fm = doc ? parseFrontmatter(unstated(doc.text)).data || {} : {};
      const first = (isList(fm.case_findings) ? fm.case_findings : []).map((x) => String(x ?? "").trim()).find(Boolean);
      const row = (isList(fm.case_roles) ? fm.case_roles : [])
        .find(/** @param {FrontValue} r @returns {r is FrontMap} */ (r) => isFields(r) && String(r.target ?? "").trim() === first);
      const text = first ? this.record.textAtSha(first, row && typeof row.version_sha === "string" ? row.version_sha : null) : null;
      return this.publication.caseEditionState(id, ed, text ? (parseFrontmatter(text).data || {}).group ?? null : null);
    } catch { return null; }
  }

  /** R57 (G54): one tick of the case-file sweep at `now` (ms): the oldest owed editions, up to the tick's bound, each
   *  copied and assembled (`./casefile.mjs`). Answers what it did; never throws. */
  /** @param {unknown} now @returns {Promise<SweepOutcome>} */
  async caseFileSweep(now) {
    const w = this.#deps.worker;
    return sweepCaseFiles({ publication: this.publication, stateOf: (id, ed) => this.#editionState(id, ed),
      materialsOf: (id, ed) => copiedMaterials(this.publication.heldMaterialsOf?.(id, ed)), worker: w, now,
      /* unstated: waits on publication stating worker.mjs's assembleCaseContainer and recordCaseFileFailure */
      assemble: (w && w.assembleCaseContainer) || unstated(casefile.assembleCaseContainer),
      recordFailure: (w && w.recordCaseFileFailure) || unstated(casefile.recordCaseFileFailure),
      textAt: typeof this.record.textAtSha === "function" ? (b, h) => this.record.textAtSha(b, h) : undefined });
  }

  /** R57 (G54): when the sweep next has work, in ms, or null; see `./casefile.mjs`. */
  /** @param {unknown} now @returns {number | null} */
  caseFileWake(now) { return wakeOfCaseFiles({ publication: this.publication, worker: this.#deps.worker, now }); }

  /** R40: `op=publishat`'s store half. Every refusal R3 answers before its commit writes, in R3's order; then every
   *  refusal publication's commit would answer for the document now (the commit is made and rolled back, so the answer
   *  is the commit's own and nothing is written); then SCHEDULE_UNCHECKABLE (C-58.6) when R41 cannot be read; else, in
   *  this one transaction, `publish-schedule` R1 in place of the commit, its answer relayed as given. The same signature
   *  and `at` again answer its `existed`. Nothing of R3's commit, R36, R37 or R39 happens here: each happens at R42. */
  /** @param {CaseActArgs} [args] @returns {PublishAtAnswer} */
  publishAt({ caseId, edition, docSha, sigArmored, attestorKey, attestorMember, gateVersion, deliveredBy = null,
              at = null, members = null } = {}) {
    const id = String(caseId ?? "").trim();
    const ed = Number(edition);
    if (!id || !Number.isInteger(ed) || ed < 1 || !docSha || !at || typeof at !== "object")
      return { ok: false, reason: "MALFORMED" };
    if (!sigArmored || !attestorKey || !gateVersion)
      return { ok: false, reason: "CASE_UNSIGNED", caseId: id, edition: ed,
               detail: localize("ratification.index.case_id_edition_ed_is_2", "case {id} edition {ed} is published at a set time only under a member's signature, and this request carries none. Nothing was written.", { id: String(id), ed: String(ed) }) };
    const signer = attestorMember ?? null;
    const args = { case: id, edition: ed, docSha, signature: sigArmored, signer, deliveredBy: deliveredBy ?? null,
                   at: { date: at.date ?? null, time: at.time ?? null }, by: signer };
    return this.record.transact(() => {
      const plan = this.#casePlan({ id, ed, docSha, attestorMember: signer, deliveredBy, sigArmored, retry: false });
      if (!plan.plan) return plan;
      const waiting = this.#waitingEntry(id, ed);
      if (waiting) return this.publishSchedule.scheduleEdition({ ...args, checked: waiting.checked ?? null });
      const PASSED = "PUBLISH_AT_COMMIT_WOULD_PASS";
      const sitting = sittingOf(members);
      const probe = this.record.transact(() => {
        const c = this.publication.commitCaseEdition(this.#commitArgs(plan, { sigArmored, attestorKey,
          attestorMember: signer, gateVersion, deliveredBy }, stampInstant("millisecond")));
        if (!c || !c.ok) return c || { ok: false, reason: "CASE_PUBLISH_FAILED", caseId: id, edition: ed };
        /* R52: the sitting's members, each through R5's commit after the case, made and rolled back with it */
        /** @type {MembersCommit | {ok: true, reason?: never}} */
        const m = sitting.length ? this.#commitMembers(sitting) : { ok: true };
        return m.ok ? { ok: false, reason: PASSED } : m;
      });
      if (!probe || probe.reason !== PASSED) return probe;
      const checked = this.#checkedNow(plan, signer, attestorKey, stampInstant("millisecond"));
      if (!checked.ok) return scheduleUncheckableRefusal(id, ed, checked.unreadable);
      /* R52: the sitting's signatures held with the waiting edition, beside what R41 records (not one of its compared
         parts), for R42 to check again and commit after the case */
      return this.publishSchedule.scheduleEdition({ ...args, checked: sitting.length
        ? { ...checked.checked, members: sitting.map((m) => ({ id: m.bundleId, sha: m.bundleSha, signature: m.sigArmored })) }
        : checked.checked });
    });
  }

  /** R42: the scheduled publisher, registered with `publish-schedule` (its R2, R43 here). At `now`, over the document
   *  publication holds at the waiting `doc_sha`, it runs again every check signing ran but those that read the arriving
   *  credential, then reads R41 again and compares it with `checked`. Any refusal, difference or unread part stops it,
   *  one entry per cause, nothing committed; otherwise it commits as R3 commits and answers `{published: true,
   *  published_at}`, with R6's assembly, R37's sealed weeks and R39's copy after the commit. Never throws. */
  /** @param {WaitingEntry | null | undefined} entry @param {unknown} now @returns {Promise<ScheduledOutcome>} */
  async publishScheduled(entry, now) {
    try { return await this.#publishScheduled(entry || {}, now); }
    catch (e) { return { stopped: [unreadableStop(word("ratification.stopped.check_itself_failed", { e: String(String(messageOf(e) || e).slice(0, 160)) }))] }; }
  }

  /** @param {WaitingEntry} entry @param {unknown} now @returns {Promise<ScheduledOutcome>} */
  async #publishScheduled(entry, now) {
    const id = String(entry.case ?? entry.case_id ?? "").trim();
    const ed = Number(entry.edition);
    const docSha = entry.doc_sha ?? entry.docSha ?? null;
    const sig = entry.signature ?? entry.sig_armored ?? null;
    const deliveredBy = entry.delivered_by ?? entry.deliveredBy ?? null;
    const at = typeof now === "number" ? new Date(now).toISOString() : typeof now === "string" && now ? now
      : stampInstant("millisecond");
    if (!id || !Number.isInteger(ed) || !docSha || typeof sig !== "string")
      return { stopped: [unreadableStop(word("ratification.stopped.waiting_edition_case"))] };
    /** @type {MemberStop[]} */
    const stopped = [];
    /* the signature, against the signers active now */
    const signers = this.credentials.attestingKeys();
    /** @type {string | null} */
    let attestor = null;
    /** @type {string | null} */
    let keyB64 = null;
    if (!signers.length)
      stopped.push(refusedStop({ reason: "NO_SIGNERS", detail: localize("ratification.index.no_active_registered_signing_keys", "no active registered signing keys") }));
    else {
      const sv = await verifySshsig(sig, caseRatifyStatement(id, ed, docSha), NS_RATIFY, signers.map((k) => k.key_b64));
      if (!sv.ok) stopped.push(refusedStop({ reason: `SIG_${sv.reason}`, detail: "detail" in sv ? sv.detail : undefined }));
      else { keyB64 = sv.keyB64; attestor = signers.find((k) => k.key_b64 === sv.keyB64)?.member_id ?? null; }
    }
    const signer = attestor ?? (entry.signer ? String(entry.signer).replace(/^member:/, "") : null);
    /* R52: the sitting's members held with the edition, each checked again now, before anything commits */
    const heldMembers = entry.checked && isList(entry.checked.members) ? entry.checked.members : [];
    /** @type {PreparedMember[]} */
    const members = [];
    if (heldMembers.length && keyB64) {
      const d0 = this.#caseDocumentRow(id, ed);
      /* unstated: the row's text waits on record-core stating a TEXT column as a string */
      const a0 = d0 ? this.caseTensions.attributionFacts({ text: unstated(d0.text), case_id: id, edition: ed }) : null;
      const statedInSitting = statedIn(a0);
      for (const m of heldMembers) {
        const h = await this.#heldMember(m, { statedInSitting, signer, keyB64, deliveredBy });
        if (h.stop) stopped.push(h.stop); else members.push(h.prepared);
      }
    }
    /** @type {SealsHold} */
    const hold = { seals: null };
    const out = this.record.transact(/** @returns {ScheduledCommit} */ () => {
      const plan = this.#casePlan({ id, ed, docSha, attestorMember: signer, deliveredBy, sigArmored: sig, retry: false });
      const late = plan.plan ? null : /** @type {(string | undefined)[]} */ (["CASE_CONCLUSION_MOVED", "CASE_PRODUCTION_DIVERGED"]).includes(plan.reason);
      if (!plan.plan && !late) stopped.push(refusedStop(plan));
      const doc = plan.plan ? plan.doc : this.#caseDocumentRow(id, ed);
      /* R49: after CASE_RATIFY_STALE, the group's approvals over the waiting document's bytes */
      if (doc && doc.doc_sha === docSha) {
        const a = this.#approvalCheck(id, ed, doc.text);
        if (a.read && a.read.unreadable) stopped.push(unreadableStop(a.read.unreadable));
        else if (a.refusal) stopped.push(refusedStop(a.refusal));
      }
      if (doc) {
        /* unstated: the row's text waits on record-core stating a TEXT column as a string */
        const attr = this.caseTensions.attributionFacts({ text: unstated(doc.text), case_id: id, edition: ed });
        for (const r of [testimonyCaseRefusal(id, ed, attr.legacy), attributionUnchosenRefusal(id, ed, attr),
                         attributionStaleRefusal(id, ed, attr),
                         anonymousTestimonyRefusal(id, ed, this.#uncorroborated(doc.text, attr))])
          if (r) stopped.push(refusedStop(r));
      }
      /** @type {string | null} */
      let gateVersion = null;
      if (doc && doc.doc_sha === docSha) {
        const fm = parseFrontmatter(unstated(doc.text));   /* waits on record-core stating a TEXT column as a string */
        const prior = this.#one(`SELECT edition, completeness, bias_acknowledgement FROM published_cases
                                  WHERE case_id=? AND edition<? AND ratified_at IS NOT NULL ORDER BY edition DESC LIMIT 1`, id, ed);
        const gate = this.#caseGateOver(id, ed, fm, this.#memberBasisAtPins(fm.data || {}), prior);
        if (!gate || !gate.ok) stopped.push(refusedStop({ reason: "GATE_REFUSED", findings: gate && gate.findings }));
        else gateVersion = gate.gateVersion;
      }
      if (late) stopped.push(refusedStop(plan));
      if (plan.plan) {
        const read = this.#checkedNow(plan, signer, keyB64 ?? entry.signer_key ?? null, at);
        if (!read.ok) stopped.push(unreadableStop(read.unreadable));
        else for (const d of checkedDiffers(entry.checked, read.checked))
          stopped.push(d.part === "approvals"   /* R50: a changed approval or rule */
            ? scheduledStop(d.code, { cause: { code: "APPROVALS_CHANGED" }, changed: d.changed })
            : d.code === "SCHEDULED_CHECK_REFUSED" ? unreadableStop(word("ratification.unreadable_stop.signing_recorded", { part: String(d.part) }))
            : scheduledStop(d.code, { changed: d.changed }));
      }
      if (stopped.length || !plan.plan) return { ok: false, stopped };
      const done = this.#commitPlan(plan, { sigArmored: sig, attestorKey: keyB64, attestorMember: signer, gateVersion,
                                            deliveredBy }, hold);
      if (!done || !done.ok || done.existed) {
        stopped.push(...commitStops(done && done.existed ? { reason: "CASE_EDITION_ALREADY_RATIFIED" } : done));
        return { ok: false, stopped };
      }
      /* R52: the held members after the case, in this transaction; a refusal stops the edition with them */
      if (members.length) {
        const c = this.#commitMembers(members.map((p) => p.args));
        if (!c.ok) {
          const s = refusedStop(c);
          stopped.push({ ...s, cause: { ...s.cause, member: c.member } });
          return { ok: false, stopped };
        }
        return { ...done, memberCommits: c.commits };
      }
      return done;
    });
    if (!out || out.ok === false) return { stopped: out && out.stopped && out.stopped.length ? out.stopped : stopped };
    /* after the commit, as after R3's: R37's sealed weeks, R39's copy and R6's container; none changes the answer */
    /** @type {AfterCommit} */
    const after = { seals: hold.seals ? await hold.seals : null };
    const w = this.#deps.worker;
    const commits = isList(out.memberCommits) ? out.memberCommits : [];
    /* R6 after R52: the case editions complete now, the case's own or one its members' commits completed */
    const toAssemble = editionsToAssemble(out.completedCase, commits);
    if (w && w.env && w.storeName) {
      /* R57 (G54): a copy that throws is stated in `after` and handed to the assembly (`prior`), which records the attempt */
      /** @type {unknown} */
      let copyError = null;
      try { after.materials_copied = await copyMaterials(w.env, w.storeName, out.evidenceMaterials || []); }
      catch (e) { copyError = e; after.materials_copied = { ok: false, reason: "COPY_FAILED", detail: errorText(e) }; }
      /* R52: each member's bytes copied and its reused parts re-fetched as op=ratify does (R6) */
      if (commits.length) {
        after.members = [];
        for (const [i, c] of commits.entries()) {
          /** @type {MemberAfter} */
          const row = { bundleId: c.bundleId, edition: c.pub.edition ?? null, existed: !!c.pub.existed };
          try { const cp = await copyFinding(w.env, w.storeName, members[i]);
                row.published = { shas: members[i].shas.length, copied: cp.copied, alreadyPresent: cp.present, r2: cp.r2state,
                                  ...(cp.partsPublished ? { parts: cp.partsPublished } : {}) }; }
          catch (e) { copyError ??= e; row.published = { ok: false, reason: "COPY_FAILED", detail: errorText(e) }; }
          if (w.stub) {
            /* unstated: a member commit's bundle id may be absent; waits on a run-time change that settles it first */
            const rep = await reuseCheck({ env: w.env, ask: askDoor(w.stub), bundleId: unstated(c.bundleId),
                                           silentReason: "STORE_DID_NOT_ANSWER", silentDetail: "the store did not answer" })
              .catch(/** @param {unknown} e @returns {ReuseFailed} */ (e) => ({ ok: false, reason: "REUSE_CHECK_FAILED", detail: String(messageOf(e) || e).slice(0, 160) }));
            if (rep) row.reuse = rep;
          }
          after.members.push(row);
        }
      }
      /* R6, R57 (G54): every edition this commit completed is assembled and every outcome kept, in `after.containers` (one
         `{case, edition, built, code?}` each, for `publish-schedule` R2 to state at settle); `after.container` stays the last
         one's statement. An edition not reached here is owed in publication's ledger and the sweep builds it. */
      if (toAssemble.length) {
        after.containers = [];
        for (const cs of toAssemble) {
          if (w.stub) {
            /* unstated: waits on publication stating worker.mjs's assembleCaseContainer and recordCaseFileFailure */
            after.container = await assembleEdition({ assemble: w.assembleCaseContainer || unstated(casefile.assembleCaseContainer),
              recordFailure: w.recordCaseFileFailure || unstated(casefile.recordCaseFileFailure), env: w.env, stub: w.stub,
              storeName: w.storeName, cs, via: "publishscheduled",
              prior: priorOf({ missing: after.materials_copied && isList(after.materials_copied.missing)
                                 ? after.materials_copied.missing : [], copyError }) });
            after.containers.push(outcomeOf(cs, after.container));
          } else after.containers.push(outcomeOf(cs, null));
        }
      }
    } else {
      if (toAssemble.length) after.containers = toAssemble.map((cs) => outcomeOf(cs, null));
      after.not_done = { materials: (out.evidenceMaterials || []).length, container: toAssemble.length > 0,
        ...(commits.length ? { members: commits.map((c) => c.bundleId) } : {}),
        detail: localize("ratification.index.the_published_bucket_is_not", "the published bucket is not reachable from here, so the materials held in the evidence store were not copied and a complete edition's container was not assembled; a re-sent op=caseratify with the same signature does both (R39, R6). The edition is published and this answer stands.{v1}", { v1: String(commits.length ? " The members committed with it were not copied either; re-sending each one's "
                                  + "op=ratify with the same signature copies it (R6)." : "") }) };
    }
    return { published: true, published_at: out.ratified_at, caseId: id, edition: ed, after };
  }

  /* Each roster member's `{basis, references}` at the bytes its `case_roles` row pins (record-core R60), for the case
     gate's C-2.8 arms (case-catalogue R6: a severed reference at the pinned bytes drops its leg there, as on the member's
     own arm); a member whose pinned bytes the record cannot produce is absent, so those arms are left unasked for it
     (publication's `caseDocumentFacts` builds the act's the same way). */
  /** @param {FrontMap} fm @returns {MemberBasis} */
  #memberBasisAtPins(fm) {
    /** @type {MemberBasis} */
    const out = {};
    for (const r of isList(fm.case_roles) ? fm.case_roles : []) {
      if (!isFields(r) || typeof r.target !== "string") continue;
      const text = this.record.textAtSha(r.target, typeof r.version_sha === "string" ? r.version_sha : null);
      if (text === null) continue;
      const mfm = parseFrontmatter(text).data || {};
      out[r.target] = { basis: isList(mfm.basis) ? mfm.basis : [],
                        references: isList(mfm.references) ? mfm.references : [] };
    }
    return out;
  }


  /* ===== R3 — CASE-5b / DEC-72: THE CASE RATIFICATION COMMITTER ==================

     THIS IS THE METHOD THE WHOLE ITEM EXISTS FOR. Every case fact this plane
     holds is written here, FROM THE SIGNED CASE DOCUMENT AND FROM NOTHING ELSE
     — publication's `publishEdges` doctrine, arriving at the altitude the facts were always
     about. `cases`, `published_cases` and `published_case_members` are all
     parsed out of `case_documents.text`, whose hash the signature covers.

     THE FIRST FENCE IS THE ITEM'S OWN. `CASE_UNSIGNED` refuses a commit that
     arrives without an armored signature and an attestor key. It is a REFUSAL
     and not an `if` around the writes, and the difference is the whole point: a
     silent skip would mean a caller who reached this method without a signature
     got nothing written and no reason, which is indistinguishable from a caller
     whose case had nothing to write. Named, it says exactly what this record
     refuses — committing a group's case assertions from an unsigned request.

     THE PARAMETERS THAT ARE NOT READ FROM THE DOCUMENT are the signature itself,
     the key that made it, the member that key belongs to, and the catalog
     version that judged it. Those are facts about the ACT rather than about the
     case, and an act's own facts are exactly what a request legitimately carries
     — the same split `publish()` already makes one altitude down.

     `docSha` IS CHECKED AGAINST THE STORED ROW rather than trusted, because the
     control plane verified a signature over a hash and this method must be sure
     it is committing the bytes that hash names. A mismatch means the document
     moved between the read and the commit, which is RATIFY_STALE's question
     arriving here.

     IDEMPOTENT ON A RETRY. Re-ratifying the same edition with the same sha and
     the same signature reports `existed` and writes nothing, exactly as
     `publish()` does: a retry is not a revision. A DIFFERENT signature over the
     same edition is refused, because an edition answers forever and two
     attestations of one edition would leave a reader unable to say who stood
     behind it.

     R37 (DEC-111): ONCE THE EDITION IS COMMITTED its project's sealed weeks are opened (`network-notices.openSeals`, its
     R17), outside the commit's transaction: held with record-core's `afterCommit` (its R66), so it starts only after the
     outermost commit and is dropped with any refusal or rollback; a retry answering `existed` opens nothing. It is
     async, so the act answers once it settles: its answer is `seals`, and a failure never changes the ceremony's
     answer. It is stated there, and the `working-on-attest` consumer retries the opening. */
  /** @param {CaseActArgs} [args] @returns {Promise<RatifyCaseAnswer>} */
  async ratifyCaseDocument({ caseId, edition, docSha, sigArmored, attestorKey, attestorMember,
                             gateVersion, deliveredBy = null, members = null } = {}) {
    const id = String(caseId ?? "").trim();
    const ed = Number(edition);
    if (!id || !Number.isInteger(ed) || ed < 1 || !docSha) return { ok: false, reason: "MALFORMED" };
    if (!sigArmored || !attestorKey || !gateVersion)
      return { ok: false, reason: "CASE_UNSIGNED", caseId: id, edition: ed,
               detail: localize("ratification.index.a_cases_own_assertions_its", "a case's own assertions — its identity, its producing project, its scope, its roster, its load-bearing partition, its bias acknowledgement and its standard of evidence — are committed from BYTES A MEMBER SIGNED and from nothing else. This request carries no signature over case {id} edition {ed}, so committing it would mean this plane asserting a team's case on their behalf. Review the case document (op=casedocument) and ratify it (op=caseratify).", { id: String(id), ed: String(ed) }) };
    /** @type {SealsHold} */
    const hold = { seals: null };
    /* R52: the sitting's members (each `publish`'s arguments, verified by the Worker), committed after the case in this
       one transaction; a member's refusal rolls the case back with it, so nothing is written. A retry of the case's own
       signature (`existed`) still commits them, each idempotent. */
    const sitting = sittingOf(members);
    /** @template {CasePlanRefusal | CommitPlanAnswer} D @param {D} done @returns {D | (D & {memberCommits: MemberCommitDone[]}) | MembersCommit} */
    const withMembers = (done) => {
      if (!done || !done.ok || !sitting.length) return done;
      const m = this.#commitMembers(sitting);
      return m.ok ? { ...done, memberCommits: m.commits } : m;
    };
    const out = this.record.transact(() => {
      const plan = this.#casePlan({ id, ed, docSha, attestorMember, deliveredBy, sigArmored, retry: true });
      if (!plan.plan) return withMembers(plan);
      /* R3 (DEC-147): an edition `publish-schedule` holds waiting (its R1) is not published now: an owner cancels the set
         time (its R3) and signs again. Nothing is written. */
      const waiting = this.#waitingRefusal(id, ed);
      if (waiting) return waiting;
      return withMembers(this.#commitPlan(plan, { sigArmored, attestorKey, attestorMember, gateVersion, deliveredBy }, hold));
    });
    return hold.seals ? { ...out, seals: await hold.seals } : out;
  }

  /* R3's checks before its commit, in its order, for `op=caseratify`'s commit, `op=publishat` (R40) and the scheduled
     publisher (R42) alike, inside the caller's transaction: a refusal (or, with `retry`, the same signature's `existed`
     answer), else the plan `#commitPlan` commits, read from the stored document's bytes only. Without `retry` an edition
     already ratified is CASE_EDITION_ALREADY_RATIFIED whatever its signature. */
  /** @param {{id: string, ed: number, docSha: string, attestorMember?: string | null | undefined,
   *    deliveredBy?: string | null | undefined, sigArmored: string, retry?: boolean}} args
   *  @returns {CasePlan | CasePlanRefusal} */
  #casePlan({ id, ed, docSha, attestorMember, deliveredBy, sigArmored, retry = false }) {
    const doc = this.#caseDocumentRow(id, ed);
    if (!doc) return { ok: false, reason: "NO_CASE_DOCUMENT", caseId: id, edition: ed };
    if (doc.doc_sha !== docSha)
      return { ok: false, reason: "CASE_RATIFY_STALE", caseId: id, edition: ed,
               expected: doc.doc_sha, got: docSha,
               detail: localize("ratification.index.the_case_document_has_changed", "the case document has changed since it was reviewed. Read it again and re-sign: a signature over the previous bytes says nothing about these.") };
    /* OUT OF THE SIGNED BYTES. Parsed here rather than at the control plane
       for `publish()`'s own reason: the bytes are in this store, and re-reading
       them at the layer that already verified a hash over them is where the
       two could come to disagree. Parsed BEFORE the retry check (moved up by
       REC-137) because both of the authority questions below are asked of the
       PUBLISHING PROJECT. */
    const fm = parseFrontmatter(unstated(doc.text)).data || {};   /* waits on record-core stating a TEXT column as a string */
    const roster = (isList(fm.case_findings) ? fm.case_findings : [])
      .map((x) => String(x ?? "").trim()).filter(Boolean);
    const rows = (isList(fm.case_roles) ? fm.case_roles : [])
      .filter((r) => isFields(r))
      .map((r) => ({ target: String(r.target ?? "").trim(), role: String(r.role ?? "").trim(),
                     version_sha: typeof r.version_sha === "string" ? r.version_sha : null }));
    const project = typeof fm.case_project === "string" && fm.case_project !== "null"
      ? fm.case_project.trim() : null;
    /* ===== REC-137 — WHO AUTHORISES A CASE, AND WHO MAY CARRY IT IN ==================
       Membership Architecture v2 §7, *"A CASE RATIFICATION: who AUTHORISES it and who
       may DELIVER it"* (BOB #15, 2026-09-18). Two questions, two answers, asked in this
       order and BEFORE the idempotent retry below, so a refused deliverer or a
       non-owner's signature is refused whether or not the edition already stands:

       (1) DELIVERY IS CARRIAGE, NOT DIRECTION (AI Roles §3 rule 4: the record states
           signer and deliverer apart). A member with a role in the project may deliver,
           and so may the FOUNDER, as DEC-33's interim publishing route; an enrolled
           administrator with no role in the project may NOT — administrators direct
           nothing (§4.9). The member half is REC-134's ONE positional check, consumed
           and never restated: `deliveredBy` is the control plane's reading of the SESSION
           ROW (`deliveringPrincipal`, REC-128), `member:<id>` for a member's session —
           byte-identical to `resolveSession`'s positional identity for that session — and
           `founder` for the founder's. The founder is told apart HERE by that principal
           and never by the folded name: a member ENROLLED as `admin` delivers as
           `member:admin`, is asked, and is not the founder. An ABSENT deliverer is every
           internal caller (a store-level committer, the legacy arms), not asked, as at
           every REC-134 act.
       (2) THE AUTHORITY IS THE SIGNATURE, AND IT MUST BE AN OWNER'S (DEC-72 clause 5:
           publishing is the project owner's act). Before this the instance-wide signer
           set was the only authority asked, so any registered signer could commit an
           owner's case under their own name. Asked through membership's owner predicate, §7's one
           owner predicate, never a second spelling of it. A case document naming no
           project has no owner to sign it and is refused by the same rule — DEC-72
           removed the project-less case, so this is a legacy document, and an absent
           publisher is not a publisher of none. */
    /* REC-140: both questions now live in membership's `caseAuthority`, which `op=ratify` asks too for a
       finding a ratified case pins — MOVED there, not restated, so there is one rule. */
    const denied = this.membership.caseAuthority({ project, deliveredBy, signer: attestorMember, act: "caseratify",
                                         subject: `case ${id} edition ${ed}`, extra: { caseId: id, edition: ed } });
    if (denied) return denied;
    /* ===== END REC-137 ================================================================ */
    if (doc.ratified_at) {
      if (retry && doc.sig_armored === sigArmored)   /* R39: a retry re-copies what the commit held in the evidence store */
        return { ok: true, existed: true, caseId: id, edition: ed,
                 evidenceMaterials: copiedMaterials(this.publication.heldMaterialsOf?.(id, ed)),
                 /* R6: and assembles a complete edition's container if the commit's assembly never ran (R42) */
                 ...this.#completedCase(id, ed) };
      return { ok: false, reason: "CASE_EDITION_ALREADY_RATIFIED", caseId: id, edition: ed,
               detail: localize("ratification.index.case_id_edition_ed_is_3", "case {id} edition {ed} is already ratified under a different signature. An edition is a separate document and answers forever — a second attestation over the same number would leave a reader unable to say who stood behind what they read. Publish a new edition instead.", { id: String(id), ed: String(ed) }) };
    }
    /* ===== REC-167 / INVESTIGATIVE-SESSION.md §7.1 items 4 and 9 — THE CONCLUSION A PREPARATION
       RECORDS MUST STILL BE THE ONE ITS PROJECT STANDS ON WHEN IT IS SIGNED ======================
       WHAT WAS WRONG, measured by REC-157 (M-92): a project concludes, `op=publish` prepares an edition
       whose document RECORDS that conclusion (REC-135, `case_conclusions:`), the project WITHDRAWS, and
       this committer still signed the document — the published edition then asserted, as the project's,
       a conclusion the project had given up before anybody signed. Nothing here re-asked the
       relationship: `op=publish` asked it once, at preparation, and the window after is exactly where a
       project's conclusion can move while the finding's bytes and this document do not.
       SO THIS ASKS, PER ROSTER MEMBER, WHAT `op=publish` ASKS, through the SAME two readers and never a
       copy of either: (1) `caseConclusionFor` — is the question concluded FOR THE DOCUMENT'S PUBLISHING
       PROJECT (the NOT_CONCLUDED gate's one reader), and (2) item 9's comparison, the one
       `editionsRecordingConclusion` makes, asked of THIS ONE DOCUMENT's text — is that conclusion the one the
       document RECORDS (a project conclusion compared as the dated, authored ENTRY; a no-project one by the
       pin). Both are `#conclusionsMoved`, which R18's pre-flight asks of the unsigned text too. Concluded-ness ALONE would pass a project that withdrew and concluded again on another
       claim — the document would then sign claim A for a project standing on claim B — so both are asked.
       THE VIEWER IS THE SIGNER, who `caseAuthority` just established is an OWNER of the project, so the
       project's own record is in sight; an owner cannot be told a project it owns "never concluded"
       for want of sight.
       ASKED AFTER THE RETRY, deliberately: a ratified edition answers forever (DEC-19 — its conclusion is
       history once signed), so a byte-identical retry of an edition that already stands still reports
       `existed`, and this question is asked only of a document about to be signed. ASKED BEFORE ANY
       WRITE, inside the transaction, so a refusal commits nothing. The route is item 9's: publish again,
       and the new document records what the project stands on now (REC-157 made that edition reachable). */
    {
      const moved = this.#conclusionsMoved(doc.text, project, roster, attestorMember);
      const refusal = conclusionMovedRefusal(id, ed, project, moved);
      if (refusal) return refusal;
    }
    /* ===== END REC-167 ================================================================ */
    /* CASE-2's INVARIANT, UNCHANGED AND NOW ASKED ONCE. A case does not change
       hands between editions (DEC-72): the bar is read from the publishing
       project at act time, so two answers here would be two standards of
       evidence for one case with nobody having authored either. `cases` is
       keyed on case_id ALONE precisely so this is a refusal rather than a
       second row. */
    /* REC-212 / §3 rule 13 — READ ONCE, so the committed row and this act's answer cannot come apart.
       `hasOwnProperty` and not truthiness: a document that SAYS UNDETERMINED (`statement_by: null`)
       and one that says NOTHING (no key, authored before rule 13) are two different facts, and
       collapsing them would let the second be read as the first. */
    const stmtWriter = (() => {
      const c = isFields(fm.completeness) ? fm.completeness : null;
      const pub = c && typeof c.author === "string" && c.author.trim() ? c.author.trim() : "(unnamed)";
      if (!c || !Object.prototype.hasOwnProperty.call(c, "statement_by"))
        return { by: null, stated: localize("ratification.index.this_case_document_says_nothing", "this case document says nothing about who wrote its exclusion statement: it was authored before the record told the statement's writer apart from the case's publisher (BIO_Publication §3 rule 13), and {pub}, who prepared and published it, is not evidence of either.", { pub: String(pub) }) };
      const by = typeof c.statement_by === "string" && c.statement_by.trim() ? c.statement_by.trim() : null;
      if (!by)
        return { by: null, stated: localize("ratification.index.undetermined_this_case_document_states", "UNDETERMINED: this case document states that who wrote its exclusion statement could not be established, and it is NOT read off {pub}, who prepared and published the case (BIO_Publication §3 rule 13).", { pub: String(pub) }) };
      return { by, stated: by === pub
        ? word("ratification.stated.wrote_case_exclusion", { by: String(by) })
        : localize("ratification.index.by_wrote_this_cases_exclusion", "{by} wrote this case's exclusion statement; {pub} prepared and published the case — two acts, two names (BIO_Publication §3 rule 13).", { by: String(by), pub: String(pub) }) };
    })();
    const owner = this.#caseOwner(id);
    if (owner && owner.project_id !== project)
      return { ok: false, reason: "CASE_PRODUCTION_DIVERGED", caseId: id, edition: ed,
               declared: owner.project_id, signed: project,
               detail: localize("ratification.index.case_id_is_project_id", "case {id} is {project_id}'s production and this signed case document names {project}. A case does not change hands between editions (DEC-72).", { id: String(id), project_id: String(owner.project_id), project: String(project) }) };
    /* THE COMMIT, through publication (its R22), in this transaction and from the signed bytes only (R13): the
       case's owner at its first edition, the edition's scope, completeness and bar, the roster with its roles and
       pins in the roster's own order (the authored publish order), and the signature, signer and deliverer on the
       document. A retry with the same signature answers `existed`, another CASE_EDITION_ALREADY_RATIFIED.
       `deliveredBy` is the control plane's reading of the SESSION and is written as handed — never defaulted to
       `attestorMember` (REC-128, R12). */
    /* the assertion's members, read off a map; an assertion that is not one holds none of these names (`at` excepted, a
       text's own method, so it is still read off the assertion itself) */
    const fc = isFields(fm.completeness) ? fm.completeness : {};
    /** @type {CaseCompleteness | null} */
    const completeness =
      fm.completeness ? {
        ...completenessFields(fm),
        subject_position: fc.subject_position ?? null,
        author: fc.author ?? null,
        /* REC-212 / §3 rule 13: WHO WROTE THE STATEMENT, committed FROM THE SIGNED BYTES and never
           from `author` above, who prepared and published the case. THREE STATES, not two, and the
           sentence beside the name is what tells them apart for a reader of `op=publishedcase`: a
           name; `null` where this plane established that it could not say (a stated UNDETERMINED);
           and a document authored before this key existed, which says NOTHING about the writer —
           and whose publisher's name is not evidence of either. The last two both commit as null,
           which is why the sentence is committed with them rather than derived by each reader. */
        statement_by: stmtWriter.by,
        statement_by_stated: stmtWriter.stated,
        at: unstated(fm.completeness).at ?? null,   /* waits on record-grammar stating a frontmatter map's members */
        /* D-150 / §3 rule 11: THE SIGNED LIST, committed from the signed bytes. NULL — never
           an empty list — for a document authored before acknowledgements were recorded: it
           says nothing about who else read its statement, which is not the same fact as
           nobody having done so. */
        acknowledgements: isList(fm.completeness_acknowledgements)
          ? fm.completeness_acknowledgements.filter((a) => isFields(a))
              .map((a) => ({ kind: a.kind ?? null, by: a.by ?? null,
                             recipient: a.recipient === "null" ? null : a.recipient ?? null, at: a.at ?? null,
                             /* REC-217: a row the publisher's link brought in says so, from the signed bytes. */
                             ...(typeof a.draft === "string" && a.draft && a.draft !== "null"
                               ? { draft: a.draft } : {}) }))
          : null,
        /* REC-217 / §3 rule 13 (BOB #33): THE LINK AS SIGNED — the draft the publisher named, who and when —
           committed from the signed bytes and present only where the document states one. */
        ...(typeof fc.draft === "string" && fc.draft && fc.draft !== "null"
          ? { draft: { draft_id: fc.draft, named_by: fc.draft_named_by ?? null,
                       named_at: fc.draft_named_at ?? null } } : {}),
        acknowledgements_truncated: isList(fm.completeness_acknowledgements)
          ? fc.acknowledgements_truncated === true : null,
      } : null;
    return { plan: true, id, ed, doc, fm, roster, rows, project, stmtWriter, completeness };
  }

  /* publication R22's commit arguments for a plan, from the signed bytes only (R13), the act's own facts beside them. */
  /** @param {CasePlan} plan @param {CaseSigning} signing @param {string} now @returns {CaseCommitArgs} */
  #commitArgs({ id, ed, fm, roster, rows, project, completeness }, { sigArmored, attestorKey, attestorMember, gateVersion,
              deliveredBy }, now) {
    return {
      case: id, edition: ed, project, at: now,
      scope: typeof fm.case_scope === "string" ? fm.case_scope : null,
      completeness,
      biasAcknowledgement: typeof fm.bias_acknowledgement === "string" ? fm.bias_acknowledgement : null,
      bar: fm.required_strength && typeof fm.required_strength === "object" ? fm.required_strength : null,
      roster: roster.map((m) => {
        /** @type {{role?: string, version_sha?: string | null}} */
        const r = rows.find((x) => x.target === m) || {};
        return { bundle_id: m, role: r.role ?? null, version_sha: r.version_sha ?? null };
      }),
      sigArmored, attestorKey, attestorMember: attestorMember ?? null, gateVersion, deliveredBy: deliveredBy ?? null };
  }

  /* R3's commit of a plan, through publication (its R22), in the caller's transaction, with R3's discharge, R36's
     telling and R37's sealed weeks held for after the commit (`hold.seals`). */
  /** @param {CasePlan} plan @param {CaseSigning} signing @param {SealsHold} hold @returns {CommitPlanAnswer} */
  #commitPlan(plan, signing, hold) {
    const { id, ed, doc, fm, roster, rows, project, stmtWriter } = plan;
    const { attestorMember } = signing;
    const now = stampInstant("millisecond");
    const committed = this.publication.commitCaseEdition(this.#commitArgs(plan, signing, now));
    if (!committed || !committed.ok) return committed || { ok: false, reason: "CASE_PUBLISH_FAILED", caseId: id, edition: ed };
    const evidenceMaterials = copiedMaterials(committed.materials ?? this.publication.heldMaterialsOf?.(id, ed));   /* R39 */
    if (committed.existed) return { ok: true, existed: true, caseId: id, edition: ed, evidenceMaterials };
    /* R3, case-tensions R2 (was publication R5): a ratified newer edition discharges the case's outstanding revision flags, stamped with
       who ratified it and when; never deleted (set-but-never-clear). */
    this.caseTensions.dischargeCaseFlags(id, ed, attestorMember ?? null, now);
    /* R36 (DEC-102 item 2): each observation this edition reaches, and each off-the-record capture's attesting member
       (a row keyed `capture`, publication R60; DEC-119 (3)), whose level in force (stated in the signed bytes, C-92.11)
       differs from its level at the case's previous ratified edition is told to reevaluation (its R29, R32), in this
       transaction, once. A first edition, or one the previous edition did not reach, tells nothing. */
    const prior = this.#one(`SELECT text FROM case_documents WHERE case_id=? AND edition<? AND ratified_at IS NOT NULL
                              ORDER BY edition DESC LIMIT 1`, id, ed);
    /** @param {SqlValue | undefined} text @returns {Map<string, string>} */
    const levelsIn = (text) => {
      const rows = (parseFrontmatter(unstated(text)).data || {}).observation_attributions;   /* waits on record-core stating a TEXT column */
      return new Map((isList(rows) ? rows : []).filter(/** @param {FrontValue} x @returns {x is FrontMap} */ (x) => !!(isFields(x)
        && (x.observation || x.capture) && x.level && x.level !== "null")).map((x) => [x.observation ? `observation ${x.observation}` : `capture ${x.capture}`,
                                           String(x.level)]));
    };
    /** @type {Map<string, string>} */
    const was = prior ? levelsIn(prior.text) : new Map();
    for (const [k, to] of prior ? levelsIn(doc.text) : []) {
      const [kind, key] = k.split(" ");
      if (was.has(k) && was.get(k) !== to)
        this.reevaluation.levelMoved({ [kind]: key, from: was.get(k), to, case: id, edition: ed, at: now });
    }
    /* D-442 / BIO_Publication_v0_1.md §3 rule 12: A CASE CAN BE COMPLETE THE MOMENT ITS DOCUMENT IS RATIFIED —
       every member pinned at bytes another case already carried across — and then no op=ratify will ever complete
       it. The commit answers the edition's state (`state`, read with the group off a member's pinned bytes), so
       the control plane can assemble the container (`assembleCaseContainer`). */
    const completedCase = committed.state && committed.state.complete && !committed.state.manifest_sha
      ? committed.state : null;
    this.record.afterCommit(() => { hold.seals = this.#openSeals(id, ed); });   /* R37 */
    return { ok: true, caseId: id, edition: ed, project, roster,
             /* REC-212 / §3 rule 13: BOTH NAMES IN THIS ACT'S ANSWER — who wrote the statement and who prepared and
                published the case — from the one read above, so the answer and the committed row are one fact. */
             statement: { author: isFields(fm.completeness)
                            ? (fm.completeness.author ?? null) : null,
                          by: stmtWriter.by, stated: stmtWriter.stated },
             ...(completedCase ? { completedCase } : {}), evidenceMaterials,
             members: roster.map((m) => {
               /** @type {{role?: string, version_sha?: string | null}} */
               const r = rows.find((x) => x.target === m) || {};
               return { bundle_id: m, role: r.role ?? null, version_sha: r.version_sha ?? null };
             }),
             ratified_at: now,
             /* THE EDITION IS NOT COMPLETE YET AND THAT IS STATED RATHER THAN HIDDEN. The case is committed; every
                member still signs its own bytes, because the finding is the unit of truth. `awaiting` is the roster
                less what is published at its pin. */
             awaiting: isList(committed.awaiting) ? committed.awaiting : [] };
  }

  /* R52: each member of a sitting through R5's commit (`publish`), in the caller's transaction and in the sitting's
     order, after the case; the first refusal is answered naming its member (the caller's transaction then rolls back). */
  /** @param {readonly FindingCommitArgs[]} list @returns {MembersCommit} */
  #commitMembers(list) {
    /** @type {MemberCommitDone[]} */
    const commits = [];
    for (const m of list) {
      const pub = this.publish(m);
      if (!pub || !pub.ok)
        return { ...(pub && pub.reason ? pub : { reason: "PUBLISH_FAILED", detail: pub ?? null }), ok: false,
                 member: m.bundleId ?? null };
      commits.push({ bundleId: m.bundleId, pub });
    }
    return { ok: true, commits };
  }

  /* R52 in R42: a held member of a sitting checked again at the set time, as R4 checks it but for the credential: the
     gate facts read for the signer (R7's sight), C-58.1, C-53.10, C-53.11, C-92.12 (the waiting document's statements
     counting, as at signing), RATIFY_STALE, the signature against the one key the case verified against now, and the
     store-half gate with its register and case-member arms. Bias's C-26 arm is the control plane's and is not reached
     here: it reads only the image, whose bytes RATIFY_STALE has just shown unchanged since signing passed it. Answers
     `{stop}` or `{prepared}` (`publish`'s arguments, and what the copy needs). */
  /** @param {HeldSittingMember} m
   *  @param {{statedInSitting: Set<string>, signer: string | null, keyB64: string, deliveredBy: string | null}} sitting
   *  @returns {Promise<HeldMemberAnswer>} */
  async #heldMember(m, { statedInSitting, signer, keyB64, deliveredBy }) {
    const id = m && typeof m.id === "string" ? m.id : null;
    /** @param {StopRefusal} r @returns {HeldMemberAnswer} */
    const stop = (r) => { const s = refusedStop(r); return { stop: { ...s, cause: { ...s.cause, member: id } } }; };
    if (!id || typeof m.sha !== "string" || typeof m.signature !== "string")
      return { stop: unreadableStop(word("ratification.stop.held_member_signature", { unnamed: String(id ?? "unnamed") })) };
    const viewer = `member:${signer}`;
    const facts = this.gateFacts(id, viewer);
    if (!facts || !facts.ok) return stop(facts || { reason: "ABSENT" });
    const early = findingFactsRefusal(facts, { bundleId: id, expectedSha: m.sha, statedInSitting });
    if (early) return stop(early.body);
    const sv = await verifySshsig(m.signature, ratifyStatement(id, m.sha), NS_RATIFY, [keyB64]);
    if (!sv.ok) return stop({ reason: `SIG_${sv.reason}`, detail: "detail" in sv ? sv.detail : undefined });
    const image = this.record.readImage(id) || {};
    /** @param {SqlValue | undefined} b @returns {boolean} */
    const seen = (b) => { try { return this.membership.inSight(b, viewer) === true; } catch { return false; } };
    const known = this.#rows(`SELECT bundle_id FROM bundles`).map((r) => r.bundle_id).filter(seen);
    /* unstated: the known ids wait on promotion's runGate taking bundle ids as record-core hands them (SqlValue) */
    const { parted, ...registerGate } = await this.ratifyGate({ bundleId: id, image, knownIds: unstated(known),
      registers: facts.registers, publishedRegistry: facts.publishedRegistry,
      publishedCaseRegistry: facts.publishedCaseRegistry, earnedRegistry: facts.earnedRegistry });
    const partedRows = new Map(isList(parted) ? parted : []);
    /** @type {GateVerdict} case-catalogue's C-2.8 arms over the store-half gate */
    /* unstated: waits on case-catalogue's withCaseMemberChecks taking promotion's gate verdict and answering one */
    const gate = unstated(withCaseMemberChecks(image, unstated(registerGate), parseFrontmatter));
    if (!gate.ok) return stop({ reason: "GATE_REFUSED", findings: gate.findings });
    const { shas, partShaSet } = await findingShas(image, partedRows, facts.registers);
    return { prepared: { shas, partShaSet, partedRows,
      args: findingPublishArgs({ bundleId: id, expectedSha: m.sha, image, shas, sig: m.signature, keyB64,
                                 attestorMember: signer, gateVersion: gate.gateVersion, deliveredBy }) } };
  }

  /* R37: `openSeals`' answer, or, when it refuses, throws or rejects, the failure stated; never a throw. */
  /** @param {string} caseId @param {number} edition @returns {Promise<SealsAnswer>} */
  #openSeals(caseId, edition) {
    /** @param {string} reason @param {unknown} detail @returns {SealsAnswer} */
    const unopened = (reason, detail) => ({ ok: false, opened: false, reason,
      detail: localize("ratification.index.the_sealed_weeks_of_case", "the sealed weeks of case {caseId} edition {edition} were not opened at this act ({detail}). The edition is committed and this answer stands; the working-on-attest consumer retries the opening.", { caseId: String(caseId), edition: String(edition), detail: String(detail) }) });
    /** @type {Promise<SealsRead>} */
    let p;
    try { p = Promise.resolve(this.networkNotices.openSeals({ case: caseId, edition })); } catch (e) { p = Promise.reject(e); }
    return p.then((r) => (r && typeof r === "object" && r.ok !== false ? r
                          : unopened(r && r.reason ? r.reason : "OPEN_SEALS_FAILED", r && r.detail ? r.detail : "no answer")),
                  /** @param {unknown} e */ (e) => unopened("OPEN_SEALS_FAILED", String(messageOf(e) || e).slice(0, 200)));
  }


  /* ===== R5 — THE FINDING COMMITTER: WHAT MAY CROSS, AND UNDER WHOSE AUTHORITY ================================
     REC-14 / DEC-12: the committer APPENDS AN EDITION, and its write is publication's `commitEdition` (its R22).
     What stays here is what decides who may publish: a finding a RATIFIED case pins crosses under the case's rules
     (REC-140), and nothing crosses outside a ratified case (D-431). CASE-5b: eight case parameters left this signature
     — every one of them was a case fact the control plane read out of a MEMBER's frontmatter; the case's facts are
     committed by `ratifyCaseDocument` out of the case's own signed document, and this method resolves the relation
     from the pin. */
  /** @param {FindingCommitArgs} [args] @returns {PublishResult} */
  publish({ bundleId, bundleSha, attestorKey, attestorMember, gateVersion, sigArmored, shas,
            edition, title, completeness, strength, edges, group = null, deliveredBy = null,
            /* D-442: whether THESE signed bytes carry their own frozen blocks (a member published
               before BIO_Publication_v0_1.md §3 rule 12, whose `published_strength` the control plane
               read and passed as `strength`). False for a member published under rule 12: its
               edition and frozen pair are then read from the case documents pinning it. */
            memberCarriesBlocks = false } = {}) {
    if (!bundleId || !bundleSha || !attestorKey || !gateVersion || !sigArmored || !isList(shas))
      return { ok: false, reason: "MALFORMED" };
    return this.record.transact(() => {
      /* ===== REC-140 / D-429 — A FINDING A RATIFIED CASE PINS IS PUBLISHED UNDER THE CASE'S RULES ====
         BIO_Publication_v0_1.md §3 rule 2, as BOB #15 applied it: *wherever op=ratify ratifies a
         finding it takes case ratification's rules* — an OWNER of the publishing project signs, and
         the deliverer is the founder or a JOINED member. Asked through membership's `caseAuthority`, the one
         helper `ratifyCaseDocument` asks, FIRST in this transaction: before the edition refusals and
         before the idempotent retry, so nothing is written on a refusal and a retry is never an
         authority answer to somebody with none.
         WHICH FINDINGS: those whose bytes a RATIFIED case edition pins (publication's `pinnedCaseEditionsOf`, the
         same relation this method commits against below). A ratified case document is public, so the
         project a refusal names is already public — nothing here needs a sight answer.
         WHAT THIS DID NOT REACH, as REC-140 reported it for a ruling: a bundle no ratified case pins —
         an information bundle, a concluded inquiry in no case, and a finding PREPARED into a case whose
         document is not yet ratified — was published exactly as before. D-431 closes all three in the
         block that follows this one.
         SEVERAL PROJECTS: a finding two projects' cases pin is published if SOME publishing project
         passes both questions (its owner signed, its member or the founder delivered); otherwise the
         answer is the first project's refusal, in id order, so it is deterministic. */
      const pinnedBy = this.publication.pinnedCaseEditionsOf(bundleId, bundleSha);
      if (pinnedBy.length) {
        /** @type {Map<SqlValue | undefined, string[]>} */
        const byProject = new Map();
        for (const pin of pinnedBy) {
          const owner = this.#caseOwner(pin.case_id);
          const pid = owner ? owner.project_id ?? null : null;
          if (!byProject.has(pid)) byProject.set(pid, []);
          byProject.get(pid).push(`${pin.case_id} edition ${Number(pin.edition)}`);
        }
        /** @type {ProjectAuthorityRefusal | FindingAuthorityRefusal | null} */
        let refused = null;
        for (const pid of [...byProject.keys()].sort()) {
          /* unstated: the project id waits on membership taking a row value as record-core hands it */
          const denied = this.membership.caseAuthority({ project: unstated(pid), deliveredBy, signer: attestorMember, act: "ratify",
            subject: word("ratification.subject.finding_member_case", { bundle_id: String(bundleId), pid: String(byProject.get(pid).join(", ")) }),
            extra: { bundleId } });
          if (!denied) { refused = null; break; }
          refused = refused || denied;
        }
        if (refused) return refused;
      }
      /* ===== D-431 — NOTHING CROSSES OUTSIDE A RATIFIED CASE (BIO_Publication_v0_1.md §3 rule 2, the second
         note, BOB #16, 2026-09-19; decided from rule 2 and rule 1) =======================================
         REC-140 pinned three publications OUTSIDE a case, as measured: an information bundle in no case, a
         concluded inquiry in no case, and a finding PREPARED into a case whose document was not yet ratified
         (published loose, so the ceremony's order was not enforced). Each is closed here, in the one committer,
         inside its transaction and before the edition refusals and the idempotent retry — so nothing is written
         on a refusal and a retry of bytes that crossed before this rule is not an answer to anybody (what
         crossed stays crossed, rule 1: nothing here retracts a row).
         (a) A FINDING is ratified only at a `bundle_sha` a RATIFIED case pins — the branch above. A finding at
             any other sha is refused C-58.2, naming `op=caseratify` as the act to take first: the case
             document commits the case and its pins BEFORE any member signs (`ratifyCaseDocument`), so "case
             document first" is the ceremony's own order and refusing the other order is not circular.
         (b) ANY OTHER BUNDLE crosses only as EVIDENCE a ratified case's pinned finding RESTS ON
             (publication's `ratifiedFindingsRestingOn`, over `publishedGraphEdges` — the published graph's own edge
             set), signed and delivered as that finding is: `caseAuthority` for that case's project, and when
             several ratified cases' projects rest on it an owner of ANY of them may sign. An inquiry a pinned
             finding rests on crosses here too, as evidence; one nothing rests on is (a)'s.
         SIGHT: the control plane asked it at the gate facts (REC-140), and only PROJECT rows are ever hidden.
         What is consulted here is the RATIFIED cases, which are public, so the answer for a bundle no ratified
         case rests on is the same bytes whether or not some project the caller cannot see is preparing a case
         over it — nothing unratified is read, so there is nothing to disclose. */
      if (!pinnedBy.length) {
        /* N308 (K380): what rests on the bundle is read a page of pins at a time (publication R38's cursor), from the
           start through each `cursor` to null, and no further once a resting finding's project admits the act. A page
           may answer no finding while its cursor is set. The outcome is the one a whole list gave: admitted when some
           resting project's owner signed and its member or the founder delivered; else the refusal of the first
           project in id order, naming every finding of that project that rests on the bundle. */
        /** @type {Map<string | null, string[]>} */
        const byProject = new Map();
        let admitted = false;
        for (let after = /** @type {string | null} */ (null); ;) {
          const page = this.publication.ratifiedFindingsRestingOn(bundleId, { after });
          for (const r of page.findings) {
            if (!byProject.has(r.project)) {
              byProject.set(r.project, []);
              admitted = !this.membership.caseAuthority({ project: r.project, deliveredBy, signer: attestorMember,
                act: "ratify", subject: bundleId, extra: { bundleId } });
            }
            byProject.get(r.project).push(`${r.finding} of case ${r.case_id}`);
            if (admitted) break;
          }
          if (admitted || page.cursor === null || page.cursor === undefined) break;
          after = page.cursor;
        }
        if (!byProject.size) {
          const head = this.record.head(bundleId);
          /** @param {"RATIFY_FINDING_NOT_IN_A_RATIFIED_CASE" | "RATIFY_NOT_EVIDENCE_OF_A_RATIFIED_CASE"} code
           *  @param {string} detail @returns {ScopeRefusal} */
          const refusal = (code, detail) => {
            const row = RATIFY_SCOPE_CHECKS[code];
            return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, bundleId };
          };
          /* DEC-49 REGION is-ratify-outside-a-case */
          if (head && normalizeType(head.type) === "inquiry")
            return refusal("RATIFY_FINDING_NOT_IN_A_RATIFIED_CASE",
              localize("ratification.index.bundleid_at_string_is_not", "{bundleId} at {String} is not a finding any RATIFIED case pins, and a finding is published only as a member of a ratified case (BIO_Publication_v0_1.md §3 rule 2). Publish it into a case from its project (op=publish), have an owner of that project sign the case document (op=caseratify) FIRST, and then ratify this finding at the version the case pinned. Nothing was published.", { bundleId: String(bundleId), String: String(String(bundleSha).slice(0, 12)) }));
          return refusal("RATIFY_NOT_EVIDENCE_OF_A_RATIFIED_CASE",
            localize("ratification.index.no_finding_of_a_ratified", "no finding of a RATIFIED case rests on {bundleId}, and anything that is not a finding crosses only as the evidence a ratified case's finding rests on (BIO_Publication_v0_1.md §3 rule 2). Cite it from a finding, publish that finding's case and have an owner sign the case document (op=caseratify); then an owner of that project may sign this. Nothing was published.", { bundleId: String(bundleId) }));
          /* END DEC-49 REGION is-ratify-outside-a-case */
        }
        if (!admitted) {
          const pid = [...byProject.keys()].sort()[0];
          return this.membership.caseAuthority({ project: pid, deliveredBy, signer: attestorMember, act: "ratify",
            subject: word("ratification.subject.evidence_rests", { bundle_id: String(bundleId), pid: String(byProject.get(pid).join(", ")) }),
            extra: { bundleId } }); /* D-431 (b) */
        }
      }
      /* THE COMMIT, through publication (its R22, R35), in this transaction: the finding's edition — from the signed
         bytes, or for a member published under BIO_Publication §3 rule 12 from the ratified case documents pinning
         them — with EDITION_EXISTS and EDITION_NOT_INCREMENTED (DEC-12: a revision appends; a retry of the same
         bytes is idempotent and reports `existed`), the per-case checks and discharge, the bar projection, every
         file's hash (append-only), and the edges: `serve` only to a published target; a reference to a target not
         yet published is held privately, never in the published graph (its id is not published), and becomes `serve`
         when that target is published, as a reference held for a published finding to THIS target does now (R16;
         publication R22, R35; Bob, K283). The signer is the verified signature's and the deliverer the control
         plane's stamp, each from its one source (R12). */
      return this.publication.commitEdition({
        bundleId, bundleSha, ...(isWhole(edition) ? { edition } : {}), title, completeness,
        strength, memberCarriesBlocks, group, edges, shas, attestorKey, attestorMember: attestorMember ?? null,
        gateVersion, sigArmored, deliveredBy: deliveredBy ?? null, at: stampInstant("millisecond") });
    });
  }

  /* ---- R9: C-2.8's case-member arm, registered with promotion (a check before the write) and record-core (audit) ----
     A replay re-states the record's own past verbatim and is exempt, as every registered check is. The refusal
     names each finding with its check. */
  /** @param {StepContext | null | undefined} c
   *  @returns {(RowRefusal & {findings: {check: string, detail: string, repairs?: string[]}[]}) | null} */
  check(c) {
    if (!c || c.replay || (c.pkg && c.pkg.replay)) return null;
    const md = isList(c.files) ? c.files.find((f) => f && f.path === "bundle.md") : null;
    if (!md || typeof md.text !== "string") return null;
    /** @type {FrontMap | null} */
    let fm = null;
    try { fm = parseFrontmatter(md.text).data; } catch { fm = null; }
    /** @type {CaseFinding[]} case-catalogue's C-2.8 findings that are errors */
    const errs = caseMemberFindings(fm).filter(/** @param {CaseFinding} x */ (x) => x.severity === "error");
    if (!errs.length) return null;
    return { ok: false, reason: "CASE_MEMBER_REFUSED", ...rowOf("CASE_MEMBER_REFUSED"),
             detail: localize("ratification.index.this_documents_bytes_claim_to", "this document's bytes claim to be a published case member (a frozen published_strength block) and do not carry what a case member must carry. Nothing was written."),
             findings: errs.map((x) => ({ check: x.check, detail: x.message, ...(x.repairs ? { repairs: x.repairs } : {}) })) };
  }

  /** R9: the audit check (record-core R59) over one image: every case-member finding of its bundle.md. */
  /** @param {AuditImage} image @returns {AuditFinding[]} */
  audit(image) { return caseMemberImageFindings(image, parseFrontmatter); }

  /** R20–R27: the bulk release of a selection from collected to verified (`./release.mjs`). */
  /** @param {ReleaseArgs} [a] @returns {ReleaseAnswer} */
  release(a) {
    const self = this;   /* contradiction is reached only when a member is examined that far (R22) */
    return release({ sql: this.sql, promotion: this.promotion, retrieval: this.retrieval,
                     get contradiction() { return self.contradiction; } }, a);
  }

  /** R34: R22's examination of one document, as `capture`'s `batch-examination` reader (its R78) reads it. */
  /** @param {string} id @returns {Examination} */
  examine(id) {
    const self = this;
    const x = examineMember({ sql: this.sql, get contradiction() { return self.contradiction; } }, id);
    return x ? { eligible: false, class: x.class, reason: x.reason } : { eligible: true };
  }

  /** R28–R31, R33: the bulk retirement of a selection from verified (`./retire.mjs`). */
  /** @param {RetireArgs} [a] @returns {RetireAnswer} */
  retire(a) {
    return retire({ sql: this.sql, promotion: this.promotion, retrieval: this.retrieval,
                    connections: this.connections }, a);
  }
}

/* R39: the materials publication's commit (its R57) or `heldMaterialsOf` answers held outside the record's inline text,
   as `{sha, held}`, from a list or `{materials}`: `evidence` (only in the evidence store) and `derived` (an obscured
   copy, case-carriage R1, R11; T37); anything else is none. */
/** @type {ReadonlySet<unknown>} */
const COPIED_HOLDS = new Set(["evidence", "derived"]);
/** @param {HeldMaterials} x @returns {CopiedMaterial[]} */
const copiedMaterials = (x) => (isList(x) ? x : isList(x?.materials) ? x.materials : [])
  .filter(/** @param {MaterialRead} m @returns {m is {sha: string, held: string}} */ (m) => !!m && COPIED_HOLDS.has(m.held)
    && typeof m.sha === "string").map((m) => ({ sha: m.sha, held: m.held }));

/* R52: a sitting's members as handed to the store half, each `publish`'s arguments; anything else is none. */
/** @param {unknown} members @returns {FindingCommitArgs[]} */
const sittingOf = (members) => (isList(members) ? members.filter(isArgs) : []);

/* A store read through this host's own door (`worker.stub`), read as the control plane's chokepoint reads it. */
/** @param {DoStub} stub @returns {(path: string, init?: AskInit) => Promise<ReuseRead>} */
const askDoor = (stub) => async (path, init) => {
  try {
    const res = await stub.fetch(path, init);
    const out = res && typeof res.json === "function" ? await res.json() : res;
    return out && typeof out === "object" && okOf(out) === true && "result" in out ? { answered: true, result: out.result }
      : out && typeof out === "object" && !("ok" in out) ? { answered: true, result: out } : { answered: false };
  } catch { return { answered: false }; }
};

/** @type {WeakMap<RatificationHost, Ratification>} */
const instances = new WeakMap();

/* record-core R70 (K783): the tables whose opaque ids the case mint site's `taken` reads, named by this module for the
   ledger's seed (publication registers its own two, `published_cases` and `published_case_members`). */
const MINT_SEED = Object.freeze([Object.freeze(["CASE", "cases", "case_id"]),
                                 Object.freeze(["CASE", "case_documents", "case_id"])]);

/** K61: the one instance per host, created on the first call with `deps`. It registers the case-document catalogue
 *  with promotion (its R47; R8 here), R22's examination as capture's `batch-examination` reader (its R78; R34 here),
 *  C-2.8's case-member arm as a promotion check and an audit check (R9), and its mint-ledger seed sources with record-core (its R70); a refused seed registration is a wiring fault and throws,
 *  rather than leave the ledger blind to the case ids. */
/** @param {RatificationHost} host @param {RatificationFactoryDeps | null} [deps] @returns {Ratification} */
export function ratificationOf(host, deps) {
  let r = instances.get(host);
  if (!r) {
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host, { record, membership });
    /* the instance made here, which `r` holds from now on (a const, so the registrations below read it as made) */
    const made = new Ratification({ ...d, host, storage, record, membership, promotion });
    r = made;
    instances.set(host, made);
    promotion.registerCaseCatalogue("ratification", checkCaseDocument);
    /* R34: R22's own examination, registered once as capture's `batch-examination` reader (its R78). */
    /* unstated: waits on capture stating a slot's reader by its slot (its `BatchExamination`, called with a document id
       alone), where `registerReader` states every reader as `ReaderFn`, called with an id or a captured-for query */
    (d.capture || captureOf(host)).registerReader("batch-examination", "ratification",
      unstated(/** @param {string} id */ (id) => made.examine(id)));
    promotion.registerStep("ratification", { check: (c) => made.check(c) });
    record.registerAuditCheck("ratification", (image) => made.audit(image));
    /* R43 (DEC-147; N823): this module creates `publish-schedule` and registers R42 once as the one publisher of a
       waiting edition (its R2). */
    made.publishSchedule.registerScheduledPublisher({ publishScheduled: (entry, now) => made.publishScheduled(entry, now) });
    const seeded = record.registerMintSeed("ratification", MINT_SEED.map((x) => [...x]));
    if (seeded && seeded.ok === false)
      throw new Error(`ratification: record-core refused its mint seed: ${seeded.reason}`);
  }
  return r;
}

/** R32: the module's store-half ops (K3), spread into the plane's op map (`plane/store.mjs`): `gatefacts` (R7), `ratifygate` (R4's
 *  gate, N417), `casegate` (R2's gate), `caseratify` (R3), `publishat` (R40), `casetestimony` (R35), `caseapproval` (R49)
 *  and `publish` (R5), the internal hops of the two ceremonies,
 *  `release` (R20–R27) and `retire` (R28–R31), whose own fields (`handle`, `acknowledgment`, `mitigation`, `reason`) are
 *  the body's when it states them, else the query's (R51). `viewer`, and release's and retire's `owner` and `author`, are
 *  the control plane's stamps, read from the query, never from the body. `casegate`'s grant digest `secretSha` is the one
 *  exception: read from the internal request's body only, where the control plane sets it after removing any a caller
 *  sent; a `secretSha` in the query is never read (N761; K2129, K2175). */
/** @param {Ratification} r @param {URL} url @param {unknown} body the internal request's body, as JSON read it
 *  @returns {RatificationArms} */
export function ratificationOps(r, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  /* the request of an op this module serves, decoded here as its own door (ARCH: unknown values, case 1) */
  const b = /** @type {OpBody} */ (body && typeof body === "object" ? body : {});
  /* R51 (T47; N988): an act's own field, the body's when the body states it as a string, else the query's; never a stamp. */
  /** @param {"handle" | "acknowledgment" | "mitigation" | "reason"} k @returns {string | null} */
  const act = (k) => (typeof b[k] === "string" ? b[k] : q(k));
  return {
    gatefacts: () => r.gateFacts(q("id"), q("viewer") ?? null),
    /* R52 / R60 (fix round 10): a sitting's members are gated in one call, `{members: [gate body, ...]}`, each answered as its own
       body would be, in the sitting's order; a single body is answered as before. */
    ratifygate: async () => (isList(b.members)
      ? { members: await Promise.all(b.members.map((m) => r.ratifyGate(m))) }
      : r.ratifyGate(b)),
    casegate: () => r.caseGate({ caseId: b.caseId ?? q("case"), edition: Number(b.edition ?? q("edition")),
                                 docSha: b.docSha ?? q("docSha"), viewer: q("viewer") ?? null,
                                 secretSha: typeof b.secretSha === "string" && b.secretSha ? b.secretSha : null }),
    caseratify: () => r.ratifyCaseDocument(b),
    publishat: () => r.publishAt(b),
    casetestimony: () => r.caseTestimony(b),
    caseapproval: () => r.caseApproval(b),
    publish: () => r.publish(b),
    release: () => r.release({ handle: act("handle"), acknowledgment: act("acknowledgment"),
                               mitigation: act("mitigation"), viewer: q("viewer"), owner: q("owner"), author: q("author") }),
    retire: () => r.retire({ handle: act("handle"), reason: act("reason"), viewer: q("viewer"), owner: q("owner"),
                             author: q("author") }),
  };
}

/* R53 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/** R53, R54: one op's declaration (op-declarations R80, op-grades R49). @typedef {{classes: string[],
 *  machineClasses?: string[], mutating: boolean, weight: string, description: string,
 *  fields: {accepts: string[], requires: string[]}}} DeclaredOp */
/** @type {Readonly<{release: DeclaredOp, retire: DeclaredOp, caseratify: DeclaredOp, publishat: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  release: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: "act.release.does",
    fields: { accepts: ["handle","acknowledgment","mitigation"], requires: ["handle","acknowledgment","mitigation"] } },
  retire: { classes: ["admin","member","probe"], mutating: true, weight: "terminal", description: "act.retire.does",
    fields: { accepts: ["handle","reason"], requires: ["handle","reason"] } },
  /* R54 (T51; K4206): the case ceremony's door op, its Worker half (`caseRatifyOp`) and its store half (`caseratify`). Its
     `publish` is case-authoring's (its own row, the state act); this module's `publish` arm is the store's internal committer. */
  caseratify: { classes: ["admin","member","probe"], mutating: true, weight: "attested", description: "act.caseratify.does",
    fields: { accepts: ["caseId","edition","expectedSha","sig","members"], requires: ["caseId","edition","expectedSha","sig"] } },
  /* R53 (K5196; BOB's B23): `publishat`, the case ceremony's "Publish at…" door op (R40), served here and sent by the screens. Its
     class, weight and description are op-declarations' and op-grades' rows (weight `irreversible`), its fields are the caseratify
     payload plus `at`, which `publishat` requires. */
  publishat: { classes: ["admin","member","probe"], machineClasses: [], mutating: true, weight: "irreversible", description: localize("ratification.declared.publishat", "case-directed: keyed by a case edition (case, edition), reached from the publication ceremony's last step; signs now and publishes at the set time only if every check passes again then"),
    fields: { accepts: ["caseId","edition","expectedSha","sig","members","at"], requires: ["caseId","edition","expectedSha","sig","at"] } },
});
