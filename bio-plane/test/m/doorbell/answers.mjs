/* doorbell's tests' readers of its answers. Each service answers one of several kinds (an acceptance, or one of its
   refusals); a test reads the kind it expects through one of these, which fails the test, as an assertion, when the
   answer is another kind. They prove nothing of their own: each test that uses them names its requirement. */
import assert from "node:assert/strict";
/** @import { BadArgument, BadCursor, InboxPage, BadStatus, NoSuchKnock, ResolveNoReason, Resolved, PullAnswer, Pulled } from '../../../src/doorbell/index.mjs' */

/**
 * The answer, when it is a refusal (`ok: false`); otherwise the test fails.
 * @template T
 * @param {T} answer
 * @returns {T & {ok: false}}
 */
export function refused(answer) {
  if (isRefusal(answer)) return answer;
  return assert.fail("expected a refusal (ok: false)");
}

/**
 * The answer, when it is an acceptance (`ok: true`); otherwise the test fails.
 * @template T
 * @param {T} answer
 * @returns {T & {ok: true}}
 */
export function accepted(answer) {
  if (isAcceptance(answer)) return answer;
  return assert.fail("expected an acceptance (ok: true)");
}

/**
 * The answer, when its `reason` is `reason`; otherwise the test fails.
 * @template T
 * @template {string} R
 * @param {T} answer
 * @param {R} reason
 * @returns {T & {reason: R}}
 */
export function refusedAs(answer, reason) {
  if (hasReason(answer, reason)) return answer;
  return assert.fail(`expected the refusal ${reason}`);
}

/**
 * @template T
 * @param {T} answer
 * @returns {answer is T & {ok: false}}
 */
function isRefusal(answer) { return typeof answer === "object" && answer !== null && "ok" in answer && answer.ok === false; }
/**
 * @template T
 * @param {T} answer
 * @returns {answer is T & {ok: true}}
 */
function isAcceptance(answer) { return typeof answer === "object" && answer !== null && "ok" in answer && answer.ok === true; }

/**
 * @template T
 * @template {string} R
 * @param {T} answer
 * @param {R} reason
 * @returns {answer is T & {reason: R}}
 */
function hasReason(answer, reason) {
  return typeof answer === "object" && answer !== null && "reason" in answer && answer.reason === reason;
}

/* Each reader below picks one of the module's answers by a member only that answer carries. */

/**
 * The answer, when it is a page of the inbox (R3); otherwise the test fails.
 * @param {BadArgument | BadCursor | InboxPage} answer
 * @returns {InboxPage}
 */
export function paged(answer) {
  if ("inbox" in answer) return answer;
  return assert.fail("expected a page of the inbox");
}

/**
 * The answer, when it is the required-argument refusal (R3); otherwise the test fails.
 * @param {BadArgument | BadCursor | InboxPage} answer
 * @returns {BadArgument}
 */
export function badArgument(answer) {
  if ("argument" in answer) return answer;
  return assert.fail("expected the required-argument refusal");
}

/**
 * The answer, when it is a resolve recorded with its reason (R3); otherwise the test fails.
 * @param {BadStatus | NoSuchKnock | ResolveNoReason | Resolved | Promise<PullAnswer> | PullAnswer} answer
 * @returns {Resolved}
 */
export function resolved(answer) {
  if ("resolve_reason" in answer) return answer;
  return assert.fail("expected a resolve recorded with its reason");
}

/**
 * The answer, when it is `RESOLVE_NO_REASON` (R3, C-118.7); otherwise the test fails.
 * @param {BadStatus | NoSuchKnock | ResolveNoReason | Resolved | Promise<PullAnswer> | PullAnswer} answer
 * @returns {ResolveNoReason}
 */
export function reasonless(answer) {
  if ("maxChars" in answer) return answer;
  return assert.fail("expected RESOLVE_NO_REASON");
}

/**
 * The answer, when it is a knock brought in afresh, with its receipt and document (R13); otherwise the test fails.
 * @param {BadStatus | NoSuchKnock | ResolveNoReason | Resolved | PullAnswer} answer
 * @returns {Pulled}
 */
export function brought(answer) {
  if ("receipt" in answer) return answer;
  return assert.fail("expected a knock brought in, with its receipt");
}
