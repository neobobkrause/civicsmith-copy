/* action-plans over the modules it uses: the real ones where it writes or reads the record (record-core, membership,
   promotion) and where it creates (actions, action-clocks: R18 and R29 create a real action and set real reminders), on
   a real SQLite database (node:sqlite) standing in for a Durable Object's storage, answering as workerd's does (a
   cursor); leg-earning, real, for the projects drawing on an inquiry (its R7, K1661: a project's `cites` reference in
   connections' `refs`, written here as connections' projection would; no citation severed); and stand-ins, in the shape of their Provides,
   for the modules whose facts the test controls: strength (`projectBar`), conformance (`determinationRead` R9, `determinationsFor` R11),
   standards (`standardRead` R5), escalation (`escalationsFor` R22, `escalationRead` R2), filings (`availableActions`
   R21) and ai-runs (`registerOpenCheck` R47, `onRunOpened` R43, `runFor` R28, `read` R19, `boundOf`/`consumeBound`
   R29); duties (R38) is the real module, built by its own test world over its real modules when a test passes it
   (`world({duties})`; `duty-starts.test.mjs`). An inquiry and a determination are real bundles in the record (so an action's legs resolve); their facts are
   the stand-ins'. Provenance is real and migrated before `actions`, as every real host builds it: actions joins its
   promotion step (through capture's reader, its R55), which reads provenance's tables. Every test drives
   `action-plans` at its interface, under the jurisdictions test profile. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { actionsOf } from "../../../src/actions/index.mjs";
import { actionClocksOf } from "../../../src/action-clocks/index.mjs";
import { actionPlansOf } from "../../../src/action-plans/index.mjs";
import { basisVersionsOf } from "../../../src/basis-versions/index.mjs";
import { legEarningOf } from "../../../src/leg-earning/index.mjs";
import { runPrincipalGate } from "../../../src/run-rules/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { escalationRead as escalationFixture } from "../escalation/fixtures.mjs";
import { actionRead as actionFixture } from "../actions/fixtures.mjs";
import { actionRegistrar } from "../retrieval/fixtures.mjs";
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { PromoteAnswer, ReopenArgs, ReopenAnswer, StepCheck, StepProjection, FactAnswer, CommittedNotice } from "../../../src/promotion/index.mjs" */
/** @import { Actions } from "../../../src/actions/index.mjs" */
/** @import { ActionClocks } from "../../../src/action-clocks/index.mjs" */
/** @import { ActionPlans, ActionPlansDeps, OptionDisposeArgs } from "../../../src/action-plans/index.mjs" */
/** @import { Duties } from "../../../src/duties/index.mjs" */
/** @import { BasisVersions } from "../../../src/basis-versions/index.mjs" */
/** @import { LegEarning } from "../../../src/leg-earning/index.mjs" */
/** @import { OpenCheckAnswer } from "../../../src/ai-runs/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). */
/** @param v */
const unstated = (v) => v;
/* A value read where the code reads a member of it: absent (null or undefined), it throws the TypeError the read itself
   would throw; present, it is handed back narrowed. No runtime change. */
/** @template T @param {T | null | undefined} v @param {string} member the member the read names @returns {T} */
export const present = (v, member) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${member}')`);
  return v;
};

/** A value a column of this storage's tables holds, as node:sqlite hands it back (no table here holds a blob).
 *  @typedef {null | number | bigint | string} StoredValue */
/** A row a statement answers, column to value. @typedef {{readonly [column: string]: StoredValue}} StoredRow */
/**
 * workerd's cursor over the rows a statement answers: iterated, or read whole (`toArray`, the rows not yet read) or as
 * its one row (`one`, which throws when there is not exactly one).
 * @typedef {{next: () => IteratorResult<StoredRow, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => StoredRow[], one: () => StoredRow}} Cursor
 */
/** The storage's SQL: one statement with its bindings, answering a cursor. @typedef {{exec: (q: string, ...args: unknown[]) => Cursor}} TestSql */
/**
 * The stand-in storage: the node:sqlite database under it (`db`) for a test's own statements, its SQL (answering a
 * cursor, as workerd's does), and a transaction as a savepoint, rolled back when `fn` throws. It is not a Durable
 * Object's state: it holds no `storage`.
 * @typedef {{db: DatabaseSync, sql: TestSql, transactionSync: <T>(fn: () => T) => T, storage?: undefined}} TestStorage
 */
/** The host stand-in: a Durable Object's state holding the storage stand-in. @typedef {{storage: TestStorage}} TestHost */
/**
 * The promotion services the world's tests ask of its promotion (its R1, R21) and that the modules it builds are handed
 * (a promotion, a fact, and the registration of a step and of a post-commit listener), as promotion states them.
 * @typedef {{promote: (pkg: unknown) => PromoteAnswer, reopen: (args?: ReopenArgs) => ReopenAnswer,
 *            fact: (name: unknown, ...args: unknown[]) => FactAnswer,
 *            registerStep: (module: unknown, step?: {check?: StepCheck | null, project?: StepProjection | null}) => unknown,
 *            onCommitted: (module: unknown, fn: ((notice: CommittedNotice) => unknown) | {} | null | undefined) => unknown}} WorldPromotion
 */
