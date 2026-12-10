/* scheduler's test world: a Durable Object storage that holds the one alarm and a key-value map and logs every call,
   and owners whose services answer what a test sets and record every call made to them. */
import { Scheduler } from "../../../src/scheduler/index.mjs";
import { world as monitoringWorld, NOW_MS as MONITORING_NOW } from "../monitoring/fixture.mjs";
import { batchTickAnswers } from "../file-safety/fixtures.mjs";
import { recordTransitionsAnswers } from "../duties/fixtures.mjs";
/** @import { Instant, WhenFn, TickFn, TickRank, RankNamed, ProbeEnv } from "../../../src/scheduler/index.mjs" */

/* ------------------------------------------------------------------ the kinds this fixture hands the tests */

/** One call the storage double was made, with its instant or key: `getAlarm`, `setAlarm` (the instant set), `deleteAlarm`,
 *  `get` and `put` (the key; the heartbeat's own are not logged).
 *  @typedef {["getAlarm"] | ["setAlarm", number] | ["deleteAlarm"] | ["get", string] | ["put", string]} StorageCall */
/** The storage double: a Durable Object's storage at the members the scheduler uses (`SchedulerStorage`), with the calls
 *  made to it (`log`), the values it holds by key (`kv`, each a structured clone), the heartbeat apart from them (`beat`,
 *  under `sched_beat`), and its one alarm (`alarm`, an instant in ms or null), each of which a test may read or set.
 *  The values held are the scheduler's own channel, read back as `unknown`.
 *  @typedef {Object} StorageDouble
 *  @property {StorageCall[]} log
 *  @property {Map<string, unknown>} kv
 *  @property {Map<string, unknown>} beat
 *  @property {number | null} alarm
 *  @property {() => Promise<number | null>} getAlarm
 *  @property {(at: number) => Promise<void>} setAlarm
 *  @property {() => Promise<void>} deleteAlarm
 *  @property {(key: string) => Promise<unknown>} get
 *  @property {(key: string, value: unknown) => Promise<void>} put */
/** What `writes` reads of a storage double: its log. @typedef {{readonly log: readonly StorageCall[]}} StorageLog */

/** Which answer of a consumer's owner a test sets: its due, wake, tick, or (monitoring's) whether it is configured.
 *  @typedef {"due" | "wake" | "tick" | "configured"} AnswerPart */
/** R25: what the scheduler hands case-carriage's `copyBatch`, file-safety's batches and people's `evaluateChecks`: no
 *  member but, for a dated batch, its instant as text. @typedef {{readonly at?: string}} PlainArgs */
/** capture-requests R11: what the scheduler hands `drain`. @typedef {{readonly actor: string, readonly now: number,
 *  readonly rank?: TickRank}} DrainArgs */
/** duties R13: what the scheduler hands `recordTransitions`: the instant as text and the cursor of a pass under way.
 *  @typedef {{readonly asOf: string, readonly cursor?: string}} TransitionArgs */
/** money-checks R6: what the scheduler hands `runDetectors`. @typedef {{readonly budgetMs: number,
 *  readonly cursor: string | null}} DetectorArgs */
/** What a stand-in hands the answer a test set as a function: the `now` its service was told (an instant in ms, or as
 *  text for answers, inquiry and publish-schedule), the argument it was handed, or null where it was told neither.
 *  @typedef {number | string | null | PlainArgs | DrainArgs | TransitionArgs | DetectorArgs} Handed */
/** An answer a test sets as a function: called with what the service was handed, its result is the service's answer.
 *  @typedef {(handed: Handed) => unknown} AnswerFn */
/** An answer a test sets as data, answered as given. @typedef {{readonly [member: string]: unknown}} AnswerData */
/** An answer a test sets as a value, answered as given.
 *  @typedef {number | string | boolean | null | AnswerData | readonly unknown[] | Promise<unknown>} AnswerValue */
/** An answer a test sets, as a value or as a function of what the service was handed. @typedef {AnswerFn | AnswerValue} Answer */
/** What a test sets for one consumer (or for `monitoring`, `serves` and the notices `file-work`, `copy-work`,
 *  `ingest-work`): its answers, and which one throws instead (`throws`).
 *  @typedef {Object} OwnerAnswers
 *  @property {Answer} [due]
 *  @property {Answer} [wake]
 *  @property {Answer} [tick]
 *  @property {Answer} [configured]
 *  @property {AnswerPart} [throws] */
/** What a test sets, by consumer name. @typedef {{[consumer: string]: OwnerAnswers}} OwnerSet */
/** One argument a stand-in's service was called with. @typedef {Handed | TickRank | RankNamed | undefined} CallArg */
/** One call made to a stand-in: `owner.method` and its arguments. @typedef {[method: string, ...args: CallArg[]]} OwnerCall */

