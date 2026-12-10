/* people over the real modules it uses (K1563 (1), K1580, K1585): record-core, membership, promotion, provenance,
   content, entities, events, lines, money, duties and standards on one host, a real SQLite database (node:sqlite) at
   the plane's shape (`sql.exec` answers a cursor). The host is duties' own test world (`../duties/fixture.mjs`), which
   builds standards' world (promotion, content, provenance, events) and adds entities, lines, money and duties on the
   same storage, each its real module. `sources` (layer 3, whose sources are made by knockers' acts this module never
   makes) is the one stand-in: `rungOf` answering as sources R9 does, a held source or `NO_SUCH_SOURCE`.
   connection-grammar's registry is a fresh one per world. Every test drives `people` at its interface. */
import { world as dutiesWorld, E as DE } from "../duties/fixture.mjs";
import { createRegistry } from "../../../src/connection-grammar/index.mjs";
import { People } from "../../../src/people/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
/** @import { PeopleDeps, PeopleStorage, PeopleState, SqlRow, Lazy } from '../../../src/people/index.mjs' */
/** @import { Events } from '../../../src/events/index.mjs' */
/** @import { Lines } from '../../../src/lines/index.mjs' */
/** @import { Money } from '../../../src/money/index.mjs' */
/** @import { Sources } from '../../../src/sources/index.mjs' */
/** @import { FieldsIn, Given, Duties } from '../../../src/duties/index.mjs' */
/** @import { Entities } from '../../../src/entities/index.mjs' */
/** @import { PeopleOpts } from '../../../src/people/index.mjs' */
/** @import { RecordCore } from '../../../src/record-core/index.mjs' */
/** @import { Membership } from '../../../src/membership/index.mjs' */
/** @import { Provenance } from '../../../src/provenance/index.mjs' */
/** @import { Content } from '../../../src/content/index.mjs' */
/** @import { Registry } from '../../../src/connection-grammar/index.mjs' */
/** @import { FixtureStorage } from '../standards/fixture.mjs' */

/** A citation of a captured document's first page (content R2's extent).
 *  @typedef {{ captureSha: string, extent: { kind: "pdf-page", page: number } }} PageCitation */
/** Such a citation with the day the record states. @typedef {PageCitation & { date: string }} DatedCitation */
/** A captured document a test made: its capture and the information bundle holding it. @typedef {{ captureSha: string,
 *  bundle: string }} Captured */
/** What `world` is given: active jurisdiction profiles (null keeps the test profile), services laid over the real ones
 *  people is handed, and the entities service people is handed in place of the real one.
 *  @typedef {{ profiles?: unknown, deps?: DepsOver, entitiesOver?: ((real: Entities) => Entities) | null }} WorldOpts */
/** Services laid over the real ones people is handed; the four it always reads are never laid as null.
 *  @typedef {PeopleDeps & { readonly entities?: Lazy<Entities>, readonly events?: Lazy<Events>,
 *    readonly lines?: Lazy<Lines>, readonly money?: Lazy<Money> }} DepsOver */
/** duties' own test world, which this one is built on. @typedef {ReturnType<typeof dutiesWorld>} DutiesWorld */
/** The further fields an entity is registered with (entities R1): its sector, or a forum's kind.
 *  @typedef {{ readonly sector?: string, readonly forum_kind?: string }} EntityExtra */
/** A line's validity as `world().line` takes it; what it leaves out is the day in UTC, open at both ends.
 *  @typedef {{ readonly from?: string | null, readonly to?: string | null, readonly precision?: string, readonly zone?: string }} LineValid */
/** How `world().line` holds a line: a `holds` line's capacity and title, and whether its basis is a fenced capture.
 *  @typedef {{ capacity?: string, title?: string, fenced?: boolean }} LineOpts */