/**
 * A world this world is built on (`world({on})`): a basis-versions test world (its `world()`), whose storage answers as
 * this file's does (a cursor), with its host, clock, real record, membership, promotion and basis-versions instance.
 * @typedef {Object} OnWorld
 * @property {TestStorage} st
 * @property {TestHost} host
 * @property {{now: string}} clock
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {WorldPromotion} promotion
 * @property {BasisVersions} bv
 */
/**
 * A dependency of the plan a test may hand as null (`omit`), by its name in the plan's deps: a stand-in, or a provider
 * the world builds.
 * @typedef {"legEarning" | "basisVersions" | "strength" | "conformance" | "standards" | "escalation" | "filings" | "aiRuns"
 *   | "actions" | "clocks" | "duties"} PlanDep
 */
/**
 * What a test hands `world`: the profiles the instance records as active (null: none recorded), the stand-ins and
 * providers handed as null (`omit`, each by its dependency's name), the real duties module (a duties test world's), and
 * a basis-versions test world to build on (`on`).
 * @typedef {Object} WorldOptions
 * @property {string[] | null} [profiles]
 * @property {PlanDep[]} [omit]
 * @property {Duties} [duties]
 * @property {OnWorld} [on]
 */
/** A stamp a stand-in is asked for (absent or null: any viewer, who sees everything). @typedef {string | null | undefined} StandViewer */
/** A refusal a stand-in answers, in its module's shape. @typedef {{ok: false, reason: string}} StandRefusal */
/** One standard's outcome in a determination, as conformance R9 holds it. @typedef {{standard: string, outcome: string}} HeldOutcome */
/** One finding a determination rests on, as conformance R9 holds it: the finding's id and what the test adds. @typedef {{readonly finding?: string | null, readonly [field: string]: unknown}} HeldFinding */
/**
 * A determination as conformance's stand-in holds it (its R9 shape): its id, project, act and actor, outcomes and
 * findings, when it was made, and what superseded it.
 * @typedef {Object} HeldDetermination
 * @property {string} id
 * @property {string | undefined} project
 * @property {{id: string, actor: {role: string, body: string}}} act
 * @property {HeldOutcome[] | undefined} outcomes
 * @property {HeldFinding[]} findings
 * @property {string} at
 * @property {string | null} superseded_by
 */
/**
 * A determination as conformance's stand-in answers it to one viewer: the held one with the findings that viewer may
 * see, whether it is live, and `out_of_view` when a finding was withheld (conformance R24).
 * @typedef {HeldDetermination & {live: boolean, out_of_view?: boolean}} ShownDetermination
 */
/**
 * conformance's stand-in: `determinationRead` (its R9) and `determinationsFor` (its R11) over the held determinations,
 * by the sight of each one's project; `curesOf` (its R37) only where a test sets one.
 * @typedef {Object} ConformanceStandIn
 * @property {(args: {id: string, viewer?: StandViewer}) => StandRefusal | ({ok: true} & ShownDetermination)} determinationRead
 * @property {(args: {act?: string | null, live?: boolean | null, after?: string | null, viewer?: StandViewer}) =>
 *   {ok: true, items: ShownDetermination[], cursor: null, truncated: false}} determinationsFor
 * @property {(args: {determination: string, standard: string, viewer?: StandViewer}) => unknown} [curesOf]
 */
/** The bar strength's stand-in answers for a project: its capture and connection grades (absent: null). @typedef {{capture: string | null, connection: string | null}} HeldBar */
/** strength's stand-in: `projectBar` (Terms: `short` support), from the bars a test sets. @typedef {{projectBar: (p: string) => {declared: boolean} & HeldBar}} StrengthStandIn */
/** A standard as standards' stand-in holds it. @typedef {{superseded_by: string | null}} HeldStandard */
/** standards' stand-in: `standardRead` (its R5); `member:outsider` sees none. @typedef {{standardRead: (args: {id: string, viewer?: StandViewer}) => ({ok: true, id: string} & HeldStandard) | StandRefusal}} StandardsStandIn */
/** One step of an escalation's history, as escalation R2 answers it. @typedef {{kind: string, to: number, from?: number, at: string}} EscalationStep */
/** An escalation as escalation's stand-in holds it, under its determination. @typedef {{id: string, state: string, stage: number, history: EscalationStep[]}} HeldEscalation */
/**
 * escalation's stand-in: `escalationsFor` (its R22) by the determination's sight, and `escalationRead` (its R2) of a
 * held escalation, else escalation's own real answer for an id it holds none of.
 * @typedef {Object} EscalationStandIn
 * @property {(args: {determination: string, viewer?: StandViewer}) => StandRefusal | {ok: true, determination: string, items: {id: string, state: string, stage: number}[]}} escalationsFor
 * @property {(args: {id: string, viewer?: StandViewer}) => {ok: true, id: string, stage: number, history: EscalationStep[]} | StandRefusal} escalationRead
 */
