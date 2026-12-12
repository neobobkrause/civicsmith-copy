/* case-inputs' published fixtures (K4990, K4993, K5044): the answers this module gives to a caller of `carryOutcome` (R9)
   and of `op=statementack` (R1, R12), the standard details' answers of `casedetailsset`, `casedetails` and `casedetailspublic`
   (R20–R24, T51), made by this module's real code when the function is called, over the test world
   of fixture.mjs, and never stored. A user's test takes the answer from here and does not write it by hand. Each is
   checked by fixtures.test.mjs, which calls it and checks the real answer. */
import { world, V, MACHINE, WORDS } from "./fixture.mjs";
import { caseInputsOps } from "../../../src/case-inputs/index.mjs";
/** @import { World, DeadAnswer } from "./fixture.mjs" */
/** @import { CaseInputsRefusal, NoSuchCase, CaseDetailsAnswer, DetailJson, PublicDetail, AckAnswer } from "../../../src/case-inputs/index.mjs" */

/** R9: an outcome carried. @typedef {{ok: true, outcome: string}} OutcomeCarried */
/** R9: `carryOutcome`'s three answers. @typedef {{noSuchCase: NoSuchCase, badCarriedOutcome: CaseInputsRefusal, ok: OutcomeCarried}} CarryOutcomeAnswers */
/**
 * R1, R2: the acknowledgement as recorded: its kind (`participant` or `recipient`), who gave it, the grant's recipient
 * and id (a recipient's only), when, the acknowledger's words, the project, the case identity it stood at, the draft and
 * the statement's hash.
 * @typedef {{kind: string, by: string, recipient: string | null, grant_id: string | null, at: string, reason: string | null, project: string, case_id: string | null, edition: number | null, draft_id: string | null, statement_sha: string}} StatementAckRecord
 */
/**
 * R2: one unsigned case document of the statement, re-authored to list the acknowledgement (or not, with why).
 * @typedef {{case_id: string, edition: number, reauthored: boolean, doc_sha?: string | null, acknowledged?: number, read?: string, why?: string}} StatementAckDocument
 */
/** REC-217: the case edition a publisher named the draft for. @typedef {{case_id: string, edition: number, named_by: string | null, named_at: string | null, signed: boolean}} StatementAckDraftLink */
/**
 * R1–R5: the reasoned acknowledgement's answer: whether the same act was already recorded, the act, the documents
 * re-authored, whether it is bound to a case, the draft's link where one was named, and the sentence of where it is
 * listed.
 * @typedef {{ok: true, existed: boolean, acknowledgement: StatementAckRecord, case_documents: StatementAckDocument[], bound_to_a_case: boolean, draft_link?: StatementAckDraftLink, listed: string}} StatementAckDone
 */
/** R1, R12: `statementack`'s three answers. @typedef {{noReviewCopy: DeadAnswer, noReason: CaseInputsRefusal, ok: StatementAckDone}} StatementAckAnswers */
/** R23: `caseDetails`' answer. @typedef {{recorded: CaseDetailsAnswer}} CaseDetailsRecorded */
/** R20: a detail set. @typedef {{ok: true, case: string, field: string, value: DetailJson, at: string}} DetailSet */
/** R22: a set refused to one who does not own the project. @typedef {{ok: false, reason: "NOT_THE_PROJECT_OWNER", project: string, author: string, detail: string}} NotTheProjectOwner */
/** R20, R22: `caseDetailsSet`'s two answers. @typedef {{set: DetailSet, notOwner: NotTheProjectOwner}} CaseDetailsSetAnswers */
/** R24: the public read of a published case's details. @typedef {{ok: true, case: string, group: string | null, details: {[field: string]: PublicDetail}, sentence: string}} PublicDetailsRead */
/** R24: the public read of a case with no published edition (C-98.8). @typedef {{ok: false, reason: "NOT_PUBLISHED", code: string, check: string, translation: string, detail: string}} NotPublished */
/** R24: `caseDetailsPublic`'s two answers. @typedef {{published: PublicDetailsRead, unpublished: NotPublished}} CaseDetailsPublicAnswers */
/** R23, R24: the two reads of one published case. @typedef {{recorded: CaseDetailsAnswer, publicRead: PublicDetailsRead}} CaseDetailsReads */

