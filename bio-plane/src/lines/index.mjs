/* lines (layer 5; T33-27, K1441, K1443, K1453, K1455, K1470): the dated, cited, graded lines between registered
   entities (`build/requirements/lines.md`). The structure of bodies and offices, who held each post and in what
   capacity, people's memberships, schooling, credentials, interests and ties, and the parties and links of
   proceedings. A line is a claim about the world: its assertion and each end's resolution are graded apart and never
   combined. It answers the structure and the holder of an office as of a date, `undetermined` where the record does
   not settle it, and is the one home of `holderAt`. It holds no amount (money given is a money fact) and walks no
   chain (that is `explore`'s).

   Reached through `linesOf(ctx)` (K61). Acts and reads: `recordLine` (R1–R5), the bound cache (R6, R7),
   `withdrawLine`, `readLine`, `linesOf` (R8, R9), `structureAt` (R10), `holderAt` (R11, R12), `partiesOf` and
   `proceedingLinks` (R13, R23), the connection owner's `neighbours` (R14), the vocabularies (R15), the ops map (R16), the
   read contract (R17, `schema.mjs`), the store gate (R18), sight and the table classes (R19), and no conclusion drawn
   (R20). `entities` and `events` are the services this module reads its ends and its event bounds through. */
import { recordOf } from "../record-core/index.mjs";
import { viewerPredicate } from "../membership/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { canonicalExtent, checkContentExtent, contentOf } from "../content/index.mjs";
import { noSuchEntity, noEntity, notAProceeding, entitiesOf } from "../entities/index.mjs";
import { eventsOf } from "../events/index.mjs";
import { isHypothesisId, isMachineIdentity, ISO_TS_RE, SHARED_ACT_CHECKS } from "../record-grammar/index.mjs";
import { validAt, bounds as dtBounds, compare } from "../civil-time/index.mjs";
import { defaultRegistry, BOUNDS } from "../connection-grammar/index.mjs";
import { governingZone } from "../../../jurisdictions/index.mjs";
import { LINES_SCHEMA, LINES_TABLES, LINES_ADDITIVE_COLUMNS } from "./schema.mjs";
import { LINE_KINDS, STRUCTURE_KINDS, PEOPLE_KINDS, PROCEEDING_KINDS, CAPACITIES, ROLES, END_KINDS, OWNER,
         CONNECTION_KINDS, connectionKind, lineKindOf, PARTY_ROLES, OCDS_PARTY_ROLES } from "./vocab.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { reason, asReason, reasonText } from "./reasons.mjs";

export { reasonText, LINE_KINDS, STRUCTURE_KINDS, PEOPLE_KINDS, PROCEEDING_KINDS, CAPACITIES, ROLES, PARTY_ROLES, OCDS_PARTY_ROLES,
         CONNECTION_KINDS, LINES_SCHEMA, LINES_TABLES };

/* ---- the kinds this module's interface states (S4) ---- */

/** @import { RecordCore, SqlValue, Row, MintExhausted, GateRefusal } from "../record-core/index.mjs" */
/** @import { ReadEntityAnswer, EntityByIdentifierAnswer, ResolutionsAnswer, NoSuchEntityRefusal, NoEntityRefusal, NotAProceedingRefusal } from "../entities/index.mjs" */
/** @import { Home, CaptureGrade } from "../provenance/index.mjs" */
/** @import { Ctx as ContentCtx } from "../content/extent.mjs" */

/** R24: a reason, a key with its fills (`reasons.mjs`), named here so a caller reads it from this module's interface.
 *  @typedef {import("./reasons.mjs").Reason} Reason */

/** A value bound to a statement's `?`, or none. @typedef {SqlValue | undefined} SqlBinding */
/** The store's SQL handle this module uses (`ctx.storage.sql`, or a test's stand-in): each statement's rows,
 *  record-core's `Row`, the cursor ending with no value.
 *  @typedef {{ exec(query: string, ...bindings: unknown[]): Iterable<Row, undefined, undefined> }} SqlHandle */
/** The storage a Durable Object hands in: its SQL handle, only read here. `storage` reads undefined on it, telling it
 *  from a state. @typedef {{ readonly sql: SqlHandle, readonly storage?: undefined }} Storage */
/** A Durable Object state, whose storage is only read here. @typedef {{ readonly storage: Storage }} DoState */
/** What a caller reaches this module over: a storage, or the state that holds one (K61). @typedef {Storage | DoState} Ctx */

/** A grade on either axis. @typedef {"A" | "B" | "C" | "D"} Grade */
/** A validity's precision. @typedef {"day" | "minute" | "second" | "edtf"} Precision */
/** An event bound's edge. @typedef {"start" | "end"} Edge */

/** The extra fields a refusal may carry beyond its code, detail and check (`refuse`). The free-form data fields carry
 *  the caller's own values, read as `unknown`.
 *  @typedef {{ check?: string, translation?: string, side?: string, event?: unknown,
 *    kinds?: readonly string[], roles?: readonly string[], capacities?: readonly string[],
 *    from_kind?: string | null, to_kind?: string | null, line_id?: unknown, extent_refusal?: unknown }} RefusalExtra */
/** A refusal this module answers: a false `ok`, its code (`reason` and `code` alike), a detail sentence, and the extras.
 *  @typedef {{ ok: false, reason: string, code: string, detail: string } & RefusalExtra} Refusal */

/** The provenance services this module reads a capture's home and grade through: what `provenance` answers.
 *  @typedef {{ homeOf(captureSha: string): Home | null, captureGrade(captureSha: string): CaptureGrade }} ProvenanceServices */
/** The content services this module reads a capture's reading context through: the context `content` answers.
 *  @typedef {{ contentContextFor?: (sha: string) => ContentCtx }} ContentServices */
/** The entities services this module resolves its ends through: what `entities` takes and answers.
 *  @typedef {{ has(entityId: unknown): boolean,
 *    readEntity(args?: { entityId?: unknown, viewer?: unknown }): ReadEntityAnswer,
 *    entityByIdentifier?: (args?: { scheme?: unknown, id?: unknown, at?: unknown }) => EntityByIdentifierAnswer,
 *    resolutionsFor(args?: { captureSha?: unknown, limit?: unknown, viewer?: unknown }): ResolutionsAnswer }} EntitiesServices */
/** The events services this module reads event bounds through (events states no answer of `readEvent` yet, so its
 *  members are read where they are).
 *  @typedef {{ readEvent?: (args: { eventId: string, viewer: string }) => ({ ok?: unknown, found?: unknown, event?: unknown, when?: unknown } | null | undefined),
 *    onWhenChanged?: (owner: string, fn: (change: unknown) => void) => unknown }} EventsServices */
/** A connection registry (`connection-grammar`): this module registers its owner and reads the owners.
 *  @typedef {{ registerOwner(arg: object): unknown, owners(): ReadonlyArray<{ owner?: unknown }> }} Registry */
/** The arguments a `neighbours` read takes (R14; `connection-grammar`'s battery). Each is read loosely, as the door hands it.
 *  @typedef {{ node?: unknown, kinds?: unknown, at?: unknown, page?: unknown, viewer?: unknown, scope?: unknown }} NeighboursArgs */
/** A gate over `lines l` for a viewer (`membership.viewerPredicate`), compiled to SQL and its bound values (R19).
 *  @typedef {{ sql: string, args: ReadonlyArray<SqlBinding> }} Gate */
/** The state `#judge` answers for a line at a date (R10, R21): held, out, or undetermined with why.
 *  @typedef {{ state: "in", current_through?: string } | { state: "out" } | { state: "undetermined", why: Reason }} Judged */

/** A validity bound as stored/normalised: an instant or date-time string, an event bound, or null ("not stated").
 *  @typedef {string | { event: string, edge: Edge } | null} StoredBound */
/** A validity as this module stores it in `valid_json`. @typedef {{ from: StoredBound, to: StoredBound, precision: string, zone: string }} Valid */
/** A resolved bound as civil-time reads it: an instant string, or a date-time. @typedef {string | { value: string, precision: string, zone: string }} DateTime */
/** A validity bound as a read answers it: as stored, an event bound with its cached edge as its `at` where the cache holds one.
 *  @typedef {string | null | { event: string, edge: Edge } | { event: string, edge: Edge, at: DateTime }} JudgedBound */
/** A validity as a read answers it (R9, R10). @typedef {{ from: JudgedBound, to: JudgedBound, precision: string, zone: string }} ValidView */
/** A line's dates not trusted: its cache differs from its rebuild (R7). @typedef {{ undetermined: true, why: Reason }} ValidUndetermined */
/** A `line_bound_cache` row this module writes. @typedef {{ line_id: string, from_instant: string | null, to_instant: string | null,
 *    precision: string, zone: string, from_precision: string | null, to_precision: string | null,
 *    from_zone: string | null, to_zone: string | null }} CacheRow */
/** The held cache for a line and whether it is stale (R7). @typedef {{ held: CacheRow | null, stale: boolean }} CacheState */
/** A line row, as its `lines` table holds it (R17; this module's own channel, decoded where it is read, R2).
 *  @typedef {{ line_id: string, kind: string, from_entity: string, to_entity: string, role: string | null,
 *    capacity: string | null, title: string | null, valid_json: string, from_event: string | null, to_event: string | null,
 *    basis_form: string, basis_json: string, capture_sha: string | null, sight_bundle: string | null,
 *    recorded_at: string | null, asserted_by: string, assertion: string, end_from: string, end_to: string, at: string,
 *    withdrawn: number }} LineRow */
/** A `line_current_through` row (R21; this module's own channel). @typedef {{ seq: number, line_id: string, day: string,
 *    basis_form: string, basis_json: string, capture_sha: string | null, sight_bundle: string | null, by_actor: string,
 *    at: string }} CurrentThroughRow */
/** A `line_withdrawals` row (R8; this module's own channel). @typedef {{ reason: string, by_actor: string, at: string }} WithdrawalRow */

/** What `#basis` reads a caller's basis into, or a refusal (R1, R4, R5). @typedef {{ form: string,
 *    basis: Record<string, unknown>, captureSha: string | null, sight: string | null, assertion: string,
 *    recordedAt?: string | null } | { refusal: Refusal }} BasisRead */
/** A resolved bound's instant and its precision and zone (R6). @typedef {{ v: string | null, p: string | null, z: string | null }} Resolved */
/** An override standing in for one event's `when` while it changes (R6). @typedef {{ eventId: string, after: Record<string, unknown> | null } | null} WhenOverride */

