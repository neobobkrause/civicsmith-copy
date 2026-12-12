/* duties over the real modules it uses (K1563 (1), K1580): record-core, membership, promotion, provenance, content,
   entities, events, lines, money and standards on one host, a real SQLite database (node:sqlite) at the plane's shape
   (`sql.exec` answers a cursor). The host is built by standards' own test world (`../standards/fixture.mjs`), which
   composes promotion, content (with extraction's reading stubbed as standards' tests stub it), provenance and events;
   entities, lines and money are added on the same storage, each its real module. connection-grammar's registry is a
   fresh one per world. The jurisdiction view duties reads is a fictional one (no real place, R23), as
   `jurisdictions.combine` would answer it, carrying the rule set and response vocabulary T33 adds (N561 is the profile
   key's own entry); the other modules read the held test profile. Every test drives `duties` at its interface. */
import { seeded as standardsWorld, profile, src } from "../standards/fixture.mjs";
import { Entities } from "../../../src/entities/index.mjs";
import { Events } from "../../../src/events/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { Lines } from "../../../src/lines/index.mjs";
import { Money } from "../../../src/money/index.mjs";
import { createRegistry } from "../../../src/connection-grammar/index.mjs";
import { sha256HexSync } from "../../../src/record-grammar/index.mjs";
import { combine } from "../../../../jurisdictions/index.mjs";
import { dutiesOf, dutiesOps } from "../../../src/duties/index.mjs";
/** @import { Duties, DutiesOpts, DutiesOpsTable, AdoptAnswer, ViewRead, OpsUrl, Given, FieldsIn, FieldsOut } from "../../../src/duties/index.mjs" */
/** @import { EntitiesServices as LinesEntities } from "../../../src/lines/index.mjs" */
/** @import { EntitiesServices as MoneyEntities, EventsServices as MoneyEvents } from "../../../src/money/index.mjs" */
/** @import { CombineError, StandardSource,
 Deadline, Vocabulary, TimeZone, Weekend, HolidayYear, HolidayDay } from "../../../../jurisdictions/types.mjs" */

/** The entities every world registers, by the name the tests use. @typedef {"clerk" | "council" | "contractor" | "private" | "filer" | "parcel" | "case" | "group" | "auditor" | "fund" | "undet"} EntityKey */
/** Each registered entity's id, by its name (empty until the first world registers it).
 *  @typedef {{ clerk: string, council: string, contractor: string, private: string, filer: string, parcel: string, case: string,
 *    group: string, auditor: string, fund: string, undet: string }} EntityIds */
/** A registered entity's further fields, made when it is registered (a proceeding names its forum's id).
 *  @typedef {{ sector?: string, proceeding?: { forum: string, kind: string, number: string } }} EntityExtra */
/** One entity every world registers: its name, kind, label and further fields. @typedef {[EntityKey, string, string, (() => EntityExtra)?]} Registered */
/** A fictional jurisdiction view, as `jurisdictions.combine` would answer it (T33-2's fields).
 *  @typedef {{ id: string, name: string, covers: string[], test: boolean, profiles: string[], time_zone: TimeZone, weekend: Weekend,
 *    holidays: HolidayYear[], deadlines: Deadline[], vocabulary: Vocabulary }} FictionalView */
/** The fields a test lays over the fictional view.
 *  @typedef {{ id?: string, name?: string, covers?: string[], test?: boolean, profiles?: string[], time_zone?: TimeZone, weekend?: Weekend,
 *    holidays?: HolidayYear[], deadlines?: Deadline[], vocabulary?: Vocabulary }} FictionalViewExtra */
/** A row of the fixture's own database as the modules over it read it, column by column.
 *  @typedef {{ readonly [column: string]: string | number | bigint | null }} PlainRow */
/** The fixture's storage as the modules over it (entities, lines, money, duties) take it: its SQL, and its transaction.
 *  @typedef {{ sql: { exec(query: string, ...bindings: unknown[]): Iterable<PlainRow, undefined, undefined> }, transactionSync: <T>(fn: () => T) => T, storage?: undefined }} PlainStorage */
/** What a world is made with: the instant, the view duties reads, and services laid over the real ones.
 *  @typedef {{ now?: string, view?: ViewRead, deps?: DutiesOpts }} WorldOptions */
