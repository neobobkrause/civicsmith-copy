/* action-grammar's test helpers: `suite(api)`, which runs every function and reads every value the module provides over
   the corpus (`corpus.mjs`) and answers it as plain JSON, and `GOLDEN`, the same suite's answer over the code before the
   move (`golden.json`; how it was recorded is in `corpus.mjs`' header). No network, no record; the time is `NOW`. */
import { readFileSync } from "node:fs";
import { DOCS, KIND_SETS, SCALARS, NOW, TODAY } from "./corpus.mjs";
import { leadLegFindings } from "../../../src/inquiry-grammar/grammar.mjs";
import { themeLegFindings } from "../../../src/connections/checks.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { Finding } from '../../../src/record-grammar/frontmatter.mjs' */
/** @import { CheckRow } from '../../../src/action-grammar/checks.mjs' */
/** @import * as AG from '../../../src/action-grammar/index.mjs' */

/** A JSON object's members, any value each. @typedef {{[name: string]: unknown}} Members */
/** A JSON list, any value each. @typedef {unknown[]} List */
/** What `pushed` answers: the findings pushed, as JSON holds them, and whether the call answered anything.
 *  @typedef {{findings: Finding[], answered: boolean}} Pushed */
/** The audit's findings over one document, by the instance kinds it was handed (`KIND_SETS`).
 *  @typedef {{none: Finding[], product: Finding[], "test-profile": Finding[]}} AuditAnswer */
/** What `overDoc` answers over one document: each reader's and arm's answer, as JSON holds it.
 *  @typedef {{audit: AuditAnswer, actionBasis: Finding[], correspondence: Finding[], quotes: unknown[], lifecycle: unknown[],
 *    recordsLawRefusal: unknown, recordsLawFindings: Finding[], recordsLawOf: unknown[], riskTierHistoryOf: unknown,
 *    governingLawsOf: unknown, requestLifecycleOf: unknown, consequenceState: unknown, counterpartyFindings: Finding[],
 *    respondsTo: Finding[]}} DocAnswer */
/** A counterparty's three readings. @typedef {{office: unknown, name: unknown, isOffice: boolean}} CounterpartyAnswer */
/** The scalar readers' answers, by reader.
 *  @typedef {{riskTierState: unknown[], quoteValue: unknown[], isQuoteEntry: boolean[], lawProposalLabel: unknown[],
 *    kindReadsAsWritten: boolean[], actionKinds: unknown[], counterparty: CounterpartyAnswer[], clockMoves: unknown[]}} ScalarAnswers */
/** What `suite` answers: the values and rows by name, each document's answers by id, the scalar readers' answers.
 *  @typedef {{values: Members, rows: Members, docs: {[id: string]: DocAnswer}, scalars: ScalarAnswers}} SuiteAnswer */
/** A row as `golden.json` recorded it. @typedef {{[code: string]: CheckRow}} RecordedTable */
/** One document's answers as `golden.json` recorded them: the audit's by instance kinds, every other by name.
 *  @typedef {{audit: Members, [part: string]: unknown}} RecordedDoc */
/** `golden.json`: the suite's answer over the code before the move, read back.
 *  @typedef {{values: Members, rows: {[table: string]: RecordedTable}, docs: {[id: string]: RecordedDoc}, scalars: Members}} Golden */
/** The values the module provides by name.
 *  @typedef {"ACTION_KINDS" | "PRODUCT_KINDS" | "ACTION_BASIS_KINDS" | "CORRESPONDENCE_DIRECTIONS" | "RESOLUTIONS"
 *    | "CORRESPONDENCE_STAGES" | "CORRESPONDENCE_OUTCOMES" | "DECISION_STAGES" | "LIFECYCLE_KEYS" | "QUOTE_KEYS" | "RISK_TIERS"
 *    | "RFC_RESPONSE_WINDOW_PRECEDENT" | "LAW_LEVELS" | "RECORDS_LAW_MAX" | "ADDRESSEE_KINDS" | "AUDIENCE_DESCRIPTION_MAX"
 *    | "RISK_TIER_REASON_MAX" | "RISK_TIER_HISTORY_MAX" | "GOVERNING_LAWS_MAX" | "CITATION_MAX" | "LAW_PROPOSAL_WHY_MAX"
 *    | "DUE_UNDETERMINED_SAYS"} ValueName */
