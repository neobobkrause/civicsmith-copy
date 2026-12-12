/* The queue's test world: record-core, membership and credentials real, over node:sqlite behind a `sql` that answers as workerd's
   does (a CURSOR, iterable once, with `toArray()` and `one()`, never an array; K316); every other provider a fake in
   the shape its requirements publish, which a test fills. The tables other modules own and this module reads by their
   read contracts (record-core R37, provenance R48, inquiry R40, connections R58, progressions R34) are made by their
   owners' `migrate()` where this module uses the owner, else created here with exactly the contracted columns
   (`schema.mjs` holds no fragment since T19, so nothing is read from it). */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { recordOf, isPerItemAnswer } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { queueOf } from "../../../src/queue/index.mjs";
import { tasksOf } from "../../../src/tasks/index.mjs";
import { projectRosterOf } from "../../../src/project-roster/index.mjs";
import { homeOfEmpty } from "../provenance/fixtures.mjs";
import { disposeProposalRefusal } from "../progressions/fixtures.mjs";
import { monitoringReads } from "../monitoring/fixtures.mjs";
import { coreDue } from "../docket/fixtures.mjs";
/** @import { QueueAnswered, DecoratedFeedList, QueueFeedAnswer, FeedList, FeedCount, MuteAnswer, CaseMuted, SnoozeAnswer, SnoozeDone, DisposeAnswer, ProjectDecided } from "../../../src/queue/index.mjs" */
/** @import { PerItemApplied, PerItemRefusal } from "../../../src/record-core/index.mjs" */
/**
 * Any refusal an op of queue answers, its own or a provider's passed on (progressions', membership's, record-core's set's),
 * its `reason` and every other field read as a test compares it.
 * @typedef {{ok: false, reason: string, readonly [field: string]: unknown}} Refused
 */

export const NOW = Date.parse("2026-09-01T00:00:00Z");
/** An instant as the store writes it: ISO 8601 to the second. @param {number} ms @returns {string} */
export const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
/** A value bound as node:sqlite takes it: undefined as null, a boolean as 1 or 0. @param {unknown} v @returns {unknown} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);

/** The members of a Durable Object's storage that the scheduler alone uses (its one alarm and the values it keeps), as a
 *  storage with none set and nothing kept answers them: `queueOf`'s host carries them (scheduler's `SchedulerOwnHost`), and a
 *  world whose scheduler is a fake, or is not started, never calls one. */
export const alarmStorage = () => ({
  /** @param {string} _key @returns {Promise<unknown>} */ get: async (_key) => undefined,
  /** @param {string} _key @param {unknown} _value @returns {Promise<unknown>} */ put: async (_key, _value) => undefined,
  /** @returns {Promise<number | null>} */ getAlarm: async () => null,
  /** @param {number} _at @returns {Promise<unknown>} */ setAlarm: async (_at) => undefined,
  /** @returns {Promise<unknown>} */ deleteAlarm: async () => undefined,
});

/** A workerd-shaped cursor over rows: iterable once, `toArray()`, `one()`. Its rows are left unstated: record-core's `Row`
 *  holds a `Uint8Array` that provenance's, which `queueOf`'s host also takes, leaves out (placed against provenance). */
function cursor(rows) {
  let used = false;
  const it = {
    [Symbol.iterator]() { if (used) throw new Error("a cursor is iterable once"); used = true; return rows[Symbol.iterator](); },
    toArray() { return [...it]; },
    one() { const a = [...it]; if (a.length !== 1) throw new Error("one(): not exactly one row"); return a[0]; },
  };
  return it;
}

/** `bare`: the instance is reached before any table exists (a store's first boot); `w.boot()` then creates them. */
/** `notices`: `(host, {membership, record}) => provider`, in place of the `notices` fake (the real `noticeProducersOf`, its
 *  own providers faked by the test; K1563 (1)).
 *  @param {{[provider: string]: object}} [fakes] per provider, the methods a test answers with, set over `defaultFakes`' */
