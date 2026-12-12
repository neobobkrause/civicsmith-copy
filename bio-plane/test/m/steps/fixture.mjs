/* steps over the modules it uses, each the real one (record-core, membership, promotion, observation-log), on a real
   SQLite database (node:sqlite) standing in for a Durable Object's storage, at the plane's shape (`sql.exec` answers a
   cursor). `leg-earning` is the real one too (its R13 and R14, merged K2485), over the real `connections`, with the
   modules it is made over; a project draws on a question when its document holds a `cites` reference to it
   (`connections`' `refs`, written here as its projection writes them). Every test drives `steps` at its interface. */
import { DatabaseSync } from "node:sqlite";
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
import { stepsOf, STEPS_TABLES, FOLLOWS_TABLE } from "../../../src/steps/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { DrawingReader, StepsColumns, StepCreateArgs, ListenerRefusal, Steps } from "../../../src/steps/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Promotion, PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { ObservationLog } from "../../../src/observation-log/index.mjs" */

/** A value SQLite stores, as node:sqlite binds it. @typedef {null | number | bigint | string | Uint8Array} Bound */
/**
 * The cursor `sql.exec` answers, as the plane's storage hands one: its rows, read once.
 * @typedef {{next(): IteratorResult<StepsColumns, undefined>, [Symbol.iterator](): TestCursor, toArray(): StepsColumns[]}} TestCursor
 */
/**
 * The test's storage: a real SQLite database at the plane's shape.
 * @typedef {Object} TestStorage
 * @property {DatabaseSync} db
 * @property {{exec(q: string, ...args: unknown[]): TestCursor}} sql
 * @property {<T>(fn: () => T) => T} transactionSync
 */
/** A leg of an inquiry's basis, as `inquiryMd` writes it. @typedef {{target: string, [field: string]: string | number | boolean}} Leg */
/**
 * The world `world()` makes: `steps` and the real modules it uses over one test database, and the test's writers, each
 * writing a row as the module that owns it writes it.
 * @typedef {Object} World
 * @property {TestStorage} st the database
 * @property {{storage: TestStorage}} host the host every module is made over
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {Promotion} promotion
 * @property {ObservationLog} observationLog
 * @property {DrawingReader | null} legEarning
 * @property {Steps} s the real `steps`, made over the modules above
 * @property {string} clock the instant the world's clock starts from; each reading of it moves one second on
 * @property {(q: string, ...a: unknown[]) => StepsColumns[]} rows every row a query answers
 * @property {() => void} tick moves the clock one second on
 * @property {(id: string, opts?: {type?: string, project?: string, title?: string}) => string} bundle a bundle (an inquiry
 *   by default), as record-core holds it; its id
 * @property {(project: string, member: string, opts?: {owner?: boolean, state?: string}) => void} participant a member
 *   of a project, joined by default, as membership holds it
 * @property {(id: string, setting: string, owner: string, title: string) => void} project a project at a sight setting,
 *   its owner joined
 * @property {(q: string, ...ps: string[]) => void} draw each project draws on question `q` (cites it)
 * @property {() => ListenerRefusal | {ok: true, module: string}} runs registers a run holder: Ann's assistant holds RUN-1
 * @property {(args?: StepCreateArgs) => string} step a step created (on Q by Ann unless `args` say otherwise); its id
 * @property {(id: string, legs?: Leg[]) => PromoteAnswer} promote promotes inquiry `id` with `legs` as its basis
 * @property {(sha: string, bundle: string) => void} capture a capture filed in a bundle, as provenance's `register` holds it
 * @property {(id: string, sha: string, bundle: string) => void} passage a passage of a capture, as content holds it
 * @property {() => string[]} tables the names of every steps table
 * @property {() => string} snapshot every row of every steps table, for "nothing was written"
 */

