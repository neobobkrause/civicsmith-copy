/* calculations over the modules it uses: the real record-core, membership, promotion, provenance and content on a real
   SQLite database (node:sqlite) at the plane's storage shape (`sql.exec` answers a cursor), with an evidence store the
   test holds in memory. The layer-5 modules calculations reads and registers with (money, duties, people, events,
   progressions, standards, entities, retrieval) are built in the same tranche (P10), so each is a provider the test
   controls, answering at the interface their approved requirements state. Every test drives `calculations` at its
   interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf, listenerRefusal } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { standardsOf } from "../../../src/standards/index.mjs";
import { moneyOf } from "../../../src/money/index.mjs";
import { dutiesOf } from "../../../src/duties/index.mjs";
import { peopleOf } from "../../../src/people/index.mjs";
import { linesOf } from "../../../src/lines/index.mjs";
import { retrievalOf } from "../../../src/retrieval/index.mjs";
import { observationLogOf } from "../../../src/observation-log/index.mjs";
import { calculationsOf } from "../../../src/calculations/index.mjs";
import { dayRange } from "../../../src/civil-time/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
import * as eventsFixtures from "../events/fixtures.mjs";
/** @import { SqlValue, EvidenceBytes } from "../../../src/record-core/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { Events } from "../../../src/events/index.mjs" */
/** @import { Standards } from "../../../src/standards/index.mjs" */
/** @import { HeldCells } from "../../../src/extraction/index.mjs" */
/** @import { Calculations, Given, GivenRecord, CalculationsDeps, DeclareTableArgs, IngestFact, TableAnswer } from "../../../src/calculations/index.mjs" */
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

/* ---- the fixture's kinds ---- */

/** A value as node:sqlite binds it. @typedef {string | number | bigint | null | Uint8Array} Bindable */
/** A row of the fixture's own database, column by column: none of its tables holds a blob.
 *  @typedef {{ readonly [column: string]: string | number | bigint | null }} PlainRow */
/** The stand-in's cursor over the rows a statement read, as workerd's `sql.exec` answers one.
 *  @typedef {{ next(): IteratorResult<PlainRow, undefined>, [Symbol.iterator](): Iterator<PlainRow, undefined>, toArray(): PlainRow[], one(): PlainRow | undefined }} Cursor */
/** A Durable Object storage stand-in over node:sqlite: its database, its SQL handle, every row of a statement, and
 *  transactions nesting as savepoints.
 *  @typedef {{ db: DatabaseSync, sql: { exec: (q: string, ...args: unknown[]) => Cursor }, rows: (q: string, ...a: unknown[]) => PlainRow[],
 *    transactionSync<T>(fn: () => T): T }} StandIn */
/** An object the bucket holds, read whole or as text. @typedef {{ text: () => Promise<string>, arrayBuffer: () => Promise<ArrayBuffer> }} HeldObject */
/** An evidence bucket in memory: the bytes under each key (`m`), and R2's reads and writes.
 *  @typedef {{ m: Map<string, Uint8Array>, head(k: string): Promise<{ key: string, size: number | undefined } | null>, get(k: string, opts?: unknown): Promise<HeldObject | null>,
 *    put(k: string, bytes: EvidenceBytes): Promise<{ key: string }> }} MemoryBucket */
/** progressions' feed as the test holds it: the open instances, each a record as progressions R38 answers it. @typedef {{ instances: GivenRecord[] }} Feed */
/** progressions as the test provides it. @typedef {{ feed: Feed, proposalsFeed(): Feed }} ProgressionsStandIn */
/** A day or a band a held use is placed in, as events R45 answers it: civil-time's range (or its refusal), with its precision, zone and value.
 *  @typedef {({ start: string, end: string } | { refused: string, why: string }) & { precision: string, zone: string, value: string }} UseWhen */
/** The provision a held use names. @typedef {{ standard: string, portion?: string }} Provision */
/** The reason a held use states: a passage's capture and extent, or "none". @typedef {"none" | { capture_sha: SqlValue | undefined, extent: unknown }} StatedReason */
/** A held use of a power, as R45's event view answers it with its participants.
 *  @typedef {{ event_id: string, kind: string, status: string, when: UseWhen | null, governing: number | null,
 *    attestations: { attestation_id: number, grade: string }[], participants: { entity_id: string, role: string }[],
 *    use: { kind: string, provision: Provision | null, stated_reason: StatedReason, outcome: { value: string } } }} HeldUse */
/** A use as `usesProvider().use` takes it: `when` a day, `[from, to]` a band, or null; `reason` its words, or "none".
 *  @typedef {{ kind?: string, decider?: string | null, subject?: string | null, when?: string | [string, string] | null,
 *    provision?: Provision | null, reason?: string, outcome?: string, grade?: string }} UseArgs */
/** What `usesProvider().usesOf` filters by. @typedef {{ provision?: Provision | null, decider?: string | null, subject?: string | null,
 *    kinds?: string[] | null, after?: string | null, limit?: number, viewer?: string | null }} UsesFilter */
