/* money-checks over the real modules it reads (K1563 (1), re-pointed after MONEY #1 merged, K1580): record-core,
   membership, provenance, content, entities, events, lines, money and progressions, on a real SQLite database
   (node:sqlite) standing in for a Durable Object's storage, answering a cursor as workerd does, with the fictional test
   profile through jurisdictions. Money facts are recorded by money's own act (`recordFact`, its R1) from held captures;
   awards and change orders are real events joined by a real `amends` relation (money R14). Every test drives
   money-checks at its interface. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { Entities } from "../../../src/entities/index.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { Lines } from "../../../src/lines/index.mjs";
import { createRegistry } from "../../../src/connection-grammar/index.mjs";
import { Money } from "../../../src/money/index.mjs";
import { progressionsOf } from "../../../src/progressions/index.mjs";
import { moneyChecksOf } from "../../../src/money-checks/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership, ExistenceRefusal, NoSuchProjectRefusal, NotAParticipantRefusal } from "../../../src/membership/index.mjs" */
/** @import { Progressions } from "../../../src/progressions/index.mjs" */
/** @import { MoneyChecks, ActArgs, SqlValue, CheckAnswer, ParameterStated, ParametersAnswer, AmountChecksAnswer, JunctionAbsent, JunctionAnswer, DetectorDefined, DetectorSwitched, DetectorsAnswer, RunAnswer, GateRecorded, NoticedAnswer, PassedRefusal, EntityRefusal, RosterRefusal, SumView, EntitiesServices, ProgressionsServices, MoneyServices } from "../../../src/money-checks/index.mjs" */
/** @import { EntitiesServices as LinesEntities } from "../../../src/lines/index.mjs" */
/** @import { EntitiesServices as MoneyEntities, EventsServices as MoneyEvents } from "../../../src/money/index.mjs" */
/** @import { EntitiesDep as ProgressionsEntities } from "../../../src/progressions/index.mjs" */
/** @import { MoneyChecksRefusal } from "../../../src/money-checks/checks.mjs" */
/** @import { Figure, Refusal as CalcRefusal } from "../../../src/calc-grammar/decimal.mjs" */

/** A value node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/**
 * A row as node:sqlite hands it, column by column, stated as the providers' stores state their rows: without bytes,
 * though one table's `block` column holds them (see `storage`).
 * @typedef {{readonly [column: string]: string | number | bigint | null}} FixtureRow
 */
/**
 * A statement's rows, as workerd's `sql.exec` answers them (K316): an iterator over the rows, read once.
 * @typedef {{next: () => IteratorResult<FixtureRow, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => FixtureRow[],
 *   one: () => FixtureRow}} Cursor
 */
/**
 * The storage stand-in: a Durable Object storage's `sql` and `transactionSync`, over the node:sqlite database `db`.
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db
 * @property {{exec: (q: string, ...args: unknown[]) => Cursor}} sql
 * @property {<T>(fn: () => T) => T} transactionSync
 * @property {undefined} [storage] never held: the stand-in is a storage, not a Durable Object's state
 */
/** A plain object read member by member, by any name (this test's own guard, `isMembers`). @typedef {{readonly [member: string]: unknown}} Members */
/** A list read item by item (this test's own guard, `isList`). @typedef {readonly unknown[]} List */
/** A query string's parameters, by name. @typedef {{readonly [name: string]: string}} Query */
/**
 * The fields of a money fact `rec` records over its defaults: `capture` the held capture it cites, `amount` a plain
 * decimal string; any other field is money's own (`recordFact`).
 * @typedef {{readonly [field: string]: unknown}} FactOver
 */
/**
 * A fact `factAs` records: paid `to` a named entity; `bundle` files its capture in that bundle; any other field is
 * money's own.
 * @typedef {{readonly [field: string]: unknown}} FactAs
 */