/** A standard's fields as `world().standard` takes them. @typedef {{ portion?: string | null, period?: { from: string | null, to: string | null }, kind?: string, cite?: string }} StandardArgs */
/** A policy's fields as `world().policy` takes them. @typedef {{ issuer?: string, words?: string[], cite?: string }} PolicyArgs */
/** A passage's extent as K1941 cites it. @typedef {{ captureSha: string, extent: { kind: string, page: number } }} PassageCite */
/** A policy declared: its id, each passage's content id, and each passage's citation. @typedef {{ id: string, passages: string[], cites: PassageCite[] }} PolicyMade */
/** A date as the events module takes it: its value, precision and zone. @typedef {{ value: string, precision: string, zone: string }} DayValue */
/** An event's fields as `world().event` takes them: `value` a day, a date-time or a `DayValue`. @typedef {{ kind?: string, value?: string | DayValue | null, concerns?: string[] }} EventArgs */
/** A use of a power's fields as `world().use` takes them.
 *  @typedef {{ kind?: string, provision?: Given, decider?: string | null, subject?: string | null, value?: string | DayValue | null }} UseArgs */
/** A line's fields as `world().line` takes them. @typedef {{ kind: string, from: string, to: string, withdrawn?: boolean }} LineArgs */
/** A money party. @typedef {{ entity?: string, fund?: string }} MoneyParty */
/** A money fact's fields as `world().fact` takes them.
 *  @typedef {{ amount?: string, precision?: string, kind?: string, from?: MoneyParty, to?: MoneyParty | null, concerns?: string[],
 *    low?: string, high?: string }} FactArgs */

/** A member's stamp. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const BOB = V("bob"), CAROL = V("carol");
export const MACHINE = "class:ai";
export const NOW = "2026-03-02T12:00:00.000Z";
export const ZONE = "America/Halifax";
/** An entity id of the form the record mints. @param {number | string} n @returns {string} */
export const ent = (n) => `ENT-2026-${String(n).padStart(4, "0")}`;
/** An event id of the form the record mints. @param {string | number} s @returns {string} */
export const evt = (s) => `EVT-2026-${String(s).padEnd(16, "0").slice(0, 16)}`;
/** A money fact id of the form the record mints. @param {string | number} s @returns {string} */
export const mny = (s) => `MNY-2026-${String(s).padEnd(16, "0").slice(0, 16)}`;
/** A SHA-256 of the text of `s`. @param {string | number} s @returns {string} */
export const SHA = (s) => sha256HexSync(String(s));

/** The entities every world registers, in this order, through the real `entities`; their ids are filled in by the
 *  first world (each fresh store allocates them alike). */
/** @type {Registered[]} */
const REGISTER = [
  ["clerk", "office", "Town Clerk"],
  ["council", "body", "Town Council", () => ({ sector: "government" })],
  ["contractor", "institution", "Harbour Waste Co.", () => ({ sector: "company" })],
  ["private", "institution", "Private Co.", () => ({ sector: "company" })],
  ["filer", "person", "A Filer"],
  ["parcel", "parcel", "Lot 9"],
  ["case", "proceeding", "Superior Court case", () => ({ proceeding: { forum: E.council, kind: "commitment_suit", number: "MC-26-1001" } })],
  ["group", "movement", "The Group", () => ({ sector: "association" })],
  ["auditor", "office", "Town Auditor"],
  ["fund", "fund", "General Fund"],
  ["undet", "institution", "Unsorted Inc."],
];
/** A registered entity with no further fields. @type {() => EntityExtra} */
const NO_EXTRA = () => ({});
/** @type {EntityIds} */
export const E = { clerk: "", council: "", contractor: "", private: "", filer: "", parcel: "", case: "", group: "", auditor: "", fund: "", undet: "" };

/** A written test profile beside the held test profile: a code cited "Test Code § n" with its instrument key segments,
 *  under the held test profile's instrument_key segment, so standards composes one instrument key per section and its versions share it (standards R18). */
const LAW_PROFILE = { ...profile("test-duties-law", [src("test-code", "^Test Code § \\d+", { key: "tc" })]) };

/** A fictional jurisdiction view (the shape `jurisdictions.combine` answers; T33-2's fields).
 *  @param {FictionalViewExtra} [extra] @returns {FictionalView} */
