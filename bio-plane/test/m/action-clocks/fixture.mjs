/* action-clocks over the modules it uses, each the real one where it writes or reads the record (record-core,
   membership, promotion, provenance, actions), on a real SQLite database (node:sqlite) standing in for a Durable Object's storage,
   answering as workerd's does (a cursor, and its LIKE/GLOB cap; K313, K316). Copied from `actions`' fixture for the
   split (K624 (1)), the share the moved tests need: retrieval's projection table is made by retrieval's own `migrate()`
   (its R61, K354) and its clock column written after each promotion from `actions`' registered facts (its R12), as
   retrieval's step would; its registrars are retrieval's published `actionRegistrar`. Conformance is its published
   fixtures' real one: `determinations(viewers)` (its `determinationRead`, R9), whose project the given members join,
   or, where a test names none, a real conformance over an empty store (`noDeterminations`); content is a stand-in
   presenting no capture; local-facts is the real one (R10, R11),
   and so are promotion (R13's revision) and standards (R7, R13; created on first use). `override` maps a profile id to
   a profile object the instance resolves in its place (both this module and local-facts take `combine`, local-facts
   `get`), so a test can run on a variant of the test profile. T45: steps is the real one (R16), registered with at start. T47: action-records is the real one (`w.records()`; N961).
   Every test drives `action-clocks` at its interface. */
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { actionsOf } from "../../../src/actions/index.mjs";
import { actionClocksOf } from "../../../src/action-clocks/index.mjs";
import { localFactsOf } from "../../../src/local-facts/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { Retrieval, PROJECTION_TABLE } from "../../../src/retrieval/index.mjs";
import { standardsOf } from "../../../src/standards/index.mjs";
import { stepsOf } from "../../../src/steps/index.mjs";
import { actionRegistrar } from "../retrieval/fixtures.mjs";
import { determinationRead, noDeterminations } from "../conformance/fixtures.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/frontmatter.mjs";
import { combine, get } from "../../../../jurisdictions/index.mjs";
import { DatabaseSync } from "node:sqlite";
/** @import { Profile } from "../../../../jurisdictions/types.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { Conformance } from "../../../src/conformance/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Actions } from "../../../src/actions/index.mjs" */
/** @import { ActionRecords } from "../../../src/action-records/index.mjs" */
/** @import { LocalFacts } from "../../../src/local-facts/index.mjs" */
/** @import { Steps, Promotion } from "../../../src/steps/index.mjs" */
/** @import { Standards } from "../../../src/standards/index.mjs" */
/** @import { ActionClocks } from "../../../src/action-clocks/index.mjs" */

/** The value, which the fixture expects present: a missing one fails here, as reading through it would.
 *  @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { if (v === null || v === undefined) throw new TypeError("fixture: a value expected present is missing"); return v; };

/** A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
 *  file hands (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

/** A value a column of this storage's tables holds, as node:sqlite hands it back (no table here holds a blob).
 *  @typedef {null | number | bigint | string} StoredValue */
/** A row a statement answers, column to value. @typedef {{readonly [column: string]: StoredValue}} StoredRow */
/**
 * workerd's cursor over a statement's rows: read by iterating it, by `toArray()` (the rows not yet read) or by `one()`
 * (the one row left, else it throws).
 * @typedef {{next: () => IteratorResult<StoredRow, undefined>, [Symbol.iterator]: () => Cursor,
 *            toArray: () => StoredRow[], one: () => StoredRow}} Cursor
 */
/** The storage's SQL: one statement with its bindings, answering a cursor.
 *  @typedef {{readonly exec: (q: string, ...args: unknown[]) => Cursor}} TestSql */
/**
 * The stand-in storage: the node:sqlite database under it (`db`) for a test's own statements, its SQL, and a
 * transaction as a savepoint.
 * @typedef {Object} TestStorage
 * @property {DatabaseSync} db
 * @property {TestSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` as one savepoint, rolled back when it throws
 */
/**
 * What a test hands `world`: the profiles the instance records as active (null: none recorded), a profile object by
 * id that this module and local-facts resolve in the id's place, and conformance's own instance (absent or null: the
 * real one over an empty store).
 * @typedef {Object} WorldOptions
 * @property {string[] | null} [profiles]
 * @property {{readonly [id: string]: Profile} | null} [override]
 * @property {Conformance | null} [conformance]
 */
