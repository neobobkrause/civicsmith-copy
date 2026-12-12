/* question-explorer over the modules it uses: the real record-core, membership and ai-accounts on a real SQLite
   database (node:sqlite) standing in for a Durable Object's storage, and stand-ins the test controls for the rest, each
   written to its requirements' Provides as `questionExplorerOf`'s deps take them (K61, K120): `steps` (R1 `stepCreate`,
   R5 `stepEnd`, R6 `stepDelete`, R9 `recordProduct`, R17 `findRecipients`), `ai-use` (R6 `exploreAllowed`, R9
   `exploreAsk`, R10 `estimate`), `ai-runs` (R9 `open` with T41's `step` and `origin`, R13 `close` answering R76's
   actual cost, R29 `boundOf`/`consumeBound`, R75's test bar and group results, R78's `partAdmitted` over `run-rules`
   R29 with the deployment's test-instance fact `w.testInstance`), `run-rules` R19's deploy gate,
   `capture-requests` (its door, R49's refusal, R55's `step`), `connections` (R4 `read`, R54 `asserted`), `retrieval`
   (R23 `contentAxis`, R69 `zone`), `inquiry` (R43 `subjectEntityOf`), `leg-earning` (R4 `basisFor`, R13
   `projectsDrawingOnPaged`) and `basis-versions` (`currentOf`). Every stand-in records the calls made to it. Bundles,
   files, and the read contracts this module joins (`entities` R35's `entities` and `resolutions`, `content` R45's
   `content`) are written in their stated columns. Every test drives question-explorer at its interface.
   A stand-in handed where a provider states its own class (connections and content to leg-earning; retrieval,
   inquiry and basis-versions to question-explorer; a test's ai-accounts) is handed as that class with its kind left
   unstated: a class with private members admits no stand-in, and the real module would not let the test control what
   it answers. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { mock } from "node:test";
import assert from "node:assert/strict";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { aiAccountsOf } from "../../../src/ai-accounts/index.mjs";
import { legEarningOf } from "../../../src/leg-earning/index.mjs";
import { stepsOf } from "../../../src/steps/index.mjs";
import { aiUseOf } from "../../../src/ai-use/index.mjs";
import { runProductionsOf } from "../../../src/run-productions/index.mjs";
import { captureRequestsOf } from "../../../src/capture-requests/index.mjs";
import { questionExplorerOf } from "../../../src/question-explorer/index.mjs";
import * as runRules from "../../../src/run-rules/index.mjs";
import { contentContextFor } from "../content/fixtures.mjs";
import { LAYER } from "../content/fixture.mjs";
/** @import { DatabaseSync as Database } from "node:sqlite" */
/** @import { MintArgs } from "../content/fixtures.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Credentials } from "../../../src/credentials/index.mjs" */
/** @import { AiAccounts } from "../../../src/ai-accounts/index.mjs" */
/** @import { LegEarning } from "../../../src/leg-earning/index.mjs" */
/** @import { Steps } from "../../../src/steps/index.mjs" */
/** @import { AiUse } from "../../../src/ai-use/index.mjs" */
/** @import { Connections } from "../../../src/connections/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { AiRuns } from "../../../src/ai-runs/index.mjs" */
/** @import { Strength } from "../../../src/strength/index.mjs" */
/** @import { Citation } from "../../../src/citation/index.mjs" */
/** @import { Retrieval } from "../../../src/retrieval/index.mjs" */
/** @import { Inquiry } from "../../../src/inquiry/index.mjs" */
/** @import { BasisVersions } from "../../../src/basis-versions/index.mjs" */
/** @import { Promotion } from "../../../src/steps/index.mjs" */
/** @import { ObservationLog } from "../../../src/observation-log/index.mjs" */
/** @import { HostGovernor } from "../../../src/host-governor/index.mjs" */
/** @import { CaptureCredentials } from "../../../src/capture-sources/credentials.mjs" */
/** @import { Standards } from "../../../src/standards/index.mjs" */
/** @import { CaptureArm, MemberAgents, Promotion as CrPromotion } from "../../../src/capture-requests/index.mjs" */
/** @import { Admission } from "../../../src/run-rules/test-bar.mjs" */
/** @import { QuestionExplorer, TestSet, Opened, NotOpened } from "../../../src/question-explorer/index.mjs" */

/** A text's sha-256, in hex. @param {unknown} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/* A test set with one matter (Civicsmith's own holds none yet, so it opens nothing), and the records that hold its bar. */
/** @type {TestSet} */
export const TEST_SET = Object.freeze({ id: "civicsmith", version: 1, matters: [{ id: "m1", title: "a matter" }] });
/**
 * A record of the test bar for a part (run-rules R19, R75), as the record holds it.
 * @typedef {{part: string, set: string, set_version: number, false_alarm_rate: number | null, passed: boolean, graded_by: string, at: string}} BarRecord
 */
/** A bar record for `part`, `over` replacing its fields.
 *  @param {string} part @param {{false_alarm_rate?: number | null, passed?: boolean, set_version?: number}} [over] @returns {BarRecord} */
export const bar = (part, over = {}) => ({ part, set: "civicsmith", set_version: 1, false_alarm_rate: 0.1, passed: true,
                                            graded_by: "harness", at: "2026-10-01T00:00:00Z", ...over });