/** A participant of an event, and the role the attestation states. @typedef {{ readonly entity: string, readonly role: string }} Participant */
/** A money fact as `world().fact` takes it. @typedef {{ kind: string, from: { readonly entity: string }, to: { readonly entity: string }, amount?: string }} FactAsk */
/**
 * The test world `world` answers: people over the real modules on one host, those modules, and the helpers a test
 * makes its record with (each described where it is written, below).
 * @typedef {Object} World
 * @property {FixtureStorage} st the database every module of the world stores in
 * @property {{ storage: FixtureStorage }} host the host the modules are built on
 * @property {PeopleStorage} store `st`, as people reads it
 * @property {PeopleState} peopleHost `host`, as people reads it
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {Provenance} prov
 * @property {Content} content
 * @property {Entities} entities the real entities
 * @property {Entities} real the real entities, beside the one people is handed
 * @property {Events} ev
 * @property {Lines} lines
 * @property {Money} money
 * @property {Duties} duties
 * @property {People} p people, the module under test
 * @property {PeopleOpts} deps the services people is handed
 * @property {Readonly<Registry>} registry connection-grammar's registry people is handed
 * @property {Set<string>} S the sources the stand-in holds
 * @property {DutiesWorld} dw duties' world this one is built on
 * @property {{ now: string }} clock
 * @property {<T = SqlRow>(q: string, ...a: unknown[]) => T[]} rows
 * @property {<T = SqlRow>(q: string, ...a: unknown[]) => T | null} one
 * @property {() => string} project
 * @property {(name: string, opts?: { fenced?: boolean }) => Captured} capture
 * @property {(opts?: { fenced?: boolean }) => string} question
 * @property {(label: string, aliases?: string[]) => string} person
 * @property {(kind: string, label: string, extra?: EntityExtra) => string} entity
 * @property {(e: string, scheme: string, v: string, valid?: unknown) => unknown} identify
 * @property {(kind: string, from: string, to: string, valid: LineValid, opts?: LineOpts) => string} line
 * @property {(kind: string, when: { readonly start?: string } | null | undefined, participants?: ReadonlyArray<Participant>) => string} event
 * @property {(fact: FactAsk) => string} fact
 * @property {(obligor: string, over?: FieldsIn) => string} duty
 */

/** @type {string} */
export const ANN = "member:ann";        /* a participant of the fenced project */
/** @type {string} */
export const OUT = "member:out";        /* a member outside it */
/** @type {string} */
export const BOSS = "member:boss";      /* an active administrator */
/** @type {string} */
export const MACHINE = "class:daemon";
/** @type {number} the persons duties' world registers before any test's own (its filer) */
export const PRESET_PERSONS = 1;

/**
 * A citation of a captured document: its capture and its first page, with the day the record states when given.
 * @param {{ readonly captureSha: string }} c the capture
 * @param {string} [date] the day the record states; absent or empty is none
 * @returns {PageCitation | DatedCitation}
 */
export const doc = (c, date) => (date ? { captureSha: c.captureSha, extent: { kind: "pdf-page", page: 0 }, date }
  : { captureSha: c.captureSha, extent: { kind: "pdf-page", page: 0 } });

/* A fresh world. `profiles` sets the active jurisdiction profiles after the world is built (null keeps the test
   profile); `deps` lays services over the real ones people is handed; `entitiesOver(real)` answers the entities
   service people is handed instead of the real one (for what no held profile can express). */