/** The part of a world `usesProvider` reads. @typedef {{ passage(text: string): string, content: Content, events: Events }} UsesWorld */
/** The part of a world `standardsProvider` reads. @typedef {{ standards: Standards }} StandardsWorld */
/** A standard's period as the test holds it. @typedef {{ from: string | null, to: string | null }} HeldPeriod */
/** A standard the test holds: its period, whether its text is held, its target, the bodies it binds and its force.
 *  @typedef {{ period: HeldPeriod, held?: string, target?: Given, binds?: { [body: string]: string }, force?: { portion: string, force: string } }} StandardSpec */
/** A held typed cell of a sheet, as extraction's reading holds it.
 *  @typedef {{ source: { cell: string }, value: string, type: string, formula?: string, cached?: string }} SheetCell */
/** One step of a capture's chain. @typedef {{ step: string, tier: number, container: string, cap: number | null, measured_by: string | null, calibration: string | null }} ChainStep */
/** A capture's reading as a test sets it, laid over the fixture's defaults when `readingOf` answers it.
 *  @typedef {{ pageCount?: number, chain?: ChainStep[] | null, textContainer?: { sheets: string[] } | null, captureFormat?: string | null,
 *    reading?: { cells?: { [sheet: string]: SheetCell[] }, cells_held?: string[] } }} ReadingStub */
/** A capture's units as a test sets them. @typedef {{ units: GivenRecord[], state: string | null }} UnitsStub */
/** The range of a sheet's cells `cellsOf` is asked for. @typedef {{ fromRow: number, toRow: number, fromCol: number, toCol: number }} CellsRange */
/** The ranged cells of a held sheet, as a test answers them for extraction.
 *  @typedef {(captureSha: SqlValue | undefined, sheet: string, range: CellsRange) => Promise<HeldCells | null> | HeldCells | null} CellsOf */
/** extraction's reads as the test holds them: each capture's reading and units, and the ranged cells when a test sets them.
 *  @typedef {{ readings: { [captureSha: string]: ReadingStub }, units: { [captureSha: string]: UnitsStub }, cellsOf?: CellsOf }} ExtractionStore */
/** What a world is made with: the instant, whether calculations is made, the jurisdiction profiles, and whether an evidence store is held.
 *  @typedef {{ now?: string, construct?: boolean, profiles?: string[] | null, evidence?: boolean }} WorldOpts */
/** Where a test's document is filed, whether its capture was fetched directly, and its title.
 *  @typedef {{ project?: string | null, direct?: boolean, title?: string | null }} DocumentOpts */
/** A document captured: its bundle and its capture's sha. @typedef {{ bundleId: string, capSha: string }} Captured */
/** A money period as a test lays it over the fixture's default. @typedef {{ from?: string, to?: string | null, precision?: string, zone?: string, fiscal?: string, readonly [member: string]: Given }} FactPeriod */
/** A money fact's fields as `world().fact` takes them, over the test's defaults; `visibleTo` files its source in a project only they see.
 *  @typedef {{ amount?: string, period?: FactPeriod, visibleTo?: [string, ...string[]], [field: string]: Given }} FactArgs */
/** The payer and payee the default facts name. @typedef {{ from: string, to: string }} Parties */
/** An obligation as `world().duty` takes it. @typedef {{ obligor?: string, trigger?: string, due?: string, project?: string | null, arising_in?: string | null }} DutyArgs */
/** A duty declared, and its one occurrence's key. @typedef {{ dutyId: string, key: string | undefined }} DutyMade */
/** An event made: its id and its document's capture. @typedef {{ eventId: string, capSha: string }} EventMade */
/** A field of a table a test declares. @typedef {{ readonly name: string, readonly [member: string]: Given }} FieldSpec */
/** A member's role and status. @typedef {{ role?: string, status?: string }} MemberArgs */
/** A table declared. @typedef {TableAnswer & { ok: true, already?: true, replaced?: string[] }} TableDeclared */
/** A world: the host, the real modules over it, calculations, and the test's ways to record what a test needs. @typedef {ReturnType<typeof makeWorld>} World */
/** events' T35 reads as the test holds them: the held uses, a use hidden from a viewer, a use recorded, the reads calculations
 *  makes, and every other read the real module's. @typedef {ReturnType<typeof makeUses>} UsesStandIn */
/** standards' T35 reads as the test holds them: the held standards, one added, the reads calculations makes, and every other
 *  read the real module's. @typedef {ReturnType<typeof makeStandards>} StandardsStandIn */

/** The SHA-256 of `s` (a text read as UTF-8), lowercase hex. @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(s).digest("hex");
/** A value bound to a statement's `?`: a boolean as 1 or 0, undefined as null, any other as handed (SQLite judges it).
 *  @param {unknown} v @returns {unknown} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);

/** @param {PlainRow[]} rows @returns {Cursor} */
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
    one() { const rest = c.toArray(); if (rest.length !== 1) throw new Error(`Expected exactly one result, got ${rest.length}`); return rest[0]; },
  };
  return c;
}

