/* D-490 — THE IN-PLANE RENDERER: a CDP driver over the Browser Rendering binding,
 * so `render: true` stops answering 501 on an instance that has one.
 *
 * Design: `docs/development/CLIENT-RENDERED.md` §"There is no collision: rendering
 * is available on the free tier" (an instance on EITHER plan can render, so the
 * driver is unconditional and only the allowance differs) and §"What must be
 * recorded on a rendered capture" (every field below exists because that section
 * names it). D-64 built the RECORD half and the seam; this is the RENDERER half.
 *
 * WHAT THIS MODULE IS. `render.mjs` is the pure half: given a renderer's answer it
 * derives everything the record says. This module PRODUCES that answer from a real
 * browser, and it is the only place in `src/` that knows what CDP is. It returns
 * the `RENDER_ANSWER` shape `render.mjs` documents and nothing else; every rule
 * about what a rendered capture RECORDS stays there, where a suite can drive it
 * without a browser.
 *
 * ---- WHY THERE IS NO `@cloudflare/puppeteer` HERE, MEASURED 2026-09-24 --------
 *
 * D-490's row named `@cloudflare/puppeteer` as the driver, and the plane CANNOT
 * carry it. MEASURED, not reasoned: with `import puppeteer from "@cloudflare/puppeteer"`
 * added to `src/render.mjs`, `node test/rendered-capture.test.mjs` died at its first
 * `new Miniflare(...)` with
 *
 *   MiniflareCoreError [ERR_MODULE_RULE]: Unable to resolve "src/render.mjs"
 *   dependency "@cloudflare/puppeteer": no matching module rules.
 *   If you're trying to import an npm package, you'll need to bundle your Worker first.
 *
 * The plane's miniflare suites run its source RAW (`modules: true, modulesRoot:
 * "/"`, `scriptPath` on the source; then `src/index.mjs`, today the plane's entry
 * `src/plane/index.mjs`, as in `test/m/host-governor/ops.test.mjs`), so workerd
 * resolves the module graph from disk and a BARE specifier matches no rule. That
 * is not specific to a static import: a dynamic `import("@cloudflare/puppeteer")`
 * fails the same way, because miniflare walks dynamic specifiers in the same pass
 * (measured on a throwaway worker, same `ERR_MODULE_RULE`). So the choice was not
 * "puppeteer or a hand-rolled client"; it was "a renderer, or the miniflare
 * suites": every one of them fails at construction, not at the render.
 *
 * The dependency is also not free where it does work: `@cloudflare/puppeteer@1.4.0`
 * is 80 packages and 32 MB installed, and bundles to 670,061 B for the plane's
 * recipe — but ONLY with `conditions: ["workerd","worker","browser"]` and
 * `mainFields: ["browser","module","main"]`, neither of which the shared fleet
 * RECIPE (`scripts/fleet-bundle.mjs`) has or may vary per member. With the recipe as
 * it stands esbuild cannot resolve it at all (19 errors: `debug`, `ws`, `zlib`,
 * `stream`, `tty`, `util`). So adopting it is a change to the FLEET's build recipe
 * and to every member's committed artifact, which is not this row's ground.
 *
 * WHAT WE GIVE UP BY NOT USING IT, STATED: puppeteer's page API (selectors,
 * `waitForFunction`, screenshots, PDF export) and its maintenance of the CDP
 * surface. What a capture needs is narrower than that and is written out below.
 * THE HONEST NAME FOR THE ALTERNATIVE, if the estate wants puppeteer: rendering
 * moves to a FOURTH FLEET MEMBER bound at `env.RENDERER`, which the seam in
 * `render.mjs` already admits and which is how `pdf-worker` (unpdf) and
 * `ocr-worker` (wasm tesseract) already carry dependencies the plane cannot. That
 * is DIST's and FLEET's ground, not CAPTURE's, and it is named in this item's
 * report rather than assumed.
 *
 * ---- WHAT THE BINDING IS, READ FROM THE VENDOR'S OWN ARTIFACT ----------------
 *
 * NOT from documentation: from `@cloudflare/puppeteer@1.4.0`'s own source, read
 * 2026-09-24 (`cloudflare/PuppeteerWorkers.js`, `cloudflare/WorkersWebSocketTransport.js`).
 * A Browser Rendering binding is a plain Fetcher on a host the binding ignores, and
 * the whole protocol is two calls:
 *
 *   POST https://fake.host/v1/devtools/browser        -> 200 {"sessionId": "..."}
 *   GET  https://fake.host/v1/devtools/browser/<id>   with `Upgrade: websocket`
 *                                                     -> 101, `response.webSocket`
 *
 * and then raw CDP JSON over that socket. It is THEIR claim that these are the
 * endpoints — it is their client — and it is UNVERIFIED AGAINST THE LIVE SERVICE
 * here, because no instance has the binding until DIST-11 deploys it.
 * `test/m/capture-sources/browserrender.test.mjs` (R19–R26) drives this driver
 * against a fake, in plain Node, that speaks exactly this protocol, which proves
 * the DRIVER and proves nothing about the service.
 */

import { SUBRESOURCE_CAP, SUBRESOURCE_MAX, SUBRESOURCE_BUDGET } from "./subresources.mjs";
import { isPublicHttpsLocator } from "./record-grammar/index.mjs";
import { isOwnHost } from "./capture-sources/own-hosts.mjs";
import { word, localize } from "./setup-words/index.mjs";

/**
 * A viewport as asked and as answered: whole CSS pixels.
 * @typedef {Object} Viewport
 * @property {number} width
 * @property {number} height
 */
/**
 * The wait a render is asked for (R20, R23): the condition that ends it, and its bound.
 * @typedef {Object} RenderWaitAsked
 * @property {string} [until] "networkidle" or "load"; any other word waits to the deadline or the quiet window
 * @property {number | undefined} [timeout_ms] absent or under 1,000 reads as R20 says
 */
/**
 * What a render is asked (R18–R20, R64): the address and the environment. Every member is read as the caller sends it;
 * a member that is absent or malformed is read as R20 and R21 say, never refused.
 * @typedef {Object} RenderRequest
 * @property {unknown} [url] the page's address
 * @property {unknown} [navigation_timeout_ms] the navigation bound; absent or under 1,000 reads as R20 says
 * @property {{width?: unknown, height?: unknown} | null} [viewport]
 * @property {unknown} [dpr]
 * @property {unknown} [locale] a language tag; not a non-empty text is not asked of the browser
 * @property {unknown} [timezone] a time-zone name; not a non-empty text is not asked of the browser
 * @property {RenderWaitAsked | null} [wait]
 * @property {unknown} [own_hosts] the group's own hosts (R65's list); not a list refuses nothing on that arm
 */
/**
 * One request of a render's ledger, as the answer gives it (R22, R25).
 * @typedef {Object} RequestRecord
 * @property {string} url
 * @property {string} type lowercased; "other" when the browser gave none
 * @property {string} outcome "completed", "failed", "blocked" or "pending"
 * @property {number} [status]
 * @property {string} [blocked_by] the browser's rule name, or R64's reason
 * @property {string} [body_base64] the body's exact bytes
 * @property {string} [body_text] the browser's decoding of a text body
 * @property {string} [body_unavailable] why the body was not collected
 */
/**
 * A script resource the engine parsed (R22).
 * @typedef {Object} ScriptRecord
 * @property {string} url
 */
/**
 * R26: the requests the quiet window did not wait for.
 * @typedef {Object} LongLivedReport
 * @property {number} older_than_s N, in seconds
 * @property {number} count
 * @property {string[]} urls
 */
/**
 * Which wait ended the render (R23, R26).
 * @typedef {Object} AnswerWait
 * @property {RenderWaitAsked | null} condition what was asked
 * @property {string} fired "load", "networkidle", "quiet_excluding_long_lived" or "timeout"
 * @property {LongLivedReport} [long_lived]
 */
