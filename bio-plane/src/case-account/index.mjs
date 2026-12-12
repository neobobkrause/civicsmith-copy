/* case-account — a case's account (requirements: `build/requirements/case-account.md`; D56, D57, D58, D61, D63;
 * BIO_Investigation_v0_1.md §11). The written account of what a case's evidence shows, and the reviewers' comments a
 * publisher chooses to carry with it. The system drafts the account from the case's cited evidence, in one framing or
 * several (`accountPropose`, R1), and may flag the sentences of a member's account that the evidence they cite does not
 * support (`account_check`, R2); each draft is labelled as the system's, machine work when a machine proposed it, and is
 * never the case's account. The member writes the account, from a draft or from nothing; when she takes a draft up, how
 * she took it up is recorded (R4), and taking it up as proposed is refused. This module holds those drafts and
 * acceptances, the account's shape (R5) and the judgment of every sentence of the account and of the case's four
 * statements against what each cites (R6, through `case-disclosures` R30), the one reader of the review copies' comments
 * and the comments the publisher chose (R7). `case-authoring`'s `publishCase` and `publishPreflight` ask it in the order
 * case-authoring R69 states and write what it answers into the case document; this module writes no case document.
 *
 * (T45; v0.2 rules 9, 15; Actions D4, D6c, D11a) It also judges the outcomes a case carries into an edition as it judges
 * a statement (R6), checks a member's own text against the record and keeps it in their own hidden project only
 * (`advocacyCheck`, R13), and never reads anything held in a counsel matter as evidence outside it (R14). (T46) Its ops
 * map, `caseAccountOps`, carries R13's two ops, which the plane spreads (R15).
 *
 * Split from `case-authoring` by copy (K624; N839, K2608; `build/extraction/case-account-split.md` §2): its R64, R66 and
 * R63's account share, each private method made public with its body unchanged (N529's form), the acceptance write as
 * `acceptanceRecorded`. Two changes in the copy, both the requirements': a draft is labelled through record-grammar's
 * `proposalLabel` with its R54 subjects (`case_account`, `account_check`; N838), and its id is minted opaque through
 * record-core's `allocId` (record-grammar R55, `legacy: "sequential"`, so the four-digit ids minted since T41 stay valid;
 * K2616). Copied and also kept in `case-authoring` (K57): `str`, `refusal`, `#rows`, `#one`, `#when`, `#liveText`,
 * `#preparedProject`, `COMPLETENESS_MAX`. The SQL is unchanged.
 *
 * REACHED as `caseAccountOf(host, deps)` (K61; R12): one instance per host, created on the first call with `deps`,
 * returned to every later caller. At creation it creates its two tables and declares them to record-core's purge (R8).
 * `review` registers its comments' reader here (`registerReviewComments`, R7; K31's pattern).
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record, membership   layer 2: `readFile`, `transact`, `allocId`, `declarePurge`; membership is held for its users.
 *   inquiry              `basisFor` (R6: a leg's words and the members' conclusions).
 *   runs                 ai-runs' `runFor`, the run a draft names (R1).
 *   disclosures          `case-disclosures`' `accountJudged` (its R30; R6): its one instance on this host.
 *   roster               `project-roster`'s `projectScope` (its R23; R13, R14): its one instance on this host.
 *   versions             `basis-versions`' `noProjectConclusionOf` (its R23; R13): its one instance on this host.
 *   checker              `case-checker`'s `checkAccount` (its R24; R13), pure: the import unless given.
 *   now                  the clock for the instants it writes, `(precision) => ISO string` (default: the wall clock).
 *
 * READ CONTRACTS it joins in its own SQL, each named at its statement: record-core's `bundles` (R37); publication's
 * `cases` and `case_documents` (R40); content's `content` (R45); extraction's `capture_text` (R58).
 *
 * NO SERVICE THROWS ON ANOTHER MODULE'S FAILED READ (R12): a read that throws is answered as R1–R7 state (a case not
 * seen, a run not found, a cite with no holding, a judgment undetermined, comments unread). */

import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, noSuchProject } from "../membership/index.mjs";
import { inquiryOf } from "../inquiry/index.mjs";
import { parseFrontmatter, proposalLabel, acceptanceRecord, ACCEPTANCE_FORMS, ACCEPT_MUST_REAUTHOR, SHARED_ACT_CHECKS,
         isMachineIdentity } from "../record-grammar/index.mjs";
/* R1: the run a draft came from, read as the proposer may see it (ai-runs' `runFor`). */
import { aiRunsOf } from "../ai-runs/index.mjs";
/* R5, R7 (D56, D61): case-grammar's cite kinds (its R23) and the review-comment block (its R25), the one spelling of each. */
import { reviewCommentsLines, ACCOUNT_CITE_KINDS } from "../case-grammar/index.mjs";
import { caseDisclosuresOf } from "../case-disclosures/index.mjs";
/* R13, R14 (T45): a project's scope (project-roster R23: `own`, `counsel_matter`), and the account check run over a
   member's own text (case-checker R24, pure). */
import { projectRosterOf } from "../project-roster/index.mjs";
import { checkAccount } from "../case-checker/index.mjs";
/* R13 (T45; K2829): a cited finding's own conclusion, its claim adopted or undetermined (basis-versions R23). */
import { basisVersionsOf } from "../basis-versions/index.mjs";
import { CASE_ACCOUNT_TABLES, migrateCaseAccount } from "./schema.mjs";
import { CASE_ACCOUNT_CHECKS } from "./checks.mjs";
/* DEC-315 (N1132): the four refusals' sentences are read by key from words.json through setup-words' `word`. */
import { word, localize } from "../setup-words/index.mjs";

export { CASE_ACCOUNT_SCHEMA, CASE_ACCOUNT_TABLES } from "./schema.mjs";
export { CASE_ACCOUNT_CHECKS, ADVOCACY_WORDS } from "./checks.mjs";
export { reviewCommentBodyLines } from "./document.mjs";

/** @import { RecordCore, RecordContext, SqlHandle, SqlValue, Row, MintExhausted } from "../record-core/index.mjs" */
/** @import { Membership, NoSuchProjectRefusal } from "../membership/index.mjs" */
/** @import { Inquiry, InquiryHost } from "../inquiry/index.mjs" */
/** @import { RunsHost } from "../ai-runs/index.mjs" */
/** @import { ProjectRoster } from "../project-roster/index.mjs" */
/** @import { BasisVersions, BasisVersionsHost } from "../basis-versions/index.mjs" */
/** @import { CaseDisclosures, AccountRefusal } from "../case-disclosures/index.mjs" */
/** @import { ProposalLabel } from "../record-grammar/labels.mjs" */
/** @import { CarriedComment } from "./document.mjs" */

/* ---- the kinds this module takes, holds and answers ---- */

/** The storage this module keeps its tables in: its SQL (record-core's handle) and the transaction record-core runs.
 *  @typedef {{sql: SqlHandle, transactionSync?: <T>(fn: () => T) => T}} CaseAccountStorage */
/** The host one instance is made for (K61): its storage, in the shape every module reached on the same host takes.
 *  @typedef {RecordContext & InquiryHost & RunsHost & BasisVersionsHost & {storage: CaseAccountStorage}} CaseAccountHost */
/** R1: what this module asks of ai-runs: the run a draft names, as `viewer` may see it (null: not found).
 *  @typedef {{readonly runFor: (run: string, viewer: string | null) => object | null}} RunsReader */
/** R13: case-checker's account check (its R24), the import unless a test passes its own.
 *  @typedef {{checkAccount: typeof checkAccount}} AccountChecker */
/** The clock for the instants this module writes: an ISO instant at the precision named ("millisecond").
 *  @typedef {(precision: string) => string} Clock */
/** The modules an instance reaches, each its factory's on the same host unless given (a test passes its own).
 *  @typedef {Object} CaseAccountDeps
 *  @property {CaseAccountStorage} [storage] absent: the host's
 *  @property {RecordCore} [record] absent: `recordOf(host)`
 *  @property {Membership | null} [membership]
 *  @property {Inquiry | null} [inquiry]
 *  @property {RunsReader | null} [runs]
 *  @property {CaseDisclosures | null} [disclosures]
 *  @property {ProjectRoster | null} [roster]
 *  @property {BasisVersions | null} [versions]
 *  @property {AccountChecker | null} [checker]
 *  @property {Clock | null} [now] absent: the wall clock */
/** What the constructor is made with: the deps, the storage and record-core, and the host the rest are reached on.
 *  @typedef {CaseAccountDeps & {storage: CaseAccountStorage, record: RecordCore, host?: CaseAccountHost | null}} CaseAccountParts */

/** Any value's members, read by name: what each key holds, unknown until read. @typedef {{[key: string]: unknown}} Members */
/** A list whose items are unknown until read. @typedef {ReadonlyArray<unknown>} List */
/* The shapes this module reads a handed-in value into, told apart exactly as the code always did. */
/** `x && typeof x === "object" && !Array.isArray(x)`: an object that is not a list. @param {unknown} x @returns {x is Members} */
const isRecord = (x) => !!x && typeof x === "object" && !Array.isArray(x);
/** `x && typeof x === "object"`: an object. @param {unknown} x @returns {x is Members} */
const isObject = (x) => !!x && typeof x === "object";
/** `x && x.m`: a value whose members are read only when it is truthy. @param {unknown} x @returns {x is Members} */
const truthy = (x) => !!x;
/** `Array.isArray`. @param {unknown} x @returns {x is List} */
const isList = (x) => Array.isArray(x);
/** `Number.isInteger`. @param {unknown} x @returns {x is number} */
const isWhole = (x) => Number.isInteger(x);
/** Is `x` one of `list`'s values (`includes`, over a value of any kind)? @param {readonly unknown[]} list @param {unknown} x @returns {boolean} */
const among = (list, x) => list.includes(x);
/** Is `x` one of record-grammar's `ACCEPTANCE_FORMS`? @param {unknown} x @returns {x is string} */
const isAcceptanceForm = (x) => among(ACCEPTANCE_FORMS, x);
/** Is `x` one of `ACCOUNT_FRAMINGS`? @param {unknown} x @returns {x is string} */
const isFraming = (x) => among(ACCOUNT_FRAMINGS, x);
/** `typeof x === "string" && x.trim()`: words, not blank. @param {unknown} x @returns {x is string} */
const isFilled = (x) => typeof x === "string" && !!x.trim();
/** `Array.isArray`, over what the comments' reader answers. @param {CommentsRead | readonly ReviewComment[] | null | undefined} x
 *  @returns {x is readonly ReviewComment[]} */
