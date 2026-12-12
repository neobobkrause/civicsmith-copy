/* consequences — what a breach did, and to whom (requirements: `build/requirements/consequences.md`; Bob's ruling K12;
 * Roadmap v5 §5 Operational Principle 6; Functional Architecture v3 Layer 2 Function 4 and Layer 3 Function 5).
 *
 * For one standard's noncompliant outcome of a live determination (`conformance`), a PART records who or what is
 * affected (a class, a fund, a program, a service, a body, or a person a document names, R10, R16), the measure and the
 * period, in one of three states that are never composed (R11): COMPUTED, `calc-grammar`'s exact arithmetic over the
 * figures the cited passages hold, money facts and calculation outputs, graded by the weakest operand (R2, DEC-21);
 * every value is an exact decimal, never a floating-point number (Terms; C:A-11: this module holds no parser);
 * ASSESSED, a member's stated value with a rationale and
 * what it rests on (R3); UNDETERMINED, with why, never read as zero (R4). That the harm follows from the act is a
 * finding: a part names the inquiry that concluded it, or its causation is `unproven`, stated and never refused or
 * graded low (R5, R12; DEC-14's discipline, applied to the government's act); a part whose measure is zero claims no
 * harm, and its causation is `not_applicable` (R5, N257). A part is never edited: a revision is a
 * successor (R6). A member records each part addressed or not, with evidence (R9), which `escalation` reads.
 * Significance is not here (K12): no answer carries a significance, severity, priority or score (R11).
 *
 * T45 (N855 6c; v0.2 §3, rules 1, 16, 17): an `addressed` statement is reasoned, may carry plain words and never a
 * percentage (R9); no new part is recorded on a void determination (R1, conformance R33). This module also holds the
 * SUCCESS RECORD (R17–R21): a member's statement of what changed and when, on evidence, with figures computed as R2
 * computes a part, a sequence that is never a cause, and a cause only on evidence other than the group's own act (the
 * reader `actions` registers, R19). A success record is never a consequence part (R23). An outcome (a success, a harm
 * addressed, a cure) is carried into a case's next edition only through `case-inputs.carryOutcome` (R22; T47, N908).
 *
 * T46 (N911, R24): each success record is a `success_record` record object (`SUC-`, record-grammar R59), promoted through
 * `promotion` with history, audit and export as a part is (R14); one held in this module's rows before T46 is promoted at
 * creation with its id, fields, author and time unchanged. (N913, R25) Seventeen refusal rows and R19's two sentences
 * read `words.json`'s words by key (`./checks.mjs`, `CONSEQUENCES_WORDS`).
 *
 * A new module (layer 9): no `from`, nothing moved. REACHED as `consequencesModule(host, deps)` (K171 (17)): one instance
 * per host (the Durable Object's `ctx`), created on the first call with `deps`, returned to every later caller. At
 * creation it creates its tables and declares them to record-core's purge (R13, K23). Each part is also a `CONS-`
 * record object promoted through `promotion` (R14), so it has history, audit and export like a finding.
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record, membership, promotion   layer 2: `allocId`, `transact`, `declarePurge`, `head`, `readFile`, `bundleInfo`;
 *                                   `sight`, `inSight`, `projectAuthority`; `promote`.
 *   conformance    `determinationRead` (conformance R9; R1 here); default `conformanceOf(host)`. With neither a host nor
 *                  a `conformance`, every determination reads as absent (fail closed). Its module-level
 *                  `noSuchDetermination` and `determinationSuperseded` (its R19, R20) answer those two conditions
 *                  (R1, R7, R9; N309): this module mints neither code.
 *   content        `contentRow` (R2's operands, R9's evidence, R10's passage), `passageNotice` (R8).
 *   passageText    `(contentId) → text | null`, the passage an operand's figure is read from (R2); default
 *                  `content.passageText` (content R46), whose null is "held in a form not read" (R4).
 *   provenance     `captureGrade` (R2, K171 (8)).
 *   inquiry        `supersededBy`, `stateHistory` (R5, R8).
 *   strength       `inquiryStrength` (R5).
 *   money          `readFact` (R2's money operands and their grade; R15's sight), `summable` (R2: a total across
 *                  money facts it refuses is refused by its code); default `moneyOf(host)`.
 *   calculations   `calcStatusOf` and `gradeFactsOf` (its R31, R30; N576): whether a calculation operand is held
 *                  and visible to the author or viewer, and the capture axis of its grade facts (R2, R15); `read` (R2's
 *                  calculation outputs, named by calculation and result key); default `calculationsOf(host)`. Its
 *                  `read` answers a promise, so an act naming a calculation operand the author may see answers one
 *                  too; every other act and every read stays synchronous.
 *   entities       `readEntity` (R10: the person entity, its label and aliases); default `entitiesOf(host)`.
 *   people         `sourceLinkSight(person)` (its R34; N600): the source↔person link's sight, null when no link is
 *                  held (R10, R16); default `peopleOf(host)`.
 *   basisVersions  `conclusionOf` (its R22; R27): whether the project the determination is in has concluded a causation inquiry,
 *                  which leaves the question's own state `open` (its R18); default `basisVersionsOf(host)`.
 *   caseInputs     `carryOutcome` (its R9; R22): the one instance for the host, `caseInputsOf(host)` (its R16), unless
 *                  given (T47, N908: `case-authoring` R71 before). (T45) conformance's
 *                  `determinationVoided`, `curesOf` (its R33, R37; R1, R22); civil-time's `isCalendarDate`, `parseEdtf`
 *                  (R17); membership's `noSuchProject`, `listenerRefusal` (R17, R19).
 *   now            the clock for the instants it writes, an ISO string (default: the wall clock, to the second).
 *
 * READ CONTRACTS it joins in its own SQL: none. Its own tables are `./schema.mjs`. */

import { recordOf, stampInstant, instantOrder, mintExhausted } from "../record-core/index.mjs";
import { membershipOf, noSuchProject, listenerRefusal } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { contentOf } from "../content/index.mjs";
import { inquiryOf } from "../inquiry/index.mjs";
import { strengthOf } from "../strength/index.mjs";
import { conformanceOf, noSuchDetermination, determinationSuperseded, determinationVoided } from "../conformance/index.mjs";
import { moneyOf } from "../money/index.mjs";
import { calculationsOf } from "../calculations/index.mjs";
import { entitiesOf } from "../entities/index.mjs";
import { peopleOf } from "../people/index.mjs";
import { caseInputsOf } from "../case-inputs/index.mjs";
import { basisVersionsOf } from "../basis-versions/index.mjs";
import { isMachineIdentity, MACHINE_CLASS_PREFIX } from "../record-grammar/actors.mjs";
import { normalizeType } from "../record-grammar/types.mjs";
import { isCalendarDate, parseEdtf } from "../civil-time/index.mjs";
import { BASIS_GRADES } from "../record-grammar/grades.mjs";
import { OPS, RATIO_ROUNDING, exactOf, isZero, order, readFigure, passageHolds, compute, measureOfFigure,
         addMeasures } from "./measures.mjs";
import { CONSEQUENCES_TABLES, migrateConsequences } from "./schema.mjs";
import { CONSEQUENCES_CHECKS, consequencesWords } from "./checks.mjs";
import { word, localize } from "../setup-words/index.mjs";

export { OPS, RATIO_ROUNDING, exactOf } from "./measures.mjs";
export { CONSEQUENCES_SCHEMA, CONSEQUENCES_TABLES } from "./schema.mjs";
export { CONSEQUENCES_CHECKS, CONSEQUENCES_WORDS, consequencesWords } from "./checks.mjs";

/** @import { RecordCore, RecordContext, SqlHandle, Row, TableEntry, MintExhausted } from "../record-core/index.mjs" */
/** @import { Membership, StoreContext } from "../membership/index.mjs" */
/** @import { PromoteAnswer } from "../promotion/index.mjs" */
/** @import { ProvenanceService } from "../provenance/index.mjs" */
/** @import { Content, ContentHost } from "../content/index.mjs" */
/** @import { Inquiry, InquiryHost } from "../inquiry/index.mjs" */
/** @import { Strength, RedactedAxis } from "../strength/index.mjs" */
/** @import { LegEarningHost } from "../leg-earning/index.mjs" */
/** @import { Money, Ctx as MoneyHost } from "../money/index.mjs" */
/** @import { Calculations, CalcHost } from "../calculations/index.mjs" */
/** @import { Entities, EntitiesHost, EntityView, ReadEntityAnswer } from "../entities/index.mjs" */
/** @import { BasisVersions, BasisVersionsHost } from "../basis-versions/index.mjs" */
/** @import { Figure, Precision, Mode } from "../calc-grammar/decimal.mjs" */
/** @import { ConsequencesCode, CheckRow } from "./checks.mjs" */
/** @import { FigureMeasure, FigureRange, Op } from "./measures.mjs" */

/* ===================================================================== *
 * THE MODULE'S SHARED KINDS
 * ===================================================================== */

/* ---- what a caller hands in (own channel: an op's body, or an argument of an act; each read by this module's own
   guards) ---- */

/** A value a caller hands in, as JSON carries it through the door; a member it leaves out reads undefined.
 *  @typedef {string | number | boolean | null | undefined | GivenList | GivenRecord} Given */
/** @typedef {Given[]} GivenList */
/** @typedef {{ readonly [key: string]: Given }} GivenRecord */
/** Who reads: the control plane's stamp (`member:<id>`, `admin`, or a machine's identity); null or absent is an
 *  internal caller, read as `INTERNAL` where an answer needs one. @typedef {string | null | undefined} Viewer */
/** Who acts: the control plane's stamp of the author; a member's `member:<id>`, else a machine (R2, R3).
 *  @typedef {string | null | undefined} Author */

/* ---- the terms (R1, R10) ---- */

/** Terms: what kind of affected (one of `AFFECTED_KINDS`). @typedef {"class" | "fund" | "program" | "service" | "body" | "person" | "other"} AffectedKind */
/** R1: an office, the role and the body it belongs to. @typedef {{ role: string, body: string }} Office */
/** R10: a person a document names: the person entity and the content naming them (null where not given).
 *  @typedef {{ entity: string | null, named_in: string | null }} AffectedPerson */
/** R1, R10: who or what is affected, canonical (`checkAffected`): its kind (lower-cased, one of `AFFECTED_KINDS`),
 *  description, an office, and a person on kind `person` alone.
 *  @typedef {{ kind: string, description: string, role?: Office, person?: AffectedPerson }} Affected */
/** R1: a measure's range, two exact decimal strings, low not above high. @typedef {{ low: string, high: string }} MeasureRange */
/** R1: a measure, canonical (`checkMeasure`): its unit (one of `UNITS`), a currency code on money alone, and a value or a
 *  range as exact decimal strings ("-1200.50"), never a floating-point number; which of the two a state needs is
 *  R2–R4's, so both are optional here.
 *  @typedef {{ unit: string, currency?: string, value?: string, range?: MeasureRange }} Measure */
/** A measure as a part's row holds it (own channel): one recorded before T33 may hold numbers (R6: never rewritten),
 *  which `measureAsHeld` reads as exact decimal strings.
 *  @typedef {{ unit: string, currency?: string, value?: string | number | null,
 *    range?: { low: string | number, high: string | number } | null }} StoredMeasure */
/** R1: a period, two dates (or instants), `from` not after `to`. @typedef {{ from: string, to: string }} Period */

/* ---- the basis (R2–R4) ---- */

/** R2: one operand as given: a figure in a cited passage (`{content, figure}`), a money fact (`{money}`), or a
 *  calculation's result named by its key (`{calculation, key}`).
 *  @typedef {{ content: string, figure: string | null } | { money: string } | { calculation: string, key: string }} OperandGiven */
/** R2: what an operand is (one of `OPERAND_KINDS`). @typedef {"content" | "money" | "calculation"} OperandKind */
/** R2: an operand as `operandOf` reads it: its kind, its id, a content operand's figure, a calculation's result key.
 *  @typedef {{ kind: OperandKind, ref: string, figure?: string | null, key?: string }} Operand */
/** R2: a computation as given: its operation and its operands. @typedef {{ op: string, operands: OperandGiven[] }} Computation */
/** R3: an assessment as a revision carries it: its rationale and what it rests on. @typedef {{ rationale: string | null, rests_on: Given }} Assessment */
/** R4: an undetermined part as a revision carries it: its reason code. @typedef {{ why: string | null }} UndeterminedBasis */
/** R2–R4: a part's basis as a revision carries it from its row. @typedef {Computation | Assessment | UndeterminedBasis} Basis */
/** R2: an operand as its row stores it and a part's answer holds it (`#readOperand`'s, less `ok`, `fig` and `lacking`):
 *  its grade, route and basis as read when recorded, its exact value as calc-grammar read it.
 *  @typedef {{ kind: OperandKind, ref: string, key?: string, figure?: string | null, capture_sha?: string | null,
 *    grade: string | null, route: string | null, determined: boolean, basis: string | null, exact?: FigureMeasure }} StoredOperand */
/** R2 (`RATIO_ROUNDING`): a ratio's stated rounding. @typedef {Readonly<{ places: number, mode: Mode }>} RatioRounding */
/** R18: a figure computed in figure mode (`#computation`, no measure): computed, with its value as calc-grammar gives it
 *  and the weakest operand's grade, or undetermined with why.
 *  @typedef {{ ok: true, state: "computed", op: string, operands: StoredOperand[], figure: FigureMeasure,
 *      grade: string | null, gradeWhy: string, rounding: RatioRounding | null }
 *    | { ok: true, state: "undetermined", op: string, operands: StoredOperand[], undeterminedCode: string,
 *      undeterminedWhy: string }} FigureComputed */

/* ---- causation (R5, R12) ---- */

/** R5: what a part's causation was when recorded: established (a concluded inquiry the reader may see), unproven, or
 *  not applicable (a zero measure, N257). @typedef {"established" | "unproven" | "not_applicable"} CausationState */
/** R5: a part's causation as recorded: its state, the inquiry named (or null), and the words.
 *  @typedef {{ state: CausationState, inquiry: string | null, why: string }} Causation */
/** R5, DEC-44: a causation inquiry's strength, per axis, never composed, as strength answers its axes (each as strength
 *  states it, or null where strength gave none).
 *  @typedef {{ capture: RedactedAxis | null, connection: RedactedAxis | null, testimony: RedactedAxis | null, says: string }} CausationStrength */
/** R5, R15: a part's causation as answered: its state; the inquiry, words and strength only to a viewer who may see the
 *  inquiry. @typedef {{ state: string, inquiry?: string | null, why?: string, strength?: CausationStrength }} CausationAnswer */

/* ---- answers ---- */

/** DEC-49: a refusal this module answers: its code (twice: `reason` and `code`), its C-114 row and the member's
 *  translation where the code is this module's own (`refuse`; a code of an owner R2 answers by, `foreignRefusal`, has
 *  none), the sentence, and the members that name what was refused.
 *  @typedef {{ readonly ok: false, readonly reason: string, readonly code: string, readonly check?: string,
 *    readonly translation?: string, readonly detail: string, readonly [extra: string]: Given }} Refusal */
/** The members a refusal adds beside its code and sentence. @typedef {{ readonly [extra: string]: Given }} RefusalExtra */
/** R1: an affected, checked. @typedef {{ ok: true, affected: Affected } | Refusal} AffectedChecked */
/** R1: a measure, checked: null when none was given. @typedef {{ ok: true, measure: Measure | null } | Refusal} MeasureChecked */
/** R1: a period, checked. @typedef {{ ok: true, period: Period } | Refusal} PeriodChecked */
/** R2, R15: one operand as a part's answer shows it: as given, with its exact value, its capture (a content
 *  operand's) and its grade as recorded.
 *  @typedef {OperandGiven & { kind: string, value?: Given, range?: Given, precision?: Given, capture?: string | null,
 *    grade: string | null, route: string | null, determined: boolean }} OperandAnswer */
/** R9: a part's latest addressed record as answered, or `never_assessed`.
 *  @typedef {{ state: string, evidence: Given[], reason: string, words?: GivenList, by: string, at: string }
 *    | { state: "never_assessed", says: string }} AddressedAnswer */
/** R8: one cause a part's basis changed since it was recorded (a notice, never a recomputation).
 *  @typedef {{ cause: "newer_capture" | "causation_superseded" | "causation_reopened", operand?: number, why: string }} BasisChange */
/** R2–R5, R7–R9, R12, R15, R16: one part as `#answer` builds it for one viewer. A person withheld (R16) is
 *  `{kind: "person"}` alone; `out_of_view: true` says only that something was withheld.
 *  @typedef {{ id: string, determination: string, standard: string, project: string | null, affected: Given,
 *    measure: Measure | null, period: Given, state: string, author: string | null, at: string,
 *    supersedes: string | null, reason: string | null, superseded_by: string | null,
 *    computation?: { op: string | null, operands: OperandAnswer[], precision?: Given, rounding?: Given, says: string },
 *    grade?: { grade: string | null, determined: boolean, why: string | null },
 *    label?: { machine_work: boolean, says: string },
 *    assessment?: { by: string, at: string, rationale: string | null, rests_on: Given[], says: string },
 *    undetermined?: { code: string | null, why: string | null, says: string },
 *    causation: CausationAnswer, addressed: AddressedAnswer, basis_changed?: BasisChange[], out_of_view?: true }} PartAnswer */
/** R18: one figure of a success record as answered (`figureAnswer`): its label, its computation as given, its operands
 *  with their grades, and its value or why it is undetermined, labelled as whose work it is.
 *  @typedef {{ label: string, basis: { op: string, operands: OperandGiven[] }, op: string, operands: GivenRecord[],
 *    label_says: { machine_work: boolean, says: string }, state: "computed" | "undetermined",
 *    undetermined?: { code: string, why: string, says: string }, value?: string | undefined, range?: FigureRange,
 *    precision?: Precision, currency?: string, rounding?: RatioRounding,
 *    grade?: { grade: string | null, determined: boolean, why: string }, says?: string }} FigureAnswer */
/** R22: one carry of a record into a case's next edition, as answered. @typedef {{ carried: string, kind: string, case: string, by: string, at: string }} CarryAnswer */
/** R17–R22: a success record as `#successAnswer` builds it for one viewer (R15: what it may not see leaves its lists).
 *  @typedef {{ id: string, project: string, matter: Given, statement: string, changed_on: string, evidence: Given[],
 *    figures: GivenRecord[], sequence: { text: string, key: string, says: string } | null,
 *    cause: { statement: Given, evidence: Given[] } | null, cause_key?: string, cause_says?: string, author: string,
 *    at: string, supersedes: string | null, reason: string | null, superseded_by: string | null, live: boolean,
 *    carries: CarryAnswer[], out_of_view?: true }} SuccessAnswer */
/** R2, R6: an operand as `operandAsGiven` reads it: a stored row (`OperandRow`, a content operand before T33) or one
 *  read (`StoredOperand`). @typedef {{ kind?: string | null, ref?: string, content_id?: string, figure?: string | null,
 *    key?: string, result_key?: string | null }} OperandHeld */
/** R17, R24: a success record's fields as its row holds them, or as `#successLand` writes them (its author as stamped).
 *  @typedef {{ id: string, project: string, matter: string | null, statement: string, changed_on: string,
 *    evidence: string, figures: string, sequence: string | null, cause: string | null, author: string | null,
 *    at: string, supersedes: string | null, reason: string | null }} SuccessFields */
/** R1–R6, R14: a part as `#land` writes it, with the fields its basis adds to its document (`doc`): the part's
 *  document and title are made from it (`partDoc`, `titleOf`).
 *  @typedef {{ determination: string, standard: Given, project: Given, affected: Affected, measure: Measure | null,
 *    period: Period, state: string, causation: Causation, author: string, machine: boolean, at: string,
 *    supersedes: string | null, reason: string | null, readonly [doc: string]: Given }} PartDraft */
/** R22: an outcome as case-inputs' `carryOutcome` takes it: a passage cited by its content id, a finding by its id.
 *  @typedef {{ kind: "passage" | "finding", ref: string }} Cite */

/* ---- this module's own rows (own channel: each read back as its table holds it, `./schema.mjs`) ---- */

/** R1–R6, R14: a `consequence_parts` row.
 *  @typedef {{ bundle_id: string, determination: string, standard: string, project: string | null, affected: string,
 *    measure: string | null, period: string, state: string, op: string | null, value: string | null,
 *    grade: string | null, grade_why: string | null, rationale: string | null, rests_on: string | null,
 *    undetermined_code: string | null, undetermined_why: string | null, causation: string | null,
 *    causation_state: string, causation_why: string, machine: number, author: string, at: string,
 *    supersedes: string | null, reason: string | null }} PartRow */
/** R2: a `consequence_operands` row (`kind`, `result_key` and `exact` null on a row before T33; `number` only there).
 *  @typedef {{ part_id: string, ord: number, content_id: string, figure: string | null, number: number | null,
 *    capture_sha: string | null, grade: string | null, route: string | null, determined: number, basis: string | null,
 *    kind: string | null, result_key: string | null, exact: string | null }} OperandRow */
/** R9: a `consequence_addressed` row (`words` null on a row before T45).
 *  @typedef {{ seq: number, part_id: string, state: string, evidence: string, reason: string, author: string,
 *    at: string, words: string | null }} AddressedRow */
/** R17–R21: a `success_records` row. @typedef {SuccessFields & { author: string }} SuccessRow */
/** R22: a `consequence_carries` row.
 *  @typedef {{ seq: number, record_id: string, kind: string, ref: string | null, case_id: string, outcome: string,
 *    by: string, at: string }} CarryRow */

