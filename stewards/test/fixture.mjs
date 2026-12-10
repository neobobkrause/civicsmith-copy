/* stewards' tests: the Worker driven at its interface. `cloudflare:email` resolves to a stand-in `EmailMessage`; the
   `STORE` namespace is the module's own `StewardsStore` over an in-memory SQLite (node:sqlite) shaped as the Durable
   Object's `storage.sql`; `NOTIFY` is a fake mail binding that records what it is asked to send; `fetch` to any other
   address is trapped and recorded. Every console line is captured, for the scans of R4, R9 and R14. */
import "../../bio-plane/test/sandbox.mjs";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes } from "node:crypto";
import { mock } from "node:test";

/** @import { Env, RefusalCode, JsonRecord } from "../src/index.mjs" */
/** @import { Body } from "../src/config.mjs" */
/** @import { StewardsStore, OpName, StoreCall, ReportSummary, ReportRow, DecisionRow } from "../src/store.mjs" */
/** @import { PublicRegisterRow } from "../src/ui.mjs" */

/**
 * A row of the store's tables, as these tests read it: the column each test selects, by name.
 * @typedef {{n: number, received: number, source: string, steward: string, contact: string | null}} TestRow
 */
/**
 * A statement of the store's SQLite, as these tests read it: its one row, or its rows, of the columns selected.
 * @typedef {Object} TestStatement
 * @property {(...params: (string | number | null)[]) => TestRow} get
 * @property {(...params: (string | number | null)[]) => TestRow[]} all
 * @property {(...params: (string | number | null)[]) => unknown} run
 */
/** The store's SQLite (the module's own Durable Object's tables), as these tests read it.
 * @typedef {{prepare: (sql: string) => TestStatement}} TestDb */
/** What the Worker hands its store's stub: the op and its arguments, as JSON, and nothing else a request's init holds.
 * @typedef {{method: string, body: string, headers?: never, signal?: never, redirect?: never}} StoreInit */
/**
 * The store's namespace, as the tests hand it to the Worker: the module's own StewardsStore over an in-memory SQLite,
 * the ops the Worker asked of it, and the namespace's two calls the Worker makes.
 * @typedef {Object} TestStore
 * @property {TestDb} db
 * @property {StewardsStore} object
 * @property {OpName[]} calls
 * @property {(name: string) => {name: string}} idFromName
 * @property {() => {fetch: (url: string, init: StoreInit) => Promise<Response>}} get
 */
/** A notice the Worker sent through its mail binding, as these tests read it.
 * @typedef {{from: string, to: string, raw: string}} SentMail */
/** The fake mail binding.
 * @typedef {{send: (m: SentMail) => Promise<void>}} TestMail */
/**
 * What a test states in place of the env's defaults: a value, or undefined to leave it unset; another store or binding.
 * @typedef {Object} EnvOver
 * @property {string | undefined} [STEWARDS_ADDRESS]
 * @property {string | undefined} [REPORT_RETENTION_DAYS]
 * @property {string | undefined} [CONTACT_RETENTION_DAYS]
 * @property {string | undefined} [STEWARD_KEYS]
 * @property {string | undefined} [SOURCE_KEY]
 * @property {string | undefined} [NOTIFY_FROM]
 * @property {TestStore} [STORE]
 * @property {TestMail} [NOTIFY]
 */
/** The Worker's env in a test: its vars and secrets, its two bindings, and the mail the binding was asked to send.
 * @typedef {Env & {STORE: TestStore, NOTIFY: TestMail, sent: SentMail[]}} TestEnv */
/**
 * How a test calls the Worker: the method, a JSON body or a form, whether it asks for JSON, the source address, the
 * Origin, the session cookie, other headers, or a raw body.
 * @typedef {Object} CallOptions
 * @property {string} [method]
 * @property {unknown} [body]
 * @property {Record<string, string>} [form]
 * @property {boolean} [json]
 * @property {string | null} [ip]
 * @property {string | null} [origin]
 * @property {string | null} [cookie]
 * @property {Record<string, string>} [headers]
 * @property {string | undefined} [raw]
 */
