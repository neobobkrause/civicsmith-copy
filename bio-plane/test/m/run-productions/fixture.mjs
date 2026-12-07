/* run-productions over the modules it uses, the real record-core, membership and
   content, on a real SQLite database (node:sqlite) standing in for a Durable Object's storage.
   The other providers are stand-ins the test controls, each written to its requirements' Provides, as
   `runProductionsOf`'s deps take them (K61, K120): ai-runs (R28 `runFor`, R29 `boundOf`/`consumeBound`), strength
   (R26 `candidatePair`, R27 `candidateIndependence`), citation (R5 `retiredNotCitable`), basis-versions (R5
   `basisVersionsOf`, R9 `basisVersions`, R28 `appendVersion`, R40 `onCandidates`), connections (R22 `citesInto`),
   and content's own two providers (extraction's readings, provenance's `capturesOf`), extraction's units (its R36),
   leg-earning's `earned` (its R1, the capture ceiling R21 reads), steps (its R9 `recordProduct`, with a stand-in of the observation log it registers with) and ai-accounts (its R21, R22 material limits; T48, was credentials') are the real modules, reached through
   their factories. Every stand-in records the calls
   made to it. Bundles and their files are written as record-core's read contract holds them (its R37), and the tables
   later modules own that this module reads under their read contracts (inquiry R40, basis-versions R38) are created
   here in their stated columns (inquiry_basis is leg-earning's since K1505 (2), its R12), and extraction's own tables from its schema (so a test can show a production writes
   none of them, N201). The storage answers at the plane's shape (K316): a cursor, and workerd's 50-byte cap on a LIKE
   or GLOB pattern (K313). Every test drives `run-productions` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { aiAccountsOf } from "../../../src/ai-accounts/index.mjs";
import { stepsOf } from "../../../src/steps/index.mjs";
import { captureBound } from "../../../src/textchain.mjs";
import { strengthOf } from "../../../src/strength/index.mjs";
import { citationOf } from "../../../src/citation/index.mjs";
import { inquiryOf } from "../../../src/inquiry/index.mjs";
import { versionsIn, basisVersionsOf as realBasisVersionsOf } from "../../../src/basis-versions/index.mjs";
import { EXTRACTION_SCHEMA } from "../../../src/extraction/schema.mjs";
import { runProductionsOf } from "../../../src/run-productions/index.mjs";

/** @import { RecordCore, Row, SqlValue } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { AiAccounts } from "../../../src/ai-accounts/index.mjs" */
/** @import { Steps } from "../../../src/steps/index.mjs" */
/** @import { HeldReading } from "../../../src/extraction/index.mjs" */
/** @import { RunProductions, SuggestArgs, SuggestAnswer } from "../../../src/run-productions/index.mjs" */
/** @import { FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { Version } from "../../../src/basis-version-grammar/grammar.mjs" */

/** A value node:sqlite binds. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/** A row as the plane's storage answers it: text, a number or null in each column (no table here holds a blob).
 *  @typedef {{readonly [column: string]: string | number | null}} TestRow */
/** The cursor the storage answers, at workerd's shape (K316): iterated, `next`, `toArray` and `one`.
 *  @typedef {{next(): IteratorResult<TestRow, undefined>, [Symbol.iterator](): TestCursor, toArray(): TestRow[], one(): TestRow}} TestCursor */
/** The test's storage: a real SQLite database (`db`), its SQL as a Durable Object's (`sql`), the LIKE and GLOB patterns
 *  it was handed (`patterns`), and `transactionSync` as savepoints.
 *  @typedef {{db: DatabaseSync, sql: {exec: (query: string, ...bindings: unknown[]) => TestCursor}, patterns: string[], transactionSync: <T>(fn: () => T) => T}} TestStorage */
/** One axis of strength's pair as its `candidatePair` answers it (its R26).
 *  @typedef {{axis: string, state: string, grade: string | null, weakest?: {target: string} | null}} AxisAnswer */
/** strength's pair, one answer per axis. @typedef {{[axis: string]: AxisAnswer}} StrengthPair */
/** strength's independence trace (its R27), as the stand-in answers it.
 *  @typedef {{checked: boolean, parts: number, shared: Array<{a: string, b: string, through: string[]}>, complete: boolean | null, limit: number}} Independence */
/** A call a stand-in was handed: the provider's member and what it was asked. @typedef {{name: string, a: {readonly [k: string]: unknown}}} Call */
/** A run as ai-runs holds it (its Terms).
 *  @typedef {{run: string, status: string, mode: string | null, context_type: string, context_id: string, principal_plane: string}} RunHeld */
/** A run's declared bound as ai-runs holds it (its R29). @typedef {{allowed: number, consumed: number}} BoundHeld */
/** A row of a version, a ground or a leg as basis-versions' `appendVersion` is handed it (its R28): frontmatter values.
 *  @typedef {{readonly [field: string]: FrontValue}} AppendRow */