const isComments = (x) => Array.isArray(x);
/** `h.finding && !h.counsel`: a cite of a finding not held in another counsel matter.
 *  @param {HeldCite} h @returns {h is HeldCite & {finding: string}} */
const findsUncounselled = (h) => !!h.finding && !h.counsel;
/** `Array.isArray`, over the outcomes an act carries. @param {readonly Outcome[] | Outcome | null | undefined} x @returns {x is readonly Outcome[]} */
const isOutcomeList = (x) => Array.isArray(x);

/** R5: one cite: `kind` one of case-grammar's `ACCOUNT_CITE_KINDS`, `ref` what it names, `ord` a leg's (1-based), else null.
 *  @typedef {{kind: string, ref: string, ord: number | null}} Cite */
/** R5: one sentence of an account in its shape: its words, its cites, the bias statement whose framing it follows.
 *  @typedef {{text: string, cites: Cite[], bias_statement: string | null}} AccountSentence */
/** R5: the cites of the four statements, each a list (`excluded` one list per exclusion).
 *  @typedef {{statement: Cite[], subject_justification: Cite[], excluded: Cite[][], what_changed: Cite[]}} StatementCites */
/** R5: a statement `statementCites` may name. @typedef {"statement" | "subject_justification" | "excluded" | "what_changed"} StatementPart */
/** R5: `account` and `statementCites` in their shapes. @typedef {{ok: true, sentences: AccountSentence[], statementCites: StatementCites}} ShapedAccount */
/** A refusal naming the field it refuses. @typedef {{ok: false, reason: string, field: string, detail: string}} FieldRefused */
/** A refusal with no catalogue row: its reason and sentence, and what the refusing site names.
 *  @typedef {{ok: false, reason: string, detail: string, field?: string, case?: string, caseId?: string, draft?: string,
 *             run?: string | null, allowed?: readonly string[], edition?: number, comments?: string[]}} Refused */
/** R14: one row a counsel-matter refusal names: the row, the counsel cites it makes, and the member's sentence.
 *  @typedef {{ord: number, kind: string, text: string | null | undefined, cites: string[], detail: string}} CounselSentence */
/** What a refusal with a catalogue row carries beside the row (DEC-49): the site's own sentence and keys.
 *  @typedef {{detail?: string, draft?: string, caseId?: string, project?: string, sentences?: CounselSentence[],
 *             cites?: string[]}} RowExtra */
/** A refusal with a catalogue row (DEC-49): `reason` and `code` the same, the row's `check` and `translation`.
 *  @typedef {{ok: false, reason: string, code: string, check: string, translation: string} & RowExtra} RowRefused */
/** A family of catalogue rows by code, as `refusal` reads it. @typedef {{readonly [code: string]: {readonly check: string, readonly translation: string}}} RowFamily */
/** R4: the draft an account began as (`draft` null when none is named) and the form it was taken up in.
 *  @typedef {{ok: true, draft: string | null, framing: string | null, form: string | null}} Drafted */
/** R4: what `acceptanceRecorded` is asked. @typedef {{caseId?: string, edition?: number, drafted?: Drafted | null, by?: string, at?: string}} AcceptanceArgs */
/** R6: where a judged row came from. @typedef {{began_as: string, draft: string | null | undefined}} Origin */
/** R6: one row judged: a sentence of the account, a statement or an outcome, in order, with its cites: R5's, or an
 *  outcome's as it was handed when this module cannot read them as cites (handed on as given, so case-disclosures R30
 *  refuses them).
 *  @typedef {{ord: number, text: string | null | undefined, cites: unknown, kind: string,
 *             bias_statement: string | null, began_as: string, draft: string | null | undefined, outcome?: string | null}} JudgedRow */
/** R6: a row whose cites are read. @typedef {{readonly cites?: unknown}} CitingRow */
/** R6: an exclusion as the body prints it. @typedef {{target?: string | null, description?: string | null, reason?: string | null}} Exclusion */
/** R6: what changed in an edition above 1, as case-authoring answers it. @typedef {{ok?: boolean, text?: unknown, began_as?: string | null, draft?: string | null}} WhatChanged */
/** R6 (T45; D6c): an outcome carried into an edition, its cites as `case-inputs` reads them back (R5's list, as stored).
 *  @typedef {{outcome?: string | number | null, text?: string | null, cites?: unknown}} Outcome */
/** R6: a finding the case cites, with the members' conclusion on it.
 *  @typedef {{id: string, conclusion?: {claim?: {text?: string | null, state?: string | null} | null} | null}} PreparedFinding */
/** R6: a material the case reached (`case-disclosures` R6), by its `materials:` ref and the sha of its capture, each as
 *  `case-disclosures` reads them from its rows.
 *  @typedef {{ref?: SqlValue | undefined, sha?: SqlValue | undefined}} Material */
/** R6: what the caller reached. @typedef {{materials?: readonly Material[] | null}} Reached */
/** R6: what the judgment is asked. @typedef {{sentences?: readonly AccountSentence[] | null, statementCites?: StatementCites | null,
 *    drafted?: Drafted | null, statement?: unknown, justification?: unknown, excluded?: readonly Exclusion[] | null,
 *    changed?: WhatChanged | null, outcomes?: readonly Outcome[] | Outcome | null, prepared?: readonly PreparedFinding[] | null,
 *    reached?: Reached | null, lens?: unknown, caseId?: string | null, viewer?: string | null}} JudgeArgs */
/** R6: the one refusal of a judgment that could not be made (fail closed).
 *  @typedef {{ok: false, reason: "ACCOUNT_CHECK_UNDETERMINED", code: "ACCOUNT_CHECK_UNDETERMINED", detail: string}} JudgmentUndetermined */
/** R6: a refusal of the judgment: R14's, case-disclosures R30's, or one undetermined; one naming outcome rows names them.
 *  @typedef {(RowRefused | AccountRefusal | JudgmentUndetermined) & {outcomes?: (string | null | undefined)[]}} JudgedRefusal */
/** R6: what `accountJudged` answers: the rows judged, the refusals, each row's codes by its `ord`, the flags, and the first refusal.
 *  @typedef {{rows: JudgedRow[], refusals: JudgedRefusal[], results: Map<number, string[]>, flags: AccountFlag[],
 *             refusal: JudgedRefusal | null}} AccountJudgment */
/** R2: one flag the system raised on an account. @typedef {{kind: "account_check", ord: number | null, text: string | null, cites: Cite[]}} AccountFlag */
/** R2: a flag as a draft stores it. @typedef {{ord: number, text: string, cites: Cite[]}} Flag */
/** R6: one holding: a cite's address and the cited thing's own words. @typedef {{address: string, quote: string}} Holding */
/** R6 (case-disclosures R33): what the rows cite. @typedef {{holdings: Holding[], rules: [], looks: []}} Cited */
/** R6, R13, R14: one distinct cite, as `#held` reads it. @typedef {{cite: Cite, address: string, quote: string, counsel: boolean, finding: string | null}} HeldCite */
/** R7: the reader `review` registers, asked for a case's comments. @typedef {{case: string, edition: number, viewer: string | null, draft: string | null}} CommentsAsk */
/** R7: one comment the reader answers. @typedef {{comment_id?: string | null, id?: string | null, reviewer?: string | null, text?: string | null, at?: string | null}} ReviewComment */
/** R7: what the reader answers: the comments, or them with whether the list was cut at its bound.
 *  @typedef {readonly ReviewComment[] | {comments?: readonly ReviewComment[] | null, truncated?: boolean} | null | undefined} CommentsRead */
/** R7: `review`'s reader of a case's comments (its R33). @typedef {(ask: CommentsAsk) => CommentsRead} CommentsReader */
/** R7: the comments the publisher chose. @typedef {{ok: true, carried: CarriedComment[], left_out: number | null, block: string[],
 *    body: {comments: CarriedComment[], left_out: number | null}}} CommentsChosen */
/** R13: what `advocacyCheck` is asked. @typedef {{project?: string | null, sentences?: unknown, author?: string | null, viewer?: string | null}} AdvocacyArgs */
/** R13: one sentence of a member's own text, judged. @typedef {{ord: number, result: string, codes: string[], findings: string[], counsel?: string[]}} AdvocacySentence */
/** R13: a check kept. @typedef {{ok: true, project: string, at: string, sentences: AdvocacySentence[]}} AdvocacyChecked */
/** R13: a member's text as a check keeps it. @typedef {{text: string, cites: Cite[]}} KeptSentence */
/** R13: one check as the list names it. @typedef {{author: string, at: string, sentences: KeptSentence[] | null, results: AdvocacySentence[] | null}} KeptCheck */
/** R13: a project's checks. @typedef {{ok: true, project: string, truncated: boolean, checks: KeptCheck[]}} AdvocacyChecks */
/** R13: a project, by what the act names. @typedef {NoSuchProjectRefusal<string | null>} NoProject */
/** R1: what `accountPropose` is asked. @typedef {{case?: string | null, kind?: unknown, framing?: string | null, text?: string,
 *    flags?: unknown, run?: string | null, proposedBy?: string | null, viewer?: string | null}} ProposeArgs */
/** R1: a draft stored. @typedef {{id: string, case: string, kind: "case_account" | "account_check", framing: string | null,
 *    text: string | null, flags: Flag[] | null, run: string, label: ProposalLabel<string | null>, at: string}} ProposedDraft */
/** R1: a draft stored, and what the member does with it next. @typedef {{ok: true, draft: ProposedDraft, next: string}} Proposed */
/** R3: one draft as the list names it. @typedef {{id: string, kind: string, framing: string | null, text: string | null,
 *    flags: Flag[] | null, run: string, label: ProposalLabel<string | null>, at: string}} ListedDraft */
/** R3: a case's drafts. @typedef {{ok: true, case: string, truncated: boolean, drafts: ListedDraft[]}} DraftList */
/** R15: the ops' handlers, by op. @typedef {{advocacycheck: () => RowRefused | NoProject | FieldRefused | AdvocacyChecked,
 *    advocacychecks: () => NoProject | AdvocacyChecks}} CaseAccountHandlers */
