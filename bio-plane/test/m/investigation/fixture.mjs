/* investigation over the modules it uses: record-core, membership, promotion, observation-log, provenance, steps and
   leg-earning (over connections and the modules it is made over) are the real ones, on a real SQLite database
   (node:sqlite) standing in for a Durable Object's storage, at the plane's shape (`sql.exec` answers a cursor), as
   `steps`' own fixture builds them. `basis-versions` (its R41 `projectQuestions` and R22 `conclusionRecordOf`), `intent`
   (its `progress`, `gaps`, `watchSet`), `inquiry` (its R55 `questionWaits`, R58 `documentWaits`) and `capture-requests`
   (its R23 `captureRequests`) stand in at the interfaces this module reads, each answering from a table the test
   sets, so a test states exactly what the record holds. Every test drives `investigation` at its interface. */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { observationLogOf } from "../../../src/observation-log/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { connectionsOf } from "../../../src/connections/index.mjs";
import { legEarningOf } from "../../../src/leg-earning/index.mjs";
import { stepsOf } from "../../../src/steps/index.mjs";
import { investigationOf, INVESTIGATION_TABLES } from "../../../src/investigation/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { PersonWarningFn, BasisVersionsPart, InquiryPart, CaptureRequestsPart } from "../../../src/investigation/index.mjs" */
/** @import { ConclusionRecordEntry } from "../../../src/basis-versions/index.mjs" */
/** @import { QuestionWait, DocumentWait, DocumentWaitEntry, PersonWarning } from "../../../src/inquiry/index.mjs" */
/** @import { StepCreateArgs } from "../../../src/steps/index.mjs" */
/** @import { ProjectQuestion } from "../../../src/basis-versions/index.mjs" */
/** @import { RequestView } from "../../../src/capture-requests/index.mjs" */
/** A stand-in past its provider's stated kind, handed as it is: its kind left unstated until the provider takes it (ARCH, PR 2039:
 *  a conversion leaves unstated what a provider cannot yet take; connections states its capture as capture's whole class). @param v */
const unstated = (v) => v;

/** A value SQLite stores, as node:sqlite binds it. @typedef {null | number | bigint | string | Uint8Array} Bound */
/** A value the tables these tests read hold, as node:sqlite reads it (none holds a blob). @typedef {null | number | bigint | string} Cell */
/** A row of the test's database, as node:sqlite reads it. @typedef {{[column: string]: Cell}} Row */
/**
 * The cursor `sql.exec` answers, as the plane's storage hands one: its rows, read once.
 * @typedef {{next(): IteratorResult<Row, undefined>, [Symbol.iterator](): TestCursor, toArray(): Row[]}} TestCursor
 */
/** The test's SQL handle; a test may replace `exec` to make storage fail. @typedef {{exec: (q: string, ...args: unknown[]) => TestCursor, readonly databaseSize?: number}} TestSql */
/**
 * The test's storage: a real SQLite database at the plane's shape.
 * @typedef {Object} TestStorage
 * @property {DatabaseSync} db
 * @property {TestSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync
 * @property {undefined} [storage] it holds no further storage
 */
/** A question a project draws on, as the `basis-versions` stand-in answers it. @typedef {{inquiry: string, stance?: string}} Drawn */
/** An entry of a project's conclusion record on a question, as a test sets it: a conclusion. @typedef {{act: "concluded", state: "concluded", claim: string, at: string}} ConclusionEntry */
/** A dated wait on a question (inquiry R55), as a test sets it. @typedef {{index: number, text: string, date: string, state: "ended" | "undetermined" | "due" | "waiting"}} DatedWait */
/** A document a question waits on (inquiry R58), as the stand-in answers it. @typedef {{document: string, by: string, reason: string, at: string}} DocWait */
/** An open capture request (capture-requests R23), as the stand-in answers it. @typedef {{request: string}} RequestRow */
/** A gap of a project's objective (intent), as the stand-in answers it. @typedef {{key: string, basis: {says: string}}} Gap */
/**
 * A project's progress (intent), as the stand-in answers it.
 * @typedef {Object} Progress
 * @property {boolean} ok
 * @property {string} project
 * @property {string} objective
 * @property {{progression: string, required: {grade: string}, satisfied: {share: number}} | null} condition
 * @property {boolean} computable
 * @property {string} [why]
 * @property {boolean} [satisfied]
 * @property {number} [matched]
 * @property {number} [meeting]
 * @property {string[]} [short]
 * @property {string[]} [undetermined]
 */