/** A line's basis as a read answers it: its form and the basis as recorded (R9). @typedef {{ form: string } & Record<string, unknown>} BasisView */
/** A withdrawal as a read answers it (R8). @typedef {{ by: string, at: string, reason: string }} Withdrawal */
/** One current-through statement as a read answers it (R21). @typedef {{ day: string, basis: BasisView, citation: string,
 *    by: string, at: string }} CurrentThroughStatement */
/** The latest current-through statement on a line, with the earlier ones it supersedes (R21).
 *  @typedef {CurrentThroughStatement & { superseded: CurrentThroughStatement[] }} CurrentThroughView */
/** A line's bounds as given and as cached (R9), with a register row's label (R5).
 *  @typedef {{ given: Valid, cached: { from: string | null, to: string | null, from_precision: string | null,
 *    to_precision: string | null, zone: string | null } | null, label?: string }} BoundsView */
/** A line as every read answers it (R9): its fields, its validity (undetermined where its cache is stale, R7), its
 *  bounds, basis and citation, both grade axes, its withdrawal, and an open-ended `holds` line's current-through (R21).
 *  @typedef {{ line_id: string, kind: string, from: string, to: string, role: string | null, capacity: string | null,
 *    title: string | null, valid: ValidView | ValidUndetermined, bounds: BoundsView, basis: BasisView, citation: string,
 *    recorded?: string, recorded_at?: string | null, asserted_by: string, assertion: string,
 *    ends: { from: string, to: string }, at: string, withdrawn: Withdrawal | null,
 *    current_through?: CurrentThroughView | null }} LineView */

/** `recordLine`'s answer (R1-R5): the line recorded, or a refusal (this module's, `entities`' for an end it does not
 *  hold, the store gate's, or record-core's when the allocator is spent).
 *  @typedef {{ ok: true, line_id: string, kind: string, from: string, to: string, assertion: string,
 *    ends: { from: string, to: string }, at: string } | Refusal | NoSuchEntityRefusal | GateRefusal | MintExhausted} RecordLineAnswer */
/** `withdrawLine`'s answer (R8): the withdrawal, `already` on a repeat, or a refusal.
 *  @typedef {{ ok: true, already?: true, line_id: string, withdrawn: Withdrawal } | Refusal} WithdrawLineAnswer */
/** `recordCurrentThrough`'s answer (R21). @typedef {Refusal | { ok: true, line_id: string, day: string, at: string }} RecordCurrentThroughAnswer */
/** `readLine`'s answer (R9). @typedef {{ ok: true, found: false, line_id: string } | { ok: true, found: true, line: LineView } | Refusal} ReadLineAnswer */
/** `linesOf`'s answer (R9): the lines at the entity's end, oldest first, bounded, `truncated` by reading one past.
 *  @typedef {{ ok: true, entity: string, direction: string, count: number, limit: number, truncated: boolean,
 *    lines: LineView[] } | Refusal | NoEntityRefusal} LinesOfAnswer */
/** A line `undetermined` at a date, with why (R10, R24). @typedef {{ line: LineView, why: Reason }} UndeterminedLine */
/** `structureAt`'s answer (R10): the lines held at `at`, and those undetermined there with why.
 *  @typedef {{ ok: true, entity: string, at: unknown, held: LineView[], undetermined: UndeterminedLine[],
 *    truncated: boolean } | Refusal | NoEntityRefusal} StructureAtAnswer */
/** A line `holderAt` names when it does not settle the holder (R11). @typedef {{ line_id: string, state: "in" } |
 *    { line_id: string, why: Reason, state: "undetermined" }} NamedLine */
/** `holderAt`'s answer (R11, R12): the one holder with its line, or `undetermined` with why and the lines it names.
 *  @typedef {{ ok: true, office: string, at: unknown, holder: string, line: LineView, capacity: string | null,
 *    basis: BasisView, assertion: string, ends: { from: string, to: string } } |
 *    { ok: true, office: string, at: unknown, holder: null, undetermined: true, why: Reason, lines: NamedLine[] } |
 *    Refusal | NoEntityRefusal | NoSuchEntityRefusal} HolderAtAnswer */
/** A party to a proceeding (R13). @typedef {{ party: string, role: string | null, line: LineView }} Party */
/** `partiesOf`'s answer (R13): every party, or as of `at` those held and those undetermined with why.
 *  @typedef {{ ok: true, proceeding: string, parties: Party[], truncated: boolean } |
 *    { ok: true, proceeding: string, at: unknown, parties: Party[], undetermined: Array<Party & { why: Reason }>, truncated: boolean } |
 *    Refusal | NoEntityRefusal | NoSuchEntityRefusal | NotAProceedingRefusal} PartiesOfAnswer */
/** One link of a proceeding (R13). @typedef {{ kind: string, direction: "out" | "in", other: string, line: LineView }} ProceedingLink */
/** `proceedingLinks`' answer (R13). @typedef {{ ok: true, proceeding: string, truncated: boolean, links: ProceedingLink[] } |
 *    NoEntityRefusal | NoSuchEntityRefusal | NotAProceedingRefusal} ProceedingLinksAnswer */
/** One line as a connection in `connection-grammar`'s shape, both grade axes kept (R14).
 *  @typedef {{ id: string, from: string, to: string, kind: string, owner: string, valid: ValidView,
 *    evidence: Array<Record<string, unknown>>, grade: { assertion: string, ends: [string, string] }, derived: null,
 *    role?: string, current_through?: string, undetermined?: { why: Reason } }} Connection */
/** `neighbours`' answer (R14): a page of connections, a hub named and never expanded, or a refusal.
 *  @typedef {{ items: Connection[], next?: { after: string | undefined, size: number } } |
 *    { items: Connection[], hub: { set_size: number, why: string, why_key: Reason } } |
 *    { refused: string, why: string }} NeighboursAnswer */
/** What `migrate` answers. @typedef {{ ok: true, already?: true }} Migrated */

/** The options `linesOf` and the constructor read on the first call (K61, K1563 (1)). @typedef {{ record?: RecordCore | null,
 *    provenance?: ProvenanceServices | null, content?: ContentServices | null, entities?: EntitiesServices | null,
 *    events?: EventsServices | null, registry?: Registry, now?: (() => string) | null }} LinesOpts */

/* R9: `linesOf`'s bound. */
export const LINES_LIMIT_DEFAULT = 100;
export const LINES_LIMIT_MAX = 500;
/* R10, R13: a structure or party read is bounded at the connection fan-out, `truncated` measured by reading one past. */
export const STRUCTURE_LIMIT = BOUNDS.fanout;
/* R8: a withdrawal's reason, at most. */
export const REASON_MAX = 2000;
/* R1: a testimony's statement, at most. */
export const STATEMENT_MAX = 4000;
/* R4: a profile entry backs a line with no capture behind it: graded one rank below a fetched capture (reading J1 (4)). */
export const PROFILE_ASSERTION_GRADE = "C";
/* Testimony, and an end a member linked that the cited capture does not resolve, are graded D. */
export const TESTIMONY_GRADE = "D";
export const MACHINE_VIEWER = "class:admin";
const GRADES = ["A", "B", "C", "D"];
const PRECISIONS = ["day", "minute", "second", "edtf"];
const EDGES = ["start", "end"];
const PROCEEDING_LINKS = ["appeal_of", "consolidated_with", "remanded_to", "arises_from"];
/* R6: a `line_bound_cache` row's columns, in the order `#cacheRow` builds them. */
/** @type {ReadonlyArray<keyof CacheRow>} */
const CACHE_COLUMNS = ["line_id", "from_instant", "to_instant", "precision", "zone", "from_precision", "to_precision", "from_zone", "to_zone"];

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is string} */
const filled = (v) => typeof v === "string" && v.trim() !== "";
/** @param {string} reason @param {string} detail @param {RefusalExtra} [extra] @returns {Refusal} */
const refuse = (reason, detail, extra = {}) => ({ ok: false, reason, code: reason, detail, ...extra });
/* R22 (K2610; record-grammar R29; K231): a basis refusal answers with record-grammar's one shared row C-33.40, its check,
   number and translation, never a bare code; the detail carries this site's particular. */
/** @param {string} detail @returns {Refusal} */
const noBasis = (detail) => {
  const row = SHARED_ACT_CHECKS.NO_BASIS;
  return refuse("NO_BASIS", detail, { check: row.check, translation: row.translation });
};
/** @param {unknown} v @returns {string} */
const json = (v) => JSON.stringify(v);
/** @param {SqlValue} s @returns {unknown} */
const parse = (s) => { try { return JSON.parse(/** @type {string} */ (s)); } catch { return null; } };
/* R2: `valid_json` and `basis_json` are this module's own columns; decoding them is a read of its own channel. */
/** @param {SqlValue} s @returns {Valid} */
const parseValid = (s) => /** @type {Valid} */ (parse(s));
/** @param {SqlValue} s @returns {Record<string, unknown>} */
const parseBasis = (s) => /** @type {Record<string, unknown>} */ (parse(s) ?? {});

/* ---- the vocabularies (R15) ---- */

/** R15: the closed kind list, frozen. @returns {readonly string[]} */
export const kinds = () => LINE_KINDS;
/** R15: the closed capacity list (`holds` only), frozen. @returns {readonly string[]} */
export const capacities = () => CAPACITIES;
/** R15: the closed role list of a kind, frozen; an empty list for a kind that takes none, null for no kind.
 *  @param {unknown} kind @returns {readonly string[] | null} */
export const roles = (kind) => (typeof kind === "string" && LINE_KINDS.includes(kind) ? ROLES[kind] ?? Object.freeze([]) : null);

/** @type {WeakMap<object, Lines>} */
const instances = new WeakMap();
/* K1563 (1): every instance made in this isolate, so the owner registered at load finds the one there is. */
/** @type {Set<Lines>} */
const live = new Set();
/** @param {unknown} host @returns {object} */
const storageOf = (host) => /** @type {object} */ (isObj(host) && host.storage ? host.storage : host);

/** R14, K1563 (1): the `neighbours` the owner registers at load. The registry passes `host` through unchanged: with a
 *  host, that host's instance answers; without one, the isolate's one instance; otherwise `OWNER_HOST_AMBIGUOUS`.
 *  @param {unknown} args @returns {NeighboursAnswer} */
export function ownerNeighbours(args) {
  const a = isObj(args) ? args : {};
  const { host, ...rest } = a;
  /** @type {Lines | null} */
  let l = null;
  if (host !== undefined && host !== null) l = instances.get(storageOf(host)) ?? null;
  else if (live.size === 1) l = [...live][0] ?? null;
  if (!l) return { refused: "OWNER_HOST_AMBIGUOUS",
                   why: host ? localize("lines.index.no_lines_instance_is_made", "no lines instance is made over that host")
                        : localize("lines.index.lines_instances_are_made", "{n} lines instances are made in this isolate and the read names no host", { n: live.size }) };
  return l.neighbours(rest);
}
/* R14: registered once, at load, into the registry the plane wires. */
defaultRegistry.registerOwner({ owner: OWNER, kinds: [...CONNECTION_KINDS], neighbours: ownerNeighbours });