/** A verification of investigate's chain, as the record holds it. @typedef {{mode: string, run: string, verified_by: string, at: string, evidence: string}} Verification */
/** @type {Verification} */
export const VERIFIED_CHECK = { mode: "check", run: "RUN-0", verified_by: "member:dana", at: "2026-10-01T00:00:00Z", evidence: "seen" };
/** A value bound to a statement: a test's `undefined` is null and a boolean 1 or 0, as the store binds them.
 *  @param {unknown} v @returns {null | number | bigint | string | Uint8Array} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "bigint" || v instanceof Uint8Array) return v;
  throw new TypeError(`a test bound a value the store cannot hold: ${typeof v}`);
};

export const NOW = "2026-10-10T09:00:00Z";
export const Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-r", Q3 = "INQ-2026-0003-s";
export const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", HDOC = "INFO-2026-0009-h";
export const PROJ = "PROJ-2026-0001-p", HPROJ = "PROJ-2026-0009-h";
export const ENT = "ENT-2026-10001", PERSON = "ENT-2026-10002", PERSON2 = "ENT-2026-10003";
/* A capture's sha with its text kept, so `w.doc` can hold the same capture in content's real chain (content's fixture). */
const CAP_TEXT = new Map(/** @type {[string, string][]} none yet */ ([]));
/** A capture's sha, its text kept. @param {string} text @returns {string} */
export const capOf = (text) => { const s = sha(text); CAP_TEXT.set(s, text); return s; };
export const CAP = capOf("capture of a"), CAP2 = capOf("capture of b"), HCAP = capOf("capture of h");

/** A row a statement answered, read column by column. @typedef {{readonly [column: string]: string | number | bigint | null}} TestRow */
/**
 * The rows a statement answered, read as the store's cursor reads them: one at a time, all at once, or iterated.
 * @typedef {{next(): {done: false, value: TestRow} | {done: true, value: undefined}, [Symbol.iterator](): TestCursor, toArray(): TestRow[]}} TestCursor
 */
/** @param {TestRow[]} rows @returns {TestCursor} */
function cursor(rows) {
  let i = 0;
  /** @type {TestCursor} */
  const c = {
    next() { const value = rows[i]; if (value === undefined) return { done: true, value: undefined }; i += 1; return { done: false, value }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
  };
  return c;
}
/** A row as the store answers it, each column copied by name; the tables these tests read hold no blob.
 *  @param {Record<string, null | number | bigint | string | Uint8Array>} r @returns {TestRow} */
const rowOf = (r) => {
  const out = new Map(/** @type {[string, string | number | bigint | null][]} none yet */ ([]));
  for (const [k, v] of Object.entries(r)) {
    if (v instanceof Uint8Array) throw new TypeError(`column ${k} holds a blob, which these tests never store`);
    out.set(k, v);
  }
  return Object.fromEntries(out);
};
/**
 * The store's SQL handle over the test's database, and its size (unread here).
 * @typedef {{exec: (q: string, ...args: unknown[]) => TestCursor, readonly databaseSize?: number}} TestSql
 */
/**
 * The storage a test world hands its modules: the database, its SQL handle and its transaction.
 * @typedef {{db: Database, sql: TestSql, transactionSync: <T>(fn: () => T) => T, storage?: undefined}} TestStorage
 */
/** @returns {TestStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {TestSql} */
  const sql = {
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map(rowOf) : (st.run(...args.map(bind)), []));
    },
  };
  return {
    db, sql,
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/* The read contracts of earlier modules this one joins, in their stated columns. */
const CONTRACT_TABLES = `
CREATE TABLE IF NOT EXISTS entities (entity_id TEXT PRIMARY KEY, kind TEXT NOT NULL, at TEXT);
CREATE TABLE IF NOT EXISTS resolutions (capture_sha TEXT, bundle_id TEXT, ref TEXT, entity_id TEXT, grade TEXT, established INTEGER);
CREATE TABLE IF NOT EXISTS refs (bundle_id TEXT NOT NULL, target_id TEXT NOT NULL, kind TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (bundle_id, target_id, kind));
CREATE TABLE IF NOT EXISTS register (capture_sha TEXT PRIMARY KEY, bundle_id TEXT NOT NULL, path TEXT, encoding TEXT,
  bytes INTEGER, registered TEXT, authored INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS captured_locators (capture_sha TEXT, address TEXT, retrieval_locator TEXT, address_norm TEXT);
CREATE TABLE IF NOT EXISTS links (address TEXT, fragment TEXT, source_capture TEXT, address_norm TEXT);
CREATE TABLE IF NOT EXISTS reading_refs (capture_sha TEXT, ref TEXT, kind TEXT, key TEXT);
CREATE TABLE IF NOT EXISTS content (content_id TEXT PRIMARY KEY, capture_sha TEXT, bundle_id TEXT, extent_kind TEXT, extent TEXT,
  ref TEXT, stale INTEGER, minted_by TEXT, cited_as TEXT, chain_kind TEXT);
`;

/** A question's document. @param {string} id @param {{subject?: string | null, surfacedBy?: string, state?: string}} [options] @returns {string} */
export function questionMd(id, { subject = null, surfacedBy = "human", state = "open" } = {}) {
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Question ${id}"`,
          `current_state: ${state}`, "prior_state: null", `surfaced_by: ${surfacedBy}`,
          ...(subject ? [`subject_entity: ${subject}`] : []),
          `created: "2026-10-01T00:00:00Z"`, `last_updated: "2026-10-01T00:00:00Z"`, "references: []",
          "state_history: []", "---", "", "## Question", "", "What happened?", ""].join("\n");
}

