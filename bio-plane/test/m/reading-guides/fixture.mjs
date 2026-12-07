/* reading-guides over the modules it uses, each the real one (record-core, membership), on a real SQLite database
   (node:sqlite) standing in for a Durable Object's storage, at the plane's shape (K313, K316): `sql.exec` answers a
   cursor, as workerd's does, never an array. Every test drives `reading-guides` at its interface. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { readingGuidesOf, READING_GUIDES_CHECKS } from "../../../src/reading-guides/index.mjs";
/** @import { DatabaseSync as Database } from "node:sqlite" */
/** @import { RecordCore, MintExhausted } from "../../../src/record-core/index.mjs" */
/** @import { Membership, SqlRow } from "../../../src/membership/index.mjs" */
/** @import { ReadingGuides, CivicsmithGuide } from "../../../src/reading-guides/index.mjs" */
/** @import { GuideRefusal, GuideRefusalCode } from "../../../src/reading-guides/checks.mjs" */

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

/** A statement's rows as workerd's cursor answers them: iterable once, with `toArray`.
 *  @typedef {{next(): IteratorResult<SqlRow, undefined>, [Symbol.iterator](): TestCursor, toArray(): SqlRow[]}} TestCursor */
/** The test's storage: the database, its SQL handle and a transaction by savepoint.
 *  @typedef {{db: Database, sql: {exec(q: string, ...args: unknown[]): TestCursor}, transactionSync<T>(fn: () => T): T}} TestStorage */

/** @param {SqlRow[]} rows @returns {TestCursor} */
function cursor(rows) {
  let i = 0;
  /** @type {TestCursor} */
  const c = {
    next() {
      const value = rows[i];
      if (i < rows.length && value !== undefined) { i++; return { done: false, value }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
  };
  return c;
}

/** @returns {TestStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {TestCursor} */
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map(rowOf) : (st.run(...args.map(bind)), []));
    },
  };
  return {
    db, sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

export const ANN = "member:ann", BOB = "member:bob", CY = "member:cy", REV = "member:rev", BOSS = "member:boss";
export const MACHINE = "class:ai";
export const NOW = "2026-10-09T12:00:00.000Z";

/** A whole item and a guide's items.
 *  @param {string} [label] @param {string} [look_for] @param {string} [where] @returns {{label: string, look_for: string, where?: string}} */
export const item = (label = "Fiscal impact", look_for = "Look for the fiscal impact and who pays it", where) =>
  (where === undefined ? { label, look_for } : { label, look_for, where });
export const ITEMS = [item(), item("Votes", "Note whether the vote was unanimous", "the minutes' record of the vote")];

/**
 * The world a test drives: the storage, the host, record-core, membership and reading-guides over them, and the reads
 * and acts the tests share.
 * @typedef {Object} World
 * @property {TestStorage} st
 * @property {{storage: TestStorage}} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {ReadingGuides} g
 * @property {(q: string, ...a: unknown[]) => SqlRow[]} rows
 * @property {(t: string) => unknown} count
 * @property {(args?: {[field: string]: unknown}) => string} draft
 * @property {(args?: {[field: string]: unknown}) => string} groupGuide
 */
/** `slug`: the group's slug (null: none recorded); `civicsmith`: a library of the test's own; `profiles`: the active
 *  jurisdiction profiles, record-core's `jurisdiction_profiles` setting (R13; null: none set).
 *  @param {{slug?: string | null, civicsmith?: readonly CivicsmithGuide[], profiles?: string[] | null}} [options] @returns {World} */
export function world({ slug = "test-group", civicsmith, profiles = ["test-port-ellery"] } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  if (profiles) assert.equal(record.setSetting("jurisdiction_profiles", profiles, "admin").ok, true);
  for (const [m, role, status] of [["ann", "member", "active"], ["bob", "member", "active"], ["cy", "member", "active"],
                                   ["rev", "member", "revoked"], ["boss", "admin", "active"]])
    st.sql.exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES (?, 'c', ?, ?, '2026-01-01', '2026-01-01')`,
      m, role, status);
  let tick = 0;
  const now = () => new Date(Date.parse(NOW) + 1000 * tick++).toISOString();
  const g = readingGuidesOf(host, { record, membership, now, groupSlug: () => slug, ...(civicsmith ? { civicsmith } : {}) });
  /** @type {World} */
  const w = {
    st, host, record, membership, g,
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    count: (t) => w.rows(`SELECT COUNT(*) AS n FROM ${t}`)[0]?.n,
    /** Ann's draft of a staff report guide, its id. */
    draft(args = {}) {
      return done(g.guideDraft({ kind: "staff_report", items: ITEMS, by: ANN, ...args })).guide;
    },
    /** Ann's draft, approved by Bob: the group's. */
    groupGuide(args = {}) {
      const id = w.draft(args);
      done(g.guideReview({ guide: id, verdict: "approve", by: BOB }));
      return id;
    },
  };
  return w;
}

/** An act's answer where it succeeded: the test fails, showing the refusal, where it did not.
 *  @template {{ok: true}} T @param {T | GuideRefusal | MintExhausted} r @returns {T} */
export function done(r) {
  if (r.ok === true) return r;
  return assert.fail(JSON.stringify(r));
}

/** A refusal with its row (R11): any act's answer, each member read where the answer has it.
 *  @param {object} r @param {GuideRefusalCode} code */
export function row(r, code) {
  assert.equal("ok" in r ? r.ok : undefined, false, JSON.stringify(r));
  assert.equal("reason" in r ? r.reason : undefined, code, JSON.stringify(r));
  assert.equal("code" in r ? r.code : undefined, code);
  assert.equal("check" in r ? r.check : undefined, READING_GUIDES_CHECKS[code].check);
  assert.equal("translation" in r ? r.translation : undefined, READING_GUIDES_CHECKS[code].translation);
  assert.equal(typeof ("detail" in r ? r.detail : undefined), "string");
}
