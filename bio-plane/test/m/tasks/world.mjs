/* The tasks module's test world: record-core and membership real, over node:sqlite behind a `sql` that answers as
   workerd's does (a CURSOR, iterable once, with `toArray()` and `one()`, never an array; K316); every other provider a
   fake in the shape its requirements publish, which a test fills. The tables other modules own and this module reads
   by their read contracts (record-core R37, connections R58) are their owners' schemas where an owner publishes one
   (record-core's, membership's, credentials'), else created here with exactly the contracted columns. */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { tasksOf } from "../../../src/tasks/index.mjs";
import { homeOfEmpty, homeOfProject, registeredHomes, sha } from "../provenance/fixtures.mjs";
/** @import { ProvenanceService, Home } from "../../../src/provenance/index.mjs" */
/** @import { TasksProvenance, TasksPromotion } from "../../../src/tasks/index.mjs" */

/** A value node:sqlite binds. @typedef {null | number | bigint | string | Uint8Array} SqlBinding */
/** A value a column of the test's database holds, as node:sqlite answers it; none of its tables holds a blob.
 *  @typedef {null | number | bigint | string} ColumnValue */
/** A row the test's database answers, column to value. @typedef {{[column: string]: ColumnValue}} Row */
/** A row as node:sqlite answers the test's own reads (`all`), column to value. @typedef {{[column: string]: null | number | bigint | string | Uint8Array}} DbRow */
/** The world's own reads, as a helper takes them. @typedef {{readonly all: (s: string, ...a: unknown[]) => DbRow[]}} Reads */
/** workerd's cursor over the rows a statement answers: iterable once, read whole (`toArray`) or as its one row (`one`).
 *  @typedef {{[Symbol.iterator]: () => Iterator<Row, undefined, undefined>, toArray: () => Row[], one: () => Row | undefined}} Cursor */
/** The storage stand-in: workerd's SQL over the in-memory database, and its transactions (savepoints, rolled back when
 *  `fn` throws). @typedef {{sql: {exec: (q: string, ...a: unknown[]) => Cursor}, transactionSync: <T>(fn: () => T) => T}} Storage */
/** One entry of a task's history, as this module's `tasks` table stores it.
 *  @typedef {{at: string, event: string, actor: string, outcome?: string, to?: string, from?: string}} HistoryEntry */
/** A queued event as capture R45 answers it, in the queue a test holds (and may change): with `cursor` once a read has
 *  placed it. @typedef {{kind: string, captureSha: string, subject: string, locator: string, enqueued: string, attempts: number, lastTry: string | null, cursor?: string}} TaskEvent */
/** What capture R45's read is asked: at most `limit`, with `kind` only that kind's, past the cursor `after`.
 *  @typedef {{limit?: number, kind?: string | null, after?: string | null}} EventsQuery */
