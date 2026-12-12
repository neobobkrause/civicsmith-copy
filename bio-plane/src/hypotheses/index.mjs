// @ts-check
/* hypotheses (layer 6; T33-46; K1467, K1473, K1487, K1489): a member's hunches and hypotheses, held as labelled rows
 * of the working inquiry. Never facts, never legs, never moving a grade or a finding (R8); a hypothesised cause stays a
 * hypothesis and is never recorded as an event relation (R9).
 *
 *   hold, revise, withdraw, hypothesesOf, read (R1–R3)   the acts and reads; nothing is edited in place
 *   neighbours (R4)                                       the hunch hops, registered as the connection owner of
 *                                                         `hunch`, answered only inside the inquiry holding them
 *   check (R5, R6)                                        registered with `promotion` (its R39): no leg rests on a
 *                                                         hypothesis or on a derived connection carrying a lead
 *   noteWrite, noteRevise, notesOf, noteTurn, noteDelete  a member's own notes, answered to their author alone;
 *   (R11–R15)                                             revised in place and deleted for good (DEC-144)
 *   hypothesisPropose, hypothesisTakeUp,                  the system's proposals, stored apart and labelled the
 *   hypothesisSetAside, proposalsOf (R16–R18)             system's; a member takes one up as hers or sets it aside
 *   noteShare, noteUnshare, sharesOf (R19–R21)            a copy of a note's words shared with a project, withdrawable
 *   hypothesesOps (R7)                                    the route arms
 *
 * SHAPE (K61, K1563 (1)). `hypothesesOf(host, deps)` answers the one instance per host; making it creates and declares
 * the tables (R10, R15) and registers the leg check with `promotion`. `deps` may give `record`, `membership`,
 * `promotion`, `explore` (whose `rederive` R6 asks), `calculations` (whose synchronous `gradeFactsOf` R6's calculation
 * arm asks; absent, the host's instance, reached when first asked), `registry` (a connection registry other than the
 * default, for a test), `now` (a clock answering an ISO instant), `inquiry` (whose `personFacts` R19's warning reads;
 * absent, the host's instance, reached when first asked), `personWarning` (a stand-in for inquiry R59's test, for a
 * test; absent, `inquiry.personWarning`, K2479) and `shareId` (a share's id maker, for a test). */
import { isHypothesisId, isMachineIdentity, idPattern, ACCEPTANCE_FORMS, acceptanceRecord } from "../record-grammar/index.mjs";
import { recordOf } from "../record-core/index.mjs";
import { membershipOf, Membership } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { BOUNDS, HUNCH_LABEL, defaultRegistry, isRecordId } from "../connection-grammar/index.mjs";
import { exploreOf } from "../explore/index.mjs";
import { calculationsOf } from "../calculations/index.mjs";
import { inquiryOf, personWarning as inquiryPersonWarning } from "../inquiry/index.mjs";
import { HYPOTHESES_SCHEMA, HYPOTHESES_TABLES, NOTES_SCHEMA, NOTES_TABLES, NOTES_ADDED_COLUMNS, NOTE_NUMBERS_TABLE,
         PROPOSALS_SCHEMA, PROPOSALS_TABLE, SHARES_SCHEMA, SHARES_TABLE } from "./schema.mjs";
import { HYPOTHESES_CHECKS } from "./checks.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { RecordCore, MintExhausted, BundleInfo, JsonValue, TableEntry } from "../record-core/index.mjs" */
/** @import { Registry, NeighboursArgs, KindDecl } from "../connection-grammar/index.mjs" */
/** @import { StepCheck, StepProjection, StepContext } from "../promotion/index.mjs" */
/** @import { NotTheOwnerRefusal, RowRefusal } from "../membership/index.mjs" */
/** @import { Acceptance } from "../record-grammar/index.mjs" */
/** @import { HypothesesCode } from "./checks.mjs" */

/* ---- the kinds this module accepts and hands back (S4) ----
   What each act and read is handed is stated as the module reads it: each field as given, guarded here (an act's
   arguments come from the door's body, a read's from its query). A kind of another module is named from it. */

/** @typedef {{readonly [key: string]: unknown}} Obj an object, read member by member */
/** A row of this module's own tables, column by column, as SQLite hands it back. @typedef {{readonly [column: string]: string | number | bigint | null | Uint8Array | ArrayBuffer}} Row */
/** The storage's SQL: `exec` runs one statement and answers its rows. @typedef {{exec(query: string, ...bindings: unknown[]): Iterable<Row, undefined, undefined>}} SqlHandle */
/**
 * A Durable Object's storage, as this module reads it: its SQL, and the transaction record-core runs. Read only:
 * nothing here writes a member of it (store-services #3 flaw, PR 2174).
 * @typedef {{readonly sql: SqlHandle, readonly transactionSync?: <T>(fn: () => T) => T, readonly storage?: undefined}} HypothesesStorage
 */
/** The host this module is reached on (K61): a Durable Object's state. @typedef {{readonly storage: HypothesesStorage}} HypothesesHost */
/** R1: one of the five kinds of hypothesis. @typedef {"cause" | "identity" | "relation" | "flow" | "other"} HypothesisKind */
/** R1: what a hypothesis is about: two ends, or a list of record ids. @typedef {{from: string, to: string} | string[]} About */
/** R13: what a note may become. @typedef {"observation" | "hunch" | "question"} NoteTurnInto */
/**
 * The fields a refusal carries beside its row, naming what was refused.
 * @typedef {Object} RefusalExtraFields
 * @property {string | null} [inquiry]
 * @property {string[]} [kinds]
 * @property {unknown} [node] the node refused, as given
 * @property {string | null} [hypothesis_id]
 * @property {string | null} [proposal]
 * @property {string} [status]
 * @property {string[]} [forms]
 * @property {unknown} [false_alarm_rate] the rate refused, as given
 * @property {number} [max_bytes]
 * @property {number} [bytes]
 * @property {number} [max_characters]
 * @property {number} [characters]
 * @property {string | number | null} [note]
 * @property {string[]} [turns]
 * @property {string | null} [made]
 * @property {string | null} [share]
 */
/**
 * Every refusal (Provides): its code, its catalogue row, why, and the fields that name what was refused.
 * @typedef {{ok: false, reason: HypothesesCode, code: HypothesesCode, check: string, translation: string, detail: string} & RefusalExtraFields} HypothesesRefusal
 */
/** R1: `hold`'s arguments, each as given. @typedef {{inquiry?: unknown, kind?: unknown, statement?: unknown, about?: unknown, by?: unknown}} HoldArgs */
/** R2: `revise`'s arguments. @typedef {{hypothesisId?: unknown, statement?: unknown, about?: unknown, reason?: unknown, by?: unknown}} ReviseArgs */
/** R2: `withdraw`'s arguments. @typedef {{hypothesisId?: unknown, reason?: unknown, by?: unknown}} WithdrawArgs */
/** R3: `read`'s arguments. @typedef {{hypothesisId?: unknown, viewer?: unknown}} ReadArgs */
/** R3: `hypothesesOf`'s arguments. @typedef {{inquiry?: unknown, viewer?: unknown}} InquiryArgs */
/** R16: `proposalsOf`'s arguments. @typedef {{inquiry?: unknown, viewer?: unknown, run?: unknown}} ProposalsArgs */
/**
 * R16: `hypothesisPropose`'s arguments.
 * @typedef {{inquiry?: unknown, kind?: unknown, statement?: unknown, about?: unknown, how?: unknown, false_alarm_rate?: unknown, run?: unknown}} ProposeArgs
 */
/** R17: `hypothesisTakeUp`'s arguments. @typedef {{proposal?: unknown, form?: unknown, statement?: unknown, by?: unknown}} TakeUpArgs */
/** R18: `hypothesisSetAside`'s arguments. @typedef {{proposal?: unknown, reason?: unknown, by?: unknown}} SetAsideArgs */
/** R11: `noteWrite`'s arguments. @typedef {{text?: unknown, by?: unknown}} NoteWriteArgs */
/** R11: `noteRevise`'s arguments. @typedef {{note?: unknown, text?: unknown, by?: unknown}} NoteReviseArgs */
/** R13: `noteDelete`'s arguments. @typedef {{note?: unknown, by?: unknown}} NoteDeleteArgs */
/** R12: `notesOf`'s arguments. @typedef {{viewer?: unknown, after?: unknown, limit?: unknown}} NotesArgs */
/** R13: `noteTurn`'s arguments; `hunch` R1's `{inquiry, kind, about}`. @typedef {{note?: unknown, into?: unknown, by?: unknown, hunch?: unknown, made?: unknown}} NoteTurnArgs */
/** R19: `noteShare`'s arguments. @typedef {{note?: unknown, project?: unknown, by?: unknown}} NoteShareArgs */
/** R20: `noteUnshare`'s arguments. @typedef {{share?: unknown, by?: unknown}} NoteUnshareArgs */
/** R21: `sharesOf`'s arguments. @typedef {{project?: unknown, viewer?: unknown}} SharesArgs */
/** R5, R6: `legRefusals`' arguments; `legs` as `inquiry` numbers them. @typedef {{legs?: unknown, viewer?: unknown, inquiry?: unknown}} LegArgs */
/** R4: `neighbours`' arguments, as `connection-grammar` hands them (its R5). @typedef {{node?: unknown, kinds?: unknown, at?: unknown, page?: unknown, viewer?: unknown, scope?: unknown}} HunchArgs */
/** R4: the owner read registered at load, with the host the walk names. @typedef {HunchArgs & {host?: unknown}} OwnerArgs */
/** R1: `hold`'s answer. @typedef {{ok: true, hypothesis_id: string, kind: HypothesisKind, label: "hypothesis", at: string}} Held */
/** R2: `revise`'s answer. @typedef {{ok: true, hypothesis_id: string, kind: string, label: "hypothesis", at: string}} Revised */
/** R2: who withdrew a hypothesis (the act's stamp, as given), when and why. @typedef {{by: unknown, at: string, reason: string | null}} Withdrawal */
/**
 * R2: `withdraw`'s answer; a second withdrawal answers `already` with the first's.
 * @typedef {{ok: true, hypothesis_id: string, label: "hypothesis", withdrawn: Withdrawal}
 *   | {ok: true, already: true, hypothesis_id: string, label: "hypothesis", withdrawn: Withdrawal | null}} Withdrawn
 */
/**
 * R2: one act in a hypothesis's history.
 * @typedef {{act: string, by: string, at: string, statement?: string, about?: About | null, reason?: string}} HistoryEntry
 */
/** R17: where a hypothesis taken up from the system's proposal came from. @typedef {{source: "the system's", proposal: string, form: string | null, how: string, false_alarm_rate: number}} CameFrom */
/**
 * R3: one hypothesis as every read answers it: labelled, the member's, never a fact, no grade, with its history.
 * @typedef {Object} HypothesisView
 * @property {string} hypothesis_id
 * @property {string} inquiry
 * @property {string} kind
 * @property {"hypothesis"} label
 * @property {false} fact
 * @property {null} grade
 * @property {string} statement
 * @property {About | null} about
 * @property {string} held_by
 * @property {string} held_at
 * @property {"withdrawn" | "live"} status
 * @property {CameFrom} [came_from]
 * @property {HistoryEntry[]} history
 */
/** R3: `read`'s answer. @typedef {{ok: true, hypothesis: HypothesisView}} HypothesisRead */
/**
 * R16: one proposal of the system's as every read answers it.
 * @typedef {Object} ProposalView
 * @property {string} proposal
 * @property {string} inquiry
 * @property {string} kind
 * @property {"the system's"} label
 * @property {"the system's"} by
 * @property {false} fact
 * @property {null} grade
 * @property {string} statement
 * @property {About | null} about
 * @property {string} how
 * @property {number} false_alarm_rate
 * @property {string} run
 * @property {string} at
 * @property {string} status open, taken_up or set_aside
 * @property {{by: string | null, at: string | null, form: string | null, hypothesis_id: string | null}} [taken_up]
 * @property {{by: string | null, at: string | null, reason: string | null}} [set_aside]
 */
/**
 * R3, R16: `hypothesesOf`'s answer: the held hypotheses, and the system's proposals under their own heading.
 * @typedef {{ok: true, inquiry: string, label: "hypothesis", hypotheses: HypothesisView[],
 *   system_proposals: {heading: string, label: "the system's", items: ProposalView[]}}} InquiryHypotheses
 */
