/* acquisition — THE KEYED-SERVICE FETCH PATH (R36, R37; T33-21, K1449). Keyless public sources are the default; a keyed
 * outside service is built into every copy, OFF by default, and switched on by a group with its OWN key (credentials
 * R29). No vendor key is ever required (D201): with the service off, each act answers credentials' own refusal and the
 * caller goes on without it. A paid account is not a keyed service, and no daemon uses one (K1449).
 *
 * The key is read at the moment of the call through the credentials instance the caller hands in (`store.credentials`,
 * its `keyedServiceFor`), as the store's other services are reached; it rides one request to the service's own host,
 * redirects are never followed with it, and no answer, error or log of this file carries it (as R23 keeps a member's
 * credential out of every answer).
 *
 * Every refusal is an answer `{ok: false, reason, ...}`, never a throw. */
import { isPublicHttpsLocator, isMachineIdentity } from "../record-grammar/index.mjs";
import { governedFetch as hostGovernedFetch } from "../host-governor/index.mjs";
import { civicsmithUserAgent, ARCHIVE_CHECKS } from "./checks.mjs";
import { isOwnHost } from "../capture-sources/own-hosts.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { AdmitAsk, AdmitAnswer, ReportAsk, ReportAnswer } from '../host-governor/index.mjs' */

/**
 * What credentials' `keyedServiceFor` answers, as this file reads it: the key on `ok: true`; a refusal (`ok: false`)
 * is handed on whole, with whatever else it carries; anything else reads as the service off.
 * @typedef {{readonly ok: true, readonly key?: unknown} | {readonly ok: false, readonly reason?: string | undefined} | null | undefined} KeyedServiceAnswer
 */
/**
 * Credentials R29's instance, as this file asks it for a service's key.
 * @typedef {Object} KeyedCredentials
 * @property {(asked: {service: string}) => Promise<KeyedServiceAnswer> | KeyedServiceAnswer} keyedServiceFor
 */
/**
 * The members of the store handed in that this file reads, each optional where the code checks for it.
 * @typedef {Object} KeyedStore
 * @property {KeyedCredentials | {readonly keyedServiceFor?: null | undefined} | null | undefined} [credentials] credentials R29's instance, asked for the key at the moment of the call
 * @property {unknown} [ownHosts] the group's own hosts (capture-sources R65), used when it is an array and the caller names none
 * @property {{readonly VERSION?: unknown, readonly INSTANCE_NAME?: unknown} | null | undefined} [env] the agent's version and instance name (R9)
 * @property {{readonly governorAdmit: (q: AdmitAsk) => AdmitAnswer | null | Promise<AdmitAnswer | null>, readonly governorReport: (q: ReportAsk) => ReportAnswer | null | Promise<ReportAnswer | null>} | null | undefined} [governor] the per-host governor (host-governor R1–R10)
 */
/**
 * A request `keyedFetch` is asked to send; each member is checked before anything is sent.
 * @typedef {Object} KeyedRequest
 * @property {unknown} [url] a public https locator on the service's own host
 * @property {unknown} [method] `GET` (absent) or `POST`
 * @property {unknown} [form] a flat object of strings, sent form-encoded
 */
/**
 * A refusal of this file's own: `reason` and what happened, with the members its arm states.
 * @typedef {Object} KeyedRefusal
 * @property {false} ok
 * @property {string} reason
 * @property {string} detail
 * @property {string | null} [service]
 * @property {string} [code]
 * @property {string} [check]
 * @property {string} [translation]
 * @property {string | null} [host]
 * @property {number} [retry_in_ms]
 * @property {number} [max]
 * @property {number} [length]
 * @property {undefined} [status]
 * @property {undefined} [text]
 * @property {undefined} [retry_after]
 */
/**
 * The members a refusal may carry beside `reason` and `detail`.
 * @typedef {Object} RefusalExtra
 * @property {string | null} [service]
 * @property {string} [code]
 * @property {string} [check]
 * @property {string} [translation]
 * @property {string | null} [host]
 * @property {number} [retry_in_ms]
 * @property {number} [max]
 * @property {number} [length]
 */