/** The module's tables of rows, by name.
 *  @typedef {"ACTION_FENCE_CHECKS" | "ACTION_ACT_CHECKS" | "GOVERNING_LAW_CHECKS" | "QUOTE_CHECKS" | "LIFECYCLE_CHECKS"
 *    | "RISK_TIER_REVISION_CHECKS" | "RECORDS_LAW_FENCE_CHECKS" | "ACTION_CATALOGUE_CHECKS"} RowName */

/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/** @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is CheckRow} */
const isRow = (v) => isMembers(v) && typeof v.check === "string" && typeof v.where === "string" && typeof v.translation === "string";
/** @param {unknown} v @returns {v is RecordedTable} */
const isTable = (v) => isMembers(v) && Object.values(v).every(isRow);
/** @param {unknown} v @returns {v is RecordedDoc} */
const isRecordedDoc = (v) => isMembers(v) && isMembers(v.audit);
/** `golden.json`, decoded: this file's own record (R2).
 *  @param {unknown} v @returns {v is Golden} */
const isGolden = (v) => isMembers(v) && isMembers(v.values) && isMembers(v.scalars)
  && isMembers(v.rows) && Object.values(v.rows).every(isTable)
  && isMembers(v.docs) && Object.values(v.docs).every(isRecordedDoc);

/* R7 (K1444 (iii); T33-72): the audit reads a clock entry's past date on the office's local day, `ctx.zone`. The golden
   file was recorded when it read the UTC day, so the suite hands it `UTC` (a zone, not a place), on which the local day is
   the UTC day and every finding is the recorded one; the local day in other zones is R7's own tests'. */
/** @type {string} */
export const ZONE = "UTC";

/* K899 (1) (T20 layer 9): text a member reads says "record" where the code before the move said "bundle"; T34-87
   (DEC-149) re-words three more. T51 (K3949, the words pass) wrote those re-wordings into golden.json once, so the golden
   holds the words the product holds; each old phrase is kept here only to assert that none of them remains. */
/** @type {string[]} */
export const REWORDED = [
  "' is not a canonical bundle id",
  "point the edge at the ACTN- bundle whose correspondence this answers",
  "The plane derives only the days",
  "' is not a kind this instance offers",
  "An action is one of the kinds this instance offers:",
  /* T51 fix round 10 (N7): the zero-question refusal named plane terms; its words are now plain (golden.json holds them). */
  "a request_for_comment names ZERO inquiries",
  "add an action_basis leg with kind: advances",
  /* T51 fix round 10 (B5): the leg repairs named fields; the point-the-leg repair is now plain (golden.json holds it). */
  "point the leg at the finding this rests on (kind: rests_on)",
  /* T51 fix round 10 (B6): the finding messages named fields and codes; each is now plain (golden.json holds it). */
  "correspondence[", "clock[]", "is an ACTION:", "is not one of: rests_on, advances",
  "carries NEITHER", "carries BOTH", "carries an account with no author", "(D-148)", "(DEC-13)", "(YYYY-MM-DD)", 
  "record a non-response as direction", "is not a leg block", "not a stage of a",
  /* T51 fix round 10 (R30): the leg label named the list index; the outcome and decision translations named their codes. */
  "action_basis[", ];
/** `golden.json`'s text, as recorded. @type {string} */
export const RECORDED = readFileSync(new URL("./golden.json", import.meta.url), "utf8");
/** `t45-rows.mjs`' text, as written: the recorded rows whose `where`s R28 and R29 move (read by `actions`' t47 and t48
 *  tests through this accessor, never by a path into this folder). @type {string} */
export const T45_ROWS_TEXT = readFileSync(new URL("./t45-rows.mjs", import.meta.url), "utf8");
/** `golden.json`, read back; it is refused here when it is not of its recorded form.
 *  @returns {Golden} */