/** A bound a run declares at its open, as the stand-in ai-runs holds it. @typedef {{bound: string, allowed: number}} RunBound */
/**
 * What the stand-in ai-runs is handed at `open`, as question-explorer hands it (R3).
 * @typedef {{run: string, contextType: string, contextId: string, label: string, mode: string, origin: string, use: string,
 *   place: {questions: string[]}, work: string, principalPlane: string, principalClaude: string, enabledBy: {kind: string, enabled_by: string},
 *   bounds?: RunBound[]}} OpenArgs
 */
/** A run the stand-in ai-runs holds, and its step once made. @typedef {OpenArgs & {status: string, step?: string}} HeldRun */
/** What the stand-in ai-runs is handed at `close` (R17). @typedef {{run: string, bound: unknown, condition: unknown, stepEnd: string, reason: unknown}} CloseArgs */
/** A refusal a test has the stand-in `open` answer. @typedef {{ok: boolean, code?: string, run?: string}} OpenRefusal */
/** A refusal a test has the stand-in `close` answer. @typedef {{run: string, found: boolean, terminated?: boolean, ok?: boolean, code?: string, note?: string}} CloseRefusal */
/** A run as run-productions reads it (ai-runs R28). @typedef {{run: string, status: string, mode: string, context_type: string, context_id: string, principal_plane: string, principal_claude: string}} RunSeen */
/** A bound's count. @typedef {{allowed: number, consumed: number}} BoundCount */
/** A group's own test result (R11), as the test writes it. @typedef {{matter: string, false_alarm_rate: number, passed: boolean}} GroupResult */
/**
 * The stand-in ai-runs: a test may replace `open` and `partAdmitted`.
 * @typedef {Object} AiRunsStandIn
 * @property {(a: OpenArgs) => Promise<unknown>} open
 * @property {(a: CloseArgs) => Promise<unknown>} close
 * @property {(run: unknown, viewer: unknown) => RunSeen | null} runFor
 * @property {(run: string, bound: string) => BoundCount | null} boundOf
 * @property {(run: string, bound: string, n: number) => null} consumeBound
 * @property {(a: {part: string, viewer: string}) => {ok: true, part: string, results: GroupResult[]}} groupTestResults
 * @property {(part: string) => Readonly<Admission>} partAdmitted
 */
/**
 * What a stand-in was handed, as the test reads it back: each member the calls recorded here carry.
 * @typedef {Object} Called
 * @property {unknown} [run]
 * @property {unknown} [mode]
 * @property {unknown} [origin]
 * @property {unknown} [use]
 * @property {unknown} [label]
 * @property {unknown} [work]
 * @property {unknown} [place]
 * @property {unknown} [principalClaude]
 * @property {unknown} [contextType]
 * @property {unknown} [contextId]
 * @property {unknown} [enabledBy]
 * @property {RunBound[]} [bounds]
 * @property {unknown} [bound]
 * @property {unknown} [condition]
 * @property {unknown} [stepEnd]
 * @property {unknown} [reason]
 * @property {unknown} [step]
 * @property {unknown} [end]
 * @property {unknown} [outcomes]
 * @property {unknown} [by]
 * @property {unknown} [n]
 * @property {unknown} [part]
 * @property {unknown} [viewer]
 * @property {unknown} [owner]
 * @property {unknown} [question]
 * @property {unknown} [what]
 * @property {unknown} [count]
 * @property {unknown} [at]
 * @property {unknown} [day]
 * @property {unknown} [bundleId]
 * @property {unknown} [captureSha]
 */
/** A connection the stand-in connections reads, as the test writes it. @typedef {{a_capture_sha: string, b_capture_sha: string, entity_id: string, a_bundle_id: string, b_bundle_id: string}} TestConnection */
/** A member assertion the stand-in connections answers (R54). @typedef {{a_bundle_id: string, b_bundle_id: string, asserted_by: string, author: string}} Asserted */
/** A text unit of a capture, as extraction's stand-in answers it. @typedef {{extent: {kind: string, page: number}, ref: string, text: string}} TextUnit */
/**
 * The stand-in connections (R4 `read`, R54 `asserted`, R22 `citesInto`, `edgeSevered`).
 * @typedef {Object} ConnectionsStandIn
 * @property {() => boolean} edgeSevered
 * @property {(id: string) => {confirmed: string[], severed: string[]}} citesInto
 * @property {(a: {bundleId: string}) => {ok: true, member: Asserted[], source: never[], containment: never[]}} asserted
 * @property {(a: {captureSha: string}) => {connections: {connection: TestConnection}[]}} read
 */
/**
 * The stand-in retrieval (R23 `contentAxis`, R69 `zone`).
 * @typedef {{zone: () => string, contentAxis: (a: {captureSha: string}) => {found: true, capture_held: true, bundle_id: string} | {found: false, capture_held: false}}} RetrievalStandIn
 */
/**
 * What `world` is asked for: the gate open (a bar held) or not, the test set, whether the host calls `migrate()`, and
 * a stand-in for ai-accounts handed to question-explorer alone.
 * @typedef {{gateOpen?: boolean, testSet?: TestSet, migrate?: boolean, aiAccounts?: AiAccounts | null}} WorldOptions
 */
