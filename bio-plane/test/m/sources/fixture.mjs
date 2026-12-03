/* sources over the modules it uses, each the real one: record-core, membership and doorbell (`knock`, `pullKnock`,
   `pulledKnocksOf`, `knocksOf`, `knockerDigestOf` and `knockAttempt`: doorbell R2, R3, R13–R15, R17, R18; T42, K2628),
   over capture's instance on the same storage (doorbell R25 reads its `env` from it, and R13 records the pulling
   member as the capture's actor in capture's table, so the fixture builds and migrates it), on a real SQLite database
   (node:sqlite) standing in for a Durable Object's storage at the plane's shape (`sql.exec` answers a cursor, as
   workerd's does). The doorbell's and capture's own providers, which `sources` never reaches, are stand-ins that behave as their Provides
   state: provenance's `recordReceipt` (a receipt recorded) and an evidence bucket behind record-core's
   `evidenceStore`. `sources` itself reads the real provenance (`homeOf`, `captureGrade`: R16, R17) over register rows
   and receipts written as a promotion and an acquisition leave them (provenance R1, R13, R48; record-core's `bundles`
   and `files`). Every test drives `sources` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { Capture } from "../../../src/capture/index.mjs";
import { doorbellOf } from "../../../src/doorbell/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { sourcesOf } from "../../../src/sources/index.mjs";
import assert from "node:assert/strict";
/** @import { SqlValue, MintExhausted } from "../../../src/record-core/index.mjs" */
/** @import { ListenerRefused } from "../../../src/member-roster/index.mjs" */
/** @import { SourcesRefusal } from "../../../src/sources/checks.mjs" */
/** @import { KnockRateRefusal, DisclosureArgs, ConsentAnswer, ConsentUnchanged } from "../../../src/sources/index.mjs" */

/**
 * A value a test binds to a statement: one SQLite stores, or a boolean (stored 1 or 0) or none (stored null).
 * @typedef {SqlValue | boolean | undefined} TestBinding
 */
/**
 * A row as the test's database reads it, each column as stored (no table these tests read holds bytes).
 * @typedef {{[column: string]: null | number | bigint | string}} TestRow
 */
/**
 * What a statement answers, as workerd's `sql.exec` does: a cursor over the rows.
 * @typedef {{next: () => IteratorResult<TestRow, undefined>, [Symbol.iterator]: () => TestCursor, toArray: () => TestRow[],
 *   one: () => TestRow | undefined}} TestCursor
 */
/**
 * The test's storage, at a Durable Object's shape: its SQL handle and a transaction as a savepoint, with the database and
 * a reader of rows beside them.
 * @typedef {{db: DatabaseSync, sql: {exec: (q: string, ...args: unknown[]) => TestCursor},
 *   rows: (q: string, ...args: TestBinding[]) => TestRow[], transactionSync: <T>(fn: () => T) => T}} TestStorage
 */
/**
 * Every refusal one of `sources`' acts can answer.
 * @typedef {SourcesRefusal | Readonly<SourcesRefusal> | MintExhausted | KnockRateRefusal | ListenerRefused} Refused
 */

/**
 * What provenance's `captureGrade` answers for a capture (its capture axis), as a test stands it in.
 * @typedef {{grade?: string | null, ceiling?: string | null, route?: string, determined?: boolean, basis?: string,
 *   testimony?: string}} GradeAnswer
 */

/**
 * An answer a test expects to be no refusal: the answer, read as such; the test fails here, showing the refusal, when
 * it is one.
 * @template {{ok: true}} T
 * @param {T | Refused} r
 * @returns {T}
 */
export function answer(r) {
  if (r.ok !== true) assert.fail(`expected an answer, got a refusal: ${JSON.stringify(r).slice(0, 400)}`);
  return r;
}

/**
 * An answer a test expects to be one of this module's refusals (R14): the refusal, read as such; the test fails here
 * when it is not one.
 * @template {{ok: true}} T
 * @param {T | SourcesRefusal | Readonly<SourcesRefusal>} r
 * @returns {SourcesRefusal | Readonly<SourcesRefusal>}
 */
export function refusal(r) {
  if (r.ok !== false) assert.fail(`expected a refusal, got: ${JSON.stringify(r).slice(0, 400)}`);
  return r;
}

/**
 * A consent or withdrawal a test expects to be recorded (R7, R11): the answer, read as such; the test fails here when it
 * is a refusal or nothing was recorded.
 * @param {ConsentAnswer | ConsentUnchanged | SourcesRefusal} r
 * @returns {ConsentAnswer}
 */
export function recorded(r) {
  const a = answer(r);
  if (!("act" in a)) assert.fail(`expected a consent or withdrawal recorded, got: ${JSON.stringify(a).slice(0, 400)}`);
  return a;
}

/** @param {string} s @returns {string} */
export const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");
/** A binding as SQLite stores it: none as null, a boolean as 1 or 0, any other as handed in (SQLite refuses one it
 *  cannot store). @param {unknown} v @returns {SqlValue} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {SqlValue} */ (v));

