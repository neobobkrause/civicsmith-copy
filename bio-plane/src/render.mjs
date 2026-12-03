/* D-64 — THE RENDER ARM'S PURE HALF: what a rendered capture RECORDS, and whose
 * authority it carries.
 *
 * Design: `docs/development/CLIENT-RENDERED.md` §"What must be recorded on a
 * rendered capture", its "DESIGNED 2026-09-21" item 3 (the authority rule), BOB #31
 * (2026-09-23: third-party scripts are ALLOWED and every one is RECORDED; a script
 * set that cannot be recorded is `undetermined`) and BOB #32 (2026-09-23: the
 * method is `rendered`; one capture holds BOTH artifacts with the RENDERED document
 * primary and the shell beside it under its own digest; an unattended render within
 * the daily allowance, DEFERRED when it is spent, never the shell as content).
 *
 * THIS MODULE IS PURE, AND THAT IS THE SEAM. It never touches a browser, a binding,
 * R2 or the store. `acquisition`'s acquire arm asks a RENDERER (see `rendererFor`) for
 * an answer in the shape `RENDER_ANSWER` documents, and hands that answer here.
 * Everything the record says about the render is derived HERE from that answer and
 * from what the plane itself fetched and hashed — so a suite can drive every rule
 * below with an injected renderer, and the live renderer only has to produce facts.
 *
 * WHAT THE PLANE CANNOT CHECK, STATED BECAUSE IT IS LOAD-BEARING: the renderer's
 * list of requests and executed scripts is the RENDERER'S CLAIM. The plane hashes
 * the rendered document it is handed and, since D-529 (BOB #33, 2026-09-24 21:05Z),
 * each subresource BODY the renderer hands over, which it keeps beside the capture
 * (`keepRenderBodies`). CORRECTED by D-529: this read *"A `sha256` on a
 * `render.data` entry is carried as the renderer reported it"* — the rule the ruling
 * replaced. A digest the renderer only REPORTED is now `renderer_sha256`, its claim,
 * and the digest itself reads `undetermined` with its reason. Whether the browser's
 * bytes are what the ORIGIN served is still the renderer's claim.
 */
import { originOf, SUBRESOURCE_CAP, SUBRESOURCE_MAX, SUBRESOURCE_BUDGET } from "./subresources.mjs";
import { browserBindingRenderer } from "./browserrender.mjs";
import { word, localize } from "./setup-words/index.mjs";

/** @import { RenderRequest, RenderAnswer, RenderFailure, RenderWaitAsked, Viewport, BrowserBinding, BindingRenderer } from "./browserrender.mjs" */

/**
 * What a render is asked, as `RENDER_DEFAULTS` holds it and a capture records it (`render.asked`).
 * @typedef {Readonly<{navigation_timeout_ms?: number, viewport?: Viewport, dpr?: number, locale?: string,
 *   timezone?: string, wait?: RenderWaitAsked}>} RenderAsked
 */
/**
 * What `renderReserveMs` reads of an asked render: each bound as a number, or a text of one (R7).
 * @typedef {Readonly<{navigation_timeout_ms?: unknown, wait?: Readonly<{timeout_ms?: unknown}> | null}>} ReserveAsked
 */
/**
 * The instance's settings and bindings this module reads (R5, R6, R18).
 * @typedef {Object} RenderEnv
 * @property {unknown} [RENDER_DAILY_ALLOWANCE_MS] a number, or a text of one
 * @property {unknown} [RENDER_CONCURRENCY_CAP] a positive whole number, or a text of one
 * @property {RendererService | NotAFetcher | null} [RENDERER]
 * @property {BrowserBinding | NotAFetcher | null} [BROWSER]
 */
/**
 * A renderer service binding: `POST /render` answers a renderer's answer as JSON (R18).
 * @typedef {Object} RendererService
 * @property {(url: string, init: {method: string, headers: {[name: string]: string}, body: string}) => Promise<Response>} fetch
 */
/**
 * A binding that is not a Fetcher: nothing to speak to.
 * @typedef {Object} NotAFetcher
 * @property {undefined} [fetch]
 */
/**
 * A failed render a renderer service answered, or could not be asked for (R18).
 * @typedef {Object} ServiceFailure
 * @property {false} ok
 * @property {string} error
 */
/**
 * The renderer service's renderer (R18).
 * @typedef {Object} ServiceRenderer
 * @property {"service"} kind
 * @property {(req: RenderRequest) => Promise<RenderAnswer | RenderFailure | ServiceFailure>} render
 */
/**
 * An instance with nothing to render with (R18).
 * @typedef {Object} NoRenderer
 * @property {"browser-binding-without-driver" | "none"} kind
 * @property {null} render
 */
/** @typedef {ServiceRenderer | BindingRenderer | NoRenderer} Renderer which renderer this instance has (R18) */
/**
 * A jurisdictions view as `renderLocaleFor` reads it: its one-value `locale` fact (R54).
 * @typedef {Object} LocaleView
 * @property {{value?: unknown} | string | number | boolean | null} [locale]
 */
/**
 * One request of a renderer's answer as this module reads it: every member as the renderer may send it.
 * @typedef {Object} ReadRequest
 * @property {unknown} [url]
 * @property {unknown} [type]
 * @property {unknown} [outcome]
 * @property {unknown} [blocked_by]
 * @property {string | null} [sha256] a digest the renderer reported, its claim
 * @property {unknown} [body_base64]
 * @property {unknown} [body_text]
 * @property {unknown} [body_unavailable]
 */
/**
 * A script of a renderer's answer as this module reads it.
 * @typedef {Object} ReadScript
 * @property {unknown} [url]
 */
/**
 * R26's report of the requests not waited for, as this module reads it.
 * @typedef {Object} ReadLongLived
 * @property {unknown} [older_than_s]
 * @property {unknown} [count]
 * @property {unknown[] | null} [urls]
 */
/**
 * The wait of a renderer's answer as this module reads it.
 * @typedef {Object} ReadWait
 * @property {unknown} [fired]
 * @property {ReadLongLived | null} [long_lived]
 */
/**
 * A renderer's answer as `renderBlock` reads it (R11–R15): a member absent or malformed is recorded as R15 says.
 * @typedef {Object} ReadAnswer
 * @property {unknown} [ok]
 * @property {unknown} [error]
 * @property {unknown} [failure_class]
 * @property {unknown} [html]
 * @property {unknown} [status]
 * @property {unknown} [navigated_to]
 * @property {unknown} [engine]
 * @property {unknown} [engine_version]
 * @property {{width?: unknown, height?: unknown} | null} [viewport]
 * @property {unknown} [dpr]
 * @property {unknown} [locale]
 * @property {unknown} [timezone]
 * @property {ReadWait | null} [wait]
 * @property {unknown} [elapsed_ms]
 * @property {(ReadRequest | null)[] | null} [requests]
 * @property {(ReadScript | null)[] | null} [scripts]
 */
/**
 * A subresource body's digest (R8, R9): the plane's over bytes it kept, or `undetermined` with its reason.
 * @typedef {Object} DigestEntry
 * @property {string} sha256 64 hex, or "undetermined"
 * @property {string} [digest_reason] when undetermined
 * @property {number} [bytes] when kept
 * @property {"bytes" | "decoded_text"} [body_as] when kept
 * @property {true} [kept] when kept
 * @property {string} [renderer_sha256] a digest the renderer only reported, its claim
 */
