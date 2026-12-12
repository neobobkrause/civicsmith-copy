/* standards over the modules it uses, each the real one (record-core, membership, promotion, content, and the
   provenance content builds on the same host), on a real SQLite database (node:sqlite) standing in for a Durable Object's storage. The readings
   content reads through extraction are a provider the test controls, as `contentOf`'s `deps.extraction` takes it.
   Jurisdiction profiles are the real ones: the test profile (`test-port-ellery`), and profile objects a test writes
   (never Oakland's, `layers.md` rule 3). Every test drives `standards` at its interface. Storage is at the plane's
   shape (K313, K316): `sql.exec` answers a cursor, as workerd's does, never an array, and refuses a LIKE or GLOB
   pattern over workerd's 50 bytes. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { standardsOf } from "../../../src/standards/index.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/frontmatter.mjs";
import { combine } from "../../../../jurisdictions/index.mjs";
import { EXTRACTION_SCHEMA } from "../../../src/extraction/schema.mjs";
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { Provenance } from "../../../src/provenance/index.mjs" */
/** @import { Standards, StandardDeclared, CombineProfiles, CitationLookup, ProvenanceRead } from '../../../src/standards/index.mjs' */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Promotion } from "../../../src/promotion/index.mjs" */
/** @import { Content, ExtractionService } from "../../../src/content/index.mjs" */
/** @import { Events } from "../../../src/events/index.mjs" */
/** @import { Entities } from "../../../src/entities/index.mjs" */
/* A value this world hands a provider that states less than the world's stand-in gives (ARCH #81). */
const unstated = (v) => v;

/** A value a column of the fixture's own tables holds as node:sqlite reads it back: none of them holds a blob. @typedef {null | number | bigint | string} Cell */
/** A value a test hands `sql.exec` to bind: `undefined` binds null, a boolean 1 or 0. @typedef {Cell | Uint8Array | boolean | undefined} Bound */
/** A row as node:sqlite hands it, column by column. @typedef {{readonly [column: string]: Cell}} FixtureRow */
/**
 * A statement's rows, as workerd's `sql.exec` answers them: an iterator over the rows, read once.
 * @typedef {{next: () => IteratorResult<FixtureRow, undefined>, [Symbol.iterator]: () => Cursor,
 *   toArray: () => FixtureRow[], one: () => FixtureRow}} Cursor
 */
/**
 * The storage stand-in: a Durable Object storage's `sql` and `transactionSync` over the node:sqlite database `db`, and
 * the fixture's own reads as arrays (`rows`).
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db
 * @property {{exec: (q: string, ...args: unknown[]) => Cursor}} sql
 * @property {(q: string, ...args: Bound[]) => FixtureRow[]} rows
 * @property {<T>(fn: () => T) => T} transactionSync
 */
/** One step of a reading's chain, as the stand-in reading carries it. @typedef {{step: string, tier: number, container: string, cap: null, measured_by: null, calibration: null}} LayerStep */
/** A reading the extraction stand-in answers for a capture. @typedef {{chain?: LayerStep[], pageCount?: number}} ReadingStandIn */
/** A page of a capture. @typedef {{kind: string, page: number}} PageExtent */
/** The units the extraction stand-in answers for a capture. @typedef {{units: {extent: PageExtent, text: string, seq: number}[], state: string | null}} UnitsStandIn */
/**
 * A standard source of a profile object the test writes.
 * @typedef {Object} SourceDef
 * @property {string} source
 * @property {string} kind
 * @property {string} issuer
 * @property {string} level
 * @property {{re: string}} cite
 * @property {string} basis
 * @property {string} [key]
 */
/** What a test sets over a source's defaults. @typedef {{level?: string, key?: string}} SourceExtra */
/** A profile object the test writes. @typedef {{id: string, name: string, covers: string[], test: boolean, standard_sources: SourceDef[]}} ProfileDef */
/**
 * The test world's settings.
 * @typedef {Object} WorldOptions
 * @property {string} [now]
 * @property {string[] | null} [profiles]
 * @property {ProfileDef[]} [written]
 * @property {boolean} [construct]
 * @property {CombineProfiles | null} [combine]  the provider of the combined view, as standards takes one
 * @property {Events | "none" | null} [events]
 * @property {object | (() => object) | null} [keyedStore] the store the citation lookup reads the group's key through
 * @property {CitationLookup | null} [citationLookup]
 * @property {((prov: Provenance) => ProvenanceRead) | null} [provenance]
 */