/** @param {WorldOpts} [opts] @returns {World} */
export function world({ profiles = null, deps: over = {}, entitiesOver = null } = {}) {
  const dw = dutiesWorld();
  const { st, host, record, membership, content, ev, entities, lines, money, duties, clock } = dw;
  /* the fixture's own database: the tables of this world hold no BLOB column, so node:sqlite hands their rows no
     Uint8Array; read so here (own channel), the same storage and host */
  const store = /** @type {PeopleStorage} the fixture's own rows, which hold no blob */ (/** @type {unknown} */ (st));
  const peopleHost = /** @type {PeopleState} the fixture's own host, whose storage is `store` */ (/** @type {unknown} */ (host));
  /** @type {ReadonlyArray<readonly [string, string]>} the members every world holds, each with its role */
  const members = [["ann", "member"], ["out", "member"], ["boss", "admin"]];
  for (const [m, role] of members) dw.sw.member(m, { role });
  if (profiles !== null) record.setSetting("jurisdiction_profiles", profiles, "admin");
  /** @param {string} what @param {unknown} r @returns {never} */
  const fail = (what, r) => { throw new Error(`fixture ${what} refused: ${JSON.stringify(r).slice(0, 400)}`); };
  /* provenance's own instance on this host, the one content built and duties' world holds (`dw.prov`, which content
     hands out as its own narrower view): provenanceOf answers the instance it made for the host. */
  const prov = provenanceOf(host);
  if (prov !== dw.prov) fail("provenance", "not the instance content holds");

  /* sources R9: a held source answers its rung; any other id NO_SUCH_SOURCE */
  /** @type {Set<string>} */
  const S = new Set();
  const standIn = { rungOf: /** @param {{ source: string }} args */ ({ source }) => (S.has(source) ? { ok: true, source, rung: "unknown" } : { ok: false, reason: "NO_SUCH_SOURCE" }) };
  const sources = /** @type {Sources} the stand-in, answering rungOf, the one member people reads */ (/** @type {unknown} */ (standIn));

  const registry = createRegistry();
  let tick = 0;
  const now = () => new Date(Date.parse(clock.now) + 1000 * tick++).toISOString().replace(/\.\d{3}Z$/, "Z");
  const ents = entitiesOver ? entitiesOver(entities) : entities;
  const deps = { record, membership, entities: ents, provenance: prov, content, sources, events: ev, lines, money, duties, registry, now, ...over };
  const p = new People(store, deps);
  p.migrate();

  /* The rows a statement reads, as the row kind the caller reads them as. */
  /** @template [T=SqlRow] @param {string} q @param {...unknown} a @returns {T[]} */
  const rowsOf = (q, ...a) => {
    /** @type {ReadonlyArray<unknown>} the rows as the store hands them back, before the caller's row kind is read off them */
    const held = [...store.sql.exec(q, ...a)];
    return /** @type {T[]} */ (held);
  };
  /** @type {string | null} */
  let project = null;
  let docs = 0;
  /** @type {World} */
  const w = {
    st, host, store, peopleHost, record, membership, prov, content, entities, real: entities, ev, lines, money, duties, p, deps, registry, S, dw, clock,
    /** The rows a statement reads, as the row kind the caller reads them as (a test reads them column by column).
     *  @template [T=SqlRow] @param {string} q @param {...unknown} a @returns {T[]} */
    rows(q, ...a) { return rowsOf(q, ...a); },
    /** The first row a statement reads, or null. @template [T=SqlRow] @param {string} q @param {...unknown} a @returns {T | null} */
    one(q, ...a) {
      /** @type {T[]} */
      const all = rowsOf(q, ...a);
      return all[0] || null;
    },
    /** The fenced project (one per world), owned by ann: `out` sees none of it. @returns {string} */
    project() {
      if (!project) project = dw.project("ann");
      return project;
    },
    /** A captured document (an information bundle holding one capture, read, with a passage minted); `fenced` files its
     *  bundle in the fenced project. @param {string} name @param {{ fenced?: boolean }} [opts] @returns {Captured} */
    capture(name, { fenced = false } = {}) {
      const ps = dw.passage(`${name.replace(/[^A-Za-z0-9]/g, "").slice(0, 24) || "doc"}${++docs}`);
      if (fenced) st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, w.project(), ps.bundleId);
      return { captureSha: ps.capSha, bundle: ps.bundleId };
    },
    /** An open inquiry (a question, record-core R37's `object_type: inquiry`) through promotion; `fenced` files it in
     *  the fenced project. Its bundle id. @param {{ fenced?: boolean }} [opts] @returns {string} */
    question({ fenced = false } = {}) {
      const id = `INQ-2026-${String(++docs).padStart(4, "0")}`;
      const md = ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Question ${id}"`, "current_state: open",
        "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`, "surfaced_by: human",
        "references: []", "state_history: []", "---", "", "## Question", "", `Who held the post in ${id}?`, "", "## Session Log", ""].join("\n");
      const r = dw.promotion.promote({ bundleId: id, base: null, snapKey: `q${docs}`, author: ANN, files: [{ path: "bundle.md", text: md }],
                                       meta: { object_type: "inquiry" } });
      if (!r.ok) fail("question", r);
      if (fenced) st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, w.project(), id);
      return id;
    },
    /** A person registered through the real `entities`. Its id. @param {string} label @param {string[]} [aliases]
     *  @returns {string} */
    person(label, aliases = []) {
      const r = entities.createEntity({ kind: "person", label, aliases, note: "a person the test registers", declaredBy: ANN });
      /* entities' answer carries its id as text whenever it is ok (its R1) */
      if (!r.ok || typeof r.entity_id !== "string") fail("person", r);
      return r.entity_id;
    },
    /** An entity of `kind` registered through the real `entities`, with the fields of `extra`. Its id.
     *  @param {string} kind @param {string} label @param {EntityExtra} [extra]
     *  @returns {string} */
    entity(kind, label, extra = {}) {
      const r = entities.createEntity({ kind, label, note: "a subject the test registers", declaredBy: ANN, sector: extra.sector, forum_kind: extra.forum_kind });
      if (!r.ok || typeof r.entity_id !== "string") fail("entity", r);
      return r.entity_id;
    },
    /** A scheme identifier held on an entity (entities R43), on a cited register; `valid` its validity. Its answer is
     *  entities' own, which states no kind yet.
     *  @param {string} e @param {string} scheme @param {string} v @param {unknown} [valid] @returns {unknown} */
    identify(e, scheme, v, valid = null) {
      const r = entities.addIdentifier({ entityId: e, scheme, id: v, valid, basis: "the register the test cites", by: ANN });
      if (!r.ok) fail("identifier", r);
      return r;
    },
    /** A line (lines R1) on ann's testimony, or on a passage of a fenced capture (`fenced`); a `holds` line is held in
     *  the capacity given (default appointed), with its title as written when `title` is given. Its id.
     *  @param {string} kind @param {string} from @param {string} to
     *  @param {LineValid} valid @param {LineOpts} [opts] @returns {string} */
    line(kind, from, to, valid, { capacity, title, fenced = false } = {}) {
      const basis = fenced ? (() => { const c = w.capture("fenced line", { fenced: true }); return { captureSha: c.captureSha, extent: { kind: "pdf-page", page: 0 } }; })()
        : { statement: `the ${kind} the test states` };
      /** @type {{ kind: string, from: string, to: string, role?: undefined, capacity?: string, title?: string, valid: object, basis: object,
       *  by: string }} */
      const ask = { kind, from, to, valid: { precision: "day", zone: "UTC", from: null, to: null, ...valid }, basis, by: ANN };
      if (kind === "holds") ask.capacity = capacity ?? "appointed";
      if (title) ask.title = title;
      const r = lines.recordLine(ask);
      /* lines' answer carries its line_id as text whenever it is ok (its R1), so the last two tests refuse nothing more */
      if (!("ok" in r) || !r.ok || !("line_id" in r) || typeof r.line_id !== "string") return fail("line", r);
      return r.line_id;
    },
    /** An event (events R6) attested by ann's testimony, dated `when.start` (a day) or undated, with its participants
     *  `[{entity, role}]` stated by that attestation. Its id.
     *  @param {string} kind @param {{ readonly start?: string } | null | undefined} when
     *  @param {ReadonlyArray<Participant>} [participants]
     *  @returns {string} */
    event(kind, when, participants = []) {
      const r = ev.createEvent({ kind, attestations: [{ testimony: `I saw the ${kind}.`, ...(when && when.start ? { value: when.start } : {}) }],
        participants: participants.map((x) => ({ entityId: x.entity, role: x.role, attestation: 0 })), by: ANN });
      if (!r.ok || typeof r.event_id !== "string") fail("event", r);
      return r.event_id;
    },
    /** A money fact (money R1) read from a fresh passage: kind, the parties `{entity}`, amount. Its id.
     *  @param {FactAsk} fact
     *  @returns {string} */
    fact({ kind, from, to, amount = "100.00" }) {
      const ps = dw.passage();
      const r = money.recordFact({ amount, as_read: `$${amount}`, currency: "USD", sign: "+", precision: "exact", kind, phase: "actual",
        stage: kind === "income" ? "collected" : "paid", basis: "cash",
        period: { from: "2026-01-01", to: "2026-12-31", precision: "day", zone: "UTC" }, from, to,
        source: { capture_sha: ps.capSha, extent: { kind: "pdf-page", page: 0 } }, by: "member:bob" });
      if (!r.ok || typeof r.fact_id !== "string") fail("money fact", r);
      return r.fact_id;
    },
    /** A person's duty (duties R3), declared by bob under a held standard binding them. Its id.
     *  @param {string} obligor @param {FieldsIn} [over] fields laid over the declaration's
     *  @returns {string} */
    duty(obligor, over = {}) {
      const held = dw.fields().source;
      /** @type {{ [field: string]: Given }} the held standard's source, field by field when it is a record, with what it binds */
      const source = {};
      if (typeof held === "object" && held !== null && !Array.isArray(held)) for (const [k, v] of Object.entries(held)) source[k] = v;
      source.binds = "every filer of a statement of interests";
      /** @type {{ [field: string]: Given }} the declaration's fields, `over` laid on top as a spread lays it */
      const ask = { obligor, obligee: DE.group, performance: { act: "file a statement of interests" }, source };
      for (const [k, v] of Object.entries(over)) ask[k] = v;
      const r = dw.declare(ask);
      if (!("duty_id" in r) || r.ok !== true) return fail("duty", r);
      return r.duty_id;
    },
  };
  return w;
}
