/* money's test fixture: a Durable Object storage stand-in over node:sqlite (`sql.exec` answering a cursor,
   `transactionSync` nesting as savepoints) with the real modules money uses — record-core, membership, provenance,
   content, entities (the registry, its scheme identifiers and `resolutions`), events and lines — and the fictional test
   profile through jurisdictions. Only `calculations`' `bindingOf` is a stand-in, to its K1563 (6) shape, because
   calculations merges after money. Every test drives `money` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { Entities } from "../../../src/entities/index.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { Lines } from "../../../src/lines/index.mjs";
import { createRegistry } from "../../../src/connection-grammar/index.mjs";
import { Money } from "../../../src/money/index.mjs";
/** @import { Row } from "../../../src/record-core/index.mjs" */
/** @import { EntitiesServices as LinesEntities } from "../../../src/lines/index.mjs" */
/** @import { PromotionPort } from "../../../src/provenance/index.mjs" */

/** A value a test binds to a statement's `?`: a boolean is bound as 1 or 0, undefined as null.
 *  @typedef {string | number | bigint | null | boolean | undefined} Bound */
/** The stand-in's cursor over the rows a statement read, as workerd's `sql.exec` answers one.
 *  @typedef {{ next(): IteratorResult<Row, undefined>, [Symbol.iterator](): Cursor, toArray(): Row[] }} Cursor */

/* A value handed to a provider whose stated kind does not yet take it as its code does: left unstated. */
/** @param {any} v @returns {any} */
const unstated = (v) => v;
/** @param {unknown} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/** A value bound as `node:sqlite` takes it; any other value is refused, as the store refuses one it cannot bind.
 *  @param {unknown} v @returns {string | number | bigint | null} */
const bind = (v) => {
  if (v === undefined || v === null) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "string" || typeof v === "number" || typeof v === "bigint") return v;
  throw new TypeError("the stand-in binds text, a number, a boolean or null");
};
export const MACHINE = "class:daemon";
export const ANN = "member:ann";
export const BOB = "member:bob";
export const OUTSIDER = "member:outsider";
export const ZONE = "America/Halifax";

/** @param {Row[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const value = i < rows.length ? rows[i++] : undefined;
      return value !== undefined ? { done: false, value } : { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
  };
  return c;
}

/** A Durable Object storage stand-in over node:sqlite: its database, its SQL handle, and transactions nesting as
 *  savepoints. `storage` reads undefined on it, telling it from a state.
 *  @typedef {{ db: DatabaseSync, sql: { exec: (q: string, ...args: unknown[]) => Cursor },
 *    transactionSync<T>(fn: () => T): T, storage?: undefined }} StandIn */
/** @returns {StandIn} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) db.exec(t);
  let n = 0;
  return {
    db,
    sql: {
      /** @param {string} q @param {...unknown} args @returns {Cursor} */
      exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => ({ ...r })) : (st.run(...args.map(bind)), []));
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

/** What a test may leave out of a world: `events` or `lines` (money then has none), or `calculations`' port; `now` money's clock.
 *  @typedef {{ events?: boolean, lines?: boolean, calculations?: boolean, now?: (() => string) | null }} WorldOpts */
/** A binding `calculations` answers for a key (K1563 (6)), as a test writes one.
 *  @typedef {{ adopted?: unknown, table?: unknown, roles?: unknown, capture_sha?: unknown }} TestBinding */

