/* capture-sources' tests: the fake Browser Rendering binding (the two endpoints of `@cloudflare/puppeteer@1.4.0`'s own client,
 * then CDP JSON over a socket), shared by the driver's tests (browserrender.test.mjs) and the seam tests (seam-render.test.mjs),
 * which drive the real `acquire` over the real driver. It proves the driver, and nothing about Cloudflare's service. */
/** @import { BrowserBinding, BindingAnswer, BindingInit, CdpSocket, SocketEvent } from "../../../src/browserrender.mjs" */

/** The host every fake page is served from. */
export const HOST = "portal.example.gov";
/** How many of the test's fake milliseconds pass for each real one. */
export const SCALE = 20;
/** A clock that runs SCALE times faster than the real one, from now.
 * @returns {() => number} */
export const scaled = () => { const t0 = Date.now(); return () => t0 + (Date.now() - t0) * SCALE; };
/** Runs `fn` after `fakeMs` of the scaled clock.
 * @param {number} fakeMs @param {() => void} fn @returns {ReturnType<typeof setTimeout>} */
export const later = (fakeMs, fn) => setTimeout(fn, Math.max(0, fakeMs / SCALE));

/**
 * One request a fake page makes, and how it ends.
 * @typedef {Object} FakeRequest
 * @property {string} url
 * @property {string} [type] the browser's resource type, as CDP names it
 * @property {number} [startAfterMs] fake ms after the navigation commits
 * @property {string} [frameId]
 * @property {string} [end] "finished", "failed", "blocked" or "redirect"; any other word leaves it pending
 * @property {string} [to] a redirect's target
 * @property {number} [status]
 * @property {number} [toStatus] the redirect target's status
 * @property {string} [blockedReason]
 * @property {number} [lifeMs] fake ms before it ends
 * @property {boolean} [evicted] its body is gone from the browser
 * @property {string} [bodyText]
 * @property {string} [bodyB64]
 * @property {number} [bodyMs] fake ms the browser takes to give its body
 * @property {boolean} [bodyHang] its body is never given
 */
/**
 * What a fake page does when it is navigated to.
 * @typedef {Object} FakePage
 * @property {FakeRequest[]} [requests]
 * @property {{url: string}[]} [scripts]
 * @property {string[]} [sockets] WebSocket addresses it opens
 * @property {{requests?: FakeRequest[], sockets?: string[]}} [child] a frame it starts, auto-attached as session S2
 * @property {boolean} [navHang] the navigation never answers
 * @property {string} [navRedirect] the navigation's redirect hop
 * @property {string} [navError] the browser's error for the navigation
 * @property {{lifeMs: number, everyMs: number, startAfterMs?: number}} [churn] short requests started forever
 * @property {boolean} [dialog] a dialog opens
 * @property {boolean} [noLoad] the load event never fires
 * @property {number} [loadAfterMs]
 * @property {boolean} [bodyHang] no body is ever given
 * @property {boolean} [noHtml] the document's serialisation answers nothing
 * @property {string | null} [doctype] null for no doctype; absent is "html"
 * @property {string} [landed] the path `location.href` names after the navigation
 */
/** @typedef {{[path: string]: FakePage}} FakePages */
/**
 * How the fake browser bends its own behaviour.
 * @typedef {Object} FakeMode
 * @property {string[]} [refuse] CDP methods it refuses on every session
 * @property {{[sessionId: string]: string[]}} [refuseOn] CDP methods it refuses on one session
 * @property {string} [product] Browser.getVersion's product string
 * @property {boolean} [notargets]
 * @property {boolean} [throws] the binding's fetch throws
 * @property {boolean} [noupgrade] the upgrade answers 200 with no socket
 * @property {number} [slowUpgradeMs] real ms the upgrade takes
 * @property {boolean} [noacquire] the session is refused
 * @property {number} [acquireStatus] the refusal's status; absent is 503
 * @property {boolean} [nosessionid] the session is handed out with no id
 */
/**
 * One CDP command the driver sends, as the fake reads it.
 * @typedef {Object} FakeCall
 * @property {number} id
 * @property {string} method
 * @property {string} [sessionId]
 * @property {FakeCallParams} params
 */
/**
 * The members of a command's parameters the fake reads.
 * @typedef {Object} FakeCallParams
 * @property {unknown} [patterns]
 * @property {string[]} [urls]
 * @property {string} [requestId]
 * @property {string} [errorReason]
 * @property {string} [url]
 * @property {string} [expression]
 */
