/* The machinery producers' test world, copied from queue-producers' (K1850; seam read §5): record-core and membership
   real, over node:sqlite behind a `sql` that answers as workerd's does (a CURSOR, iterable once, with `toArray()` and
   `one()`; K316); every other provider a fake in the shape its requirements publish, which a test fills. The tables
   this module reads by their owners' read contracts (record-core R37, provenance R48) are their owners' own schemas;
   the walk's tables (`inquiry_basis`, `refs`) are created here with exactly the columns the walk reads.

   `homesOf` and `optionsOf` are queue's (its R7, R12), passed in by queue-producers R8 (this module's R1); here they are
   the caller's side of that interface: a walk up basis legs and `cites` edges through the viewer's gate, in queue R7's
   shape, and options that record the subjects they were asked about. */
import { DatabaseSync } from "node:sqlite";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { PROVENANCE_SCHEMA } from "../../../src/provenance/schema.mjs";
import { membershipOf, viewerPredicate } from "../../../src/membership/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { machineryProducersOf } from "../../../src/machinery-producers/index.mjs";
import { ACTIVITY_METHOD_VERSION } from "../../../src/network-notices/index.mjs";
import { homeOfEmpty } from "../provenance/fixtures.mjs";
import { monitoringReads } from "../monitoring/fixtures.mjs";

/** @import { RecordCore, SqlHandle } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { RequestView } from "../../../src/capture-requests/index.mjs" */
/** @import { ArchiveEligibleRead, MonitoringRead } from "../../../src/monitoring/index.mjs" */
/** @import { MachineryProducers, MachineryProducersHost, MachineryProducersDeps, ConditionItemsAnswer, MachineryItem,
 *    GovernorDep, CaptureDep, CaptureRequestsDep, MonitoringDep, LinkSweepDep, ActionsDep, NetworkNoticesDep, ProvenanceDep,
 *    UpdateNoticeRead, Viewer, SubjectIds, HomeSet, HomeAncestor, ItemOption } from "../../../src/machinery-producers/index.mjs" */

/* ------------------------------------------------------------------ the kinds this world takes and hands back */

/** A value node:sqlite binds to a statement, or hands back from a column. @typedef {string | number | bigint | null | Uint8Array} Bindable */
/** A row the world's `sql` answers: a column's value as SQLite hands it over (this world's tables hold no blob).
 *  @typedef {{readonly [column: string]: string | number | bigint | null}} TestRow */
/**
 * A statement's rows, as workerd's cursor hands them: read by iterating it (once), by `toArray()` or by `one()` (the
 * one row, else it throws).
 * @typedef {{[Symbol.iterator]: () => Iterator<TestRow, undefined, undefined>, toArray: () => TestRow[], one: () => TestRow}} Cursor
 */
/** What a capture-requests fake a test hands in answers, as this module asks it (`CaptureRequestsDep`); a member not
 *  given is the default fake's. Each member is only read.
 *  @typedef {{readonly completed?: (page: {viewer: Viewer}) => {requests: RequestView[]},
 *             readonly rendersHeld?: (page: {viewer: Viewer}) => {requests: RequestView[]}}} CaptureRequestsGiven */
/** A monitoring fake a test hands in, as this module asks it (`MonitoringDep`); a member not given is the default fake's.
 *  Each member is only read.
 *  @typedef {{readonly archiveEligible?: (now: number) => ArchiveEligibleRead,
 *             readonly monitoring?: (args: {viewer: Viewer, now: number}) => MonitoringRead}} MonitoringGiven */
/**
 * What a test hands `world`: each provider's fake, as this module asks it (the Dep kinds of machinery-producers), any
 * member it leaves out answering as `defaultFakes`' does; `provenance` the real provenance whose `homeOf` the world
 * answers (`homeOfHomed`, provenance's published fixture), the empty one when none; `updateNotice` the notice read the
 * plane hands in (R12), none when absent. Each member is only read.
 * @typedef {{readonly updateNotice?: UpdateNoticeRead, readonly provenance?: ProvenanceDep | null,
 *            readonly governor?: GovernorDep, readonly capture?: CaptureDep, readonly captureRequests?: CaptureRequestsGiven,
 *            readonly monitoring?: MonitoringGiven, readonly linkSweep?: LinkSweepDep, readonly actions?: ActionsDep,
 *            readonly networkNotices?: NetworkNoticesDep}} WorldGiven
 */