/** R15: an op's body, as the door hands it: the members this module reads. @typedef {{project?: string | null, sentences?: unknown}} AdvocacyBody */

/** R5: a sentence's longest text, in code points: case-authoring's R3 bound, a K57 copy (as `case-disclosures` holds one). @type {number} */
export const COMPLETENESS_MAX = 2000;
/** R5 (D56): the most sentences one account holds. @type {number} */
export const ACCOUNT_SENTENCES_MAX = 200;
/** R5: the most cites one sentence names. @type {number} */
export const ACCOUNT_CITES_MAX = 50;
/** R1 (D56; run-rules R25): the framings a system draft of the account is written in: time order, by question, by rule. @type {readonly string[]} */
export const ACCOUNT_FRAMINGS = Object.freeze(["time_order", "by_question", "by_rule"]);
/** R1: the longest draft of an account, in code points. @type {number} */
export const ACCOUNT_DRAFT_MAX = 8000;
/** R3: the most drafts one list names (`truncated` when there are more). @type {number} */
export const ACCOUNT_DRAFTS_MAX = 500;
/** R1 (record-grammar R55): the prefix of an account draft's opaque id, minted through record-core's `allocId`. @type {string} */
export const ACCOUNT_DRAFT_PREFIX = "ACD";
/** R4 (record-grammar R52): the kind an accepted account draft is recorded under (run-rules R25's draft kind). @type {string} */
export const ACCOUNT_ACCEPT_KIND = "case_account";
/** R7 (D61): the most review comments one act names in `reviewComments.included`. @type {number} */
export const REVIEW_COMMENTS_INCLUDED_MAX = 500;
/** R13: what each sentence of a member's own text is answered: held up by what it cites, not, contradicted by the
 *  record, or not known (a check that could not run is never `supported`). @type {readonly string[]} */
export const ADVOCACY_RESULTS = Object.freeze(["supported", "not_supported", "contradicted", "undetermined"]);
/** R13: the most checks one list of a project's advocacy checks names (`truncated` when there are more). @type {number} */
export const ADVOCACY_CHECKS_MAX = 200;
/** R14 (v0.2 rule 15): the scope of a project whose material is never evidence outside it (project-roster R21, R23). @type {string} */
export const COUNSEL_MATTER = "counsel_matter";
/** @param {unknown} v @returns {string} */
const str = (v) => String(v ?? "").trim();

/* R5 (D56; case-grammar R23): one cite `{kind, ref, ord}`, `kind` one of case-grammar's `ACCOUNT_CITE_KINDS` (a finding,
   a leg of one with its `ord`, a passage by its `content_id`, a material by its `materials:` ref); null when malformed. */
