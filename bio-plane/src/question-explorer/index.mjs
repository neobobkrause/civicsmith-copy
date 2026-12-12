/* question-explorer — the system exploring a question on its own where an account owner turned exploring on
 * (requirements: `build/requirements/question-explorer.md`, R1–R17; D33, D36, D39, D11–D14, D66; N815).
 *
 * `questionExplorerOf(host, deps)` answers the one instance per Durable Object storage (K61). What it does:
 *   - chooses (R1, R2, R9): each tick reads at most 200 open or surfaced questions, keeps those worth exploring, and
 *     asks `ai-use.exploreAllowed` for each account owner whose scope may hold the question;
 *   - opens (R3, R12): an `investigate` run with `origin: "explore"`, whose system step on the question `ai-runs` creates
 *     once the run is open (its R73, K2490),
 *     and use `explore` through `ai-runs`, the paying owner its principal and `ai-use` R6's label, its estimate kept;
 *   - holds the acts the run's work goes through (the model work itself is `agent-worker`'s, later in the order): a
 *     look aimed at a person (R9, R10), a find with its gauge (R4), a capture asked through `capture-requests` (R3), a
 *     read inside a held document (R13), and the run's end (R8, R12);
 *   - offers (R5, R7, R14): each find once to each member following the question, only while the gate is open, every
 *     find alike whatever its bearing; and the member's own doors (R6);
 *   - on a test instance (R16): the gate also opens on `ai-runs.partAdmitted`'s exception, every find then carrying the
 *     label it was gauged under.
 *
 * WHAT THIS MODULE DOES NOT DO: it writes no leg, no grade, no conclusion, no hypothesis and no score (R4, R6); it
 * computes no bearing (the run's work gauges; this module records the gauge with the gate's false-alarm rate); it
 * captures nothing itself (R3); it names no place in behaviour or outward text (R8); and it never decides the gate
 * from a group's own test investigations (R11).
 *
 * Providers built in T41 alongside it (the T41 services of `ai-runs` and
 * `capture-requests`) are taken through `deps` and read by their requirements' names; where one is
 * absent the module fails closed: the gate stays shut and nothing is explored. */

import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf } from "../membership/index.mjs";
import { aiAccountsOf, KEPT_AWAY_UNREADABLE } from "../ai-accounts/index.mjs";
import { connectionsOf } from "../connections/index.mjs";
import { retrievalOf } from "../retrieval/index.mjs";
import { inquiryOf } from "../inquiry/index.mjs";
import { legEarningOf } from "../leg-earning/index.mjs";
import { basisVersionsOf } from "../basis-versions/index.mjs";
import { aiRunsOf } from "../ai-runs/index.mjs";
import { captureRequestsOf } from "../capture-requests/index.mjs";
import { stepsOf } from "../steps/index.mjs";
import { aiUseOf } from "../ai-use/index.mjs";
import { runProductionsOf } from "../run-productions/index.mjs";
import * as runRules from "../run-rules/index.mjs";
import { localDay } from "../civil-time/index.mjs";
import { parseFrontmatter, isMachineIdentity, ACCEPTANCE_FORMS, acceptanceRecord, canonicalJson, sha256HexSync }
  from "../record-grammar/index.mjs";
import { EXPLORE_CHECKS } from "./checks.mjs";
import { QUESTION_EXPLORER_TABLES, migrateQuestionExplorer } from "./schema.mjs";
import { say } from "./words.mjs";

/** @import { RecordCore, SqlHandle, SqlValue, Row, JsonValue } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { AiAccounts, Refusal as AccountsRefusal, UsesAnswer } from "../ai-accounts/index.mjs" */
/** @import { Retrieval, RetrievalHost } from "../retrieval/index.mjs" */
/** @import { Inquiry, InquiryHost } from "../inquiry/index.mjs" */
/** @import { LegEarning, LegEarningHost } from "../leg-earning/index.mjs" */
/** @import { BasisVersions, BasisVersionsHost } from "../basis-versions/index.mjs" */
/** @import { Steps, StepsHost } from "../steps/index.mjs" */
/** @import { AiUse, AiUseContext, Range, AskMade, UseRefusal, ExploreGate } from "../ai-use/index.mjs" */
/** @import { AiRuns, OpenArgs, OpenAnswer, GroupTestResults } from "../ai-runs/index.mjs" */
/** @import { RunProductions, ProductionRefusal, PagesRead } from "../run-productions/index.mjs" */
/** @import { UntestedLabel } from "../run-rules/test-bar.mjs" */
/** @import { Refusal as RunRefusal } from "../run-rules/index.mjs" */
/** @import { Refusal as CivilRefusal } from "../civil-time/kinds.mjs" */
/** @import { ExploreCheckCode } from "./checks.mjs" */
/** @import { Acceptance } from "../record-grammar/index.mjs" */

/**
 * R15: the storage a Durable Object hands its modules (`ctx.storage`), the part this module reads: its SQL handle.
 * @typedef {{readonly sql: SqlHandle}} QuestionExplorerStorage
 */
/**
 * R15: what `questionExplorerOf` is handed: a Durable Object's context, accepted by every provider it builds on it.
 * @typedef {LegEarningHost & BasisVersionsHost & RetrievalHost & InquiryHost & StepsHost & AiUseContext
 *   & {readonly storage: QuestionExplorerStorage}} QuestionExplorerHost
 */
/** R7: a set of test investigations, its id, version and matters (`run-rules`' `CIVICSMITH_TEST_SET`). @typedef {{readonly id: string, readonly version: number, readonly matters: readonly unknown[]}} TestSet */
/** R7: what the record holds for the deploy gate, as `run-rules`' `partDeployableOn` takes it. @typedef {{readonly verifications?: unknown, readonly testBars?: unknown}} Held */
/** An object's fields, read one by one as values of no known kind. @typedef {{readonly [field: string]: unknown}} Fields */
/** R1, R2: a local day (`civil-time`'s), or its refusal where the instant has none. @typedef {string | CivilRefusal} Day */
/** R3: a bound an exploring run declares at its open (`run-rules` R3's list form). @typedef {{readonly bound: string | undefined, readonly allowed: number}} ExploreBound */
/** R1, R3: an instant as a caller hands it: an ISO instant, or milliseconds; absent or null, the module's clock. @typedef {string | number | null} At */
/**
 * R15: what `questionExplorerOf` reads on its first call beside the host; each provider not given is its factory's on
 * the same host. `connections` and `captureRequests` are unstated until those providers state the answers this module
 * reads (connections' `asserted` and `read` state no ids they take; capture-requests states no kinds yet).
 * @typedef {Object} QuestionExplorerDeps
 * @property {QuestionExplorerStorage} [storage] absent, the host's
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {AiAccounts} [aiAccounts]
 * @property {*} [connections] R4, R9: `asserted` and `read`
 * @property {Retrieval} [retrieval]
 * @property {Inquiry} [inquiry]
 * @property {LegEarning} [legEarning]
 * @property {BasisVersions} [basisVersions]
 * @property {AiRuns} [aiRuns] R3, R7, R11, R12, R16, R17: `open`, `close`, `partAdmitted`, `verifications`, `testBarRecords`, `groupTestResults`
 * @property {*} [captureRequests] R3: `captureRequest`
 * @property {RunProductions} [runProductions] R13: `readPages`, `extractPropose`
 * @property {Steps} [steps]
 * @property {AiUse} [aiUse]
 * @property {(() => Held) | null} [held] R7: what the record holds for the deploy gate; absent, read from `aiRuns`
 * @property {TestSet | null} [testSet] R7: absent, Civicsmith's
 * @property {string | null} [principal] absent, `EXPLORE_PRINCIPAL`
 * @property {(() => number) | null} [now] the module's clock, in milliseconds; absent, the wall clock
 */
/**
 * R15: what `QuestionExplorer` is built from: the providers, and the gate's facts beside them.
 * @typedef {Object} QuestionExplorerParts
 * @property {QuestionExplorerStorage} storage
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {AiAccounts} aiAccounts
 * @property {*} connections unstated until connections states the ids its `asserted` and `read` take
 * @property {Retrieval} retrieval
 * @property {Inquiry} inquiry
 * @property {LegEarning} legEarning
 * @property {BasisVersions} basisVersions
 * @property {Steps | null} [steps]
 * @property {AiUse | null} [aiUse]
 * @property {AiRuns} aiRuns
 * @property {*} [captureRequests] unstated until capture-requests states its kinds
 * @property {RunProductions | null} [runProductions]
 * @property {(() => Held) | null} [held]
 * @property {TestSet} [testSet]
 * @property {string} [principal]
 * @property {(() => number) | null} [now]
 */

/**
 * R3, R4, R6, R9, R10, R13: a refusal this module mints: its code as `reason` and `code`, its row, the detail, and
 * what it names beside them.
 * @typedef {Object} ExploreRefusal
 * @property {false} ok
 * @property {ExploreCheckCode} reason
 * @property {ExploreCheckCode} code
 * @property {string} check
 * @property {string} translation
 * @property {string} detail
 * @property {string | null} [run]
 * @property {string | Ended} [ended] the end it ended with; for R10's cap, the end it caused
 * @property {string} [entity]
 * @property {number} [cap]
 * @property {string} [kind]
 * @property {string | null} [find]
 * @property {string | null} [target]
 * @property {{code: string | null, use: string}} [kept_away]
 */
/** What a refusal names beside its row. @typedef {{run?: string | null, ended?: string, entity?: string, cap?: number, kind?: string, find?: string | null, target?: string | null, kept_away?: {code: string | null, use: string}}} RefusalExtra */
/** R13: a document asked for that is not held or not in the paying account's sight. @typedef {{ok: false, reason: "NO_SUCH_BUNDLE", code: "NO_SUCH_BUNDLE", target: string | null, detail: string}} NoSuchBundle */

/**
 * R7, R16: the gauge's gate: open or shut with why, and the record a find is gauged under.
 * @typedef {Object} Gate
 * @property {boolean} open
 * @property {string | null} why
 * @property {number | null} false_alarm_rate
 * @property {string | null} gold_set
 * @property {Readonly<UntestedLabel> | null} untested
 */