/**
 * Credentials' own refusal, handed on whole with the service named; its other members are credentials'.
 * @typedef {{readonly ok: false, readonly reason?: string | undefined, service: string, status?: undefined, text?: undefined, retry_after?: undefined}} PassedRefusal
 */
/**
 * The service answered outside 2xx.
 * @typedef {Object} SourceRefused
 * @property {false} ok
 * @property {"SOURCE_REFUSED"} reason
 * @property {string} service
 * @property {number} status
 * @property {string | null} content_type
 * @property {string | null} retry_after
 * @property {string} text at most 2,000 characters of the answer
 * @property {string} detail
 */
/**
 * The service answered 2xx.
 * @typedef {Object} KeyedFetched
 * @property {true} ok
 * @property {string} service
 * @property {number} status
 * @property {string | null} content_type
 * @property {string | null} retry_after
 * @property {string} text
 */
/** @typedef {KeyedFetched | SourceRefused | KeyedRefusal | PassedRefusal} KeyedAnswer */
/**
 * A keyed service: its one host, and how its key rides a request.
 * @typedef {Object} KeyedService
 * @property {string} host
 * @property {(key: string) => string} authorization
 */
/** The names of the keyed services this copy speaks to. @typedef {"courtlistener"} KeyedServiceName */
/**
 * What the host governor answers, as this file reads it: refused, or the service's response.
 * @typedef {{readonly refusedByGovernor?: undefined, readonly reason?: undefined, readonly retry_in_ms?: number, readonly res: KeyedResponse} | {readonly refusedByGovernor: true, readonly reason: string, readonly retry_in_ms: number, readonly res?: undefined}} GovernedAnswer
 */
/**
 * A response body's reader, as `readBounded` reads it.
 * @typedef {Object} BodyReader
 * @property {() => Promise<{done: true, value?: undefined} | {done: false, value: Uint8Array}>} read
 * @property {() => Promise<unknown>} cancel
 */
/**
 * A fetched answer, as this file reads it: its status, headers and body.
 * @typedef {Object} KeyedResponse
 * @property {number} status
 * @property {{readonly get: (name: string) => string | null} | null} [headers]
 * @property {{readonly getReader?: (() => BodyReader) | null | undefined} | null} [body]
 */
/**
 * The service's answer read within the bound: its text, or `oversize` past the bound, or `failed` when it broke off.
 * @typedef {{text: string, oversize?: undefined, failed?: undefined} | {oversize: true, text?: undefined, failed?: undefined} | {failed: true, text?: undefined, oversize?: undefined}} BoundedText
 */

/* R36: each keyed service this copy can speak to: its one host, and how its key rides a request. The names are
   credentials' `KEYED_SERVICES` (its R29); a service that this table and credentials do not both know is not
   reached. CourtListener's form is its own documentation's (v4 REST: `Authorization: Token <key>`). */
/** @type {Readonly<{courtlistener: Readonly<KeyedService>}>} */
const SERVICES = Object.freeze({
  courtlistener: Object.freeze({ host: "www.courtlistener.com", authorization: (/** @type {string} */ key) => `Token ${key}` }),
});
/** Each keyed service's one host, by its name. @type {Readonly<{[name: string]: string}>} */
export const KEYED_SERVICE_HOSTS = Object.freeze(Object.fromEntries(Object.entries(SERVICES).map(([k, v]) => [k, v.host])));

/* R36: the most of a keyed service's answer this path reads. Chosen, not measured: a citation lookup over 64,000
   characters answers well under it. */
const KEYED_ANSWER_MAX = 8 * 1024 * 1024;

/** @param {string} reason @param {string} detail @param {RefusalExtra} [extra] @returns {KeyedRefusal} */
const refuse = (reason, detail, extra = {}) => ({ ok: false, reason, ...extra, detail });
/** @param {string} u @returns {string | null} */
const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return null; } };
/** @param {unknown} name @returns {name is KeyedServiceName} */
const isServiceName = (name) => typeof name === "string" && Object.prototype.hasOwnProperty.call(SERVICES, name);
/** @param {unknown} form @returns {form is {readonly [field: string]: string}} */
const isFlatForm = (form) => typeof form === "object" && form !== null && !Object.values(form).some((v) => typeof v !== "string");