/** @param {unknown} c @returns {Cite | null} */
function citeOf(c) {
  if (!isRecord(c)) return null;
  const kind = str(c.kind), ref = str(c.ref);
  if (!ACCOUNT_CITE_KINDS.includes(kind) || !ref || ref.length > 200 || /["\\\r\n]/.test(ref)) return null;
  if (kind === "leg") return isWhole(c.ord) && c.ord >= 1 ? { kind, ref, ord: c.ord } : null;
  return c.ord == null ? { kind, ref, ord: null } : null;
}
/* R5: a list of cites, at most `ACCOUNT_CITES_MAX`, each `citeOf`'s; null when malformed. */
/** `Boolean`, as a check that a cite was read. @param {Cite | null} c @returns {c is Cite} */
const isCite = (c) => Boolean(c);
/* R6, R14: a row's cite as the judgment reads it, an object naming a kind and a ref (as R5 spells one; an outcome's
   cites, handed on as given, are read the same way, so a malformed one is no holding of its own). */
/** @param {unknown} c @returns {c is Cite} */
const isCiteRead = (c) => !!c && typeof c === "object" && "kind" in c && !!c.kind && "ref" in c && !!c.ref;
/** @param {unknown} v @returns {Cite[] | null} */
function citesOf(v) {
  if (v == null) return [];
  if (!isList(v) || v.length > ACCOUNT_CITES_MAX) return null;
  const out = v.map(citeOf);
  return out.every(isCite) ? out : null;
}
/** R5 (D56; K2533): `account` (`[{text, cites, bias_statement?}]`, absent read as none) and `statementCites` (`{statement,
 *  subject_justification, excluded: [per item], what_changed}`, each a list of cites, absent read as none) in their
 *  shapes, or `BAD_ACCOUNT` / `BAD_STATEMENT_CITES` naming the field. A sentence is words, at most `COMPLETENESS_MAX`
 *  code points, and carries no other field (a story has none to hide in, case-authoring R65); its `bias_statement`, when
 *  given, names the printed bias statement whose framing it follows (D58).
 *  @param {unknown} account
 *  @param {unknown} statementCites
 *  @param {number} [excludedCount] how many exclusions the case states (`excluded` names at most so many lists)
 *  @returns {ShapedAccount | FieldRefused} */
export function accountShaped(account, statementCites, excludedCount = 0) {
  /** @param {string} reason @param {string} field @param {string} detail @returns {FieldRefused} */
  const bad = (reason, field, detail) => ({ ok: false, reason, field, detail });
  /* R17: the statement a malformed list of cites belongs to, named as the refusal names it (the key, its words apart) */
  /** @param {string} k */
  const part = (k) => String(k).replace(/_/g, " ");
  /** @type {AccountSentence[]} */
  const sentences = [];
  if (account != null) {
    if (!isList(account)) return bad("BAD_ACCOUNT", "account", word("refusal.BAD_ACCOUNT.list"));
    if (account.length > ACCOUNT_SENTENCES_MAX)
      return bad("BAD_ACCOUNT", "account", word("refusal.BAD_ACCOUNT.toomany", { max: String(ACCOUNT_SENTENCES_MAX) }));
    for (let i = 0; i < account.length; i++) {
      const e = account[i], f = `account[${i}]`;
      if (!isRecord(e)) return bad("BAD_ACCOUNT", f, word("refusal.BAD_ACCOUNT.sentence", { n: String(i + 1) }));
      const extra = Object.keys(e).filter((k) => !["text", "cites", "bias_statement"].includes(k) && e[k] !== undefined);
      if (extra.length) return bad("BAD_ACCOUNT", `${f}.${extra[0]}`, word("refusal.BAD_ACCOUNT.extra", { n: String(i + 1) }));
      if (typeof e.text !== "string" || !e.text.trim() || [...e.text].length > COMPLETENESS_MAX || /[\r\n]/.test(e.text))
        return bad("BAD_ACCOUNT", `${f}.text`, word("refusal.BAD_ACCOUNT.text", { n: String(i + 1), max: String(COMPLETENESS_MAX) }));
      const cites = citesOf(e.cites);
      if (!cites) return bad("BAD_ACCOUNT", `${f}.cites`, word("refusal.BAD_ACCOUNT.cites", { n: String(i + 1), max: String(ACCOUNT_CITES_MAX) }));
      const framing = e.bias_statement == null ? null : str(e.bias_statement);
      if (e.bias_statement != null && (!framing || framing.length > 200 || /["\\\r\n]/.test(framing)))
        return bad("BAD_ACCOUNT", `${f}.bias_statement`, word("refusal.BAD_ACCOUNT.bias", { n: String(i + 1) }));
      sentences.push({ text: e.text.trim(), cites, bias_statement: framing });
    }
  }
  /** @type {StatementCites} */
  const sc = { statement: [], subject_justification: [], excluded: [], what_changed: [] };
  /* `k in sc`, read as it always was (an inherited name among them), as a check that `k` names a statement */
  /** @param {string} k @returns {k is StatementPart} */
  const isPart = (k) => k in sc;
  if (statementCites != null) {
    /* `typeof statementCites !== "object" || Array.isArray(statementCites)`, the value not being null */
    if (!isRecord(statementCites))
      return bad("BAD_STATEMENT_CITES", "statementCites", word("refusal.BAD_STATEMENT_CITES"));
    for (const k of Object.keys(statementCites)) {
      if (statementCites[k] === undefined) continue;
      if (!isPart(k)) return bad("BAD_STATEMENT_CITES", `statementCites.${k}`, word("refusal.BAD_STATEMENT_CITES.nostatement", { part: part(k) }));
      if (k === "excluded") {
        const v = statementCites[k];
        if (!isList(v) || v.length > excludedCount)
          return bad("BAD_STATEMENT_CITES", "statementCites.excluded", word("refusal.BAD_STATEMENT_CITES.excluded"));
        for (let i = 0; i < v.length; i++) {
          const c = citesOf(v[i]);
          if (!c) return bad("BAD_STATEMENT_CITES", `statementCites.excluded[${i}]`, word("refusal.BAD_STATEMENT_CITES.citelist", { part: part("excluded") }));
          sc.excluded.push(c);
        }
      } else {
        const c = citesOf(statementCites[k]);
        if (!c) return bad("BAD_STATEMENT_CITES", `statementCites.${k}`, word("refusal.BAD_STATEMENT_CITES.citelist", { part: part(k) }));
        sc[k] = c;
      }
    }
  }
  return { ok: true, sentences, statementCites: sc };
}
/* R6, R13 (K2965): a finding's legs in the one convention a leg cite is spelled by (R5: `ord` 1-based, the first leg 1),
   so the conclusions handed to the judgment name each leg as the cites and their holdings do (`#held` reads a cite's leg
   as `basis.legs[ord - 1]`): `inquiry.basisFor`'s own 0-based `ord` is replaced by the leg's place plus one. A basis
   that cannot be read has no legs. */
/** @param {{readonly ok?: boolean, readonly legs?: readonly unknown[]} | null} basis inquiry's `basisFor` answer */
const legsCited = (basis) => (basis && basis.ok !== false && isList(basis.legs)
  ? basis.legs.map((l, k) => ({ ...(l && typeof l === "object" ? l : {}), ord: k + 1 })) : []);
/* R6: the code a refusal of the judgment is named by, its `code`, else its `reason` (case-disclosures' BAD_COMPLETENESS
   carries no `code`). */
/** @param {object} r a refusal @returns {string} */
function codeOf(r) {
  /* a refusal is an object, so its members are read as they always were; each refusal names its reason in words */
  const c = isObject(r) ? r.code ?? r.reason : undefined;
  return typeof c === "string" ? c : String(c);
}
/* R6: a cite's holding address, `kind:ref`, a leg's `#ord` after it. */
/** @param {Cite} c @returns {string} */
const citeAddress = (c) => `${c.kind}:${c.ref}${c.kind === "leg" ? `#${c.ord}` : ""}`;
/* R6 (case-authoring R14's body): an exclusion row as the body prints it, the sentence R30 judges. */
/** @param {Exclusion} r @returns {string} */
const exclusionSentence = (r) => `${r.target ? r.target + " — " : ""}${r.description || "(named above)"}: ${r.reason}`;
/* R6: the `ord`s of the account's rows a refusal of case-disclosures R30 names: its `sentences` (each an ord or a row
   with one), else its `ord`. */
/** @param {object} r a refusal @returns {number[]} */
function namedOrds(r) {
  /* a refusal is an object, so its members are read as they always were */
  if (!isObject(r)) return [];
  const list = isList(r.sentences) ? r.sentences : r.ord != null ? [r.ord] : [];
  return list.map((x) => (isObject(x) ? x.ord : x)).filter(isWhole);
}

/* The one constructor of a refusal with a catalogue row (DEC-49): `reason` and `code` carry the same literal, and the
   row's `check` and `translation` join the site's own `detail` and keys. */
/** @template {RowFamily} F @param {F} family @param {string} key @param {RowExtra} [extra] @returns {RowRefused} */
function refusal(family, key, extra = {}) {
  const row = family[key];
  /* a code with no row fails as reading its row does */
  if (!row) throw new TypeError("Cannot read properties of undefined (reading 'check')");
  return { ok: false, reason: key, code: key, check: row.check, translation: row.translation, ...extra };
}

export class CaseAccount {
  /** @type {{host: CaseAccountHost | null, membership: Membership | null, inquiry: Inquiry | null, runs: RunsReader | null,
   *          disclosures: CaseDisclosures | null, roster: ProjectRoster | null, versions: BasisVersions | null,
   *          checker: AccountChecker | null}} */
  #deps;

  /* The parts are required: `storage` and `record` are read at once. `host` is absent only where every module reached
     on it is given (a test passes its own); a getter whose module was not given asks for the host (`#onHost`). */
  /** @param {CaseAccountParts} parts */
  constructor({ storage, record, membership = null, host = null, inquiry = null, runs = null, disclosures = null,
                roster = null, versions = null, checker = null, now = null }) {
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {CaseAccountStorage} */
    this.storage = storage;
    /** @type {RecordCore} */
    this.record = record;
    this.#deps = { host, membership, inquiry, runs, disclosures, roster, versions, checker };
    /** @type {Clock} */
    this.now = typeof now === "function" ? now : (precision) => stampInstant(precision);
  }

  /* The host a module not given is reached on. Made with no host, a module reached on it fails as its factory always
     did when handed none: a TypeError. */
  /** @returns {CaseAccountHost} @throws {TypeError} when the instance was made with no host and the module was not given */
  #onHost() {
    const host = this.#deps.host;
    if (!host) throw new TypeError("case-account: no host to reach a module on; pass the module in its deps");
    return host;
  }

  /* The modules reached lazily: each is created on the same host on first use, unless a test passed its own. */
  /** @returns {Membership} */
  get membership() { return this.#deps.membership ||= membershipOf(this.#onHost(), { record: this.record }); }
  /** @returns {Inquiry} */
  get inquiry() { return this.#deps.inquiry ||= inquiryOf(this.#onHost()); }
  /* R1: the runs a draft names (ai-runs' `runFor`, as the proposer may see them). */
  /** @returns {RunsReader} */
  get runs() { return this.#deps.runs ||= aiRunsOf(this.#onHost()); }
  /* R6: `case-disclosures`, the one instance on this host (its R30). */
  /** @returns {CaseDisclosures} */
  get disclosures() { return this.#deps.disclosures ||= caseDisclosuresOf(this.#onHost()); }
  /* R13, R14: `project-roster`, the one instance on this host (its R23's `projectScope`). */
  /** @returns {ProjectRoster} */
  get roster() { return this.#deps.roster ||= projectRosterOf(this.#onHost(), { record: this.record }); }
  /* R13: `basis-versions`, the one instance on this host (its R23's `noProjectConclusionOf`). */
  /** @returns {BasisVersions} */
  get versions() { return this.#deps.versions ||= basisVersionsOf(this.#onHost(), { record: this.record }); }
  /* R13: case-checker's `checkAccount` (its R24, pure), imported unless a test passes its own. */
  /** @returns {AccountChecker} */
  get checker() { return this.#deps.checker ||= { checkAccount }; }

  /** R12: creates the tables where absent. @returns {void} */
  migrate() { migrateCaseAccount(this.sql); }

  /* Every row a statement answers, and its first (null: none); each read is decoded where its statement is. */
  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  #one(q, ...a) { for (const r of this.sql.exec(q, ...a)) return r; return null; }
  /* The act's instant, from the clock it was given. */
  /** @param {string} precision @returns {string} */
  #when(precision) { const w = this.now(precision); return typeof w === "string" ? w : stampInstant(precision); }

  /* The live `bundle.md` text of a held bundle, or null (blob-backed or absent): record-core R13. */
  /** @param {string} id @returns {string | null} */
  #liveText(id) {
    const f = this.record.readFile(id, "bundle.md");
    return f && "text" in f && typeof f.text === "string" ? f.text : null;
  }

  /* The project an unsigned preparation of a case names, or null (publication R40: `case_documents`). */
  /** @param {string} caseId @returns {string | null} */
  #preparedProject(caseId) {
    const d = /** @type {{text: string} | null} */ (this.#one(`SELECT text FROM case_documents WHERE case_id=? AND sig_armored IS NULL
                         ORDER BY edition DESC LIMIT 1`, caseId));
    const named = d ? str((parseFrontmatter(d.text).data || {}).case_project) : "";
    return named || null;
  }

  /* R1, R6, R14: the project that owns a case: published (publication R40's `cases`), else its unsigned preparation's
     `case_project`; null when neither names one. A read that throws is the caller's to catch. */
  /** @param {string} caseId @returns {string | null} */
  #caseProject(caseId) {
    const c = /** @type {{project_id: string | null} | null} */ (this.#one(`SELECT project_id FROM cases WHERE case_id=?`, caseId));
    return c?.project_id ?? this.#preparedProject(caseId);
  }

  /** R5: `accountShaped` reached on the instance, as `case-authoring`'s `publishCase` and `publishPreflight` ask it
   *  (`this.account.accountShaped`); the module's export, never a copy.
   *  @param {unknown} account @param {unknown} statementCites @param {number} [excludedCount]
   *  @returns {ShapedAccount | FieldRefused} */
  accountShaped(account, statementCites, excludedCount = 0) { return accountShaped(account, statementCites, excludedCount); }

  /** R4 (D56; record-grammar R52): the draft the account began as, `accountDraft` naming one of this case's
   *  `case_account` drafts by id, or `{draft, form}`. Answers `{ok: true, draft, framing, form}` (all null when none is
   *  named) or the refusal: `BAD_ACCOUNT` (a malformed name or form, or a draft named for an act that writes no account),
   *  `NO_SUCH_ACCOUNT_DRAFT` (not a draft of this case), `ACCEPT_MUST_REAUTHOR` (record-grammar's shared row: taken up as
   *  proposed, the form given or the sentences the draft's words unchanged). The form, when not given, is `edited`.
   *  Writes nothing.
   *  @param {unknown} accountDraft
   *  @param {string} caseId
   *  @param {readonly AccountSentence[] | null | undefined} sentences the account's sentences, `accountShaped`'s
   *  @returns {Drafted | FieldRefused | Refused | RowRefused} */
  accountDraftJudged(accountDraft, caseId, sentences) {
    /** @type {Drafted} */
    const none = { ok: true, draft: null, framing: null, form: null };
    if (accountDraft == null || accountDraft === "") return none;
    const named = typeof accountDraft === "string" ? accountDraft
      : isRecord(accountDraft) ? accountDraft.draft : null;
    const given = isObject(accountDraft) ? accountDraft.form ?? null : null;
    /** @param {string} field @returns {FieldRefused} */
    const bad = (field) => ({ ok: false, reason: "BAD_ACCOUNT", field, detail: word("refusal.BAD_ACCOUNT") });
    if (typeof named !== "string" || !named.trim()) return bad("accountDraft");
    if (given !== null && !isAcceptanceForm(given)) return bad("accountDraft.form");
    if (!isList(sentences) || !sentences.length) return bad("accountDraft");
    const d = /** @type {{draft_id: string, text: string | null, framing: string | null} | null} */ (this.#one(
      `SELECT draft_id, text, framing FROM account_drafts WHERE draft_id=? AND case_id=? AND kind='case_account'`,
                        named.trim(), caseId));
    if (!d)
      return { ok: false, reason: "NO_SUCH_ACCOUNT_DRAFT", caseId, draft: named.trim(),
               detail: word("refusal.NO_SUCH_ACCOUNT_DRAFT") };
    /** @param {unknown} t */
    const words = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
    const unchanged = words(d.text) === words(sentences.map((x) => x.text).join(" "));
    const form = given === "own_instead" ? "own_instead" : unchanged ? "as_proposed" : given ?? "edited";
    /* DEC-49 REGION is-account-reauthored */
    if (form === "as_proposed")
      return refusal(SHARED_ACT_CHECKS, ACCEPT_MUST_REAUTHOR, { draft: d.draft_id, caseId,
        detail: word("refusal.ACCEPT_MUST_REAUTHOR.account") });
    /* END DEC-49 REGION is-account-reauthored */
    return { ok: true, draft: d.draft_id, framing: d.framing ?? null, form };
  }

  /** R4 (record-grammar R52), R9: the member's acceptance of the draft her account began as, `drafted` being what
   *  `accountDraftJudged` answered, written in record-grammar's one shape with the case, edition, draft and form,
   *  through `record-core.transact`, so it joins the caller's transaction and rolls back with it. With no draft named it
   *  writes nothing. Answers `{ok: true, acceptance}` (the record written, or null). Acceptances are append-only.
   *  (Its answer's kind is left unstated: the record is record-grammar's `Acceptance`, which no interface file of
   *  record-grammar names.)
   *  @param {AcceptanceArgs} [args] */
  acceptanceRecorded({ caseId, edition, drafted = null, by, at } = {}) {
    if (!drafted || !drafted.draft) return { ok: true, acceptance: null };
    return this.record.transact(() => {
      const accepted = acceptanceRecord({ proposal: drafted.draft, form: drafted.form, by, at, kind: ACCOUNT_ACCEPT_KIND });
      this.sql.exec(`INSERT INTO account_acceptances (case_id, edition, draft_id, form, record, at) VALUES (?,?,?,?,?,?)`,
                    caseId, edition, drafted.draft, drafted.form, JSON.stringify(accepted), at);
      return { ok: true, acceptance: accepted };
    });
  }

  /** R6 (D56–D58, D63; K2531, K2533): `case-grammar` R23's rows — each sentence of the account (`kind: account`, in its
   *  order), then the four statements (`statement`, `subject_justification`, one `excluded` row per exclusion as the body
   *  prints it, `what_changed` for an edition above 1), each with its cites — judged by `case-disclosures` R30
   *  (`accountJudged`) against what they cite as `viewer` reads it, the lens in force the caller passes, the members'
   *  conclusions (their legs numbered as leg cites are, K2965) and the system's `account_check` flags on this case.
   *  Answers `{rows, refusals, results, flags, refusal}`: `results` maps each row's `ord` to the codes naming it (empty:
   *  it passed); `refusal` the first, or null. A judgment that throws or answers no list is `ACCOUNT_CHECK_UNDETERMINED`
   *  (fail closed, K2531). Writes nothing.
   *  (T45; D6c, D63) `outcomes: [{outcome, text, cites}]`, the outcomes case-authoring R71 carries into this edition, are
   *  rows after the four statements, `kind: outcome`, judged as a statement is; a refusal naming one carries `outcomes`,
   *  the outcomes it names. (T45; R14) A cite of something held in a counsel matter other than the case's owning project
   *  has no holding, and its sentences are refused `ACCOUNT_CITES_COUNSEL_MATTER` (C-153.1), first among `refusals`.
   *  @param {JudgeArgs} args
   *  @returns {AccountJudgment} */
  accountJudged({ sentences, statementCites, drafted = null, statement, justification, excluded, changed = null,
                  outcomes = null, prepared, reached, lens, caseId, viewer }) {
    const began = drafted && drafted.draft && drafted.form === "edited"
      ? { began_as: "machine_draft", draft: drafted.draft } : { began_as: "member", draft: null };
    const sc = statementCites || { statement: [], subject_justification: [], excluded: [], what_changed: [] };
    /** @type {JudgedRow[]} */
    const rows = [];
    let ord = 0;
    for (const x of sentences || []) rows.push({ ord: ++ord, text: x.text, cites: x.cites, kind: "account",
                                                 bias_statement: x.bias_statement ?? null, ...began });
    /* a blank statement is no sentence to judge: case-authoring R3 refuses it first (the pre-flight's own read may still meet one) */
    /** @param {string} kind @param {unknown} text @param {Cite[] | null | undefined} cites @param {Origin} [origin] */
    const stated = (kind, text, cites, origin = { began_as: "member", draft: null }) => {
      if (typeof text === "string" && text.trim()) rows.push({ ord: ++ord, text, cites: cites || [], kind, bias_statement: null, ...origin });
    };
    stated("statement", statement, sc.statement);
    stated("subject_justification", justification, sc.subject_justification);
    (excluded || []).forEach((r, i) => stated("excluded", exclusionSentence(r), (sc.excluded || [])[i]));
    if (changed && changed.ok !== false)
      stated("what_changed", changed.text, sc.what_changed,
             changed.began_as === "machine_draft" ? { began_as: "machine_draft", draft: changed.draft } : undefined);
    /* (T45; D6c; D63) the outcomes case-authoring R71 carries into this edition, after the four statements, each judged
       as a statement is (`kind: outcome`, case-grammar R23 as amended), naming its outcome. Absent is none. An entry this
       module cannot read as one is not dropped: it is handed on as given, so case-disclosures R30 refuses it (its
       BAD_COMPLETENESS) and the account never passes over an outcome nobody judged. */
    for (const o of isOutcomeList(outcomes) ? outcomes : outcomes == null ? [] : [outcomes]) {
      const ok = o && typeof o === "object" && !Array.isArray(o);
      const cites = ok ? citesOf(o.cites) ?? o.cites : [];
      rows.push({ ord: ++ord, text: ok ? o.text : null, cites, kind: "outcome", bias_statement: null, began_as: "member",
                  draft: null, outcome: ok && o.outcome != null ? String(o.outcome) : null });
    }
    const members = isList(prepared) ? prepared : [];
    /** @type {string | null} */
    let forProject = null;
    try { forProject = caseId ? this.#caseProject(caseId) : null; } catch { forProject = null; }
    const held = this.#held(rows, reached, viewer, forProject);
    const cited = { holdings: held.filter((h) => h.quote && !h.counsel).map((h) => ({ address: h.address, quote: h.quote })),
                    rules: [], looks: [] };
    const conclusions = members.map((p) => {
      /* R12: a basis that cannot be read is answered as no legs, never thrown */
      /** @type {{readonly ok?: boolean, readonly legs?: readonly unknown[]} | null} inquiry's `basisFor` answer */
      let basis = null;
      try { basis = this.inquiry.basisFor(p.id); } catch { basis = null; }
      const claim = p.conclusion && p.conclusion.claim ? p.conclusion.claim : null;
      return { finding: p.id, claim: claim && claim.text != null ? claim.text : null, claim_state: claim ? claim.state ?? null : null,
               legs: legsCited(basis) };
    });
    const flags = caseId ? this.accountFlags(caseId, drafted && drafted.draft ? drafted.draft : null) : [];
    let judged = null;
    try {
      judged = this.disclosures.accountJudged({ account: rows.filter((r) => r.kind === "account"),
        statements: rows.filter((r) => r.kind !== "account"), cited, lens, conclusions, flags, viewer });
    } catch (e) { judged = { why: String(truthy(e) && e.message || e).slice(0, 160) }; }
    /** @type {JudgmentUndetermined} */
    const undetermined = { ok: false, reason: "ACCOUNT_CHECK_UNDETERMINED", code: "ACCOUNT_CHECK_UNDETERMINED",
                           detail: word("refusal.ACCOUNT_CHECK_UNDETERMINED") };
    /** @type {(AccountRefusal | JudgmentUndetermined)[]} */
    const judgedRefusals = judged && "refusals" in judged && Array.isArray(judged.refusals)
      ? judged.refusals.filter(isObject) : [undetermined];
    /* R14: a sentence citing a counsel matter's material, first, naming each sentence and the cites; then the judgment's */
    const counsel = this.#counselRefusal(rows, held);
    /* an outcome row's refusal names the outcome, as a statement's names its kind */
    const outcomeOf = new Map(rows.filter((r) => r.kind === "outcome").map((r) => [r.ord, r.outcome]));
    /** @type {JudgedRefusal[]} */
    const refusals = [...(counsel ? [counsel] : []), ...judgedRefusals].map((r) => {
      const named = namedOrds(r).filter((o) => outcomeOf.has(o));
      return named.length ? { ...r, outcomes: [...new Set(named.map((o) => outcomeOf.get(o)))] } : r;
    });
    /** @type {Map<number, string[]>} */
    const results = new Map(rows.map((r) => [r.ord, []]));
    /* `results.has(o)` holds, so the list is there */
    for (const r of refusals) for (const o of namedOrds(r)) if (results.has(o)) results.get(o)?.push(codeOf(r));
    return { rows, refusals, results, flags, refusal: refusals[0] ?? null };
  }

  /** R2 (K2531, K2536): the `account_check` flags the system raised on `caseId`'s account (R1's table), in proposal
   *  order: every one proposed after the `case_account` draft `afterDraft` names, or all of them with none named; each
   *  `{kind: "account_check", ord, text, cites}`. Writes nothing.
   *  @param {string} caseId @param {string | null} [afterDraft] @returns {AccountFlag[]} */
  accountFlags(caseId, afterDraft = null) {
    /** @type {AccountFlag[]} */
    const out = [];
    const after = afterDraft
      ? /** @type {{seq: number} | null} */ (this.#one(`SELECT seq FROM account_drafts WHERE draft_id=?`, afterDraft))?.seq ?? 0 : 0;
    /* an `account_check` draft's flags are the JSON `accountPropose` wrote: a list of `{ord, text, cites}` */
    for (const r of /** @type {{flags: string}[]} */ (this.#rows(`SELECT flags FROM account_drafts WHERE case_id=? AND kind='account_check' AND seq>?
                                ORDER BY seq`, caseId, after))) {
      /** @type {Flag[] | null} */
      let f = null;
      try { f = /** @type {Flag[] | null} */ (JSON.parse(r.flags)); } catch { f = null; }
      for (const x of Array.isArray(f) ? f : []) out.push({ kind: "account_check", ord: x.ord ?? null, text: x.text ?? null,
                                                             cites: Array.isArray(x.cites) ? x.cites : [] });
    }
    return out;
  }

  /** R6 (case-disclosures R30; answers its R33's `{holdings, rules, looks}`): what the rows cite, as `viewer` reads it,
   *  one holding per distinct cite, its `address` the cite spelled `kind:ref` (a leg's `#ord` after it) so a row's cites
   *  find their holdings, its `quote` the cited thing's own words: a finding's text (record-core R13), a leg as its basis
   *  states it (inquiry's `basisFor`), a passage's text (content R45's unit, extraction R58's indexed text), a material's
   *  indexed text (`case-disclosures` R6's materials, as the caller reached them). A cite the viewer cannot read, or that
   *  names nothing held, has no holding, so its sentence rests on nothing read. (T45; R14) Nor has a cite of something
   *  held in a counsel matter other than `forProject`, the project the act is for. Writes nothing.
   *  @param {readonly CitingRow[] | null} rows @param {unknown} prepared not read @param {Reached | null | undefined} reached
   *  @param {string | null} viewer @param {string | null} [forProject] @returns {Cited} */
  citedFor(rows, prepared, reached, viewer, forProject = null) {
    void prepared;
    const holdings = this.#held(rows, reached, viewer, forProject).filter((h) => h.quote && !h.counsel)
      .map((h) => ({ address: h.address, quote: h.quote }));
    return { holdings, rules: [], looks: [] };
  }

  /* R6, R13, R14: each distinct cite of `rows`, `{cite, address, quote, counsel, finding}`: `quote` as `citedFor` states
     it ("" when the viewer cannot read it or it names nothing held); `counsel` true when what it names is held in a
     project whose scope `project-roster` R23 answers `counsel_matter` and that is not `forProject` (R14: never read as
     evidence; its quote is not read); `finding` the finding a finding or leg cite names. A read that fails holds
     nothing (R12). Writes nothing. */
  /** @param {readonly CitingRow[] | null} rows @param {Reached | null | undefined} reached
   *  @param {string | null | undefined} viewer @param {string | null} forProject @returns {HeldCite[]} */
  #held(rows, reached, viewer, forProject) {
    const gate = viewerPredicate(viewer);
    /** @param {string | null | undefined} id */
    const seenBy = (id) => gate.scope !== "DENY"
      && !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`, id, ...gate.args);
    /** @param {SqlValue} sha @param {string | null} [extent] */
    const indexed = (sha, extent = null) => this.#rows(`SELECT text FROM capture_text WHERE capture_sha=?`
      + (extent ? ` AND extent=?` : ``) + ` ORDER BY seq`, ...(extent ? [sha, extent] : [sha]))
      .map((r) => r.text).filter((t) => typeof t === "string").join("\n");
    const materials = (reached && isList(reached.materials)) ? reached.materials : [];
    /* R14: the project a held bundle belongs to (record-core R34's `project`), and whether it is another counsel matter */
    /** @type {Map<string, string | null>} */
    const scopes = new Map();
    /** @param {string | null | undefined} bundleId */
    const counselHeld = (bundleId) => {
      const project = bundleId
        ? /** @type {{project: string | null} | null} */ (this.#one(`SELECT project FROM bundles WHERE bundle_id=?`, bundleId))?.project ?? null
        : null;
      /* a bundle the viewer cannot see is answered as one with no holding, never as a counsel matter's (it names none) */
      if (!project || project === forProject || !seenBy(bundleId)) return false;
      if (!scopes.has(project)) {
        /** @type {string | null} */
        let scope = null;
        try { scope = this.roster.projectScope(project)?.scope ?? null; } catch { scope = null; }
        scopes.set(project, scope);
      }
      return scopes.get(project) === COUNSEL_MATTER;
    };
    /** @type {HeldCite[]} */
    const out = [];
    /** @type {Set<string>} */
    const done = new Set();
    for (const c of (rows || []).flatMap((r) => (isList(r.cites) ? r.cites : []))) {
      if (!isCiteRead(c)) continue;
      const address = citeAddress(c);
      if (done.has(address)) continue;
      done.add(address);
      let quote = "", counsel = false;
      try {
        /* DEC-49 REGION is-cite-counsel-matter */
        if (c.kind === "finding" || c.kind === "leg") counsel = counselHeld(c.ref);
        else if (c.kind === "passage") counsel = counselHeld(/** @type {{bundle_id: string | null} | null} */ (
          this.#one(`SELECT bundle_id FROM content WHERE content_id=?`, c.ref))?.bundle_id);
        else if (c.kind === "material") counsel = counselHeld(c.ref);
        /* END DEC-49 REGION is-cite-counsel-matter */
        if (counsel) quote = "";
        else if (c.kind === "finding") quote = seenBy(c.ref) ? this.#liveText(c.ref) ?? "" : "";
        else if (c.kind === "leg") {
          const basis = seenBy(c.ref) ? this.inquiry.basisFor(c.ref) : null;
          /* a leg cite's `ord` is a whole number (`citeOf`); `Number` reads it as the subtraction always did */
          const leg = basis && basis.ok !== false && Array.isArray(basis.legs) ? basis.legs[Number(c.ord) - 1] : null;
          quote = leg ? JSON.stringify(leg) : "";
        } else if (c.kind === "passage") {
          const u = /** @type {{capture_sha: string, bundle_id: string | null, extent: string | null} | null} */ (
            this.#one(`SELECT capture_sha, bundle_id, extent FROM content WHERE content_id=?`, c.ref));
          quote = u && seenBy(u.bundle_id) ? indexed(u.capture_sha, u.extent) : "";
        } else if (c.kind === "material") {
          const m = materials.find((x) => x.ref === c.ref);
          quote = m && m.sha ? indexed(m.sha) : "";
        }
      } catch { quote = ""; }
      out.push({ cite: c, address, quote, counsel,
                 finding: c.kind === "finding" || c.kind === "leg" ? c.ref : null });
    }
    return out;
  }

  /* R14: the one refusal naming every row that cites a counsel matter's material, with the cites, in its row's words
     (C-153.1); null when none does. */
  /** @param {readonly JudgedRow[]} rows @param {readonly HeldCite[]} held @returns {RowRefused | null} */
  #counselRefusal(rows, held) {
    const counsel = new Set(held.filter((h) => h.counsel).map((h) => h.address));
    if (!counsel.size) return null;
    const named = rows.map((r) => ({ ord: r.ord, kind: r.kind, text: r.text,
      cites: [...new Set((isList(r.cites) ? r.cites : []).filter(isCiteRead)
        .map(citeAddress).filter((a) => counsel.has(a)))] })).filter((r) => r.cites.length);
    /* R17: one sentence of the member's words per row named; the refusal's own `detail` is the first row's */
    const told = named.map((r) => ({ ...r, detail: word("refusal.ACCOUNT_CITES_COUNSEL_MATTER.sentence", { n: String(r.ord), cites: r.cites.join(", ") }) }));
    const first = told[0];
    /* a refusal with no row named fails as reading its first row's sentence does */
    if (!first) throw new TypeError("Cannot read properties of undefined (reading 'detail')");
    return refusal(CASE_ACCOUNT_CHECKS, "ACCOUNT_CITES_COUNSEL_MATTER", { sentences: told, cites: [...counsel], detail: first.detail });
  }

  /** R7 (D61; review R33, K2483): the reviewers' comments the publisher chose (`reviewComments: {included: [ids]}`),
   *  read through the one reader `registerReviewComments` holds, asked `{case, edition, viewer, draft}`. Answers
   *  `{ok: true, carried, left_out, block, body}` — `left_out` a count, or null when undetermined (none registered, or a
   *  list cut at its bound or unread with nothing chosen) — or the refusal: `BAD_REVIEW_COMMENTS` (malformed),
   *  `REVIEW_COMMENTS_UNREAD` (comments chosen and the list could not be read), `REVIEW_COMMENT_NOT_FOUND` (an id not
   *  among the case's comments, named). With none registered no comment travels. Writes nothing.
   *  @param {unknown} reviewComments `{included: [ids]}`, or absent
   *  @param {string} caseId @param {number} edition @param {string | null} viewer @param {string | null} [draft]
   *  @returns {CommentsChosen | Refused} */
  reviewCommentsChosen(reviewComments, caseId, edition, viewer, draft) {
    /** @returns {Refused} */
    const bad = () => ({ ok: false, reason: "BAD_REVIEW_COMMENTS", field: "reviewComments",
                         detail: word("refusal.BAD_REVIEW_COMMENTS", { max: String(REVIEW_COMMENTS_INCLUDED_MAX) }) });
    /** @type {string[]} */
    let included = [];
    if (reviewComments != null) {
      /* `typeof reviewComments === "object" && !Array.isArray(reviewComments)`, the value not being null */
      const inc = isRecord(reviewComments) ? reviewComments.included : undefined;
      if (inc === undefined || !isList(inc) || inc.length > REVIEW_COMMENTS_INCLUDED_MAX
          || !inc.every(isFilled))
        return bad();
      included = [...new Set(inc.map((x) => x.trim()))];
    }
    /** @param {CarriedComment[]} carried @param {number | null} leftOut @returns {CommentsChosen} */
    const out = (carried, leftOut) => ({ ok: true, carried, left_out: leftOut,
      block: reviewCommentsLines({ comments: carried, left_out: leftOut }), body: { comments: carried, left_out: leftOut } });
    const reader = this.#reviewCommentsReader;
    if (!reader) return out([], null);
    /** @type {CommentsRead} */
    let read = null;
    try { read = reader({ case: caseId, edition, viewer, draft: draft ?? null }); } catch { read = null; }
    const list = isComments(read) ? read : read && isComments(read.comments) ? read.comments : null;
    if (!list) {
      if (included.length)
        return { ok: false, reason: "REVIEW_COMMENTS_UNREAD", caseId, edition,
                 detail: word("refusal.REVIEW_COMMENTS_UNREAD") };
      return out([], null);
    }
    const rows = list.filter((c) => c && typeof c === "object");
    const byId = new Map(rows.map((c) => [String(c.comment_id ?? c.id ?? ""), c]));
    const missing = included.filter((id) => !byId.has(id));
    if (missing.length)
      return { ok: false, reason: "REVIEW_COMMENT_NOT_FOUND", caseId, edition, comments: missing,
               detail: word("refusal.REVIEW_COMMENT_NOT_FOUND") };
    const chosen = new Set(included);
    const carried = rows.filter((c) => chosen.has(String(c.comment_id ?? c.id ?? "")))
      .map((c) => ({ reviewer: c.reviewer ?? null, text: c.text ?? null, at: c.at ?? null }));
    const cut = !isComments(read) && read && read.truncated === true;
    return out(carried, cut ? null : rows.length - carried.length);
  }

  /* R7 (K31's pattern): the one reader of the case's review comments, `review`'s R33, registered at its start. */
  /** @type {CommentsReader | null} */
  #reviewCommentsReader = null;
  /** R7 (D61; K2483): `review` registers `reviewCommentsFor` here once, at its start. A second registration is refused
   *  `REVIEW_COMMENTS_DECLARED`, and one that is not a function `MALFORMED`; each changes nothing.
   *  @param {CommentsReader} fn @returns {{ok: true} | Refused} */
  registerReviewComments(fn) {
    /* R17: MALFORMED and REVIEW_COMMENTS_DECLARED are start-up wiring errors no member reads, so they stay inline */
    if (typeof fn !== "function")
      return { ok: false, reason: "MALFORMED", field: "fn", detail: "the review comments' reader is a function of {case, edition, viewer, draft}" }; // R17: start-up wiring, no member reads it
    if (this.#reviewCommentsReader)
      return { ok: false, reason: "REVIEW_COMMENTS_DECLARED",
               detail: "a reader of the case's review comments is already registered, once, at start" };
    this.#reviewCommentsReader = fn;
    return { ok: true };
  }

  /* ==========================================================================================================
   * advocacyCheck, advocacyChecksOf: a member's own text, checked against the record (R13; R14; v0.2 rule 9; D11a)
   *
   * A member brings text they wrote. Each sentence is judged by case-checker's `checkAccount` (its R24), the case
   * account's one body of check code, against what it cites as the author reads the record, and answered supported, not
   * supported or contradicted. The text and its check are kept in the member's own hidden project (project-roster R23's
   * scope `own`) and nowhere else: no answer carries a signature, digest, stamp or label, and no service of this module
   * offers a check to another module, so nothing prepares, sends, records, certifies or publishes from it.
   * ========================================================================================================== */

  /** R13 (T45; N861; Actions D11a; v0.2 rule 9): check `sentences` (`[{text, cites}]`, R5's shape with no bias mark),
   *  the text `author` wrote, in `project`, their own hidden project. Refusals, in order, each writing nothing:
   *  `MACHINE_CANNOT_CHECK_ADVOCACY` (C-153.3: `author` absent or a machine identity); `NO_SUCH_PROJECT` (membership's
   *  one answer: no project, or one `viewer` does not see in full); `ADVOCACY_NOT_OWN_PROJECT` (C-153.2: its scope is not
   *  `own`, or `author` is not joined to it); `BAD_ACCOUNT` naming the field (R5's shape, a `bias_statement` included, or
   *  no sentence). Otherwise answers `{ok: true, project, at, sentences: [{ord, result, codes, findings}]}` and appends
   *  the text and that result to `advocacy_checks`, inside record-core's `transact` (R9). A check that cannot run answers
   *  every sentence `undetermined`, never `supported`.
   *  @param {AdvocacyArgs} [args]
   *  @returns {RowRefused | NoProject | FieldRefused | AdvocacyChecked} */
  advocacyCheck({ project = null, sentences = null, author = null, viewer = null } = {}) {
    const who = String(author ?? "").trim();
    /* DEC-49 REGION is-advocacy-member */
    if (!who || isMachineIdentity(who))
      return refusal(CASE_ACCOUNT_CHECKS, "MACHINE_CANNOT_CHECK_ADVOCACY", { detail: word("refusal.MACHINE_CANNOT_CHECK_ADVOCACY") });
    /* END DEC-49 REGION is-advocacy-member */
    const seen = this.#ownProjectSeen(project, viewer);
    if (!seen) return noSuchProject(project ?? null);
    const memberId = who.startsWith("member:") ? who.slice("member:".length) : who;
    let own = false;
    try {
      own = this.roster.projectScope(seen)?.scope === "own" && this.membership.isJoinedParticipant(seen, memberId) === true;
    } catch { own = false; }
    /* DEC-49 REGION is-advocacy-own-project */
    if (!own)
      return refusal(CASE_ACCOUNT_CHECKS, "ADVOCACY_NOT_OWN_PROJECT", { project: seen, detail: word("refusal.ADVOCACY_NOT_OWN_PROJECT") });
    /* END DEC-49 REGION is-advocacy-own-project */
    const shaped = accountShaped(sentences, null);
    if (shaped.ok === false) return { ...shaped, field: shaped.field.replace(/^account/, "sentences") };
    const marked = shaped.sentences.findIndex((x) => x.bias_statement != null);
    if (marked >= 0)
      return { ok: false, reason: "BAD_ACCOUNT", field: `sentences[${marked}].bias_statement`, detail: word("refusal.BAD_ACCOUNT") };
    if (!shaped.sentences.length)
      return { ok: false, reason: "BAD_ACCOUNT", field: "sentences", detail: word("refusal.BAD_ACCOUNT") };
    const rows = shaped.sentences.map((x, i) => ({ ord: i + 1, text: x.text, cites: x.cites, kind: "account", bias_statement: null }));
    const reader = who.startsWith("member:") || who === "admin" ? who : `member:${who}`;
    const judged = this.#advocacyJudged(rows, reader, seen);
    return this.record.transact(() => {
      const at = this.#when("millisecond");
      this.sql.exec(`INSERT INTO advocacy_checks (project_id, author, sentences, result, at) VALUES (?,?,?,?,?)`, seen, who,
                    JSON.stringify(rows.map((r) => ({ text: r.text, cites: r.cites }))), JSON.stringify(judged), at);
      return { ok: true, project: seen, at, sentences: judged };
    });
  }

  /** R13: the advocacy checks kept in `project`, newest first, each `{author, at, sentences: [{text, cites}], results}`,
   *  at most `ADVOCACY_CHECKS_MAX` (`truncated` when there are more), only to a viewer with full sight of the project
   *  (membership R44); every other viewer, and an absent project, receives `NO_SUCH_PROJECT`, byte-identical. Writes
   *  nothing.
   *  @param {{project?: string | null, viewer?: string | null}} [args]
   *  @returns {NoProject | AdvocacyChecks} */
  advocacyChecksOf({ project = null, viewer = null } = {}) {
    const seen = this.#ownProjectSeen(project, viewer);
    if (!seen) return noSuchProject(project ?? null);
    /* a check's row as `advocacyCheck` wrote it: its text and result as JSON */
    /** @type {{author: string, sentences: string, result: string, at: string}[]} */
    let rows = [];
    try {
      rows = /** @type {{author: string, sentences: string, result: string, at: string}[]} */ (this.#rows(
        `SELECT author, sentences, result, at FROM advocacy_checks WHERE project_id=? ORDER BY seq DESC LIMIT ?`,
                        seen, ADVOCACY_CHECKS_MAX + 1));
    } catch { rows = []; }
    /** @param {string} t @returns {unknown} */
    const parse = (t) => { try { return JSON.parse(t); } catch { return null; } };
    /* the JSON `advocacyCheck` wrote: the sentences `[{text, cites}]` and the result `[{ord, result, codes, findings}]` */
    return { ok: true, project: seen, truncated: rows.length > ADVOCACY_CHECKS_MAX,
             checks: rows.slice(0, ADVOCACY_CHECKS_MAX).map((r) => ({ author: r.author, at: r.at,
               sentences: /** @type {KeptSentence[] | null} */ (parse(r.sentences)),
               results: /** @type {AdvocacySentence[] | null} */ (parse(r.result)) })) };
  }

  /* R13: `project` when it is a project `viewer` sees in full (membership R44's `FULL`), else null; a read that fails
     answers null, as an absent project (R12). */
  /** @param {unknown} project @param {string | null} viewer @returns {string | null} */
  #ownProjectSeen(project, viewer) {
    const id = typeof project === "string" ? project.trim() : "";
    if (!id) return null;
    try {
      if (this.record.bundleInfo(id)?.type !== "project") return null;
      return this.membership.sight(id, viewer) === "full" ? id : null;
    } catch { return null; }
  }

  /* R13, R14: each sentence judged by case-checker R24 against what it cites as `reader` reads the record, `cited` built
     as R6 builds it (`#held`, a counsel matter other than `project` holding nothing) in `checkAccount`'s own list shape,
     `printed` empty, `conclusions` each cited finding's own conclusion (basis-versions R23) and its legs (inquiry's
     `basisFor`), read only where `reader` sees the finding. A check that throws or answers anything else answers every
     sentence `undetermined`. */
  /** @param {{ord: number, text: string, cites: Cite[], kind: string, bias_statement: null}[]} rows @param {string} reader
   *  @param {string} project @returns {AdvocacySentence[]} */
  #advocacyJudged(rows, reader, project) {
    const held = this.#held(rows, null, reader, project);
    const gate = viewerPredicate(reader);
    /** @param {string} id */
    const seenBy = (id) => gate.scope !== "DENY"
      && !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`, id, ...gate.args);
    const cited = held.filter((h) => h.quote && !h.counsel)
      .map((h) => ({ kind: h.cite.kind, ref: h.cite.ref, ...(h.cite.kind === "leg" ? { ord: h.cite.ord } : {}), text: h.quote }));
    /** @type {{finding: string, claim: string | null, claim_state: string | null, legs: {ord: number}[]}[]} */
    const conclusions = [];
    for (const f of [...new Set(held.filter(findsUncounselled).map((h) => h.finding))]) {
      try {
        if (!seenBy(f)) continue;
        const c = this.versions.noProjectConclusionOf(f);
        const basis = this.inquiry.basisFor(f);
        conclusions.push({ finding: f, claim: c && c.claim && c.claim.text != null ? c.claim.text : null,
                           claim_state: c && c.claim ? c.claim.state ?? null : null,
                           legs: legsCited(basis) });
      } catch { /* R12: a finding whose conclusion or legs cannot be read states none */ }
    }
    const counsel = new Set(held.filter((h) => h.counsel).map((h) => h.address));
    let answer = null;
    try { answer = this.checker.checkAccount({ account: rows, cited, printed: [], conclusions }); } catch { answer = null; }
    const departures = answer && answer.ok === true && "departures" in answer && Array.isArray(answer.departures) ? answer.departures : null;
    return rows.map((r) => {
      const findings = [...new Set(r.cites.filter((c) => (c.kind === "finding" || c.kind === "leg")).map((c) => c.ref))];
      if (!departures) return { ord: r.ord, result: "undetermined", codes: [], findings };
      const counselCites = r.cites.map(citeAddress).filter((a) => counsel.has(a));
      const codes = [...new Set([...(counselCites.length ? ["ACCOUNT_CITES_COUNSEL_MATTER"] : []),
        ...departures.filter((d) => d && d.ord === r.ord).map((d) => d.code)])];
      const result = codes.includes("ACCOUNT_CONTRADICTED_BY_RECORD") ? "contradicted" : codes.length ? "not_supported" : "supported";
      return { ord: r.ord, result, codes, findings, ...(counselCites.length ? { counsel: counselCites } : {}) };
    });
  }

  /* ==========================================================================================================
   * accountPropose, accountDrafts: the system's drafts of a case's account (R1–R3; D56)
   *
   * A DRAFT IS NEVER THE ACCOUNT. An AI run drafts the account from the case's cited evidence, in a framing (time order,
   * by question, by rule), or flags the sentences of a member's account the evidence does not support (`account_check`,
   * run-rules R25); each is labelled through record-grammar's `proposalLabel` (its R54), machine work when a machine
   * proposed it. The member writes the account at op=publish from a draft, recording the draft and the form she took it
   * up in (R4), or from nothing; the published account is hers. Drafts are append-only.
   * ========================================================================================================== */

  /* R1, R3, R10: the case a draft may be proposed for, `viewer` seeing its project: published (publication R40's
     `cases`) or prepared and unsigned (its `case_documents`, the preparation's `case_project`), so a first edition's
     account is drafted before anything is published. Every other case, and one the viewer cannot see, answers alike,
     byte for byte; a read that fails answers the same (R12). */
  /** @param {unknown} caseId @param {string | null} viewer @returns {{ok: true, caseId: string} | Refused} */
  #caseForDrafts(caseId, viewer) {
    const id = str(caseId);
    let seen = false;
    try {
      const owner = id ? this.#caseProject(id) : null;
      const gate = viewerPredicate(viewer);
      seen = !!(owner && gate.scope !== "DENY"
        && this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`, owner, ...gate.args));
    } catch { seen = false; }
    if (seen) return { ok: true, caseId: id };
    return { ok: false, reason: "NO_SUCH_CASE",
             detail: word("refusal.NO_SUCH_CASE") };
  }

  /** R1, R2 (D56; K2536): store a draft of `case`'s account from `run`: `kind` `case_account` (default; `text` in one of
   *  `ACCOUNT_FRAMINGS`) or `account_check` (`flags: [{ord, text, cites}]` in place of `text`). Refusals, in order, each
   *  writing nothing: `NO_SUCH_CASE`; `BAD_ACCOUNT_DRAFT` (an unknown kind, a text blank or over `ACCOUNT_DRAFT_MAX`, or
   *  flags malformed); `BAD_ACCOUNT_FRAMING`; `NO_SUCH_RUN` (a run `ai-runs.runFor` does not answer for `viewer`);
   *  `MINT_EXHAUSTED` (record-core R62) when no id is free. Answers `{ok: true, draft: {id, case, kind, framing, text,
   *  flags, run, label, at}, next}`.
   *  @param {ProposeArgs} [args]
   *  @returns {Refused | MintExhausted | Proposed} */
  accountPropose({ case: caseId = null, kind = "case_account", framing = null, text = undefined, flags = undefined,
                   run = null, proposedBy = null, viewer = null } = {}) {
    const seen = this.#caseForDrafts(caseId, viewer);
    if (seen.ok === false) return seen;
    /** @param {string} field @returns {Refused} */
    const bad = (field) => ({ ok: false, reason: "BAD_ACCOUNT_DRAFT", case: seen.caseId, field,
                              detail: word("refusal.BAD_ACCOUNT_DRAFT") });
    if (kind !== "case_account" && kind !== "account_check") return bad("kind");
    /** @type {string | null} */
    let words = null;
    /** @type {Flag[] | null} */
    let flagged = null;
    if (kind === "case_account") {
      /* R1's order: the draft's words (BAD_ACCOUNT_DRAFT) before its framing (BAD_ACCOUNT_FRAMING) */
      const length = typeof text === "string" ? [...text].length : null;
      /* (`length` is a number only for a text, which `typeof text !== "string"` says again for the checker) */
      if (length === null || typeof text !== "string" || !text.trim() || length > ACCOUNT_DRAFT_MAX) return bad("text");
      if (!isFraming(framing))
        return { ok: false, reason: "BAD_ACCOUNT_FRAMING", case: seen.caseId, allowed: ACCOUNT_FRAMINGS,
                 detail: word("refusal.BAD_ACCOUNT_FRAMING") };
      words = text;
    } else {
      if (!isList(flags) || !flags.length || flags.length > ACCOUNT_SENTENCES_MAX) return bad("flags");
      flagged = [];
      for (let i = 0; i < flags.length; i++) {
        const f = flags[i];
        const cites = isObject(f) ? citesOf(f.cites) : null;
        if (!isObject(f) || !isWhole(f.ord) || f.ord < 1 || typeof f.text !== "string" || !f.text.trim()
            || [...f.text].length > COMPLETENESS_MAX || /[\r\n]/.test(f.text) || !cites)
          return bad(`flags[${i}]`);
        flagged.push({ ord: f.ord, text: f.text, cites });
      }
    }
    const r = str(run);
    /** @type {object | null} */
    let found = null;
    try { found = r ? this.runs.runFor(r, viewer) : null; } catch { found = null; }
    if (!found)
      return { ok: false, reason: "NO_SUCH_RUN", case: seen.caseId, run: r || null,
               detail: word("refusal.NO_SUCH_RUN") };
    const by = proposedBy == null || !String(proposedBy).trim() ? null : String(proposedBy).trim();
    const label = proposalLabel(by, kind);
    return this.record.transact(() => {
      const at = this.#when("millisecond");
      /* record-grammar R55: `ACD` is opaque in `ID_TABLE`, so `allocId` draws its 16-character tail through the ledger,
         in this transaction, and answers record-core R62's one refusal itself when none is free */
      const minted = this.record.allocId(ACCOUNT_DRAFT_PREFIX, at.slice(0, 4));
      /* `minted.ok === false`, asked of the answer that carries an `ok` (record-core's `MintExhausted`) */
      if (!minted || ("ok" in minted && minted.ok === false) || !("id" in minted) || typeof minted.id !== "string")
        return /** @type {MintExhausted} allocId's refusal: an id it answers is text */ (minted);
      const id = minted.id;
      this.sql.exec(`INSERT INTO account_drafts (draft_id, case_id, kind, framing, text, flags, run, proposed_by, label, at)
                     VALUES (?,?,?,?,?,?,?,?,?,?)`, id, seen.caseId, kind, kind === "case_account" ? framing : null, words,
                    flagged ? JSON.stringify(flagged) : null, r, by, JSON.stringify(label), at);
      return { ok: true, draft: { id, case: seen.caseId, kind, framing: kind === "case_account" ? framing : null, text: words,
                                  flags: flagged, run: r, label, at },
               next: kind === "case_account"
                 ? localize("case-account.index.next_member_writes_account", "A member writes the account when publishing, from this draft (accountDraft: \"{id}\") in their own words, or from nothing; until then it is a draft and never the case's account.", { id })
                 : localize("case-account.index.next_member_answers_flags", "The member answers each flag when publishing, by tying the sentence to evidence or removing it.") };
    });
  }

  /** R3: `case`'s drafts of both kinds, oldest first, each `{id, kind, framing, text, flags, run, label, at}`, at most
   *  `ACCOUNT_DRAFTS_MAX` (`truncated` when there are more). `NO_SUCH_CASE` as `accountPropose` answers it. Writes nothing.
   *  @param {{case?: string | null, viewer?: string | null}} [args]
   *  @returns {Refused | DraftList} */
  accountDrafts({ case: caseId = null, viewer = null } = {}) {
    const seen = this.#caseForDrafts(caseId, viewer);
    if (seen.ok === false) return seen;
    /* a draft's row as `accountPropose` wrote it: its flags and label as JSON */
    const rows = /** @type {{draft_id: string, kind: string, framing: string | null, text: string | null, flags: string | null,
                             run: string, label: string, at: string}[]} */ (this.#rows(
      `SELECT draft_id, kind, framing, text, flags, run, label, at FROM account_drafts WHERE case_id=?
                             ORDER BY seq LIMIT ?`, seen.caseId, ACCOUNT_DRAFTS_MAX + 1));
    return { ok: true, case: seen.caseId, truncated: rows.length > ACCOUNT_DRAFTS_MAX,
             drafts: rows.slice(0, ACCOUNT_DRAFTS_MAX).map((x) => ({ id: x.draft_id, kind: x.kind, framing: x.framing ?? null,
               text: x.text ?? null, flags: x.flags ? /** @type {Flag[]} */ (JSON.parse(x.flags)) : null, run: x.run,
               label: /** @type {ProposalLabel<string | null>} */ (JSON.parse(x.label)), at: x.at })) };
  }
}

/** R15 (T46; N935; plane R39): the ops whose handlers are this module's (K3), one arm per act and read, each answering
 *  exactly what R13 answers. The control plane routes, authenticates and stamps them: `author` is the door's `by` stamp
 *  and `viewer` the URL's, both read from the query, so a caller's own copy in the body never wins; `project` is the
 *  query's, else the body's. `plane` spreads the map and names no entry of it.
 *  @param {CaseAccount} c @param {URL} url the request's URL @param {unknown} body the request's body, as the door read it
 *  @returns {CaseAccountHandlers} */
export function caseAccountOps(c, url, body) {
  /** @param {string} k */
  const qp = (k) => url.searchParams.get(k);
  /* the op's own request (its body), read as the two members it names (R2: this module's own door) */
  const b = /** @type {AdvocacyBody} */ (isRecord(body) ? body : {});
  const project = () => qp("project") ?? b.project ?? null;
  return {
    advocacycheck: () => c.advocacyCheck({ project: project(), sentences: b.sentences ?? null, author: qp("by"), viewer: qp("viewer") }),
    advocacychecks: () => c.advocacyChecksOf({ project: project(), viewer: qp("viewer") }),
  };
}

/** @type {WeakMap<CaseAccountHost, CaseAccount>} */
const instances = new WeakMap();

/** R12 (K61): the one instance per host, created on the first call with `deps`. It creates its two tables (the same
 *  DDL case-authoring created them by, so a running store's rows are kept) and declares them to record-core's purge
 *  (R8, K23).
 *  @param {CaseAccountHost} host @param {CaseAccountDeps | null} [deps] read on the first call only
 *  @returns {CaseAccount} */
export function caseAccountOf(host, deps) {
  let c = instances.get(host);
  if (!c) {
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    c = new CaseAccount({ ...d, host, storage, record });
    instances.set(host, c);
    c.migrate();
    record.declarePurge("case-account", [...CASE_ACCOUNT_TABLES]);
  }
  return c;
}

/** Which purge declaration names this module's tables (record-core R21: each owner declares its own).
 *  @param {unknown} t a table's name, or its declaration `{name}` @returns {boolean} */
export function caseAccountOwns(t) {
  const name = typeof t === "string" ? t : truthy(t) && t.name;
  return CASE_ACCOUNT_TABLES.some((x) => x.name === name);
}
