/* stewards: the service's one store, a SQLite Durable Object (R16). Every op runs whole in one turn of the object, so a
   limit's check and its count, or a decision and its register entry, never interleave with another request. The Worker
   calls it by `stub.fetch` with `{op, args}` and reads `{ok, ...}` or `{refused, ...}`. */
import { LIMITS, UNDECIDED_MAX, PAGE_SIZE, SERVICE_SOURCE, DAY, bucketOf, firstBucket, retryAfter, oldestKept } from "./limits.mjs";
import { DECISIONS, validReason, validTarget } from "./config.mjs";
/** @import { Limit, CountRow } from "./limits.mjs" */
/** @import { Kind, Decision, SharedService, State, Report, Target } from "./config.mjs" */

/* The rows the store reads back, as it wrote them (R16). */
/** A report as the stewards' list shows it.
 * @typedef {{ref: string, kind: Kind, concerns: string, received: number, state: State}} ReportSummary */
/** A report whole, as a steward reads it.
 * @typedef {{ref: string, kind: Kind, concerns: string, description: string, contact: string | null, received: number, state: State}} ReportRow */
/** A decision on a report as the store keeps it (`already` 1 when the item was already withdrawn, else 0).
 * @typedef {{decision: Decision | "reinstate", reason: string, service: SharedService | null, item: string | null, already: number, steward: string, at: number}} StoredDecision */
/** A decision on a report as a steward reads it.
 * @typedef {{decision: Decision | "reinstate", reason: string, service: SharedService | null, item: string | null, already: boolean, steward: string, at: number}} DecisionRow */
/** A withdrawal a report's decision made that still stands.
 * @typedef {{service: SharedService, item: string, since: number}} StandingRow */
/** A line of the register of standing withdrawals (R13, R22).
 * @typedef {{service: SharedService, item: string, since: number, ref: string, kind: Kind}} RegisterRow */
/** A line of the purge's log (R15).
 * @typedef {{at: number, contacts_erased: number, reports_deleted: number}} PurgeLogRow */

/* Each op's arguments, as the Worker sends them. */
/** @typedef {{source: string, now: number, report: Report}} IntakeArgs */
/** @typedef {{source: string, now: number, match: boolean, name: string | null, hash: string, expires: number}} SigninArgs */
/** @typedef {{hash: string, now: number}} SessionArgs */
/** @typedef {{hash: string | null}} SignoutArgs */
/** @typedef {{page?: number}} ListArgs */
/** @typedef {{ref: string}} GetArgs */
/** The request's own values, checked here in R12's order (the steward and the time are the Worker's).
 * @typedef {{ref: unknown, decision: unknown, reason: unknown, withdraw: unknown, steward: string, now: number}} DecideArgs */
/** The request's own values, checked here (the steward and the time are the Worker's).
 * @typedef {{service: unknown, item: unknown, reason: unknown, steward: string, now: number}} ReinstateArgs */
/** @typedef {{now: number, contactDays: number | null, reportDays: number | null}} PurgeArgs */
/** The arguments of whichever op is called: each op reads its own.
 * @typedef {IntakeArgs & SigninArgs & SessionArgs & SignoutArgs & ListArgs & GetArgs & DecideArgs & ReinstateArgs & PurgeArgs} StoreArgs */
/** The ops by name.
 * @typedef {"intake"|"signin"|"session"|"signout"|"list"|"get"|"decide"|"reinstate"|"register"|"purge"|"purgeLog"} OpName */
/** What the Worker sends the store.
 * @typedef {{op: OpName, args: StoreArgs}} StoreCall */

/* Each op's answer, as the Worker reads it back. */
/** @typedef {{ok: true, ref: string, received: number, refused?: undefined} | {refused: "INTAKE_FULL", retryAfter?: undefined} | {refused: "REPORT_RATE_LIMITED", retryAfter: number}} IntakeAnswer */
/** @typedef {{ok: true, refused?: undefined} | {refused: "STEWARD_SIGNIN_LIMITED", retryAfter: number} | {refused: "STEWARD_SIGNIN_REFUSED", retryAfter?: undefined}} SigninAnswer */
/** @typedef {{ok: true, name: string} | {refused: "STEWARD_SESSION_REQUIRED"}} SessionAnswer */
/** The session's answer as the Worker reads it, a member the answer lacks read as undefined.
 * @typedef {{ok: true, name: string, refused?: undefined} | {ok?: undefined, name?: undefined, refused: "STEWARD_SESSION_REQUIRED"}} SessionRead */