/**
 * R68: the whole milliseconds each phase took; `quiet` null when the load event never fired.
 * @typedef {Object} PhasesMs
 * @property {number} session
 * @property {number} load
 * @property {number | null} quiet
 * @property {number} bodies
 */
/**
 * A render that happened (R19): every field observed or `null`.
 * @typedef {Object} RenderAnswer
 * @property {true} ok
 * @property {string} html the serialised document after the wait
 * @property {string | null} engine
 * @property {string | null} engine_version
 * @property {Viewport | null} viewport null when the override was not accepted
 * @property {number | null} dpr
 * @property {string | null} locale
 * @property {string | null} timezone
 * @property {AnswerWait} wait
 * @property {number} elapsed_ms
 * @property {PhasesMs} phases_ms
 * @property {string | null} navigated_to
 * @property {number | null} status the main frame's document status
 * @property {RequestRecord[] | null} requests null when the network domain did not record them
 * @property {ScriptRecord[] | null} scripts null when the debugger domain would not enable
 */
/**
 * A render that failed (R19, R69).
 * @typedef {Object} RenderFailure
 * @property {false} ok
 * @property {string} error a sentence naming what failed
 * @property {number} elapsed_ms whole milliseconds from the session's opening to its close
 * @property {"transient" | "permanent"} failure_class
 * @property {string} detail the error's words, at most 200 characters
 */
/** @typedef {"NOT_A_PUBLIC_LOCATOR" | "OWN_HOST"} BlockedReason R64's reasons for holding a request back */
/**
 * What the binding's fetch is asked: a method, and the upgrade's headers.
 * @typedef {Object} BindingInit
 * @property {string} [method]
 * @property {{[name: string]: string}} [headers]
 */
/**
 * The Browser Rendering binding's answer to one of its two calls.
 * @typedef {Object} BindingAnswer
 * @property {number} status
 * @property {() => Promise<string>} text
 * @property {() => Promise<unknown>} json
 * @property {CdpSocket | null} [webSocket] present when the upgrade was made
 */
/** @typedef {(url: string, init: BindingInit) => Promise<BindingAnswer>} BindingFetch */
/**
 * What is handed as a binding and is none: no `fetch` to speak to. A render over it fails by name (R19).
 * @typedef {{fetch?: undefined}} NotABinding
 */
/**
 * A Browser Rendering binding: a Fetcher on a host it ignores.
 * @typedef {Object} BrowserBinding
 * @property {BindingFetch} fetch
 */
/**
 * An event the CDP socket gives.
 * @typedef {Object} SocketEvent
 * @property {string | ArrayBuffer | ArrayBufferView} [data]
 */
/**
 * The socket a session's upgrade hands over.
 * @typedef {Object} CdpSocket
 * @property {() => void} accept
 * @property {(data: string) => void} send
 * @property {() => void} close
 * @property {(type: string, fn: (ev: SocketEvent) => void) => void} addEventListener
 */
/**
 * A target the browser lists.
 * @typedef {Object} TargetInfo
 * @property {string} [type]
 * @property {string} [targetId]
 */
/**
 * The members of a CDP command's result that this driver reads, each as the protocol may send it or not.
 * @typedef {Object} CdpResult
 * @property {string} [product] Browser.getVersion
 * @property {TargetInfo[]} [targetInfos] Target.getTargets
 * @property {string} [targetId] Target.createTarget
 * @property {string} [sessionId] Target.attachToTarget
 * @property {string} [errorText] Page.navigate
 * @property {string} [frameId] Page.navigate
 * @property {{value?: unknown}} [result] Runtime.evaluate
 * @property {string} [body] Network.getResponseBody
 * @property {boolean} [base64Encoded] Network.getResponseBody
 */
/**
 * The members of a CDP event's parameters that this driver reads.
 * @typedef {Object} CdpParams
 * @property {string} [requestId]
 * @property {{url?: string}} [request]
 * @property {string} [resourceType]
 * @property {string} [frameId]
 * @property {string} [networkId]
 * @property {string} [sessionId]
 * @property {string} [url]
 * @property {{status?: number}} [redirectResponse]
 * @property {string} [type]
 * @property {{status?: number}} [response]
 * @property {string} [blockedReason]
 */
/**
 * One message the browser sends over the socket: a command's reply or an event.
 * @typedef {Object} CdpMessage
 * @property {number} [id]
 * @property {{message?: string}} [error]
 * @property {CdpResult} [result]
 * @property {string} [method]
 * @property {string} [sessionId]
 * @property {CdpParams} [params]
 */
/**
 * The CDP connection over one socket.
 * @typedef {Object} CdpConnection
 * @property {(method: string, params?: object, sessionId?: string, timeoutMs?: number) => Promise<CdpResult>} send
 * @property {(fn: (m: CdpMessage) => void) => void} on
 * @property {() => void} close
 */
/**
 * One request in the driver's own ledger while the render runs.
 * @typedef {Object} LedgerEntry
 * @property {string} [rid] the browser's request id; none for a request the hold refused before the ledger met it
 * @property {string} url
 * @property {string} type
 * @property {string} outcome
 * @property {number | null} status
 * @property {string | null} [blocked_by]
 * @property {number} since when this hop started, by the render's clock
 * @property {boolean} [redirect]
 * @property {string} [body_base64]
 * @property {string} [body_text]
 * @property {string} [body_unavailable]
 */
/**
 * The body collector of one render (R25, R68).
 * @typedef {Object} BodyCollector
 * @property {(e: LedgerEntry) => void} offer
 * @property {(entries: LedgerEntry[]) => Promise<boolean>} finish
 * @property {() => void} stop
 */
/**
 * The renderer a binding gives, in `rendererFor`'s shape.
 * @typedef {Object} BindingRenderer
 * @property {"browser-binding"} kind
 * @property {(req: RenderRequest | null | undefined) => Promise<RenderAnswer | RenderFailure>} render
 */

/** What an error says: its message, else the value itself, as `(e && e.message) || e` reads it.
 * @param {unknown} e @returns {unknown} */
const errorWords = (e) => ((e !== null && (typeof e === "object" || typeof e === "function") && "message" in e && e.message) || e);
/** Whether an error carries R69's transient mark.
 * @param {unknown} e @returns {boolean} */
const isTransient = (e) => !!(e !== null && (typeof e === "object" || typeof e === "function") && "transient" in e && e.transient === true);

/* The host the binding ignores; puppeteer's own constant, kept identical so the
   two clients are visibly speaking to the same endpoints. */
const FAKE_HOST = "https://fake.host";

/* Sent because puppeteer sends one. UNVERIFIED: nothing in the vendor's artifact
   says the service VALIDATES it, and we cannot ask a service no instance is bound
   to. If the live binding refuses an unknown client, the render fails as
   RENDER_FAILED naming the upgrade's status, which is a visible failure rather
   than a silent one. */
const CLIENT_HEADER = "bio-plane";

/* How long a quiet network must stay quiet before `networkidle` is called. A
   CHOICE, not a measurement: puppeteer's own `networkidle0` uses 500 ms and this
   matches it so the two agree about what the word means. */
const IDLE_QUIET_MS = 500;