/**
 * A record with money-checks and the modules it reads built over it, and the acts these tests take on it.
 * @typedef {Object} World
 * @property {FixtureStorage} st
 * @property {{storage: FixtureStorage}} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {Progressions} progressions
 * @property {MoneyChecks} c
 * @property {(q: string, ...a: unknown[]) => FixtureRow[]} run
 * @property {(t: string) => SqlValue | undefined} count
 * @property {() => {[table: string]: string}} snapshot
 * @property {(kind: string, label?: string) => string} entity
 * @property {(id: string, type?: string, project?: string | null) => string} bundle
 * @property {(bundleId?: string, captureSha?: string, project?: string | null) => string} held
 * @property {(id: string, role?: string) => void} member
 * @property {(id: string, participants?: readonly string[]) => string} project
 * @property {(id: string, member: string, state?: string) => void} participate
 * @property {(id: string, owner: string) => string} discoverable
 * @property {(kind: string, concerns?: readonly string[]) => string} event
 * @property {(from: string, to: string, kind: string) => void} relate
 * @property {(captureSha: string, bundleId: string, entityId: string, grade?: string) => void} resolution
 * @property {string} city
 * @property {string} cap
 * @property {string | undefined} vendor
 * @property {(over?: FactOver) => string} rec
 * @property {(name: string) => string} id
 * @property {(name: string, kind: string) => string} entityAs
 * @property {(name: string, fact: FactAs) => string} factAs
 * @property {(detectorId: unknown, project?: string) => DetectorSwitched} switchOn
 * @property {(name: string) => void} withdraw
 */

/** @param {string} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/* What a module hands `sql.exec` to bind: undefined as null, a boolean as 1 or 0, any other value as node:sqlite
   binds it; one it cannot bind it refuses, as it would. */
/** @param {unknown} v @returns {Bindable} */
const bind = (v) => {
  if (v === undefined || v === null) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number" || typeof v === "bigint" || typeof v === "string" || v instanceof Uint8Array) return v;
  throw new TypeError("Provided value cannot be bound to SQLite parameter");
};
export const ALICE = "member:alice", ADMIN_BOB = "member:bob", MACHINE = "class:daemon";
export const NOW = "2026-10-06T00:00:00.000Z";

/** @param {unknown} v @returns {v is Members} */
export const isMembers = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is List} */
export const isList = (v) => Array.isArray(v);
/** A list's items, or undefined for any other value. @param {unknown} v @returns {List | undefined} */
export const itemsOf = (v) => (isList(v) ? v : undefined);
/** A plain object's members, name and value, in order, or undefined for any other value.
 *  @param {unknown} v @returns {[string, unknown][] | undefined} */
