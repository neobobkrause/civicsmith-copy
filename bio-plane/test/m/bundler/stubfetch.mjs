/* Preloaded (`node --import`) into a bundler command under test: a stand-in for the Cloudflare API and a
 * workers.dev host, so no test reaches a real account. The scenario is the JSON file `$BUNDLER_STUB`;
 * every request is appended to `$BUNDLER_STUB_LOG` as one JSON line (the bearer token is recorded only
 * as present or absent). Timers are cut to a millisecond so the commands' retry and rollout waits run fast.
 *
 * Scenario: { subdomain, scripts: { <name>: { body?, settings? (limits?, bindings?), settingsStatus?, scriptStatus? } },
 *             put: "accept" | "ignore", settingsAfterPut?: object, serving: { <name>: string },
 *             servingAfterPut?: "version" | "never", unreachable?: [<substring>], containers?: <status>,
 *             schedulesPut?: "accept" | "ignore" | "reject", schedulesStored?: [<cron>], schedulesGet?: <status>,
 *             scriptPutClearsSchedules?: boolean, observabilityAfterPut?: object, settingsUnreadableAfterPut?: boolean,
 *             startupTimeMs?: number | "none" (G84: the upload's answer carries `result.startup_time_ms`, as Cloudflare's documented answer does; "none" leaves the field out) }
 * A script's cron schedules are `scripts.<name>.schedules` (an array of cron strings). Its schedules endpoint (G1) answers
 * PUT by storing what was sent (`schedulesPut` "ignore" answers 200 and stores nothing, "reject" answers 403, and
 * `schedulesStored` stores that list instead of what was sent) and GET with the stored list (`schedulesGet` names a status
 * to fail with); a script that does not exist answers 404. `scriptPutClearsSchedules` makes a script PUT clear them, the
 * platform behaviour the plan leaves unconfirmed.
 * Workers Logs (G54): a script PUT stores the metadata's `observability` in the script's settings, and a PUT whose metadata
 * has none leaves the settings without the key, which is how the platform reports Workers Logs off (measured on biosmoke8,
 * 2026-10-20). `observabilityAfterPut` states another value after the PUT; `settingsUnreadableAfterPut` makes the settings
 * endpoint answer 500 once the PUT has landed.
 * A script with no entry does not exist (404). A PUT the scenario accepts stores the uploaded module as
 * the script's body, the metadata's limits as its settings (unless `settingsAfterPut` says otherwise),
 * and, unless `servingAfterPut` is "never", the metadata's VERSION as what the instance serves. The account's
 * Containers applications (R26) answer `containers` (403 when the scenario names none: a token without the scope). */
import { readFileSync, appendFileSync } from "node:fs";

/** A script of the stubbed account, as the scenario states it and the stub's own requests then change it.
 * @typedef {Object} StubScript
 * @property {string | null} [body] the deployed module
 * @property {unknown} [settings] what the settings endpoint answers
 * @property {number} [settingsStatus]
 * @property {number} [scriptStatus]
 * @property {string[]} [schedules]
 */
/** The scenario `$BUNDLER_STUB`, as this module's tests write it (repo.mjs's `run`); the header above says each member.
 * @typedef {Object} Scenario
 * @property {string} [subdomain]
 * @property {{[name: string]: StubScript}} [scripts]
 * @property {string} [put]
 * @property {unknown} [settingsAfterPut]
 * @property {{[name: string]: string | undefined}} [serving]
 * @property {string} [servingAfterPut]
 * @property {string[]} [unreachable]
 * @property {number} [containers]
 * @property {string} [schedulesPut]
 * @property {string[]} [schedulesStored]
 * @property {number} [schedulesGet]
 * @property {boolean} [scriptPutClearsSchedules]
 * @property {unknown} [observabilityAfterPut]
 * @property {boolean} [settingsUnreadableAfterPut]
 * @property {number | string} [startupTimeMs]
 */
/** The upload metadata deploy.mjs sends (this module's own), as the stub reads it.
 * @typedef {{limits?: unknown, observability?: unknown, bindings: Array<{name?: unknown, text?: string}>}} UploadMetadata */

const file = process.env.BUNDLER_STUB;
const logFile = process.env.BUNDLER_STUB_LOG;
/** @type {Scenario} */
const S = file ? /** @type {Scenario} decodes this module's own scenario file */ (JSON.parse(readFileSync(file, "utf8"))) : {};
const scripts = (S.scripts ||= {});
const serving = (S.serving ||= {});
/** @param {object} entry */
const log = (entry) => { if (logFile) appendFileSync(logFile, JSON.stringify(entry) + "\n"); };
/** @param {number} status @param {unknown} obj */
const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });
/** A header of the request as the command set it (deploy.mjs hands a plain object; any other kind holds none).
 *  @param {unknown} h @returns {unknown} */
const authorizationOf = (h) => (typeof h === "object" && h !== null && "authorization" in h ? h.authorization : undefined);
/** @param {unknown} h @returns {unknown} */
const capitalAuthorizationOf = (h) => (typeof h === "object" && h !== null && "Authorization" in h ? h.Authorization : undefined);
/** A part of the upload's form, as text. deploy.mjs sends a FormData of Blobs; anything else fails as reading it so did.
 *  The body is left unstated: the tool describes no FormData or Blob (ARCH, "Language facilities the tool leaves
 *  unclassified"). @param {string} name @returns {Promise<string>} */