/** K61, K1563 (1): one instance per storage, `linesOf(host)`. `opts` is read on the first call only: `record`,
 *  `provenance`, `content`, `entities` and `events` (each its module's instance for `ctx` when not given: the services
 *  lines reads its passages, ends and event bounds through), `registry` (a connection registry other than the default,
 *  for a test) and `now` (a clock). */
/* `ctx` is a host with its storage, as provenance and content take it ("A user states the host its providers accept"). */
/** @param {DoState} ctx @param {LinesOpts} [opts] @returns {Lines} */
export function linesOf(ctx, opts = {}) {
  /** @type {Ctx} a bare storage is still read as one, as before */
  const given = ctx;
  const storage = given && given.storage ? given.storage : given;
  let l = instances.get(storage);
  if (!l) {
    const record = opts.record ?? recordOf(ctx);
    l = new Lines(storage, { ...opts, record,
                             provenance: opts.provenance ?? provenanceOf(ctx),
                             content: opts.content ?? contentOf(ctx),
                             entities: opts.entities ?? entitiesOf(ctx),
                             events: opts.events ?? /** @type {EventsServices} */ (eventsOf(ctx)) });
    instances.set(storage, l);
  }
  return l;
}

export class Lines {
  /** @type {SqlHandle} */ #sql;
  /** @type {RecordCore} */ #record;
  /** @type {ProvenanceServices} */ #provenance;
  /** @type {ContentServices | null} */ #content;
  /** @type {EntitiesServices} */ #entities;
  /** @type {EventsServices | null} */ #events;
  /** @type {Registry} */ #registry;
  /** @type {() => string} */ #now;
  #migrated = false;

