/* agent-worker — ITS ANSWERS, AS THE CALLERS THAT SEND IT A REQUEST READ THEM.
 *
 * Every route of this member answers a JSON object: `POST /run` (R28, or its refusals), `POST /ask` (each line of its
 * answer), `POST /draft`, `POST /transcribe` and `POST /signin`. A refusal of its own is `{ok: false, reason, code,
 * detail, worker: "agent-worker", …extra}` with `reason` equal to `code` (Provides, Terms); a refusal passed on from the
 * plane is relayed unchanged (R43); and `/signin` relays the member's runner's own object, carrying the request's
 * `trace` (`agent-worker-routes` R83, R84). So no field beyond these is promised of every answer, and each field is
 * stated as the JSON value it is.
 *
 * A caller in another module reads this member's answer only through these readers (the coding standard's R2): the
 * answer arrives over the service binding as a parsed value of no stated kind, and is handed back stated, unchanged, or
 * `null` where it is not such an answer. They change nothing at run time: this member's own routes do not call them.
 */

/**
 * A JSON value, as this member's answers carry it.
 * @typedef {null | boolean | number | string | AnswerList | AnswerObject} AnswerValue
 */
/** A JSON list of this member's answers. @typedef {AnswerValue[]} AnswerList */
/** A JSON object of this member's answers. @typedef {{[field: string]: AnswerValue | undefined}} AnswerObject */
/**
 * An answer of this member on any route: a JSON object (above). Its own refusals carry `ok`, `reason`, `code`,
 * `detail` and `worker`; an answer it relays carries what its sender wrote.
 * @typedef {AnswerObject} WorkerAnswer
 */
/**
 * `POST /signin`'s answer: a JSON object that always carries the request's `trace` (its own refusals and every
 * runner answer it relays, `agent-worker-routes` R83, R84).
 * @typedef {{trace: string, [field: string]: AnswerValue | undefined}} SigninAnswer
 */

/** A list. @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** A plain object: not a list, nor a host object (a `Map`, a `Date`), as `JSON.parse` makes one.
 *  @param {unknown} v @returns {v is {[field: string]: unknown}} */
const isPlain = (v) => typeof v === "object" && v !== null && !isList(v)
  && Object.prototype.toString.call(v) === "[object Object]";

/** Whether `v` is a JSON value: what `JSON.parse` can hand back. @param {unknown} v @returns {v is AnswerValue} */
function isAnswerValue(v) {
  if (v === null || typeof v === "boolean" || typeof v === "string") return true;
  if (typeof v === "number") return Number.isFinite(v);
  if (isList(v)) return v.every(isAnswerValue);
  return isPlain(v) && Object.values(v).every(isAnswerValue);
}

/**
 * This member's answer on any route, read from its parsed body (`await res.json()`, or one line of `/ask`'s answer
 * parsed): the same value, stated, or `null` when it is not a JSON object.
 * @param {unknown} body
 * @returns {WorkerAnswer | null}
 */
export function answerOf(body) {
  return isPlain(body) && isAnswerValue(body) ? body : null;
}

/**
 * `POST /signin`'s answer, read from its parsed body: its fields, stated, or `null` when it is not a JSON object
 * carrying a `trace` string.
 * @param {unknown} body
 * @returns {SigninAnswer | null}
 */
export function signinAnswerOf(body) {
  const answer = answerOf(body);
  if (answer === null) return null;
  const { trace } = answer;
  return typeof trace === "string" ? { ...answer, trace } : null;
}