const partText = async (body, name) => {
  const part = body instanceof FormData ? body.get(name) : undefined;
  if (!(part instanceof Blob)) throw new TypeError(`stubfetch: the upload has no form part ${name}`);
  return part.text();
};

const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, _ms, ...args) => realSetTimeout(fn, 1, ...args);

/* The stub takes the arguments `fetch` is called with, as the host's own `fetch` states them (the tool describes no
   RequestInit by name, so none is named here). */
globalThis.fetch = async (input, init = {}) => {
  const url = String(input instanceof Request ? input.url : input);
  const method = (init.method || "GET").toUpperCase();
  const auth = init.headers && (authorizationOf(init.headers) || capitalAuthorizationOf(init.headers));
  const entry = { method, url, bearer: typeof auth === "string" && auth.startsWith("Bearer ") };
  if ((S.unreachable || []).some((s) => url.includes(s))) { log({ ...entry, threw: true }); throw new TypeError("fetch failed"); }

  const host = new URL(url).host;
  if (host.endsWith(".workers.dev")) {
    const name = host.split(".")[0] ?? "";   /* a split always gives one */
    log(entry);
    const v = serving[name];
    return v === undefined ? new Response("no such worker", { status: 404 }) : new Response(v, { status: 200 });
  }
  if (host !== "api.cloudflare.com") { log({ ...entry, foreign: true }); throw new TypeError(`stubfetch: no route to ${url}`); }

  const path = new URL(url).pathname;
  /** @type {RegExpMatchArray | null} */
  let m;
  if (/\/workers\/subdomain$/.test(path)) {
    log(entry);
    return S.subdomain ? json(200, { success: true, result: { subdomain: S.subdomain } }) : json(500, { success: false });
  }
  if (/\/containers\/applications$/.test(path)) {
    log(entry);
    const st = S.containers ?? 403;
    return st === 200 ? json(200, { success: true, result: [] }) : json(st, { success: false, errors: [{ code: 10000, message: "Authentication error" }] });
  }
  if ((m = path.match(/\/workers\/scripts\/([^/]+)\/settings$/))) {
    log(entry);
    const s = scripts[m[1] ?? ""];   /* the group takes part in every match */
    if (s && s.settingsStatus) return json(s.settingsStatus, { success: false });
    if (!s) return json(404, { success: false });
    return json(200, { success: true, result: s.settings ?? {} });
  }
  if ((m = path.match(/\/workers\/scripts\/([^/]+)\/schedules$/))) {
    const s = scripts[m[1] ?? ""];
    if (method === "PUT") {
      /** @type {Array<{cron: string}>} */
      const sent = /** @type {Array<{cron: string}>} decodes the schedules deploy.mjs sends, this module's own */ (JSON.parse(String(init.body)));
      log({ ...entry, schedules: sent });
      if (!s) return json(404, { success: false, errors: [{ code: 10007, message: "This Worker does not exist" }] });
      if (S.schedulesPut === "reject") return json(403, { success: false, errors: [{ code: 10000, message: "Authentication error" }] });
      if (S.schedulesPut !== "ignore") s.schedules = S.schedulesStored ?? sent.map((x) => x.cron);
      return json(200, { success: true, result: { schedules: (s.schedules || []).map((cron) => ({ cron })) } });
    }
    log(entry);
    if (S.schedulesGet) return json(S.schedulesGet, { success: false });
    if (!s) return json(404, { success: false });
    return json(200, { success: true, result: { schedules: (s.schedules || []).map((cron) => ({ cron })) } });
  }
  if ((m = path.match(/\/workers\/scripts\/([^/]+)$/))) {
    const name = m[1] ?? "";
    if (method === "PUT") {
      const fd = init.body;
      /** @type {UploadMetadata} */
      const metadata = /** @type {UploadMetadata} decodes the upload metadata deploy.mjs sends, this module's own */ (JSON.parse(await partText(fd, "metadata")));
      const module = await partText(fd, "index.mjs");
      log({ ...entry, metadata, moduleBytes: Buffer.byteLength(module) });
      if (S.put === "accept") {
        const s = (scripts[name] ||= {});
        s.body = module;
        if (S.scriptPutClearsSchedules) s.schedules = [];
        const obs = S.observabilityAfterPut ?? metadata.observability;
        s.settings = S.settingsAfterPut ?? { limits: metadata.limits, bindings: metadata.bindings, ...(obs !== undefined ? { observability: obs } : {}) };
        if (S.settingsUnreadableAfterPut) s.settingsStatus = 500;
        const v = metadata.bindings.find((b) => b.name === "VERSION");
        if (S.servingAfterPut !== "never" && v) serving[name] = v.text;
      }
      return json(200, { success: true, result: { id: name, ...(S.startupTimeMs !== undefined && S.startupTimeMs !== "none" ? { startup_time_ms: S.startupTimeMs } : {}) } });
    }
    log(entry);
    const s = scripts[name];
    if (s && s.scriptStatus) return new Response("<html>gateway</html>", { status: s.scriptStatus, headers: { "content-type": "text/html" } });
    if (!s || s.body == null) return json(404, { success: false });
    return new Response(s.body, { status: 200, headers: { "content-type": "application/javascript+module" } });
  }
  log({ ...entry, unrouted: true });
  return json(404, { success: false });
};