/** A day, or a dated value with its precision and zone. @typedef {string | {readonly value: string, readonly precision: string, readonly zone?: string}} EventValue */
/** A passage `world().passage` mints: its content id, the bundle holding it and its capture's digest. @typedef {{contentId: string, bundleId: string, capSha: string}} Passage */
/**
 * The test world `world` and `seeded` answer, as a helper that takes one reads it: `s` the constructed instance, `D`
 * what `declare` answers (the instance's `standardDeclare` answer).
 * @template D
 * @typedef {Object} World
 * @property {FixtureStorage} st
 * @property {{storage: FixtureStorage}} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {Promotion} promotion
 * @property {Provenance} prov   the provenance content reads, on the same host
 * @property {Content} content
 * @property {Events | null} events   null where the world was made with `events: "none"`
 * @property {Entities} entities
 * @property {{[captureSha: string]: string[]}} actors   who captured each capture, as the capture stand-in answers it
 * @property {Standards} s
 * @property {{now: string}} clock
 * @property {{readings: {[captureSha: string]: ReadingStandIn}, units: {[captureSha: string]: UnitsStandIn}}} ex
 * @property {() => Standards} build
 * @property {(label: string, options?: {kind?: string, sector?: string}) => string} entity
 * @property {(project?: string | null) => string} inquiry
 * @property {(options?: {value?: EventValue | null, kind?: string, by?: string, fencedTo?: string | null}) => string} event
 * @property {(q: string, ...a: Bound[]) => FixtureRow[]} rows
 * @property {(t: string) => Cell | undefined} count
 * @property {(id: string) => FrontMap | null} fm
 * @property {() => {[table: string]: FixtureRow[]}} snapshot
 * @property {(id: string, options?: {role?: string, status?: string}) => void} member
 * @property {(name?: string, options?: {page?: number, address?: string | null, retrieved?: string, text?: string | null}) => Passage} passage
 * @property {(capSha: string, bundleId: string, reference: {ref: string, ref_kind?: string | null, ref_key?: string | null, label?: string | null}) => void} ref
 * @property {(title: string, owner: string) => string} project
 * @property {(fields?: {readonly [field: string]: unknown}) => D} declare
 */

/** @param {string} s @returns {string} */
export const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");
/* The fixture's own storage decodes what a module binds: undefined and booleans as SQLite stores them, any other value
   handed to node:sqlite as it is, which refuses one it cannot bind. */
/** @param {unknown} v @returns {Cell | Uint8Array} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Cell | Uint8Array} as it is */ (v));

export const WORKERD_PATTERN_CAP = 50;

/* A cursor as workerd's `sql.exec` answers one: an iterator over the rows, read once, with `toArray()` and `one()`;
   never an array, so `[0]` or `.length` of it is undefined. */
/** @param {FixtureRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const value = rows[i];
      if (i >= rows.length || value === undefined) return { done: true, value: undefined };
      i++;
      return { done: false, value };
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

/* The patterns a statement would hand LIKE or GLOB: its quoted literals, and every string it binds when it binds one. */
/** @param {string} q @param {unknown[]} args @returns {string[]} */
function patternsOf(q, args) {
  const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => (m[1] ?? "").replace(/''/g, "'"));
  const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
  return [...literal, ...bound];
}

/** @returns {FixtureStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Cursor} */
    exec(q, ...args) {
      if (patternsOf(q, args).some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      /* the rows read back from the fixture's own tables, which hold no blob: decoded as the rows a module reads */
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => /** @type {FixtureRow} its own rows */ ({ ...r })) : (st.run(...args.map(bind)), []));
    },
  };
  /* the fixture's own reads, as arrays */
  /** @param {string} q @param {...Bound} args @returns {FixtureRow[]} */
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

/** An entity's id where an answer holds one in an `entity` member, read member by member. @param {unknown} v @returns {unknown} */
const entityIdOf = (v) => (v !== null && typeof v === "object" && "entity_id" in v ? v.entity_id : undefined);

/** @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:ai";
export const NOW = "2026-09-28T01:00:00.000Z";
export const TEST_PROFILE = "test-port-ellery";
/** A citation the test profile's first source (the bylaws, `ordinance`, `city`) recognises, and one none does. */
export const BYLAW = "PEBL § 12", UNKNOWN_CITE = "Some Code § 4";
/** A declarer's reason (R1, DEC-88): every declaration and adoption in these tests sends one, except where a test proves
 *  its refusal. */
export const REASON = "The selectboard issues permits under it, so the group holds it to its own bylaw.";
/** @type {LayerStep[]} */
const LAYER = [{ step: "layer", tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null }];