/** basis-versions' `appendVersion` call (its R28) as the stand-in records it.
 *  @typedef {{target: string, version: AppendRow & {readonly name: FrontValue}, grounds: ReadonlyArray<AppendRow>, legs: ReadonlyArray<AppendRow>, author?: unknown, at?: unknown, log?: string}} AppendCall */
/** A unit as the stand-in holds it: run-productions' own `TextUnit`. @typedef {TextUnit} UnitHeld */
/** @import { TextUnit } from "../../../src/run-productions/reading.mjs" */
/** A refusal the stand-in's `appendVersion` is told to answer. @typedef {{readonly ok: false, readonly [field: string]: unknown}} AppendRefusal */
/** One version as basis-versions' `basisVersions` (its R9) answers it.
 *  @typedef {{name: unknown, kind?: unknown, run?: unknown, state?: unknown, author?: unknown, at?: unknown, composition?: unknown, legs?: unknown, leg_count?: unknown, legs_complete?: boolean, grounds?: unknown, composition_grades?: string}} VersionRead */
/** basis-versions' `basisVersions` answer. @typedef {{ok: true, total?: number, truncated?: boolean, versions: VersionRead[]}} VersionsRead */
/** A registration a stand-in slot received. @typedef {{module: unknown, fn: (a: {captureSha?: unknown, max?: unknown}) => unknown}} CandidateSource */
/** A machine-passage registration (R25) and the slot it was made at: `fn` as run-productions' `inquiry` slot states it
 *  (`RunProductionsDepsInput`), of no stated kind. @typedef {{slot: string, module: unknown, fn: unknown}} PassageSlot */
/** A capture's reading as a test sets it: its chain and page count. @typedef {{chain?: unknown[] | null, pageCount?: number | null}} ReadingGiven */
/** A unit a test hands `units` whole. @typedef {{extent?: UnitExtent | null, ref?: unknown, text?: unknown, truncated?: boolean, seq?: number, chain_kind?: string | null}} UnitGiven */
/** @import { UnitExtent } from "../../../src/extraction/index.mjs" */
/** extraction's state the stand-in reads: readings by capture, captures read per bundle, units by capture, and the
 *  captures whose units were asked.
 *  @typedef {{readings: {[sha: string]: ReadingGiven}, readFor: {[bundle: string]: string[]}, units: {[sha: string]: UnitHeld[]}, unitsAsked: unknown[]}} ExtractionState */
/** The stand-in of extraction (its R30 `readingOf`, R36 `unitsOf`, R24 `capturesReadFor`, `onReading`).
 *  @typedef {{readingOf: (s: string) => HeldReading | null, unitsOf: (s: unknown) => {capture_sha: unknown, units: UnitHeld[], state: string | null}, capturesReadFor: (b: string) => Array<{capture_sha: string, at: string | null}>, onReading: () => {ok: true, staled: number}}} ExtractionStub */
/** The stand-in of ai-runs (its R28, R29).
 *  @typedef {{runFor(run: unknown, viewer: unknown): RunHeld | null, boundOf(run: unknown, bound: unknown): BoundHeld | null, consumeBound(run: unknown, bound: unknown, n: number): {ok: false, code: string} | null}} AiRunsStub */
/** The stand-in of strength (its R26, R27): the pair and trace it answers, and an error that fails the pair.
 *  @typedef {{pair: StrengthPair, independence: Independence | null, error: string | null, candidatePair(a: {readonly [k: string]: unknown}): {pair: StrengthPair | null, error: string | null}, candidateIndependence(a: {readonly legs?: unknown, readonly parts: number}): Independence}} StrengthStub */
/** The stand-in of citation (its R5). @typedef {{retiredNotCitable: (id: string) => boolean}} CitationStub */
/** The stand-in of connections (its R22). @typedef {{citesInto: (id: string) => {confirmed: string[], severed: string[]}}} ConnectionsStub */
/** The stand-in of basis-versions (its R9, R28, R40, R49): the calls it was handed and the refusals it is told to answer.
 *  @typedef {{unsplice: boolean, refuse?: AppendRefusal | null, appended: AppendCall[], onCandidates(module: unknown, fn: (a: {captureSha?: unknown, max?: unknown}) => unknown): {ok: true}, onMachinePassage(module: unknown, fn: unknown): {ok: true}, basisVersions(a: {id: string, limit: number, viewer?: unknown}): VersionsRead, appendVersion(a: AppendCall): {ok: boolean, bundleSha?: string, rowVersion?: number, [field: string]: unknown}}} BasisVersionsStub */
/** The stand-in of leg-earning's `earned` (its R1). @typedef {{earned: (subject: unknown, targets: readonly string[]) => {subject_entity: unknown, earned: {capture: {[id: string]: {mode: string, grade: string | null, bounded_by?: string}}, connection: {}}}}} LegEarningStub */
/** provenance's `capturesOf` (its R48) and `versionChain` (its R29), as content reads them.
 *  @typedef {{capturesOf: (b: string) => Array<{capture_sha: string}>, versionChain: () => never}} ProvenanceStub */