export function fictionalView(extra = {}) {
  /** @param {number} year @param {HolidayDay[]} days @returns {HolidayYear} */
  const closures = (year, days) => ({ year, list: "court_days", days, status: "researched", basis: "TEST", citation: "Test Code §135" });
  return {
    id: "test-fiction", name: "Fiction", covers: ["Fictional Town"], test: true, profiles: ["test-fiction"],
    time_zone: { value: ZONE, status: "researched", basis: "TEST" },
    weekend: { days: ["sat", "sun"], citation: "Test Code §12a", status: "researched", basis: "TEST" },
    holidays: [closures(2026, [{ date: "2026-01-01", name: "New Year" }, { date: "2026-03-16", name: "Founders' Day" }]),
               closures(2027, [{ date: "2027-01-01", name: "New Year" }])],
    deadlines: [
      { rule: "records_response", applies_to: "records_request", units: "days", amount: 10, count: "calendar", starts: "received",
        roll: true, closures: "court_days", citation: "Test Code §7922", status: "researched", basis: "TEST" },
      { rule: "monthly_report", applies_to: "claim", units: "months", amount: 1, starts: "act", citation: "Test Code §9",
        status: "researched", basis: "TEST" },
    ],
    /* jurisdictions R58: the response vocabulary is a `vocabulary` key */
    vocabulary: { response_statuses: [
      { status: "implemented", label: "has been implemented", citation: "Test Penal Code §933", basis: "TEST" },
      { status: "will_implement", label: "will be implemented", citation: "Test Penal Code §933", basis: "TEST" },
      { status: "will_not_implement", label: "will not be implemented", citation: "Test Penal Code §933", basis: "TEST" },
    ] },
    ...extra,
  };
}