/** @param {TestRow[]} rows @returns {TestCursor} */
function cursor(rows) {
  let i = 0;
  /** @type {TestCursor} */
  const c = {
    next() { const r = rows[i]; if (r === undefined) return { done: true, value: undefined }; i++; return { done: false, value: r }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() { const rest = c.toArray(); if (rest.length !== 1) throw new Error(`Expected exactly one result, got ${rest.length}`); return rest[0]; },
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
      return cursor(st.columns().length ? /** @type {TestRow[]} */ (st.all(...args.map(bind)).map((r) => ({ ...r })))
                                        : (st.run(...args.map(bind)), []));
    },
  };
  /** @param {string} q @param {...TestBinding} args @returns {TestRow[]} */
  const rows = (q, ...args) => [...sql.exec(q, ...args)];
  return {
    db, sql, rows,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/* An evidence bucket (the R2 binding's shape), behind record-core's `evidenceStore`. */
function bucket() {
  /** @type {Map<string, Uint8Array>} */
  const held = new Map(/** @type {[string, Uint8Array][]} */ ([]));
  /** @param {string} k */
  const obj = (k) => { const b = held.get(k) ?? new Uint8Array(0); return { key: k, size: b.length, body: b,
    arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  return {
    held,
    /** @param {string} k */
    async head(k) { const b = held.get(k); return b ? { key: k, size: b.length } : null; },
    /** @param {string} k */
    async get(k) { return held.has(k) ? obj(k) : null; },
    /** @param {string} k */
    async put(k, bytes) { held.set(k, new Uint8Array(bytes)); return { key: k }; },
    /** @param {string} k */
    async delete(k) { held.delete(k); },
  };
}

/** @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
/** @type {string} */
export const MACHINE = "class:ai";
export const T0 = Date.parse("2026-09-30T10:00:00.000Z");
export const SECRET = "correct horse battery staple one";      // 32 characters
export const OTHER_SECRET = "a different knocker secret, long enough";

/** `gradeAs`: what provenance's `captureGrade` answers to `sources` for every capture, standing in for a route the
 *  record cannot hold here (R17 over every letter); by default the real provenance answers.
 *  @param {{gradeAs?: GradeAnswer | null}} [opts] */
export function world({ gradeAs = null } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now: T0 };
  const record = recordOf(host, { evidence: bucket(), evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  /** @type {unknown[]} */
  const receipts = [];
  const provenance = { /** @param {unknown} r */ recordReceipt(r) { receipts.push(r); return { recorded: true, observation: receipts.length }; } };
  const cap = new Capture(st, { record, env: { INSTANCE_NAME: "test", VERSION: "0.0.0" }, governor: null, provenance });
  cap.migrate();
  const bell = doorbellOf(host, { capture: cap });
  /* the doorbell's one keyed read, counted, so a test can show R1 asks it once (the instance's own method, wrapped) */
  /** @type {{reads: number, attempts: {sourceAddress?: unknown, now?: unknown}[]}} */
  const spy = { reads: 0, attempts: [] };
  const pulledKnocksOf = bell.pulledKnocksOf.bind(bell), knockAttempt = bell.knockAttempt.bind(bell);
  /** @param {unknown} x */
  bell.pulledKnocksOf = (x) => { spy.reads++; return pulledKnocksOf(x); };
  /** @param {{sourceAddress?: unknown, now?: unknown}} a */
  bell.knockAttempt = (a) => { spy.attempts.push(a); return knockAttempt(a); };
  const prov = provenanceOf(host, { record, membership, now: () => new Date(clock.now).toISOString() });
  prov.migrate();
  const s = sourcesOf(host, { record, membership, doorbell: bell, now: () => clock.now,
                              provenance: gradeAs ? { homeOf: (/** @type {string} */ x) => prov.homeOf(x), captureGrade: () => gradeAs } : prov });
  let n = 0, b = 0;
  const w = {
    st, host, record, membership, bell, spy, receipts, s, clock, prov,
    /** @param {string} q @param {...TestBinding} a */
    rows: (q, ...a) => st.rows(q, ...a),
    /** @param {string} t a table @returns {number} its rows */
    count: (t) => Number(st.rows(`SELECT COUNT(*) AS n FROM ${t}`)[0]?.n),
    /** @param {number} [ms] */
    tick(ms = 1000) { clock.now += ms; },
    snapshot() {
      /** @type {{[table: string]: TestRow[]}} */
      const out = {};
      for (const { name } of st.rows(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'source%' ORDER BY name`))
        out[String(name)] = st.rows(`SELECT * FROM ${name}`);
      out.minted_ids = st.rows(`SELECT * FROM minted_ids`);
      return out;
    },
    /** @param {string} id @param {{role?: string, status?: string}} [as] */
    member(id, { role = "member", status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', ?, 't')`, id, `Cover ${id}`, `h_${id}`, role, status, `t${id}`);
    },
    /** A knock at the doorbell (its R2, R3, R14): the inbox row, as `pulledKnocksOf` will answer it. */
    /** @param {{content?: string, secret?: string | null, at?: number | null, sourceAddress?: string | null}} [k]
     *  @returns {Promise<{knock_id: string, sha256: string, bytes: number, received: string, pseudonym: string | null,
     *    knocker_digest: string | null}>} */
    async knock({ content = `material ${++n}`, secret = null, at = null, sourceAddress = null } = {}) {
      const k = await bell.knock({ content, note: "a note", contact: "someone@example.org", knockerSecret: secret,
                                  sourceAddress: sourceAddress ?? `198.51.100.${++n % 250}`, now: at ?? (clock.now + n) });
      if (!k.ok) throw new Error(`fixture knock refused: ${JSON.stringify(k)}`);
      const r = st.rows(`SELECT knock_id, sha256, bytes, received, pseudonym, knocker_digest FROM inbox WHERE knock_id = ?`, k.knockId)[0] ?? {};
      return { knock_id: String(r.knock_id), sha256: String(r.sha256), bytes: Number(r.bytes), received: String(r.received),
               pseudonym: r.pseudonym == null ? null : String(r.pseudonym),
               knocker_digest: r.knocker_digest == null ? null : String(r.knocker_digest) };
    },
    /** doorbell R13: a member brings the knock in. */
    /** @param {{knock_id: string}} k @param {string} [by] */
    async pull(k, by = "bob") {
      const r = await bell.pullKnock({ knockId: k.knock_id, by });
      if (!r.ok) throw new Error(`fixture pull refused: ${JSON.stringify(r)}`);
      return r;
    },
    /** A knock pulled into the record, and its source read by `viewer` (R1): `{row, sourceId, answer, pulled}`. */
    /** @param {{secret?: string | null, content?: string, viewer?: string}} [k] */
    async pulled({ secret = null, content, viewer = V("bob") } = {}) {
      const row = await w.knock({ secret, ...(content === undefined ? {} : { content }) });
      const pulled = await w.pull(row);
      /* a pulled knock's source, read by a member: an answer, never a refusal (R1) */
      const read = answer(s.sourceOf({ captureSha: row.sha256, viewer }));
      return { row, sourceId: read.sourceId, answer: read, pulled };
    },
    /** A capture a member made (`acquisition` R16's document: `capture.actor` the member's stamp, or `actor_class`
     *  `daemon` with no actor), held in an information bundle whose register row is its home (provenance R1, R48) and
     *  whose `data/provenance.json` carries the document; `via` writes the plane's receipt (`direct`, `archive.org`,
     *  `doorbell`; provenance R13) or none; `authored` makes the row a member's own observation (provenance R27).
     *  Answers `{sha, bundleId}`. */
    /** @param {{actor?: string | null, actorClass?: string, text?: string, via?: string | null, authored?: boolean}} [c]
     *  @returns {{sha: string, bundleId: string}} */
    captured({ actor = "bob", actorClass = "member", text = `a result page ${++b}`, via = "direct", authored = false } = {}) {
      const bundleId = `INFO-2026-${String(1000 + b).padStart(4, "0")}`;
      const path = `snapshots/result-${b}.html`;
      const digest = sha(text);
      const at = new Date(clock.now).toISOString();
      const doc = { file: path, locator: `https://people-search.example/r/${b}`, retrieved: "2026-09-30T09:00:00Z",
                    capture: { method: "acquire", grade: "B", actor_class: actorClass, ...(actor ? { actor } : {}),
                               sha256: digest, encoding: "utf8", bytes: Buffer.byteLength(text) },
                    origin: { kind: "named_request" } };
      const json = JSON.stringify({ documents: [doc] });
      st.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, current_state, created, last_updated, bundle_sha)
                   VALUES (?, 'information', 'test-group', 'collected', ?, ?, ?)`, bundleId, at, at, sha(bundleId));
      for (const [p, t] of [[path, text], ["data/provenance.json", json]])
        st.sql.exec(`INSERT INTO files (bundle_id, path, content, bytes, sha256) VALUES (?, ?, ?, ?, ?)`,
                    bundleId, p, t, Buffer.byteLength(t), sha(t));
      st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered, authored, author, observed_at)
                   VALUES (?, ?, ?, 'utf8', ?, ?, ?, ?, ?)`, digest, bundleId, path, Buffer.byteLength(text), at,
                  authored ? 1 : 0, authored ? actor : null, authored ? at : null);
      if (via) prov.recordReceipt({ address: doc.locator, addressNorm: doc.locator, captureSha: digest,
                                    retrieved: "2026-09-30T09:00:00Z", via });
      return { sha: digest, bundleId };
    },
    /** A name disclosed with its value to `sight`, by bob. */
    /** @param {string} source @param {DisclosureArgs} [fields] */
    disclose(source, fields = {}) {
      w.tick();
      return s.recordDisclosure({ source, revealed: { kind: "name", value: "Pat Q. Example" }, how: "self", knownTo: "group",
                                  evidence: "told to bob in person", sight: ["bob"], by: "bob", ...fields });
    },
  };
  return w;
}

/** alice an administrator, bob and carol members, dave a revoked member. */
/** @param {{gradeAs?: GradeAnswer | null}} [opts] */
export function seeded(opts) {
  const w = world(opts);
  w.member("alice", { role: "admin" });
  w.member("bob");
  w.member("carol");
  w.member("dave", { status: "revoked" });
  return w;
}
