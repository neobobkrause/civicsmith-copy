/* plane (K1951, K2042, K2046; capture R15, R45; acquisition R40; control-plane's `op=unpack`): the drain of capture's
   `archive-unpack` events, an automatic unpack continued past one call. It is a scheduler consumer the composition root
   registers (scheduler R8), and it holds no construct: each event is asked of the Worker as `op=unpack`, as the daemon,
   through the object's loopback binding (`SELF`), so control-plane's door runs it and promotes what it unpacks; and the
   event leaves capture's queue only through capture's own calls (`taskEventRemove`, `taskEventAttempt`, its R45).

   The daemon's credential travels in the `Authorization` header, never in the address (admission R20, F1). Without
   `SELF` or `DAEMON_TOKEN` bound the drain is not configured: it calls nothing and wants no wake. The queue is read in
   pages past capture's opaque `cursor` (R25), so a full head of events at the retry limit hides none behind it.

   What ends an event (K2046): an answer `ok` (the call done; a continuation is a new event capture enqueues), or a
   refusal that a retry will not change (a 4xx other than 408 and 429). Anything else (a 5xx, 408, 429, a member that
   does not answer, an answer that is not JSON) is an attempt, retried with tasks R18's back-off: an event tried `a`
   times is due at its last try + `UNPACK_BACKSTOP_MS` × 2^(a−1), and one tried `UNPACK_RETRY_LIMIT` times wants no
   wake (it stays queued, as capture holds it, and is tried again on any tick that runs for another reason). */

export const ARCHIVE_UNPACK = "archive-unpack";
export const UNPACK_BACKSTOP_MS = 60000;
export const UNPACK_RETRY_LIMIT = 8;
export const UNPACK_BATCH = 10;
/* R25: the page the drain reads capture's queue in, capture R45's largest `limit`. */
export const UNPACK_PAGE = 1000;

/**
 * R45: an `archive-unpack` event of capture's queue, the parts the back-off reads: how often it was tried, and when last
 * (capture writes the instant as text; none before the first try).
 * @typedef {{readonly attempts?: number, readonly lastTry?: string | null}} UnpackTries
 */
/**
 * R45, R25: an event as the drain reads it of capture's queue: the archive's digest, its place in the queue's order
 * (`cursor`), and (G129e) the project the archive was filed under, when it names one.
 * @typedef {UnpackTries & {readonly captureSha: string, readonly cursor?: string, readonly project?: string | null}} UnpackEvent
 */
/**
 * What the drain calls of capture's queue (its R45): a page of the kind's events past a cursor, and the event's end
 * (`taskEventRemove`) or attempt (`taskEventAttempt`), whose answers the drain does not read.
 * @typedef {Object} UnpackQueue
 * @property {(q: {kind: string, limit: number, after?: string}) => readonly UnpackEvent[] | null | undefined} taskEvents
 * @property {(q: {kind: string, captureSha: string}) => unknown} taskEventRemove
 * @property {(q: {kind: string, captureSha: string, at: string}) => unknown} taskEventAttempt
 */
/** The object's loopback binding (`SELF`): the Worker, asked a request. @typedef {{readonly fetch: (req: Request) => Promise<Response>}} UnpackSelf */
/**
 * The object's environment, the two bindings the drain needs (admission R20): without both it is not configured.
 * @typedef {{readonly SELF?: UnpackSelf | null, readonly DAEMON_TOKEN?: string | null}} UnpackEnv
 */
/** How a Worker answer ends an event. @typedef {"remove" | "attempt"} UnpackOutcome */
/**
 * One event a tick asked: the archive, the Worker's status (0 when it did not answer), how it ended, and the `reason` the
 * answer named, as it named it.
 * @typedef {{archive: string, status: number, outcome: UnpackOutcome, reason?: {}}} UnpackResult
 */
/** A tick that ran: the events asked, ended, retried, and each one's result. @typedef {{configured: true, asked: number, removed: number, retried: number, results: UnpackResult[]}} UnpackDrained */
/** A tick of a drain that is not configured, and why. @typedef {{configured: false, why: string}} UnpackUnconfigured */
/**
 * The consumer the scheduler is handed (scheduler R8): `due` and `wake` an instant in ms or none, `tick` one drain.
 * @typedef {Object} UnpackConsumer
 * @property {string} name
 * @property {string} key
 * @property {(now: number) => number | null} due
 * @property {(now: number) => number | null} wake
 * @property {(now: number) => Promise<{archiveunpack: UnpackDrained | UnpackUnconfigured}>} tick
 */

/** @param {number} ms @returns {string} */
const stamp = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, "Z");

/** When an event is next due, in milliseconds, or null when it has met the retry limit. Never tried: now.
 *  @param {UnpackTries | null | undefined} ev @param {number} now @returns {number | null} */