/** filings' stand-in: `availableActions` (its R21), one complaint at tier 1. @typedef {{availableActions: (args: {determination: string}) => {ok: true, determination: string, kinds: {kind: string, tier: number}[]}}} FilingsStandIn */
/** What a registered open check is asked by ai-runs' stand-in. @typedef {{contextType: string, contextId: string | undefined, plan: unknown, actor: unknown, viewer: unknown}} CheckAsked */
/** An open check a module registers with ai-runs' stand-in (ai-runs R47): null, or a refusal. @typedef {(asked: CheckAsked) => OpenCheckAnswer} StandCheck */
/** What a run listener is told by ai-runs' stand-in (ai-runs R43). @typedef {{run: string, contextType: string, contextId: string | undefined}} RunTold */
/** A run listener a module registers with ai-runs' stand-in. @typedef {(told: RunTold) => unknown} StandListener */
/** One bound of a run: how many are allowed and how many consumed. @typedef {{allowed: number, consumed: number}} HeldBound */
/**
 * A run as ai-runs' stand-in holds it.
 * @typedef {Object} HeldRun
 * @property {string} run
 * @property {string} status
 * @property {string} mode
 * @property {string} context_type
 * @property {string | undefined} context_id
 * @property {string} principal_plane
 * @property {unknown} plan
 * @property {string | null | undefined} skill
 * @property {{[bound: string]: HeldBound}} bounds
 */
/**
 * What `open` is asked by the plan (ai-runs R46): the run, its mode, context and plan, the member's stamps, the
 * principal and skill, and the bounds it opens with.
 * @typedef {Object} OpenAsked
 * @property {string} run
 * @property {string} mode
 * @property {string} contextType
 * @property {string} contextId
 * @property {unknown} [plan]
 * @property {unknown} [actor]
 * @property {unknown} [viewer]
 * @property {string} principalPlane
 * @property {string | null} [skillVersion]
 * @property {{bound: string, allowed: number}[] | null} [bounds]
 */
/** A run as ai-runs' stand-in's `runFor` answers it (its R28). @typedef {{run: string, status: string, mode: string, context_type: string, context_id: string | undefined, principal_plane: string, principal_claude: string, plan?: unknown}} RunForAnswer */
/**
 * ai-runs' stand-in: `open` in mode `plan` (R46), the registrations of a check and a listener (R47, R43), and the
 * reads and bounds of a run (R28, R19, R29).
 * @typedef {Object} AiRunsStandIn
 * @property {(a: OpenAsked) => Promise<{run: string, started: false, code: string, check: string, translation: string, detail: null}
 *   | ({run: string, started: false} & OpenCheckAnswer) | {run: string, started: true, status: string}>} open
 * @property {(module: unknown, mode: unknown, fn: StandCheck) => {ok: true}} registerOpenCheck
 * @property {(module: unknown, fn: StandListener) => {ok: true}} onRunOpened
 * @property {(run: string, viewer: unknown) => RunForAnswer | null} runFor
 * @property {(args: {run: string}) => Promise<{found: true, session: {id: string, principal: {plane: string, skill: string | null | undefined}}} | {found: false}>} read
 * @property {(run: string, bound: string) => HeldBound | null} boundOf
 * @property {(run: string, bound: string, n: number) => null} consumeBound
 */
/** The stand-ins the plan is handed, by its dependency's name. @typedef {{strength: StrengthStandIn, conformance: ConformanceStandIn, standards: StandardsStandIn, escalation: EscalationStandIn, filings: FilingsStandIn, aiRuns: AiRunsStandIn}} Stand */
/** ai-runs' stand-in's registrations: each check with its module and mode, and each listener with its module. @typedef {{checks: {module: unknown, mode: unknown, fn: StandCheck}[], listeners: {module: unknown, fn: StandListener}[]}} Registrations */
/** The opens ai-runs' stand-in was asked (`opens`), and the code it refuses the next opens with (null: none). @typedef {{opens: OpenAsked[], refuse: string | null}} OpenControl */
/** The projects drawing on an inquiry (leg-earning R7), as the world reads them. @typedef {{projectsDrawingOn: (id: string) => unknown[]}} DrawingOn */
/** A member's role and status, as `member` writes them. @typedef {{role?: string, status?: string}} MemberOptions */
/**
 * A determination `determine` writes: its project, its outcomes, its act's id (absent: one minted) and its findings.
 * @typedef {{project?: string, outcomes?: HeldOutcome[], act?: string | null, findings?: HeldFinding[]}} DetermineArgs
 */
/**
 * A planning run `openRun` opens: its plan, project, member, principal, proposals bound, status, mode and skill.
 * @typedef {Object} OpenRunArgs
 * @property {string} [plan]
 * @property {string} [project]
 * @property {string} [actor]
 * @property {string} [principal]
 * @property {number} [proposals]
 * @property {string} [status]
 * @property {string} [mode]
 * @property {string} [skill]
 */
/**
 * The world `world` builds: the storage, the real modules over it and the plan (`ap`), the instance clock (`clock.now`,
 * which a test moves), the stand-ins and what they hold, and helpers that write the record and read it back.
 * @typedef {Object} World
 * @property {TestStorage} st
 * @property {TestHost} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {WorldPromotion} promotion
 * @property {ActionPlans} ap
 * @property {Actions} actions
 * @property {ActionClocks} clocks
 * @property {{now: string}} clock
 * @property {Stand} stand
 * @property {Map<string, HeldDetermination>} determinations
 * @property {(inquiryId: string, project: string) => Cursor} cite
 * @property {LegEarning | DrawingOn} legEarning
 * @property {Map<string, HeldBar>} bars
 * @property {Map<string, HeldStandard>} standardsHeld
 * @property {Map<string, HeldEscalation[]>} escalations
 * @property {Map<string, HeldRun>} runs
 * @property {Registrations} reg
 * @property {OpenControl} ctl
 * @property {(viewer: string, id: string) => void} hide
 * @property {(q: string, ...a: unknown[]) => StoredRow[]} rows
 * @property {(t: string) => StoredValue | undefined} count
 * @property {(id: string) => FrontMap | null} fm
 * @property {(id: string) => string | null} text
 * @property {() => {[table: string]: string}} snapshot
 * @property {(id: string, options?: MemberOptions) => void} member
 * @property {(title: string, owner: string, extra?: string[]) => string} project
 * @property {(id: string, title: string, extra: string[] | undefined, author: string) => PromoteAnswer} reviseProject
 * @property {(projectId: string, memberId: string, state?: string) => void} join
 * @property {(projects?: string[], state?: string) => string} inquiry
 * @property {(id: string, state: string) => void} setInquiryState
 * @property {(args?: DetermineArgs) => string} determine
 * @property {(id: string, by: string | null) => void} supersede
 * @property {(id: string, options?: {superseded?: boolean}) => string} standard
 * @property {(args?: OpenRunArgs) => OpenCheckAnswer | {ok: true, run: string}} openRun
 * @property {typeof runPrincipalGate} principalGate
 */