/** The options of an action's bundle.md: its `current_state` (default `planned`). @typedef {{state?: string}} ActionMdOptions */
/**
 * A promotion's options: its author (default a member), further members of the package, and the project it is in.
 * @typedef {{author?: string, extra?: {readonly [member: string]: unknown}, project?: string | null}} PromoteOptions
 */
/** What actions registers as its facts of an action's bundle.md, as far as the projection step reads them.
 *  @typedef {(md: unknown, nowMs: number) => {clock_next: string | null} | null} ActionFacts */

const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
/* workerd's `sql.exec` answers a cursor, never an array, and refuses a LIKE or GLOB pattern over 50 bytes (K313). */
export const WORKERD_PATTERN_CAP = 50;
/** @param {StoredRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const value = rows[i];
      if (i < rows.length && value !== undefined) { i++; return { done: false, value }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const only = rest[0];
      if (rest.length !== 1 || only === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return only;
    },
  };
  return c;
}
/** A Durable Object's storage over an in-memory SQLite database. @returns {TestStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {TestSql} */
  const sql = {
    exec(q, ...args) {
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => (m[1] ?? "").replace(/''/g, "'"));
      const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
      if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      return cursor(st.columns().length ? /** @type {StoredRow[]} the rows of the tables these tests write, none a blob */ (st.all(...args.map(bind)).map((r) => ({ ...r }))) : (st.run(...args.map(bind)), []));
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

/** @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const ALICE = "alice";
export const MACHINE = "class:daemon";
export const NOW_MS = Date.parse("2026-09-28T12:00:00Z");

/** An action's bundle.md; `fm` lines are joined into its front matter.
 *  @param {string} id @param {string[]} [lines] @param {ActionMdOptions} [options] @returns {string} */
export function actionMd(id, lines = [], { state = "planned" } = {}) {
  return ["---", `id: ${id}`, "object_type: action", `title: ${id}`, `current_state: ${state}`,
          'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', ...lines, "---", "", "An action.", ""]
    .join("\n");
}
export const CP = ["counterparty:", "  state: named", "  role: Town Clerk", "  body: Town of Port Ellery"];
/** One clock entry's lines. @param {string} d @param {string} [st] @param {string} [text] @returns {string[]} */
export const CLK = (d, st = "pending", text = "t") => [`  - text: "${text}"`, '    description: "d"', `    date: ${d}`,
  "    basis: Act s.2", `    status: ${st}`];

/** The test profile with every closure-list selector taken off its deadlines: its business count then reads the office
 *  calendar (jurisdictions R43), as R10 and R11 describe. Its id is the test profile's own. @returns {Profile} */
export function officeCalendarProfile() {
  const p = present(structuredClone(get("test-port-ellery")));
  p.deadlines = present(p.deadlines).map((d) => { const { closures, observed, ...rest } = d; return rest; });
  return p;
}

/** conformance's published `determinationRead` fixture, with `viewers` (member names, as `ALICE`) made participants of its
 *  project so that they see its determinations (`live`, `superseded`, `supersededBy`, `unclear`); `project` is the one
 *  its real `determinationRead` answers. Its `viewer` is its own participant (`member:pat`) and `outsider` sees none.
 *  @param {string[]} [viewers] */
export function determinations(viewers = [ALICE]) {
  const f = determinationRead();
  const project = f.conformance.determinationRead({ id: f.live, viewer: f.viewer }).project;
  for (const m of viewers) { f.world.member(m); f.world.join(project, "olive", m); }
  return { ...f, project };
}

/**
 * The world `world` builds: the storage, the real modules over it, the instance clock (`clock.ms`, which a test moves),
 * and helpers that promote actions and documents and read them back.
 * @typedef {Object} World
 * @property {TestStorage} st
 * @property {{storage: TestStorage}} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {Promotion} promotion
 * @property {Actions} actions
 * @property {LocalFacts} localFacts
 * @property {ActionClocks} c
 * @property {{ms: number}} clock
 * @property {Steps} steps
 * @property {() => ActionRecords} records
 * @property {() => Standards} standards
 * @property {(q: string, ...x: unknown[]) => StoredRow[]} rows
 * @property {(id: string) => string | null} text
 * @property {(id: string) => FrontMap | null} fm
 * @property {(id: string, text: string, options?: PromoteOptions) => PromoteAnswer} promote
 * @property {(id: string, lines?: string[], opts?: ActionMdOptions & PromoteOptions) => PromoteAnswer} action
 * @property {(id: string) => PromoteAnswer} doc
 */
/** @param {WorldOptions} [options] @returns {World} */
export function world({ profiles = ["test-port-ellery"], override = null, conformance = null } = {}) {
  /** @type {{readonly [id: string]: Profile}} */
  const over = override && typeof override === "object" ? override : {};
  /** @param {unknown} ids */
  const combineOver = (ids) => {
    /** @type {unknown[]} */
    const list = Array.isArray(ids) ? ids : [];
    return combine(list.map((id) => (typeof id === "string" && over[id] ? over[id] : id)));
  };
  /** @param {unknown} id */
  const getOver = (id) => (typeof id === "string" && over[id] ? over[id] : get(id));
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  /* connections' `refs` projection, as far as actions' read (its R25) joins it. */
  st.db.exec(`CREATE TABLE refs (bundle_id TEXT, target_id TEXT, kind TEXT)`);
  const clock = { ms: NOW_MS };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  if (profiles) record.setSetting("jurisdiction_profiles", profiles, V("admin"));
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => new Date(clock.ms).toISOString() });
  new Retrieval({ storage: st, record, membership, promotion, extraction: null, observation: null }).migrate();
  /* the group fact, registered as its owner instance-setup does (its R1; promotion R40). */
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  /* provenance, the real one, migrated before `actionsOf`: its `register` (actions' check joins it) and the tables of its
     promotion step, which `actions` R55 joins at start through capture's litigation-hold reader (K1086). */
  provenanceOf(host, { record, membership, promotion, now: () => new Date(clock.ms).toISOString() }).migrate();
  /** @type {{facts: Array<{m: string, fn: ActionFacts}>}} */
  const reg = { facts: [] };
  /* retrieval's registrars are the real ones (its published `actionRegistrar`); each registration is also kept in `reg`,
     for the projection step below. */
  const registrar = actionRegistrar();
  const retrievalSeam = {
    /** @param {string} m @param {ActionFacts} fn */
    registerActionFacts: (m, fn) => { reg.facts.push({ m, fn }); return registrar.registerActionFacts(m, fn); },
    /** @param {unknown} m @param {unknown} fn */
    registerProjectionDecoration: (m, fn) => registrar.registerProjectionDecoration(m, fn),
  };
  /* retrieval's projection as far as R1 reads it: the clock column of its row, from actions' R12 facts. */
  promotion.registerStep("retrieval", { project: (c) => {
    const md = (c.files || []).find((f) => f.path === "bundle.md");
    const f = reg.facts[0] ? reg.facts[0].fn(md && md.text, clock.ms) : null;
    st.sql.exec(`INSERT INTO ${PROJECTION_TABLE} (bundle_id, action_clock_next) VALUES (?, ?)
      ON CONFLICT(bundle_id) DO UPDATE SET action_clock_next=excluded.action_clock_next`, c.bundleId, f ? f.clock_next : null);
    return null;
  } });
  const actions = actionsOf(host, { record, membership, promotion, retrieval: retrievalSeam, conformance: {},
                                    content: { captureFor: () => null }, now: () => clock.ms });
  let empty = null;
  const conformanceSeam = conformance ?? { determinationRead: (a) => (empty ??= noDeterminations()).conformance.determinationRead(a) };
  /* local-facts, the real one (R10, R11): a member's confirmations are recorded through its `factConfirm`. */
  const localFacts = localFactsOf(host, { record, membership, now: () => new Date(clock.ms).toISOString(), combine: combineOver,
                                          get: getOver });
  /* steps, the real one (R16), over a stand-in for the observation log it registers with at start (its R18, R23: no look
     is made here); members alice and bob may take steps. */
  const observationLog = { registerAuthority: () => ({ ok: true }), onLookAnswered: () => ({ ok: true }), byAuthority: () => [],
                           rowVisible: () => false };
  for (const m of ["alice", "bob"])
    st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, created, updated) VALUES (?, 'c', ?, 'member', 'active', '2026-01-01', '2026-01-01')`, m, `${m}-h`);
  const zoneView = () => { const g = localFacts.governingView(); return g && g.ok ? g.view : null; };
  const steps = stepsOf(host, { record, membership, promotion, observationLog: unstated(observationLog), legEarning: null, view: zoneView,
                                now: () => new Date(clock.ms).toISOString() });
  const c = actionClocksOf(host, { record, membership, promotion, actions, conformance: conformanceSeam, localFacts, steps, combine: combineOver,
                                   now: () => clock.ms });
  let n = 0;
  /** @type {World} */
  const w = {
    st, host, record, membership, promotion, actions, localFacts, c, clock, steps,
    /** `action-records` on this host, the one instance `actions` creates and holds (its `records`; action-records R15),
     *  whose `actionReceipt` (its R4) records the receipts and service `actionRead` answers and R2 counts from (N961). */
    records: () => actions.records,
    /** The real standards module on this host (R7, R13), created on first use; its text's content ids resolve, through a
     *  content stand-in, to the document `INFO-2026-0099-std`, which the first call promotes. */
    standards: () => {
      if (!record.head("INFO-2026-0099-std")) w.doc("INFO-2026-0099-std");
      const content = { contentRow: (/** @type {unknown} */ cid) => (String(cid).startsWith("CNT-") ? { bundle_id: "INFO-2026-0099-std", content_id: cid } : null),
                        standings: () => [], passageNotice: () => null };
      return standardsOf(host, { record, membership, promotion, content: () => content, now: () => new Date(clock.ms).toISOString() });
    },
    /** @param {string} q @param {unknown[]} x @returns {StoredRow[]} */
    rows: (q, ...x) => st.sql.exec(q, ...x).toArray(),
    /** @param {string} id @returns {string | null} */
    text: (id) => { const f = record.readFile(id, "bundle.md"); return (f && "text" in f ? f.text : undefined) ?? null; },
    /** @param {string} id @returns {FrontMap | null} */
    fm: (id) => { const t = w.text(id); return t ? parseFrontmatter(t).data : null; },
    /** A promotion of `id` with `text` as its bundle.md, by `author` (default a member).
     *  @param {string} id @param {string} text @param {PromoteOptions} [options] @returns {PromoteAnswer} */
    promote(id, text, { author = V(ALICE), extra = {}, project = null } = {}) {
      const head = record.head(id);
      return promotion.promote({ bundleId: id, base: head ? head.bundleSha : null, snapKey: `k${++n}`, author,
        files: [{ path: "bundle.md", text }], meta: { object_type: text.includes("object_type: action") ? "action" : "information",
                                                       ...(project ? { project } : {}) },
        ...(project ? { project } : {}), ...extra });
    },
    /** An action created by a member; throws when refused. Its `counterparty` and `action_kind` are the defaults (`CP`, a
     *  records request) unless `lines` carry their own: a front-matter key is written once (promotion R38, C-2.1).
     *  @param {string} id @param {string[]} [lines] @param {ActionMdOptions & PromoteOptions} [opts] @returns {PromoteAnswer} */
    action(id, lines = [], opts = {}) {
      /** @param {string} key */
      const own = (key) => lines.some((l) => l.startsWith(`${key}:`));
      const defaults = [...(own("counterparty") ? [] : CP), ...(own("action_kind") ? [] : ["action_kind: records_request"])];
      const r = w.promote(id, actionMd(id, [...defaults, ...lines], opts), opts);
      if (!r.ok) throw new Error(`fixture action refused: ${JSON.stringify(r).slice(0, 500)}`);
      return r;
    },
    /** @param {string} id @returns {PromoteAnswer} */
    doc(id) {
      const text = ["---", `id: ${id}`, "object_type: information", `title: ${id}`, "current_state: collected",
                    'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', "---", "", "A document.", ""].join("\n");
      const r = w.promote(id, text);
      if (!r.ok) throw new Error(`fixture doc refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r;
    },
  };
  return w;
}
