/* Fixture owners of connections, written the way each owner's job writes its `neighbours` (connection-grammar R6–R8):
   in-memory rows indexed at both ends, sight by `seen_by`, hunches only within their inquiry, validity through
   civil-time, pages of 100, a hub judged per kind against that kind's bound (`hubBoundOf`: a member's vote 4,000, every
   other kind 1,000; connection-grammar R6, R10), its set size that kind's. Their rows sit in one store so a test can count every table's
   rows before and after an exploration (explore R9). The kinds stand in for the owners not yet built (lines, events,
   money, duties, people, hypotheses); each owner's own job registers its real ones. */
import { validAt } from "../../../../src/civil-time/index.mjs";
import { createRegistry, hubBoundOf, derivedId, DECLARED_LABEL, HUNCH_LABEL } from "../../../../src/connection-grammar/index.mjs";
/** @import { Connection, Grade } from "../../../../src/connection-grammar/shape.mjs" */
/** @import { KindDecl, NeighboursArgs, NeighboursRead, NeighboursAnswer, Registry } from "../../../../src/connection-grammar/index.mjs" */
/** @import { DateTime, Undetermined, Refusal } from "../../../../src/civil-time/kinds.mjs" */
/** @import { JsonValue } from "../../../../src/record-grammar/bundle.mjs" */

/** A fixture validity, as `valid` writes it: an open end is null. @typedef {{from: string, to: string | null, precision: string, zone: string}} FixtureValid */
/** A connection's quantities, by name (e.g. `amount`). @typedef {{[quantity: string]: number}} Quantities */
/**
 * A fixture connection: a connection-grammar `Connection`, with the quantities it carries and the members who alone may
 * see it (`seen_by`; the fixture owner answers it without that member).
 * @typedef {Connection & {quantities?: Quantities, seen_by?: string[]}} FixtureConnection
 */
/** A connection as a fixture owner answers it: without `seen_by`. @typedef {Connection & {quantities?: Quantities}} FixtureItem */
/**
 * What `conn` is handed beside the kind and the ends: each member left out takes the fixture's default.
 * @typedef {Object} ConnOptions
 * @property {string} [id]
 * @property {unknown} [valid] the validity; `ALWAYS` when absent
 * @property {Grade | null} [grade]
 * @property {string[]} [seen_by]
 * @property {string} [scope] a hunch's inquiry; `INQUIRY` when absent
 * @property {Quantities} [quantities]
 * @property {string} [as_of] a derived connection's
 * @property {string} [method] a derived connection's
 * @property {readonly JsonValue[]} [inputs] a derived connection's
 * @property {string} [relation] the relation a step's source backs
 */
/** Rows by owner. @typedef {{[owner: string]: FixtureConnection[]}} RowsByOwner */
/**
 * The store every fixture owner keeps its rows in: one table per owner.
 * @typedef {Object} FixtureStore
 * @property {Map<string, FixtureConnection[]>} tables
 * @property {() => {[table: string]: number}} counts each table's row count
 * @property {() => string} snapshot every table's rows, as JSON
 */
/**
 * How one fixture owner answers.
 * @typedef {Object} OwnerOptions
 * @property {{[node: string]: {what: string, why: string}[]}} [unread] what the owner answers it did not read, by node
 * @property {number} [pageSize] 100 when absent
 * @property {NeighboursArgs[]} [log] every read the owner is handed, in order
 * @property {string[]} [truncatedAt] the nodes whose answers are marked truncated
 * @property {boolean} [noHub] answers every set, whatever its size
 */

export const ZONE = "America/Los_Angeles";
/** @type {DateTime} */
export const AT = { value: "2026-03-01", precision: "day", zone: ZONE };
export const INQUIRY = "INQ-2026-0001-a-question";
/** A day-precision validity in `ZONE`. @param {string} from @param {string | null} to @returns {FixtureValid} */
export const valid = (from, to) => ({ from, to, precision: "day", zone: ZONE });
export const ALWAYS = valid("2000-01-01", "2099-12-31");

/** @param {number} n @returns {string} */
const tail = (n) => n.toString(36).padStart(16, "0");
/** An entity's id. @param {number} n @returns {string} */
export const ent = (n) => `ENT-2026-${String(n).padStart(4, "0")}`;
/** An event's id. @param {number} n @returns {string} */
export const evt = (n) => `EVT-2026-${tail(n)}`;
/** A duty's id. @param {number} n @returns {string} */
export const dut = (n) => `DUT-2026-${String(n).padStart(4, "0")}`;