/** @typedef {{ok: true}} SignoutAnswer */
/** @typedef {{ok: true, reports: ReportSummary[], more: boolean}} ListAnswer */
/** @typedef {{ok: true, report: ReportRow, decisions: DecisionRow[], standing: StandingRow[], refused?: undefined} | {refused: "NO_SUCH_REPORT"}} GetAnswer */
/** @typedef {{ok: true, ref: string, decision: Decision, already?: boolean, refused?: undefined} | {refused: "NO_SUCH_REPORT"|"DECISION_UNKNOWN"|"NO_REASON"|"WITHDRAW_TARGET_INVALID"}} DecideAnswer */
/** @typedef {{ok: true, ref: string, refused?: undefined} | {refused: "NO_REASON"|"NOT_WITHDRAWN"}} ReinstateAnswer */
/** @typedef {{ok: true, register: RegisterRow[]}} RegisterAnswer */
/** @typedef {{ok: true, skipped: true, contactsErased?: undefined, reportsDeleted?: undefined} | {ok: true, skipped?: undefined, contactsErased: number, reportsDeleted: number}} PurgeAnswer */
/** @typedef {{ok: true, log: PurgeLogRow[]}} PurgeLogAnswer */
/** Any op's answer.
 * @typedef {IntakeAnswer | SigninAnswer | SessionAnswer | SignoutAnswer | ListAnswer | GetAnswer | DecideAnswer | ReinstateAnswer | RegisterAnswer | PurgeAnswer | PurgeLogAnswer} StoreAnswer */