/**
 * A test world: the store, the real modules, the stand-ins and what they hold, and the acts that set the record up.
 * @typedef {Object} World
 * @property {TestStorage} st
 * @property {{storage: TestStorage}} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {AiAccounts} aiAccounts
 * @property {Credentials} credentials
 * @property {{now: string}} clock
 * @property {{name: string, a: object}[]} calls
 * @property {Map<string, string | null>} subjects
 * @property {Map<string, TextUnit[]>} units
 * @property {Map<string, Asserted[]>} asserted
 * @property {TestConnection[]} conns
 * @property {Map<string, string>} captures
 * @property {Set<string>} held
 * @property {Map<string, HeldRun>} runs
 * @property {Map<string, BoundCount>} bounds
 * @property {BarRecord[]} testBars
 * @property {Verification[]} verifications
 * @property {GroupResult[]} groupResults
 * @property {OpenRefusal | null} openRefuse
 * @property {CloseRefusal | null} closeRefuse
 * @property {boolean} closeThrows
 * @property {number} openDelay turns the stand-in open waits before it answers
 * @property {unknown} testInstance
 * @property {(q: string, ...a: unknown[]) => TestRow} row the one row a query answers; none fails the test
 * @property {(q: string, ...a: unknown[]) => TestRow[]} rows
 * @property {(t: string) => number} count
 * @property {(name: string) => Called[]} calledAs
 * @property {() => Map<string, string>} snapshot
 * @property {QuestionExplorer} p
 * @property {string[]} tablesBefore
 * @property {LegEarning} legEarning
 * @property {Steps} realSteps
 * @property {AiUse} aiUse
 * @property {AiUse} realAiUse
 * @property {AiRunsStandIn} aiRuns
 * @property {ReturnType<typeof captureRequestsOf>} captureRequests
 * @property {ConnectionsStandIn} connections
 * @property {RetrievalStandIn} retrieval
 * @property {(id: string, type: string, text: string | null, options?: {project?: string | null, state?: string | null}) => string} bundle
 * @property {(id: string, role?: string) => string} member
 * @property {(id: string, options?: {subject?: string | null, surfacedBy?: string, state?: string, recipients?: string[]}) => string} question
 * @property {(id: string, participants?: string[], options?: {owners?: string[], setting?: string}) => string} project
 * @property {(question: string, ...members: string[]) => void} follow
 * @property {(address: string, cap?: string) => void} hold
 * @property {(question: string, project: string) => void} draw
 * @property {(id: string, cap: string, options?: {project?: string | null, pages?: number}) => string} doc
 * @property {(id: string, kind: string) => string} entity
 * @property {(cap: string, bundleId: string, entity: string) => void} resolve
 * @property {(id: string, bundleId: string, cap: string) => void} content
 * @property {() => Promise<World>} standard
 * @property {(owner: string, value: string) => Promise<void>} setExplore
 * @property {(owner: string) => void} approve
 * @property {(owner?: string, question?: string) => Promise<Opened>} openRun
 */

/* `migrate: false` builds the explorer through its factory alone, as a host that never calls its `migrate()` (R15);
   `w.tablesBefore` then names the explore tables the storage held just before the factory ran. */
/* `aiAccounts` hands question-explorer a stand-in for ai-accounts in place of the real one (the rest of the world
   keeps the real one). */