/** Kinds of one class, from [kind, word] pairs. @param {[string, string][]} pairs @param {string} cls @returns {KindDecl[]} */
const decls = (pairs, cls) => pairs.map(([kind, word]) => ({ kind, word, class: cls }));

/**
 * The fixture owners' kinds, with the members' words and classes (connection-grammar R2).
 * @type {{[owner: string]: KindDecl[]}}
 */
export const OWNER_KINDS = {
  lines: decls([
    ["line:part_of", "part of"], ["line:reports_to", "reports to"], ["line:oversees", "oversees"], ["line:appoints", "appoints"], ["line:funds", "funds"],
    ["line:holds:elected", "holds, elected"], ["line:holds:employee", "holds, employee"], ["line:seat_on", "seat on"], ["line:belongs_to", "belongs to"],
    ["line:educated_at", "educated at"], ["line:contracts_with", "contracts with"],
  ], "evidentiary"),
  events: decls([
    ["event_voted", "took part, voted"], ["event_decider", "took part, decided"], ["event_concerns", "concerns"],
    ["event_authorises", "authorises"], ["event_answers", "answers"], ["event_amends", "amends"], ["event_reverses", "reverses"], ["event_stated_cause", "stated cause"], ["event_within", "within"],
  ], "evidentiary"),
  money: decls([["contribution", "gave money to"], ["payment", "paid"]], "evidentiary"),
  duties: [
    { kind: "owes", word: "owes", class: "evidentiary" },
    { kind: "holds_power", word: "holds the power", class: "evidentiary" },
    { kind: "met_by", word: "met by", class: "derived" },
  ],
  entities: decls([["proxy_for", "stands for"], ["member_of", "grouped under"], ["overlaps", "overlaps with"]], "declared"),
  hypotheses: [{ kind: "hunch_tie", word: "a hunch about", class: "hunch" }],
  connections: [{ kind: "mentioned_together", word: "mentioned together", class: "derived" }, { kind: "step_source", word: "stated in a source", class: "evidentiary" }],
};

/** @param {string} a @param {string} b @returns {[string, string]} */
const pair = (a, b) => [a, b];
/** @type {{[kind: string]: string}} */
const OWNER_OF = Object.fromEntries(Object.entries(OWNER_KINDS).flatMap(([o, ks]) => ks.map((k) => pair(k.kind, o))));
/** @type {{[kind: string]: string}} */
const CLASS_OF = Object.fromEntries(Object.values(OWNER_KINDS).flat().map((k) => pair(k.kind, k.class)));
let seq = 0;

/**
 * One connection in the shape, for its kind's owner and class.
 * @param {string} kind @param {string} from @param {string} to
 * @param {ConnOptions} [o]
 * @returns {FixtureConnection}
 * @throws {Error} when `kind` is none of `OWNER_KINDS`' kinds
 */
export function conn(kind, from, to, o = {}) {
  const owner = OWNER_OF[kind], cls = CLASS_OF[kind];
  if (owner === undefined) throw new Error(`${kind} is no fixture owner's kind`);
  const v = o.valid ?? ALWAYS;
  const base = { from, to, kind, owner, valid: v, evidence: [{ source: "INFO-2026-0001-a-source" }],
    grade: o.grade ?? { assertion: "B", ends: ["A", "B"] }, derived: null };
  /** @type {FixtureConnection} */
  let c;
  if (cls === "declared") c = { ...base, id: o.id ?? `c-${++seq}`, evidence: [], grade: { assertion: "D", ends: ["B", "B"] }, label: DECLARED_LABEL };
  else if (cls === "hunch") c = { ...base, id: o.id ?? `c-${++seq}`, evidence: [], grade: null, label: HUNCH_LABEL, scope: o.scope ?? INQUIRY };
  else if (cls === "derived") {
    const d = { method: o.method ?? "co-mention", inputs: o.inputs ?? ["INFO-2026-0001-a-source"], as_of: o.as_of ?? "2026-02-01" };
    c = { ...base, id: derivedId({ kind, from, to, as_of: d.as_of, method: d.method }), grade: o.grade ?? { assertion: "C", ends: ["B", "C"] }, derived: d };
  } else if (kind === "step_source") {
    // An attached source of a declared step (connections R69): its evidence names the capture and the relation it backs,
    // and its cited source, which every evidence entry names (connection-grammar R1).
    const evidence = [{ source: "INFO-2026-0001-a-source", capture_sha: "a".repeat(64), extent: { kind: "document" }, basis: "read by a member", relation: o.relation }];
    c = { ...base, id: o.id ?? `c-${++seq}`, evidence };
  } else c = { ...base, id: o.id ?? `c-${++seq}` };
  if (o.quantities) c.quantities = o.quantities;
  if (o.seen_by) c.seen_by = o.seen_by;
  return c;
}

