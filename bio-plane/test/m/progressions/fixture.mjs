/* progressions over record-core, membership and connections' `weakerGrade` (the real ones) on a real SQLite database
   (node:sqlite) standing in for a Durable Object's storage at its shape (a cursor, workerd's pattern cap; below, K316).
   What it reads from `entities`, `extraction`, `provenance`, `events`, `standards` and `local-facts` are providers the
   test controls, in the shapes of those modules' Provides (entities R5, R7, R16; extraction R30; provenance `homeOf`;
   events R9, R26, R27; standards R5, R17, R20; local-facts R2's governing time zone), as `progressionsOf`'s `deps`
   take them. Every test drives the module at its interface. The zone is a test profile's, not a place the product
   names (layers.md rule 3). */
import { DatabaseSync } from "node:sqlite";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { progressionsOf } from "../../../src/progressions/index.mjs";
import { promotionOver } from "../promotion/fixtures.mjs";
import { registeredHomes, sha as digest } from "../provenance/fixtures.mjs";
/* the one answers progressions gives through its upstreams (K1563 (10), K1568 (3)), re-exported for the tests */
export { noSuchDatedFact } from "../../../src/events/index.mjs";
export { portionUnknown } from "../../../src/standards/index.mjs";
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Home } from "../../../src/provenance/index.mjs" */
/** @import { Progressions, EntityFacts, Resolution, StageArgs, DefineArgs, Declared, ProviderRefusal, ExtractionDep } from "../../../src/progressions/index.mjs" */
/** @import { ProgressionRefusal, GenericRefusal } from "../../../src/progressions/checks.mjs" */

/** A value node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/** A value a column holds; none of the tables these tests build holds a blob. @typedef {string | number | bigint | null} FixtureValue */
/** A row as node:sqlite hands it, column by column. @typedef {{readonly [column: string]: FixtureValue}} FixtureRow */
/**
 * A statement's rows, as workerd's `sql.exec` answers them (K316): read by iterating it, by `toArray()` (the rows not
 * yet read) or by `one()` (the one row left, else it throws).
 * @typedef {{next: () => IteratorResult<FixtureRow, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => FixtureRow[], one: () => FixtureRow}} Cursor
 */
/** The stand-in's SQL: `exec(q, ...args)` runs one statement and answers its rows. @typedef {{exec: (q: string, ...args: unknown[]) => Cursor}} FixtureSql */
/**
 * The storage stand-in: a Durable Object storage's `sql` and `transactionSync`, over the node:sqlite database `db`.
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db
 * @property {FixtureSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` as one savepoint, rolled back when it throws
 */

/** @param {unknown} v @returns {Bindable} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Bindable} node:sqlite judges it */ (v));

/* workerd's `sql.exec` answers a cursor, never an array: rows are read by iterating it (or its `toArray()`/`one()`),
   and `[0]` or `.length` of it is undefined. It also refuses a LIKE or GLOB pattern over 50 bytes ("LIKE or GLOB
   pattern too complex"), which node:sqlite does not (K313). This storage answers as workerd does, so code that indexes
   a cursor or writes a long pattern fails here as it would in the Durable Object (K316). */
/** @type {number} */
export const WORKERD_PATTERN_CAP = 50;
/** @param {FixtureRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() { return i < rows.length ? { done: false, value: /** @type {FixtureRow} below the length */ (rows[i++]) } : { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      if (rest.length !== 1) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return /** @type {FixtureRow} the one row */ (rest[0]);
    },
  };
  return c;
}