/**
 * What a capture keeps of a render's bodies: the store's write and the plane's hash (R8).
 * @typedef {Object} KeepTools
 * @property {(sha: string, bytes: Uint8Array) => unknown} put a failure (a throw or a rejection) is R9's entry
 * @property {(bytes: Uint8Array) => string | Promise<string>} sha256
 */
/**
 * R12: the requests counted by outcome.
 * @typedef {Object} RequestCounts
 * @property {number} made
 * @property {number} completed
 * @property {number} failed
 * @property {number} blocked
 * @property {{[rule: string]: number}} blocked_by
 * @property {number} outcome_unstated
 */
/**
 * R12: one subresource the render loaded, with its digest.
 * @typedef {Object} SubresourceEntry
 * @property {string} address
 * @property {string | null} type
 * @property {string} sha256
 * @property {string | undefined} [digest_reason]
 * @property {number | undefined} [bytes]
 * @property {"bytes" | "decoded_text" | undefined} [body_as]
 * @property {"plane"} [digest_by]
 * @property {string} [renderer_sha256]
 */
/**
 * R12: one data load the render consumed, with its origin and digest.
 * @typedef {Object} DataEntry
 * @property {string} address
 * @property {string | null} type
 * @property {string} origin same_host, same_site or the other origin, as `originOf` says
 * @property {string | null} host
 * @property {true} [approximate]
 * @property {string} sha256
 * @property {string | undefined} [digest_reason]
 * @property {string} [renderer_sha256]
 * @property {"renderer"} reported_by
 */
/** @typedef {{approximate?: true, digest_reason?: string | undefined, renderer_sha256?: string}} DataParts */
/**
 * R26: the requests the quiet window did not wait for, as recorded.
 * @typedef {Object} LongLivedRecord
 * @property {number | null} older_than_s
 * @property {number | null} count
 * @property {string[] | null} urls
 */
/**
 * R14: which wait ended the render, and the plane's reading of it.
 * @typedef {Object} BlockWait
 * @property {RenderWaitAsked | undefined} asked
 * @property {string | null} fired
 * @property {"condition" | "settled" | "timeout" | "undetermined"} fired_class
 * @property {LongLivedRecord} [long_lived]
 */
/**
 * R11–R15: the `render` block a rendered capture records.
 * @typedef {Object} RenderBlock
 * @property {string | null | undefined} of the shell's digest
 * @property {string | null} engine
 * @property {string | null} engine_version
 * @property {{width: number, height: number} | null} viewport
 * @property {number | null} dpr
 * @property {string | null} locale
 * @property {string | null} timezone
 * @property {BlockWait} wait
 * @property {"condition_met" | "settled_with_open_requests" | "undetermined"} completeness
 * @property {number | null} elapsed_ms
 * @property {string | null} navigated_to
 * @property {number | null} status
 * @property {RequestCounts | null} requests
 * @property {SubresourceEntry[] | null} subresources
 * @property {DataEntry[] | null} data
 * @property {string[] | "undetermined"} scripts_executed
 * @property {string[] | "undetermined"} third_party_executed
 * @property {{viewport: Viewport | undefined, dpr: number | undefined, locale: string | undefined, timezone: string | undefined}} asked
 * @property {string | null} at
 * @property {string[]} undetermined
 */
/**
 * R11, R69: a page that did not render, or an answer that is not a render.
 * @typedef {Object} BlockRefusal
 * @property {false} ok
 * @property {string} problem
 * @property {"transient" | "permanent"} failure_class
 */
/**
 * What `renderBlock` is handed beside the answer.
 * @typedef {Object} RenderBlockOptions
 * @property {unknown} [pageUrl] the address asked
 * @property {string | null} [shellSha] the shell's digest
 * @property {RenderAsked} [asked]
 * @property {string | null} [at]
 * @property {(DigestEntry | null | undefined)[] | null} [digests] `keepRenderBodies`' answer
 * @property {{size: number, bound: number} | null} [domBound] R71: the document's size and the render-DOM bound, in bytes
 */
/**
 * What `completenessReading` reads of a render block.
 * @typedef {Object} CompletenessOf
 * @property {unknown} [completeness]
 * @property {{fired_class?: unknown, long_lived?: {count?: unknown} | null} | null} [wait]
 */
/**
 * R16, R17: a rendered capture's authority.
 * @typedef {{authority_state: "determined", authority: string, authority_basis: string}
 *   | {authority_state: "undetermined", authority_basis: string, authority_other_origins: string[] | "undetermined"}} RenderedAuthority
 */

/** What an error says: its message, else the value itself, as `(e && e.message) || e` reads it.
 * @param {unknown} e @returns {unknown} */
const errorWords = (e) => ((e !== null && (typeof e === "object" || typeof e === "function") && "message" in e && e.message) || e);

/* D-520: the navigation bound's figure, from M-151 (see RENDER_DEFAULTS below). */
export const RENDER_NAVIGATION_TIMEOUT_MS = 10000;

/* The environment this instance asks for. Recorded on every capture whether or not
   the renderer honoured it: `render.*` carries what the renderer SAID it used, and
   `render.asked` what was asked, so a disagreement is visible rather than averaged. */
export const RENDER_DEFAULTS = Object.freeze({
  /* D-492: THE NAVIGATION BOUND, ASKED OF THE RENDERER AND RESERVED AGAINST THE
     ALLOWANCE. A render's maximum browser cost is the time it may spend getting to
     the page plus the time the wait condition may burn once there, so the two
     together are what `renderReserveMs` reserves at admission.
     D-520: SET FROM A MEASUREMENT, `docs/development/measurements/M-151.md`. It was
     30,000 ms and CHOSEN; M-151 timed Page.navigate to commit over the client-rendered
     sources the corpus names (local headless Chromium, 2026-09-25): the slowest of 24
     navigations committed in 1,300 ms. Its rule, applied to that printed tail: twice the
     tail, plus 5,000 ms held for the session acquisition nobody has measured, rounded UP
     to the next whole 5,000 ms — 2 x 1,300 + 5,000 = 7,600, so 10,000. The doubling is
     the stated allowance for the instrument not being Cloudflare's browser or network;
     the 5,000 ms is CHOSEN, NOT MEASURED (no instance holds the binding), and is the
     term the first live render's figure replaces. AND IT IS NOW HONOURED: until D-520 the in-plane driver never
     read this field (`browserrender.mjs` bounded Page.navigate by the WAIT timeout and
     every setup command by a 30,000 ms default), so the reservation was a bound the
     renderer was asked for and did not hold. */
  navigation_timeout_ms: RENDER_NAVIGATION_TIMEOUT_MS,
  viewport: Object.freeze({ width: 1280, height: 800 }),
  dpr: 1,
  /* R54: the FALLBACK only. The locale a render asks for is the one the instance's
     jurisdiction profiles name (`renderLocaleFor`); this is used when they name none. */
  locale: "en-US",
  timezone: "UTC",
  wait: Object.freeze({ until: "networkidle", timeout_ms: 15000 }),
});

/* R54 — THE LOCALE A RENDER ASKS FOR, FROM THE JURISDICTION PROFILES (K48).
   `view` is `jurisdictions.combine`'s view of the instance's active profiles, passed by
   the caller, so this module needs no edge to `jurisdictions`. The view's `locale` is a
   one-value fact shaped as the profiles shape one (`{value, basis}`, with `profile`
   beside it): a view whose profiles disagree has it withheld, and then, as when no
   profile names one, the render asks `RENDER_DEFAULTS.locale`. A value that is not a
   well-formed language tag is not asked of a browser. Never throws. */
const LANGUAGE_TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$/;

