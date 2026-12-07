/* ai-use over a real SQLite database (node:sqlite), with the real record-core, membership and ai-accounts beside it
   (the services ai-use reads: declareTable, transact, bundleInfo; isAdministrator, isProjectOwner, projectOwners,
   activeAdmins, notAnAdmin, notTheOwner; accountUses, accountUsesOf, aiKeptAway, projectsKeptAway, USE_KINDS), a
   `connections` stub answering `citesInto` from a table of cites the test writes, and the group's zone handed in. It
   never builds credentials, which ai-use no longer uses (T48; N996 §5): the founder's claim, which credentials states to
   membership (membership R94), is a test fact registered here, and enrolment's password setter (membership R95) a test
   setter that stores nothing, as ai-accounts' own fixture does. Members, projects and accounts are made through those
   modules' own acts, so each test drives ai-use at its interface. */
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { aiAccountsOf } from "../../../src/ai-accounts/index.mjs";
import { aiUseOf } from "../../../src/ai-use/index.mjs";
/** @import { DatabaseSync as Database } from "node:sqlite" */
/** @import { AiUse, Counted, UseRefusal } from "../../../src/ai-use/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership, SqlRow } from "../../../src/membership/index.mjs" */
/** @import { AiAccounts } from "../../../src/ai-accounts/index.mjs" */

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
 * The store's SQL handle over the test's database: a statement's rows, or none for one that answers none.
 * @typedef {{exec: (q: string, ...args: unknown[]) => SqlRow[]}} TestSql
 */
/** @param {Database} db @returns {TestSql} */
export function sqlOver(db) {
  return {
    exec(q, ...args) {
      const st = db.prepare(q);
      return st.columns().length ? st.all(...args.map(bind)).map(rowOf) : (st.run(...args.map(bind)), []);
    },
  };
}

export const SEAL = "test-seal-secret-0123456789";
/** R13: `words.json`'s sentences, by key, read from the file itself. */
export const WORDS = Object.fromEntries((/** @type {{words: {key: string, en: string}[]}} */ (JSON.parse(readFileSync(new URL(
  "../../../../docs/development/ux-substrate/screens/words.json", import.meta.url), "utf8")))).words.map((w) => [w.key, w.en]));

/**
 * One call's figures, as agent-model answers them.
 * @typedef {{input_tokens: number | null, output_tokens: number | null, cache_read_input_tokens: number, cache_creation_input_tokens: number,
 *   total_cost_usd: number | null, estimated_cost_usd: number | null}} Usage
 */
/** One call's figures, as agent-model answers them: `tokens` split as input, `cost` the estimate (null: not stated).
 *  `extra` replaces or adds figures, a malformed one among them.
 *  @param {number | null} [input] @param {number | null} [output] @param {number | null} [cost]
 *  @param {{[figure: string]: unknown}} [extra]
 *  @returns {Usage & {[figure: string]: unknown}} */
export const usage = (input = 0, output = 0, cost = null, extra = {}) => ({ input_tokens: input, output_tokens: output,
  cache_read_input_tokens: 0, cache_creation_input_tokens: 0, total_cost_usd: null, estimated_cost_usd: cost, ...extra });

/**
 * The storage a test world hands its modules: its SQL handle and its transaction.
 * @typedef {{sql: TestSql, transactionSync: <T>(fn: () => T) => T, storage?: undefined}} TestStorage
 */
/**
 * What a test answers from a module's act: whether it was done.
 * @typedef {{ok: boolean}} Answer
 */
/**
 * A test world: the database, the modules over it, and the acts tests make through them.
 * @typedef {Object} World
 * @property {Database} db
 * @property {TestSql} sql
 * @property {{storage: TestStorage}} ctx
 * @property {RecordCore} rc
 * @property {Membership} m
 * @property {AiAccounts} a
 * @property {AiAccounts} c `a` under the name notice-producers' tests read the accounts by
 * @property {AiUse} u
 * @property {{claimed: boolean}} fact
 * @property {(next: string) => void} setZone
 * @property {(q: string, ...a: unknown[]) => SqlRow | null} row
 * @property {(q: string, ...a: unknown[]) => SqlRow[]} rows
 * @property {(id: string, role?: string, by?: string) => Promise<Answer>} enrol
 * @property {(...members: string[]) => Promise<World>} group
 * @property {(id: string, type: string, title?: string) => string} bundle
 * @property {(id: string, owner: string, visibility?: string) => string} project
 * @property {(id: string, owner: string, member: string) => Answer} join
 * @property {(citer: string, target: string) => void} cite
 * @property {() => string} snapshot
 * @property {(owner: string, member: string, use: string, opts?: CountOptions) => Counted | UseRefusal} count
 */
/**
 * What `count` counts beside its owner, member and use.
 * @typedef {{input?: number, output?: number, cost?: number | null, calls?: number | null, at?: string, mode?: string,
 *   act?: string | null}} CountOptions
 */