/** The storage stand-in, over a fresh in-memory node:sqlite database. @returns {FixtureStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {FixtureSql} */
  const sql = {
    exec(q, ...args) {
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => /** @type {string} the group always takes part */ (m[1]).replace(/''/g, "'"));
      const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
      if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      return cursor(st.columns().length ? /** @type {FixtureRow[]} the tables these tests build hold no blob */ (st.all(...args.map(bind)).map((r) => ({ ...r }))) : (st.run(...args.map(bind)), []));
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


/** A capture's resolution to an entity, as a test holds it (entities R16). @typedef {{ capture_sha: string, bundle_id: string, grade: string }} HeldResolution */
/**
 * `entities`' entity read (its R5), as the stand-in answers it: the entity held, or `found: false`.
 * @typedef {{ ok: true, found: true, entity: EntityFacts & { aliases: never[], relations: never[] } }
 *   | { ok: true, found: false, entity_id: string, entity: null }} EntityAnswer
 */
/**
 * The `entities` stand-in progressions is handed (entities R5, R7, R16), over a `Meaning`'s maps.
 * @typedef {Object} EntitiesStandIn
 * @property {(entityId: string) => boolean} has
 * @property {(args: { entityId: string }) => EntityAnswer} readEntity
 * @property {(entityId: string) => Map<string, Resolution>} strongestByCapture
 */
/**
 * The entity registry and resolutions a test holds, and `entities_`, the `entities` stand-in answering from them.
 * @typedef {Object} Meaning
 * @property {Map<string, EntityFacts>} entities each registered entity, by its id
 * @property {Map<string, Map<string, HeldResolution>>} resolutions per entity id, each capture's resolution, by its digest
 * @property {EntitiesStandIn} entities_
 */

/** The entity registry and resolutions `entities` answers (its R5, R7, R16). @returns {Meaning} */
export function meaning() {
  /** @type {Meaning} */
  const m = { entities: new Map(), resolutions: new Map(), entities_: {
    has: (id) => m.entities.has(id),
    readEntity: ({ entityId }) => (m.entities.has(entityId) ? { ok: true, found: true, entity: { .../** @type {EntityFacts} held, as `has` says */ (m.entities.get(entityId)), aliases: [], relations: [] } }
                                                         : { ok: true, found: false, entity_id: entityId, entity: null }),
    strongestByCapture: (id) => new Map(m.resolutions.get(id) || []),
  } };
  return m;
}

/** A member class and a member the tests name. @type {string} */
export const MEMBER = "class:member", BOB = "member:bob";
/** A day, in milliseconds. @type {number} */
export const DAY = 86400000;
/** The basis statement a test's first declaration states (R2). @type {string} */
export const FIRST_BASIS = "the team's reading of how this body works";

/** The governing zone the tests' profile gives (local-facts R2). @type {string} */
export const ZONE = "America/New_York";

/**
 * An event's `when` as a test holds it (events R9): its start (the read answers it as `value` too when none is given),
 * end, precision and zone, or an undetermined one's words.
 * @typedef {{ start: string, end?: string | null, precision?: string, zone?: string | null, value?: string, undetermined?: boolean, why?: string }} HeldWhen
 */
/** An event a test holds: its `when`, the captures that attest it, and its kind (absent is "award"). @typedef {{ when: HeldWhen | string | null, captures: string[], kind?: string }} EventHeld */
/**
 * A dated fact a test holds for a capture (events R1, R27), with the extra fields a test gave it.
 * @typedef {{ dated_fact_id: string, capture_sha: string, kind: string, value: string, upper_bound?: boolean, zone?: string | null, precision?: string }} FactHeld
 */
/** The fields `fact` sets beside (or over) a dated fact's own. @typedef {{ kind?: string, value?: string, upper_bound?: boolean, zone?: string | null, precision?: string }} FactExtra */
/** `datedFactsFor`'s answer, as the stand-in gives it (events R27). @typedef {{ ok: true, capture_sha: string, count: number, dated_facts: FactHeld[] }} DatedFactsAnswer */
/** One capture attesting an event, as the stand-in's event read lists it. @typedef {{ attestation_id: number, form: string, dated_fact_id: null, capture_sha: string }} AttestationAnswer */
/**
 * `readEvent`'s answer, as the stand-in gives it (events R9, R26): the event held, or `found: false`.
 * @typedef {{ ok: true, found: true, event: { event_id: string, kind: string, when: HeldWhen | string | null, attestations: AttestationAnswer[] } }
 *   | { ok: true, found: false, event_id: string }} EventAnswer
 */
/**
 * The `events` stand-in progressions is handed; each read counts in `EventsWorld.reads`.
 * @typedef {Object} EventsStandIn
 * @property {(args: { captureSha: string }) => DatedFactsAnswer} datedFactsFor
 * @property {(args: { eventId: string }) => EventAnswer} readEvent
 */
/**
 * What `events` holds for a test, and its stand-in over it.
 * @typedef {Object} EventsWorld
 * @property {Map<string, FactHeld[]>} facts per capture digest, its dated facts
 * @property {Map<string, EventHeld>} events per event id, the event
 * @property {number} reads how many reads the stand-in has answered
 * @property {EventsStandIn} provider
 */
/** A standard's in-force answer a test gives (standards R20). @typedef {{ state: string, why: string }} InForceHeld */
/** A standard a test holds: its portion's path (or none) and the in-force answer it gives. @typedef {{ portion: string | null, inForce: InForceHeld }} StandardHeld */
/** What progressions asks `inForceAt` (standards R20). @typedef {{ standard: string, portion: string | null, date: string, viewer: unknown }} InForceAsk */
/**
 * `standardRead`'s answer, as the stand-in gives it (standards R5, R17): the standard held, its portion's path, or a
 * refusal.
 * @typedef {{ ok: true, standard_id: string, portion: { path: string | null, content_id: string } | null, inForce: InForceHeld }
 *   | { ok: false, reason: string }} StandardAnswer
 */
/** `inForceAt`'s answer, as the stand-in (or a test's own) gives it (standards R20). @typedef {{ ok: true, state: string, why: string, date?: string, standard?: string }} InForceAnswer */
/**
 * The `standards` stand-in progressions is handed.
 * @typedef {Object} StandardsStandIn
 * @property {(args: { id: string }) => StandardAnswer} standardRead
 * @property {(a: InForceAsk) => InForceAnswer} inForceAt
 */
/**
 * What `standards` holds for a test, what it was asked, and its stand-in over it.
 * @typedef {Object} StandardsWorld
 * @property {Map<string, StandardHeld>} held per standard id, the standard
 * @property {InForceAsk[]} asked each `inForceAt` question, in order
 * @property {StandardsStandIn} provider
 */

/** What `events` holds, in the shapes its reads answer (R9, R26, R27; checked against the real module in
 *  integration.test.mjs): dated facts per capture, events with their `when` and the captures that attest them.
 *  @returns {EventsWorld} */
export function eventsWorld() {
  /** @type {EventsWorld} */
  const e = { facts: new Map(), events: new Map(), reads: 0, provider: {
    datedFactsFor: ({ captureSha }) => { e.reads++; const f = [...(e.facts.get(captureSha) || [])];
                                         return { ok: true, capture_sha: captureSha, count: f.length, dated_facts: f }; },
    readEvent: ({ eventId }) => {
      e.reads++;
      const ev = e.events.get(eventId);
      return ev ? { ok: true, found: true, event: { event_id: eventId, kind: ev.kind || "award",
                                                     when: ev.when && typeof ev.when === "object" && ev.when.value === undefined ? { ...ev.when, value: ev.when.start } : ev.when,
                                                     attestations: ev.captures.map((c, i) => ({ attestation_id: i + 1, form: "extent", dated_fact_id: null, capture_sha: c })) } }
                : { ok: true, found: false, event_id: eventId };
    },
  } };
  return e;
}

/** What `standards` holds (R5, R20): each standard with its portion and the in-force answer it gives.
 *  @returns {StandardsWorld} */
export function standardsWorld() {
  /** @type {StandardsWorld} */
  const s = { held: new Map(), asked: [], provider: {
    standardRead: ({ id }) => (s.held.has(id) ? { ok: true, standard_id: id, .../** @type {StandardHeld} held, as `has` says */ (s.held.get(id)),
                                                portion: /** @type {StandardHeld} */ (s.held.get(id)).portion ? { path: /** @type {StandardHeld} */ (s.held.get(id)).portion, content_id: "CNT-x" } : null }
                                              : { ok: false, reason: "NO_SUCH_STANDARD" }),
    inForceAt: (a) => { s.asked.push(a); const h = s.held.get(a.standard);
                        return h ? { ok: true, date: a.date, ...h.inForce, standard: a.standard } : { ok: true, state: "undetermined", why: "none" }; },
  } };
  return s;
}

/**
 * `world`'s options: the clock's instant (and its milliseconds, when a test fixes them), the governing zone and the
 * environment progressions reads.
 * @typedef {Object} WorldOptions
 * @property {string} [now] the instant progressions' clock answers, ISO 8601
 * @property {number | null} [nowMs] the milliseconds progressions' clock answers, or none
 * @property {string | null} [zone] the governing zone (local-facts R2), or none
 * @property {{ readonly BIO_NOW_MS?: unknown } | null} [env]
 */
/** The clock progressions reads; a test moves it. @typedef {{ now: string, nowMs: number | null }} Clock */
/** The governing zone `zoneOf` answers; a test changes it. @typedef {{ zone: string | null }} GoverningZone */
/** The reading dates the `extraction` stand-in answers, per capture digest (its R30). @typedef {{ reading: {[captureSha: string]: string} }} ReadingDates */
/** A `define` override of one stage's fields, by stage key. @typedef {{[stageKey: string]: StageArgs}} StageOverrides */
/**
 * A test's world: progressions (`p`) over the real record-core and membership on the storage stand-in, with the
 * providers' stand-ins a test controls and the helpers that fill them.
 * @typedef {Object} World
 * @property {FixtureStorage} st
 * @property {{ storage: FixtureStorage }} host
 * @property {RecordCore} record
 * @property {Progressions} p
 * @property {Clock} clock
 * @property {Meaning} mean
 * @property {ReadingDates} dates
 * @property {EventsWorld} ev
 * @property {StandardsWorld} std
 * @property {GoverningZone} tz
 * @property {(captureSha: string, at: string) => string} registerAt a capture registered in a bundle at `at`; answers its `registered` instant
 * @property {(captureSha: string, value: string, id?: string, extra?: FactExtra) => string} fact a dated fact held for a capture; answers its id
 * @property {(id: string, when: HeldWhen | string | null, captures: string[]) => string} event an event held; answers its id
 * @property {(q: string, ...a: unknown[]) => FixtureRow[]} rows a statement's rows
 * @property {(t: string) => FixtureValue | undefined} count a table's row count
 * @property {() => {[table: string]: string}} snapshot every table's rows, as JSON text, by table name
 * @property {(id: string, type?: string) => void} bundle a bundle row, of a type
 * @property {(id: string, label?: string) => void} entity a registered entity
 * @property {(entityId: string, captureSha: string, bundleId: string, grade: string) => void} resolve a capture resolving to an entity at a grade, in a bundle
 * @property {(key?: string, overrides?: StageOverrides, extra?: DefineArgs) => Declared | ProgressionRefusal | GenericRefusal | ProviderRefusal} define the three-stage flow most tests use
 */
/** @param {WorldOptions} [options] @returns {World} */
export function world({ now = "2026-09-01T00:00:00.000Z", nowMs = null, zone = ZONE, env = null } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  /** @type {Clock} */
  const clock = { now, nowMs };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const mean = meaning();
  /** @type {ReadingDates} */
  const dates = { reading: {} };
  const extraction = { readingOf: (/** @type {string} */ s) => (s in dates.reading ? { reading: { at: dates.reading[s] }, chain: null } : null) };
  /* provenance's published fixture (K4990): the real `homeOf`, a capture registered by really promoting a bundle at the
     instant `registerAt` names (provenance's clock) */
  let registeredAt = now;
  const promotion = promotionOver({ record, membership, host, now: () => registeredAt });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  promotion.registerFact("citedBy", "connections", () => []);
  promotion.registerFact("caseMember", "publication", () => false);
  const homes = registeredHomes({ host, record, membership, promotion, now: () => registeredAt });
  const provenance = homes.provenance;
  const ev = eventsWorld(), std = standardsWorld();
  /** @type {GoverningZone} */
  const tz = { zone };
  const p = progressionsOf(host, { record, extraction: /** @type {ExtractionDep} */ (/** @type {unknown} a stand-in answering only a reading's date */ (extraction)), provenance, entities: mean.entities_,
                                   events: ev.provider, standards: std.provider, zoneOf: () => tz.zone,
                                   now: () => clock.now, nowMs: clock.nowMs == null ? null : () => clock.nowMs, env });
  p.migrate();
  /** @type {World} */
  const w = {
    st, host, record, p, clock, mean, dates, ev, std, tz,
    /** A capture registered in a bundle (provenance R1) at `at`, by the real register act; answers the `registered`
     *  instant provenance holds for it. */
    registerAt(captureSha, at) {
      registeredAt = at;
      const r = homes.register(captureSha);
      if (r.ok !== true) throw new Error(`registerAt: ${JSON.stringify(r)}`);
      return /** @type {Home} registered just above */ (provenance.homeOf(captureSha)).registered;
    },
    /** A dated fact `events` holds for a capture (its R1): a day, in the governing zone. */
    fact(captureSha, value, id = `DF-${captureSha}-${value}`, extra = {}) {
      if (!ev.facts.has(captureSha)) ev.facts.set(captureSha, []);
      /** @type {FactHeld[]} set just above */ (ev.facts.get(captureSha)).push({ dated_fact_id: id, capture_sha: captureSha, kind: "signed", value, ...extra });
      return id;
    },
    /** An event `events` holds, with its `when` (R9) and the captures that attest it. */
    event(id, when, captures) { ev.events.set(id, { when, captures }); return id; },
    rows: (q, ...a) => st.sql.exec(q, ...a).toArray(),
    count: (t) => st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n,
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out[/** @type {string} a table's name */ (name)] = JSON.stringify(st.sql.exec(`SELECT * FROM ${name}`).toArray());
      return out;
    },
    /** A bundle row (record-core's `bundles`, its R37 read contract), of a type. */
    bundle(id, type = "information") {
      st.sql.exec(`INSERT INTO bundles (bundle_id,object_type,group_id,title,current_state,created,last_updated,bundle_sha)
                   VALUES (?,?,?,?,?,?,?,?)`, id, type, "g", id, "collected", now, now, "x");
    },
    /** A registered entity. */
    entity(id, label = `Entity ${id}`) { mean.entities.set(id, { entity_id: id, kind: "contract", label }); },
    /** A capture resolving to an entity at a grade, in a bundle. */
    resolve(entityId, captureSha, bundleId, grade) {
      if (!mean.resolutions.has(entityId)) mean.resolutions.set(entityId, new Map());
      /** @type {Map<string, HeldResolution>} set just above */ (mean.resolutions.get(entityId)).set(captureSha, { capture_sha: captureSha, bundle_id: bundleId, grade });
    },
    /** The three-stage flow most tests use. A first declaration states its basis (R2, DEC-88); a revision sends its
     *  own through `extra`, so one sent without is refused as R4 says. */
    define(key = "proc", overrides = {}, extra = {}) {
      const stages = [
        { key: "need", cardinality: "1", required: "always" },
        { key: "award", after: "need", cardinality: "1", required: "always", within: "30 days" },
        { key: "contract", after: "award", cardinality: "0..n", required: "usually", within: "2 weeks" },
      ].map((s) => ({ ...s, ...(overrides[s.key] || {}) }));
      const first = /** @type {{ found?: boolean }} a refusal has none */ (p.readProgression({ progressionKey: key })).found ? {} : { basis: FIRST_BASIS };
      return p.defineProgression({ progressionKey: key, label: "Procurement", stages, declaredBy: "member:alice", ...first, ...extra });
    },
  };
  return w;
}

/** Three captures resolving to ENT-1 in bundles INFO-A..C (A, B, C grades), the entity registered.
 *  @param {WorldOptions} [opts] @returns {World} */
export function seeded(opts) {
  const w = world(opts);
  for (const b of ["INFO-A", "INFO-B", "INFO-C", "INFO-D"]) w.bundle(b);
  w.entity("ENT-1", "Contract one");
  w.resolve("ENT-1", "sa", "INFO-A", "A");
  w.resolve("ENT-1", digest("sa"), "INFO-A", "A");   // the same capture by the digest provenance registers it under
  w.resolve("ENT-1", "sb", "INFO-B", "B");
  w.resolve("ENT-1", digest("sb"), "INFO-B", "B");   // the same capture by the digest provenance registers it under
  w.resolve("ENT-1", "sc", "INFO-C", "C");
  w.resolve("ENT-1", digest("sc"), "INFO-C", "C");   // the same capture by the digest provenance registers it under
  w.resolve("ENT-1", "sd", "INFO-D", "A");
  w.resolve("ENT-1", digest("sd"), "INFO-D", "A");   // the same capture by the digest provenance registers it under
  return w;
}