/**
 * Every provider fake the producers reach, each whole, as `defaultFakes` answers them; a test may replace a member.
 * @typedef {Object} Fakes
 * @property {GovernorDep} governor
 * @property {CaptureDep} capture
 * @property {CaptureRequestsDep} captureRequests
 * @property {MonitoringDep} monitoring
 * @property {LinkSweepDep} linkSweep
 * @property {ActionsDep} actions
 * @property {NetworkNoticesDep} networkNotices
 */
/** The fakes a world hands the module: `defaultFakes`' kinds with a test's own, and provenance's two reads (R11, R73).
 *  @typedef {Fakes & {provenance: ProvenanceDep}} WorldFakes */
/** The subjects each of the read's two functions was asked about, in order. @typedef {{homes: (string | null)[][], options: (string | null)[][]}} Asked */
/** The caller's R7 walk's answer: queue's home set, with the subjects it was asked from. @typedef {HomeSet & {of: (string | null)[]}} WalkHomeSet */
/** An option the world's `optionsOf` offers, naming the subjects it was asked about. @typedef {ItemOption & {readonly on: (string | null)[]}} AskedOption */
/** The items of a read by id. @typedef {{[id: string]: MachineryItem}} ItemsById */
/**
 * A world: the node:sqlite database (`db`) and the workerd-shaped `sql` over it, the Durable Object state (`host`), the
 * real record-core and membership, the module (`p`), the fakes it was handed, provenance's register read when a test
 * sets one (`registered`), every statement `sql` ran, the read's instant, the subjects the read's functions were asked
 * about, and the helpers that write the world's rows.
 * @typedef {Object} World
 * @property {DatabaseSync} db
 * @property {SqlHandle} sql the host's SQL handle, as record-core states one
 * @property {MachineryProducersHost} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {MachineryProducers} p
 * @property {WorldFakes} fakes
 * @property {ProvenanceDep | null} registered `registeredFor` answers from it when set, else from the real provenance
 * @property {string[]} statements
 * @property {number} now
 * @property {Asked} asked
 * @property {(statement: string, ...bindings: unknown[]) => {changes: number | bigint, lastInsertRowid: number | bigint}} run
 *   runs a statement of the test's own on the database, answering what node:sqlite's `run` answers
 * @property {(id: string, type?: string, opts?: {title?: string, state?: string | null}) => string} bundle
 * @property {(id: string, opts?: {role?: string, status?: string}) => string} member
 * @property {(project: string, member: string, opts?: {owner?: boolean, state?: string}) => void} join
 * @property {(from: string, to: string, kind?: string) => void} cite
 * @property {(inquiry: string, target: string, ord?: number) => void} leg
 * @property {(member?: string | null, viewer?: Viewer, opts?: {now?: number | string | null, homes?: boolean, options?: boolean}) => ConditionItemsAnswer} read
 */

/** monitoring's real reads (`monitoring`, `archiveEligible`) over a world with no monitor (`empty`) and over seeded monitors
 *  (`seeded`; its `bundles` and `addresses` name them), made once by monitoring's published fixture. */
export const READS = await monitoringReads();
/** @type {number} */
export const NOW = Date.parse("2026-09-01T00:00:00Z");
/** @param {number} ms @returns {string} */
export const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
/** A value as node:sqlite is handed it: undefined as null and a boolean as 1 or 0, as workerd binds them; a text, a number,
 *  a bigint, null or bytes as it is. Any other value node:sqlite cannot bind, and it throws.
 *  @param {unknown} v @returns {Bindable} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "bigint" || v instanceof Uint8Array) return v;
  throw new TypeError("a value node:sqlite cannot bind");
};

/** A row node:sqlite answers, copied column by column into the world's own row (its tables hold no blob).
 *  @param {{readonly [column: string]: Bindable}} r @returns {TestRow} */
function rowOf(r) {
  /** @type {{[column: string]: string | number | bigint | null}} */
  const row = {};
  for (const [column, value] of Object.entries(r)) {
    if (value !== null && typeof value === "object") throw new TypeError(`a blob in column ${column}, which this world's tables do not hold`);
    row[column] = value;
  }
  return row;
}

/** @param {TestRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let used = false;
  /** @type {Cursor} */
  const it = {
    [Symbol.iterator]() { if (used) throw new Error("a cursor is iterable once"); used = true; return rows[Symbol.iterator](); },
    toArray() { return [...it]; },
    one() { const a = [...it]; const [row] = a; if (a.length !== 1 || row === undefined) throw new Error("one(): not exactly one row"); return row; },
  };
  return it;
}

/** A text column of a row this world wrote, as it wrote it. @param {unknown} v @returns {string} */
const text = (v) => {
  if (typeof v !== "string") throw new TypeError("a text column this world wrote holds no text");
  return v;
};