export function unpackDueAt(ev, now) {
  const a = Number(ev && ev.attempts) || 0;
  if (a <= 0) return now;
  if (a >= UNPACK_RETRY_LIMIT) return null;
  /* Date.parse reads its argument as text, as `String` writes it */
  const last = Date.parse(String(ev && ev.lastTry));
  return Number.isFinite(last) ? last + UNPACK_BACKSTOP_MS * 2 ** (a - 1) : now;
}

/** How a Worker answer ends an event: `remove` (done, or refused for good) or `attempt` (try again later). `body` is the
 *  answer as the Worker sent it, read here only for `ok: false`.
 *  @param {number} status @param {unknown} body @returns {UnpackOutcome} */
export function unpackOutcome(status, body) {
  if (status >= 200 && status < 300 && !(typeof body === "object" && body !== null && "ok" in body && body.ok === false)) return "remove";
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) return "remove";
  return "attempt";
}

/** The consumer `{name, key, due, wake, tick}` over capture's queue and the object's environment.
 *  @param {{capture: () => UnpackQueue, env: UnpackEnv | null | undefined}} parts @returns {UnpackConsumer} */
export function archiveUnpackConsumer({ capture, env }) {
  const configured = () => !!(env && env.SELF && typeof env.SELF.fetch === "function"
                              && typeof env.DAEMON_TOKEN === "string" && env.DAEMON_TOKEN !== "");
  /* R25 (K2097; capture R45): every queued event, read in pages of `UNPACK_PAGE`, each page after the `cursor` of the last
     page's last event while a page comes back full, so the events at the retry limit, which stay queued at the head,
     never hide the newer ones behind them; a cursor that does not move on ends the read, so none is read twice. */
  const events = () => {
    /** @type {UnpackEvent[]} */
    const all = [];
    try {
      /** @type {string | null} */
      let after = null;
      for (;;) {
        /** @type {readonly UnpackEvent[]} */
        const page = capture().taskEvents({ kind: ARCHIVE_UNPACK, limit: UNPACK_PAGE, ...(after !== null ? { after } : {}) }) || [];
        all.push(...page);
        /** @type {string | null | undefined} */
        const last = page.length ? page[page.length - 1]?.cursor : null;
        if (page.length < UNPACK_PAGE || typeof last !== "string" || last === "" || last === after) break;
        after = last;
      }
    } catch { /* what was read stands */ }
    return all;
  };
  /** @param {number} now @returns {number | null} */
  const next = (now) => {
    /** @type {number | null} */
    let at = null;
    for (const ev of events()) { const d = unpackDueAt(ev, now); if (d !== null && (at === null || d < at)) at = d; }
    return at;
  };
  return {
    name: ARCHIVE_UNPACK, key: "archiveunpack",
    due: (now) => { if (!configured()) return null; const at = next(now); return at !== null && at <= now ? now : null; },
    wake: (now) => { if (!configured()) return null; const at = next(now); return at === null ? null : Math.max(at, now); },
    tick: async (now) => {
      /* the binding and the credential `configured` checks, read once for the tick */
      const self = env && env.SELF, token = env && env.DAEMON_TOKEN;
      if (!configured() || !self || typeof token !== "string")
        return { archiveunpack: { configured: false, why: "SELF or DAEMON_TOKEN is not bound, so no archive is unpacked by the daemon" } };
      const due = events().filter((ev) => { const d = unpackDueAt(ev, now); return d !== null && d <= now; }).slice(0, UNPACK_BATCH);
      /** @type {UnpackDrained} */
      const out = { configured: true, asked: 0, removed: 0, retried: 0, results: [] };
      for (const ev of due) {
        out.asked++;
        /** @type {number} */
        let status = 0;
        /** @type {unknown} the Worker's answer, as it sent it */
        let body = null;
        try {
          const res = await self.fetch(new Request("https://self/api/?op=unpack", { method: "POST",
            headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
            /* G129e: the project the archive was filed under, when its event names one, rides with the call, so a continuation's members land in it */
            body: JSON.stringify({ archiveSha: ev.captureSha, ...(typeof ev.project === "string" && ev.project ? { project: ev.project } : {}) }) }));
          status = res.status;
          try { body = await res.json(); } catch { body = null; status = status >= 200 && status < 300 ? 502 : status; }
        } catch { status = 0; }
        const outcome = unpackOutcome(status, body);
        if (outcome === "remove") { capture().taskEventRemove({ kind: ARCHIVE_UNPACK, captureSha: ev.captureSha }); out.removed++; }
        else { capture().taskEventAttempt({ kind: ARCHIVE_UNPACK, captureSha: ev.captureSha, at: stamp(now) }); out.retried++; }
        out.results.push({ archive: ev.captureSha, status, outcome, ...(typeof body === "object" && body !== null && "reason" in body && body.reason ? { reason: body.reason } : {}) });
      }
      return { archiveunpack: out };
    },
  };
}