/**
 * A project's watch set (intent R7), as the stand-in answers it; a test may answer one not of that shape.
 * @typedef {Object} WatchSet
 * @property {string[]} entities
 * @property {string[]} progressions
 * @property {string[] | string} captures
 * @property {number} [limit]
 * @property {boolean} [truncated]
 * @property {string | null} [cursor]
 * @property {boolean} [measure_truncated]
 */
/**
 * The `intent` stand-in, which a test may answer differently (R18's pages, a failing read).
 * @typedef {Object} IntentStandIn
 * @property {(args: {project: string}) => Progress} progress
 * @property {(args: {project: string}) => {ok: true, project: string, gaps: Gap[]}} gaps
 * @property {(args: {project: string, after: string | null}) => WatchSet} watchSet
 */
/** What a test may give a step it makes: what steps R1's `stepCreate` is handed. @typedef {StepCreateArgs} StepArgs */

/** A conclusion a test sets, as basis-versions R22 answers an entry of the record (the parts these tests do not read
 *  held at their plainest). @param {string} project @param {string} inquiry @param {ConclusionEntry} e @returns {ConclusionRecordEntry} */
const conclusionEntry = (project, inquiry, e) => ({ project, inquiry, relationship: "project", at: e.at, by: null, act: e.act, state: e.state,
  version: null, claim: e.claim, claim_state: "adopted", falsifier: "", falsifier_override: null, commentary: null, bias_applied: [], bias_lens_sha: null });
/** A dated wait a test sets, as inquiry R55 answers one. @param {DatedWait} d @returns {QuestionWait} */
const questionWait = (d) => ({ index: d.index, text: d.text, description: "", date: d.date, state: d.state, set_by_handle: null, set_at: NOW });
/** A question's document waits a test sets, as inquiry R58 answers them. @param {string} question @param {DocWait[]} waits @returns {DocumentWait & {projects: unknown}} */
const documentWait = (question, waits) => ({ question, inquiry_state: "open", state: waits.length ? "waiting" : "none",
  waits: waits.map(/** @returns {DocumentWaitEntry} */ (w) => ({ document: w.document, by: w.by, reason: w.reason, at: w.at })), history: [], projects: [] });
/** An open capture request a test sets, as capture-requests R23 answers one. @param {RequestRow} r @param {string} target @param {string} state @returns {RequestView} */
const requestView = (r, target, state) => ({ request: r.request, run: null, target, address: "https://example.org/", host: "example.org", purpose: "",
  ua_mode: "", state, code: null, detail: null, capture_sha: null, attempts: 0, requested_at: NOW, updated: NOW, expires: NOW, captured_at: null,
  lead_inquiry: null, run_woken_at: null, render: false, source_reason: null, sweep: null, co_archive: null, step: null, render_deferral: null,
  attribution: { ok: true, actor: "class:daemon", machine_attributed: true, at_the_request_of: { member: ANN, inquiry: null }, principals: { plane: ANN },
                 statement: "" } });