/** @param {LocaleView | string | number | boolean | null | undefined} view @returns {string} */
export function renderLocaleFor(view) {
  try {
    const fact = view && typeof view === "object" ? view.locale : null;
    const v = fact && typeof fact === "object" ? fact.value : null;
    return typeof v === "string" && LANGUAGE_TAG.test(v) ? v : RENDER_DEFAULTS.locale;
  } catch { return RENDER_DEFAULTS.locale; }
}

/* The render method string BOB #32 ruled. The shell keeps its own method. */
export const RENDERED_METHOD = "rendered";

/* D-567 / BOB #34 (b), 2026-09-25: what every monitoring tick on a rendered capture states
   about its CONTENT, in the ruling's words. A tick fetches the served shell and cannot render,
   so a shell match is never evidence the document is stable. One copy, read by op=monitor and
   by its suite. */
export const RENDER_TICK_UNDETERMINED =
  word("render.content_undetermined_watched");

/* D-499 — WHICH WAIT FIRED, AND WHAT THAT SAYS ABOUT COMPLETENESS.
 *
 * BOB #32, 2026-09-24 (QUEUE.md D-64's `owed-at-integration:` line, coord
 * a04264b8; cited here until BOB folds it into CLIENT-RENDERED.md
 * §"What must be recorded on a rendered capture", whose Incomplete sections
 * record this as a DESIGN GAP today): a render whose wait fired on its TIMEOUT
 * keeps the capture's GRADE — grade is the chain, and the method is recorded —
 * while the rendered document's COMPLETENESS is UNDETERMINED. It is never
 * presented as the whole page, and it is never refused.
 *
 * COMPLETENESS IS NOT AUTHORITY AND DOES NOT TOUCH IT. `renderedAuthority`
 * below answers WHOSE the bytes are; this answers WHETHER they are the whole
 * page. A timed-out render of a page whose data and code are all the host's is
 * still `determined` as the host, and an authority-undetermined render whose
 * condition met is still complete. Two axes, deliberately not averaged.
 *
 * THE CLASSIFICATION IS THE PLANE'S; THE WORD IS THE RENDERER'S. `wait.fired`
 * keeps the renderer's own word — "networkidle", a selector, "timeout" — because
 * the design asks for WHICH condition ended the render and a two-valued field
 * would throw that away. `wait.fired_class` is what the plane DERIVES from it,
 * and it is THREE-valued on purpose:
 *
 *   "condition"     the word IS the condition this plane asked for;
 *   "settled"       the word is `quiet_excluding_long_lived`, D-570's rule (R26):
 *                   the page went quiet but for requests older than the measured N;
 *   "timeout"       the word names the timeout;
 *   "undetermined"  anything else, INCLUDING a word this module has never seen.
 *
 * INVERTED rather than listed (WORKER.md, "invert, do not lengthen a list"): the
 * plane asks for exactly ONE condition, so the only two things it can honestly
 * recognise are "the condition I asked for fired" and "the timeout fired". A
 * third word is NAMED as unclassified rather than scored as either — reading it
 * as `condition` would claim a completeness nothing measured, and reading it as
 * `timeout` would take a completeness away from a render that had one. WHAT THIS
 * CANNOT SEE: whether the renderer's word is TRUE. It is the renderer's claim,
 * like its request and script lists; the plane hashes only the document. */
const TIMEOUT_WORD = /timed?[ _-]?out|timeout/;
/* D-570 (BOB #34, 2026-09-25, ruled (c)): the word the in-plane driver answers when the
   quiet window excluding long-lived requests ended the wait (`browserrender.mjs`). */
const SETTLED_WORD = "quiet_excluding_long_lived";

/** @param {unknown} fired the renderer's word @param {{until?: unknown} | null | undefined} askedWait
 * @returns {"condition" | "settled" | "timeout" | "undetermined"} */
export function waitFiredClass(fired, askedWait) {
  if (!isStr(fired)) return "undetermined";
  const f = fired.trim().toLowerCase();
  if (TIMEOUT_WORD.test(f)) return "timeout";
  if (f === SETTLED_WORD) return "settled";
  const until = askedWait && isStr(askedWait.until) ? askedWait.until.trim().toLowerCase() : null;
  return until && f === until ? "condition" : "undetermined";
}

/* The sentence a timed-out render reads, as one string in ONE place: the record
   states it in `render.undetermined[]` and the provenance assertion carries it,
   and a hand copy in either would agree for free and drift for free. */
export const RENDER_INCOMPLETE_READING = word("render.render_incomplete_wait");

/* D-570: what a render settled by the quiet window reads. Never "complete": the requests
   it did not wait for may still have been bringing data. `count` is how many were open. */
/** @param {unknown} count */
function settledReading(count) {
  return word("render.settled_long_lived", { is_integer: String(typeof count === "number" && Number.isInteger(count) && count >= 0 ? count : word("render.unstated_number")) });
}

/** The reading, derived from a built render block. `null` when the wait met the
 *  condition that was asked, which is the only case that says nothing.
 * @param {CompletenessOf | null | undefined} render @returns {string | null} */
export function completenessReading(render) {
  if (!render) return null;
  if (render.completeness === "settled_with_open_requests")
    return settledReading(render.wait && render.wait.long_lived ? render.wait.long_lived.count : null);
  if (render.completeness !== "undetermined") return null;
  if (render.wait && render.wait.fired_class === "timeout") return RENDER_INCOMPLETE_READING;
  return word("render.render_completeness_undetermined");
}

/* The daily render allowance, in browser milliseconds, when the instance sets none.
   DERIVED FROM A VENDOR CLAIM, LABELLED AS THEIRS: Cloudflare's pricing page
   (read 2026-07-29, CLIENT-RENDERED.md §"What Workers Paid actually buys") says
   Workers Paid includes 10 browser-hours a month; 10 h / 30 days = 20 minutes a day.
   An instance overrides it with `RENDER_DAILY_ALLOWANCE_MS`. It is NOT a measured
   figure and nothing here claims the platform enforces it: it is this instance's own
   fence, so spending is visible and an unattended sweep cannot run up a bill. */
export const RENDER_DAILY_ALLOWANCE_MS_DEFAULT = 20 * 60 * 1000;

/* A setting or an asked bound as a number: a number, or a string of one (an env var is
   a string). Anything else is NaN, never 0: `Number(null)`, `Number(" ")` and
   `Number(true)` read as 0 or 1, and a blank setting must not mean "no renders". */
/** @param {unknown} v @returns {number} */
const figure = (v) => (typeof v === "number" ? v
  : typeof v === "string" && /\S/.test(v) ? Number(v) : NaN);

/** @param {RenderEnv | null | undefined} env @returns {number} */
export function renderAllowanceMs(env) {
  const n = figure(env && env.RENDER_DAILY_ALLOWANCE_MS);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : RENDER_DAILY_ALLOWANCE_MS_DEFAULT;
}

