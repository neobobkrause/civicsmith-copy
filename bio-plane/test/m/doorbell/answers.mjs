/* doorbell's tests' readers of its answers. Each service answers one of several kinds (an acceptance, or one of its
   refusals); a test reads the kind it expects through one of these, which fails the test, as an assertion, when the
   answer is another kind. They prove nothing of their own: each test that uses them names its requirement. */
import assert from "node:assert/strict";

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