/** A bundle written: its new `bundle_sha` and row version. @typedef {{ok: true, bundleSha: string, rowVersion: number}} Put */
/** The world's options: strength's pair; `real` strength and citation; `aiRuns: null` for ai-runs' own; the real
 *  inquiry and basis-versions.
 *  @typedef {{strengthPair?: StrengthPair | null, real?: boolean, aiRuns?: null, realInquiry?: boolean, realBasisVersions?: boolean}} WorldOptions */

/** The SHA-256 of `s` as text, in hex. @param {unknown} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/** A column as the plane's storage hands it back: text, a number or null; a value no table here holds (a blob, a
 *  bigint) fails the read. @param {null | number | bigint | string | Uint8Array} v @returns {string | number | null} */
const column = (v) => {
  if (typeof v === "bigint" || v instanceof Uint8Array) throw new TypeError("a column this fixture's tables never hold");
  return v;
};
/** A row node:sqlite answers, column by column. @param {Record<string, null | number | bigint | string | Uint8Array>} r @returns {TestRow} */
const rowOf = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, column(v)]));
/** A binding as node:sqlite takes it: undefined as null and a boolean as 0 or 1; any other value it cannot bind fails
 *  as binding it does. @param {unknown} v @param {number} i @returns {Bindable} */
const bind = (v, i) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "number" || typeof v === "bigint" || typeof v === "string" || v instanceof Uint8Array) return v;
  throw new TypeError(`Provided value cannot be bound to SQLite parameter ${i + 1}.`);
};

/** A member's viewer. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const ALICE = "member:alice", ALICE_TOKEN = "member:alice/tok1", BOB = "member:bob";
export const MACHINE = "class:ai";
export const NOW = "2026-09-28T01:00:00Z";
export const Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-r", PROJ = "PROJ-2026-0001-p";
export const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", HIDDEN_PROJ = "PROJ-2026-0009-h";
export const RUN = "RUN-1", XRUN = "RUN-X";

/* workerd's `sql.exec` answers a cursor, never an array (`[0]` and `.length` of it are undefined), and refuses a LIKE
   or GLOB pattern over 50 bytes ("LIKE or GLOB pattern too complex"), which node:sqlite does not (K313, K316). */