  /** @param {Storage} storage @param {{ record?: RecordCore, provenance?: ProvenanceServices | null,
   *    content?: ContentServices | null, entities?: EntitiesServices | null, events?: EventsServices | null,
   *    registry?: Registry, now?: (() => string) | null }} [opts] */
  constructor(storage, { record, provenance = null, content = null, entities = null, events = null,
                         registry = defaultRegistry, now = null } = {}) {
    this.#sql = storage.sql;
    this.#record = /** @type {RecordCore} */ (record);
    this.#provenance = /** @type {ProvenanceServices} */ (provenance);
    this.#content = content;
    this.#entities = /** @type {EntitiesServices} */ (entities);
    this.#events = events;
    this.#registry = registry;
    this.#now = typeof now === "function" ? now : () => new Date().toISOString();
    if (!instances.has(storage)) instances.set(storage, this);
    live.add(this);
  }

  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r[0] ?? null; }
  /* R2: rows of this module's own tables, read back as its own kinds where they are decoded. */
  /** @param {string} q @param {...unknown} a @returns {LineRow[]} */
  #lineRows(q, ...a) { return /** @type {LineRow[]} */ (/** @type {unknown} */ (this.#rows(q, ...a))); }
  /** @param {string} q @param {...unknown} a @returns {LineRow | null} */
  #lineRow(q, ...a) { return this.#lineRows(q, ...a)[0] ?? null; }

  /* ---- boot (R6, R14, R18, R19) ---- */

  /** The tables, their declaration (R19), the store gate (R18), the one `onWhenChanged` registration (R6) and the one
   *  connection-owner registration into a registry other than the default (R14), at every boot, idempotent. A refusal of any registration is a defect of the
   *  wiring and throws. @returns {Migrated} */
  migrate() {
    const bare = LINES_SCHEMA.split("\n").map((l) => l.replace(/--.*$/, "")).join("\n");
    for (const st of bare.split(";")) { const t = st.trim(); if (t) this.#sql.exec(t); }
    for (const [table, column, decl] of LINES_ADDITIVE_COLUMNS)
      if (!this.#rows(`PRAGMA table_info(${table})`).some((c) => c.name === column)) this.#sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
    if (this.#migrated) return { ok: true, already: true };
    /** @param {string} what @param {unknown} r */
    const must = (what, r) => {
      if (isObj(r) && (r.ok === false || r.refused)) throw new Error(`lines: ${what} refused: ${String(r.reason || r.refused)} ${String(r.detail || r.why || "")}`);
    };
    must("declareTable", this.declareTables());
    must("registerStoreGate", this.#record.registerStoreGate(OWNER, "lines", (row) => Lines.gateCheck(row)));
    if (this.#events && typeof this.#events.onWhenChanged === "function")
      must("onWhenChanged", this.#events.onWhenChanged(OWNER, (change) => this.#whenChanged(change)));
    /* A registry other than the default (a test's own) is registered here, bound to this instance. */
    if (this.#registry && this.#registry !== defaultRegistry && !(this.#registry.owners().some((o) => o.owner === OWNER)))
      must("registerOwner", this.#registry.registerOwner({ owner: OWNER, kinds: [...CONNECTION_KINDS],
                                                           neighbours: (/** @type {NeighboursArgs} */ a) => this.neighbours(a) }));
    this.#migrated = true;
    return { ok: true };
  }

  /** R19 (plan T33, Rules (6)): every table declared explicitly. The registry of lines is group-wide and cleared by
   *  the whole-store purge only; a line follows its source's sight; `line_bound_cache` is derived and rebuildable. */
  declareTables() {
    const base = { purge: "clear", expunge: "none", version_chain: false, keys: [] };
    return this.#record.declareTable(OWNER, [
      { ...base, name: "lines", export: "yes", sight: "source", derive: "stored" },
      { ...base, name: "line_withdrawals", export: "yes", sight: "source", derive: "stored" },
      { ...base, name: "line_current_through", export: "yes", sight: "source", derive: "stored" },
      { ...base, name: "line_bound_cache", export: "yes", sight: "source", derive: "derived-rebuildable",
        key: ["line_id"], rebuild: (scope) => this.#rebuildRows(scope) },
    ]);
  }

  /** R18: the one-home checks every write to `lines` passes inside its transaction: no amount, no total, no
   *  hypothesis id as an end or in the basis. Answers a refusal `{code}` or null. */
  /** @param {unknown} row @returns {{ code: string, detail: string } | null} */
  static gateCheck(row) {
    if (!isObj(row)) return { code: "LINE_ROW_MALFORMED", detail: localize("lines.index.a_line_row_is_an", "a line row is an object") };
    const money = Object.keys(row).find((k) => /amount|currency|total|sum/i.test(k));
    if (money) return { code: "LINE_HOLDS_NO_AMOUNT", detail: localize("lines.index.a_line_holds_no_amount", "a line holds no amount ({money}): money given or received is a money fact", { money: String(money) }) };
    /** @type {unknown[]} */
    const ids = [row.from_entity, row.to_entity];
    const basis = typeof row.basis_json === "string" ? parse(row.basis_json) : row.basis;
    /** @param {unknown} v */
    const walk = (v) => { if (typeof v === "string") ids.push(v); else if (isObj(v)) Object.values(v).forEach(walk); else if (Array.isArray(v)) /** @type {unknown[]} */ (v).forEach(walk); };
    walk(basis);
    const hyp = ids.find((v) => isHypothesisId(v));
    if (hyp) return { code: "LINE_NO_HYPOTHESIS", detail: localize("lines.index.hyp_is_a_hypothesis_it", "{hyp} is a hypothesis: it is never an end or a basis of a line (K1467)", { hyp: String(hyp) }) };
    return null;
  }

  /* ---- the jurisdiction view (R3) ---- */

  #zone() {
    try {
      const ids = this.#record.getSetting("jurisdiction_profiles");
      const g = governingZone(ids, this.#record.getSetting("team_time_zone")); /* K5292 (jurisdictions R98) */
      return filled(g) ? g : null;
    } catch { return null; }
  }

  /* ---- sight (R19; K1489) ---- */

  /* The viewer's gate over `lines l`: a machine or the founder sees every line, an absent or unknown viewer none, a
     member every group-wide line and a fenced one only where membership lets them see its bundle. */
  /** @param {unknown} viewer @returns {Gate} */
  #gate(viewer) {
    const g = viewerPredicate(viewer);
    if (g.scope === "member") return { sql: "1=1", args: [] };
    if (g.scope === "DENY") return { sql: "0=1", args: [] };
    return { sql: `(l.sight_bundle IS NULL OR EXISTS (SELECT 1 FROM bundles b WHERE b.bundle_id = l.sight_bundle AND (${g.sql})))`,
             args: g.args };
  }
  /** @param {string} lineId @param {unknown} viewer @returns {LineRow | null} */
  #visible(lineId, viewer) {
    const g = this.#gate(viewer);
    return this.#lineRow(`SELECT l.* FROM lines l WHERE l.line_id = ? AND ${g.sql}`, lineId, ...g.args);
  }

  /* ---- ends (R1, R2, R4) ---- */

  /** @param {string} id @returns {string | null} */
  #entityKind(id) {
    try {
      const r = this.#entities.readEntity({ entityId: id, viewer: MACHINE_VIEWER });
      return r.ok && r.found ? r.entity.kind : null;
    } catch { return null; }
  }
  /** @param {unknown} ident @returns {string | null} */
  #byIdentifier(ident) {
    if (!isObj(ident) || !filled(ident.scheme) || !filled(ident.id) || typeof this.#entities.entityByIdentifier !== "function") return null;
    try {
      const r = this.#entities.entityByIdentifier?.({ scheme: ident.scheme, id: ident.id });
      return isObj(r) && !r.undetermined && filled(r.entity_id) ? r.entity_id : null;
    } catch { return null; }
  }
  /* An end's resolution grade in a capture: its strongest resolution there, or null when it is not resolved there. */
  /** @param {string} captureSha @param {string} entityId @returns {string | null} */
  #resolutionIn(captureSha, entityId) {
    try {
      const r = this.#entities.resolutionsFor({ captureSha, limit: 5000, viewer: MACHINE_VIEWER });
      const rs = r.ok ? r.resolutions : [];
      const gs = rs.filter((x) => x.entity_id === entityId).map((x) => x.grade);
      return GRADES.find((g) => gs.includes(g)) ?? null;
    } catch { return null; }
  }

  /* ---- bounds (R3, R6) ---- */

  /* An event's `when`, read through `events` (its R26): `{start, end, precision, zone, value}`, `start` and `end` the
     instants of its span; null when the event has no `when` (or it reads stale), undefined when no such event is held. */
  /** @param {string} eventId @returns {Record<string, unknown> | null | undefined} */
  #when(eventId) {
    if (!this.#events || typeof this.#events.readEvent !== "function") return undefined;
    /** @type {{ ok?: unknown, found?: unknown, event?: unknown, when?: unknown } | null | undefined} */
    let a;
    try { a = this.#events.readEvent?.({ eventId, viewer: MACHINE_VIEWER }); } catch { return undefined; }
    if (!a || a.ok === false || a.found === false) return undefined;
    const ev = isObj(a.event) ? a.event : a;
    const w = ev.when;
    return isObj(w) && !w.undetermined && (w.value != null || w.end != null) ? w : null;
  }

  /* R3: a bound as given, read into `null`, a value string at the validity's precision, or `{event, edge}`; or a
     refusal. */
  /** @param {unknown} b @param {string} side @param {string} precision @param {string} zone
   *  @returns {{ b: StoredBound } | { refusal: Refusal }} */
  #bound(b, side, precision, zone) {
    if (b === undefined || b === null) return { b: null };
    if (typeof b === "string") return this.#value(b, side, precision, zone);
    if (!isObj(b)) return { refusal: refuse("BAD_DATE", localize("lines.index.the_validitys_side_is_a", "the validity's {side} is a date-time value, an event bound or null", { side: String(side) })) };
    const hasValue = b.value !== undefined && b.value !== null;
    const hasEvent = b.event !== undefined && b.event !== null;
    if (hasValue && hasEvent) return { refusal: refuse("BOUND_BOTH", localize("lines.index.the_validitys_side_gives_both", "the validity's {side} gives both a value and an event; a bound is one or the other", { side: String(side) }) , { side }) };
    if (hasValue) return typeof b.value === "string" ? this.#value(b.value, side, precision, zone)
      : { refusal: refuse("BAD_DATE", localize("lines.index.the_validitys_side_value_is", "the validity's {side} value is a string", { side: String(side) }), { side }) };
    if (hasEvent) {
      if (!filled(b.event) || this.#when(b.event) === undefined)
        return { refusal: refuse("NO_SUCH_EVENT", localize("lines.index.the_validitys_side_names_an", "the validity's {side} names an event the record does not hold", { side: String(side) }), { side, event: b.event ?? null }) };
      if (typeof b.edge !== "string" || !EDGES.includes(b.edge))
        return { refusal: refuse("BAD_EDGE", localize("lines.index.an_event_bound_names_the", "an event bound names the edge start or end of the event's when"), { side }) };
      return { b: { event: b.event, edge: /** @type {Edge} */ (b.edge) } };
    }
    return { b: null };
  }
  /** @param {string} v @param {string} side @param {string} precision @param {string} zone
   *  @returns {{ b: StoredBound } | { refusal: Refusal }} */
  #value(v, side, precision, zone) {
    /** @type {{ refused: string, why: string } | { earliest: string | null, latest: string | null }} */
    let r;
    try { r = dtBounds({ value: v, precision, zone }); } catch (e) { r = { refused: "DATE_INVALID", why: String(e instanceof Error ? e.message : e) }; }
    if ("refused" in r) return { refusal: refuse("BAD_DATE", localize("lines.index.the_validitys_side_v_is", "the validity's {side} {v} is not a {precision}-precision date-time in {zone}: {why}", { side: String(side), v: String(v), precision: String(precision), zone: String(zone), why: String(r.why) }), { side }) };
    return { b: v };
  }

  /* R6: a bound's resolved value: a value as given; an event bound as that event's `when` edge (`override` stands in
     for one event's `when` while it changes); null ("not stated") when the event has no `when`. An edge is the event's
     own date-time, which a `from` reads from its first instant and a `to` through its last (a day is never its
     midnight, K1464). An event known only "on or before" an instant (events R24's upper bound) has no start, and its
     end is that instant. A `when` held with no zone has no span, so it resolves nothing. */
  /** @param {StoredBound} b @param {Valid} valid @param {WhenOverride} [override] @returns {Resolved} */
  #resolve(b, valid, override) {
    /** @type {Resolved} */
    const none = { v: null, p: null, z: null };
    if (b === null) return none;
    if (typeof b === "string") return { v: b, p: valid.precision, z: valid.zone };
    const w = override && override.eventId === b.event ? override.after : this.#when(b.event);
    if (!isObj(w)) return none;
    if (w.precision === "upper_bound")
      return b.edge === "end" && typeof w.end === "string" && ISO_TS_RE.test(w.end) ? { v: w.end, p: "instant", z: "UTC" } : none;
    if (!filled(w.value) || !filled(w.zone) || typeof w.precision !== "string" || !PRECISIONS.includes(w.precision)) return none;
    return { v: w.value, p: w.precision, z: w.zone };
  }
  /* A resolved bound as civil-time reads it: an instant string, or a date-time. */
  /** @param {string} v @param {string | null} p @param {string | null} z
   *  @returns {string | { value: string, precision: string, zone: string }} */
  static #dt(v, p, z) { return p === "instant" ? v : { value: v, precision: /** @type {string} */ (p), zone: /** @type {string} */ (z) }; }
  /** @param {string} lineId @param {Valid} valid @param {WhenOverride} [override] @returns {CacheRow} */
  #cacheRow(lineId, valid, override = null) {
    const f = this.#resolve(valid.from, valid, override), t = this.#resolve(valid.to, valid, override);
    return { line_id: lineId, from_instant: f.v, to_instant: t.v, precision: valid.precision, zone: valid.zone,
             from_precision: f.p, to_precision: t.p, from_zone: f.z, to_zone: t.z };
  }
  /** @param {CacheRow} row */
  #writeCache(row) {
    const cols = CACHE_COLUMNS;
    this.#sql.exec(`INSERT OR REPLACE INTO line_bound_cache (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
                   ...cols.map((c) => row[c]));
  }
  /* R77's rebuild, for `rebuildAndCompare` and `rebuildDerived`. */
  /** @param {unknown} scope @returns {CacheRow[]} */
  #rebuildRows(scope) {
    const rows = isObj(scope) && filled(scope.line_id)
      ? this.#lineRows(`SELECT line_id, valid_json FROM lines WHERE line_id = ?`, scope.line_id)
      : this.#lineRows(`SELECT line_id, valid_json FROM lines`);
    return rows.map((r) => this.#cacheRow(r.line_id, parseValid(r.valid_json)));
  }

  /* R6: `events` tells this module, inside the transaction that moves an event's `when`, so every line bounded by it
     moves its cache in that transaction. A throw fails the write (events R15). */
  /** @param {unknown} change */
  #whenChanged(change) {
    if (!isObj(change)) return;
    const eventId = change.eventId;
    if (!filled(eventId)) return;
    /** @type {WhenOverride} */
    const override = { eventId, after: isObj(change.after) ? change.after : null };
    for (const r of this.#lineRows(`SELECT line_id, valid_json FROM lines WHERE from_event = ? OR to_event = ?`, eventId, eventId))
      this.#writeCache(this.#cacheRow(r.line_id, parseValid(r.valid_json), override));
  }

  /* R7: the held cache, and whether it equals its rebuild. A missing, marked or differing row is stale. */
  /** @param {LineRow} line @returns {CacheState} */
  #cacheOf(line) {
    const held = this.#one(`SELECT * FROM line_bound_cache WHERE line_id = ?`, line.line_id);
    let marked = false;
    try { marked = this.#record.readDerived(OWNER, "line_bound_cache", line.line_id).stale === true && !!held; } catch { marked = true; }
    const rebuilt = this.#cacheRow(line.line_id, parseValid(line.valid_json));
    const same = !!held && CACHE_COLUMNS.every((k) => (held[k] ?? null) === (rebuilt[k] ?? null));
    /* R2: the held row is this module's own `line_bound_cache` row */
    return { held: /** @type {CacheRow | null} */ (/** @type {unknown} */ (held)), stale: !held || marked || !same };
  }

  /* The validity a line is judged by: its stated values, and each event bound with the cached edge as its `at`. */
  /** @param {LineRow} line @param {CacheState} cache @returns {ValidView} */
  #validFor(line, cache) {
    const valid = parseValid(line.valid_json);
    /** @param {StoredBound} b @param {"from" | "to"} which @returns {JudgedBound} */
    const side = (b, which) => {
      if (b === null || typeof b === "string") return b;
      const v = cache.held ? cache.held[`${which}_instant`] : null;
      return v === null || v === undefined || cache.stale ? { event: b.event, edge: b.edge }
        : { event: b.event, edge: b.edge, at: Lines.#dt(v, cache.held?.[`${which}_precision`] ?? null, cache.held?.[`${which}_zone`] ?? null) };
    };
    return { from: side(valid.from, "from"), to: side(valid.to, "to"), precision: valid.precision, zone: valid.zone };
  }

  /* R10's rule: `in`, `out` or `{undetermined: why}` at `at`. A stale cache is undetermined, "cache stale" (R7). A day
     string is read as that day in the line's own zone. R21: an open-ended `holds` line is `in` at a date no later than
     the current-through day the viewer may see, and stays `undetermined` after it (never `out`). */
  /** @param {LineRow} line @param {unknown} at @param {unknown} viewer @returns {Judged} */
  #judge(line, at, viewer) {
    const cache = this.#cacheOf(line);
    if (cache.stale) return { state: "undetermined", why: reason("lines.why.cache_stale") };
    const valid = this.#validFor(line, cache);
    const date = typeof at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(at) ? { value: at, precision: "day", zone: valid.zone } : at;
    /** @param {unknown} v @returns {"in" | "out" | { undetermined: true, why?: unknown, refused?: unknown }} */
    const judge = (v) => { try { return /** @type {"in" | "out" | { undetermined: true, why?: unknown, refused?: unknown }} */ (validAt(/** @type {import("../civil-time/values.mjs").ValidityRecord} */ (/** @type {unknown} */ ({ valid: v, basis: null })), /** @type {string | { value: string, precision: string, zone: string }} */ (date))); } catch (e) { return { undetermined: true, why: asReason(String(e instanceof Error ? e.message : e)) }; } };
    const r = judge(valid);
    if (r === "in" || r === "out") return { state: r };
    const ct = this.#currentThrough(line, viewer);
    if (ct && judge({ ...valid, to: ct.day, precision: "day" }) === "in") return { state: "in", current_through: String(ct.day) };
    const why = r.why ? asReason(r.why) : reason("lines.why.date_unreadable", { refused: String(r.refused) });
    return { state: "undetermined", why: ct ? reason("lines.why.stated_current_through", { why, day: String(ct.day) }) : why };
  }

  /* ---- current through (R21) ---- */

  /* The latest current-through statement on an open-ended `holds` line that `viewer` may see, or null. */
  /* R2: rows of this module's own `line_current_through`, read back as its own kind. */
  /** @param {LineRow} line @param {unknown} viewer @param {string} limit @returns {CurrentThroughRow[]} */
  #currentThroughRows(line, viewer, limit) {
    const g = this.#gate(viewer);
    return /** @type {CurrentThroughRow[]} */ (/** @type {unknown} */ (this.#rows(
      `SELECT l.* FROM line_current_through l WHERE l.line_id = ? AND ${g.sql} ORDER BY l.seq DESC${limit}`, line.line_id, ...g.args)));
  }
  /** @param {LineRow} line @param {unknown} viewer @returns {CurrentThroughRow | null} */
  #currentThrough(line, viewer) {
    if (line.kind !== "holds" || parseValid(line.valid_json).to !== null) return null;
    return this.#currentThroughRows(line, viewer, " LIMIT 1")[0] ?? null;
  }
  /** @param {LineRow} line @param {unknown} viewer @returns {CurrentThroughView | null} */
  #currentThroughView(line, viewer) {
    if (line.kind !== "holds" || parseValid(line.valid_json).to !== null) return null;
    const rows = this.#currentThroughRows(line, viewer, "");
    /** @param {CurrentThroughRow} r @returns {CurrentThroughStatement} */
    const view = (r) => { const b = parseBasis(r.basis_json); return { day: r.day, basis: { form: r.basis_form, ...b }, citation: Lines.#citation(r.basis_form, b), by: r.by_actor, at: r.at }; };
    return rows[0] ? { ...view(rows[0]), superseded: rows.slice(1).map(view) } : null;
  }

  /** R21: a member's, or a source's own, "current as of" statement on an open-ended `holds` line, with its citation
   *  and day. The machine records one only from a system rule (R4). A later one supersedes; the earlier is kept. */
  /** @param {{ lineId?: unknown, day?: unknown, basis?: unknown, by?: unknown }} [args]
   *  @returns {RecordCurrentThroughAnswer} */
  recordCurrentThrough({ lineId, day, basis, by } = {}) {
    const line = filled(lineId) ? this.#lineRow(`SELECT * FROM lines WHERE line_id = ?`, lineId) : null;
    if (!line) return refuse("NO_SUCH_LINE", localize("lines.index.no_line_with_that_id", "no line with that id is held"), { line_id: lineId ?? null });
    if (line.withdrawn) return refuse("LINE_WITHDRAWN", localize("lines.index.a_withdrawn_line_takes_no", "a withdrawn line takes no current-through statement"));
    if (line.kind !== "holds") return refuse("NOT_A_HOLDS_LINE", localize("lines.index.only_a_holds_line_is", "only a holds line is stated current through a day"));
    if (parseValid(line.valid_json).to !== null) return refuse("END_STATED", localize("lines.index.this_line_states_its_end", "this line states its end; a current-through statement is for a line with none"));
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || "refused" in dtBounds({ value: day, precision: "day", zone: "UTC" }))
      return refuse("BAD_DATE", localize("lines.index.a_current_through_day_is", "a current-through day is a calendar day, YYYY-MM-DD"));
    const b = this.#basis(basis, by);
    if ("refusal" in b) return b.refusal;
    if (isMachineIdentity(by) && b.form !== "rule")
      return refuse("MACHINE_NEEDS_IDENTIFIERS", localize("lines.index.the_machine_records_a_current", "the machine records a current-through statement only from a system rule (K1443)"));
    if (!filled(by)) return refuse("NO_BY", localize("lines.index.a_statement_is_recorded_by", "a statement is recorded by the act's stamped author"));
    const at = this.#now();
    return this.#record.transact(() => {
      this.#sql.exec(`INSERT INTO line_current_through (line_id, day, basis_form, basis_json, capture_sha, sight_bundle, by_actor, at)
                      VALUES (?,?,?,?,?,?,?,?)`, lineId, day, b.form, json(b.basis), b.captureSha, b.sight, by, at);
      return { ok: true, line_id: /** @type {string} */ (lineId), day, at };
    });
  }
  /** @param {unknown} at @returns {Refusal | null} */
  static #atRefusal(at) {
    if (at === undefined || at === null || at === "") return refuse("NO_DATE", localize("lines.index.a_read_as_of_a", "a read as of a date names the date (`at`)"));
    if (typeof at === "string" && (ISO_TS_RE.test(at) || /^\d{4}-\d{2}-\d{2}$/.test(at))) return null;
    if (isObj(at) && typeof at.value === "string") return null;
    return refuse("BAD_DATE", localize("lines.index.at_is_a_day_an", "`at` is a day (YYYY-MM-DD), an instant (YYYY-MM-DDTHH:MM:SSZ) or a date-time {value, precision, zone}"));
  }

  /* ---- basis (R1, R4, R5, R19) ---- */

  /** @param {string} sha @param {unknown} viewer @returns {{ bundleId: string } | null} */
  #captureHeld(sha, viewer) {
    if (!/^[0-9a-f]{64}$/.test(sha)) return null;
    const home = this.#provenance.homeOf(sha);
    if (!home) return null;
    const g = viewerPredicate(viewer);
    if (g.scope === "member") return home;
    if (g.scope === "DENY") return null;
    return this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id = ? AND (${g.sql})`, home.bundleId, ...g.args) ? home : null;
  }
  /** @param {string} sha @returns {string} */
  #captureGrade(sha) {
    try { const g = this.#provenance.captureGrade(sha); return g && typeof g.grade === "string" && GRADES.includes(g.grade) ? g.grade : TESTIMONY_GRADE; }
    catch { return TESTIMONY_GRADE; }
  }

  /* A basis read into its form, or a refusal. `by` is the viewer the cited capture is checked against. */
  /** @param {unknown} basis @param {unknown} by @returns {BasisRead} */
  #basis(basis, by) {
    if (!isObj(basis)) return { refusal: noBasis(localize("lines.index.a_line_rests_on_a", "a line rests on a passage {captureSha, extent}, a system rule {rule, source} or a member's testimony (a statement)")) };
    if ("captureSha" in basis || "extent" in basis) {
      const sha = typeof basis.captureSha === "string" ? basis.captureSha.trim().toLowerCase() : "";
      if (!sha) return { refusal: refuse("NO_SHA", localize("lines.index.a_passage_names_its_capture", "a passage names its capture by its sha256")) };
      const home = this.#captureHeld(sha, by);
      if (!home) return { refusal: refuse("CAPTURE_NOT_HELD", localize("lines.index.the_record_holds_no_such", "the record holds no such capture, or it may not be seen")) };
      if (!isObj(basis.extent)) return { refusal: refuse("NO_EXTENT", localize("lines.index.a_passage_names_the_part", "a passage names the part of the capture it cites (an extent)")) };
      /** @type {{ reason?: unknown, detail?: unknown, code?: unknown } | null} */
      let bad = null;
      try {
        canonicalExtent(basis.extent);
        const ctx = this.#content && typeof this.#content.contentContextFor === "function" ? this.#content.contentContextFor?.(sha) : {};
        bad = checkContentExtent(basis.extent, ctx);
      } catch (e) { bad = { reason: "CONTENT_EXTENT_UNREADABLE", detail: String(e instanceof Error ? e.message : e) }; }
      if (bad) return { refusal: refuse("EXTENT_NOT_IN_CAPTURE", localize("lines.index.the_extent_is_not_a", "the extent is not a part of that capture: {v1}", { v1: String(bad.detail || bad.reason || bad.code) }), { extent_refusal: bad.reason || bad.code || null }) };
      return { form: "passage", basis: { captureSha: sha, extent: basis.extent }, captureSha: sha, sight: home.bundleId,
               assertion: this.#captureGrade(sha) };
    }
    if ("rule" in basis || "source" in basis) {
      if (!filled(basis.rule)) return { refusal: noBasis(localize("lines.index.a_system_rule_names_the", "a system rule names the rule it applies")) };
      const ids = isObj(basis.ids) ? { from: basis.ids.from ?? null, to: basis.ids.to ?? null } : null;
      const recordedAt = basis.recorded_at ?? null;
      if (recordedAt !== null && !(typeof recordedAt === "string" && ISO_TS_RE.test(recordedAt)))
        return { refusal: noBasis(localize("lines.index.a_register_rows_own_record", "a register row's own record instant is an instant (YYYY-MM-DDTHH:MM:SSZ)")) };
      const system = filled(basis.system) ? basis.system.trim() : null;
      if (typeof basis.source === "string") {
        const sha = basis.source.trim().toLowerCase();
        const home = this.#captureHeld(sha, by);
        if (!home) return { refusal: refuse("CAPTURE_NOT_HELD", localize("lines.index.the_system_rules_source_is", "the system rule's source is a capture the record does not hold, or it may not be seen")) };
        if (system && !recordedAt) return { refusal: noBasis(localize("lines.index.a_system_register_row_states", "a {system} register row states its own record instant (recorded_at)", { system })) };
        return { form: "rule", basis: { rule: basis.rule.trim(), source: sha, ...(ids ? { ids } : {}), ...(system ? { system } : {}),
                                        ...(recordedAt ? { recorded_at: recordedAt } : {}), ...(basis.row !== undefined ? { row: basis.row } : {}) },
                 captureSha: sha, sight: home.bundleId, assertion: this.#captureGrade(sha), recordedAt };
      }
      if (isObj(basis.source) && filled(basis.source.profile) && basis.source.entry !== undefined)
        return { form: "rule", basis: { rule: basis.rule.trim(), source: { profile: basis.source.profile, entry: basis.source.entry },
                                        ...(ids ? { ids } : {}) },
                 captureSha: null, sight: null, assertion: PROFILE_ASSERTION_GRADE, recordedAt: null };
      return { refusal: noBasis(localize("lines.index.a_system_rules_source_is", "a system rule's source is a held capture or a profile entry {profile, entry}")) };
    }
    if ("statement" in basis) {
      if (!filled(basis.statement)) return { refusal: refuse("NO_STATEMENT", localize("lines.index.a_members_testimony_states_what", "a member's testimony states what they know, in their own words")) };
      /** @type {SqlValue} */
      let sight = null;
      if (basis.project !== undefined && basis.project !== null) {
        const p = this.#one(`SELECT bundle_id FROM bundles WHERE bundle_id = ? AND object_type = 'project'`, String(basis.project));
        if (!p) return { refusal: noBasis(localize("lines.index.testimony_inside_a_project_names", "testimony inside a project names a project the record holds")) };
        sight = p.bundle_id ?? null;
      }
      return { form: "testimony", basis: { statement: basis.statement.trim().slice(0, STATEMENT_MAX), ...(sight ? { project: sight } : {}) },
               captureSha: null, sight: /** @type {string | null} */ (sight), assertion: TESTIMONY_GRADE };
    }
    return { refusal: noBasis(localize("lines.index.a_line_rests_on_a", "a line rests on a passage {captureSha, extent}, a system rule {rule, source} or a member's testimony (a statement)")) };
  }

  /* ---- recordLine (R1–R5) ---- */

  /** @param {{ kind?: unknown, from?: unknown, to?: unknown, role?: unknown, capacity?: unknown, title?: unknown,
   *    valid?: unknown, basis?: unknown, by?: unknown }} [args] @returns {RecordLineAnswer} */
  recordLine({ kind, from, to, role, capacity, title, valid, basis, by } = {}) {
    const k = typeof kind === "string" ? kind.trim() : "";
    if (!LINE_KINDS.includes(k))
      return refuse("UNKNOWN_LINE_KIND", localize("lines.index.a_lines_kind_is_one", "a line's kind is one of {LINE_KINDS}; money given or received is a money fact, never a line", { LINE_KINDS: String(LINE_KINDS.join(", ")) }),
                    { kinds: [...LINE_KINDS] });
    if (!filled(from) || !filled(to)) return refuse("NO_ENDS", localize("lines.index.a_line_names_both_its", "a line names both its ends (from and to), each a registered entity"));
    if (from === to) return refuse("SELF_LINE", localize("lines.index.a_line_runs_between_two", "a line runs between two different entities"));
    for (const [end, id] of [["from", from], ["to", to]])
      if (!this.#entities.has(id)) return noSuchEntity(id, { end });
    const fk = this.#entityKind(from), tk = this.#entityKind(to);
    const ek = END_KINDS[k];
    if (ek && ((ek.from && !ek.from.includes(/** @type {string} */ (fk))) || (ek.to && !ek.to.includes(/** @type {string} */ (tk)))))
      return refuse(ek.code, localize("lines.index.k_runs_from_v1_to", "{k} runs from {v1} to one of kind {to}", { k: String(k), v1: String(ek.from ? localize("lines.index.an_entity_of_kind", "an entity of kind {kinds}", { kinds: ek.from.join(" or ") }) : localize("lines.index.any_registered_entity", "any registered entity")), to: String(ek.to.join(" or ")) }),
                    { from_kind: fk, to_kind: tk });
    if (k === "holds" && fk !== "person")
      return refuse("HOLDER_NOT_A_PERSON", localize("lines.index.a_post_is_held_by", "a post is held by a person entity, the same entity across every role it has held (K1452)"), { from_kind: fk });
    const allowed = ROLES[k];
    if (role !== undefined && role !== null && role !== "" && (!allowed || !allowed.includes(/** @type {string} */ (role))))
      return refuse("BAD_ROLE", allowed ? localize("lines.index.k_takes_a_role_of", "{k} takes a role of {allowed}", { k: String(k), allowed: String(allowed.join(", ")) }) : localize("lines.index.k_takes_no_role", "{k} takes no role", { k: String(k) }), { roles: allowed ? [...allowed] : [] });
    if (k === "holds") {
      if (!filled(capacity)) return refuse("NO_CAPACITY", localize("lines.index.a_post_is_held_in", "a post is held in a capacity: {CAPACITIES}", { CAPACITIES: String(CAPACITIES.join(", ")) }));
      if (!CAPACITIES.includes(capacity)) return refuse("UNKNOWN_CAPACITY", localize("lines.index.a_capacity_is_one_of", "a capacity is one of {CAPACITIES}", { CAPACITIES: String(CAPACITIES.join(", ")) }), { capacities: [...CAPACITIES] });
    } else if (capacity !== undefined && capacity !== null && capacity !== "")
      return refuse("BAD_CAPACITY", localize("lines.index.only_a_holds_line_carries_cap", "only a holds line carries a capacity"));
    /* T34 (N573): a holds line's title as its basis words it, kept exactly as written, never normalised or mapped. */
    if (title !== undefined && title !== null) {
      if (k !== "holds") return refuse("BAD_TITLE", localize("lines.index.only_a_holds_line_carries", "only a holds line carries a title"));
      if (!filled(title)) return refuse("BAD_TITLE", localize("lines.index.a_title_is_the_posts", "a title is the post's title as the basis words it, a non-blank string"));
    }
    const b = this.#basis(basis, by);
    if ("refusal" in b) return b.refusal;
    /* R3 */
    const v = isObj(valid) ? valid : /** @type {Record<string, unknown>} */ ({});
    const precision = v.precision === undefined || v.precision === null ? "day" : v.precision;
    if (typeof precision !== "string" || !PRECISIONS.includes(precision)) return refuse("BAD_DATE", localize("lines.index.a_validitys_precision_is_one", "a validity's precision is one of {PRECISIONS}", { PRECISIONS: String(PRECISIONS.join(", ")) }));
    const zone = filled(v.zone) ? v.zone : this.#zone();
    const vf = this.#bound(v.from, "from", precision, zone ?? "UTC");
    if ("refusal" in vf) return vf.refusal;
    const vt = this.#bound(v.to, "to", precision, zone ?? "UTC");
    if ("refusal" in vt) return vt.refusal;
    if (!zone) return refuse("BAD_DATE", localize("lines.index.a_validity_carries_its_zone", "a validity carries its zone, and no zone is stated and the active profiles give none"));
    const norm = { from: vf.b, to: vt.b, precision, zone };
    const probe = this.#cacheRow("probe", norm);
    if (probe.from_instant !== null && probe.to_instant !== null) {
      /** @type {unknown} */
      let c;
      try {
        c = compare(Lines.#dt(probe.from_instant, probe.from_precision, probe.from_zone),
                    Lines.#dt(probe.to_instant, probe.to_precision, probe.to_zone));
      } catch { c = null; }
      if (c === "after") return refuse("BOUNDS_REVERSED", localize("lines.index.the_validitys_from_is_after", "the validity's from is after its to"));
    }
    /* R4: a machine records a line only from a system rule whose two ends its scheme identifiers name. */
    const machine = isMachineIdentity(by);
    const idFrom = b.form === "rule" && isObj(b.basis.ids) ? this.#byIdentifier(b.basis.ids.from) : null;
    const idTo = b.form === "rule" && isObj(b.basis.ids) ? this.#byIdentifier(b.basis.ids.to) : null;
    if (machine && !(b.form === "rule" && idFrom === from && idTo === to))
      return refuse("MACHINE_NEEDS_IDENTIFIERS", localize("lines.index.the_machine_records_a_line", "the machine records a line only from a system rule whose two ends are identified by scheme identifiers; a line from a name match is a member's act (K1443)"));
    if (!filled(by)) return refuse("NO_BY", localize("lines.index.a_line_is_recorded_by", "a line is recorded by the act's stamped author"));
    /* The ends' grades: A by a scheme identifier; the cited capture's resolution; D for testimony or an end the cited
       capture does not resolve (reading J1 (4)). */
    /** @param {string} id @param {string | null} byId @returns {string} */
    const endGrade = (id, byId) => {
      if (byId === id) return "A";
      if (b.form === "testimony" || !b.captureSha) return TESTIMONY_GRADE;
      return this.#resolutionIn(b.captureSha, id) ?? TESTIMONY_GRADE;
    };
    const ends = { from: endGrade(from, idFrom), to: endGrade(to, idTo) };
    const at = this.#now();
    const row = { kind: k, from_entity: from, to_entity: to, role: filled(role) ? role : null, capacity: k === "holds" ? capacity : null,
                  title: k === "holds" && filled(title) ? title : null,
                  valid_json: json(norm), from_event: isObj(norm.from) ? norm.from.event : null, to_event: isObj(norm.to) ? norm.to.event : null,
                  basis_form: b.form, basis_json: json(b.basis), capture_sha: b.captureSha, sight_bundle: b.sight,
                  recorded_at: b.recordedAt ?? null, asserted_by: by, assertion: b.assertion, end_from: ends.from, end_to: ends.to, at };
    return this.#record.transact(/** @returns {RecordLineAnswer} */ () => {
      const gate = this.#record.storeGate(OWNER, "lines", row, "insert");
      if (gate) return { ...gate, ok: false };
      const id = this.#record.allocId("LIN", at.slice(0, 4));
      if ("ok" in id) return id;
      const full = { line_id: id.id, ...row };
      const cols = Object.keys(full);
      this.#sql.exec(`INSERT INTO lines (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`, ...cols.map((c) => /** @type {Record<string, unknown>} */ (full)[c]));
      this.#writeCache(this.#cacheRow(id.id, norm));
      return { ok: true, line_id: id.id, kind: k, from, to, assertion: b.assertion, ends, at };
    });
  }

  /* ---- withdrawLine, readLine, linesOf (R8, R9) ---- */

  /* R2: a line's row of this module's own `line_withdrawals`, read back as its own kind. */
  /** @param {string} lineId @returns {WithdrawalRow | null} */
  #withdrawal(lineId) {
    return /** @type {WithdrawalRow | null} */ (/** @type {unknown} */ (this.#one(`SELECT reason, by_actor, at FROM line_withdrawals WHERE line_id = ?`, lineId)));
  }

  /** @param {{ lineId?: unknown, reason?: unknown, by?: unknown }} [args] @returns {WithdrawLineAnswer} */
  withdrawLine({ lineId, reason, by } = {}) {
    if (!filled(reason)) return refuse("NO_REASON", localize("lines.index.a_withdrawal_says_why_in", "a withdrawal says why, in the member's own words"));
    const line = filled(lineId) ? this.#one(`SELECT line_id, withdrawn FROM lines WHERE line_id = ?`, lineId) : null;
    if (!line || !filled(lineId)) return refuse("NO_SUCH_LINE", localize("lines.index.no_line_with_that_id", "no line with that id is held"), { line_id: lineId ?? null });
    if (!filled(by)) return refuse("NO_BY", localize("lines.index.a_withdrawal_is_made_by", "a withdrawal is made by the act's stamped author"));
    const held = this.#withdrawal(lineId);
    if (held) return { ok: true, already: true, line_id: lineId, withdrawn: { by: held.by_actor, at: held.at, reason: held.reason } };
    const at = this.#now();
    return this.#record.transact(/** @returns {WithdrawLineAnswer} */ () => {
      this.#sql.exec(`INSERT INTO line_withdrawals (line_id, reason, by_actor, at) VALUES (?,?,?,?)`, lineId, reason.trim().slice(0, REASON_MAX), by, at);
      this.#sql.exec(`UPDATE lines SET withdrawn = 1 WHERE line_id = ?`, lineId);
      return { ok: true, line_id: lineId, withdrawn: { by, at, reason: reason.trim().slice(0, REASON_MAX) } };
    });
  }

  /* R5: a register row's bounds are the source's account, labelled with its own record instant. */
  /** @param {Record<string, unknown>} basis @param {unknown} recordedAt @returns {string | null} */
  static #recordedLabel(basis, recordedAt) {
    return basis && filled(basis.system) && recordedAt ? word("lines.text.recorded", { system: String(basis.system), recorded_at: String(recordedAt) }) : null;
  }

  /* A line as every read answers it: its fields, basis and citation, both grade axes, its bounds as given and as
     cached, its withdrawal. A stale cache answers `valid` undetermined, "cache stale" (R7). */
  /** @param {LineRow} line @param {unknown} [viewer] @returns {LineView} */
  #view(line, viewer = null) {
    const cache = this.#cacheOf(line);
    const given = parseValid(line.valid_json);
    const basis = parseBasis(line.basis_json);
    const w = line.withdrawn ? this.#withdrawal(line.line_id) : null;
    const label = Lines.#recordedLabel(basis, line.recorded_at);
    return {
      line_id: line.line_id, kind: line.kind, from: line.from_entity, to: line.to_entity, role: line.role ?? null,
      capacity: line.capacity ?? null, title: line.title ?? null,
      valid: cache.stale ? { undetermined: true, why: reason("lines.why.cache_stale") } : this.#validFor(line, cache),
      bounds: { given, cached: cache.held ? { from: cache.held.from_instant ?? null, to: cache.held.to_instant ?? null,
                                              from_precision: cache.held.from_precision ?? null, to_precision: cache.held.to_precision ?? null,
                                              zone: cache.held.zone ?? null } : null,
                ...(label ? { label } : {}) },
      basis: { form: line.basis_form, ...basis }, citation: Lines.#citation(line.basis_form, basis),
      ...(label ? { recorded: label, recorded_at: line.recorded_at } : {}),
      asserted_by: line.asserted_by, assertion: line.assertion, ends: { from: line.end_from, to: line.end_to }, at: line.at,
      withdrawn: w ? { by: w.by_actor, at: w.at, reason: w.reason } : null,
      ...(line.kind === "holds" && given.to === null ? { current_through: this.#currentThroughView(line, viewer) } : {}),
    };
  }
  /** @param {unknown} form @param {Record<string, unknown>} basis @returns {string} */
  static #citation(form, basis) {
    if (form === "passage") return localize("lines.index.capture_sha", "capture {sha}", { sha: basis.captureSha });
    if (form === "rule") return typeof basis.source === "string" ? localize("lines.index.rule_capture_sha", "{rule}, capture {sha}", { rule: basis.rule, sha: basis.source })
      : localize("lines.index.rule_profile", "{rule}, profile {profile}", { rule: basis.rule, profile: isObj(basis.source) ? basis.source.profile : undefined });
    return word("events.text.member_testimony");
  }

  /** @param {{ lineId?: unknown, viewer?: unknown }} [args] @returns {ReadLineAnswer} */
  readLine({ lineId, viewer } = {}) {
    if (!filled(lineId)) return refuse("NO_LINE", localize("lines.index.a_line_is_read_by", "a line is read by its id (LIN-...)"));
    const line = this.#visible(lineId, viewer);
    if (!line) return { ok: true, found: false, line_id: lineId };
    return { ok: true, found: true, line: this.#view(line, viewer) };
  }

  /** @param {{ entity?: unknown, kinds?: unknown, direction?: unknown, limit?: unknown, viewer?: unknown }} [args] @returns {LinesOfAnswer} */
  linesOf({ entity, kinds: ks, direction = "both", limit, viewer } = {}) {
    if (!filled(entity)) return noEntity(localize("lines.index.lines_are_read_for_one", "lines are read for one registered entity, named by its id"));
    const kk = Lines.#kindList(ks, LINE_KINDS);
    if ("refusal" in kk) return kk.refusal;
    const dir = direction ?? "both";
    if (dir !== "from" && dir !== "to" && dir !== "both") return refuse("BAD_DIRECTION", localize("lines.index.direction_is_from_to_or", "direction is from, to or both"));
    const n = Number(limit);
    const cap = Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), LINES_LIMIT_MAX) : LINES_LIMIT_DEFAULT;
    const g = this.#gate(viewer);
    const end = dir === "from" ? "l.from_entity = ?" : dir === "to" ? "l.to_entity = ?" : "(l.from_entity = ? OR l.to_entity = ?)";
    const endArgs = dir === "both" ? [entity, entity] : [entity];
    const rows = this.#lineRows(`SELECT l.* FROM lines l WHERE ${end} AND l.kind IN (${kk.list.map(() => "?").join(",")}) AND ${g.sql}
                              ORDER BY l.at, l.line_id LIMIT ?`, ...endArgs, ...kk.list, ...g.args, cap + 1);
    const truncated = rows.length > cap;
    const page = truncated ? rows.slice(0, cap) : rows;
    return { ok: true, entity, direction: dir, count: page.length, limit: cap, truncated, lines: page.map((r) => this.#view(r, viewer)) };
  }

  /** @param {unknown} ks @param {readonly string[]} within @returns {{ list: unknown[] } | { refusal: Refusal }} */
  static #kindList(ks, within) {
    if (ks === undefined || ks === null || ks === "") return { list: [...within] };
    const list = Array.isArray(ks) ? /** @type {unknown[]} */ (ks) : String(ks).split(",").map((s) => s.trim()).filter(Boolean);
    const bad = list.find((k) => !within.includes(/** @type {string} */ (k)));
    if (bad !== undefined) return { refusal: refuse("UNKNOWN_LINE_KIND", localize("lines.index.bad_is_not_one_of", "{bad} is not one of {within}", { bad: String(bad), within: String(within.join(", ")) }), { kinds: [...within] }) };
    return { list };
  }

  /* The live lines at `entity` of `kinds`, visible to `viewer`, bounded, with `truncated` by reading one past. */
  /** @param {string} sqlEnd @param {readonly unknown[]} endArgs @param {readonly unknown[]} kindList @param {unknown} viewer
   *  @returns {{ rows: LineRow[], truncated: boolean }} */
  #liveAt(sqlEnd, endArgs, kindList, viewer) {
    const g = this.#gate(viewer);
    const rows = this.#lineRows(`SELECT l.* FROM lines l WHERE ${sqlEnd} AND l.withdrawn = 0 AND l.kind IN (${kindList.map(() => "?").join(",")})
                              AND ${g.sql} ORDER BY l.at, l.line_id LIMIT ?`, ...endArgs, ...kindList, ...g.args, STRUCTURE_LIMIT + 1);
    return { rows: rows.slice(0, STRUCTURE_LIMIT), truncated: rows.length > STRUCTURE_LIMIT };
  }

  /* ---- structureAt (R10) ---- */

  /** @param {{ entity?: unknown, at?: unknown, kinds?: unknown, viewer?: unknown }} [args] @returns {StructureAtAnswer} */
  structureAt({ entity, at, kinds: ks, viewer } = {}) {
    if (!filled(entity)) return noEntity(localize("lines.index.the_structure_is_read_around", "the structure is read around one registered entity, named by its id"));
    const bad = Lines.#atRefusal(at);
    if (bad) return bad;
    const kk = Lines.#kindList(ks, STRUCTURE_KINDS);
    if ("refusal" in kk) return kk.refusal;
    const { rows, truncated } = this.#liveAt("(l.from_entity = ? OR l.to_entity = ?)", [entity, entity], kk.list, viewer);
    /** @type {LineView[]} */
    const held = [];
    /** @type {UndeterminedLine[]} */
    const undetermined = [];
    for (const r of rows) {
      const j = this.#judge(r, at, viewer);
      if (j.state === "in") held.push(this.#view(r, viewer));
      else if (j.state === "undetermined") undetermined.push({ line: this.#view(r, viewer), why: j.why });
    }
    return { ok: true, entity, at, held, undetermined, truncated };
  }

  /* ---- holderAt (R11, R12): the one home ---- */

  /** @param {{ office?: unknown, at?: unknown, viewer?: unknown }} [args] @returns {HolderAtAnswer} */
  holderAt({ office, at, viewer } = {}) {
    if (!filled(office)) return noEntity(localize("lines.index.a_holder_is_asked_of", "a holder is asked of one office, named by its entity id"));
    if (!this.#entities.has(office)) return noSuchEntity(office);
    if (this.#entityKind(office) !== "office")
      return refuse("NOT_AN_OFFICE", localize("lines.index.a_holder_is_asked_of_an", "a holder is asked of an entity of kind office; a line to an organisation is a career, never a holder"));
    const bad = Lines.#atRefusal(at);
    if (bad) return bad;
    const { rows, truncated } = this.#liveAt("l.to_entity = ?", [office], ["holds"], viewer);
    /** @type {LineRow[]} */
    const inn = [];
    /** @type {Array<{ line_id: string, why: Reason }>} */
    const und = [];
    for (const r of rows) {
      const j = this.#judge(r, at, viewer);
      if (j.state === "in") inn.push(r);
      else if (j.state === "undetermined") und.push({ line_id: r.line_id, why: j.why });
    }
    if (inn.length === 1 && und.length === 0 && !truncated) {
      const only = /** @type {LineRow} */ (inn[0]);
      const v = this.#view(only, viewer);
      return { ok: true, office, at, holder: only.from_entity, line: v, capacity: v.capacity, basis: v.basis,
               assertion: v.assertion, ends: v.ends };
    }
    if (inn.length === 0 && und.length === 0 && !truncated)
      return { ok: true, office, at, holder: null, undetermined: true, why: reason("lines.why.no_line_covers"), lines: [] };
    const named = [...inn.map((r) => r.line_id), ...und.map((u) => u.line_id)];
    const why = inn.length <= 1 && truncated ? reason("lines.why.read_truncated") : reason("lines.why.lines_disagree", { lines: named.join(", ") });
    return { ok: true, office, at, holder: null, undetermined: true, why,
             lines: [...inn.map((r) => /** @type {NamedLine} */ ({ line_id: r.line_id, state: "in" })),
                     ...und.map((u) => /** @type {NamedLine} */ ({ ...u, state: "undetermined" }))] };
  }

  /* ---- partiesOf, proceedingLinks (R13) ---- */

  /* R13, R23 (K231, K3207): a non-proceeding is refused through `entities.notAProceeding`, the one site minting
     `NOT_A_PROCEEDING`; this module mints no such code. */
  /** @param {unknown} id @param {string} noneNamed @param {string} notOne
   *  @returns {{ refusal: NoEntityRefusal | NoSuchEntityRefusal | NotAProceedingRefusal } | { id: string }} */
  #proceeding(id, noneNamed, notOne) {
    if (!filled(id)) return { refusal: noEntity(noneNamed) };
    if (!this.#entities.has(id)) return { refusal: noSuchEntity(id) };
    if (this.#entityKind(id) !== "proceeding") return { refusal: notAProceeding(notOne) };
    return { id };
  }

  /** @param {{ proceeding?: unknown, at?: unknown, viewer?: unknown }} [args] @returns {PartiesOfAnswer} */
  partiesOf({ proceeding: asked, at, viewer } = {}) {
    const p = this.#proceeding(asked, localize("lines.index.the_parties_are_asked_of", "the parties are asked of one proceeding, named by its entity id"),
                               localize("lines.index.the_parties_are_asked_of_kind", "the parties are asked of an entity of kind proceeding"));
    if ("refusal" in p) return p.refusal;
    const proceeding = p.id;
    if (at !== undefined && at !== null && at !== "") { const b = Lines.#atRefusal(at); if (b) return b; }
    const { rows, truncated } = this.#liveAt("l.to_entity = ?", [proceeding], ["party_to"], viewer);
    /** @param {LineRow} r @returns {Party} */
    const party = (r) => ({ party: r.from_entity, role: r.role ?? null, line: this.#view(r, viewer) });
    if (at === undefined || at === null || at === "") return { ok: true, proceeding, parties: rows.map(party), truncated };
    /** @type {Party[]} */
    const parties = [];
    /** @type {Array<Party & { why: Reason }>} */
    const undetermined = [];
    for (const r of rows) {
      const j = this.#judge(r, at, viewer);
      if (j.state === "in") parties.push(party(r));
      else if (j.state === "undetermined") undetermined.push({ ...party(r), why: j.why });
    }
    return { ok: true, proceeding, at, parties, undetermined, truncated };
  }

  /** @param {{ proceeding?: unknown, viewer?: unknown }} [args] @returns {ProceedingLinksAnswer} */
  proceedingLinks({ proceeding: asked, viewer } = {}) {
    const p = this.#proceeding(asked, localize("lines.index.a_proceedings_links_are_asked", "a proceeding's links are asked of one proceeding, named by its entity id"),
                               localize("lines.index.a_proceedings_links_are_asked_kind", "a proceeding's links are asked of an entity of kind proceeding"));
    if ("refusal" in p) return p.refusal;
    const proceeding = p.id;
    const { rows, truncated } = this.#liveAt("(l.from_entity = ? OR l.to_entity = ?)", [proceeding, proceeding], PROCEEDING_LINKS, viewer);
    return { ok: true, proceeding, truncated,
             links: rows.map((r) => ({ kind: r.kind, direction: r.from_entity === proceeding ? "out" : "in",
                                       other: r.from_entity === proceeding ? r.to_entity : r.from_entity, line: this.#view(r, viewer) })) };
  }

  /* ---- neighbours (R14): the connection owner ---- */

  /* One line as a connection in `connection-grammar`'s shape, both grade axes kept. */
  /** @param {LineRow} r @param {CacheState} cache @returns {Connection} */
  #connection(r, cache) {
    const basis = parseBasis(r.basis_json);
    const evidence = r.basis_form === "passage" ? [{ source: `capture:${String(basis.captureSha)}`, extent: basis.extent }]
      : r.basis_form === "rule" ? [{ source: typeof basis.source === "string" ? `capture:${basis.source}` : `profile:${isObj(basis.source) ? String(basis.source.profile) : ""}`, rule: basis.rule,
                                     ...(Lines.#recordedLabel(basis, r.recorded_at) ? { label: Lines.#recordedLabel(basis, r.recorded_at) } : {}) }]
      : [{ source: "testimony", by: r.asserted_by }];
    return { id: r.line_id, from: r.from_entity, to: r.to_entity, kind: connectionKind(r.kind, r.capacity), owner: OWNER,
             valid: this.#validFor(r, cache), evidence, grade: { assertion: r.assertion, ends: [r.end_from, r.end_to] }, derived: null,
             ...(r.role ? { role: r.role } : {}) };
  }

  /** @param {NeighboursArgs} [args] @returns {NeighboursAnswer} */
  neighbours({ node, kinds: ks, at, page, viewer, scope } = {}) {
    void scope; /* no hunch kind is this owner's: scope changes nothing here (connection-grammar R8) */
    if (viewer === undefined || viewer === null || viewer === "")
      return { refused: "VIEWER_MISSING", why: localize("lines.index.a_read_names_the_member", "a read names the member reading; an absent viewer is neither an administrator nor the public") };
    if (!filled(node)) return { items: [] };
    const asked = Array.isArray(ks) ? /** @type {unknown[]} */ (ks) : CONNECTION_KINDS.map((k) => k.kind);
    const pairs = asked.map(lineKindOf).filter((p) => p !== null);
    if (!pairs.length) return { items: [] };
    const g = this.#gate(viewer);
    const kindSql = pairs.map((p) => (p.capacity ? "(l.kind = ? AND l.capacity = ?)" : "l.kind = ?")).join(" OR ");
    const kindArgs = pairs.flatMap((p) => (p.capacity ? [p.kind, p.capacity] : [p.kind]));
    /* Both ends are indexed (`lines_from`, `lines_to`): one bounded read per end, joined. */
    const where = `l.withdrawn = 0 AND (${kindSql}) AND ${g.sql}`;
    const size = Number(this.#one(`SELECT (SELECT COUNT(*) FROM lines l WHERE l.from_entity = ? AND ${where})
                                        + (SELECT COUNT(*) FROM lines l WHERE l.to_entity = ? AND ${where}) AS n`,
                                  node, ...kindArgs, ...g.args, node, ...kindArgs, ...g.args)?.n);
    if (size > BOUNDS.hub)
      {
      const why = reason("lines.why.entity_lines_kinds", { hub: String(BOUNDS.hub) });
      return { items: [], hub: { set_size: size, why: reasonText(why), why_key: why } };
    }
    const after = isObj(page) && filled(page.after) ? page.after : "";
    const per = isObj(page) && typeof page.size === "number" && Number.isInteger(page.size) && page.size >= 1 ? Math.min(page.size, BOUNDS.fanout) : BOUNDS.fanout;
    const rows = this.#lineRows(`SELECT * FROM (SELECT l.* FROM lines l WHERE l.from_entity = ? AND ${where}
                                           UNION SELECT l.* FROM lines l WHERE l.to_entity = ? AND ${where})
                             WHERE line_id > ? ORDER BY line_id`, node, ...kindArgs, ...g.args, node, ...kindArgs, ...g.args, after);
    /** @type {Connection[]} */
    const items = [];
    /** @type {{ after: string | undefined, size: number } | null} */
    let next = null;
    for (const r of rows) {
      const cache = this.#cacheOf(r);
      const c = this.#connection(r, cache);
      /** @param {unknown} valid @returns {"in" | "out" | { undetermined: true, why?: unknown, refused?: unknown }} */
      const judge = (valid) => { try { return /** @type {"in" | "out" | { undetermined: true, why?: unknown, refused?: unknown }} */ (validAt(/** @type {import("../civil-time/values.mjs").ValidityRecord} */ (/** @type {unknown} */ ({ valid, basis: null })), /** @type {string | { value: string, precision: string, zone: string }} */ (at))); } catch (e) { return { undetermined: true, why: asReason(String(e instanceof Error ? e.message : e)) }; } };
      let v = judge(c.valid);
      /* R21: an open-ended holds line stated current through a day reads, at a date within it, with that day as its end */
      const ct = v !== "in" && v !== "out" && !cache.stale ? this.#currentThrough(r, viewer) : null;
      if (ct) {
        /** @type {ValidView} */
        const within = { ...c.valid, to: ct.day, precision: "day" };
        if (judge(within) === "in") { c.valid = within; c.current_through = ct.day; v = "in"; }
      }
      if (v === "out") continue;
      if (v !== "in") {
        /* R24: the item's reason is a `{key, vars}`, exactly as civil-time answers it (connection-grammar R6) */
        c.undetermined = { why: cache.stale ? reason("lines.why.cache_stale") : v.why ? asReason(v.why) : reason("lines.why.date_unreadable", { refused: String(v.refused) }) };
      }
      if (items.length === per) { next = { after: items[items.length - 1]?.id, size: per }; break; }
      items.push(c);
    }
    return { items, ...(next ? { next } : {}) };
  }

  /* ---- the vocabularies (R15) ---- */

  kinds() { return kinds(); }
  capacities() { return capacities(); }
  /** @param {unknown} kind */
  roles(kind) { return roles(kind); }
}

/* ---- the ops map (R16) ---- */

/** R16: this module's route arms, keyed by op name, each a function of no arguments answering what its service
 *  answers: a read's parameters from `url`'s query (the control plane's `viewer` stamp among them), an act's arguments
 *  from the body, whose `by` is the control plane's stamp. One append site per act. */
/** @param {Lines} lines @param {URL} url @param {Record<string, unknown> | null | undefined} body */
export function linesOps(lines, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  /** @param {string} k @returns {string[] | undefined} */
  const list = (k) => { const v = q(k); return v ? v.split(",").map((s) => s.trim()).filter(Boolean) : undefined; };
  return {
    linerecord: () => lines.recordLine(body || {}),
    linewithdraw: () => lines.withdrawLine(body || {}),
    linecurrentthrough: () => lines.recordCurrentThrough(body || {}),
    line: () => lines.readLine({ lineId: q("id"), viewer: q("viewer") }),
    linesof: () => lines.linesOf({ entity: q("entity"), kinds: list("kinds"), direction: q("direction") || "both",
                                   limit: q("limit"), viewer: q("viewer") }),
    structureat: () => lines.structureAt({ entity: q("entity"), at: q("at"), kinds: list("kinds"), viewer: q("viewer") }),
    holderat: () => lines.holderAt({ office: q("office"), at: q("at"), viewer: q("viewer") }),
    partiesof: () => lines.partiesOf({ proceeding: q("proceeding"), at: q("at") || undefined, viewer: q("viewer") }),
    proceedinglinks: () => lines.proceedingLinks({ proceeding: q("proceeding"), viewer: q("viewer") }),
  };
}

/* R25 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  recordline: { classes: ["admin","member","probe"], mutating: true, weight: "reversible", description: localize("lines.declared.recordline", "line-directed: keyed by a new LIN- id between two entities; writes lines' rows and moves no bundle"),
    fields: { accepts: ["kind","from","to","role","capacity","title","valid","basis"], requires: ["kind","from","to","basis"] } },
  /* R26 (T51; K5182; amends R25): the withdrawal, by R25's rules; its row is the op-grades row's (t33 `linewithdraw`) */
  linewithdraw: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("lines.declared.linewithdraw", "line-directed: keyed by line; keeps it, shown withdrawn, and moves no bundle"),
    fields: { accepts: ["lineId","reason"], requires: ["lineId","reason"] } },
});