/* D-570 (R26) — THE QUIET WINDOW THAT DOES NOT WAIT FOR LONG-LIVED REQUESTS. BOB #34,
   2026-09-25, ruled (c): after the load event the wait also ends when, for IDLE_QUIET_MS,
   no request YOUNGER than N is in flight, N set from a measurement and never picked. A page
   that holds a request open (an event stream, a long poll) never goes network-idle, so
   without this every render of it ends on its timeout (M-151: 16 of 16 on the corpus's
   founding client-rendered source).
   MEASURED 2026-09-27 02:15–02:47Z by CAPTURE-SOURCES #1 (T4), extending M-151 with its own
   instrument: headless Chromium Chrome/141.0.7390.37 (/opt/pw-browsers/chromium) over CDP by
   puppeteer-core@23, through the container's egress proxy (trust pinned to its CA by SPKI), a
   fresh incognito context per run, viewport 1280x800, 60 s of observation after Page.navigate,
   every request's start and end recorded; 8 runs of each of oaklandca.opengov.com/transparency,
   oaklandca.opengov.com/, data.oaklandca.gov/ and (server-rendered control)
   oakland.legistar.com/Calendar.aspx. Harness sha256 118fad49…, rows f727eab5…, analysis 60f366cd….
   - Requests that ENDED on the client-rendered sources: n = 1,597, median 301 ms, p99 1,148 ms,
     MAX 1,968 ms.
   - Requests that NEVER ended in 60 s: only on the two opengov addresses, 4 in every run (32 of 32
     per address): a LaunchDarkly event stream (clientstream.launchdarkly.com), two
     platform.twitter.com widget frames and a www.facebook.com plugin frame, each started 2.0 s or
     more after navigation. The social frames may be held open by this egress path rather than by
     the site; either way they are what the wait would stall on.
   THE RULE, as M-151's: N = twice the tail of the lifetimes of requests that ended, rounded UP to
   the next whole second: 2 x 1,968 = 3,936 ms, so N = 4 s. Replayed over the 32 recorded runs with
   the 15 s wait: WITHOUT the rule both opengov addresses end on the timeout in 16 of 16 runs; WITH
   N = 4 s they settle by this rule in 16 of 16, at 8.4-10.0 s from navigation, naming 4 long-lived
   requests each; data.oaklandca.gov and legistar end on networkidle in 16 of 16 either way, at the
   same instants. NOT MEASURED: Cloudflare's browser and network, other client-rendered sources, a
   slow day; a request that legitimately runs longer than N while bringing data would be excluded,
   and the record then says "settled", never "complete". */
const LONG_LIVED_AFTER_MS = 4000;
/* D-520: the least of the render's bound kept for serialising the document after the wait. */
const SERIALISE_MS = 1000;

/* D-529 — HOW LONG THE DRIVER SPENDS COLLECTING RESPONSE BODIES, in total, after
   the wait. A CHOICE, not a measurement. It is bounded so the render stays inside
   what D-492 RESERVES at admission (navigation timeout + wait timeout): this driver's
   navigation and wait share ONE deadline of the wait timeout, so the navigation half
   of the reservation is the slack this phase spends. Past the bound, a body not yet
   collected is `body_unavailable` saying so — its digest reads undetermined. */
const BODY_PHASE_MS = 10000;
const BODY_CALL_MS = 5000;

/* F19 (R64; K1881) — EVERY REQUEST A RENDER MAKES IS HELD IN THE BROWSER AND LET GO ONLY TO A PUBLIC LOCATOR OFF THE
   GROUP'S OWN HOSTS. A rendered page runs its own scripts, and without this they could make the group's browser ask
   anything: a literal IP, `localhost`, an `http:` address, the group's own Civicsmith or a fleet member. The hold is the
   browser's request interception (`Fetch.enable` for every URL), enabled on the page and on every frame and worker the
   page starts (`Target.setAutoAttach`, each child held paused until its own hold is on, and never resumed when it cannot
   be), before `Page.navigate`. Each paused request is answered `Fetch.continueRequest` or `Fetch.failRequest`
   (`BlockedByClient`), never sent first. WebSockets are not paused by interception, and none is ever an `https:`
   locator, so `Network.setBlockedURLs` refuses `ws://*` and `wss://*` on the same targets; the browser applies it only
   on an enabled network domain, so a render whose network domain will not enable fails, as one whose interception will
   not. `data:` and `blob:` addresses reach no host and are let go. */
export const RENDER_BLOCKED_REASONS = Object.freeze({
  NOT_A_PUBLIC_LOCATOR: localize("capture-sources.browserrender.it_is_not_a_public", "it is not a public https address"),
  OWN_HOST: localize("capture-sources.browserrender.its_host_is_one_of", "its host is one of your team's own (where your team's Civicsmith or its fleet is reached)"),
});
const FETCH_PATTERNS = Object.freeze([{ urlPattern: "*", requestStage: "Request" }]);
const SOCKET_PATTERNS = Object.freeze(["ws://*", "wss://*"]);
const GUARD_CALL_MS = 5000;

/** R64: null when the request may go, else the reason it is held back.
 * @param {string} url @param {unknown} ownHosts @returns {BlockedReason | null} */
function requestRefusal(url, ownHosts) {
  if (typeof url === "string" && /^(?:data|blob):/i.test(url)) return null;
  if (!isPublicHttpsLocator(url)) return "NOT_A_PUBLIC_LOCATOR";
  /** @type {string | null} */
  let host = null;
  try { host = new URL(url).hostname; } catch { return "NOT_A_PUBLIC_LOCATOR"; }
  return isOwnHost(host, ownHosts) ? "OWN_HOST" : null;
}
/** @param {string} url @param {BlockedReason} reason */
const refusedSentence = (url, reason) => word("browserrender.text.refused_sent", { url: String(url), reason: String(reason), render_blocked_reasons: String(RENDER_BLOCKED_REASONS[reason]) });

/* R69 (fix round 9, G137c, X23): a failed render is `transient` (the render may be asked again) when no session could be had: the
   binding refused one, it was rate-limited (three new browsers a second), or the open bound was spent; every other failure is
   `permanent`. The mark rides on the error the opening throws. */
/** @param {Error & {transient?: boolean}} e */
const transientFailure = (e) => { e.transient = true; return e; };
const DETAIL_CHARS = 200;

/** Open a CDP socket on a fresh browser session. Throws with a sentence naming
 *  which of the two calls failed and what it answered — never a bare `undefined`.
 * @param {BrowserBinding | NotABinding | null | undefined} binding @returns {Promise<{sessionId: string, ws: CdpSocket}>} */
async function openSession(binding) {
  /* What is not a binding fails here with the language's own words, as calling its `fetch` would. */
  if (binding === null || binding === undefined) throw new TypeError(`Cannot read properties of ${binding} (reading 'fetch')`);
  if (typeof binding.fetch !== "function") throw new TypeError("binding.fetch is not a function");
  const acq = await binding.fetch(`${FAKE_HOST}/v1/devtools/browser`, { method: "POST" });
  if (acq.status !== 200) {
    const text = await acq.text().catch(() => "");
    throw transientFailure(new Error(`the Browser Rendering binding refused a session: HTTP ${acq.status} ${text.slice(0, 200)}`));
  }
  /** @type {unknown} */
  let sessionId = null;
  /* The binding's answer is read as the protocol's (R19): a member it lacks is no session. */
  try { sessionId = /** @type {{sessionId?: unknown}} */ (await acq.json()).sessionId; } catch { sessionId = null; }
  if (typeof sessionId !== "string" || !sessionId)
    throw new Error("the Browser Rendering binding acquired a session with no sessionId");
  const up = await binding.fetch(`${FAKE_HOST}/v1/devtools/browser/${sessionId}`, {
    headers: { Upgrade: "websocket", "cf-brapi-client": CLIENT_HEADER } });
  if (!up.webSocket) {
    const refused = new Error(`the Browser Rendering binding did not upgrade session ${sessionId} to a websocket (HTTP ${up.status})`);
    throw up.status === 429 || up.status >= 500 ? transientFailure(refused) : refused;
  }
  up.webSocket.accept();
  return { sessionId, ws: up.webSocket };
}

/* R68 — HOW MANY BODIES ARE ASKED FOR AT ONCE. A CHOICE, not a measurement: a handful, so a page of many slow
   sub-resources costs about its slowest few and not their sum, and the browser is not asked for hundreds of
   buffers in one breath. */