/** capture R45's read. @typedef {(q: EventsQuery) => TaskEvent[]} TaskEventsRead */
/** capture R45's count, with `kind` only that kind's. @typedef {(q: {kind?: string | null}) => number} TaskEventCount */
/** capture R45's attempt on one queued event, true when it was queued. @typedef {(e: {kind: string, captureSha: string, at: string}) => boolean} TaskEventAttempt */
/** capture R45's removal of one queued event, true when it was queued. @typedef {(e: {kind: string, captureSha: string}) => boolean} TaskEventRemove */
/** capture R44's notice: a module's listener for an event. @typedef {(event: string, module: string, fn: (notice: object) => unknown) => {ok: boolean}} CaptureOn */
/** capture as the inbox reaches it. @typedef {{taskEvents: TaskEventsRead, taskEventCount: TaskEventCount, taskEventAttempt: TaskEventAttempt, taskEventRemove: TaskEventRemove, on: CaptureOn}} CaptureFake */
/** What a test fills of capture. @typedef {{taskEvents?: TaskEventsRead, taskEventCount?: TaskEventCount, taskEventAttempt?: TaskEventAttempt, taskEventRemove?: TaskEventRemove, on?: CaptureOn}} CaptureFill */
/** connections R22's predicate, as the inbox asks it. @typedef {(citingId: string, targetId: string, rel?: string | null) => boolean} EdgeSevered */
/** connections as the inbox reaches it. @typedef {{edgeSevered: EdgeSevered}} ConnectionsFake */
/** What a test fills of connections. @typedef {{edgeSevered?: EdgeSevered}} ConnectionsFill */
/** A consumer handed to the scheduler, by its name. @typedef {{name: string}} Consumer */
/** The scheduler as the inbox reaches it: its registry and its arming. @typedef {{register: (module: string, consumer: Consumer) => {ok: boolean}, arm: () => Promise<number | null>}} SchedulerFake */
/** What a test fills of the scheduler. @typedef {{register?: (module: string, consumer: Consumer) => {ok: boolean}, arm?: () => Promise<number | null>}} SchedulerFill */
/** What provenance's `declareAuthority` takes (its R65). @typedef {{bundle?: unknown, capture?: unknown, outcome?: unknown, authority?: unknown, basis?: unknown, by?: unknown, viewer?: unknown}} AuthorityArgs */
/** What a test fills of provenance: a capture's home (its R4) and a member's decision (its R65), whose answer the inbox
 *  reads for `ok`.
 *  @typedef {{homeOf?: (captureSha: string) => Home | null, declareAuthority?: (args: AuthorityArgs) => {ok: boolean} | null | undefined}} ProvenanceFill */
/** What a test fills of promotion: its gate steps and its commit notice (its R45).
 *  @typedef {{registerStep?: (module: string, step: {check: (c: object) => unknown}) => {ok: boolean}, onCommitted?: (module: string, fn: (notice: object) => Promise<null>) => {ok: boolean}}} PromotionFill */
/**
 * What a test hands `world` for the providers the inbox reaches: a plain object fills the default fake's members; a real
 * module's instance (provenance's fixtures) is the provider itself.
 * @typedef {{readonly provenance?: ProvenanceService | ProvenanceFill, readonly capture?: CaptureFill, readonly connections?: ConnectionsFill,
 *            readonly scheduler?: SchedulerFill, readonly promotion?: PromotionFill}} Fakes
 */
/** A project made by `projectOf`, as `inbox`'s `homes` takes it: its real `homeOf`. @typedef {{homeOf: (captureSha: string) => Home | null}} ProjectMade */
/** `inbox`'s homes: `{label: bundleId}` for an information bundle, or `{label: project}` for a project made by `projectOf`.
 *  @typedef {{[label: string]: string | ProjectMade}} LabelHomes */

/* A value read where the code reads a member of it: absent (null or undefined), it throws the TypeError the read itself
   would throw; present, it is handed back narrowed. No runtime change. */
/** @template T @param {T | null | undefined} v @param {string} member the member the read names @returns {T} */
export const present = (v, member) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${member}')`);
  return v;
};
/** The first of a statement's rows, where a test reads a member of it: none, it throws as that read would.
 *  @template T @param {readonly T[]} rows @param {string} member the member the read names @returns {T} */
export const first = (rows, member) => present(rows[0], member);
/** The first two of a statement's rows, where a test reads members of each: fewer, it throws as that read would.
 *  @template T @param {readonly T[]} rows @returns {[T, T]} */
export const firstTwo = (rows) => [present(rows[0], "id"), present(rows[1], "id")];
/** A task's history, decoded from the text this module's `tasks` table stores in its `history` column (as the test reads
 *  back its own table). @param {unknown} text the column's value @returns {HistoryEntry[]} */
export const historyOf = (text) => /** @type {HistoryEntry[]} */ (JSON.parse(/** @type {string} */ (text)));
/* An answer stated as a choice of its arms (`{ok: false, ...} | {ok: true, ...}`), where a test reads the arm it expects:
   the other arm (or an answer with no `ok`) fails the test, naming the answer; the expected one is handed back as that arm
   (a copy, member for member the same). No runtime change to a passing test. */
