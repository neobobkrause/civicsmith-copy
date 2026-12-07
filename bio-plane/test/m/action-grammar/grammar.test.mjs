/* action-grammar R1–R13 at the module's interface. Every value, row, finding and reading is compared with what the code
   answered for the same input before the move (`golden.json`: `actions/checks.mjs` and the catalogue's vocabularies;
   K585 (2)): the same in check, severity, message, repairs and code, and in order. Negative controls state each arm's
   answer by hand. Pure functions, driven with documents; the time is handed in. */
import test from "node:test";
import { word as tableWord, localize } from "../../../src/setup-words/index.mjs";
import assert from "node:assert/strict";
import * as AG from "../../../src/action-grammar/index.mjs";
import { proposalLabel, idPattern } from "../../../src/record-grammar/index.mjs";
import * as J from "../../../../jurisdictions/index.mjs";
import { DOCS, KIND_SETS, SCALARS, NOW, TODAY } from "./corpus.mjs";
import { GOLDEN, suite as suiteOver, overDoc, pushed, VALUE_NAMES, ROW_NAMES, REWORDED, RECORDED, ZONE, PROVIDER_LEG_DOCS, providerLegFindings } from "./fixture.mjs";
import { ROWS_NOW } from "./t45-rows.mjs";
/** @import { Finding } from '../../../src/record-grammar/frontmatter.mjs' */
/** @import { CheckRow } from '../../../src/action-grammar/checks.mjs' */

/* Readers of what the tests hand and are answered. Each fails where reading the value as the test does would fail (a member
   of an absent value, a list's method on what is not a list), so no test's meaning changes; each narrows the value for
   the checker. */
/** A document's or an entry's members, as the corpus writes them. @typedef {{[field: string]: unknown}} Members */
/** A list as the corpus writes it. @typedef {ReadonlyArray<unknown>} Items */
/** The value, known present.
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const present = (v, what) => {
  if (v === null || v === undefined) throw new Error(`${what}: absent`);
  return v;
};
/** @param {unknown} v @returns {v is Items} */
const isItems = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/** @param {unknown} v @param {string} what @returns {asserts v is Items} */
function assertItems(v, what) { if (!isItems(v)) throw new Error(`${what}: not a list`); }
/** @param {unknown} v @param {string} what @returns {asserts v is Members} */
function assertMembers(v, what) { if (!isMembers(v)) throw new Error(`${what}: not a block`); }
/** The corpus's document by its name. @param {string} id @returns {Members} */
function doc(id) { const d = DOCS[id]; assertMembers(d, id); return d; }
/** A corpus document's block. @param {string} id @param {string} field @returns {Members} */
function blockOf(id, field) {
  const d = DOCS[id];
  assertMembers(d, id);
  const block = d[field];
  assertMembers(block, `${id} ${field}`);
  return block;
}
/** A corpus document's correspondence ledger. @param {string} id @returns {Items} */
function ledgerOf(id) {
  const d = DOCS[id];
  assertMembers(d, id);
  const ledger = d.correspondence;
  assertItems(ledger, `${id} correspondence`);
  return ledger;
}

const S = suiteOver(AG);
/** Every string a value holds, depth first, in the order its members are held.
 *  @param {unknown} value @returns {string[]} */
const stringsIn = (value) => {
  /** @type {string[]} */
  const words = [];
  /** @param {unknown} v */
  const walk = (v) => { if (typeof v === "string") words.push(v); else if (isMembers(v) || isItems(v)) Object.values(v).forEach(walk); };
  walk(value);
  return words;
};
/** The suite's answers over a corpus document. @param {string} id */
const answerOf = (id) => present(S.docs[id], `${id}: the suite's answers`);
/** What the code answered over a corpus document before the move. @param {string} id */
const recordedOf = (id) => present(GOLDEN.docs[id], `${id}: the recorded answers`);
/** @param {ReadonlyArray<{code?: string}>} list */
const codes = (list) => list.map((x) => x.code);
/** The audit's context beside the document: the kinds, the zone and the time a test hands in.
 *  @typedef {{actionKinds?: string[], zone?: unknown, nowMs?: number}} AuditWith */
/** @param {unknown} fm @param {AuditWith} [o] */
const audit = (fm, o = {}) => pushed((f) => AG.checkActionExtension({ fm, nowMs: NOW, zone: ZONE, ...o }, f));
const TEST_VIEW = (() => { const c = J.combine(["test-port-ellery"]); assert.ok(c.ok); return present(c.view, "the test profile's view"); })();

/* R13 (T41-46a): the one value changed since the move: CORRESPONDENCE_OUTCOMES gained `none_exists`, appended. */
const VALUES_NOW = (() => {
  const v = structuredClone(GOLDEN.values);
  const outcomes = v.CORRESPONDENCE_OUTCOMES;
  assertItems(outcomes, "the recorded CORRESPONDENCE_OUTCOMES");
  v.CORRESPONDENCE_OUTCOMES = [...outcomes, "none_exists"];
  return v;
})();

test("R1, R2: every vocabulary and bound is exported with its value unchanged from before the move (R13's none_exists aside)", () => {
  assert.deepEqual(S.values, VALUES_NOW);
  for (const n of VALUE_NAMES) assert.ok(n in AG, n);
  assert.deepEqual(AG.PRODUCT_KINDS, ["records_request", "request_for_comment", "other"]);
  assert.deepEqual(AG.ACTION_BASIS_KINDS, ["rests_on", "advances"]);
  assert.deepEqual(AG.CORRESPONDENCE_DIRECTIONS, ["sent", "received", "no_response"]);
  assert.deepEqual(AG.RESOLUTIONS, ["complied", "denied", "escalated", "withdrawn", "completed"]);
  assert.deepEqual(Object.keys(AG.RISK_TIERS), ["1", "2", "3", "undetermined"]);
});

test("R2: LAW_LEVELS is jurisdictions' own binding (its R31), never a copy; lawProposalLabel is record-grammar's proposalLabel for governing_laws", () => {
  assert.equal(AG.LAW_LEVELS, J.LAW_LEVELS);
  for (const v of SCALARS.lawProposalLabel) assert.deepEqual(AG.lawProposalLabel(v), proposalLabel(v, "governing_laws"));
  assert.deepEqual(S.scalars.lawProposalLabel, GOLDEN.scalars.lawProposalLabel);
});

test("R2: kindReadsAsWritten reads exactly ACTION_KINDS; isQuoteEntry and quoteValue answer as before the move", () => {
  /** @type {ReadonlyArray<unknown>} */
  const kinds = AG.ACTION_KINDS;
  for (const k of SCALARS.kindReadsAsWritten) assert.equal(AG.kindReadsAsWritten(k), kinds.includes(k), String(k));
  assert.deepEqual(S.scalars.kindReadsAsWritten, GOLDEN.scalars.kindReadsAsWritten);
  assert.deepEqual(S.scalars.isQuoteEntry, GOLDEN.scalars.isQuoteEntry);
  assert.deepEqual(S.scalars.quoteValue, GOLDEN.scalars.quoteValue);
  assert.equal(AG.quoteValue("1,083.00"), 1083);
  assert.equal(AG.quoteValue("1,00"), null);
});