export function world(fakes = {}, { bare = false, notices = null } = {}) {
  const db = new DatabaseSync(":memory:");
  /** @type {string[]} */
  const statements = [];
  let sp = 0;
  const sql = { exec(/** @type {string} */ q, /** @type {unknown[]} */ ...a) {
    statements.push(q);
    for (const m of q.matchAll(/(?:LIKE|GLOB)\s+'([^']*)'/gi)) if (m[1].length > 50) throw new Error("LIKE/GLOB over 50 bytes (K313)");
    const st = db.prepare(q);
    if (st.columns().length) return cursor(st.all(...a.map(bind)).map((r) => ({ ...r })));
    st.run(...a.map(bind)); return cursor([]);
  } };
  const storage = { sql, ...alarmStorage(),
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) { const n = `sp${sp++}`; db.exec(`SAVEPOINT ${n}`);
    try { const r = fn(); db.exec(`RELEASE ${n}`); return r; } catch (e) { db.exec(`ROLLBACK TO ${n}`); db.exec(`RELEASE ${n}`); throw e; } } };
  const host = { storage };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  const membership = membershipOf(host, { record });
  /* `credentials` real (K789): the signing keys, the claim and the credentials are its tables since membership's split,
     so a feed that asks for self-registered keys (queue-producers R14) reads them there. */
  const credentials = credentialsOf(host, { record, membership });
  /* project-roster real (queue-producers R41, R42 read its `projectList`, whose R38 scope read needs its tables): made by its
     own `migrate()` as the host's boot does. */
  const projectRoster = projectRosterOf(host, { record, membership });
  const boot = () => {
    db.exec(`CREATE TABLE IF NOT EXISTS register (capture_sha TEXT PRIMARY KEY, bundle_id TEXT, path TEXT, registered TEXT,
               authored INTEGER, bytes INTEGER, author TEXT);
             CREATE TABLE IF NOT EXISTS captured_locators (address_norm TEXT, address TEXT, retrieval_locator TEXT, capture_sha TEXT,
               first_retrieved TEXT, last_retrieved TEXT, via TEXT);
             CREATE TABLE IF NOT EXISTS inquiry_basis (bundle_id TEXT, ord INTEGER, role TEXT, target_id TEXT, content_id TEXT, note TEXT);
             CREATE TABLE IF NOT EXISTS refs (bundle_id TEXT, target_id TEXT, kind TEXT);
             CREATE TABLE IF NOT EXISTS inquiry_basis_version_legs (bundle_id TEXT, name TEXT, ord INTEGER, target_id TEXT, target_type TEXT,
               role TEXT, grade TEXT, grade_axis TEXT, grade_source TEXT, ground TEXT, content_id TEXT);
             CREATE TABLE IF NOT EXISTS progression_instances (progression_key TEXT, entity_id TEXT, stage_key TEXT, capture_sha TEXT, bundle_id TEXT)`);
    record.migrate();
    membership.migrate();
    credentials.migrate();
    projectRoster.migrate();
  };
  if (!bare) boot();
  const F = defaultFakes();
  for (const [k, v] of Object.entries(fakes)) F[k] = { ...F[k], ...v };
  if (typeof notices === "function") F.notices = notices(host, { membership, record });
  /* `tasks` real (its R6 is what the feed reads), over the capture and provenance fakes; its table made at boot. */
  const tasks = tasksOf(host, { record, membership, start: false, now: () => w.now, capture: F.capture, provenance: F.provenance });
  if (!bare) tasks.migrate();
  /* R21, R22: the instance profile's zone is the world's `zone` (a test sets it, null for none held). */
  const q = queueOf(host, { record, membership, start: false, now: () => w.now, zone: () => w.zone, tasks, ...F });
  /* R36: queue makes its own tables (`migrate`), never through the legacy store's SCHEMA (K735). */
  if (!bare) q.migrate();
  const w = {
    db, sql, host, record, membership, credentials, q, tasks, fakes: F, statements, now: NOW, zone: "America/Los_Angeles", boot: () => { boot(); tasks.migrate(); q.migrate(); },
    run: (/** @type {string} */ s, /** @type {unknown[]} */ ...a) => db.prepare(s).run(...a.map(bind)),
    all: (/** @type {string} */ s, /** @type {unknown[]} */ ...a) => db.prepare(s).all(...a.map(bind)),
    /** @param {string} id @param {string} [type] @param {{title?: string, state?: string | null}} [o] @returns {string} */
    bundle(id, type = "information", { title = id, state = null } = {}) {
      const st = state || ({ inquiry: "open", project: "active", information: "collected" }[type] || "collected");
      db.prepare(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha)
                  VALUES (?,?,?,?,?,?,?,?)`).run(id, type, "g", title, st, iso(NOW), iso(NOW), "sha");
      return id;
    },
    /** @param {string} id @param {{role?: string, status?: string, created?: string}} [o] @returns {string} */
    member(id, { role = "member", status = "active", created = iso(NOW) } = {}) {
      db.prepare(`INSERT INTO members (member_id, cover, role, status, created, updated, pairing_published) VALUES (?,?,?,?,?,?,0)`)
        .run(id, id, role, status, created, iso(NOW));
      return id;
    },
    /** @param {string} project @param {string} member @param {{owner?: boolean, state?: string}} [o] */
    join(project, member, { owner = false, state = "joined" } = {}) {
      db.prepare(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated) VALUES (?,?,?,?,?,?)`)
        .run(project, member, state, owner ? 1 : 0, iso(NOW), iso(NOW));
    },
    /** @param {string} from @param {string} to @param {string} [kind] */
    cite(from, to, kind = "cites") { db.prepare(`INSERT INTO refs (bundle_id, target_id, kind) VALUES (?,?,?)`).run(from, to, kind); },
    /** @param {string} inquiry @param {string} target @param {number} [ord] */
    leg(inquiry, target, ord = 0) { db.prepare(`INSERT INTO inquiry_basis (bundle_id, ord, role, target_id) VALUES (?,?,?,?)`).run(inquiry, ord, "supports", target); },
    /** @param {string} id @param {string} refersTo
     *  @param {{kind?: string, assignee?: string, role?: string, status?: string, created?: string, resolvedAt?: string | null,
     *    history?: object[] | null}} [o] */
    task(id, refersTo, { kind = "authority-undetermined", assignee = "unassigned", role = "group-admin", status = "open",
                         created = iso(NOW - 3600000), resolvedAt = null, history = null } = {}) {
      db.prepare(`INSERT INTO tasks (id, kind, refers_to, subject_text, assignee, assignee_role, status, created, resolved_at, history)
                  VALUES (?,?,?,?,?,?,?,?,?,?)`).run(id, kind, refersTo, `about ${refersTo}`, assignee, role, status, created,
        resolvedAt, JSON.stringify(history || [{ at: created, event: "created", actor: "alarm" }]));
    },
    /** @param {string | null} [member] @param {string} [viewer] @param {number | null} [limit] @returns {QueueFeedAnswer} */
    feed(member = null, viewer = member ? `member:${member}` : "class:admin", limit = null) {
      return q.queueFeed({ member, viewer, limit });
    },
  };
  return w;
}