/** R16: `proposalsOf`'s answer. @typedef {{ok: true, inquiry: string, heading: string, label: "the system's", proposals: ProposalView[]}} Proposals */
/** R16: `hypothesisPropose`'s answer. @typedef {{ok: true, proposal: string, kind: HypothesisKind, label: "the system's", at: string}} Proposed */
/** R17: `hypothesisTakeUp`'s answer: R1's, and what it came from. @typedef {Held & {proposal: string, form: string, came_from: "the system's", acceptance: Readonly<Acceptance>}} TakenUp */
/** R18: `hypothesisSetAside`'s answer. @typedef {{ok: true, proposal: string, label: "the system's", set_aside: {by: unknown, at: string, reason: string}}} SetAside */
/** R11: `noteWrite`'s answer; `courtStatement` only on the first note kept while the group tells. @typedef {{ok: true, note: number, at: string, courtStatement?: string}} NoteKept */
/** R11: `noteRevise`'s answer. @typedef {{ok: true, note: number, at: string}} NoteRevised */
/** R13: `noteDelete`'s answer. @typedef {{ok: true, note: number, deleted: true}} NoteDeleted */
/** R13: one turn of a note. @typedef {{into: string, id: string, at: string}} NoteTurnEntry */
/** R12: one note as its author reads it. @typedef {{note: number, text: string, at: string, revised: string | null, turned: NoteTurnEntry[]}} NoteView */
/** R12: `notesOf`'s answer. @typedef {{ok: true, notes: NoteView[], limit: number, truncated: boolean, next: {after: number} | null}} NotesPage */
/**
 * R13: `noteTurn`'s answer; a turn into a hunch carries the hypothesis R1 held.
 * @typedef {{ok: true, note: number, into: NoteTurnInto, id: string, at: string, hypothesis?: Held}} NoteTurned
 */
/** R19: inquiry R59's warning at the act, as `inquiry.personWarning` answered it, kept and answered as JSON. @typedef {JsonValue} ShareWarning */
/**
 * R19: `noteShare`'s answer.
 * @typedef {{ok: true, share: string, project: string, at: string, by: string, kind: "narrative", warning?: ShareWarning}} NoteShared
 */
/** R20: `noteUnshare`'s answer. @typedef {{ok: true, share: string, withdrawn: string}} NoteUnshared */
/** R21: one standing share. @typedef {{share: string, by: string, text: string | null, at: string, kind: "narrative", evidence: false, warning?: ShareWarning | null}} ShareView */
/** R21: one withdrawn share, without its words. @typedef {{share: string, by: string, shared: string, withdrawn: string | null}} WithdrawnShare */
/** R21: `sharesOf`'s answer. @typedef {{ok: true, project: string | null, shares: ShareView[], truncated: boolean, withdrawn: WithdrawnShare[]}} Shares */
/** R19: membership's refusal of a project act (its R55), answered unchanged. @typedef {NotTheOwnerRefusal | (RowRefusal & {project: string, act: string, needs: string})} ProjectRefusal */
/**
 * R4: one hunch hop, in `connection-grammar`'s shape (its R1).
 * @typedef {Object} HunchHop
 * @property {string} id
 * @property {string | null} from
 * @property {string | null} to
 * @property {"hunch"} kind
 * @property {"hypotheses"} owner
 * @property {{from: null, to: null, precision: string, zone: string}} valid
 * @property {{source: string, statement: string, by: string}[]} evidence
 * @property {null} grade
 * @property {null} derived
 * @property {string} label
 * @property {string} scope
 * @property {string} hypothesis_kind
 * @property {{why: {key: string, vars: {}}}} undetermined
 */
/**
 * R4: `neighbours`' answer: the hops, a page's `next`, a hub's size, or a read with no viewer refused.
 * @typedef {{items: HunchHop[], next?: {after: string, size: number}, hub?: {set_size: number, why: string}}
 *   | {refused: "VIEWER_MISSING", why: string}} HunchAnswer
 */
/** R4: the load-time read with no instance to answer. @typedef {{refused: "OWNER_HOST_AMBIGUOUS", why: string}} OwnerAmbiguous */
/** R5, R6: one finding inside `BASIS_REFUSED` (`inquiry` R11). @typedef {Object} LegFinding
 * @property {string} check
 * @property {HypothesesCode} code
 * @property {"error"} severity
 * @property {string} translation
 * @property {string} detail
 * @property {string} [calculation]
 * @property {string | null} [connection]
 * @property {unknown} [hop] the hop the chain carries, as `explore` named it
 */
/** R5, R6: a finding with the leg it names. @typedef {LegFinding & {ord: number, target: unknown}} LegRefusal */
/** R5, R6: the check's refusal of a promotion. @typedef {{ok: false, reason: "BASIS_REFUSED", findings: LegRefusal[], detail: string}} BasisRefused */
/** R6: a connection's derivation, as a leg carries it. @typedef {{kind?: unknown, from?: unknown, to?: unknown, as_of?: unknown, method?: unknown}} Derivation */
/**
 * R6: the calculations read R6's arm asks (`calculations` R30), synchronous; its answer is read member by member.
 * @typedef {{gradeFactsOf?: (args: {calcId: string, viewer: unknown}) => unknown}} CalculationsRead
 */
/** R6: the exploration whose `rederive` R6 asks (`explore` R12, R19). @typedef {{rederive: (arg: unknown) => unknown}} ExploreRead */
/** R19: the inquiry read whose `personFacts` R19's warning reads. @typedef {{personFacts?: unknown}} InquiryRead */
/** R19: a stand-in for inquiry R59's test, a test's. @typedef {(args: {text: string, entities: never[], viewer: unknown}) => ShareWarning | null | undefined} PersonWarningFn */
/** The promotion service this module registers its leg check with (its R39). @typedef {{registerStep: (module: unknown, step?: {check?: StepCheck | null, project?: StepProjection | null}) => unknown}} HypothesesPromotion */
/**
 * K61: what the first `hypothesesOf` call reads; each provider's the host's own when not given.
 * @typedef {Object} HypothesesDeps
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {HypothesesPromotion} [promotion]
 * @property {ExploreRead | null} [explore]
 * @property {CalculationsRead | null} [calculations]
 * @property {Registry} [registry] a connection registry other than the default, a test's
 * @property {(() => string) | null} [now] a clock answering an ISO instant
 * @property {InquiryRead | null} [inquiry]
 * @property {PersonWarningFn | null} [personWarning]
 * @property {(() => string) | null} [shareId]
 */
/** What the instance is made with. @typedef {HypothesesDeps & {record: RecordCore, membership: Membership, host?: HypothesesHost | null}} HypothesesMade */
/**
 * R7: the route arms, each a function of no arguments answering what its act or read answers.
 * @typedef {Object} HypothesesOpsMap
 * @property {() => Held | HypothesesRefusal | MintExhausted} hypothesishold
 * @property {() => Revised | HypothesesRefusal} hypothesisrevise
 * @property {() => Withdrawn | HypothesesRefusal} hypothesiswithdraw
 * @property {() => HypothesisRead | InquiryHypotheses | HypothesesRefusal} hypotheses
 * @property {() => NoteKept | HypothesesRefusal} notewrite
 * @property {() => NotesPage} notes
 * @property {() => NoteTurned | HypothesesRefusal | MintExhausted} noteturn
 * @property {() => NoteRevised | HypothesesRefusal} noterevise
 * @property {() => NoteDeleted | HypothesesRefusal} notedelete
 * @property {() => TakenUp | HypothesesRefusal | MintExhausted} hypothesistakeup
 * @property {() => SetAside | HypothesesRefusal} hypothesissetaside
 * @property {() => NoteShared | HypothesesRefusal | ProjectRefusal} noteshare
 * @property {() => NoteUnshared | HypothesesRefusal} noteunshare
 * @property {() => Shares} shares
 */
/**
 * R24: one declared op (`op-declarations` R80).
 * @typedef {{classes: string[], machineClasses: string[], mutating: boolean, weight: string, description: string,
 *   fields: {accepts: string[], requires: (string | string[])[]}}} DeclaredOp
 */
/* The rows of this module's own tables, read back and decoded (R2: its own channel). */
/** @typedef {{hypothesis_id: string, bundle_id: string, kind: string, statement: string, about_json: string, from_node: string | null, to_node: string | null, held_by: string, held_at: string, withdrawn: number}} HypothesisRow */
/** @typedef {{act: string, statement: string | null, about_json: string | null, reason: string | null, by_actor: string, at: string}} RevisionRow */
/** @typedef {{proposal_id: string, bundle_id: string, kind: string, statement: string, about_json: string, how: string, false_alarm_rate: number, run: string, proposed_at: string, state: string, acted_by: string | null, acted_at: string | null, reason: string | null, acceptance_json: string | null, taken_as: string | null}} ProposalRow */
/** @typedef {{note_id: number, member: string, text: string, at: string}} NoteRow */
/** @typedef {{note_id: number, text: string, at: string, revised: string | null}} NotePageRow */
/** @typedef {{turned_into: string, made_id: string, at: string}} TurnRow */
/** @typedef {{share_id: string, project_id: string, member: string, text: string | null, warning_json: string | null, shared_at: string, withdrawn_at: string | null}} ShareRow */

export { HYPOTHESES_SCHEMA, HYPOTHESES_TABLES, NOTES_SCHEMA, NOTES_TABLES, NOTE_NUMBERS_TABLE, HYPOTHESES_CHECKS,
         PROPOSALS_TABLE, SHARES_TABLE };

/** The module's name: its tables' declarer, its promotion step and the connection owner of `hunch` (R4, R10).
 *  @type {"hypotheses"} */
export const OWNER = "hypotheses";
/** R1: the five kinds of hypothesis, closed. */
/** @type {readonly HypothesisKind[]} */
export const HYPOTHESIS_KINDS = Object.freeze(["cause", "identity", "relation", "flow", "other"]);
/** R1: the kinds whose nodes are exactly two, `from` and `to`. */
/** @type {readonly HypothesisKind[]} */
export const PAIRED_KINDS = Object.freeze(["cause", "identity", "relation"]);
/** R3: the label every read carries. */
/** @type {"hypothesis"} */
export const HYPOTHESIS_LABEL = "hypothesis";
/** R4: the one kind this module owns, of class `hunch`, with the members' word. */
/** @type {readonly Readonly<KindDecl>[]} */
export const HUNCH_KINDS = Object.freeze([Object.freeze({ kind: "hunch", word: word("hypotheses.member_hunch"), class: "hunch" })]);
/** R1: a statement, a reason, at most; the nodes of one hypothesis, at most. */
/** @type {number} */
export const STATEMENT_MAX = 4000;
/** @type {number} */
export const REASON_MAX = 2000;
/** @type {number} */
export const ABOUT_MAX = 50;
/** R4: why a hunch hop is undetermined at every date: a hunch states no period (K1563 (2), an undated kind). */
/** @type {{key: string, vars: {}}} */
export const UNDATED_WHY = { key: "hypotheses.hunch_states_period", vars: {} };
/** R6: the form of a derived connection's id (`connection-grammar.derivedId`, a SHA-256 in lowercase hex). */
/** @type {RegExp} */
export const DERIVED_ID_RE = /^[0-9a-f]{64}$/;
/** R6 (K1728): a calculation's id, in either form `record-grammar` reads (opaque, and the earlier sequential).
 *  @type {RegExp | null} */
const CALC_RE = idPattern("CALC");
/** R6: the kinds of a calculation's input whose 64-hex reference names, by definition, something other than a derived
 *  connection (a table's canonical sha256, a passage's content id, a frozen set's or a draw's sha, money facts, a
 *  calculation), so it is never read as one. */