export const BODY_CONCURRENCY = 6;

/** D-529, R25, R68 — the bytes of every response the render LOADED, as the browser has them.
 *  `Network.getResponseBody` per completed request, BOUNDED in count, bytes and time by
 *  subresource capture's own ceilings and `BODY_PHASE_MS`. Mutates each entry to carry
 *  `body_base64` (exact bytes), `body_text` (the browser's decoding of a text body, which
 *  is what CDP returns for text) or `body_unavailable` (the browser's or the bound's own
 *  sentence). The driver hashes NOTHING: the plane hashes what it keeps (`render.mjs`
 *  `keepRenderBodies`), so the digest on the record is never the renderer's word.
 *
 *  R68: the collector takes a body AS ITS LOAD COMPLETES (`offer`, from the load's own event), up to
 *  BODY_CONCURRENCY at a time, so the bodies are collected during the load and not one after another once the
 *  page is quiet. `finish` offers what was not offered (a redirect hop, which is closed as it is met), waits for
 *  the bodies still outstanding, and ends the phase at the least of BODY_PHASE_MS from the call and `until`, the
 *  render's own bound: a body not collected by then is `body_unavailable` saying so, and never filled later.
 * @param {CdpConnection} conn @param {string} sessionId @param {{now: () => number, until: number}} opts
 * @returns {BodyCollector} */
function bodyCollector(conn, sessionId, { now, until }) {
  /** @type {LedgerEntry[]} */
  const queue = [];
  /** @type {Set<LedgerEntry>} */
  const seen = new Set(/** @type {LedgerEntry[]} */ ([]));
  /** @type {Set<LedgerEntry>} */
  const active = new Set(/** @type {LedgerEntry[]} */ ([]));
  /** @type {WeakSet<LedgerEntry>} */
  const abandoned = new WeakSet(/** @type {LedgerEntry[]} */ ([]));
  let taken = 0, spent = 0, stopped = false;
  /** @type {(() => void) | null} */
  let notify = null;
  const pump = () => {
    while (!stopped && queue.length && active.size < BODY_CONCURRENCY) {
      /* The ceilings are held in the order the loads completed: a slot is reserved for a body in flight, and a
         later body takes the slot of one that failed. */
      if (taken + active.size >= SUBRESOURCE_CAP) {
        if (active.size === 0) for (const e of queue.splice(0)) e.body_unavailable = `past the ${SUBRESOURCE_CAP}-body ceiling`;
        break;
      }
      if (spent >= SUBRESOURCE_BUDGET) {
        for (const e of queue.splice(0)) e.body_unavailable = word("browserrender.body_unavailable.byte_body_budget", { subresource_budget: String(SUBRESOURCE_BUDGET) });
        break;
      }
      const left = until - now();
      if (left <= 0) break;
      const e = queue.shift();
      if (!e) break;
      active.add(e);
      conn.send("Network.getResponseBody", { requestId: e.rid }, sessionId, Math.min(BODY_CALL_MS, left)).then((b) => {
        if (abandoned.has(e)) return;
        if (typeof b.body !== "string") { e.body_unavailable = word("browserrender.body_unavailable.browser_answered_body"); return; }
        /* The bound is on what the PLANE will keep, so it is taken on the decoded size;
           base64 is 4/3 of it and a text body is at least its character count. */
        const size = b.base64Encoded ? Math.floor(b.body.length * 3 / 4) : b.body.length;
        if (size > SUBRESOURCE_MAX) { e.body_unavailable = word("browserrender.body_unavailable.body_bytes_over", { size: String(size), subresource_max: String(SUBRESOURCE_MAX) }); return; }
        if (spent >= SUBRESOURCE_BUDGET) { e.body_unavailable = word("browserrender.body_unavailable.byte_body_budget", { subresource_budget: String(SUBRESOURCE_BUDGET) }); return; }
        if (b.base64Encoded) e.body_base64 = b.body; else e.body_text = b.body;
        taken++; spent += size;
      }, /** @param {unknown} err */ (err) => {
        if (abandoned.has(e)) return;
        /* The browser REFUSES bodies it no longer holds (evicted, or a resource type it
           never buffers). Its own words are the reason, never ours. */
        e.body_unavailable = word("browserrender.body_unavailable.browser_would_give", { err: String(String(errorWords(err)).slice(0, 200)) });
      }).finally(() => { active.delete(e); pump(); if (notify) notify(); });
    }
  };
  /** @param {LedgerEntry} e */
  const offer = (e) => {
    if (seen.has(e) || e.outcome !== "completed") return;
    seen.add(e);
    if (e.redirect) { e.body_unavailable = word("browserrender.body_unavailable.redirect_hop_whose"); return; }
    if (!e.rid) { e.body_unavailable = word("browserrender.body_unavailable.browser_gave_request"); return; }
    queue.push(e);
    pump();
  };
  return {
    offer,
    /** Ends the phase; answers once every entry carries a body or the reason it has none.
        Answers whether it had to wait at all: a phase that did no work is not timed (R68).
        @param {LedgerEntry[]} entries @returns {Promise<boolean>} */
    async finish(entries) {
      for (const e of entries) offer(e);
      const phaseEnd = Math.min(now() + BODY_PHASE_MS, until);
      let waited = false;
      while ((queue.length || active.size) && now() < phaseEnd) {
        pump();
        if (queue.length || active.size) { waited = true; await new Promise(/** @param {(value?: unknown) => void} r */ (r) => { notify = () => r(); setTimeout(r, 25); }); }
      }
      stopped = true; notify = null;
      const sentence = phaseEnd === until
        ? word("browserrender.text.render_reserved_bound")
        : word("browserrender.text.ms_body_collection", { body_phase_ms: String(BODY_PHASE_MS) });
      for (const e of queue.splice(0)) e.body_unavailable = sentence;
      for (const e of active) { abandoned.add(e); e.body_unavailable = sentence; }
      return waited;
    },
    stop() { stopped = true; queue.splice(0); },
  };
}

/** D-529, R25, R68: collects the bodies of `entries` over `conn` within the bound, as `bodyCollector` says; exported for tests.
 * @param {CdpConnection} conn @param {string} sessionId @param {LedgerEntry[]} entries
 * @param {{now?: () => number, until?: number}} [opts] `now` the render's clock; `until` the render's own bound
 * @returns {Promise<void>} */
export async function collectBodies(conn, sessionId, entries, { now = () => Date.now(), until = Infinity } = {}) {
  /* CONDUCT #22 (c22-batch29), composing D-529 with D-520: D-520 makes the render honour its
     navigation bound, so the navigation half of the reservation is no longer slack this phase
     can assume; the phase also ends at `until`, the render's own `navMs + timeoutMs`. */
  await bodyCollector(conn, sessionId, { now, until }).finish(entries);
}

/* D-520: the session opening, inside the navigation bound. `binding.fetch` takes no
   timeout of its own, so the two calls race a timer; a binding that never answers fails
   the render by name instead of holding the isolate past what was reserved for it. */
/** @param {BrowserBinding | NotABinding | null | undefined} binding @param {number} ms @returns {Promise<{sessionId: string, ws: CdpSocket}>} */
async function boundedOpen(binding, ms) {
  /** @type {(e: Error) => void} */
  let expireWith = () => {};
  /** @type {Promise<never>} */
  const expire = new Promise((_, reject) => { expireWith = (e) => reject(e); });
  const timer = setTimeout(() => expireWith(transientFailure(new Error(`the Browser Rendering binding gave no session within the ${ms} ms navigation bound`))), ms);
  const opening = openSession(binding);
  try { return await Promise.race([opening, expire]); }
  catch (e) {
    /* A session the binding hands out AFTER the bound expired is closed as soon as it
       arrives: nothing will use it, and an open session spends the allowance. */
    opening.then((s) => { try { s.ws.close(); } catch { /* already closed */ } }, () => {});
    throw e;
  }
  finally { clearTimeout(timer); }
}

