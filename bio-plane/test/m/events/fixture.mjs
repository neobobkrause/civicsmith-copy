/* events' test fixture: a Durable Object storage stand-in over node:sqlite at the plane's shape (`sql.exec` answering a
   cursor, `transactionSync` nesting as savepoints) with the real modules events uses — record-core, membership,
   extraction (the readings), provenance (the register and the capture grade), content (the extent check and office
   metadata), entities (the registry and resolutions) and reading-pipeline's hook registry — and the fictional test
   profile (R42). Every test drives `events` at its interface, over the real `entities` (its scheme identifiers, the
   proceeding facet and resolutions). Both modules read one jurisdiction view, the test profile's, to which a test may
   add Legistar's two schemes and their numeric forms as test data (the profile names none, N561's kind of gap). */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { Extraction } from "../../../src/extraction/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { Entities } from "../../../src/entities/index.mjs";
import { readHooksOf } from "../../../src/reading-pipeline/hooks.mjs";
import { layerChainFor } from "../../../src/reading-pipeline/index.mjs";
import { combine } from "../../../../jurisdictions/index.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { promotionOver } from "../promotion/fixtures.mjs";
/** @import { SqlBinding, SqlValue, SqlRow } from "../../../src/membership/index.mjs" */
/** @import { View, SpaceForm, VocabularyEntry } from "../../../../jurisdictions/types.mjs" */

/**
 * The rows a statement answers, as the double hands them back: walked by `next` or iteration, or taken whole by `toArray`.
 * @typedef {{next(): IteratorResult<SqlRow, undefined>, [Symbol.iterator](): Cursor, toArray(): SqlRow[]}} Cursor
 */
/**
 * The double's SQL handle: `exec` runs one statement with its bound values (a boolean binds as 1 or 0, an absent value as
 * null) and answers a cursor over the rows it reads (none for a write).
 * @typedef {{exec: (query: string, ...bindings: (SqlBinding | boolean)[]) => Cursor}} FixtureSql
 */
/**
 * A Durable Object storage stand-in over node:sqlite: the database itself, its SQL handle, and `transactionSync`, which
 * nests as savepoints.
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db
 * @property {FixtureSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync
 * @property {undefined} [storage] a storage is not a Durable Object's state (none is ever held)
 */
/**
 * `world`'s options: the jurisdiction view events and entities read (or a function answering it), events' clock, and
 * whether the store names the test profile as its active jurisdiction profile.
 * @typedef {Object} WorldOptions
 * @property {View | (() => View)} [view] absent is `testView()`
 * @property {(() => string) | null} [now] absent or null is a clock one second on at each reading from 2026-10-01
 * @property {boolean} [profiles] absent is true
 */
/**
 * `world.capture`'s options.
 * @typedef {Object} CaptureOptions
 * @property {string} [bundleId] the register's bundle, absent is INFO-2026-0001-a
 * @property {string} [project] the bundle's project, absent is none ("")
 * @property {string} [contentType] the reading's content type, absent is text/html
 * @property {object} [facts] the reading's facts, absent is none
 * @property {boolean} [fetched] false holds no direct-fetch receipt; absent is true
 * @property {number | null} [pages] the PDF's page count, absent or null is no pages
 * @property {object} [extra] more members of the reading
 * @property {{seq: number, extent: object, text: string}[] | null} [units] the text units extraction's writer indexes
 */
/**
 * One participant of `world.event`'s event, naming the attestation that states it by its index.
 * @typedef {{entityId: string, role: string, attestation: number, voteValue?: string}} EventParticipant
 */
/**
 * `world.event`'s options: the event's kind, the dated fact's value (absent or null attests the event by the capture's
 * extent), the member recording it, the capture cited (absent is a fresh one), the dated fact's kind, and the rest of
 * events' `createEvent` arguments.
 * @typedef {Object} EventOptions
 * @property {string} [kind]
 * @property {string | null} [value]
 * @property {string} [by]
 * @property {string | null} [capture]
 * @property {string} [dkind]
 * @property {string} [status]
 * @property {string | null} [where]
 * @property {string[]} [concerns]
 * @property {EventParticipant[]} [participants]
 */