/** @type {readonly unknown[]} */
const NOT_A_CONNECTION_REF = Object.freeze(["table", "figure", "set", "draw", "money", "calculation"]);
/** R11: a note's bound, in bytes (`observation-log` R14's bound for a member's own words); refused, never cut. */
/** @type {number} */
export const NOTE_MAX_BYTES = 131072;
/** R13: what a note may become. */
/** @type {readonly NoteTurnInto[]} */
export const NOTE_TURNS = Object.freeze(["observation", "hunch", "question"]);
/** R12: the page of notes: 200 by default, clamped 1…1000. */
/** @type {Readonly<{default: number, max: number}>} */
export const NOTES_LIMIT = Object.freeze({ default: 200, max: 1000 });
/** R16: the label every proposal of the system's carries, and the heading it is answered under. */
/** @type {"the system's"} */
export const SYSTEM_LABEL = "the system's";
/** @type {string} */
export const PROPOSALS_HEADING = word("hypotheses.system_proposals");
/** R16: a proposal's `how` and `run`, at most. */
/** @type {number} */
export const HOW_MAX = 4000;
/** @type {number} */
export const RUN_MAX = 200;
/** R19: a shared note's labels: hers, and narrative. */
/** @type {"narrative"} */
export const SHARE_KIND = "narrative";
/** R21: a page of a project's standing shares, at most. */
/** @type {number} */
export const SHARES_MAX = 200;
/** R19: a share's id, opaque and never a record id (`record-grammar` holds no prefix for it). */
/** @type {RegExp} */
export const SHARE_ID_RE = /^share:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const UTF8 = new TextEncoder();
const HUNCH_VALID = Object.freeze({ from: null, to: null, precision: "day", zone: "UTC" });

/** @param {unknown} v @returns {v is Obj} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/* A value handed on as it is, its kind left unstated where a provider's stated kind cannot yet carry it (ARCH, "A
   conversion leaves unstated what a provider cannot yet take"): inquiry takes its host as leg-earning's, which takes
   duties' `DutiesHost`, whose `SqlHandle` states rows without the `Uint8Array` and `ArrayBuffer` this module's `Row`
   (and node:sqlite) hands back. Waits on duties (as citation leaves it). */
/** @param v */
const unstated = (v) => v;
/** @param {unknown} v @returns {v is string} */
const filled = (v) => typeof v === "string" && v.trim() !== "";
/** @param {About | JsonValue} v @returns {string} */
const json = (v) => JSON.stringify(v);
/** The JSON this module stored in its own table, read back (its own channel); null when unreadable.
 *  @param {string | null} s @returns {unknown} */
const parse = (s) => { try { return JSON.parse(String(s)); } catch { return null; } };
/** @param {string | null} s @returns {About | null} */
const parseAbout = (s) => /** @type {About | null} */ (parse(s));
/** R17: the form an acceptance this module stored names (`record-grammar` R52), or null.
 *  @param {string | null} s @returns {string | null} */
const acceptanceForm = (s) => { const a = parse(s); return isObj(a) ? /** @type {string | null} */ (a["form"] ?? null) : null; };
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is PromiseLike<unknown>} */
const isThenable = (v) => v !== null && (typeof v === "object" || typeof v === "function") && "then" in v && typeof v.then === "function";
/** @param {unknown} v @returns {v is HypothesisKind} */
const isKind = (v) => HYPOTHESIS_KINDS.some((k) => k === v);
/** @param {unknown} v @returns {v is NoteTurnInto} */
const isTurn = (v) => NOTE_TURNS.some((k) => k === v);

/** Every refusal: `{ok: false, reason, code, check, translation, detail}` (Provides).
 *  @param {HypothesesCode} code @param {string} detail @param {RefusalExtraFields} [extra] @returns {HypothesesRefusal} */
function refuse(code, detail, extra = {}) {
  const row = HYPOTHESES_CHECKS[code];
  return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, ...extra };
}

/** @type {WeakMap<object, Hypotheses>} */
const instances = new WeakMap();
/* K1563 (1): every instance made in this isolate, so the owner registered at load finds the one there is. */
/** @type {Set<Hypotheses>} */
const live = new Set();
/** The storage a host names, or the host itself where it is one. @param {unknown} host @returns {unknown} */
const storageOf = (host) => (isObj(host) && host.storage ? host.storage : host);
/** A host's storage, or the storage itself where one is handed. @param {HypothesesHost | HypothesesStorage} host @returns {HypothesesStorage} */
const storageOfHost = (host) => (host && host.storage ? host.storage : host);
/** The instance made over `host`'s storage, or null. @param {unknown} host @returns {Hypotheses | null} */
const instanceOver = (host) => { const k = storageOf(host); return k !== null && typeof k === "object" ? instances.get(k) ?? null : null; };

/** R4, K1563 (1): the `neighbours` registered at load. With a `host`, that host's instance answers; without one, the
 *  isolate's one instance; otherwise `OWNER_HOST_AMBIGUOUS`. */
/** @param {unknown} args `{host?, node, kinds, at, page, viewer, scope}`; anything else is read as no fields
 *  @returns {HunchAnswer | OwnerAmbiguous} */
export function ownerNeighbours(args) {
  /** @type {OwnerArgs} */
  const a = isObj(args) ? args : {};
  const { host, ...rest } = a;
  /** @type {Hypotheses | null} */
  let h = null;
  if (host !== undefined && host !== null) h = instanceOver(host);
  else if (live.size === 1) h = [...live][0] ?? null;
  if (!h) return { refused: "OWNER_HOST_AMBIGUOUS",
                   why: host ? "no hypotheses instance is made over that host" : `${live.size} hypotheses instances are made in this isolate and the read names no host` };
  return h.neighbours(rest);
}
/* R4: registered once, at load, into the registry the plane wires. */
defaultRegistry.registerOwner({ owner: OWNER, kinds: [...HUNCH_KINDS], neighbours: ownerNeighbours });

/** K61, K1563 (1): the one instance per host, made on the first call (`deps` read then only).
 *  @param {HypothesesHost} host a Durable Object's state (`{storage}`)
 *  @param {HypothesesDeps} [deps]
 *  @returns {Hypotheses} the same instance for every caller over one host
 *  @throws {Error} when `record-core` refuses the tables' declaration or `promotion` the leg check's registration */
export function hypothesesOf(host, deps = {}) {
  const storage = storageOfHost(host);
  let h = instances.get(storage);
  if (!h) {
    const record = deps.record ?? recordOf(host);
    const membership = deps.membership ?? membershipOf(host, { record });
    /** @type {HypothesesPromotion} */
    const promotion = deps.promotion ?? promotionOf(host, { record, membership });
    const made = new Hypotheses(storage, { ...deps, record, membership, host,
                                           explore: deps.explore ?? null });
    h = made;
    instances.set(storage, made);
    live.add(made);
    made.migrate();
    const r = promotion.registerStep(OWNER, { check: (c) => made.check(c) });
    if (isObj(r) && r.ok === false) throw new Error(`hypotheses: registerStep refused: ${String(r.reason)}`);
  }
  return h;
}

export class Hypotheses {
  /** @type {SqlHandle} */ #sql;
  /** @type {RecordCore} */ #record;
  /** @type {Membership} */ #membership;
  /** @type {ExploreRead | null} */ #explore;
  /** @type {HypothesesHost | null} */ #host;
  /** @type {CalculationsRead | null} */ #calculations;
  /** @type {Registry} */ #registry;
  /** @type {() => string} */ #now;
  /** @type {PersonWarningFn | null} */ #personWarning;
  /** @type {() => string} */ #shareId;
  /** @type {InquiryRead | null} */ #inquiryInst;