const readGolden = () => {
  const read = JSON.parse(RECORDED);
  if (!isGolden(read)) throw new Error("golden.json is not the suite's recorded answer");
  return read;
};
/** @type {Golden} */
export const GOLDEN = readGolden();

/** JSON's view of a value, so a comparison with the golden file sees exactly what it holds.
 *  @param {unknown} v @returns {unknown} */
export const plain = (v) => (v === undefined ? { undefined: true } : JSON.parse(JSON.stringify(v)));
/** @param {unknown} v @returns {unknown} */
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
/** A finding as JSON holds it: each member that is not undefined, copied.
 *  @param {Finding} f @returns {Finding} */
const plainFinding = (f) => {
  /** @type {Finding} */
  const copy = { check: f.check, severity: f.severity, message: f.message };
  if (f.repairable !== undefined) copy.repairable = f.repairable;
  if (f.repairs !== undefined) copy.repairs = [...f.repairs];
  if (f.code !== undefined) copy.code = f.code;
  return copy;
};
/** The findings `fn(findings)` pushes; it must answer nothing.
 *  @param {(findings: Finding[]) => unknown} fn
 *  @returns {Pushed} */
export function pushed(fn) {
  /** @type {Finding[]} */
  const findings = [];
  const answer = fn(findings);
  return { findings: findings.map(plainFinding), answered: answer !== undefined };
}

/** The values the module provides by name (R2, R8's bounds), and its rows (R9).
 *  @type {ValueName[]} */
export const VALUE_NAMES = ["ACTION_KINDS", "PRODUCT_KINDS", "ACTION_BASIS_KINDS", "CORRESPONDENCE_DIRECTIONS", "RESOLUTIONS",
  "CORRESPONDENCE_STAGES", "CORRESPONDENCE_OUTCOMES", "DECISION_STAGES", "LIFECYCLE_KEYS", "QUOTE_KEYS", "RISK_TIERS",
  "RFC_RESPONSE_WINDOW_PRECEDENT", "LAW_LEVELS", "RECORDS_LAW_MAX", "ADDRESSEE_KINDS", "AUDIENCE_DESCRIPTION_MAX",
  "RISK_TIER_REASON_MAX", "RISK_TIER_HISTORY_MAX", "GOVERNING_LAWS_MAX", "CITATION_MAX", "LAW_PROPOSAL_WHY_MAX",
  "DUE_UNDETERMINED_SAYS"];
/** @type {RowName[]} */
export const ROW_NAMES = ["ACTION_FENCE_CHECKS", "ACTION_ACT_CHECKS", "GOVERNING_LAW_CHECKS", "QUOTE_CHECKS", "LIFECYCLE_CHECKS",
  "RISK_TIER_REVISION_CHECKS", "RECORDS_LAW_FENCE_CHECKS", "ACTION_CATALOGUE_CHECKS"];

/** Every reader and arm over one document, as `actions` calls them.
 *  @param {typeof AG} api the module's face
 *  @param {unknown} fm the document, any value
 *  @returns {DocAnswer} */
export function overDoc(api, fm) {
  const d = () => clone(fm);
  const entries = isMembers(fm) && isList(fm.correspondence) ? fm.correspondence : [];
  /** @param {string[] | undefined} kinds */
  const auditOver = (kinds) =>
    pushed((f) => api.checkActionExtension({ fm: d(), nowMs: NOW, zone: ZONE, ...(kinds ? { actionKinds: kinds } : {}) }, f)).findings;
  return {
    audit: { none: auditOver(KIND_SETS.none), product: auditOver(KIND_SETS.product), "test-profile": auditOver(KIND_SETS["test-profile"]) },
    actionBasis: pushed((f) => api.actionBasisFindings(d(), f)).findings,
    correspondence: pushed((f) => api.correspondenceFindings(d(), f)).findings,
    quotes: entries.map((_, i) => plain(api.quoteFindings(clone(entries), i))),
    lifecycle: entries.map((_, i) => plain(api.lifecycleFindings(clone(entries), i))),
    recordsLawRefusal: plain(api.recordsLawRefusal(d())),
    recordsLawFindings: pushed((f) => api.recordsLawFindings(d(), f)).findings,
    recordsLawOf: [null, "member:a", "token:agent"].map((a) => plain(api.recordsLawOf(d(), a))),
    riskTierHistoryOf: plain(api.riskTierHistoryOf(d())),
    governingLawsOf: plain(api.governingLawsOf(d())),
    requestLifecycleOf: plain(api.requestLifecycleOf(d(), TODAY)),
    consequenceState: plain(api.consequenceState(d())),
    counterpartyFindings: pushed((f) => api.counterpartyFindings(d(), f)).findings,
    respondsTo: pushed((f) => api.respondsToEdgeFindings(d(), f)).findings,
  };
}