/* ---- the modules this one reaches (`deps`) ---- */

/** The store's SQL and the storage that holds it (a Durable Object's, or a test's stand-in). @typedef {{ sql: SqlHandle }} ConsequencesStorage */
/** What this module calls of promotion (its R1): `promote`. @typedef {{ readonly promote: (pkg: unknown) => PromoteAnswer }} ConsequencesPromotion */
/** What this module reads of conformance (its R9, R37), whose answers conformance leaves unstated (its `[member]:
 *  unknown` kinds): each answer read by this module's guards. @typedef {{ determinationRead?: (args: { id: Given, viewer: string }) => unknown,
 *    curesOf?: (args: { determination: string, standard: string, viewer: string }) => unknown }} ConformanceReads */
/** What this module reads of people (its R34), which states no kinds of its own yet. @typedef {{ sourceLinkSight: (person: Given) => Given }} PeopleReads */
/** What this module calls of case-inputs (its R9): its answer read by this module's guards, a value of the request's
 *  own kinds or record-core's id mint's refusal (`MINT_EXHAUSTED`), which case-inputs' answer may be.
 *  @typedef {{ carryOutcome: (args: { case: Given, kind: string, text: Given, cites: Cite[], on: Given, by: string | null }) => Given | MintExhausted }} CaseInputsReads */
/** R2: the text of the passage a content id names: a string, `{text}`, or null for one held in a form not read.
 *  @typedef {(contentId: string) => Given} PassageTextReader */
/** R19: the reader of the group's own acts `actions` registers: the ids that are its acts. @typedef {(args: { ids: string[], viewer: string }) => Given} OwnActReader */
/** R19: the one registration of the own-act reader. @typedef {{ module: Given, fn: OwnActReader }} OwnActRegistration */
/** The host this module is reached on (K171 (17)): a Durable Object state, as this module and every module it makes on
 *  it read it. @typedef {RecordContext & StoreContext & ContentHost & InquiryHost & LegEarningHost & MoneyHost & CalcHost
 *    & EntitiesHost & BasisVersionsHost & { storage: ConsequencesStorage }} ConsequencesHost */
/** The modules this one reaches lazily, each given or made on the host on first use (`Consequences`' getters).
 *  @typedef {{ host: ConsequencesHost | null, conformance: ConformanceReads | null, content: Content | null,
 *    provenance: ProvenanceService | null, inquiry: Inquiry | null, strength: Strength | null, money: Money | null,
 *    calculations: Calculations | null, entities: Entities | null, people: PeopleReads | null,
 *    caseInputs: CaseInputsReads | null, basisVersions: BasisVersions | null,
 *    passageText: PassageTextReader | null }} HeldDeps */
/** What `Consequences` takes: the store and layer 2's modules, and each module it reaches, given (a test's own) or
 *  made on `host` on first use; `now` the clock for the instants it writes.
 *  @typedef {{ storage: ConsequencesStorage, record: RecordCore, membership: Membership, promotion: ConsequencesPromotion,
 *    host?: ConsequencesHost | null, conformance?: ConformanceReads | null, content?: Content | null,
 *    provenance?: ProvenanceService | null, inquiry?: Inquiry | null, strength?: Strength | null, money?: Money | null,
 *    calculations?: Calculations | null, entities?: Entities | null, people?: PeopleReads | null,
 *    caseInputs?: CaseInputsReads | null, basisVersions?: BasisVersions | null,
 *    passageText?: PassageTextReader | null, now?: (() => string) | null }} ConsequencesDeps */
/** What `consequencesModule` takes beside the host: any of `ConsequencesDeps`, the rest made on the host.
 *  @typedef {{ storage?: ConsequencesStorage, record?: RecordCore, membership?: Membership,
 *    promotion?: ConsequencesPromotion, conformance?: ConformanceReads | null, content?: Content | null,
 *    provenance?: ProvenanceService | null, inquiry?: Inquiry | null, strength?: Strength | null, money?: Money | null,
 *    calculations?: Calculations | null, entities?: Entities | null, people?: PeopleReads | null,
 *    caseInputs?: CaseInputsReads | null, basisVersions?: BasisVersions | null,
 *    passageText?: PassageTextReader | null, now?: (() => string) | null }} ModuleDeps */
/** R1: a determination as conformance's read answers it, through `#determination`: its project, its outcome for a
 *  standard, whether it is live and what supersedes it, and a void determination's causes (conformance R33).
 *  @typedef {{ id: string, project: Given, outcome: (std: Given) => Given, live: boolean, supersededBy: string | null,
 *    voided: GivenList | null }} DeterminationView */
/** R2, R15: whether a calculation is held and visible to the asker. @typedef {{ held: boolean, visible: boolean }} CalcSight */
/** K3: this module's ops, as entries of the plane's one route map, each answering its act's answer (or a promise of it).
 *  @typedef {{ consequencerecord: () => RecordAnswer | Promise<RecordAnswer>,
 *    consequencerevise: () => RecordAnswer | Promise<RecordAnswer>, consequence: () => { ok: true, part: PartAnswer } | Refusal,
 *    consequencesof: () => PartsAnswer, addressedrecord: () => AddressedRecorded, addressed: () => AddressedState,
 *    successrecord: () => SuccessRecorded | Promise<SuccessRecorded>, successrevise: () => SuccessRecorded | Promise<SuccessRecorded>,
 *    successread: () => { ok: true, success: SuccessAnswer } | Refusal, successrecords: () => SuccessPage,
 *    outcomecarry: () => Refusal | Given | MintExhausted }} ConsequencesOpMap */
/** R26: the ops this module declares. @typedef {Readonly<{ consequencerecord: DeclaredOp, consequencerevise: DeclaredOp,
 *    addressedrecord: DeclaredOp, successrecord: DeclaredOp }>} DeclaredOps */
/** R26: one declared op: its classes, weight, description and the fields its arm reads.
 *  @typedef {{ classes: string[], machineClasses?: string[], mutating: boolean, weight: string, description: string,
 *    fields: { accepts: string[], requires: string[] } }} DeclaredOp */

/** Terms: who or what is affected (R10: a person only as a document names them). @type {readonly AffectedKind[]} */
export const AFFECTED_KINDS = Object.freeze(["class", "fund", "program", "service", "body", "person", "other"]);
/** R2: what an operand is: a figure in a cited passage, a money fact, or a calculation's output. @type {readonly OperandKind[]} */
export const OPERAND_KINDS = Object.freeze(["content", "money", "calculation"]);
/** Terms: what a measure counts. @type {readonly string[]} */
export const UNITS = Object.freeze(["money", "benefits", "services", "time", "count"]);
/** Terms: the three states of a part, never composed (R11). @type {readonly string[]} */
export const PART_STATES = Object.freeze(["computed", "assessed", "undetermined"]);
/** R9: what a member records of a part. @type {readonly string[]} */
export const ADDRESSED_STATES = Object.freeze(["addressed", "not_addressed"]);
/** R4: why a part is undetermined (the requirement's three, and a computation the arithmetic cannot carry out), by
 *  reason code. @type {Readonly<Record<string, string>>} */
export const UNDETERMINED_WHY = Object.freeze({
  not_in_record: word("consequences.not_in_record"),
  form_not_read: word("consequences.form_not_read"),
  not_assessed: word("consequences.not_assessed"),
  not_computable: word("consequences.not_computable"),
});
/* R4: why a computation with no measure stated is undetermined (it names no operand, so R15 keeps it). */
const NO_UNIT = word("consequences.no_unit");
/** R3: the longest rationale an assessment carries. @type {number} */
export const RATIONALE_MAX = 2000;
/** R6: the longest reason a revision of a part carries (conformance R7's bound). @type {number} */
export const REASON_MAX = 500;
/** R9 (T45; v0.2 rule 17): the plain words an `addressed` statement may carry, at most `ADDRESSED_WORDS_MAX` distinct.
 *  @type {readonly string[]} */
export const ADDRESSED_WORDS = Object.freeze(["remedied", "mitigated", "compensated", "acknowledged", "cannot_be_undone"]);
/** R9 (T45): how many distinct plain words an `addressed` statement may carry. @type {number} */
export const ADDRESSED_WORDS_MAX = 5;
/** R9 (T45): the keys that would state redress as a figure, refused wherever they appear in a statement.
 *  @type {readonly string[]} */
export const REDRESS_FIGURE_KEYS = Object.freeze(["percent", "percentage", "share", "ratio", "score"]);
/** R9, R17, R19, R21 (T45): the longest reason or statement a member writes here. @type {number} */
export const STATEMENT_MAX = 2000;
/** R17 (T45): a success record's caps. @type {Readonly<{ evidence: number, figures: number, sequence: number }>} */
export const SUCCESS_LIMITS = Object.freeze({ evidence: 50, figures: 20, sequence: 1000 });
/** R20 (T45): the longest page of success records. @type {number} */
export const SUCCESS_PAGE_MAX = 200;
/** R22 (T45): what an outcome carried into a case's next edition is (case-inputs R9's kinds, `case-grammar`'s `OUTCOME_KINDS`).
 *  @type {Readonly<{ success: "success", addressed: "harm_addressed", cure: "cure" }>} */
/** @copyof case-grammar:OUTCOME_KINDS */
export const CARRY_KINDS = Object.freeze({ success: "success", addressed: "harm_addressed", cure: "cure" });
/** R19 (T45), R25 (T46): the keys of the sentences a success record's read answers beside its sequence and its absent
 *  cause; their words are `words.json`'s, read by key (`CONSEQUENCES_WORDS`). @type {string} */
export const SEQUENCE_NOT_CAUSE = "consequences.success.sequence_not_cause";
/** R19 (T45), R25 (T46): the key of the sentence answered for an absent cause. @type {string} */
export const CAUSE_NOT_STATED = "consequences.success.cause_not_stated";

/* A causation inquiry has concluded when its state is one of these (inquiry R1: `published` is read, never entered). */
/** @type {ReadonlySet<string | null | undefined>} */
const CONCLUDED = new Set(["concluded", "published"]);
/** The identity an internal caller (no viewer) reads as. @type {string} */
const INTERNAL = `${MACHINE_CLASS_PREFIX}admin`;

/** @param {unknown} v @returns {string | null} the trimmed string, or null for any other value or a blank one */
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** @param {unknown} v @returns {v is GivenRecord} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** A record another module answers `ok: false` with (one that states no kinds of its own yet), passed through unchanged.
 *  @typedef {{ readonly ok: false, readonly [extra: string]: Given }} ForeignRefused */
/** @param {GivenRecord} v @returns {v is ForeignRefused} */
const isRefused = (v) => v.ok === false;
/** @param {Given} v @returns {string} */
const q = (v) => JSON.stringify(v ?? null);
/** @param {Given} v @returns {string | null} */
const json = (v) => (v == null ? null : JSON.stringify(v));
/** Own channel (R2): a JSON column of this module's own rows, decoded. @param {string | null | undefined} s @returns {Given} */
const parse = (s) => { if (s == null) return null; try { return /** @type {Given} */ (JSON.parse(s)); } catch { return null; } };
/** @param {unknown} who @returns {boolean} */
const machine = (who) => !str(who) || isMachineIdentity(str(who));
/** @param {string} iso @returns {string} */
const second = (iso) => String(iso).replace(/\.\d+Z$/, "Z");
/** @param {unknown} t @returns {string} */
const fold = (t) => String(t).normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
/** @param {number} n @returns {string} */
const rand = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
const HEX64 = /^[0-9a-f]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

/** R10: an entity's live aliases, as entities' read answers them (`{alias, withdrawn}`).
 *  @param {EntityView} ent @returns {unknown[]} */
const aliasesOf = (ent) => (Array.isArray(ent.aliases) ? ent.aliases : [])
  .filter((a) => isObj(a) ? !a.withdrawn : typeof a === "string").map((a) => (isObj(a) ? a.alias : a));

/** DEC-49: every refusal carries its code, its C-114 row and the member's translation (`./checks.mjs`).
 *  @param {ConsequencesCode} code @param {string} detail @param {RefusalExtra} [extra] @returns {Refusal} */
function refuse(code, detail, extra = {}) {
  /** @type {CheckRow | undefined} */
  const row = CONSEQUENCES_CHECKS[code];
  return { ok: false, reason: code, code, ...(row ? { check: row.check, translation: row.translation } : {}), detail,
           ...extra };
}

/* One code, one site (K231): each refusal minted by more than one act of this module is minted by one helper here,
   and its row's `where` names that helper. `wrote` adds the sentence an act that writes ends its refusal with. */
const NOTHING = " Nothing was written.";

/** R6, R9, R13: no part answers to the id, or the reader may not see it: one answer.
 *  @param {Given} id @param {boolean} [wrote] @returns {Refusal} */
function noSuchPart(id, wrote = false) {
  return refuse("NO_SUCH_PART", localize("consequences.index.no_consequence_part_answers_to", "no consequence part answers to that id here; one you may not see is answered exactly as one that does not exist.{v1}", { v1: String(wrote ? NOTHING : "") }), { id: id ?? null });
}

/** R6, R9: the part has a successor, which carries the record forward.
 *  @param {string} id @param {string} next @returns {Refusal} */
function alreadySuperseded(id, next) {
  return refuse("ALREADY_SUPERSEDED", localize("consequences.index.id_has_been_revised_by", "{id} has been revised by {next}; act on that one.{NOTHING}", { id: String(id), next: String(next), NOTHING: String(NOTHING) }),
                { id, superseded_by: next });
}

/** R6: a revision's reason: null when it is stated and within `REASON_MAX` (an addressed record's is R9's own, T45).
 *  @param {Given} reason @returns {Refusal | null} */
function reasonRefusal(reason) {
  if (!str(reason)) return refuse("NO_REASON", localize("consequences.index.the_record_says_why", "the record says why.{NOTHING}", { NOTHING: String(NOTHING) }));
  if (/** @type {string} */ (reason).trim().length > REASON_MAX)
    return refuse("BAD_REASON", localize("consequences.index.a_reason_is_at_most", "a reason is at most {REASON_MAX} characters.{NOTHING}", { REASON_MAX: String(REASON_MAX), NOTHING: String(NOTHING) }));
  return null;
}

/** R2, R3: a basis this module cannot read as a computation, or an assessment's rests-on that is not a list.
 *  @param {string} why @param {RefusalExtra} [extra] @returns {Refusal} */
function basisUnreadable(why, extra = {}) {
  return refuse("BASIS_UNREADABLE", `${why}.${NOTHING}`, extra);
}

/** R2: a refusal R2 answers by its owner's code (calc-grammar's `UNIT_MISMATCH`; money's summation codes): the code
 *  and the owner's words stand, with this act's ending; no row of this module's is attached (DEC-49: the code is
 *  theirs).
 *  @param {string} code @param {unknown} why the owner's words @param {RefusalExtra} [extra] @returns {Refusal} */
function foreignRefusal(code, why, extra = {}) {
  return { ok: false, reason: code, code, detail: `${String(why ?? "").replace(/\.?\s*$/, "")}.${NOTHING}`, ...extra };
}

/** R9 (T45): the first key, anywhere in a statement, that states redress as a figure (`REDRESS_FIGURE_KEYS`, case
 *  folded); null when none.
 *  @param {Given} v @param {number} [depth] @returns {string | null} */
function redressFigureKey(v, depth = 0) {
  if (depth > 8 || v === null || typeof v !== "object") return null;
  for (const [k, x] of Object.entries(v)) {
    if (!Array.isArray(v) && REDRESS_FIGURE_KEYS.includes(String(k).toLowerCase())) return k;
    const inner = redressFigureKey(x, depth + 1);
    if (inner) return inner;
  }
  return null;
}

/* ===================================================================== *
 * THE TERMS, CHECKED (R1's shape refusals, R10). Pure.
 * ===================================================================== */

/** R1, R10: an affected is `{kind, description, role?, person?}`; answers the canonical form or a refusal. Its shape
 *  only: whether a person's entity is a person, and whether the passage names them, is the module's (`#checkPerson`).
 *  A role is an office, `{role, body}`; a `person` belongs to kind `person` alone, `{entity, named_in}` (R10).
 *  @param {Given} a @returns {AffectedChecked} */
export function checkAffected(a) {
  /** @type {GivenRecord} */
  const o = isObj(a) ? a : {};
  const kind = str(o.kind) ? /** @type {string} */ (o.kind).trim().toLowerCase() : null;
  /** @param {string} why */
  const unknown = (why) => refuse("AFFECTED_UNKNOWN_KIND", localize("consequences.index.kind_one_of", "{why}: kind one of {kinds}, with a description; an office is {role, body}, and a person {entity, named_in}. Nothing was written.", { why: String(why), kinds: String(AFFECTED_KINDS.join(", ")) }), { kind: kind ?? null });
  if (!isObj(a)) return unknown(localize("consequences.index.an_affected_is_kind", "an affected is {kind, description, role?, person?}"));
  if (!kind || !/** @type {readonly string[]} */ (AFFECTED_KINDS).includes(kind)) return unknown(localize("consequences.index.is_not_a_kind_of_affected", "{kind} is not a kind of affected", { kind: `"${String(o.kind ?? "")}"` }));
  if (!str(o.description)) return unknown(localize("consequences.index.an_affected_is_described", "an affected is described"));
  if (o.role != null && (!isObj(o.role) || !str(o.role.role) || !str(o.role.body)))
    return unknown(localize("consequences.index.a_role_is_an_office", "a role is an office, {role, body}: the office and the body it belongs to"));
  if (o.person != null && kind !== "person") return unknown(localize("consequences.index.a_person_is_named_only", 'a person is named only on kind "person", and this is {kind}', { kind: String(kind) }));
  /* Own channel (case 4): the office and the description, checked above. */
  const given = /** @type {{ role: Office, description: string }} */ (o);
  const role = o.role != null ? { role: given.role.role.trim(), body: given.role.body.trim() } : null;
  /** @type {Affected} */
  const out = { kind, description: given.description.trim(), ...(role ? { role } : {}) };
  if (kind === "person") {
    /** @type {GivenRecord} */
    const p = isObj(o.person) ? o.person : {};
    out.person = { entity: str(p.entity), named_in: str(p.named_in) };
  }
  return { ok: true, affected: out };
}

/** R1: a measure is `{unit, currency?, value | range}`, each value an exact decimal read through `calc-grammar`, never
 *  a floating-point number (Terms); answers the canonical form, values as signed decimal strings (value and range both
 *  optional here: which a state needs is R2–R4's), or a refusal.
 *  @param {Given} m @returns {MeasureChecked} */
export function checkMeasure(m) {
  if (m == null) return { ok: true, measure: null };
  if (!isObj(m) || !str(m.unit) || !UNITS.includes(/** @type {string} */ (m.unit).trim()))
    return refuse("MEASURE_UNKNOWN_UNIT", localize("consequences.index.a_measures_unit_is_one", "a measure's unit is one of {UNITS}. Nothing was written.", { UNITS: String(UNITS.join(", ")) }),
                  { unit: isObj(m) ? m.unit ?? null : null });
  const unit = /** @type {string} */ (m.unit).trim();
  /** @param {string} why */
  const bad = (why) => refuse("MEASURE_INVALID", localize("consequences.index.why_nothing_was_written", "{why}. Nothing was written.", { why: String(why) }), { unit });
  if (m.currency != null && m.currency !== "") {
    if (unit !== "money") return bad(`a currency belongs to a measure of money, and this one is of ${unit}`);
    if (!str(m.currency)) return bad("a currency is named by its code, such as USD");
  }
  const hasValue = m.value !== undefined && m.value !== null;
  const hasRange = m.range !== undefined && m.range !== null;
  if (hasValue && hasRange) return bad("a measure carries a value or a range, not both");
  /** @type {Measure} */
  const out = { unit, ...(str(m.currency) ? { currency: /** @type {string} */ (m.currency).trim().toUpperCase() } : {}) };
  if (hasValue) {
    const v = exactOf(m.value);
    if (v === null) return bad("the value does not read as an exact decimal, such as 1200.50");
    out.value = v;
  }
  if (hasRange) {
    /** @type {GivenList} */
    const [low0, high0] = Array.isArray(m.range) ? m.range : isObj(m.range) ? [m.range.low, m.range.high] : [];
    const low = exactOf(low0); const high = exactOf(high0);
    if (low === null || high === null) return bad("a range's bounds are two exact decimals, {low, high}");
    if (order(low, high) > 0) return bad("the range is reversed: its low bound is above its high bound");
    out.range = { low, high };
  }
  return { ok: true, measure: out };
}

/** A measure as recorded, answered with exact decimal strings: one recorded before T33 held numbers, read now as the
 *  exact decimals of their shortest form (the row is never rewritten, R6, R13).
 *  @param {StoredMeasure | null | undefined} m @returns {Measure | null} */
export function measureAsHeld(m) {
  if (!isObj(m)) return m ?? null;
  /** @param {string | number} x @returns {string} */
  const d = (x) => (typeof x === "number" ? exactOf(x) ?? String(x) : x);
  /** @type {StoredMeasure} */
  const out = { ...m };
  if (m.value !== undefined && m.value !== null) out.value = d(m.value);
  if (isObj(m.range)) out.range = { low: d(m.range.low), high: d(m.range.high) };
  /* Own channel: a stored measure with each value now an exact decimal string. */
  return /** @type {Measure} */ (out);
}

/** R1: a period is `{from, to}`, two dates (or instants), `from` not after `to`.
 *  @param {Given} p @returns {PeriodChecked} */