/** @returns {StandIn} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Cursor} */
    exec(q, ...args) {
      const st = db.prepare(q);
      /* SQLite judges each binding itself, refusing one it cannot store (record-core R39); the fixture's own tables hold no blob */
      const bound = /** @type {Bindable[]} each binding as handed, for SQLite to judge */ (args.map(bind));
      return cursor(st.columns().length ? /** @type {PlainRow[]} the fixture's own rows, which hold no blob */ (st.all(...bound).map((r) => ({ ...r }))) : (st.run(...bound), []));
    },
  };
  return {
    db, sql, rows: (q, ...a) => [...sql.exec(q, ...a)],
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** An evidence bucket in memory, R2's shape: `get` answers an object with `text()` and `arrayBuffer()`, or null. */
/** @returns {MemoryBucket} */
export function bucket() {
  /** @type {Map<string, Uint8Array>} */
  const m = new Map();
  return {
    m,
    async head(k) { return m.has(k) ? { key: k, size: undefined } : null; },   /* no size, as before: the store reads the object's own */
    async get(k) {
      const bytes = m.get(k);
      if (bytes === undefined) return null;
      return { text: async () => new TextDecoder().decode(bytes), arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
    },
    async put(k, bytes) { m.set(k, bytes instanceof Uint8Array ? bytes : new TextEncoder().encode(String(bytes))); return { key: k }; },
  };
}

/** A member's stamp. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:ai";
export const NOW = "2026-10-06T01:00:00.000Z";
export const PROFILE = "test-port-ellery";
const SHEET_CHAIN = [{ step: "layer", tier: 1, container: "xlsx", cap: null, measured_by: null, calibration: null }];

/* ---- the providers for the layer-5 modules, at their requirements' interfaces ---- */

/** @param {number} n @returns {string} */
const tail = (n) => String(n).padStart(16, "0").replace(/^0/, "a").slice(0, 16);

/** progressions (its R18, R38): the feed the test holds. */
/** @returns {ProgressionsStandIn} */
export function progressionsProvider() {
  /** @type {Feed} */
  const feed = { instances: [] };
  return { feed, proposalsFeed() { return feed; } };
}

/** events' T35 reads (its R43–R46, built in the same layer, P10): the held uses of powers the test records, each as
 *  R45's event view with its participants, answered by `usesOf` (R46: filtered, paged, in sight) and `readEvent`;
 *  every other read is the real module's. `hide(eventId, viewer)` keeps a use from one viewer (R40's sight). */
/** @param {UsesWorld} w @returns {UsesStandIn} */
export function usesProvider(w) { return makeUses(w); }

/** The stand-in `usesProvider` answers: its own reads and acts, every other read the real module's. @param {UsesWorld} w */
function makeUses(w) {
  /** @type {HeldUse[]} */
  const uses = [];
  let kindRefusal = null;
  /** @type {Map<string, Set<string | null>>} */
  const hidden = new Map();
  /** @param {HeldUse} e @param {string | null} viewer @returns {boolean} */
  const seen = (e, viewer) => !(hidden.get(e.event_id) || new Set()).has(viewer);
  let n = 0;
  const own = {
    uses,
    /** @param {string} eventId @param {string | null} viewer */
    hide(eventId, viewer) { if (!hidden.has(eventId)) hidden.set(eventId, new Set()); hidden.get(eventId)?.add(viewer); },
    /** A use: `when` a day, `[from, to]` a band, or null (placed nowhere); `reason` its words, or "none".
     *  @param {UseArgs} [args] @returns {string} */
    use({ kind = "discretion", decider = null, subject = null, when = null, provision = null, reason = "none", outcome = "granted", grade = "B" } = {}) {
      const id = `EVT-2026-${String(++n).padStart(16, "0").replace(/^0/, "u")}`;
      /** @type {UseWhen | null} */
      let w8 = null;
      if (typeof when === "string") { const r = dayRange(when, when, "UTC"); w8 = { ...r, precision: "day", zone: "UTC", value: when }; }
      else if (Array.isArray(when)) { const r = dayRange(when[0], when[1], "UTC"); w8 = { ...r, precision: "band", zone: "UTC", value: `${when[0]}/${when[1]}` }; }
      /** @type {StatedReason} */
      let stated = "none";
      if (reason !== "none") {
        const cid = w.passage(reason);
        const row = w.content.contentRow(cid);
        if (!row) throw new Error("fixture: the reason's passage is held");
        stated = { capture_sha: row.capture_sha, extent: typeof row.extent === "string" ? JSON.parse(row.extent) : row.extent };
      }
      /** @type {HeldUse} */
      const e = { event_id: id, kind, status: "held", when: w8, governing: w8 ? 1 : null,
        attestations: [{ attestation_id: 1, grade }],
        participants: [...(decider ? [{ entity_id: decider, role: "decider" }] : []), ...(subject ? [{ entity_id: subject, role: "subject" }] : [])],
        use: { kind, provision, stated_reason: stated, outcome: { value: outcome } } };
      uses.push(e);
      return id;
    },
    /** @param {UsesFilter} [filter] */
    usesOf({ provision = null, decider = null, subject = null, kinds = null, after = null, limit = 100, viewer = null } = {}) {
      if (Array.isArray(kinds) && kinds.some((k) => !["discretion", "waiver", "assessment"].includes(k)))
        return (kindRefusal ??= eventsFixtures.usesOf().refused);   /* events' own refusal, made by its real code (K5044) */
      /** @param {HeldUse} e @param {string} role @param {string} id @returns {boolean} */
      const has = (e, role, id) => e.participants.some((p) => p.role === role && p.entity_id === id);
      /** @param {HeldUse} e @returns {Provision | null} */
      const pv = (e) => e.use.provision;
      let list = uses.filter((e) => seen(e, viewer) && (!kinds || kinds.includes(e.kind))
        && (!provision || (pv(e) && pv(e)?.standard === provision.standard && (!provision.portion || pv(e)?.portion === provision.portion)))
        && (!decider || has(e, "decider", decider)) && (!subject || has(e, "subject", subject)));
      /* as R46 answers: placed ones first, those placed nowhere apart, one page over both, `next` continuing it */
      list = [...list.filter((e) => e.when), ...list.filter((e) => !e.when)];
      if (after) list = list.slice(list.findIndex((e) => e.event_id === after) + 1);
      const cap = Math.max(1, Math.min(500, limit));
      const shown = list.slice(0, cap).map((e) => ({ ...e }));
      return { ok: true, items: shown.filter((e) => e.when), placed_nowhere: shown.filter((e) => !e.when), count: shown.length,
        truncated: list.length > cap, next: list.length > cap ? shown.at(-1)?.event_id : null };
    },
    /** @param {{ eventId?: string, viewer?: string | null }} [args] */
    readEvent({ eventId, viewer = null } = {}) {
      const e = uses.find((x) => x.event_id === eventId);
      if (!e) return w.events.readEvent({ eventId, viewer });
      return seen(e, viewer) ? { ok: true, found: true, event: e } : { ok: true, found: false, event_id: eventId };
    },
  };
  return new Proxy(own, { get: (t, k) => (k in t ? t[k] : typeof w.events[k] === "function" ? w.events[k].bind(w.events) : w.events[k]) });
}

/** standards' T35 reads (its R34, R35, R42, R43, built in the same layer, P10): standards the test holds, each
 *  `{period, held?, target?, binds?: {body: state}, force?}`, answered by `standardRead`, `inForceAt`, `isMeasure`,
 *  `bindsAt` and `forcesOf`; every other id and read is the real module's. */
/** @param {StandardsWorld} w @returns {StandardsStandIn} */
export function standardsProvider(w) { return makeStandards(w); }

/** The stand-in `standardsProvider` answers: its own reads and acts, every other id and read the real module's. @param {StandardsWorld} w */
function makeStandards(w) {
  /** @type {Map<string | null, StandardSpec & { held: string }>} */
  const held = new Map();
  let n = 0;
  /** @param {string | null} d @returns {string | null} */
  const day = (d) => d;
  const own = {
    held,
    /** @param {StandardSpec} spec @returns {string} */
    add(spec) { const id = `STD-2026-${String(++n).padStart(16, "0").replace(/^0/, "s")}`; held.set(id, { held: "text", ...spec }); return id; },
    /** @param {{ id?: string | null, viewer?: string | null }} [args] */
    standardRead({ id = null, viewer = null } = {}) {
      const s = held.get(id);
      if (!s) return w.standards.standardRead({ id, viewer });
      return { ok: true, id, period: s.period, held: s.held, ...(s.target ? { target: s.target } : {}) };
    },
    /** @param {{ standard?: string | null, date?: string | null, viewer?: string | null, portion?: Given, key?: Given }} [args] */
    inForceAt({ standard = null, date = null, viewer = null, ...rest } = {}) {
      const s = held.get(standard);
      if (!s) return w.standards.inForceAt({ standard, date, viewer, ...rest });
      if (s.held !== "text") return { state: "undetermined", why: localize("standards.why.text_held_measure", "its text is not held, so it is not a measure"), standard };
      const { from, to } = s.period;
      if ((from && day(date) < from) || (to && day(date) > to)) return { state: "not_in_force", why: `${date} is outside ${from ?? "…"}–${to ?? "…"}`, standard };
      if (!to) return { state: "undetermined", why: localize("civil-time.end_stated", "no end is stated"), standard };
      return { state: "in_force", why: `${date} is within ${from}–${to}`, standard, version: standard };
    },
    /** @param {string | null} id @param {string | null} [viewer] @returns {boolean} */
    isMeasure(id, viewer = null) { void viewer; const s = held.get(id); return !!s && s.held === "text"; },
    /** @param {{ standard?: string | null, body?: string | null, date?: string | null, viewer?: string | null }} [args] */
    bindsAt({ standard = null, body = null, date = null } = {}) {
      const s = held.get(standard);
      const state = s && s.binds ? s.binds[String(body)] : undefined;   /* a key as a property key reads it */
      return state ? { state, why: `as the test records it on ${date}` } : { state: "undetermined", why: localize("standards.whether_law_binds", "whether this law binds the body is not recorded") };
    },
    /** @param {{ standard?: string | null, viewer?: string | null }} [args] */
    forcesOf({ standard = null } = {}) { const s = held.get(standard); return { ok: true, forces: s && s.force ? [s.force] : [] }; },
  };
  return new Proxy(own, { get: (t, k) => (k in t ? t[k] : typeof w.standards[k] === "function" ? w.standards[k].bind(w.standards) : w.standards[k]) });
}

/* ---- the world ---- */

/** A world: calculations over the real modules it uses, on one host. @param {WorldOpts} [opts] @returns {World} */
export function world(opts) { return makeWorld(opts); }

/** The world `world` answers. @param {WorldOpts} [opts] */
function makeWorld({ now = NOW, construct = true, profiles = [PROFILE], evidence = true } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now, ms: Date.parse(now) };
  const ev = evidence ? bucket() : null;
  const record = recordOf(host, { evidence: ev, evidencePrefix: "" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  promotion.registerFact("citedBy", "connections", () => []);
  promotion.registerFact("caseMember", "publication", () => false);
  /** @type {ExtractionStore} */
  const ex = { readings: {}, units: {} };
  const extraction = {
    /** @param {string} s */
    readingOf: (s) => (ex.readings[s] ? { reading: { page_boxes: null, ...(ex.readings[s].reading || {}) }, chain: null, pageCount: 3, textContainer: null, captureFormat: null, ...ex.readings[s] } : null),
    /** @param {string} s @returns {UnitsStub} */
    unitsOf: (s) => ex.units[s] || { units: [], state: null },
    capturesReadFor: () => [],
    /* G41: the ranged cells of a held sheet, answered by `ex.cellsOf` when a test sets one (the real extraction's), else none */
    /** @param {[captureSha: SqlValue | undefined, sheet: string, range: CellsRange]} a */
    cellsOf: (...a) => (ex.cellsOf ? ex.cellsOf(...a) : undefined),
    onReading: () => ({ ok: true }),
  };
  const content = contentOf(host, { record, membership, extraction: unstated(extraction), now: () => clock.now });
  /* content states its provenance as the part it reads; the instance is the host's own, which provenanceOf answers (K61) */
  const prov = provenanceOf(host);
  if (prov !== content.provenance) throw new Error("fixture: content's provenance is not the host's");
  prov.migrate();
  content.migrate();
  /* retrieval, real (K1593), built before any document is promoted so its projection follows every promotion */
  const obs = observationLogOf(host);
  if (typeof obs.migrate === "function") obs.migrate();
  const retrieval = retrievalOf(host, { record, membership, promotion, extraction: unstated(extraction) });
  if (typeof retrieval.migrate === "function") retrieval.migrate();
  if (profiles !== null) record.setSetting("jurisdiction_profiles", profiles, "admin");
  /* entities, events and standards are the real modules (merged, K1576, K1578); the rest are providers until their merges. */
  const entities = entitiesOf(host, { record, membership, provenance: prov });
  if (typeof entities.migrate === "function") entities.migrate();
  const events = eventsOf(host, { record, membership, provenance: prov, extraction: unstated(extraction), content, entities, now: () => clock.now });
  if (typeof events.migrate === "function") events.migrate();
  const standards = standardsOf(host, { record, membership, promotion, content, events, now: () => clock.now });
  /* money, real (K1580), reached by calculations through a port that records each write it asks for (R13, R14). */
  const realMoney = moneyOf(host, { record, membership, entities: unstated(entities), provenance: prov, events: unstated(events), now: () => clock.now,
    calculations: { bindingOf: (k) => (c ? c.bindingOf(k) : null) } });
  if (typeof realMoney.migrate === "function") realMoney.migrate();
  /** @type {IngestFact[]} the facts calculations asked money to write (its R14) */
  const calls = [];
  const money = {
    real: realMoney, calls,
    /** @param {IngestFact} f */
    recordFact: (f) => { calls.push(f); return realMoney.recordFact(f); },
    /** @param {{ factId?: unknown, viewer?: unknown }} a */
    readFact: (a) => realMoney.readFact(a),
    /** @param {{ factIds?: unknown, viewer?: unknown }} a */
    summable: (a) => realMoney.summable(a),
    /** @param {unknown} m @param {unknown} fn */
    onFactChanged: (m, fn) => realMoney.onFactChanged(m, fn),
    /** @param {{ factId?: unknown, reason?: unknown, by?: unknown }} a */
    withdrawFact: (a) => realMoney.withdrawFact(a),
    /** @param {unknown} k @param {unknown} open */
    markIngest: (k, open) => realMoney.markIngest(k, open),
    /** @param {{ role?: unknown, value?: unknown }} a */
    checkConstant: (a) => realMoney.checkConstant(a),
    /** @param {{ table?: unknown, row?: unknown, binding?: unknown, viewer?: unknown }} a */
    factBySource: (a) => realMoney.factBySource(a),
  };
  const duties = dutiesOf(host, { record, membership, entities, standards, events, money: realMoney, provenance: prov, content, now: () => clock.now });
  if (typeof duties.migrate === "function") duties.migrate();
  const lines = linesOf(host, { record, provenance: prov, content, entities: unstated(entities), events });
  if (typeof lines.migrate === "function") lines.migrate();
  const people = peopleOf(host, { record, membership, entities, provenance: prov, content, events, money: realMoney, duties, lines });
  if (typeof people.migrate === "function") people.migrate();
  const progressions = progressionsProvider();
  const deps = { record, membership, content, provenance: prov, money, entities, standards, retrieval, duties, people, events,
    progressions, now: () => clock.now, clock: () => clock.ms };
  /** @param {CalculationsDeps} [extra] */
  const build = (extra = {}) => calculationsOf(host, { ...deps, ...extra });
  /** @type {Calculations | null} */
  let c = construct ? build() : null;
  let n = 0;
  /** @type {Map<string, string>} */
  const held = new Map();
  /** @type {Parties | null} */
  let parties = null;
  const w = {
    st, host, record, membership, promotion, prov, content, clock, ex, ev, build,
    /** The instance the world holds: the constructed one, or the one a test sets; a world made with `construct: false`
     *  holds none until a test sets one (no test reads it before). @returns {Calculations} */
    get c() {
      if (c === null) throw new Error("fixture: the world was made with construct: false; the test sets w.c from build()");
      return c;
    },
    /** @param {Calculations} v */
    set c(v) { c = v; },
    money, entities, standards, retrieval, duties, people, events, progressions, lines,
    /** @param {string} q @param {...unknown} a @returns {PlainRow[]} */
    rows: (q, ...a) => st.rows(q, ...a),
    /** The rows of table `t`. @param {string} t @returns {number} */
    count: (t) => /** @type {[{ n: number }]} COUNT answers one row, its count a whole number (the fixture's own database) */ (st.rows(`SELECT COUNT(*) AS n FROM ${t}`))[0].n,
    /** @returns {{ [table: string]: PlainRow[] }} */
    snapshot() {
      /** @type {{ [table: string]: PlainRow[] }} */
      const out = {};
      for (const { name } of /** @type {{ name: string }[]} sqlite_master's names, text */ (st.rows(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`)))
        out[name] = st.rows(`SELECT * FROM ${name}`);
      return out;
    },
    /** @param {string} id @param {MemberArgs} [args] */
    member(id, { role = "member", status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role, status);
    },
    /** A captured document holding `bytes`, filed in `project` when given; its capture recorded as fetched directly
     *  when `direct` (capture grade B, provenance R24). @param {string} bytes @param {DocumentOpts} [opts] @returns {Captured} */
    document(bytes, { project = null, direct = true, title = null } = {}) {
      const name = `doc${++n}`;
      const capSha = sha(bytes), id = `INFO-2026-${String(n).padStart(4, "0")}-${name}`;
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${n}`, author: V("bob"),
        files: [{ path: "bundle.md", text: infoMd(id, project, title) }, Buffer.byteLength(bytes) > 400000 ? { path: `snapshots/${name}.csv`, blobSha: capSha, bytes: Buffer.byteLength(bytes) } : { path: `snapshots/${name}.csv`, text: bytes },
                { path: "data/provenance.json", text: JSON.stringify({ documents: [provDoc(`snapshots/${name}.csv`, capSha, bytes)] }) }],
        meta: { object_type: "information", ...(project ? { project } : {}) },
        register: [{ sha256: capSha, path: `snapshots/${name}.csv`, encoding: "utf8", bytes: Buffer.byteLength(bytes) }] });
      if (!r.ok) throw new Error(`fixture document refused: ${JSON.stringify(r).slice(0, 400)}`);
      ex.readings[capSha] = { pageCount: 3 };
      if (direct) prov.recordReceipt({ address: `https://example.org/${name}`, addressNorm: `example.org/${name}`, captureSha: capSha, retrieved: "2026-09-01T00:00:00Z" });
      return { bundleId: id, capSha };
    },
    /** A CSV captured as a document, its bytes in the evidence store, cited whole: the content id.
     *  @param {string} text @param {DocumentOpts} [opts] @returns {string} */
    csv(text, opts = {}) {
      const k = `${opts.project || ""}\u0000${text}`;
      const got = held.get(k);
      if (got !== undefined) return got;
      const d = w.document(text, opts);
      if (ev) ev.m.set(d.capSha, new TextEncoder().encode(text));
      const m = content.mint({ bundleId: d.bundleId, captureSha: d.capSha, extent: { kind: "document" }, mintedBy: V("bob") });
      if (!m.ok) throw new Error(`fixture mint refused: ${JSON.stringify(m).slice(0, 400)}`);
      held.set(k, m.content_id);
      return m.content_id;
    },
    /** A passage stating `text` (a member's typing over page 0 of a fresh document): its content id.
     *  @param {string} text @param {DocumentOpts} [opts] @returns {string} */
    passage(text, opts = {}) {
      const d = w.document(`a document stating ${text} ${++n}`, opts);
      const t = content.transcribe({ bundleId: d.bundleId, extent: { kind: "pdf-page", page: 0 }, text, transcriber: V("bob"), viewer: V("bob") });
      if (!t.ok) throw new Error(`fixture transcription refused: ${JSON.stringify(t).slice(0, 400)}`);
      return t.content_id;
    },
    /** A workbook range: a capture whose reading holds typed cells for sheet `S`, cited as `range`.
     *  @param {SheetCell[]} cells @param {string} range @param {DocumentOpts} [opts] @returns {string} */
    sheet(cells, range, opts = {}) {
      const d = w.document(`workbook ${++n}`, opts);
      ex.readings[d.capSha] = { pageCount: 1, chain: SHEET_CHAIN, textContainer: { sheets: ["S"] }, reading: { cells: { S: cells } } };
      const m = content.mint({ bundleId: d.bundleId, captureSha: d.capSha, extent: { kind: "sheet-range", sheet: "S", range }, mintedBy: V("bob") });
      if (!m.ok) throw new Error(`fixture sheet mint refused: ${JSON.stringify(m).slice(0, 400)}`);
      return m.content_id;
    },
    /** A money fact recorded by bob through the real money module (its R1), over the test's defaults, its source a
     *  passage of a fresh document (filed in a project only `visibleTo`'s members may see, when given): its id.
     *  @param {FactArgs} [fields] @returns {string} */
    fact(fields = {}) {
      if (!parties) parties = { from: w.entity("The Treasury", "office"), to: w.entity("Harbour Supply", "institution") };
      const { visibleTo, ...rest } = fields;
      const project = Array.isArray(visibleTo) ? w.project("Private ledger", visibleTo[0].replace(/^member:/, "")) : null;
      const d = w.document(`a ledger page ${++n}`, project ? { project } : {});
      const amount = String(rest.amount ?? "100");
      /** @type {{ period?: FactPeriod, [field: string]: Given }} */
      const f = { amount, as_read: `$${amount}`, currency: "USD", sign: "+", precision: "exact", kind: "payment", phase: "actual", stage: "paid",
        basis: "cash", period: { from: "2025-07-01", to: "2026-06-30", precision: "day" }, from: { entity: parties.from }, to: { entity: parties.to },
        source: { capture_sha: d.capSha, extent: { kind: "document" } }, by: V("bob"), ...rest };
      for (const k of Object.keys(f)) if (f[k] === undefined) delete f[k];
      if (f.period && !f.period.precision) f.period = { ...f.period, precision: "day" };
      if (f.period && !f.period.zone && profiles === null) f.period = { ...f.period, zone: "UTC" };   /* no profile gives a zone */
      const r = realMoney.recordFact(f);
      if (!r.ok) throw new Error(`fixture money fact refused: ${JSON.stringify(r).slice(0, 300)}`);
      return r.fact_id;
    },
    /** The payer and payee the default facts name. @returns {Parties} */
    parties() { if (!parties) w.fact({}); if (!parties) throw new Error("fixture: the default fact named no parties"); return parties; },
    /** An obligation declared by bob (duties R3): owed by `obligor`, triggered on `trigger`, due on `due` (a commitment),
     *  held as measured practice; filed in `project` when given (its sight). Its id and its one occurrence's key.
     *  @param {DutyArgs} [args] @returns {DutyMade} */
    duty({ obligor, trigger = "2026-01-05", due = "2026-01-10", project = null, arising_in = null } = {}) {
      const r = unstated(duties).declare({ modality: "duty", obligor, performance: { act: "post the minutes" },
        source: { kind: "practice", statement: "the clerk posts the minutes within five days, as measured" },
        trigger: { kind: "date", date: trigger }, time: { basis: "commitment", date: due, citation: "the clerk's stated practice" },
        ...(project ? { project } : {}), ...(arising_in ? { arising_in } : {}), clause: "the practice as measured", by: V(project ? "alice" : "bob") });
      if (!r.ok) throw new Error(`fixture duty refused: ${JSON.stringify(r).slice(0, 400)}`);
      const o = duties.occurrencesOf({ dutyId: r.duty_id, asOf: "2026-06-01T00:00:00Z", viewer: "class:daemon" });
      if (!o.ok || !o.occurrences.length) throw new Error(`fixture occurrence missing: ${JSON.stringify(o).slice(0, 400)}`);
      return { dutyId: r.duty_id, key: o.occurrences[0]?.key };
    },
    /** A recorded transition of an occurrence (duties R13), as a member records it.
     *  @param {DutyMade} d @param {string} state @param {string} asOf */
    transition(d, state, asOf) {
      const r = duties.recordTransition({ dutyId: d.dutyId, occurrenceKey: d.key, state, asOf, cause: "as the minutes show", by: V("alice") });
      if (!r.ok) throw new Error(`fixture transition refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r;
    },
    /** A standard declared by bob (standards R1) over a fresh passage, in force over `period`: its id.
     *  @param {HeldPeriod} period @returns {string} */
    standard(period) {
      const r = standards.standardDeclare({ cite: `Test Bylaw § ${++n}`, kind: "ordinance", issuer: "The Selectboard", text: [w.passage(`bylaw ${n}`)],
        period, reason: "the team holds the town to its own bylaw", author: V("bob"), viewer: V("bob") });
      if (!r.ok) throw new Error(`fixture standard refused: ${JSON.stringify(r).slice(0, 300)}`);
      return r.id;
    },
    /** A registered person holding the profile's person identifier `id` (entities R43): its entity id.
     *  @param {string} label @param {string | null} [id] @returns {string} */
    person(label, id = null) {
      const e = unstated(entities).createEntity({ kind: "person", label, note: "a subject the test registers", declaredBy: V("bob") });
      if (!e.ok) throw new Error(`fixture entity refused: ${JSON.stringify(e).slice(0, 300)}`);
      if (id) {
        const r = entities.addIdentifier({ entityId: e.entity_id, scheme: "ellery_person", id, basis: "the minutes' roll", by: V("bob") });
        if (!r.ok) throw new Error(`fixture identifier refused: ${JSON.stringify(r).slice(0, 300)}`);
      }
      return e.entity_id;
    },
    /** A registered entity of another kind (an office, a body): its entity id.
     *  @param {string} label @param {string} [kind] @returns {string} */
    entity(label, kind = "office") {
      const proceeding = kind === "proceeding"
        ? { forum: w.entity(`${label}, its forum`, "institution"), kind: "commitment_suit", number: `MC-26-${String(1000 + ++n).slice(-4)}` } : undefined;
      const e = unstated(entities).createEntity({ kind, label, note: "a subject the test registers", declaredBy: V("bob"), ...(proceeding ? { proceeding } : {}) });
      if (!e.ok) throw new Error(`fixture entity refused: ${JSON.stringify(e).slice(0, 300)}`);
      return e.entity_id;
    },
    /** An event (events R6) attested by a dated fact of a fresh captured document, dated `value`: its event id.
     *  @param {string} kind @param {string} value @param {{ concerns?: string[], dkind?: string }} [opts] @returns {EventMade} */
    event(kind, value, { concerns = [], dkind = "meeting" } = {}) {
      const d = w.document(`an event document ${++n}`);
      const f = events.recordDatedFact({ captureSha: d.capSha, extent: { kind: "document" }, kind: dkind, value, method: "read by a member", by: V("bob") });
      if (!f.ok) throw new Error(`fixture dated fact refused: ${JSON.stringify(f).slice(0, 300)}`);
      const e = events.createEvent({ kind, attestations: [{ datedFactId: f.dated_fact.dated_fact_id }], concerns, by: V("bob") });
      if (!e.ok) throw new Error(`fixture event refused: ${JSON.stringify(e).slice(0, 300)}`);
      return { eventId: e.event_id, capSha: d.capSha };
    },
    /** `inner` held within `outer` (events R19), attested by inner's document. @param {EventMade} inner @param {EventMade} outer */
    within(inner, outer) {
      const r = events.relate({ from: inner.eventId, to: outer.eventId, kind: "within", attestation: { captureSha: inner.capSha, extent: { kind: "document" } }, by: V("bob") });
      if (!r.ok) throw new Error(`fixture relation refused: ${JSON.stringify(r).slice(0, 300)}`);
      return r;
    },
    /** A project owned by `owner`: its bundle id. @param {string} title @param {string} owner @returns {string} */
    project(title, owner) {
      const r = promotion.promote({ base: null, snapKey: `p${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title) }], meta: { object_type: "project" } });
      if (!r.ok) throw new Error(`fixture project refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.bundleId;
    },
    /** A table declared by bob over a CSV source.
     *  @param {string} text @param {readonly FieldSpec[]} fields @param {DeclareTableArgs} [extra] @param {DocumentOpts} [opts]
     *  @returns {Promise<TableDeclared>} */
    async table(text, fields, extra = {}, opts = {}) {
      const source = w.csv(text, opts);
      const header = fields.map((f) => f.name);
      const r = await w.c.declareTable({ source, schema: { fields }, header, by: V("bob"), ...extra });
      if (!r.ok) throw new Error(`fixture table refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r;
    },
  };
  return w;
}

/** bob and carol members, alice an administrator. @param {WorldOpts} [opts] @returns {World} */
export function seeded(opts) {
  const w = world(opts);
  w.member("alice", { role: "admin" });
  w.member("bob");
  w.member("carol");
  return w;
}

/** A saved-query form (query-language R30) over titles holding `word`, as retrieval's runSaved takes one. */
/** @param {string} word @returns {{ v: number, q: string }} */
export const saved = (word) => ({ v: 1, q: `title:${word}` });

/** A recipe in calc-grammar's grammar over one table input `t`. */
/** @param {readonly GivenRecord[]} steps @param {string} output @param {readonly GivenRecord[]} [inputs]
 *  @returns {{ method: string, inputs: readonly GivenRecord[], steps: readonly GivenRecord[], output: string }} */
export const R = (steps, output, inputs = [{ name: "t", kind: "table" }]) => ({ method: "bio-calc/1", inputs, steps, output });

/** @param {string} id @param {string | null} project @param {string | null} title @returns {string} */
function infoMd(id, project, title) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "${title || `Document ${id}`}"`,
          "current_state: collected", "prior_state: null", ...(project ? [`project: ${project}`] : []), `created: "2026-09-27T00:00:00Z"`,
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