/** @typedef {{[method: string]: (m: FakeCall) => void}} FakeHooks a test's act at a named CDP call */
/**
 * What the fake counts and records.
 * @typedef {Object} FakeStats
 * @property {number} bodyActive
 * @property {number} maxBodyActive
 * @property {string[]} bodyOrder
 * @property {number} acquires
 * @property {number} upgrades
 * @property {number} closeTargets
 * @property {number} browserCloses
 * @property {number} socketCloses
 * @property {number} lateCloses
 * @property {string[]} calls every CDP method asked, in order
 * @property {{[what: string]: unknown}} asked
 * @property {string[]} sent the URLs let go to the network
 * @property {{[sessionId: string]: {fetch?: unknown, blockedURLs?: string[] | undefined, autoAttach?: FakeCallParams}}} held
 * @property {(string | null)[]} resumed
 * @property {string} [upgradePath]
 */
/**
 * The fake binding: a Browser Rendering binding, and what it recorded.
 * @typedef {BrowserBinding & {stats: FakeStats}} FakeBinding
 */

/* The fake browser. `pages` maps a pathname to what the page does; `mode` bends the
   browser's own behaviour. `stats` counts sessions and closes; `on` lets a test act at
   a named CDP call (to jump a clock). */
/* The upgrade's answers and the 404 carry no body the driver reads (R19 reads a body only from a session's acquisition);
   these stand in so each answer has the binding's shape, and reject as a real Response's would on a body never sent. */
const NEVER_READ = async () => { throw new TypeError("the fake binding sends no body here"); };