/** @param {WorldGiven} [given] @returns {World} */
export function world({ updateNotice, provenance: homes = null, governor, capture, captureRequests, monitoring, linkSweep, actions,
                         networkNotices } = {}) {
  const db = new DatabaseSync(":memory:");
  /** @type {string[]} */
  const statements = [];
  let sp = 0;
  /** @type {MachineryProducersHost} */
  const host = { storage: {
    sql: {
      /** @param {string} q @param {...unknown} a @returns {Cursor} */
      exec(q, ...a) {
        statements.push(q);
        for (const m of q.matchAll(/(?:LIKE|GLOB)\s+'([^']*)'/gi)) if ((m[1] ?? "").length > 50) throw new Error("LIKE/GLOB over 50 bytes (K313)");
        const st = db.prepare(q);
        if (st.columns().length) return cursor(st.all(...a.map(bind)).map(rowOf));
        st.run(...a.map(bind)); return cursor([]);
      },
    },
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) { const n = `sp${sp++}`; db.exec(`SAVEPOINT ${n}`);
      try { const r = fn(); db.exec(`RELEASE ${n}`); return r; } catch (e) { db.exec(`ROLLBACK TO ${n}`); db.exec(`RELEASE ${n}`); throw e; } },
  } };
  const sql = host.storage.sql;
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  const membership = membershipOf(host, { record });
  for (const t of `${RECORD_SCHEMA};${PROVENANCE_SCHEMA}`.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";")) if (t.trim()) db.exec(t);
  db.exec(`CREATE TABLE IF NOT EXISTS inquiry_basis (bundle_id TEXT, ord INTEGER, role TEXT, target_id TEXT, content_id TEXT, note TEXT);
           CREATE TABLE IF NOT EXISTS refs (bundle_id TEXT, target_id TEXT, kind TEXT)`);
  record.migrate();
  membership.migrate();
  const D = defaultFakes();
  /* provenance R11, R73: a bundle's register rows with their marks, read from the real module over the same storage; `homeOf`
     is the real provenance a test hands in (`homeOfHomed`, provenance's published fixture), the empty one when none. */
  /** @type {ProvenanceDep | null} */
  let home = homes;
  /** @type {WorldFakes} */
  const F = {
    governor: { governorHolding: governor?.governorHolding ?? D.governor.governorHolding },
    capture: { liveCaptureSessions: capture?.liveCaptureSessions ?? D.capture.liveCaptureSessions },
    captureRequests: { completed: captureRequests?.completed ?? D.captureRequests.completed,
                       rendersHeld: captureRequests?.rendersHeld ?? D.captureRequests.rendersHeld },
    monitoring: { monitoring: monitoring?.monitoring ?? D.monitoring.monitoring,
                  archiveEligible: monitoring?.archiveEligible ?? D.monitoring.archiveEligible },
    linkSweep: { sweepConditions: linkSweep?.sweepConditions ?? D.linkSweep.sweepConditions },
    actions: { place: actions?.place ?? D.actions.place },
    networkNotices: { noticesOf: networkNotices?.noticesOf ?? D.networkNotices.noticesOf },
    provenance: { homeOf: (sha) => (home ??= homeOfEmpty()).homeOf(sha),
                  registeredFor: (bundleId) => (w.registered ?? provenanceOf(host, { record, membership })).registeredFor(bundleId) },
  };
  /* The module's deps, each set on its own member, as the module sets one it reaches itself: record-core and membership
     real, every other provider the fake above.
     R12: the plane hands the notice read in `deps.updateNotice`; none is handed unless a test gives one. */
  /** @type {MachineryProducersDeps} */
  const deps = {};
  deps.record = record;
  deps.membership = membership;
  deps.governor = F.governor;
  deps.capture = F.capture;
  deps.captureRequests = F.captureRequests;
  deps.monitoring = F.monitoring;
  deps.linkSweep = F.linkSweep;
  deps.actions = F.actions;
  deps.networkNotices = F.networkNotices;
  deps.provenance = F.provenance;
  if (updateNotice) deps.updateNotice = updateNotice;
  const p = machineryProducersOf(host, deps);

  /* The caller's R7 walk: every inquiry and project upward by basis legs and cites, through the viewer's gate. */
  /** @param {Viewer} viewer @returns {(subjects: SubjectIds) => WalkHomeSet} */
  const homesOf = (viewer) => (subjects) => {
    const gate = viewerPredicate(viewer);
    const seen = new Set(subjects);
    /** @type {HomeAncestor[]} */
    const found = [];
    let frontier = [...subjects], depth = 0;
    while (frontier.length && depth < 6) {
      depth += 1;
      /** @type {string[]} */
      const next = [];
      for (const n of frontier)
        for (const r of db.prepare(`SELECT bundle_id FROM inquiry_basis WHERE target_id=? UNION SELECT bundle_id FROM refs WHERE target_id=? AND kind='cites'`).all(n, n)) {
          const id = text(r.bundle_id);
          if (seen.has(id)) continue;
          seen.add(id); next.push(id);
          const b = db.prepare(`SELECT b.bundle_id, b.object_type FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`).get(id, ...gate.args.map(bind));
          if (b) {
            const type = text(b.object_type);
            if (["inquiry", "project"].includes(type)) found.push({ id: text(b.bundle_id), type, depth });
          }
        }
      frontier = next;
    }
    found.sort((a, b) => (a.id < b.id ? -1 : 1));
    return { state: "determined", ungrouped: found.length === 0, reasons: [], depth_bound: 6, ancestors: found, of: [...subjects] };
  };
  /** @type {Asked} */
  const asked = { homes: [], options: [] };
  /** @type {World} */
  const w = {
    db, sql, host, record, membership, p, fakes: F, registered: null, statements, now: NOW, asked,
    run: (s, ...a) => { const { changes, lastInsertRowid } = db.prepare(s).run(...a.map(bind)); return { changes, lastInsertRowid }; },
    bundle(id, type = "information", { title = id, state = null } = {}) {
      const st = state || (type === "inquiry" ? "open" : type === "project" ? "active" : "collected");
      db.prepare(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha)
                  VALUES (?,?,?,?,?,?,?,?)`).run(id, type, "g", title, st, iso(NOW), iso(NOW), "sha");
      return id;
    },
    member(id, { role = "member", status = "active" } = {}) {
      db.prepare(`INSERT INTO members (member_id, cover, role, status, created, updated, pairing_published) VALUES (?,?,?,?,?,?,0)`)
        .run(id, id, role, status, iso(NOW), iso(NOW));
      return id;
    },
    join(project, member, { owner = false, state = "joined" } = {}) {
      db.prepare(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated) VALUES (?,?,?,?,?,?)`)
        .run(project, member, state, owner ? 1 : 0, iso(NOW), iso(NOW));
    },
    cite(from, to, kind = "cites") { db.prepare(`INSERT INTO refs (bundle_id, target_id, kind) VALUES (?,?,?)`).run(from, to, kind); },
    leg(inquiry, target, ord = 0) { db.prepare(`INSERT INTO inquiry_basis (bundle_id, ord, role, target_id) VALUES (?,?,?,?)`).run(inquiry, ord, "supports", target); },
    /** R1's read, as queue-producers makes it (its R8): homesOf and optionsOf closed over the viewer, as queue passed them. */
    read(member = null, viewer = member ? `member:${member}` : "class:admin", { now = NOW, homes = true, options = true } = {}) {
      const walk = homesOf(viewer);
      return p.conditionItems({ member, viewer, now,
        homesOf: homes ? (s) => { asked.homes.push([...s]); return walk(s); } : undefined,
        optionsOf: options ? (s) => {
          asked.options.push([...s]);
          /** @type {AskedOption[]} */
          const offered = s.length ? [{ id: "opt", on: [...s] }] : [];
          return offered;
        } : undefined });
    },
  };
  return w;
}

/** Every provider the producers reach, answering nothing until a test says otherwise. @returns {Fakes} */
export function defaultFakes() {
  return {
    governor: { governorHolding: () => [] },
    capture: { liveCaptureSessions: () => [] },
    captureRequests: { completed: () => ({ requests: [] }), rendersHeld: () => ({ requests: [] }) },
    monitoring: { monitoring: () => READS.empty.monitoring, archiveEligible: () => READS.empty.archiveEligible },
    linkSweep: { sweepConditions: () => ({ ok: true, conditions: [] }) },
    /* actions R12's place: the active profiles' combined view, of which this module reads the `time_zone` (R10) */
    actions: { place: () => ({ time_zone: { value: "UTC", status: "ruled", basis: "TEST" } }) },
    networkNotices: { noticesOf: ({ project }) => ({ ok: true, project, notices: [], sealed_weeks: [], methodVersion: ACTIVITY_METHOD_VERSION }) },
  };
}

/** The items of a read by id. @param {ConditionItemsAnswer} r @returns {ItemsById} */
export const byId = (r) => {
  /** @type {ItemsById} */
  const items = {};
  for (const i of r.items || []) items[i.id] = i;
  return items;
};
