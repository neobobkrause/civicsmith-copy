import { word } from "../../../bio-plane/src/setup-words/index.mjs";

/* The installer's way to Cloudflare's management API (R66; F4, F6): one request function that waits out a slow, rate-limited
 * (429) or transiently failed (5xx or no answer) reply, backing off within one stated bound and drawing each wait; an
 * expired or revoked permission (401) ends the run asking for the founder's approval again (F6, R71), and a reply that
 * never comes right within the bound is a lasting failure, named as one.
 *
 * Waits are counted in NOMINAL seconds (the delays asked for), not read from a clock, so they are the same in a test that
 * makes every timer immediate and on the platform. */

/**
 * A JSON value as the management API answers it: what this module reads from its own fetch (R2).
 * @typedef {null | boolean | number | string | JsonList | JsonObject} JsonValue
 */
/** @typedef {Array<JsonValue>} JsonList */
/**
 * One JSON object of an answer.
 * @typedef {{ [key: string]: JsonValue }} JsonObject
 */
/**
 * What one call answers: the reply's `result`, absent where the reply states none.
 * @typedef {JsonValue | undefined} CfAnswer
 */
/**
 * What a wait is drawn through: told the nominal seconds waited so far and the bound, before each wait.
 * @typedef {(waited: number, bound: number) => void | Promise<void>} OnWait
 */
/**
 * What one call to the management API carries. `idem` marks a POST that is safe to repeat; the rest is handed to the request.
 * @typedef {Object} CallInit
 * @property {string} [method] absent is GET
 * @property {string | FormData} [body]
 * @property {Record<string, string>} [headers] laid over the bearer and the JSON content type
 * @property {boolean} [idem]
 */
/**
 * The call bound to one run's permission and one account (`apiOf`): `path` follows `/accounts/<id>`.
 * @typedef {(path: string, init?: CallInit) => Promise<CfAnswer>} AccountCall
 */
/**
 * What a failed call carries, as this module's errors set it and as the patient wait reads a failure back: the HTTP status,
 * the API's code, a 429's Retry-After in seconds, and the marks `network` (no answer), `final` (not to be repeated),
 * `approveAgain` and `lasting`.
 * @typedef {Object} Failure
 * @property {string} [message]
 * @property {number | undefined} [status]
 * @property {number | undefined} [code]
 * @property {number | undefined} [retryAfter]
 * @property {boolean} [network]
 * @property {boolean} [final]
 * @property {boolean} [approveAgain]
 * @property {boolean} [lasting]
 */
/**
 * The body of a management API reply, as this module reads its own fetch (R2).
 * @typedef {Object} Reply
 * @property {boolean} [success]
 * @property {JsonValue} [result]
 * @property {{ message?: string, code?: number }[]} [errors]
 */

/* R66: the bound `screen.install.progress.retrying` states in minutes. The word list gives none; the job proposes it from the
   measures of install-situations.md (S5, S8: a cold address answered after 6.7 s once and "a few minutes" otherwise; a
   fresh Worker's first start missed 30 s) and BOB sets it. */
/** @type {number} */
export const WAIT_BOUND_MINUTES = 5;
const BACKOFF_FIRST_S = 2, BACKOFF_CAP_S = 30;

/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
export const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

/* A failure as this module reads it back: its own errors, and what a caller's own call throws through `patiently` (R2: a value
   its own code catches, read for its marks). */
/** @param {unknown} e @returns {Failure} */
const failureOfCaught = (e) => /** @type {Failure} */ (e);

/**
 * The request failed in a way that waiting can mend: a rate limit, a server error, or no answer at all.
 * @param {unknown} e what a call threw
 * @returns {boolean}
 */
export const transient = (e) => {
  const f = failureOfCaught(e);
  return !!f && !f.final && (f.status === 429 || (f.status ?? 0) >= 500 || f.network === true);
};

export class Lasting extends Error {
  /** @param {Failure} cause the failure that waiting did not mend */
  constructor(cause) {
    super(cause.message);
    /** @type {true} */
    this.lasting = true;
    /** @type {Failure} */
    this.cause = cause;
    /** @type {number | undefined} */
    this.status = cause.status;
    /** @type {number | undefined} */
    this.code = cause.code;
  }
}
export class ApproveAgain extends Error {
  constructor() {
    super(word("screen.install.approveagain"));
    /** @type {true} */
    this.approveAgain = true;
  }
}