/** A service asked at `now`. @typedef {(now: number) => unknown} AskAt */
/** A service asked at `now` as instant text (answers R17, inquiry R57). @typedef {(now: string) => unknown} AskAtText */
/** A service whose answer is a promise, asked at `now`. @typedef {(now: number) => Promise<unknown>} TickAt */
/** A batch-bounded service, given the rank with its `now` (R10). @typedef {(now: number, rank: TickRank | undefined) =>
 *  Promise<unknown>} RankedTickAt */
/** A notice an owner tells its listeners (file-safety R40, case-carriage R17, calculations R14): its instant, and the
 *  batch where file-safety names one. @typedef {{readonly at: number | string | null, readonly batch?: string}} WorkNotice */
/** A listener the scheduler registers with an owner's notice: it arms, answering the alarm's instant, or null inside a
 *  firing. @typedef {(notice: WorkNotice) => Promise<number | null> | null} WorkListener */
/** A notice's registration: the module's name and its listener. @typedef {(module: string, fn: WorkListener) => unknown} OnWork */

/** retrieval R22, R51's stand-in. @typedef {{sweepWake: AskAt, sweepSelections: () => unknown}} RetrievalStandIn */
/** monitoring R19, R20, R34, R35, R50's stand-in (K259).
 *  @typedef {Object} MonitoringStandIn
 *  @property {() => unknown} configured
 *  @property {AskAt} archiveDue
 *  @property {AskAt} archiveWake
 *  @property {RankedTickAt} archiveTick
 *  @property {AskAt} cadenceDue
 *  @property {AskAt} cadenceWake
 *  @property {RankedTickAt} cadenceTick
 *  @property {AskAt} deadlineRecheckDue
 *  @property {AskAt} deadlineRecheckWake
 *  @property {TickAt} deadlineRecheck */
/** link-sweep R4's stand-in. @typedef {{sweepDue: AskAt, sweepWake: AskAt, sweepTick: RankedTickAt}} LinkSweepStandIn */
/** connections R18's stand-in. @typedef {{wake: AskAt, sweep: () => unknown}} ConnectionsStandIn */
/** progressions R17's answer as its stand-in gives it: the next deadline as a test sets it.
 *  @typedef {{overdue_count: number, next_deadline: unknown, next_deadline_at: null}} OverdueScanAnswer */
/** progressions R17's stand-in. @typedef {{overdueScan: (now: number) => OverdueScanAnswer}} ProgressionsStandIn */
/** ai-runs R15, R16's stand-in.
 *  @typedef {{reapDue: AskAt, reapWake: AskAt, reap: AskAt, wakeDue: AskAt, wakeWake: AskAt, wake: TickAt}} AiRunsStandIn */
/** capture-requests R11, R37's stand-in. @typedef {{drainPending: () => unknown, drainIntervalMs: () => unknown,
 *  drain: (a: DrainArgs) => Promise<unknown>}} CaptureRequestsStandIn */
/** calibration R9's stand-in. @typedef {{calibrationDue: AskAt, calibrationWake: (now: number, grace: number) => unknown,
 *  calibrationTick: AskAt}} CalibrationStandIn */
/** bias R33, R41's stand-in. @typedef {{biasDebtDue: AskAt, biasDebtWake: AskAt, biasDebtSweep: RankedTickAt}} BiasStandIn */
/** intent R17, R27's stand-in, and its `servesOf` (R10's rank). @typedef {{ageDue: AskAt, ageWake: AskAt, ageSurfaced: TickAt,
 *  servesOf: (named: RankNamed) => unknown}} IntentStandIn */
/** reevaluation R25's stand-in. @typedef {{noticeSweepDue: AskAt, noticeSweepWake: AskAt, noticeSweep: AskAt}} ReevaluationStandIn */
/** network-notices R12, R14, R15, R17's stand-in. @typedef {{sealDue: AskAt, sealWake: AskAt, sealTick: TickAt,
 *  attestDue: AskAt, attestWake: AskAt, attestTick: TickAt}} NetworkNoticesStandIn */
/** following R12, R13's stand-in. @typedef {{followDue: AskAt, followWake: AskAt, followTick: RankedTickAt}} FollowingStandIn */
/** duties R13's stand-in. @typedef {{recordTransitions: (a: TransitionArgs) => unknown}} DutiesStandIn */
/** people R23's stand-in. @typedef {{evaluateChecks: (a: PlainArgs) => unknown}} PeopleStandIn */
/** money-checks R6's stand-in. @typedef {{runDetectors: (a: DetectorArgs) => unknown}} MoneyChecksStandIn */
/** answers R17's stand-in, told `now` as instant text.
 *  @typedef {{standingDue: AskAtText, standingWake: AskAtText, standingTick: (now: string) => Promise<unknown>}} AnswersStandIn */