/** A matter the seeded world's plan is about: its open inquiry, or one standard's outcome of its determination. @typedef {{kind: "inquiry", inquiry: string} | {kind: "outcome", determination: string, standard: string}} SeededSubject */
/**
 * The common world `seeded` builds: P and Q, the inquiry I, the determination D, its subjects (SI, S1 to S3), and the
 * plan `opened` opens in P (`PL`, absent until then).
 * @typedef {World & {P: string, Q: string, I: string, D: string, SI: SeededSubject, S1: SeededSubject, S2: SeededSubject, S3: SeededSubject, PL?: string}} Seeded
 */

/** A binding as node:sqlite takes it; anything else is handed on for SQLite to judge (an argument handed into this
 *  storage's own `exec`). @param {unknown} v @returns {null | number | bigint | string | Uint8Array} */
const bind = (v) => /** @type {null | number | bigint | string | Uint8Array} */ (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
/** @param {StoredRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      /* a row below the length is never undefined: the rows are the objects the statement answered */
      const value = i < rows.length ? rows[i++] : undefined;
      return value !== undefined ? { done: false, value } : { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const only = rest[0];
      if (rest.length !== 1 || only === undefined) throw new Error(`Expected exactly one result, got ${rest.length}`);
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
  const sql = { exec(q, ...args) {
    const st = db.prepare(q);
    return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => /** @type {StoredRow} a row of the test's own database, none of whose tables holds a blob */ ({ ...r })) : (st.run(...args.map(bind)), []));
  } };
  return { db, sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    } };
}

/** A member's stamp as the plane writes it. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:ai";
/** The control plane's two stamps on an agent's `optionpropose` (K727): `proposer`, its label (`class:ai/<tokenId>`),
 *  and `principal`, the credential's principal and token (`<principal>/<tokenId>`), which a run it opened holds. */
export const AGENT = "class:ai/tok-1";
export const RUN_PRINCIPAL = "member:bob/tok-1";
export const NOW = "2026-10-01T12:00:00Z";
export const DAY = 86400000;
/** @param {string} iso @returns {number} */
export const ms = (iso) => Date.parse(iso);
export const OFFICE = { state: "named", kind: "office", role: "Town Clerk", body: "City of Port Ellery" };
const EMPTY = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
/** A module made on this host, its tables migrated (idempotent) before it is used.
 *  @template {{migrate: () => unknown}} M @param {M} m @returns {M} */
const migrated = (m) => { m.migrate(); return m; };

/** `on`: a basis-versions test world (its `world()`, with `st`, `host`, `record`, `membership`, `promotion` and `clock`), so the plan's
 *  host holds the real basis-versions instance and its project records (K5131: a stance is read through basis-versions' own answer).
 *  @param {WorldOptions} [options] @returns {World} */