/* D-520 — HOW MANY RENDERS MAY RUN AT ONCE (BOB #33, 2026-09-24 19:10Z, folded into
   CLIENT-RENDERED.md as a RULED section: a concurrency cap from the vendor's stated
   limit, labelled; a render over the cap WAITS). The allowance above is an ACCOUNT of
   browser time; this is the THROTTLE it never was.

   THE FIGURE IS THE VENDOR'S CLAIM, LABELLED AS THEIRS, and it is NOT MEASURED: no
   instance here has ever held a browser, so nothing has run two at once. Cloudflare's
   pricing page (last updated 2026-04-21, read 2026-09-25) says Workers Paid INCLUDES
   10 concurrent browsers, averaged monthly from the daily peak, then $2.00 for each
   additional one; its limits page (last updated 2026-08-20, read 2026-09-25) states a
   hard limit of 200 per account and 3 new browser instances per second. The default is
   the INCLUDED 10, not the limit of 200, for the reason the daily allowance takes the
   included hours: the cap exists so an unattended sweep cannot run up a bill, and a
   figure the platform bills above is the one that fence is about. The limit is PER
   ACCOUNT and this cap is PER INSTANCE, which agree only because `newgroup` installs one
   plane per account; a second consumer of the same account's browsers is invisible here.
   The new-instance RATE (3/s) is not capped by this. An instance overrides the figure
   with `RENDER_CONCURRENCY_CAP`. */
export const RENDER_CONCURRENCY_CAP_DEFAULT = 10;

/** @param {RenderEnv | null | undefined} env @returns {number} */
export function renderConcurrencyCap(env) {
  const n = figure(env && env.RENDER_CONCURRENCY_CAP);
  /* A cap of 0 or a figure that is not a positive whole number falls back to the
     default rather than to "no renders" or "no cap": either reading of a typo would
     change what the instance does without anyone having decided it. */
  return Number.isInteger(n) && n > 0 ? n : RENDER_CONCURRENCY_CAP_DEFAULT;
}

/* D-492: WHAT ONE RENDER RESERVES AT ADMISSION — its MAXIMUM cost, not its expected
   one. The allowance used to be checked against what had been SPENT, and a render's
   cost is only spent after it finishes, so N renders in flight at once were all
   admitted against the same figure and the bound the docstring claimed ("at most one
   render") was held by nothing. The reservation is what makes the admission test a
   bound: `spent + reserved + this <= allowance`.

   It is the sum of the two bounds the renderer is ASKED to hold — the navigation
   timeout and the wait timeout — because a render that hits both is the worst case
   the asked environment permits. It is deliberately PESSIMISTIC: a render that
   finishes in a second releases the whole reservation and charges the second, so the
   cost of the pessimism is throughput within a day, never a mis-stated record. The
   failure direction is over-charging (an unreported render stays charged, D-492),
   which under-uses the allowance and never overruns it. */
/** @param {ReserveAsked | null} [asked] @returns {number} */
export function renderReserveMs(asked = RENDER_DEFAULTS) {
  /** @param {unknown} v @param {number} fallback */
  const pos = (v, fallback) => { const n = figure(v); return Number.isFinite(n) && n >= 0 ? n : fallback; };
  const wait = pos(asked && asked.wait && asked.wait.timeout_ms, RENDER_DEFAULTS.wait.timeout_ms);
  const nav = pos(asked && asked.navigation_timeout_ms, RENDER_DEFAULTS.navigation_timeout_ms);
  return Math.ceil(wait + nav);
}

/* Which responses are DATA and which are not (CLIENT-RENDERED.md, DESIGNED
   2026-09-21 item 3): data means documents, frames, fetch and XHR bodies, images,
   map tiles and data files; it EXCLUDES code (scripts) and layout (stylesheets,
   fonts). INVERTED ON PURPOSE (WORKER.md, "invert, do not lengthen a list"): the
   non-data types are the closed list, and every other type — including one this
   module has never seen — is DATA. The error that direction can make is to call
   a request data that was not, which can only make a capture MORE undetermined;
   the other direction could credit a city with a vendor's copy. */
export const NON_DATA_TYPES = Object.freeze({
  script: "code",
  stylesheet: "layout",
  font: "layout",
});

/* THE ANSWER A RENDERER GIVES — the seam's contract, documented rather than typed.
 *
 *   ok             true
 *   html           string: the serialised DOM after the wait condition fired
 *   engine         string, engine_version string
 *   viewport       {width, height}, dpr number, locale string, timezone string
 *   wait           {condition, fired}: what was asked, and WHICH condition ended it
 *   elapsed_ms     number: browser time this render spent
 *   phases_ms      {session, load, quiet, bodies}: whole ms each phase took, `quiet` null when the load event never fired (capture-sources R68)
 *   navigated_to   string: the page address the browser ended on
 *   status         number: the navigation's HTTP status
 *   requests       [{url, type, outcome: completed|failed|blocked, status?, blocked_by?, sha256?,
 *                    body_base64?, body_text?, body_unavailable?}]
 *                  every subresource request the page made; `null` when the renderer
 *                  could not record them. D-529: a completed request carries the BYTES
 *                  the browser received — `body_base64` (exact) or `body_text` (the
 *                  browser's own decoding, as CDP gives a text body) — or
 *                  `body_unavailable`, a sentence saying why not. A `sha256` with no
 *                  bytes is the renderer's claim and is recorded as nothing more.
 *   scripts        [{url}] every script resource EXECUTED; `null` when the renderer
 *                  could not record the set (BOB #31: then it is `undetermined`)
 *
 * A missing optional field is recorded as `null` with its absence stated in
 * `render.undetermined[]`, never filled with a default that would read as measured. */

/* NON_DATA_TYPES read by any type a renderer names. */
/** @type {Readonly<{[type: string]: string | undefined}>} */
const NON_DATA_BY_TYPE = NON_DATA_TYPES;
/** @param {unknown} s @returns {s is string} */
const isStr = (s) => typeof s === "string" && s.length > 0;
/** @param {unknown} n @returns {number | null} */
const num = (n) => (typeof n === "number" && Number.isFinite(n) ? n : null);
const HEX64 = /^[0-9a-f]{64}$/;

/* D-529 — A DIGEST PER SUBRESOURCE THE RENDER LOADED, OVER BYTES THE PLANE KEPT.
 *
 * BOB #33, 2026-09-24 21:05Z (folded into CLIENT-RENDERED.md §"What must be recorded
 * on a rendered capture" by this item): a per-subresource SHA-256 IS OWED on a rendered
 * capture, and it reads UNDETERMINED where the bytes were not kept. A hop attests these
 * bytes, this URL, this time (construct 2); BOB #31 ruled every script a render runs is
 * recorded, and a script recorded by address alone says which code ran without saying
 * WHAT code ran.
 *
 * THE DIGEST IS THE PLANE'S, NEVER THE RENDERER'S. The renderer hands over the bytes
 * the browser received; the plane hashes them, KEEPS them content-addressed beside the
 * capture (`<store>/captures/<sha>`, the same key subresource capture writes), and only
 * then records the digest. So every hex digest on a rendered capture names bytes anyone
 * holding the store can re-hash — which is what "verify independently" means — and a
 * digest the renderer merely REPORTED (`sha256` with no bytes) is kept as
 * `renderer_sha256`, labelled as its claim, with the digest itself `undetermined`: a
 * number nobody can recompute is an equality that cost nothing to produce.
 *
 * WHICH REQUESTS OWE ONE: every request whose outcome is `completed` — the ones the
 * render LOADED. A failed or blocked request supplied no bytes to the page and owes no
 * digest (`render.requests` counts it); a request still pending when the wait ended is
 * `outcome_unstated` there and is not a load either.
 *
 * WHAT THE DIGEST IS OF, STATED BECAUSE IT CAN DIFFER FROM A RE-FETCH: `body_as: "bytes"`
 * is the response body exactly as the browser delivered it; `body_as: "decoded_text"`
 * is the browser's DECODING of a text body re-encoded as UTF-8, which is what CDP gives
 * for text, and equals the wire bytes only when they were UTF-8. The record says which,
 * so a verifier who re-fetches and disagrees can tell which fact it is disagreeing with.
 *
 * THE CEILINGS ARE subresource capture's own (`SUBRESOURCE_MAX` per body,
 * `SUBRESOURCE_BUDGET` per capture, `SUBRESOURCE_CAP` bodies), not new numbers: a
 * rendered page's assets are the same kind of thing that path keeps. Past any of them
 * the bytes are NOT KEPT, and the digest reads undetermined naming the ceiling — even
 * though the plane holds the bytes in memory and could hash them, because a digest over
 * bytes nobody can re-read is the claim this ruling exists to stop recording.
 *
 * `put(sha, bytes)` and `sha256(bytes)` are injected so this stays pure of R2; the
 * answer is an array ALIGNED with `answer.requests` (null where no digest is owed). */