/** publish-schedule R2's stand-in, `publishDue` told `now` as instant text.
 *  @typedef {{publishWake: () => unknown, publishDue: (now: string) => Promise<unknown>}} PublishScheduleStandIn */
/** question-explorer R1's stand-in. @typedef {{exploreDue: AskAt, exploreWake: AskAt, exploreTick: TickAt}} QuestionExplorerStandIn */
/** file-safety R4, R12, R35, R36, R39, R40, R41's stand-in, with the listeners its notice keeps.
 *  @typedef {Object} FileSafetyStandIn
 *  @property {WorkListener[]} listeners
 *  @property {AskAt} scanWake
 *  @property {AskAt} renderWake
 *  @property {AskAt} deeperWake
 *  @property {AskAt} forwardWake
 *  @property {AskAt} reputationWake
 *  @property {(a: PlainArgs) => Promise<unknown>} refreshReputationLists
 *  @property {OnWork} onFileWork
 *  @property {(a: PlainArgs) => Promise<unknown>} scanBatch
 *  @property {(a: PlainArgs) => Promise<unknown>} renderBatch
 *  @property {(a: PlainArgs) => Promise<unknown>} deeperBatch
 *  @property {(a: PlainArgs) => Promise<unknown>} forwardSecurityCounts */
/** case-carriage R15, R17's stand-in, with the listeners its notice keeps. @typedef {{listeners: WorkListener[],
 *  copyWake: AskAt, copyBatch: (a: PlainArgs) => Promise<unknown>, onCopyWork: OnWork}} CaseCarriageStandIn */
/** calculations R14's stand-in (G55), with the listeners its notice keeps. @typedef {{listeners: WorkListener[],
 *  ingestDue: AskAt, ingestWake: AskAt, ingestTick: TickAt, onIngestWork: OnWork}} CalculationsStandIn */
/** inquiry R57's stand-in, told `now` as instant text.
 *  @typedef {{datedWaitsDue: AskAtText, datedWaitsWake: AskAtText, datedWaitsTick: AskAtText}} InquiryStandIn */
/** The owners' stand-ins, by owner. Each is shaped as its owner's services the scheduler calls, and none is its owner's
 *  instance (each owner's kind is its class).
 *  @typedef {Object} OwnerStandIns
 *  @property {RetrievalStandIn} retrieval
 *  @property {MonitoringStandIn} monitoring
 *  @property {LinkSweepStandIn} linkSweep
 *  @property {ConnectionsStandIn} connections
 *  @property {ProgressionsStandIn} progressions
 *  @property {AiRunsStandIn} aiRuns
 *  @property {CaptureRequestsStandIn} captureRequests
 *  @property {CalibrationStandIn} calibration
 *  @property {BiasStandIn} bias
 *  @property {IntentStandIn} intent
 *  @property {ReevaluationStandIn} reevaluation
 *  @property {NetworkNoticesStandIn} networkNotices
 *  @property {FollowingStandIn} following
 *  @property {DutiesStandIn} duties
 *  @property {PeopleStandIn} people
 *  @property {MoneyChecksStandIn} moneyChecks
 *  @property {AnswersStandIn} answers
 *  @property {PublishScheduleStandIn} publishSchedule
 *  @property {QuestionExplorerStandIn} questionExplorer
 *  @property {FileSafetyStandIn} fileSafety
 *  @property {CaseCarriageStandIn} caseCarriage
 *  @property {CalculationsStandIn} calculations
 *  @property {InquiryStandIn} inquiry */
/** Any one owner's stand-in. @typedef {RetrievalStandIn | MonitoringStandIn | LinkSweepStandIn | ConnectionsStandIn
 *  | ProgressionsStandIn | AiRunsStandIn | CaptureRequestsStandIn | CalibrationStandIn | BiasStandIn | IntentStandIn
 *  | ReevaluationStandIn | NetworkNoticesStandIn | FollowingStandIn | DutiesStandIn | PeopleStandIn | MoneyChecksStandIn
 *  | AnswersStandIn | PublishScheduleStandIn | QuestionExplorerStandIn | FileSafetyStandIn | CaseCarriageStandIn
 *  | CalculationsStandIn | InquiryStandIn} OwnerStandIn */
/** The owners as the scheduler is handed them, each a function answering its stand-in, by owner.
 *  @typedef {{[owner: string]: () => OwnerStandIn}} OwnerFns */
/** What `owners` answers: the calls made, the stand-ins by owner, and the functions answering them.
 *  @typedef {{calls: OwnerCall[], o: OwnerStandIns, of: OwnerFns}} OwnersDouble */
/** Which owners a world includes beyond the rest (`daily`, `files`, `copies`, `explore`, `ingest`), the group's time
 *  zone (`zone`), and a storage double in place of a fresh one (`st`).
 *  @typedef {{daily?: boolean, files?: boolean, copies?: boolean, explore?: boolean, ingest?: boolean,
 *  zone?: string | null, st?: StorageDouble | null}} WorldOptions */
