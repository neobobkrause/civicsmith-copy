/* answers' published fixtures (K4990, K4993, K4995, K5044): what answers answers to a caller that asks for an ask's
   account whose limits cannot be read, or that ends a standing question, made by answers' own code over its test world
   when the test runs and never stored. A user's test takes the answer from here and does not write it by hand. Each is
   called by a test of answers' own, `fixtures.test.mjs`, which checks the real answer. */
import { answersOps } from "../../../src/answers/index.mjs";
import { answersWorld, V } from "./fixture.mjs";

/** @import { AnswersRefusal } from "../../../src/answers/checks.mjs" */
/** @import { PlainRefusal } from "../../../src/answers/index.mjs" */
/** @import { OwnerAnswer } from "../../../src/answers/rules.mjs" */
/** @import { StandingEntry } from "../../../src/answers/standing.mjs" */

/** `askAccount`'s answer (R30): the refusal, the paying account's own answer, or the account and its owner.
 *  @typedef {AnswersRefusal | PlainRefusal | OwnerAnswer | {ok: true, account: OwnerAnswer, owner: string}} AskAccountAnswer */
/** `standingQuestionEnd`'s answer (R16): its refusal with the id asked, or the end.
 *  @typedef {(AnswersRefusal & {id: unknown}) | {ok: true, id: string, already?: true, ended: {at: string | null, by: string | null}}} StandingEndAnswer */
/** `standingQuestionEndSet`'s answer (R34): its refusal, or the end date kept or changed.
 *  @typedef {AnswersRefusal | {ok: true, id: string, ends: string, unchanged: true} | {ok: true, id: string, ends: string, was: string}} StandingEndSetAnswer */
/** `standingQuestions`' answer: the question's id and each end act's answer. @typedef {{id: string, noSuch: StandingEndAnswer,
 *  noSuchEndSet: StandingEndSetAnswer, ending: StandingEndAnswer, ended: StandingEndSetAnswer}} StandingQuestionsFixture */
/** `standingAnswersFor`'s answer (R20). @typedef {{ok: true, entries: StandingEntry[], cursor: number | null}} StandingAnswers */

/** The id of a standing question just set; the set's refusal thrown, `where` naming the fixture.
 *  @param {unknown} q what `standingQuestionSet` answered @param {string} where @returns {string} */
function setId(q, where) {
  if (q && typeof q === "object" && "ok" in q && q.ok && "id" in q && typeof q.id === "string") return q.id;
  throw new Error(`${where}: ${q && typeof q === "object" && "reason" in q ? q.reason : undefined}`);
}

/* `askAccount` for a member served by an account whose paying limits cannot be judged (no `useCheck`): the refusal
   `{ok: false, reason: "LIMITS_UNREADABLE", detail}`, writing nothing (R30). */
/** @param {{member?: string}} [options] @returns {Promise<AskAccountAnswer>} */
export async function limitsUnreadable({ member = "bob" } = {}) {
  const w = answersWorld();
  const set = await w.accounts.accountReferenceSet({ member, kind: "apikey", secret: "sk-fixture-limits", by: V(member) });
  if (!set.ok) throw new Error(`limitsUnreadable: ${set.reason}`);
  w.a.deps.useCheck = null;
  return w.a.askAccount({ member: V(member) });
}

/* The standing questions' refusals, each from `answers`' own act (R16, R34): `noSuch` the end of a question that is not
   the author's (NO_SUCH_STANDING_QUESTION), for `standingQuestionEnd` and for `standingQuestionEndSet`; `ended` the
   end date asked of a question its author ended (STANDING_ENDED); `ending` the end act's own ok answer. */
/** @param {{author?: string, other?: string}} [options] @returns {StandingQuestionsFixture} */
export function standingQuestions({ author = V("bob"), other = V("carol") } = {}) {
  const w = answersWorld();
  const q = w.a.standingQuestionSet({ author, question: "Anything new on the budget?", query: "title:budget",
                                      cadence: "daily", ends: "2026-12-31" });
  const id = setId(q, "standingQuestions");
  const noSuch = w.a.standingQuestionEnd({ id, author: other });
  const noSuchEndSet = w.a.standingQuestionEndSet({ id, ends: "2027-01-31", author: other });
  const ending = w.a.standingQuestionEnd({ id, author });
  const ended = w.a.standingQuestionEndSet({ id, ends: "2027-01-31", author });
  return { id, noSuch, noSuchEndSet, ending, ended };
}

/* `standingAnswersFor` for `member` (R20): one standing question of theirs whose run found `finds` (a document, its text
   and title) while the copy's AI switch was off, so the run is held back (R19: `held_back` `{condition: "switch_off",
   switch: "copy"}`) and its entry carries no answer. Made by answers' own acts: the question set by `member`, a first run
   (it finds nothing), the document captured, the switch turned off by an administrator, then the run that finds it. */
/** @param {{member?: string, finds?: string}} [options] @returns {Promise<StandingAnswers>} */
export async function standingAnswersHeldBack({ member = "bob", finds = "Budget held" } = {}) {
  const w = answersWorld();
  const author = V(member);
  const q = w.a.standingQuestionSet({ author, question: "Anything new on the budget?", query: "title:budget",
                                      cadence: "daily", ends: "2026-12-31" });
  const id = setId(q, "standingAnswersHeldBack");
  await w.a.standingTick(w.clock.now);
  w.document(finds, { title: `Budget ${finds}` });
  const off = w.a.standingAiSwitch({ on: false, by: V("alice") });
  if (!off.ok) throw new Error(`standingAnswersHeldBack: ${JSON.stringify(off)}`);
  w.at("2026-10-06T15:00:00.000Z");
  const run = (await w.a.standingTick(w.clock.now)).ran.find((x) => x.id === id);
  if (!run || run.new_found !== true) throw new Error(`standingAnswersHeldBack: the run found nothing: ${JSON.stringify(run)}`);
  return w.a.standingAnswersFor({ member: author });
}

/* `ruleservicesstate` (R7; K5131) as a member reads it: `{ok: true, on}`. A fresh team's rule services are off (K1505 (14));
   `on: true` is the state after the administrator's switch, made by answers' own act. */
/** @param {{on?: boolean}} [options] @returns {{ok: true, on: boolean}} */
export function ruleServicesState({ on = false } = {}) {
  const w = answersWorld({ rules: false });
  const url = (/** @type {string} */ viewer) => new URL(`https://plane.test/?${new URLSearchParams({ viewer })}`);
  /** One arm of the ops map, run (a missing arm throws as calling it would). @param {string} op @param {string} viewer @param {unknown} body @returns {unknown} */
  const arm = (op, viewer, body) => {
    const f = answersOps(w.a, url(viewer), body)[op];
    if (!f) throw new TypeError(`answersOps(...).${op} is not a function`);
    return f();
  };
  if (on) {
    const sw = arm("ruleservicesswitch", V("alice"), { on: true });
    if (!sw || typeof sw !== "object" || !("ok" in sw) || !sw.ok)
      throw new Error(`ruleServicesState: ${sw && typeof sw === "object" && "reason" in sw ? sw.reason : undefined}`);
  }
  /* the ops map answers `unknown`; this arm answers `ruleServicesState()`, `{ok: true, on: boolean}` */
  return /** @type {{ok: true, on: boolean}} */ (arm("ruleservicesstate", V("bob"), {}));
}