/** The accepted arm of an answer. @template {object} R @param {R} r @param {string} [what] what the test asked
 *  @returns {R & {ok: true}} */
export const okOf = (r, what = "the answer") => {
  if (!("ok" in r) || r.ok !== true) assert.fail(`${what}: expected accepted, got ${JSON.stringify(r)}`);
  return { ...r, ok: true };
};
/** The refused arm of an answer. @template {object} R @param {R} r @param {string} [what] what the test asked
 *  @returns {R & {ok: false}} */
export const refusalOf = (r, what = "the answer") => {
  if (!("ok" in r) || r.ok !== false) assert.fail(`${what}: expected refused, got ${JSON.stringify(r)}`);
  return { ...r, ok: false };
};
/** A column this module's tables hold as text (an id), where a test hands it on as text: any other value fails the test.
 *  @param {unknown} v the column's value @param {string} what the column @returns {string} */
export const textOf = (v, what) => {
  if (typeof v !== "string") assert.fail(`${what}: expected text, got ${String(v)}`);
  return v;
};

/** A project made by provenance's real creation (`homeOfProject`): the record mints its `PROJ-` id, which a test takes as
 *  `projectOf(title).projectId`. `labels` are the captures registered in it (a test names a capture by its label). The
 *  answer's `homeOf` is what `inbox`'s `homes` takes for a capture homed in the project.
 *  @param {string} title @param {readonly string[]} [labels] @param {string} [owner] */
export const projectOf = (title, labels = [], owner = "ann") => homeOfProject(labels, { owner, title });

export const NOW = Date.parse("2026-09-01T00:00:00Z");
/** @param {number} ms @returns {string} */
export const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
/* A binding as node:sqlite takes it (undefined as null, a boolean as 1 or 0); any other value node:sqlite cannot bind
   either, and is refused as it would refuse it. */
/** @param {unknown} v @returns {SqlBinding} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "number" || typeof v === "bigint" || typeof v === "string" || v instanceof Uint8Array) return v;
  throw new TypeError(`Provided value cannot be bound to SQLite parameter: ${typeof v}`);
};

/** A workerd-shaped cursor over rows: iterable once, `toArray()`, `one()`. @param {Row[]} rows @returns {Cursor} */
function cursor(rows) {
  let used = false;
  /** @type {Cursor} */
  const it = {
    [Symbol.iterator]() { if (used) throw new Error("a cursor is iterable once"); used = true; return rows[Symbol.iterator](); },
    toArray() { return [...it]; },
    one() { const a = [...it]; if (a.length !== 1) throw new Error("one(): not exactly one row"); return a[0]; },
  };
  return it;
}

/** A host over one in-memory database: `{db, host, record, membership, credentials, boot}`; the founder's claim, which
 *  membership reads through credentials (its R94; credentials R17), is made through credentials (its R1). `bare`: no table exists until `boot()`.
 *  @param {{bare?: boolean}} [opts] */
export function host({ bare = false } = {}) {
  const db = new DatabaseSync(":memory:");
  /** @type {string[]} */
  const statements = [];
  let sp = 0;
  const sql = {
    /** @param {string} q @param {...unknown} a @returns {Cursor} */
    exec(q, ...a) {
      statements.push(q);
      for (const m of q.matchAll(/(?:LIKE|GLOB)\s+'([^']*)'/gi)) if ((m[1] ?? "").length > 50) throw new Error("LIKE/GLOB over 50 bytes (K313)");
      const st = db.prepare(q);
      if (st.columns().length) return cursor(st.all(...a.map(bind)).map((r) => /** @type {Row} a row of the test's own database */ ({ ...r })));
      st.run(...a.map(bind)); return cursor([]);
    },
  };
  /** @type {Storage} */
  const storage = { sql, transactionSync(fn) { const n = `sp${sp++}`; db.exec(`SAVEPOINT ${n}`);
    try { const r = fn(); db.exec(`RELEASE ${n}`); return r; } catch (e) { db.exec(`ROLLBACK TO ${n}`); db.exec(`RELEASE ${n}`); throw e; } } };
  const h = { storage };
  const record = recordOf(h, { evidence: null, evidencePrefix: "bio/captures/" });
  const membership = membershipOf(h, { record });
  const credentials = credentialsOf(h, { record, membership });
  const boot = () => {
    for (const t of RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";")) if (t.trim()) db.exec(t);
    db.exec(`CREATE TABLE IF NOT EXISTS refs (bundle_id TEXT, target_id TEXT, kind TEXT)`);
    record.migrate();
    membership.migrate();
    credentials.migrate();
  };
  if (!bare) boot();
  return { db, sql, host: h, record, membership, credentials, statements, boot };
}