export function world({ profiles = ["test-port-ellery"], omit = [], duties, on } = {}) {
  const st = on ? on.st : storage();
  /** @type {TestHost} */
  const host = on ? on.host : { storage: st };
  const clock = on ? on.clock : { now: NOW };
  const nowMs = () => ms(clock.now);
  /** @type {RecordCore} */
  let record;
  /** @type {Membership} */
  let membership;
  /** @type {WorldPromotion} */
  let promotion;
  if (on) ({ record, membership, promotion } = on);
  else {
    const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
    record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
    record.migrate();
    membership = membershipOf(host, { record });
    membership.migrate();
    const made = promotionOf(host, { record, membership, now: () => clock.now });
    promotion = made;
    made.registerFact("producingGroup", "instance-setup", () => "test-group");
    provenanceOf(host, { record, membership, promotion: made, now: () => clock.now }).migrate();
  }
  if (profiles) record.setSetting("jurisdiction_profiles", profiles, "test");
  /* connections' `refs` projection, as far as actions' read joins it (its R25). */
  st.db.exec(`CREATE TABLE IF NOT EXISTS refs (bundle_id TEXT, target_id TEXT, kind TEXT)`);

  /* R35: objects withheld from one viewer (`w.hide(viewer, id)`), as a sight rule narrower than membership's would: a
     membership proxy (conformance's reads.test.mjs builds one the same way) answers `inSight` false for them, and the
     stand-ins and actions' read below refuse them as their modules refuse an unseen object. */
  /** @type {Set<string>} */
  const hidden = new Set();
  /** @param {unknown} viewer @param {unknown} id */
  const hid = (viewer, id) => hidden.has(`${viewer}|${id}`);
  const sight = new Proxy(membership, { get: (t, k) => (k === "inSight"
    ? (/** @type {unknown} */ id, /** @type {unknown} */ viewer) => (hid(viewer, id) ? false : t.inSight(id, viewer))
    : typeof t[k] === "function" ? t[k].bind(t) : t[k]) });
  /** @param {string | undefined} project @param {StandViewer} viewer */
  const sees = (project, viewer) => viewer === null || viewer === undefined || membership.inSight(project, viewer);
  /* conformance's stand-in: determinations as its R9 answers them, sight by the determination's project; a finding the
     viewer may not see is withheld whole and the answer states `out_of_view: true` (its R24). */
  /** @type {Map<string, HeldDetermination>} */
  const determinations = new Map(/** @type {[string, HeldDetermination][]} none held yet */ ([]));
  /** @param {HeldDetermination} d @param {StandViewer} viewer @returns {ShownDetermination} */
  const shown = (d, viewer) => {
    const findings = (d.findings || []).filter((f) => !hid(viewer, f && f.finding));
    return { ...structuredClone(d), findings, live: !d.superseded_by,
             ...(findings.length !== (d.findings || []).length ? { out_of_view: true } : {}) };
  };
  /** @type {ConformanceStandIn} */
  const conformance = {
    determinationRead({ id, viewer }) {
      const d = determinations.get(id);
      if (!d || !sees(d.project, viewer) || hid(viewer, id)) return { ok: false, reason: "NO_SUCH_DETERMINATION" };
      return { ok: true, ...shown(d, viewer) };
    },
    determinationsFor({ act, live, after, viewer }) {
      const items = [...determinations.values()].filter((d) => sees(d.project, viewer) && !hid(viewer, d.id) && (!act || d.act.id === act)
        && (!live || !d.superseded_by) && (!after || d.id > after)).sort((a, b) => (a.id < b.id ? -1 : 1))
        .map((d) => shown(d, viewer));
      return { ok: true, items, cursor: null, truncated: false };
    },
  };
  /* R1: a project draws on an inquiry when its document cites it (leg-earning R7); `w.cite` writes the reference. */
  /** @param {string} inquiryId @param {string} project */
  const cite = (inquiryId, project) => st.sql.exec(`INSERT INTO refs (bundle_id, target_id, kind) VALUES (?, ?, 'cites')`, project, inquiryId);
  /** @type {Map<string, HeldBar>} */
  const bars = new Map(/** @type {[string, HeldBar][]} none set yet */ ([]));
  /** @type {StrengthStandIn} */
  const strength = { projectBar: (p) => ({ declared: bars.has(p), capture: bars.get(p)?.capture ?? null, connection: bars.get(p)?.connection ?? null }) };
  /** @type {Map<string, HeldStandard>} */
  const standardsHeld = new Map(/** @type {[string, HeldStandard][]} none held yet */ ([]));
  /** @type {StandardsStandIn} */
  const standards = { standardRead: ({ id, viewer }) => {
    const s = standardsHeld.get(id);
    return s && viewer !== V("outsider") ? { ok: true, id, ...s } : { ok: false, reason: "NO_SUCH_STANDARD" };
  } };
  /** @type {Map<string, HeldEscalation[]>} */
  const escalations = new Map(/** @type {[string, HeldEscalation[]][]} none held yet */ ([]));      // determination -> [{id, state, stage, history}]
  /* an id escalation holds none of: its own real answer (escalation's published fixture), the same for any id it names. */
  let realEscalation = null;
  /** @param {string} id */
  const noSuchEscalation = (id) => {
    realEscalation ??= escalationFixture();
    return realEscalation.escalation.escalationRead({ id, viewer: realEscalation.viewer });
  };
  /** @type {EscalationStandIn} */
  const escalation = {
    escalationsFor: ({ determination, viewer }) => {
      const d = determinations.get(determination);
      if (!d || !sees(d.project, viewer) || hid(viewer, determination)) return { ok: false, reason: "NO_SUCH_DETERMINATION" };
      return { ok: true, determination, items: (escalations.get(determination) || []).map((e) => ({ id: e.id, state: e.state, stage: e.stage })) };
    },
    escalationRead: ({ id }) => {
      for (const l of escalations.values()) for (const e of l) if (e.id === id) return { ok: true, id, stage: e.stage, history: e.history };
      return noSuchEscalation(id);
    },
  };
  /** @type {FilingsStandIn} */
  const filings = { availableActions: ({ determination }) => ({ ok: true, determination, kinds: [{ kind: "complaint", tier: 1 }] }) };
  /* ai-runs' stand-in. */
  /** @type {Map<string, HeldRun>} */
  const runs = new Map(/** @type {[string, HeldRun][]} none opened yet */ ([]));
  /** @type {Registrations} */
  const reg = { checks: [], listeners: [] };
  /* R51: `open`, as ai-runs' answers it for a planning run: the registered check applied, a refusal in the open's own shape
     (`{run, started: false, ...}`), else the run recorded, the listeners told, `{run, started: true}`. `ctl.opens` keeps each
     call's arguments; `ctl.refuse` makes the next opens refuse with that code (a mode not deployed). */
  /** @type {OpenControl} */
  const ctl = { opens: [], refuse: null };
  /** @type {AiRunsStandIn} */
  const aiRuns = {
    open: async (a) => {
      ctl.opens.push(structuredClone(a));
      if (ctl.refuse) return { run: a.run, started: false, code: ctl.refuse, check: "C-stub", translation: "stub", detail: null };
      const check = reg.checks.find((c) => c.mode === a.mode);
      const said = a.mode === "plan" && check
        ? check.fn({ contextType: a.contextType, contextId: a.contextId, plan: a.plan, actor: a.actor, viewer: a.viewer }) : null;
      if (said) return { run: a.run, started: false, ...said };
      runs.set(a.run, { run: a.run, status: "running", mode: a.mode, context_type: a.contextType, context_id: a.contextId,
        principal_plane: a.principalPlane, plan: a.plan, skill: a.skillVersion,
        bounds: Object.fromEntries((a.bounds || []).map((b) => [b.bound, { allowed: b.allowed, consumed: 0 }])) });
      for (const l of reg.listeners) await l.fn({ run: a.run, contextType: a.contextType, contextId: a.contextId });
      return { run: a.run, started: true, status: "running" };
    },
    registerOpenCheck: (module, mode, fn) => { reg.checks.push({ module, mode, fn }); return { ok: true }; },
    onRunOpened: (module, fn) => { reg.listeners.push({ module, fn }); return { ok: true }; },
    runFor: (run, viewer) => { const r = runs.get(run); return r && (viewer !== V("outsider")) ? { run: r.run, status: r.status, mode: r.mode,
      context_type: r.context_type, context_id: r.context_id, principal_plane: r.principal_plane, principal_claude: "acct",
      ...(r.mode === "plan" ? { plan: r.plan } : null) } : null; },
    read: async ({ run }) => { const r = runs.get(run); return r ? { found: true, session: { id: run, principal: { plane: r.principal_plane, skill: r.skill } } } : { found: false }; },
    boundOf: (run, bound) => { const r = runs.get(run); const b = r && r.bounds[bound]; return r && b ? { ...b } : null; },
    consumeBound: (run, bound, n) => { const r = present(runs.get(run), "bounds"); let b = r.bounds[bound]; if (!b) { b = { allowed: 0, consumed: 0 }; r.bounds[bound] = b; }
      st.sql.exec(`CREATE TABLE IF NOT EXISTS stub_consumed (run TEXT, n INTEGER)`); st.sql.exec(`INSERT INTO stub_consumed VALUES (?, ?)`, run, n);
      b.consumed += n; return null; },
  };
  /** @type {Stand} */
  const stand = { strength, conformance, standards, escalation, filings, aiRuns };
  /* actions, real, over the stand-in conformance; what it registers with retrieval is the test's (nothing here reads it). */
  const { retrieval: realRetrieval } = actionRegistrar();
  const actions = actionsOf(host, { record, membership, promotion, retrieval: realRetrieval, conformance: unstated(conformance),
                                    content: unstated({ captureFor: () => null }), now: nowMs });
  /* action-clocks' steps (its R16), in the shape of steps' Provides: no step stands for any entry here. Built on this
     host it would declare observation-log's tables, which the plane builds first (K2862, B6). */
  const steps = { registerDueHolder: () => ({ ok: true }), productsOf: () => ({ ok: true, steps: [] }),
                  stepsOf: () => ({ ok: true, steps: [] }), stepsWaitingOn: () => ({ ok: true, steps: [] }), step: () => null };
  const clocks = actionClocksOf(host, { record, membership, actions, conformance, steps: unstated(steps), now: nowMs });
  /* an action the viewer may not see: actions' own answer to a viewer it withholds the action from (its published fixture). */
  let realActions = null;
  /** @param {unknown} id */
  const unseenAction = (id) => { realActions ??= actionFixture(); return realActions.actions.actionRead({ id, viewer: realActions.outsider }); };
  const seenActions = new Proxy(actions, { get: (t, k) => (k === "actionRead"
    ? (/** @type {{id?: unknown, viewer?: unknown, now?: unknown} | undefined} */ a) => (hid(a && a.viewer, a && a.id) ? unseenAction(present(a, "id").id) : t.actionRead(a))
    : typeof t[k] === "function" ? t[k].bind(t) : t[k]) });
  /* leg-earning, real; of its own deps R7 reads only connections' `edgeSevered` (no citation here is severed: severing is
     leg-earning's and connections' to test), and content is not read, so neither module is built on this host. */
  const legEarning = on ? onHostLegEarning(st)
    : migrated(legEarningOf(host, { record, membership, promotion, content: unstated({}), connections: unstated({ edgeSevered: () => false }) }));
  /* basis-versions, real, for the project's stance on a question (K5131: `conclusionOf`, its R22). On a world with no basis-versions world under
     it nothing here makes a version, so the services its acts ask of inquiry, content and accepted-work are never called. */
  const basisVersions = on ? on.bv : migrated(basisVersionsOf(host, { record, membership, promotion, content: unstated({}), now: () => clock.now,
    inquiry: { earned: () => ({ earned: { capture: {} } }), legCapped: () => null, cyclePath: () => null, basisFor: () => ({ ok: true, legs: [] }) },
    acceptedWork: { acceptedLegRefusals: () => [] } }));
  /* The plan's deps, each by its name: null where the test omits it (`omit`); the stand-ins, and leg-earning's
     `projectsDrawingOn` on a basis-versions world's host, handed unstated (above); duties only where a test hands it. */
  /** The dependency `name`: null where the test omits it, else `made`.
   *  @template T @param {PlanDep} name @param {T} made @returns {T | null} */
  const unlessOmitted = (name, made) => (omit.includes(name) ? null : made);
  /** @type {ActionPlansDeps} */
  const deps = { record, membership: sight, promotion, legEarning: unlessOmitted("legEarning", unstated(legEarning)),
    basisVersions: unlessOmitted("basisVersions", basisVersions), strength: unlessOmitted("strength", unstated(strength)),
    conformance: unlessOmitted("conformance", unstated(conformance)), standards: unlessOmitted("standards", unstated(standards)),
    escalation: unlessOmitted("escalation", unstated(escalation)), filings: unlessOmitted("filings", unstated(filings)),
    aiRuns: unlessOmitted("aiRuns", unstated(aiRuns)), actions: unlessOmitted("actions", seenActions),
    clocks: unlessOmitted("clocks", clocks), now: () => clock.now };
  if (omit.includes("duties")) deps.duties = null;
  else if (duties !== undefined) deps.duties = duties;
  const ap = actionPlansOf(host, deps);

  let n = 0, nd = 0, ni = 0, nr = 0;
  /** @param {string} id @param {string} type @param {string} text @param {string} state */
  const commitBundle = (id, type, text, state) => {
    const sha = createHash("sha256").update(Buffer.from(text, "utf8")).digest("hex");
    record.transact(() => record.commit({ bundleId: id, type, title: id, project: null, snapKey: `b${++n}`, kind: "promotion",
      base: EMPTY, author: V("alice"), writer: null, operation: null,
      files: [{ path: "bundle.md", text, sha256: sha, bytes: Buffer.byteLength(text) }], state, priorState: null,
      group: "test-group", created: clock.now, lastUpdated: clock.now, criticality: null, at: clock.now }));
  };
  /** @param {string} id @returns {string | undefined} */
  const textOf = (id) => { const f = record.readFile(id, "bundle.md"); return f && "text" in f ? f.text : undefined; };
  /** @type {World} */
  const w = {
    st, host, record, membership, promotion, ap, actions, clocks, clock, stand, determinations, cite, legEarning, bars, standardsHeld,
    escalations, runs, reg, ctl,
    /** R35: withhold `id` from `viewer` (a member's stamp), as a narrower sight rule would. */
    hide(viewer, id) { hidden.add(`${viewer}|${id}`); },
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    count: (t) => st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n,
    fm: (id) => { const t = textOf(id); return t ? parseFrontmatter(t).data : null; },
    text: (id) => textOf(id) ?? null,
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out[String(name)] = JSON.stringify([...st.sql.exec(`SELECT * FROM ${name}`)]);
      return out;
    },
    member(id, { role = "member", status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role, status);
    },
    project(title, owner, extra = []) {
      const r = promotion.promote({ base: null, snapKey: `k${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title, extra) }], meta: { object_type: "project" } });
      if (!r.ok) throw new Error(`fixture project refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.bundleId;
    },
    /** A revision of a project's document with extra front-matter lines, by `author`. */
    reviseProject(id, title, extra, author) {
      const head = record.head(id);
      const f = present(record.readFile(id, "bundle.md"), "text");
      const held = present("text" in f ? f.text : undefined, "split");
      const idLine = held.split("\n").find((l) => l.startsWith("id:"));
      const text = projMd(title, extra).replace("---\n", `---\n${idLine}\n`);
      return promotion.promote({ bundleId: id, base: present(head, "bundleSha").bundleSha, snapKey: `k${++n}`, author,
        files: [{ path: "bundle.md", text }], meta: { object_type: "project" } });
    },
    join(projectId, memberId, state = "joined") {
      st.sql.exec(`INSERT OR REPLACE INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, ?, 0, 't', 't')`, projectId, memberId, state);
    },
    /** A real inquiry bundle at `state`, drawn on by `projects`. */
    inquiry(projects = [], state = "open") {
      const id = `INQ-2026-${String(++ni).padStart(4, "0")}-q`;
      commitBundle(id, "inquiry", ["---", `id: ${id}`, "object_type: inquiry", `title: "${id}"`, `current_state: ${state}`, "---", "", "## Question", "", "Why?", ""].join("\n"), state);
      for (const p of projects) cite(id, p);
      return id;
    },
    setInquiryState(id, state) { st.sql.exec(`UPDATE bundles SET current_state=? WHERE bundle_id=?`, state, id); },
    /** A determination (a real CONF- bundle; its facts conformance's stand-in's). */
    determine({ project, outcomes, act = null, findings = [] } = {}) {
      const id = `CONF-2026-${String(++nd).padStart(4, "0")}-determination`;
      commitBundle(id, "determination", ["---", `id: ${id}`, "object_type: determination", `title: "${id}"`, "current_state: recorded", "---", "", "D.", ""].join("\n"), "recorded");
      determinations.set(id, { id, project, act: { id: act ?? `ACT-2026-${String(nd).padStart(4, "0")}`, actor: { role: "Town Clerk", body: "City of Port Ellery" } },
        outcomes, findings, at: clock.now, superseded_by: null });
      return id;
    },
    supersede(id, by) { present(determinations.get(id), "superseded_by").superseded_by = by; },
    standard(id, { superseded = false } = {}) { standardsHeld.set(id, { superseded_by: superseded ? "STD-2026-9999-x" : null }); return id; },
    /** A planning run (ai-runs' stand-in), opened through the registered check and listener as `open` would. */
    openRun({ plan, project, actor = V("bob"), principal = RUN_PRINCIPAL, proposals = 20, status = "running", mode = "plan", skill = "planning@1" } = {}) {
      const run = `RUN-${++nr}`;
      const check = reg.checks.find((c) => c.mode === "plan");
      const said = mode === "plan" ? present(check, "fn").fn({ contextType: "project", contextId: project, plan, actor, viewer: actor }) : null;
      if (said) return said;
      runs.set(run, { run, status, mode, context_type: "project", context_id: project, principal_plane: principal, plan, skill,
                      bounds: { proposals: { allowed: proposals, consumed: 0 } } });
      for (const l of reg.listeners) l.fn({ run, contextType: "project", contextId: project });
      return { ok: true, run };
    },
    principalGate: runPrincipalGate,
  };
  return w;
}

/* On a basis-versions world's host (`on`), connections' tables already exist in a shape leg-earning's migration does not take, so
   leg-earning cannot be built there. R7's read is the one `projectsDrawingOn` makes over the real `refs` rows that world's connections wrote. */
/** @param {TestStorage} st @returns {DrawingOn} */
function onHostLegEarning(st) {
  return { projectsDrawingOn: (id) => [...st.sql.exec(`SELECT DISTINCT r.bundle_id AS p FROM refs r JOIN bundles b ON b.bundle_id = r.bundle_id
    WHERE r.target_id=? AND r.kind='cites' AND b.object_type='project' ORDER BY r.bundle_id`, id)].map((r) => r.p) };
}

/** A project's bundle.md, its `extra` lines joined into its front matter. @param {string} title @param {string[]} [extra] @returns {string} */
export function projMd(title, extra = []) {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
          `objective: "Find out what happened."`, ...extra, "references: []", "state_history: []", "---", "",
          "## Objective", "", "Find out.", ""].join("\n");
}