const Q = "INQ-2026-0001-q";
const CITES = [{ kind: "finding", ref: Q }];
const OUTCOME = { kind: "success", text: "The council published the amended minutes.", cites: CITES, on: "2026-09-20" };

/** `caseInputs.carryOutcome` (R9), three answers, each the real one: `noSuchCase` for a case nothing published holds
 *  (C-136.4's NO_SUCH_CASE), `badCarriedOutcome` for a blank text (naming `text`), and `ok`, the outcome carried by a
 *  joined member's act on a ratified case.
 *  @returns {CarryOutcomeAnswers} */
export function carryOutcome() {
  const w = world();
  w.member("alice");
  const P = w.project("Team", "alice");
  const caseId = w.ratifiedCase(P, "alice");
  return {
    noSuchCase: /** @type {NoSuchCase} */ (w.ci.carryOutcome({ case: "CASE-2026-9999", ...OUTCOME, by: "alice" })),
    badCarriedOutcome: /** @type {CaseInputsRefusal} */ (w.ci.carryOutcome({ case: caseId, ...OUTCOME, text: "", by: "alice" })),
    ok: /** @type {OutcomeCarried} */ (w.ci.carryOutcome({ case: caseId, ...OUTCOME, by: "alice" })),
  };
}

/** `caseInputsOps(...).statementack()` (R1, R12), three answers over an unsigned case document that a joined member `bo`
 *  may acknowledge: `noReviewCopy` for a viewer with no door (the review copy's dead answer, given by the real act), `noReason` for an act with no
 *  reason (STATEMENT_ACK_NO_REASON), and `ok`, the reasoned acknowledgement.
 *  @returns {StatementAckAnswers} */
export function statementAck() {
  const w = world();
  w.member("alice");
  w.member("bo");
  const P = w.project("Team", "alice");
  w.join(P, "bo");
  const pub = w.prepare(P, "alice");
  const act = (/** @type {{readonly [param: string]: string}} */ params) => caseInputsOps(w.ci, new URL(`http://do/statementack?${new URLSearchParams({
    case: pub.caseId, edition: "1", ...params })}`), null).statementack();
  return {
    noReviewCopy: deadOf(act({ viewer: MACHINE, reason: WORDS })),
    noReason: refusalOf(act({ viewer: V("bo") })),
    ok: doneOf(act({ viewer: V("bo"), reason: WORDS })),
  };
}

/** R1, R14: the review copy's dead answer as the real act gave it, each field checked; any other answer throws.
 *  @param {AckAnswer} r @returns {DeadAnswer} */
function deadOf(r) {
  if ("acknowledgement" in r || r.reason !== "NO_REVIEW_COPY" || r.code !== "NO_REVIEW_COPY" || typeof r.check !== "string"
      || typeof r.translation !== "string" || typeof r.detail !== "string")
    throw new Error(`statementAck fixture: not the dead answer: ${JSON.stringify(r).slice(0, 300)}`);
  return { ...r, ok: false, reason: "NO_REVIEW_COPY", code: "NO_REVIEW_COPY", check: r.check, translation: r.translation, detail: r.detail };
}
/** R1, R12: a refusal under a C-82 row as the real act gave it; any other answer throws.
 *  @param {AckAnswer} r @returns {CaseInputsRefusal} */
function refusalOf(r) {
  if ("acknowledgement" in r || typeof r.check !== "string" || typeof r.translation !== "string")
    throw new Error(`statementAck fixture: not a refusal: ${JSON.stringify(r).slice(0, 300)}`);
  return { ...r, check: r.check, translation: r.translation };
}
/** R1, R2: the act recorded, as the real act gave it; any other answer throws.
 *  @param {AckAnswer} r @returns {StatementAckDone} */
