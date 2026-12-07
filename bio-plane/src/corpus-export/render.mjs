/* corpus-export — the renderings in open standards (requirements: `build/requirements/corpus-export.md` R10; scope §1
 * EVENTS, PEOPLE, MONEY; B §(d)).
 *
 * WHAT IS RENDERED. Only rows R7 would carry to the viewer: a table whose owner declared it `export: "yes"` (never one
 * declared `never` or `admin-only`, J1 (4)), and of its rows only those the viewer may see. Sight is each owner's: an
 * event, a line and a money fact are read through their owners' viewer reads (`events.readEvent`, `lines.readLine`,
 * `money.readFact`), so a row the owner withholds from the viewer is never rendered; the registry of entities is
 * group-wide (entities R49) and reaches any viewer `membership`'s rule admits; a person fact is seen when its citing
 * capture's bundle is (`membership.viewerPredicate` over provenance's `register`). An absent or unknown viewer sees
 * nothing (fail closed). Withdrawn rows are not rendered.
 *
 * WHAT IS NEVER RENDERED. A field the record does not hold (it is omitted, never filled or defaulted); a home address,
 * a phone number or any contact (K1485: person facts of kinds `address`, `contact` and `locality` are never read); a
 * `never` table; a row the viewer may not see. A rendering adds no fact: every item carries the record id it renders
 * (`record_id`) and its citation (`citation`).
 *
 * THE STANDARDS, pinned (J1 (5)):
 *   ftm-event, ftm-people, ftm   FollowTheMoney schema 3.x entity JSON, `{id, schema, properties}` (values as lists)
 *   ocel2                        OCEL 2.0 JSON (`objectTypes`, `eventTypes`, `objects`, `events`)
 *   popolo                       Popolo JSON (persons, organizations, posts, memberships)
 *   ocds                         OCDS 1.1 release package
 *   fdp                          Frictionless Fiscal Data Package v1 (`datapackage.json`, the rows inline)
 *
 * PARTS (R14; fix round 6 G22, K4571). One rendering reads at most RENDER_MAX records of each source. A source that holds
 * more is continued by part: part n (1-based, the cursor) reads that source's records RENDER_MAX*(n-1) to RENDER_MAX*n in
 * id order, and the answer names the next part. The body an outside party receives states the cut itself, in a note field
 * (`partNote`): `description` in a Data Package, where the standard has one, otherwise a top-level `note`. A reference
 * from an item to a record that sits in another part is by id and is resolved by id, so a part never drops an item whose
 * partner is elsewhere; a record an item merely names (an entity a participant is) may also be rendered in the parts that
 * name it, and two entries with one id are one entity. */
import { viewerPredicate } from "../membership/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { SqlHandle, SqlValue, Row, RecordCore } from '../record-core/index.mjs' */
/** @import { ViewerGate } from '../membership/index.mjs' */
/** @import { Entities, EntityView } from '../entities/index.mjs' */
/** @import { Events } from '../events/index.mjs' */
/** @import { Lines } from '../lines/index.mjs' */
/** @import { Money, PartyRead } from '../money/index.mjs' */

/** R10: entities' service, an instance or a function answering it on first use. @typedef {Entities | (() => Entities) | null | undefined} EntitiesDep */
/** R10: events' service, an instance or a function answering it on first use. @typedef {Events | (() => Events) | null | undefined} EventsDep */
/** R10: lines' service, an instance or a function answering it on first use. @typedef {Lines | (() => Lines) | null | undefined} LinesDep */
/** R10: money's service, an instance or a function answering it on first use. @typedef {Money | (() => Money) | null | undefined} MoneyDep */
/**
 * R10: what a rendering reads through: the store's SQL, record-core's declarations and the owners' services.
 * @typedef {{readonly sql: SqlHandle, readonly record: RecordCore | null | undefined, readonly entities?: EntitiesDep,
 *   readonly events?: EventsDep, readonly lines?: LinesDep, readonly money?: MoneyDep}} RenderDeps
 */
