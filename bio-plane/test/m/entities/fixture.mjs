/* entities' test fixture: a Durable Object storage stand-in over node:sqlite at the plane's shape (`sql.exec` answering
   a cursor under workerd's 50-byte LIKE/GLOB cap, `transactionSync` nesting as savepoints) with the real modules
   entities uses — record-core, membership, extraction (whose writer lays down the readings, references and name terms
   R9–R19 read) and provenance (the register, the captured locators and the declared origin R22–R23 read) — and
   promotion's own published fixture (`makePromotion`), which provenance and extraction join. Every test drives
   `entities` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { Extraction } from "../../../src/extraction/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { Entities } from "../../../src/entities/index.mjs";
import { makePromotion } from "../promotion/fixtures.mjs";
/** @import { SqlRow } from "../../../src/entities/index.mjs" */

/** A value node:sqlite binds. @typedef {string | number | bigint | null | Uint8Array} Binding */
/**
 * What this storage's `sql.exec` answers, as workerd's does: a cursor over the rows (column to the value SQLite hands
 * back; no table here holds a blob), read by iterating it, `toArray()` or `one()`.
 * @typedef {{next(): IteratorResult<SqlRow, undefined>, [Symbol.iterator](): Cursor, toArray(): SqlRow[], one(): SqlRow}} Cursor
 */
/**
 * The storage stand-in: the database, its SQL (`exec` answering a `Cursor`), and its transaction, nesting as savepoints.
 * @typedef {{db: DatabaseSync, sql: {exec(q: string, ...args: unknown[]): Cursor}, transactionSync<T>(fn: () => T): T, storage?: undefined}} TestStorage
 */

/** @param {unknown} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/* The test's own storage decodes what a module binds: undefined and booleans as SQLite stores them, any other value
   handed to node:sqlite as it is, which refuses one it cannot bind. */
/** @param {unknown} v @returns {Binding} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Binding} */ (v));

/* workerd's `sql.exec` answers a cursor, never an array: rows are read by iterating it (or its `toArray()`/`one()`),
   and `[0]` or `.length` of it is undefined. It also refuses a LIKE or GLOB pattern over 50 bytes ("LIKE or GLOB
   pattern too complex"), which node:sqlite does not (K313). This storage answers as workerd does, so code that indexes
   a cursor or writes a long pattern fails here as it would in the Durable Object (K316). */
export const WORKERD_PATTERN_CAP = 50;
/** @param {SqlRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const row = rows[i];
      if (i < rows.length && row !== undefined) { i++; return { done: false, value: row }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const first = rest[0];
      if (rest.length !== 1 || first === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return first;
    },
  };
  return c;
}

/** @returns {TestStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) db.exec(t);
  let n = 0;
  /** @type {TestStorage} */
  const s = {
    db,
    sql: { exec(q, ...args) {
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => (m[1] ?? "").replace(/''/g, "'"));
      const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
      if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      /* The rows read back from the test's own tables, which hold no blob: decoded as the rows a module reads. */
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => /** @type {SqlRow} */ ({ ...r })) : (st.run(...args.map(bind)), []));
    } },
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
  return s;
}

/* A fresh record with the modules above and entities over it. `profiles` sets the instance's active jurisdiction
   profiles (record-core R26); `now` fixes entities' clock. */
/** @param {{profiles?: string[] | null, now?: (() => string) | null}} [options] */
export function world({ profiles = null, now = null } = {}) {
  const st = storage();
  const host = { storage: st };
  const record = recordOf(host);
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = makePromotion().p;
  const x = new Extraction(st, { record, membership, promotion });
  x.migrate();
  const prov = provenanceOf(host, { record, membership, promotion, now: () => "2026-09-27T00:00:00Z" });
  prov.migrate();
  if (profiles) record.setSetting("jurisdiction_profiles", profiles, "test");
  let clock = 0;
  const e = new Entities(st, { record, membership, provenance: prov,
                               now: now || (() => new Date(Date.UTC(2026, 8, 27, 0, 0, clock++)).toISOString()) });
  e.migrate();
  const w = {
    st, host, record, membership, x, prov, e,
    /** @param {string} q @param {...unknown} a @returns {SqlRow[]} */
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    /** @param {string} q @param {...unknown} a @returns {SqlRow | null} */
    one: (q, ...a) => [...st.sql.exec(q, ...a)][0] || null,
    /* A bundle row (record-core's `bundles`, its R37 read contract); a project bundle when `project` is true. */
    /** @param {string} id @param {{type?: string}} [options] @returns {string} */
    bundle(id, { type = "information" } = {}) {
      st.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                   VALUES (?, ?, 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1)`, id, type);
      return id;
    },
    /* A reading of `captureSha` filed in `bundleId`, carrying `refs` ({kind, key, label, ref?}), through
       extraction's writer (its R19): the reading tables R9–R19 read. */
    /**
     * @param {string} bundleId @param {string} captureSha
     * @param {{readonly [field: string]: unknown}[]} refs each reference as the reading carries it
     * @param {{contentType?: string}} [options]
     * @returns {unknown} what extraction's writer answers
     */
    read(bundleId, captureSha, refs, { contentType = "text/html" } = {}) {
      w.bundle(bundleId);
      return x.writeReading({ bundleId, captureSha, composed: true,
        reading: { content_type: contentType, reader_version: 1, found: true, at: "2026-09-27T00:00:00Z",
                   entities: refs.map((r) => ({ ...r })) } });
    },
    /* A register home (provenance's table, its R48 read contract) and the addresses the record located it at
       (provenance R13's receipts). */
    /** @param {string} bundleId @param {string} captureSha @param {string[]} [addresses] @returns {string} */
    held(bundleId, captureSha, addresses = []) {
      w.bundle(bundleId);
      st.sql.exec(`INSERT OR REPLACE INTO register (capture_sha, bundle_id, path, encoding, bytes, registered)
                   VALUES (?, ?, 'snapshots/x', 'utf8', 1, '2026-09-27T00:00:00Z')`, captureSha, bundleId);
      for (const a of addresses) {
        const u = new URL(a);
        prov.recordReceipt({ address: a, addressNorm: u.href.toLowerCase(), captureSha, retrieved: "2026-09-27T00:00:00Z" });
      }
      return captureSha;
    },
    /* A project (a bundle of type `project`, what membership R43 withholds) with one participant. */
    /** @param {string} id @param {string | null} [participant] @returns {string} */
    project(id, participant = null) {
      w.bundle(id, { type: "project" });
      st.sql.exec(`INSERT OR IGNORE INTO members (member_id, cover, role, status) VALUES ('outsider', 'o', 'member', 'active')`);
      if (participant) {
        st.sql.exec(`INSERT OR IGNORE INTO members (member_id, cover, role, status) VALUES (?, 'c', 'member', 'active')`, participant);
        st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
                     VALUES (?, ?, 'joined', 1, '2026-01-01', '2026-01-01')`, id, participant);
      }
      return id;
    },
  };
  return w;
}

export const MACHINE = "class:admin";