/* The service's answer, read as text within the bound; `{oversize}` past it, `{failed}` when the stream breaks. */
/** @param {KeyedResponse | null | undefined} res @param {number} [max] @returns {Promise<BoundedText>} */
async function readBounded(res, max = KEYED_ANSWER_MAX) {
  const reader = res && res.body && res.body.getReader ? res.body.getReader() : null;
  if (!reader) return { text: "" };
  /** @type {Uint8Array[]} */
  const chunks = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > max) { try { await reader.cancel(); } catch { /* the service may already be gone */ } return { oversize: true }; }
      chunks.push(value);
    }
  } catch { return { failed: true }; }
  const all = new Uint8Array(bytes);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.length; }
  return { text: new TextDecoder("utf-8", { fatal: false }).decode(all) };
}

/** R36: `keyedFetch(store, {service, request, purpose, viewer})` fetches `request` (`{url, method, form}`: a public
 *  https locator on the service's own host, `GET` or `POST`, `form` a flat object of strings sent as
 *  `application/x-www-form-urlencoded`) under the group's own key for `service`, read now from
 *  `store.credentials.keyedServiceFor({service})`. Off, or with no key held, or with no credentials handed in, it
 *  answers credentials' refusal (`KEYED_SERVICE_OFF`) and fetches nothing. A machine viewer (a daemon, a token) is
 *  refused `NOT_PERMITTED`: no daemon uses a keyed service (K1449). The request goes through the host governor under
 *  R9's agent naming `purpose`; a redirect is answered, never followed. Answers `{ok: true, service, status, text,
 *  content_type, retry_after}` for a 2xx, else `{ok: false, reason: "SOURCE_REFUSED", status, text}`; the key is in
 *  none of them.
 *  @param {KeyedStore | null | undefined} store
 *  @param {{service?: unknown, request?: KeyedRequest | null | undefined, purpose?: unknown, viewer?: unknown, ownHosts?: unknown}} [asked]
 *  @returns {Promise<KeyedAnswer>} */