/** A fresh record with money over it, and the real modules money uses. @param {WorldOpts} [opts] */
export function world({ events = true, lines = true, calculations = true, now = null } = {}) {
  const st = storage();
  const host = { storage: st };
  const record = recordOf(host);
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  /* A stand-in: provenance only registers its step on it here, and these tests promote nothing through it. */
  const promotion = /** @type {PromotionPort} a stand-in for promotion */ (/** @type {unknown} */ (
    { registerStep: () => ({ ok: true }), registerFact: () => ({ ok: true }), onCommitted: () => ({ ok: true }) }));
  const prov = provenanceOf(host, { record, membership, promotion, now: () => "2026-09-27T00:00:00Z" });
  prov.migrate();
  record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "test");
  const content = contentOf(host, { record, membership, provenance: prov });
  /* content states its extraction service without the `migrate` its code holds: read unstated until it states it. */
  unstated(content.extraction).migrate();
  content.migrate();
  /* entities and lines state a storage whose rows hold no bytes; the stand-in's rows may, as record-core states them,
     so it is handed to them unstated until they state it. */
  const e = new Entities(unstated(st), { record, membership, provenance: prov });
  e.migrate();
  /* entities is unconverted: its inferred kinds do not yet meet the services lines states for it. */
  const eForLines = /** @type {LinesEntities} entities, unconverted */ (/** @type {unknown} */ (e));
  let tick = 0;
  const evClock = () => new Date(Date.UTC(2026, 9, 1, 0, 0, tick++)).toISOString();
  const ev = eventsOf(host, { record, membership, provenance: prov, content, extraction: content.extraction, entities: e, now: evClock });
  ev.migrate();
  const ln = new Lines(unstated(st), { record, provenance: prov, content, entities: eForLines, events: ev, registry: createRegistry(), now: evClock });
  ln.migrate();
  /* calculations' bindings, K1563 (6): bindingOf(key) → {adopted, table, roles, capture_sha} | null. */
  /** @type {Map<string, TestBinding>} */
  const bindings = new Map(/** @type {[string, TestBinding][]} */ ([]));
  const calc = calculations ? { bindingOf: /** @param {string} key */ (key) => bindings.get(key) ?? null } : null;
  let clock = 0;
  const m = new Money(st, { record, membership, entities: e, provenance: prov, events: events ? ev : null, lines: lines ? ln : null, calculations: calc,
    now: now || (() => new Date(Date.UTC(2026, 9, 6, 0, 0, clock++)).toISOString().replace(/\.\d{3}Z$/, "Z")) });
  m.migrate();
  const w = {
    st, host, record, membership, prov, e, ev, ln, m, bindings,
    /** The seeded capture, once `seeded` has held it. @type {string | undefined} */
    cap: undefined,
    /* A real event, attested by a member's testimony, concerning `concerns`; a real cited relation between two. */
    /** @param {string} kind @param {string[]} [concerns] @returns {string} the event id */
    event(kind, concerns = []) {
      const r = ev.createEvent({ kind, concerns, attestations: [{ testimony: `I saw the ${kind}` }], by: ANN });
      if (!r.ok) throw new Error(`fixture event refused: ${r.reason}: ${r.detail}`);
      return r.event_id ?? r.event?.event_id;
    },
    /* A document's dated fact on the seeded capture (events R1), for an attestation that dates an event (R25). */
    /** @param {string} value @param {string} [kind] @returns {string} the dated fact id */
    datedFact(value, kind = "issued") {
      const r = ev.recordDatedFact({ captureSha: w.cap, extent: { kind: "document" }, kind, value,
                                     method: "read by a member", by: ANN });
      if (!("dated_fact" in r)) throw new Error(`fixture dated fact refused: ${"reason" in r ? r.reason : ""}: ${"detail" in r ? r.detail : ""}`);
      return r.dated_fact.dated_fact_id;
    },
    /* A real event dated by that fact's attestation. */
    /** @param {string} kind @param {string} value @param {string[]} [concerns] @returns {string} the event id */
    datedEvent(kind, value, concerns = []) {
      const r = ev.createEvent({ kind, concerns, attestations: [{ datedFactId: w.datedFact(value) }], by: ANN });
      if (!r.ok) throw new Error(`fixture dated event refused: ${r.reason}: ${r.detail}`);
      return r.event_id;
    },
    /** @param {string} from @param {string} to @param {string} kind @returns {number} the relation id */
    relate(from, to, kind) {
      const r = ev.relate({ from, to, kind, attestation: { testimony: `the minutes say the ${kind}` }, by: ANN });
      if (!r.ok) throw new Error(`fixture relation refused: ${r.reason}: ${r.detail}`);
      return r.relation.relation_id;
    },
    /* A real line: a person holding an office. */
    line() {
      const p = w.entity("person", `Holder ${tick}`), o = w.entity("office", `Office ${tick}`);
      const r = ln.recordLine({ kind: "holds", from: p, to: o, capacity: "appointed", valid: { from: "2019-01-01", to: "2020-12-31" },
                                basis: { statement: "I attended the swearing-in" }, by: ANN });
      if (!("ok" in r) || !r.ok) throw new Error(`fixture line refused: ${"reason" in r ? r.reason : undefined}: ${"detail" in r ? r.detail : undefined}`);
      return "line_id" in r ? r.line_id : undefined;
    },
    /** @param {string} q @param {...Bound} a @returns {Row[]} */
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    /** @param {string} q @param {...Bound} a @returns {Row | null} */
    one: (q, ...a) => [...st.sql.exec(q, ...a)][0] || null,
    /** @param {string} id @param {{ type?: string, project?: string | null }} [opts] */
    bundle(id, { type = "information", project = null } = {}) {
      st.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version, project)
                   VALUES (?, ?, 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1, ?)`, id, type, project);
      return id;
    },
    /* A capture held in a bundle (provenance's register, its R48); fetched directly when `direct` (grade B). */
    /** @param {string} bundleId @param {string} captureSha @param {{ direct?: boolean, project?: string | null }} [opts] */
    held(bundleId, captureSha, { direct = true, project = null } = {}) {
      w.bundle(bundleId, { project });
      st.sql.exec(`INSERT OR REPLACE INTO register (capture_sha, bundle_id, path, encoding, bytes, registered)
                   VALUES (?, ?, 'snapshots/x', 'utf8', 1, '2026-09-27T00:00:00Z')`, captureSha, bundleId);
      if (direct) prov.recordReceipt({ address: `https://ledger.port-ellery.example/${captureSha.slice(0, 8)}`,
        addressNorm: `https://ledger.port-ellery.example/${captureSha.slice(0, 8)}`, captureSha, retrieved: "2026-09-27T00:00:00Z" });
      return captureSha;
    },
    /* A project with one participant: a capture filed in it is hidden from everyone else. */
    /** @param {string} id @param {string} participant */
    project(id, participant) {
      w.bundle(id, { type: "project" });
      for (const mId of [participant, "outsider"])
        st.sql.exec(`INSERT OR IGNORE INTO members (member_id, cover, role, status) VALUES (?, 'c', 'member', 'active')`, mId);
      st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, 'joined', 1, '2026-01-01', '2026-01-01')`, id, participant);
      return id;
    },
    /** @param {string} kind @param {string} label @returns {string} the entity id */
    entity(kind, label) {
      const id = e.createEntity({ kind, label, note: "registered by the money tests", declaredBy: ANN }).entity_id;
      if (typeof id !== "string") throw new Error("fixture createEntity answered no id");
      return id;
    },
    /* A scheme identifier held by entities' own act (its R43). */
    /** @param {string} entityId @param {string} scheme @param {unknown} id */
    identify(entityId, scheme, id) {
      const r = e.addIdentifier({ entityId, scheme, id: String(id), basis: "the test's cited source", by: ANN });
      if (!r.ok) throw new Error(`fixture addIdentifier refused: ${r.reason}: ${r.detail}`);
      return { scheme, id: String(id) };
    },
    /** @param {string} captureSha @param {string} entityId @param {string} grade */
    resolution(captureSha, entityId, grade) {
      st.sql.exec(`INSERT INTO resolutions (capture_sha, bundle_id, ref, entity_id, grade, method, basis, established, resolved_by, at)
                   VALUES (?, 'INFO-1', ?, ?, ?, 'test', 'test', ?, 'test', '2026-09-27T00:00:00Z')`, captureSha, `r-${entityId}-${grade}`, entityId, grade,
                   grade === "A" || grade === "B" ? 1 : 0);
    },
  };
  return w;
}

/* A world with a city, a vendor, two funds, a contract and a held capture, and a fact builder over them. */
/** @param {WorldOpts} [opts] */
export function seeded(opts = {}) {
  const w = world(opts);
  const city = w.entity("institution", "City of Port Ellery");
  const vendor = w.entity("institution", "Harbour Dredging Co");
  const general = w.entity("fund", "General Fund");
  const harbour = w.entity("fund", "Harbour Fund");
  const contract = w.entity("contract", "Dredging contract");
  const cap = w.cap = w.held("INFO-1", sha("ledger"));
  /** A fact's fields, `over` written over the seeded ones. @param {object} [over] */
  const fact = (over = {}) => ({
    amount: "1250000.00", as_read: "$1,250,000.00", currency: "USD", sign: "+", precision: "exact", kind: "expenditure",
    phase: "actual", stage: "paid", basis: "modified accrual", period: { fiscal: "FY2013-14" },
    from: { entity: city, fund: general, as_written: "City of Port Ellery" }, to: { entity: vendor, as_written: "Harbour Dredging Co" },
    source: { capture_sha: cap, extent: { kind: "pdf-page", page: 3 } }, by: ANN, ...over });
  /** The id of a fact recorded with those fields. @param {object} [over] @returns {string} */
  const rec = (over = {}) => {
    const r = w.m.recordFact(fact(over));
    if (!r.ok) throw new Error(`fixture fact refused: ${r.reason}: ${"detail" in r ? r.detail : undefined}`);
    return r.fact_id;
  };
  return { ...w, city, vendor, general, harbour, contract, cap, fact, rec };
}