/* A run's connection to Cloudflare: the access token (in this object only, held for the seconds the run takes) and what a
   wait is drawn through. `bearer` is read only where a request is made. */
export class Session {
  #token;
  /**
   * @param {string} token
   * @param {OnWait | null} [onWait]
   */
  constructor(token, onWait = null) {
    this.#token = token;
    /** @type {OnWait | null} */
    this.onWait = onWait;
  }
  /** @returns {string} */
  get bearer() { return "Bearer " + this.#token; }
  /** @returns {string} */
  toString() { return "[session]"; }
}

/**
 * Waits for `fn` to succeed while its failures are transient, nominal bound `minutes`. `onWait(waitedS, boundS)` is told
 * before each wait. A failure that is not transient throws as it is; one still transient at the bound throws Lasting.
 * @template T
 * @param {() => Promise<T>} fn
 * @param {{ onWait?: OnWait | null, minutes?: number }} [opts]
 * @returns {Promise<T>}
 * @throws {Lasting} when the failure is still transient at the bound
 */
export async function patiently(fn, { onWait = null, minutes = WAIT_BOUND_MINUTES } = {}) {
  const bound = minutes * 60;
  let waited = 0, delay = BACKOFF_FIRST_S;
  for (;;) {
    try { return await fn(); }
    catch (e) {
      const f = failureOfCaught(e);
      if (f && f.approveAgain) throw e;
      if (!transient(e)) throw e;
      if (waited >= bound) throw new Lasting(f);
      if (onWait) await onWait(waited, bound);
      const after = f.retryAfter;
      const wait = Math.max(delay, Math.min(after !== undefined && Number.isFinite(after) ? after : 0, bound));
      await sleep(wait * 1000);
      waited += wait; delay = Math.min(delay * 2, BACKOFF_CAP_S);
    }
  }
}

const IDEMPOTENT = new Set(["GET", "PUT", "DELETE", "HEAD"]);

/* What a reply that is not a success says, as the error every caller sees: the API's first message (else `HTTP <status>`), its
   code and status; a 429's Retry-After (F4); a 401 as ApproveAgain carrying the API's code too (a Free account's Containers answer, 401 / 1000, is told from an expired
   permission by it), never retried. */
/**
 * @param {Response} r
 * @param {Reply} [j]
 * @returns {(Error & Failure) | (ApproveAgain & { status: number, code: number | undefined, apiMessage: string })}
 */
function failureOf(r, j = {}) {
  /** @type {Error & Failure} */
  const e = new Error(j.errors?.[0]?.message || `HTTP ${r.status}`);
  e.code = j.errors?.[0]?.code;
  e.status = r.status;
  if (r.status === 429) { const after = Number(r.headers.get("retry-after")); if (Number.isFinite(after) && after > 0) e.retryAfter = after; }
  if (r.status === 401) return Object.assign(new ApproveAgain(), { status: 401, code: e.code, apiMessage: e.message });
  return e;
}
/** @param {unknown} e @returns {Error & { network: boolean }} */
const networkError = (e) => {
  const f = failureOfCaught(e);
  return Object.assign(new Error(String(f && f.message || e)), { network: true });
};

/**
 * One request: the caller's method and body, and the headers: the bearer, the JSON content type unless the body is a form,
 * and the caller's own over both.
 * @param {Session} session
 * @param {string | undefined} method
 * @param {string | FormData | undefined} body
 * @param {Record<string, string> | undefined} own the caller's headers
 * @param {boolean} json
 * @returns {{ headers: Record<string, string>, method?: string, body?: string | FormData }}
 */
function requestOf(session, method, body, own, json) {
  /** @type {Record<string, string>} */
  const headers = { authorization: session.bearer };
  if (json) headers["content-type"] = "application/json";
  for (const [k, v] of Object.entries(own || {})) headers[k] = v;
  /** @type {{ headers: Record<string, string>, method?: string, body?: string | FormData }} */
  const req = { headers };
  if (method !== undefined) req.method = method;
  if (body !== undefined) req.body = body;
  return req;
}

/**
 * One Cloudflare API call; `init.idem` marks a POST that is safe to repeat.
 * @param {Session} session
 * @param {string} path
 * @param {CallInit | undefined} init
 * @param {string} base
 * @returns {Promise<CfAnswer>}
 * @throws {ApproveAgain} on a 401, never retried
 * @throws {Lasting} when waiting did not mend a transient failure within the bound
 * @throws {Error} any other refusal, carrying the API's first message, `code` and `status`
 */
export async function cfCall(session, path, init = {}, base) {
  const { idem = false, ...rest } = init;
  const method = (rest.method || "GET").toUpperCase();
  const attempt = async () => {
    let r;
    try {
      r = await fetch(base + path, requestOf(session, rest.method, rest.body, rest.headers, !(rest.body instanceof FormData)));
    } catch (e) { throw networkError(e); }
    const j = /** @type {Reply} */ (await r.json().catch(() => ({})));
    if (!r.ok || j.success === false) throw failureOf(r, j);
    return j.result;
  };
  const retryable = IDEMPOTENT.has(method) || idem;
  return patiently(async () => {
    try { return await attempt(); }
    catch (e) {
      /* A POST that is not safe to repeat is repeated only when the platform said it did nothing (429). */
      const f = failureOfCaught(e);
      if (!retryable && f.status !== 429) f.final = true;
      throw e;
    }
  }, { onWait: session.onWait });
}

/**
 * A read whose answer is not JSON (a script's bytes): one GET to the management API, waited on as `cfCall` waits (429, 5xx and no
 * answer back off; a 401 is ApproveAgain), answering the Response when it is ok. Any other refusal answers null.
 * @param {Session} session
 * @param {string} path
 * @param {CallInit} [init]
 * @param {string} [base]
 * @returns {Promise<Response | null>}
 * @throws {ApproveAgain} on a 401
 */
export async function cfRaw(session, path, init = {}, base = CF_API) {
  try {
    return await patiently(async () => {
      let r;
      try { r = await fetch(base + path, requestOf(session, init.method, init.body, init.headers, false)); }
      catch (e) { throw networkError(e); }
      if (r.ok) return r;
      const e = failureOf(r);
      if (e.approveAgain || r.status === 429 || r.status >= 500) throw e;
      return null;
    }, { onWait: session.onWait });
  } catch (e) { if (failureOfCaught(e)?.approveAgain) throw e; return null; }
}

/* Where the management API is, and where a release is kept (the installer's `CFG` reads these back). */
/** @type {string} */
export const CF_API = "https://api.cloudflare.com/client/v4";
/* Public releases: two committed files in the repo's release/ folder on main, readable without any API token or rate limit. */
/** @type {string} */
export const RELEASE_LATEST = "https://raw.githubusercontent.com/believeinoakland/bio/main/release";
/**
 * R61: where the parts of a release other than the newest are kept, the release's own tag.
 * @param {string} version
 * @returns {string}
 */
export const RELEASE_TAGGED = (version) => `https://raw.githubusercontent.com/believeinoakland/bio/v${version}/release`;

/**
 * R66 (F4), R71 (F6): a slow, rate-limited or transiently failed answer is waited out within the stated bound; a permission
 * that has expired ends the run asking for approval again. `token` is the run's Session (cfx.mjs).
 * @param {Session} token
 * @param {string} path
 * @param {CallInit} [init]
 * @returns {Promise<CfAnswer>}
 */
const cf = (token, path, init = {}) => cfCall(token, path, init, CF_API);
/**
 * The call bound to one account, the form account.mjs takes.
 * @param {Session} token
 * @param {string} acct the account's id
 * @returns {AccountCall}
 */
const apiOf = (token, acct) => (path, init) => cf(token, `/accounts/${acct}${path}`, init);
/**
 * What waiting could not mend, and what asks for approval again, pass the catches of a step untouched.
 * @param {unknown} e what a call threw
 * @returns {boolean}
 */
const special = (e) => { const f = failureOfCaught(e); return !!f && (f.approveAgain === true || f.lasting === true); };
/**
 * A read the run can do without (the deployment to put back, a worker's presence for one binding): only a permission that has
 * expired stops it; a failure that never mended is "not known".
 * @param {unknown} e what a call threw
 * @returns {boolean}
 */
const approve = (e) => { const f = failureOfCaught(e); return !!f && f.approveAgain === true; };
export { cf, apiOf, special, approve };