/** @param {WorldOptions} [options] @returns {World} */
export function world({ gateOpen = true, testSet = TEST_SET, migrate = true, aiAccounts: standIn = null } = {}) {
  const st = storage();
  const host = { storage: st };
  for (const t of RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";"))
    if (t.trim()) st.db.exec(t);
  st.db.exec(CONTRACT_TABLES);
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  /* ai-accounts holds the accounts, their uses and the material limits (T48, N996 §5); credentials, which the other
     modules built here still take, reaches the same instance over the same storage (ai-accounts R32). */
  const aiAccounts = aiAccountsOf(host, { record, membership, sealSecret: "test-seal-secret-0123456789" });
  aiAccounts.migrate();
  const credentials = credentialsOf(host, { record, membership, sealSecret: "test-seal-secret-0123456789" });
  credentials.migrate();

  /** @type {{name: string, a: object}[]} */
  const calls = [];
  /** @param {string} name @param {object} a */
  const note = (name, a) => { calls.push({ name, a }); };
  /** @param {string} q @param {...unknown} a @returns {TestRow[]} */
  const rows = (q, ...a) => [...st.sql.exec(q, ...a)];
  const subjects = new Map(/** @type {[string, string | null][]} none yet */ ([]));
  const units = new Map(/** @type {[string, TextUnit[]][]} none yet */ ([]));
  const asserted = new Map(/** @type {[string, Asserted[]][]} none yet */ ([]));
  /** @type {TestConnection[]} */
  const conns = [];
  const captures = new Map(/** @type {[string, string][]} none yet */ ([]));
  const runs = new Map(/** @type {[string, HeldRun][]} none yet */ ([]));
  const bounds = new Map(/** @type {[string, BoundCount][]} none yet */ ([]));

  /** @type {AiRunsStandIn} */
  const aiRuns = {
    /* R73 (K2490): the run opens first, then its system step is created through the real steps' stepCreate with `run`
       the open run (steps R1's machine arm, held through the run holder the fixture registers as ai-runs would); the
       answer names the step. A slow open (`w.openDelay`) answers after that many turns of the event loop's queue of
       promises: asynchronous, with no clock. */
    async open(a) {
      note("open", a);
      for (let turn = 0; turn < w.openDelay; turn++) await null;
      if (w.openRefuse) return w.openRefuse;
      runs.set(a.run, { ...a, status: "running" });
      for (const b of a.bounds || []) bounds.set(`${a.run}|${b.bound}`, { allowed: b.allowed, consumed: 0 });
      note("stepCreate", { place: a.place, work: a.work, by: a.principalPlane, run: a.run });
      const made = realSteps.stepCreate({ place: a.place, work: a.work, by: a.principalPlane, run: a.run });
      if (!made || made.ok === false || !("step" in made)) { runs.delete(a.run); return made; }
      const held = runs.get(a.run);
      if (held) held.step = made.step;
      return { ok: true, run: a.run, status: "running", step: made.step };
    },
    /* R73: at close it ends the run's step as steps R5 allows a machine. R17: asynchronous, as ai-runs' is, and it
       refuses what ai-runs refuses: a bound outside RUN_BOUNDS and RUN_ENDINGS (run-rules' `checkBound`) or a condition
       outside CONDITION_KINDS (`checkCondition`), answered in its refusal shape (`terminated: false`, the code); `w.closeRefuse`
       is a refusal a test sets; success answers the real shape (`terminated: true`, no `ok`). */
    async close(a) {
      note("close", a);
      if (w.closeThrows) throw new Error("ai-runs could not be reached");
      if (w.closeRefuse) return w.closeRefuse;
      const bad = runRules.checkBound(a.bound) || runRules.checkCondition(a.condition);
      if (bad) return { run: a.run, found: true, terminated: false, ...bad };
      const r = runs.get(a.run);
      if (r) {
        r.status = "stopped";
        const by = r.principalPlane;
        note("stepEnd", a.stepEnd === "set_aside" ? { step: r.step, end: a.stepEnd, reason: a.reason, by } : { step: r.step, end: a.stepEnd, by });
        const e = a.stepEnd === "set_aside" ? realSteps.stepEnd({ step: r.step, end: a.stepEnd, reason: a.reason, by })
          : realSteps.stepEnd({ step: r.step, end: a.stepEnd, by });
        if (!e || e.ok === false) throw new Error(`stepEnd: ${JSON.stringify(e)}`);
      }
      return { run: a.run, found: true, terminated: true, actual: { usd: 0.42 } };
    },
    /* R28: the run as run-productions reads it (sight through membership, as ai-runs answers it). */
    runFor(run, viewer) {
      const r = typeof run === "string" ? runs.get(run.trim()) : null;
      if (!r || !membership.inSight(r.contextId, viewer)) return null;
      return { run: r.run, status: r.status === "running" ? "running" : "stopped", mode: r.mode, context_type: r.contextType,
               context_id: r.contextId, principal_plane: r.principalPlane, principal_claude: r.principalClaude };
    },
    boundOf(run, bound) { const b = bounds.get(`${run}|${bound}`); return b ? { ...b } : null; },
    consumeBound(run, bound, n) {
      note("consumeBound", { run, bound, n });
      const k = `${run}|${bound}`;
      const b = bounds.get(k) || { allowed: 0, consumed: 0 };
      bounds.set(k, { ...b, consumed: b.consumed + n });
      return null;
    },
    groupTestResults(a) { note("groupTestResults", a); return { ok: true, part: a.part, results: w.groupResults }; },
    /* R78: `partAdmitted(part)`, run-rules R29 on what the record holds, with the deployment's test-instance fact. */
    partAdmitted(part) {
      note("partAdmitted", { part });
      return runRules.partAdmittedOn(testSet, part, { verifications: w.verifications, testBars: w.testBars }, { testInstance: w.testInstance });
    },
  };
  /** @type {ConnectionsStandIn} */
  const connections = {
    edgeSevered: () => false,
    /* R22 `citesInto`: the projects whose document cites the question, from the `refs` the test writes (`w.draw`). */
    citesInto: (id) => ({ confirmed: rows(`SELECT bundle_id FROM refs WHERE target_id=? AND kind='cites' ORDER BY bundle_id`, id)
      .map((r) => String(r.bundle_id)), severed: [] }),
    asserted(a) { note("asserted", a); return { ok: true, member: asserted.get(a.bundleId) || [], source: [], containment: [] }; },
    read(a) {
      note("connRead", a);
      return { connections: conns.filter((c) => c.a_capture_sha === a.captureSha || c.b_capture_sha === a.captureSha)
        .map((c) => ({ connection: c })) };
    },
  };
  /** @type {RetrievalStandIn} */
  const retrieval = {
    zone: () => "UTC",
    contentAxis(a) {
      note("contentAxis", a);
      const b = captures.get(a.captureSha);
      return b ? { found: true, capture_held: true, bundle_id: b } : { found: false, capture_held: false };
    },
  };
  const inquiry = { subjectEntityOf: (/** @type {string} */ id) => subjects.get(id) ?? null };
  /* leg-earning is the real module (merged, K2485): its R13 pages over connections' `refs` read contract (R58), with
     the stand-in's `edgeSevered` (R22) answering every edge live; its R4 `basisFor` over its own `inquiry_basis`. */
  const legEarning = legEarningOf(host, { record, membership,
    connections: /** @type {Connections} the stand-in, its kind unstated */ (/** @type {unknown} */ (connections)),
    promotion: { fact: () => ({ ok: false, reason: "FACT_UNAVAILABLE" }) },
    content: /** @type {Content} none of it is read here, its kind unstated */ (/** @type {unknown} */ ({})) });
  /* basis-versions' current pointer for a project (its `currentOf`), the version named after the project. */
  const basisVersions = { currentOf: (/** @type {string} */ p) => ({ project: p, version: `reading of ${p}`, at: null, by: null }) };
  /* steps is the real module (merged, K2491): R17 `findRecipients` over leg-earning's drawing projects and its own
     follows. Its registrations with promotion and observation-log are answered by stand-ins (neither is read here). */
  const realSteps = stepsOf(host, { record, membership, legEarning,
    promotion: /** @type {Promotion} the stand-in, its kind unstated */ (/** @type {unknown} */ ({ registerStep: () => ({ ok: true, module: "steps" }) })),
    observationLog: /** @type {ObservationLog} the stand-in, its kind unstated */ (/** @type {unknown} */ ({
      registerAuthority: () => ({ ok: true, kind: "step" }), onLookAnswered: () => ({ ok: true, module: "steps" }) })) });

  /* ai-use is the real module (merged, K2488): R6 `exploreAllowed` over the real ai-accounts' switches and limits, R9
     `exploreAsk`, `exploreApprove`, `exploreAsksPending`, R10 `estimate`. Each call question-explorer makes is
     recorded on its way through. */
  const realAiUse = aiUseOf(host, { record, membership, connections, zone: "UTC" });
  const allowed = realAiUse.exploreAllowed, ask = realAiUse.exploreAsk, estimate = realAiUse.estimate;
  mock.method(realAiUse, "exploreAllowed", (a) => { note("exploreAllowed", a ?? {}); return allowed.call(realAiUse, a); });
  mock.method(realAiUse, "exploreAsk", (a) => { note("exploreAsk", a ?? {}); return ask.call(realAiUse, a); });
  mock.method(realAiUse, "estimate", (a) => { note("estimate", a ?? {}); return estimate.call(realAiUse, a); });
  const aiUse = realAiUse;
  /* ai-runs holds its runs (the run holder steps R1 asks for a machine's step, registered as ai-runs registers it). */
  realSteps.registerRunHolder("ai-runs", (by, run) => {
    const r = runs.get(run);
    return r && r.principalPlane === String(by).replace(/\/.*$/, "") ? { principal: r.principalPlane, enabled_by: r.enabledBy?.enabled_by ?? null } : null;
  });
  /* capture-requests is the real module (merged, K2504): its door (R1–R9), R49's held-address rule over provenance's
     `captured_locators` and `register` read contracts, and R55's `step`, read through the real steps. Its other
     providers (the observation log, the governor, capture, promotion, inquiry, standards) are not reached by the door. */
  const captureRequests = captureRequestsOf(host, {
    record, runs: aiRuns, steps: realSteps,
    credentials: /** @type {CaptureCredentials} the real credentials, as a stand-in, its kind unstated */ (/** @type {unknown} */ (credentials)),
    observations: /** @type {ObservationLog} the stand-in, its kind unstated */ (/** @type {unknown} */ ({ registerAuthority: () => ({ ok: true }) })),
    governor: /** @type {HostGovernor} the stand-in, its kind unstated */ (/** @type {unknown} */ ({})),
    capture: /** @type {CaptureArm} the stand-in, its kind unstated */ (/** @type {unknown} */ ({})),
    promotion: /** @type {CrPromotion} the stand-in, its kind unstated */ (/** @type {unknown} */ ({})),
    inquiry: /** @type {MemberAgents} the stand-in, its kind unstated */ (/** @type {unknown} */ ({})),
    standards: () => /** @type {Standards} the stand-in, its kind unstated */ (/** @type {unknown} */ ({})) });
  captureRequests.migrate();
  /* run-productions is the real module (merged, K2499): R24 `readPages` over the real credentials' limits and
     ai-runs' bounds (the stand-in's `runFor`, `boundOf`, `consumeBound`), a document's capture and its text units
     answered by content's and extraction's stand-ins (`w.units`). */
  const contentFx = contentContextFor();
  const runProductions = runProductionsOf(host, {
    record, membership, connections, steps: realSteps, legEarning,
    aiRuns: /** @type {AiRuns} the stand-in, its kind unstated */ (/** @type {unknown} */ (aiRuns)),
    /* content is its real code over captures held by the real chain, from content's published fixture (K4990, K4995);
       `w.doc` registers each document's capture there. */
    content: /** @type {Content} the stand-in, its kind unstated */ (/** @type {unknown} */ ({ captureFor: (/** @type {string} */ b, /** @type {string | null} */ authored) => contentFx.captureFor(b, authored),
               contentContextFor: (/** @type {string} */ s) => contentFx.contentContextFor(s),
               mint: (/** @type {MintArgs} */ a) => contentFx.mint(a) })),
    extraction: { unitsOf: (/** @type {unknown} */ s) => ({ units: units.get(String(s)) || [], state: "indexed" }) },
    strength: /** @type {Strength} the stand-in, its kind unstated */ (/** @type {unknown} */ ({})),
    citation: /** @type {Citation} the stand-in, its kind unstated */ (/** @type {unknown} */ ({})),
    /* basis-versions' two slots (its R40, R49): run-productions reads no answer of either. */
    basisVersions: /** @type {BasisVersions} the stand-in, its kind unstated */ (/** @type {unknown} */ ({
      onCandidates: () => ({ ok: true }), onMachinePassage: () => null })),
    /* inquiry's R62 slot and basis-versions' R49 slot (above), each of which run-productions registers its
       machine-passage read with (K2655, K2664): stand-ins, so this store needs none of inquiry's tables (none is read
       here). */
    inquiry: { onMachinePassage: (/** @type {unknown} */ module) => ({ ok: true, module }) },
    now: () => Date.parse(clock.now) });
  runProductions.migrate();
  const tablesBefore = rows(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'explore_%' ORDER BY name`)
    .map((r) => String(r.name));
  const p = questionExplorerOf(host, {
    record, membership, aiAccounts: standIn || aiAccounts, connections,
    retrieval: /** @type {Retrieval} the stand-in, its kind unstated */ (/** @type {unknown} */ (retrieval)),
    inquiry: /** @type {Inquiry} the stand-in, its kind unstated */ (/** @type {unknown} */ (inquiry)),
    legEarning,
    basisVersions: /** @type {BasisVersions} the stand-in, its kind unstated */ (/** @type {unknown} */ (basisVersions)),
    aiRuns: /** @type {AiRuns} the stand-in, its kind unstated */ (/** @type {unknown} */ (aiRuns)), captureRequests, runProductions,
    steps: realSteps, aiUse,
    held: () => { note("held", {}); return { verifications: w.verifications, testBars: w.testBars }; },
    testSet,
    now: () => Date.parse(clock.now),
  });
  if (migrate) p.migrate();

  let rev = 0;
  /** @type {World} */
  const w = {
    st, host, record, membership, aiAccounts, credentials, clock, calls,
    subjects, units, asserted, conns, captures, held: new Set(),
    runs, bounds,
    /* What the record holds for the deploy gate (run-rules R19, R75's records) over a test set with one matter. */
    testBars: gateOpen ? [bar("investigate"), bar("explore")] : [], verifications: [VERIFIED_CHECK],
    groupResults: [], openRefuse: null, closeRefuse: null, closeThrows: false, openDelay: 0,
    /* ai-runs R78's `testInstance()`: the deployment's fact, false unless a test sets it. */
    testInstance: false,
    row: (q, ...a) => {
      const [r] = rows(q, ...a);
      if (!r) throw new Error(`no row: ${q}`);
      return r;
    },
    rows,
    count: (t) => {
      const [r] = rows(`SELECT COUNT(*) AS n FROM ${t}`);
      const n = r ? r.n : undefined;
      if (typeof n !== "number") throw new Error(`no count of ${t}`);
      return n;
    },
    calledAs: (name) => calls.filter((c) => c.name === name).map((c) => /** @type {Called} what the stand-in was handed, as the test reads it */ (c.a)),
    snapshot() {
      const out = new Map(/** @type {[string, string][]} none yet */ ([]));
      for (const { name } of rows(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out.set(String(name), JSON.stringify(rows(`SELECT * FROM ${String(name)}`)));
      return out;
    },
    p, tablesBefore, legEarning, realSteps, aiUse, realAiUse, aiRuns, captureRequests, connections, retrieval,

    bundle(id, type, text, { project = null, state = null } = {}) {
      st.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, project)
                   VALUES (?, ?, 'g', ?, ?, 't', 't', ?, ?)
                   ON CONFLICT(bundle_id) DO UPDATE SET current_state=excluded.current_state, bundle_sha=excluded.bundle_sha`,
                  id, type, id, state || (type === "inquiry" ? "open" : "collected"), sha(`${id}#${++rev}`), project);
      if (text != null)
        st.sql.exec(`INSERT INTO files (bundle_id, path, content, bytes, sha256) VALUES (?, 'bundle.md', ?, ?, ?)
                     ON CONFLICT(bundle_id, path) DO UPDATE SET content=excluded.content`, id, text, Buffer.byteLength(text), sha(text));
      membership.reindexProjectSight(id);
      return id;
    },
    member(id, role = "member") {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, created, updated) VALUES (?, ?, ?, ?, 'active', 't', 't')`,
                  id, `cover ${id}`, id, role);
      return id;
    },
    question(id, { subject = null, surfacedBy = "human", state = "open", recipients = ["alice"] } = {}) {
      w.bundle(id, "inquiry", questionMd(id, { subject, surfacedBy, state }), { state });
      subjects.set(id, subject);
      w.follow(id, ...recipients);
      return id;
    },
    project(id, participants = [], { owners = [], setting = "hidden" } = {}) {
      w.bundle(id, "project", null);
      for (const m of participants)
        st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
                     VALUES (?, ?, 'joined', ?, 't', 't')`, id, m, owners.includes(m) ? 1 : 0);
      st.sql.exec(`INSERT INTO project_sight (project_id, setting) VALUES (?, ?)
                   ON CONFLICT(project_id) DO UPDATE SET setting=excluded.setting`, id, setting);
      return id;
    },
    /* Members follow a question by their own act (steps R16), so steps R17 answers them as its recipients. */
    follow(question, ...members) {
      for (const m of members) {
        const r = realSteps.questionFollow({ question, on: true, by: `member:${m}` });
        if (!r || r.ok === false) throw new Error(`follow ${m}: ${JSON.stringify(r)}`);
      }
    },
    /* An address the record already holds: an acquisition receipt's (provenance's `captured_locators`) for a capture
       registered to a document (capture-requests R49). */
    hold(address, cap = CAP) {
      st.sql.exec(`INSERT INTO captured_locators (capture_sha, address, retrieval_locator, address_norm)
                   VALUES (?, ?, ?, ?)`, cap, address, address, new URL(address).toString());
    },
    /* A project draws on a question: its document cites it (connections' `refs`, R58). */
    draw(question, project) { st.sql.exec(`INSERT OR IGNORE INTO refs (bundle_id, target_id, kind) VALUES (?, ?, 'cites')`, project, question); },
    doc(id, cap, { project = null, pages = 3 } = {}) {
      w.bundle(id, "information", null, { project });
      captures.set(cap, id);
      const text = CAP_TEXT.get(cap);
      if (text === undefined) throw new Error(`w.doc: make the capture with capOf(text), not ${cap}`);
      const held = contentFx.world.cap(id, text);
      contentFx.world.doc(id, [held]);
      contentFx.world.read(held.sha, { chain: LAYER, pageCount: pages });
      st.sql.exec(`INSERT OR IGNORE INTO register (capture_sha, bundle_id, path, registered) VALUES (?, ?, ?, 't')`, cap, id, `snapshots/${id}`);
      units.set(cap, Array.from({ length: pages }, (_, i) => ({ extent: { kind: "pdf-page", page: i }, ref: `page ${i + 1}`, text: `text of page ${i + 1}` })));
      return cap;
    },
    entity(id, kind) { st.sql.exec(`INSERT OR REPLACE INTO entities (entity_id, kind, at) VALUES (?, ?, 't')`, id, kind); return id; },
    resolve(cap, bundleId, entity) {
      st.sql.exec(`INSERT INTO resolutions (capture_sha, bundle_id, ref, entity_id, grade, established) VALUES (?, ?, 'r', ?, 'B', 1)`,
                  cap, bundleId, entity);
    },
    content(id, bundleId, cap) {
      st.sql.exec(`INSERT INTO content (content_id, capture_sha, bundle_id, extent_kind, extent, ref, stale, minted_by)
                   VALUES (?, ?, ?, 'pdf-page', '{}', 'page 1', 0, 'member:alice')`, id, cap, bundleId);
    },
    /* The standard world: alice, bob and carol members; dana an administrator, who holds the group's key (ai-accounts
       R5; its explore switch at its default, no); Q open with alice following it. */
    async standard() {
      for (const m of ["alice", "bob", "carol"]) w.member(m);
      w.member("dana", "admin");
      const k = await aiAccounts.groupKeySet({ key: "sk-ant-group-test", by: "member:dana" });
      if (!k || k.ok === false) throw new Error(`group key: ${JSON.stringify(k)}`);
      w.doc(DOC, CAP);
      w.doc(DOC2, CAP2);
      w.question(Q, { recipients: ["alice"] });
      return w;
    },
    /* An account's `explore` switch set by its owner's own act (ai-accounts R14); a project gets an account first (its
       key, R10, by its first owner, the first participant made one when it has none). */
    async setExplore(owner, value) {
      let by = "member:dana";
      if (owner.startsWith("project:")) {
        const id = owner.slice(8);
        let owners = membership.projectOwners(id);
        if (!owners.length) {
          st.sql.exec(`UPDATE project_participants SET owner=1 WHERE project_id=? AND member_id=(SELECT MIN(member_id) FROM project_participants WHERE project_id=?)`, id, id);
          owners = membership.projectOwners(id);
        }
        by = `member:${owners[0]}`;
        const state = aiAccounts.projectAccountState({ project: id, viewer: by });
        if (!("held" in state && state.held)) {
          const k = await aiAccounts.projectKeySet({ project: id, key: `sk-ant-${id}`, by });
          if (!k || k.ok === false) throw new Error(`project key: ${JSON.stringify(k)}`);
        }
      } else if (owner.startsWith("member:")) by = owner;
      const r = aiAccounts.accountUsesSet({ owner, switch: "explore", on: value, by });
      if (!r || r.ok === false) throw new Error(`explore ${owner}: ${JSON.stringify(r)}`);
    },
    /* One of the account's owners approves exploring for today (ai-use R9). */
    approve(owner) {
      const by = owner === "group" ? "member:dana" : owner.startsWith("project:") ? `member:${membership.projectOwners(owner.slice(8))[0]}` : owner;
      const r = realAiUse.exploreApprove({ owner, day: clock.now.slice(0, 10), by, at: clock.now });
      if (!r || r.ok === false) throw new Error(`approve ${owner}: ${JSON.stringify(r)}`);
    },
    /* One tick with `owner`'s exploring set to yes, answering the run it opened. */
    async openRun(owner = "group", question = Q) {
      await w.setExplore(owner, "yes");
      const t = await p.exploreTick(clock.now);
      const o = t.opened.find((x) => x.question === question);
      if (!o) throw new Error(`no run opened: ${JSON.stringify(t)}`);
      return o;
    },
  };
  return w;
}

export const CALLER = "class:ai";

/** The entry of a list at `i` (the first unless named): the test fails where the list has none.
 *  @template T @param {readonly T[]} list @param {number} [i] @returns {T} */
export function entry(list, i = 0) {
  const x = list[i];
  return x === undefined ? assert.fail(`no entry ${i} of ${JSON.stringify(list)}`) : x;
}