/** @param {unknown} v @returns {Bound} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Bound} a test's own binding */ (v));
/** @param {StepsColumns[]} rows @returns {TestCursor} */
function cursor(rows) {
  let i = 0;
  /** @type {TestCursor} */
  const c = {
    next() { return i < rows.length ? { done: false, value: /** @type {StepsColumns} held, as `i` shows */ (rows[i++]) } : { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
  };
  return c;
}
/** @returns {TestStorage} */
function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {TestCursor} */
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? /** @type {StepsColumns[]} the rows of the tables these tests write, none a blob */ (st.all(...args.map(bind)).map((r) => ({ ...r }))) : (st.run(...args.map(bind)), []));
    },
  };
  return {
    db, sql,
    /** @template T @param {() => T} fn @returns {T} */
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
/* P1: Ann owns, Bob joined; P2: Bob owns; PH: hidden, Cat owns; PD: discoverable, Dan owns. */
export const P1 = "PROJ-2026-0001", P2 = "PROJ-2026-0002", PH = "PROJ-2026-0003", PD = "PROJ-2026-0004";
/* Q: a question outside every project; QP1: inside P1; QH: inside PH. */
export const Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-r", QP1 = "INQ-2026-0003-p", QH = "INQ-2026-0004-h";

/** The world. `opts.zone` false holds no time zone; `opts.legEarning` replaces the stand-in (null: none at all).
 *  @param {{zone?: boolean, legEarning?: DrawingReader | null}} [opts] @returns {World} */
export function world(opts = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  /* the world's clock: `clock.at` is where it starts, and each reading moves one second on */
  const clock = { at: NOW, tick: 0 };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => NOW });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  promotion.registerFact("citedBy", "connections", () => []);
  promotion.registerFact("caseMember", "publication", () => false);
  const observationLog = observationLogOf(host, { record, membership, provenance: null, extraction: null, now: () => Date.parse(clock.at) });
  observationLog.migrate();
  const prov = provenanceOf(host, { record, membership, promotion, now: () => NOW });
  prov.migrate();
  const extraction = extractionOf(host, { record, membership, calibration: { onCalibration() { return { ok: true }; } } });
  extraction.migrate();
  const content = contentOf(host, { record, membership, provenance: prov, extraction, now: () => NOW });
  content.migrate();
  const entities = entitiesOf(host, { record, membership, provenance: prov, now: () => NOW });
  entities.migrate();
  /* connections makes over the same host the record, membership, promotion, content, extraction and entities made
     above (each the one instance per host), and its own capture, which no test here reaches */
  const connections = connectionsOf(host, {});
  connections.migrate();
  const legEarning = opts.legEarning !== undefined ? opts.legEarning
    : legEarningOf(host, { record, membership, promotion, content, connections, entities, provenance: prov, now: () => NOW });
  const now = () => { const t = Date.parse(clock.at) + 1000 * clock.tick++; return new Date(t).toISOString(); };
  const view = opts.zone === false ? () => null : () => ({ time_zone: { value: "America/Los_Angeles" } });
  const s = stepsOf(host, { record, membership, promotion, observationLog, legEarning, view, now });
  for (const [m, role] of [["ann", "member"], ["bob", "member"], ["cat", "member"], ["dan", "member"], ["out", "member"], ["boss", "admin"]])
    st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, created, updated) VALUES (?, 'c', ?, ?, 'active', '2026-01-01', '2026-01-01')`, m, `${m}-h`, role);
  /** @param {string} id @param {{type?: string, project?: string, title?: string}} [opts] @returns {string} */
  const bundle = (id, { type = "inquiry", project = "", title = `t ${id}` } = {}) => {
    st.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version, project)
                 VALUES (?, ?, 'g', ?, 'open', '2026-01-01', '2026-01-01', 'x', 1, ?)`, id, type, title, project ?? "");
    return id;
  };
  /** @param {string} project @param {string} member @param {{owner?: boolean, state?: string}} [opts] @returns {void} */
  const participant = (project, member, { owner = false, state = "joined" } = {}) => {
    st.sql.exec(`INSERT OR REPLACE INTO project_participants (project_id, member_id, state, owner, created, updated, joined_at)
                 VALUES (?, ?, ?, ?, '2026-01-01', '2026-01-01', '2026-01-01')`, project, member, state, owner ? 1 : 0);
  };
  /** @param {string} id @param {string} setting @param {string} owner @param {string} title @returns {void} */
  const project = (id, setting, owner, title) => {
    bundle(id, { type: "project", title });
    st.sql.exec(`INSERT OR REPLACE INTO project_sight (project_id, setting) VALUES (?, ?)`, id, setting);
    participant(id, owner, { owner: true });
  };
  /** @param {string} q @param {...unknown} a @returns {StepsColumns[]} */
  const rows = (q, ...a) => [...st.sql.exec(q, ...a)];
  const tables = () => [...STEPS_TABLES.map((t) => t.name), FOLLOWS_TABLE];
  /** @type {World} */
  const w = {
    st, host, record, membership, promotion, observationLog, legEarning, s, rows, bundle, participant, project, tables,
    get clock() { return clock.at; },
    set clock(at) { clock.at = at; },
    tick() { clock.tick++; },
    /** Projects drawing on a question: each project's document cites it (connections' `refs`, R19's projection). */
    draw: (q, ...ps) => { for (const p of ps) st.sql.exec(`INSERT OR IGNORE INTO refs (bundle_id, target_id, kind) VALUES (?, ?, 'cites')`, p, q); },
    /* a machine holding run R1 for Ann */
    runs: () => s.registerRunHolder("ai-runs", (by, run) => (by === AI && run === "RUN-1" ? { enabled_by: "ann-h's assistant", principal: ANN } : null)),
    step: (args = {}) => {
      const r = s.stepCreate({ place: { questions: [Q] }, work: "Ask the clerk for the 2025 contract file", by: ANN, ...args });
      if (!r.ok) throw new Error(`fixture stepCreate refused: ${JSON.stringify(r)}`);
      return r.step;
    },
    promote: (id, legs) => promotion.promote({ bundleId: id, base: null, snapKey: `k-${id}`, author: ANN,
      files: [{ path: "bundle.md", text: inquiryMd(id, legs) }], meta: { object_type: "inquiry" } }),
    /* a capture filed in a bundle (provenance's `register`, R48), and a passage of it (content's `content`, R45), as
       their owners write them */
    capture: (sha, bundle) => { st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered)
                                              VALUES (?, ?, 'd.pdf', 'binary', 1, ?)`, sha, bundle, NOW); },
    passage: (id, sha, bundle) => { st.sql.exec(`INSERT INTO content (content_id, capture_sha, bundle_id, extent_kind, extent, ref, minted_by, at)
                                                  VALUES (?, ?, ?, 'document', '{}', 'whole', 'plane', ?)`, id, sha, bundle, NOW); },
    snapshot: () => JSON.stringify(tables().map((t) => rows(`SELECT * FROM ${t}`))),
  };
  project(P1, "discoverable", "ann", "Project One");
  participant(P1, "bob");
  project(P2, "discoverable", "bob", "Project Two");
  project(PH, "hidden", "cat", "Hidden Project");
  project(PD, "discoverable", "dan", "Project Dee");
  bundle(Q); bundle(Q2); bundle(QP1, { project: P1 }); bundle(QH, { project: PH });
  return w;
}

/** An inquiry document whose basis is `legs`. */
/** @param {string} id @param {Leg[]} [legs] @returns {string} */
export function inquiryMd(id, legs = []) {
  /** @param {string | number | boolean} v @returns {string} */
  const scalar = (v) => (typeof v === "string" ? JSON.stringify(v) : String(v));
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Is ${id} answered?"`,
    "current_state: open", "prior_state: null", `created: "2026-10-03T00:00:00Z"`,
    `last_updated: "2026-10-03T00:00:00Z"`, "group: test-group", "references: []", "state_history: []",
    "surfaced_by: human", 'disposition_reason: ""',
    ...(legs.length ? ["basis:", ...legs.flatMap((l) => {
      const { target, ...rest } = l;
      return [`  - target: ${target}`, ...Object.entries({ role: "supports", ...rest }).map(([k, v]) => `    ${k}: ${scalar(v)}`)];
    })] : []),
    "---", "", "## Question", "", `Is ${id} answered?`, "", word("conformance.rests"), "", "## Conclusion", "",
    word("conformance.falsify"), "", "## Session Log", "", "## Review Notes", ""].join("\n");
}
