/* observation-log over the modules it uses, each the real one (record-core, membership, provenance, content's table), on a real SQLite database (node:sqlite) standing in for a Durable Object's storage at its shape (a cursor, workerd's pattern
   cap: K313, K316). Extraction's reading notice
   (its R24) and index notice (its R62) are a provider the test controls, as `observationLogOf`'s `deps.extraction`
   takes it: `w.ex.fire(e)` and `w.ex.fireIndexed(e)` run every registered listener, as extraction does after a write.
   `world({ extraction: "module" })` is extraction itself instead, its tables created, so a test drives its R61 write
   and reads what this module recorded. Every test drives `observation-log` at its interface;
   the setup writes bundles, participants and content rows through their owners' read contracts. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { extractionNotice } from "../extraction/fixtures.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { observationLogOf } from "../../../src/observation-log/index.mjs";
import { Extraction } from "../../../src/extraction/index.mjs";

/** @param {unknown} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/** Binds a value for node:sqlite as the handle's own channel takes it. @param {unknown} v @returns {null | number | bigint | string | Uint8Array} */
const bind = (v) => /** @type {null | number | bigint | string | Uint8Array} */ (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
/** @param {string | number} id @returns {string} */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:member";

/* workerd's `sql.exec` answers a cursor, never an array: rows are read by iterating it (or its `toArray()`/`one()`),
   and `[0]` or `.length` of it is undefined. It also refuses a LIKE or GLOB pattern over 50 bytes ("LIKE or GLOB
   pattern too complex"), which node:sqlite does not (K313). This storage answers as workerd does, so code that indexes
   a cursor or writes a long pattern fails here as it would in the Durable Object (K316). */
export const WORKERD_PATTERN_CAP = 50;
/** A cursor over `rows`, as workerd's `sql.exec` answers (the module's own `Storage` channel).
 *  @template {Record<string, string | number | bigint | null>} T @param {T[]} rows */
function cursor(rows) {
  let i = 0;
  /** @type {Iterable<T, undefined, undefined> & { next(): IteratorResult<T, undefined>, toArray(): T[], one(): T }} */
  const c = {
    next() {
      if (i < rows.length) { const value = rows[i++]; if (value !== undefined) return { done: false, value }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const [only] = rest;
      if (rest.length !== 1 || only === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return only;
    },
  };
  return c;
}

export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args */
    exec(q, ...args) {
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => (m[1] ?? "").replace(/''/g, "'"));
      const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
      if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      return cursor(st.columns().length
        ? st.all(...args.map(bind)).map((r) => /** @type {Record<string, string | number | bigint | null>} */ ({ ...r }))
        : (st.run(...args.map(bind)), /** @type {Record<string, string | number | bigint | null>[]} */ ([])));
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

/** Extraction's reading notice and index notice, as its R24 and R62 state them: extraction's own published fixture (K4990), made by its real code. */
export { extractionNotice };

/** extraction's notice provider, handed to content as given: its kind left unstated until content's listener takes the
 *  notice extraction states (ARCH: a conversion leaves unstated what a provider cannot yet take; placed on content). @param v */
const unstated = (v) => v;

export function world({ now = "2026-09-27T03:00:00Z", extraction = "notice" } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const prov = provenanceOf(host, { record, membership, now: () => clock.now });
  prov.migrate();
  /** The reading/index notice provider: extraction's own fixture, or the real instance (the `"module"` path).
   *  @type {ReturnType<typeof extractionNotice> | Extraction} */
  let ex;
  if (extraction === "module") { const e = new Extraction(st, { record, membership }); e.migrate(); ex = e; }
  else ex = extractionNotice();
  const content = contentOf(host, { record, membership, provenance: prov, extraction: unstated(ex), now: () => clock.now });
  content.migrate();
  const obs = observationLogOf(host, { record, membership, provenance: prov, extraction: ex, now: () => Date.parse(clock.now) });
  obs.migrate();
  const w = {
    st, host, record, membership, prov, content, obs, clock, ex,
    /** @param {string} q @param {...unknown} a */
    row: (q, ...a) => st.sql.exec(q, ...a).toArray()[0] ?? null,
    /** @param {string} q @param {...unknown} a */
    rows: (q, ...a) => st.sql.exec(q, ...a).toArray(),
    /** @param {string} t */
    count: (t) => st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n,
    log: () => st.sql.exec(`SELECT * FROM observation_log ORDER BY seq`).toArray(),
    /** An information bundle holding one capture per text: its row in record-core's `bundles` and its captures in
     *  provenance's `register` (their R37 and R48 read contracts). Answers the captures' digests.
     *  @param {string} id @param {string[]} [texts] */
    doc(id, texts = []) {
      w.bundle(id, "information");
      return texts.map((t, i) => {
        const s = sha(t);
        st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, ?, ?, 'utf8', ?, ?)`,
                    s, id, `snapshots/c${i}.txt`, Buffer.byteLength(t), clock.now);
        return s;
      });
    },
    /** @param {string} id @param {string} type */
    bundle(id, type) {
      st.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha)
                   VALUES (?, ?, 'g', ?, 'forming', 't', 't', 'sha')`, id, type, id);
      membership.reindexProjectSight(id);
      return id;
    },
    /** A project (record-core's bundles read contract), its sight indexed by membership.
     *  @param {string} id */
    project(id) { return w.bundle(id, "project"); },
    /** A participant of a project, in a state (membership's roster).
     *  @param {string} projectId @param {string} memberId @param {string} [state] */
    participant(projectId, memberId, state = "joined") {
      st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, ?, 0, 't', 't')`, projectId, memberId, state);
      membership.reindexProjectSight(projectId);
    },
    /** A content row over a capture filed in a bundle (content's R45 read contract).
     *  @param {string} id @param {string} captureSha @param {string} bundleId */
    contentRow(id, captureSha, bundleId) {
      st.sql.exec(`INSERT INTO content (content_id, capture_sha, bundle_id, extent_kind, extent, ref, minted_by, at)
                   VALUES (?, ?, ?, 'document', '{"kind":"document"}', 'the whole document', 'plane', 't')`, id, captureSha, bundleId);
      return id;
    },
    /** A project holding one captured document: the capture is registered to the project bundle itself.
     *  @param {string} projectId @param {string} text */
    projectDoc(projectId, text) {
      w.project(projectId);
      const s = sha(text);
      st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, ?, 'x', 'utf8', 1, 't')`,
                  s, projectId);
      return s;
    },
  };
  return w;
}

/** An entry in the table's shape, each column as SQLite holds it (`governed` 0 or 1, never a boolean; R29). */
export const entry = (over = {}) => ({
  actor_class: "plane", actor: null, authority_kind: "acquire", authority: "INFO-2026-0001", level: "document",
  subject_kind: "address", subject: "https://example.org/a", state: "LOOKED_ABSENT", governed: 0, condition: null,
  bound: null, result_kind: null, result_ref: null, detail: null, ...over,
});