/** @param {unknown} s @returns {string} the SHA-256 of `s` as text, in hex */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/** @param {SqlBinding | boolean} v @returns {SqlValue} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
/* events' record holds no BLOB column, so a row node:sqlite reads holds no bytes; one that did would be no SqlRow. */
/** @param {{[column: string]: SqlValue | Uint8Array}} r @returns {SqlRow} */
function rowOf(r) {
  /** @type {{[column: string]: SqlValue}} */
  const o = {};
  for (const [k, v] of Object.entries(r)) {
    if (v instanceof Uint8Array) throw new Error(`fixture: column ${k} read bytes, which events' record never holds`);
    o[k] = v;
  }
  return o;
}
/** @param {SqlRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = { next() { const r = rows[i]; if (r === undefined) return { done: true, value: undefined }; i++; return { done: false, value: r }; },
              [Symbol.iterator]() { return c; }, toArray() { const o = rows.slice(i); i = rows.length; return o; } };
  return c;
}
/** @returns {FixtureStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) db.exec(t);
  let n = 0;
  return {
    db,
    sql: { exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map(rowOf) : (st.run(...args.map(bind)), []));
    } },
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

export const MACHINE = "class:daemon";
export const MEMBER = "member:alice";
export const OUTSIDER = "member:outsider";
export const ZONE = "America/Halifax";

/* The test profile's view, to which a test may add Legistar's person and body schemes over numeric forms in the `person`
   and `body` spaces (R22, `jurisdictions` R3), as test data, never in product code. Its vote values are the profile's own
   (`vocabulary.vote_values`, `jurisdictions` R58, R62); `votes` replaces them as test data, `votes: "none"` removes them
   (a profile that holds none, as the first profile today, R11). */
/**
 * @param {{legistar?: boolean, votes?: VocabularyEntry[] | "none" | null}} [options]
 * @returns {View}
 * @throws {Error} when the test profile gives no view, or, as asked, no person or body space or no vocabulary
 */
export function testView({ legistar = false, votes = null } = {}) {
  const c = combine(["test-port-ellery"]);
  const view = structuredClone(c.view);
  if (!view) throw new Error("fixture: the test profile gives no view");
  if (legistar) {
    /** @param {string} form @returns {SpaceForm} */
    const numeric = (form) => ({ form, pattern: { re: "^(\\d+)$" }, normal: [{ group: 1 }], basis: "TEST" });
    const spaces = view.spaces, person = spaces && spaces.person, body = spaces && spaces.body;
    if (!person || !body) throw new Error("fixture: the test profile names no person or body space");
    /* the view is this call's own clone, so its spaces take the forms in place */
    person.forms = [...person.forms, numeric("legistar-person")];
    body.forms = [...body.forms, numeric("legistar-body")];
    view.identifier_schemes = [...(view.identifier_schemes || []),
      { scheme: "legistar_person", label: "Legistar PersonId", entity_kinds: ["person"], space: "person", form: "legistar-person", basis: "TEST" },
      { scheme: "legistar_body", label: "Legistar BodyId", entity_kinds: ["body"], space: "body", form: "legistar-body", basis: "TEST" }];
  }
  if (votes === "none") {
    if (!view.vocabulary) throw new Error("fixture: the test profile has no vocabulary");
    delete view.vocabulary.vote_values;
  } else if (votes) {
    if (view.vocabulary) view.vocabulary.vote_values = votes;
    else view.vocabulary = { vote_values: votes };
  }
  return view;
}

/** The work a call does in the store, as statements run and rows read (N1063): a measure of cost that, unlike a clock,
 *  does not change with the machine's load, so a bound on it proves the same at any load. */
/**
 * @template T
 * @param {{st: FixtureStorage}} w a world, whose store is measured
 * @param {() => T} fn
 * @returns {{value: T, statements: number, rows: number}}
 */
export function metered(w, fn) {
  const sql = w.st.sql, exec = sql.exec;
  let statements = 0, rows = 0;
  sql.exec = (...a) => { statements++; const c = exec.apply(sql, a); const all = c.toArray(); rows += all.length; return cursorOf(all); };
  try { const value = fn(); return { value, statements, rows }; } finally { sql.exec = exec; }
}
/** @param {SqlRow[]} rows @returns {Cursor} */
const cursorOf = (rows) => cursor(rows);

let clock = 0;
/** A fresh record with the modules above and events over it.
 *  @param {WorldOptions} [options] */