export const WORKERD_PATTERN_CAP = 50;
/** @param {TestRow[]} rows @returns {TestCursor} */
function cursor(rows) {
  let i = 0;
  /** @type {TestCursor} */
  const c = {
    next() {
      const value = rows[i];
      if (i < rows.length && value) { i++; return { done: false, value }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const [only] = rest;
      if (rest.length !== 1 || !only) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return only;
    },
  };
  return c;
}

/** @returns {TestStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {string[]} */
  const patterns = [];
  const sql = {
    /** @param {string} q @param {unknown[]} args @returns {TestCursor} */
    exec(q, ...args) {
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => String(m[1]).replace(/''/g, "'"));
      const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
      patterns.push(...literal, ...bound);
      if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map(rowOf) : (st.run(...args.map(bind)), []));
    },
  };
  return {
    db, sql, patterns,
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** A text layer's chain, unscoped (content's fixture's). */
export const LAYER = [{ step: "layer", tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null }];

/* The read contracts of the later modules this one joins (leg-earning R12's `inquiry_basis`, basis-versions R38), and
   provenance's (its R48) the extracted strength joins for its origin trace, in their stated columns. `inquiry_basis`
   holds every column leg-earning's table holds (N627), so leg-earning's own migration, run when the real strength and
   citation reach inquiry, finds the columns its indexes name. */
const CONTRACT_TABLES = `
CREATE TABLE IF NOT EXISTS register (capture_sha TEXT PRIMARY KEY, bundle_id TEXT NOT NULL, path TEXT, encoding TEXT,
  bytes INTEGER, registered TEXT, authored INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS captured_locators (capture_sha TEXT, address_norm TEXT);
CREATE TABLE IF NOT EXISTS inquiry_basis (bundle_id TEXT NOT NULL, ord INTEGER NOT NULL, target_id TEXT NOT NULL,
  target_type TEXT NOT NULL, role TEXT NOT NULL, grade TEXT, grade_axis TEXT, grade_source TEXT, note TEXT, at TEXT,
  ground TEXT, content_id TEXT, PRIMARY KEY (bundle_id, ord));
CREATE TABLE IF NOT EXISTS inquiry_basis_versions (bundle_id TEXT, name TEXT, ord INTEGER, state TEXT, hidden INTEGER,
  claim TEXT, relationship TEXT, derived_from TEXT, run TEXT, kind TEXT, composition TEXT, leg_count INTEGER);
CREATE TABLE IF NOT EXISTS inquiry_basis_version_legs (bundle_id TEXT, name TEXT, ord INTEGER, target_id TEXT,
  target_type TEXT, role TEXT, grade TEXT, grade_axis TEXT, grade_source TEXT, ground TEXT, content_id TEXT);
`;

/** A frontmatter string, quoted. @param {unknown} s @returns {string} */
const q = (s) => `"${String(s ?? "").replace(/[\r\n]+/g, " ").replace(/["\\]/g, "'").trim()}"`;

/** An inquiry's document with its versions, in the restricted frontmatter grammar.
 *  @param {string} id @param {ReadonlyArray<{readonly name: unknown}>} [versions] @returns {string} */
export function inquiryMd(id, versions = []) {
  const vs = versions.length
    ? ["basis_versions:", ...versions.flatMap((v) => [`  - name: ${q(v.name)}`, `    state: "suggested"`])]
    : [];
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Question ${id}"`,
          "current_state: open", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "surfaced_by: human", "references: []", "state_history: []", ...vs, "---", "",
          "## Question", "", "What happened?", "", "## Session Log", ""].join("\n");
}
/** An information bundle's document. @param {string} id @param {string} [state] @returns {string} */
export function infoMd(id, state = "collected") {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          `current_state: ${state}`, "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}
/** basis-versions' one composer (its R5), the module's own pure `versionsIn`.
 *  @param {FrontValue | undefined} fm @returns {Version[]} */
export const basisVersionsOf = (fm) => versionsIn(fm);

/**
 * The world a test drives: the storage and the real modules over it, the stand-ins and what they recorded, the
 * instance `p`, and the helpers that write bundles, runs and units and read the tables back.
 * @typedef {Object} World
 * @property {TestStorage} st @property {{storage: TestStorage}} host @property {RecordCore} record
 * @property {Membership} membership @property {ProvenanceStub} prov @property {{[bundle: string]: string[]}} registered
 * @property {Content} content @property {RunProductions} p @property {{now: string}} clock @property {ExtractionState} ex
 * @property {Call[]} calls @property {Map<string, RunHeld>} runs @property {Map<string, BoundHeld>} bounds
 * @property {AiRunsStub} aiRuns @property {StrengthStub} strength @property {CitationStub} citation
 * @property {Set<string>} retired @property {ConnectionsStub} connections @property {{[id: string]: string[]}} cites
 * @property {BasisVersionsStub} basisVersions @property {CandidateSource[]} candidateSources
 * @property {PassageSlot[]} machinePassageSlots @property {Map<string, {grade: string | null}>} ceilings
 * @property {Steps} steps @property {AiAccounts} aiAccounts @property {{[id: string]: string}} routes
 * @property {LegEarningStub} legEarning
 * @property {{[id: string]: Array<{name: unknown}>}} versions @property {{[key: string]: unknown}} authors
 * @property {{[key: string]: unknown}} ats @property {{[key: string]: AppendRow[]}} legsOf
 * @property {{[key: string]: unknown[]}} groundsOf
 * @property {(qq: string, ...a: unknown[]) => TestRow | null} row
 * @property {(qq: string, ...a: unknown[]) => TestRow[]} rows
 * @property {(t: string) => string | number | null | undefined} count
 * @property {(id: string) => string | number | null} sha
 * @property {(id: string) => string | number | null} md
 * @property {() => {[table: string]: string}} snapshot
 * @property {(id: string, versions?: Array<{name: unknown}>) => Put} inquiry
 * @property {(id: string, participants?: string[]) => string} project
 * @property {(id: string, text?: string, opts?: {state?: string, read?: boolean, pageCount?: number}) => string} doc
 * @property {(capture: string, pagesOrUnits: ReadonlyArray<string | UnitGiven>) => void} units
 * @property {(id: string, opts?: {status?: string, mode?: string | null, context_type?: string, context_id?: string, principal_plane?: string, mints?: number | null, pages?: number | null}) => string} run
 * @property {(question?: string, by?: string) => string} step
 * @property {(over?: SuggestArgs) => SuggestAnswer} suggest
 */

/** The first row a cursor answers, or null. @param {TestCursor} c @returns {TestRow | null} */
const firstRow = (c) => [...c][0] ?? null;

/** `real`: strength and citation are the extracted modules themselves (reached through their factories, as the
 *  plane reaches them), strength over an inquiry stand-in (its R13 registry, R14 `legCapped`, R16 `basisFor`) whose
 *  capture ceilings the test sets in `w.ceilings`. `aiRuns: null` leaves ai-runs to this module's factory (the real
 *  module, over its own tables).
 *  @param {WorldOptions} [opts] @returns {World} */
export function world({ strengthPair = null, real = false, aiRuns: aiRunsGiven, realInquiry = false,
                        realBasisVersions = false } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  st.db.exec(CONTRACT_TABLES);
  for (const t of EXTRACTION_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";"))
    if (t.trim()) st.db.exec(t);
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  /* provenance's `capturesOf` (its R48), as content reads it: the captures registered to a bundle, first-held first.
     No capture here is retrieved from an address, so content asks no version chain (its R29); one asked fails. */
  /** @type {{[bundle: string]: string[]}} */
  const registered = {};
  /** @type {ProvenanceStub} */
  const prov = {
    capturesOf: (b) => (registered[b] || []).map((capture_sha) => ({ capture_sha })),
    versionChain: () => { throw new TypeError("this.provenance.versionChain is not a function"); },
  };
  /** @type {ExtractionState} */
  const ex = { readings: {}, readFor: {}, units: {}, unitsAsked: [] };
  /** @type {ExtractionStub} */
  const extraction = {
    readingOf: (s) => {
      const given = ex.readings[s];
      return given ? { reading: { page_boxes: null }, chain: null, pageCount: null, textContainer: null, captureFormat: null, ...given } : null;
    },
    /* extraction R36's shape: the capture's units in seq order and the index's state; null state when never indexed. */
    unitsOf: (s) => {
      ex.unitsAsked.push(s);
      const held = typeof s === "string" ? ex.units[s] : undefined;
      return held ? { capture_sha: s, units: held, state: "whole" } : { capture_sha: s, units: [], state: null };
    },
    capturesReadFor: (b) => (ex.readFor[b] || []).map((capture_sha) => ({ capture_sha, at: null })),
    onReading: () => ({ ok: true, staled: 0 }),
  };
  const content = contentOf(host, { record, membership, provenance: prov, extraction, now: () => clock.now });
  content.migrate();
  /* ai-accounts, the real module over its own tables (its R21 `aiKeepAwayState` and R22 `projectsKeptAway`, read by
     R24; T48, N996 §5). */
  const aiAccounts = aiAccountsOf(host, { record, membership });
  aiAccounts.migrate();

  /** @type {Call[]} */
  const calls = [];
  /** @param {string} name @param {{readonly [k: string]: unknown}} a @returns {void} */
  const note = (name, a) => { calls.push({ name, a }); };
  /** @type {Map<string, RunHeld>} */
  const runs = new Map();
  /** @type {Map<string, BoundHeld>} */
  const bounds = new Map();
  /** @type {AiRunsStub} */
  const aiRuns = {
    runFor(run, viewer) {
      note("runFor", { run, viewer });
      const r = typeof run === "string" ? runs.get(run.trim()) : null;
      if (!r) return null;
      if (!membership.inSight(r.context_id, viewer)) return null;
      const { run: id, status, mode, context_type, context_id, principal_plane } = r;
      return { run: id, status, mode, context_type, context_id, principal_plane };
    },
    boundOf(run, bound) {
      note("boundOf", { run, bound });
      const b = bounds.get(`${run}|${bound}`);
      return b ? { ...b } : null;
    },
    consumeBound(run, bound, n) {
      note("consumeBound", { run, bound, n });
      if (!Number.isSafeInteger(n) || n < 0) return { ok: false, code: "AI_RUN_CONSUME_INVALID" };
      if (n === 0) return null;
      const k = `${run}|${bound}`;
      const b = bounds.get(k) || { allowed: 0, consumed: 0 };
      bounds.set(k, { ...b, consumed: b.consumed + n });
      return null;
    },
  };
  const pair = strengthPair || {
    capture: { axis: "capture", state: "unrated", grade: null },
    connection: { axis: "connection", state: "unrated", grade: null },
    testimony: { axis: "testimony", state: "unrated", grade: null },
  };
  /** @type {StrengthStub} */
  const strength = {
    pair, independence: null, error: null,
    candidatePair(a) { note("candidatePair", a); return strength.error ? { pair: null, error: strength.error } : { pair: strength.pair, error: null }; },
    candidateIndependence(a) {
      note("candidateIndependence", a);
      return strength.independence || { checked: a.parts > 1, parts: a.parts, shared: [], complete: a.parts > 1 ? true : null, limit: 200 };
    },
  };
  /** @type {Set<string>} */
  const retired = new Set();
  /** @type {CitationStub} */
  const citation = { retiredNotCitable: (id) => { note("retiredNotCitable", { id }); return retired.has(id); } };
  /** @type {{[id: string]: string[]}} */
  const cites = {};
  /** @type {ConnectionsStub} */
  const connections = { citesInto: (id) => ({ confirmed: [...(cites[id] || [])].sort(), severed: [] }) };

  /** @type {CandidateSource[]} */
  const candidateSources = [];
  /* R25: what registers with inquiry's R62 and basis-versions' R49 `onMachinePassage` slots. */
  /** @type {PassageSlot[]} */
  const machinePassageSlots = [];
  /* What the stand-in basis-versions holds of each question's versions, by question and by `question|name`. */
  /** @type {{[id: string]: Array<{name: unknown}>}} */
  const versions = {};
  /** @type {{[key: string]: unknown}} */
  const authors = {};
  /** @type {{[key: string]: unknown}} */
  const ats = {};
  /** @type {{[key: string]: AppendRow[]}} */
  const legsOf = {};
  /** @type {{[key: string]: unknown[]}} */
  const groundsOf = {};
  /* `realInquiry`: inquiry's own factory, so R25 registers with its real R62 slot. */
  /** @type {{onMachinePassage: (module: unknown, fn: unknown) => {ok: true}}} */
  const inquiryStub = { onMachinePassage(module, fn) { machinePassageSlots.push({ slot: "inquiry", module, fn }); return { ok: true }; } };
  const inquiry = realInquiry ? inquiryOf(host, { record, membership, content }) : inquiryStub;
  /** @type {BasisVersionsStub} */
  const basisVersions = {
    unsplice: false,
    appended: [],
    onCandidates(module, fn) { candidateSources.push({ module, fn }); return { ok: true }; },
    /* R25: basis-versions' R49 slot, recorded as the candidate source is. */
    onMachinePassage(module, fn) { machinePassageSlots.push({ slot: "basis-versions", module, fn }); return { ok: true }; },
    basisVersions({ id, limit, viewer }) {
      note("basisVersions", { id, limit, viewer });
      const rows = [...st.sql.exec(`SELECT * FROM inquiry_basis_versions WHERE bundle_id=? ORDER BY ord LIMIT ?`, id, limit)];
      return { ok: true, total: rows.length, truncated: false,
               versions: rows.map((r) => ({ name: r.name, kind: r.kind, run: r.run, state: r.state,
                                            author: r.author_for_test ?? authors[`${id}|${r.name}`] ?? null,
                                            at: ats[`${id}|${r.name}`] ?? null, composition: r.composition,
                                            legs: legsOf[`${id}|${r.name}`] ?? [], leg_count: r.leg_count,
                                            legs_complete: true, grounds: groundsOf[`${id}|${r.name}`] ?? [],
                                            composition_grades: "authored" })) };
    },
    /* basis-versions R28's call; the stand-in re-promotes the question's document with the version added. */
    appendVersion(a) {
      note("appendVersion", a);
      basisVersions.appended.push(a);
      if (basisVersions.unsplice) return { ok: false, reason: "UNSPLICEABLE_BASIS" };
      if (basisVersions.refuse) return basisVersions.refuse;
      const held = versions[a.target] || (versions[a.target] = []);
      held.push({ name: a.version.name });
      const r = put(a.target, "inquiry", inquiryMd(a.target, held) + (a.log || ""));
      const fm = { basis_versions: [{ ...a.version, state: "suggested", hidden: false }],
                   basis_version_grounds: a.grounds.map((g) => ({ version: a.version.name, ...g })),
                   basis_version_legs: a.legs.map((l) => ({ version: a.version.name, ...l })) };
      const v = basisVersionsOf(fm)[0];
      if (!v) throw new TypeError("Cannot read properties of undefined (reading 'composition')");
      st.sql.exec(`INSERT INTO inquiry_basis_versions (bundle_id, name, ord, state, hidden, claim, relationship,
                     derived_from, run, kind, composition, leg_count) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
                  a.target, a.version.name, held.length - 1, "suggested", 0, a.version.claim ?? null,
                  a.version.relationship, a.version.derived_from ?? null, a.version.run, a.version.kind ?? null,
                  v.composition, a.legs.length);
      authors[`${a.target}|${a.version.name}`] = a.author;
      ats[`${a.target}|${a.version.name}`] = a.at;
      legsOf[`${a.target}|${a.version.name}`] = a.legs.map((l, ord) => ({ ord, ...l }));
      groundsOf[`${a.target}|${a.version.name}`] = [...new Set(a.legs.map((l) => l.ground).filter(Boolean))].sort();
      return r;
    },
  };

  /** @type {Map<string, {grade: string | null}>} */
  const ceilings = new Map();
  if (real) {
    const inquiry = {
      /** @param {string} id */
      basisFor: (id) => ({ ok: true, bundleId: id, legs: [] }),
      /** @param {string | null} subject @param {readonly string[]} targets */
      earned: (subject, targets) => ({ subject_entity: subject || null, subject_known: !!subject,
        earned: { capture: Object.fromEntries(targets.flatMap((t) => {
                    const c = ceilings.get(t);
                    return c ? [[t, { mode: "ceiling", ...c }]] : [];
                  })),
                  connection: {}, testimony: {} } }),
      legCapped: () => null,
      subjectEntityOf: () => null,
    };
    strengthOf(host, { record, membership, inquiry, producingGroup: () => "g", now: () => clock.now });
    citationOf(host, { record, membership, content });
  }
  /* steps, the real module over its own tables (its R9 `recordProduct`, reached through its factory, B4). */
  /* observation-log is not this module's use: steps is handed a stand-in of the registrations it makes there (its
     R37 `onLookAnswered`, R13's authority) and the two reads `productsOf` asks, holding no look. */
  /* Its kind is left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"): steps states its
     `observationLog` dep as observation-log's whole class, of which it reads these four members. */
  const observationLog = unstatedStandIn({ registerAuthority: () => ({ ok: true }), onLookAnswered: () => ({ ok: true }),
                                           byAuthority: () => [], rowVisible: () => false });
  const steps = stepsOf(host, { record, membership, observationLog });
  /* leg-earning's `earned` (its R1), as R21 reads it (K2496): per document, the capture ceiling the record can earn,
     the weaker of its route's grade (provenance R25/R26; `routes[id]`, B a direct fetch by default) and its
     transcription's measured fidelity (`text-chain.captureBound`), null when undetermined; absent with no bytes. */
  /** @type {{[id: string]: string}} */
  const routes = {};
  /** @type {LegEarningStub} */
  const legEarning = {
    earned(subject, targets) {
      note("earned", { subject, targets });
      /** @type {{[id: string]: {mode: string, grade: string | null, bounded_by?: string}}} */
      const capture = {};
      for (const id of targets) {
        const sha0 = content.captureFor(id);
        if (!sha0) continue;
        const route = routes[id];
        const bound = captureBound(ex.readings[sha0]?.chain ?? null, route ?? "B");
        capture[id] = { mode: "ceiling", grade: bound,
                        ...(route && route !== "B" ? { bounded_by: "CAPTURE_BOUNDED_BY_ROUTE" } : {}) };
      }
      return { subject_entity: subject, earned: { capture, connection: {} } };
    },
  };
  const p = runProductionsOf(host, { record, membership, content, connections, extraction, legEarning,
                                     /* ai-runs' stand-in, its kind left unstated: ai-runs states no kind yet, and its class
                                        (with private members) is what run-productions names for the dep. */
                                     ...(aiRunsGiven === null ? {} : { aiRuns: unstatedStandIn(aiRuns) }),
                                     /* `realBasisVersions`: its own factory, so R25 registers with its real R49 slot.
                                        The inquiry handed to that factory is left unstated: basis-versions states its
                                        `inquiry` dep as the reads inquiry's class answers, which inquiry's own stand-in
                                        here does not hold. basis-versions' own stand-in is left unstated too: it takes
                                        and answers the rows these tests write, not basis-versions' whole stated kinds
                                        (AppendVersionArgs, AppendVersionAnswer). */
                                     basisVersions: realBasisVersions
                                       ? realBasisVersionsOf(host, { record, membership, content, inquiry: unstatedStandIn(inquiry) })
                                       : unstatedStandIn(basisVersions),
                                     inquiry, steps,
                                     /* strength's and citation's stand-ins too: their classes hold private members. */
                                     ...(real ? {} : { strength: unstatedStandIn(strength), citation: unstatedStandIn(citation) }), now: () => Date.parse(clock.now) });
  p.migrate();

  /** A bundle and its files as record-core holds them (its R37 read contract): a new `bundle_sha` on every write. */
  let rev = 0;
  /** @param {string} id @param {string} type @param {string} text
   *  @param {{state?: string | null, files?: ReadonlyArray<{path: string, text: string}>}} [opts] @returns {Put} */
  const put = (id, type, text, { state = null, files = [] } = {}) => {
    const cur = firstRow(st.sql.exec(`SELECT row_version FROM bundles WHERE bundle_id=?`, id));
    const bsha = sha(`${id}#${++rev}#${text}`);
    /** @type {{[type: string]: string}} */
    const fm = { inquiry: "open", information: "collected" };
    if (cur) st.sql.exec(`UPDATE bundles SET bundle_sha=?, row_version=row_version+1 WHERE bundle_id=?`, bsha, id);
    else st.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha)
                      VALUES (?, ?, 'g', ?, ?, 't', 't', ?)`, id, type, id, state || fm[type] || "forming", bsha);
    for (const f of [{ path: "bundle.md", text }, ...files])
      st.sql.exec(`INSERT INTO files (bundle_id, path, content, bytes, sha256) VALUES (?, ?, ?, ?, ?)
                   ON CONFLICT(bundle_id, path) DO UPDATE SET content=excluded.content, bytes=excluded.bytes, sha256=excluded.sha256`,
                  id, f.path, f.text, Buffer.byteLength(f.text), sha(f.text));
    membership.reindexProjectSight(id);
    return { ok: true, bundleSha: bsha, rowVersion: (cur ? Number(cur.row_version) : 0) + 1 };
  };

  /** @type {World} */
  const w = {
    st, host, record, membership, prov, registered, content, p, clock, ex, calls, runs, bounds, aiRuns, strength,
    citation, retired, connections, cites, basisVersions, candidateSources, machinePassageSlots, ceilings, steps, aiAccounts, routes, legEarning,
    versions, authors, ats, legsOf, groundsOf,
    row: (qq, ...a) => firstRow(st.sql.exec(qq, ...a)),
    rows: (qq, ...a) => [...st.sql.exec(qq, ...a)],
    count: (t) => {
      const r = firstRow(st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`));
      if (!r) throw new TypeError("Cannot read properties of undefined (reading 'n')");
      return r.n;
    },
    sha: (id) => firstRow(st.sql.exec(`SELECT bundle_sha FROM bundles WHERE bundle_id=?`, id))?.bundle_sha ?? null,
    md: (id) => firstRow(st.sql.exec(`SELECT content FROM files WHERE bundle_id=? AND path='bundle.md'`, id))?.content ?? null,
    /** Every table's rows, to prove an act wrote nothing. */
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out[String(name)] = JSON.stringify([...st.sql.exec(`SELECT * FROM ${name}`)]);
      return out;
    },
    inquiry(id, held = []) { versions[id] = held.slice(); return put(id, "inquiry", inquiryMd(id, held)); },
    /** A project, written as record-core's `bundles` read contract holds it (a project's id is the plane's to mint). */
    project(id, participants = []) {
      st.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha)
                   VALUES (?, 'project', 'g', ?, 'forming', 't', 't', 'sha')`, id, id);
      for (const m of participants)
        st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
                     VALUES (?, ?, 'joined', 0, 't', 't')`, id, m);
      membership.reindexProjectSight(id);
      return id;
    },
    /** An information bundle holding one capture of `text`, registered to it (provenance's first-held order). */
    doc(id, text = `bytes of ${id}`, { state = "collected", read = true, pageCount = 3 } = {}) {
      const s = sha(text);
      put(id, "information", infoMd(id, state), { state, files: [{ path: `snapshots/${id}.txt`, text }] });
      (registered[id] || (registered[id] = [])).push(s);
      st.sql.exec(`INSERT OR IGNORE INTO register (capture_sha, bundle_id, path, encoding, bytes, registered)
                   VALUES (?, ?, ?, 'utf8', ?, ?)`, s, id, `snapshots/${id}.txt`, Buffer.byteLength(text), clock.now);
      if (read) ex.readings[s] = { chain: LAYER, pageCount };
      /* extraction R58's `readings` read contract: the capture's row names its bundle. */
      st.sql.exec(`INSERT OR IGNORE INTO readings (capture_sha, bundle_id, reading, at) VALUES (?, ?, '{}', ?)`, s, id, clock.now);
      return s;
    },
    /** The capture's text units as extraction R36 holds them: `pages` a list of page texts (pdf), or `units` given whole. */
    units(capture, pagesOrUnits) {
      ex.units[capture] = pagesOrUnits.map((u, i) => (typeof u === "string"
        ? { extent: { kind: "pdf-page", page: i, rect: null }, ref: `page ${i + 1}`, text: u, truncated: false, seq: i, chain_kind: null }
        : { truncated: false, chain_kind: null, seq: i, ...u }));
    },
    /** A run as ai-runs holds it (its Terms), and its declared bounds. */
    run(id, { status = "running", mode = "check", context_type = "inquiry", context_id = Q, principal_plane = ALICE_TOKEN,
              mints = null, pages = null } = {}) {
      runs.set(id, { run: id, status, mode, context_type, context_id, principal_plane });
      if (mints !== null) bounds.set(`${id}|mints`, { allowed: mints, consumed: 0 });
      if (pages !== null) bounds.set(`${id}|pages`, { allowed: pages, consumed: 0 });
      return id;
    },
    /** A step on a question, made by a member through steps' own act (its R1). */
    step(question = Q, by = ALICE) {
      const r = steps.stepCreate({ place: { questions: [question] }, work: `read what ${question} rests on`, by });
      if (!r.ok) throw new Error(`step: ${JSON.stringify(r)}`);
      return r.step;
    },
    suggest(over = {}) {
      return p.suggest({ target: Q, kind: "basis-version", run: RUN, name: "a reading",
                         description: "the ledger shows the transfer was approved twice",
                         claim: "the transfer was approved twice", relationship: "and",
                         legs: [], grounds: [], author: ALICE, viewer: ALICE, caller: ALICE, ...over });
    },
  };
  return w;
}

/** A graded pair, every axis resolved (strength's answer shape).
 *  @type {StrengthPair} */
export const GRADED = {
  capture: { axis: "capture", state: "graded", grade: "B", weakest: { target: DOC } },
  connection: { axis: "connection", state: "unrated", grade: null },
  testimony: { axis: "testimony", state: "unrated", grade: null },
};

/* A stand-in handed to a provider whose stated kind it cannot meet, its kind left unstated (see its one use). */
function unstatedStandIn(v) { return v; }