test("R1: riskTierState reads 1, 2, 3 and undetermined (absent, null, the word) and nothing else; RISK_TIERS holds each tier's words", () => {
  assert.deepEqual(S.scalars.riskTierState, GOLDEN.scalars.riskTierState);
  for (const v of [undefined, null, "undetermined"]) assert.equal(AG.riskTierState(v), "undetermined");
  for (const v of [1, 2, 3]) assert.equal(AG.riskTierState(v), v);
  for (const v of ["1", 0, 4, 1.5, "", [], {}]) assert.equal(AG.riskTierState(v), null);
  assert.equal(AG.RISK_TIERS[3], tableWord("risk.tier.3"));
});

test("R1, R11: actionKinds(view) answers the product's kinds, then the view's action_kinds once each, in order; under the test profile it adds that profile's kinds", () => {
  assert.deepEqual(S.scalars.actionKinds, GOLDEN.scalars.actionKinds);
  assert.deepEqual(AG.actionKinds(undefined), AG.PRODUCT_KINDS);
  /* the test profile's kinds as it holds them now (it grew at T45-1, `jurisdictions` R84), each once, after the product's */
  const own = present(TEST_VIEW.action_kinds, "the test profile's action_kinds").map((k) => k.kind).filter((k, i, a) => !AG.PRODUCT_KINDS.includes(k) && a.indexOf(k) === i);
  assert.ok(own.length >= 2 && own.includes("bylaw_complaint") && own.includes("commitment_claim"));
  assert.deepEqual(AG.actionKinds(TEST_VIEW), [...AG.PRODUCT_KINDS, ...own]);
  for (const k of KIND_SETS["test-profile"]) assert.ok(AG.actionKinds(TEST_VIEW).includes(k), k);
});

test("R3: the records law: C-2.10's law arm and the one site minting RECORDS_LAW_REFUSED (C-73.6), as before the move, over every document", () => {
  /** @type {Array<"recordsLawRefusal" | "recordsLawFindings" | "recordsLawOf">} */
  const reads = ["recordsLawRefusal", "recordsLawFindings", "recordsLawOf"];
  for (const id of Object.keys(DOCS)) {
    for (const k of reads)
      assert.deepEqual(answerOf(id)[k], recordedOf(id)[k], `${id} ${k}`);
  }
});

test("R3 by hand: law only on a records_request, at most RECORDS_LAW_MAX characters, absent reads undetermined; the refusal carries C-73.6's row and its findings; a legacy kind reads as written", () => {
  const row = AG.GOVERNING_LAW_CHECKS.RECORDS_LAW_REFUSED;
  assert.equal(AG.RECORDS_LAW_MAX, 200);
  assert.equal(AG.recordsLawRefusal(DOCS["law-clean"]), null);
  assert.equal(AG.recordsLawRefusal(DOCS["clean-records-request"]), null, "absent is no refusal");
  assert.equal(AG.recordsLawRefusal({ action_kind: "records_request", law: "x".repeat(200) }), null);
  for (const id of ["law-on-other", "law-too-long", "law-unwritable", "law-not-text", "law-blank"]) {
    const r = present(AG.recordsLawRefusal(DOCS[id]), id);
    assert.equal(r.code, "RECORDS_LAW_REFUSED", id);
    assert.equal(r.check, "C-73.6");
    assert.equal(r.translation, row.translation);
    assert.equal(r.findings.length, 1);
    assert.equal(present(r.findings[0], `${id} findings[0]`).check, "C-2.10");
    assert.deepEqual(codes(pushed((f) => AG.recordsLawFindings(DOCS[id], f)).findings), ["RECORDS_LAW_REFUSED"]);
  }
  assert.equal(AG.recordsLawOf(DOCS["clean-records-request"]).state, "undetermined");
  assert.equal(AG.recordsLawOf(DOCS["law-clean"], "member:a").state, "stated");
  assert.equal(AG.recordsLawOf(DOCS["law-clean"], "token:agent").state, "machine_stated");
  assert.deepEqual(audit(DOCS["kind-legacy"]).findings, [], "an action written with cpra_request reads as written");
});

test("R4: quoteFindings answers, for every entry of every ledger, what it answered before the move", () => {
  for (const id of Object.keys(DOCS)) assert.deepEqual(answerOf(id).quotes, recordedOf(id).quotes, id);
});

test("R4 by hand: each refusal first found (C-72.1–C-72.5); a waiver is a revision to zero and both stand; negative control: a clean quote answers nothing", () => {
  /** @param {string} id @param {number} i */
  const q = (id, i) => codes(AG.quoteFindings(doc(id).correspondence, i));
  assert.deepEqual([0, 1, 2].map((i) => q("quote-clean", i)), [[], [], []]);
  assert.deepEqual(q("quote-on-sent", 0), ["QUOTE_NOT_ON_RECEIVED"]);
  assert.deepEqual(q("quote-bad-amount", 1), ["QUOTE_AMOUNT_NOT_A_NUMBER"]);
  assert.deepEqual(q("quote-bad-amount", 3), [], "a sign is a number");
  assert.deepEqual(q("quote-no-currency", 1), ["QUOTE_NO_CURRENCY"]);
  assert.deepEqual([1, 2, 3].map((i) => q("quote-answers-nothing", i)), [["QUOTE_ANSWERS_NO_SENT"], ["QUOTE_ANSWERS_NO_SENT"], ["QUOTE_ANSWERS_NO_SENT"]]);
  assert.deepEqual([1, 2, 3].map((i) => q("quote-revises-nothing", i)), [["QUOTE_REVISES_NO_QUOTE"], ["QUOTE_REVISES_NO_QUOTE"], []]);
  /** @type {Array<"QUOTE_NOT_ON_RECEIVED" | "QUOTE_AMOUNT_NOT_A_NUMBER" | "QUOTE_NO_CURRENCY" | "QUOTE_ANSWERS_NO_SENT" | "QUOTE_REVISES_NO_QUOTE">} */
  const refused = ["QUOTE_NOT_ON_RECEIVED", "QUOTE_AMOUNT_NOT_A_NUMBER", "QUOTE_NO_CURRENCY", "QUOTE_ANSWERS_NO_SENT", "QUOTE_REVISES_NO_QUOTE"];
  for (const c of refused)
    assert.match(AG.QUOTE_CHECKS[c].check, /^C-72\.[1-5]$/);
  assert.deepEqual(AG.quoteFindings(null, 0), [], "never throws");
});