/* R70 (fix round 9, G138, S15): a body is decoded when its turn to be put comes and let go when the put ends, so the decoded bytes
   resident at any instant are those of the bodies in flight (KEEP_LANES), never all of the render's. What the ceilings need before
   that turn is a body's size and whether it can be decoded at all, and both are read off the string without decoding it. */
const B64 = /^[A-Za-z0-9+/]*={0,2}$/;
/** @param {unknown} s @returns {number | null} */
function b64size(s) {
  if (typeof s !== "string" || s.length % 4 !== 0 || !B64.test(s)) return null;
  return (s.length / 4) * 3 - (s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0);
}
/** @param {string} s @returns {Uint8Array | null} */
function b64bytes(s) {
  if (b64size(s) === null) return null;
  try { const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  catch { return null; }
}
/* The UTF-8 length of a string, as `TextEncoder` would encode it (a lone surrogate is three bytes, U+FFFD), without encoding it. */
/** @param {string} s @returns {number} */
function utf8size(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length && (s.charCodeAt(i + 1) & 0xfc00) === 0xdc00) { n += 4; i++; }
    else n += 3;
  }
  return n;
}

/* R8 (fix round 4, C13a, P7): the bodies are kept several at a time. Each trip to the evidence store costs about 0.27 s (measured on
   the live copy), so a page of thirty-three sub-resources kept one after another cost 9.4 s of the render stage; KEEP_LANES of them
   are in flight at once, and the answer is by request index, so the order asked is the order answered whichever body ends first. */
export const KEEP_LANES = 8;

/** @param {{requests?: (ReadRequest | null)[] | null} | null | undefined} answer @param {KeepTools} tools
 * @returns {Promise<(DigestEntry | null)[] | null>} aligned with `answer.requests`; null when it holds no list */
export async function keepRenderBodies(answer, { put, sha256 }) {
  if (!answer || !Array.isArray(answer.requests)) return null;
  /** @type {(DigestEntry | null)[]} */
  const out = Array.from({ length: answer.requests.length }, () => null);
  /* what is to be kept, in the requests' order: a request that is not a completed load owes no digest (null), one whose bytes
     cannot be kept is answered undetermined at once with its reason. Nothing is decoded here (R70): `src` is the body as delivered. */
  /** @typedef {{i: number, src: string, as: "bytes" | "decoded_text", size: number, claimSha: string | null, undet: (why: string) => DigestEntry}} Owed */
  /** @type {Owed[]} */
  const owed = [];
  answer.requests.forEach((r, i) => {
    if (!r || typeof r !== "object" || !isStr(r.url) || r.outcome !== "completed") return;
    const claimSha = HEX64.test(String(r.sha256 || "")) && r.sha256 ? r.sha256 : null;
    /** @param {string} why @returns {DigestEntry} */
    const undet = (why) => {
      /** @type {DigestEntry} */
      const u = { sha256: "undetermined", digest_reason: why };
      if (claimSha) u.renderer_sha256 = claimSha;
      return u;
    };
    /** @type {string | null} */
    let src = null;
    /** @type {"bytes" | "decoded_text" | null} */
    let as = null;
    /** @type {number | null} */
    let size = null;
    if (typeof r.body_base64 === "string") {
      as = "bytes"; size = b64size(r.body_base64);
      if (size === null) { out[i] = undet(word("render.renderer_body_request")); return; }
      src = r.body_base64;
    } else if (typeof r.body_text === "string") {
      as = "decoded_text"; size = utf8size(r.body_text); src = r.body_text;
    } else {
      out[i] = undet(word("render.renderer_deliver_response", { is_str: String(isStr(r.body_unavailable) ? ` (${String(r.body_unavailable).slice(0, 200)})` : ""), bytes: String(claimSha ? "; the digest it reported is recorded as renderer_sha256, its claim, which nothing here can recompute" : "") }));
      return;
    }
    if (size > SUBRESOURCE_MAX) { out[i] = undet(word("render.body_bytes_byte", { bytes: String(size), subresource_max: String(SUBRESOURCE_MAX) })); return; }
    owed.push({ i, src, as, size, claimSha, undet });
  });
  /* Each distinct body goes to the store once, however many requests asked for it. */
  /** @type {Map<string, Promise<unknown>>} */
  const stored = new Map(/** @type {Array<[string, Promise<unknown>]>} */ ([]));
  /** @param {string} digest @param {Uint8Array} bytes */
  const keepOne = (digest, bytes) => {
    if (!stored.has(digest)) stored.set(digest, Promise.resolve().then(() => put(digest, bytes)));
    return stored.get(digest);
  };
  /** @param {Owed[]} queue @param {(c: Owed) => Promise<void>} work */
  const lane = async (queue, work) => {
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(KEEP_LANES, queue.length) }, async () => {
      while (next < queue.length) { const c = queue[next++]; if (c) await work(c); }
    }));
  };
  /* The ceilings are held in the requests' order: a body is taken while the count and the budget allow it. A body whose store
     failed is not kept, so the ones refused only for want of its place are reconsidered once the rest have ended. */
  let kept = 0, spent = 0, waiting = owed;
  for (;;) {
    /** @type {Owed[]} */
    const take = [];
    /** @type {{c: Owed, why: string}[]} */
    const over = [];
    let k = kept, s = spent;
    for (const c of waiting) {
      if (k >= SUBRESOURCE_CAP) { over.push({ c, why: word("render.past_body_per", { subresource_cap: String(SUBRESOURCE_CAP) }) }); continue; }
      if (s + c.size > SUBRESOURCE_BUDGET) { over.push({ c, why: word("render.capture_byte_subresource", { subresource_budget: String(SUBRESOURCE_BUDGET) }) }); continue; }
      k++; s += c.size; take.push(c);
    }
    let failed = 0;
    await lane(take, async (c) => {
      try {
        /* the turn of this body: decoded now, and out of scope when this function ends (the lane's next body is decoded after) */
        const bytes = c.as === "bytes" ? b64bytes(c.src) : new TextEncoder().encode(c.src);
        if (!bytes) throw new Error(word("render.renderer_body_request"));
        const digest = await sha256(bytes);
        await keepOne(digest, bytes);
        /** @type {DigestEntry} */
        const entry = { sha256: digest, bytes: bytes.length, body_as: c.as, kept: true };
        if (c.claimSha) entry.renderer_sha256 = c.claimSha;
        out[c.i] = entry;
        kept++; spent += bytes.length;
      } catch (e) {
        failed++;
        out[c.i] = c.undet(word("render.group_civicsmith_keep", { entry: String(String(errorWords(e)).slice(0, 200)) }));
      }
    });
    if (!failed || !over.length) { for (const { c, why } of over) out[c.i] = c.undet(why); break; }
    waiting = over.map((o) => o.c);
  }
  return out;
}