/** A list, read element by element. @typedef {ReadonlyArray<unknown>} List */
/** A standard's properties: each name with the values held, as text. @typedef {{[name: string]: string[]}} Props */
/** FollowTheMoney entity JSON (`ftm-event`, `ftm-people`, `ftm`). @typedef {Noted & {entities: FtmItem[]}} FtmBody */
/** One OCEL 2.0 event. @typedef {{id: unknown, type: unknown, time?: unknown, attributes: Array<{name: string, value: unknown}>, relationships: Array<{objectId: unknown, qualifier: unknown}>, record_id: unknown, citation: unknown}} Ocel2Event */
/** One OCEL 2.0 object. @typedef {{id: string, type: string, attributes: Array<{name: string, time: string | null, value: string}>, relationships: unknown[], record_id: string, citation: unknown}} Ocel2Object */
/** An OCEL 2.0 object or event type. @typedef {{name: unknown, attributes: Array<{name: string, type: string}>}} Ocel2Type */
/** OCEL 2.0 JSON. @typedef {Noted & {objectTypes: Ocel2Type[], eventTypes: Ocel2Type[], objects: Ocel2Object[], events: Ocel2Event[]}} Ocel2Body */
/** Popolo JSON. @typedef {Noted & {persons: HeldItem[], organizations: HeldItem[], posts: HeldItem[], memberships: HeldItem[]}} PopoloBody */
/** An OCDS 1.1 release package. @typedef {Noted & {version: string, publishedDate: unknown, releases: HeldItem[]}} OcdsBody */
/** A Data Package dimension. @typedef {{attributes: {[name: string]: {source: string}}, primaryKey: string, dimensionType?: string}} FdpDimension */
/** The Data Package's one resource, its rows inline. @typedef {{name: string, profile: string, data: HeldItem[], schema: {fields: Array<{name: string, type: string}>, primaryKey: string[]}}} FdpResource */
/** A Fiscal Data Package v1. @typedef {Noted & {profile: string, name: string, resources: [FdpResource], model: {measures: {amount: {source: string, currency?: unknown}}, dimensions: {[name: string]: FdpDimension}}}} FdpBody */
/** One part of a rendering, in one of the standards. @typedef {FtmBody | Ocel2Body | PopoloBody | OcdsBody | FdpBody} Body */
/** A person fact as this module's own SQL reads it (`person_facts`, kinds name, birth and death). @typedef {{fact_id: string, person: string, kind: string, value: string, capture_sha: string | null, extent_json: string | null}} PersonFactRow */
/** A person fact as a rendering reads it: its row, with its extent parsed. @typedef {PersonFactRow & {extent: unknown}} PersonFact */
/** Where an envelope states a part's cut: a Data Package's own `description`, any other envelope's top-level `note`. @typedef {{note?: string, description?: string}} Noted */
/** An item a standard's envelope lists, its fields only those held. @typedef {{[field: string]: unknown}} HeldItem */
/** One FollowTheMoney entity. @typedef {{id: SqlValue | undefined, schema: string, record_id: SqlValue | undefined, citation: unknown, properties: Props, person_facts?: string[]}} FtmItem */

/** A rendering's standard, by name. @typedef {"ftm-event" | "ocel2" | "popolo" | "ftm-people" | "ftm" | "ocds" | "fdp"} Format */
/** @type {ReadonlyArray<Format>} */
export const FORMATS = Object.freeze(["ftm-event", "ocel2", "popolo", "ftm-people", "ftm", "ocds", "fdp"]);
/** @type {Readonly<Record<Format, string>>} */
export const STANDARDS = Object.freeze({
  "ftm-event": "FollowTheMoney 3.x (Event)", ocel2: "OCEL 2.0 JSON", popolo: "Popolo JSON",
  "ftm-people": word("corpus-export.ftm_people"), ftm: "FollowTheMoney 3.x (Payment)",
  ocds: "OCDS 1.1 release package", fdp: word("corpus-export.fdp"),
});
/** The most records of one source one part of a rendering reads; past it the rendering is continued by part. */
export const RENDER_MAX = 5000;

/** @type {ReadonlySet<unknown>} */
const ORG_KINDS = new Set(["institution", "body", "movement"]);
/* The person-fact kinds a rendering may read; address, contact and locality are never read (K1485). */
const PERSON_FACT_KINDS = new Set(["name", "birth", "death"]);
/** @param {unknown} s @returns {unknown} */
const parse = (s) => { try { return typeof s === "string" ? JSON.parse(s) : s ?? null; } catch { return null; } };
/** @param {unknown} iso @returns {string | null} */
const day = (iso) => (typeof iso === "string" && iso.length >= 10 ? iso.slice(0, 10) : null);
/** @param {unknown} x @returns {x is List} */
function isList(x) { return Array.isArray(x); }
/** An object read field by field; a field it does not hold reads as undefined. @typedef {{readonly [field: string]: unknown}} Fields */
/** @param {unknown} x @returns {x is Fields} */
function isFields(x) { return typeof x === "object" && x !== null; }
/* A member of a value as the language reads it: undefined where the value holds none, and reading one of null or
   undefined throws, as the language does. */