/** The common world: alice (owner) and bob joined in P; carol invited, not joined; dave a member outside it; Q a second
 *  project of dave's. An open inquiry I drawn on by P; a determination D of P, noncompliant on S1, compliant on S2,
 *  unclear on S3.
 *  @param {WorldOptions} [opts] @returns {Seeded} */
export function seeded(opts = {}) {
  const w = world(opts);
  for (const m of ["alice", "bob", "carol", "dave"]) w.member(m);
  const P = w.project("Budget watch", "alice");
  w.join(P, "bob");
  w.join(P, "carol", "invited");
  const Q = w.project("Harbour watch", "dave");
  const I = w.inquiry([P]);
  const D = w.determine({ project: P, outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" },
    { standard: "STD-2026-0002-b", outcome: "compliant" }, { standard: "STD-2026-0003-c", outcome: "unclear" }] });
  /** @type {SeededSubject} */
  const SI = { kind: "inquiry", inquiry: I };
  /** @type {SeededSubject} */
  const S1 = { kind: "outcome", determination: D, standard: "STD-2026-0001-a" };
  /** @type {SeededSubject} */
  const S2 = { kind: "outcome", determination: D, standard: "STD-2026-0002-b" };
  /** @type {SeededSubject} */
  const S3 = { kind: "outcome", determination: D, standard: "STD-2026-0003-c" };
  return Object.assign(w, { P, Q, I, D, SI, S1, S2, S3 });
}