/** The origin key the record names: scheme + host. `null` for an unparseable URL.
 * @param {unknown} u @returns {string | null} */
export function originKey(u) {
  try { const x = new URL(String(u)); return `${x.protocol}//${x.host}`; } catch { return null; }
}

/* R11, R69 — A PAGE THAT DID NOT RENDER IS NOT A DOCUMENT. The browser's answer is judged by what came back, not by there being
   some html: a main-frame status of 400 or more (a 403, a 404, a captcha wall), a `chrome-error://` page (the browser's own error
   page) and a document whose body holds no content (the shell of a client-rendered page that never hydrated) are each "the page did
   not render", `permanent`. */
const CONTENT_TAGS = /<(?:img|picture|video|audio|canvas|svg|iframe|object|embed|input|textarea|select|button|table|map|math)\b/i;
/** @param {unknown} html @returns {boolean} true for anything that is not a document whose body holds content */
export function isEmptyShell(html) {
  if (typeof html !== "string") return true;
  const body = /<body\b[^>]*>([\s\S]*?)(?:<\/body\s*>|$)/i.exec(html);
  const inner = (body ? body[1] ?? "" : html.replace(/<head\b[\s\S]*?<\/head\s*>/i, ""))
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, "");
  if (CONTENT_TAGS.test(inner)) return false;
  return inner.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;|&#xa0;/gi, " ").trim().length === 0;
}

/* R69, R71: what the copy of a rendered page IS, stated among the gaps of every render block (R49): the first load, never a
   visitor's later view. One copy of the sentence, read by the record and by the caller's words. */
export const RENDER_COPY_STATEMENT = localize("capture-sources.render.copy_first_load_not_scrolled",
  "this is a copy of the page's first load: it was not scrolled, banners and dialogs were not dismissed, and frames and shadow content are not in it, so what a visitor sees beyond the first load is not claimed");

/** @param {string} problem @returns {BlockRefusal} */
const didNotRender = (problem) => ({ ok: false, problem, failure_class: "permanent" });

/** Build the `render` block from a renderer's answer.
 *
 *  Returns `{ ok: true, render }` or `{ ok: false, problem, failure_class }` when the answer is not
 *  a render at all (no document, or a page that did not render: R11). Everything else short of that is RECORDED with
 *  its gaps named, because a render that happened and was partly observed is a
 *  fact, and refusing it would push a caller back to the shell.
 *  `domBound` ({size, bound}, R71) is the caller's judgement of the document's size against the render-DOM bound: a page over
 *  it is not rendered, stated with both figures.
 * @param {ReadAnswer | string | number | boolean | null | undefined} answer @param {RenderBlockOptions} opts
 * @returns {{ok: true, render: RenderBlock} | BlockRefusal} */