export const membersOf = (v) => (isMembers(v) ? Object.entries(v) : undefined);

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
      if (rest.length !== 1 || only === undefined) throw new Error(`Expected exactly one result, got ${rest.length}`);
      return only;
    },
  };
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
    sql: {
      /** @param {string} q @param {...unknown} args @returns {Cursor} */
      exec(q, ...args) {
        const st = db.prepare(q);
        /* A row copied as node:sqlite answers it. A bytes column (one table's `block`) is handed on as its bytes,
           which `FixtureRow` does not name: the cast states the row as the modules' stores state it. */
        return cursor(st.columns().length
          ? /** @type {FixtureRow[]} */ (st.all(...args.map(bind)).map((r) => ({ ...r })))
          : (st.run(...args.map(bind)), []));
      },
    },
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** @param {{budgetClock?: (() => number) | null}} [options] @returns {World} */
export function world({ budgetClock = null } = {}) {
  const st = storage();
  const host = { storage: st };
  const record = recordOf(host);
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = { registerStep: () => ({ ok: true }), registerFact: () => ({ ok: true }), onCommitted: () => ({ ok: true }),
                      /* never asked by these tests: as a stand-in without it, a call fails */
                      promote: () => { throw new TypeError("promotion.promote is not a function"); } };
  const prov = provenanceOf(host, { record, membership, promotion, now: () => "2026-09-27T00:00:00Z" });
  prov.migrate();
  record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "test");
  /* extraction's one instance for this storage, the one content reads (extraction keeps one per storage). */
  const extraction = extractionOf(host);
  extraction.migrate();
  const content = contentOf(host, { record, membership, provenance: prov, extraction });
  content.migrate();
  const e = new Entities(st, { record, membership, provenance: prov });
  e.migrate();
  let tick = 0;
  const evClock = () => new Date(Date.UTC(2026, 9, 1, 0, 0, tick++)).toISOString();
  const ev = eventsOf(host, { record, membership, provenance: prov, content, extraction, entities: e, now: evClock });
  ev.migrate();
  const ln = new Lines(st, { record, provenance: prov, content, entities: /** @type {LinesEntities} */ (/** @type {unknown} */ (e)), events: ev, registry: createRegistry(), now: evClock });
  ln.migrate();
  let mclock = 0;
  /* money states entities' and events' services as kinds of its own that their own stated answers do not fit (each
     with ARCH): handed over unstated until money states them as entities and events do. */
  const m = new Money(st, { record, membership, entities: /** @type {MoneyEntities} */ (/** @type {unknown} */ (e)), provenance: prov,
    events: /** @type {MoneyEvents} */ (/** @type {unknown} */ (ev)), lines: ln, calculations: null,
    now: () => new Date(Date.UTC(2026, 9, 6, 0, 0, mclock++)).toISOString().replace(/\.\d{3}Z$/, "Z") });
  m.migrate();
  /** @type {Progressions} */
  /* progressions states entities' read as a kind of its own that entities' stated answer does not fit (with ARCH):
     handed over unstated until progressions states it as entities does. */
  const progressions = progressionsOf(host, { record, entities: /** @type {ProgressionsEntities} */ (/** @type {unknown} */ (e)),
                                              extraction, provenance: prov, now: () => NOW });
  progressions.migrate();
  const clock = { ms: 0 };
  /* entities, progressions and money state no types yet: their objects are handed over as the kinds this module states for them. */
  const c = moneyChecksOf(host, { record, membership, entities: /** @type {EntitiesServices} */ (/** @type {unknown} */ (e)),
                                  progressions: /** @type {ProgressionsServices} */ (/** @type {unknown} */ (progressions)),
                                  money: /** @type {MoneyServices} */ (/** @type {unknown} */ (m)), now: () => NOW,
                                  nowMs: budgetClock || (() => clock.ms) });
  /** @param {string} q @param {...unknown} a @returns {FixtureRow[]} */
  const run = (q, ...a) => st.sql.exec(q, ...a).toArray();
  let caps = 0;
  /* Tests name entities and facts by a label of their own; the real ids are kept here. */
  /** @type {Map<string, string>} */
  const named = new Map(/** @type {[string, string][]} */ ([]));
  /** @type {World} */
  const w = {
    st, host, record, membership, c, progressions, run,
    count: (t) => run(`SELECT COUNT(*) AS n FROM ${t}`)[0]?.n,
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of run(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`)) out[String(name)] = JSON.stringify(run(`SELECT * FROM ${name}`));
      return out;
    },
    entity(kind, label = `${kind} ${tick++}`) {
      const r = e.createEntity({ kind, label, note: "registered by the money-checks tests", declaredBy: ALICE });
      if (!r.ok) throw new Error(`fixture entity refused: ${r.reason}`);
      if (r.entity_id === undefined) throw new Error("fixture entity: entities answered no id");
      return r.entity_id;
    },
    bundle(id, type = "information", project = null) {
      st.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id,object_type,group_id,title,current_state,created,last_updated,bundle_sha,project)
                   VALUES (?,?,?,?,?,?,?,?,?)`, id, type, "g", id, "collected", NOW, NOW, "x", project);
      return id;
    },
    /** A capture held in a bundle (provenance's register), fetched directly. */
    held(bundleId = `INFO-2026-${String(++caps).padStart(4, "0")}-cap`, captureSha = sha(`capture ${caps}`), project = null) {
      w.bundle(bundleId, "information", project);
      st.sql.exec(`INSERT OR REPLACE INTO register (capture_sha, bundle_id, path, encoding, bytes, registered)
                   VALUES (?, ?, 'snapshots/x', 'utf8', 1, '2026-09-27T00:00:00Z')`, captureSha, bundleId);
      prov.recordReceipt({ address: `https://ledger.port-ellery.example/${captureSha.slice(0, 8)}`,
        addressNorm: `https://ledger.port-ellery.example/${captureSha.slice(0, 8)}`, captureSha, retrieved: "2026-09-27T00:00:00Z" });
      return captureSha;
    },
    member(id, role = "member") {
      st.sql.exec(`INSERT OR IGNORE INTO members (member_id, cover, handle, role, status, created, updated) VALUES (?,?,?,?,?,?,?)`,
                  id, id, id, role, "active", NOW, NOW);
    },
    project(id, participants = []) {
      w.bundle(id, "project");
      for (const p of participants) w.participate(id, p);
      return id;
    },
    /** A member placed in a project, `joined` or `invited` (membership R43: a participant in any state sees it). */
    participate(id, member, state = "joined") {
      st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, created, updated) VALUES (?,?,?,?,?)`, id, member, state, NOW, NOW);
    },
    /** D54 (membership R43, R45): `owner`, a participant, made the project's owner, who sets it discoverable by
     *  membership's own act; an administrator outside a discoverable project still sees it whole. */
    discoverable(id, owner) {
      st.sql.exec(`UPDATE project_participants SET owner=1 WHERE project_id=? AND member_id=?`, id, owner);
      const r = membership.projectVisibilitySet({ projectId: id, setting: "discoverable", by: owner, viewer: `member:${owner}` });
      if (!r.ok) throw new Error(`fixture visibility refused: ${r.reason}`);
      return id;
    },
    event(kind, concerns = []) {
      const r = ev.createEvent({ kind, concerns, attestations: [{ testimony: `I saw the ${kind}` }], by: ALICE });
      if (!r.ok) throw new Error(`fixture event refused: ${r.reason}: ${r.detail}`);
      return r.event_id ?? r.event?.event_id;
    },
    relate(from, to, kind) {
      const r = ev.relate({ from, to, kind, attestation: { testimony: `the minutes say the ${kind}` }, by: ALICE });
      if (!r.ok) throw new Error(`fixture relation refused: ${r.reason}: ${r.detail}`);
    },
    resolution(captureSha, bundleId, entityId, grade = "A") {
      st.sql.exec(`INSERT INTO resolutions (capture_sha, bundle_id, ref, entity_id, grade, method, basis, established, resolved_by, at)
                   VALUES (?, ?, ?, ?, ?, 'test', 'test', 1, 'test', '2026-09-27T00:00:00Z')`, captureSha, bundleId, `r-${entityId}-${captureSha.slice(0, 6)}`, entityId, grade);
    },
    city: "",
    cap: "",
    vendor: undefined,
    /** A money fact recorded by money's own act; `amount` a plain decimal string. */
    rec(over = {}) {
      const { capture = w.cap, amount: given, ...rest } = over;
      const amount = given ?? "100";
      const r = m.recordFact({ amount, as_read: `$${amount}`, currency: "USD", sign: "+", precision: "exact", kind: "expenditure",
        phase: "actual", stage: "encumbered", basis: "modified accrual", period: { fiscal: "FY2025-26" },
        from: { entity: w.city, as_written: "City of Port Ellery" }, to: { entity: w.vendor ?? w.city, as_written: "a payee" },
        source: { capture_sha: capture, extent: { kind: "pdf-page", page: 1 } }, by: ALICE, ...rest });
      if (!r.ok) throw new Error(`fixture fact refused: ${r.reason}: ${"detail" in r ? r.detail : ""}`);
      return r.fact_id;
    },
    id: (name) => named.get(name) ?? name,
    entityAs(name, kind) { named.set(name, w.entity(kind, name)); return w.id(name); },
    /** A fact paid to a named entity; `bundle` files its capture in that bundle (a project's, so hidden). */
    factAs(name, { to, bundle = null, by = ALICE, ...rest }) {
      if (typeof to !== "string") throw new TypeError(`fixture fact ${name}: no payee named`);
      let capture = w.cap;
      if (bundle) {
        if (typeof bundle !== "string") throw new TypeError(`fixture fact ${name}: a bundle is named by its id`);
        const project = run(`SELECT project FROM bundles WHERE bundle_id=?`, bundle)[0]?.project ?? null;
        st.sql.exec(`DELETE FROM bundles WHERE bundle_id=?`, bundle);
        capture = w.held(bundle, sha(name), project === null ? null : String(project));
      }
      named.set(name, w.rec(withFields({ to: { entity: w.id(to), as_written: to }, capture, by }, rest)));
      return w.id(name);
    },
    /** R5: switches a detector on for a project (the project made, with alice and bob in it, if not held). */
    switchOn(detectorId, project = "PROJ-2026-0001-alpha") {
      if (!run(`SELECT 1 AS x FROM bundles WHERE bundle_id=?`, project).length) w.project(project, ["alice", "bob"]);
      const r = w.c.switchDetector({ detectorId, project, on: true, by: ALICE });
      if (!r.ok) throw new Error(`fixture switch refused: ${r.reason}`);
      return r;
    },
    withdraw(name) { const r = m.withdrawFact({ factId: w.id(name), reason: "a test withdraws it", by: ALICE }); if (!r.ok) throw new Error("reason" in r ? r.reason : "fixture withdraw refused"); },
  };
  w.member("alice"); w.member("bob", "admin");
  w.city = w.entity("institution", "City of Port Ellery");
  w.cap = w.held();
  w.vendor = w.entity("institution", "Harbour Dredging Co");
  return w;
}

/** The money facts `contract` records: the award's, each change order's, each payment's and the adopted award's.
 *  @typedef {{award: string, orders: string[], paid: string[], adopted?: string}} ContractFacts */
/** A contract with an award event, change orders amending it, commitments at each, payments and an adopted award.
 *  @param {World} w @param {{award?: string, orders?: readonly string[], paid?: readonly string[], adopted?: string | null}} [options]
 *  @returns {{id: string, award: string, facts: ContractFacts}} */
export function contract(w, { award = "1000", orders = [], paid = [], adopted = null } = {}) {
  const id = w.entity("contract", `Contract ${w.count("entities")}`);
  const ev = w.event("award", [id]);
  /** @type {ContractFacts} */
  const facts = { award: w.rec({ amount: award, concerns: [ev] }), orders: [], paid: [] };
  for (const a of orders) {
    const co = w.event("other", []);
    w.relate(co, ev, "amends");
    facts.orders.push(w.rec({ amount: a, concerns: [co] }));
  }
  for (const a of paid) facts.paid.push(w.rec({ amount: a, stage: "paid", concerns: [id] }));
  if (adopted !== null) facts.adopted = w.rec({ amount: adopted, phase: "adopted", stage: undefined, concerns: [id] });
  return { id, award: ev, facts };
}

/** A detector condition: the subject's sum over the population's sum, compared with the parameter `share`. */
export const SHARE_RECIPE = Object.freeze({
  method: "bio-calc/1",
  inputs: [{ name: "facts", kind: "table" }, { name: "population", kind: "table" }, { name: "share", kind: "figure" }],
  steps: [{ op: "sum", as: "part", from: "facts", field: "amount" }, { op: "sum", as: "whole", from: "population", field: "amount" },
          { op: "ratio", as: "portion", numerator: "part", denominator: "whole" }, { op: "compare", as: "past", a: "portion", b: "share" }],
  output: "past",
});
/** An act's request: `base`'s fields with `over`'s over them, as `{...base, ...over}` makes it.
 *  @param {ActArgs} base @param {ActArgs} over @returns {ActArgs} */
export const withFields = (base, over) => Object.assign({}, base, over);
/** A member's payee-share detector, `over`'s fields over it. @param {ActArgs} [over] @returns {ActArgs} */
export const shareDetector = (over = {}) => withFields({
  label: "payee share", population: { per: "payee", kinds: ["expenditure"] }, condition: SHARE_RECIPE,
  parameters: [{ name: "share", value: "0.5", citation: "member's own word: half of the paid amounts" }],
  denominator: word("money-checks.fact_population"), derivation: "payee sum over population sum against the share", by: ALICE,
}, over);

/** R14: the words no text this module answers may say. */
export const FORBIDDEN = /\b(violation|breach|conflict|suspicious|overpaid|unauthori[sz]ed)\b/i;
/** Every string in `v`, and every member name, depth first. @param {unknown} v @param {string[]} [out] @returns {string[]} */
export function texts(v, out = []) {
  if (typeof v === "string") out.push(v);
  else if (isList(v)) v.forEach((x) => texts(x, out));
  else if (isMembers(v)) for (const [k, x] of Object.entries(v)) { out.push(k); texts(x, out); }
  return out;
}

/* ---- the module's answers, read as these tests read them. A member only some answers carry is read where the answer
   carries it and is undefined where it does not, as a plain read is at run time; an answer these tests expect held is
   narrowed by a real check of its `ok`, failing the test with the answer it got. ---- */
/**
 * Any answer of money-checks' acts and reads, and the refusals it hands on.
 * @typedef {ParameterStated | ParametersAnswer | AmountChecksAnswer | JunctionAbsent | JunctionAnswer | DetectorDefined
 *   | DetectorSwitched | DetectorsAnswer | RunAnswer | GateRecorded | NoticedAnswer | MoneyChecksRefusal | PassedRefusal
 *   | EntityRefusal | RosterRefusal | {readonly ok: true, readonly module: string} | ExistenceRefusal<string>
 *   | NoSuchProjectRefusal<string> | NotAParticipantRefusal<string> | {readonly ok: false, readonly reason: string}} Answer
 */
/** An answer's `reason`. @param {Answer} r @returns {string | undefined} */
export const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** An answer's `code`. @param {Answer} r @returns {string | undefined} */
export const codeOf = (r) => ("code" in r ? r.code : undefined);
/** An answer's `check`. @param {Answer} r @returns {string | null | undefined} */
export const checkOf = (r) => ("check" in r ? r.check : undefined);
/** An answer's `translation`. @param {Answer} r @returns {string | undefined} */
export const translationOf = (r) => ("translation" in r ? r.translation : undefined);

/** @param {Answer} r @returns {string} */
const shown = (r) => JSON.stringify(r);
/** The checks of an amount or junction answer, which must be held (R1, R2).
 *  @param {AmountChecksAnswer | JunctionAbsent | JunctionAnswer | MoneyChecksRefusal | PassedRefusal | {readonly ok: false, readonly reason: string}} r
 *  @returns {CheckAnswer[]} */
export function checksOf(r) {
  if (!("checks" in r) || r.ok !== true) assert.fail(`no checks answered: ${shown(r)}`);
  return r.checks;
}
/** A junction answer, which must be held (R1).
 *  @param {JunctionAbsent | JunctionAnswer | {readonly ok: false, readonly reason: string}} r @returns {JunctionAbsent | JunctionAnswer} */
export function junctionOf(r) {
  if (r.ok !== true) assert.fail(`junction refused: ${shown(r)}`);
  return r;
}
/** `parameters`' answer, which must be held (R3). @param {ParametersAnswer | MoneyChecksRefusal} r @returns {ParametersAnswer} */
export function parametersOf(r) {
  if (r.ok !== true) assert.fail(`parameters refused: ${shown(r)}`);
  return r;
}
/** A detector's definition, which must be held (R4). @param {DetectorDefined | MoneyChecksRefusal} r @returns {DetectorDefined} */
export function definedOf(r) {
  if (r.ok !== true) assert.fail(`definition refused: ${shown(r)}`);
  return r;
}
/** A run's answer, which must be held (R6). @param {RunAnswer | MoneyChecksRefusal | RosterRefusal} r @returns {RunAnswer} */
export function ranOf(r) {
  if (r.ok !== true) assert.fail(`run refused: ${shown(r)}`);
  return r;
}
/** `noticed`'s answer, which must be held (R9).
 *  @param {NoticedAnswer | MoneyChecksRefusal | ExistenceRefusal<string> | NoSuchProjectRefusal<string>} r @returns {NoticedAnswer} */
export function noticedOf(r) {
  if (r.ok !== true) assert.fail(`noticed refused: ${shown(r)}`);
  return r;
}
/** The one value a test expects found. @template T @param {T | undefined} v @param {string} what @returns {T} */
export function found(v, what) {
  if (v === undefined) assert.fail(`not found: ${what}`);
  return v;
}
/** A sum as a check shows it (R1, R2). @typedef {SumView | Figure | CalcRefusal} ShownSum */
/** The sum `name` a check shows, which must be shown. @param {CheckAnswer} c @param {string} name @returns {ShownSum} */
export const sumOf = (c, name) => found(c.derivation.sums[name], `the sum ${name}`);
/** A shown sum's `value`. @param {ShownSum} s @returns {string | undefined} */
export const valueOf = (s) => ("value" in s ? s.value : undefined);
/** A shown sum's `refused`: the refusal it met, or calc-grammar's code. @param {ShownSum} s @returns {PassedRefusal | string | undefined} */
export const refusedOf = (s) => ("refused" in s ? s.refused : undefined);
/** A member of a JSON value this module stored (a result's subject, numerator, derivation, inputs), as a plain read
 *  reads it: the member `name` of a plain object, undefined for any other value. @param {unknown} v @param {string} name
 *  @returns {unknown} */
export const fieldOf = (v, name) => new Map(membersOf(v) ?? []).get(name);