  /** @param {HypothesesStorage} storage @param {HypothesesMade} made */
  constructor(storage, { record, membership, explore = null, host = null, calculations = null, registry = defaultRegistry, now = null,
                         personWarning = null, shareId = null, inquiry = null }) {
    this.#sql = storage.sql;
    this.#record = record;
    this.#membership = membership;
    this.#explore = explore;
    this.#host = host;
    this.#calculations = calculations;
    this.#registry = registry;
    this.#now = typeof now === "function" ? now : () => new Date().toISOString();
    this.#personWarning = typeof personWarning === "function" ? personWarning : null;
    this.#inquiryInst = inquiry;
    this.#shareId = typeof shareId === "function" ? shareId : () => `share:${crypto.randomUUID()}`;
  }

  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r[0] ?? null; }

  /* ---- boot (R4, R10) ---- */

  /** The tables and their declaration (R10), and, for a registry other than the default (a test's), the owner bound to
   *  this instance (R4). Idempotent; a refused declaration is a defect of the wiring and throws.
   *  @returns {{ok: true, already?: true}}
   *  @throws {Error} when `record-core` refuses the declaration or the registry the owner */
  migrate() {
    const bare = (HYPOTHESES_SCHEMA + NOTES_SCHEMA + PROPOSALS_SCHEMA + SHARES_SCHEMA).split("\n").map((l) => l.replace(/--.*$/, "")).join("\n");
    for (const st of bare.split(";")) { const t = st.trim(); if (t) this.#sql.exec(t); }
    /* A copy whose notes table predates a column gains it here (`revised`, T35). */
    for (const [table, column, decl] of NOTES_ADDED_COLUMNS) {
      const have = this.#rows(`PRAGMA table_info(${table})`).map((c) => c["name"]);
      if (have.length && !have.includes(column)) this.#sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
    }
    this.#renumberNotes();
    if (this.#declared) return { ok: true, already: true };
    /** @type {TableEntry} */
    const base = { name: undefined, purge: "clear", expunge: "none", export: "yes", sight: "bundle", derive: "stored", version_chain: false,
                   keys: ["bundle_id"] };
    /* R15: a member's notes, their author's alone and never exported, held in the group's copy like every table. */
    /** @type {TableEntry} */
    const notes = { name: undefined, purge: "clear", expunge: "none", export: "never", sight: "owner", derive: "stored", version_chain: false, keys: [] };
    /* R19: a project's shares, sight the project's, purged with it, never exported (never published, DEC-136 (3)). */
    /** @type {TableEntry} */
    const shares = { name: undefined, purge: "clear", expunge: "none", export: "never", sight: "bundle", derive: "stored", version_chain: false,
                     keys: ["project_id"] };
    const d = this.#record.declareTable(OWNER, [...HYPOTHESES_TABLES.map((name) => ({ ...base, name })),
                                                ...NOTES_TABLES.map((name) => ({ ...notes, name })),
                                                { ...notes, name: NOTE_NUMBERS_TABLE, purge: "exempt" },
                                                { ...base, name: PROPOSALS_TABLE },
                                                { ...shares, name: SHARES_TABLE }]);
    if (d && d.ok === false) throw new Error(`hypotheses: declareTable refused: ${d.reason}`);
    if (this.#registry !== defaultRegistry && !this.#registry.owners().some((o) => o.owner === OWNER)) {
      const r = this.#registry.registerOwner({ owner: OWNER, kinds: [...HUNCH_KINDS], neighbours: (/** @type {NeighboursArgs} */ a) => this.neighbours(a) });
      if (r && "refused" in r && r.refused) throw new Error(`hypotheses: registerOwner refused: ${String(r.refused)}`);
    }
    this.#declared = true;
    return { ok: true };
  }
  /** @type {boolean} */
  #declared = false;

  /* R14 (T36; N727): a copy whose notes were numbered from one sequence shared across members (`note_id` the table's
     own AUTOINCREMENT key, T34–T35) is renumbered here, once, in one act: each member's notes from 1 in their present
     order, their turns following them, each member's mark set to their last number. The old numbers, and the shared
     sequence's own high-water mark, are kept nowhere. Idempotent: a copy already keyed by `(member, note_id)` is left.
     R23 (T46; K2926): only statements a Durable Object's SQLite authorizes; the working map is an ordinary table made and
     dropped inside the one transaction, never a `TEMP` one, which workerd refuses `SQLITE_AUTH` (0.82.0's cut). */
  #renumberNotes() {
    const keyed = this.#rows(`PRAGMA table_info(member_notes)`).filter((c) => Number(c["pk"]) > 0).map((c) => c["name"]);
    if (keyed.length !== 1 || keyed[0] !== "note_id") return;
    this.#record.transact(() => {
      this.#sql.exec(`CREATE TABLE member_notes_renumbered (member TEXT NOT NULL, note_id INTEGER NOT NULL, text TEXT NOT NULL,
                      at TEXT NOT NULL, revised TEXT, PRIMARY KEY (member, note_id))`);
      this.#sql.exec(`CREATE TABLE member_notes_map AS SELECT member, note_id AS old,
                      ROW_NUMBER() OVER (PARTITION BY member ORDER BY note_id) AS new FROM member_notes`);
      this.#sql.exec(`INSERT INTO member_notes_renumbered (member, note_id, text, at, revised)
                      SELECT n.member, m.new, n.text, n.at, n.revised FROM member_notes n JOIN member_notes_map m ON m.old = n.note_id`);
      this.#sql.exec(`UPDATE member_note_turns SET note_id = (SELECT m.new FROM member_notes_map m WHERE m.old = member_note_turns.note_id
                      AND m.member = member_note_turns.member) WHERE EXISTS (SELECT 1 FROM member_notes_map m
                      WHERE m.old = member_note_turns.note_id AND m.member = member_note_turns.member)`);
      /* a turn left on no note of its member (none is made so; R13) went with its note */
      this.#sql.exec(`DELETE FROM member_note_turns WHERE NOT EXISTS (SELECT 1 FROM member_notes_map m
                      WHERE m.new = member_note_turns.note_id AND m.member = member_note_turns.member)`);
      this.#sql.exec(`INSERT INTO member_note_numbers (member, last) SELECT member, MAX(new) FROM member_notes_map GROUP BY member
                      ON CONFLICT (member) DO UPDATE SET last = MAX(last, excluded.last)`);
      this.#sql.exec(`DROP TABLE member_notes_map`);
      this.#sql.exec(`DROP TABLE member_notes`);
      this.#sql.exec(`ALTER TABLE member_notes_renumbered RENAME TO member_notes`);
      this.#sql.exec(`DROP INDEX IF EXISTS member_note_turns_of`);
      this.#sql.exec(`DELETE FROM sqlite_sequence WHERE name IN ('member_notes', 'member_notes_renumbered')`);
      return { ok: true };
    });
  }

  /* ---- sight (R3; K1489) ---- */

  /* The inquiry `id` names, when the viewer may see it: `{bundle}`; else the one answer for absent and hidden alike. */
  /** @param {unknown} id @param {unknown} viewer @returns {{refusal: HypothesesRefusal} | {bundle: BundleInfo, inquiry: string}} */
  #inquiry(id, viewer) {
    const inq = filled(id) ? id : null;
    const b = inq !== null ? this.#record.bundleInfo(inq) : null;
    if (!b || inq === null || !this.#membership.inSight(id, viewer))
      return { refusal: refuse("NO_SUCH_BUNDLE", "no inquiry by that id is held, or it is not one you may see", { inquiry: inq }) };
    if (b.type !== "inquiry") return { refusal: refuse("NOT_AN_INQUIRY", `${inq} is a ${b.type}, not an inquiry`, { inquiry: inq }) };
    return { bundle: b, inquiry: inq };
  }

  /* The hypothesis `id` names, when the viewer may see its inquiry; else null (absent and hidden alike). */
  /** @param {unknown} id @param {unknown} viewer @returns {HypothesisRow | null} */
  #held(id, viewer) {
    const r = isHypothesisId(id) ? /** @type {HypothesisRow | null} */ (this.#one(`SELECT * FROM hypotheses WHERE hypothesis_id = ?`, id)) : null;
    return r && this.#membership.inSight(r.bundle_id, viewer) ? r : null;
  }
  /** @param {unknown} id @returns {HypothesesRefusal} */
  static #noSuch(id) {
    return refuse("NO_SUCH_HYPOTHESIS", "no hypothesis by that id is held, or it is not one you may see", { hypothesis_id: filled(id) ? id : null });
  }

  /* ---- the nodes (R1) ---- */

  /* `about` read for `kind`: `{about, from, to}` or a refusal naming the node. */
  /** @param {HypothesisKind} kind @param {unknown} about
   *  @returns {{refusal: HypothesesRefusal} | {refusal?: undefined, about: About, from: string | null, to: string | null}} */
  static #about(kind, about) {
    /** @param {string} detail @param {unknown} [node] @returns {{refusal: HypothesesRefusal}} */
    const bad = (detail, node) => ({ refusal: node === undefined ? refuse("BAD_ABOUT", detail) : refuse("BAD_ABOUT", detail, { node }) });
    /** @param {unknown} v @returns {v is string} */
    const known = (v) => typeof v === "string" && isRecordId(v);
    if (isObj(about) && ("from" in about || "to" in about)) {
      for (const end of ["from", "to"])
        if (!known(about[end])) return bad(`${end} is not an id the record's id grammar knows`, about[end] ?? null);
      const from = about["from"], to = about["to"];
      if (!known(from) || !known(to)) return bad("from is not an id the record's id grammar knows", from ?? null);
      if (from === to) return bad("from and to name the same node", from);
      return { about: { from, to }, from, to };
    }
    if (PAIRED_KINDS.includes(kind)) return bad(`a ${kind} names exactly two nodes, {from, to}`);
    if (!isList(about) || about.length === 0) return bad("name what the hypothesis is about: {from, to} or a list of ids");
    if (about.length > ABOUT_MAX) return bad(`a hypothesis names at most ${ABOUT_MAX} nodes`);
    /** @type {readonly unknown[]} */
    const list = about;
    const odd = list.find((v) => !known(v));
    if (odd !== undefined) return bad("a node is not an id the record's id grammar knows", typeof odd === "string" ? odd : null);
    return { about: [...new Set(list.filter(known))], from: null, to: null };
  }

  /* ---- the acts (R1, R2) ---- */

  /** R1: `hold({inquiry, kind, statement, about, by})`.
   *  @param {HoldArgs} [args] @returns {Held | HypothesesRefusal | MintExhausted} */
  hold({ inquiry = null, kind = null, statement = null, about = null, by = null } = {}) {
    const q = this.#inquiry(inquiry, by);
    if ("refusal" in q) return q.refusal;
    if (isMachineIdentity(by)) return refuse("MACHINE_CANNOT_HYPOTHESISE", "the act's stamp is a machine's; only a member holds a hypothesis (K1473)");
    if (!isKind(kind))
      return refuse("UNKNOWN_HYPOTHESIS_KIND", `a hypothesis is one of ${HYPOTHESIS_KINDS.join(", ")}`, { kinds: [...HYPOTHESIS_KINDS] });
    if (!filled(statement)) return refuse("HYPOTHESIS_NO_STATEMENT", "a hypothesis states, in the member's words, what they think");
    const a = Hypotheses.#about(kind, about);
    if (a.refusal) return a.refusal;
    const at = this.#now();
    const text = statement.trim().slice(0, STATEMENT_MAX);
    return this.#record.transact(() => {
      const id = this.#record.allocId("HYP", at.slice(0, 4));
      if ("reason" in id) return id;
      this.#sql.exec(`INSERT INTO hypotheses (hypothesis_id, bundle_id, kind, statement, about_json, from_node, to_node, held_by, held_at)
                      VALUES (?,?,?,?,?,?,?,?,?)`, id.id, q.inquiry, kind, text, json(a.about), a.from, a.to, by, at);
      this.#sql.exec(`INSERT INTO hypothesis_revisions (hypothesis_id, bundle_id, act, statement, about_json, reason, by_actor, at)
                      VALUES (?,?,?,?,?,?,?,?)`, id.id, q.inquiry, "hold", text, json(a.about), null, by, at);
      /** @type {Held} */
      const held = { ok: true, hypothesis_id: id.id, kind, label: HYPOTHESIS_LABEL, at };
      return held;
    });
  }

  /* The checks `revise` and `withdraw` share: the hypothesis seen, a member's act, a reason. */
  /** @param {unknown} hypothesisId @param {unknown} reason @param {unknown} by
   *  @returns {{refusal: HypothesesRefusal} | {refusal?: undefined, row: HypothesisRow, reason: string}} */
  #amendable(hypothesisId, reason, by) {
    const r = this.#held(hypothesisId, by);
    if (!r) return { refusal: Hypotheses.#noSuch(hypothesisId) };
    if (isMachineIdentity(by)) return { refusal: refuse("MACHINE_CANNOT_HYPOTHESISE", "the act's stamp is a machine's; only a member changes a hypothesis (K1473)") };
    if (!filled(reason)) return { refusal: refuse("HYPOTHESIS_NO_REASON", "a change to a hypothesis says why, in the member's words") };
    return { row: r, reason: reason.trim().slice(0, REASON_MAX) };
  }

  /** R2: `revise({hypothesisId, statement?, about?, reason, by})` appends a revision; the hypothesis keeps its id.
   *  @param {ReviseArgs} [args] @returns {Revised | HypothesesRefusal} */
  revise({ hypothesisId = null, statement = undefined, about = undefined, reason = null, by = null } = {}) {
    const m = this.#amendable(hypothesisId, reason, by);
    if (m.refusal) return m.refusal;
    const r = m.row;
    if (r.withdrawn) return refuse("HYPOTHESIS_WITHDRAWN", `${r.hypothesis_id} was withdrawn; a withdrawn hypothesis is not revised`, { hypothesis_id: r.hypothesis_id });
    if (statement !== undefined && statement !== null && !filled(statement))
      return refuse("HYPOTHESIS_NO_STATEMENT", "a revised statement says, in the member's words, what they now think");
    const text = filled(statement) ? statement.trim().slice(0, STATEMENT_MAX) : r.statement;
    /** @type {{about: About | null, from: string | null, to: string | null}} */
    let a = { about: parseAbout(r.about_json), from: r.from_node, to: r.to_node };
    if (about !== undefined && about !== null) {
      /* the kind a held row records is one of the five (R1) */
      const n = Hypotheses.#about(/** @type {HypothesisKind} */ (r.kind), about);
      if (n.refusal) return n.refusal;
      a = n;
    }
    const at = this.#now();
    return this.#record.transact(() => {
      this.#sql.exec(`UPDATE hypotheses SET statement = ?, about_json = ?, from_node = ?, to_node = ? WHERE hypothesis_id = ?`,
                     text, JSON.stringify(a.about), a.from, a.to, r.hypothesis_id);
      this.#sql.exec(`INSERT INTO hypothesis_revisions (hypothesis_id, bundle_id, act, statement, about_json, reason, by_actor, at)
                      VALUES (?,?,?,?,?,?,?,?)`, r.hypothesis_id, r.bundle_id, "revise", text, JSON.stringify(a.about), m.reason, by, at);
      /** @type {Revised} */
      const revised = { ok: true, hypothesis_id: r.hypothesis_id, kind: r.kind, label: HYPOTHESIS_LABEL, at };
      return revised;
    });
  }

  /** R2: `withdraw({hypothesisId, reason, by})` marks it withdrawn; a second withdrawal answers the first.
   *  @param {WithdrawArgs} [args] @returns {Withdrawn | HypothesesRefusal} */
  withdraw({ hypothesisId = null, reason = null, by = null } = {}) {
    const m = this.#amendable(hypothesisId, reason, by);
    if (m.refusal) return m.refusal;
    const r = m.row;
    if (r.withdrawn) {
      const w = /** @type {RevisionRow | null} */ (this.#one(`SELECT by_actor, at, reason FROM hypothesis_revisions WHERE hypothesis_id = ? AND act = 'withdraw' ORDER BY seq LIMIT 1`, r.hypothesis_id));
      return { ok: true, already: true, hypothesis_id: r.hypothesis_id, label: HYPOTHESIS_LABEL,
               withdrawn: w ? { by: w.by_actor, at: w.at, reason: w.reason } : null };
    }
    const at = this.#now();
    return this.#record.transact(() => {
      this.#sql.exec(`UPDATE hypotheses SET withdrawn = 1 WHERE hypothesis_id = ?`, r.hypothesis_id);
      this.#sql.exec(`INSERT INTO hypothesis_revisions (hypothesis_id, bundle_id, act, statement, about_json, reason, by_actor, at)
                      VALUES (?,?,?,?,?,?,?,?)`, r.hypothesis_id, r.bundle_id, "withdraw", null, null, m.reason, by, at);
      /** @type {Withdrawn} */
      const withdrawn = { ok: true, hypothesis_id: r.hypothesis_id, label: HYPOTHESIS_LABEL, withdrawn: { by, at, reason: m.reason } };
      return withdrawn;
    });
  }

  /* ---- the reads (R2, R3) ---- */

  /* One hypothesis as every read answers it: labelled, the member's, never a fact, no grade, with its history. */
  /** @param {HypothesisRow} r @returns {HypothesisView} */
  #view(r) {
    const revisions = /** @type {RevisionRow[]} */ (this.#rows(`SELECT act, statement, about_json, reason, by_actor, at FROM hypothesis_revisions
                                WHERE hypothesis_id = ? ORDER BY seq`, r.hypothesis_id));
    const history = revisions.map((h) => {
      /** @type {HistoryEntry} */
      const e = { act: h.act, by: h.by_actor, at: h.at };
      if (h.statement !== null) e.statement = h.statement;
      if (h.about_json !== null) e.about = parseAbout(h.about_json);
      if (h.reason !== null) e.reason = h.reason;
      return e;
    });
    /* R17: a hypothesis a member took up from the system's proposal notes that it came from the system */
    const p = /** @type {ProposalRow | null} */ (this.#one(`SELECT proposal_id, how, false_alarm_rate, acceptance_json FROM ${PROPOSALS_TABLE} WHERE taken_as = ?`, r.hypothesis_id));
    const from = p ? { came_from: { source: SYSTEM_LABEL, proposal: p.proposal_id, form: acceptanceForm(p.acceptance_json),
                                    how: p.how, false_alarm_rate: Number(p.false_alarm_rate) } } : {};
    return { hypothesis_id: r.hypothesis_id, inquiry: r.bundle_id, kind: r.kind, label: HYPOTHESIS_LABEL, fact: false, grade: null,
             statement: r.statement, about: parseAbout(r.about_json), held_by: r.held_by, held_at: r.held_at,
             status: r.withdrawn ? "withdrawn" : "live", ...from, history };
  }

  /** R3: `read({hypothesisId, viewer})`.
   *  @param {ReadArgs} [args] @returns {HypothesisRead | HypothesesRefusal} */
  read({ hypothesisId = null, viewer = null } = {}) {
    const r = this.#held(hypothesisId, viewer);
    return r ? { ok: true, hypothesis: this.#view(r) } : Hypotheses.#noSuch(hypothesisId);
  }

  /** R3: `hypothesesOf({inquiry, viewer})`: every hypothesis the inquiry holds, withdrawn ones marked, in the order held;
   *  (R16) the system's proposals beside them under a heading of their own, never among the held.
   *  @param {InquiryArgs} [args] @returns {InquiryHypotheses | HypothesesRefusal} */
  hypothesesOf({ inquiry = null, viewer = null } = {}) {
    const q = this.#inquiry(inquiry, viewer);
    if ("refusal" in q) return q.refusal;
    const rows = /** @type {HypothesisRow[]} */ (this.#rows(`SELECT * FROM hypotheses WHERE bundle_id = ? ORDER BY held_at, hypothesis_id`, q.inquiry));
    return { ok: true, inquiry: q.inquiry, label: HYPOTHESIS_LABEL, hypotheses: rows.map((r) => this.#view(r)),
             system_proposals: { heading: PROPOSALS_HEADING, label: SYSTEM_LABEL, items: this.#proposalRows(q.inquiry, null).map((p) => Hypotheses.#proposalView(p)) } };
  }

  /* ---- the system's proposals (R16–R18; D33, D46 A, D3, K1473) ---- */

  /** @param {string} inquiry @param {string | null} run @returns {ProposalRow[]} */
  #proposalRows(inquiry, run) {
    return /** @type {ProposalRow[]} */ (run ? this.#rows(`SELECT * FROM ${PROPOSALS_TABLE} WHERE bundle_id = ? AND run = ? ORDER BY proposed_at, proposal_id`, inquiry, run)
               : this.#rows(`SELECT * FROM ${PROPOSALS_TABLE} WHERE bundle_id = ? ORDER BY proposed_at, proposal_id`, inquiry));
  }

  /* One proposal as every read answers it: the system's, how it was worked out and its false-alarm rate, never a fact,
     no grade; a taken-up one names who took it up and as what, a set-aside one who set it aside and why (R18). */
  /** @param {ProposalRow} p @returns {ProposalView} */
  static #proposalView(p) {
    const status = p.state;
    const form = acceptanceForm(p.acceptance_json);
    return { proposal: p.proposal_id, inquiry: p.bundle_id, kind: p.kind, label: SYSTEM_LABEL, by: SYSTEM_LABEL, fact: false, grade: null,
             statement: p.statement, about: parseAbout(p.about_json), how: p.how, false_alarm_rate: Number(p.false_alarm_rate), run: p.run,
             at: p.proposed_at, status,
             ...(status === "taken_up" ? { taken_up: { by: p.acted_by, at: p.acted_at, form, hypothesis_id: p.taken_as } } : {}),
             ...(status === "set_aside" ? { set_aside: { by: p.acted_by, at: p.acted_at, reason: p.reason } } : {}) };
  }

  /** R16: `hypothesisPropose({inquiry, kind, statement, about, how, false_alarm_rate, run})`, the machine's only door:
   *  stored apart from what members hold, labelled the system's with how it was worked out and its measured false-alarm
   *  rate. Refusals in order, each writing nothing: `NO_SUCH_BUNDLE` (no inquiry by that id), `NOT_AN_INQUIRY`,
   *  `UNKNOWN_HYPOTHESIS_KIND`, `HYPOTHESIS_NO_STATEMENT`, `BAD_ABOUT`, `PROPOSAL_NO_HOW`, `PROPOSAL_NO_RATE`,
   *  `HYPOTHESIS_PROPOSAL_NO_RUN`. Answers `{ok, proposal, kind, label: "the system's", at}`.
   *  @param {ProposeArgs} [args] @returns {Proposed | HypothesesRefusal | MintExhausted} */
  hypothesisPropose({ inquiry = null, kind = null, statement = null, about = null, how = null, false_alarm_rate = null, run = null } = {}) {
    const inq = filled(inquiry) ? inquiry : null;
    const b = inq !== null ? this.#record.bundleInfo(inq) : null;
    if (!b || inq === null) return refuse("NO_SUCH_BUNDLE", "no inquiry by that id is held", { inquiry: inq });
    if (b.type !== "inquiry") return refuse("NOT_AN_INQUIRY", `${inq} is a ${b.type}, not an inquiry`, { inquiry: inq });
    if (!isKind(kind))
      return refuse("UNKNOWN_HYPOTHESIS_KIND", `a hypothesis is one of ${HYPOTHESIS_KINDS.join(", ")}`, { kinds: [...HYPOTHESIS_KINDS] });
    if (!filled(statement)) return refuse("HYPOTHESIS_NO_STATEMENT", "a proposal states what the system suggests");
    const a = Hypotheses.#about(kind, about);
    if (a.refusal) return a.refusal;
    if (!filled(how)) return refuse("PROPOSAL_NO_HOW", "a proposal of the system's says how it was worked out");
    const rate = typeof false_alarm_rate === "number" ? false_alarm_rate : NaN;
    if (!Number.isFinite(rate) || rate < 0 || rate > 1)
      return refuse("PROPOSAL_NO_RATE", "a proposal of the system's carries its measured false-alarm rate, a number from 0 to 1", { false_alarm_rate: false_alarm_rate ?? null });
    if (!filled(run)) return refuse("HYPOTHESIS_PROPOSAL_NO_RUN", "a proposal of the system's names the run that made it");
    const at = this.#now();
    return this.#record.transact(() => {
      const id = this.#record.allocId("HYP", at.slice(0, 4));
      if ("reason" in id) return id;
      this.#sql.exec(`INSERT INTO ${PROPOSALS_TABLE} (proposal_id, bundle_id, kind, statement, about_json, how, false_alarm_rate, run, proposed_at)
                      VALUES (?,?,?,?,?,?,?,?,?)`, id.id, inq, kind, statement.trim().slice(0, STATEMENT_MAX), json(a.about),
                     how.trim().slice(0, HOW_MAX), rate, run.trim().slice(0, RUN_MAX), at);
      /** @type {Proposed} */
      const proposed = { ok: true, proposal: id.id, kind, label: SYSTEM_LABEL, at };
      return proposed;
    });
  }

  /** R16: `proposalsOf({inquiry, viewer, run?})`: the system's proposals in an inquiry the viewer sees, under their own
   *  heading, in the order proposed; with `run`, that run's alone (offered with its finds).
   *  @param {ProposalsArgs} [args] @returns {Proposals | HypothesesRefusal} */
  proposalsOf({ inquiry = null, viewer = null, run = null } = {}) {
    const q = this.#inquiry(inquiry, viewer);
    if ("refusal" in q) return q.refusal;
    return { ok: true, inquiry: q.inquiry, heading: PROPOSALS_HEADING, label: SYSTEM_LABEL,
             proposals: this.#proposalRows(q.inquiry, filled(run) ? run : null).map((p) => Hypotheses.#proposalView(p)) };
  }

  /* The proposal `id` names when `by` may see its inquiry, a member's act, and open: `{row}` or `{refusal}`. */
  /** @param {unknown} id @param {unknown} by @returns {{refusal: HypothesesRefusal} | {refusal?: undefined, row: ProposalRow}} */
  #openProposal(id, by) {
    const p = isHypothesisId(id) ? /** @type {ProposalRow | null} */ (this.#one(`SELECT * FROM ${PROPOSALS_TABLE} WHERE proposal_id = ?`, id)) : null;
    if (!p || !this.#membership.inSight(p.bundle_id, by))
      return { refusal: refuse("NO_SUCH_HYPOTHESIS_PROPOSAL", "no proposal by that id is held, or it is not one you may see", { proposal: filled(id) ? id : null }) };
    if (isMachineIdentity(by)) return { refusal: refuse("MACHINE_CANNOT_HYPOTHESISE", "the act's stamp is a machine's; only a member takes up or sets aside the system's proposal (K1473)") };
    return { row: p };
  }
  /** @param {ProposalRow} p @returns {HypothesesRefusal} */
  static #notOpen(p) {
    return refuse("PROPOSAL_NOT_OPEN", `${p.proposal_id} was already ${p.state === "taken_up" ? "taken up" : "set aside"}`,
                  { proposal: p.proposal_id, status: p.state });
  }

  /** R17: `hypothesisTakeUp({proposal, form, statement?, by})`, a member's act (`record-grammar` R52): holds the proposal
   *  by R1 as hers (`as_proposed` in its words, `edited` or `own_instead` in hers), noting it came from the system.
   *  Refusals in order, each writing nothing: `NO_SUCH_HYPOTHESIS_PROPOSAL`, `MACHINE_CANNOT_HYPOTHESISE`, `PROPOSAL_FORM_UNKNOWN`,
   *  `PROPOSAL_NOT_OPEN`, `HYPOTHESIS_NO_STATEMENT` (an edited or own statement absent), then R1's own, unchanged.
   *  @param {TakeUpArgs} [args] @returns {TakenUp | HypothesesRefusal | MintExhausted} */
  hypothesisTakeUp({ proposal = null, form = null, statement = null, by = null } = {}) {
    const m = this.#openProposal(proposal, by);
    if (m.refusal) return m.refusal;
    const p = m.row;
    const f = ACCEPTANCE_FORMS.find((x) => x === form);
    if (f === undefined)
      return refuse("PROPOSAL_FORM_UNKNOWN", `taking up is one of ${ACCEPTANCE_FORMS.join(", ")}`, { forms: [...ACCEPTANCE_FORMS] });
    if (p.state !== "open") return Hypotheses.#notOpen(p);
    if (f !== "as_proposed" && !filled(statement))
      return refuse("HYPOTHESIS_NO_STATEMENT", `taking up ${f === "edited" ? "edited" : "with your own instead"} states the hypothesis in your own words`);
    const words = f === "as_proposed" ? p.statement : statement;
    return this.#record.transact(() => {
      const h = this.hold({ inquiry: p.bundle_id, kind: p.kind, statement: words, about: parseAbout(p.about_json), by });
      if (!h || h.ok !== true) return h;
      const acceptance = acceptanceRecord({ proposal: p.proposal_id, form: f, by, at: h.at.replace(/\.\d+Z$/, "Z"), kind: "hypothesis" });
      this.#sql.exec(`UPDATE ${PROPOSALS_TABLE} SET state = 'taken_up', acted_by = ?, acted_at = ?, acceptance_json = ?, taken_as = ? WHERE proposal_id = ?`,
                     by, h.at, JSON.stringify(acceptance), h.hypothesis_id, p.proposal_id);
      /** @type {TakenUp} */
      const taken = { ...h, proposal: p.proposal_id, form: f, came_from: SYSTEM_LABEL, acceptance };
      return taken;
    });
  }

  /** R18: `hypothesisSetAside({proposal, reason, by})`, a member's act: the proposal stays readable, with who set it
   *  aside, when and why. Refusals in order, each writing nothing: `NO_SUCH_HYPOTHESIS_PROPOSAL`, `MACHINE_CANNOT_HYPOTHESISE`,
   *  `PROPOSAL_NO_REASON`, `PROPOSAL_NOT_OPEN`.
   *  @param {SetAsideArgs} [args] @returns {SetAside | HypothesesRefusal} */
  hypothesisSetAside({ proposal = null, reason = null, by = null } = {}) {
    const m = this.#openProposal(proposal, by);
    if (m.refusal) return m.refusal;
    const p = m.row;
    if (!filled(reason)) return refuse("PROPOSAL_NO_REASON", "setting the system's proposal aside says why, in the member's words");
    if (p.state !== "open") return Hypotheses.#notOpen(p);
    const at = this.#now();
    const why = reason.trim().slice(0, REASON_MAX);
    return this.#record.transact(() => {
      this.#sql.exec(`UPDATE ${PROPOSALS_TABLE} SET state = 'set_aside', acted_by = ?, acted_at = ?, reason = ? WHERE proposal_id = ?`, by, at, why, p.proposal_id);
      /** @type {SetAside} */
      const aside = { ok: true, proposal: p.proposal_id, label: SYSTEM_LABEL, set_aside: { by, at, reason: why } };
      return aside;
    });
  }

  /* ---- the hunch hops (R4) ---- */

  /* One live hypothesis with two ends as a connection in `connection-grammar`'s shape (its R1): labelled `hunch`, no
     grade, the hypothesis as its evidence, scoped to the inquiry holding it. */
  /** @param {HypothesisRow} r @returns {HunchHop} */
  #hop(r) {
    return { id: r.hypothesis_id, from: r.from_node, to: r.to_node, kind: "hunch", owner: OWNER, valid: { ...HUNCH_VALID },
             evidence: [{ source: r.hypothesis_id, statement: r.statement, by: r.held_by }], grade: null, derived: null,
             label: HUNCH_LABEL, scope: r.bundle_id, hypothesis_kind: r.kind, undetermined: { why: UNDATED_WHY } };
  }

  /** R4: `neighbours({node, kinds, at, page, viewer, scope})`: the hops at `node` of the live hypotheses the inquiry
   *  `scope` holds, when the viewer may see it; none outside that scope. Synchronous (connection-grammar R19).
   *  @param {HunchArgs} [args] @returns {HunchAnswer} */
  neighbours({ node, kinds: ks, at, page, viewer, scope } = {}) {
    void at; /* undated: every hop is undetermined at every date (K1563 (2)) */
    if (viewer === undefined || viewer === null || viewer === "")
      return { refused: "VIEWER_MISSING", why: word("hypotheses.why.read_names_member") };
    if (isList(ks) && !ks.includes("hunch")) return { items: [] };
    if (!filled(node) || !filled(scope)) return { items: [] };
    const b = this.#record.bundleInfo(scope);
    if (!b || b.type !== "inquiry" || !this.#membership.inSight(scope, viewer)) return { items: [] };
    const where = `bundle_id = ? AND withdrawn = 0 AND from_node IS NOT NULL AND to_node IS NOT NULL AND (from_node = ? OR to_node = ?)`;
    const counted = this.#one(`SELECT COUNT(*) AS n FROM hypotheses WHERE ${where}`, scope, node, node);
    const size = Number(counted ? counted["n"] : undefined);
    if (size > BOUNDS.hub)
      return { items: [], hub: { set_size: size, why: word("hypotheses.why.node_hunches_inquiry", { hub: String(BOUNDS.hub) }) } };
    const pageAfter = isObj(page) ? page["after"] : undefined;
    const pageSize = isObj(page) ? page["size"] : undefined;
    const after = filled(pageAfter) ? pageAfter : "";
    const per = typeof pageSize === "number" && Number.isInteger(pageSize) && pageSize >= 1 ? Math.min(pageSize, BOUNDS.fanout) : BOUNDS.fanout;
    const rows = /** @type {HypothesisRow[]} */ (this.#rows(`SELECT * FROM hypotheses WHERE ${where} AND hypothesis_id > ? ORDER BY hypothesis_id LIMIT ?`,
                            scope, node, node, after, per + 1));
    const items = rows.slice(0, per).map((r) => this.#hop(r));
    const last = items[items.length - 1];
    return { items, ...(rows.length > per && last ? { next: { after: last.id, size: per } } : {}) };
  }

  /* ---- a member's own notes (R11–R15; DEC-136 (2), (3)) ---- */

  /* The member an act's stamp or a read's viewer names, or null: a machine, an absent stamp and a viewer naming no
     member keep and read no note (R11, R12). */
  /** @param {unknown} who @returns {string | null} */
  #noteMember(who) {
    if (!filled(who) || isMachineIdentity(who)) return null;
    /** @type {string | null} */
    let m = null;
    try { m = this.#membership.positionalMember(who); } catch { m = null; }
    return filled(m) ? m : null;
  }

  /* The note `note` names when `member` kept it, else null (absent and another's alike, R13). */
  /** @param {unknown} note @param {string} member @returns {NoteRow | null} */
  #ownNote(note, member) {
    const n = typeof note === "number" ? note : typeof note === "string" && /^\d{1,15}$/.test(note.trim()) ? Number(note.trim()) : NaN;
    if (!Number.isSafeInteger(n) || n < 1) return null;
    return /** @type {NoteRow | null} */ (this.#one(`SELECT note_id, member, text, at FROM member_notes WHERE note_id = ? AND member = ?`, n, member));
  }
  /** @param {unknown} note @returns {HypothesesRefusal} */
  static #noSuchNote(note) {
    return refuse("NO_SUCH_NOTE", "no note of yours is held by that number", { note: typeof note === "number" || typeof note === "string" ? note : null });
  }

  /* R11's text checks, shared by `noteWrite` and `noteRevise`: a refusal, or null. */
  /** @param {unknown} text @returns {HypothesesRefusal | null} */
  static #badText(text) {
    if (!filled(text)) return refuse("NOTE_NO_TEXT", "a note holds the member's words, and this one holds none");
    const bytes = UTF8.encode(text).length;
    if (bytes > NOTE_MAX_BYTES)
      return refuse("NOTE_TOO_LONG", `a note holds at most ${NOTE_MAX_BYTES} bytes, and this one is ${bytes}`, { max_bytes: NOTE_MAX_BYTES, bytes });
    return null;
  }

  /** R11: `noteWrite({text, by})` keeps one note in the member's words, refused (never cut) past its bound; the first
   *  note a member keeps while the group tells members what a court can reach answers the court statement, once.
   *  @param {NoteWriteArgs} [args] @returns {NoteKept | HypothesesRefusal} */
  noteWrite({ text = null, by = null } = {}) {
    const member = this.#noteMember(by);
    if (!member) return refuse("MACHINE_CANNOT_NOTE", "the act's stamp names no member; only a member keeps a note of their own");
    const bad = Hypotheses.#badText(text);
    if (bad || typeof text !== "string") return bad ?? refuse("NOTE_NO_TEXT", "a note holds the member's words, and this one holds none");
    let tell = false;
    try { tell = this.#membership.courtNotice().choice === "tell"; } catch { tell = false; }
    const at = this.#now();
    return this.#record.transact(() => {
      /* R14 (T36): the member's own next number, from their own mark; nothing shared across members is drawn. */
      const mark = this.#one(`SELECT last FROM member_note_numbers WHERE member = ?`, member);
      const note = (mark ? Number(mark["last"]) : 0) + 1;
      this.#sql.exec(`INSERT INTO member_note_numbers (member, last) VALUES (?, ?) ON CONFLICT (member) DO UPDATE SET last = excluded.last`, member, note);
      this.#sql.exec(`INSERT INTO member_notes (member, note_id, text, at) VALUES (?,?,?,?)`, member, note, text, at);
      let told = false;
      if (tell && !this.#one(`SELECT member FROM member_note_told WHERE member = ?`, member)) {
        this.#sql.exec(`INSERT INTO member_note_told (member, at) VALUES (?,?)`, member, at);
        told = true;
      }
      /** @type {NoteKept} */
      const kept = told ? { ok: true, note, at, courtStatement: Membership.COURT_STATEMENT } : { ok: true, note, at };
      return kept;
    });
  }

  /** R11 (T35, DEC-144): `noteRevise({note, text, by})` replaces, in place, the text of one note `by` kept; the note keeps
   *  its number and its turns, and its earlier text is kept nowhere (R14, R15). Never answers the court statement.
   *  @param {NoteReviseArgs} [args] @returns {NoteRevised | HypothesesRefusal} */
  noteRevise({ note = null, text = null, by = null } = {}) {
    const member = this.#noteMember(by);
    if (!member) return refuse("MACHINE_CANNOT_NOTE", "the act's stamp names no member; only a note's author revises it");
    const n = this.#ownNote(note, member);
    if (!n) return Hypotheses.#noSuchNote(note);
    const bad = Hypotheses.#badText(text);
    if (bad) return bad;
    const at = this.#now();
    const noteId = Number(n.note_id);
    /** @type {NoteRevised} */
    const revised = { ok: true, note: noteId, at };
    return this.#record.transact(() => {
      this.#sql.exec(`UPDATE member_notes SET text = ?, revised = ? WHERE note_id = ? AND member = ?`, text, at, noteId, member);
      return revised;
    });
  }

  /** R13 (T35, DEC-144): `noteDelete({note, by})` deletes one note `by` kept, for good: its row and its turns in one act,
   *  nothing marking that it existed; what a turn made stays its owner's, unchanged.
   *  @param {NoteDeleteArgs} [args] @returns {NoteDeleted | HypothesesRefusal} */
  noteDelete({ note = null, by = null } = {}) {
    const member = this.#noteMember(by);
    if (!member) return refuse("MACHINE_CANNOT_NOTE", "the act's stamp names no member; only a note's author deletes it");
    const n = this.#ownNote(note, member);
    if (!n) return Hypotheses.#noSuchNote(note);
    const noteId = Number(n.note_id);
    return this.#record.transact(() => {
      this.#sql.exec(`DELETE FROM member_note_turns WHERE note_id = ? AND member = ?`, noteId, member);
      this.#sql.exec(`DELETE FROM member_notes WHERE note_id = ? AND member = ?`, noteId, member);
      /** @type {NoteDeleted} */
      const deleted = { ok: true, note: noteId, deleted: true };
      return deleted;
    });
  }

  /** R12: `notesOf({viewer, after?, limit?})`: the viewer's own notes, newest first, each with its turns; any other
   *  viewer, and none, reads exactly as a member with no notes.
   *  @param {NotesArgs} [args] @returns {NotesPage} */
  notesOf({ viewer = null, after = null, limit = undefined } = {}) {
    const lim = Number.isInteger(Number(limit)) && limit !== null && limit !== "" && limit !== undefined
      ? Math.min(NOTES_LIMIT.max, Math.max(1, Number(limit))) : NOTES_LIMIT.default;
    const member = this.#noteMember(viewer);
    if (!member) return { ok: true, notes: [], limit: lim, truncated: false, next: null };
    const from = after === null || after === undefined || after === "" ? null : Number(after);
    const cursor = from !== null && Number.isSafeInteger(from) && from > 0 ? from : null;
    const rows = /** @type {NotePageRow[]} */ (this.#rows(`SELECT note_id, text, at, revised FROM member_notes WHERE member = ? ${cursor ? "AND note_id < ?" : ""}
                             ORDER BY note_id DESC LIMIT ?`, ...(cursor ? [member, cursor, lim + 1] : [member, lim + 1])));
    const page = rows.slice(0, lim);
    /** @type {NoteView[]} */
    const notes = page.map((r) => ({ note: Number(r.note_id), text: r.text, at: r.at, revised: r.revised ?? null,
      turned: /** @type {TurnRow[]} */ (this.#rows(`SELECT turned_into, made_id, at FROM member_note_turns WHERE note_id = ? AND member = ? ORDER BY seq`, r.note_id, member))
        .map((t) => ({ into: t.turned_into, id: t.made_id, at: t.at })) }));
    const truncated = rows.length > lim;
    const last = notes[notes.length - 1];
    return { ok: true, notes, limit: lim, truncated, next: truncated && last ? { after: last.note } : null };
  }

  /** R13: `noteTurn({note, into, by, hunch?, made?})` records that a note became an observation, a hunch or a question,
   *  by its author's own act: a hunch is held here (R1), a note past R1's statement bound refused, never cut (K1807);
   *  an observation or a question is made by its owner's act and named in `made`. The note itself is unchanged and
   *  stays its author's alone; a turn never deletes it.
   *  @param {NoteTurnArgs} [args] @returns {NoteTurned | HypothesesRefusal | MintExhausted} */
  noteTurn({ note = null, into = null, by = null, hunch = null, made = null } = {}) {
    const member = this.#noteMember(by);
    if (!member) return refuse("MACHINE_CANNOT_NOTE", "the act's stamp names no member; only a note's author turns it");
    const n = this.#ownNote(note, member);
    if (!n) return Hypotheses.#noSuchNote(note);
    if (!isTurn(into)) return refuse("NOTE_TURN_UNKNOWN", `a note becomes one of ${NOTE_TURNS.join(", ")}`, { turns: [...NOTE_TURNS] });
    const noteId = Number(n.note_id);
    /** @param {string} id @returns {NoteTurned} */
    const append = (id) => {
      const at = this.#now();
      this.#sql.exec(`INSERT INTO member_note_turns (note_id, member, turned_into, made_id, at) VALUES (?,?,?,?,?)`, noteId, member, into, id, at);
      return { ok: true, note: noteId, into, id, at };
    };
    if (into === "hunch") {
      /* K1807: R1's statement bound is never reached by cutting the member's words: such a turn is refused. */
      const length = n.text.trim().length;
      if (length > STATEMENT_MAX)
        return refuse("NOTE_TOO_LONG_FOR_HUNCH", `a hunch's statement holds at most ${STATEMENT_MAX} characters, and this note is ${length}`,
                      { max_characters: STATEMENT_MAX, characters: length, note: noteId });
      /** @type {Obj} */
      const h = isObj(hunch) ? hunch : {};
      return this.#record.transact(() => {
        const r = this.hold({ inquiry: h["inquiry"] ?? null, kind: h["kind"] ?? null, about: h["about"] ?? null, statement: n.text, by });
        if (!r || r.ok !== true) return r;
        /** @type {NoteTurned} */
        const turned = { ...append(r.hypothesis_id), hypothesis: r };
        return turned;
      });
    }
    const id = typeof made === "string" ? made.trim() : made;
    if (typeof id !== "string" || !isRecordId(id))
      return refuse("NOTE_TURN_NOT_MADE", `name the ${into} your own act made from this note by the record's id`, { made: typeof made === "string" ? made : null });
    return this.#record.transact(() => append(id));
  }

  /* ---- a note shared with a project (R19–R21; D18) ---- */

  /** R19: `noteShare({note, project, by})` by the note's author, a joined participant of `project`: copies the note's
   *  current words into a share of that project, labelled hers and narrative; the note itself is unchanged and the share
   *  holds no sign of which note it was. A note naming a person in no public role carries `inquiry` R59's warning,
   *  never a refusal. Refusals in order, each writing nothing: `MACHINE_CANNOT_NOTE`; `NO_SUCH_NOTE`; membership's
   *  `PROJECT_ACT_NOT_A_PARTICIPANT` (its R55; an unknown or unseen project alike).
   *  @param {NoteShareArgs} [args] @returns {NoteShared | HypothesesRefusal | ProjectRefusal} */
  noteShare({ note = null, project = null, by = null } = {}) {
    const member = this.#noteMember(by);
    if (!member) return refuse("MACHINE_CANNOT_NOTE", "the act's stamp names no member; only a note's author shares it");
    const n = this.#ownNote(note, member);
    if (!n) return Hypotheses.#noSuchNote(note);
    const proj = filled(project) ? project.trim() : "";
    const denied = this.#membership.projectAuthority(proj, by, "joined", "noteshare");
    if (denied) return denied;
    const warning = this.#warningFor(n.text, by);
    const at = this.#now();
    const share = this.#shareId();
    return this.#record.transact(() => {
      this.#sql.exec(`INSERT INTO ${SHARES_TABLE} (share_id, project_id, member, text, warning_json, shared_at) VALUES (?,?,?,?,?,?)`,
                     share, proj, member, n.text, warning ? json(warning) : null, at);
      /** @type {NoteShared} */
      const shared = warning ? { ok: true, share, project: proj, at, by: member, kind: SHARE_KIND, warning }
        : { ok: true, share, project: proj, at, by: member, kind: SHARE_KIND };
      return shared;
    });
  }

  /* R19 (K2479): inquiry R59's warning for `text`: its `personWarning` over the record's facts for the persons the text
     names (`inquiry.personFacts`, read as `viewer`); null when it names none, or when the test cannot be asked (a
     warning, never a refusal). */
  /** @param {string} text @param {unknown} viewer @returns {ShareWarning | null} */
  #warningFor(text, viewer) {
    try {
      if (this.#personWarning) return this.#personWarning({ text, entities: [], viewer }) ?? null;
      if (!this.#inquiryInst && this.#host) this.#inquiryInst = inquiryOf(unstated(this.#host));
      const inq = this.#inquiryInst;
      const facts = inq && typeof inq.personFacts === "function" ? inq.personFacts({ text, viewer }) : [];
      return inquiryPersonWarning({ text, entities: facts, viewer }) ?? null;
    } catch { return null; }
  }

  /** R20: `noteUnshare({share, by})` by its author withdraws it: its words leave every answer; the project's record keeps
   *  that she shared a note on that date and withdrew it on that date, without its words. Refusals in order, each writing
   *  nothing: `MACHINE_CANNOT_NOTE`; `NO_SUCH_SHARE` (absent, withdrawn or another's, one answer).
   *  @param {NoteUnshareArgs} [args] @returns {NoteUnshared | HypothesesRefusal} */
  noteUnshare({ share = null, by = null } = {}) {
    const member = this.#noteMember(by);
    if (!member) return refuse("MACHINE_CANNOT_NOTE", "the act's stamp names no member; only a share's author withdraws it");
    const s = typeof share === "string" && SHARE_ID_RE.test(share.trim())
      ? /** @type {ShareRow | null} */ (this.#one(`SELECT * FROM ${SHARES_TABLE} WHERE share_id = ? AND member = ? AND withdrawn_at IS NULL`, share.trim(), member)) : null;
    if (!s) return refuse("NO_SUCH_SHARE", "no share of yours stands by that id", { share: typeof share === "string" ? share : null });
    const at = this.#now();
    return this.#record.transact(() => {
      this.#sql.exec(`UPDATE ${SHARES_TABLE} SET text = NULL, warning_json = NULL, withdrawn_at = ? WHERE share_id = ?`, at, s.share_id);
      /** @type {NoteUnshared} */
      const unshared = { ok: true, share: s.share_id, withdrawn: at };
      return unshared;
    });
  }

  /** R21: `sharesOf({project, viewer})`: to the project's joined participants, its standing shares, newest first, at most
   *  200, each hers and narrative, never evidence; and the record of withdrawn ones, without their words (R20). Any other
   *  viewer, and none, reads exactly as a project with no shares.
   *  @param {SharesArgs} [args] @returns {Shares} */
  sharesOf({ project = null, viewer = null } = {}) {
    const proj = filled(project) ? project.trim() : null;
    /** @type {Shares} */
    const empty = { ok: true, project: proj, shares: [], truncated: false, withdrawn: [] };
    const member = this.#noteMember(viewer);
    if (!member || !proj || !this.#membership.isJoinedParticipant(proj, member)) return empty;
    const rows = /** @type {ShareRow[]} */ (this.#rows(`SELECT * FROM ${SHARES_TABLE} WHERE project_id = ? AND withdrawn_at IS NULL ORDER BY shared_at DESC, share_id DESC LIMIT ?`,
                            proj, SHARES_MAX + 1));
    const gone = /** @type {ShareRow[]} */ (this.#rows(`SELECT share_id, member, shared_at, withdrawn_at FROM ${SHARES_TABLE} WHERE project_id = ? AND withdrawn_at IS NOT NULL
                             ORDER BY withdrawn_at DESC, share_id DESC LIMIT ?`, proj, SHARES_MAX));
    return { ok: true, project: proj,
             shares: rows.slice(0, SHARES_MAX).map((r) => ({ share: r.share_id, by: r.member, text: r.text, at: r.shared_at, kind: SHARE_KIND,
                                                            evidence: false, ...(r.warning_json ? { warning: /** @type {ShareWarning | null} */ (parse(r.warning_json)) } : {}) })),
             truncated: rows.length > SHARES_MAX,
             withdrawn: gone.map((r) => ({ share: r.share_id, by: r.member, shared: r.shared_at, withdrawn: r.withdrawn_at })) };
  }

  /* ---- the leg check (R5, R6) ---- */

  /** R5, R6: for each leg, a finding when it rests on a hypothesis, or on a derived connection that is a lead or that
   *  cannot be re-derived; `legs` as `inquiry` numbers them (`ord`, its R12). `inquiry` is the inquiry the legs belong
   *  to, passed to `explore.rederive` as `scope: {inquiry}` (its R19; N582), so a hunch of that inquiry is seen as one;
   *  without it no scope is passed and no hunch is read. Writes nothing and never throws.
   *  @param {LegArgs} [args] @returns {LegRefusal[]} */
  legRefusals({ legs = [], viewer = null, inquiry = null } = {}) {
    /** @type {LegRefusal[]} */
    const out = [];
    /** @type {readonly unknown[]} */
    const list = isList(legs) ? legs : [];
    const scope = filled(inquiry) ? { inquiry } : null;
    list.forEach((leg, i) => {
      if (!isObj(leg)) return;
      const legOrd = leg["ord"], legTarget = leg["target"];
      const ord = typeof legOrd === "number" && Number.isInteger(legOrd) ? legOrd : i;
      const target = typeof legTarget === "string" ? legTarget.trim() : legTarget;
      try {
        const f = this.#judgeLeg(target, leg, viewer, scope);
        if (f) out.push({ ...f, ord, target });
      } catch (e) {
        const message = isObj(e) ? e["message"] : undefined;
        out.push({ ...finding("LEG_NOT_REDERIVED", `basis[${ord}] could not be checked: ${String(e && message ? message : e).slice(0, 200)}`), ord, target });
      }
    });
    return out;
  }

  /** @param {unknown} target @param {Obj} leg @param {unknown} viewer @param {{inquiry: string} | null} scope @returns {LegFinding | null} */
  #judgeLeg(target, leg, viewer, scope) {
    /* DEC-49 REGION is-hypothesis-leg */
    if (isHypothesisId(target))
      return finding("HYPOTHESIS_NOT_A_LEG", localize("hypotheses.index.the_leg_rests_on_target", "the leg rests on {target}, a hypothesis: hypotheses are held in the working inquiry, never as a leg (K1467)", { target: String(target) }));
    /* END DEC-49 REGION is-hypothesis-leg */
    /* DEC-49 REGION is-narrative-leg */
    if (typeof target === "string" && SHARE_ID_RE.test(target))
      return finding("NARRATIVE_NOT_A_LEG", localize("hypotheses.index.the_leg_rests_on_target_2", "the leg rests on {target}, a member's shared note: narrative, never a leg (D18)", { target: String(target) }));
    /* END DEC-49 REGION is-narrative-leg */
    if (typeof target === "string" && DERIVED_ID_RE.test(target)) return this.#judgeDerived(target, derivationOf(leg), viewer, scope, "the leg");
    if (typeof target === "string" && CALC_RE && CALC_RE.test(target)) return this.#judgeCalculation(target, viewer, scope);
    return null;
  }

  /* R6's calculation arm (N576, K1601): the calculation's inputs read synchronously through `calculations.gradeFactsOf`,
     the promotion's author as the viewer. A hypothesis among an input's reference is refused; an input naming a derived
     connection is judged as a leg on it; a calculation not found, or a read that throws or answers no such shape, is
     refused `LEG_NOT_REDERIVED`, never passed (fail closed). */
  /** @param {string} calcId @param {unknown} viewer @param {{inquiry: string} | null} scope @returns {LegFinding | null} */
  #judgeCalculation(calcId, viewer, scope) {
    /** @param {string} why @returns {LegFinding} */
    const cannot = (why) => finding("LEG_NOT_REDERIVED", `the leg rests on the calculation ${calcId}, whose inputs could not be read: ${why}`, { calculation: calcId });
    const calc = this.#calculationsOf();
    if (!calc || typeof calc.gradeFactsOf !== "function") return cannot("no calculation read is reachable");
    /** @type {unknown} */
    let facts = null;
    try { facts = calc.gradeFactsOf({ calcId, viewer }); } catch { return cannot(word("case-disclosures.why.read_failed")); }
    if (isThenable(facts)) { Promise.resolve(facts).catch(() => {}); return cannot("the read did not answer synchronously"); }
    const inputs = isObj(facts) ? facts["inputs"] : undefined;
    if (!isObj(facts) || facts["found"] !== true || !isList(inputs))
      return cannot(isObj(facts) && facts["found"] === false ? "it is not held, or not one this author may see" : "the read answered no grade facts");
    /** @type {readonly unknown[]} */
    const inputList = inputs;
    for (const inp of inputList) {
      if (!isObj(inp)) continue;
      const refs = stringsIn(inp["ref"]);
      const hyp = refs.find((x) => isHypothesisId(x.trim()));
      if (hyp !== undefined)
        return finding("HYPOTHESIS_NOT_A_LEG", localize("hypotheses.index.the_calculation_calcid_names_hyp", "the calculation {calcId} names {hyp}, a hypothesis, among its inputs (K1467)", { calcId: String(calcId), hyp: String(hyp.trim()) }), { calculation: calcId });
    }
    for (const inp of inputList) {
      if (!isObj(inp) || NOT_A_CONNECTION_REF.includes(inp["kind"])) continue;
      const id = stringsIn(inp["ref"]).map((x) => x.trim()).find((x) => DERIVED_ID_RE.test(x));
      if (id === undefined) continue;
      const name = inp["name"];
      const what = `the calculation ${calcId}'s input ${filled(name) ? name : id}`;
      const f = this.#judgeDerived(id, derivationOf(inp), viewer, scope, what);
      if (f) return { ...f, calculation: calcId };
    }
    return null;
  }

  /* R6: one derived connection id with its derivation, re-derived through `explore` with the leg's inquiry as `scope`
     (its R19). Null when it re-derives with no declared or hunch hop; a finding otherwise, never a pass. */
  /** @param {unknown} id @param {Derivation | null} derivation @param {unknown} viewer @param {{inquiry: string} | null} scope
   *  @param {string} what @returns {LegFinding | null} */
  #judgeDerived(id, derivation, viewer, scope, what) {
    if (!filled(id) || !isObj(derivation))
      return finding("LEG_NOT_REDERIVED", `${what} cites a derived connection ${String(id ?? "")} without its derivation (kind, from, to, as_of, method), so it cannot be re-derived`, { connection: filled(id) ? id : null });
    const ex = this.#exploreOf();
    /** @type {unknown} */
    let r = null;
    if (ex) {
      try { r = ex.rederive({ kind: derivation.kind, from: derivation.from, to: derivation.to, as_of: derivation.as_of,
                              method: derivation.method, id, viewer, ...(scope ? { scope } : {}) }); } catch { r = null; }
    }
    if (isThenable(r)) { Promise.resolve(r).catch(() => {}); r = null; }
    /* DEC-49 REGION is-rederived-leg */
    const why = isObj(r) ? r["why"] : undefined;
    if (!isObj(r) || r["ok"] !== true || r["matches"] !== true)
      return finding("LEG_NOT_REDERIVED", `${what} cites the derived connection ${id}, which could not be re-derived: ${filled(why) ? why : "no answer"}`, { connection: id });
    /* END DEC-49 REGION is-rederived-leg */
    /* DEC-49 REGION is-lead-leg */
    if (r["declared_or_hunch"] === true) {
      const restsOn = r["rests_on"];
      /** @type {readonly unknown[]} */
      const rests = isList(restsOn) ? restsOn : [];
      const found = rests.find((x) => isObj(x) && (x["class"] === "declared" || x["class"] === "hunch"));
      const hop = isObj(found) ? found : undefined;
      const conn = hop ? hop["connection"] : undefined;
      const connId = isObj(conn) ? conn["id"] : undefined;
      const hopId = hop ? (filled(connId) ? connId : hop["input"]) : null;
      return finding("LEAD_NOT_A_LEG", localize("hypotheses.index.what_cites_the_derived_connection", "{what} cites the derived connection {id}, whose chain carries a {v1} hop{v2}: a lead, never a basis for a finding (K1487)", { what: String(what), id: String(id), v1: String(hop ? hop["class"] : "declared or hunch"), v2: String(hopId ? ` (${String(hopId)})` : "") }),
                     { connection: id, hop: hopId ?? null });
    }
    /* END DEC-49 REGION is-lead-leg */
    return null;
  }

  /* R6: the host's calculations instance, reached when first asked (the plane builds it before this module). */
  /** @returns {CalculationsRead | null} */
  #calculationsOf() {
    if (!this.#calculations && this.#host) {
      try { this.#calculations = calculationsOf(this.#host); } catch { this.#calculations = null; }
    }
    return this.#calculations;
  }

  /** @returns {ExploreRead | null} */
  #exploreOf() {
    if (!this.#explore && this.#host) {
      try { this.#explore = exploreOf(this.#host); } catch { this.#explore = null; }
    }
    return this.#explore;
  }

  /** R5, R6 (promotion R39): inside the promotion's transaction, before the write, for every promotion of an inquiry.
   *  Every leg is asked, a replay's too: no leg ever rests on a hypothesis or a lead.
   *  @param {StepContext} c @returns {BasisRefused | null} */
  check(c) {
    if (!isObj(c) || c.promotedType !== "inquiry") return null;
    const fm = isObj(c.docFm) ? c.docFm : null;
    const basis = fm ? fm["basis"] : undefined;
    /** @type {readonly unknown[]} */
    const all = isList(basis) ? basis : [];
    const legs = all.filter(isObj);
    if (!legs.length) return null;
    const viewer = filled(c.author) ? c.author : (c.writer ?? null);
    const findings = this.legRefusals({ legs: legs.map((l, ord) => ({ ...l, ord })), viewer, inquiry: c.bundleId ?? null });
    if (!findings.length) return null;
    return { ok: false, reason: "BASIS_REFUSED", findings,
             detail: "a leg rests on a hypothesis, or on a derived connection that is a lead or cannot be re-derived. Nothing was written." };
  }
}