export function checkPeriod(p) {
  /** @param {string} why */
  const bad = (why) => refuse("PERIOD_INVALID", localize("consequences.index.why_nothing_was_written_2", "{why}. Nothing was written.", { why: String(why) }));
  if (!isObj(p)) return bad("a period is {from, to}: the dates the consequence ran between");
  const from = str(p.from); const to = str(p.to);
  if (!from || !to || !DATE.test(from) || !DATE.test(to) || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to)))
    return bad("a period's from and to are dates, YYYY-MM-DD, or instants");
  if (Date.parse(from) > Date.parse(to)) return bad("the period is reversed: it ends before it starts");
  return { ok: true, period: { from, to } };
}

/** R5 (N257): a measure of zero, value 0 or range [0, 0], states that the part did no harm.
 *  @param {StoredMeasure | null | undefined} m @returns {boolean} */
export function isZeroMeasure(m) {
  const h = measureAsHeld(m);
  if (!isObj(h)) return false;
  if (h.value !== undefined && h.value !== null) return isZero(h.value);
  return isObj(h.range) && isZero(h.range.low) && isZero(h.range.high);
}

/** R5 (N257, K283): a zero measure answers causation `not_applicable`: there is no harm whose following from the act
   needs a finding, and R9 does not count it unproven, so a group's judgment of no consequence can be addressed. An
   inquiry named is kept, and read again when a revision gives the part a measure that is not zero.
   @param {Given} inquiryId @returns {Causation} */
function zeroCausation(inquiryId) {
  return { state: "not_applicable", inquiry: str(inquiryId),
           why: word("consequences.why.measure_zero_part") };
}

/* ===================================================================== *
 * THE MODULE
 * ===================================================================== */

export class Consequences {
  /** @type {HeldDeps} */
  #deps;