/**
 * The fields of the Worker's JSON answers, as these tests read them, by name: a refusal's code, field and wait; an
 * accepted report's reference; a page of reports; one report with its decisions; a decision's answer; the register
 * and its digest. A list a test reads at an index holds, as these tests read it, that many.
 * @typedef {Object} ReplyFields
 * @property {RefusalCode} code
 * @property {string} field
 * @property {number} retryAfter
 * @property {boolean} ok
 * @property {string} ref
 * @property {[ReportSummary, ...ReportSummary[]]} reports
 * @property {boolean} more
 * @property {ReportRow} report
 * @property {[DecisionRow, DecisionRow, ...DecisionRow[]]} decisions
 * @property {boolean} already
 * @property {[JsonRecord, ...JsonRecord[]]} register
 * @property {string} sha256
 */
/** The Worker's JSON answer, as these tests read it: the fields of its answers, or the public register's rows.
 * @typedef {ReplyFields & ReadonlyArray<PublicRegisterRow>} Reply */
/** The Worker's answer: its status, headers and text, and its JSON as these tests read it.
 * @typedef {{status: number, headers: Headers, text: string, data: Reply}} CallAnswer */
/** A steward's sign-in answer, with the session cookie it set (null when it set none) and the session's value.
 * @typedef {CallAnswer & {cookie: string | null, value: string, set: string}} SignInAnswer */
/** The mocked clock.
 * @typedef {{tick: (ms: number) => void, reset: () => void}} Clock */