/** The CDP connection: one socket, ids, per-session events.
 *
 *  DELIBERATELY SMALL. It does the four things a capture needs — send a command
 *  and get its reply, subscribe to an event, notice the socket closing, and give
 *  up after a bound — and nothing else. Every wait in it is BOUNDED; a socket that
 *  goes quiet fails the render by name instead of holding the isolate.
 * @param {CdpSocket} ws @returns {CdpConnection} */
export function cdpConnection(ws) {
  let nextId = 1;
  /** @type {Error | null} */
  let closed = null;
  /** @typedef {{resolve: (r: CdpResult) => void, reject: (e: unknown) => void}} Waiter */
  /** @type {Map<number, Waiter>} */
  const pending = new Map(/** @type {Array<[number, Waiter]>} */ ([]));
  /** @type {((m: CdpMessage) => void)[]} */
  const listeners = [];
  ws.addEventListener("message", (ev) => {
    /** @type {CdpMessage | null} */
    let m = null;
    /* The browser's message is read as the protocol's (R19–R25); every member is checked where it is read. */
    try { m = /** @type {CdpMessage | null} */ (JSON.parse(typeof ev.data === "string" ? ev.data : new TextDecoder().decode(ev.data))); }
    catch { return; }
    const waiter = m && typeof m.id === "number" ? pending.get(m.id) : undefined;
    if (m && typeof m.id === "number" && waiter) {
      const { resolve, reject } = waiter;
      pending.delete(m.id);
      m.error ? reject(new Error(`CDP ${m.error.message || "error"}`)) : resolve(m.result || {});
      return;
    }
    if (m && typeof m.method === "string") for (const fn of listeners) { try { fn(m); } catch { /* a listener must not kill the pump */ } }
  });
  ws.addEventListener("close", () => {
    closed = new Error("the CDP socket closed");
    for (const { reject } of pending.values()) reject(closed);
    pending.clear();
  });

  return {
    /** Send a command. `sessionId` is the FLAT session (a page); omitted for browser-level.
     * @param {string} method @param {object} [params] @param {string} [sessionId] @param {number} [timeoutMs]
     * @returns {Promise<CdpResult>} */
    send(method, params = {}, sessionId = undefined, timeoutMs = 30000) {
      if (closed) return Promise.reject(closed);
      const id = nextId++;
      const msg = { id, method, params, ...(sessionId ? { sessionId } : {}) };
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          if (pending.delete(id)) reject(new Error(`CDP ${method} did not answer within ${timeoutMs} ms`));
        }, timeoutMs);
        pending.set(id, { resolve: (r) => { clearTimeout(timer); resolve(r); },
                         reject: (e) => { clearTimeout(timer); reject(e); } });
        try { ws.send(JSON.stringify(msg)); }
        catch (e) { pending.delete(id); clearTimeout(timer); reject(e); }
      });
    },
    /** @param {(m: CdpMessage) => void} fn */
    on(fn) { listeners.push(fn); },
    close() { try { ws.close(); } catch { /* closing a closed socket is not a failure */ } },
  };
}

/* CDP resource types arrive capitalised (`Document`, `XHR`, `Stylesheet`).
   `render.mjs` lowercases before it asks NON_DATA_TYPES, and `render.data` records
   the string AS GIVEN, so this driver lowercases ONCE here and the record carries
   one spelling. A type CDP does not send is recorded as `other`, never guessed. */
/** @param {unknown} t @returns {string} */
const resourceType = (t) => (typeof t === "string" && t ? t.toLowerCase() : "other");

/** Run one render and answer in `render.mjs`'s `RENDER_ANSWER` shape.
 *
 *  EVERY FIELD IS EITHER OBSERVED OR `null`. Nothing here fills a gap with a
 *  default that would read as measured: a renderer that could not record the
 *  requests answers `requests: null`, which `renderBlock` turns into a named
 *  `render.undetermined` entry rather than an empty list.
 * @param {BrowserBinding | NotABinding | null | undefined} binding anything else fails the render by name (R19)
 * @param {RenderRequest | null | undefined} req
 * @param {{now?: () => number}} [opts] `now` the render's clock, a test's to replace
 * @returns {Promise<RenderAnswer | RenderFailure>} never rejects */