/* One finding as `inquiry` R11 carries them inside BASIS_REFUSED. */
/** @param {HypothesesCode} code @param {string} detail @param {{calculation?: string, connection?: string | null, hop?: unknown}} [extra] @returns {LegFinding} */
function finding(code, detail, extra = {}) {
  const row = HYPOTHESES_CHECKS[code];
  return { check: row.check, code, severity: "error", translation: row.translation, detail, ...extra };
}

/** R6: the derivation a leg (or an input) carries beside a derived connection id: `derivation: {kind, from, to, as_of,
 *  method}`, or, in a document's frontmatter, whose list items hold scalars only, the five flat fields
 *  `derivation_kind`, `derivation_from`, `derivation_to`, `derivation_as_of`, `derivation_method`. Null when neither. */
/** @param {unknown} leg @returns {Derivation | null} */
export function derivationOf(leg) {
  if (!isObj(leg)) return null;
  const given = leg["derivation"];
  if (isObj(given)) return given;
  /** @type {Derivation} */
  const flat = { kind: leg["derivation_kind"], from: leg["derivation_from"], to: leg["derivation_to"], as_of: leg["derivation_as_of"],
                 method: leg["derivation_method"] };
  return [flat.kind, flat.from, flat.to, flat.as_of, flat.method].some((v) => v !== undefined) ? flat : null;
}