/** R7, R16: whether an AI part is admitted, with the label it is admitted under on the test-instance exception. @typedef {{admitted: boolean, untested: Readonly<UntestedLabel> | null}} Admitted */
/** R2: a question as this module reads it: its state, subject entity and who surfaced it. @typedef {{id: string, state: SqlValue | undefined, subject: string | null, surfacedBy: unknown}} Question */
/** R2: a question worth exploring today, the captures resolving to its subject, and its recipients. @typedef {{question: string, seen: number, recipients: string[]}} Worth */
/** R3: the label an exploring run is enabled under (`ai-use` R6's). @typedef {{kind: "machine", enabled_by: string}} ExploreLabel */
/** R12: an estimate, `ai-use` R10's range or its words, or "not known yet". @typedef {Range | string} Estimate */
/** R3, R12: an exploring run opened. @typedef {{ok: true, run: string, question: string, owner: string, step: string, estimate: Estimate, label: ExploreLabel}} Opened */
/** R3: a run `ai-runs` did not open, with its answer as it was. @typedef {{ok: false, question: string, owner: string, refused: unknown}} NotOpened */
/** R1, R12: the Ask a tick gathered for an owner, with its estimate and what `ai-use` answered. @typedef {{owner: string, questions: string[], estimate: Estimate, ask: UseRefusal | AskMade | null}} Asked */
/** R1: what a tick did. @typedef {{at: string, gate: "open" | "closed", opened: Opened[], asked: Asked[], refused: number, considered: number}} Tick */

/**
 * R1, R3, R8, R12, R17: an exploring run's row, as this module writes `explore_runs`.
 * @typedef {Object} RunRow
 * @property {string} run
 * @property {string} question
 * @property {string} owner
 * @property {string} step
 * @property {string} day
 * @property {number} seen
 * @property {string | null} estimate
 * @property {string} opened_at
 * @property {string | null} ended
 * @property {string | null} reason
 * @property {string | null} closed_at
 * @property {string | null} actual
 * @property {string | null} close_refused
 * @storedrows explore_runs
 */
/**
 * R4, R5, R16: a find's row, as this module writes `explore_finds`.
 * @typedef {Object} FindRow
 * @property {string} find
 * @property {string} run
 * @property {string} question
 * @property {string} kind
 * @property {string} ref
 * @property {string | null} bundle_id
 * @property {string | null} bundle_b
 * @property {string | null} bearing
 * @property {string | null} how
 * @property {number | null} false_alarm_rate
 * @property {string | null} gold_set
 * @property {string | null} against
 * @property {string | null} untested
 * @property {string} owner
 * @property {string} at
 * @storedrows explore_finds
 */
/** R9, R10: a look refused on a run, as this module writes `explore_refusals`. @typedef {{code: string, entity: string | null, aim: string | null, at: string}} RefusalRow @storedrows explore_refusals */
/** R8: a run set aside, as this module reads `explore_runs`. @typedef {{run: string, question: string, owner: string, reason: string | null, closed_at: string | null}} StopRow @storedrows explore_runs */
/** R1: a question considered on a day, as this module writes `explore_considered`. @typedef {{outcome: string, at: string}} ConsideredRow @storedrows explore_considered */

/** R4: a connection a run located, by the two captures it joins and the entity it is through. @typedef {{a?: unknown, b?: unknown, entity?: unknown}} ConnectionRef */
/** R4: the documents a find rests on, as their holders answer them, and its ref as stored. @typedef {{ref: string, bundle_id: SqlValue | undefined, bundle_b: SqlValue | null | undefined}} Located */
/** R4: what the question's members hold now: each drawing project's current version, and the count of its projected legs, as stored with a find. @typedef {{currents: {project: string, current: JsonValue}[], legs: number | null}} LiveBasis */
/**
 * R4, R16: a find's gauge: its bearing and account of how, the gate's record it was gauged under, the label `machine`,
 * the account that enabled it, and the label of the test-instance exception where it opened on it.
 * @typedef {{bearing: string | null, how: string | null, false_alarm_rate: number | null, gold_set: string | null, label: "machine", enabled_by: string, untested: Readonly<UntestedLabel> | null}} Gauge
 */
/** R4: a find as recorded. @typedef {{ok: true, find: string, run: string, question: string, kind: string, ref: string, gauge: Gauge, against: LiveBasis | null}} RecordedFind */
/** R4: a find recorded, with the run's step, or the first record of the same find under the same run (`already`). @typedef {RecordedFind & {step?: string, already: boolean}} FindAnswer */
/** R9, R10: a look made. @typedef {{ok: true, run: string, person: boolean, persons?: number}} Looked */
/** R8, R12, R17: a run's close through `ai-runs`: accepted (`closed`), or refused with the plane's code. @typedef {{run: string, end: string, reason: string | null, closed: boolean, code?: string | null, actual: JsonValue | null}} Ended */
/** R10: a look past the cap, and the run's end it caused. @typedef {ExploreRefusal & {ended: Ended}} CapReached */
/** R9: a look at a person no member tied, refused; the run goes on. @typedef {ExploreRefusal & {goes_on: true}} NotTied */
/** R8, R17: a run's end as `end` answers it: as it ended already, refused, or closed (`ok` only when `ai-runs` accepted the close). @typedef {{ok: true, run: string, end: string, reason: string | null, already: true} | ExploreRefusal | (RunRefusal & {run: string}) | (Ended & {ok: boolean, already: false})} EndAnswer */
/** R8: one run set aside, told to the owners of the account that enabled it. @typedef {{key: string, run: string, question: string, reason: string | null, at: string | null, says: string}} Stop */
/** R12: a run's estimate and actual cost, to the paying account's owners. @typedef {{run: string, owner: string, estimate: Estimate | null, actual: JsonValue | null, ended: string | null}} RunCost */
/** R5, R14, R16: a find offered to a member. @typedef {{key: string, find: string, question: string, kind: string, ref: string, bearing: string | null, how: string | null, false_alarm_rate: number | null, gold_set: string | null, untested: Readonly<UntestedLabel> | null, label: "machine", by: "system", says: string, at: string, enabled_by?: string}} OfferedFind */
/** R6: a find offered to a member, and the member. @typedef {{f: FindRow, member: string}} Offer */
/** R6: one of a find's doors. @typedef {{door: string, by: string, forms?: string[]}} Door */
/** R6: what `findDoors` is handed: the find, its question, and the member reading. @typedef {{find?: string | null, question?: unknown, viewer?: unknown}} FindDoorsArgs */
/** R6: the doors a find offers the member it was offered to. @typedef {{find: string, question: string, doors: Door[]}} FindDoors */
/** R6: what `findAccept` is handed: the find, its question, `record-grammar` R52's form, her edit for `edited`, the member, and when. @typedef {{find?: string | null, question?: unknown, form?: unknown, edit?: unknown, by?: unknown, at?: At}} FindAcceptArgs */
/** R6: what `findMute` is handed: the find, its question, the member, and when. @typedef {{find?: string | null, question?: unknown, by?: unknown, at?: At}} FindMuteArgs */
/** R6: a find muted by the member it was offered to. @typedef {{ok: true, find: string, question: string, muted: true}} FindMuted */
/** R6: an accepted find's leg, as the member's own promotion would carry it. @typedef {{question: string, target: string, content_id?: string, note: string | null}} AcceptedLeg */
/** R6: a find accepted by the member it was offered to: her acceptance record (`record-grammar` R52), the leg her own promotion would carry (none for her own instead, or a page not yet captured), and where she takes it; no leg is written here. @typedef {{ok: true, find: string, question: string, accepted: Readonly<Acceptance>, leg: AcceptedLeg | null, route: string, wrote_leg: false}} FindAccepted */

export { EXPLORE_CHECKS, EXPLORE_CHECK_KEYS } from "./checks.mjs";
export { QUESTION_EXPLORER_SCHEMA, QUESTION_EXPLORER_TABLES, migrateQuestionExplorer } from "./schema.mjs";

export const QUESTION_EXPLORER_MODULE = "question-explorer";

/** R10: the most distinct persons one exploring run may gather about. A constant, changed only by a reviewed change. */
export const EXPLORE_PERSON_CAP = 20;
/** R2: the most questions one tick reads. */
export const EXPLORE_QUESTIONS_PER_TICK = 200;
/** R7: the most false alarms the explorer may raise on Civicsmith's test investigations for the gate to open. */
export const EXPLORE_FALSE_ALARM_MAX = 0.2;
/** R4: the three bearings a find is gauged with. Never a grade, never a score. */
/** @type {readonly string[]} */
export const EXPLORE_BEARINGS = Object.freeze(["supports", "cuts_against", "unclear"]);
/** R4: what a find is; `page` is an address the record does not hold, named to the members (R3). */
/** @type {readonly string[]} */
export const EXPLORE_FIND_KINDS = Object.freeze(["capture", "content", "connection"]);
/** R3: the run's path. @type {string | undefined} */
export const EXPLORE_ORIGIN = runRules.RUN_ORIGINS.find((o) => o === "explore");
export const EXPLORE_USE = "explore";
export const EXPLORE_MODE = "investigate";
/** R7, R11: the AI part the test bar is recorded for (`ai-runs` R75). */
export const EXPLORE_TEST_PART = "explore";
/** The bounds an exploring run declares at its open (`ai-runs` R9, `run-rules` R3's list form; `pages` is R26's).
 *  @type {readonly ExploreBound[]} */
export const EXPLORE_BOUNDS = Object.freeze([
  Object.freeze({ bound: "fetches", allowed: 20 }),
  Object.freeze({ bound: "wallclock", allowed: 3600000 }),
  Object.freeze({ bound: Object.keys(runRules.RUN_BOUNDS).find((k) => k === "pages"), allowed: 40 }),
  /* R13: what an exploring run proposes while reading is minted within this bound (`run-productions` R21, R10). */
  Object.freeze({ bound: "mints", allowed: 50 }),
]);
/** The step's words (`steps` R1's `work`, the doer's words on what the work is). @type {string} */
export const EXPLORE_WORK = say("question-explorer.system_explored_question");
/** What every offered find says, whatever its bearing (R5, R14). @type {string} */
export const EXPLORE_FIND_SAYS = say("question-explorer.system_found_exploring");
/** How long a pending Ask waits before a tick looks for its approval again (R1). */
export const EXPLORE_ASK_RECHECK_MS = 3600000;
/** The skill an exploring run is formed under (`run-rules` R8's `<pack>@<edition>`). */
export const EXPLORE_SKILL = "explore@1";
/** The plane principal a system run carries, a machine credential that sees every bundle (membership R43). */
export const EXPLORE_PRINCIPAL = "class:ai";

const HEX64 = /^[0-9a-f]{64}$/;
/** A text with something in it, trimmed; else null. @param {unknown} x @returns {string | null} */
const str = (x) => (typeof x === "string" && x.trim() !== "" ? x.trim() : null);
/** A value as canonical JSON, for this module's own columns. @param {unknown} v @returns {string | null | undefined} */
const json = (v) => (v == null ? null : canonicalJson(v));
/** A value this module stored as canonical JSON, read back; null where none is held or it does not read.
 *  @param {string | null} s @returns {unknown} */