/** @param {unknown} v @param {string} name @returns {unknown} */
function member(v, name) {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${name}')`);
  return isFields(v) ? v[name] : undefined;
}
/* A properties object with only the values held: every list empty or of nulls is left out. */
/** @template V @param {Record<string, V>} o @returns {Props} */
function props(o) {
  /** @type {Props} */
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    /** @type {List} */
    const all = isList(v) ? v : [v];
    const list = all.filter((x) => x !== null && x !== undefined && x !== "");
    if (list.length) out[k] = list.map(String);
  }
  return out;
}
/* An object with only the fields held. */
/** @template V @param {{[field: string]: V}} o @returns {{[field: string]: V}} */
function held(o) {
  /** @type {{[field: string]: V}} */
  const out = {};
  for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined && v !== "" && !(isList(v) && !v.length)) out[k] = v;
  return out;
}

/** The rows a rendering may read, for one viewer. `deps`: `sql`, `record`, and the owners' services (each an instance
 *  or a function answering it): `entities`, `events`, `lines`, `money`. */
export class RenderSource {
  /** @param {RenderDeps} deps @param {unknown} viewer @param {number} [part] */
  constructor({ sql, record, entities, events, lines, money }, viewer, part = 1) {
    /** @type {SqlHandle} */
    this.sql = sql;
    /** @type {number} */
    this.part = part;
    /** @type {unknown} */
    this.viewer = viewer;
    /** @type {ViewerGate} */
    this.gate = viewerPredicate(viewer);
    /** @type {boolean} */
    this.sees = this.gate.scope !== "DENY";
    const declared = record && typeof record.declaredTables === "function" ? record.declaredTables() : [];
    /** @type {Set<string>} */
    this.yes = new Set(declared.filter((d) => d.export === "yes").map((d) => d.name));
    /** @type {{entities: EntitiesDep, events: EventsDep, lines: LinesDep, money: MoneyDep}} */
    this.dep = { entities, events, lines, money };
    /** @type {boolean} */
    this.more = false;
    /** @type {Map<string, unknown>} */
    this.memo = new Map([]);
  }

