/* A Durable Object that holds record-core and one table of another module, for r7-write-counter-workerd.test.mjs: the
   record's write counter (R89, R90) asked of real workerd SQLite, whose triggers and savepoints are the platform's own. */
import { recordOf } from "../../../src/record-core/index.mjs";
/** @import { RecordContext, RecordCore, RecordStorage, SqlHandle } from "../../../src/record-core/index.mjs" */

/**
 * The Durable Object state workerd hands the class: its storage, and `blockConcurrencyWhile`.
 * @typedef {RecordContext & {blockConcurrencyWhile: (fn: () => Promise<void>) => Promise<void>}} CounterState
 */
/** A Durable Object's id, as workerd's namespace answers it. @typedef {{toString: () => string}} CounterId */
/**
 * The worker's environment: the Counter class's namespace.
 * @typedef {{COUNTER: {idFromName: (name: string) => CounterId, get: (id: CounterId) => {fetch: (request: {url: string}) => Promise<Response>}}}} CounterEnv
 */

/* The storage's SQL, which workerd's storage always holds; one with none fails as reading its `exec` would. */
/** @param {unknown} v @returns {v is SqlHandle} */
const isSqlHandle = (v) => !!v && typeof v === "object" && "exec" in v && typeof v.exec === "function";
/** @param {RecordStorage} storage @returns {SqlHandle} */
function sqlOf(storage) {
  const sql = storage.sql;
  if (!isSqlHandle(sql)) throw new TypeError("Cannot read properties of undefined (reading 'exec')");
  return sql;
}

export class Counter {
  /** @param {CounterState} ctx */
  constructor(ctx) {
    /** @type {CounterState} */
    this.ctx = ctx;
    /** @type {RecordCore} */
    this.rc = recordOf(ctx);
    ctx.blockConcurrencyWhile(async () => {
      this.rc.migrate();
      this.rc.declareTable("other", [{ name: "other_rows", purge: "clear", expunge: "none", export: "never", sight: "group",
        derive: "stored", version_chain: false }]);
      sqlOf(ctx.storage).exec(`CREATE TABLE IF NOT EXISTS other_rows (k INTEGER PRIMARY KEY, v TEXT)`);
      sqlOf(ctx.storage).exec(`CREATE TABLE IF NOT EXISTS sessions (k INTEGER PRIMARY KEY, v TEXT)`);   /* R91: a table of the bookkeeping list */
    });
  }
  /** @param {{url: string}} request @returns {Promise<Response>} */
  async fetch(request) {
    const url = new URL(request.url), sql = sqlOf(this.ctx.storage), rc = this.rc;
    const act = url.searchParams.get("act");
    const n = Number(url.searchParams.get("n") || 1);
    if (act === "insert") for (let i = 0; i < n; i++) sql.exec(`INSERT INTO other_rows (v) VALUES ('x')`);
    if (act === "bulk") rc.transact(() => { for (let i = 0; i < n; i++) sql.exec(`INSERT INTO other_rows (v) VALUES ('x')`); });
    if (act === "update") sql.exec(`UPDATE other_rows SET v='y' WHERE k=(SELECT MIN(k) FROM other_rows)`);
    if (act === "delete") sql.exec(`DELETE FROM other_rows WHERE k=(SELECT MIN(k) FROM other_rows)`);
    if (act === "rollback") { try { rc.transact(() => { sql.exec(`INSERT INTO other_rows (v) VALUES ('r')`); throw new Error("no"); }); } catch { /* rolled back */ } }
    if (act === "bk-insert") for (let i = 0; i < n; i++) sql.exec(`INSERT INTO sessions (v) VALUES ('x')`);
    if (act === "bk-update") sql.exec(`UPDATE sessions SET v='y'`);
    if (act === "bk-delete") sql.exec(`DELETE FROM sessions`);
    if (act === "bk-rollback") { try { rc.transact(() => { sql.exec(`INSERT INTO sessions (v) VALUES ('r')`); throw new Error("no"); }); } catch { /* rolled back */ } }
    if (act === "alloc") rc.allocId("INFO", "2026");
    if (act === "read") { rc.readImage("none"); rc.listBundles({}); rc.getSetting("x"); rc.stats({}); rc.counts(null); }
    const count = rc.writeCount();
    const [sessions] = [...sql.exec(`SELECT COUNT(*) AS c FROM sessions`)];
    if (!sessions) throw new TypeError("Cannot read properties of undefined (reading 'c')");
    const [rows] = [...sql.exec(`SELECT COUNT(*) AS c FROM other_rows`)];
    if (!rows) throw new TypeError("Cannot read properties of undefined (reading 'c')");
    return Response.json({ count, sessions: sessions.c, rows: rows.c });
  }
}
export default {
  /** @param {{url: string}} req @param {CounterEnv} env @returns {Promise<Response>} */
  fetch: (req, env) => env.COUNTER.get(env.COUNTER.idFromName("one")).fetch(req) };