/* Every string inside a value, walked. */
/** @param {unknown} v @param {string[]} [out] @returns {string[]} */
function stringsIn(v, out = []) {
  if (typeof v === "string") out.push(v);
  else if (isList(v)) for (const x of v) stringsIn(x, out);
  else if (isObj(v)) for (const x of Object.values(v)) stringsIn(x, out);
  return out;
}

/* ---- the ops map (R7) ---- */

/** R7: the route arms, keyed by op name, each a function of no arguments: the hypotheses' four and the notes' five
 *  (three since T34; `noterevise`, `notedelete` since T35, DEC-144); since T41, `hypothesistakeup` (R17) and the shares'
 *  `noteshare`, `noteunshare` and `shares` (R19–R21), as `op-declarations` R43 names them, and (K2508) R18's
 *  `hypothesissetaside`. An act's arguments come from the body, whose `by` is the control plane's stamp; a read's from `url`'s
 *  query, the `viewer` stamp among them, never the body. */
/** @param {Hypotheses} hypotheses @param {URL} url @param {unknown} body @returns {HypothesesOpsMap} */
export function hypothesesOps(hypotheses, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  const b = isObj(body) ? body : {};
  return {
    hypothesishold: () => hypotheses.hold(b),
    hypothesisrevise: () => hypotheses.revise(b),
    hypothesiswithdraw: () => hypotheses.withdraw(b),
    hypotheses: () => (q("id") ? hypotheses.read({ hypothesisId: q("id"), viewer: q("viewer") })
                                : hypotheses.hypothesesOf({ inquiry: q("inquiry"), viewer: q("viewer") })),
    notewrite: () => hypotheses.noteWrite(b),
    notes: () => hypotheses.notesOf({ viewer: q("viewer"), after: q("after"), limit: q("limit") ?? undefined }),
    noteturn: () => hypotheses.noteTurn(b),
    noterevise: () => hypotheses.noteRevise(b),
    notedelete: () => hypotheses.noteDelete(b),
    hypothesistakeup: () => hypotheses.hypothesisTakeUp(b),
    hypothesissetaside: () => hypotheses.hypothesisSetAside(b),
    noteshare: () => hypotheses.noteShare(b),
    noteunshare: () => hypotheses.noteUnshare(b),
    shares: () => hypotheses.sharesOf({ project: q("project"), viewer: q("viewer") }),
  };
}