/** Open a plan in P about `subjects` by bob; throws on refusal. @param {Seeded} w @param {SeededSubject[]} [subjects] */
export function opened(w, subjects = [w.SI, w.S1]) {
  const r = w.ap.planOpen({ project: w.P, subjects, title: "What we do about it", author: V("bob"), viewer: V("bob") });
  if (!r.ok) throw new Error(`fixture open refused: ${JSON.stringify(r).slice(0, 400)}`);
  w.PL = r.id;
  return r;
}

/** Add an option by bob; throws on refusal. @param {Seeded} w @param {{readonly [field: string]: unknown}} [fields] */
export function option(w, fields = {}) {
  const r = w.ap.optionAdd({ plan: w.PL, summary: "Write to the clerk", category: "awareness", subjects: [w.S1], author: V("bob"),
                             viewer: V("bob"), ...fields });
  if (!r.ok) throw new Error(`fixture option refused: ${JSON.stringify(r).slice(0, 400)}`);
  return r.option;
}

/** Choose options by bob; throws on refusal. @param {Seeded} w @param {unknown[]} options @param {OptionDisposeArgs} [extra] */
export function choose(w, options, extra = {}) {
  /** @type {OptionDisposeArgs} */
  const choice = { plan: w.PL, options, disposition: "chosen", author: V("bob"), viewer: V("bob") };
  const r = w.ap.optionDispose({ ...choice, ...extra });
  if (!r.ok) throw new Error(`fixture choose refused: ${JSON.stringify(r).slice(0, 400)}`);
  return r;
}

/** A member's two stamps on an act, author and viewer, with `extra` fields.
 *  @param {string} who @param {{author?: string, viewer?: string, [field: string]: unknown}} [extra]
 *  @returns {{author: string, viewer: string}} */
export const by = (who, extra = {}) => ({ author: V(who), viewer: V(who), ...extra });
/** R42: a member's reason for taking an outward step before the infraction it serves is documented. */
export const FIRST = Object.freeze({ why_first: "A deadline comes first" });