function doneOf(r) {
  if (!("acknowledgement" in r)) throw new Error(`statementAck fixture: not recorded: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}

const AREA = [{ words: "The harbour authority" }];
const CONTACT = { kind: "doorbell" };

/** The details' world: `alice` owns Team and `bo` joins it; `published` is a ratified case, `prepared` an unsigned one of
 *  the same project. Every act here is the module's own and is checked to have been done.
 *  @returns {{w: World, prepared: string, published: string}} */
function detailsWorld() {
  const w = world();
  w.member("alice");
  w.member("bo");
  const P = w.project("Team", "alice");
  w.join(P, "bo");
  const prepared = w.prepare(P, "alice").caseId;
  const published = w.ratifiedCase(P, "alice");
  return { w, prepared, published };
}

/** @param {World} w @param {string} caseId @param {string} field @param {DetailJson} value @returns {void} */
const setDetail = (w, caseId, field, value) => {
  const r = w.ci.caseDetailsSet({ case: caseId, field, value, by: "alice", viewer: V("alice") });
  if (r.ok !== true) throw new Error(`details fixture: the set of ${field} was refused: ${JSON.stringify(r).slice(0, 300)}`);
};

/** `caseDetails` (R23), the read a joined member gets of a published case with two of its four details recorded: `recorded`,
 *  the real answer, `ok: true`, with `area` and `contact` stated and `related` and `relationships` not stated.
 *  @returns {CaseDetailsRecorded} */
export function casedetails() {
  const { w, published } = detailsWorld();
  setDetail(w, published, "area", AREA);
  setDetail(w, published, "contact", CONTACT);
  return { recorded: /** @type {CaseDetailsAnswer} */ (w.ci.caseDetails({ case: published, viewer: V("bo") })) };
}

/** `casedetailsset` (R20, R22), two answers: `set`, the owner's real write of an area of government on a published case
 *  (`ok: true`, `{case, field, value, at}`), and `notOwner`, a joined member's refused write of the same field.
 *  @returns {CaseDetailsSetAnswers} */
export function casedetailsset() {
  const { w, published } = detailsWorld();
  return {
    set: /** @type {DetailSet} */ (w.ci.caseDetailsSet({ case: published, field: "area", value: AREA, by: "alice", viewer: V("alice") })),
    notOwner: /** @type {NotTheProjectOwner} */ (w.ci.caseDetailsSet({ case: published, field: "area", value: AREA, by: "bo", viewer: V("bo") })),
  };
}

/** `casedetailspublic` (R24), two answers: `published`, the public read of a published case with two details set (stated for
 *  those two, the team's slug and the current-statement sentence), and `unpublished`, the public read of an unsigned case,
 *  which is `NOT_PUBLISHED` and carries nothing of it.
 *  @returns {CaseDetailsPublicAnswers} */
export function casedetailspublic() {
  const { w, prepared, published } = detailsWorld();
  setDetail(w, published, "area", AREA);
  setDetail(w, published, "contact", CONTACT);
  setDetail(w, prepared, "area", AREA);
  return {
    published: /** @type {PublicDetailsRead} */ (w.ci.caseDetailsPublic({ case: published })),
    unpublished: /** @type {NotPublished} */ (w.ci.caseDetailsPublic({ case: prepared })),
  };
}

/** @type {DetailJson} */
const RELATED = [
  { relation: "builds_on", case_ref: { group: "river-town", case: "CASE-2026-0007", edition: 1 }, words: "Builds on the council's 2025 minutes" },
  { relation: "disagrees_with", url: "https://example.org/housing-study", words: "A competing reading of the same vote" },
];

/** `caseDetails` (R23) and `caseDetailsPublic` (R24), the two reads of a published case whose `related` standing has works:
 *  `recorded`, the owner's case read to a joined member, and `publicRead`, the public read; each the real answer, with
 *  `related` stated as a `builds_on` and a `disagrees_with` (their values as set) and `relationships` not stated.
 *  @returns {CaseDetailsReads} */
export function casedetailsRelated() {
  const { w, published } = detailsWorld();
  setDetail(w, published, "related", RELATED);
  return {
    recorded: /** @type {CaseDetailsAnswer} */ (w.ci.caseDetails({ case: published, viewer: V("bo") })),
    publicRead: /** @type {PublicDetailsRead} */ (w.ci.caseDetailsPublic({ case: published })),
  };
}

/** `caseDetails` (R23) and `caseDetailsPublic` (R24), the two reads of a published case whose `relationships` standing is
 *  stated as `{none: true}` (no relationships to report): `recorded` and `publicRead`, each the real answer, with
 *  `relationships` stated as `{none: true}` and `related` not stated.
 *  @returns {CaseDetailsReads} */
export function casedetailsNone() {
  const { w, published } = detailsWorld();
  setDetail(w, published, "relationships", { none: true });
  return {
    recorded: /** @type {CaseDetailsAnswer} */ (w.ci.caseDetails({ case: published, viewer: V("bo") })),
    publicRead: /** @type {PublicDetailsRead} */ (w.ci.caseDetailsPublic({ case: published })),
  };
}