/* The providers' own answers for a world holding nothing, made once by their real code (their published fixtures). */
const PROVENANCE_EMPTY = homeOfEmpty();
const DISPOSE_REFUSAL = disposeProposalRefusal();
const MONITORING_EMPTY = (await monitoringReads()).empty;
const DOCKET_EMPTY = coreDue().unread;
/** A fresh copy of a provider's answer, so no test's change to one reaches the next. @template T @param {T} v @returns {T} */
const again = (v) => structuredClone(v);

/** Every provider the feed and the acts reach, answering nothing until a test says otherwise. queue hands the
 *  producers' own (governor … contradiction) to `queue-producers`, whose real `feedItems` then reads them, unless a
 *  test gives `producers` itself. Each fake is a few of its provider's methods, not its class, which holds private
 *  members no fake can: so they are handed on unstated (action-producers' world, plan-work's fixture), not checked
 *  against the classes `QueueDeps` names.
 *  @returns {*} */
export function defaultFakes() {
  return {
    governor: { governorHolding: () => [] },
    provenance: { homeOf: (/** @type {string} */ sha) => PROVENANCE_EMPTY.homeOf(sha) },
    capture: { liveCaptureSessions: () => [], taskEvents: () => [], taskEventCount: () => 0, taskEventAttempt: () => true,
               taskEventRemove: () => true, on: () => ({ ok: true }) },
    captureRequests: { completed: () => ({ requests: [] }), leads: () => ({ requests: [] }), rendersHeld: () => ({ requests: [] }) },
    connections: { edgeSevered: () => false },
    basisVersions: { projectsDrawingOn: () => Object.assign([], { bound: 32, truncated: false }), conclusionOf: () => null,
                     conclusionRecordOf: () => ({ stance: null }), basisVersions: () => ({ ok: true, versions: [], truncated: false }) },
    progressions: { proposalsFeed: () => ({ instances: [], proposals: [], dispositions: [] }),
                    /* the instance arm names no progression: progressions refuses it as its generic NO_KEY (C-100.1), so the fake does too */
                    disposeProposal: (/** @type {{progressionKey?: unknown, key?: unknown}} */ a) => (a.progressionKey || (typeof a.key === "string" && a.key.includes("::"))
                      ? { ok: true, scope: "instance", progression_arm: a }
                      : again(DISPOSE_REFUSAL)) },
    aiRuns: { runFor: () => null },
    bias: { uncleared: () => ({ debts: [], limit: 200, truncated: false }),
            settled: (/** @type {{limit: number}} */ { limit }) => ({ debts: [], limit, truncated: false }) },
    publication: { caseTensions: () => ({ ok: true, cases: [], limit: 200, cursor: null }) },
    /* publish-schedule (queue-producers R37, K2582): no edition scheduled until a test says otherwise. */
    publishSchedule: { scheduledEditions: () => ({ ok: true, editions: [], limit: 500, cursor: null }) },
    /* corpus-export R2 (queue-producers R2, N483): the export log, empty until a test says otherwise. */
    corpusExport: { exportLog: () => ({ ok: true, exports: [], limit: 200, truncated: false }) },
    /* network-notices R22 (queue-producers R27): no notice on any project until a test says otherwise. */
    networkNotices: { noticesOf: () => ({ ok: true, notices: [] }) },
    reevaluation: { notices: () => ({ ok: true, notices: [], limit: 1000, truncated: false }),
                    correctedDependents: () => ({ ok: true, entries: [], limit: 200, truncated: false, cursor: null }),
                    /* reevaluation R30 (queue-producers R31): no withdrawn or contested edition under anything. */
                    docketDependents: () => ({ ok: true, entries: [], count: 0, limit: 200, truncated: false, cursor: null }),
                    /* reevaluation R33 (queue-producers R34, N545): no cited case moved under anything. */
                    citedCaseDependents: () => ({ ok: true, entries: [], count: 0, limit: 200, truncated: false, cursor: null,
                                                  wrote: false }) },
    intent: { gaps: () => ({ ok: true, gaps: [] }) },
    monitoring: { monitoring: () => again(MONITORING_EMPTY.monitoring),
                  flagged: () => ({ ok: true, items: [], limit: 200, truncated: false }),
                  archiveEligible: () => ({ ok: true, eligible: [], limit: 50, truncated: false, paused: { paused: false } }) },
    /* link-sweep R11 (queue-producers R26, N506): no sweep condition until a test says otherwise. */
    linkSweep: { sweepConditions: () => ({ ok: true, conditions: [] }) },
    contradiction: { candidatesFor: () => ({ ok: true, candidates: [], truncated: false, cursor: null }),
                     conflictNotices: () => ({ ok: true, notices: [], truncated: false, cursor: null }) },
    /* action-holds R3 (action-producers R5, T45): no legal pressure mark awaits a hold until a test says otherwise. */
    actionHolds: { holdsDue: () => ({ ok: true, items: [], truncated: false, cursor: null }),
                   /* action-holds R8 (action-producers R8): no hold released until a test says otherwise. */
                   holdsReleased: () => ({ ok: true, items: [], limit: 500, truncated: false, cursor: null }) },
    /* following R24, plan-work R4, R11, action-plans R40 (action-producers R10, R12, R1's rule; T45): no watch asked about,
       no review day or look-again date come, nothing taken up until a test says otherwise. */
    following: { watchQuestions: () => ({ ok: true, questions: [], truncated: false, cursor: null }) },
    planWork: { planReviewsDue: () => ({ ok: true, items: [], limit: 500, truncated: false }),
                takeUpsFor: () => ({ ok: true, items: [], truncated: false, cursor: null }) },
    actionPlans: { checkpointsDue: () => ({ ok: true, items: [], truncated: false, cursor: null }),
                   plansToLookAgain: () => ({ ok: true, items: [], limit: 500, truncated: false }) },
    /* docket R9 (queue-producers R30): no core item due on any case until a test says otherwise. */
    docket: { coreDue: () => again(DOCKET_EMPTY) },
    /* case-import R20 (queue-producers R35, N545): no followed docket gained, refused or failed a read. */
    caseImport: { watchItems: () => ({ ok: true, entries: [], refused: [], unreadable: [] }) },
    /* wizard-scripts R13, R17 (queue-producers R32, R33, N545): no script broke or returned, none submitted. */
    wizardScripts: { brokenScripts: () => ({ ok: true, entries: [], cursor: null, truncated: false }),
                     submittedFor: () => ({ ok: true, entries: [], cursor: null, truncated: false }) },
    /* filing-templates R20, local-facts R4 (queue-producers R20, R21; K921): no review asked and no fact due until a test
       says otherwise. */
    filingTemplates: { reviewsRequested: (/** @type {{limit?: number}} */ { limit } = {}) => ({ ok: true, items: [], limit: limit ?? 500, truncated: false, cursor: null }) },
    localFacts: { factsDue: () => ({ ok: true, due: [], unknown: [], absent: [] }) },
    /* notice-producers R1 (queue R51): nothing noticed and no producer failed until a test says otherwise. */
    notices: { noticeItems: () => ({ items: [], facts: {} }) },
    affordances: { affordanceFacts: () => ({ ok: false }) },
    scheduler: { arm: async () => null, register: () => ({ ok: true }) },
  };
}