test("R5: lifecycleFindings answers, for every entry of every ledger, what it answered before the move", () => {
  for (const id of Object.keys(DOCS)) assert.deepEqual(answerOf(id).lifecycle, recordedOf(id).lifecycle, id);
});

test("R5 by hand: each refusal (C-94.1–C-94.9); DUE_CITE_NOT_GOVERNING is not asked here; no due date is computed; negative control: a clean chain answers nothing", () => {
  /** @param {string} id */
  const l = (id) => ledgerOf(id).map((_, i) => codes(AG.lifecycleFindings(doc(id).correspondence, i)));
  assert.deepEqual(l("lifecycle-clean"), [[], [], [], [], []]);
  assert.deepEqual(l("lifecycle-stage-direction"), [["STAGE_NOT_OF_DIRECTION", "FOLLOWS_NO_ENTRY"], ["STAGE_NOT_OF_DIRECTION"], ["STAGE_NOT_OF_DIRECTION"]]);
  assert.deepEqual(l("lifecycle-follows"), [[], ["FOLLOWS_NO_ENTRY"], ["FOLLOWS_NO_ENTRY"], ["FOLLOWS_NO_ENTRY"]]);
  assert.deepEqual(l("lifecycle-appeal")[2], ["APPEAL_NAMES_NO_DECISION"]);
  assert.deepEqual(l("lifecycle-outcome"), [["OUTCOME_NOT_ON_RECEIVED"], ["OUTCOME_NOT_IN_VOCABULARY"], ["OUTCOME_NOT_ON_RECEIVED"], ["DECISION_WITHOUT_OUTCOME"], []]);
  assert.deepEqual(l("lifecycle-fee-estimate"), [[], ["FEE_ESTIMATE_WITHOUT_QUOTE"], []]);
  assert.deepEqual(l("lifecycle-due"), [["DUE_HALF_STATED"], ["DUE_HALF_STATED"], ["DUE_NOT_A_DATE"]]);
  const all = Object.keys(DOCS).flatMap((id) => answerOf(id).lifecycle.flat().map((x) => { assertMembers(x, `${id}: a lifecycle finding`); return x.code; }));
  assert.ok(!all.includes("DUE_CITE_NOT_GOVERNING"), "asked at actions' act, against the laws as they stand");
  const read = AG.requestLifecycleOf(DOCS["lifecycle-clean"], TODAY);
  assert.deepEqual(read.entries.map((e) => present(e.due, `entry ${e.ord} due`).state), ["undetermined", "stated", "undetermined", "stated", "undetermined"]);
  assert.equal(present(present(read.entries[0], "entry 0").due, "entry 0 due").says, AG.DUE_UNDETERMINED_SAYS);
  assert.deepEqual(read.passed_unanswered, [], "the appeal's stated date passed and a decision followed");
  assert.equal(present(present(read.entries[3], "entry 3").due, "entry 3 due").status, "followed_after_due");
});

test("R6: actionBasisFindings and correspondenceFindings answer, for every document, what they answered before the move", () => {
  for (const id of Object.keys(DOCS)) {
    assert.deepEqual(answerOf(id).actionBasis, PROVIDER_LEG_DOCS.includes(id) ? providerLegFindings(id) : recordedOf(id).actionBasis, id);
    assert.deepEqual(answerOf(id).correspondence, recordedOf(id).correspondence, id);
  }
});

test("R6 by hand (DEC-13): a request_for_comment names an inquiry it advances and states a window as a clock entry; a rests_on leg or an advances leg onto a non-inquiry is not a disclosure; the window's length is never compared; another kind is not asked", () => {
  /** @param {string} id */
  const msgs = (id) => pushed((f) => AG.actionBasisFindings(DOCS[id], f)).findings.map((x) => x.message);
  assert.deepEqual(msgs("rfc-clean"), []);
  assert.equal(msgs("rfc-no-inquiry").filter((m) => /must name the specific questions/.test(m)).length, 1);
  assert.equal(msgs("rfc-no-clock").filter((m) => /states the response window/.test(m)).length, 1);
  assert.equal(msgs("rfc-nothing").length, 2);
  assert.ok(present(msgs("rfc-no-clock")[0], "rfc-no-clock's first message").includes(AG.RFC_RESPONSE_WINDOW_PRECEDENT.source));
  const clean = DOCS["rfc-clean"];
  assertMembers(clean, "rfc-clean");
  const clock = clean.clock;
  assertItems(clock, "rfc-clean clock");
  assertMembers(clock[0], "rfc-clean clock[0]");
  const far = { ...clean, clock: [{ ...clock[0], date: "2030-01-01" }] };
  assert.deepEqual(pushed((f) => AG.actionBasisFindings(far, f)).findings, [], "no range is enforced");
  assert.deepEqual(AG.RFC_RESPONSE_WINDOW_PRECEDENT, { min_days: 7, max_days: 30, source: AG.RFC_RESPONSE_WINDOW_PRECEDENT.source, enforced: false });
  assert.deepEqual(msgs("clean-other"), [], "another kind is not asked");
  assert.deepEqual(pushed((f) => AG.actionBasisFindings(DOCS["leg-lead"], f)).findings.map((x) => x.check), ["C-54.1"]);
  assert.deepEqual(pushed((f) => AG.actionBasisFindings(DOCS["leg-theme"], f)).findings.map((x) => x.check), ["C-81.1"]);
});