/** @param {unknown} v @returns {Bound} */
function bind(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number" || typeof v === "bigint" || typeof v === "string" || v instanceof Uint8Array) return v;
  throw new TypeError(`not a value SQLite binds: ${typeof v}`);
}
/** A row as node:sqlite reads it, each value one a test's tables hold. @param {{[column: string]: unknown}} r @returns {Row} */
function cells(r) {
  /** @type {Row} */
  const out = {};
  for (const [k, v] of Object.entries(r)) {
    if (v === null || typeof v === "number" || typeof v === "bigint" || typeof v === "string") out[k] = v;
    else throw new TypeError(`column ${k}: not a value these tests' tables hold`);
  }
  return out;
}
/** @param {Row[]} rows @returns {TestCursor} */
function cursor(rows) {
  let i = 0;
  /** @type {TestCursor} */
  const c = {
    next() { const value = rows[i++]; return value === undefined ? { done: true, value: undefined } : { done: false, value }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
  };
  return c;
}
/** @returns {TestStorage} */
function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {TestSql} */
  const sql = {
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map(cells) : (st.run(...args.map(bind)), []));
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

export const ANN = "member:ann", BOB = "member:bob", CAT = "member:cat", DAN = "member:dan", OUT = "member:out", BOSS = "member:boss";
export const AI = "class:ai/tok1";
export const NOW = "2026-10-09T18:00:00.000Z";
/* P1: Ann owns, Bob joined, Out invited; P2: Bob owns; PH: hidden, Cat owns. */
export const P1 = "PROJ-2026-0001", P2 = "PROJ-2026-0002", PH = "PROJ-2026-0003";
/* Q1, Q2: questions P1 draws on; Q3: one P2 draws on too; QH: inside the hidden project. */
export const Q1 = "INQ-2026-0001-a", Q2 = "INQ-2026-0002-b", Q3 = "INQ-2026-0003-c", QH = "INQ-2026-0004-h";

/** The world. `opts.zone` false holds no time zone.
 *  @param {{zone?: boolean}} [opts] */
export function world(opts = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  /** What a test sets as it goes: the clock, and a word whose presence in a text names a person in no public role. */
  /** @type {{clock: string, personNamed: string | null}} */
  const live = { clock: NOW, personNamed: null };
  let tick = 0;
  /** @returns {string} */
  const now = () => new Date(Date.parse(live.clock) + 1000 * tick++).toISOString();
  const promotion = promotionOf(host, { record, membership, now });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  promotion.registerFact("citedBy", "connections", () => []);
  promotion.registerFact("caseMember", "publication", () => false);
  const observationLog = observationLogOf(host, { record, membership, provenance: null, extraction: null, now: () => Date.parse(now()) });
  observationLog.migrate();
  const prov = provenanceOf(host, { record, membership, promotion, now });
  prov.migrate();
  const extraction = extractionOf(host, { record, membership, calibration: { onCalibration() { return { ok: true }; } } });
  extraction.migrate();
  const content = contentOf(host, { record, membership, provenance: prov, extraction, now });
  content.migrate();
  const entities = entitiesOf(host, { record, membership, provenance: prov, now });
  entities.migrate();
  /* connections makes over the same host the record, membership, promotion, content, extraction and entities made
     above (each the one instance per host), and takes a capture that answers no link, never reached here */
  const connections = connectionsOf(host, unstated({ capture: { resolveLinks() { throw new TypeError("no capture in this world"); } } }));
  connections.migrate();
  const legEarning = legEarningOf(host, { record, membership, promotion, content, connections, entities, provenance: prov, now });
  const view = opts.zone === false ? () => null : () => ({ time_zone: { value: "America/Los_Angeles" } });
  const steps = stepsOf(host, { record, membership, promotion, observationLog, legEarning, view, now });
  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  const rows = (q, ...a) => [...st.sql.exec(q, ...a)];

  /* the stand-ins' tables */
  /** project → the questions it draws on @type {[string, Drawn[]][]} */
  const drawnNone = [];
  const drawn = new Map(drawnNone);
  /** `${project}|${q}` → its conclusion record @type {[string, ConclusionEntry[]][]} */
  const conclusionsNone = [];
  const conclusions = new Map(conclusionsNone);
  /** project → progress answer @type {[string, Progress][]} */
  const progressNone = [];
  const progress = new Map(progressNone);
  /** project → its gaps @type {[string, Gap[]][]} */
  const gapsOfNone = [];
  const gapsOf = new Map(gapsOfNone);
  /** question → its dated waits @type {[string, DatedWait[]][]} */
  const datedNone = [];
  const dated = new Map(datedNone);
  /** question → the documents it waits on @type {[string, DocWait[]][]} */
  const docWaitsNone = [];
  const docWaits = new Map(docWaitsNone);
  /** `${question}|${state}` → its requests @type {[string, RequestRow[]][]} */
  const requestsNone = [];
  const requests = new Map(requestsNone);
  /** @param {string} q @param {unknown} viewer @returns {boolean} */
  const seesQ = (q, viewer) => { try { return membership.inSight(q, viewer) === true; } catch { return false; } };
  /** @type {BasisVersionsPart} */
  const basisVersions = {
    projectQuestions: ({ project, after }) => ({ items: (drawn.get(String(project)) ?? []).filter((x) => !after || x.inquiry > String(after))
      .map(/** @returns {ProjectQuestion} */ (x) => ({ inquiry: x.inquiry, legs: false, stance: x.stance ?? "none" })), cursor: null }),
    conclusionRecordOf: (project, q, viewer) => {
      if (!membership.inSight(project, viewer)) return { history: [], stance: null };
      const h = (conclusions.get(`${project}|${q}`) ?? []).map((e) => conclusionEntry(String(project), String(q), e));
      return { history: h, stance: h.length ? h[h.length - 1] ?? null : null };
    },
  };
  /** @type {IntentStandIn} */
  const intent = {
    progress: ({ project }) => progress.get(project) ?? { ok: true, project, objective: "Know whether the award was proper", condition: null,
      computable: false, why: word("intent.why.progress_cannot_computed") },
    gaps: ({ project }) => ({ ok: true, project, gaps: gapsOf.get(project) ?? [] }),
    watchSet: ({ project }) => ({ entities: [`ENT-for-${project}`], progressions: [], captures: [], limit: 1000, truncated: false, cursor: null }),
  };
  /** @type {InquiryPart} */
  const inquiry = {
    questionWaits: ({ question, viewer }) => (seesQ(String(question), viewer) ? { ok: true, question: String(question), waits: (dated.get(String(question)) ?? []).map(questionWait) } : { ok: true, question: String(question), waits: [] }),
    documentWaits: ({ questions, viewer }) => ({ ok: true, questions: (Array.isArray(questions) ? questions.map(String) : []).filter((q) => seesQ(q, viewer)).map((q) => documentWait(q, docWaits.get(q) ?? [])) }),
  };
  /** @type {CaptureRequestsPart} */
  const captureRequests = {
    captureRequests: ({ target, state }) => { const held = requests.get(`${target}|${state}`) ?? []; return { count: held.length, limit: 1, truncated: false, requests: held.map((r) => requestView(r, String(target), String(state))) }; },
  };
  /** @type {PersonWarningFn} */
  const personWarning = ({ text, viewer }) => {
    if (!live.personNamed || !String(text).includes(live.personNamed)) return null;
    /** @type {PersonWarning} */
    const warning = { code: "PERSON_IN_NO_PUBLIC_ROLE", key: "k", translation: "t", persons: [{ entity_id: "ENT-2026-0009", label: live.personNamed }] };
    if (typeof viewer === "string") warning.viewer = viewer;
    return warning;
  };
  const inv = investigationOf(host, { record, membership, promotion, steps, legEarning, basisVersions, intent, inquiry, captureRequests,
                                      provenance: prov, view, now, personWarning });
  for (const [m, role] of [["ann", "member"], ["bob", "member"], ["cat", "member"], ["dan", "member"], ["out", "member"], ["boss", "admin"]])
    st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, created, updated) VALUES (?, 'c', ?, ?, 'active', '2026-01-01', '2026-01-01')`, m, `${m}-h`, role);
  /** @param {string} id @param {{type?: string, project?: string, title?: string, state?: string}} [args] @returns {string} */
  const bundle = (id, { type = "inquiry", project = "", title = `t ${id}`, state = "open" } = {}) => {
    st.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version, project)
                 VALUES (?, ?, 'g', ?, ?, '2026-01-01', '2026-01-01', 'x', 1, ?)`, id, type, title, state, project ?? "");
    return id;
  };
  /** @param {string} project @param {string} member @param {{owner?: boolean, state?: string}} [args] */
  const participant = (project, member, { owner = false, state = "joined" } = {}) =>
    st.sql.exec(`INSERT OR REPLACE INTO project_participants (project_id, member_id, state, owner, created, updated, joined_at)
                 VALUES (?, ?, ?, ?, '2026-01-01', '2026-01-01', '2026-01-01')`, project, member, state, owner ? 1 : 0);
  /** @param {string} id @param {string} setting @param {string} owner @param {string} title */
  const project = (id, setting, owner, title) => {
    bundle(id, { type: "project", title });
    st.sql.exec(`INSERT OR REPLACE INTO project_sight (project_id, setting) VALUES (?, ?)`, id, setting);
    participant(id, owner, { owner: true });
  };
  project(P1, "discoverable", "ann", "Project One");
  participant(P1, "bob");
  participant(P1, "out", { state: "invited" });
  project(P2, "discoverable", "bob", "Project Two");
  project(PH, "hidden", "cat", "Hidden Project");
  bundle(Q1); bundle(Q2); bundle(Q3); bundle(QH, { project: PH });
  drawn.set(P1, [{ inquiry: Q1 }, { inquiry: Q2 }]);
  drawn.set(P2, [{ inquiry: Q3 }]);
  drawn.set(PH, [{ inquiry: QH }]);
  const tables = () => INVESTIGATION_TABLES.map((t) => t.name);
  return {
    st, host, record, membership, promotion, observationLog, prov, legEarning, steps, inv, now, rows,
    drawn, conclusions, progress, gapsOf, dated, docWaits, requests,
    /** the stand-in itself, so a test may answer differently (R18's pages, a failing read) */
    intent,
    bundle, participant, project,
    get clock() { return live.clock; },
    set clock(v) { live.clock = v; },
    get personNamed() { return live.personNamed; },
    set personNamed(v) { live.personNamed = v; },
    /** The one row a statement reads; throws when it reads none. @param {string} q @param {...unknown} a @returns {Row} */
    row: (q, ...a) => { const r = rows(q, ...a)[0]; if (!r) throw new Error(`no row: ${q}`); return r; },
    /** The count a `SELECT COUNT(*) AS n` reads. @param {string} q @param {...unknown} a @returns {number} */
    count: (q, ...a) => { const n = rows(q, ...a)[0]?.n; if (typeof n !== "number") throw new Error(`not a count: ${q}`); return n; },
    /** The number a statement reads in `column` of its first row (an id). @param {string} q @param {string} column @param {...unknown} a @returns {number} */
    numberAt: (q, column, ...a) => { const n = rows(q, ...a)[0]?.[column]; if (typeof n !== "number") throw new Error(`not a number: ${q}`); return n; },
    /** A bundle's head, as the record holds it; throws when it is not held. @param {string} id */
    head: (id) => { const h = record.head(id); if (!h) throw new Error(`no bundle ${id}`); return h; },
    /** A bundle's document, as the record holds it inline; throws when it holds none. @param {string} id @returns {string} */
    docText: (id) => { const f = record.readFile(id, "bundle.md"); if (!f || !("text" in f)) throw new Error(`no inline bundle.md for ${id}`); return f.text; },
    /** @param {string} id @param {string} state */
    state: (id, state) => st.sql.exec(`UPDATE bundles SET current_state = ? WHERE bundle_id = ?`, state, id),
    /* a machine holding run RUN-1 for Ann */
    runs: () => { inv.registerRunHolder("ai-runs", (/** @type {unknown} */ by, /** @type {string} */ run) => (by === AI && run === "RUN-1" ? { principal: ANN } : null));
                  steps.registerRunHolder("ai-runs", (by, run) => (by === AI && run === "RUN-1" ? { enabled_by: "ann-h's assistant", principal: ANN } : null)); },
    /** A step, created by `by` (Ann by default), its id; throws when refused. @param {StepArgs} [args] @returns {string} */
    step: (args = {}) => {
      const r = steps.stepCreate({ place: { questions: [Q1] }, work: "Ask the clerk for the 2025 contract file", by: ANN, ...args });
      if (!r.ok) throw new Error(`fixture stepCreate refused: ${JSON.stringify(r)}`);
      return r.step;
    },
    /** @param {string} step @param {string} [end] @param {string} [by] */
    end: (step, end = "ended", by = ANN) => { steps.stepStart({ step, by }); const r = steps.stepEnd({ step, end, by }); if (!r.ok) throw new Error(JSON.stringify(r)); },
    /** A leg in a question's basis, as leg-earning holds it (its R12's table).
     *  @param {string} q @param {number} ord @param {string} target @param {string} [role] @param {string} [grade] @param {string} [at] */
    leg: (q, ord, target, role = "supports", grade = "B", at = NOW) =>
      st.sql.exec(`INSERT INTO inquiry_basis (bundle_id, ord, target_id, target_type, role, grade, at) VALUES (?,?,?,?,?,?,?)`, q, ord, target, "information", role, grade, at),
    tables,
    /** Every row of every investigation table, for "nothing was written". */
    snapshot: () => JSON.stringify(tables().map((t) => rows(`SELECT * FROM ${t}`))),
  };
}