/** The feed list an answer is, failing where it is another answer (a count, another list, a refusal).
 *  @param {QueueFeedAnswer} r @returns {FeedList} */
export function listOf(r) {
  if (!r.ok || !("items" in r)) assert.fail(`not a feed list: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}

/** The feed list the control plane's half answers (R17: every option decorated; a list with no option to decorate is the
 *  store's own), failing where it refused or answered another list.
 *  @param {QueueAnswered} a @returns {FeedList | DecoratedFeedList} */
export function answeredListOf(a) {
  if (a.status !== 200 || !a.result.ok || !("items" in a.result)) assert.fail(`not a feed list answered: ${JSON.stringify(a).slice(0, 300)}`);
  return a.result;
}

/** The count an answer is, failing where it is another answer. @param {QueueFeedAnswer} r @returns {FeedCount} */
export function countOf(r) {
  if (!r.ok || !("count" in r) || !("derivation" in r)) assert.fail(`not a count: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}

/** The refusal an op answered, failing where it answered anything else.
 *  @param {QueueFeedAnswer | MuteAnswer | SnoozeAnswer | DisposeAnswer} r @returns {Refused} */
export function refusalOf(r) {
  if (r.ok !== false) assert.fail(`not a refusal: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}

/** A case mute's answer (the case form, R19, R20), failing where the act answered anything else.
 *  @param {MuteAnswer} r @returns {CaseMuted} */
export function caseMutedOf(r) {
  if (!r.ok || !("muted_kinds" in r)) assert.fail(`not a case mute: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}

/** A snooze's answer (R21), failing where the act answered anything else. @param {SnoozeAnswer} r @returns {SnoozeDone} */
export function snoozedOf(r) {
  if (!r.ok) assert.fail(`not a snooze: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}

/** One project's decision on a finding (the project arm's answer, D-266), failing where the act answered anything else.
 *  @param {DisposeAnswer} r @returns {ProjectDecided} */
export function decidedOf(r) {
  if (!r.ok || !("finding" in r)) assert.fail(`not a project's decision: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}

/** A set's answer (record-core's `perItem`: every item applied, or some retained), told by record-core's own guard
 *  (`isPerItemAnswer`), failing where the act answered anything else. @param {DisposeAnswer} r @returns {PerItemApplied | PerItemRefusal} */
export function setOf(r) {
  if (!isPerItemAnswer(r)) assert.fail(`not a set's answer: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}

/** The items of a feed by id. */
export const byId = (feed) => Object.fromEntries((feed.items || []).map((i) => [i.id, i]));

/** A feed answer with its timings and its serving mark removed (R91: `feeds[].ms` and `feeds_ms` are how long this ask took;
 *  R94: `derivation` is whether it was made now or kept, so two asks differ in them and in nothing else). */
export const untimed = (feed) => {
  if (!feed || !Array.isArray(feed.feeds)) return feed;
  const { feeds_ms: _, derivation: __d, ...rest } = feed;
  return { ...rest, feeds: feed.feeds.map(({ ms: __, ...row }) => row) };
};
/** A count answer without its serving mark (R94). */
export const plainCount = ({ derivation: _, ...rest }) => rest;