/** A world: the scheduler, its storage double, the calls made to its owners' stand-ins, the stand-ins, and what the test
 *  set, as it was handed. @typedef {{s: Scheduler, st: StorageDouble, calls: OwnerCall[], o: OwnerStandIns,
 *  set: OwnerSet | null}} World */
/** What a counting consumer answers when a test sets it: its due and wake as an instant or none or a function of `now`,
 *  its tick as data or a function of `now` and the rank. @typedef {{key?: string, due?: Instant | WhenFn,
 *  wake?: Instant | WhenFn, tick?: AnswerValue | ((now: number, rank: TickRank | undefined) => unknown)}} ConsumerAnswers */
/** A registered consumer answering what it is told, and counting its asks: its ticks (each `[now, rank]`), dues and wakes.
 *  @typedef {Object} CountingConsumer
 *  @property {string} name
 *  @property {string} [key]
 *  @property {[number, TickRank | undefined][]} ticks
 *  @property {number} dues
 *  @property {number} wakes
 *  @property {WhenFn} due
 *  @property {WhenFn} wake
 *  @property {TickFn} tick */
/** A test's context, as `pinNow` uses it: its mock, replacing the clock's `now`.
 *  @typedef {{mock: {method: (object: DateConstructor, methodName: "now", implementation: () => number) => unknown}}} ClockContext */

/** A notice's registration answer's `ok`, as a test set it: undefined where the answer has no members to read (null and
 *  the other scalars), as reading `ok` of them gives. @param {unknown} r @returns {unknown} */
const okOf = (r) => ((typeof r === "object" || typeof r === "function") && r !== null && "ok" in r ? r.ok : undefined);

/* What each owner answers when a test sets nothing, taken from the owner's own code: monitoring's ticks over an empty world,
   file-safety's five batches on an empty store, duties' finished pass over an empty record. Cloned at every answer. */
const monitoringIdle = monitoringWorld();
const MONITORING = { archiveTick: await monitoringIdle.m.archiveTick(MONITORING_NOW, null), cadenceTick: await monitoringIdle.m.cadenceTick(MONITORING_NOW, null),
                     deadlineRecheck: await monitoringIdle.m.deadlineRecheck(MONITORING_NOW) };
/** @type {{scan: unknown, render: unknown, deeper: unknown, forward: unknown, refresh: unknown}} file-safety's answers, read whole */
const FILE_IDLE = await batchTickAnswers();
const DUTIES_IDLE = recordTransitionsAnswers().empty;

/** A fresh storage double, holding no alarm and no value. @returns {StorageDouble} */
export function storage() {
  /** @type {Map<string, unknown>} */
  const kv = new Map([]);
  /** @type {Map<string, unknown>} */
  const beat = new Map([]);
  /** @type {StorageCall[]} */
  const log = [];
  /** @type {number | null} */
  let alarm = null;
  return {
    log, kv,
    get alarm() { return alarm; },
    set alarm(v) { alarm = v; },
    async getAlarm() { log.push(["getAlarm"]); return alarm; },
    async setAlarm(t) { log.push(["setAlarm", t]); alarm = t; },
    async deleteAlarm() { log.push(["deleteAlarm"]); alarm = null; },
    async get(k) { if (k === "sched_beat") return beat.get(k); log.push(["get", k]); return kv.has(k) ? structuredClone(kv.get(k)) : undefined; },
    /* the heartbeat (R28, R29) is the one value every firing writes; it is kept in `beat`, outside `kv` and `log`, so the tests
       that say what else a path writes or holds (R17, R18) keep saying it; the R28 tests read and seed `beat.get("sched_beat")` */
    beat,
    async put(k, v) { if (k === "sched_beat") { beat.set(k, v); return; } log.push(["put", k]); kv.set(k, structuredClone(v)); },
  };
}

/** Owners whose due, wake and tick answer the values in `set` (by consumer name: `{due, wake, tick, throws}`), and
 *  record each call in `calls` as `[owner.method, ...args]`. A consumer with no entry is idle: due and wake null.
 *  @param {OwnerSet} [set] @returns {OwnersDouble} */