export function renderBlock(answer, { pageUrl, shellSha, asked = RENDER_DEFAULTS, at, digests = null, domBound = null }) {
  if (!answer || typeof answer !== "object" || answer.ok !== true)
    return { ok: false, problem: word("render.renderer_answer", { answer: String(answer && typeof answer === "object" && answer.error ? String(answer.error).slice(0, 200) : "no answer") }),
             failure_class: answer && typeof answer === "object" && answer.failure_class === "transient" ? "transient" : "permanent" };
  if (typeof answer.html !== "string" || answer.html.length === 0)
    return didNotRender(word("render.renderer_answered_rendered"));
  if (domBound && Number.isFinite(domBound.size) && Number.isFinite(domBound.bound) && domBound.size > domBound.bound)
    return didNotRender(localize("capture-sources.render.the_page_did_not_render_over_bound",
      "the page did not render: its document is {size} bytes, over the {bound}-byte bound for a rendered page", { size: String(domBound.size), bound: String(domBound.bound) }));
  if (typeof answer.status === "number" && Number.isFinite(answer.status) && answer.status >= 400)
    return didNotRender(localize("capture-sources.render.the_page_did_not_render_status",
      "the page did not render: the page answered with status {status}, which is an error and not the document", { status: String(answer.status) }));
  if (typeof answer.navigated_to === "string" && /^chrome-error:\/\//i.test(answer.navigated_to.trim()))
    return didNotRender(localize("capture-sources.render.the_page_did_not_render_error_page",
      "the page did not render: the browser ended on its own error page, which is not the document"));
  if (isEmptyShell(answer.html))
    return didNotRender(localize("capture-sources.render.the_page_did_not_render_empty_shell",
      "the page did not render: what came back is an empty shell, a document whose body holds no content"));

  /** @type {string[]} */
  const undetermined = [];
  /* The page's host: where the browser ended, else the address asked; an unparseable
     `navigated_to` falls back to `pageUrl` rather than losing the host. */
  /** @param {unknown} u @returns {string | null} */
  const hostOf = (u) => { try { return isStr(u) ? new URL(u).hostname.toLowerCase() : null; } catch { return null; } };
  const pageHost = hostOf(answer.navigated_to) || hostOf(pageUrl);

  /* REQUESTS — counted by outcome; blocked ones by the rule that blocked them. */
  /** @type {RequestCounts | null} */
  let requests = null;
  /** @type {DataEntry[] | null} */
  let data = null;
  /** @type {SubresourceEntry[] | null} */
  let subresources = null;
  if (Array.isArray(answer.requests)) {
    /* D-529: the digest for request i is `digests[i]`, from `keepRenderBodies`; a caller
       that kept nothing passes none, and every loaded subresource then reads undetermined
       saying so — never a hex digest the plane did not compute. */
    const at = new Map(answer.requests.map(/** @returns {[ReadRequest | null, number]} */ (r, i) => [r, i]));
    /** @param {ReadRequest} r @returns {DigestEntry} */
    const digestOf = (r) => {
      const i = at.get(r);
      const d = Array.isArray(digests) && i !== undefined ? digests[i] : null;
      if (d && (HEX64.test(String(d.sha256)) || d.sha256 === "undetermined")) return d;
      /** @type {DigestEntry} */
      const u = { sha256: "undetermined", digest_reason: word("render.group_civicsmith_keep_render") };
      if (HEX64.test(String(r.sha256 || "")) && r.sha256) u.renderer_sha256 = r.sha256;
      return u;
    };
    const rq = answer.requests.flatMap((r) => (r && typeof r === "object" && isStr(r.url) ? [r] : []));
    /** @param {string} o */
    const by = (o) => rq.filter((r) => r.outcome === o).length;
    /** @type {{[rule: string]: number}} */
    const blockedBy = {};
    for (const r of rq) if (r.outcome === "blocked") {
      const k = isStr(r.blocked_by) ? r.blocked_by : "unstated";
      blockedBy[k] = (blockedBy[k] || 0) + 1;
    }
    const unclassified = rq.filter((r) => !/** @type {readonly unknown[]} */ (["completed", "failed", "blocked"]).includes(r.outcome)).length;
    requests = { made: rq.length, completed: by("completed"), failed: by("failed"), blocked: by("blocked"),
                 blocked_by: blockedBy, outcome_unstated: unclassified };
    /* render.data: every DATA-bearing response the render CONSUMED — completed ones.
       A failed or blocked request supplied nothing to the page. */
    /* D-529 — EVERY SUBRESOURCE THE RENDER LOADED, code and layout included (BOB #31:
       a script that ran is recorded; BOB #33: with its digest). `render.data` below is
       the DATA subset of the same loads and carries the same digest, looked up once. */
    subresources = rq.filter((r) => r.outcome === "completed").map((r) => {
      const d = digestOf(r);
      /** @type {SubresourceEntry} */
      const entry = { address: String(r.url), type: isStr(r.type) ? r.type : null, sha256: d.sha256 };
      if (d.sha256 === "undetermined") entry.digest_reason = d.digest_reason;
      else { entry.bytes = d.bytes; entry.body_as = d.body_as; entry.digest_by = "plane"; }
      if (d.renderer_sha256) entry.renderer_sha256 = d.renderer_sha256;
      return entry;
    });
    const undigested = subresources.filter((x) => x.sha256 === "undetermined").length;
    if (undigested)
      undetermined.push(localize("capture-sources.render.subresources_undigested_of_the_length", "subresources: {undigested} of the {length} subresources the render loaded carry no digest, because their bytes were not kept; each names its reason (BOB #33, 2026-09-24)", { undigested: String(undigested), length: String(subresources.length) }));
    data = rq.filter((r) => r.outcome === "completed" && !NON_DATA_BY_TYPE[String(r.type || "").toLowerCase()])
      .map((r) => {
        const o = originOf(r.url, pageHost);
        const d = digestOf(r);
        /** @type {DataParts} */
        const approximatePart = {};
        if (o.approximate) approximatePart.approximate = true;
        /** @type {DataParts} */
        const reasonPart = {};
        if (d.sha256 === "undetermined") reasonPart.digest_reason = d.digest_reason;
        /** @type {DataParts} */
        const claimPart = {};
        if (d.renderer_sha256) claimPart.renderer_sha256 = d.renderer_sha256;
        /* `reported_by` names whose word the ENTRY is (the renderer said this request
           happened); the DIGEST is the plane's over bytes it kept, or `undetermined`. */
        /** @type {DataEntry} */
        const entry = { address: String(r.url), type: isStr(r.type) ? r.type : null, origin: o.origin, host: o.host,
                 ...approximatePart,
                 sha256: d.sha256,
                 ...reasonPart,
                 ...claimPart,
                 reported_by: "renderer" };
        return entry;
      });
  } else {
    undetermined.push(localize("capture-sources.render.requests_the_renderer_did_not", "requests: the renderer did not record the page's requests, so render.requests and render.data are undetermined"));
  }

  /* SCRIPTS — BOB #31: every script executed is named by origin, or the set is
     `undetermined`. Never an empty list standing in for "we could not see". */
  /** @type {string[] | "undetermined"} */
  let scriptsExecuted = "undetermined";
  /** @type {string[] | "undetermined"} */
  let thirdParty = "undetermined";
  if (Array.isArray(answer.scripts)) {
    /** @type {Map<string, string>} */
    const origins = new Map(/** @type {Array<[string, string]>} */ ([]));
    for (const s of answer.scripts) {
      if (!s || !isStr(s.url)) continue;
      const k = originKey(s.url);
      if (!k) continue;
      if (!origins.has(k)) origins.set(k, originOf(s.url, pageHost).origin);
    }
    scriptsExecuted = [...origins.keys()].sort();
    /* `same_site` is NOT the host: originOf says it approximates, and the
       approximation is wrong on shared vendor platforms (item 3's last bullet). */
    thirdParty = [...origins.entries()].filter(([, o]) => o !== "same_host").map(([k]) => k).sort();
  } else {
    undetermined.push(localize("capture-sources.render.scripts_the_renderer_could_not", "scripts: the renderer could not record which scripts executed, so the script set is undetermined (BOB #31)"));
  }

  /** @template T @param {string} k @param {T | null | undefined} v @returns {T | null} */
  const pick = (k, v) => { if (v === null || v === undefined) undetermined.push(word("render.reported_renderer", { key: String(k) })); return v ?? null; };

  /* D-499 — WHICH WAIT FIRED, and the completeness that follows from it. Computed
     here rather than in the literal below so the reading lands in `undetermined[]`
     beside the gap that caused it, and so the classifier is read once. */
  const waitFired = pick("wait.fired", answer.wait && isStr(answer.wait.fired) ? answer.wait.fired : null);
  const firedClass = waitFiredClass(waitFired, asked.wait);
  const completeness = firedClass === "condition" ? "condition_met"
    : firedClass === "settled" ? "settled_with_open_requests" : "undetermined";
  /* D-570 (R26): what the driver reports of the requests the quiet window did not wait
     for — N, and their count and addresses — carried as reported, or null. */
  const ll = answer.wait && answer.wait.long_lived && typeof answer.wait.long_lived === "object" ? answer.wait.long_lived : null;
  /** @type {LongLivedRecord | null} */
  const longLived = ll ? {
    older_than_s: num(ll.older_than_s),
    count: typeof ll.count === "number" && Number.isInteger(ll.count) && ll.count >= 0 ? ll.count : null,
    urls: Array.isArray(ll.urls) ? ll.urls.filter(isStr) : null,
  } : null;
  if (firedClass === "settled")
    undetermined.push(localize("capture-sources.render.completeness_quiet_window_wait", "completeness: {settled}{open_for} — the renderer's wait ended on its quiet window, which does not wait for them, so what they would have brought is undetermined. The capture keeps its grade and its method; these bytes are not presented as the whole page (D-570, BOB #34, 2026-09-25).", {
      settled: String(settledReading(longLived ? longLived.count : null)),
      open_for: longLived && longLived.older_than_s !== null ? localize("capture-sources.render.requests_open_longer_than", " (requests open longer than {older_than_s} s)", { older_than_s: String(longLived.older_than_s) }) : "",
    }));
  else if (firedClass === "timeout")
    undetermined.push(localize("capture-sources.render.completeness_render_incomplete_reading_the", "completeness: {RENDER_INCOMPLETE_READING} — the renderer's wait ended on its timeout{v1}{v2}, so what the page would have shown had the condition been met is undetermined. The capture keeps its grade and its method; these bytes are not presented as the whole page (BOB #32, 2026-09-24).", { RENDER_INCOMPLETE_READING: String(RENDER_INCOMPLETE_READING), v1: String(num(asked.wait && asked.wait.timeout_ms) !== null ? ` (${asked.wait?.timeout_ms} ms asked)` : ""), v2: String(isStr(asked.wait && asked.wait.until) ? localize("capture-sources.render.rather_than_on_the_condition", " rather than on the `{until}` condition", { until: String(asked.wait?.until) }) : "") }));
  else if (firedClass === "undetermined")
    undetermined.push(word("render.completeness_whether_render", { is_str: String(isStr(waitFired)
      ? localize("capture-sources.render.the_renderer_reported_the_wait", "the renderer reported the wait fired on `{waitFired}`, which is neither the `{until}` condition your team's Civicsmith asked for nor a timeout", { waitFired: String(waitFired), until: String((asked.wait && asked.wait.until) || "(none asked)") })
      : word("render.renderer_report_wait")) }));

  undetermined.push(RENDER_COPY_STATEMENT);

  const viewportWidth = answer.viewport && num(answer.viewport.width);
  const viewportHeight = answer.viewport && num(answer.viewport.height);
  /** @type {{long_lived?: LongLivedRecord}} */
  const longLivedPart = {};
  if (longLived) longLivedPart.long_lived = longLived;
  /** @type {RenderBlock} */
  const render = {
    of: shellSha,
    engine: pick("engine", isStr(answer.engine) ? answer.engine : null),
    engine_version: pick("engine_version", isStr(answer.engine_version) ? answer.engine_version : null),
    viewport: pick("viewport", viewportWidth && viewportHeight
      ? { width: viewportWidth, height: viewportHeight } : null),
    dpr: pick("dpr", num(answer.dpr)),
    locale: pick("locale", isStr(answer.locale) ? answer.locale : null),
    timezone: pick("timezone", isStr(answer.timezone) ? answer.timezone : null),
    /* D-499: the renderer's own word, and the plane's three-valued reading of it. */
    wait: { asked: asked.wait, fired: waitFired, fired_class: firedClass, ...longLivedPart },
    /* D-499 / BOB #32: `condition_met` says the wait ended on the condition ASKED —
       not that the page was finished, which no renderer reports. `undetermined`
       carries its reason in `undetermined[]` above. The GRADE is untouched either
       way: grade tracks directness, never technique or completeness. */
    completeness,
    elapsed_ms: pick("elapsed_ms", num(answer.elapsed_ms)),
    navigated_to: isStr(answer.navigated_to) ? answer.navigated_to : null,
    status: num(answer.status),
    requests,
    subresources,
    data,
    scripts_executed: scriptsExecuted,
    third_party_executed: thirdParty,
    asked: { viewport: asked.viewport, dpr: asked.dpr, locale: asked.locale, timezone: asked.timezone },
    at: at || null,
    undetermined,
  };
  return { ok: true, render };
}

/** THE AUTHORITY RULE (CLIENT-RENDERED.md, DESIGNED 2026-09-21 item 3), at document grain.
 *
 *  `determined`, as the served shell's authority, ONLY when ALL of:
 *    - the shell's own authority is determined (a member asserted it);
 *    - `render.data` is known and every entry is `same_host`;
 *    - `render.third_party_executed` is known and EMPTY.
 *  Otherwise `undetermined`, with a dated basis naming each other origin and the
 *  axis it touched. Never `determined` as the host when another origin supplied
 *  data or ran code: that is crediting a city with a vendor's copy.
 * @param {{asserted?: string | null, render: RenderBlock, at?: unknown}} args @returns {RenderedAuthority} */
export function renderedAuthority({ asserted, render, at }) {
  /** @type {string[]} */
  const reasons = [];
  if (!asserted) reasons.push(word("render.served_shell_authority"));
  if (!Array.isArray(render.data)) reasons.push(word("render.origins_supplied_data"));
  else {
    /** @type {Map<string, string>} */
    const foreign = new Map(/** @type {Array<[string, string]>} */ ([]));
    for (const d of render.data) if (d.origin !== "same_host") {
      const k = originKey(d.address) || String(d.host || d.address);
      foreign.set(k, d.origin);
    }
    for (const [k, o] of [...foreign.entries()].sort())
      reasons.push(localize("capture-sources.render.k_supplied_data_v1", "{k} supplied data ({v1})", { k: String(k), v1: String(o === "same_site" ? "same_site, which approximates and is not the host" : o) }));
  }
  if (!Array.isArray(render.third_party_executed))
    reasons.push(localize("capture-sources.render.which_scripts_executed_is", "which scripts executed is undetermined: the renderer could not record the script set (BOB #31)"));
  else for (const k of render.third_party_executed) reasons.push(`${k} ran code`);

  if (reasons.length === 0 && asserted)
    return { authority_state: "determined", authority: asserted,
             authority_basis: word("render.asserted_capturing_caller", { at: String(at) }) };
  return { authority_state: "undetermined",
           authority_basis: localize("capture-sources.render.rendered_capture_at_reasons_a", "rendered capture, {at}: {reasons}. A person resolves this by an assertion carrying its basis (CLIENT-RENDERED.md, DESIGNED 2026-09-21 item 3).", { at: String(at), reasons: String(reasons.join("; ")) }),
           authority_other_origins: Array.isArray(render.data) || Array.isArray(render.third_party_executed)
             ? [...new Set([
                 ...(Array.isArray(render.data) ? render.data.filter((d) => d.origin !== "same_host").map((d) => originKey(d.address)).flatMap((k) => (k ? [k] : [])) : []),
                 ...(Array.isArray(render.third_party_executed) ? render.third_party_executed : []),
               ])].sort()
             : "undetermined" };
}

/** Which renderer this instance has. THE SEAM.
 *
 *  `env.RENDERER` — a service binding answering `POST /render` with `RENDER_ANSWER`.
 *  A test injects it as `env.RENDERER` (`test/m/capture-sources/render.test.mjs`,
 *  R18); a render fleet member would be bound here the same way PDF_WORKER and
 *  OCR_WORKER are. IT GOES FIRST
 *  ON PURPOSE: an instance that has been given a dedicated renderer meant it, and
 *  a browser binding beside it is the fallback, not the override.
 *
 *  `env.BROWSER` — a Browser Rendering binding, DRIVEN IN-PLANE SINCE D-490
 *  (`browserrender.mjs`, a CDP client over the binding's two endpoints). D-64
 *  shipped this branch as `browser-binding-without-driver`, answering 501
 *  RENDER_NO_RENDERER (C-83.3) on every instance; that is what D-490 closes. Read
 *  `browserrender.mjs`'s header for why the driver is written here rather than
 *  taken from `@cloudflare/puppeteer`, which the plane's test harness MEASURABLY
 *  cannot carry, and for what the alternative (a fourth fleet member) would be.
 *
 *  THE `browser-binding-without-driver` KIND SURVIVES, NARROWED to what it now
 *  actually means: a `BROWSER` bound to something that is not a Fetcher, so there
 *  is nothing to speak CDP to. That is a real state — an instance can bind the
 *  name to the wrong thing — and it keeps C-83.3's second sentence true instead of
 *  leaving a refusal whose condition nothing can reach.
 *
 *  NOT YET VERIFIED LIVE, AND SAYING SO IS THE POINT: DIST-11 (2026-09-24) declared
 *  `BROWSER` in `wrangler.jsonc` and taught the deploy derivation and newgroup the
 *  class, so a plane holds the binding from its NEXT release; no deployed instance
 *  holds it yet (CONDUCT #20 at c20-batch25, where D-490 met DIST-11). The driver is
 *  driven, in plain Node, against a fake that speaks the binding's own protocol
 *  (`test/m/capture-sources/browserrender.test.mjs`), which proves the DRIVER and
 *  proves nothing about Cloudflare's service.
 * @param {RenderEnv | null | undefined} env @returns {Renderer} */
export function rendererFor(env) {
  const service = env && env.RENDERER;
  if (service && typeof service.fetch === "function")
    return { kind: "service", render: async (req) => {
      /** @type {Response} */
      let r;
      /* A service that cannot be reached is a failed render, answered as R19's driver
         answers one, never a rejection the caller has to catch. */
      try {
        r = await service.fetch("http://renderer/render", {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) });
      } catch (e) {
        return { ok: false, error: localize("capture-sources.render.the_renderer_service_could_not", "the renderer service could not be reached: {String}", { String: String(String(errorWords(e)).slice(0, 200)) }) };
      }
      /* The service's answer is a renderer's answer, read as this module reads one (R18). */
      return /** @type {Promise<RenderAnswer | RenderFailure | ServiceFailure>} */ (r.json().catch(() => ({ ok: false, error: localize("capture-sources.render.the_renderer_answered_http_status", "the renderer answered HTTP {status} with no JSON", { status: String(r.status) }) })));
    } };
  if (env && env.BROWSER && typeof env.BROWSER.fetch === "function")
    return browserBindingRenderer(env.BROWSER);
  if (env && env.BROWSER)
    return { kind: "browser-binding-without-driver", render: null };
  return { kind: "none", render: null };
}