/** An op, run on the store with its arguments.
 * @typedef {(this: StewardsStore, args: StoreArgs) => StoreAnswer} Op */

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS reports (ref TEXT PRIMARY KEY, kind TEXT NOT NULL, concerns TEXT NOT NULL,
     description TEXT NOT NULL, contact TEXT, received INTEGER NOT NULL, latest_act INTEGER, state TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS reports_received ON reports (received DESC, ref DESC)`,
  `CREATE TABLE IF NOT EXISTS decisions (id INTEGER PRIMARY KEY AUTOINCREMENT, ref TEXT NOT NULL, decision TEXT NOT NULL,
     reason TEXT NOT NULL, service TEXT, item TEXT, already INTEGER NOT NULL DEFAULT 0, steward TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS withdrawals (service TEXT NOT NULL, item TEXT NOT NULL, since INTEGER NOT NULL,
     ref TEXT NOT NULL, kind TEXT NOT NULL, PRIMARY KEY (service, item))`,
  `CREATE TABLE IF NOT EXISTS counts (scope TEXT NOT NULL, source TEXT NOT NULL, bucket INTEGER NOT NULL, n INTEGER NOT NULL,
     PRIMARY KEY (scope, source, bucket))`,
  `CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, name TEXT NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS purge_log (at INTEGER NOT NULL, contacts_erased INTEGER NOT NULL, reports_deleted INTEGER NOT NULL)`,
];

const REF_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
/** @returns {string} */
function newRef() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return "r-" + [...b].map((x) => REF_ALPHABET[x % 32]).join("");
}

export class StewardsStore {
  /** @param state the Durable Object's state, given by the runtime: its storage's SQL is left of no stated kind, since the
   *  check does not read the tool's description of it (DurableObjectState, SqlStorage) */
  constructor(state) {
    this.sql = state.storage.sql;
    for (const s of SCHEMA) this.sql.exec(s);
  }

  /** @param {Request} request @returns {Promise<Response>} */
  async fetch(request) {
    const { op, args } = /** @type {StoreCall} the Worker's own call to its own store */ (await request.json());
    /** @type {Op | undefined} */
    const fn = OPS[op];
    if (!fn) return Response.json({ refused: "NO_SUCH_OP" }, { status: 400 });
    return Response.json(fn.call(this, args || {}));
  }

  /* A statement's rows, of the kind the caller states for what it wrote. */
  /** @template {Record<string, ArrayBuffer | string | number | null>} T @param {string} q @param {...(ArrayBuffer | string | number | null)} b @returns {T[]} */
  rows(q, ...b) { return [...this.sql.exec(q, ...b)]; }
  /** @template {Record<string, ArrayBuffer | string | number | null>} T @param {string} q @param {...(ArrayBuffer | string | number | null)} b @returns {T | null} */
  one(q, ...b) { return /** @type {T[]} */ (this.rows(q, ...b))[0] ?? null; }

  /** @param {Limit} limit @param {string} source @param {number} now @returns {CountRow[]} */
  spanRows(limit, source, now) {
    return this.rows("SELECT bucket, n FROM counts WHERE scope = ? AND source = ? AND bucket >= ?",
      limit.scope, source, firstBucket(limit, now));
  }
  /** @param {Limit} limit @param {string} source @param {number} now @returns {void} */
  bump(limit, source, now) {
    this.sql.exec(`INSERT INTO counts (scope, source, bucket, n) VALUES (?, ?, ?, 1)
      ON CONFLICT (scope, source, bucket) DO UPDATE SET n = n + 1`, limit.scope, source, bucketOf(limit, now));
  }
  /** @param {number} now @returns {void} */
  dropOldCounts(now) {
    for (const [scope, b] of Object.entries(oldestKept(now))) this.sql.exec("DELETE FROM counts WHERE scope = ? AND bucket < ?", scope, b);
  }
}

const OPS = {
  /* R3, R4: the intake. Limits are read and the report stored in one turn. */
  /** @this {StewardsStore} @param {IntakeArgs} args @returns {IntakeAnswer} */
  intake({ source, now, report }) {
    this.dropOldCounts(now);
    if (/** @type {{n: number}} a count's one row */ (this.one("SELECT COUNT(*) AS n FROM reports WHERE state = 'undecided'")).n >= UNDECIDED_MAX) return { refused: "INTAKE_FULL" };
    /** @type {number | null} */
    let wait = null;
    for (const [limit, src] of /** @type {[Limit, string][]} */ ([[LIMITS.sourceHour, source], [LIMITS.sourceDay, source], [LIMITS.serviceDay, SERVICE_SOURCE]])) {
      const r = retryAfter(limit, this.spanRows(limit, src, now), now);
      if (r != null) wait = Math.max(wait ?? 0, r);
    }
    if (wait != null) return { refused: "REPORT_RATE_LIMITED", retryAfter: wait };
    let ref = newRef();
    while (this.one("SELECT ref FROM reports WHERE ref = ?", ref)) ref = newRef();
    this.sql.exec("INSERT INTO reports (ref, kind, concerns, description, contact, received, latest_act, state) VALUES (?, ?, ?, ?, ?, ?, NULL, 'undecided')",
      ref, report.kind, report.concerns, report.description, report.contact ?? null, now);
    this.bump(LIMITS.sourceHour, source, now);
    this.bump(LIMITS.sourceDay, source, now);
    this.bump(LIMITS.serviceDay, SERVICE_SOURCE, now);
    return { ok: true, ref, received: now };
  },

  /* R8: a sign-in; `match` is the Worker's comparison of the key. The limit holds even for a right key. */
  /** @this {StewardsStore} @param {SigninArgs} args @returns {SigninAnswer} */
  signin({ source, now, match, name, hash, expires }) {
    this.dropOldCounts(now);
    const wait = retryAfter(LIMITS.signin, this.spanRows(LIMITS.signin, source, now), now);
    if (wait != null) return { refused: "STEWARD_SIGNIN_LIMITED", retryAfter: wait };
    if (!match) { this.bump(LIMITS.signin, source, now); return { refused: "STEWARD_SIGNIN_REFUSED" }; }
    this.sql.exec("INSERT INTO sessions (hash, name, expires) VALUES (?, ?, ?)", hash, name, expires);
    return { ok: true };
  },
  /** @this {StewardsStore} @param {SessionArgs} args @returns {SessionAnswer} */
  session({ hash, now }) {
    this.sql.exec("DELETE FROM sessions WHERE expires <= ?", now);
    /** @type {{name: string} | null} */
    const s = this.one("SELECT name FROM sessions WHERE hash = ?", hash);
    return s ? { ok: true, name: s.name } : { refused: "STEWARD_SESSION_REQUIRED" };
  },
  /** @this {StewardsStore} @param {SignoutArgs} args @returns {SignoutAnswer} */
  signout({ hash }) {
    this.sql.exec("DELETE FROM sessions WHERE hash = ?", hash);
    return { ok: true };
  },

  /* R11. */
  /** @this {StewardsStore} @param {ListArgs} args @returns {ListAnswer} */
  list({ page = 1 }) {
    /** @type {ReportSummary[]} */
    const rows = this.rows(`SELECT ref, kind, concerns, received, state FROM reports ORDER BY received DESC, ref DESC LIMIT ? OFFSET ?`,
      PAGE_SIZE + 1, (page - 1) * PAGE_SIZE);
    return { ok: true, reports: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE };
  },
  /** @this {StewardsStore} @param {GetArgs} args @returns {GetAnswer} */
  get({ ref }) {
    /** @type {ReportRow | null} */
    const r = this.one("SELECT ref, kind, concerns, description, contact, received, state FROM reports WHERE ref = ?", ref);
    if (!r) return { refused: "NO_SUCH_REPORT" };
    const decisions = /** @type {StoredDecision[]} */ (this.rows("SELECT decision, reason, service, item, already, steward, at FROM decisions WHERE ref = ? ORDER BY id", ref))
      .map((d) => ({ ...d, already: !!d.already }));
    /** @type {StandingRow[]} */
    const standing = this.rows("SELECT service, item, since FROM withdrawals WHERE ref = ? ORDER BY since DESC", ref);
    return { ok: true, report: r, decisions, standing };
  },

  /* R12, in its refusal order (the session is the Worker's). */
  /** @this {StewardsStore} @param {DecideArgs} args @returns {DecideAnswer} */
  decide({ ref, decision, reason, withdraw, steward, now }) {
    /** @type {{ref: string, kind: Kind} | null} */
    const r = typeof ref === "string" ? this.one("SELECT ref, kind FROM reports WHERE ref = ?", ref) : null;
    if (!r) return { refused: "NO_SUCH_REPORT" };
    if (!/** @type {ReadonlyArray<unknown>} */ (DECISIONS).includes(decision)) return { refused: "DECISION_UNKNOWN" };
    if (!validReason(reason)) return { refused: "NO_REASON" };
    let already = false;
    if (decision === "withdraw") {
      if (!validTarget(withdraw)) return { refused: "WITHDRAW_TARGET_INVALID" };
      already = !!this.one("SELECT 1 AS x FROM withdrawals WHERE service = ? AND item = ?", withdraw.service, withdraw.item);
      if (!already) this.sql.exec("INSERT INTO withdrawals (service, item, since, ref, kind) VALUES (?, ?, ?, ?, ?)",
        withdraw.service, withdraw.item, now, /** @type {string} the report found above */ (ref), r.kind);
    }
    this.sql.exec("INSERT INTO decisions (ref, decision, reason, service, item, already, steward, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      /** @type {string} */ (ref), /** @type {Decision} checked above */ (decision), /** @type {string} checked above */ (reason),
      decision === "withdraw" ? /** @type {Target} checked above */ (withdraw).service : null, decision === "withdraw" ? /** @type {Target} */ (withdraw).item : null,
      already ? 1 : 0, steward, now);
    this.sql.exec("UPDATE reports SET latest_act = ?, state = ? WHERE ref = ?", now, decision === "dismiss" ? "dismissed" : "withdrawn", /** @type {string} */ (ref));
    return { ok: true, ref: /** @type {string} */ (ref), decision: /** @type {Decision} */ (decision), ...(decision === "withdraw" ? { already } : {}) };
  },

  /* R13: reinstatement, recorded on the report whose withdrawal it ends. */
  /** @this {StewardsStore} @param {ReinstateArgs} args @returns {ReinstateAnswer} */
  reinstate({ service, item, reason, steward, now }) {
    if (!validReason(reason)) return { refused: "NO_REASON" };
    /** @type {{ref: string} | null} */
    const w = typeof service === "string" && typeof item === "string"
      ? this.one("SELECT ref FROM withdrawals WHERE service = ? AND item = ?", service, item) : null;
    if (!w) return { refused: "NOT_WITHDRAWN" };
    this.sql.exec("DELETE FROM withdrawals WHERE service = ? AND item = ?", /** @type {string} checked above */ (service), /** @type {string} checked above */ (item));
    this.sql.exec("INSERT INTO decisions (ref, decision, reason, service, item, already, steward, at) VALUES (?, 'reinstate', ?, ?, ?, 0, ?, ?)",
      w.ref, /** @type {string} checked above */ (reason), /** @type {string} */ (service), /** @type {string} */ (item), steward, now);
    this.sql.exec("UPDATE reports SET latest_act = ? WHERE ref = ?", now, w.ref);
    return { ok: true, ref: w.ref };
  },

  /* R13, R22: the standing withdrawals, newest first. */
  /** @this {StewardsStore} @returns {RegisterAnswer} */
  register() {
    return { ok: true, register: this.rows("SELECT service, item, since, ref, kind FROM withdrawals ORDER BY since DESC, service, item") };
  },

  /* R15. */
  /** @this {StewardsStore} @param {PurgeArgs} args @returns {PurgeAnswer} */
  purge({ now, contactDays, reportDays }) {
    if (!contactDays || !reportDays) return { ok: true, skipped: true };
    /** @type {{ref: string}[]} */
    const contacts = this.rows(`SELECT ref FROM reports WHERE contact IS NOT NULL AND latest_act IS NOT NULL AND latest_act + ? <= ?`,
      contactDays * DAY, now);
    for (const { ref } of contacts) this.sql.exec("UPDATE reports SET contact = NULL WHERE ref = ?", ref);
    let deleted = 0;
    /** @type {{ref: string}[]} */
    const due = this.rows("SELECT ref FROM reports WHERE latest_act IS NOT NULL AND latest_act + ? <= ?", reportDays * DAY, now);
    for (const { ref } of due) {
      /** @type {{service: string, item: string}[]} */
      const standing = this.rows("SELECT service, item FROM withdrawals WHERE ref = ?", ref);
      if (standing.length) {
        this.sql.exec("UPDATE reports SET description = '', contact = NULL WHERE ref = ?", ref);
        const keep = /** @type {{id: number, service: string, item: string}[]} */ (this.rows("SELECT id, service, item FROM decisions WHERE ref = ? AND decision = 'withdraw' AND already = 0", ref))
          .filter((d) => standing.some((w) => w.service === d.service && w.item === d.item)).map((d) => d.id);
        this.sql.exec(`DELETE FROM decisions WHERE ref = ? AND id NOT IN (${keep.map(() => "?").join(",") || "NULL"})`, ref, ...keep);
      } else {
        this.sql.exec("DELETE FROM decisions WHERE ref = ?", ref);
        this.sql.exec("DELETE FROM reports WHERE ref = ?", ref);
        deleted++;
      }
    }
    this.dropOldCounts(now);
    this.sql.exec("DELETE FROM sessions WHERE expires <= ?", now);
    this.sql.exec("INSERT INTO purge_log (at, contacts_erased, reports_deleted) VALUES (?, ?, ?)", now, contacts.length, deleted);
    return { ok: true, contactsErased: contacts.length, reportsDeleted: deleted };
  },
  /** @this {StewardsStore} @returns {PurgeLogAnswer} */
  purgeLog() { return { ok: true, log: this.rows("SELECT at, contacts_erased, reports_deleted FROM purge_log ORDER BY at") }; },
};