  /** @param {ConsequencesDeps} deps the store, layer 2's modules, and each module reached (`ConsequencesDeps`) */
  constructor({ storage, record, membership, promotion, host = null, conformance = null, content = null,
                provenance = null, inquiry = null, strength = null, money = null, calculations = null, entities = null,
                people = null, caseInputs = null, basisVersions = null, passageText = null, now = null }) {
    /** @type {SqlHandle} the store's SQL, this module's own tables */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {ConsequencesPromotion} */
    this.promotion = promotion;
    this.#deps = { host, conformance, content, provenance, inquiry, strength, money, calculations, entities, people,
                   caseInputs, basisVersions, passageText };
    /** @type {() => string} the clock for the instants it writes */
    this.now = typeof now === "function" ? now : () => stampInstant("second");
  }

  /* The host the four modules below are made on: reached only when no module was given. With no host either, the read
     fails, as a factory fails on a null host. */
  /** @returns {ConsequencesHost} */
  #onHost() {
    const host = this.#deps.host;
    if (!host) throw new Error("consequences: no host to make a module on, and none was given");
    return host;
  }

  /* The modules reached lazily: each is created on the same host on first use, unless a test passed its own. */
  /** @returns {Content} */
  get content() { return this.#deps.content ||= contentOf(this.#onHost()); }
  /** @returns {ProvenanceService} */
  get provenance() { return this.#deps.provenance ||= provenanceOf(this.#onHost()); }
  /** @returns {Inquiry} */
  get inquiry() { return this.#deps.inquiry ||= inquiryOf(this.#onHost()); }
  /** @returns {Strength} */
  get strength() { return this.#deps.strength ||= strengthOf(this.#onHost()); }
  /** @returns {ConformanceReads | null} null with neither a host nor a `conformance` given (fail closed) */
  get conformance() { return this.#deps.conformance ||= (this.#deps.host ? conformanceOf(this.#deps.host) : null); }
  /** @returns {Money | null} */
  get money() { return this.#deps.money ||= (this.#deps.host ? moneyOf(this.#deps.host) : null); }
  /** @returns {Calculations | null} */
  get calculations() { return this.#deps.calculations ||= (this.#deps.host ? calculationsOf(this.#deps.host) : null); }
  /** @returns {Entities | null} */
  get entities() { return this.#deps.entities ||= (this.#deps.host ? entitiesOf(this.#deps.host) : null); }
  /** @returns {PeopleReads | null} */
  get people() { return this.#deps.people ||= (this.#deps.host ? peopleOf(this.#deps.host) : null); }
  /** @returns {BasisVersions | null} */
  get basisVersions() { return this.#deps.basisVersions ||= (this.#deps.host ? basisVersionsOf(this.#deps.host) : null); }
  /** @returns {CaseInputsReads | null} */
  get caseInputs() { return this.#deps.caseInputs ||= (this.#deps.host ? caseInputsOf(this.#deps.host) : null); }

  /* R19 (T45): the one registered reader of the group's own acts (`actions` fills it). */
  /** @type {OwnActRegistration | null} */
  #ownActReader = null;

  /** Creates this module's tables (`./schema.mjs`). @returns {void} */
  migrate() { migrateConsequences(this.sql); }

  /** @param {string} qs @param {...unknown} a the statement's bindings @returns {Row[]} */
  #rows(qs, ...a) { return [...this.sql.exec(qs, ...a)]; }
  /** @param {string} qs @param {...unknown} a the statement's bindings @returns {Row | null} */
  #one(qs, ...a) { for (const r of this.sql.exec(qs, ...a)) return r; return null; }
  /** @returns {string} */
  #when() { const w = this.now(); return second(typeof w === "string" && w ? w : stampInstant("second")); }

  /* R2: the text of the passage an operand names, or null when it is held in a form this module does not read. */
  /** @param {string} contentId @returns {string | null} */
  #passageText(contentId) {
    try {
      const fn = this.#deps.passageText || (typeof this.content.passageText === "function"
        ? /** @param {string} id */ (id) => this.content.passageText(id) : null);
      const t = fn ? fn(contentId) : null;
      return typeof t === "string" ? t : isObj(t) && typeof t.text === "string" ? t.text : null;
    } catch { return null; }
  }

  /* R13 (K171 (10)): whether the viewer sees a project's contents: sight first, FULL only. An internal caller (no
     viewer) is not asked; a part outside any project is seen as its determination is. */
  /** @param {Given} project @param {Viewer} viewer @returns {boolean} */
  #seesProject(project, viewer) {
    if (viewer === null || viewer === undefined || !project) return true;
    return this.membership.sight(project, viewer) === "full";
  }

  /* R1: the determination through conformance's read (its R9), as `{id, project, outcome(standard), live,
     supersededBy}`; null when
     absent, invisible, or conformance is not here to answer (fail closed). Read through one adapter so the spelling of
     conformance's answer lives in one place. */
  /** @param {Given} id @param {Viewer} viewer @returns {DeterminationView | null} */
  #determination(id, viewer) {
    const c = this.conformance;
    if (!str(id) || !c || typeof c.determinationRead !== "function") return null;
    /** @type {unknown} */
    let d;
    try { d = c.determinationRead({ id, viewer: viewer ?? INTERNAL }); } catch { return null; }
    if (!isObj(d) || d.ok === false) return null;
    const body = isObj(d.determination) ? { ...d, ...d.determination } : d;
    const outcomes = body.outcomes ?? body.outcome_per_standard ?? body.standards ?? null;
    /** @param {Given} std @returns {Given} */
    const outcome = (std) => {
      if (Array.isArray(outcomes)) {
        const o = outcomes.find((x) => isObj(x) && (x.standard === std || x.id === std || (isObj(x.standard) && x.standard.id === std)));
        /* `o` is a record when found (the test above). */
        return isObj(o) ? o.outcome ?? null : null;
      }
      if (isObj(outcomes)) { const v = outcomes[/** @type {string} */ (std)]; return isObj(v) ? v.outcome ?? null : v ?? null; }
      return null;
    };
    /* `links` is read only as a record: no other JSON value holds a `superseded_by`. */
    const sup = body.superseded_by ?? body.supersededBy ?? (isObj(body.links) ? body.links.superseded_by : undefined) ?? null;
    const live = body.live === false ? false : !(Array.isArray(sup) ? sup.length : sup);
    const supersededBy = (Array.isArray(sup) ? sup[0] : isObj(sup) ? sup.id : sup) ?? null;
    /* conformance R33: a void determination is answered with `void: {causes}`, derived on its every read. */
    const voided = isObj(body.void) ? (Array.isArray(body.void.causes) ? body.void.causes : []) : null;
    return { id: /** @type {string} */ (id), project: body.project ?? null, outcome, live, supersededBy: str(supersededBy), voided };
  }

  /* A part's row, or null when absent or in a project the viewer may not see (R13: one answer). */
  /** @param {Given} id @param {Viewer} viewer @returns {PartRow | null} */
  #part(id, viewer) {
    if (!str(id)) return null;
    /* Own channel: a `consequence_parts` row. */
    const r = /** @type {PartRow | null} */ (this.#one(`SELECT * FROM consequence_parts WHERE bundle_id=?`, id));
    if (!r || !this.#seesProject(r.project, viewer)) return null;
    return r;
  }

  /** @param {string} id @returns {string | null} */
  #successor(id) { return /** @type {{ bundle_id: string } | null} */ (this.#one(`SELECT bundle_id FROM consequence_parts WHERE supersedes=?`, id))?.bundle_id ?? null; }

  /* R5: a named inquiry's causation, as it reads now: established when it is an inquiry the reader may see that has
     concluded and is not superseded; unproven otherwise, with why. */
  /** @param {Given} inquiryId @param {Viewer} viewer @param {Given} [project] @returns {Causation} */
  #causationNow(inquiryId, viewer, project = null) {
    if (!str(inquiryId))
      return { state: "unproven", inquiry: null,
               why: localize("consequences.index.no_inquiry_is_named_whose", "no inquiry is named whose finding is that the harm follows from the act; sequence alone does not establish it (DEC-14), so the causation is unproven until one concludes") };
    const who = viewer ?? INTERNAL;
    /* Own channel (case 4): the inquiry the caller names, a string by the check above. */
    const named = /** @type {string} */ (inquiryId);
    const info = this.record.bundleInfo(named);
    if (!info || !this.membership.inSight(named, who) || normalizeType(info.type) !== "inquiry")
      return { state: "unproven", inquiry: named,
               why: word("consequences.why.inquiry_named_record") };
    const head = this.record.head(named);
    const st = head ? head.currentState : null;
    const sup = this.#supersededBy(named);
    if (sup.length)
      return { state: "unproven", inquiry: named,
               why: word("consequences.why.inquiry_named_superseded") };
    if (!this.#concluded(named, st, project, who))
      return { state: "unproven", inquiry: named,
               why: word("consequences.why.inquiry_named_concluded", { state: String(st ?? word("consequences.why.state")) }) };
    return { state: "established", inquiry: named,
             why: word("consequences.why.inquiry_named_concluded_finding") };
  }

  /* R27: an inquiry is concluded when its own state says so, or when `project` has concluded it (basis-versions R18, R22),
     which leaves the question's state as it was; a project's withdrawal ends it, and a conclusion in another project is none. */
  /** @param {string} inquiryId @param {string | null | undefined} state @param {Given} project @param {string} viewer @returns {boolean} */
  #concluded(inquiryId, state, project, viewer) {
    if (CONCLUDED.has(state)) return true;
    if (!str(project)) return false;
    try { return !!this.basisVersions?.conclusionOf(project, inquiryId, viewer); } catch { return false; }
  }

  /** @param {string} id @returns {Given[]} */
  #supersededBy(id) {
    try { const s = this.inquiry.supersededBy(id); return Array.isArray(s) ? s : s ? [s] : []; } catch { return []; }
  }

  /* R9, R3: an evidence or rests-on id resolves to a content row, or a finding (an inquiry), the author may see. */
  /** @param {Given} id @param {Viewer} who @returns {boolean} */
  #resolvesEvidence(id, who) {
    if (!str(id)) return false;
    /* Own channel (case 4): the id the caller cites, a string by the check above. */
    const ref = /** @type {string} */ (id);
    if (HEX64.test(ref)) {
      const row = this.content.contentRow(id);
      return !!row && this.membership.inSight(row.bundle_id, who);
    }
    const info = this.record.bundleInfo(ref);
    return !!info && normalizeType(info.type) === "inquiry" && this.membership.inSight(id, who);
  }

  /* R3, R9: null when every id resolves (`#resolvesEvidence`); else the refusal naming the ids that do not. */
  /** @param {GivenList} ids @param {Viewer} who @param {string} what @returns {Refusal | null} */
  #evidenceRefusal(ids, who, what) {
    const unknown = ids.filter((x) => !this.#resolvesEvidence(x, who));
    if (!unknown.length) return null;
    return refuse("NO_SUCH_EVIDENCE", localize("consequences.index.what_content_or_findings_this", "{what} content or findings this record holds and you may see.{NOTHING}", { what: String(what), NOTHING: String(NOTHING) }),
                  { unknown: unknown.map((x) => (typeof x === "string" ? x : null)) });
  }

  /* R10: a person named as affected is a registered `person` entity (AFFECTED_NOT_A_PERSON, an absent one alike), and
     `named_in` is content of a held capture the author may see whose passage names them: its text holds the entity's
     label or a live alias, white space and case folded (AFFECTED_PERSON_NOT_NAMED). Null when both hold. */
  /** @param {AffectedPerson} person @param {string} who @returns {Refusal | null} */
  #checkPerson(person, who) {
    /** @type {ReadEntityAnswer | null} */
    let e = null;
    /* Without entities here, the read fails and is caught, as before: no entity. */
    try {
      if (person.entity) { const ents = this.entities; e = ents ? ents.readEntity({ entityId: person.entity, viewer: who }) : null; }
      else e = null;
    } catch { e = null; }
    const ent = e && e.ok !== false && e.found !== false ? e.entity : null;
    if (!ent || ent.kind !== "person")
      return refuse("AFFECTED_NOT_A_PERSON", localize("consequences.index.v1_a_harmed_person_is", "{v1}: a harmed person is a registered person entity.{NOTHING}", { v1: String(person.entity ? localize("consequences.index.entity_is_not_a_person", "{entity} is not a person this record holds", { entity: String(person.entity) })
        : localize("consequences.index.an_affected_person_names", "an affected person names the person entity")), NOTHING: String(NOTHING) }),
        { entity: person.entity ?? null });
    /** @param {string} why */
    const notNamed = (why) => refuse("AFFECTED_PERSON_NOT_NAMED", localize("consequences.index.why_a_person_is_recorded", "{why}: a person is recorded as affected only as a document in the record names them.{NOTHING}", { why: String(why), NOTHING: String(NOTHING) }), { entity: person.entity, named_in: person.named_in ?? null });
    if (!person.named_in) return notNamed("no passage naming the person is given (named_in)");
    const row = HEX64.test(person.named_in) ? this.content.contentRow(person.named_in) : null;
    if (!row || !this.membership.inSight(row.bundle_id, who)) return notNamed("named_in is not content of a held capture you may see");
    const text = this.#passageText(person.named_in);
    const names = [ent.label, ...aliasesOf(ent)].filter((x) => str(x)).map(fold);
    if (text === null || !names.some((n) => fold(text).includes(n)))
      return notNamed(`the passage ${text === null ? "is held in a form this module does not read, so it cannot be shown to name"
        : "does not name"} the person (${str(ent.label) ?? person.entity})`);
    return null;
  }

  /* R16 (DEC-78): whether the viewer may be answered the person a part names: the passage naming them is in a capture
     the viewer may see, and, when the record holds the person as a protected source, the link's sight admits the
     viewer. An internal caller (no viewer) is not asked. people's `sourceLinkSight(person)` (its R34, N600) answers the
     link's sight: null when no link is held, so the capture's sight alone decides; else the members every held link
     admits. A person withheld for a link is answered exactly as for a capture the viewer may not see (R16). Without
     people here to answer, whether a link is held is not known, and the person is withheld (fail closed). */
  /** @param {Given} person @param {Viewer} viewer @returns {boolean} */
  #seesPerson(person, viewer) {
    if (viewer === null || viewer === undefined) return true;
    if (!isObj(person) || !person.entity) return false;
    const row = person.named_in ? this.content.contentRow(person.named_in) : null;
    if (!row || !this.membership.inSight(row.bundle_id, viewer)) return false;
    const member = /^member:(.+)$/.exec(viewer)?.[1] ?? (viewer === "admin" ? "admin" : null);
    /* With no people to ask, a protected source cannot be ruled out: withheld (fail closed). */
    const people = this.people;
    if (!people) return false;
    try {
      const sight = people.sourceLinkSight(person.entity);
      if (sight === null) return true;
      return Array.isArray(sight) && !!member && sight.includes(member);
    } catch { return false; }
  }

  /* R15: whether the viewer may see a money fact (money's own sight, its R21: an unseen fact reads as absent). */
  /** @param {string} id @param {string} who @returns {boolean} */
  #seesFact(id, who) {
    try {
      const f = this.money ? this.money.readFact({ factId: id, viewer: who }) : null;
      return !!f && f.ok !== false && f.found !== false;
    } catch { return false; }
  }

  /* R2, R15 (N576): whether a calculation is held and visible to `who`, through calculations' synchronous
     `calcStatusOf` (its R31; R10: one with an input the viewer may not see is withheld whole). One not visible is
     answered exactly as one not held. An internal caller is not asked. */
  /** @param {string} id @param {string} who @returns {boolean} */
  #seesCalculation(id, who) {
    if (who === INTERNAL) return true;
    return this.#calcStatus(id, who).visible;
  }

  /** @param {string} id @param {string} who @returns {CalcSight} */
  #calcStatus(id, who) {
    try {
      const s = this.calculations ? this.calculations.calcStatusOf({ calcId: id, viewer: who }) : null;
      return { held: !!s && s.held === true, visible: !!s && s.held === true && s.visible === true };
    } catch { return { held: false, visible: false }; }
  }

  /* R1, R9: a member acting on a part has joined the determination's project (K171 (11): membership's refusal,
     translated); null when the author has, or the part is in no project. */
  /** @param {Given} project @param {Author} author @param {string} act @returns {Refusal | null} */
  #participantRefusal(project, author, act) {
    if (!project) return null;
    /* conformance's project id as read (conformance states no kinds of its own yet), or a part's own project column:
       handed on as given, as before the conversion. The cast states that hand-off; it is listed. */
    const denied = this.membership.projectAuthority(/** @type {string} its other kinds left unstated */ (project), str(author), "joined", act);
    if (!denied) return null;
    return refuse("CONSEQUENCE_NOT_A_PARTICIPANT", localize("consequences.index.acting_on_a_consequence_is", "acting on a consequence is work inside {project}, and {str} has not joined it.{NOTHING}", { project: String(project), str: String(str(author)), NOTHING: String(NOTHING) }), { project });
  }

  /* ===================================================================== *
   * R1–R6: RECORDING A PART
   * ===================================================================== */

  /* ---- the acts' own kinds: what a caller hands each act (own channel, case 4: each read by this module's own
     guards), what the acts answer, and what they build between their steps ---- */

  /** R1–R5: what `consequenceRecord` takes (and `#record`, from a revision).
   *  @typedef {{ determination?: Given, standard?: Given, affected?: Given, measure?: Given, period?: Given,
   *    basis?: Given, causation?: Given, author?: Author, viewer?: Viewer }} RecordArgs */
  /** R6: what `consequenceRevise` takes: the part and why, and each field given anew (the rest carried).
   *  @typedef {{ id?: Given, reason?: Given, affected?: Given, measure?: Given, period?: Given, basis?: Given,
   *    causation?: Given, author?: Author, viewer?: Viewer }} ReviseArgs */
  /** R6, R21: a revision: the record it supersedes, and why. @typedef {{ supersedes: string, reason: string }} Revision */
  /** promotion's refusal of a promotion, passed through unchanged (R14, R24).
   *  @typedef {import("../promotion/index.mjs").Refusal | import("../promotion/index.mjs").StepRefusal} PromotionRefused */
  /** R1–R6: a part recorded, or why not (a refusal of this module's, of conformance's or of promotion's).
   *  @typedef {{ ok: true, id: string, part: PartAnswer } | Refusal | PromotionRefused} RecordAnswer */
  /** R4: what a computation lacks of an operand: the reason code (`UNDETERMINED_WHY`'s) and why.
   *  @typedef {{ code: string, why: string }} Lacking */
  /** R2: one operand as `#readOperand` reads it: what its row stores (`StoredOperand`), with its calc-grammar figure
   *  (`fig`) or what the computation lacks of it (`lacking`).
   *  @typedef {StoredOperand & { ok: true, fig?: Figure, lacking?: Lacking }} OperandRead */
  /** R2: a calculation operand's read, waiting on `calculations.read`; a promise holds no `ok`.
   *  @typedef {Promise<OperandRead | Refusal> & { readonly ok?: undefined }} OperandPending */
  /** R2: a computed value as a part's row and document hold it: calc-grammar's value or range, its precision, and a
   *  ratio's rounding. @typedef {{ value?: string | undefined, range?: FigureRange, precision: Precision,
   *    approximate?: true, rounding?: RatioRounding }} ExactValue */
  /** R2–R4: what a part's basis makes of it (`#basis`, `#finish`): its state, measure and the fields that state
   *  carries, with what its document adds (`doc`).
   *  @typedef {{ ok: true, state: "computed" | "assessed" | "undetermined", measure: Measure | null, op?: string,
   *    value?: ExactValue, grade?: string | null, gradeWhy?: string, rationale?: string, restsOn?: string[],
   *    undeterminedCode?: string, undeterminedWhy?: string | undefined, operands?: StoredOperand[], doc: GivenRecord }} PartBasis */
  /** R1–R6: what `#land` takes, once every check has passed.
   *  @typedef {{ d: DeterminationView, standard: Given, a: { ok: true, affected: Affected },
   *    p: { ok: true, period: Period }, b: PartBasis, causation: Given, author: Author, byMachine: boolean,
   *    who: string | null, rev: Revision | null }} Landing */
  /** R7: one total of `consequencesOf`, within one state, unit and currency.
   *  @typedef {{ state: string, unit: string, currency: string | null, value?: string,
   *    range?: { low: string, high: string }, parts: string[], says: string }} PartTotal */
  /** R7: the parts of one state, unit and currency, gathered for their total.
   *  @typedef {{ state: string, unit: string, currency: string | null, items: PartAnswer[] }} PartGroup */
  /** R7: what `consequencesOf` answers.
   *  @typedef {{ ok: true, determination: string, standard: string | null, parts: PartAnswer[], totals: PartTotal[],
   *    undetermined: string[], unproven: string[], says: string } | Refusal} PartsAnswer */
  /** R9: what `addressedRecord` takes. @typedef {{ id?: Given, state?: Given, evidence?: Given, reason?: Given,
   *    words?: Given, author?: Author, viewer?: Viewer }} AddressedArgs */
  /** R9: an addressed statement recorded, or why not.
   *  @typedef {{ ok: true, id: string, state: Given, evidence: string[], reason: string, words?: GivenList,
   *    by: string | null, at: string } | Refusal} AddressedRecorded */
  /** R9: one live part as `addressed` reads it.
   *  @typedef {{ id: string, standard: string, part_state: string, causation: string, addressed: string }} AddressedPart */
  /** R9: what `addressed` answers.
   *  @typedef {{ ok: true, determination: string, state: string, parts: AddressedPart[], why: string } | Refusal} AddressedState */
  /** R19: the own-act reader registered, or membership's refusal of the registration.
   *  @typedef {{ ok: true, module: string } | import("../member-roster/index.mjs").ListenerRefused} OwnActRegistered */
  /** R17: what `successRecord` takes (and `#success`, from a revision).
   *  @typedef {{ project?: Given, matter?: Given, statement?: Given, changed_on?: Given, evidence?: Given,
   *    figures?: Given, sequence?: Given, cause?: Given, author?: Author, viewer?: Viewer }} SuccessArgs */
  /** R21: what `successRevise` takes: the record and why, and each field given anew (the rest carried).
   *  @typedef {{ id?: Given, reason?: Given, matter?: Given, statement?: Given, changed_on?: Given, evidence?: Given,
   *    figures?: Given, sequence?: Given, cause?: Given, author?: Author, viewer?: Viewer }} SuccessReviseArgs */
  /** membership's one answer to a project the asker may not see (R13, R17, R20).
   *  @typedef {import("../membership/index.mjs").NoSuchProjectRefusal<string | null>} ProjectUnseen */
  /** R17, R24: a success record recorded, or why not (a refusal of this module's, membership's, promotion's, or
   *  record-core's id mint).
   *  @typedef {{ ok: true, id: string, success: SuccessAnswer } | Refusal | ProjectUnseen | PromotionRefused
   *    | import("../record-core/index.mjs").MintExhausted} SuccessRecorded */
  /** R18: what `successFigure` takes. @typedef {{ label?: Given, basis?: Given, author?: Author, viewer?: Viewer }} FigureArgs */
  /** R18: a figure computed for a member to adopt, or R2's refusal. @typedef {{ ok: true, figure: FigureAnswer | undefined } | Refusal} FigureComputedAnswer */
  /** R18: a success record's figures computed, or R2's refusal. @typedef {{ ok: true, figures: FigureAnswer[] } | Refusal} FiguresComputed */
  /** R18: one figure as given: its label and its computation. @typedef {{ label: Given, basis: Given }} FigureGiven */
  /** R17: which of a success record's own conditions `#successRefusal` checks.
   *  @typedef {"machine" | "project" | "participant" | "statement" | "date" | "evidence" | "size"} SuccessCheck */
  /** R17: what one check of `#successRefusal` reads.
   *  @typedef {{ author?: Author, project?: Given, who?: string | null, statement?: Given, sequence?: Given,
   *    changed_on?: Given, evidence?: Given, figures?: Given }} SuccessCheckArgs */
  /** R19: a cause, checked: its statement and the evidence it rests on.
   *  @typedef {{ ok: true, cause: { statement: string, evidence: string[] } }} CauseChecked */
  /** R17, R24: what `#successLand` takes, once every check has passed.
   *  @typedef {{ project: string, matter: Given, statement: string, changed_on: string, evidence: string[],
   *    figures: FigureAnswer[], sequence: string | null, cause: { statement: string, evidence: string[] } | null,
   *    author: string | null, who: string | null, rev: Revision | null }} SuccessLanding */
  /** R24: the success records held before T46, promoted now, and those the record refused.
   *  @typedef {{ ok: boolean, promoted: string[], left?: string[] }} HeldPromoted */
  /** R18, R15: a figure as a success record's row holds it (`FigureAnswer`, decoded from its own JSON column).
   *  @typedef {{ label?: Given, basis?: { op?: Given, operands?: GivenList } | null, operands?: GivenRecord[],
   *    grade?: GivenRecord | null, undetermined?: { code: string, why: Given, says?: Given } | null,
   *    readonly [member: string]: Given }} FigureHeld */
  /** R20: what `successRecordsFor` takes. @typedef {{ project?: Given, matter?: Given, after?: Given, limit?: Given,
   *    viewer?: Viewer }} SuccessPageArgs */
  /** R20: a page of success records, or membership's one answer to a project the viewer may not see.
   *  @typedef {{ ok: true, records: SuccessAnswer[], truncated: boolean, next?: string } | ProjectUnseen} SuccessPage */
  /** R22: what `outcomeCarry` takes. @typedef {{ carry?: Given, case?: Given, text?: Given, author?: Author,
   *    viewer?: Viewer }} CarryArgs */
  /** R22: an outcome as it is carried: the record carried, the standard a cure is for, and what passes to case-inputs.
   *  @typedef {{ record: string, ref: string | null, kind: string, text: Given, cites: Cite[], on: Given }} Carrying */
  /** R22: a standing cure, read. @typedef {{ ok: true, determination: string, standard: string, on: string | null,
   *    cites: Cite[] }} StandingCure */

  /** Whether an answer is in hand rather than a promise of one, as `!(v && typeof v.then === "function")` reads it.
   *  @template T @param {T | Promise<T>} v @returns {v is T} */
  static #inHand(v) {
    return !(!!v && (typeof v === "object" || typeof v === "function") && "then" in v && typeof v.then === "function");
  }

  /** R1–R5: record one part against one standard's noncompliant outcome of a live determination.
   *  @param {RecordArgs} [args] @returns {RecordAnswer | Promise<RecordAnswer>} a promise where the basis names a
   *  calculation operand the author may see (R2) */
  consequenceRecord(args = {}) { return this.#record(args, null); }

  /** R6: a part is never edited; a revision records a successor with R1's refusals, and the earlier part stays
   *  readable with the link. The successor keeps the earlier part's determination and standard.
   *  @param {ReviseArgs} [args] @returns {RecordAnswer | Promise<RecordAnswer>} */
  consequenceRevise(args = {}) {
    const { id = null, reason = null, author = null, viewer = null } = args;
    const who = viewer ?? author;
    const old = this.#part(id, who);
    if (!old) return noSuchPart(id, true);
    const next = this.#successor(old.bundle_id);
    if (next) return alreadySuperseded(old.bundle_id, next);
    const bad = reasonRefusal(reason); if (bad) return bad;
    /** @param {"affected" | "measure" | "period" | "basis" | "causation"} k @param {Given} stored @returns {Given} */
    const pick = (k, stored) => (k in args ? args[k] : stored);
    /** @type {Basis} */
    const oldBasis = old.op ? { op: old.op, operands: this.#operands(old.bundle_id).map(operandAsGiven) }
      : old.state === "assessed" ? { rationale: old.rationale, rests_on: parse(old.rests_on) || [] }
      : { why: old.undetermined_code };
    return this.#record({
      determination: old.determination, standard: old.standard,
      /* Own channel: the measure column of the part's own row. */
      affected: pick("affected", parse(old.affected)), measure: pick("measure", measureAsHeld(/** @type {StoredMeasure | null} */ (parse(old.measure)))),
      period: pick("period", parse(old.period)), basis: pick("basis", oldBasis),
      causation: pick("causation", old.causation), author, viewer,
      /* Own channel (case 4): the reason, a string by `reasonRefusal` above. */
    }, { supersedes: old.bundle_id, reason: /** @type {string} */ (reason).trim() });
  }

  /* R1–R6. Synchronous, except that a basis naming a calculation operand reads it through `calculations.read`, which
     answers a promise: then the act answers a promise of the same answer. */
  /** @param {RecordArgs} args @param {Revision | null} rev @returns {RecordAnswer | Promise<RecordAnswer>} */
  #record({ determination = null, standard = null, affected = null, measure = null, period = null, basis = null,
            causation = null, author = null, viewer = null } = {}, rev) {
    const who = viewer ?? (str(author) || null);
    const byMachine = machine(author);
    /* R1, in order: the determination's two conditions answered through conformance's helpers (its R19, R20). */
    const d = this.#determination(determination, who);
    /* conformance's answer is a new record, `ok: false` (conformance states no kinds of its own yet): its copy, with
       the same members in the same order, states that `ok`. */
    if (!d || !this.#seesProject(d.project, who)) return { ...noSuchDetermination(determination ?? null), ok: false };
    if (!d.live) return { ...determinationSuperseded(d.id, d.supersededBy), ok: false };
    /* R1 (T45; l9a doubt 8): no new part, nor a revision, on a void determination (conformance R33), answered through
       conformance's one site; the parts already recorded stand and are read as before. */
    if (d.voided) return { ...determinationVoided(d.id, d.voided), ok: false };
    if (!str(standard) || d.outcome(standard) !== "noncompliant")
      return refuse("CONSEQUENCE_NOT_NONCOMPLIANT", localize("consequences.index.id_s_outcome_for_v1", "{id}'s outcome for {v1} is {v2}, not noncompliant: a consequence is what a breach did.{NOTHING}", { id: String(d.id), v1: String(str(standard) ?? "that standard"), v2: String(d.outcome(standard) ?? "not stated"), NOTHING: String(NOTHING) }),
        { determination: d.id, standard: standard ?? null });
    /* A member author has joined the determination's project; a machine's computed part answers no project authority
       (K171 (9)), and a machine may record nothing else (R3, below). K171 (11): membership's refusal, translated. */
    if (!byMachine) { const denied = this.#participantRefusal(d.project, author, "consequenceRecord"); if (denied) return denied; }
    const a = checkAffected(affected); if (!a.ok) return a;
    /* Own channel (case 4): `checkAffected` gives a person to kind `person`, always. */
    if (a.affected.kind === "person") { const bad = this.#checkPerson(/** @type {AffectedPerson} */ (a.affected.person), who ?? INTERNAL); if (bad) return bad; }
    const m = checkMeasure(measure); if (!m.ok) return m;
    const p = checkPeriod(period); if (!p.ok) return p;

    const b = this.#basis(basis, m.measure, who, byMachine);
    /** @param {PartBasis | Refusal} b2 @returns {RecordAnswer} */
    const land = (b2) => (b2.ok ? this.#land({ d, standard, a, p, b: b2, causation, author, byMachine, who, rev }) : b2);
    return !Consequences.#inHand(b) ? b.then(land) : land(b);
  }

  /* R1–R6: the part written, once every check has passed. */
  /** @param {Landing} landing @returns {RecordAnswer} */
  #land({ d, standard, a, p, b, causation, author, byMachine, who, rev }) {
    /* R5: the causation, as it reads when recorded; nothing recomputes it (R8). A zero measure claims no harm, so it
       has no causation to prove (N257). */
    const cause = isZeroMeasure(b.measure) ? zeroCausation(causation) : this.#causationNow(causation, who, d.project);
    const at = this.#when();
    return this.record.transact(() => {
      const got = this.record.allocId("CONS", at.slice(0, 4));
      /* record-core answers `{id}`, or its refusal (`ok: false`, only for an opaque prefix), passed through. */
      if ("ok" in got) return got;
      const id = `${got.id}-${a.affected.kind}`;
      /** @type {PartDraft} */
      const part = { determination: d.id, standard, project: d.project, affected: a.affected,
        measure: b.measure, period: p.period, state: b.state, causation: cause, author: str(author) ?? "",
        machine: byMachine, at, supersedes: rev ? rev.supersedes : null, reason: rev ? rev.reason : null, ...b.doc };
      const done = this.promotion.promote({ bundleId: id, base: null, snapKey: `${at.replace(/[-:]/g, "")}_${rand(4)}`,
        author: str(author) ?? INTERNAL, files: [{ path: "bundle.md", text: partDoc(id, part) }],
        meta: { object_type: "consequence", title: titleOf(part), current_state: "recorded", created: at, last_updated: at } });
      if (done.ok === false) return done;
      this.sql.exec(`INSERT INTO consequence_parts (bundle_id, determination, standard, project, affected, measure,
          period, state, op, value, grade, grade_why, rationale, rests_on, undetermined_code, undetermined_why,
          causation, causation_state, causation_why, machine, author, at, supersedes, reason)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, d.id, standard, d.project, json(a.affected), json(b.measure), json(p.period), b.state, b.op ?? null,
        json(b.value), b.grade ?? null, b.gradeWhy ?? null, b.rationale ?? null, json(b.restsOn), b.undeterminedCode ?? null,
        b.undeterminedWhy ?? null, cause.inquiry, cause.state, cause.why, byMachine ? 1 : 0, str(author) ?? "", at,
        rev ? rev.supersedes : null, rev ? rev.reason : null);
      (b.operands || []).forEach((o, i) => this.sql.exec(`INSERT INTO consequence_operands (part_id, ord, content_id,
          figure, number, capture_sha, grade, route, determined, basis, kind, result_key, exact)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, i, o.ref, o.figure ?? null, null, o.capture_sha ?? null, o.grade ?? null, o.route ?? null,
        o.determined ? 1 : 0, o.basis ?? null, o.kind, o.key ?? null, json(o.exact)));
      /* Own channel: the `consequence_parts` row just written. */
      return { ok: true, id, part: this.#answer(/** @type {PartRow} */ (this.#one(`SELECT * FROM consequence_parts WHERE bundle_id=?`, id)), who) };
    });
  }

  /* R2–R4: what the basis makes of the part: its state, measure and the fields that state carries, or a refusal (or a
     promise of either, R2's calculation operands). */
  /** @param {Given} basis @param {Measure | null} measure @param {string | null} who @param {boolean} byMachine
   *  @returns {PartBasis | Refusal | Promise<PartBasis | Refusal>} */
  #basis(basis, measure, who, byMachine) {
    const computation = isObj(basis) && ("op" in basis || "operands" in basis);
    /* Own kinds: out of figure mode, `#finish` makes a part's basis, never a figure (`FigureComputed`). */
    if (computation) return /** @type {PartBasis | Refusal | Promise<PartBasis | Refusal>} */ (this.#computation(basis, measure, who));
    const hasFigure = measure && ("value" in measure || "range" in measure);
    if (byMachine)
      return refuse("MACHINE_CANNOT_ASSESS", localize("consequences.index.a_machine_may_prepare_a", "a machine may prepare a computed part, from the record's own figures, and propose an assessment as text for a member; it never records an assessment or an undetermined judgment. Nothing was written."));
    if (hasFigure) {
      /* R3: a member's assessment. */
      const rationale = isObj(basis) ? str(basis.rationale) : null;
      if (!rationale) return refuse("NO_RATIONALE", localize("consequences.index.an_assessed_value_says_why", "an assessed value says why: a rationale of at most {RATIONALE_MAX} characters. Nothing was written.", { RATIONALE_MAX: String(RATIONALE_MAX) }));
      if (rationale.length > RATIONALE_MAX)
        return refuse("BAD_RATIONALE", localize("consequences.index.a_rationale_is_at_most", "a rationale is at most {RATIONALE_MAX} characters. Nothing was written.", { RATIONALE_MAX: String(RATIONALE_MAX) }));
      /* Own channel (case 4): a basis with a rationale is a record, by the check above. */
      const given = /** @type {GivenRecord} */ (basis);
      const rests = given.rests_on ?? given.restsOn ?? [];
      if (!Array.isArray(rests))
        return basisUnreadable(localize("consequences.index.what_an_assessment_rests", "what an assessment rests on is a list of content ids or findings, possibly empty"));
      const unseen = this.#evidenceRefusal(rests, who, "an assessment rests on"); if (unseen) return unseen;
      return { ok: true, state: "assessed", measure, rationale, restsOn: rests.map(String),
               doc: { rationale, rests_on: rests.map(String) } };
    }
    /* R4: no figure stated: undetermined, with why. */
    const code = isObj(basis) && str(basis.why) && UNDETERMINED_WHY[/** @type {string} */ (basis.why).trim()] ? /** @type {string} */ (basis.why).trim() : "not_assessed";
    return { ok: true, state: "undetermined", measure, undeterminedCode: code, undeterminedWhy: UNDETERMINED_WHY[code],
             doc: { undetermined: code } };
  }

  /* R2, R4: a computation over the record. Each operand is read for its figure and grade (`#readOperand`); the value is
     calc-grammar's exact arithmetic over them. An operand not held, or a figure its passage does not hold, leaves the
     computation lacking it (undetermined); calc-grammar's and money's refusals are the act's. */
  /** @param {GivenRecord} basis @param {Measure | null} measure @param {string | null} who @param {boolean} [figure]
   *  figure mode (R18): no measure, its unit and currency the arithmetic's
   *  @returns {PartBasis | FigureComputed | Refusal | Promise<PartBasis | FigureComputed | Refusal>} */
  #computation(basis, measure, who, figure = false) {
    const op = str(basis.op);
    if (!op || !/** @type {readonly string[]} */ (OPS).includes(op))
      return basisUnreadable(localize("consequences.index.a_computation_names_its", "a computation names its op, one of {ops}", { ops: String(OPS.join(", ")) }), { op: basis.op ?? null });
    const given = Array.isArray(basis.operands) ? basis.operands.map(operandOf) : null;
    if (!given || !given.every(/** @param {Operand | null} o @returns {o is Operand} */ (o) => !!o))
      return basisUnreadable(localize("consequences.index.a_computation_operands_are", "a computation's operands are a list, each {content, figure} (the content id whose passage holds the figure, and the figure as read), a money fact (its id) or {calculation, key} (a calculation's result, named by its key)"));
    const read = given.map((o, i) => this.#readOperand(o, i, op, who));
    const fault = read.find(/** @param {OperandRead | Refusal | OperandPending} r @returns {r is Refusal} */ (r) => r && r.ok === false);
    if (fault) return fault;
    /* Own kinds: below, no operand read is a refusal (`fault`, `late`), so each is an operand read. */
    if (read.some((r) => !Consequences.#inHand(r)))
      return Promise.all(read).then((all) => {
        const late = all.find(/** @param {OperandRead | Refusal} r @returns {r is Refusal} */ (r) => r.ok === false);
        return late || this.#finish(op, /** @type {OperandRead[]} */ (all), measure, who, figure);
      });
    return this.#finish(op, /** @type {OperandRead[]} */ (read), measure, who, figure);
  }

  /* R2: one operand read: `{ok: true, kind, ref, key?, figure?, exact?, fig?, capture_sha?, grade, route, determined,
     basis, lacking?}`, a refusal (a figure as read that calc-grammar does not read), or for a calculation operand a
     promise of either. */
  /** @param {Operand} o @param {number} i @param {string} op @param {string | null} who
   *  @returns {OperandRead | Refusal | OperandPending} */
  #readOperand(o, i, op, who) {
    const base = { ok: /** @type {const} */ (true), kind: o.kind, ref: o.ref, ...(o.key ? { key: o.key } : {}),
                   ...(o.kind === "content" ? { figure: o.figure } : {}) };
    /** @param {string} code @param {string} why @returns {OperandRead} */
    const lacking = (code, why) => ({ ...base, grade: null, route: null, determined: false, basis: null,
                                      lacking: { code, why: localize("consequences.index.operand_i_why_2", "operand {i} {why}", { i: String(i), why }) } });
    if (o.kind === "content") {
      const row = this.content.contentRow(o.ref);
      if (!row || !this.membership.inSight(row.bundle_id, who ?? INTERNAL))
        return lacking("not_in_record", word("consequences.lacking.names_content_record"));
      const g = this.provenance.captureGrade(row.capture_sha) || {};
      /* content states its row's columns as SQLite hands them over: the capture's sha256, a text column, is handed on
         as read, as before the conversion. The cast states that hand-off; it is listed. */
      const captureSha = /** @type {string | null | undefined} its other kinds left unstated by content */ (row.capture_sha);
      /** @type {OperandRead} */
      const out = { ...base, capture_sha: captureSha, grade: g.grade ?? null, route: g.route ?? null,
                    determined: !!g.determined, basis: g.basis ?? null };
      if (op === "count") return out;
      if (o.figure == null || !String(o.figure).trim())
        return { ...out, lacking: { code: "not_in_record", why: word("consequences.why.operand_states_figure", { i: String(i) }) } };
      const f = readFigure(o.figure);
      if (!f.ok) return basisUnreadable(localize("consequences.index.operand_i_why", "operand {i}: {why}", { i: String(i), why: String(f.why) }), { operand: i });
      const text = this.#passageText(o.ref);
      if (text === null)
        return { ...out, lacking: { code: "form_not_read", why: word("consequences.why.operand_passage_held", { i: String(i) }) } };
      if (!passageHolds(text, o.figure))
        return { ...out, lacking: { code: "not_in_record", why: word("consequences.why.operand_passage_hold", { i: String(i), figure: String(o.figure) }) } };
      return { ...out, fig: f.figure, exact: measureOfFigure(f.figure) };
    }
    if (o.kind === "money") {
      let r = null;
      try { r = this.money ? this.money.readFact({ factId: o.ref, viewer: who ?? INTERNAL }) : null; } catch { r = null; }
      const fact = r && r.ok !== false && r.found !== false ? r.fact : null;
      if (!fact) return lacking("not_in_record", word("consequences.lacking.names_money_fact"));
      const grade = isObj(fact.grade) ? fact.grade.reading ?? null : null;
      /** @type {OperandRead} */
      const out = { ...base, grade, route: "money fact", determined: grade !== null,
                    basis: grade ? word("consequences.basis.reading_grade", { grade: String(grade) }) : word("consequences.basis.reading_grade_stated") };
      if (fact.withdrawn) return { ...out, lacking: { code: "not_in_record", why: word("consequences.why.operand_money_fact", { i: String(i) }) } };
      if (op === "count") return out;
      const fig = factFigure(fact);
      return fig ? { ...out, fig, exact: measureOfFigure(fig) }
        : { ...out, lacking: { code: "form_not_read", why: word("consequences.why.operand_money_fact_holds", { i: String(i) }) } };
    }
    /* A calculation's output, named by its key (N576): whether it is held and visible to the author, and its grade
       (the capture axis of its grade facts), are read synchronously (calculations R31, R30); one not held or not
       visible is an operand not in the record (R4). Only its value waits on `read`. */
    const viewer = who ?? INTERNAL;
    const absent = () => lacking("not_in_record", word("consequences.lacking.names_calculation_record"));
    if (!this.#calcStatus(o.ref, viewer).visible) return absent();
    /* Own kinds: a calculation is visible only where calculations is here to say so (`#calcStatus`). */
    /** @type {import("../calculations/index.mjs").GradeFactsAnswer | null} */
    let g = null;
    try { g = /** @type {Calculations} */ (this.calculations).gradeFactsOf({ calcId: o.ref, viewer }); } catch { g = null; }
    /* `isObj`'s test, written out so that calculations' two kinds of answer stay apart. */
    if (g === null || typeof g !== "object" || Array.isArray(g) || g.found !== true) return absent();
    /* No capture axis reads as no grade and no why, as an empty one did. */
    const cap = isObj(g.capture) ? g.capture : null;
    /** @type {OperandRead} */
    const out = { ...base, grade: cap?.grade ?? null, route: "calculation", determined: !!cap?.grade, basis: cap?.why ?? null };
    if (op === "count") return out;
    /** @param {import("../calculations/index.mjs").ReadAnswer | null} r calculations' `read`'s answer @returns {OperandRead} */
    const settle = (r) => {
      const c = r && r.ok !== false && r.found !== false ? r : null;
      if (!c) return absent();
      const fig = resultFigure(c.results, o.key);
      return fig ? { ...out, fig, exact: measureOfFigure(fig) }
        : { ...out, lacking: { code: "not_computable", why: word("consequences.why.operand_calculation_holds", { i: String(i), key: String(o.key) }) } };
    };
    /** @type {Promise<import("../calculations/index.mjs").ReadAnswer> | null} */
    let r;
    try { r = /** @type {Calculations} */ (this.calculations).read({ calcId: o.ref, viewer }); } catch { r = null; }
    return r && !Consequences.#inHand(r) ? r.then(settle, () => settle(null)) : settle(r);
  }

  /* R2, R4: the computation finished over its read operands. */
  /** @param {string} op @param {OperandRead[]} operands @param {Measure | null} measure @param {string | null} who
   *  @param {boolean} [figure] figure mode (R18) @returns {PartBasis | FigureComputed | Refusal} */
  #finish(op, operands, measure, who, figure = false) {
    /** @type {StoredOperand[]} */
    const stored = operands.map(({ ok, fig, lacking, ...o }) => o);
    const docOps = stored.map(operandAsGiven);
    const missing = operands.find((o) => o.lacking);
    /** @type {Lacking | null | undefined} */
    let lacking = missing ? missing.lacking : null;
    /* R18: a success record's figure states no measure: its unit and currency are the arithmetic's own. */
    if (!lacking && !measure && !figure) lacking = { code: "not_assessed", why: NO_UNIT };
    /** @type {import("./measures.mjs").Computed | null} */
    let result = null;
    if (!lacking) {
      /* R2: a total across money facts money refuses is refused by its code (its R10). */
      const facts = operands.filter((o) => o.kind === "money").map((o) => o.ref);
      if ((op === "sum" || op === "difference") && facts.length > 1 && this.money) {
        let s = null;
        try { s = this.money.summable({ factIds: facts, viewer: who ?? INTERNAL }); } catch { s = null; }
        /* money's refusals (its `refusal`, `noSuchFact`) are the answers with `ok: false`, and each holds its code (money
           states no kind for `summable`'s answer); `facts` is read where it is held. */
        if (s && s.ok === false && "code" in s)
          return foreignRefusal(s.code || s.reason, s.detail, { ...("facts" in s && s.facts ? { facts: s.facts } : {}) });
      }
      /* Own kinds: with nothing lacking, every operand read holds its figure (`#readOperand`). */
      result = compute(op, operands.map((o) => /** @type {Figure} */ (o.fig)));
      if (!result.ok && result.refused) return foreignRefusal(result.refused, localize("consequences.index.calc_grammar_refuses_the_computation", "calc-grammar refuses the computation: {why}", { why: String(result.why) }));
      if (!result.ok && result.code === "operands_extra") return basisUnreadable(result.why);
      if (!result.ok) lacking = { code: result.code === "operand_missing" ? "not_in_record" : "not_computable", why: result.why };
    }
    const unitOnly = measure ? { unit: measure.unit, ...(measure.currency ? { currency: measure.currency } : {}) } : null;
    if (lacking)
      return { ok: true, state: "undetermined", op, measure: unitOnly, operands: stored,
               undeterminedCode: lacking.code, undeterminedWhy: `${UNDETERMINED_WHY[lacking.code]}: ${lacking.why}`,
               doc: { op, operands: docOps, undetermined: lacking.code } };
    /* R2: the result's dimensions are calc-grammar's; they must be the measure's (a currency only on money, the
       measure's currency when it names one; no other unit). Own kinds: with nothing lacking, the arithmetic gave a
       figure (`compute` above), and a part's computation (no figure mode) has its measure (`NO_UNIT` above). */
    const r = measureOfFigure(/** @type {{ ok: true, figure: Figure }} */ (result).figure);
    const dims = r.unit !== undefined ? `unit ${r.unit}` : r.currency !== undefined ? `currency ${r.currency}` : null;
    if (figure) return { ok: true, state: "computed", op, operands: stored, figure: r, ...this.#weakest(stored),
                         rounding: op === "ratio" ? RATIO_ROUNDING : null };
    const held = /** @type {Measure} */ (measure);
    if (r.unit !== undefined || (r.currency !== undefined && (held.unit !== "money"
        || (held.currency && held.currency !== r.currency))))
      return foreignRefusal("UNIT_MISMATCH", localize("consequences.index.the_operands_result_is_in", "the operands' result is in {dims}, and the measure is of {unit}{v1}", { dims: String(dims), unit: String(held.unit), v1: String(held.currency ? ` in ${held.currency}` : "") }));
    const value = r.range ? { range: r.range } : { value: r.value };
    const currency = held.currency ?? r.currency;
    const { grade, gradeWhy } = this.#weakest(stored);
    /** @type {ExactValue} */
    const exact = { ...value, precision: r.precision, ...(r.approximate ? { approximate: true } : {}),
                    ...(op === "ratio" ? { rounding: RATIO_ROUNDING } : {}) };
    /* Own kinds: calc-grammar's figure holds its value, or both bounds of its range (its `@bound`). */
    return { ok: true, state: "computed", op, measure: /** @type {Measure} */ ({ ...unitOnly, ...(currency ? { currency } : {}), ...value }),
             value: exact, grade, gradeWhy, operands: stored, doc: { op, operands: docOps, value: exact, grade } };
  }

  /* DEC-21 (R2, R18): a computation's grade is its weakest operand's grade, named; one undetermined operand leaves it
     undetermined, naming that operand. */
  /** @param {StoredOperand[]} stored @returns {{ grade: string | null, gradeWhy: string }} */
  #weakest(stored) {
    /** @param {string | null} g @returns {number} */
    const rank = (g) => /** @type {readonly (string | null)[]} */ (BASIS_GRADES).indexOf(g);
    const open = stored.findIndex((o) => !o.grade);
    /* Own kinds: a place `findIndex` found, and below a place `reduce` chose, each holds an operand. */
    if (open >= 0) {
      const at = /** @type {StoredOperand} */ (stored[open]);
      return { grade: null, gradeWhy: word("consequences.grade_why", { open: String(open), kind: String(GRADE_OF[at.kind]), route: String(at.basis ?? at.route ?? "no route") }) };
    }
    const w = stored.reduce((acc, o, i) => (rank(o.grade) > rank(/** @type {StoredOperand} */ (stored[acc]).grade) ? i : acc), 0);
    const weakest = /** @type {StoredOperand} */ (stored[w]);
    const grade = weakest.grade;
    return { grade, gradeWhy: localize("consequences.index.the_weakest_operand_is_w", "the weakest operand is {w} ({v1} {ref}), whose {v2} is {grade} ({route}); a computation is as strong as its weakest figure (DEC-21)", { w: String(w), v1: String(NAMED[weakest.kind]), ref: String(weakest.ref), v2: String(GRADE_OF[weakest.kind]), grade: String(grade), route: String(weakest.route) }) };
  }

  /** @param {string} id @returns {OperandRow[]} */
  #operands(id) {
    /* Own channel: `consequence_operands` rows. */
    return /** @type {OperandRow[]} */ (this.#rows(`SELECT * FROM consequence_operands WHERE part_id=? ORDER BY ord`, id));
  }

  /** @param {string} id @returns {AddressedRow | null} */
  #addressedOf(id) {
    /* Own channel: a `consequence_addressed` row. */
    return /** @type {AddressedRow | null} */ (this.#one(`SELECT * FROM consequence_addressed WHERE part_id=? ORDER BY seq DESC LIMIT 1`, id));
  }

  /* ===================================================================== *
   * THE ANSWER FOR ONE PART (R2–R5, R7, R8, R12)
   * ===================================================================== */

  /* R15 (K903 (4), DEC-36): what the part's answer holds is withheld whole where the viewer may not see it, as strength
     R6 withholds a member: an operand whose content lies in a bundle the viewer may not see leaves the operands, a
     causation inquiry the viewer may not see is not named (its state stands, its `inquiry`, `why` and `strength` keys
     go), an id of `rests_on` or of an addressed record's `evidence` the viewer may not see leaves its list, and R8's
     causes about either go with it. No id, title, state, placeholder or count is left in their place: a sentence the
     part recorded that names an operand by its place is renumbered among the operands answered, and one about an
     operand withheld, or one that counts or orders the operands, keeps only its first clause. `out_of_view: true`
     says only that something was withheld; a viewer who may see everything is answered as before, with no such key.
     An id that names nothing is answered as one the viewer may not see (R13's one answer). The computed value and
     grade, and every other fact the part records, stand. */
  /** @param {PartRow} r @param {Viewer} viewer @returns {PartAnswer} */
  #answer(r, viewer) {
    const who = viewer ?? INTERNAL;
    let withheld = false;
    /* R16: a person the part names is answered only to a viewer who may see the passage naming them and whom a
       protected source's link admits; to any other, `{kind: person}` alone. */
    let affected = parse(r.affected);
    if (isObj(affected) && affected.kind === "person" && !this.#seesPerson(affected.person, viewer)) {
      affected = { kind: "person" };
      withheld = true;
    }
    /* Own kinds: its causation and addressed record are set below, before it is answered. Own channel: the measure
       column of the part's own row. */
    const out = /** @type {PartAnswer} */ ({ id: r.bundle_id, determination: r.determination, standard: r.standard, project: r.project,
      affected, measure: measureAsHeld(/** @type {StoredMeasure | null} */ (parse(r.measure))), period: parse(r.period), state: r.state,
      author: r.author || null, at: r.at, supersedes: r.supersedes, reason: r.reason,
      superseded_by: this.#successor(r.bundle_id) });
    /* Each operand's place among the operands answered, by its recorded place; a withheld one has none. */
    /** @type {Map<number, number>} */
    const place = new Map();
    if (r.state === "computed" || r.op) {
      const ops = this.#operands(r.bundle_id).flatMap(/** @param {OperandRow} o @returns {OperandAnswer[]} */ (o) => {
        const kind = o.kind || "content";
        /** @type {boolean} */
        let seen;
        if (kind === "money") seen = this.#seesFact(o.content_id, who);
        else if (kind === "calculation") seen = this.#seesCalculation(o.content_id, who);
        else { const row = this.content.contentRow(o.content_id); seen = !!row && this.membership.inSight(row.bundle_id, who); }
        if (!seen) { withheld = true; return []; }
        place.set(o.ord, place.size);
        /* Own channel: the operand row's exact value, as `#land` wrote it. */
        /** @type {{ value?: string | undefined, range?: Given, precision?: Given } | null} */
        const exact = /** @type {ExactValue | null} */ (parse(o.exact)) || (o.number !== null && o.number !== undefined
          ? { value: exactOf(o.number) ?? String(o.number) } : null);
        return [{ kind, ...operandAsGiven(o), ...(exact ? (exact.range ? { range: exact.range } : { value: exact.value }) : {}),
                  ...(exact && exact.precision ? { precision: exact.precision } : {}),
                  ...(kind === "content" ? { capture: o.capture_sha } : {}),
                  grade: o.grade, route: o.route, determined: !!o.determined }];
      });
      const v = parse(r.value);
      out.computation = { op: r.op, operands: ops,
        ...(isObj(v) && v.precision ? { precision: v.precision } : {}), ...(isObj(v) && v.rounding ? { rounding: v.rounding } : {}),
        says: word("consequences.says.calc_grammar_exact") };
    }
    if (r.state === "computed") {
      out.grade = { grade: r.grade, determined: r.grade !== null, why: gradeWhyFor(r, place) };
      out.label = r.machine
        ? { machine_work: true, says: word("consequences.says.machine_work_computed", { machine: String(r.author || "a machine") }) }
        : { machine_work: false, says: word("consequences.says.computed_operands_shown", { author: String(r.author) }) };
    } else if (r.state === "assessed") {
      /* Own channel: the part's rests-on column, a list as `#land` wrote it. */
      const recorded = /** @type {GivenList | null} */ (parse(r.rests_on)) || [];
      const rests = recorded.filter((x) => this.#resolvesEvidence(x, who));
      if (rests.length < recorded.length) withheld = true;
      out.assessment = { by: r.author, at: r.at, rationale: r.rationale, rests_on: rests,
        says: rests.length ? word("consequences.says.member_assessment_resting")
          : word("consequences.says.member_assessment_resting_record") };
      out.label = { machine_work: false, says: word("consequences.says.member_assessment_presented") };
    } else {
      out.undetermined = { code: r.undetermined_code, why: undeterminedWhyFor(r, place, withheld),
                           says: word("consequences.says.undetermined_known_read") };
    }
    const causationSeen = !r.causation || this.membership.inSight(r.causation, who);
    if (!causationSeen) {
      withheld = true;
      out.causation = { state: r.causation_state };
    } else {
      out.causation = { state: r.causation_state, inquiry: r.causation, why: r.causation_why };
      if (r.causation_state === "established" && r.causation) {
        /** @type {import("../strength/index.mjs").InquiryStrengthAnswer | null} */
        let s = null;
        try { s = this.strength.inquiryStrength({ id: r.causation, viewer: who }); } catch { s = null; }
        out.causation.strength = s && s.ok
          ? { capture: s.capture ?? null, connection: s.connection ?? null, testimony: s.testimony ?? null,
              says: localize("consequences.index.per_axis_never_composed", "per axis, never composed (DEC-44)") }
          : { capture: null, connection: null, testimony: null, says: word("consequences.says.inquiry_strength_read") };
        /* strength R6 withheld a member of the pair inside the answer: something of the part's answer was withheld. */
        if (s && s.ok && s.out_of_view === true) withheld = true;
      }
    }
    const a = this.#addressedOf(r.bundle_id);
    if (a) {
      /* Own channel: the addressed record's evidence column, a list as `addressedRecord` wrote it. */
      const recorded = /** @type {GivenList | null} */ (parse(a.evidence)) || [];
      const evidence = recorded.filter((x) => this.#resolvesEvidence(x, who));
      if (evidence.length < recorded.length) withheld = true;
      const plain = parse(a.words);
      out.addressed = { state: a.state, evidence, reason: a.reason, ...(Array.isArray(plain) ? { words: plain } : {}),
                        by: a.author, at: a.at };
    } else {
      out.addressed = { state: "never_assessed", says: word("consequences.says.member_recorded_consequence") };
    }
    const changed = this.#basisChanged(r, who, place, causationSeen);
    if (changed.length) out.basis_changed = changed;
    if (withheld) out.out_of_view = true;
    return out;
  }

  /* R8: a notice, never a recomputation: an operand passage whose document has a newer capture that does not carry it,
     or a causation inquiry reopened or superseded since the part was recorded. R15: a withheld operand (no `place`)
     or a withheld causation raises no cause, and an operand is named by its place among the operands answered. */
  /** @param {PartRow} r @param {string} who @param {Map<number, number>} place @param {boolean} causationSeen
   *  @returns {BasisChange[]} */
  #basisChanged(r, who, place, causationSeen) {
    /** @type {BasisChange[]} */
    const causes = [];
    if (r.op) {
      for (const o of this.#operands(r.bundle_id)) {
        if (!place.has(o.ord) || (o.kind || "content") !== "content") continue;
        let n = null;
        try { n = this.content.passageNotice({ contentId: o.content_id, viewer: who }); } catch { n = null; }
        /* Own kinds: an operand answered has its place (`place.has` above). */
        const at = /** @type {number} */ (place.get(o.ord));
        if (n && "affects" in n && n.affects === "affected")
          causes.push({ cause: "newer_capture", operand: at, why: word("consequences.why.newer_capture_operand", { at: String(at) }) });
      }
    }
    if (r.causation && causationSeen && r.causation_state !== "not_applicable") {
      const sup = this.#supersededBy(r.causation);
      if (sup.length) causes.push({ cause: "causation_superseded", why: word("consequences.why.causation_inquiry_superseded") });
      else if (r.causation_state === "established") {
        const head = this.record.head(r.causation);
        const own = !!head && CONCLUDED.has(head.currentState);
        let reopened = !!head && !own && !this.#concluded(r.causation, head.currentState, r.project, who);
        if (!reopened && own) {
          /** @type {import("../inquiry/index.mjs").ReadRefusal | import("../inquiry/index.mjs").StateHistory | null} */
          let h = null;
          try { h = this.inquiry.stateHistory(r.causation); } catch { h = null; }
          reopened = !!(h && h.ok && h.transitions.some((t) => t.to === "open" && t.at && instantOrder(t.at, r.at) > 0));
        }
        if (reopened) causes.push({ cause: "causation_reopened", why: word("consequences.why.causation_inquiry_reopened") });
      }
    }
    return causes;
  }

  /* ===================================================================== *
   * R6, R7: READS
   * ===================================================================== */

  /** R6, R13: one part, superseded or not, with its links; absent and unseen are one answer.
   *  @param {{ id?: Given, viewer?: Viewer }} [args] @returns {{ ok: true, part: PartAnswer } | Refusal} */
  consequenceRead({ id = null, viewer = null } = {}) {
    const r = this.#part(id, viewer);
    if (!r) return noSuchPart(id);
    return { ok: true, part: this.#answer(r, viewer) };
  }

  /* The live parts of a determination (not revised by a successor), optionally of one standard, in id order. */
  /** @param {string} determination @param {string | null} [standard] @returns {PartRow[]} */
  #liveParts(determination, standard = null) {
    /* Own channel: `consequence_parts` rows. */
    return /** @type {PartRow[]} */ (this.#rows(`SELECT p.* FROM consequence_parts p WHERE p.determination=? AND (? IS NULL OR p.standard=?)
        AND NOT EXISTS (SELECT 1 FROM consequence_parts s WHERE s.supersedes = p.bundle_id) ORDER BY p.bundle_id`,
      determination, standard, standard));
  }

  /** R7: every live part of the determination, totals only within one state, unit and currency, and the parts that
   *  are undetermined or unproven, in front of the member.
   *  @param {{ determination?: Given, standard?: Given, viewer?: Viewer }} [args] @returns {PartsAnswer} */
  consequencesOf({ determination = null, standard = null, viewer = null } = {}) {
    const d = this.#determination(determination, viewer);
    /* conformance's answer is a new record, `ok: false` (conformance states no kinds of its own yet): its copy, with
       the same members in the same order, states that `ok`. */
    if (!d || !this.#seesProject(d.project, viewer)) return { ...noSuchDetermination(determination ?? null), ok: false };
    const rows = this.#liveParts(d.id, str(standard)).filter((r) => this.#seesProject(r.project, viewer));
    const parts = rows.map((r) => this.#answer(r, viewer));
    /** @type {Map<string, PartGroup>} */
    const groups = new Map();
    for (const p of parts) {
      if (p.state === "undetermined" || !p.measure) continue;
      const key = `${p.state}\u0000${p.measure.unit}\u0000${p.measure.currency ?? ""}`;
      if (!groups.has(key)) groups.set(key, { state: p.state, unit: p.measure.unit, currency: p.measure.currency ?? null, items: [] });
      /* Own kinds: the group is set just above. */
      /** @type {PartGroup} */ (groups.get(key)).items.push(p);
    }
    /* Own kinds: each part gathered holds a measure (the loop above). */
    const totals = [...groups.values()].map((g) => ({ state: g.state, unit: g.unit, currency: g.currency,
      ...addMeasures(/** @type {Measure[]} */ (g.items.map((p) => p.measure))), parts: g.items.map((p) => p.id),
      says: word("consequences.says.parts_added_parts", { state: String(g.state), unit: String(g.unit), currency: String(g.currency ? ` (${g.currency})` : "") }) }));
    return { ok: true, determination: d.id, standard: str(standard), parts, totals,
             undetermined: parts.filter((p) => p.state === "undetermined").map((p) => p.id),
             unproven: parts.filter((p) => p.causation.state === "unproven").map((p) => p.id),
             says: parts.length ? word("consequences.says.part_computed_assessed")
                                : word("escalation.consequence_recorded") };
  }

  /* ===================================================================== *
   * R9: ADDRESSED
   * ===================================================================== */

  /** R9: a member records a part addressed or not, with evidence and a reason.
   *  @param {AddressedArgs} [args] @returns {AddressedRecorded} */
  addressedRecord(args = {}) {
    const { id = null, state = null, evidence = null, reason = null, words = undefined, author = null, viewer = null } = args;
    if (machine(author))
      return refuse("MACHINE_CANNOT_ADDRESS", localize("consequences.index.whether_a_consequence_has_been", "whether a consequence has been addressed is a member's judgment, with evidence; a machine never records it. Nothing was written."));
    const who = viewer ?? str(author);
    const r = this.#part(id, who);
    if (!r) return noSuchPart(id, true);
    const next = this.#successor(r.bundle_id);
    if (next) return alreadySuperseded(r.bundle_id, next);
    const denied = this.#participantRefusal(r.project, author, "addressedRecord"); if (denied) return denied;
    if (!/** @type {readonly Given[]} */ (ADDRESSED_STATES).includes(state))
      return refuse("ADDRESSED_UNKNOWN_STATE", localize("consequences.index.a_part_is_recorded_addressed", "a part is recorded {ADDRESSED_STATES}. Nothing was written.", { ADDRESSED_STATES: String(ADDRESSED_STATES.join(" or ")) }),
                    { state: state ?? null });
    /* R9 (T45): the reason is required for both states, at most 2,000 characters. */
    if (!str(reason))
      return refuse("ADDRESSED_NO_REASON", localize("consequences.index.whether_a_part_is_addressed", "whether a part is addressed or not is said with a reason.{NOTHING}", { NOTHING: String(NOTHING) }));
    /* Own channel (case 4): the reason, a string by the check above; the state, one of `ADDRESSED_STATES`. */
    if ([.../** @type {string} */ (reason).trim()].length > STATEMENT_MAX)
      return refuse("ADDRESSED_BAD_REASON", localize("consequences.index.a_reason_is_at_most_2", "a reason is at most {STATEMENT_MAX} characters.{NOTHING}", { STATEMENT_MAX: String(STATEMENT_MAX), NOTHING: String(NOTHING) }));
    /* R9 (T45; v0.2 rule 17): no percentage, share, ratio or score of redress, anywhere in the statement. */
    const figureKey = redressFigureKey(args);
    if (figureKey || (Array.isArray(words) && words.some((x) => typeof x === "string" && x.includes("%"))))
      return refuse("ADDRESSED_NO_PERCENTAGE", localize("consequences.index.v1_redress_as_a_figure", "{v1} redress as a figure; say it in words, with evidence.{NOTHING}", { v1: String(figureKey ? `"${figureKey}" states` : "a % in words states"), NOTHING: String(NOTHING) }), figureKey ? { key: figureKey } : {});
    /* R9 (T45): the plain words, at most five distinct of the list, on `addressed` alone. */
    /** @type {GivenList | null} */
    let plain = null;
    if (words !== undefined && words !== null) {
      const list = Array.isArray(words) ? words : null;
      const why = state !== "addressed" ? word("consequences.text.plain_words_carried")
        : !list ? word("consequences.text.words_list")
        : list.some((x) => !/** @type {readonly Given[]} */ (ADDRESSED_WORDS).includes(x)) ? word("consequences.text.word", { addressed_words: String(ADDRESSED_WORDS.join(", ")) })
        : new Set(list).size !== list.length ? word("consequences.text.word_given_once")
        : list.length > ADDRESSED_WORDS_MAX ? word("consequences.text.words", { addressed_words_max: String(ADDRESSED_WORDS_MAX) }) : null;
      if (why) return refuse("ADDRESSED_WORD_REFUSED", `${why}.${NOTHING}`);
      /* Own channel (case 4): the words, a list by `why` above. */
      plain = [.../** @type {GivenList} */ (list)];
    }
    const ev = evidence == null ? [] : Array.isArray(evidence) ? evidence : [evidence];
    if (state === "addressed" && !ev.length)
      return refuse("ADDRESSED_NO_EVIDENCE", localize("consequences.index.a_consequence_is_recorded_addressed", "a consequence is recorded addressed with the evidence that it was: content or findings in the record. Partial redress does not end an escalation. Nothing was written."));
    const unseen = this.#evidenceRefusal(ev, who, "evidence is"); if (unseen) return unseen;
    const at = this.#when();
    this.record.transact(() => this.sql.exec(`INSERT INTO consequence_addressed (part_id, state, evidence, reason, author, at,
      words) VALUES (?,?,?,?,?,?,?)`, r.bundle_id, /** @type {string} */ (state), JSON.stringify(ev.map(String)), /** @type {string} */ (reason).trim(), str(author), at,
      json(plain)));
    return { ok: true, id: r.bundle_id, state, evidence: ev.map(String), reason: /** @type {string} */ (reason).trim(), ...(plain ? { words: plain } : {}),
             by: str(author), at };
  }

  /** R9: per part, and overall: `addressed` only when every live part is addressed; any undetermined part or unproven
   *  causation makes it `undetermined` (what is not known cannot be addressed); otherwise any part not addressed, or
   *  never assessed, makes it `not_addressed`. No live part is `undetermined`, "no consequence recorded" (K172). Read
   *  for a superseded determination too (escalation R14).
   *  @param {{ determination?: Given, viewer?: Viewer }} [args] @returns {AddressedState} */
  addressed({ determination = null, viewer = null } = {}) {
    const d = this.#determination(determination, viewer);
    /* conformance's answer is a new record, `ok: false` (conformance states no kinds of its own yet): its copy, with
       the same members in the same order, states that `ok`. */
    if (!d || !this.#seesProject(d.project, viewer)) return { ...noSuchDetermination(determination ?? null), ok: false };
    const parts = this.#liveParts(d.id).filter((r) => this.#seesProject(r.project, viewer)).map((r) => {
      const a = this.#addressedOf(r.bundle_id);
      return { id: r.bundle_id, standard: r.standard, part_state: r.state, causation: r.causation_state,
               addressed: a ? a.state : "never_assessed" };
    });
    if (!parts.length)
      return { ok: true, determination: d.id, state: "undetermined", parts, why: word("escalation.consequence_recorded") };
    const open = parts.filter((p) => p.part_state === "undetermined" || p.causation === "unproven");
    if (open.length)
      return { ok: true, determination: d.id, state: "undetermined", parts,
               why: word("consequences.why.undetermined_unproven_consequences", { id: String(open.map((p) => p.id).join(", ")), are: String(open.length === 1 ? "is" : "are") }) };
    const not = parts.filter((p) => p.addressed !== "addressed");
    if (not.length)
      return { ok: true, determination: d.id, state: "not_addressed", parts,
               why: word("consequences.why.addressed_assessed_partial", { id: String(not.map((p) => p.id).join(", ")), are: String(not.length === 1 ? "is" : "are") }) };
    return { ok: true, determination: d.id, state: "addressed", parts, why: word("consequences.why.live_part_recorded") };
  }

  /* ===================================================================== *
   * R17–R21, R23 (T45): THE SUCCESS RECORD. Per matter, a member's statement of what changed and when, on evidence,
   * optionally with figures computed exactly as R2 computes a part (R18); it may state the sequence of events, and says
   * the group's action caused the change only on evidence other than the group's own act (R19). Never a consequence
   * part (R23): no read of parts reads, lists or counts one. Its own append-only rows (`success_records`), fenced by
   * its project as a part is (R13), declared to purge, which every read answers from. Since T46 (R24) each is also a
   * `SUC-` record object of type `success_record`, promoted through `promotion` in the act that records it, with history,
   * audit and export as a part has (R14); one recorded in the rows before T46 is promoted at the module's creation.
   * ===================================================================== */

  /** R19: `actions` registers, once, the reader of the group's own acts: `fn({ids, viewer})` answers the ids that are an
   *  action of this group or the capture of one of its `sent` entries. A second registration, or a malformed one, is
   *  membership's refusal (`listenerRefusal`, K31's pattern).
   *  @param {OwnActReader | Given} fn the reader; anything else is refused (LISTENER_MALFORMED)
   *  @param {string} [module] @returns {OwnActRegistered} */
  registerOwnActReader(fn, module = "actions") {
    const refused = listenerRefusal(this.#ownActReader ? { module: this.#ownActReader.module } : null, module, fn);
    if (refused) return refused;
    /* membership refuses anything but a function first (LISTENER_MALFORMED), so `fn` is one here. */
    if (typeof fn === "function") this.#ownActReader = { module, fn };
    return { ok: true, module };
  }

  /** R17: record a success record. Synchronous, except that a figure naming a calculation operand answers a promise of
   *  the same answer (R2's rule).
   *  @param {SuccessArgs} [args] @returns {SuccessRecorded | Promise<SuccessRecorded>} */
  successRecord(args = {}) { return this.#success(args, null); }

  /** R21: a success record is never edited: a revision records a successor with R17's refusals and a reason; the
   *  earlier one stays readable with the link. Each field not given is carried from the earlier record.
   *  @param {SuccessReviseArgs} [args] @returns {SuccessRecorded | Promise<SuccessRecorded>} */
  successRevise(args = {}) {
    const { id = null, reason = null, author = null, viewer = null } = args;
    const who = viewer ?? (str(author) || null);
    const machineRefused = this.#successRefusal("machine", { author });
    if (machineRefused) return machineRefused;
    const old = this.#successRow(id, who);
    if (!old) return noSuchSuccessRecord(id, true);
    const next = this.#successSuccessor(old.id);
    if (next) return successSuperseded(old.id, next);
    if (!str(reason))
      return refuse("SUCCESS_NO_REASON", localize("consequences.index.a_revision_of_a_success", "a revision of a success record says why.{NOTHING}", { NOTHING: String(NOTHING) }));
    /* Own channel (case 4): the reason, a string by the check above. */
    if ([.../** @type {string} */ (reason).trim()].length > STATEMENT_MAX)
      return refuse("SUCCESS_BAD_REASON", localize("consequences.index.a_reason_is_at_most_3", "a reason is at most {STATEMENT_MAX} characters.{NOTHING}", { STATEMENT_MAX: String(STATEMENT_MAX), NOTHING: String(NOTHING) }));
    /** @param {"matter" | "statement" | "changed_on" | "evidence" | "figures" | "sequence" | "cause"} k @param {Given} stored
     *  @returns {Given} */
    const pick = (k, stored) => (k in args ? args[k] : stored);
    /* Own channel: the record's figures column, a list as `#successLand` wrote it. */
    const figures = (/** @type {FigureHeld[] | null} */ (parse(old.figures)) || []).map((f) => ({ label: f.label, basis: f.basis }));
    return this.#success({
      project: old.project, matter: pick("matter", parse(old.matter)), statement: pick("statement", old.statement),
      changed_on: pick("changed_on", old.changed_on), evidence: pick("evidence", parse(old.evidence)),
      figures: pick("figures", figures), sequence: pick("sequence", old.sequence), cause: pick("cause", parse(old.cause)),
      author, viewer,
    }, { supersedes: old.id, reason: /** @type {string} */ (reason).trim() });
  }

  /** R18: a figure computed for a member to adopt: `{ok: true, figure}`, labelled machine work when a machine computed
   *  it, or R2's refusal. Writes nothing; a machine may call it, and never records the success record (R17).
   *  @param {FigureArgs} [args] @returns {FigureComputedAnswer | Promise<FigureComputedAnswer>} */
  successFigure({ label = null, basis = null, author = null, viewer = null } = {}) {
    const who = viewer ?? (str(author) || null);
    const f = this.#successFigures([{ label, basis }], who, machine(author));
    /** @param {FiguresComputed} r @returns {FigureComputedAnswer} */
    const done = (r) => (r.ok === false ? r : { ok: true, figure: r.figures[0] });
    return !Consequences.#inHand(f) ? f.then(done) : done(f);
  }

  /* R17's refusals in order; R18's and R19's in their places. */
  /** @param {SuccessArgs} args @param {Revision | null} rev @returns {SuccessRecorded | Promise<SuccessRecorded>} */
  #success({ project = null, matter = null, statement = null, changed_on = null, evidence = null, figures = null,
             sequence = null, cause = null, author = null, viewer = null } = {}, rev) {
    const who = viewer ?? (str(author) || null);
    const early = this.#successRefusal("machine", { author })
      || this.#successRefusal("project", { project, who })
      || this.#successRefusal("participant", { project, author })
      || this.#successRefusal("statement", { statement, sequence })
      || this.#successRefusal("date", { changed_on })
      || this.#successRefusal("evidence", { evidence, who });
    if (early) return early;
    const figs = figures == null ? [] : figures;
    const computed = this.#successFigures(figs, who, false);
    /** @param {FiguresComputed} fr @returns {SuccessRecorded} */
    const then = (fr) => {
      if (fr.ok === false) return fr;
      const c = this.#causeRefusal(cause, who);
      if (c && c.ok === false) return c;
      const large = this.#successRefusal("size", { evidence, figures: figs, sequence });
      if (large) return large;
      /* Own channel (case 4): the project, statement, date and evidence, each checked by `#successRefusal` above. */
      return this.#successLand({ project: /** @type {string} */ (project).trim(), matter,
        statement: /** @type {string} */ (statement).trim(), changed_on: /** @type {string} */ (changed_on).trim(),
        evidence: /** @type {GivenList} */ (evidence).map(String), figures: fr.figures, sequence: str(sequence), cause: c ? c.cause : null,
        author: str(author), who, rev });
    };
    return !Consequences.#inHand(computed) ? computed.then(then) : then(computed);
  }

  /* R17: one refusal of a success record's own conditions, or null. Every code of R17's is minted here (K231). */
  /** @param {SuccessCheck} which @param {SuccessCheckArgs} a @returns {Refusal | ProjectUnseen | null} */
  #successRefusal(which, a) {
    if (which === "machine")
      return machine(a.author) ? refuse("MACHINE_CANNOT_RECORD_SUCCESS", localize("consequences.index.a_success_record_is_a", "a success record is a member's statement; a machine may compute a figure for a member to adopt, and never records one.{NOTHING}", { NOTHING: String(NOTHING) })) : null;
    /* Own channel (case 4): a project the caller names, a string by `str` here, and by this check before
       `participant`; the same of a statement, below. */
    if (which === "project")
      return !str(a.project) || !this.#seesProject(/** @type {string} */ (a.project).trim(), a.who ?? INTERNAL) || !this.#projectHeld(/** @type {string} */ (a.project).trim())
        ? noSuchProject(str(a.project)) : null;
    if (which === "participant") {
      const denied = this.membership.projectAuthority(/** @type {string} */ (a.project).trim(), str(a.author), "joined", "successRecord");
      return denied ? refuse("SUCCESS_NOT_A_PARTICIPANT", localize("consequences.index.recording_a_success_is_work", "recording a success is work inside {project}, and {str} has not joined it.{NOTHING}", { project: String(/** @type {string} */ (a.project).trim()), str: String(str(a.author)), NOTHING: String(NOTHING) }), { project: /** @type {string} */ (a.project).trim() }) : null;
    }
    if (which === "statement") {
      if (!str(a.statement) || [.../** @type {string} */ (a.statement).trim()].length > STATEMENT_MAX)
        return refuse("SUCCESS_NO_STATEMENT", localize("consequences.index.what_changed_is_stated_in", "what changed is stated in the member's words, 1 to {STATEMENT_MAX} characters.{NOTHING}", { STATEMENT_MAX: String(STATEMENT_MAX), NOTHING: String(NOTHING) }));
      if (a.sequence != null && typeof a.sequence !== "string")
        return refuse("SUCCESS_NO_STATEMENT", localize("consequences.index.the_sequence_of_events_is", "the sequence of events is the member's text.{NOTHING}", { NOTHING: String(NOTHING) }), { part: "sequence" });
      return null;
    }
    if (which === "date")
      return isSuccessDate(a.changed_on) ? null : refuse("SUCCESS_BAD_DATE", localize("consequences.index.when_the_change_took_place", "when the change took place is a real calendar date, YYYY-MM-DD, or an EDTF band of dates.{NOTHING}", { NOTHING: String(NOTHING) }), { changed_on: a.changed_on ?? null });
    if (which === "evidence") {
      const ev = a.evidence;
      const unseen = Array.isArray(ev) ? ev.filter((x) => !this.#resolvesEvidence(x, a.who ?? INTERNAL)) : null;
      /* Own kinds: `unseen` is a list wherever the evidence is. */
      return !Array.isArray(ev) || !ev.length || /** @type {GivenList} */ (unseen).length ? refuse("SUCCESS_NO_EVIDENCE", localize("consequences.index.a_success_rests_on_evidence", "a success rests on evidence: content or findings this record holds and you may see.{NOTHING}", { NOTHING: String(NOTHING) })) : null;
    }
    /* size: the caps, named. Own channel (case 4): the evidence and the figures are lists by the checks before it. */
    /** @type {[string, number] | null} */
    const over = /** @type {GivenList} */ (a.evidence).length > SUCCESS_LIMITS.evidence ? ["evidence", SUCCESS_LIMITS.evidence]
      : /** @type {GivenList} */ (a.figures).length > SUCCESS_LIMITS.figures ? ["figures", SUCCESS_LIMITS.figures]
      : typeof a.sequence === "string" && [...a.sequence.trim()].length > SUCCESS_LIMITS.sequence ? ["sequence", SUCCESS_LIMITS.sequence]
      : null;
    return over ? refuse("SUCCESS_TOO_LARGE", localize("consequences.index.v1_is_over_its_cap", "{v1} is over its cap of {v2}.{NOTHING}", { v1: String(over[0]), v2: String(over[1]), NOTHING: String(NOTHING) }),
                         { part: over[0], cap: over[1] }) : null;
  }

  /* R17: whether a project is held (membership answers sight for a held one only). */
  /** @param {string} project @returns {boolean} */
  #projectHeld(project) {
    const info = this.record.bundleInfo(project);
    return !!info && normalizeType(info.type) === "project";
  }

  /* R18: each figure `{label, basis: {op, operands}}` computed exactly as R2 computes a part (`#computation`, figure
     mode: no measure, its unit and currency the arithmetic's), with its operands shown and the weakest grade named. A
     stated `value` or `range` is SUCCESS_FIGURE_NOT_COMPUTED; R2's refusals are the act's. `{figures}`, a refusal, or a
     promise of either (a calculation operand). */
  /** @param {Given} figures @param {string | null} who @param {boolean} byMachine
   *  @returns {FiguresComputed | Promise<FiguresComputed>} */
  #successFigures(figures, who, byMachine) {
    if (!Array.isArray(figures))
      return basisUnreadable(localize("consequences.index.a_success_records_figures", "a success record's figures are a list, each {label, basis: {op, operands}}"));
    for (const [i, f] of figures.entries()) {
      if (!isObj(f) || !str(f.label) || /** @type {string} */ (f.label).trim().length > 200)
        return basisUnreadable(localize("consequences.index.figure_i_is_label", "figure {i} is {label, basis: {op, operands}}, its label words of at most 200 characters", { i: String(i) }),
                               { figure: i });
      const stated = ["value", "range"].some((k) => k in f || (isObj(f.basis) && k in f.basis));
      if (stated || !isObj(f.basis) || !("op" in f.basis || "operands" in f.basis))
        return refuse("SUCCESS_FIGURE_NOT_COMPUTED", localize("consequences.index.figure_i_is_computed_from", "figure {i} ({label}) is computed from cited sources, never stated: give its computation {op, operands}.{NOTHING}", { i: String(i), label: String(str(f.label) ?? "unlabelled"), NOTHING: String(NOTHING) }), { figure: i });
    }
    /* Own channel (case 4): every figure is `{label, basis}`, its label words and its basis a record, by the checks
       above; and in figure mode `#finish` makes a figure (`FigureComputed`), never a part's basis. */
    const all = /** @type {{ readonly label: string, readonly basis: GivenRecord }[]} */ (figures).map((f) => this.#computation(f.basis, null, who, true));
    /** @param {(PartBasis | FigureComputed | Refusal)[]} rs @returns {FiguresComputed} */
    const shape = (rs) => {
      const bad = rs.find(/** @param {PartBasis | FigureComputed | Refusal} r @returns {r is Refusal} */ (r) => r.ok === false);
      if (bad) return bad;
      return { ok: true, figures: rs.map((r, i) => figureAnswer(/** @type {{ readonly label: string }} */ (figures[i]), /** @type {FigureComputed} */ (r), byMachine)) };
    };
    return !all.every((r) => Consequences.#inHand(r)) ? Promise.all(all).then(shape) : shape(all);
  }

  /* R19: the cause, checked: null without one; `{ok: true, cause}`; or its refusal. The own-act reader decides
     SUCCESS_CAUSE_OWN_ACT_ONLY; with none, or one that throws or answers no list, the cause is unchecked and refused. */
  /** @param {Given} cause @param {string | null} who @returns {CauseChecked | Refusal | null} */
  #causeRefusal(cause, who) {
    if (cause === null || cause === undefined) return null;
    /** @type {GivenRecord} */
    const c = isObj(cause) ? cause : {};
    /* Own channel (case 4): the statement, a string by `str` here. */
    if (!str(c.statement) || [.../** @type {string} */ (c.statement).trim()].length > STATEMENT_MAX)
      return refuse("SUCCESS_CAUSE_UNSTATED", localize("consequences.index.that_the_teams_action_caused", "that the team's action caused the change is stated in the member's words, 1 to {STATEMENT_MAX} characters.{NOTHING}", { STATEMENT_MAX: String(STATEMENT_MAX), NOTHING: String(NOTHING) }));
    const ev = c.evidence;
    if (!Array.isArray(ev) || !ev.length || ev.length > SUCCESS_LIMITS.evidence
        || ev.some((x) => !this.#resolvesEvidence(x, who ?? INTERNAL)))
      return refuse("SUCCESS_CAUSE_NOT_EVIDENCED", localize("consequences.index.a_cause_rests_on_1", "a cause rests on 1 to {evidence} items of evidence this record holds and you may see.{NOTHING}", { evidence: String(SUCCESS_LIMITS.evidence), NOTHING: String(NOTHING) }));
    const ids = ev.map(String);
    /** @type {Given} */
    let own = null;
    try { own = this.#ownActReader ? this.#ownActReader.fn({ ids: [...ids], viewer: who ?? INTERNAL }) : null; } catch { own = null; }
    if (!Array.isArray(own))
      return refuse("SUCCESS_CAUSE_UNCHECKABLE", localize("consequences.index.whether_the_causes_evidence_is", "whether the cause's evidence is only the team's own acts could not be read, so the cause is not accepted; the sequence of events may be stated instead.{NOTHING}", { NOTHING: String(NOTHING) }));
    const mine = new Set(own.map(String));
    if (ids.every((x) => mine.has(x)))
      return refuse("SUCCESS_CAUSE_OWN_ACT_ONLY", localize("consequences.index.every_item_of_the_causes", "every item of the cause's evidence is the team's own act, which is never evidence that it caused the change; the sequence of events may be stated instead.{NOTHING}", { NOTHING: String(NOTHING) }));
    return { ok: true, cause: { statement: /** @type {string} */ (c.statement).trim(), evidence: ids } };
  }

  /* R17, R24: the record written, once every check has passed: its row, and its `SUC-` record object promoted in the
     same transaction, so a promotion refused writes nothing. Its id is minted in `ID_TABLE`'s form for `SUC`
     (sequential, record-grammar R59), stepping past any id a record of T45's own minting already holds. */
  /** @param {SuccessLanding} landing @returns {SuccessRecorded} */
  #successLand({ project, matter, statement, changed_on, evidence, figures, sequence, cause, author, who, rev }) {
    this.#promoteHeld();
    const at = this.#when();
    return this.record.transact(() => {
      const id = this.#mintSuccessId(at.slice(0, 4));
      if (!id) return mintExhausted(SUCCESS_PREFIX);
      /** @type {SuccessFields} */
      const row = { id, project, matter: json(matter), statement, changed_on, evidence: JSON.stringify(evidence),
        figures: JSON.stringify(figures), sequence, cause: json(cause), author, at, supersedes: rev ? rev.supersedes : null,
        reason: rev ? rev.reason : null };
      const done = this.#promoteSuccess(row);
      if (done.ok === false) return done;
      this.sql.exec(`INSERT INTO success_records (id, project, matter, statement, changed_on, evidence, figures, sequence,
          cause, author, at, supersedes, reason) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        row.id, row.project, row.matter, row.statement, row.changed_on, row.evidence, row.figures, row.sequence, row.cause,
        row.author, row.at, row.supersedes, row.reason);
      /* Own channel: the `success_records` row just written. */
      return { ok: true, id, success: this.#successAnswer(/** @type {SuccessRow} */ (this.#one(`SELECT * FROM success_records WHERE id=?`, id)), who) };
    });
  }

  /* R24: the next `SUC-<year>-NNNN` from record-core's counter that no success record, and no record object, holds (a T45
     id was four random digits); null after 64 held in a row. Inside the caller's transaction. */
  /** @param {string} year @returns {string | null} */
  #mintSuccessId(year) {
    for (let i = 0; i < 64; i++) {
      const got = this.record.allocId(SUCCESS_PREFIX, year);
      /* record-core answers `{id}`, or its refusal (`ok: false`), which holds no id: then none is drawn. */
      const id = got && !("ok" in got) ? got.id : null;
      if (!id) return null;
      if (!this.#one(`SELECT 1 AS x FROM success_records WHERE id=?`, id) && !this.record.bundleInfo(id)) return id;
    }
    return null;
  }

  /* R24: a success record's row promoted as its `success_record` object: created at the row's time, by its author, in
     its project (so membership fences the object as the reads are fenced, R13), state `recorded`. */
  /** @param {SuccessFields} row @returns {PromoteAnswer} */
  #promoteSuccess(row) {
    return this.promotion.promote({ bundleId: row.id, base: null, snapKey: `${second(row.at).replace(/[-:]/g, "")}_${rand(4)}`,
      author: str(row.author) ?? INTERNAL, files: [{ path: "bundle.md", text: successDoc(row) }],
      meta: { object_type: SUCCESS_TYPE, title: successTitle(row), current_state: "recorded", created: row.at,
              last_updated: row.at } });
  }

  /* R24 (N911): every success record held in this module's rows with no record object (recorded before T46) promoted,
     in id order, with its id, fields, author and time unchanged (its successor's `supersedes` names it, as before). One
     the record refuses (no producing group set yet, say) is left in its rows, read as before, and
     tried again at the next success record written or the module's next creation. Never throws. */
  /** @type {boolean} */
  #heldPending = true;
  /** @returns {HeldPromoted} */
  #promoteHeld() {
    if (!this.#heldPending) return { ok: true, promoted: [] };
    /** @type {string[]} */
    const promoted = [], left = /** @type {string[]} */ ([]);
    /** @type {SuccessRow[]} */
    let rows = [];
    /* Own channel: `success_records` rows. */
    try { rows = /** @type {SuccessRow[]} */ (this.#rows(`SELECT * FROM success_records ORDER BY id`)); } catch { return { ok: false, promoted, left }; }
    for (const r of rows) {
      if (this.record.bundleInfo(r.id)) continue;
      /** @type {PromoteAnswer | { ok: false }} */
      let done;
      try { done = this.record.transact(() => this.#promoteSuccess(r)); } catch (e) { done = { ok: false }; }
      (done && done.ok !== false ? promoted : left).push(r.id);
    }
    this.#heldPending = left.length > 0;
    return { ok: !left.length, promoted, left };
  }

  /** R24: promote the success records held before T46 (`#promoteHeld`); the module's creation calls it. Answers
   *  `{ok, promoted, left}`, the ids promoted now and those the record refused. @returns {HeldPromoted} */
  promoteHeldSuccessRecords() { this.#heldPending = true; return this.#promoteHeld(); }

  /* A success record's row, or null when absent or in a project the viewer may not see (R13's one answer). */
  /** @param {Given} id @param {Viewer} viewer @returns {SuccessRow | null} */
  #successRow(id, viewer) {
    if (!str(id)) return null;
    /* Own channel: a `success_records` row, for the id the caller names (case 4: a string by the check above). */
    const r = /** @type {SuccessRow | null} */ (this.#one(`SELECT * FROM success_records WHERE id=?`, /** @type {string} */ (id).trim()));
    return r && this.#seesProject(r.project, viewer) ? r : null;
  }

  /** @param {string} id @returns {string | null} */
  #successSuccessor(id) { return /** @type {{ id: string } | null} */ (this.#one(`SELECT id FROM success_records WHERE supersedes=?`, id))?.id ?? null; }

  /* R20, R15: a success record as the viewer may see it: evidence, a figure's operands and the cause's evidence the
     viewer may not see leave their lists, `out_of_view: true` saying only that something was withheld. */
  /** @param {SuccessRow} r @param {Viewer} viewer @returns {SuccessAnswer} */
  #successAnswer(r, viewer) {
    const who = viewer ?? INTERNAL;
    let withheld = false;
    /** @param {GivenList} ids @returns {GivenList} */
    const seen = (ids) => { const out = ids.filter((x) => this.#resolvesEvidence(x, who)); if (out.length < ids.length) withheld = true; return out; };
    /* Own channel: the record's JSON columns, as `#successLand` wrote them. */
    const figures = (/** @type {FigureHeld[] | null} */ (parse(r.figures)) || []).map((f) => {
      /** @type {Map<number, number>} */
      const place = new Map();
      const operands = (f.operands || []).filter((o, i) => {
        const ok = this.#seesOperand(o.kind, /** @type {string} */ (o[/** @type {string} */ (o.kind)]), who);
        if (ok) place.set(i, place.size); else withheld = true;
        return ok;
      });
      const g = f.grade ? { ...f.grade, why: figureGradeWhy(f.grade, place) } : f.grade;
      const u = f.undetermined ? { ...f.undetermined, why: place.size < (f.operands || []).length
        ? UNDETERMINED_WHY[f.undetermined.code] ?? f.undetermined.why : f.undetermined.why } : undefined;
      const basis = f.basis ? { ...f.basis, operands: (f.basis.operands || []).filter((o, i) => place.has(i)) } : f.basis;
      return { ...f, basis, operands, ...(g ? { grade: g } : {}), ...(u ? { undetermined: u } : {}) };
    });
    const cause = /** @type {{ statement: Given, evidence?: GivenList } | null} */ (parse(r.cause));
    const next = this.#successSuccessor(r.id);
    /** @type {SuccessAnswer} */
    const out = { id: r.id, project: r.project, matter: parse(r.matter), statement: r.statement, changed_on: r.changed_on,
      evidence: seen(/** @type {GivenList | null} */ (parse(r.evidence)) || []), figures,
      sequence: r.sequence ? { text: r.sequence, key: SEQUENCE_NOT_CAUSE, says: consequencesWords(SEQUENCE_NOT_CAUSE) } : null,
      cause: cause ? { statement: cause.statement, evidence: seen(cause.evidence || []) } : null,
      ...(cause ? {} : { cause_key: CAUSE_NOT_STATED, cause_says: consequencesWords(CAUSE_NOT_STATED) }),
      author: r.author, at: r.at, supersedes: r.supersedes, reason: r.reason, superseded_by: next, live: !next,
      carries: this.#carriesOf(r.id) };
    if (withheld) out.out_of_view = true;
    return out;
  }

  /* R15's sight of one operand, by its kind (R2's three). */
  /** @param {Given} kind @param {string} ref @param {string} who @returns {boolean} */
  #seesOperand(kind, ref, who) {
    if (kind === "money") return this.#seesFact(ref, who);
    if (kind === "calculation") return this.#seesCalculation(ref, who);
    const row = this.content.contentRow(ref);
    return !!row && this.membership.inSight(row.bundle_id, who);
  }

  /** @param {string} recordId @param {string | null} [ref] @returns {CarryAnswer[]} */
  #carriesOf(recordId, ref = null) {
    /* Own channel: `consequence_carries` rows. */
    return /** @type {CarryRow[]} */ (this.#rows(`SELECT * FROM consequence_carries WHERE record_id=? AND (? IS NULL OR ref=?) ORDER BY seq`,
                      recordId, ref, ref))
      .map((c) => ({ carried: c.outcome, kind: c.kind, case: c.case_id, by: c.by, at: c.at }));
  }

  /** R20: one success record, superseded or not, with its links and carries; absent and unseen are one answer.
   *  @param {{ id?: Given, viewer?: Viewer }} [args] @returns {{ ok: true, success: SuccessAnswer } | Refusal} */
  successRecordRead({ id = null, viewer = null } = {}) {
    const r = this.#successRow(id, viewer);
    if (!r) return noSuchSuccessRecord(id);
    return { ok: true, success: this.#successAnswer(r, viewer) };
  }

  /** R20: the live success records the viewer may see, of one project or matter if named, at most 200 per page in id
   *  order after `after`, `truncated` when more follow. A project the viewer may not see is membership's one answer.
   *  @param {SuccessPageArgs} [args] @returns {SuccessPage} */
  successRecordsFor({ project = null, matter = null, after = null, limit = null, viewer = null } = {}) {
    /* Own channel (case 4): the project, a string by `str`; the limit, an integer by `Number.isInteger`. */
    if (str(project) && (!this.#seesProject(/** @type {string} */ (project).trim(), viewer) || !this.#projectHeld(/** @type {string} */ (project).trim())))
      return noSuchProject(/** @type {string} */ (project).trim());
    const n = Number.isInteger(limit) && /** @type {number} */ (limit) > 0 ? Math.min(/** @type {number} */ (limit), SUCCESS_PAGE_MAX) : SUCCESS_PAGE_MAX;
    const key = matter == null ? null : canonical(matter);
    /* Own channel: `success_records` rows. */
    const rows = /** @type {SuccessRow[]} */ (this.#rows(`SELECT r.* FROM success_records r WHERE (? IS NULL OR r.project=?) AND (? IS NULL OR r.id > ?)
        AND NOT EXISTS (SELECT 1 FROM success_records s WHERE s.supersedes = r.id) ORDER BY r.id`,
      str(project), str(project), str(after), str(after)))
      .filter((r) => this.#seesProject(r.project, viewer) && (key === null || canonical(parse(r.matter)) === key));
    const page = rows.slice(0, n);
    /* Own kinds: a page followed by more is not empty. */
    return { ok: true, records: page.map((r) => this.#successAnswer(r, viewer)), truncated: rows.length > n,
             ...(rows.length > n ? { next: /** @type {SuccessRow} */ (page[page.length - 1]).id } : {}) };
  }

  /* ===================================================================== *
   * R22 (T45): CARRYING AN OUTCOME INTO THE CASE'S NEXT EDITION, only through case-inputs' `carryOutcome` (its R9; T47, N908),
   * reached on the one case-inputs instance for the host (`caseInputsOf`); its refusals and answer pass through unchanged.
   * Only text and cites pass: figures, sequence and cause stay here, unpublished, so a carried outcome states no cause.
   * ===================================================================== */

  /** R22: `{carry, case, text?, author, viewer}`, `carry` one of `{success: id}`, `{addressed: part}` or
   *  `{cure: {determination, standard}}` (the job's reading, J1). Answers carryOutcome's answer.
   *  @param {CarryArgs} [args] @returns {Refusal | Given | MintExhausted} this module's refusal, conformance's passed
   *  through, or case-inputs' `carryOutcome`'s answer (its refusal of an id mint among them) */
  outcomeCarry({ carry = null, case: caseId = null, text = null, author = null, viewer = null } = {}) {
    if (machine(author))
      return refuse("MACHINE_CANNOT_CARRY", localize("consequences.index.carrying_an_outcome_into_a", "carrying an outcome into a case's next edition is a member's act.{NOTHING}", { NOTHING: String(NOTHING) }));
    const who = viewer ?? str(author);
    /** @type {GivenRecord} */
    const c = isObj(carry) ? carry : {};
    const which = ["success", "addressed", "cure"].filter((k) => c[k] !== undefined && c[k] !== null);
    /** @type {Carrying} */
    let out;
    if (which.length !== 1) return noSuchSuccessRecord(null, true, localize("consequences.index.a_carry_names_one", "a carry names one of {success}, {addressed} or {cure}", { success: "success", addressed: "addressed", cure: "cure" }));
    if (which[0] === "success") {
      const r = this.#successRow(c.success, who);
      if (!r) return noSuchSuccessRecord(c.success, true);
      const next = this.#successSuccessor(r.id);
      if (next) return successSuperseded(r.id, next);
      /* Own channel: the record's evidence column, a list as `#successLand` wrote it. */
      out = { record: r.id, ref: null, kind: CARRY_KINDS.success, text: r.statement, cites: citesOf(/** @type {GivenList | null} */ (parse(r.evidence)) || []),
              on: r.changed_on };
    } else if (which[0] === "addressed") {
      const p = this.#part(c.addressed, who);
      if (!p) return noSuchPart(c.addressed, true);
      const a = this.#addressedOf(p.bundle_id);
      if (!a || a.state !== "addressed")
        return refuse("CARRY_NOT_ADDRESSED", localize("consequences.index.bundle_id_s_latest_statement", "{bundle_id}'s latest statement is {v1}, not addressed.{NOTHING}", { bundle_id: String(p.bundle_id), v1: String(a ? a.state : "none"), NOTHING: String(NOTHING) }),
                      { part: p.bundle_id });
      /* Own channel: the addressed record's evidence column, a list as `addressedRecord` wrote it. */
      out = { record: p.bundle_id, ref: null, kind: CARRY_KINDS.addressed, text: a.reason, cites: citesOf(/** @type {GivenList | null} */ (parse(a.evidence)) || []),
              on: String(a.at).slice(0, 10) };
    } else {
      const cure = this.#standingCure(c.cure, who);
      if (cure.ok === false) return cure;
      out = { record: cure.determination, ref: cure.standard, kind: CARRY_KINDS.cure, text, cites: cure.cites, on: cure.on };
    }
    const ci = this.caseInputs;
    /* With neither a host nor a `caseInputs` given there is no case to carry into: the act fails, writing nothing. */
    if (!ci) throw new Error("consequences: outcomeCarry needs case-inputs, and neither a host nor case-inputs was given");
    const by = memberOf(author);
    const at = this.#when();
    return this.record.transact(() => {
      const r = ci.carryOutcome({ case: caseId, kind: out.kind, text: out.text, cites: out.cites, on: out.on, by });
      /* Only a record answers `ok: true`: anything else passes through unchanged. */
      if (!isObj(r) || r.ok !== true) return r;
      this.sql.exec(`INSERT INTO consequence_carries (record_id, kind, ref, case_id, outcome, by, at) VALUES (?,?,?,?,?,?,?)`,
                    out.record, out.kind, out.ref, String(caseId), String("outcome" in r ? r.outcome : undefined), str(author), at);
      return r;
    });
  }

  /* R22: the standing cure link of a determination and standard (`conformance.curesOf`, its R37), with the curing
     determination's act date and findings (`determinationRead`): `{determination, standard, on, cites}`, conformance's
     refusal passed through, or CARRY_NO_CURE. */
  /** @param {Given} cure @param {string | null} who @returns {StandingCure | Refusal | ForeignRefused} a standing cure,
   *  this module's refusal, or conformance's passed through (conformance states no kinds of its own yet) */
  #standingCure(cure, who) {
    /** @type {GivenRecord} */
    const k = isObj(cure) ? cure : {};
    const conf = this.conformance;
    if (!str(k.determination) || !str(k.standard) || !conf || typeof conf.curesOf !== "function")
      return noCure(k);
    /** @type {unknown} */
    let res;
    /* Own channel (case 4): the determination and standard the caller names, strings by the checks above. */
    try { res = conf.curesOf({ determination: /** @type {string} */ (k.determination).trim(), standard: /** @type {string} */ (k.standard).trim(), viewer: who ?? INTERNAL }); }
    catch { return noCure(k); }
    if (isObj(res) && isRefused(res)) return res;
    const link = standingLink(res, /** @type {string} */ (k.standard).trim());
    if (!link || link.cure_standing === false || !str(link.cure)) return noCure(k);
    /** @type {unknown} */
    let d = null;
    /* Without a read here, the call fails and is caught, as before: no determination. */
    try { d = conf.determinationRead ? conf.determinationRead({ id: link.cure, viewer: who ?? INTERNAL }) : null; } catch { d = null; }
    const body = isObj(d) && d.ok !== false ? (isObj(d.determination) ? { ...d, ...d.determination } : d) : null;
    if (!body) return noCure(k);
    const when = isObj(body.act) ? body.act.when : body.when;
    const on = typeof when === "string" ? when : isObj(when) ? when.value ?? null : null;
    const findings = (Array.isArray(body.findings) ? body.findings : [])
      .map((f) => (typeof f === "string" ? f : isObj(f) ? f.finding ?? f.id ?? null : null))
      .filter(/** @param {Given} x @returns {x is string} a finding's id: `str` answers one for a string alone */ (x) => str(x) !== null);
    return { ok: true, determination: /** @type {string} */ (k.determination).trim(), standard: /** @type {string} */ (k.standard).trim(),
             on: typeof on === "string" ? on.slice(0, 10) : null, cites: findings.map((f) => ({ kind: "finding", ref: f })) };
  }
}

/* ===================================================================== *
 * R2: OPERANDS
 * ===================================================================== */

/* What R2's grade sentences call each kind of operand and its grade. */
/** @type {Readonly<Record<OperandKind, string>>} */
const NAMED = Object.freeze({ content: "content", money: "money fact", calculation: "calculation" });
/** @type {Readonly<Record<OperandKind, string>>} */
const GRADE_OF = Object.freeze({ content: "capture grade", money: "reading grade", calculation: "capture axis" });

/** R2: an operand as given, `{content, figure}`, `{money}` or `{calculation, key}`, to `{kind, ref, figure?, key?}`;
   null when it is none of them.
   @param {Given} raw @returns {Operand | null} */
function operandOf(raw) {
  if (!isObj(raw)) return null;
  const kinds = OPERAND_KINDS.filter((k) => raw[k] !== undefined);
  if (kinds.length !== 1 || !str(raw[/** @type {OperandKind} */ (kinds[0])])) return null;
  /* Own channel (case 4): the one kind named, and its id a string, by the check above. */
  const kind = /** @type {OperandKind} */ (kinds[0]);
  const ref = /** @type {string} */ (raw[kind]).trim();
  if (kind === "content")
    return { kind, ref, figure: typeof raw.figure === "string" ? raw.figure : raw.figure == null ? null : String(raw.figure) };
  if (kind === "calculation") return str(raw.key) ? { kind, ref, key: /** @type {string} */ (raw.key).trim() } : null;
  return { kind, ref };
}

/** R2, R6: an operand as it was given, from a stored row (`consequence_operands`) or a read one, so a revision carries
   it and the part's document states it. A row before T33 is a content operand.
   @param {OperandHeld} o @returns {OperandGiven} */
function operandAsGiven(o) {
  const kind = o.kind || "content";
  /* Own channel: a read operand holds `ref`, a stored row `content_id`. */
  const ref = /** @type {string} */ (o.ref ?? o.content_id);
  if (kind === "content") return { content: ref, figure: o.figure ?? null };
  if (kind === "calculation") return { calculation: ref, key: /** @type {string} */ (o.key ?? o.result_key) };
  return { money: ref };
}

/** R2: a money fact's amount as held (money R8: unsigned, with its sign; a range's bounds unsigned) as a calc-grammar
   figure in its currency; null when it holds none.
   Each member is read by the checks here (`str` answers a string alone), as money states no kind for the fact.
   @param {{ readonly [member: string]: unknown }} f the fact as money's `readFact` answers it @returns {Figure | null} */
function factFigure(f) {
  const currency = f.currency;
  const cur = typeof currency === "string" && str(currency) ? { currency } : {};
  const neg = f.sign === "-";
  if (isObj(f.amount)) {
    const { low, high } = f.amount;
    if (typeof low !== "string" || typeof high !== "string" || !str(low) || !str(high)) return null;
    return { low: neg ? `-${high}` : low, high: neg ? `-${low}` : high, sign: neg ? "-" : "+", precision: "range", ...cur };
  }
  const amount = f.amount;
  if (typeof amount !== "string" || !str(amount)) return null;
  const p = f.precision;
  const precision = p === "exact" || p === "rounded" || p === "approximate" ? p : "exact";
  return { value: amount, sign: neg && !isZero(amount) ? "-" : "+", precision, ...cur };
}

/** R2: a calculation's result named by its key (a step of its results, or `output`) as a calc-grammar figure: a figure,
   or a ratio's value; null when the key names no figure (a table, a comparison, or an undetermined value).
   @param {unknown} results calculations' `read`'s results @param {string | undefined} key @returns {Figure | null} */
function resultFigure(results, key) {
  if (!isObj(results) || !str(key)) return null;
  const steps = isObj(results.steps) ? results.steps : {};
  let x = key === "output" && !(key in steps) ? results.output : steps[/** @type {string} */ (key)];
  for (let i = 0; i < 3 && isObj(x) && !isFigure(x); i++) x = x.value;
  /* calculations states its results' steps as unknown: a value `isFigure` admits is calc-grammar's figure as
     calculations computed it, handed on as read, as before the conversion. The cast states that hand-off; it is listed. */
  return isFigure(x) ? /** @type {Figure} its other kinds left unstated by calculations */ (x) : null;
}
/** @param {Given} x @returns {boolean} */
const isFigure = (x) => isObj(x) && typeof x.precision === "string" && (typeof x.value === "string" || typeof x.low === "string");

/* ===================================================================== *
 * R17–R22 (T45): THE SUCCESS RECORD'S PIECES. Pure.
 * ===================================================================== */

/* R17, R24: a success record's id prefix (record-grammar R59: sequential) and its object type. */
/** @type {string} */
const SUCCESS_PREFIX = "SUC";
/** @type {string} */
const SUCCESS_TYPE = "success_record";

/* R24: a success record's object: its title, the member's statement cut to a line. */
/** @param {SuccessFields} r @returns {string} */
const successTitle = (r) => `success: ${String(r.statement)}`.replace(/\s+/g, " ").slice(0, 110);

/** R24: a success record's document, a `success_record` record object in its one state, `recorded`, holding the fields
   its row holds (R17) as recorded; its project in the front matter, so membership R43 fences it as the reads are.
   @param {SuccessFields} r @returns {string} */
function successDoc(r) {
  const body = { project: r.project, matter: parse(r.matter), statement: r.statement, changed_on: r.changed_on,
    evidence: parse(r.evidence) || [], figures: parse(r.figures) || [], sequence: r.sequence ?? null, cause: parse(r.cause),
    author: r.author, at: r.at, supersedes: r.supersedes ?? null, reason: r.reason ?? null };
  return ["---", `id: ${r.id}`, `object_type: ${SUCCESS_TYPE}`, `schema: ${SUCCESS_TYPE}@1`, `title: ${q(successTitle(r))}`,
    "current_state: recorded", "prior_state: null", `created: ${q(r.at)}`, `last_updated: ${q(r.at)}`,
    `project: ${q(r.project)}`, `supersedes: ${q(r.supersedes ?? null)}`, `author: ${q(r.author)}`, "machine_work: false",
    "produced_by:", "  mode: human", "  capability_tier: session", "references: []", "state_history: []",
    "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []", "---", "",
    "## Success Record", "", "```json", JSON.stringify(body, null, 2), "```", "",
    ...(r.reason ? ["## Why It Was Revised", "", r.reason, ""] : []),
    "## Session Log", "", `### Session ${r.at} | Recorded | ${r.author}`,
    `Changes: success record recorded${r.supersedes ? `, superseding ${r.supersedes}` : ""}.`, ""].join("\n");
}

/** R20, R22: no success record answers to the id, or the reader may not see it: one answer.
 *  @param {Given} id @param {boolean} [wrote] @param {string | null} [why] @returns {Refusal} */
function noSuchSuccessRecord(id, wrote = false, why = null) {
  return refuse("NO_SUCH_SUCCESS_RECORD", localize("consequences.index.v1_no_success_record_answers", "{v1}no success record answers to that id here; one you may not see is answered exactly as one that does not exist.{v2}", { v1: String(why ? `${why}; ` : ""), v2: String(wrote ? NOTHING : "") }), { id: str(id) });
}

/** R21, R22: the success record has a successor, which carries the record forward.
 *  @param {string} id @param {string} next @returns {Refusal} */
function successSuperseded(id, next) {
  return refuse("SUCCESS_SUPERSEDED", localize("consequences.index.id_has_been_revised_by_2", "{id} has been revised by {next}; act on that one.{NOTHING}", { id: String(id), next: String(next), NOTHING: String(NOTHING) }),
                { id, superseded_by: next });
}

/** R22: no standing cure is linked for that determination and standard (the job's reading, J1).
 *  @param {GivenRecord} k the cure as given, `{determination, standard}` @returns {Refusal} */
function noCure(k) {
  return refuse("CARRY_NO_CURE", localize("consequences.index.no_standing_cure_is_linked", "no standing cure is linked to {v1} for {v2}.{NOTHING}", { v1: String(str(k.determination) ?? "that determination"), v2: String(str(k.standard) ?? "that standard"), NOTHING: String(NOTHING) }), { determination: str(k.determination), standard: str(k.standard) });
}

/** R22: the standing link `curesOf` answers for one standard (its R37 answer, K2850: `{standards: [{standard, link,
   ended}]}`, `link` the standing link `{link, cure, standard, by, at, cure_standing}` or null); null when none stands.
   @param {unknown} res @param {string} standard @returns {GivenRecord | null} */
function standingLink(res, standard) {
  const rows = isObj(res) && Array.isArray(res.standards) ? res.standards : [];
  const row = rows.find((x) => isObj(x) && x.standard === standard);
  /* `row` is a record when found (the test above). */
  return isObj(row) && isObj(row.link) ? row.link : null;
}

/* R22: evidence ids as case-account R5's cites: a passage by its content id, a finding by its id. */
/** @param {GivenList} ids @returns {Cite[]} */
const citesOf = (ids) => ids.map((x) => (HEX64.test(String(x)) ? { kind: "passage", ref: String(x) } : { kind: "finding", ref: String(x) }));

/* R22: case-inputs' `by` is the member's own id, the stamp without its `member:` mark. */
/** @param {Given} who @returns {string | null} */
const memberOf = (who) => (str(who) ? /** @type {string} */ (str(who)).replace(/^member:/, "") : null);

/** R17: a real calendar date (`civil-time.isCalendarDate`) or an EDTF band (`civil-time.parseEdtf`).
 *  @param {unknown} v @returns {boolean} */
export function isSuccessDate(v) {
  if (typeof v !== "string" || !v.trim()) return false;
  const t = v.trim();
  if (isCalendarDate(t)) return true;
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  /* Only civil-time's refusal holds `refused`. */
  try { const r = parseEdtf(t); return !!r && !("refused" in r && r.refused); } catch { return false; }
}

/** R20: a matter's canonical form, keys sorted, so `{plan, matter}` matches however it was spelled.
 *  @param {Given} v @returns {string} */
function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (isObj(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
  return JSON.stringify(v ?? null);
}

/** R18: one figure as answered: its label, its computation as given (so a revision recomputes it), the operands shown
   with their grades, the value exactly as calc-grammar gives it, the weakest grade named, or undetermined with why;
   labelled machine work when a machine computed it (R2's label).
   @param {{ readonly label: string }} given @param {FigureComputed} r @param {boolean} byMachine @returns {FigureAnswer} */
function figureAnswer(given, r, byMachine) {
  const operands = r.operands.map((o) => {
    const exact = o.exact || null;
    return { kind: o.kind, ...operandAsGiven(o), ...(exact ? (exact.range ? { range: exact.range } : { value: exact.value }) : {}),
             ...(exact && exact.precision ? { precision: exact.precision } : {}),
             ...(o.kind === "content" ? { capture: o.capture_sha ?? null } : {}),
             grade: o.grade ?? null, route: o.route ?? null, determined: !!o.determined };
  });
  const base = { label: given.label.trim(), basis: { op: r.op, operands: r.operands.map(operandAsGiven) }, op: r.op, operands,
    label_says: byMachine ? { machine_work: true, says: word("consequences.says.machine_work_computed_operands") }
      : { machine_work: false, says: word("consequences.says.computed_operands_shown_2") } };
  if (r.state !== "computed")
    return { ...base, state: "undetermined", undetermined: { code: r.undeterminedCode, why: r.undeterminedWhy,
             says: word("consequences.says.undetermined_known_read") } };
  const f = r.figure;
  return { ...base, state: "computed", ...(f.range ? { range: f.range } : { value: f.value }), precision: f.precision,
           ...(f.currency !== undefined ? { currency: f.currency } : {}), ...(r.rounding ? { rounding: r.rounding } : {}),
           grade: { grade: r.grade, determined: r.grade !== null, why: r.gradeWhy },
           says: word("consequences.says.calc_grammar_exact") };
}

/** R15 for a figure's grade sentence: renumbered among the operands answered, or the finding with no place or id.
 *  @param {GivenRecord} g a stored figure's grade @param {Map<number, number>} place @returns {Given} */
function figureGradeWhy(g, place) {
  if (typeof g.why !== "string") return g.why;
  const t = renumbered(g.why, place);
  if (t !== null) return t;
  return g.grade === null ? word("consequences.text.operand_grade_undetermined")
    : localize("consequences.index.the_weakest_operands_grade_is", "the weakest operand's grade is {grade}; a computation is as strong as its weakest figure (DEC-21)", { grade: String(g.grade) });
}

/* ===================================================================== *
 * R15: THE SENTENCES A PART RECORDED ABOUT ITS OPERANDS, AS ONE VIEWER READS THEM
 * ===================================================================== */

/** A sentence naming operands by their recorded places (`operand 1`, `operand is 1`), each renumbered to its place among
   the operands answered (`place`); null when it names one withheld. With nothing withheld every place is its own.
   @param {Given} text @param {Map<number, number>} place @returns {string | null} */
function renumbered(text, place) {
  let gone = false;
  const t = String(text).replace(/\b(operand (?:is )?)(\d+)/g, /** @param {string} m @param {string} w @param {string} n */ (m, w, n) => {
    if (!place.has(Number(n))) { gone = true; return m; }
    return `${w}${place.get(Number(n))}`;
  });
  return gone ? null : t;
}

/** R2's grade sentence: renumbered, or, when the operand it names was withheld, the same finding with no place or id.
 *  @param {PartRow} r @param {Map<number, number>} place @returns {string | null} */
function gradeWhyFor(r, place) {
  if (r.grade_why == null) return r.grade_why;
  const t = renumbered(r.grade_why, place);
  if (t !== null) return t;
  return r.grade === null
    ? word("consequences.text.operand_capture_grade")
    : localize("consequences.index.the_weakest_operands_capture_grade", "the weakest operand's capture grade is {grade}; a computation is as strong as its weakest figure (DEC-21)", { grade: String(r.grade) });
}

/** R4's sentence: `<why the part is undetermined>: <what the computation lacked>`. With an operand withheld, the second
   clause stays only when it names an answered operand (renumbered) or no operand at all; one about a withheld
   operand, or one that counts or orders the operands (the arithmetic's own sentences), goes, and R4's why stands.
   @param {PartRow} r an undetermined part's row @param {Map<number, number>} place @param {boolean} withheld @returns {string | null} */
function undeterminedWhyFor(r, place, withheld) {
  /* Own channel: an undetermined part's row holds its reason code. */
  const head = UNDETERMINED_WHY[/** @type {string} */ (r.undetermined_code)];
  const why = r.undetermined_why;
  if (!withheld || !head || typeof why !== "string" || !why.startsWith(`${head}: `)) return why;
  const detail = why.slice(head.length + 2);
  if (/^operand \d+/.test(detail)) { const t = renumbered(detail, place); return t === null ? head : `${head}: ${t}`; }
  return detail === NO_UNIT ? why : head;
}

/* ===================================================================== *
 * THE PART'S DOCUMENT (R14): a `CONS-` record object, one state `recorded`.
 * ===================================================================== */

/* R16 (DEC-78): a person the part names never enters its document or title, which are fenced by the project's sight
   alone; the part's own reads answer them, to a viewer R16 admits. */
/** @type {string} */
const PERSON_IN_TABLE = localize("consequences.index.a_person_a_document", "a person a document names: answered by this module's reads only to a viewer who may see the passage naming them (R16)");

/** @param {PartDraft} p @returns {string} */
function titleOf(p) {
  if (p.affected.kind === "person") return word("consequences.text.person_named_record");
  return `${p.affected.kind}: ${p.affected.description}`.replace(/\s+/g, " ").slice(0, 110);
}

/** @param {string} id @param {PartDraft} p @returns {string} */
function partDoc(id, p) {
  const { causation, ...rest } = p;
  const body = { ...rest, causation: { state: causation.state, inquiry: causation.inquiry },
                 ...(p.affected.kind === "person" ? { affected: { kind: "person", says: PERSON_IN_TABLE } } : {}) };
  return ["---", `id: ${id}`, "object_type: consequence", "schema: consequence@1", `title: ${q(titleOf(p))}`,
    "current_state: recorded", "prior_state: null", `created: ${q(p.at)}`, `last_updated: ${q(p.at)}`,
    /* R13, promotion R53: the part belongs to its determination's project, so membership R43 fences the object too. */
    ...(p.project ? [`project: ${q(p.project)}`] : []),
    `determination: ${q(p.determination)}`, `standard: ${q(p.standard)}`, `part_state: ${p.state}`,
    `causation: ${q(causation.inquiry)}`, `supersedes: ${q(p.supersedes)}`, `author: ${q(p.author)}`,
    `machine_work: ${p.machine ? "true" : "false"}`, "produced_by:", `  mode: ${p.machine ? "agent" : "human"}`,
    "  capability_tier: session", "references: []", "state_history: []", "annotations_open: 0", "reeval_pending:",
    "  flag: false", "  since: null", "  source: null", "visuals: []", "---", "", "## Part", "", "```json",
    JSON.stringify(body, null, 2), "```", "", ...(p.reason ? ["## Why It Was Revised", "", p.reason, ""] : []),
    "## Session Log", "", `### Session ${p.at} | Recorded | ${p.author || "machine"}`,
    `Changes: consequence part recorded${p.supersedes ? `, superseding ${p.supersedes}` : ""}.`, ""].join("\n");
}

/* ===================================================================== *
 * HOW THE MODULE IS REACHED
 * ===================================================================== */

/** @type {WeakMap<object, Consequences>} */
const instances = new WeakMap();

/** K171 (17): one instance per host, created on the first call with `deps`.
 *  @param {ConsequencesHost} host the Durable Object's `ctx` @param {ModuleDeps | null} [deps] read on the first call
 *  for that host only @returns {Consequences} the same instance for every caller over one host */
export function consequencesModule(host, deps) {
  let c = instances.get(host);
  if (!c) {
    /** @type {ModuleDeps} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host, { record, membership });
    c = new Consequences({ ...d, host, storage, record, membership, promotion });
    instances.set(host, c);
    c.migrate();
    /* record-core only reads the list it is handed (its `declarePurge` copies each entry): a copy of the frozen list
       holds the same entries. */
    record.declarePurge("consequences", [...CONSEQUENCES_TABLES]);
    /* R24 (N911): the success records held before T46, promoted as their record objects. */
    c.promoteHeldSuccessRecords();
  }
  return c;
}

/** Which purge declaration names one of this module's tables (record-core R21: each owner declares its own).
 *  @param {string | TableEntry | null | undefined} t a table's name or declaration @returns {boolean} */
export function consequencesOwns(t) {
  const name = typeof t === "string" ? t : t && t.name;
  return CONSEQUENCES_TABLES.some((x) => (typeof x === "string" ? x : x.name) === name);
}

/** The module's ops (K3), as entries of the plane's one route map (`plane/store.mjs`, plane R5). `viewer` and `author` are the control plane's stamps,
 *  read from the query after the body, so a caller's own copy never wins.
 *  @param {Consequences} c @param {URL} url the request's URL, its query the stamps and a read's arguments
 *  @param {unknown} body the request's body (own channel: read only as a record) @returns {ConsequencesOpMap} */
export function consequencesOps(c, url, body) {
  /** @param {string} k */
  const qp = (k) => url.searchParams.get(k);
  const b = isObj(body) ? body : {};
  const stamps = { author: qp("author"), viewer: qp("viewer") };
  return {
    consequencerecord: () => c.consequenceRecord({ ...b, ...stamps }),
    consequencerevise: () => c.consequenceRevise({ ...b, ...stamps }),
    consequence: () => c.consequenceRead({ id: qp("id"), viewer: qp("viewer") }),
    consequencesof: () => c.consequencesOf({ determination: qp("determination"), standard: qp("standard"),
                                             viewer: qp("viewer") }),
    addressedrecord: () => c.addressedRecord({ ...b, ...stamps }),
    addressed: () => c.addressed({ determination: qp("determination"), viewer: qp("viewer") }),
    /* T45 (R17–R22). */
    successrecord: () => c.successRecord({ ...b, ...stamps }),
    successrevise: () => c.successRevise({ ...b, ...stamps }),
    successread: () => c.successRecordRead({ id: qp("id"), viewer: qp("viewer") }),
    successrecords: () => c.successRecordsFor({ project: qp("project"), after: qp("after"),
      limit: qp("limit") === null ? null : Number(qp("limit")),
      matter: qp("plan") !== null || qp("matter") !== null ? { plan: qp("plan"), matter: qp("matter") } : null,
      viewer: qp("viewer") }),
    outcomecarry: () => c.outcomeCarry({ ...b, ...stamps }),
  };
}

/* R26 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/** @type {DeclaredOps} */
export const DECLARED_OPS = Object.freeze({
  consequencerecord: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("consequences.declared.consequencerecord", "determination-directed: a member records one consequence part against one standard's noncompliant outcome, keyed by (determination, standard); writes a CONS- bundle"),
    fields: { accepts: ["determination","standard","affected","measure","period","basis","causation"], requires: ["determination","standard","affected","period"] } },
  consequencerevise: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("consequences.declared.consequencerevise", "consequence-directed: a member revises a consequence part with its reason, keyed by part id; writes a successor CONS- bundle, the earlier one kept"),
    fields: { accepts: ["id","reason","affected","measure","period","basis","causation"], requires: ["id","reason"] } },
  addressedrecord: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("consequences.declared.addressedrecord", "consequence-directed: a member records a part addressed or not addressed, with a reason, keyed by part id; writes a `consequence_addressed` row"),
    fields: { accepts: ["id","state","evidence","reason","words"], requires: ["id","state","evidence","reason"] } },
  successrecord: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "undetermined", description: localize("consequences.declared.successrecord", "success-directed: keyed by a new SUC- id in a project; a member's statement of what changed and when, on evidence; never a consequence part; moves no bundle"),
    fields: { accepts: ["project","matter","statement","changed_on","evidence","figures","sequence","cause"], requires: ["project","statement","changed_on","evidence"] } },
});