const parse = (s) => { try { return s == null ? null : JSON.parse(s); } catch { return null; } };
/** A member's bare id from `member:<id>`; else null. @param {unknown} v @returns {string | null | undefined} */
const bareMember = (v) => { const m = /^member:([A-Za-z0-9._:-]{1,128})$/.exec(String(v ?? "")); return m ? m[1] : null; };

/** A list, whose entries read as values of no known kind. @param {unknown} x @returns {x is readonly unknown[]} */
const isList = (x) => Array.isArray(x);
/** A value whose members read as values of no known kind, as reading a member of it does: an object or a function.
 *  @param {unknown} x @returns {x is Fields} */
const isFields = (x) => x !== null && (typeof x === "object" || typeof x === "function");
/** An object, whose members read as values of no known kind. @param {unknown} x @returns {x is Fields} */
const isRecord = (x) => x !== null && typeof x === "object";

export class QuestionExplorer {
  /** @param {QuestionExplorerParts} parts */
  constructor({ storage, record, membership, aiAccounts, connections, retrieval, inquiry, legEarning, basisVersions,
                steps = null, aiUse = null, aiRuns, captureRequests = null, runProductions = null,
                held = null, testSet = runRules.CIVICSMITH_TEST_SET, principal = EXPLORE_PRINCIPAL, now = null }) {
    /** @type {QuestionExplorerStorage} */
    this.storage = storage;
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {AiAccounts} */
    this.aiAccounts = aiAccounts;
    this.connections = connections;
    /** @type {Retrieval} */
    this.retrieval = retrieval;
    /** @type {Inquiry} */
    this.inquiry = inquiry;
    /** @type {LegEarning} */
    this.legEarning = legEarning;
    /** @type {BasisVersions} */
    this.basisVersions = basisVersions;
    /** @type {Steps | null} */
    this.steps = steps;
    /** @type {AiUse | null} */
    this.aiUse = aiUse;
    /** @type {AiRuns} */
    this.aiRuns = aiRuns;
    this.captureRequests = captureRequests;
    /** @type {RunProductions | null} */
    this.runProductions = runProductions;
    /** @type {string} */
    this.principal = principal;
    /** @type {() => number} */
    this.now = typeof now === "function" ? now : () => Date.now();
    /* R7: what the record holds for the deploy gate, `{verifications, testBars}` (the shape `run-rules`' `partDeployable`
       takes), read from `ai-runs` (its R19 `verifications()` and R75 `testBarRecords()`); absent, nothing is held and
       the gate is shut (fail closed). The set is Civicsmith's (`run-rules` R19, K2489). */
    /** @type {() => Held} */
    this.held = typeof held === "function" ? held : () => ({
      verifications: aiRuns && typeof aiRuns.verifications === "function" ? aiRuns.verifications() : [],
      testBars: aiRuns && typeof aiRuns.testBarRecords === "function" ? aiRuns.testBarRecords() : [] });
    /** @type {TestSet} */
    this.testSet = testSet;
  }

  /** @type {Promise<unknown>} */
  #tail = Promise.resolve();

  /** @param {string} q @param {...unknown} a @returns {readonly Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null | undefined} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? r[0] : null; }

  /** R15: the module's tables, created where absent; idempotent. @returns {void} */
  migrate() { migrateQuestionExplorer(this.sql); }

  /* ---------------------------------------------------------------- shared */

