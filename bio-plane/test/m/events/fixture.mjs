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

export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/** A cursor over the rows a statement read, as the plane's `sql.exec` answers one. @typedef {{ next(): IteratorResult<SqlRow, undefined>, [Symbol.iterator](): TestCursor, toArray(): SqlRow[] }} TestCursor */
/** The storage stand-in: node:sqlite at the plane's shape. @typedef {{ db: DatabaseSync, sql: { exec: (q: string, ...args: unknown[]) => TestCursor }, transactionSync: <T>(fn: () => T) => T }} TestStorage */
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
/** @param {SqlRow[]} rows @returns {TestCursor} */
function cursor(rows) {
  let i = 0;
  /** @type {TestCursor} */
  const c = {
    next() { const value = rows[i]; if (i < rows.length && value !== undefined) { i++; return { done: false, value }; } return { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; }, toArray() { const o = rows.slice(i); i = rows.length; return o; } };
  return c;
}
/** @returns {TestStorage} */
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
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** @import { Refusal, NoSuchEventRefusal, NoSuchDatedFactRefusal, Events, ReadEventAnswer, EventView, When } from "../../../src/events/index.mjs" */
/** @import { NoEntityRefusal, NoSuchEntityRefusal, SqlRow } from "../../../src/entities/index.mjs" */
/** @import { NoShaRefusal } from "../../../src/extraction/checks.mjs" */
/** @import { TextUnit, ReadingFields } from "../../../src/extraction/index.mjs" */
/** @import { RecordCore, Row } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Provenance } from "../../../src/provenance/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { ReadHooks } from "../../../src/reading-pipeline/hooks.mjs" */
/** Every refusal an answer of events may carry: its own and those its providers' checks give. @typedef {Refusal | NoSuchEventRefusal | NoSuchDatedFactRefusal | NoEntityRefusal | NoSuchEntityRefusal | NoShaRefusal} AnyRefusal */

/** The answer of an act or read the test arranged to succeed, its refusals taken off; a refusal fails the test here,
 *  naming its reason.
 * @template {{ ok: boolean }} T @param {T | AnyRefusal} r @returns {T} */
export function answered(r) {
  if (!r.ok) throw new Error(`events refused: ${"reason" in r ? String(r.reason) : "no reason"}`);
  return r;
}
/** The refusal of an act or read the test arranged to be refused; an answer that is no refusal fails the test here.
 * @param {{ ok: boolean } | AnyRefusal} r @returns {AnyRefusal} */
export function refusalOf(r) {
  if (r.ok || !("reason" in r)) throw new Error("events answered where the test expected a refusal");
  return r;
}

/** The event a `readEvent` answer shows, for an event the test arranged to be held and in the viewer's sight; a refusal
 *  or an event not found fails the test here.
 * @param {ReadEventAnswer} r @returns {EventView} */
export function heldEvent(r) {
  const a = answered(r);
  if (!a.found) throw new Error(`events found no event ${a.event_id}`);
  return a.event;
}

/** The when an event view holds, for an event the test arranged to be placed; "undetermined" or none fails the test here.
 * @param {EventView} v @returns {When} */
export function whenOf(v) {
  if (v.when === null || v.when === "undetermined") throw new Error(`event ${v.event_id} has no placed when: ${String(v.when)}`);
  return v.when;
}

export const MACHINE = "class:daemon";
export const MEMBER = "member:alice";
export const OUTSIDER = "member:outsider";
export const ZONE = "America/Halifax";

/** A neighbours answer the test arranged to succeed (R35), narrowed from its refusal branch.
 * @param {import("../../../src/events/owner.mjs").OwnerAnswer | { refused: string, why: string } | undefined} r
 * @returns {import("../../../src/events/owner.mjs").OwnerAnswer} */
export const got = (r) => { if (!r || "refused" in r) { throw new Error(`neighbours gave no answer${r && "refused" in r ? `: ${r.refused}` : ""}`); } return r; };
/** The hub a neighbours answer names (the test arranged a hub).
 * @param {import("../../../src/events/owner.mjs").OwnerAnswer | { refused: string, why: string } | undefined} r
 * @returns {{ set_size: number, why: string }} */
export const hub = (r) => { const h = got(r).hub; if (!h) { throw new Error("neighbours did not answer as a hub"); } return h; };
/** The dated facts a `datedFactsFor` answer carries (R27), narrowed from its no-sha refusal; the test gave a sha.
 * @template T @param {{ dated_facts: T[] } | { reason: string }} r @returns {T[]} */
export const datedFacts = (r) => { if (!("dated_facts" in r)) { throw new Error(`datedFactsFor refused: ${r.reason}`); } return r.dated_facts; };
/** The reason a listener-registration refusal carries; the test arranged a refusal.
 * @param {{ reason: string } | { ok: boolean }} r @returns {string} */
export const refusalReason = (r) => { if (!("reason" in r)) { throw new Error("expected a refusal with a reason"); } return r.reason; };
/** A value that is not a function, for the malformed-listener refusals, typed as a listener so the call type-checks. */
export const notAFunction = /** @type {(...args: unknown[]) => unknown} */ (/** @type {unknown} */ ("not a function"));

/* The test profile's view, to which a test may add Legistar's person and body schemes over numeric forms in the `person`
   and `body` spaces (R22, `jurisdictions` R3), as test data, never in product code. Its vote values are the profile's own
   (`vocabulary.vote_values`, `jurisdictions` R58, R62); `votes` replaces them as test data, `votes: "none"` removes them
   (a profile that holds none, as the first profile today, R11). */
/** @param {{ legistar?: boolean, votes?: unknown }} [opts] @returns {any} the test profile's view, test data a test extends (R42) */
export function testView({ legistar = false, votes = null } = {}) {
  const c = combine(["test-port-ellery"]);
  /** @type {any} the view as mutable test data (a test adds Legistar schemes and vote values that the profile names none of) */
  const view = structuredClone("view" in c ? c.view : {});
  if (legistar) {
    const numeric = (form) => ({ form, pattern: { re: "^(\\d+)$" }, normal: [{ group: 1 }], basis: "TEST" });
    view.spaces = { ...view.spaces,
      person: { ...view.spaces.person, forms: [...view.spaces.person.forms, numeric("legistar-person")] },
      body: { ...view.spaces.body, forms: [...view.spaces.body.forms, numeric("legistar-body")] } };
    view.identifier_schemes = [...(view.identifier_schemes || []),
      { scheme: "legistar_person", label: "Legistar PersonId", entity_kinds: ["person"], space: "person", form: "legistar-person", basis: "TEST" },
      { scheme: "legistar_body", label: "Legistar BodyId", entity_kinds: ["body"], space: "body", form: "legistar-body", basis: "TEST" }];
  }
  if (votes === "none") delete view.vocabulary.vote_values;
  else if (votes) view.vocabulary = { ...view.vocabulary, vote_values: votes };
  return view;
}

/** The work a call does in the store, as statements run and rows read (N1063): a measure of cost that, unlike a clock,
 *  does not change with the machine's load, so a bound on it proves the same at any load. */
export function metered(w, fn) {
  const sql = w.st.sql, exec = sql.exec;
  let statements = 0, rows = 0;
  sql.exec = (...a) => { statements++; const c = exec.apply(sql, a); const all = c.toArray(); rows += all.length; return cursorOf(all); };
  try { const value = fn(); return { value, statements, rows }; } finally { sql.exec = exec; }
}
const cursorOf = (rows) => cursor(rows);

/** What `capture` is told: the bundle whose register holds it (and the project that bundle belongs to), its reading's
 *  content type and facts, whether it was fetched direct (capture grade B), its page count, further reading fields,
 *  and its text units. @typedef {{ bundleId?: string, project?: string, contentType?: string, facts?: unknown, fetched?: boolean, pages?: number | null, extra?: ReadingFields, units?: TextUnit[] | null }} CaptureOptions */
/** What `event` is told: the event's kind, its date (none: attested by a capture's extent alone), who acts, the capture
 *  that attests it, the dated fact's kind, and the rest `createEvent` takes.
 *  @typedef {{ kind?: string, value?: string | null, by?: string, capture?: string | null, dkind?: string, status?: unknown, where?: unknown, concerns?: unknown, participants?: unknown }} EventOptions */
/** A fresh record with the modules events uses and events over it, with the helpers a test arranges its world by.
 *  @typedef {{ st: TestStorage, host: { storage: TestStorage }, record: RecordCore, membership: Membership, x: Extraction, prov: Provenance, content: Content, ents: Entities, ev: Events, hooks: ReadHooks,
 *    rows: (q: string, ...a: unknown[]) => Row[], one: (q: string, ...a: unknown[]) => Row | null,
 *    bundle: (id: string, opts?: { type?: string, project?: string }) => string,
 *    project: (id: string, participant?: string) => string,
 *    capture: (name: string, opts?: CaptureOptions) => string,
 *    entity: (label: string, kind?: string) => string,
 *    identify: (entityId: string, scheme: string, id: string | number) => unknown,
 *    proceeding: (label: string, kind?: string) => string,
 *    event: (opts?: EventOptions) => import("../../../src/events/index.mjs").CreateEventAnswer }} World */

let clock = 0;
/** A fresh record with the modules above and events over it.
 *  @param {{ view?: unknown, now?: (() => string) | null, profiles?: boolean }} [opts] @returns {World} */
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
  /** @type {World} */
  const w = {
    st, host, record, membership, x, prov, content, ents, ev, hooks,
    rows: (q, ...a) => [...st.sql.exec(q, ...a)], one: (q, ...a) => [...st.sql.exec(q, ...a)][0] || null,
    bundle(id, { type = "information", project = "" } = {}) {
      st.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version, project)
                   VALUES (?, ?, 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1, ?)`, id, type, project);
      return id;
    },
    /* A project with one participant (membership R43 fences what belongs to it). */
    project(id, participant = "alice") {
      w.bundle(id, { type: "project" });
      st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, 'joined', 1, '2026-01-01', '2026-01-01')`, id, participant);
      return id;
    },
    /* A capture held in the register of `bundleId`, fetched direct (capture grade B), with a reading of `contentType`
       whose facts are `facts`, through extraction's writer; `units`, its text units, indexed by that writer. */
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
    entity(label, kind = "person") {
      const r = ents.createEntity({ kind, label, note: "a subject the test registers", declaredBy: MEMBER });
      if (!r.ok || !("entity_id" in r) || typeof r.entity_id !== "string") throw new Error(`fixture: createEntity refused ${"reason" in r ? String(r.reason) : ""}`);
      return r.entity_id;
    },
    /* A scheme identifier held on an entity by entities' own act (its R43), on a member's cited source. */
    identify(entityId, scheme, id) {
      const r = ents.addIdentifier({ entityId, scheme, id: String(id), basis: "the test's cited source", by: MEMBER });
      if (!r.ok) throw new Error(`fixture: addIdentifier refused ${r.reason}: ${r.detail}`);
      return r;
    },
    /* A proceeding registered with its facet {forum, kind, number} by entities (its R45). */
    proceeding(label, kind = "commitment_suit") {
      const forum = w.entity(`${label}, its forum`, "institution");
      const r = ents.createEntity({ kind: "proceeding", label, note: "a proceeding the test registers", declaredBy: MEMBER,
                                    proceeding: { forum, kind, number: `MC-26-${String(1000 + clock++).slice(-4)}` } });
      if (!r.ok || !("entity_id" in r) || typeof r.entity_id !== "string") throw new Error(`fixture: createEntity refused ${"reason" in r ? String(r.reason) : ""}`);
      return r.entity_id;
    },
    /* An event attested by one dated fact of a fresh capture (`value` its date) or, with no value, by its extent. */
    event({ kind = "meeting", value = null, by = MEMBER, capture = null, dkind = "meeting", ...rest } = {}) {
      const s = capture || w.capture(`c-${Math.random()}`);
      const att = value === null ? { captureSha: s, extent: { kind: "document" } }
        : { datedFactId: answered(ev.recordDatedFact({ captureSha: s, extent: { kind: "document" }, kind: dkind, value, method: "read by a member", by })).dated_fact.dated_fact_id };
      return ev.createEvent({ kind, attestations: [att], by, ...rest });
    },
  };
  return w;
}