/** A profile object of the test's own, valid under `jurisdictions.validate`, with the given standard sources. */
/** @param {string} id @param {SourceDef[]} sources @returns {ProfileDef} */
export function profile(id, sources) {
  return { id, name: `Profile ${id}`, covers: [`Place ${id}`], test: true, standard_sources: sources };
}
/** @param {string} source @param {string} re @param {SourceExtra} [extra] @returns {SourceDef} */
export const src = (source, re, extra = {}) => ({ source, kind: "statute", issuer: `Issuer of ${source}`, level: "state",
                                                  cite: { re }, basis: "TEST", ...extra });

/** `provenance(prov)`, when given, answers the provenance standards reads in place of content's (R38, R50: a test's
 *  wrapper over the real one). `written`: profile objects the test wrote, which the instance setting names by id; `jurisdictions.combine` (the
 *  real one) is handed the object for such an id and the id itself for a held profile. `combine` replaces it with a
 *  provider the test controls. */
/** @param {WorldOptions} [options] @returns {World<StandardDeclared>} */
export function world({ now = NOW, profiles = [TEST_PROFILE], written = [], construct = true, combine: combineWith = null,
                        events = null, keyedStore = null, citationLookup = null, provenance = null } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  /* extraction's `reading_refs`, under its read contract (extraction R58), which R21 reads; the fixture writes its rows */
  const refsFound = /CREATE TABLE IF NOT EXISTS reading_refs \([\s\S]*?\n\);/.exec(EXTRACTION_SCHEMA);
  if (!refsFound) throw new Error("fixture: extraction's schema holds no reading_refs table");
  const refsTable = refsFound[0].replace(/--[^\n]*/g, "");
  st.db.exec(refsTable);
  const clock = { now };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  /* the facts promotion reads from later modules, each under the module that registers it in the plane */
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  promotion.registerFact("citedBy", "connections", () => []);
  promotion.registerFact("caseMember", "publication", () => false);
  /** @type {{readings: {[captureSha: string]: ReadingStandIn}, units: {[captureSha: string]: UnitsStandIn}}} */
  const ex = { readings: {}, units: {} };
  /** @type {ExtractionService} the readings and units the test sets, as content reads extraction's */
  const extraction = {
    /** @param {string} s */
    readingOf: (s) => (ex.readings[s] ? { reading: { page_boxes: null }, chain: LAYER, pageCount: 3, textContainer: null,
                                          captureFormat: null, ...ex.readings[s] } : null),
    /** @param {unknown} s @returns {UnitsStandIn} */
    unitsOf: (s) => ex.units[String(s)] || { units: [], state: null },
    capturesReadFor: () => [],
    onReading: () => ({ ok: true }),
  };
  /* content builds provenance on the same host (standards reads it through content unless a test wraps it); the fixture reaches it there to
     migrate it and to record where a capture was retrieved from, for R5's newer capture. */
  const content = contentOf(host, { record, membership, extraction, now: () => clock.now });
  /* the provenance content built on this host (`contentOf` takes `provenanceOf(host)` when handed none): the same instance */
  const prov = provenanceOf(host);
  prov.migrate();
  content.migrate();
  if (profiles !== null) record.setSetting("jurisdiction_profiles", profiles, "admin");
  /** @type {Map<unknown, ProfileDef>} */
  const byId = new Map(written.map((p) => [p.id, p]));
  /* the real events module over the same host (K1574), with no reading hook (standards reads no reading-pipeline); `events: "none"` wires none, to show what standards answers then */
  /** @type {Events | null} */
  /* events states its extraction as the Extraction class; this world hands a stand-in of the reads events makes, so it
     is left unstated until events states what it reads (ARCH #81) */
  const ev = events === "none" ? null : events || eventsOf(host, { record, membership, content, extraction: unstated(extraction), provenance: prov,
                                                                   readHooks: {}, now: () => clock.now });
  if (ev && ev !== events) ev.migrate();
  /* the events module the world wired; a world made with `events: "none"` has none, and an event asked of it fails as a
     member read of null does */
  /** @returns {Events} */
  const evHeld = () => { if (!ev) throw new TypeError("fixture: the world was made with events: \"none\""); return ev; };
  /* the real entities module over the same host (R39, R35, R43: an issuer, a holder, a body) */
  const entities = entitiesOf(host, { record, membership, provenance: prov, now: () => clock.now });
  entities.migrate();
  /* R41: who captured a capture, as `capture.captureAccountsOf` answers it; the test says who (a stand-in for capture,
     whose own instance needs the host governor and attestation) */
  /** @type {{[captureSha: string]: string[]}} */
  const actors = {};
  const capture = { captureAccountsOf: /** @param {unknown} sha */ (sha) => ({ captureSha: sha, actors: (actors[String(sha)] || []).map((actor) => ({ actor, at: "t" })),
                                                  accounts: [] }) };
  /* R16: the instance is constructed and never migrated by its caller. `construct: false` leaves it to the test. */
  const build = () => standardsOf(host, { record, membership, promotion, content, now: () => clock.now,
                                          combine: combineWith || (/** @param {readonly unknown[]} ids */ (ids) => combine(ids.map((id) => byId.get(id) ?? id))),
                                          events: () => ev, entities, capture, ...(keyedStore ? { keyedStore } : {}),
                                          ...(citationLookup ? { citationLookup } : {}),
                                          ...(provenance ? { provenance: provenance(prov) } : {}) });
  const s = construct ? build() : null;
  let n = 0;
  const w = {
    st, host, record, membership, promotion, prov, content, clock, ex, build, events: ev, entities, actors,
    /** The constructed instance; a world made with `construct: false` holds none until the test builds one. */
    get s() {
      if (s === null) throw new Error("fixture: the world was made with construct: false; the test builds the instance with build()");
      return s;
    },
    /** A registered entity (R39: an issuer; R35: a discretion's holder; R43: a body): its id. */
    /** @param {string} label @param {{kind?: string, sector?: string}} [options] @returns {string} */
    entity(label, { kind = "institution", sector = "government" } = {}) {
      const r = entities.createEntity({ kind, label, sector, note: `${label}, as the record names it.`, declaredBy: V("bob") });
      if (!r.ok) throw new Error(`fixture entity refused: ${JSON.stringify(r).slice(0, 300)}`);
      const id = r.entity_id ?? ("entity" in r ? entityIdOf(r.entity) : undefined);
      if (typeof id !== "string") throw new Error(`fixture entity answered no id: ${JSON.stringify(r).slice(0, 300)}`);
      return id;
    },
    /** An inquiry's bundle (R47's question), filed in `project` when given. */
    /** @param {string | null} [project] @returns {string} */
    inquiry(project = null) {
      const id = `INQ-2026-${String(++n).padStart(4, "0")}`;
      st.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha,
                   project) VALUES (?, 'inquiry', 'test-group', 'Why?', 'open', 't', 't', ?, ?)`, id, sha(id), project);
      return id;
    },
    /** A held event (events R6) attested by a member's testimony, dated `value` (a day, or `{value, precision, zone}`)
     *  or undated; or, with `fencedTo`, by a dated fact of a document in a project of that member's (events R1, R7). */
    /** @param {{value?: EventValue | null, kind?: string, by?: string, fencedTo?: string | null}} [options] */
    event({ value = null, kind = "meeting", by = V("bob"), fencedTo = null } = {}) {
      if (fencedTo) {
        const P = w.project(`Fence ${++n}`, fencedTo);
        const p = w.passage();
        st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, P, p.bundleId);
        const f = evHeld().recordDatedFact({ captureSha: p.capSha, extent: { kind: "pdf-page", page: 0 }, kind: "meeting", value,
                                       method: "a member's reading", by: V(fencedTo) });
        if (!f.ok || !("dated_fact" in f)) throw new Error(`fixture dated fact refused: ${JSON.stringify(f).slice(0, 300)}`);
        const e = evHeld().createEvent({ kind, attestations: [{ datedFactId: f.dated_fact.dated_fact_id }], by: V(fencedTo) });
        if (!e.ok) throw new Error(`fixture event refused: ${JSON.stringify(e).slice(0, 300)}`);
        return e.event_id;
      }
      const e = evHeld().createEvent({ kind, attestations: [{ testimony: "I was there.", ...(value !== null ? { value } : {}) }], by });
      if (!e.ok) throw new Error(`fixture event refused: ${JSON.stringify(e).slice(0, 300)}`);
      return e.event_id;
    },
    /** @param {string} q @param {...Bound} a @returns {FixtureRow[]} */
    rows: (q, ...a) => st.rows(q, ...a),
    /** @param {string} t @returns {Cell | undefined} */
    count: (t) => st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n,
    /** @param {string} id @returns {FrontMap | null} */
    fm: (id) => { const f = record.readFile(id, "bundle.md"); const t = f && "text" in f ? f.text : undefined; return t ? parseFrontmatter(t).data : null; },
    /** @returns {{[table: string]: FixtureRow[]}} */
    snapshot() {
      /** @type {{[table: string]: FixtureRow[]}} */
      const out = {};
      for (const { name } of st.rows(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out[String(name)] = st.rows(`SELECT * FROM ${name}`);
      return out;
    },
    /** @param {string} id @param {{role?: string, status?: string}} [options] @returns {void} */
    member(id, { role = "member", status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role, status);
    },
    /** A captured document (an information bundle holding one capture), read with a text layer, and a passage of it
     *  minted as content: its content id. `project` files the document in that project instead. */
    /** @param {string} [name] @param {{page?: number, address?: string | null, retrieved?: string, text?: string | null}} [options] @returns {Passage} */
    passage(name = `doc${++n}`, { page = 0, address = null, retrieved = "2026-09-01T00:00:00Z", text: words = null } = {}) {
      const text = `bytes of ${name}`, capSha = sha(text), id = `INFO-2026-${String(++n).padStart(4, "0")}-${name}`;
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${n}`, author: V("alice"),
        files: [{ path: "bundle.md", text: infoMd(id) }, { path: `snapshots/${name}.txt`, text },
                { path: "data/provenance.json", text: JSON.stringify({ documents: [provDoc(`snapshots/${name}.txt`, capSha, text)] }) }],
        meta: { object_type: "information" },
        register: [{ sha256: capSha, path: `snapshots/${name}.txt`, encoding: "utf8", bytes: Buffer.byteLength(text) }] });
      if (!r.ok) throw new Error(`fixture document refused: ${JSON.stringify(r).slice(0, 400)}`);
      ex.readings[capSha] = { chain: LAYER, pageCount: 3 };
      /* the passage's words, indexed whole at its page, so `content.passageText` reads them (R19, R25) */
      if (words !== null) ex.units[capSha] = { units: [{ extent: { kind: "pdf-page", page }, text: words, seq: 0 }], state: "whole" };
      if (address) prov.recordReceipt({ address, addressNorm: address.replace(/^https?:\/\//, ""), captureSha: capSha, retrieved });
      const m = content.mint({ bundleId: id, captureSha: capSha, extent: { kind: "pdf-page", page }, mintedBy: V("alice") });
      if (!m.ok) throw new Error(`fixture mint refused: ${JSON.stringify(m).slice(0, 400)}`);
      return { contentId: m.content_id, bundleId: id, capSha };
    },
    /** A reference a reading of `capSha` (in `bundleId`) carries, under extraction's read contract (R21). */
    /** @param {string} capSha @param {string} bundleId @param {{ref: string, ref_kind?: string | null, ref_key?: string | null, label?: string | null}} reference @returns {void} */
    ref(capSha, bundleId, { ref, ref_kind = null, ref_key = null, label = null }) {
      st.sql.exec(`INSERT INTO reading_refs (capture_sha, bundle_id, ref, ref_kind, ref_key, label) VALUES (?,?,?,?,?,?)`,
                  capSha, bundleId, ref, ref_kind, ref_key, label);
    },
    /** A project owned by `owner`, through promotion. */
    /** @param {string} title @param {string} owner @returns {string} */
    project(title, owner) {
      const r = promotion.promote({ base: null, snapKey: `p${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title) }], meta: { object_type: "project" } });
      if (!r.ok) throw new Error(`fixture project refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.bundleId;
    },
    /** A standard declared by bob over a fresh passage, with the given fields over the defaults. */
    /** @param {{readonly [field: string]: unknown}} [fields] */
    declare(fields = {}) {
      const text = fields.text ?? w.passage().contentId;
      /** @type {{readonly [field: string]: unknown}} */
      const defaults = { cite: BYLAW, kind: "ordinance", issuer: "Port Ellery Selectboard", reason: REASON, text,
                         period: { from: "2020-01-01", to: "2030-12-31" }, author: V("bob"), viewer: V("bob") };
      return w.s.standardDeclare({ ...defaults, ...fields });
    },
  };
  return w;
}

/** bob and carol members, alice an administrator. */
/** @param {WorldOptions} [opts] @returns {World<StandardDeclared>} */
export function seeded(opts) {
  const w = world(opts);
  w.member("alice", { role: "admin" });
  w.member("bob");
  w.member("carol");
  return w;
}

/** @param {string} id @returns {string} */
function infoMd(id) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** @param {string} file @param {string} capSha @param {string} text */
function provDoc(file, capSha, text) {
  return { file, locator: `https://example.org/${file}`, retrieved: "2026-09-27T00:00:00Z",
           authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
           capture: { method: "acquire", grade: "B", actor_class: "session", sha256: capSha, encoding: "utf8",
                      bytes: Buffer.byteLength(text) },
           origin: { kind: "named_request" } };
}

/** @param {string} title @returns {string} */
function projMd(title) {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
          `objective: "Find out."`, "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", ""]
    .join("\n");
}