/* What the inbox asks of provenance (its TasksProvenance), answered by what a test hands `world`: a plain object's members
   as it gives them (a member it leaves out is absent, and asking it throws as calling an absent member would), or a real
   module's instance (provenance's fixtures), whose own members answer. The world's capture queue holds each event's digest
   as text (`TaskEvent`), which is what the inbox asks a home of. */
/** @param {ProvenanceService | ProvenanceFill} p @returns {TasksProvenance} */
const provenanceAsked = (p) => ({
  homeOf: (captureSha) => {
    if (!p.homeOf) throw new TypeError("provenance.homeOf is not a function");
    return p.homeOf(textOf(captureSha, "the queued event's captureSha"));
  },
  declareAuthority: (args) => {
    if (!p.declareAuthority) throw new TypeError("provenance.declareAuthority is not a function");
    return p.declareAuthority(args);
  },
});
/* What the inbox asks of promotion (its TasksPromotion), answered by a test's fill: each member as the fill gives it; a
   member it leaves out is absent, and asking it throws as calling an absent member would. */
/** @param {PromotionFill} fill @returns {TasksPromotion} */
const promotionAsked = (fill) => ({
  registerStep: (owner, step) => {
    if (!fill.registerStep) throw new TypeError("promotion.registerStep is not a function");
    return fill.registerStep(owner, step);
  },
  onCommitted: (owner, notice) => {
    if (!fill.onCommitted) throw new TypeError("promotion.onCommitted is not a function");
    return fill.onCommitted(owner, notice);
  },
});

/** `bare`: the instance is reached before any table exists (a store's first boot); `w.boot()` then creates them.
 *  @param {Fakes} [fakes] @param {{bare?: boolean, start?: boolean}} [opts] */