export function owners(set = {}) {
  /** @type {OwnerCall[]} */
  const calls = [];
  /** @param {string} name @param {AnswerPart} what @param {Handed} now @param {unknown} [dflt] @returns {unknown} */
  const v = (name, what, now, dflt = null) => {
    /** @type {OwnerAnswers} */
    const s = set[name] || {};
    if (s.throws === what) throw new Error(`${name} ${what} broke`);
    const x = s[what];
    return typeof x === "function" ? x(now) : x === undefined ? dflt : x;
  };
  /** @template T @param {string} m @param {CallArg[]} args @param {T} r @returns {T} */
  const rec = (m, args, r) => { calls.push([m, ...args]); return r; };
  /** @type {OwnerStandIns} */
  const o = {
    retrieval: { sweepWake: (now) => rec("retrieval.sweepWake", [now], v("selection-sweep", "wake", now)),
                 sweepSelections: () => rec("retrieval.sweepSelections", [], v("selection-sweep", "tick", null, 0)) },
    monitoring: {   /* stand-ins shaped as monitoring R19, R20 (K259) */
      configured: () => rec("monitoring.configured", [], v("monitoring", "configured", null, true)),
      archiveDue: (now) => rec("monitoring.archiveDue", [now], v("archive-monitor", "due", now, now)),
      archiveWake: (now) => rec("monitoring.archiveWake", [now], v("archive-monitor", "wake", now)),
      archiveTick: async (now, rank) => rec("monitoring.archiveTick", [now, rank], v("archive-monitor", "tick", now,
        structuredClone(MONITORING.archiveTick))),
      cadenceDue: (now) => rec("monitoring.cadenceDue", [now], v("monitor-cadence", "due", now)),
      cadenceWake: (now) => rec("monitoring.cadenceWake", [now], v("monitor-cadence", "wake", now)),
      cadenceTick: async (now, rank) => rec("monitoring.cadenceTick", [now, rank], v("monitor-cadence", "tick", now, structuredClone(MONITORING.cadenceTick))),
      deadlineRecheckDue: (now) => rec("monitoring.deadlineRecheckDue", [now], v("deadline-recheck", "due", now)),   /* R50 */
      deadlineRecheckWake: (now) => rec("monitoring.deadlineRecheckWake", [now], v("deadline-recheck", "wake", now)),
      deadlineRecheck: async (now) => rec("monitoring.deadlineRecheck", [now], v("deadline-recheck", "tick", now,
        structuredClone(MONITORING.deadlineRecheck))),   /* R34, R35 */
    },
    linkSweep: {   /* link-sweep R4 */
      sweepDue: (now) => rec("linkSweep.sweepDue", [now], v("gathering-sweep", "due", now)),
      sweepWake: (now) => rec("linkSweep.sweepWake", [now], v("gathering-sweep", "wake", now)),
      sweepTick: async (now, rank) => rec("linkSweep.sweepTick", [now, rank], v("gathering-sweep", "tick", now, { ran: [] })),
    },
    connections: { wake: (now) => rec("connections.wake", [now], v("connection-derive", "wake", now)),
                   sweep: () => rec("connections.sweep", [], v("connection-derive", "tick", null, { entities: 0, remaining: 0, swept: [] })) },
    progressions: { overdueScan: (now) => rec("progressions.overdueScan", [now],
                      { overdue_count: 0, next_deadline: v("overdue-scan", "wake", now), next_deadline_at: null }) },
    aiRuns: {
      reapDue: (now) => rec("aiRuns.reapDue", [now], v("ai-run-reap", "due", now, 0)),
      reapWake: (now) => rec("aiRuns.reapWake", [now], v("ai-run-reap", "wake", now)),
      reap: (now) => rec("aiRuns.reap", [now], v("ai-run-reap", "tick", now, { at: now, lapsed: 0, reaped: [] })),
      wakeDue: (now) => rec("aiRuns.wakeDue", [now], v("ai-run-wake", "due", now, 0)),
      wakeWake: (now) => rec("aiRuns.wakeWake", [now], v("ai-run-wake", "wake", now)),
      wake: async (now) => rec("aiRuns.wake", [now], v("ai-run-wake", "tick", now, { held: [], woken: [] })),
    },
    captureRequests: {
      drainPending: () => rec("captureRequests.drainPending", [], v("capture-request-drain", "due", null, 0)),
      drainIntervalMs: () => rec("captureRequests.drainIntervalMs", [], v("capture-request-drain", "wake", null, 60000)),
      drain: async (a) => rec("captureRequests.drain", [a], v("capture-request-drain", "tick", a.now, { drained: 0 })),
    },
    calibration: {
      calibrationDue: (now) => rec("calibration.calibrationDue", [now], v("calibration-reprobe", "due", now, 0)),
      calibrationWake: (now, grace) => rec("calibration.calibrationWake", [now, grace], v("calibration-reprobe", "wake", now)),
      calibrationTick: (now) => rec("calibration.calibrationTick", [now], v("calibration-reprobe", "tick", now, { due: [] })),
    },
    bias: {
      biasDebtDue: (now) => rec("bias.biasDebtDue", [now], v("bias-debt", "due", now)),
      biasDebtWake: (now) => rec("bias.biasDebtWake", [now], v("bias-debt", "wake", now)),
      biasDebtSweep: async (now, rank) => rec("bias.biasDebtSweep", [now, rank], v("bias-debt", "tick", now, { raised: 0 })),
    },
    intent: {
      ageDue: (now) => rec("intent.ageDue", [now], v("intent-age", "due", now)),
      ageWake: (now) => rec("intent.ageWake", [now], v("intent-age", "wake", now)),
      ageSurfaced: async (now) => rec("intent.ageSurfaced", [now], v("intent-age", "tick", now, { aged: [] })),
      servesOf: (named) => rec("intent.servesOf", [named], v("serves", "tick", null, { ok: true, serves: [], truncated: false })),
    },
    reevaluation: {
      noticeSweepDue: (now) => rec("reevaluation.noticeSweepDue", [now], v("notice-sweep", "due", now)),
      noticeSweepWake: (now) => rec("reevaluation.noticeSweepWake", [now], v("notice-sweep", "wake", now)),
      noticeSweep: (now) => rec("reevaluation.noticeSweep", [now], v("notice-sweep", "tick", now, { pending: false })),
    },
    networkNotices: {   /* network-notices R12, R14, R15, R17 */
      sealDue: (now) => rec("networkNotices.sealDue", [now], v("working-on-seal", "due", now)),
      sealWake: (now) => rec("networkNotices.sealWake", [now], v("working-on-seal", "wake", now)),
      sealTick: async (now) => rec("networkNotices.sealTick", [now], v("working-on-seal", "tick", now, { ok: true, sealed: [] })),
      attestDue: (now) => rec("networkNotices.attestDue", [now], v("working-on-attest", "due", now)),
      attestWake: (now) => rec("networkNotices.attestWake", [now], v("working-on-attest", "wake", now)),
      attestTick: async (now) => rec("networkNotices.attestTick", [now], v("working-on-attest", "tick", now,
        { ok: true, monthly: [], missed: [], closed: [], lapsed: [], openings: [] })),
    },
    /* T33-80 (R21): stand-ins shaped as following R12, R13, duties R13, people R23, money-checks R6, answers R17 and
       inquiry R57; answers and inquiry read `now` as instant text. */
    following: {
      followDue: (now) => rec("following.followDue", [now], v("follow", "due", now)),
      followWake: (now) => rec("following.followWake", [now], v("follow", "wake", now)),
      followTick: async (now, rank) => rec("following.followTick", [now, rank], v("follow", "tick", now,
        { configured: true, at: now, epoch: null, read: 0, captured: 0, unscheduled: [], member_act_required: [], failed: [], paused: false })),
    },
    duties: { recordTransitions: (a) => rec("duties.recordTransitions", [a], v("duty-transitions", "tick", a,
      { ...structuredClone(DUTIES_IDLE), as_of: a.asOf })) },
    people: { evaluateChecks: (a) => rec("people.evaluateChecks", [a], v("interest-checks", "tick", a, { ok: true, evaluated: 0, remaining: false })) },
    moneyChecks: { runDetectors: (a) => rec("moneyChecks.runDetectors", [a], v("money-detectors", "tick", a,
      { ok: true, written: 0, unchanged: 0, raised: 0, skipped: {}, persons_skipped: 0, detectors: 0, remaining: false, cursor: null })) },
    answers: {
      standingDue: (now) => rec("answers.standingDue", [now], v("standing-questions", "due", now, 0)),
      standingWake: (now) => rec("answers.standingWake", [now], v("standing-questions", "wake", now)),
      standingTick: async (now) => rec("answers.standingTick", [now], v("standing-questions", "tick", now, { at: now, ran: [], remaining: 0 })),
    },
    /* T34-51, T41-49 (R22): a stand-in shaped as publish-schedule R2: `publishWake()` the earliest set time (instant
       text or ms), `publishDue(now)` told `now` as instant text, answering a Promise. */
    publishSchedule: {
      publishWake: () => rec("publishSchedule.publishWake", [], v("scheduled-publish", "wake", null)),
      publishDue: async (now) => rec("publishSchedule.publishDue", [now], v("scheduled-publish", "tick", now, { ok: true, taken: [] })),
    },
    /* T41-49 (R26): a stand-in shaped as question-explorer R1: `exploreDue(now)` a count of questions due (0 by default),
       `exploreWake(now)` an instant in `now`'s form or null, `exploreTick(now)` its answer. */
    questionExplorer: {
      exploreDue: (now) => rec("questionExplorer.exploreDue", [now], v("question-explore", "due", now, 0)),
      exploreWake: (now) => rec("questionExplorer.exploreWake", [now], v("question-explore", "wake", now)),
      exploreTick: async (now) => rec("questionExplorer.exploreTick", [now], v("question-explore", "tick", now,
        { at: new Date(now).toISOString(), gate: "open", opened: [], asked: [], refused: 0, considered: 0 })),
    },
    /* T36-29, T37-24 (R24): a stand-in shaped as file-safety R4, R12, R36, R35 and R41, each answering a Promise; its
       R39 wakes (each consumer's `wake` in `set`, the instant in ms or null, none by default); and its R40 notice,
       `onFileWork`, whose listeners it keeps (`listeners`) and whose answer is `set["file-work"].tick` ({ok: true}). */
    fileSafety: {
      listeners: [],
      scanWake: (now) => rec("fileSafety.scanWake", [now], v("file-scan", "wake", now)),
      renderWake: (now) => rec("fileSafety.renderWake", [now], v("file-render", "wake", now)),
      deeperWake: (now) => rec("fileSafety.deeperWake", [now], v("file-deeper", "wake", now)),
      forwardWake: (now) => rec("fileSafety.forwardWake", [now], v("file-forward", "wake", now)),
      reputationWake: (now) => rec("fileSafety.reputationWake", [now], v("file-reputation", "wake", now)),
      refreshReputationLists: async (a) => rec("fileSafety.refreshReputationLists", [a], v("file-reputation", "tick", a,
        { ok: true, refreshed: [], failed: [], skipped: [] })),
      onFileWork(module, fn) {
        const r = v("file-work", "tick", null, { ok: true });
        if (okOf(r)) this.listeners.push(fn);
        return rec("fileSafety.onFileWork", [module], r);
      },
      scanBatch: async (a) => rec("fileSafety.scanBatch", [a], v("file-scan", "tick", a, structuredClone(FILE_IDLE.scan))),
      renderBatch: async (a) => rec("fileSafety.renderBatch", [a], v("file-render", "tick", a, structuredClone(FILE_IDLE.render))),
      deeperBatch: async (a) => rec("fileSafety.deeperBatch", [a], v("file-deeper", "tick", a, structuredClone(FILE_IDLE.deeper))),
      forwardSecurityCounts: async (a) => rec("fileSafety.forwardSecurityCounts", [a], v("file-forward", "tick", a, structuredClone(FILE_IDLE.forward))),
    },
    /* T39-15 (R25): a stand-in shaped as case-carriage R15 and R17: `copyWake(now)` (the `document-copy` consumer's `wake`
       in `set`, the instant in ms or null, none by default), `copyBatch({limit})` answering a Promise, and `onCopyWork`,
       whose listeners it keeps (`listeners`) and whose answer is `set["copy-work"].tick` ({ok: true, module}). */
    caseCarriage: {
      listeners: [],
      copyWake: (now) => rec("caseCarriage.copyWake", [now], v("document-copy", "wake", now)),
      copyBatch: async (a) => rec("caseCarriage.copyBatch", [a], v("document-copy", "tick", a,
        { ok: true, copied: 0, clean: 0, public: 0, refused: 0, failed: 0, remaining: 0 })),
      onCopyWork(module, fn) {
        const r = v("copy-work", "tick", null, { ok: true, module });
        if (okOf(r)) this.listeners.push(fn);
        return rec("caseCarriage.onCopyWork", [module], r);
      },
    },
    /* G55 (R7, R24): a stand-in shaped as calculations R14 states its background ingest: `ingestDue(now)` and `ingestWake(now)`
       (the `ingest` consumer's `due` and `wake` in `set`; none by default), `ingestTick(now)` answering a Promise, and
       `onIngestWork(module, fn)`, whose listeners it keeps and whose answer is `set["ingest-work"].tick` ({ok: true, module}). */
    calculations: {
      listeners: [],
      ingestDue: (now) => rec("calculations.ingestDue", [now], v("ingest", "due", now)),
      ingestWake: (now) => rec("calculations.ingestWake", [now], v("ingest", "wake", now)),
      ingestTick: async (now) => rec("calculations.ingestTick", [now], v("ingest", "tick", now,
        { ok: true, ingest: null, state: "ingesting", rows_done: 0, finished: 0 })),
      onIngestWork(module, fn) {
        const r = v("ingest-work", "tick", null, { ok: true, module });
        if (okOf(r)) this.listeners.push(fn);
        return rec("calculations.onIngestWork", [module], r);
      },
    },
    inquiry: {
      datedWaitsDue: (now) => rec("inquiry.datedWaitsDue", [now], v("dated-waits", "due", now, false)),
      datedWaitsWake: (now) => rec("inquiry.datedWaitsWake", [now], v("dated-waits", "wake", now)),
      datedWaitsTick: (now) => rec("inquiry.datedWaitsTick", [now], v("dated-waits", "tick", now, { marked: [] })),
    },
  };
  /* each owner as a function answering its stand-in as made here, in the order above */
  const { retrieval, monitoring, linkSweep, connections, progressions, aiRuns, captureRequests, calibration, bias, intent,
          reevaluation, networkNotices, following, duties, people, moneyChecks, answers, publishSchedule, questionExplorer,
          fileSafety, caseCarriage, calculations, inquiry } = o;
  /** @type {OwnerFns} */
  const of = {
    retrieval: () => retrieval, monitoring: () => monitoring, linkSweep: () => linkSweep, connections: () => connections,
    progressions: () => progressions, aiRuns: () => aiRuns, captureRequests: () => captureRequests,
    calibration: () => calibration, bias: () => bias, intent: () => intent, reevaluation: () => reevaluation,
    networkNotices: () => networkNotices, following: () => following, duties: () => duties, people: () => people,
    moneyChecks: () => moneyChecks, answers: () => answers, publishSchedule: () => publishSchedule,
    questionExplorer: () => questionExplorer, fileSafety: () => fileSafety, caseCarriage: () => caseCarriage,
    calculations: () => calculations, inquiry: () => inquiry,
  };
  return { calls, o, of };
}