registerHooks({
  /** @param {string} specifier @param {unknown} context @param {(specifier: string, context: unknown) => unknown} next */
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:email") {
      const src = "export class EmailMessage { constructor(from, to, raw) { this.from = from; this.to = to; this.raw = raw; } }";
      return { url: "data:text/javascript," + encodeURIComponent(src), shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const mod = await import("../src/index.mjs");
export const worker = mod.default;
export const W = mod;
export const ORIGIN = "https://stewards.example";

/* The Durable Object's `storage.sql`, over node:sqlite. */
/** @param {DatabaseSync} db */
function sqlOver(db) {
  return {
    /** @param {string} query @param {...(string | number | null)} bindings */
    exec(query, ...bindings) {
      const st = db.prepare(query);
      if (/^\s*(SELECT|WITH)/i.test(query)) return st.all(...bindings).map((r) => ({ ...r }));
      st.run(...bindings);
      return [];
    },
  };
}

/** @param {{broken?: boolean | ((op: OpName) => boolean)}} [options] @returns {TestStore} */
export function makeStore({ broken = false } = {}) {
  const db = new DatabaseSync(":memory:");
  const object = new mod.StewardsStore({ storage: { sql: sqlOver(db) } });
  /** @type {OpName[]} */
  const calls = [];
  /** @type {TestStore} */
  const ns = {
    db: /** @type {TestDb} the module's own store's rows, as these tests read them */ (/** @type {unknown} */ (db)), object, calls,
    idFromName: (n) => ({ name: n }),
    get: () => ({
      fetch: async (url, init) => {
        const body = /** @type {StoreCall} the Worker's own call to its own store */ (JSON.parse(init.body));
        calls.push(body.op);
        if (broken === true || (typeof broken === "function" && broken(body.op))) throw new Error("storage unavailable");
        return object.fetch(new Request(url, init));
      },
    }),
  };
  return ns;
}

/** @returns {string} */
export const keyOf = () => randomBytes(32).toString("base64url");
/** @param {string} s @returns {string} */
export const shaHex = (s) => createHash("sha256").update(s).digest("hex");
export const ALICE = { name: "Alice Steward", key: keyOf() };
export const BOB = { name: "Second Steward", key: keyOf() };
export const ADDRESS = "stewards@civicsmith.example";

/** @param {EnvOver} [over] @returns {TestEnv} */
export function makeEnv(over = {}) {
  /** @type {SentMail[]} */
  const sent = [];
  /** @type {EnvOver & {sent?: SentMail[]}} */
  const env = {
    STEWARDS_ADDRESS: ADDRESS,
    REPORT_RETENTION_DAYS: "365",
    CONTACT_RETENTION_DAYS: "90",
    STEWARD_KEYS: `${ALICE.name}:${shaHex(ALICE.key)}\n${BOB.name}:${shaHex(BOB.key)}\n`,
    SOURCE_KEY: "k".repeat(32),
    NOTIFY_FROM: "notices@civicsmith.example",
    STORE: makeStore(),
    NOTIFY: { send: async (m) => { sent.push(m); } },
    ...over,
  };
  for (const [k, v] of Object.entries(env)) if (v === undefined) delete env[/** @type {keyof EnvOver} a name of the env's */ (k)];
  env.sent = sent;
  return /** @type {TestEnv} its unset values deleted, the mail sent added */ (env);
}

/* Everything the service writes to the console, and every outbound fetch. */
/** @type {string[]} */
export const LOGS = [];
/** @type {string[]} */
export const OUTBOUND = [];
for (const m of /** @type {ReadonlyArray<"log" | "info" | "warn" | "error" | "debug">} */ (["log", "info", "warn", "error", "debug"])) console[m] = (...a) => LOGS.push(a.map(String).join(" "));
globalThis.fetch = async (/** @type {string | URL | Request} */ u) => { OUTBOUND.push(String(u)); throw new Error("no outbound fetch in tests"); };

/* Every answer the suite saw, headers and body, for the scans. */
/** @type {string[]} */
export const SEEN = [];
/** @param {TestEnv} env @param {string} path @param {CallOptions} [options] @returns {Promise<CallAnswer>} */
export async function call(env, path, { method = "GET", body, form, json = true, ip = "198.51.100.1", origin = ORIGIN, cookie, headers = {}, raw } = {}) {
  const h = new Headers(headers);
  if (ip) h.set("cf-connecting-ip", ip);
  if (cookie) h.set("cookie", cookie);
  if (method === "POST" && origin) h.set("origin", origin);
  /** @type {string | undefined} */
  let payload;
  if (raw !== undefined) payload = raw;
  else if (form) { h.set("content-type", "application/x-www-form-urlencoded"); payload = new URLSearchParams(form).toString(); }
  else if (body !== undefined) { h.set("content-type", "application/json"); payload = JSON.stringify(body); }
  else if (json) h.set("accept", "application/json");
  if (json && !h.has("accept") && !form) h.set("accept", "application/json");
  const res = await worker.fetch(new Request(ORIGIN + path, /** @type {{method: string, headers: Headers, body?: string}} no body where payload is undefined, as Request takes it */ ({ method, headers: h, body: payload })), env);
  const text = await res.text();
  SEEN.push([...res.headers].map(([k, v]) => `${k}: ${v}`).join("\n") + "\n" + text);
  /** @type {unknown} */
  let data = null;
  try { data = JSON.parse(text); } catch {}
  return { status: res.status, headers: res.headers, text, data: /** @type {Reply} the Worker's own JSON answer (null where it answered with a page, which no test reads as JSON) */ (data) };
}

export const REPORT = Object.freeze({ kind: "harassment", concerns: "eastlake-tenants", description: "They posted my home address.", contact: "me@example.org" });
/** @param {TestEnv} env @param {Body} [over] @param {CallOptions} [opts] @returns {Promise<CallAnswer>} */
export const report = (env, over = {}, opts = {}) => call(env, "/report", { method: "POST", body: { ...REPORT, ...over }, ...opts });

/** @param {TestEnv} env @param {{name: string, key: string}} [who] @param {CallOptions} [opts] @returns {Promise<SignInAnswer>} */
export async function signIn(env, who = ALICE, opts = {}) {
  const r = await call(env, "/steward/signin", { method: "POST", body: { name: who.name, key: who.key }, ...opts });
  const set = r.headers.get("set-cookie") || "";
  const value = /** @type {string} the session, read by the tests only after a sign-in that set it */ (/steward_session=([^;]*)/.exec(set)?.[1]);
  return { ...r, cookie: value ? `steward_session=${value}` : null, value, set };
}

/* The clock: Date mocked, advanced by hand. */
export const T0 = Date.UTC(2026, 9, 12, 12, 0, 0);
/** @param {number} [start] @returns {Clock} */
export function clock(start = T0) {
  mock.timers.enable({ apis: ["Date"], now: start });
  return { tick: (ms) => mock.timers.tick(ms), reset: () => mock.timers.reset() };
}