/** A world. `zone` the group's; `before` runs on the bare database before ai-use is first made (a pre-T40 store).
 *  @param {{zone?: string, before?: ((db: Database, sql: TestSql) => void) | null}} [opts] @returns {Promise<World>} */
export async function world({ zone = "UTC", before = null } = {}) {
  const db = new DatabaseSync(":memory:");
  const sql = sqlOver(db);
  /** @type {TestStorage} */
  const storage = { sql, transactionSync(fn) {
    db.exec("SAVEPOINT t");
    try { const r = fn(); db.exec("RELEASE t"); return r; } catch (e) { db.exec("ROLLBACK TO t"); db.exec("RELEASE t"); throw e; }
  } };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const st of bare.split(";")) { const t = st.trim(); if (t) db.exec(t); }
  const ctx = { storage };
  const rc = recordOf(ctx);
  if (typeof rc.migrate === "function") rc.migrate();
  const m = membershipOf(ctx);
  m.migrate();
  const fact = { claimed: false };
  m.registerClaimed("test-claim", () => fact.claimed === true);
  m.registerPasswordSetter(() => ({ ok: true }), "test-password");
  const a = aiAccountsOf(ctx, { record: rc, membership: m, sealSecret: SEAL });
  a.migrate();
  db.exec(`CREATE TABLE test_cites (citer TEXT NOT NULL, target TEXT NOT NULL)`);
  const connections = { citesInto: (/** @type {string} */ id) => ({ confirmed: sql.exec(`SELECT citer FROM test_cites WHERE target=? ORDER BY citer`, id)
    .map((r) => String(r.citer)), severed: [] }) };
  if (before) before(db, sql);
  let z = zone;
  const u = aiUseOf(ctx, { record: rc, membership: m, accounts: a, connections, zone: () => z });
  /* `c` is `a` under the name notice-producers' tests, which build on this world, read the accounts by (T48: what
     they read of credentials is ai-accounts' since the split; N996 §5). */
  /** @type {World} */
  const w = {
    db, sql, ctx, rc, m, a, c: a, u, fact,
    setZone(next) { z = next; },
    row(q, ...a) { return sql.exec(q, ...a)[0] ?? null; },
    rows(q, ...a) { return sql.exec(q, ...a); },
    async enrol(id, role = "member", by = "admin") {
      const a = await m.memberAdd({ memberId: id, cover: `cover of ${id}`, role, by });
      if (!a.ok) return a;
      return m.enroll({ invite: a.invite, handle: id, password: `${id}-passphrase-x` });
    },
    /* The founder claims the instance (the test's fact, membership R94); a second administrator; then each member,
       enrolled. */
    async group(...members) {
      fact.claimed = true;
      await w.enrol("second", "admin");
      for (const id of members) await w.enrol(id);
      return w;
    },
    bundle(id, type, title = id) {
      db.prepare(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha)
                  VALUES (?, ?, 'g', ?, 'open', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 'sha')`).run(id, type, title);
      return id;
    },
    project(id, owner, visibility = "hidden") {
      w.bundle(id, "project", `Project ${id}`);
      m.projectCreated({ projectId: id, ownerId: owner, visibility, by: owner });
      return id;
    },
    join(id, owner, member) {
      const i = m.projectInvite({ projectId: id, handle: member, by: owner, viewer: `member:${owner}` });
      if (!i.ok) return i;
      return m.projectJoin({ projectId: id, by: member, viewer: `member:${member}` });
    },
    cite(citer, target) { db.prepare(`INSERT INTO test_cites (citer, target) VALUES (?, ?)`).run(citer, target); },
    /* Every table's rows, to show an act wrote nothing. */
    snapshot() {
      return JSON.stringify(w.rows(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`)
        .map(({ name }) => [name, w.rows(`SELECT * FROM "${name}"`)]));
    },
    /* Count `n` calls' worth for `owner` and `member` under `use`. */
    count(owner, member, use, { input = 100, output = 0, cost = null, calls = 1, at = "2026-10-09T12:00:00Z", mode = use, act = null } = {}) {
      return u.countUsage({ owner, member, use, mode, model: "m", usage: usage(input, output, cost), calls, at, act });
    },
  };
  return w;
}

/** The standard world: ann and bob members, P owned by ann with bob joined; second an administrator. ann holds her own
 *  API key; the group key is held and on; P holds an API key.
 *  @param {{zone?: string, before?: ((db: Database, sql: TestSql) => void) | null}} [opts] @returns {Promise<World>} */
export async function standard(opts) {
  const w = await (await world(opts)).group("ann", "bob", "cy");
  w.project("P", "ann");
  w.join("P", "ann", "bob");
  await w.a.accountReferenceSet({ member: "ann", kind: "apikey", secret: "sk-ann", by: "ann" });
  await w.a.groupKeySet({ key: "sk-group", by: "admin" });
  await w.a.projectKeySet({ project: "P", key: "sk-project", by: "ann" });
  return w;
}