/** The entry at `i` of a list a test has just read and holds; throws when the list is shorter.
 *  @template T @param {readonly T[]} list @param {number} i @returns {T} */
export function nth(list, i) {
  const x = list[i];
  if (x === undefined) throw new Error(`no entry ${i} in a list of ${list.length}`);
  return x;
}
/** The first entry of a list a test has just read and holds; throws when it is empty.
 *  @template T @param {readonly T[]} list @returns {T} */
export const first = (list) => nth(list, 0);
/** A value a test has just read and holds (a `find`'s match, a read that answers null when absent); throws when absent.
 *  @template T @param {T | null | undefined} x @returns {T} */
export function found(x) {
  if (x === null || x === undefined) throw new Error("not found");
  return x;
}

/** Runs `fn` under `assert.doesNotThrow` and hands back what it answered (`fn` runs once, there).
 *  @template T @param {() => T} fn @returns {T} */
export function answeredWithoutThrowing(fn) {
  /** @type {{value: T}[]} */
  const got = [];
  assert.doesNotThrow(() => { got.push({ value: fn() }); });
  const [held] = got;
  if (!held) throw new Error("doesNotThrow did not run fn");
  return held.value;
}

/** The gaps a close kept beside it, `inv_quiet_acts.gaps_json` (this module's own table), decoded where it is read.
 *  @typedef {{gaps: Gap[]}} KeptGaps */
/** @param {Cell | undefined} v @returns {KeptGaps} */
export const keptGaps = (v) => /** @type {KeptGaps} this module's own table, decoded where it is read */ (JSON.parse(String(v)));

/** A project document, as the record holds one, for an act that revises it.
 *  @param {string | null} id @param {string} [title] @returns {string} */
export function projectMd(id, title = "Project One") {
  return ["---", `id: ${id}`, "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
    "prior_state: null", `created: "2026-10-03T00:00:00Z"`, `last_updated: "2026-10-03T00:00:00Z"`, "group: test-group",
    "objective: Know whether the award was proper", "references: []", "state_history: []", "---", "", "## Objective", "",
    "Know whether the award was proper.", "", "## Session Log", ""].join("\n");
}