export function world(fakes = {}, { bare = false, start = false } = {}) {
  const base = host({ bare });
  const { db, record, membership } = base;
  const D = defaultFakes();
  const F = {
    provenance: fakes.provenance === undefined ? D.provenance : provenanceAsked(fakes.provenance),
    capture: fakes.capture === undefined ? D.capture : { ...D.capture, ...fakes.capture },
    connections: fakes.connections === undefined ? D.connections : { ...D.connections, ...fakes.connections },
    scheduler: fakes.scheduler === undefined ? D.scheduler : { ...D.scheduler, ...fakes.scheduler },
    ...(fakes.promotion === undefined ? {} : { promotion: promotionAsked(fakes.promotion) }),
  };
  const t = tasksOf(base.host, { record, membership, start, now: /** @returns {number} */ () => w.now, ...F });
  if (!bare) t.migrate();
  const w = {
    ...base, t, fakes: F, now: NOW,
    boot() { base.boot(); t.migrate(); },
    /** @param {string} s @param {...unknown} a */
    run: (s, ...a) => db.prepare(s).run(...a.map(bind)),
    /** @param {string} s @param {...unknown} a */
    all: (s, ...a) => db.prepare(s).all(...a.map(bind)),
    /** @param {string} id @param {string} [type] @param {{title?: string, state?: string | null, project?: string | null}} [opts] @returns {string} */
    bundle(id, type = "information", { title = id, state = null, project = null } = {}) {
      const st = state || (type === "inquiry" ? "open" : type === "project" ? "active" : "collected");
      db.prepare(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha)
                  VALUES (?,?,?,?,?,?,?,?)`).run(id, type, "g", title, st, iso(NOW), iso(NOW), "sha");
      if (project) db.prepare(`UPDATE bundles SET project=? WHERE bundle_id=?`).run(project, id);   // the project the document's front matter states (record-core R34)
      return id;
    },
    /** @param {string} id @param {{role?: string, status?: string, created?: string}} [opts] @returns {string} */
    member(id, { role = "member", status = "active", created = iso(NOW) } = {}) {
      db.prepare(`INSERT INTO members (member_id, cover, role, status, created, updated, pairing_published) VALUES (?,?,?,?,?,?,0)`)
        .run(id, id, role, status, created, iso(NOW));
      return id;
    },
    /** @param {string} project @param {string} member @param {{owner?: boolean, state?: string}} [opts] */
    join(project, member, { owner = false, state = "joined" } = {}) {
      db.prepare(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated) VALUES (?,?,?,?,?,?)`)
        .run(project, member, state, owner ? 1 : 0, iso(NOW), iso(NOW));
    },
    /** @param {string} from @param {string} to @param {string} [kind] */
    cite(from, to, kind = "cites") { db.prepare(`INSERT INTO refs (bundle_id, target_id, kind) VALUES (?,?,?)`).run(from, to, kind); },
    /**
     * @param {string} id @param {string} refersTo
     * @param {{kind?: string, assignee?: string, role?: string, status?: string, created?: string, resolvedAt?: string | null, history?: readonly HistoryEntry[] | null, capture?: string | null}} [opts]
     */
    task(id, refersTo, { kind = "authority-undetermined", assignee = "unassigned", role = "group-admin", status = "open",
                         created = iso(NOW - 3600000), resolvedAt = null, history = null, capture = null } = {}) {
      db.prepare(`INSERT INTO tasks (id, kind, refers_to, capture_sha, subject_text, assignee, assignee_role, status, created, resolved_at, history)
                  VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(id, kind, refersTo, capture, `about ${refersTo}`, assignee, role, status, created,
        resolvedAt, JSON.stringify(history || [{ at: created, event: "created", actor: "alarm" }]));
    },
  };
  return w;
}

/** Every provider the inbox reaches, answering nothing until a test says otherwise.
 *  @returns {{provenance: ProvenanceService, capture: CaptureFake, connections: ConnectionsFake, scheduler: SchedulerFake}} */
export function defaultFakes() {
  return {
    provenance: homeOfEmpty(),
    capture: { taskEvents: () => [], taskEventCount: () => 0, taskEventAttempt: () => true,
               taskEventRemove: () => true, on: () => ({ ok: true }) },
    connections: { edgeSevered: () => false },
    scheduler: { arm: async () => null, register: () => ({ ok: true }) },
  };
}

/** A capture queue the drain reads (capture R45), with the provenance homes it resolves (provenance R4).
 *  @param {TaskEvent[]} [events] @param {LabelHomes} [homes] @param {{fakes?: Fakes, start?: boolean}} [opts] */
export function inbox(events = [], homes = {}, { fakes = {}, start = false } = {}) {
  const queue = [...events];
  /** @type {[string, string | null][]} */
  const log = [];
  /** @type {{limit: number | undefined, after: string | null, got: string[]}[]} */
  const reads = [];
  const real = registeredHomes();
  const projectHomes = new Map(/** @type {[string, Home | null][]} */ ([]));
  /* capture R45: with `kind`, only that kind's events and count; each call is logged with what it asked, and each read of
     the events with its `limit`, its `after` and the digests it answered */
  /** @param {string | null | undefined} kind */
  const ofKind = (kind) => queue.filter((e) => !(typeof kind === "string" && kind) || e.kind === kind);
  const read = queueRead(queue);
  const base = world({
    capture: {
      taskEvents: (q = {}) => { log.push(["events", q.kind ?? null]); const page = read(q);
        reads.push({ limit: q.limit, after: q.after ?? null, got: page.map((e) => e.captureSha) }); return page; },
      taskEventCount: ({ kind } = {}) => { log.push(["count", kind ?? null]); return ofKind(kind).length; },
      taskEventAttempt: ({ kind, captureSha, at }) => { const e = queue.find((x) => x.kind === kind && x.captureSha === captureSha);
        if (e) { e.attempts += 1; e.lastTry = at; } log.push(["attempt", captureSha]); return !!e; },
      taskEventRemove: ({ kind, captureSha }) => { const i = queue.findIndex((x) => x.kind === kind && x.captureSha === captureSha);
        if (i >= 0) queue.splice(i, 1); log.push(["remove", captureSha]); return i >= 0; } },
    provenance: { homeOf: (/** @type {string} */ label) => real.provenance.homeOf(sha(label)) ?? projectHomes.get(label) ?? null }, ...fakes }, { start });
  /* provenance's real homeOf answers by a digest; a test names a capture by a label, so the label's digest is what is homed */
  const w = Object.assign(base, {
    /* captures sharing a bundle are promoted together (a bundle is promoted once) */
    /** @param {string} label @param {string | ProjectMade} to @returns {void} */
    home: (label, to) => w.homes({ [label]: to }),
    /* `map` is `{label: bundleId}` for an information bundle, or `{label: project}` for a project made by `projectOf` with the
       label among its captures; the project's own real `homeOf` answers that capture */
    /** @param {LabelHomes} map @returns {void} */
    homes: (map) => {
      const byBundle = new Map(/** @type {[string, {sha: string}[]][]} */ ([]));
      for (const [label, to] of Object.entries(map)) {
        if (typeof to === "object") { projectHomes.set(label, to.homeOf(sha(label))); continue; }
        byBundle.set(to, [...(byBundle.get(to) ?? []), { sha: sha(label) }]);
      }
      for (const [bundleId, captures] of byBundle) {
        const r = real.many(bundleId, captures);
        if (r.ok !== true) throw new Error(`home: ${bundleId}: ${JSON.stringify(r)}`);
      }
    },
  });
  w.homes(homes);
  return Object.assign(w, { queue, log, reads });
}
/** capture R45's read over `queue` (an array in the queue's order, which a test may push to and splice): the events oldest
 *  first, at most `limit`, with `kind` only that kind's, each with its `cursor`, its place in that order; with `after` a
 *  cursor this read answered, only the events past that place, whether or not its event is still queued; an `after` that
 *  is not such a cursor is read as absent (from the head).
 *  @param {TaskEvent[]} queue @returns {(q?: EventsQuery) => TaskEvent[]} */
export function queueRead(queue) {
  /** @type {WeakMap<TaskEvent, number>} */
  const place = new WeakMap();
  let n = 0;
  /** @param {TaskEvent} e @returns {number} */
  const placeOf = (e) => { const had = place.get(e); if (had !== undefined) return had; place.set(e, ++n); return n; };
  return ({ limit, kind, after } = {}) => {
    queue.forEach(placeOf);
    const m = typeof after === "string" ? /^place-(\d+)$/.exec(after) : null;
    const from = m && Number(m[1]) >= 1 && Number(m[1]) <= n ? Number(m[1]) : 0;
    return queue.filter((e) => (!(typeof kind === "string" && kind) || e.kind === kind) && placeOf(e) > from)
      .slice(0, limit).map((e) => ({ ...e, cursor: `place-${placeOf(e)}` }));
  };
}
/** @param {string} sha @param {string} [subject] @param {string} [locator] @returns {TaskEvent} */
export const ev = (sha, subject = "subject", locator = "https://x.example/d") =>
  ({ kind: "authority-undetermined", captureSha: sha, subject, locator, enqueued: iso(NOW), attempts: 0, lastTry: null });