/** @param {FakePages} pages @param {FakeMode} [mode] @param {FakeHooks} [on] @returns {FakeBinding} */
export function fakeBinding(pages, mode = {}, on = {}) {
  /** @type {FakeStats} */
  const stats = { bodyActive: 0, maxBodyActive: 0, bodyOrder: [], acquires: 0, upgrades: 0, closeTargets: 0, browserCloses: 0, socketCloses: 0, lateCloses: 0, calls: [], asked: {},
                  sent: [], held: {}, resumed: [] };
  const socket = () => {
    /** @type {{[type: string]: ((ev: SocketEvent) => void)[]}} */
    const ls = { message: [], close: [] };
    let closed = false;
    /** @type {FakePage | null} */
    let page = null;
    /** @type {string | null} */
    let key = null;
    /** @type {ReturnType<typeof setTimeout>[]} */
    const timers = [];
    /** @param {object} obj */
    const deliver = (obj) => setImmediate(() => { if (!closed) for (const f of ls.message ?? []) f({ data: JSON.stringify(obj) }); });
    /** @param {string} method @param {object} params @param {string | null} [sessionId] */
    const ev = (method, params, sessionId = "S1") => deliver({ method, params, sessionId });
    /* R64: the browser's hold. `fetchOn` and `socketsBlocked` are per session; a request on a session with
       interception on is PAUSED until the driver answers it, and only one let go reaches `stats.sent`. */
    /** @type {Set<string | null>} */
    const fetchOn = new Set();
    /** @type {Set<string | null>} */
    const socketsBlocked = new Set();
    const pauses = new Map(/** @type {[string, (go: boolean) => void][]} */ ([]));
    let pauseN = 0;
    /** @param {string | null} sid @param {string} url @param {string | undefined} type @param {string} networkId @param {string} [frameId]
     * @returns {Promise<boolean>} */
    const hold = (sid, url, type, networkId, frameId = "F1") => new Promise((resolve) => {
      if (!fetchOn.has(sid)) { stats.sent.push(url); return resolve(true); }
      const id = "I" + pauseN++;
      pauses.set(id, (go) => { if (go) stats.sent.push(url); resolve(go); });
      ev("Fetch.requestPaused", { requestId: id, request: { url }, resourceType: type || "Other", networkId, frameId }, sid);
    });
    /** @param {FakeRequest[]} rs @param {string} sid @param {string} prefix */
    const runRequests = (rs, sid, prefix) => rs.forEach((r, i) => timers.push(later(r.startAfterMs || 0, async () => {
      const id = prefix + i;
      ev("Network.requestWillBeSent", { requestId: id, request: { url: r.url }, type: r.type, frameId: r.frameId || "F1" }, sid);
      const blocked = () => ev("Network.loadingFailed", { requestId: id, errorText: "net::ERR_BLOCKED_BY_CLIENT" }, sid);
      if (!(await hold(sid, r.url, r.type, id, r.frameId))) return blocked();
      if (r.end === "redirect") {
        ev("Network.requestWillBeSent", { requestId: id, request: { url: r.to }, type: r.type, frameId: "F1", redirectResponse: { status: r.status } }, sid);
        if (!(await hold(sid, r.to ?? "", r.type, id))) return blocked();
        ev("Network.responseReceived", { requestId: id, type: r.type, frameId: "F1", response: { status: r.toStatus } }, sid);
        ev("Network.loadingFinished", { requestId: id }, sid);
        return;
      }
      const end = () => {
        if (typeof r.status === "number") ev("Network.responseReceived", { requestId: id, type: r.type, frameId: r.frameId || "F1", response: { status: r.status } }, sid);
        if (r.end === "finished") ev("Network.loadingFinished", { requestId: id }, sid);
        if (r.end === "failed") ev("Network.loadingFailed", { requestId: id, errorText: "net::ERR_FAILED" }, sid);
        if (r.end === "blocked") ev("Network.loadingFailed", { requestId: id, blockedReason: r.blockedReason }, sid);
      };
      if (r.lifeMs) timers.push(later(r.lifeMs, end)); else end();
    })));
    /** @param {string[]} urls @param {string} sid @param {string} prefix */
    const openSockets = (urls, sid, prefix) => urls.forEach((url, i) => {
      ev("Network.webSocketCreated", { requestId: prefix + i, url }, sid);
      if (!socketsBlocked.has(sid)) stats.sent.push(url);
    });
    /** @type {CdpSocket} */
    const ws = {
      accept() {},
      addEventListener(t, f) {
        const list = ls[t];
        if (!list) throw new TypeError(`Cannot read properties of undefined (reading 'push')`);
        list.push(f);
      },
      close() { if (closed) return; closed = true; stats.socketCloses++; timers.forEach(clearTimeout); for (const f of ls.close ?? []) f({}); },
      send(raw) {
        /* The driver's command, decoded as the browser decodes it: CDP is this module's own channel (R19). */
        const m = /** @type {FakeCall} */ (JSON.parse(raw));
        stats.calls.push(m.method);
        const act = on[m.method];
        if (act) act(m);
        /** @param {object} result */
        const ok = (result) => deliver({ id: m.id, result });
        /** @param {string} message */
        const err = (message) => deliver({ id: m.id, error: { message } });
        const sid = m.sessionId || null;
        const refuse = (mode.refuse || []).includes(m.method) || ((mode.refuseOn || {})[String(sid)] || []).includes(m.method);
        switch (m.method) {
          case "Fetch.enable":
            stats.held[String(sid)] = { ...(stats.held[String(sid)] || {}), fetch: m.params.patterns };
            if (refuse) return err("Fetch.enable unavailable");
            fetchOn.add(sid); return ok({});
          case "Network.setBlockedURLs":
            stats.held[String(sid)] = { ...(stats.held[String(sid)] || {}), blockedURLs: m.params.urls };
            if (refuse) return err("setBlockedURLs unavailable");
            if ((m.params.urls || []).includes("ws://*") && (m.params.urls || []).includes("wss://*")) socketsBlocked.add(sid);
            return ok({});
          case "Target.setAutoAttach":
            stats.held[String(sid)] = { ...(stats.held[String(sid)] || {}), autoAttach: m.params };
            return refuse ? err("setAutoAttach unavailable") : ok({});
          case "Fetch.continueRequest": case "Fetch.failRequest": {
            const go = pauses.get(String(m.params.requestId));
            if (!go) return err("Invalid InterceptionId.");
            pauses.delete(String(m.params.requestId));
            if (m.method === "Fetch.failRequest") stats.asked.failReason = m.params.errorReason;
            go(m.method === "Fetch.continueRequest");
            return ok({});
          }
          case "Runtime.runIfWaitingForDebugger": {
            stats.resumed.push(sid);
            const child = page && page.child;
            if (child && sid === "S2") { runRequests(child.requests || [], "S2", "K"); openSockets(child.sockets || [], "S2", "KW"); }
            return ok({});
          }
          case "Browser.getVersion": return refuse ? err("no version") : ok({ product: mode.product ?? "HeadlessChrome/124.0.6367.207" });
          case "Target.getTargets": return ok({ targetInfos: mode.notargets ? [] : [{ targetId: "T1", type: "page" }] });
          case "Target.createTarget": stats.asked.createTarget = true; return ok({ targetId: "T-made" });
          case "Target.attachToTarget": return ok({ sessionId: "S1" });
          case "Emulation.setDeviceMetricsOverride": case "Emulation.setLocaleOverride": case "Emulation.setTimezoneOverride":
            stats.asked[m.method] = m.params; return refuse ? err("override refused") : ok({});
          case "Network.enable": case "Page.enable": case "Debugger.enable": return refuse ? err(`${m.method} unavailable`) : ok({});
          case "Page.navigate": return (async () => {
            const here = new URL(String(m.params.url)).pathname;
            const p = pages[here] || { requests: [], scripts: [] };
            key = here; page = p;
            if (p.navHang) return;
            /* The navigation is a request too: held, and refused as the browser refuses one (R64). Its redirect
               hop, when the page has one, is held again. */
            if (!(await hold("S1", String(m.params.url), "Document", "NAV"))) return ok({ frameId: "F1", errorText: "net::ERR_BLOCKED_BY_CLIENT" });
            if (p.navRedirect && !(await hold("S1", p.navRedirect, "Document", "NAV"))) return ok({ frameId: "F1", errorText: "net::ERR_BLOCKED_BY_CLIENT" });
            if (p.navError) return ok({ frameId: "F1", errorText: p.navError });
            ok({ frameId: "F1", loaderId: "L1" });
            runRequests(p.requests || [], "S1", "R");
            openSockets(p.sockets || [], "S1", "W");
            /* A frame the page starts, auto-attached and waiting for the driver to resume it. */
            if (p.child) ev("Target.attachedToTarget", { sessionId: "S2", targetInfo: { targetId: "T2", type: "iframe" }, waitingForDebugger: true });
            /* A page that keeps starting short requests: never quiet. */
            const churn = p.churn;
            if (churn) {
              let n = 0;
              const tick = () => { const id = "C" + n++; ev("Network.requestWillBeSent", { requestId: id, request: { url: `https://${HOST}/poll?${n}` }, type: "XHR", frameId: "F1" });
                timers.push(later(churn.lifeMs, () => ev("Network.loadingFinished", { requestId: id }))); timers.push(later(churn.everyMs, tick)); };
              timers.push(later(churn.startAfterMs || 0, tick));
            }
            for (const s of p.scripts || []) ev("Debugger.scriptParsed", { url: s.url, scriptId: "s" });
            if (p.dialog) ev("Page.javascriptDialogOpening", { url: m.params.url, message: "hello", type: "alert" });
            if (!p.noLoad) timers.push(later(p.loadAfterMs || 0, () => ev("Page.loadEventFired", { timestamp: 1 })));
          })();
          case "Network.getResponseBody": {
            if (page && page.bodyHang) return;
            const r = page && (page.requests || [])[Number(String(m.params.requestId).slice(1))];
            if (!r || r.evicted || (r.bodyText === undefined && r.bodyB64 === undefined)) return err("No resource with given identifier found");
            if (r.bodyHang) return;
            const answer = () => (r.bodyB64 !== undefined ? ok({ body: r.bodyB64, base64Encoded: true }) : ok({ body: r.bodyText, base64Encoded: false }));
            if (!r.bodyMs) return answer();
            /* A body that takes `bodyMs` of the test's clock to give; the calls open at once are counted. */
            stats.maxBodyActive = Math.max(stats.maxBodyActive, ++stats.bodyActive);
            timers.push(later(r.bodyMs, () => { stats.bodyActive--; answer(); }));
            return;
          }
          case "Runtime.evaluate": {
            if (page && page.noHtml) return ok({ result: { value: undefined } });
            const document = { doctype: page && page.doctype === null ? null : { name: (page && page.doctype) || "html" },
                               documentElement: { outerHTML: `<html><body><main>Rendered ${key}</main></body></html>` } };
            const location = { href: `https://${HOST}${(page && page.landed) || key}` };
            // eslint-disable-next-line no-new-func
            return ok({ result: { value: new Function("document", "location", `return ${m.params.expression}`)(document, location) } });
          }
          case "Page.handleJavaScriptDialog": stats.asked.dialog = m.params; return ok({});
          case "Target.closeTarget": stats.closeTargets++; return ok({});
          case "Browser.close": stats.browserCloses++; return ok({});
          default: return err("unknown method " + m.method);
        }
      },
    };
    return ws;
  };
  return {
    stats,
    /** @param {string} url @param {BindingInit} [init] @returns {Promise<BindingAnswer>} */
    async fetch(url, init = {}) {
      const u = new URL(url);
      if (mode.throws) throw new Error("binding exploded");
      if ((init.headers || {}).Upgrade === "websocket") {
        if (mode.noupgrade) return { status: 200, text: NEVER_READ, json: NEVER_READ };
        stats.upgrades++;
        stats.upgradePath = u.pathname;
        const ws = socket();
        const slow = mode.slowUpgradeMs;
        if (slow) { await new Promise((/** @type {(v: void) => void} */ r) => setTimeout(r, slow)); const c = ws.close; ws.close = () => { stats.lateCloses++; c(); }; }
        return { status: 101, webSocket: ws, text: NEVER_READ, json: NEVER_READ };
      }
      if (init.method === "POST" && u.pathname === "/v1/devtools/browser") {
        stats.acquires++;
        if (mode.noacquire) return { status: mode.acquireStatus || 503, text: async () => "no capacity", json: async () => ({}) };
        return { status: 200, json: async () => (mode.nosessionid ? { ok: true } : { sessionId: "sess-" + stats.acquires }), text: async () => "" };
      }
      return { status: 404, text: async () => "unexpected", json: NEVER_READ };
    },
  };
}