/** The owners of R21's three daily consumers, whose due and wake this module holds: a fresh instance wants their
 *  first pass at once, so a world includes them only when a test asks (`daily`), or names one of them in `set`.
 *  @type {Readonly<{[consumer: string]: string}>} */
export const DAILY_OWNERS = Object.freeze({ "duty-transitions": "duties", "interest-checks": "people", "money-detectors": "moneyChecks" });

/** R24's five consumers: a world includes `file-safety` only when a test asks (`files`), or names one of them in `set`.
 *  @type {readonly string[]} */
export const FILE_CONSUMERS = Object.freeze(["file-scan", "file-render", "file-deeper", "file-forward", "file-reputation"]);

/** R25's consumer: a world includes `case-carriage` only when a test asks (`copies`), or names it in `set`. @type {string} */
export const COPY_CONSUMER = "document-copy";

/** R26's consumer: a world includes `question-explorer` only when a test asks (`explore`), or names it in `set`. @type {string} */
export const EXPLORE_CONSUMER = "question-explore";

/** G55's consumer: a world includes `calculations` only when a test asks (`ingest`), or names it in `set`. @type {string} */
export const INGEST_CONSUMER = "ingest";

/** A scheduler over a fresh storage and the owners above; `env` its bindings; `zone` the group's time zone.
 *  @param {OwnerSet | null} [set] @param {ProbeEnv | null} [env] @param {WorldOptions} [options] @returns {World} */