export function world({ view = testView(), now = null, profiles = true } = {}) {
  const st = storage();
  const host = { storage: st };
  const record = recordOf(host);
  record.migrate();
  if (profiles) record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "test");
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOver({ record, membership, host });
  const x = new Extraction(st, { record, membership, promotion });
  x.migrate();
  const prov = provenanceOf(host, { record, membership, promotion, now: () => "2026-09-27T00:00:00Z" });
  prov.migrate();
  const content = contentOf(host, { record, membership, provenance: prov, extraction: x });
  if (typeof content.migrate === "function") content.migrate();
  const ents = new Entities(st, { record, membership, provenance: prov });
  ents.migrate();
  /* entities reads the same view as events (the instance's one view; a test's added schemes are test data) */
  ents.view = () => ({ ...(typeof view === "function" ? view() : view), conflicts: [] });
  const hooks = readHooksOf(host);
  const ev = eventsOf(host, { record, membership, provenance: prov, extraction: x, content, entities: ents, readHooks: hooks,
                              now: now || (() => new Date(Date.UTC(2026, 9, 1, 0, 0, clock++)).toISOString()),
                              view: typeof view === "function" ? view : () => view });
  ev.migrate();
  for (const [m, role] of [["alice", "member"], ["bob", "member"], ["outsider", "member"], ["root", "admin"]])
    st.sql.exec(`INSERT OR IGNORE INTO members (member_id, cover, role, status, created, updated) VALUES (?, 'c', ?, 'active', '2026-01-01', '2026-01-01')`, m, role);
  const w = {
    st, host, record, membership, x, prov, content, ents, ev, hooks,
    /** @param {string} q @param {...(SqlBinding | boolean)} a @returns {SqlRow[]} */
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    /** @param {string} q @param {...(SqlBinding | boolean)} a @returns {SqlRow | null} */
    one: (q, ...a) => [...st.sql.exec(q, ...a)][0] || null,
    /** @param {string} id @param {{type?: string, project?: string}} [options] @returns {string} */
    bundle(id, { type = "information", project = "" } = {}) {
      st.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version, project)
                   VALUES (?, ?, 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1, ?)`, id, type, project);
      return id;
    },
    /* A project with one participant (membership R43 fences what belongs to it). */
    /** @param {string} id @param {string} [participant] @returns {string} */
    project(id, participant = "alice") {
      w.bundle(id, { type: "project" });
      st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, 'joined', 1, '2026-01-01', '2026-01-01')`, id, participant);
      return id;
    },
    /* A capture held in the register of `bundleId`, fetched direct (capture grade B), with a reading of `contentType`
       whose facts are `facts`, through extraction's writer; `units`, its text units, indexed by that writer. */
    /** @param {string} name @param {CaptureOptions} [options] @returns {string} the capture's sha */
    capture(name, { bundleId = "INFO-2026-0001-a", project = "", contentType = "text/html", facts = {}, fetched = true, pages = null, extra = {}, units = null } = {}) {
      const s = sha(name);
      w.bundle(bundleId, { project });
      st.sql.exec(`INSERT OR REPLACE INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, ?, 'snapshots/x', 'utf8', 1, '2026-09-27T00:00:00Z')`, s, bundleId);
      if (fetched) prov.recordReceipt({ address: `https://example.test/${name}`, addressNorm: `https://example.test/${name}`, captureSha: s,
                                        retrieved: "2026-09-27T00:00:00Z", via: "direct" });
      x.writeReading({ bundleId, captureSha: s, composed: true, textUnits: units,
        reading: { content_type: contentType, reader_version: 1, found: true, at: "2026-09-27T00:00:00Z", entities: [],
                   facts, ...extra, ...(pages ? { page_count: pages, text_source: layerChainFor(null, { tier: 1, container: "pdf" }) } : {}) } });
      return s;
    },
    /** @param {string} label @param {string} [kind] @returns {string} the entity's id */
    entity(label, kind = "person") {
      return ents.createEntity({ kind, label, note: "a subject the test registers", declaredBy: MEMBER }).entity_id;
    },
    /* A scheme identifier held on an entity by entities' own act (its R43), on a member's cited source. */
    /** @param {string} entityId @param {string} scheme @param {string | number} id */
    identify(entityId, scheme, id) {
      const r = ents.addIdentifier({ entityId, scheme, id: String(id), basis: "the test's cited source", by: MEMBER });
      if (!r.ok) throw new Error(`fixture: addIdentifier refused ${r.reason}: ${r.detail}`);
      return r;
    },
    /* A proceeding registered with its facet {forum, kind, number} by entities (its R45). */
    /** @param {string} label @param {string} [kind] @returns {string} the proceeding's entity id */
    proceeding(label, kind = "commitment_suit") {
      const forum = w.entity(`${label}, its forum`, "institution");
      const r = ents.createEntity({ kind: "proceeding", label, note: "a proceeding the test registers", declaredBy: MEMBER,
                                    proceeding: { forum, kind, number: `MC-26-${String(1000 + clock++).slice(-4)}` } });
      if (!r.ok) throw new Error(`fixture: createEntity refused ${r.reason}: ${r.detail}`);
      return r.entity_id;
    },
    /* An event attested by one dated fact of a fresh capture (`value` its date) or, with no value, by its extent. */
    /** @param {EventOptions} [options] */
    event({ kind = "meeting", value = null, by = MEMBER, capture = null, dkind = "meeting", status, where, concerns, participants } = {}) {
      const s = capture || w.capture(`c-${Math.random()}`);
      /** @param {string} v @returns {string} the dated fact's id */
      const fact = (v) => {
        const r = ev.recordDatedFact({ captureSha: s, extent: { kind: "document" }, kind: dkind, value: v, method: "read by a member", by });
        if (!r.ok) throw new Error(`fixture: recordDatedFact refused ${r.reason}: ${r.detail}`);
        return r.dated_fact.dated_fact_id;
      };
      const att = value === null ? { captureSha: s, extent: { kind: "document" } } : { datedFactId: fact(value) };
      return ev.createEvent({ kind, attestations: [att], by, status, where, concerns, participants });
    },
  };
  return w;
}