/** A world: duties over the real modules, on one host. @param {WorldOptions} [opts] */
export function world({ now = NOW, view = fictionalView(), deps = {} } = {}) {
  /* every module reads the held test profile; standards alone also reads the written code profile, beside it */
  /* standards' world reads the view's `standard_sources` alone, a view holding none as an empty list (standards R3) */
  /** @param {string[]} ids @returns {{ ok: boolean, view?: { standard_sources: StandardSource[] }, errors?: CombineError[] }} */
  const combineWith = (ids) => {
    const c = combine([...ids, LAW_PROFILE]);
    if (!c.ok) return c.errors ? { ok: false, errors: c.errors } : { ok: false };
    return { ...c, view: { ...c.view, standard_sources: c.view.standard_sources ?? [] } };
  };
  const sw = standardsWorld({ now, combine: combineWith });
  const { st, host, record, membership, content, prov, events: ev, s: standards, clock } = sw;
  /* the fixture's own database: the tables these modules make hold no BLOB column, so node:sqlite hands their rows
     no Uint8Array; read so here (own channel), the same storage and host */
  const store = /** @type {PlainStorage} the fixture's own rows, which hold no blob */ (st);
  const plainHost = /** @type {{ storage: PlainStorage }} the fixture's own host, whose storage is `store` */ (host);
  /* standards' world states its events and content's provenance loosely; each is the real module's instance */
  if (!(ev instanceof Events)) throw new Error("fixture: standards' world holds no events instance");
  const provenance = provenanceOf(plainHost);
  if (provenance !== prov) throw new Error("fixture: content's provenance is not the host's");
  const entities = new Entities(store, { record, membership, provenance });
  entities.migrate();
  for (const [key, kind, label, extra = NO_EXTRA] of REGISTER) {
    const x = extra();
    const r = entities.createEntity({ kind, label, note: "registered by the duties tests", declaredBy: BOB, sector: x.sector, proceeding: x.proceeding });
    if (!r.ok || r.entity_id === undefined) throw new Error(`fixture entity refused: ${JSON.stringify(r).slice(0, 300)}`);
    if (E[key] && E[key] !== r.entity_id) throw new Error(`fixture: ${key} allocated ${r.entity_id}, expected ${E[key]}`);
    E[key] = r.entity_id;
  }
  const registry = createRegistry();
  /* lines and money state the entities and events services they read apart from those modules' own kinds (a refusal
     `readEntity` and `readEvent` answer is outside them); the real instances are handed as those kinds until lines and
     money state them (waits on lines, money) */
  const linesEntities = /** @type {LinesEntities} waits on lines: the real entities, as lines states it */ (/** @type {unknown} */ (entities));
  const moneyEntities = /** @type {MoneyEntities} waits on money: the real entities, as money states it */ (/** @type {unknown} */ (entities));
  const moneyEvents = /** @type {MoneyEvents} waits on money: the real events, as money states it */ (/** @type {unknown} */ (ev));
  const lines = new Lines(store, { record, provenance, content, entities: linesEntities, events: ev, registry: createRegistry(), now: () => clock.now });
  lines.migrate();
  const money = new Money(store, { record, membership, entities: moneyEntities, provenance, events: moneyEvents, lines, now: () => clock.now.replace(/\.\d{3}Z$/, "Z") });
  money.migrate();
  let viewNow = view;
  /** @type {DutiesOpts} */
  const opts = {
    record, membership, registry, entities, standards, events: ev, lines, money, provenance, content,
    view: () => viewNow, now: () => clock.now, clockMs: () => 0,
  };
  const duties = dutiesOf(plainHost, { ...opts, ...deps });
  /** @param {string} what @param {unknown} r @returns {never} */
  const fail = (what, r) => { throw new Error(`fixture ${what} refused: ${JSON.stringify(r).slice(0, 400)}`); };
  let n = 0;

  const w = {
    ...sw, sw, duties, registry, entities, lines, money, ev, standards,
    /* the host and storage as the modules over them take them: the fixture's own rows, which hold no blob (above) */
    host: plainHost, st: store,
    /** The records law `fields` declares on first use. */
    recordsLaw: /** @type {string | undefined} */ (undefined),
    /** Rows a query answers. @param {string} q @param {...(string | number | null)} a @returns {{ readonly [column: string]: string | number | bigint | null }[]} */
    sqlRows: (q, ...a) => [...store.sql.exec(q, ...a)],
    /** Sets the clock. @param {string} iso */
    at(iso) { clock.now = iso; return w; },
    /** Sets the view duties reads. @param {ViewRead} v */
    setView(v) { viewNow = v; return w; },
    /** A standard declared by bob over a fresh passage: `portion` a section path held with its passage, `period`
     *  `{from, to}` (to null: no end stated), `kind` and `cite` as declared. Its id. @param {StandardArgs} [args] @returns {string} */
    standard({ portion = "s7922", period = { from: "2000-01-01", to: "2099-12-31" }, kind = "statute", cite = "Test Code § 7922" } = {}) {
      const p = sw.passage();
      const r = sw.declare({ cite, kind, text: [p.contentId], period, ...(portion ? { portion: { path: portion, content_id: p.contentId } } : {}) });
      if (!r.ok) fail("standard", r);
      return r.id;
    },
    /** A policy (a standard of kind `policy`) declared by bob, `issuer` its issuer (a string or a registered entity's
     *  id), its text one fresh capture per entry of `words`, its page 0 holding those words. `{id, passages, cites}`:
     *  each passage's content id, and its extent as `{captureSha, extent}` (K1941's one shape). @param {PolicyArgs} [args] @returns {PolicyMade} */
    policy({ issuer = "Town Council", words = ["The Town Clerk maintains this policy."], cite = "Records Policy" } = {}) {
      const ps = words.map((t) => sw.passage(undefined, { text: t }));
      const r = sw.declare({ cite, kind: "policy", issuer, text: ps.map((x) => x.contentId), period: { from: "2020-01-01", to: "2099-12-31" } });
      if (!r.ok) fail("policy", r);
      return { id: r.id, passages: ps.map((x) => x.contentId), cites: ps.map((x) => ({ captureSha: x.capSha, extent: { kind: "pdf-page", page: 0 } })) };
    },
    /** A real event (events R6), attested by bob's testimony, dated `value` (a day or a date-time) or undated. @param {EventArgs} [args] @returns {string} */
    event({ kind = "communication", value = null, concerns = [] } = {}) {
      const r = ev.createEvent({ kind, concerns, attestations: [{ testimony: `I saw the ${kind}.`, ...(value !== null ? { value } : {}) }], by: BOB });
      if (!r.ok) fail("event", r);
      return r.event_id;
    },
    /** A real use of a power (events R43, R44), recorded by bob: `kind` discretion, waiver or assessment, `provision`
     *  a provision key or null, `decider` and `subject` entity ids (or null), `value` its date (or null: placed
     *  nowhere), its outcome cited in a fresh passage. Its event id. @param {UseArgs} [args] @returns {string} */
    use({ kind = "discretion", provision = null, decider = null, subject = null, value = null } = {}) {
      const p = sw.passage();
      const cite = { captureSha: p.capSha, extent: { kind: "pdf-page", page: 0 } };
      const parts = [[decider, "decider"], [subject, "subject"]].filter(([e]) => e).map(([entityId, role]) => ({ entityId, role, attestation: 0 }));
      const common = { attestations: [{ testimony: `I saw the ${kind}.`, ...(value !== null ? { value } : {}) }], participants: parts, by: BOB };
      const r = kind === "assessment"
        ? ev.recordAssessment({ provision: provision ?? { standard: "STD-none" }, unmet: [], ...common })
        : ev.recordDiscretion({ kind, ...(provision ? { provision } : {}), statedReason: "none", outcome: { value: "granted", extent: cite },
                                ...(kind === "waiver" ? { scope: cite } : {}), ...common });
      if (!r.ok || !("event_id" in r) || typeof r.event_id !== "string") return fail("use", r);
      return r.event_id;

    },
    /** A real line (lines R1), on bob's testimony; withdrawn when asked. @param {LineArgs} args @returns {string} */
    line({ kind, from, to, withdrawn = false }) {
      const r = lines.recordLine({ kind, from, to, basis: { statement: `the ${kind} the test states` }, by: BOB });
      if (!("ok" in r) || !r.ok || !("line_id" in r) || r.line_id === undefined) return fail("line", r);

      if (withdrawn) { const x = lines.withdrawLine({ lineId: r.line_id, reason: "the test withdraws it", by: BOB }); if (!x.ok) fail("withdrawal", x); }
      return r.line_id;
    },
    /** A real money fact (money R1) read from a fresh passage: `amount` an exact decimal, `precision`, `kind`, the
     *  parties (`from`/`to` `{entity?, fund?}`), `concerns`. Its id. @param {FactArgs} [args] @returns {string} */
    fact({ amount = "100.00", precision = "exact", kind = "payment", from = { fund: E.fund }, to = null, concerns = [], low, high } = {}) {
      const p = sw.passage();
      const r = money.recordFact({ amount: precision === "range" ? { low, high } : amount,
        as_read: `$${amount}`, currency: "USD", sign: "+", precision, kind, phase: "actual", stage: kind === "payment" ? "paid" : "incurred", basis: "cash",
        period: { from: "2026-01-01", to: "2026-12-31", precision: "day", zone: ZONE }, from, ...(to ? { to } : {}), concerns,
        source: { capture_sha: p.capSha, extent: { kind: "pdf-page", page: 0 } }, by: BOB });
      if (!r.ok) fail("money fact", r);
      return r.fact_id;
    },
    /** A captured document's passage (content id, bundle and capture), through promotion and content. */
    passage: (/** @type {[string?, { page?: number, address?: string | null, retrieved?: string, text?: string | null }?]} */ ...a) => sw.passage(...a),
    /** A project owned by `owner` (a member id), through promotion: its contents are fenced from others. */
    project: (/** @type {string} */ owner) => sw.project(`Project ${++n}`, owner),
    /** The ops map over a request with `query` and `body`. @param {string} [query] @param {Given} [body] @returns {DutiesOpsTable} */
    ops(query = "", body = null) {
      const u = new URL(`http://x/?${query}`);
      /** @type {OpsUrl} */
      const url = { searchParams: { get: (name) => u.searchParams.get(name) } };
      return dutiesOps(duties, url, body);
    },
    /** A valid duty's fields over the real modules, with `over` laid on top. @param {FieldsIn} [over] @returns {FieldsOut} */
    fields(over = {}) {
      if (!w.recordsLaw) w.recordsLaw = w.standard();
      /** @type {FieldsOut} */
      const out = {
        modality: "duty", obligor: E.clerk, obligee: E.group,
        performance: { act: "respond to the records request" },
        source: { kind: "standard", standard: w.recordsLaw, portion: "s7922" },
        trigger: { kind: "date", date: "2026-02-02" },
        time: { basis: "rule", rule: "records_response", applies_to: "records_request" },
      };
      /* `over` laid on top, as a spread lays it */
      for (const [k, v] of Object.entries(over)) out[k] = v;
      return out;
    },
    /** A duty declared by `by` with the valid fields and `over` laid on top. @param {FieldsIn} [over] @param {string} [by] @returns {AdoptAnswer} */
    declare(over = {}, by = BOB) {
      const a = w.fields(over);
      a.clause = "s7922(a): respond within 10 days";
      a.by = by;
      return duties.declare(a);
    },
  };
  return w;
}