/** The whole suite: values, rows, every document, every scalar reader.
 *  @param {typeof AG} api the module's face
 *  @returns {SuiteAnswer} */
export function suite(api) {
  /** @type {{[id: string]: DocAnswer}} */
  const docs = {};
  for (const [id, fm] of Object.entries(DOCS)) docs[id] = overDoc(api, fm);
  /** @type {Members} */
  const values = {};
  for (const n of VALUE_NAMES) values[n] = plain(api[n]);
  /** @type {Members} */
  const rows = {};
  for (const n of ROW_NAMES) rows[n] = plain(api[n]);
  const S = SCALARS;
  return {
    values,
    rows,
    docs,
    scalars: {
      riskTierState: S.riskTierState.map((v) => plain(api.riskTierState(clone(v)))),
      quoteValue: S.quoteValue.map((v) => plain(api.quoteValue(v))),
      isQuoteEntry: S.isQuoteEntry.map((v) => api.isQuoteEntry(clone(v))),
      lawProposalLabel: S.lawProposalLabel.map((v) => plain(api.lawProposalLabel(v))),
      kindReadsAsWritten: S.kindReadsAsWritten.map((v) => api.kindReadsAsWritten(v)),
      actionKinds: S.actionKinds.map((v) => plain(api.actionKinds(clone(v)))),
      counterparty: S.counterparty.map((cp) => ({ office: plain(api.counterpartyOffice(clone(cp))),
        name: plain(api.counterpartyName(clone(cp))), isOffice: api.addresseeIsOffice(clone(cp)) })),
      clockMoves: S.clockMoves.map(([a, b, t]) => plain(api.clockMovesNotMechanical(clone(a), clone(b), t))),
    },
  };
}

/** R6, R7, R30 (T51 fix round 10): the lead and theme legs are judged by inquiry-grammar and connections, so what a document
 *  whose leg is one of them answers is read from those providers for the same input and the label this module hands them,
 *  never copied (K3810): the recorded golden holds their wording from before they took the caller's label.
 *  @type {string[]} */
export const PROVIDER_LEG_DOCS = Object.keys(DOCS).filter((id) => /^leg-(lead|theme)$/.test(id));
/* inquiry-grammar's `leadLegFindings` takes a leg as `FrontValue | undefined`, which a corpus document's leg (any value) is not
   stated as, so the leg it is handed is left unstated until it takes any value (ARCH, "A conversion leaves unstated what a
   provider cannot yet take"). */
/** @param {string} label @param {Finding[]} findings @returns {boolean} */
const leadLeg = (label, leg, findings) => leadLegFindings(label, leg, findings);
/** @param {string} id one of `PROVIDER_LEG_DOCS` @returns {Finding[]} */
export function providerLegFindings(id) {
  /** @type {Finding[]} */
  const findings = [];
  const doc = DOCS[id];
  const legs = isMembers(doc) && isList(doc.action_basis) ? doc.action_basis : [];
  legs.forEach((leg, i) => {
    const label = localize("action-grammar.grammar.basis_leg_label", "basis leg {i}", { i: String(i) });
    leadLeg(label, leg, findings) || themeLegFindings(label, leg, findings);
  });
  return findings.map(plainFinding);
}
