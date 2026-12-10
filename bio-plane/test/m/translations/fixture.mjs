/* translations over a Durable Object storage at the plane's shape (K316): `sql.exec` answers a CURSOR, as workerd's does,
   never an array, and refuses a LIKE or GLOB pattern over workerd's 50 bytes (K313), which node:sqlite does not. The
   module runs over the REAL record-core (its schema, settings and table declarations) and the REAL membership and
   ai-accounts of the ai-accounts test world; the other providers it uses are handed in, so each test drives the module
   at its interface. It cannot import `instance-setup`'s fixture (a later module): the parts it needs (`storage`,
   `applyRecordSchema`, `frame`) are copied here. */
import { DatabaseSync } from "node:sqlite";
import { webcrypto } from "node:crypto";
import { RECORD_SCHEMA, recordOf } from "../../../src/record-core/index.mjs";
import { translationsOf, translationsOps } from "../../../src/translations/index.mjs";
/** @import { SqlRow } from "../../../src/membership/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Translations, TranslationsActs, TranslationsDeps, TranslationsOpsMap } from "../../../src/translations/index.mjs" */

/** A value bound to a statement: a test's `undefined` is null and a boolean 1 or 0, as the store binds them.
 *  @param {unknown} v @returns {null | number | bigint | string | Uint8Array} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "bigint" || v instanceof Uint8Array) return v;
  throw new TypeError(`a test bound a value the store cannot hold: ${typeof v}`);
};
/** A row as the store answers it, each column copied; the tables these tests read hold no blob.
 *  @param {{[column: string]: null | number | bigint | string | Uint8Array}} r @returns {SqlRow} */
const rowOf = (r) => {
  /** @type {{[column: string]: string | number | bigint | null}} */
  const out = {};
  for (const [k, v] of Object.entries(r)) {
    if (v instanceof Uint8Array) throw new TypeError(`column ${k} holds a blob, which these tests never store`);
    out[k] = v;
  }
  return out;
};

/**
 * A statement's rows as workerd answers them: a cursor, never an array.
 * @typedef {{next(): IteratorResult<SqlRow, undefined>, [Symbol.iterator](): Cursor, toArray(): SqlRow[], one(): SqlRow}} Cursor
 */
/** @param {SqlRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const row = rows[i];
      if (i < rows.length && row !== undefined) { i += 1; return { done: false, value: row }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() { const rest = c.toArray(); const [only] = rest; if (rest.length !== 1 || only === undefined) throw new Error(`expected one row, got ${rest.length}`); return only; },
  };
  return c;
}

/**
 * One Durable Object storage over a test's database; `statements` keeps every statement run, for a test to show what an
 * act wrote.
 * @typedef {{sql: {exec: (q: string, ...args: unknown[]) => Cursor}, db: DatabaseSync, statements: string[],
 *   transactionSync: <T>(fn: () => T) => T, storage?: undefined}} TestStorage
 */
/** @param {DatabaseSync} [db] @returns {TestStorage} */
export function storage(db = new DatabaseSync(":memory:")) {
  /** @type {string[]} */
  const statements = [];
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Cursor} */
    exec(q, ...args) {
      statements.push(q);
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map(rowOf) : (st.run(...args.map(bind)), []));
    },
  };
  let n = 0;
  return {
    sql, db, statements,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** @param {TestStorage} st */
export const applyRecordSchema = (st) => {
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
};

/** Boot the module on a fresh storage, as the plane does: record-core is made before the record's schema pass, then the
 *  module is built (it creates and declares its tables). `more` hands in the providers (`membership`, `aiAccounts`,
 *  `jurisdictions`, `record`) and `now`.
 *  @param {{now?: (() => number) | null, more?: TranslationsDeps, st?: TestStorage | null}} [opts]
 *  @returns {{m: Translations, st: TestStorage, ctx: {storage: TestStorage}, record: RecordCore}} */
export function boot({ now = null, more = {}, st = null } = {}) {
  const store = st ? storage(st.db) : storage();
  const ctx = { storage: store };
  const record = more.record ?? recordOf(ctx);
  applyRecordSchema(store);
  /** @type {TranslationsDeps} */
  const deps = { record };
  if (now) deps.now = now;
  if (more.now) deps.now = more.now;
  if (more.membership) deps.membership = more.membership;
  if (more.aiAccounts) deps.aiAccounts = more.aiAccounts;
  if (more.jurisdictions) deps.jurisdictions = more.jurisdictions;
  const m = translationsOf(ctx, deps);
  return { m, st: store, ctx, record };
}

/* A `doAnswer`-shaped frame of this module's routes, as the control plane's door (its R25, R26, R35) meets them: an
   absent body is null, a body that is not JSON is 400 `BAD_JSON` before the route runs, an answer is `{ok: true,
   result}`, and a route that throws is 500 `STORE_INTERNAL_ERROR` with a correlation id and no stack. `null` for a route
   that is not this module's. */
/** This module's route of that name, or null. @param {TranslationsOpsMap} r @param {string} op */
const routeOf = (r, op) => (op === "translationdraft" ? r.translationdraft : op === "translationdraftrecord" ? r.translationdraftrecord
  : op === "translationgrant" ? r.translationgrant : op === "translationadopt" ? r.translationadopt
  : op === "translationconfirm" ? r.translationconfirm : op === "translationrevert" ? r.translationrevert
  : op === "translationmark" ? r.translationmark : op === "translations" ? r.translations
  : op === "interfacewords" ? r.interfacewords : null);
/** @param {TranslationsActs} m @param {Request} req @returns {Promise<Response | null>} */
export async function frame(m, req) {
  const url = new URL(req.url);
  const op = url.pathname.slice(1);
  if (!routeOf(translationsOps(m, url, null), op)) return null;
  /** @type {unknown} */
  let body = null;
  if (req.method === "POST") {
    const raw = await req.text();
    if (raw.trim() !== "") {
      /* R2: the request this test's door reads is its own; the route checks each field it reads. */
      try { body = JSON.parse(raw); }
      // fixtures-contract: store-door store-replies
      catch { return Response.json({ ok: false, reason: "BAD_JSON", detail: "the request body is not valid JSON" }, { status: 400 }); }
    }
  }
  try {
    const route = routeOf(translationsOps(m, url, body), op);
    if (!route) return null;
    return Response.json({ ok: true, result: await route() });
  } catch {
    // fixtures-contract: store-door store-replies
    return Response.json({ ok: false, error: "internal error", reason: "STORE_INTERNAL_ERROR", code: "STORE_INTERNAL_ERROR",
                           correlation: webcrypto.randomUUID() }, { status: 500 });
  }
}

export { translationsOps };