  /** @param {ExploreCheckCode} code @param {string} detail @param {RefusalExtra} [extra] @returns {ExploreRefusal} */
  #refuse(code, detail, extra) {
    const row = EXPLORE_CHECKS[code];
    return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, ...(extra || {}) };
  }

  /** @param {unknown} at @returns {string} */
  #iso(at) {
    if (typeof at === "string" && at) return at.replace(/\.\d+Z$/, "Z");
    return stampInstant("second", typeof at === "number" && Number.isFinite(at) ? at : this.now());
  }

  /** The group's local day for an instant (`civil-time`; the zone `retrieval` R69 answers, else UTC).
   *  @param {string} iso @returns {Day} */
  #day(iso) {
    let zone = "UTC";
    try {
      const z = this.retrieval && typeof this.retrieval.zone === "function" ? this.retrieval.zone() : null;
      if (typeof z === "string" && z) zone = z;
    } catch { /* UTC */ }
    const d = localDay(iso, zone);
    return typeof d === "string" ? d : localDay(iso, "UTC");
  }

  /** R2, R9: a question's state, subject entity and who surfaced it; null when the bundle is no question.
   *  @param {string} id @returns {Question | null} */
  #question(id) {
    const b = this.#one(`SELECT bundle_id, object_type, current_state FROM bundles WHERE bundle_id=?`, id);
    if (!b || b.object_type !== "inquiry") return null;
    const f = this.#one(`SELECT content FROM files WHERE bundle_id=? AND path='bundle.md'`, id);
    const fm = f && f.content ? (parseFrontmatter(/** @type {string} record-core's `files.content`, a text */ (f.content)).data || {}) : {};
    /** @type {string | null} */
    let subject = null;
    try { subject = this.inquiry.subjectEntityOf(id) ?? null; } catch { subject = null; }
    if (!subject && typeof fm.subject_entity === "string") subject = fm.subject_entity;
    return { id, state: b.current_state, subject, surfacedBy: fm.surfaced_by ?? null };
  }

  /** `entities` R35's read contract: an entity's kind, or null when the registry cannot say.
   *  @param {unknown} entity @returns {SqlValue | null} */
  #kindOf(entity) {
    try { return this.#one(`SELECT kind FROM entities WHERE entity_id=?`, entity)?.kind ?? null; } catch { return null; }
  }

  /** R9: the persons members tied to a question: its subject entity when a member raised the question
   *  (`surfaced_by: human`), and the persons resolved in a document a member connected to the question by her own
   *  assertion (`connections` R53, R54; `entities` R35's `resolutions`).
   *  @param {Question} q @returns {Set<SqlValue | undefined>} */
  #tiedPersons(q) {
    /** @type {Set<SqlValue | undefined>} */
    const tied = new Set();
    if (q.subject && q.surfacedBy === "human") tied.add(q.subject);
    let rows = [];
    try {
      const a = this.connections.asserted({ bundleId: q.id, viewer: this.principal, limit: 200 });
      rows = a && Array.isArray(a.member) ? a.member : [];
    } catch { rows = []; }
    for (const r of rows) {
      if (!r || r.asserted_by !== "member" || isMachineIdentity(String(r.author ?? ""))) continue;
      const other = r.a_bundle_id === q.id ? r.b_bundle_id : r.a_bundle_id;
      try {
        for (const x of this.#rows(`SELECT DISTINCT entity_id FROM resolutions WHERE bundle_id=?`, other))
          if (this.#kindOf(x.entity_id) === "person") tied.add(x.entity_id);
      } catch { /* none read */ }
    }
    return tied;
  }

  /** R2: the distinct captures resolving to an entity (`entities` R35's `resolutions`).
   *  @param {string | null} entity @returns {number} */
  #resolved(entity) {
    if (!entity) return 0;
    try {
      return Number(this.#one(`SELECT COUNT(DISTINCT capture_sha) AS n FROM resolutions WHERE entity_id=?`, entity)?.n ?? 0);
    } catch { return 0; }
  }

  /** `steps` R17's recipients of a question, as bare member ids, every page read (at most 1,000).
   *  @param {string} question @returns {string[]} */
  #recipients(question) {
    if (!this.steps || typeof this.steps.findRecipients !== "function") return [];
    /** @type {Set<string>} */
    const out = new Set();
    /** @type {unknown} */
    let after = null;
    for (let i = 0; i < 10; i++) {
      /** @type {unknown} R17's answer, read in every shape this module has read it in: a list, or a page of `recipients` or `members` */
      let r;
      try { r = this.steps.findRecipients({ question, after, limit: 100 }); } catch { break; }
      /** @type {unknown} */
      const list = isList(r) ? r : (isFields(r) ? (r.recipients || r.members) : undefined) || [];
      for (const m of /** @type {Iterable<unknown>} the recipients, iterated as they come */ (list)) {
        const raw = typeof m === "string" ? m : isFields(m) && typeof m.member === "string" ? m.member : "";
        const id = bareMember(raw.startsWith("member:") ? raw : `member:${raw}`);
        if (id) out.add(id);
      }
      const next = isFields(r) && !isList(r) ? r.next : null;
      after = isRecord(next) ? (next.after ?? null) : (typeof next === "string" ? next : null);
      if (!after) break;
    }
    return [...out].sort();
  }

  /** The projects drawing on a question (`leg-earning` R13, every page; at most 2,000). In-process only.
   *  @param {string} question @returns {string[]} */
  #drawing(question) {
    /** @type {string[]} */
    const out = [];
    try {
      /** @type {string | null | undefined} */
      let after = null;
      for (let i = 0; i < 4; i++) {
        const r = this.legEarning.projectsDrawingOnPaged({ id: question, after, limit: 500 });
        if (!r || r.ok === false) break;
        out.push(...r.projects);
        after = r.cursor;
        if (!after) break;
      }
    } catch { /* none read */ }
    return out;
  }

  /** R3: whether a bundle is within the paying owner's sight: a member's account, that member's; a project's, its
   *  participants'; the group's, what every member may see (a bundle outside every project).
   *  @param {string} owner @param {unknown} bundleId @returns {boolean} */
  #ownerSees(owner, bundleId) {
    if (!bundleId) return false;
    if (owner === "group") {
      const b = this.#one(`SELECT object_type, project FROM bundles WHERE bundle_id=?`, bundleId);
      return !!b && b.object_type !== "project" && !String(b.project ?? "");
    }
    if (owner.startsWith("member:")) return this.membership.inSight(bundleId, owner);
    if (owner.startsWith("project:")) {
      const ps = this.membership.joinedParticipants(owner.slice(8));
      return ps.some((p) => this.membership.inSight(bundleId, `member:${p.member}`));
    }
    return false;
  }

  /** Whether a viewer owns the paying account (`ai-use`'s owners): the member herself, a project's owner, or an
   *  active administrator for the group's. Only they hear which account paid (D64) and what it cost (R12).
   *  @param {unknown} viewer @param {string} owner @returns {boolean} */
  #ownsAccount(viewer, owner) {
    const m = bareMember(viewer);
    if (!m || !owner) return false;
    if (owner === `member:${m}`) return true;
    if (owner.startsWith("project:")) return this.membership.isProjectOwner(owner.slice(8), m);
    if (owner === "group") { try { return this.membership.isAdministrator(m) === true; } catch { return false; } }
    return false;
  }

  /** The run this module opened, held by `caller`, still running; or the refusal.
   *  @param {string | null | undefined} run @param {unknown} caller @returns {{run: RunRow, refusal?: undefined} | {refusal: ExploreRefusal}} */
  #liveRun(run, caller) {
    const r = typeof run === "string"
      ? /** @type {RunRow | null | undefined} this module's own `explore_runs` */ (this.#one(`SELECT * FROM explore_runs WHERE run=?`, run.trim()))
      : null;
    const gate = r ? runRules.runPrincipalGate({ caller, principal: this.principal, act: "exploring a question" }) : null;
    if (!r || gate)
      return { refusal: this.#refuse("EXPLORE_NO_RUN", "an exploring run this module opened, held by the caller",
                                     { run: run ?? null }) };
    if (r.ended)
      return { refusal: this.#refuse("EXPLORE_RUN_ENDED", `the run ended ${r.ended}`, { run: r.run, ended: r.ended }) };
    return { run: r };
  }

  /* ---------------------------------------------------------------- R7: the gate */

  /** R7, R16: whether an AI part is admitted, `{admitted, untested}`: `ai-runs.partAdmitted` (its R78, the one gate,
   *  `run-rules` R29 on what the record holds, with the deployment's test-instance fact); where that provider is not
   *  in place, R19's gate alone, `run-rules.partDeployableOn`, with no exception. Anything unreadable is not admitted.
   *  @param {string} part @param {Held} held @returns {Admitted} */
  #admitted(part, held) {
    if (this.aiRuns && typeof this.aiRuns.partAdmitted === "function") {
      const a = this.aiRuns.partAdmitted(part);
      const label = a && a.untested && typeof a.untested === "object" ? a.untested : null;
      return { admitted: !!a && a.admitted === true, untested: a && a.admitted === true ? label : null };
    }
    return { admitted: runRules.partDeployableOn(this.testSet, part, held) === true, untested: null };
  }

  /** R7: the gauge's gate. Open only when Civicsmith's test bar for the explorer is recorded passed with a false-alarm
   *  rate at most 20%, and `run-rules` R19 lets `investigate` deploy and the explorer's use. R16: also open, on the
   *  test-instance exception, when `ai-runs.partAdmitted` admits both `investigate` and `explore` and the explorer's
   *  own bar is not held: then `false_alarm_rate` and `gold_set` are null and `untested` is `explore`'s label. Whenever
   *  the explorer's bar is held, R7's rate applies and no label is carried. The exception lifts only the bar: the
   *  verification chain stands (it is `partAdmitted`'s), and nothing here counts toward any bar. A group's own test
   *  investigations are never read here (R11). Never throws; anything unreadable shuts it.
   *  @returns {Gate} */
  gate() {
    /** @param {string} why @returns {Gate} */
    const shut = (why) => ({ open: false, why, false_alarm_rate: null, gold_set: null, untested: null });
    try {
      if (!this.steps || !this.aiUse) return shut(say("question-explorer.provider_explorer_needs"));
      const held = this.held() || {};
      const inv = this.#admitted(EXPLORE_MODE, held), use = this.#admitted(EXPLORE_TEST_PART, held);
      if (!inv.admitted || !use.admitted)
        return shut(say("question-explorer.investigate_mode_explorer"));
      if (use.untested) return { open: true, why: null, false_alarm_rate: null, gold_set: null, untested: use.untested };
      /* The record that holds the explorer's bar on the set's current version (`run-rules`' `checkTestBarRecord`). */
      const bars = held.testBars;
      /** A record that holds the bar (fit, so an object whose rate is a number from 0 to 1). @param {unknown} r @returns {r is Fields} */
      const holds = (r) => runRules.checkTestBarRecord(r) === null && isFields(r)
        && r.part === EXPLORE_TEST_PART && r.passed === true && r.set === this.testSet.id
        && r.set_version === this.testSet.version;
      const tb = (isList(bars) ? bars : []).find(holds);
      const far = tb ? tb.false_alarm_rate : NaN;
      if (!(typeof far === "number" && far >= 0 && far <= EXPLORE_FALSE_ALARM_MAX))
        return shut(say("question-explorer.explorer_false_alarm"));
      /* The record's set and version are the set's own (`holds` compared them). */
      return { open: true, why: null, false_alarm_rate: far, gold_set: `${this.testSet.id}@${this.testSet.version}`, untested: null };
    } catch { return shut(say("question-explorer.gate_read")); }
  }

  /* ---------------------------------------------------------------- R1, R2: choosing */

  /** R2: the questions worth exploring today, at most `EXPLORE_QUESTIONS_PER_TICK` read, least recently explored
   *  first. In-process (for this module's tick and its tests).
   *  @param {{at?: At}} [args] @returns {Worth[]} */
  questionsWorthExploring({ at = null } = {}) {
    const iso = this.#iso(at);
    const day = this.#day(iso);
    const cands = this.#rows(
      `SELECT b.bundle_id, (SELECT MAX(r.opened_at) FROM explore_runs r WHERE r.question = b.bundle_id) AS last
         FROM bundles b WHERE b.object_type = 'inquiry' AND b.current_state IN ('open', 'surfaced')
        ORDER BY last IS NOT NULL, last, b.bundle_id LIMIT ?`, EXPLORE_QUESTIONS_PER_TICK);
    /** @type {Worth[]} */
    const out = [];
    for (const c of cands) {
      const q = this.#question(/** @type {string} record-core's `bundles.bundle_id`, a text */ (c.bundle_id));
      if (!q) continue;
      /* R9 holds before R2: a question about a person no member tied to it is never chosen. */
      if (q.subject) {
        const kind = this.#kindOf(q.subject);
        if ((kind === "person" || kind === null) && !this.#tiedPersons(q).has(q.subject)) continue;
      }
      if (this.#one(`SELECT 1 AS x FROM explore_runs WHERE question=? AND day=?`, q.id, day)) continue;
      const seen = this.#resolved(q.subject);
      const last = this.#one(`SELECT seen FROM explore_runs WHERE question=? ORDER BY opened_at DESC LIMIT 1`, q.id);
      if (last && !(seen > Number(last.seen))) continue;
      const recipients = this.#recipients(q.id);
      if (!recipients.length) continue;
      out.push({ question: q.id, seen, recipients });
    }
    return out;
  }

  /** R1, R3: the owners whose scope may hold a question: the group, each project drawing on it, and each member
   *  among its recipients. `ai-use.exploreAllowed` decides each.
   *  @param {Worth} w @returns {string[]} */
  #ownersFor(w) {
    return ["group", ...this.#drawing(w.question).map((p) => `project:${p}`), ...w.recipients.map((m) => `member:${m}`)];
  }

  /** R3 (N796, K2425): a member's account served by her sign-in explores only while that account's `explore` use is
   *  on; whichever of her accounts serves, a switch at `no` is refused here as `ai-use` refuses it. Read through
   *  `ai-accounts.accountUsesOf` (its R17), the in-plane read for an account this module does not own, never
   *  `accountUses` as that member; an account that cannot be read is refused (fail closed: no switch reads as on).
   *  @param {string} owner @returns {boolean} */
  #switchedOff(owner) {
    if (!owner.startsWith("member:")) return false;
    /** @type {UsesAnswer} */
    let u;
    try { u = this.aiAccounts.accountUsesOf({ owner }); } catch { return true; }
    if (!u || u.unreadable === true) return true;
    return !!(u.uses && u.uses.explore === "no");
  }

  /** R1: what came of a question considered for an owner on a day, if it was.
   *  @param {string} question @param {string} owner @param {Day} day @returns {ConsideredRow | null | undefined} */
  #considered(question, owner, day) {
    return /** @type {ConsideredRow | null | undefined} this module's own `explore_considered` */ (this.#one(`SELECT outcome, at FROM explore_considered WHERE question=? AND owner=? AND day=?`, question, owner, day));
  }
  /** R1: records what came of a question considered for an owner on a day.
   *  @param {string} question @param {string} owner @param {Day} day @param {string} outcome @param {string} at @returns {void} */
  #consider(question, owner, day, outcome, at) {
    this.sql.exec(`INSERT INTO explore_considered (question, owner, day, outcome, at) VALUES (?,?,?,?,?)
                   ON CONFLICT(question, owner, day) DO UPDATE SET outcome=excluded.outcome, at=excluded.at`,
                  question, owner, day, outcome, at);
  }

  /** R1: the questions worth exploring now that no tick has opened today, nor asked within the hour.
   *  @param {string} iso @returns {Worth[]} */
  #due(iso) {
    const day = this.#day(iso);
    const t = Date.parse(iso);
    return this.questionsWorthExploring({ at: iso }).filter((w) => {
      const rows = /** @type {readonly ConsideredRow[]} this module's own `explore_considered` */ (this.#rows(`SELECT outcome, at FROM explore_considered WHERE question=? AND day=?`, w.question, day));
      if (!rows.length) return true;
      if (rows.some((r) => r.outcome === "opened")) return false;
      return rows.some((r) => r.outcome === "ask" && Date.parse(r.at) + EXPLORE_ASK_RECHECK_MS <= t);
    });
  }

  /** R1: for `scheduler`: how many questions a tick would consider now; none while the gate is shut.
   *  @param {At} [now] @returns {Promise<number>} */
  async exploreDue(now) {
    try { return this.gate().open ? this.#due(this.#iso(now)).length : 0; } catch { return 0; }
  }

  /** R1: when a tick is next worth running: now while any is due; else, while an Ask waits for its approval today,
   *  the hour after it was made; else null. Answered in `now`'s own form (a number of ms, or an instant).
   *  @param {At} [now] @returns {Promise<number | string | null>} */
  async exploreWake(now) {
    try {
      if (!this.gate().open) return null;
      const iso = this.#iso(now);
      const t = Date.parse(iso);
      /** @type {number | null} */
      let next = this.#due(iso).length ? t : null;
      if (next === null) {
        const asks = /** @type {readonly {at: string}[]} this module's own `explore_considered` */ (this.#rows(`SELECT at FROM explore_considered WHERE day=? AND outcome='ask'`, this.#day(iso)));
        for (const a of asks) {
          const w = Math.max(t, Date.parse(a.at) + EXPLORE_ASK_RECHECK_MS);
          if (next === null || w < next) next = w;
        }
      }
      if (next === null) return null;
      return typeof now === "number" ? next : stampInstant("second", next);
    } catch { return null; }
  }

  /** R1: one tick. For each question due and each owner whose scope may hold it, `ai-use.exploreAllowed` decides:
   *  `null` opens one exploring run (at most one a question a day); `{ask: true}` gathers the question into that
   *  owner's Ask (`ai-use.exploreAsk`, with the questions and their estimate, R12), and nothing runs without approval;
   *  a refusal passes. Answers what it did.
   *  @param {At} [now] @returns {Promise<Tick>} */
  exploreTick(now) {
    /* R17: `ai-runs` answers `open` asynchronously, so two ticks must not interleave between a question's check and its
       run's row: one tick at a time. */
    const tick = this.#tail.then(() => this.#tick(now));
    this.#tail = tick.catch(() => {});
    return tick;
  }

  /** @param {At | undefined} now @returns {Promise<Tick>} */
  async #tick(now) {
    const at = this.#iso(now);
    /** @type {Tick} */
    const out = { at, gate: "open", opened: [], asked: [], refused: 0, considered: 0 };
    const g = this.gate();
    if (!g.open) return { ...out, gate: "closed" };
    const day = this.#day(at);
    /** @type {Map<string, string[]>} */
    const asks = new Map(/** @type {[string, string[]][]} none yet */ ([]));
    for (const w of this.#due(at)) {
      out.considered += 1;
      for (const owner of this.#ownersFor(w)) {
        const prior = this.#considered(w.question, owner, day);
        if (prior && prior.outcome === "refused") continue;
        if (this.#switchedOff(owner)) { this.#consider(w.question, owner, day, "refused", at); out.refused += 1; continue; }
        /** @type {ExploreGate | UseRefusal | AccountsRefusal | {ok: false, code: string} | null} R6's answer, or its unreadable stand-in */
        let a;
        try {
          if (!this.aiUse) throw new TypeError("question-explorer: ai-use is not in place");
          a = this.aiUse.exploreAllowed({ owner, question: w.question, at });
        }
        catch { a = { ok: false, code: "EXPLORE_ALLOWED_UNREADABLE" }; }
        if (isFields(a) && "ask" in a && a.ask === true) {
          this.#consider(w.question, owner, day, "ask", at);
          let queued = asks.get(owner);
          if (!queued) { queued = []; asks.set(owner, queued); }
          queued.push(w.question);
          continue;
        }
        if (a !== null && (a.ok === false || (isFields(a) && "code" in a && a.code)
                           || (isFields(a) && "reason" in a && a.reason))) {
          this.#consider(w.question, owner, day, "refused", at);
          out.refused += 1;
          continue;
        }
        /** @type {ExploreLabel} */
        const label = (a && isFields(a) && "label" in a && a.label) || { kind: "machine", enabled_by: owner };
        const opened = await this.#open(w, owner, label, at, day);
        if (opened.ok) { this.#consider(w.question, owner, day, "opened", at); out.opened.push(opened); break; }
        this.#consider(w.question, owner, day, "refused", at);
        out.refused += 1;
      }
    }
    for (const [owner, questions] of asks) {
      /* The Ask states the questions (`ai-use` R9's `what`, a list); ai-use attaches R10's rough cost to the item it
         answers its owners (`exploreAsksPending`). The estimate for the lot is kept here too. */
      const estimate = this.#estimate(owner, questions.length, at);
      /** @type {UseRefusal | AskMade | null} */
      let r = null;
      try {
        if (!this.aiUse) throw new TypeError("question-explorer: ai-use is not in place");
        r = this.aiUse.exploreAsk({ owner, at, what: questions });
      } catch { r = null; }
      out.asked.push({ owner, questions, estimate, ask: r });
    }
    return out;
  }

  /** R12: `ai-use` R10's estimate for `count` exploring runs on `owner`'s account, read as its owner (the member; a
   *  project's first owner; the group's first active administrator, as ai-use reads an account itself), answered here
   *  only to that account's owners (`runCost`). `"not known yet"` when it cannot say.
   *  @param {string} owner @param {number} count @param {string} at @returns {Estimate} */
  #estimate(owner, count, at) {
    /** @type {string | null} */
    let as = null;
    try {
      as = owner.startsWith("member:") ? owner
        : owner.startsWith("project:")
          ? /** @type {string | null} membership's owner ids, texts */ (this.membership.projectOwners(owner.slice(8))[0] ?? null)
          : this.membership.activeAdmins()[0] ?? null;
    } catch { as = null; }
    if (!as) return say("question-explorer.known");
    const viewer = as.startsWith("member:") || as === "admin" ? as : `member:${as}`;
    try {
      if (!this.aiUse) throw new TypeError("question-explorer: ai-use is not in place");
      /* `at` goes as it always went; `estimate` reads none of it. */
      const asked = { owner, use: EXPLORE_USE, mode: EXPLORE_MODE, count, viewer, at };
      const e = this.aiUse.estimate(asked);
      return e && e.ok !== false && e.estimate !== undefined ? e.estimate : say("question-explorer.known");
    } catch { return say("question-explorer.known"); }
  }

  /** R3, R12: open one exploring run on a question for an owner: its estimate, then the run, passing the step's place
   *  and work; `ai-runs` opens the run and then creates its system step (its R73, K2490), answering it.
   *  @param {Worth} w @param {string} owner @param {ExploreLabel} label @param {string} at @param {Day} day
   *  @returns {Promise<Opened | NotOpened>} */
  async #open(w, owner, label, at, day) {
    const estimate = this.#estimate(owner, 1, at);
    const run = `XPL-${day}-${sha256HexSync(`${w.question}|${owner}|${at}`).slice(0, 12)}`;
    /* R17: `ai-runs.open` answers asynchronously and is awaited; a run it refuses, or that it fails to open, is no run. */
    /** @type {OpenAnswer | null} */
    let opened;
    try {
      /* `use` and `enabledBy` go as they always went; ai-runs' `open` reads neither. */
      /** @type {OpenArgs & {use: string, enabledBy: ExploreLabel}} */
      const asked = { run, contextType: "inquiry", contextId: w.question,
                                        label: say("question-explorer.label.exploring_question"),
                                        mode: EXPLORE_MODE, origin: EXPLORE_ORIGIN, use: EXPLORE_USE,
                                        place: { questions: [w.question] }, work: EXPLORE_WORK,
                                        principalPlane: this.principal, principalClaude: owner, principalClaudeRef: null,
                                        enabledBy: label, skillVersion: EXPLORE_SKILL, bounds: EXPLORE_BOUNDS.map((b) => ({ bound: b.bound, allowed: b.allowed })),
                                        at, actor: null, viewer: this.principal };
      opened = await this.aiRuns.open(asked);
    } catch { opened = null; }
    /* An answer that is not an object reads no `ok` and no `step`, so it was no run, as before; on an object, a member
       not in it reads as absent, as before. */
    if (!opened || !isFields(opened) || ("ok" in opened && opened.ok === false) || !("step" in opened)
        || typeof opened.step !== "string" || !opened.step)
      return { ok: false, question: w.question, owner, refused: opened };
    const step = opened.step;
    this.sql.exec(`INSERT INTO explore_runs (run, question, owner, step, day, seen, estimate, opened_at)
                   VALUES (?,?,?,?,?,?,?,?)`, run, w.question, owner, step, day, w.seen, json({ estimate }), at);
    return { ok: true, run, question: w.question, owner, step, estimate, label };
  }

  /* ---------------------------------------------------------------- R9, R10: persons */

  /** R9, R10: a look the run's work is about to make. A look aimed at an entity of kind person (or one the registry
   *  cannot place, read as a person, fail closed) is made only when a member tied that person to the question; any
   *  other is refused `EXPLORE_PERSON_NOT_TIED`, recorded on the run, and the run goes on. A tied person past the
   *  run's 20th is refused `EXPLORE_PERSON_CAP_REACHED` and the run ends its step set aside (R8).
   *  @param {{run?: string | null, entity?: unknown, aim?: unknown, caller?: unknown, at?: At}} [args]
   *  @returns {Promise<ExploreRefusal | Looked | NotTied | CapReached>} */
  async look({ run, entity = null, aim = null, caller = null, at = null } = {}) {
    const live = this.#liveRun(run, caller);
    if (live.refusal) return live.refusal;
    const r = live.run;
    const iso = this.#iso(at);
    const e = str(entity);
    if (!e) return { ok: true, run: r.run, person: false };
    const kind = this.#kindOf(e);
    if (kind !== null && kind !== "person") return { ok: true, run: r.run, person: false };
    const q = this.#question(r.question);
    const aimed = str(aim);
    const aimText = aimed ? aimed.slice(0, 200) : null;
    if (!q || !this.#tiedPersons(q).has(e)) {
      this.sql.exec(`INSERT INTO explore_refusals (run, question, code, entity, aim, at) VALUES (?,?,?,?,?,?)`,
                    r.run, r.question, "EXPLORE_PERSON_NOT_TIED", e, aimText, iso);
      return { ...this.#refuse("EXPLORE_PERSON_NOT_TIED", "no member tied this person to the question", { run: r.run, entity: e }),
               goes_on: true };
    }
    if (this.#one(`SELECT 1 AS x FROM explore_persons WHERE run=? AND entity=?`, r.run, e))
      return { ok: true, run: r.run, person: true, persons: this.#personCount(r.run) };
    if (this.#personCount(r.run) >= EXPLORE_PERSON_CAP) {
      this.sql.exec(`INSERT INTO explore_refusals (run, question, code, entity, aim, at) VALUES (?,?,?,?,?,?)`,
                    r.run, r.question, "EXPLORE_PERSON_CAP_REACHED", e, aimText, iso);
      const ended = await this.#end(r, "set_aside", "EXPLORE_PERSON_CAP_REACHED", null, null, iso, caller);
      return { ...this.#refuse("EXPLORE_PERSON_CAP_REACHED", `the run gathered about ${EXPLORE_PERSON_CAP} persons`,
                               { run: r.run, entity: e, cap: EXPLORE_PERSON_CAP }), ended };
    }
    this.sql.exec(`INSERT INTO explore_persons (run, question, entity, at) VALUES (?,?,?,?)`, r.run, r.question, e, iso);
    return { ok: true, run: r.run, person: true, persons: this.#personCount(r.run) };
  }

  /** R10: the distinct persons a run gathered about. @param {string} run @returns {number} */
  #personCount(run) {
    return Number(/** @type {Row} this module's own `explore_persons`, counted: one row */ (this.#one(`SELECT COUNT(*) AS n FROM explore_persons WHERE run=?`, run)).n);
  }

  /** R9: the looks refused on a run, in order. @param {string | null} [run] @returns {readonly RefusalRow[]} */
  refusalsOn(run) {
    return /** @type {readonly RefusalRow[]} this module's own `explore_refusals` */ (this.#rows(`SELECT code, entity, aim, at FROM explore_refusals WHERE run=? ORDER BY rowid`, String(run ?? "")));
  }

  /* ---------------------------------------------------------------- R4: a find, gauged */

  /** The documents a find rests on, within the paying owner's sight, or null when it is not held or not seen.
   *  @param {string} kind @param {unknown} ref @param {string} owner @returns {Located | null} */
  #locate(kind, ref, owner) {
    if (kind === "capture") {
      if (typeof ref !== "string" || !HEX64.test(ref)) return null;
      const a = this.retrieval.contentAxis({ captureSha: ref, viewer: this.principal });
      if (!a || a.found === false || !a.bundle_id) return null;
      return this.#ownerSees(owner, a.bundle_id) ? { ref, bundle_id: a.bundle_id, bundle_b: null } : null;
    }
    if (kind === "content") {
      if (typeof ref !== "string" || !ref) return null;
      /** @type {Row | null | undefined} */
      let c = null;
      try { c = this.#one(`SELECT bundle_id FROM content WHERE content_id=?`, ref); } catch { c = null; }
      return c && this.#ownerSees(owner, c.bundle_id) ? { ref, bundle_id: c.bundle_id, bundle_b: null } : null;
    }
    if (kind === "connection") {
      const k = isRecord(ref) ? ref : null;
      if (!k || !HEX64.test(String(k.a ?? "")) || !HEX64.test(String(k.b ?? "")) || !str(k.entity)) return null;
      const read = this.connections.read({ captureSha: k.a, limit: 2000, viewer: this.principal });
      const rows = (read && (read.connections || read.rows)) || [];
      const row = rows.map((x) => x.connection || x).find((x) => x && x.entity_id === k.entity
        && [x.a_capture_sha, x.b_capture_sha].includes(k.a) && [x.a_capture_sha, x.b_capture_sha].includes(k.b));
      if (!row || !this.#ownerSees(owner, row.a_bundle_id) || !this.#ownerSees(owner, row.b_bundle_id)) return null;
      const [a, b] = [k.a, k.b].sort();
      return { ref: `${a}:${b}:${k.entity}`, bundle_id: row.a_bundle_id, bundle_b: row.b_bundle_id };
    }
    return null;
  }

  /** What the members of the question hold now: each drawing project's CURRENT version (`basis-versions`), and the
   *  question's projected legs (`leg-earning` R4). Stored with a find so its gauge says what it was gauged against.
   *  @param {string} question @returns {{currents: {project: string, current: unknown}[], legs: number | null}} */
  #liveBasis(question) {
    /** @type {{project: string, current: unknown}[]} */
    const currents = [];
    for (const p of this.#drawing(question).slice(0, 32)) {
      try {
        const c = this.basisVersions.currentOf(p, question, this.principal);
        /* A pointer read in every shape this module has read one in: `current`, `name`, or `version`. */
        currents.push({ project: p, current: (c && (("current" in c ? c.current : undefined)
          ?? ("name" in c ? c.name : undefined) ?? c.version)) ?? null });
      } catch { currents.push({ project: p, current: null }); }
    }
    /** @type {number | null} */
    let legs = null;
    try {
      const b = this.legEarning.basisFor(question, { limit: 1000 });
      legs = b && "legs" in b && isList(b.legs) ? b.legs.length : null;
    } catch { legs = null; }
    return { currents, legs };
  }

  /** R4: a find the run located, with the run's gauge of how it bears on the question's live basis: `supports`,
   *  `cuts_against` or `unclear`, with its account of how. Recorded with the gate's false-alarm rate and gold set (R16:
   *  on the exception, both null and `untested` the label, kept with the find), the label `machine` and the account
   *  that enabled it, under the run's step. The same find
   *  under the same run answers the first record, writing nothing. Never a grade, never a score.
   *  @param {{run?: string | null, kind?: unknown, ref?: unknown, bearing?: unknown, how?: unknown, caller?: unknown, at?: At}} [args]
   *  @returns {ExploreRefusal | FindAnswer} */
  find({ run, kind, ref, bearing, how, caller = null, at = null } = {}) {
    const live = this.#liveRun(run, caller);
    if (live.refusal) return live.refusal;
    const r = live.run;
    if (!(typeof bearing === "string" && EXPLORE_BEARINGS.includes(bearing)) || !str(how) || String(how).length > 2000)
      return this.#refuse("EXPLORE_BEARING_INVALID", `bearing one of ${EXPLORE_BEARINGS.join(", ")}, with an account of how (1–2,000 characters)`,
                          { run: r.run });
    if (!(typeof kind === "string" && EXPLORE_FIND_KINDS.includes(kind)))
      return this.#refuse("EXPLORE_FIND_UNKNOWN", `a find is one of ${EXPLORE_FIND_KINDS.join(", ")}`, { run: r.run });
    const loc = this.#locate(kind, ref, r.owner);
    if (!loc) return this.#refuse("EXPLORE_FIND_UNKNOWN", "not held, or not within the paying account's sight", { run: r.run, kind });
    const held = /** @type {{find: string} | null | undefined} this module's own `explore_finds` */ (this.#one(`SELECT find FROM explore_finds WHERE run=? AND kind=? AND ref=?`, r.run, kind, loc.ref));
    if (held) {
      /** @type {FindAnswer} */
      const again = { ...this.#findAnswer(held.find, r), already: true };
      return again;
    }
    const iso = this.#iso(at);
    const g = this.gate();
    const find = `XFD-${sha256HexSync(`${r.run}|${kind}|${loc.ref}`).slice(0, 16)}`;
    this.sql.exec(`INSERT INTO explore_finds (find, run, question, kind, ref, bundle_id, bundle_b, bearing, how,
                     false_alarm_rate, gold_set, against, untested, owner, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
                  find, r.run, r.question, kind, loc.ref, loc.bundle_id, loc.bundle_b, bearing, String(how).trim(),
                  g.false_alarm_rate, g.gold_set, json(this.#liveBasis(r.question)), json(g.untested), r.owner, iso);
    /** @type {FindAnswer} */
    const found = { ...this.#findAnswer(find, r), step: r.step, already: false };
    return found;
  }

  /** R4: a find as recorded, under its run. @param {string} find @param {RunRow} r @returns {RecordedFind} */
  #findAnswer(find, r) {
    const f = /** @type {FindRow} this module's own `explore_finds`, the find just held */ (this.#one(`SELECT * FROM explore_finds WHERE find=?`, find));
    return { ok: true, find, run: r.run, question: f.question, kind: f.kind, ref: f.ref,
             gauge: { bearing: f.bearing, how: f.how, false_alarm_rate: f.false_alarm_rate, gold_set: f.gold_set,
                      label: "machine", enabled_by: f.owner,
                      untested: /** @type {Readonly<UntestedLabel> | null} as this module stored it */ (parse(f.untested)) },
             against: /** @type {LiveBasis | null} as this module stored it */ (parse(f.against)) };
  }

  /* ---------------------------------------------------------------- R3: capture, through capture-requests only */

  /** R3: the run asks to capture an address through `capture-requests` only, the request carrying the step (its R55)
   *  and the question as its target. An address the record does not hold is refused there (its R49); this module then
   *  names that page to the members R5 reaches, who capture it, as a find of kind `page`. Its answer is
   *  capture-requests' own, unstated until capture-requests states it.
   *  @param {{run?: string | null, address?: unknown, purpose?: unknown, render?: unknown, caller?: unknown, at?: At}} [args] */
  capture({ run, address, purpose = null, render = null, caller = null, at = null } = {}) {
    const live = this.#liveRun(run, caller);
    if (live.refusal) return live.refusal;
    const r = live.run;
    if (!this.captureRequests || typeof this.captureRequests.captureRequest !== "function")
      return this.#refuse("EXPLORE_NO_RUN", "the capture door is not in place", { run: r.run });
    const asked = this.captureRequests.captureRequest(
      { run: r.run, address, target: r.question, purpose: purpose ?? say("question-explorer.exploring_question"), render, step: r.step },
      { viewer: this.principal, caller: caller ?? this.principal, ...(at ? { at } : {}) });
    if (asked && asked.ok === false && asked.code === "CAPTURE_REQUEST_ADDRESS_NOT_HELD" && typeof address === "string") {
      const iso = this.#iso(at);
      const ref = address.trim().slice(0, 2048);
      const find = `XFD-${sha256HexSync(`${r.run}|page|${ref}`).slice(0, 16)}`;
      /* R16: a page named on the exception carries the label as every find does. */
      this.sql.exec(`INSERT INTO explore_finds (find, run, question, kind, ref, bundle_id, bundle_b, bearing, how,
                       false_alarm_rate, gold_set, against, untested, owner, at)
                     VALUES (?,?,?,?,?,NULL,NULL,NULL,NULL,NULL,NULL,NULL,?,?,?) ON CONFLICT(run, kind, ref) DO NOTHING`,
                    find, r.run, r.question, "page", ref, json(this.gate().untested), r.owner, iso);
      return { ...asked, named_to_members: true, find };
    }
    return asked;
  }

  /* ---------------------------------------------------------------- R13: reading inside documents */

  /** R13: the run reads inside a held document through `run-productions` (its R24 `readPages`): a few pages at a time
   *  within the run's `pages` bound (`run-rules` R26), never a document under a "no AI" material limit on `read`
   *  (`ai-accounts` R22; run-productions asks `run-rules`' `checkPagesRead`, the one site), and says how far it read.
   *  Asked here first: the document is within the paying account's sight (R3), and no limit keeps it from `explore`.
   *  What it proposes while reading is `run-productions` R21's, under the step this answer names. Its answer is
   *  run-productions' own (`readPages`'), with the step.
   *  @param {{run?: string | null, bundleId?: unknown, from?: unknown, caller?: unknown, at?: At}} [args]
   *  @returns {ExploreRefusal | NoSuchBundle | ProductionRefusal | (PagesRead & {step: string})} */
  read({ run, bundleId, from = null, caller = null, at = null } = {}) {
    const d = this.#readable(run, bundleId, caller);
    if (d.refusal) return d.refusal;
    const { r, id } = d;
    if (!this.runProductions || typeof this.runProductions.readPages !== "function")
      return this.#refuse("EXPLORE_NO_RUN", "the reading door is not in place", { run: r.run });
    const read = this.runProductions.readPages({ run: r.run, bundleId: id, ...(from === null ? {} : { from }),
                                                 viewer: this.principal, caller: caller ?? this.principal,
                                                 ...(at ? { at } : {}) });
    return read && read.ok !== false ? { ...read, step: r.step } : read;
  }

  /** R3, R13: the run and the held document it would read or propose over: the run its caller holds, the document in
   *  the paying account's sight, and no limit keeping it from `explore`.
   *  @param {string | null | undefined} run @param {unknown} bundleId @param {unknown} caller
   *  @returns {{refusal: ExploreRefusal | NoSuchBundle, r?: undefined, id?: undefined} | {r: RunRow, id: string | null, refusal?: undefined}} */
  #readable(run, bundleId, caller) {
    const live = this.#liveRun(run, caller);
    if (live.refusal) return { refusal: live.refusal };
    const r = live.run;
    const id = str(bundleId);
    const b = id ? this.#one(`SELECT object_type, project FROM bundles WHERE bundle_id=?`, id) : null;
    if (!b || b.object_type !== "information" || !this.#ownerSees(r.owner, id))
      return { refusal: { ok: false, reason: "NO_SUCH_BUNDLE", code: "NO_SUCH_BUNDLE", target: id,
                          detail: "no held document by that id is in the paying account's sight" } };
    /* `ai-accounts` R22's one site; a call that throws is answered its R34 fail-closed refusal, never a copy. */
    /** @type {AccountsRefusal | null} */
    let k = null;
    try { k = this.aiAccounts.aiKeptAway({ project: str(b.project), use: EXPLORE_USE }); }
    catch { k = KEPT_AWAY_UNREADABLE; }
    if (k) return { refusal: this.#refuse("EXPLORE_READ_KEPT_AWAY", "a material limit keeps this document from exploring",
                                          { run: r.run, target: id, kept_away: { code: k.code ?? null, use: EXPLORE_USE } }) };
    return { r, id };
  }

  /** R13 (K2502): what the run proposes while reading a held document is `run-productions` R21's (`extractPropose`):
   *  passages and connections, each tied to its quote, labelled the system's, under the run's step, minted within its
   *  `mints` bound. Asked here first, as `read` asks; and a proposed connection to a person passes R9 and R10's gate (a
   *  person a member tied, within the run's 20), so the run gathers about no one else by proposing either. Its answer
   *  is run-productions' own (`extractPropose`'), unstated until run-productions states the `refs`, `connections` and
   *  `at` its code reads (its `ExtractProposeArgs` states lists and a text, where its code reads any value guarded).
   *  @param {{run?: string | null, bundleId?: unknown, fn?: unknown, version?: unknown, cap?: unknown, refs?: unknown,
   *           connections?: unknown, caller?: unknown, at?: At}} [args] */
  async propose({ run, bundleId, fn, version, cap = null, refs = [], connections = [], caller = null, at = null } = {}) {
    const d = this.#readable(run, bundleId, caller);
    if (d.refusal) return d.refusal;
    const { r, id } = d;
    for (const c of isList(connections) ? connections : []) {
      if (!isFields(c) || c.to_kind !== "person") continue;
      const looked = await this.look({ run: r.run, entity: c.to, aim: say("question-explorer.proposed_connection"), caller, at });
      if (looked.ok === false) return { ...looked, nothing_proposed: true };
    }
    if (!this.runProductions || typeof this.runProductions.extractPropose !== "function")
      return this.#refuse("EXPLORE_NO_RUN", "the proposing door is not in place", { run: r.run });
    /** @type {*} unstated here until run-productions' `extractPropose` states the arguments its code reads */
    const productions = this.runProductions;
    return productions.extractPropose({ run: r.run, bundleId: id, fn, version, cap, refs, connections, step: r.step,
                                                proposedBy: this.principal, viewer: this.principal,
                                                caller: caller ?? this.principal, ...(at ? { at } : {}) });
  }

  /* ---------------------------------------------------------------- R8, R12: the end */

  /** R17: the run's close through `ai-runs`, awaited, in the record's own words: a `bound` of `run-rules`' `RUN_BOUNDS`
   *  or `RUN_ENDINGS` (the one named when it is one, else `completed`: a run this module ends by its own rule, the cap or
   *  a limit, finished its work as far as it went) and a `condition` that is null or a key of `CONDITION_KINDS`. This
   *  module's own reasons (`EXPLORE_PERSON_CAP_REACHED`, a limit's text) are the step's `reason` only, never the run's
   *  condition. `ai-runs` ends the run's step at its close (its R73, `steps` R5's machine arm): `ended`, or `set_aside`
   *  with the reason. A close `ai-runs` refuses, or that fails, is carried in the answer (`closed: false`, the plane's
   *  code) and the row records that the end was not accepted (`close_refused`), the run staying open to end again; it
   *  never throws.
   *  @param {RunRow} r @param {string} end @param {string | null} reason @param {unknown} bound @param {unknown} condition
   *  @param {string} iso @param {unknown} caller @returns {Promise<Ended>} */
  async #end(r, end, reason, bound, condition, iso, caller) {
    /** @type {*} unstated here until ai-runs' `close` states the condition its code reads: its `CloseArgs` states
     *  `string | null`, and this module hands the condition `run-rules`' `checkCondition` passed, which may be no text */
    const runs = this.aiRuns;
    let closed = null;
    try {
      closed = await runs.close({ run: r.run, bound: typeof bound === "string" && runRules.checkBound(bound) === null
                                           ? bound : "completed",
                                         condition: condition ?? null, stepEnd: end, reason: reason ?? null,
                                         at: iso, actor: null, viewer: this.principal,
                                         caller: caller ?? this.principal });
    } catch { closed = null; }
    const accepted = !!closed && closed.ok !== false && closed.terminated !== false && closed.found !== false;
    if (!accepted) {
      /** @type {string | null} */
      const code = closed && typeof closed.code === "string" ? closed.code : null;
      this.sql.exec(`UPDATE explore_runs SET close_refused=? WHERE run=? AND ended IS NULL`, code ?? "NOT_ACCEPTED", r.run);
      return { run: r.run, end, reason: reason ?? null, closed: false, code, actual: null };
    }
    /** @type {JsonValue | null} R76's actual cost as ai-runs answers it, kept as JSON */
    const actual = (closed.actual ?? closed.cost) != null ? (closed.actual ?? closed.cost) : null;
    this.sql.exec(`UPDATE explore_runs SET ended=?, reason=?, closed_at=?, actual=?, close_refused=NULL WHERE run=? AND ended IS NULL`,
                  end, reason ?? null, iso, json(actual === null ? null : { actual }), r.run);
    return { run: r.run, end, reason: reason ?? null, closed: true, actual };
  }

  /** R8, R12, R17: the run's end. `ended` ends its step with every outcome undetermined; `set_aside` (a limit reached, a
   *  refusal) names its reason, and only the enabling owner is told (`stopsFor`). The close is awaited and answers
   *  `closed` only when `ai-runs` accepted it; the run's actual cost (`ai-runs` R76) is kept, answered only to the paying
   *  account's owners. An ended run answers as it ended. A `condition` outside `CONDITION_KINDS` is refused before
   *  anything is closed.
   *  @param {{run?: string | null, end?: unknown, reason?: unknown, bound?: unknown, condition?: unknown, caller?: unknown, at?: At}} [args]
   *  @returns {Promise<EndAnswer>} */
  async end({ run, end = "ended", reason = null, bound = null, condition = null, caller = null, at = null } = {}) {
    const held = typeof run === "string"
      ? /** @type {RunRow | null | undefined} this module's own `explore_runs` */ (this.#one(`SELECT * FROM explore_runs WHERE run=?`, run.trim()))
      : null;
    if (held && held.ended) return { ok: true, run: held.run, end: held.ended, reason: held.reason, already: true };
    const live = this.#liveRun(run, caller);
    if (live.refusal) return live.refusal;
    if (end !== "ended" && end !== "set_aside")
      return this.#refuse("EXPLORE_RUN_ENDED", "a run ends `ended` or `set_aside`", { run: live.run.run });
    const bad = runRules.checkCondition(condition);
    if (bad) return { ...bad, run: live.run.run };
    const given = str(reason);
    const why = end === "set_aside" ? (given ? given.slice(0, 500) : "LIMIT_REACHED") : null;
    const done = await this.#end(live.run, end, why, bound, condition, this.#iso(at), caller);
    return done.closed ? { ok: true, ...done, already: false } : { ok: false, ...done, already: false };
  }

  /** R8: the runs set aside by a limit, each told once (a stable key) to the owners of the account that enabled it
   *  only; never naming a place. For `notice-producers`. Never throws.
   *  @param {{viewer?: unknown, at?: At}} [args] @returns {{ok: true, stops: Stop[]}} */
  stopsFor({ viewer = null, at = null } = {}) {
    try {
      const rows = /** @type {readonly StopRow[]} this module's own `explore_runs` */ (this.#rows(`SELECT run, question, owner, reason, closed_at FROM explore_runs WHERE ended='set_aside'
                                ORDER BY closed_at DESC, run LIMIT 1000`));
      return { ok: true, stops: rows.filter((x) => this.#ownsAccount(viewer, x.owner))
        .map((x) => ({ key: `explore-stopped:${x.run}`, run: x.run, question: x.question, reason: x.reason, at: x.closed_at,
                       says: say("question-explorer.says.exploring_run_enabled") })) };
    } catch { return { ok: true, stops: [] }; }
  }

  /** R12: a run's estimate before and actual cost after, to the paying account's owners only; anyone else is
   *  answered as for a run that does not exist.
   *  @param {{run?: string | null, viewer?: unknown}} [args] @returns {RunCost | null} */
  runCost({ run, viewer = null } = {}) {
    const r = typeof run === "string"
      ? /** @type {RunRow | null | undefined} this module's own `explore_runs` */ (this.#one(`SELECT * FROM explore_runs WHERE run=?`, run.trim()))
      : null;
    if (!r || !this.#ownsAccount(viewer, r.owner)) return null;
    const estimate = /** @type {{estimate?: Estimate} | null} as this module stored it */ (parse(r.estimate));
    const actual = /** @type {{actual?: JsonValue} | null} as this module stored it */ (parse(r.actual));
    return { run: r.run, owner: r.owner, estimate: estimate?.estimate ?? null, actual: actual?.actual ?? null,
             ended: r.ended };
  }

  /* ---------------------------------------------------------------- R5, R7, R14: offering */

  /** Whether a find is offered to a member: the gate open, she is among the question's recipients, she may see the
   *  question and every document the find rests on.
   *  @param {FindRow} f @param {string} member @param {{recipients: Map<string, Set<string>>}} ctx @returns {boolean} */
  #offeredTo(f, member, ctx) {
    const viewer = `member:${member}`;
    let recipients = ctx.recipients.get(f.question);
    if (!recipients) { recipients = new Set(this.#recipients(f.question)); ctx.recipients.set(f.question, recipients); }
    if (!recipients.has(member)) return false;
    if (!this.membership.inSight(f.question, viewer)) return false;
    if (f.bundle_id && !this.membership.inSight(f.bundle_id, viewer)) return false;
    if (f.bundle_b && !this.membership.inSight(f.bundle_b, viewer)) return false;
    return true;
  }

  /** R5, R7, R14: for `notice-producers`: each find, once (a stable key per find and question), to each of the
   *  question's recipients who may see both the find and the question, less those she muted or accepted. Every find
   *  is the same item in the same order (newest first, then by id) whatever its bearing: nothing here orders, groups
   *  or filters by bearing (R14). Labelled the system's work, and with the label a find was gauged under on the
   *  test-instance exception (R16); which account paid is answered only to its owners (D64).
   *  While the gate is shut it answers nothing and counts nothing (R7). Never throws.
   *  @param {{viewer?: unknown, at?: At, limit?: unknown}} [args] @returns {{ok: true, finds: OfferedFind[], truncated: boolean}} */
  findsFor({ viewer = null, at = null, limit = 200 } = {}) {
    const n = Math.max(1, Math.min(1000, Math.floor(Number(limit)) || 200));
    try {
      const member = bareMember(viewer);
      if (!member || !this.gate().open) return { ok: true, finds: [], truncated: false };
      /** @type {{recipients: Map<string, Set<string>>}} */
      const ctx = { recipients: new Map(/** @type {[string, Set<string>][]} none yet */ ([])) };
      /** @type {OfferedFind[]} */
      const out = [];
      let truncated = false;
      for (const f of /** @type {readonly FindRow[]} this module's own `explore_finds` */ (this.#rows(`SELECT * FROM explore_finds ORDER BY at DESC, find LIMIT 5000`))) {
        if (this.#doored(f, member)) continue;
        if (!this.#offeredTo(f, member, ctx)) continue;
        if (out.length >= n) { truncated = true; break; }
        out.push(this.#item(f, viewer));
      }
      return { ok: true, finds: out, truncated };
    } catch { return { ok: true, finds: [], truncated: false }; }
  }

  /** Whether a member already muted or accepted a find (R6): it is then offered to her no more.
   *  @param {FindRow} f @param {string} member @returns {boolean} */
  #doored(f, member) {
    return !!this.#one(`SELECT 1 AS x FROM explore_doors WHERE find=? AND question=? AND member=?`, f.find, f.question, member);
  }

  /** R5, R14, R16: a find as a member is offered it. @param {FindRow} f @param {unknown} viewer @returns {OfferedFind} */
  #item(f, viewer) {
    /** @type {OfferedFind} */
    const item = { key: `explore-find:${f.find}:${f.question}`, find: f.find, question: f.question, kind: f.kind, ref: f.ref,
             bearing: f.bearing, how: f.how, false_alarm_rate: f.false_alarm_rate, gold_set: f.gold_set,
             untested: /** @type {Readonly<UntestedLabel> | null} as this module stored it */ (parse(f.untested)), label: "machine", by: "system", says: EXPLORE_FIND_SAYS, at: f.at };
    /* D64: which account paid, to its owners only, last as before. */
    if (this.#ownsAccount(viewer, f.owner)) item.enabled_by = f.owner;
    return item;
  }

  /* ---------------------------------------------------------------- R6: the member's doors */

  /** R6: a find offered to the member acting, not yet muted or accepted by her; else null.
   *  @param {unknown} find @param {unknown} question @param {unknown} by @returns {Offer | null} */
  #offered(find, question, by) {
    const member = bareMember(by);
    if (!member || isMachineIdentity(String(by)) || !this.gate().open) return null;
    const f = typeof find === "string"
      ? /** @type {FindRow | null | undefined} this module's own `explore_finds` */ (this.#one(`SELECT * FROM explore_finds WHERE find=? AND question=?`, find, String(question ?? "")))
      : null;
    if (!f || !this.#offeredTo(f, member, { recipients: new Map(/** @type {[string, Set<string>][]} none yet */ ([])) })) return null;
    if (this.#doored(f, member)) return null;
    return { f, member };
  }

  /** R6: the doors a find offers its member: dismiss (in a drawing project, the queue's project-scoped disposition,
   *  `queue` R27; outside every one, `findMute`), accept (`findAccept`, `record-grammar` R52's forms), hold a
   *  hypothesis (`hypotheses`), or start a step (`steps.stepCreate`). Answers null for a find not offered to her.
   *  @param {FindDoorsArgs} [args]
   *  @returns {FindDoors | null} */
  findDoors({ find, question, viewer = null } = {}) {
    const o = this.#offered(find, question, viewer);
    if (!o) return null;
    const inProject = this.#drawing(o.f.question).some((p) => this.membership.isJoinedParticipant(p, o.member));
    return { find: o.f.find, question: o.f.question, doors: [
      { door: "dismiss", by: inProject ? "the queue's dismissal, for the project (queue R27)" : "findMute" },
      { door: "accept", by: "findAccept", forms: [...ACCEPTANCE_FORMS] },
      { door: "hypothesis", by: "hypotheses" },
      { door: "step", by: "steps.stepCreate" },
    ] };
  }

  /** R6: a member accepts a find into the evidence by one act, in one of `record-grammar` R52's forms: as found, edited
   *  (her own words), or her own instead. Records the acceptance and answers the leg her own promotion would carry;
   *  writes no leg, no grade, no conclusion and no hypothesis. The acceptance record is record-grammar's `Acceptance`.
   *  @param {FindAcceptArgs} [args]
   *  @returns {ExploreRefusal | FindAccepted} */
  findAccept({ find, question, form, edit = null, by = null, at = null } = {}) {
    if (!bareMember(by) || isMachineIdentity(String(by ?? "")) || !(typeof form === "string" && ACCEPTANCE_FORMS.includes(form))
        || (form === "edited" && !str(edit)))
      return this.#refuse("EXPLORE_ACCEPT_INVALID", `a member's act, form one of ${ACCEPTANCE_FORMS.join(", ")}, an edit with \`edited\``);
    const o = this.#offered(find, question, by);
    if (!o) return this.#refuse("EXPLORE_NO_SUCH_FIND", "answered as absent", { find: find ?? null });
    const rec = acceptanceRecord({ proposal: o.f.find, form, by: String(by), at: this.#iso(at), kind: "explore-find" });
    this.sql.exec(`INSERT INTO explore_doors (find, question, member, door, record, at) VALUES (?,?,?,?,?,?)
                   ON CONFLICT(find, question, member) DO UPDATE SET door=excluded.door, record=excluded.record, at=excluded.at`,
                  o.f.find, o.f.question, o.member, "accepted", json(rec), rec.at ?? this.#iso(at));
    const target = o.f.kind === "page" ? null : o.f.bundle_id;
    const leg = form === "own_instead" || !target ? null
      : { question: o.f.question, target, ...(o.f.kind === "content" ? { content_id: o.f.ref } : {}),
          note: form === "edited" ? str(edit) : o.f.how };
    return { ok: true, find: o.f.find, question: o.f.question, accepted: rec, leg,
             route: o.f.kind === "page" ? say("question-explorer.capture_page_act")
               : say("question-explorer.promotion_question_writes"), wrote_leg: false };
  }

  /** R6: a follower outside every project drawing on the question mutes a find; within a drawing project the find is
   *  dismissed for the project by the queue (`queue` R27), not here.
   *  @param {FindMuteArgs} [args]
   *  @returns {ExploreRefusal | FindMuted} */
  findMute({ find, question, by = null, at = null } = {}) {
    const o = this.#offered(find, question, by);
    if (!o) return this.#refuse("EXPLORE_NO_SUCH_FIND", "answered as absent", { find: find ?? null });
    if (this.#drawing(o.f.question).some((p) => this.membership.isJoinedParticipant(p, o.member)))
      return this.#refuse("EXPLORE_MUTE_IN_PROJECT", "dismissed for the project by the queue", { find: o.f.find });
    this.sql.exec(`INSERT INTO explore_doors (find, question, member, door, record, at) VALUES (?,?,?,?,NULL,?)
                   ON CONFLICT(find, question, member) DO NOTHING`, o.f.find, o.f.question, o.member, "muted", this.#iso(at));
    return { ok: true, find: o.f.find, question: o.f.question, muted: true };
  }

  /* ---------------------------------------------------------------- R11: a group's own test investigations */

  /** R11: the explorer's results on this group's own test investigations (`ai-runs` R75), with their false-alarm
   *  rate, to this group's members only. Never read by the gate. Its answer is ai-runs' own; none for anyone else.
   *  @param {{viewer?: unknown}} [args]
   *  @returns {GroupTestResults | {ok: true, part: string, results: never[]} | null} */
  groupTestResults({ viewer = null } = {}) {
    const member = bareMember(viewer);
    const facts = member ? this.membership.memberFacts(member) : null;
    if (!facts || facts.status !== "active") return null;
    if (!this.aiRuns || typeof this.aiRuns.groupTestResults !== "function") return { ok: true, part: EXPLORE_TEST_PART, results: [] };
    return this.aiRuns.groupTestResults({ part: EXPLORE_TEST_PART, viewer });
  }
}

/** @type {WeakMap<QuestionExplorerHost, QuestionExplorer>} */
const instances = new WeakMap();

/** The one question-explorer instance for `host` (the Durable Object's `ctx`, with its `storage`); `deps` are read on
 *  the first call only; a provider not given is reached through its factory (`steps` since K2491, `ai-use` since
 *  K2488). At creation it creates its tables (`migrate()`, idempotent) and only then declares them to purge, as
 *  `publish-schedule`'s factory does, so a host that never calls `migrate()` reads, ticks and purges (R15).
 *  @param {QuestionExplorerHost} host @param {QuestionExplorerDeps | null} [deps] @returns {QuestionExplorer} */
export function questionExplorerOf(host, deps) {
  let p = instances.get(host);
  if (!p) {
    const d = deps || {};
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    p = new QuestionExplorer({
      storage: d.storage || host.storage, record, membership,
      aiAccounts: d.aiAccounts || aiAccountsOf(host, { record, membership }),
      connections: d.connections || connectionsOf(host),
      retrieval: d.retrieval || retrievalOf(host),
      inquiry: d.inquiry || inquiryOf(host),
      legEarning: d.legEarning || legEarningOf(host),
      basisVersions: d.basisVersions || basisVersionsOf(host),
      aiRuns: d.aiRuns || aiRunsOf(host),
      captureRequests: d.captureRequests || captureRequestsOf(host),
      runProductions: d.runProductions || runProductionsOf(host),
      steps: d.steps || stepsOf(host, { record, membership }), aiUse: d.aiUse || aiUseOf(host, { record, membership }),
      held: d.held || null, testSet: d.testSet || runRules.CIVICSMITH_TEST_SET,
      principal: d.principal || EXPLORE_PRINCIPAL, now: d.now || null,
    });
    instances.set(host, p);
    p.migrate();
    /* record-core's `declarePurge` takes a list it only iterates; it is handed the declaration's entries. */
    record.declarePurge(QUESTION_EXPLORER_MODULE, [...QUESTION_EXPLORER_TABLES]);
  }
  return p;
}