/* R24 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/** @type {Readonly<{hypothesishold: DeclaredOp, hypothesisrevise: DeclaredOp, hypothesiswithdraw: DeclaredOp, notewrite: DeclaredOp, noterevise: DeclaredOp, noteturn: DeclaredOp, notedelete: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  hypothesishold: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reversible", description: localize("hypotheses.declared.hypothesishold", "inquiry-directed: keyed by a new HYP- id in an inquiry; held as a hypothesis, never a fact or a leg"),
    fields: { accepts: ["inquiry","kind","statement","about"], requires: ["inquiry","kind","statement","about"] } },
  hypothesisrevise: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reasoned", description: localize("hypotheses.declared.hypothesisrevise", "hypothesis-directed: keyed by hypothesis; a new statement with its reason, the history kept"),
    fields: { accepts: ["hypothesisId","statement","about","reason"], requires: ["hypothesisId","reason"] } },
  hypothesiswithdraw: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reasoned", description: localize("hypotheses.declared.hypothesiswithdraw", "hypothesis-directed: keyed by hypothesis; keeps it, shown withdrawn"),
    fields: { accepts: ["hypothesisId","reason"], requires: ["hypothesisId","reason"] } },
  notewrite: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "caller-owned", description: localize("hypotheses.declared.notewrite", "note-directed: a member's own note, keyed by the note and answered to its author alone; never a record id, never cited, published or counted; moves no bundle"),
    fields: { accepts: ["text"], requires: ["text"] } },
  noterevise: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "caller-owned", description: localize("hypotheses.declared.noterevise", "note-directed: a member's own note, keyed by the note and answered to its author alone; never a record id, never cited, published or counted; moves no bundle"),
    fields: { accepts: ["note","text"], requires: ["note","text"] } },
  noteturn: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "caller-owned", description: localize("hypotheses.declared.noteturn", "note-directed: a member's own note, keyed by the note and answered to its author alone; never a record id, never cited, published or counted; moves no bundle"),
    fields: { accepts: ["note","into","hunch","made"], requires: ["note","into",["made","hunch"]] } },
  notedelete: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "caller-owned", description: localize("hypotheses.declared.notedelete", "note-directed: a member's own note, keyed by the note and answered to its author alone; never a record id, never cited, published or counted; moves no bundle"),
    fields: { accepts: ["note"], requires: ["note"] } },
});