  /* Each owner's service: the instance, or the function's answer, kept on first use. */
  /** @returns {Entities | null | undefined} */
  #entities() {
    const d = this.dep.entities;
    return typeof d === "function" ? (this.dep.entities = d()) : d;
  }
  /** @returns {Events | null | undefined} */
  #events() {
    const d = this.dep.events;
    return typeof d === "function" ? (this.dep.events = d()) : d;
  }
  /** @returns {Lines | null | undefined} */
  #lines() {
    const d = this.dep.lines;
    return typeof d === "function" ? (this.dep.lines = d()) : d;
  }
  /** @returns {Money | null | undefined} */
  #money() {
    const d = this.dep.money;
    return typeof d === "function" ? (this.dep.money = d()) : d;
  }
  /* What `make` answers for `k`, made once and kept. */
  /** @template T @param {string} k @param {() => T} make @returns {T} */
  #remember(k, make) {
    if (!this.memo.has(k)) this.memo.set(k, make());
    return /** @type {T} */ (this.memo.get(k));
  }
  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { try { return [...this.sql.exec(q, ...a)]; } catch { return []; } }
  /* Rows of a table whose columns this module's own SQL names, read as those columns. */
  /** @template {Row} T @param {string} q @param {...unknown} a @returns {ReadonlyArray<T>} */
  #own(q, ...a) { return /** @type {ReadonlyArray<T>} */ (/** @type {ReadonlyArray<Row>} */ (this.#rows(q, ...a))); }
  /* The ids of a contract table, in id order: this part's RENDER_MAX of them, `more` set when the source holds beyond. */
  /** @param {string} table @param {string} column @param {string} [where] @returns {Array<SqlValue | undefined>} */
  #ids(table, column, where = "") {
    if (!this.sees || !this.yes.has(table)) return [];
    const got = this.#rows(`SELECT ${column} AS id FROM ${table} ${where} ORDER BY ${column} LIMIT ? OFFSET ?`, RENDER_MAX + 1, (this.part - 1) * RENDER_MAX);
    if (got.length > RENDER_MAX) { this.more = true; got.splice(RENDER_MAX); }
    return got.map((r) => r.id);
  }

  /** Whether the viewer may see the bundle a capture is registered in (any of them). */
  /** @param {unknown} sha @returns {boolean} */
  seesCapture(sha) {
    if (!this.sees || typeof sha !== "string") return false;
    const k = `c:${sha}`;
    return this.#remember(k, () => this.#rows(`SELECT 1 AS ok FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id
                                   WHERE r.capture_sha = ? AND (${this.gate.sql}) LIMIT 1`, sha, ...this.gate.args).length > 0);
  }

  /** An entity of the registry (group-wide), or null. */
  /** @param {unknown} id @returns {EntityView | null} */
  entity(id) {
    if (!this.sees || !this.yes.has("entities") || typeof id !== "string") return null;
    const k = `e:${id}`;
    return this.#remember(k, () => {
      const svc = this.#entities();
      const r = svc && typeof svc.readEntity === "function" ? svc.readEntity({ entityId: id }) : null;
      return r && r.ok && r.found ? r.entity : null;
    });
  }
  /** @param {ReadonlySet<unknown> | null} [kinds] */
  entities(kinds = null) {
    const ids = this.#ids("entities", "entity_id");
    return ids.map((id) => this.entity(id)).filter((e) => e !== null).filter((e) => !kinds || kinds.has(e.kind));
  }

  events() {
    const svc = this.#events();
    if (!svc) return [];
    /** @type {Set<string>} */
    const seen = new Set([]);
    /* each id read in turn; an event read twice (by an alias) is kept once, at its first place */
    return this.#ids("events", "event_id").map((id) => {
      const r = svc.readEvent({ eventId: id, viewer: this.viewer });
      return r && r.ok && "event" in r && r.found ? r.event : null;
    }).filter((e) => e != null).filter((e) => { if (seen.has(e.event_id)) return false; seen.add(e.event_id); return true; });
  }
  /** @param {ReadonlySet<unknown> | null} [kinds] */
  lines(kinds = null) {
    const svc = this.#lines();
    if (!svc) return [];
    return this.#ids("lines", "line_id").map((id) => svc.readLine({ lineId: id, viewer: this.viewer }))
      .map((r) => (r && r.ok && r.found ? r.line : null))
      .filter((l) => l != null).filter((l) => !l.withdrawn && (!kinds || kinds.has(l.kind)));
  }
  /** The live lines of one kind leaving an entity, in id order, read by id from their owner: a membership in this part
   *  finds its post's organization whichever part that line sits in. */
  /** @param {unknown} id @param {string} kind */
  linesFrom(id, kind) {
    const k = `l:${kind}:${id}`;
    return this.#remember(k, () => {
      const svc = this.sees && this.yes.has("lines") ? this.#lines() : null;
      const r = svc ? svc.linesOf({ entity: id, kinds: [kind], direction: "from", limit: 1000, viewer: this.viewer }) : null;
      return r && r.ok ? r.lines.filter((l) => !l.withdrawn).sort((a, b) => {
        /* lines states a line's id as a SQL value; it is the line's text id */
        const x = /** @type {string} */ (a.line_id), y = /** @type {string} */ (b.line_id);
        return x < y ? -1 : x > y ? 1 : 0;
      }) : [];
    });
  }
  facts() {
    const svc = this.#money();
    if (!svc) return [];
    return this.#ids("money_facts", "fact_id").map((id) => svc.readFact({ factId: id, viewer: this.viewer }))
      .map((r) => (r && r.ok && r.found ? r.fact : null)).filter((f) => f != null).filter((f) => !f.withdrawn);
  }
  /** Person facts of kinds name, birth and death, not withdrawn, of the given persons, whose citing capture the viewer may
   *  see: every such fact of each person, read by person, so a person in this part is never rendered without a fact that
   *  another part's cut would have held. */
  /** @param {ReadonlyArray<EntityView>} persons */
  personFacts(persons) {
    if (!this.sees || !this.yes.has("person_facts")) return [];
    const ids = persons.map((e) => e.entity_id);
    /** @type {PersonFactRow[]} */
    const got = [];
    for (let i = 0; i < ids.length; i += 50) {
      const chunk = ids.slice(i, i + 50);
      /** @type {ReadonlyArray<PersonFactRow>} */
      const rows = this.#own(`SELECT fact_id, person, kind, value, capture_sha, extent_json FROM person_facts
                              WHERE withdrawn_at IS NULL AND kind IN ('name', 'birth', 'death') AND person IN (${chunk.map(() => "?").join(", ")})`, ...chunk);
      got.push(...rows);
    }
    return got.sort((a, b) => (a.fact_id < b.fact_id ? -1 : a.fact_id > b.fact_id ? 1 : 0))
      .filter((f) => PERSON_FACT_KINDS.has(f.kind) && this.seesCapture(f.capture_sha))
      .map((f) => /** @type {PersonFact} */ ({ ...f, extent: parse(f.extent_json) }));
  }
}

/* ---- citations ---- */

/** @param {EntityView} e @returns {unknown} */
const entityCitation = (e) => ({ registry: "entities", declared_at: e.at });
/** @param {{readonly attestations: ReadonlyArray<{readonly capture_sha: unknown, readonly extent: unknown}>}} e @returns {unknown} */
function eventCitation(e) {
  return (e.attestations || []).map((a) => (a.capture_sha ? held({ capture_sha: a.capture_sha, extent: parse(a.extent) ?? a.extent ?? null })
                                                         : { testimony: word("events.text.member_testimony") }));
}
/** @param {{readonly citation: string, readonly basis: unknown}} l @returns {unknown} */
const lineCitation = (l) => held({ citation: l.citation, capture_sha: l.basis && (member(l.basis, "captureSha") || member(l.basis, "capture_sha")),
                                   extent: l.basis && member(l.basis, "extent") });
/** @param {{readonly citation: string, readonly source: {readonly capture_sha?: unknown, readonly extent?: unknown, readonly fact?: unknown}}} f @returns {unknown} */
const factCitation = (f) => held({ citation: f.citation, capture_sha: f.source && f.source.capture_sha, extent: f.source && f.source.extent,
                                   source_fact: f.source && f.source.fact });
/** @param {PersonFact} pf @returns {unknown} */
const personFactCitation = (pf) => held({ capture_sha: pf.capture_sha, extent: pf.extent });

/* ---- FollowTheMoney ---- */

/** @param {EntityView} e @returns {string} */
function ftmSchemaOf(e) {
  if (e.kind === "person") return "Person";
  if (ORG_KINDS.has(e.kind)) return e.sector === "government" ? "PublicBody" : e.sector === "company" ? "Company" : "Organization";
  if (e.kind === "office") return "Position";
  return "LegalEntity";
}
/** @param {EntityView} e @param {Record<string, unknown>} [extra] @returns {FtmItem} */
function ftmEntity(e, extra = {}) {
  const names = (e.aliases || []).filter((a) => !a.withdrawn).map((a) => a.alias);
  return { id: e.entity_id, schema: ftmSchemaOf(e), record_id: e.entity_id, citation: entityCitation(e),
           properties: props({ name: e.label, alias: names.filter((n) => n !== e.label), ...extra }) };
}
/* The registry entities a set of items names, each rendered once, in id order. */
/** @param {RenderSource} src @param {ReadonlyArray<unknown>} ids @param {(e: EntityView) => Record<string, unknown>} [extra] @returns {FtmItem[]} */
function referenced(src, ids, extra = () => ({})) {
  return [...new Set(ids.filter(Boolean))].sort().map((id) => src.entity(id)).filter((e) => e !== null).map((e) => ftmEntity(e, extra(e)));
}

/** @param {RenderSource} src @returns {FtmBody} */
function ftmEvent(src) {
  /** @type {FtmItem[]} */
  const items = [];
  /** @type {unknown[]} */
  const ids = [];
  for (const e of src.events()) {
    const parts = (e.participants || []).filter((p) => !p.superseded);
    /** @param {string} r */
    const role = (r) => parts.filter((p) => p.role === r).map((p) => p.entity_id);
    const when = e.when && typeof e.when === "object" ? e.when : null;
    const one = when && when.precision === "day" && when.value ? when.value : null;
    ids.push(...parts.map((p) => p.entity_id), ...(e.concerns || []).map((/** @type {unknown} */ c) => member(c, "id") || member(c, "end_id") || c));
    items.push({ id: e.event_id, schema: "Event", record_id: e.event_id, citation: eventCitation(e),
      properties: props({ summary: `${e.kind} (${e.status})`, date: one, startDate: one ? null : when && when.start,
        endDate: one ? null : when && when.end, location: e.where, organizer: role("organizer"),
        involved: parts.filter((p) => p.role !== "organizer").map((p) => p.entity_id) }) });
  }
  return { entities: [...items, ...referenced(src, ids)] };
}

/** @type {{[kind: string]: {schema: string, from: string, to: string}}} */
const FTM_LINE = {
  holds: { schema: "Occupancy", from: "holder", to: "post" },
  belongs_to: { schema: "Membership", from: "member", to: "organization" },
  related_to: { schema: "Family", from: "person", to: "relative" },
  associate_of: { schema: "Associate", from: "person", to: "associate" },
  owns_interest_in: { schema: "Ownership", from: "owner", to: "asset" },
};
/** @param {RenderSource} src @returns {FtmBody} */
function ftmPeople(src) {
  const persons = src.entities(new Set(["person"]));
  const facts = src.personFacts(persons);
  /** @type {Map<string, PersonFact[]>} */
  const byPerson = new Map([]);
  for (const f of facts) { const list = byPerson.get(f.person); if (list) list.push(f); else byPerson.set(f.person, [f]); }
  /** @type {FtmItem[]} */
  const items = persons.map((e) => {
    const fs = byPerson.get(e.entity_id) || [];
    /** @param {string} k */
    const of = (k) => fs.filter((f) => f.kind === k).map((f) => f.value);
    return { ...ftmEntity(e, { birthDate: of("birth"), deathDate: of("death"), alias: of("name") }),
             citation: [entityCitation(e), ...fs.map(personFactCitation)], person_facts: fs.map((f) => f.fact_id) };
  });
  /** @type {unknown[]} */
  const ids = [];
  for (const l of src.lines(new Set(Object.keys(FTM_LINE)))) {
    /* `src.lines` answered only lines of a kind FTM_LINE names */
    const m = /** @type {{schema: string, from: string, to: string}} */ (FTM_LINE[String(l.kind)]);
    ids.push(l.from, l.to);
    const v = l.valid || {};
    items.push({ id: l.line_id, schema: m.schema, record_id: l.line_id, citation: lineCitation(l),
      properties: props({ [m.from]: l.from, [m.to]: l.to, startDate: "from" in v ? v.from : undefined, endDate: "to" in v ? v.to : undefined,
                          role: l.capacity || l.role }) });
  }
  /** @type {Set<unknown>} */
  const have = new Set(persons.map((e) => e.entity_id));
  return { entities: [...items, ...referenced(src, ids.filter((id) => !have.has(id)))] };
}

/** @param {{readonly sign: string, readonly amount: unknown}} f */
const signed = (f) => (f.sign === "-" && f.amount ? `-${f.amount}` : f.amount);
/** @param {RenderSource} src @returns {FtmBody} */
function ftmMoney(src) {
  /** @type {FtmItem[]} */
  const items = [];
  /** @type {unknown[]} */
  const ids = [];
  for (const f of src.facts()) {
    const p = f.period || {};
    ids.push(f.from && f.from.entity, f.to && f.to.entity);
    items.push({ id: f.fact_id, schema: "Payment", record_id: f.fact_id, citation: factCitation(f),
      properties: props({ amount: signed(f), currency: f.currency, payer: f.from && f.from.entity, beneficiary: f.to && f.to.entity,
                          startDate: p.from, endDate: p.to, summary: [f.kind, f.phase, f.stage].filter(Boolean).join(" "),
                          programme: (f.codes || []).map((c) => `${c.scheme}:${c.code}`) }) });
  }
  return { entities: [...items, ...referenced(src, ids)] };
}

/* ---- OCEL 2.0 ---- */

/** @param {RenderSource} src @returns {Ocel2Body} */
function ocel2(src) {
  /** @type {Ocel2Event[]} */
  const events = [];
  /** @type {Set<unknown>} */
  const objectIds = new Set();
  /** @type {Map<unknown, boolean>} */
  const types = new Map([]);
  for (const e of src.events()) {
    const when = e.when && typeof e.when === "object" ? e.when : null;
    const rel = [...(e.participants || []).filter((p) => !p.superseded).map((p) => ({ objectId: p.entity_id, qualifier: p.role })),
                 ...(e.concerns || []).map((/** @type {unknown} */ c) => ({ objectId: member(c, "id") || member(c, "end_id") || c, qualifier: "concerns" }))]
      .filter((r) => typeof r.objectId === "string");
    rel.forEach((r) => objectIds.add(r.objectId));
    types.set(e.kind, true);
    events.push({ id: e.event_id, type: e.kind, ...(when && when.start ? { time: when.start } : undefined),
      attributes: [{ name: "status", value: e.status }, ...(when ? [{ name: "precision", value: when.precision }] : [])],
      relationships: rel, record_id: e.event_id, citation: eventCitation(e) });
  }
  const objects = [...objectIds].sort().map((id) => src.entity(id)).filter((o) => o !== null)
    .map((o) => ({ id: o.entity_id, type: o.kind, attributes: [{ name: "label", time: o.at, value: o.label }], relationships: [],
                   record_id: o.entity_id, citation: entityCitation(o) }));
  /* An event related to an object the viewer may not see keeps no relationship to it. */
  /** @type {Set<unknown>} */
  const kept = new Set(objects.map((o) => o.id));
  for (const e of events) e.relationships = e.relationships.filter((r) => kept.has(r.objectId));
  return {
    objectTypes: [...new Set(objects.map((o) => o.type))].sort().map((name) => ({ name, attributes: [{ name: "label", type: "string" }] })),
    eventTypes: [...types.keys()].sort().map((name) => ({ name, attributes: [{ name: "status", type: "string" }, { name: "precision", type: "string" }] })),
    objects, events,
  };
}

/* ---- Popolo ---- */

/** @param {RenderSource} src @returns {PopoloBody} */
function popolo(src) {
  const persons = src.entities(new Set(["person"]));
  const facts = src.personFacts(persons);
  const people = persons.map((e) => {
    const fs = facts.filter((f) => f.person === e.entity_id);
    /** @param {string} k */
    const one = (k) => fs.filter((f) => f.kind === k).map((f) => f.value)[0] ?? null;
    return held({ id: e.entity_id, name: e.label,
      other_names: [...(e.aliases || []).filter((a) => !a.withdrawn && a.alias !== e.label).map((a) => ({ name: a.alias })),
                    ...fs.filter((f) => f.kind === "name").map((f) => ({ name: f.value }))],
      birth_date: one("birth"), death_date: one("death"),
      identifiers: (e.identifiers || []).filter((i) => !i.withdrawn).map((i) => ({ scheme: i.scheme, identifier: i.id })),
      record_id: e.entity_id, citation: [entityCitation(e), ...fs.map(personFactCitation)] });
  });
  /* A post's organization (the last `post_in` line leaving it) and an organization's parent (the first `part_of`), read by id. */
  /** @param {unknown} post */
  const postOrg = (post) => src.linesFrom(post, "post_in").at(-1)?.to;
  const organizations = src.entities(ORG_KINDS).map((e) => held({ id: e.entity_id, name: e.label,
    classification: e.sector && e.sector !== "undetermined" ? e.sector : null,
    parent_id: src.linesFrom(e.entity_id, "part_of")[0]?.to ?? null,
    identifiers: (e.identifiers || []).filter((i) => !i.withdrawn).map((i) => ({ scheme: i.scheme, identifier: i.id })),
    record_id: e.entity_id, citation: entityCitation(e) }));
  const posts = src.entities(new Set(["office"])).map((e) => held({ id: e.entity_id, label: e.label,
    organization_id: postOrg(e.entity_id) ?? null, record_id: e.entity_id, citation: entityCitation(e) }));
  /* Who a membership names is looked up by id, not among this part's entities: its person, post or organization may sit in another part. */
  /** @param {unknown} id */
  const kindOf = (id) => src.entity(id)?.kind;
  /** @param {unknown} id */
  const isOrg = (id) => ORG_KINDS.has(kindOf(id));
  const memberships = src.lines(new Set(["holds", "belongs_to"])).filter((l) => kindOf(l.from) === "person").map((l) => {
    const v = l.valid || {};
    const post = l.kind === "holds" && kindOf(l.to) === "office" ? l.to : null;
    const org = l.kind === "belongs_to" || isOrg(l.to) ? (isOrg(l.to) ? l.to : null) : post ? postOrg(post) ?? null : null;
    return held({ id: l.line_id, person_id: l.from, post_id: post, organization_id: org, role: l.capacity,
                  start_date: "from" in v ? v.from : undefined, end_date: "to" in v ? v.to : undefined, record_id: l.line_id, citation: lineCitation(l) });
  });
  return { persons: people, organizations, posts, memberships };
}

/* ---- OCDS 1.1 ---- */

/** @param {RenderSource} src @param {unknown} at @returns {OcdsBody} */
function ocds(src, at) {
  /** @param {PartyRead | null} p @param {string} role */
  const party = (p, role) => {
    const e = p && p.entity ? src.entity(p.entity) : null;
    return e ? { id: e.entity_id, name: e.label, roles: [role] } : null;
  };
  const releases = src.facts().map((f) => {
    const contract = (f.concerns || []).map((/** @type {unknown} */ c) => (typeof c === "string" ? c : member(c, "id") || member(c, "concerns"))).map((id) => src.entity(id))
      .find((e) => e && e.kind === "contract");
    const payer = party(f.from, "payer"), payee = party(f.to, "payee");
    const value = { amount: Number(signed(f)), currency: f.currency };
    const actual = f.phase === "actual";
    return held({ ocid: `bio-${contract ? contract.entity_id : f.fact_id}`, id: f.fact_id, date: f.at,
      tag: [actual ? "implementation" : "planning"],
      parties: [payer, payee].filter(Boolean),
      planning: actual ? null : { budget: held({ amount: value, description: [f.kind, f.phase].join(" "),
                                                period: held({ startDate: f.period && f.period.from, endDate: f.period && f.period.to }) }) },
      contracts: actual ? [held({ id: contract ? contract.entity_id : f.fact_id, title: contract ? contract.label : null,
        implementation: { transactions: [held({ id: f.fact_id, value, payer: payer && { id: payer.id, name: payer.name },
                                                payee: payee && { id: payee.id, name: payee.name } })] } })] : null,
      record_id: f.fact_id, citation: factCitation(f) });
  });
  return { version: "1.1", publishedDate: at, releases };
}

/* ---- Fiscal Data Package v1 ---- */

/** @param {RenderSource} src @returns {FdpBody} */
function fdp(src) {
  const rows = src.facts().map((f) => held({ fact_id: f.fact_id, amount: signed(f), currency: f.currency, kind: f.kind,
    phase: f.phase, stage: f.stage, basis: f.basis, period_from: f.period && f.period.from, period_to: f.period && f.period.to,
    payer: f.from && f.from.entity, payee: f.to && f.to.entity, codes: (f.codes || []).map((c) => `${c.scheme}:${c.code}`).join(" ") || null,
    record_id: f.fact_id, citation: JSON.stringify(factCitation(f)) }));
  /** @param {string} name @param {string} [type] */
  const field = (name, type = "string") => ({ name, type });
  return { profile: "fiscal-data-package", name: "money-facts",
    resources: [{ name: "money-facts", profile: "tabular-data-resource", data: rows,
      schema: { fields: [field("fact_id"), field("amount", "number"), field("currency"), field("kind"), field("phase"), field("stage"),
                         field("basis"), field("period_from", "date"), field("period_to", "date"), field("payer"), field("payee"),
                         field("codes"), field("record_id"), field("citation")], primaryKey: ["fact_id"] } }],
    model: { measures: { amount: { source: "amount", currency: "USD" } },
             dimensions: { kind: { attributes: { kind: { source: "kind" } }, primaryKey: "kind" },
                           phase: { attributes: { phase: { source: "phase" } }, primaryKey: "phase" },
                           period: { attributes: { from: { source: "period_from" }, to: { source: "period_to" } }, primaryKey: "from",
                                     dimensionType: "datetime" } } } };
}

/** R14: the sentence a part states about its own cut, or null when the part is the whole rendering. A stand-in until the
 *  design holds the rows (`corpus-export.render.part_more`, `.part_last`).
 *  @param {number} part @param {boolean} more @returns {string | null} */
export function partNote(part, more) {
  if (more)
    return localize("corpus-export.render.part_more", "This is part {part} of this rendering, and it is not all of it: each kind of record is cut at {max} a part. Ask for part {next} to continue.",
                    { part: String(part), max: String(RENDER_MAX), next: String(part + 1) });
  if (part > 1)
    return localize("corpus-export.render.part_last", "This is part {part} of this rendering, the last: the records before it are in the earlier parts.", { part: String(part) });
  return null;
}
/** The field a standard gives a note: a Data Package's own `description`; the other envelopes carry a top-level `note`. */
/** @type {Readonly<{[format: string]: "description" | undefined}>} */
const NOTE_FIELD = Object.freeze({ fdp: "description" });

/** R10, R14: one part of a rendering, for one viewer, from the rows R7 would carry to that viewer and no others.
 *  @param {string} format @param {RenderDeps} deps @param {unknown} viewer @param {unknown} at @param {number} [part]
 *  @returns {{body: Body, more: boolean}} */
export function render(format, deps, viewer, at, part = 1) {
  const src = new RenderSource(deps, viewer, part);
  /** @type {Body} */
  const body = format === "ftm-event" ? ftmEvent(src) : format === "ocel2" ? ocel2(src) : format === "popolo" ? popolo(src)
    : format === "ftm-people" ? ftmPeople(src) : format === "ftm" ? ftmMoney(src) : format === "ocds" ? ocds(src, at) : measured(fdp(src), format);
  const note = partNote(part, src.more);
  if (note) body[NOTE_FIELD[format] ?? "note"] = note;
  return { body, more: src.more };
}

/* The Data Package as `render` answers it for `format`: for "fdp", the measure's currency is the facts' own when they
   share one, and several currencies name none. */
/** @param {FdpBody} body @param {string} format @returns {FdpBody} */
function measured(body, format) {
  if (format === "fdp") {
    const cs = [...new Set(body.resources[0].data.map((r) => r.currency))];
    if (cs.length === 1) body.model.measures.amount.currency = cs[0]; else delete body.model.measures.amount.currency;
  }
  return body;
}

/** How many items a rendering holds (for its log row). `body` is the one `render` answered for `format`.
 *  @param {string} format @param {Body} body @returns {number} */
export function itemsOf(format, body) {
  /* each body holds the lists of its own standard, the one `render` made for `format` */
  if (format === "ocel2" && "objects" in body) return body.events.length + body.objects.length;
  if (format === "popolo" && "persons" in body) return body.persons.length + body.organizations.length + body.posts.length + body.memberships.length;
  if (format === "ocds" && "releases" in body) return body.releases.length;
  if (format === "fdp" && "resources" in body) return body.resources[0].data.length;
  return "entities" in body ? body.entities.length : 0;
}
