/* capture-sources' ops tests' world (R66, R67): record-core, membership, sign-in credentials and capture-sources' credentials over one
   SQLite database (node:sqlite, the engine a Durable Object runs), as credentials.test.mjs builds its own. Members `ann` (owner of
   P1), `bob` (joined P1), `dee` (owner of P2), a second administrator `second`; the founder is `admin`. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf as signInCredentialsOf } from "../../../src/credentials/index.mjs";
import { credentialsOf, CREDENTIALS_TABLE } from "../../../src/capture-sources/credentials.mjs";
/** @import { CaptureCredentials, CredentialEntry, CredentialRefusal, SupplyAnswer, WithdrawAnswer } from "../../../src/capture-sources/credentials.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** What node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/** @import { Membership, SqlRow } from "../../../src/membership/index.mjs" */
/** The world's SQL handle: one statement with its bindings, answering a copy of each row it reads (the credentials and
 *  membership tables hold no blob).
 * @typedef {{exec: (q: string, ...args: unknown[]) => ReadonlyArray<SqlRow>, readonly databaseSize?: number}} WorldSql */

/**
 * The world's storage: the SQL handle over its database, and a transaction as a savepoint.
 * @typedef {Object} WorldStorage
 * @property {WorldSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync
 */
/**
 * The ops tests' world: the database, the three modules' instances on it, the credentials table read raw, and the context.
 * @typedef {Object} CaptureWorld
 * @property {DatabaseSync} db
 * @property {RecordCore} rc
 * @property {Membership} m
 * @property {CaptureCredentials} c
 * @property {() => Record<string, unknown>[]} raw every row of the credentials table, as stored
 * @property {{storage: WorldStorage}} ctx
 */

/** @param {SupplyAnswer | WithdrawAnswer} a */
export const codeOf = (a) => a && ("code" in a ? a.code : undefined);
/** A value a test expects to be there, asserted so.
 * @template T @param {T | undefined | null} x @param {string} [what] @returns {T} */
export function must(x, what) {
  assert.ok(x !== undefined && x !== null, what);
  return x;
}
/** A credential supplied: the answer is not a refusal; its entry. @param {SupplyAnswer} a @returns {CredentialEntry} */
export const supplied = (a) => { if (a.ok !== true) assert.fail(`refused: ${a.code}`); return a.credential; };
/** An answer that is a refusal. @param {SupplyAnswer | WithdrawAnswer} a @returns {CredentialRefusal} */
export const refused = (a) => { if (a.ok !== false) assert.fail("not refused"); return a; };
/** A withdrawal answered, not refused. @param {WithdrawAnswer} a @returns {{ok: true, already: boolean, withdrawn: CredentialEntry}} */
export const withdrawn = (a) => { if (a.ok !== true) assert.fail(`refused: ${a.code}`); return a; };

/** @type {string} */
export const KEY = "test-instance-secret-not-a-real-one";
/** @type {string} */
export const SECRET = "s3cret-Pa55word-for-the-source";
/** @type {string} */
export const HOST = "records.example.gov";

/** A value bound to a statement: none is null, a boolean 1 or 0, any other value as node:sqlite binds it, which refuses one
 *  it cannot store (with node:sqlite's own words).
 *  @param {unknown} v @returns {Bindable} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "bigint" || v instanceof Uint8Array) return v;
  throw new TypeError(`Provided value cannot be bound to SQLite parameter`);
};

/** The SQL handle over a test's own database. @param {DatabaseSync} db @returns {WorldSql} */
export function sqlOver(db) {
  return { exec(q, ...args) { const st = db.prepare(q);
    return st.columns().length ? st.all(...args.map(bind)).map((r) => ({ ...r })) : (st.run(...args.map(bind)), []); } };
}

/** A storage over a test's own database, whose `transactionSync` rolls back as a Durable Object's does (a savepoint).
 *  @param {DatabaseSync} db @returns {WorldStorage} */
export function storageOver(db) {
  const sql = sqlOver(db);
  let n = 0;
  return { sql, transactionSync(fn) { const sp = `sp${n++}`; db.exec(`SAVEPOINT ${sp}`);
    try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; } catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; } } };
}

/** @param {{key?: string | null, ownHosts?: string[]}} [options] the instance's secret and the group's own hosts
 *  @returns {Promise<CaptureWorld>} */
export async function world({ key = KEY, ownHosts = undefined } = {}) {
  const db = new DatabaseSync(":memory:");
  const storage = storageOver(db);
  for (const st of RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";")) if (st.trim()) db.exec(st);
  const ctx = { storage };
  const rc = recordOf(ctx);
  rc.migrate();
  const m = membershipOf(ctx);
  m.migrate();
  const signIn = signInCredentialsOf(ctx);
  signIn.migrate();
  let t = Date.parse("2026-09-28T00:00:00Z");
  const c = credentialsOf(ctx, { key, now: () => (t += 1000), ownHosts });
  await signIn.claim({ password: "founder-passphrase-1", tokenFp: "fp-1" });
  /** @param {string} id @param {string} [role] */
  const enrol = async (id, role = "member") => {
    const a = await m.memberAdd({ memberId: id, cover: `cover of ${id}`, role, by: "admin" });
    await m.enroll({ invite: a.invite, handle: id, password: `${id}-passphrase-x` });
  };
  await enrol("second", "admin");
  for (const id of ["ann", "bob", "dee"]) await enrol(id);
  /** @param {string} id @param {string} type @param {string | null} [project] */
  const bundle = (id, type, project = null) => rc.commit({ bundleId: id, type, title: id, project, snapKey: `s-${id}`,
    files: [{ path: "bundle.md", text: `# ${id}`, sha256: createHash("sha256").update(`# ${id}`).digest("hex") }], state: "forming", group: "g" });
  bundle("P1", "project"); m.projectCreated({ projectId: "P1", ownerId: "ann", by: "ann" });
  bundle("P2", "project"); m.projectCreated({ projectId: "P2", ownerId: "dee", by: "dee" });
  m.projectInvite({ projectId: "P1", handle: "bob", by: "ann", viewer: "member:ann" });
  m.projectJoin({ projectId: "P1", by: "bob", viewer: "member:bob" });
  /** @returns {Record<string, unknown>[]} */
  const raw = () => db.prepare(`SELECT * FROM ${CREDENTIALS_TABLE}`).all();
  return { db, rc, m, c, raw, ctx };
}