/** The store every fixture owner keeps its rows in: one table per owner. @returns {FixtureStore} */
export function makeStore() {
  const tables = new Map(/** @type {[string, FixtureConnection[]][]} */ ([]));
  return { tables, counts() { return Object.fromEntries([...tables].map(([t, rows]) => [t, rows.length])); },
    snapshot() { return JSON.stringify([...tables]); } };
}

/**
 * A conforming owner's `neighbours` over its rows.
 * @param {FixtureStore} store @param {string} owner @param {FixtureConnection[]} rows
 * @param {OwnerOptions} [opt]
 * @returns {NeighboursRead}
 */
export function makeOwner(store, owner, rows, opt = {}) {
  store.tables.set(owner, rows);
  const index = new Map(/** @type {[string, FixtureConnection[]][]} */ ([]));
  for (const c of rows) for (const end of new Set([c.from, c.to])) {
    let atEnd = index.get(end);
    if (!atEnd) index.set(end, atEnd = []);
    atEnd.push(c);
  }
  const size = opt.pageSize ?? 100;
  // A real owner reads validity from its bound cache; the fixture keeps each answer of civil-time's validAt.
  const memo = new Map(/** @type {[string, "in" | "out" | Undetermined | Refusal][]} */ ([]));
  /** @param {FixtureConnection} c @param {unknown} at */
  const validity = (c, at) => {
    const key = `${c.id}\u0000${JSON.stringify(at)}`;
    let v = memo.get(key);
    if (v === undefined) memo.set(key, v = validAt({ valid: c.valid }, at));
    return v;
  };
  /** @param {NeighboursArgs} args */
  return function neighbours(args) {
    opt.log?.push(args);
    const { node, kinds, at, page, viewer, scope } = args;
    if (viewer === undefined || viewer === null || viewer === "") return { refused: "VIEWER_MISSING", why: "no viewer" };
    /** @type {FixtureItem[]} */
    const set = [];
    for (const c of index.get(node) ?? []) {
      if (Array.isArray(kinds) && !kinds.includes(c.kind)) continue;
      if (c.seen_by && !c.seen_by.some((m) => m === viewer)) continue;
      if (CLASS_OF[c.kind] === "hunch" && c.scope !== scope) continue;
      const v = validity(c, at);
      if (v === "out") continue;
      const { seen_by, ...item } = c;
      set.push(v === "in" ? item : { ...item, undetermined: { why: v.why ?? "undetermined" } });
    }
    if (!opt.noHub) {
      const perKind = new Map(/** @type {[string, number][]} */ ([]));
      for (const c of set) perKind.set(c.kind, (perKind.get(c.kind) ?? 0) + 1);
      const over = [...perKind].filter(([k, n]) => n > hubBoundOf(k)).sort((x, y) => y[1] - x[1])[0];
      if (over) return { items: [], hub: { set_size: over[1], why: `more than ${hubBoundOf(over[0])} connections of one kind` } };
    }
    const start = typeof page === "number" ? page : 0;
    const items = set.slice(start, start + size);
    /** @type {NeighboursAnswer} */
    const out = start + size < set.length ? { items, next: start + size } : { items };
    const unread = opt.unread?.[node];
    if (unread) out.unread = unread;
    if (opt.truncatedAt?.includes(node)) out.truncated = true;
    return out;
  };
}

/**
 * A registry with each owner registered over the rows given for it.
 * @param {RowsByOwner} rowsByOwner @param {{store?: FixtureStore, opts?: {[owner: string]: OwnerOptions}}} [o]
 * @returns {{registry: Readonly<Registry>, store: FixtureStore}}
 */
export function world(rowsByOwner, o = {}) {
  const store = o.store ?? makeStore();
  const registry = createRegistry();
  for (const [owner, kinds] of Object.entries(OWNER_KINDS)) {
    const r = registry.registerOwner({ owner, kinds, neighbours: makeOwner(store, owner, rowsByOwner[owner] ?? [], o.opts?.[owner]) });
    if ("refused" in r) throw new Error(`${owner}: ${r.why}`);
  }
  return { registry, store };
}

/** Rows by owner, from a flat list of connections. @param {FixtureConnection[]} conns @returns {RowsByOwner} */
export function byOwner(conns) {
  /** @type {RowsByOwner} */
  const out = {};
  for (const c of conns) (out[c.owner] ??= []).push(c);
  return out;
}