export async function keyedFetch(store, { service = null, request = null, purpose = "keyed-service", viewer = undefined, ownHosts = null } = {}) {
  if (!isServiceName(service))
    return refuse("UNKNOWN_KEYED_SERVICE", localize("acquisition.keyed.the_keyed_services_your_teams", "the keyed services your team's Civicsmith speaks to are {keys}; nothing was fetched", { keys: String(Object.keys(SERVICES).join(", ")) }),
                  { service: typeof service === "string" ? service.slice(0, 40) : null });
  const svc = SERVICES[service];
  /* K1449: never one a daemon uses. An act with no viewer named is the in-plane caller's own; a machine's is refused. */
  if (viewer !== undefined && viewer !== null && isMachineIdentity(viewer))
    return refuse("NOT_PERMITTED", localize("acquisition.keyed.a_keyed_outside_service", "a keyed outside service is used for a member's or an operator's act, never by a machine credential or the daemon; nothing was fetched"), { service });
  const r = request && typeof request === "object" ? request : {};
  const method = r.method === undefined ? "GET" : r.method;
  /* R28's fence and the key's: a public locator, on the service's own host and no other. */
  if (typeof r.url !== "string" || !isPublicHttpsLocator(r.url) || hostOf(r.url) !== svc.host || (method !== "GET" && method !== "POST")
      || (r.form != null && !isFlatForm(r.form)))
    return refuse("BAD_KEYED_REQUEST", localize("acquisition.keyed.a_keyed_request_is_a", "a keyed request is a GET or POST of a public https address on {host}, its form a flat set of strings; nothing was fetched", { host: String(svc.host) }), { service });
  /* DEC-49 REGION is-own-host
     R42 (F16): never to one of the group's own hosts (capture-sources R65), the caller's list or the store's. */
  const own = Array.isArray(ownHosts) ? ownHosts : store && Array.isArray(store.ownHosts) ? store.ownHosts : null;
  if (own && isOwnHost(hostOf(r.url), own)) {
    const row = ARCHIVE_CHECKS.OWN_HOST_REFUSED;
    return refuse("OWN_HOST_REFUSED", localize("acquisition.keyed.hostof_is_one_of_your", "{hostOf} is one of your team's own hosts; nothing was fetched", { hostOf: String(hostOf(r.url)) }),
                  { code: "OWN_HOST_REFUSED", check: row.check, translation: row.translation, service, host: hostOf(r.url) });
  }
  /* END DEC-49 REGION is-own-host */
  /* The key, read at the moment of the call (credentials R29); any refusal is credentials' own, passed on whole. */
  const creds = store && store.credentials && typeof store.credentials.keyedServiceFor === "function" ? store.credentials : null;
  /** @type {KeyedServiceAnswer} */
  let k = null;
  try { k = creds ? await creds.keyedServiceFor({ service }) : null; } catch { k = null; }
  if (!k || k.ok !== true || typeof k.key !== "string" || !k.key) {
    if (k && k.ok === false) return { ...k, service };
    return refuse("KEYED_SERVICE_OFF", localize("acquisition.keyed.the_team_s_key_for", "the team's key for this service is off or not held; the caller goes on without it"),
                  { code: "KEYED_SERVICE_OFF", service });
  }
  const key = k.key;
  /** @type {{readonly VERSION?: unknown, readonly INSTANCE_NAME?: unknown}} */
  const env = (store && store.env) || {};
  const g = store && store.governor;
  /** @type {GovernedAnswer} */
  let out;
  try {
    out = await hostGovernedFetch(r.url, {
      userAgent: civicsmithUserAgent(env.VERSION || "0.0.0", env.INSTANCE_NAME || "unnamed", purpose),
      governor: g ? { admit: (q) => g.governorAdmit(q), report: (q) => g.governorReport(q) } : null,
      /* the key rides THIS request only, to the service's own host, and a redirect is the answer */
      fetch: (u, init) => fetch(u, { ...init, method, redirect: "manual",
        headers: { ...(init.headers || {}), authorization: svc.authorization(key), accept: "application/json",
                   ...(r.form ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
        ...(r.form ? { body: new URLSearchParams(r.form).toString() } : {}) }) });
  } catch {
    /* as R23: a thrown fetch's message can carry what rode the request, so none is carried */
    return refuse("FETCH_FAILED", localize("acquisition.keyed.the_request_to_the_service", "the request to the service did not complete; its error is not carried because the team's key rode it"), { service });
  }
  if (out.refusedByGovernor)
    return refuse("HOST_COOLING_OFF", localize("acquisition.keyed.the_per_host_governor_is", "the per-host governor is holding requests to {host} ({reason})", { host: String(svc.host), reason: String(out.reason) }),
                  { service, retry_in_ms: out.retry_in_ms || 0 });
  const res = out.res;
  const body = await readBounded(res);
  if (body.failed) return refuse("FETCH_FAILED", localize("acquisition.keyed.the_service_s_answer_broke", "the service's answer broke off while it was read"), { service });
  if (body.oversize) return refuse("TOO_LARGE", localize("acquisition.keyed.the_services_answer_is_over", "the service's answer is over {KEYED_ANSWER_MAX} bytes; it was not read", { KEYED_ANSWER_MAX: String(KEYED_ANSWER_MAX) }), { service });
  const contentType = ((res.headers && res.headers.get("content-type")) || "").split(";")[0].trim().toLowerCase() || null;
  const retryAfter = (res.headers && res.headers.get("retry-after")) || null;
  if (!(res.status >= 200 && res.status < 300))
    return { ok: false, reason: "SOURCE_REFUSED", service, status: res.status, content_type: contentType, retry_after: retryAfter,
             text: body.text.slice(0, 2000), detail: localize("acquisition.keyed.the_service_answered_status", "the service answered {status}", { status: String(res.status) }) };
  return { ok: true, service, status: res.status, content_type: contentType, retry_after: retryAfter, text: body.text };
}

/* R37: CourtListener's Citation Lookup (v4), as its documentation states it: a POST of `text`, at most 64,000
   characters a request, looking up at most 250 citations a request and 60 a minute, a throttled request answered 429
   with `wait_until`. */
export const CITATION_LOOKUP_URL = "https://www.courtlistener.com/api/rest/v4/citation-lookup/";
export const CITATION_TEXT_MAX = 64000;
const SITE = "https://www.courtlistener.com";
/* Each citation's `status`, as the service defines it, in words. */
/** @type {Readonly<{[status: string]: string}>} */
const LOOKUP = Object.freeze({ 200: "found", 300: "several_matches", 404: "not_found", 400: "unknown_reporter", 429: "not_looked_up" });
/** @type {string} */
export const CITATION_LOOKUP_LABEL = word("acquisition.citation_lookup_label");

/** @param {unknown} v @returns {string | null} */
/** @typedef {string | number | boolean | null} JsonScalar */
/**
 * A match the service named, as its answer carries it (R37).
 * @typedef {Object} ClusterRow
 * @property {unknown} [case_name]
 * @property {unknown} [case_name_full]
 * @property {unknown} [case_name_short]
 * @property {unknown} [court_id]
 * @property {unknown} [court]
 * @property {unknown} [date_filed]
 * @property {unknown} [absolute_url]
 */
/**
 * A citation the service found, as its answer carries it (R37).
 * @typedef {Object} CitationRow
 * @property {unknown} [citation]
 * @property {unknown[] | JsonScalar | {readonly [key: string]: unknown}} [normalized_citations]
 * @property {unknown} [start_index]
 * @property {unknown} [end_index]
 * @property {number} status the service's status for it, an integer as its documentation states (200, 300, 400, 404, 429)
 * @property {unknown} [error_message]
 * @property {ClusterRow[] | JsonScalar | {readonly [key: string]: unknown}} [clusters] an element not an object is dropped where it is read
 */
/**
 * A match the service named, labeled as its answer.
 * @typedef {Object} CitationMatch
 * @property {string | null} case_name
 * @property {string | null} court
 * @property {string | null} date
 * @property {string | null} address
 * @property {"service_answer"} basis
 */
/**
 * A citation the service found, labeled as its answer, never as verified.
 * @typedef {Object} FoundCitation
 * @property {string | null} citation
 * @property {string[]} normalized
 * @property {number | null} start
 * @property {number | null} end
 * @property {string} lookup
 * @property {number | null} service_status
 * @property {string | null} service_message
 * @property {CitationMatch[]} matches
 * @property {"service_answer"} basis
 * @property {false} verified
 */
/**
 * @typedef {Object} CitationsFound
 * @property {true} ok
 * @property {"courtlistener"} service
 * @property {FoundCitation[]} citations
 * @property {false} verified
 * @property {string} label
 */
/**
 * The service's throttle: when the next request may go.
 * @typedef {Object} ServiceThrottled
 * @property {false} ok
 * @property {"SERVICE_THROTTLED"} reason
 * @property {string} service
 * @property {429} status
 * @property {string | null} wait_until
 * @property {string | null} retry_after
 * @property {string} detail
 */
/**
 * R36's refusal with the service's text left out, and a note that the recogniser's own reading stands alone.
 * @typedef {{readonly ok: false, readonly reason?: string | undefined, detail?: string | undefined, service?: string | null | undefined,
 *   status?: number | undefined, content_type?: string | null | undefined, retry_after?: string | null | undefined, code?: string | undefined,
 *   check?: string | undefined, translation?: string | undefined, host?: string | null | undefined, retry_in_ms?: number | undefined,
 *   max?: number | undefined, length?: number | undefined, note: string}} NotedRefusal
 */
/** @typedef {CitationsFound | ServiceThrottled | NotedRefusal | KeyedRefusal} CitationAnswer */
/** @param {unknown} v @returns {string | null} */
const str = (v) => (typeof v === "string" && v.trim() ? v : null);
/** @param {unknown} v @returns {number | null} */
const int = (v) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);
/* The service's own address for a match: its path on the service's site, kept only when it is a public locator there. */
/** @param {unknown} u @returns {string | null} */
function serviceAddress(u) {
  const s = str(u);
  if (!s) return null;
  /** @type {string | null} */
  let abs = null;
  try { abs = new URL(s, SITE).href; } catch { return null; }
  return isPublicHttpsLocator(abs) && hostOf(abs) === SERVICES.courtlistener.host ? abs : null;
}

/** R37: `citationLookup(store, {text, viewer})` sends `text` to CourtListener's Citation Lookup through R36 and answers,
 *  for each citation the service found, its offsets (`start`, `end`), what the service read (`citation`,
 *  `normalized`), how its lookup ended (`lookup`, with the service's own `status` and message) and the matches it
 *  named (`case_name`, `court`, `date`, `address`), each labeled as the service's answer, never as verified. With
 *  the service off it answers R36's refusal and the recogniser's own reading stands alone. It writes nothing.
 *  @param {KeyedStore | null | undefined} store
 *  @param {{text?: unknown, viewer?: unknown, ownHosts?: unknown}} [asked]
 *  @returns {Promise<CitationAnswer>} */
export async function citationLookup(store, { text = null, viewer = null, ownHosts = null } = {}) {
  if (typeof viewer !== "string" || !viewer.trim())
    return refuse("NOT_PERMITTED", localize("acquisition.keyed.a_citation_lookup_is_a", "a citation lookup is a member's or an operator's act, and none was named; nothing was sent"));
  if (typeof text !== "string" || !text.trim())
    return refuse("BAD_TEXT", localize("acquisition.keyed.there_is_no_text", "there is no text to look citations up in; nothing was sent"));
  if (text.length > CITATION_TEXT_MAX)
    return refuse("TEXT_TOO_LONG", localize("acquisition.keyed.the_service_reads_at_most", "the service reads at most {CITATION_TEXT_MAX} characters a request and this text is {length}; nothing was sent", { CITATION_TEXT_MAX: String(CITATION_TEXT_MAX), length: String(text.length) }), { max: CITATION_TEXT_MAX, length: text.length });
  const k = await keyedFetch(store, { service: "courtlistener", purpose: "citation-lookup", viewer, ownHosts,
                                      request: { url: CITATION_LOOKUP_URL, method: "POST", form: { text } } });
  if (!k.ok) {
    /* the service's throttle names when the next request may go */
    if (k.reason === "SOURCE_REFUSED" && k.status === 429) {
      /** @type {string | null} */
      let until = null;
      try { until = str(/** @type {{readonly wait_until?: unknown}} decodes the service's throttle answer (R37); one that is not an object is caught below */ (JSON.parse(k.text)).wait_until); } catch { until = null; }
      return { ok: false, reason: "SERVICE_THROTTLED", service: k.service, status: 429, wait_until: until, retry_after: k.retry_after,
               detail: localize("acquisition.keyed.courtlistener_is_holding_citation_lookups", "CourtListener is holding citation lookups from this key for now; nothing was looked up") };
    }
    const { text: _omit, ...rest } = k;
    return { ...rest, note: word("acquisition.note.citation_recognizer_reading") };
  }
  /** @type {CitationRow[] | JsonScalar | {readonly [key: string]: unknown}} */
  let rows;
  try { rows = /** @type {CitationRow[] | JsonScalar | {readonly [key: string]: unknown}} decodes the service's answer (R37): an element not an object is dropped below */ (JSON.parse(k.text)); } catch { rows = null; }
  if (!Array.isArray(rows))
    return refuse("SERVICE_ANSWER_UNREADABLE", localize("acquisition.keyed.the_service_s_answer_is", "the service's answer is not the list of citations its documentation describes"), { service: "courtlistener" });
  /** @type {FoundCitation[]} */
  const citations = rows.filter((x) => x && typeof x === "object").map((x) => ({
    citation: str(x.citation),
    normalized: Array.isArray(x.normalized_citations) ? x.normalized_citations.filter((n) => typeof n === "string") : [],
    start: int(x.start_index), end: int(x.end_index),
    lookup: LOOKUP[x.status] || "unstated",
    service_status: Number.isInteger(x.status) ? x.status : null,
    service_message: str(x.error_message),
    matches: (Array.isArray(x.clusters) ? x.clusters : []).filter((c) => c && typeof c === "object").map((c) => ({
      case_name: str(c.case_name) || str(c.case_name_full) || str(c.case_name_short),
      court: str(c.court_id) || str(c.court),
      date: str(c.date_filed),
      address: serviceAddress(c.absolute_url),
      basis: "service_answer",
    })),
    basis: "service_answer", verified: false,
  }));
  return { ok: true, service: "courtlistener", citations, verified: false, label: CITATION_LOOKUP_LABEL };
}