export async function renderWithBinding(binding, req, { now = () => Date.now() } = {}) {
  /** @type {RenderRequest} */
  const asked = req || {};
  const timeoutMs = Math.max(1000, Number(asked.wait?.timeout_ms) || 15000);
  /* D-520 — THE NAVIGATION BOUND IS HONOURED HERE, and until D-520 it was not read at all.
     `render.mjs` asks `navigation_timeout_ms` and `renderReserveMs` reserves it against the
     allowance and the concurrency slot, but this driver bounded Page.navigate by the WAIT
     timeout and every setup command by `send`'s 30,000 ms default, so the reservation was a
     bound the renderer was asked for and did not hold. Now the render has TWO phases, each
     with its own deadline: getting to the page (session, target, emulation, domains and
     Page.navigate to commit) inside `navMs`, and the wait plus the serialisation inside
     `timeoutMs` from the moment the navigation committed, so the whole render ends inside
     `navMs + timeoutMs` — the figure reserved. A renderer asked for no navigation bound
     keeps 30,000 ms, the figure this driver held before (`render.mjs` always asks one).
     WHAT THIS CANNOT BOUND: the session close in `finally`, which runs after `elapsed_ms`
     is taken and has its own 5,000 ms bounds, and the platform's own time to hand out a
     browser, which happens inside `navMs` only as far as the binding's fetch answers. */
  const navMs = Math.max(1000, Number(asked.navigation_timeout_ms) || 30000);
  const until = typeof asked.wait?.until === "string" ? asked.wait.until : "networkidle";
  /* R64, R65: the group's own hosts, handed in by the caller; none refuses nothing on that arm (F16 low, K1940). */
  /* `isOwnHost` reads a list that is not one as no list, as the empty list reads. */
  const ownHosts = asked.own_hosts;
  /* The asked locale and time zone, each only when it is a non-empty text. */
  const askedLocale = typeof asked.locale === "string" && asked.locale ? asked.locale : null;
  const askedTimezone = typeof asked.timezone === "string" && asked.timezone ? asked.timezone : null;
  const started = now();
  /* R69: every failed answer states the whole milliseconds from the session's opening to its close (the close included), its
     class and the renderer's own words, so the caller charges what the render took and knows whether to ask again. */
  /** @param {string} error @param {boolean} transient @returns {RenderFailure} */
  const failed = (error, transient) => ({ ok: false, error, elapsed_ms: Math.max(0, Math.round(now() - started)),
    failure_class: transient ? "transient" : "permanent", detail: String(error).slice(0, DETAIL_CHARS) });
  /* R64: an address the hold would refuse is refused before a browser is spent on it. */
  const refusedAddress = requestRefusal(String(asked.url || ""), ownHosts);
  if (refusedAddress) return failed(localize("capture-sources.browserrender.the_browser_could_not_navigate", "the browser could not navigate to {String}: {refusedSentence}", { String: String(String(asked.url || "")), refusedSentence: String(refusedSentence(String(asked.url || ""), refusedAddress)) }), false);
  /** @type {{sessionId: string, ws: CdpSocket} | null} */
  let sess = null;
  /** @type {CdpConnection | null} */
  let conn = null;
  /** @type {string | null | undefined} */
  let targetId = null;
  /** @type {BodyCollector | null} */
  let collector = null;
  /** @type {RenderAnswer | null} */
  let result = null;
  /** @type {unknown} */
  let failure = null;
  let threw = false;
  const navDeadline = started + navMs;
  /* The whole render ends inside this, the figure reserved (R20). */
  const overall = started + navMs + timeoutMs;
  /* What is left of a phase, for one command. A phase already spent fails the render BY
     NAME rather than sending a command with a zero or negative bound. */
  /** @param {number} deadline @param {string} phase @returns {number} */
  const left = (deadline, phase) => {
    const ms = deadline - now();
    if (ms <= 0) throw new Error(`the render's ${phase} bound was spent before it finished`);
    return ms;
  };
  const navLeft = () => left(navDeadline, `navigation (${navMs} ms)`);
  try {
    sess = await boundedOpen(binding, navMs);
    const cdp = cdpConnection(sess.ws);
    conn = cdp;

    /* The engine names ITSELF. `Browser.getVersion`'s `product` is the string the
       browser reports (`HeadlessChrome/124.0.6367.207`); it is split rather than
       assumed, and a product that does not split is recorded whole with a null
       version rather than halved into a guess. */
    /** @type {string | null} */
    let engine = null;
    /** @type {string | null} */
    let engineVersion = null;
    try {
      const v = await cdp.send("Browser.getVersion", {}, undefined, navLeft());
      const product = typeof v.product === "string" ? v.product : null;
      if (product) {
        const slash = product.lastIndexOf("/");
        if (slash > 0) { engine = product.slice(0, slash); engineVersion = product.slice(slash + 1); }
        else engine = product;
      }
    } catch { /* an unnamed engine is `null` and `renderBlock` says so */ }

    /* The page target. An acquired session already has one; creating a second
       would render in a tab nobody navigated. Only if there is none do we make one. */
    /** @type {TargetInfo | null} */
    let pageTarget = null;
    try {
      const { targetInfos } = await cdp.send("Target.getTargets", {}, undefined, navLeft());
      pageTarget = (Array.isArray(targetInfos) ? targetInfos : []).find((t) => t && t.type === "page") || null;
    } catch { pageTarget = null; }
    if (!pageTarget) {
      const made = await cdp.send("Target.createTarget", { url: "about:blank" }, undefined, navLeft());
      targetId = made.targetId;
    } else targetId = pageTarget.targetId;
    if (!targetId) throw new Error("the browser gave this render no page target");
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true }, undefined, navLeft());
    if (!sessionId) throw new Error(`the browser did not attach a session to target ${targetId}`);

    /* THE ENVIRONMENT WE ASK FOR. Each is recorded as ASKED by `renderBlock`
       whether or not it was honoured, and each failure here is swallowed on
       purpose: an emulation override the browser refuses makes the render's
       environment differ from what was asked, which the record already shows by
       carrying both — it does not make the render worthless. */
    /** @type {{width?: unknown, height?: unknown}} */
    const vp = asked.viewport || {};
    const envOk = { viewport: false, dpr: false, locale: false, timezone: false };
    try {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: Math.round(Number(vp.width) || 1280), height: Math.round(Number(vp.height) || 800),
        deviceScaleFactor: Number(asked.dpr) || 1, mobile: false }, sessionId, navLeft());
      envOk.viewport = true; envOk.dpr = true;
    } catch { /* recorded as not honoured, below */ }
    if (askedLocale)
      try { await cdp.send("Emulation.setLocaleOverride", { locale: askedLocale }, sessionId, navLeft()); envOk.locale = true; } catch { /* as above */ }
    if (askedTimezone)
      try { await cdp.send("Emulation.setTimezoneOverride", { timezoneId: askedTimezone }, sessionId, navLeft()); envOk.timezone = true; } catch { /* as above */ }

    /* THE TWO OBSERVATION DOMAINS, AND WHAT IT MEANS WHEN ONE WILL NOT ENABLE.
       `Network` gives the request ledger; `Debugger` gives the scripts the engine
       actually parsed. If either refuses, its half of the answer is `null` — the
       word `renderBlock` turns into "undetermined", which is the truthful record
       and is NOT the same as an empty list (BOB #31 rules exactly that). */
    /* Keyed by the browser's request id as the event names it (an event without one looks up nothing). */
    /** @type {Map<string | undefined, LedgerEntry>} */
    let requests = new Map(/** @type {Array<[string | undefined, LedgerEntry]>} */ ([]));
    /** @type {ScriptRecord[]} */
    let scripts = [];
    let sawNetwork = false, sawDebugger = false;
    /* R64: the network domain is part of the hold (the socket refusal is applied only on an enabled domain), so a
       network domain that will not enable fails the render by name instead of answering `requests: null`. */
    try { await cdp.send("Network.enable", {}, sessionId, navLeft()); sawNetwork = true; }
    catch (e) { throw new Error(`the browser would not hold this render's requests (its network domain would not enable: ${String(errorWords(e)).slice(0, 200)}), so nothing was rendered`); }
    try { await cdp.send("Page.enable", {}, sessionId, navLeft()); } catch { /* the load event is one of two wait conditions; the other still works */ }
    try { await cdp.send("Debugger.enable", {}, sessionId, navLeft()); sawDebugger = true; } catch { /* scripts -> null */ }

    /* R68: a body is taken as its load completes (`offer`, below), not after the page is quiet. */
    const bodies = bodyCollector(cdp, sessionId, { now, until: overall });
    collector = bodies;
    /** @type {number | null} */
    let loadAt = null;
    let inflight = 0;
    /** @type {number | null} */
    let lastQuietAt = null;
    let loadFired = false;
    /** @type {string | null} */
    let mainFrameId = null;
    /** @type {number | null} */
    let mainStatus = null;
    /** @type {Map<string, number | null>} */
    const documentStatus = new Map(/** @type {Array<[string, number | null]>} */ ([]));
    /** @type {number | null} */
    let quietYoungSince = null;
    /* R64: requests the hold refused before the network ledger met them, by network id; and the documents refused, so
       a refused navigation names the address that was refused. */
    /** @typedef {{url: string, reason: BlockedReason}} HeldBack */
    /** @type {Map<string, HeldBack>} */
    const heldBack = new Map(/** @type {Array<[string, HeldBack]>} */ ([]));
    /** @type {{url: string, reason: BlockedReason, frameId: string | null}[]} */
    const refusedDocuments = [];
    /** @param {LedgerEntry | null | undefined} r @param {string} outcome @param {string | null} [blockedBy] */
    const settle = (r, outcome, blockedBy = null) => {
      if (!r || r.outcome !== "pending") return;
      r.outcome = outcome;
      if (blockedBy) r.blocked_by = blockedBy;
      inflight--; lastQuietAt = inflight === 0 ? now() : null;
    };
    /* R64: the hold on one target (the page, or a frame or worker it started): interception, the socket refusal, and
       the same for the targets it starts in turn. Throws when any part will not take. */
    /** @param {string} sid @param {() => number} ms */
    const guard = async (sid, ms) => {
      await cdp.send("Fetch.enable", { patterns: FETCH_PATTERNS }, sid, ms());
      await cdp.send("Network.setBlockedURLs", { urls: SOCKET_PATTERNS }, sid, ms());
      await cdp.send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, sid, ms());
    };
    /* A frame or worker the page started waits, paused, until its hold is on; one whose hold will not take is never
       resumed, so it sends nothing. */
    /** @param {string} sid */
    const guardChild = async (sid) => {
      try {
        await cdp.send("Network.enable", {}, sid, GUARD_CALL_MS);
        await guard(sid, () => GUARD_CALL_MS);
      } catch { return; }
      try { await cdp.send("Runtime.runIfWaitingForDebugger", {}, sid, GUARD_CALL_MS); } catch { /* it stays paused */ }
    };
    cdp.on((m) => {
      /** @type {CdpParams} */
      const p = m.params || {};
      switch (m.method) {
        case "Fetch.requestPaused": {
          const url = String(p.request?.url || "");
          const reason = requestRefusal(url, ownHosts);
          if (!reason) { cdp.send("Fetch.continueRequest", { requestId: p.requestId }, m.sessionId, GUARD_CALL_MS).catch(() => {}); break; }
          cdp.send("Fetch.failRequest", { requestId: p.requestId, errorReason: "BlockedByClient" }, m.sessionId, GUARD_CALL_MS).catch(() => {});
          if (resourceType(p.resourceType) === "document") refusedDocuments.push({ url, reason, frameId: p.frameId || null });
          const id = p.networkId;
          const r = id ? requests.get(id) : null;
          if (r && r.url === url && r.outcome === "pending") settle(r, "blocked", reason);
          else if (id) heldBack.set(id, { url, reason });
          else requests.set(`held:${p.requestId}`, { url, type: resourceType(p.resourceType), outcome: "blocked", status: null,
                                                     blocked_by: reason, since: now() });
          break;
        }
        case "Target.attachedToTarget":
          if (typeof p.sessionId === "string" && p.sessionId) guardChild(p.sessionId);
          break;
        case "Network.webSocketCreated":
          /* R64: never an `https:` locator, refused by the socket rule and listed so R12 counts it. */
          if (p.requestId) requests.set(`ws:${p.requestId}`, { url: String(p.url || ""), type: "websocket", outcome: "blocked",
                                                               status: null, blocked_by: "NOT_A_PUBLIC_LOCATOR", since: now() });
          break;
        case "Network.requestWillBeSent": {
          if (!p.requestId) break;
          /* A REDIRECT REUSES THE requestId. Recording it as a fresh entry would
             double-count the hop; recording nothing would lose the redirect's own
             outcome. The redirected hop is CLOSED as completed and the new URL
             takes the id, which is what the page actually did. */
          const prev = requests.get(p.requestId);
          if (p.redirectResponse && prev) {
            requests.set(`${p.requestId}#${requests.size}`, { ...prev, outcome: "completed",
              status: Number(p.redirectResponse.status) || prev.status, redirect: true });
          } else inflight++;
          /* `since` dates the request (this hop of it), for R26's age; any request starting
             restarts R26's quiet window, even one that ends before the next poll. */
          /** @type {LedgerEntry} */
          const entry = { rid: p.requestId, url: String(p.request?.url || ""), type: resourceType(p.type),
                          outcome: "pending", status: null, blocked_by: null, since: now() };
          requests.set(p.requestId, entry);
          const held = heldBack.get(p.requestId);
          if (held && held.url === entry.url) { heldBack.delete(p.requestId); settle(entry, "blocked", held.reason); }
          quietYoungSince = null;
          break;
        }
        case "Network.responseReceived": {
          const r = requests.get(p.requestId);
          if (r) { r.status = Number(p.response?.status) || r.status; if (p.type) r.type = resourceType(p.type); }
          /* THROUGH `resourceType`, NOT against the literal `"Document"`: CDP sends
             the type capitalised and a browser that sent it lowercase would be
             correct in a spelling this driver did not anticipate. Caught by this
             item's over-strictness arm before it was ever run against a browser —
             with the literal, the main document's status read `null` on a correct
             render, which is the record losing a fact for a spelling. */
          /* A real browser can send the document's response BEFORE `Page.navigate` has answered with the frame's id, so the main
             frame is not yet known: the status of every frame's document is kept as it arrives and the main frame's is read off
             when its id is (R24, found by the real-Chromium test, whose pages all answered a `null` status before this). */
          if (resourceType(p.type) === "document" && p.frameId) {
            documentStatus.set(p.frameId, Number(p.response?.status) || null);
            if (p.frameId === mainFrameId) mainStatus = Number(p.response?.status) || mainStatus;
          }
          break;
        }
        case "Network.loadingFinished": {
          const r = requests.get(p.requestId);
          if (r && r.outcome === "pending") { r.outcome = "completed"; inflight--; lastQuietAt = inflight === 0 ? now() : null; bodies.offer(r); }
          break;
        }
        case "Network.loadingFailed": {
          /* BLOCKED AND FAILED ARE DIFFERENT FACTS and the record keeps them
             apart: `blockedReason` is the browser saying a RULE stopped this,
             and it is the rule's own name, never our word for it. */
          const r = requests.get(p.requestId);
          settle(r, p.blockedReason ? "blocked" : "failed", p.blockedReason ? String(p.blockedReason) : null);
          break;
        }
        case "Page.loadEventFired": loadFired = true; loadAt = now(); break;
        /* A dialog the page opens (alert, confirm, prompt, beforeunload) stops the page until it is answered, and nobody is there
           to answer it: it is dismissed, so the render goes on to its wait and its document instead of to its bound (V6). */
        case "Page.javascriptDialogOpening":
          cdp.send("Page.handleJavaScriptDialog", { accept: false }, m.sessionId, GUARD_CALL_MS).catch(() => {});
          break;
        case "Debugger.scriptParsed":
          /* An INLINE script has no url. It is the page's own bytes, already in
             the shell we hold, and naming it would invent an origin; the set
             records script RESOURCES, which is what `renderBlock` keys by origin. */
          if (typeof p.url === "string" && p.url) scripts.push({ url: p.url });
          break;
      }
    });

    /* R64: THE HOLD, on before the navigation; a part that will not take fails the render by name, unrendered. */
    try { await guard(sessionId, navLeft); }
    catch (e) { throw new Error(`the browser would not hold this render's requests (request interception could not be enabled: ${String(errorWords(e)).slice(0, 200)}), so nothing was rendered`); }

    /* NAVIGATE. A navigation the browser refuses outright (`errorText`) is a
       failed render and says which address and why — it is never a render of
       `about:blank` reported as the page. A navigation the hold refused (R64), at
       the address asked or a redirect hop of it, names the address refused. */
    const navigatedAt = now();
    const nav = await cdp.send("Page.navigate", { url: String(asked.url || "") }, sessionId, navLeft());
    if (nav.errorText) {
      const doc = refusedDocuments.find((d) => d.frameId && d.frameId === nav.frameId) || refusedDocuments[0];
      throw new Error(`the browser could not navigate to ${asked.url}: ${nav.errorText}${doc ? `; ${refusedSentence(doc.url, doc.reason)}` : ""}`);
    }
    mainFrameId = nav.frameId || null;
    const mainDocumentStatus = mainFrameId ? documentStatus.get(mainFrameId) : undefined;
    if (mainDocumentStatus) mainStatus = mainDocumentStatus;

    /* THE WAIT, BOUNDED, AND IT SAYS WHICH CONDITION FIRED (WORKER.md: a wait ends
       when the WORLD says done). Three outcomes and the record carries the one
       that happened — `timeout` is a real answer here, not a failure: the page had
       15 s and never went quiet, and a capture of what it showed at that moment is
       the fact. */
    /* D-520: the wait's bound runs from the COMMIT, not from `started`: before D-520 the
       wait's 15 s had to pay for the session and the navigation too, so a slow navigation
       silently shortened the wait it was asked for. */
    /* And the whole render ends inside `navMs + timeoutMs`, the figure reserved: the wait
       gives up to SERIALISE_MS of its end to the serialisation below only when the
       navigation used so much of its own bound that the two would not otherwise fit. */
    const deadline = Math.min(now() + timeoutMs, overall - SERIALISE_MS);
    /** @type {string | null} */
    let fired = null;
    /* R26: the requests still open that are older than N, at a moment. */
    const pending = () => [...requests.values()].filter((r) => r.outcome === "pending");
    /** @param {LedgerEntry} r */
    const isLongLived = (r) => LONG_LIVED_AFTER_MS !== null && now() - r.since >= LONG_LIVED_AFTER_MS;
    const longLived = () => pending().filter(isLongLived);
    while (now() < deadline) {
      if (until === "load" && loadFired) { fired = "load"; break; }
      if (loadFired && inflight <= 0 && lastQuietAt !== null && now() - lastQuietAt >= IDLE_QUIET_MS) { fired = "networkidle"; break; }
      if (loadFired && inflight <= 0 && lastQuietAt === null) lastQuietAt = now();
      /* R26, only while something IS open (with nothing open, R23's networkidle is the
         rule) and only when every open request is older than N: then quiet for
         IDLE_QUIET_MS ends the wait. Off while N is unmeasured. */
      const openNow = LONG_LIVED_AFTER_MS !== null && until !== "load" && loadFired ? pending() : [];
      if (openNow.length > 0 && openNow.every(isLongLived)) {
        if (quietYoungSince === null) quietYoungSince = now();
        else if (now() - quietYoungSince >= IDLE_QUIET_MS) { fired = "quiet_excluding_long_lived"; break; }
      } else quietYoungSince = null;
      await new Promise(/** @param {(value?: unknown) => void} r */ (r) => setTimeout(r, 25));
    }
    if (!fired) fired = "timeout";
    const waitEndedAt = now();
    /* R26: N, and the requests the wait did not wait for (open and older than N when it
       ended), whichever rule ended it. Absent while the rule is off. */
    const open = longLived();
    const longLivedReport = LONG_LIVED_AFTER_MS === null ? null
      : { older_than_s: LONG_LIVED_AFTER_MS / 1000, count: open.length, urls: open.map((r) => r.url) };

    /* THE DOCUMENT. `outerHTML` drops the doctype, so the doctype is rebuilt from
       `document.doctype` rather than assumed to be `<!DOCTYPE html>`: a page served
       in quirks mode has none and a capture claiming one would be claiming more
       than it saw. `location.href` comes from the SAME evaluation, so the address
       and the bytes are one observation and cannot disagree. */
    const evaluated = await cdp.send("Runtime.evaluate", {
      expression: `JSON.stringify({`
        + `html: (document.doctype ? "<!DOCTYPE " + document.doctype.name + ">\\n" : "") + document.documentElement.outerHTML,`
        + `url: location.href })`,
      returnByValue: true, awaitPromise: false }, sessionId, left(overall, `render (${navMs + timeoutMs} ms)`));
    /** @type {string | null} */
    let html = null;
    /** @type {string | null} */
    let navigatedTo = null;
    try {
      /* The page's own evaluation, read as R24 says: a member that is not a text is none. */
      const parsed = /** @type {{html?: unknown, url?: unknown}} */ (JSON.parse(String(evaluated.result?.value)));
      html = typeof parsed.html === "string" ? parsed.html : null;
      navigatedTo = typeof parsed.url === "string" ? parsed.url : null;
    } catch { html = null; }
    if (typeof html !== "string" || !html)
      throw new Error("the browser returned no serialised document after the render");

    /* D-529: AFTER the document is taken, so collecting bodies cannot change what the
       page showed, and before the session closes, which is when the browser drops them. */
    const bodiesFrom = now();
    const waitedForBodies = sawNetwork ? await bodies.finish([...requests.values()]) : false;
    const bodiesMs = waitedForBodies ? now() - bodiesFrom : 0;

    const elapsed = now() - started;
    /** @type {AnswerWait} */
    const answerWait = { condition: asked.wait || null, fired };
    if (longLivedReport) answerWait.long_lived = longLivedReport;
    result = {
      ok: true, html,
      engine, engine_version: engineVersion,
      /* WHAT WAS ASKED, reported as USED only where the override was accepted.
         A refused override reports `null`, which `renderBlock` records as
         "not reported by the renderer" — the honest reading, since the browser
         then rendered at whatever IT had and we do not know what that was. */
      viewport: envOk.viewport ? { width: Math.round(Number(vp.width) || 1280), height: Math.round(Number(vp.height) || 800) } : null,
      dpr: envOk.dpr ? (Number(asked.dpr) || 1) : null,
      locale: envOk.locale ? askedLocale : null,
      timezone: envOk.timezone ? askedTimezone : null,
      wait: answerWait,
      elapsed_ms: elapsed,
      /* R68: the whole milliseconds each phase took: the session (opening it and every setup command up to the
         navigation), the load (the navigation to the load event, or to the end of the wait when it never fired),
         the quiet wait (the load event to the end of the wait; `null` when the load event never fired) and the
         bodies (what the render waited for them after taking the document). */
      phases_ms: { session: Math.max(0, Math.round(navigatedAt - started)),
                   load: Math.max(0, Math.round((loadAt ?? waitEndedAt) - navigatedAt)),
                   quiet: loadAt === null ? null : Math.max(0, Math.round(waitEndedAt - loadAt)),
                   bodies: Math.max(0, Math.round(bodiesMs)) },
      navigated_to: navigatedTo,
      status: mainStatus,
      /* `sha256` IS NEVER SET HERE, AND THAT IS A STATEMENT. CORRECTED by D-529 (BOB #33,
         2026-09-24 21:05Z), which superseded this comment's old conclusion that no body
         should be taken because it "would put the renderer's copy of the bytes in the
         record": the ruling is that a per-subresource digest IS owed. The driver
         carries the BYTES (`collectBodies`) and the PLANE hashes and keeps them, so
         the digest is still never the renderer's word; a body the browser would not
         give reads `body_unavailable`, and its digest `undetermined` with that reason. */
      requests: sawNetwork ? [...requests.values()].map(requestRecord) : null,
      /* WHAT `scripts` CAN AND CANNOT SEE, because the count feeds an authority
         verdict: `Debugger.scriptParsed` fires for every script the ENGINE parsed,
         which is every script resource that reached execution. It OVER-reports in
         one direction — a script parsed and never invoked is listed — and that
         direction makes a capture MORE undetermined, which is the bias
         `render.mjs` states for `NON_DATA_TYPES` and the one to prefer. It does
         NOT see a script whose parse the engine skipped, and it does not see
         inline script (no url), which is the shell's own bytes. */
      scripts: sawDebugger ? scripts : null,
    };
  } catch (e) {
    failure = e; threw = true;
  } finally {
    collector?.stop();
    /* THE SESSION IS CLOSED ON EVERY PATH, INCLUDING THE FAILING ONE. A browser
       session left open spends the instance's allowance for as long as the
       platform keeps it, and the allowance is the fence BOB #32 item 3 rests on. */
    if (conn) {
      if (targetId) { try { await conn.send("Target.closeTarget", { targetId }, undefined, 5000); } catch { /* the socket close below still ends it */ } }
      try { await conn.send("Browser.close", {}, undefined, 5000); } catch { /* as above */ }
      conn.close();
    }
  }
  return !threw && result ? result : failed(String(errorWords(failure)), isTransient(failure));
}

/** One ledger entry as the answer gives it: the members it has, in this order, and none it lacks (R22, R25).
 * @param {LedgerEntry} r @returns {RequestRecord} */
function requestRecord(r) {
  /** @type {RequestRecord} */
  const out = { url: r.url, type: r.type, outcome: r.outcome };
  if (r.status !== null) out.status = r.status;
  if (r.blocked_by) out.blocked_by = r.blocked_by;
  if (typeof r.body_base64 === "string") out.body_base64 = r.body_base64;
  if (typeof r.body_text === "string") out.body_text = r.body_text;
  if (r.body_unavailable) out.body_unavailable = r.body_unavailable;
  return out;
}

/** The renderer a Browser Rendering binding gives, in `rendererFor`'s shape.
 * @param {BrowserBinding | NotABinding | null | undefined} binding @returns {BindingRenderer} */
export function browserBindingRenderer(binding) {
  return { kind: "browser-binding", render: (req) => renderWithBinding(binding, req) };
}