test("R6 (T51 fix round 10, B5): the leg repairs (grammar.mjs:146, :168) name no field and no plane term (kind: rests_on, kind: advances, action_basis), and the leg refusals still say what is wrong", () => {
  /** @param {string} target @param {string} kind */
  const leg = (target, kind) => ({ action_kind: "other", action_basis: [{ target, kind }] });
  /** @param {unknown} fm */
  const repairs = (fm) => pushed((f) => AG.actionBasisFindings(fm, f)).findings.flatMap((x) => x.repairs ?? []);
  const notLeg = repairs(leg("not-an-id", "rests_on"));
  const ofAction = repairs(leg("ACTN-2026-0005-earlier", "rests_on"));
  assert.equal(notLeg.length, 1, "the leg whose target is not an id is refused");
  assert.equal(ofAction.length, 1, "the leg onto an action is refused");
  for (const r of [...notLeg, ...ofAction]) assert.doesNotMatch(r, /kind:|\(kind|rests_on|action_basis/, r);
  assert.match(present(ofAction[0], "the repair of the leg onto an action"), /action/, "the repair still says the leg may not point at an action");
  assert.equal(present(pushed((f) => AG.actionBasisFindings(leg("not-an-id", "rests_on"), f)).findings[0], "the leg's finding").message, "basis leg 0 names 'not-an-id', which is not a valid record id");
});

/* T51 fix round 10 (B6): what a person reads of this module's findings, over the corpus: no message or repair names a field
   (`action_basis[0]`, `clock[]`, `quote_amount`, `due_by`, `kind:`, `rests_on`) or a code (DEC-13, C-2.10, a `none_exists`). The
   lead and theme legs are asked of other modules (inquiry-grammar, connections), so their documents are not this module's words. */
const FIELD_OR_CODE = /\w+\[\d*\]|\bquote_\w+|\bdue_(by|cite)\b|\bartifact_sha\b|\bkind:|\(kind|\brests_on\b|\bno_response\b|\bnone_(stated|exists)\b|\bDEC-\d|\bD-\d|\bC-\d/;
/** @param {typeof AG} api @returns {string[]} */
const plainWords = (api) => {
  /** @type {string[]} */
  const words = [];
  for (const id of Object.keys(DOCS)) {
    const fm = DOCS[id];
    if (/^leg-(lead|theme)/.test(id)) continue;
    for (const x of pushed((f) => api.actionBasisFindings(fm, f)).findings) words.push(x.message, ...(x.repairs ?? []));
    for (const x of pushed((f) => api.correspondenceFindings(fm, f)).findings) words.push(x.message, ...(x.repairs ?? []));
    const entries = isMembers(fm) && isItems(fm.correspondence) ? fm.correspondence : [];
    entries.forEach((_, i) => { for (const x of [...api.quoteFindings(entries, i), ...api.lifecycleFindings(entries, i)]) words.push(x.message); });
  }
  return words;
};
test("R6 (T51 fix round 10, B6): every finding and repair of the leg, correspondence, quote and lifecycle arms is in plain words: none names a field or a code", () => {
  const words = plainWords(AG);
  assert.ok(words.length > 40, "the corpus reaches the findings");
  assert.deepEqual(words.filter((w) => FIELD_OR_CODE.test(w)), []);
  assert.ok(words.every((w) => w.trim().length > 0));
});

test("R6 (T51 fix round 10, N7): a request_for_comment with no advanced question is refused in plain words: its finding and its repair name no plane term (ZERO, action_basis, legs of kind), and it still says why", () => {
  const found = pushed((f) => AG.actionBasisFindings(DOCS["rfc-no-inquiry"], f)).findings.find((x) => /nothing to answer/.test(x.message));
  assert.ok(found, "the zero-question refusal is raised");
  assert.match(found.message, /specific questions/);
  assert.doesNotMatch(found.message, /ZERO|action_basis|legs of kind/);
  assert.doesNotMatch(present(found.repairs, "the zero-question refusal's repairs").join("\n"), /action_basis|kind: advances/);
});

/* T51 fix round 10 (R30; K5297): no finding, repair or translation a person reads names a field, a stored code or a decision id.
   The basis-leg label this module hands to the lead and theme checkers is a plain name of the entry; the rest of those two
   checkers' words are theirs (inquiry-grammar, connections), so the leg documents are read for the label only. */
test("R30 (T51 fix round 10; K5297): over the corpus, no finding, repair or translation a person reads names a field, a stored code or a DEC- id; the basis-leg label is a plain name", () => {
  const words = plainWords(AG);
  words.push(AG.LIFECYCLE_CHECKS.OUTCOME_NOT_IN_VOCABULARY.translation, AG.LIFECYCLE_CHECKS.DECISION_WITHOUT_OUTCOME.translation);
  assert.deepEqual(words.filter((w) => FIELD_OR_CODE.test(w)), []);
  for (const id of Object.keys(DOCS).filter((d) => /^leg-(lead|theme)/.test(d))) {
    const messages = pushed((f) => AG.actionBasisFindings(DOCS[id], f)).findings.map((x) => x.message);
    assert.ok(messages.length > 0, id);
    assert.deepEqual(messages, providerLegFindings(id).map((x) => x.message), `${id}: the provider's words for the label this module hands it`);
    const label = localize("action-grammar.grammar.basis_leg_label", "basis leg {i}", { i: "0" });
    for (const m of messages) { assert.ok(m.includes(label), m); assert.doesNotMatch(m, FIELD_OR_CODE, m); }
  }
});

test("R7: checkActionExtension reports, for every document under every instance kind set, the findings it reported before the move", () => {
  for (const id of Object.keys(DOCS)) {
    const want = PROVIDER_LEG_DOCS.includes(id) ? Object.fromEntries(Object.keys(recordedOf(id).audit).map((k) => [k, providerLegFindings(id)])) : recordedOf(id).audit;
    assert.deepEqual(answerOf(id).audit, want, id);
  }
});

test("R7 by hand: a missing counterparty and a pending clock entry past its date are reported (C-2.10, C-11.1); any other document gets nothing; it answers nothing; nowMs defaults to the clock", (t) => {
  assert.deepEqual(audit(DOCS["clean-records-request"]).findings, []);
  assert.equal(audit(DOCS["clean-records-request"]).answered, false);
  assert.ok(audit(DOCS["cp-missing"]).findings.some((x) => x.check === "C-2.10" && /counterparty block is missing/.test(x.message)));
  const late = audit(DOCS["clock-past-due"]).findings;
  assert.deepEqual(late.map((x) => x.check), ["C-11.1"]);
  assert.match(present(late[0], "the late entry's finding").message, /silently past-due/);
  for (const id of ["not-an-action", "no-object-type", "refs-bad"]) assert.deepEqual(audit(DOCS[id]).findings, [], id);
  assert.deepEqual(pushed((f) => AG.checkActionExtension(null, f)).findings, [], "never throws");
  assert.deepEqual(audit(DOCS["kind-profile"]).findings.map((x) => x.message), ["action_kind 'bylaw_complaint' is not a kind your team's Civicsmith offers"]);
  assert.deepEqual(audit(DOCS["kind-profile"], { actionKinds: AG.actionKinds(TEST_VIEW) }).findings, []);
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-07-03T00:00:00Z") });
  const byClock = pushed((f) => AG.checkActionExtension({ fm: DOCS["clock-past-due"], zone: ZONE }, f)).findings;
  t.mock.timers.reset();
  assert.equal(byClock.filter((x) => /silently past-due/.test(x.message)).length, 2, "the 2026-07-02 entry is past on the 3rd");
});

test("R8: every reader and arm actions calls answers, for every document and scalar, what actions' copy answered before the move", () => {
  /** @type {Array<"riskTierHistoryOf" | "governingLawsOf" | "requestLifecycleOf" | "consequenceState" | "counterpartyFindings" | "respondsTo">} */
  const reads = ["riskTierHistoryOf", "governingLawsOf", "requestLifecycleOf", "consequenceState", "counterpartyFindings", "respondsTo"];
  for (const id of Object.keys(DOCS))
    for (const k of reads)
      assert.deepEqual(answerOf(id)[k], recordedOf(id)[k], `${id} ${k}`);
  assert.deepEqual(S.scalars.counterparty, GOLDEN.scalars.counterparty);
  assert.deepEqual(S.scalars.clockMoves, GOLDEN.scalars.clockMoves);
  /** @type {Array<"riskTierHistoryOf" | "governingLawsOf" | "requestLifecycleOf" | "consequenceState" | "recordsLawOf" | "counterpartyOffice"
   *    | "counterpartyName" | "addresseeIsOffice" | "counterpartyFindings" | "respondsToEdgeFindings" | "clockMovesNotMechanical">} */
  const exported = ["riskTierHistoryOf", "governingLawsOf", "requestLifecycleOf", "consequenceState", "recordsLawOf", "counterpartyOffice",
    "counterpartyName", "addresseeIsOffice", "counterpartyFindings", "respondsToEdgeFindings", "clockMovesNotMechanical"];
  for (const n of exported) assert.equal(typeof AG[n], "function", n);
});

test("R8 by hand: governingLawsOf's undetermined sentence names no law, even for a kind that named one; clockMovesNotMechanical allows only pending to overdue past its date", () => {
  for (const id of ["clean-records-request", "laws-legacy-kind"]) {
    const g = AG.governingLawsOf(DOCS[id]);
    assert.equal(g.state, "undetermined");
    assert.doesNotMatch(g.stated, /CPRA|Public Records Act|Gov\. Code|§/);
  }
  assert.equal(AG.governingLawsOf(DOCS["laws-clean"]).state, "stated");
  const [held0, next0, today0] = present(SCALARS.clockMoves[0], "clockMoves[0]");
  assert.deepEqual(AG.clockMovesNotMechanical(held0, next0, today0), []);
  const [held2, next2, today2] = present(SCALARS.clockMoves[2], "clockMoves[2]");
  assert.deepEqual(AG.clockMovesNotMechanical(held2, next2, today2), [{ ord: 0, from: "pending", to: "met" }]);
  assert.equal(present(AG.consequenceState(DOCS["consequence-own-artifact"]), "consequence-own-artifact").state, "unproven");
  assert.equal(present(AG.consequenceState(DOCS["consequence-established"]), "consequence-established").state, "established");
  assert.deepEqual(pushed((f) => AG.respondsToEdgeFindings(DOCS["refs-bad"], f)).findings.map((x) => x.check), ["C-6.1", "C-6.1", "C-6.1"]);
});

/* R9 (K899 (7), DEC-61): the three rows `actions`' actionHold mints (its R52), as drafted (`build/plan/draft-T20-answers.md`
   C.3); new in T20 layer 9, stamped by 1.51.0. */
/** @type {{[code: string]: CheckRow}} */
const HOLD_ROWS = {
  MACHINE_CANNOT_SET_HOLD: {
    check: "C-117.20",
    where: "src/actions/index.mjs actionHold > is-hold",
    translation: tableWord("refusal.MACHINE_CANNOT_SET_HOLD"),
  },
  HOLD_REFUSED: {
    check: "C-117.21",
    where: "src/actions/index.mjs actionHold > is-hold",
    translation: tableWord("refusal.HOLD_REFUSED"),
  },
};
/* Each retired at T45 (R9; K2845, K2859): C-117.22 HOLD_NO_LEGAL_MARK with actions R52 amended, and the moved hold rows once
   actions deleted its copy; no table holds them, their numbers never reused (RETIRED, after DEC113_ROWS below). */

/* R9 (DEC-113; K1251, K1252; N518): the three rows `actions` mints for the hold's release act (its R56), the projects a
   hold names (R52) and the held-project read (R58); new in T27 layer 9, awaiting T28's stamp. */
/** @type {{[code: string]: CheckRow}} */
const DEC113_ROWS = {
  HOLD_RELEASE_IS_ITS_OWN_ACT: {
    check: "C-117.23",
    where: "src/actions/index.mjs actionHold > is-hold-release-own-act",
    translation: tableWord("refusal.HOLD_RELEASE_IS_ITS_OWN_ACT"),
  },
  HOLD_PROJECTS_REFUSED: {
    check: "C-117.24",
    where: "src/actions/index.mjs #holdProjects > is-hold-projects",
    translation: tableWord("refusal.HOLD_PROJECTS_REFUSED"),
  },
  HOLD_ALREADY_RELEASED: {
    check: "C-117.25",
    where: "src/actions/index.mjs actionHold > is-hold-already-released",
    translation: tableWord("refusal.HOLD_ALREADY_RELEASED"),
  },
};
/** Each row's code and number. @param {{[code: string]: CheckRow}} rows @returns {Array<[string, string]>} */
const checksOf = (rows) => Object.entries(rows).map(([c, r]) => [c, r.check]);
const RETIRED_HOLDS = Object.fromEntries(checksOf(DEC113_ROWS));
/** @type {Array<[string, string]>} */
const RETIRED_CHECKS = [["PRESSURE_MARKED", "C-117.17"], ["PRESSURE_NO_ENTRY", "C-117.18"], ...checksOf(HOLD_ROWS),
  ["HOLD_NO_LEGAL_MARK", "C-117.22"], ...Object.entries(RETIRED_HOLDS)];
const RETIRED = Object.fromEntries(RETIRED_CHECKS);

/* R9 (K1657; ACTIONS #12 J2 (1)): the rows of the codes `actions` mints for R62's subject and R65's proceeding; new in T33
   layer 9, awaiting promotion's stamp. */
/** @type {{[code: string]: CheckRow}} */
const T33_ROWS = {
  NO_SUBJECT: {
    check: "C-117.26",
    where: "src/actions/index.mjs addresseeSuggest > is-addressee-subject",
    translation: tableWord("refusal.NO_SUBJECT"),
  },
  MACHINE_CANNOT_SET_PROCEEDING: {
    check: "C-117.27",
    where: "src/actions/index.mjs #heldLinks > is-machine-set-proceeding",
    translation: tableWord("refusal.MACHINE_CANNOT_SET_PROCEEDING"),
  },
};

/* R13 (T41-46a; H30 (1), K2505): the row of what a records request seeks, minted by this module's seeksFindings alone;
   new in T41 layer 9, awaiting T42's stamp. */
/* R14 (T41; K2561): actions' seeks fence (its R72), beside C-32.20; new in T41 layer 9, awaiting T42's stamp. */
/** @type {{[code: string]: CheckRow}} */
const R14_ROWS = {
  MACHINE_CANNOT_STATE_SEEKS: {
    check: "C-32.21",
    where: "src/actions/index.mjs #seeksFence > is-machine-state-seeks",
    translation: tableWord("refusal.MACHINE_CANNOT_STATE_SEEKS"),
  },
};
/** @type {{[code: string]: CheckRow}} */
const T41_ROWS = {
  SEEKS_REFUSED: {
    check: "C-117.29",
    where: "src/action-grammar/checks.mjs seeksFindings > is-seeks",
    translation: tableWord("refusal.SEEKS_REFUSED"),
  },
};
/* R13 (T51 fix round 10, R30): C-94.5's translation names the outcome vocabulary in plain words; a changed row, awaiting T42's stamp. */
/* T45 (K2849 (4)): C-117.19 refuses the override's reason alone; its ground's refusals are R15's (C-117.31, .32). */
const C117_19_NOW = tableWord("refusal.PREMISE_OVERRIDE_REFUSED");

test("R9: the rows C-117.26 NO_SUBJECT (actions R62), and C-117.27 MACHINE_CANNOT_SET_PROCEEDING are held in ACTION_CATALOGUE_CHECKS, each {check, where, translation} exactly, in that order before T41's row, their wheres naming actions' minting sites; no other table holds them; their words name no op, ruling or check number", () => {
  const C = AG.ACTION_CATALOGUE_CHECKS;
  /** @type {Array<"NO_SUBJECT" | "MACHINE_CANNOT_SET_PROCEEDING">} */
  const t33 = ["NO_SUBJECT", "MACHINE_CANNOT_SET_PROCEEDING"];
  assert.deepEqual(t33, Object.keys(T33_ROWS));
  for (const code of t33) assert.deepEqual(C[code], T33_ROWS[code], code);
  const keys = Object.keys(C), at = keys.indexOf("SEEKS_REFUSED");
  assert.deepEqual(keys.slice(at - 2, at), Object.keys(T33_ROWS));
  for (const n of ROW_NAMES) if (n !== "ACTION_CATALOGUE_CHECKS")
    for (const code of Object.keys(T33_ROWS)) assert.ok(!(code in AG[n]), `${code} in ${n}`);
  for (const row of Object.values(T33_ROWS)) assert.doesNotMatch(row.translation, /\b(bundle|op=|DEC-|C-\d|ENT-)/, row.check);
});

test("R9 (T45; K2845, K2859): the moved hold rows are retired once actions deleted its copy of the hold code (action-holds' C-149 holds them): C-117.17 PRESSURE_MARKED, .18 PRESSURE_NO_ENTRY, .20 MACHINE_CANNOT_SET_HOLD, .21 HOLD_REFUSED, .23 HOLD_RELEASE_IS_ITS_OWN_ACT, .24 HOLD_PROJECTS_REFUSED, .25 HOLD_ALREADY_RELEASED, and .22 HOLD_NO_LEGAL_MARK; no table holds the code or the number; negative control: the pressure rows actions still mints, C-117.14–.16, stay", () => {
  const C = AG.ACTION_CATALOGUE_CHECKS;
  for (const [code, check] of Object.entries(RETIRED)) for (const n of ROW_NAMES) {
    assert.ok(!(code in AG[n]), `${code} in ${n}`);
    assert.ok(!Object.values(AG[n]).some((r) => r.check === check), `${check} in ${n}`);
  }
  assert.deepEqual([C.MACHINE_CANNOT_MARK_PRESSURE.check, C.PRESSURE_REFUSED.check, C.PRESSURE_NOT_RECEIVED.check], ["C-117.14", "C-117.15", "C-117.16"]);
  const recorded = present(GOLDEN.rows.ACTION_CATALOGUE_CHECKS, "the recorded ACTION_CATALOGUE_CHECKS");
  /** @type {Array<"MACHINE_CANNOT_MARK_PRESSURE" | "PRESSURE_REFUSED" | "PRESSURE_NOT_RECEIVED">} */
  const pressure = ["MACHINE_CANNOT_MARK_PRESSURE", "PRESSURE_REFUSED", "PRESSURE_NOT_RECEIVED"];
  for (const code of pressure) assert.deepEqual(C[code], recorded[code], code);
});

test("R9: every row is held as before the move, number and translation unchanged; C-73.6's where names its new site, C-117.11's names contactNotAMember (K837); C-117.5 is action-clocks', not here; C-117.26–.58 and C-32.21 (R14) are added, C-117.17, .18, .20–.25 retired (T45); C-117.19's translation is the reason's alone (K2849 (4)); C-94.5's translation names none_exists (R13); since T46 twenty-four of C-117.30–.56 translate by words.json (R26)", () => {
  const expected = structuredClone(GOLDEN.rows);
  const catalogue = present(expected.ACTION_CATALOGUE_CHECKS, "ACTION_CATALOGUE_CHECKS");
  delete catalogue.PENDING_CLOCKS_BAD_BEFORE;
  for (const code of Object.keys(RETIRED)) delete catalogue[code];
  Object.assign(catalogue, structuredClone(T33_ROWS), structuredClone(T41_ROWS), structuredClone(ROWS_NOW));
  Object.assign(present(expected.RECORDS_LAW_FENCE_CHECKS, "RECORDS_LAW_FENCE_CHECKS"), structuredClone(R14_ROWS));
  present(catalogue.PREMISE_OVERRIDE_REFUSED, "PREMISE_OVERRIDE_REFUSED").translation = C117_19_NOW;
  present(present(expected.GOVERNING_LAW_CHECKS, "GOVERNING_LAW_CHECKS").RECORDS_LAW_REFUSED, "RECORDS_LAW_REFUSED").where = "src/action-grammar/checks.mjs recordsLawRefusal > is-records-law";
  present(catalogue.CONTACT_NOT_A_MEMBER, "CONTACT_NOT_A_MEMBER").where = "src/actions/index.mjs contactNotAMember > is-contact-member";
  assert.deepEqual(S.rows, expected);
  for (const n of ROW_NAMES) assert.ok(n in AG, n);
});

test("R9 by hand: the rows are exactly C-32.3, .4, .18, .19, .20, .21; C-33.3–.9; C-72.1–.8; C-73.1–.6; C-90.1–.6; C-94.1–.12; C-101.1–.5; C-117.1–.4, .6–.16, .19 and .26–.60 (.17, .18, .20–.25 and .28 retired), each {check, where, translation}", () => {
  /** @param {string} fam @param {number} a @param {number} b @param {number[]} [skip] */
  const range = (fam, a, b, skip = []) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((n) => !skip.includes(n)).map((n) => `${fam}.${n}`);
  const want = ["C-32.3", "C-32.4", "C-32.18", "C-32.19", "C-32.20", "C-32.21", ...range("C-33", 3, 9), ...range("C-72", 1, 8), ...range("C-73", 1, 6),
    ...range("C-90", 1, 6), ...range("C-94", 1, 12), ...range("C-101", 1, 5), ...range("C-117", 1, 60, [5, 17, 18, 20, 21, 22, 23, 24, 25, 28])].sort();
  const rows = ROW_NAMES.flatMap((n) => Object.values(AG[n]));
  assert.deepEqual(rows.map((r) => r.check).sort(), want);
  assert.equal(new Set(rows.map((r) => r.check)).size, rows.length, "no number twice");
  for (const r of rows) {
    assert.deepEqual(Object.keys(r).sort(), ["check", "translation", "where"]);
    /* R28 (T47): the rows whose raising site moved name action-records' file. */
    assert.match(r.where, /^src\/(actions\/index|action-records\/index|action-grammar\/checks)\.mjs \S+ > is-[a-z0-9-]+$/);
    assert.ok(present(r.translation, r.check).length > 20);
  }
});

test("R6, R8 (K899 (1)): text a member reads says record, never bundle: actionBasisFindings' target finding and respondsToEdgeFindings' repair are re-worded, and no row, finding, repair or reading over the corpus holds the word", () => {
  assert.ok(REWORDED.every((was) => !RECORDED.includes(was)), "the recorded answer holds the words the product holds");
  const legs = pushed((f) => AG.actionBasisFindings(DOCS["leg-bad-target"], f)).findings;
  assert.deepEqual(legs.map((x) => x.message), ["basis leg 0 names 'not-an-id', which is not a valid record id"]);
  const refs = pushed((f) => AG.respondsToEdgeFindings(DOCS["refs-bad"], f)).findings;
  for (const x of refs) assert.deepEqual(x.repairs, ["point the edge at the ACTN- record whose correspondence this answers",
    "or use relates_to, which claims nothing about an exchange"]);
  const words = stringsIn({ rows: S.rows, docs: S.docs, scalars: S.scalars, values: S.values });
  const text = words.join("\n");
  assert.doesNotMatch(text, /\bbundles?\b/i);
  for (const was of REWORDED) assert.ok(!text.includes(was), was);
});

test("R10: pure: deeply frozen inputs are read without change, and the same inputs give the same answers", () => {
  /** @template T @param {T} o @returns {T} */
  const freeze = (o) => { if (isMembers(o) || isItems(o)) { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
  for (const [id, fm] of Object.entries(DOCS)) {
    const frozen = freeze(structuredClone(fm));
    const first = overDoc(AG, frozen);
    const entries = isMembers(frozen) && isItems(frozen.correspondence) ? frozen.correspondence : [];
    assert.doesNotThrow(() => {
      AG.checkActionExtension({ fm: frozen, nowMs: NOW }, []);
      AG.actionBasisFindings(frozen, []); AG.correspondenceFindings(frozen, []); AG.counterpartyFindings(frozen, []);
      AG.respondsToEdgeFindings(frozen, []); AG.riskTierHistoryOf(frozen); AG.governingLawsOf(frozen);
      AG.requestLifecycleOf(frozen, TODAY); AG.consequenceState(frozen); AG.recordsLawRefusal(frozen);
      entries.forEach((_, i) => { AG.quoteFindings(entries, i); AG.lifecycleFindings(entries, i); });
    }, id);
    assert.deepEqual(overDoc(AG, frozen), first, id);
    assert.deepEqual(first, answerOf(id), id);
  }
});

test("R10: never throws on a document it cannot read; with nowMs given, the clock is not read", (t) => {
  const junk = [undefined, null, 0, "x", [], {}, { object_type: "action" },
    { object_type: "action", counterparty: 5, correspondence: [null, 5, "x", { direction: {} }], action_basis: "x", clock: [5],
      risk_tier_history: [5], governing_laws: [5], references: [5], consequence: { claim: "impact" } }];
  for (const fm of junk) assert.doesNotThrow(() => {
    AG.checkActionExtension({ fm, nowMs: NOW }, []); AG.actionBasisFindings(fm, []); AG.correspondenceFindings(fm, []);
    AG.counterpartyFindings(fm, []); AG.respondsToEdgeFindings(fm, []); AG.recordsLawFindings(fm, []);
    AG.riskTierHistoryOf(fm); AG.governingLawsOf(fm); AG.requestLifecycleOf(fm, TODAY); AG.consequenceState(fm);
    AG.recordsLawOf(fm); AG.recordsLawRefusal(fm); AG.quoteFindings(fm, 0); AG.lifecycleFindings(fm, 0);
    AG.counterpartyOffice(fm); AG.counterpartyName(fm); AG.addresseeIsOffice(fm); AG.actionKinds(fm);
    AG.clockMovesNotMechanical(fm, fm, TODAY); AG.riskTierState(fm); AG.kindReadsAsWritten(fm); AG.isQuoteEntry(fm);
  }, JSON.stringify(fm));
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2030-01-01T00:00:00Z") });
  const later = overDoc(AG, DOCS["clock-past-due"]);
  t.mock.timers.reset();
  assert.deepEqual(later, answerOf("clock-past-due"));
});

test("R11: no place is named in the module's outward text (rows, findings, readings over the whole corpus); the test profile's kinds are accepted and checked like any other", () => {
  const places = new Set(["Oakland", "Alameda", "California", "CPRA", "Port Ellery", "Marlow"]);
  for (const p of J.list()) { for (const c of p.covers) places.add(c); places.add(p.name); }
  const text = JSON.stringify({ rows: S.rows, docs: S.docs, scalars: S.scalars, says: AG.DUE_UNDETERMINED_SAYS, rfc: AG.RFC_RESPONSE_WINDOW_PRECEDENT });
  for (const p of places) assert.ok(!text.includes(p), `outward text names '${p}'`);
  const unknown = { ...doc("kind-profile"), action_kind: "petition" };
  const kinds = AG.actionKinds(TEST_VIEW);
  assert.deepEqual(audit(unknown, { actionKinds: kinds }).findings.map((x) => x.message), ["action_kind 'petition' is not a kind your team's Civicsmith offers"]);
  for (const k of kinds.filter((x) => !AG.PRODUCT_KINDS.includes(x)))
    assert.deepEqual(audit({ ...doc("clean-other"), action_kind: k }, { actionKinds: kinds }).findings, [], k);
  assert.deepEqual(present(AG.recordsLawRefusal({ ...doc("law-clean"), action_kind: "bylaw_complaint" }), "the bylaw_complaint's refusal").code, "RECORDS_LAW_REFUSED");
});

test("R12: every entity id the module tests (counterparty.entity_id, under every named kind, at the arm and in the audit) is tested by record-grammar's idPattern('ENT'): ENT-2026-10000 is accepted, ENT-2026-999 refused as before, and every finding on the corpus is byte-identical", () => {
  const ENT = present(idPattern("ENT"), "record-grammar's ENT pattern");
  const ids = ["ENT-2026-0001", "ENT-2026-9999", "ENT-2026-10000", "ENT-2026-123456789", "ENT-2026-999", "ENT-2026-0001a",
    "ENT-26-0001", "ENT-2026-", "ent-2026-0001", "REL-2026-0001", "ENT-2026-0001-slug", " ENT-2026-0001 ", "ENT-1", 12345];
  const NAMED = [{ ...blockOf("clean-records-request", "counterparty") }, { state: "named", kind: "press", role: "editor", organisation: "The Paper" },
    { state: "named", kind: "group", role: "chair", organisation: "Neighbours" }, { state: "named", kind: "organisation", role: "director", organisation: "A Fund" }];
  /** @param {Finding} x */
  const isKeyFinding = (x) => x.check === "C-2.10" && /is not a subject registry key/.test(x.message);
  for (const cp of NAMED) for (const id of ids) {
    const fm = { ...doc("clean-records-request"), counterparty: { ...cp, entity_id: id } };
    const want = !ENT.test(String(id).trim());
    const atArm = pushed((f) => AG.counterpartyFindings(fm, f)).findings.filter(isKeyFinding);
    const inAudit = audit(fm).findings.filter(isKeyFinding);
    assert.equal(atArm.length, want ? 1 : 0, `${cp.kind ?? "office"} ${id}`);
    assert.deepEqual(inAudit, atArm, `${cp.kind ?? "office"} ${id}`);
    if (want) assert.deepEqual(atArm[0], { check: "C-2.10", severity: "error", repairable: true,
      message: localize("action-grammar.checks.counterparty_entity_id_string_is", "counterparty.entity_id '{String}' is not a subject registry key (ENT-YYYY-NNNN)", { String: String(id).trim().slice(0, 40) }),
      repairs: ["point entity_id at the office in the subject registry, or omit it: it is optional"] });
  }
  assert.deepEqual(audit({ ...doc("cp-office-explicit"), counterparty: { ...blockOf("cp-office-explicit", "counterparty"), entity_id: "ENT-2026-10000" } }).findings, []);
  assert.equal(audit({ ...doc("cp-office-explicit"), counterparty: { ...blockOf("cp-office-explicit", "counterparty"), entity_id: "ENT-2026-999" } }).findings.filter(isKeyFinding).length, 1);
  for (const id of ["cp-bad-entity", "cp-office-explicit", "cp-legacy-name", "cp-audience-named"]) {
    assert.deepEqual(answerOf(id).counterpartyFindings, recordedOf(id).counterpartyFindings, id);
    assert.deepEqual(answerOf(id).audit, recordedOf(id).audit, id);
  }
});

test("R7 (K1444 (iii)): a pending clock entry is past its date only once the office's local day (ctx.zone, through civil-time) has ended; with no zone, an unknown zone or an unreadable time, no entry is past its date; every other C-11.1 and C-2.10 finding is unchanged", () => {
  const PAST = /silently past-due/;
  const fm = { ...doc("clean-records-request"), clock: [{ text: "reply due", description: "the reply is due", date: "2026-07-01", basis: "the group's stated window", status: "pending" }] };
  /** @param {unknown} zone @param {string} at */
  const past = (zone, at) => audit(fm, { zone, nowMs: Date.parse(at) }).findings.filter((x) => PAST.test(x.message)).length;
  /* 2026-07-02T03:00Z is still 1 July in a zone eight hours behind UTC, and 2 July in UTC and east of it. */
  assert.equal(past("UTC", "2026-07-02T03:00:00Z"), 1);
  assert.equal(past("America/Los_Angeles", "2026-07-02T03:00:00Z"), 0, "the office's day of 1 July has not ended");
  assert.equal(past("America/Los_Angeles", "2026-07-02T06:59:59Z"), 0, "the last second of 1 July there");
  assert.equal(past("America/Los_Angeles", "2026-07-02T07:00:00Z"), 1, "its first instant of 2 July");
  assert.equal(past("Pacific/Kiritimati", "2026-07-01T09:59:59Z"), 0);
  assert.equal(past("Pacific/Kiritimati", "2026-07-01T10:00:00Z"), 1, "a zone fourteen hours ahead ends 1 July at 10:00 UTC");
  assert.equal(past("UTC", "2026-07-01T23:59:59Z"), 0, "an entry is not past on its own day");
  /* R11: the test profile's own zone, as actions hands it in from the view. */
  const testZone = present(TEST_VIEW.time_zone, "the test profile's time_zone").value;
  assert.equal(past(testZone, "2026-07-02T02:59:59Z"), 0, `${testZone}: 1 July has not ended`);
  assert.equal(past(testZone, "2026-07-02T03:00:00Z"), 1, `${testZone}: 1 July has ended`);
  /* No zone: no entry is past its date, never the UTC day. */
  for (const zone of [undefined, null, "", "  ", 5, "Not/AZone"]) assert.equal(past(zone, "2026-08-01T00:00:00Z"), 0, String(zone));
  assert.equal(pushed((f) => AG.checkActionExtension({ fm, nowMs: Number.NaN, zone: "UTC" }, f)).findings.filter((x) => PAST.test(x.message)).length, 0, "an unreadable time");
  assert.equal(pushed((f) => AG.checkActionExtension({ fm, nowMs: 1e300, zone: "UTC" }, f)).findings.length, 0, "never throws");
  /* The rest of C-11.1 is asked with or without a zone. */
  for (const id of ["clock-shape", "clock-date", "clock-basis", "clock-status", "clock-past-due", "cp-missing"]) {
    const withZone = audit(DOCS[id]).findings.filter((x) => !PAST.test(x.message));
    assert.deepEqual(audit(DOCS[id], { zone: undefined }).findings, withZone, id);
  }
  /* A met, overdue or waived entry is never past-due, in any zone. */
  for (const status of ["met", "overdue", "waived"])
    assert.equal(audit({ ...fm, clock: [{ ...fm.clock[0], status }] }, { nowMs: Date.parse("2026-08-01T00:00:00Z") }).findings.length, 0, status);
});

test("R7, R8, R9 (T34-87; DEC-149, K1811): a member reads \"your group's Civicsmith\", never \"this instance\" or \"the plane\": requestLifecycleOf's says (R8), C-2.10's kind finding (R7) and C-101.1 ACTION_KIND_UNKNOWN's translation (R9) are re-worded, and no row, finding, repair or reading over the corpus holds the old names", () => {
  const says = AG.requestLifecycleOf(DOCS["lifecycle-clean"], TODAY).says;
  assert.equal(says, tableWord("action-grammar.checks.each_entry_is_dated_as"));
  assert.deepEqual(audit({ ...doc("clean-other"), action_kind: "petition" }).findings,
    [{ check: "C-2.10", severity: "error", message: "action_kind 'petition' is not a kind your team's Civicsmith offers" }]);
  assert.deepEqual(AG.ACTION_CATALOGUE_CHECKS.ACTION_KIND_UNKNOWN, {
    check: "C-101.1",
    where: "src/actions/index.mjs #writeArms > is-promote-action-kind",
    translation: tableWord("refusal.ACTION_KIND_UNKNOWN"),
  });
  const words = stringsIn({ rows: S.rows, docs: S.docs, scalars: S.scalars, values: S.values });
  const text = words.join("\n");
  assert.doesNotMatch(text, /\b(this|the) (instance|copy|plane)\b/i);
  assert.doesNotMatch(text, /\bthis server\b/i);
});