export function world(set = {}, env = null, { daily = false, files = false, copies = false, explore = false, ingest = false, zone = null, st = null } = {}) {
  const store = st || storage();
  const w = owners(set || {});
  /** @type {OwnerFns} */
  const of = { ...w.of };
  for (const [name, owner] of Object.entries(DAILY_OWNERS)) if (!daily && !(set && name in set)) delete of[owner];
  if (!files && !FILE_CONSUMERS.some((n) => set && n in set)) delete of.fileSafety;
  if (!copies && !(set && COPY_CONSUMER in set)) delete of.caseCarriage;
  if (!explore && !(set && EXPLORE_CONSUMER in set)) delete of.questionExplorer;
  if (!ingest && !(set && INGEST_CONSUMER in set)) delete of.calculations;
  const s = new Scheduler({ storage: store, env, owners: of, zone: () => zone });
  return { s, st: store, calls: w.calls, o: w.o, set };
}

/** A registered consumer answering what it is told, and counting its ticks.
 *  @param {string} name @param {ConsumerAnswers} [answers] @returns {CountingConsumer} */
export function consumer(name, { key, due = null, wake = null, tick = null } = {}) {
  /** @type {CountingConsumer} */
  const c = { name, ticks: [], dues: 0, wakes: 0, ...(key !== undefined ? { key } : null),
    due: (now) => { c.dues++; return typeof due === "function" ? due(now) : due; },
    wake: (now) => { c.wakes++; return typeof wake === "function" ? wake(now) : wake; },
    tick: (now, rank) => { c.ticks.push([now, rank]); return typeof tick === "function" ? tick(now, rank) : tick; } };
  return c;
}

/** The storage calls other than the probe seam's value: the alarm calls alone, for a test that nothing else is written.
 *  @param {StorageLog} st @returns {StorageCall[]} */
export const writes = (st) => st.log.filter(([m]) => m === "setAlarm" || m === "deleteAlarm" || m === "put");
/** @type {number} */
export const NOW = Date.parse("2026-09-28T12:00:00Z");

/** Pins the real clock at `NOW` for the test `t`, so an `arm` a notice makes (it reads `Date.now()`) sees the fixed instants
 *  these tests seed their alarms and wakes at: an alarm more than a minute behind the clock is spent, not armed (R4, R11).
 *  @param {ClockContext} t */
export function pinNow(t) { t.mock.method(Date, "now", () => NOW); }

/* A stand-in handed where the scheduler states a provider's class (its owners, `hand`, `listenTo`, `schedulerOf`'s host),
   left unstated: no stand-in can be a class with private fields, and no provider offers a structural kind of its
   services (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Answers what it is given. */
export const unstated = (v) => v;
