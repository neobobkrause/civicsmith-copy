/* host-governor over a real SQLite database (node:sqlite, the engine a Durable Object runs), reached through
   `governorOf` on a Durable Object storage stand-in, with record-core's real instance on the same storage (K61).
   The clock and the jitter source are the test's own, so every figure is exact. No network. */
import { DatabaseSync } from "node:sqlite";
import { governorOf } from "../../../src/host-governor/index.mjs";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
/** @import { HostGovernor, GovernorEnv, GovernorRow, SqlValue } from "../../../src/host-governor/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */

/** @param {SqlValue | boolean | undefined} v @returns {SqlValue} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);

/** The Durable Object's `sql` over the test's database: every row a statement answers, as a list.
 * @typedef {Object} WorldSql
 * @property {(q: string, ...args: (SqlValue | boolean | undefined)[]) => { [column: string]: unknown }[]} exec
 */
/** @typedef {Object} World
 * @property {DatabaseSync} db
 * @property {WorldSql} sql
 * @property {{ storage: { sql: WorldSql, transactionSync: <T>(fn: () => T) => T } }} ctx
 * @property {{ t: number }} clock the test's clock, ms since the epoch
 * @property {number[]} draws the next jitter draws
 * @property {RecordCore} rc
 * @property {HostGovernor} g
 * @property {(t: number) => World} at
 * @property {(ms: number) => World} step
 * @property {(host: string) => GovernorRow | null} row the host's row as the table holds it
 * @property {() => number} count the rows the table holds
 */
/** @typedef {Object} WorldOptions
 * @property {GovernorEnv | null} [env]
 * @property {number} [t0]
 * @property {number} [random] the jitter draw once `draws` runs out
 */

/** @param {WorldOptions} [options] @returns {World} */
export function world({ env = null, t0 = 1_000_000_000, random = 0.5 } = {}) {
  const db = new DatabaseSync(":memory:");
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const st of bare.split(";")) if (st.trim()) db.exec(st);
  let n = 0;
  /** @type {WorldSql} */
  const sql = {
    exec(q, ...args) {
      const st = db.prepare(q);
      return st.columns().length ? st.all(...args.map(bind)).map((r) => ({ ...r })) : (st.run(...args.map(bind)), []);
    },
  };
  const storage = {
    sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
  const ctx = { storage };
  const clock = { t: t0 };
  /** @type {number[]} */
  const draws = [];
  /** @type {World} */
  const w = {
    db, sql, ctx, clock, draws,
    rc: recordOf(ctx),
    /* the next jitter draws, consumed in order; `random` once they run out */
    g: governorOf(ctx, { env, now: () => clock.t,
                         random: () => { const d = draws.shift(); return d === undefined ? random : d; } }),
    at(t) { clock.t = t; return w; },
    step(ms) { clock.t += ms; return w; },
    row(host) {
      const r = sql.exec(`SELECT * FROM host_governor WHERE host = ?`, host)[0];
      return r ? /** @type {GovernorRow} decodes a row of host-governor's own table */ (r) : null;
    },
    count() { return Number(sql.exec(`SELECT COUNT(*) AS n FROM host_governor`)[0]?.n); },
  };
  w.rc.migrate();
  w.g.migrate();
  return w;
}
