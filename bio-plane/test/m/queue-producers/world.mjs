/* The producers' test world: record-core, membership and credentials real, over node:sqlite behind a `sql` that answers as workerd's
   does (a CURSOR, iterable once, with `toArray()` and `one()`; K316); every other provider a fake in the shape its
   requirements publish, which a test fills. The tables other modules own and this module reads by their read contracts
   (record-core R37, provenance R48, inquiry R40, connections R58, progressions R34, publication R40, R56) are their owners' own schemas
   where this module uses the owner (record-core, provenance, membership, credentials), else created here with exactly the
   contracted columns.

   `homesOf` and `optionsOf` are queue's (its R7, R12), passed in by R8; here they are the caller's side of that
   interface: a walk up basis legs and `cites` edges through the viewer's gate, in queue R7's shape, and options that
   record the subjects they were asked about. */
import { DatabaseSync } from "node:sqlite";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { PROVENANCE_SCHEMA } from "../../../src/provenance/schema.mjs";
import { membershipOf, viewerPredicate } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { projectRosterOf } from "../../../src/project-roster/index.mjs";
import { queueProducersOf } from "../../../src/queue-producers/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { tidy } from "../../../src/queue-producers/words.mjs";
import { caseDocumentFacts } from "../publication/fixtures.mjs";
import { monitoringReads } from "../monitoring/fixtures.mjs";
import { coreDue } from "../docket/fixtures.mjs";
import { homeOfEmpty, homeOfHomed, sha } from "../provenance/fixtures.mjs";

/** @import { QueueProducers, QueueProducersDeps, QueueItem, FeedAnswer, HomeSet, HomeAncestor, HomesOf, OptionsOf, ItemOption } from "../../../src/queue-producers/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership, ViewerGate } from "../../../src/membership/index.mjs" */
/** @import { Credentials, MovedServices } from "../../../src/credentials/index.mjs" */
/** @import { ProjectRoster } from "../../../src/project-roster/index.mjs" */
/** @import { ProvenanceService } from "../../../src/provenance/index.mjs" */

/* ---- the world's own kinds ---- */

/** A value as node:sqlite binds it. @typedef {string | number | bigint | null | Uint8Array} Bindable */
/** A value a column of the world's tables holds: none holds a blob. @typedef {string | number | bigint | null} Value */
/** A row a statement read, column by column. @typedef {{ readonly [column: string]: Value }} Row */
/** The cursor `sql.exec` answers, as workerd's: iterable once, `toArray()` the rows, `one()` the one row (it throws unless
 *  there is exactly one). @typedef {{ [Symbol.iterator](): Iterator<Row, undefined, undefined>, toArray(): Row[], one(): Row }} Cursor */
/** The world's SQL handle: one statement, its bindings, and the cursor over its rows. Each statement is kept in `statements`.
 *  @typedef {{ exec(query: string, ...bindings: unknown[]): Cursor }} WorldSql */
/** The Durable Object's storage over the world's database: its SQL handle, and transactions nesting as savepoints.
 *  @typedef {{ sql: WorldSql, transactionSync<T>(fn: () => T): T }} WorldStorage */
/** The host every module of the world is made on: a Durable Object's state, its storage the world's. @typedef {{ storage: WorldStorage }} Host */
/** What a statement `run` reports. @typedef {{ changes: number | bigint, lastInsertRowid: number | bigint }} RunReport */

/* ---- the stand-ins: what the module hands each provider it asks, and the reads a stand-in offers ----
   A stand-in answers in its provider's published shape, which the module checks as it reads it; its answer is stated as
   `unknown`, so a test may replace a read with any function that takes what the module hands it. */

/** A read's viewer stamp as the module hands it on (`member:<id>`, `class:<role>`), null where the read named none.
 *  @typedef {string | null} Viewer */
/** What a viewer's read is asked with. @typedef {{ viewer: Viewer }} ViewerArgs */
/** What a read at an instant is asked with (ms since the epoch). @typedef {{ now: number }} ClockArgs */
/** What a viewer's read at an instant is asked with. @typedef {{ viewer: Viewer, now: number }} ViewerClockArgs */
/** A paged read after a cursor (null for the first page). @typedef {{ after: string | null }} AfterArgs */
/** A viewer's paged read after a cursor (null for the first page). @typedef {{ after: string | null, viewer: Viewer }} PageArgs */
/** A viewer's paged read after a cursor, at most `limit` a page. @typedef {{ after: string | null, limit: number, viewer: Viewer }} LimitedPageArgs */
/** A viewer's read about one project. @typedef {{ project: string, viewer: Viewer }} ProjectArgs */
/** A paged read about one project. @typedef {{ project: string, after: string | null }} ProjectPageArgs */
/** A viewer's paged read about one project. @typedef {{ project: string, after: string | null, viewer: Viewer }} ProjectViewerPageArgs */
/** contradiction's `candidatesFor`, asked about one project. @typedef {{ on: { project: string }, after: string | null, viewer: Viewer }} CandidatesArgs */
/** bias's `uncleared`, asked through the viewer's gate (membership's `viewerPredicate`). @typedef {{ gate: ViewerGate, limit: number }} DebtArgs */
/** basis-versions' `basisVersions`, asked about one inquiry. @typedef {{ id: string, limit: number, viewer: Viewer }} VersionsArgs */
/** corpus-export's `exportLog`. @typedef {{ limit: number }} LimitArgs */
/** reevaluation's `notices`, asked for the open ones. @typedef {{ state: string, viewer: Viewer, limit: number }} NoticesArgs */
/** machinery-producers' `conditionItems` and action-producers' `actionItems`: the read's member, viewer and instant, and
 *  queue's walk and options where the read was handed them.
 *  @typedef {{ member: string | null, viewer: Viewer, now: number, homesOf?: HomesOf | undefined, optionsOf?: OptionsOf | undefined }} ProducerArgs */
/** project-roster's `projectInvitations`, after the last page's `next` when there is one. @typedef {{ viewer: Viewer, after?: string }} InvitationsArgs */
/** project-roster's `projectParticipants`. @typedef {{ projectId: string, by: string | null }} ParticipantsArgs */
/** project-roster's `projectRequests`. @typedef {{ projectId: string, by: string | null, viewer: Viewer }} RequestsArgs */
/** project-roster's `projectOwnerVotes`. @typedef {{ projectId: string, viewer: Viewer }} OwnerVotesArgs */

/** A read asked nothing. @typedef {() => unknown} BareRead */
/** A read at an instant, ms since the epoch. @typedef {(nowMs: number) => unknown} InstantRead */
/** A viewer's read. @typedef {(args: ViewerArgs) => unknown} ViewerRead */
/** A viewer's paged read. @typedef {(args: PageArgs) => unknown} PageRead */
/** A viewer's paged read at most `limit` a page. @typedef {(args: LimitedPageArgs) => unknown} LimitedPageRead */
/** A viewer's read about one project. @typedef {(args: ProjectArgs) => unknown} ProjectRead */

/** host-governor: the hosts held at an instant. @typedef {{ governorHolding: (q: ClockArgs) => unknown }} GovernorStandIn */
/** provenance: a capture's home, by its digest. @typedef {{ homeOf: (captureSha: string) => unknown }} ProvenanceStandIn */
/** capture: the live sessions at an instant (an ISO stamp). @typedef {{ liveCaptureSessions: (now: string) => unknown }} CaptureStandIn */
/** capture-requests: the captured requests, the leads, and the renders held. @typedef {{ completed: ViewerRead, leads: ViewerRead, rendersHeld: ViewerRead }} CaptureRequestsStandIn */
/** basis-versions: the projects drawing on an inquiry, a project's conclusion and its record, and an inquiry's versions.
 *  @typedef {{ projectsDrawingOn: (inquiryId: string, viewer: Viewer) => unknown,
 *    conclusionOf: (projectId: string, inquiryId: string, viewer: Viewer) => unknown,
 *    conclusionRecordOf: (projectId: string, inquiryId: string, viewer: Viewer) => unknown,
 *    basisVersions: (args: VersionsArgs) => unknown }} BasisVersionsStandIn */
/** progressions: the proposals feed at an instant. @typedef {{ proposalsFeed: InstantRead }} ProgressionsStandIn */
/** ai-runs: a run's facts. @typedef {{ runFor: (run: string, viewer: Viewer) => unknown }} AiRunsStandIn */
/** bias: the uncleared debts. @typedef {{ uncleared: (args: DebtArgs) => unknown }} BiasStandIn */
/** publication: a case edition's document facts. The reads it no longer holds (`caseTensions`, N612; `exportLog`, N483) are
 *  absent; a test may set one to see that it is never asked.
 *  @typedef {{ caseDocumentFacts: (caseId: string, edition: number, viewer: Viewer) => unknown,
 *    caseTensions?: BareRead, exportLog?: BareRead, scheduledEditions?: (args: AfterArgs) => unknown }} PublicationStandIn */
/** publish-schedule: the scheduled editions, undefined where a test took the read away (a provider that lost it, R45).
 *  @typedef {{ scheduledEditions: ((args: AfterArgs) => unknown) | undefined }} PublishScheduleStandIn */
/** case-tensions: a project's published cases' tensions. @typedef {{ caseTensions: (args: ProjectPageArgs) => unknown }} CaseTensionsStandIn */
/** corpus-export: the export log. @typedef {{ exportLog: (args: LimitArgs) => unknown }} CorpusExportStandIn */
/** reevaluation: the open notices, and the dependents of a corrected side, of a docket entry and of a cited case.
 *  @typedef {{ notices: (args: NoticesArgs) => unknown, correctedDependents: LimitedPageRead, docketDependents: LimitedPageRead,
 *    citedCaseDependents: LimitedPageRead }} ReevaluationStandIn */
/** case-import: a viewer's watches' entries. @typedef {{ watchItems: ViewerRead }} CaseImportStandIn */
/** wizard-scripts: the broken scripts, those submitted for approval, and the copies whose base moved.
 *  @typedef {{ brokenScripts: PageRead, submittedFor: PageRead, baseUpdates: PageRead }} WizardScriptsStandIn */
/** intent: a project's objective gaps. @typedef {{ gaps: ProjectRead }} IntentStandIn */
/** monitoring: its plan, the flagged documents, and the addresses eligible for the archive fallback.
 *  @typedef {{ monitoring: (args: ViewerClockArgs) => unknown, flagged: ViewerRead, archiveEligible: InstantRead }} MonitoringStandIn */
/** link-sweep: the sweeps' conditions. @typedef {{ sweepConditions: (args: ViewerClockArgs) => unknown }} LinkSweepStandIn */
/** contradiction: a project's candidates, and the notices to its members.
 *  @typedef {{ candidatesFor: (args: CandidatesArgs) => unknown, conflictNotices: (args: ProjectViewerPageArgs) => unknown }} ContradictionStandIn */
/** actions: the active profiles' combined view (its `time_zone`); and the holds only the moved producers ask, where a test sets them.
 *  @typedef {{ place: BareRead, holdsDue?: MovedRead, holdsReleased?: MovedRead }} ActionsStandIn */
/** action-producers: the Action layer's to-dos. @typedef {{ actionItems: (args: ProducerArgs) => unknown }} ActionProducersStandIn */
/** docket: a case's required core still due. @typedef {{ coreDue: ViewerRead }} DocketStandIn */
/** network-notices: a project's notices. @typedef {{ noticesOf: ProjectRead }} NetworkNoticesStandIn */
/** credentials, where a test stands in for the real one: the signing keys. @typedef {{ signerList?: BareRead }} CredentialsStandIn */
/** project-roster, where a test stands in for the real one: the reads the module asks, each as the test set it.
 *  @typedef {{ projectList?: ViewerRead, projectParticipants?: (args: ParticipantsArgs) => unknown, projectRequests?: (args: RequestsArgs) => unknown,
 *    projectInvitations?: (args: InvitationsArgs) => unknown, projectOwnerVotes?: (args: OwnerVotesArgs) => unknown }} ProjectRosterStandIn */
/** machinery-producers, where a test stands in for the real one. @typedef {{ conditionItems?: (args: ProducerArgs) => unknown }} MachineryStandIn */
/** member-roster (read through membership), where a test stands in for it: who owes an endorsement, and which expertise awaits
 *  confirmation, each asked by the read's member. @typedef {{ by: string | null }} ByArgs */
/** @typedef {{ endorsementsOwed?: (args: ByArgs) => unknown, expertiseAwaitingConfirmation?: (args: ByArgs) => unknown }} MemberRosterStandIn */

/** Every provider the producers reach but the real ones (`defaultFakes()`), each answering nothing until a test says otherwise.
 *  @typedef {{ governor: GovernorStandIn, provenance: ProvenanceStandIn, capture: CaptureStandIn, captureRequests: CaptureRequestsStandIn,
 *    basisVersions: BasisVersionsStandIn, progressions: ProgressionsStandIn, aiRuns: AiRunsStandIn, bias: BiasStandIn,
 *    publication: PublicationStandIn, publishSchedule: PublishScheduleStandIn, caseTensions: CaseTensionsStandIn,
 *    corpusExport: CorpusExportStandIn, reevaluation: ReevaluationStandIn, caseImport: CaseImportStandIn,
 *    wizardScripts: WizardScriptsStandIn, intent: IntentStandIn, monitoring: MonitoringStandIn, linkSweep: LinkSweepStandIn,
 *    contradiction: ContradictionStandIn, actions: ActionsStandIn, actionProducers: ActionProducersStandIn, docket: DocketStandIn,
 *    networkNotices: NetworkNoticesStandIn }} StandIns */
/** A read of a provider only the moved producers ask (action-producers, its R1–R12), which this module never asks itself.
 *  @typedef {(...args: never[]) => unknown} MovedRead */
/** A stand-in for a provider only the moved producers ask, by its reads. @typedef {{ readonly [read: string]: MovedRead }} MovedStandIn */
/** The stand-ins a test hands in place of a provider the world makes real or the module makes itself (credentials,
 *  project-roster, machinery-producers, member-roster), and for the providers only the moved producers ask (action-clocks,
 *  action-plans, action-holds, escalation, filing-templates, filings, local-facts, following, plan-work), each as the test passed it.
 *  @typedef {{ credentials?: CredentialsStandIn, projectRoster?: ProjectRosterStandIn, machinery?: MachineryStandIn,
 *    memberRoster?: MemberRosterStandIn, actionClocks?: MovedStandIn, actionPlans?: MovedStandIn, actionHolds?: MovedStandIn,
 *    escalation?: MovedStandIn, filingTemplates?: MovedStandIn, filings?: MovedStandIn, localFacts?: MovedStandIn,
 *    following?: MovedStandIn, planWork?: MovedStandIn }} Replacements */
/** A world's stand-ins (`w.fakes`): the defaults with a test's reads laid over them, and the replacements a test passed.
 *  @typedef {StandIns & Replacements} WorldStandIns */
/** What a test lays over the stand-ins (`world(fakes)`): for each provider, the reads it sets; and the replacements.
 *  `scheduledEditions: undefined` takes that read away.
 *  @typedef {{ governor?: { governorHolding?: (q: ClockArgs) => unknown }, provenance?: { homeOf?: (captureSha: string) => unknown },
 *    capture?: { liveCaptureSessions?: (now: string) => unknown },
 *    captureRequests?: { completed?: ViewerRead, leads?: ViewerRead, rendersHeld?: ViewerRead },
 *    basisVersions?: { projectsDrawingOn?: (inquiryId: string, viewer: Viewer) => unknown,
 *      conclusionOf?: (projectId: string, inquiryId: string, viewer: Viewer) => unknown,
 *      conclusionRecordOf?: (projectId: string, inquiryId: string, viewer: Viewer) => unknown, basisVersions?: (args: VersionsArgs) => unknown },
 *    progressions?: { proposalsFeed?: InstantRead }, aiRuns?: { runFor?: (run: string, viewer: Viewer) => unknown },
 *    bias?: { uncleared?: (args: DebtArgs) => unknown },
 *    publication?: { caseDocumentFacts?: (caseId: string, edition: number, viewer: Viewer) => unknown, caseTensions?: BareRead, exportLog?: BareRead, scheduledEditions?: (args: AfterArgs) => unknown },
 *    publishSchedule?: { scheduledEditions?: ((args: AfterArgs) => unknown) | undefined },
 *    caseTensions?: { caseTensions?: (args: ProjectPageArgs) => unknown }, corpusExport?: { exportLog?: (args: LimitArgs) => unknown },
 *    reevaluation?: { notices?: (args: NoticesArgs) => unknown, correctedDependents?: LimitedPageRead, docketDependents?: LimitedPageRead,
 *      citedCaseDependents?: LimitedPageRead },
 *    caseImport?: { watchItems?: ViewerRead }, wizardScripts?: { brokenScripts?: PageRead, submittedFor?: PageRead, baseUpdates?: PageRead },
 *    intent?: { gaps?: ProjectRead },
 *    monitoring?: { monitoring?: (args: ViewerClockArgs) => unknown, flagged?: ViewerRead, archiveEligible?: InstantRead },
 *    linkSweep?: { sweepConditions?: (args: ViewerClockArgs) => unknown },
 *    contradiction?: { candidatesFor?: (args: CandidatesArgs) => unknown, conflictNotices?: (args: ProjectViewerPageArgs) => unknown },
 *    actions?: { place?: BareRead, holdsDue?: MovedRead, holdsReleased?: MovedRead }, actionProducers?: { actionItems?: (args: ProducerArgs) => unknown }, docket?: { coreDue?: ViewerRead },
 *    networkNotices?: { noticesOf?: ProjectRead } } & Replacements} StandInsOver */

/** What a read asked queue's walk and options about: the subjects of each call, in order. @typedef {{ homes: (string | null)[][], options: (string | null)[][] }} Asked */
/** `bundle`'s options: its title (the id when absent) and its state (its type's first state when absent or null).
 *  @typedef {{ title?: string | null | undefined, state?: string | null | undefined }} BundleOpts */
/** `member`'s options. @typedef {{ role?: string | undefined, status?: string | undefined, handle?: string | null | undefined }} MemberOpts */
/** `join`'s options: whether the member owns the project, and the participant's state. @typedef {{ owner?: boolean | undefined, state?: string | undefined }} JoinOpts */
/** `signer`'s options: how the key was registered (`self` registers it by its member), its status, comment and instant.
 *  @typedef {{ origin?: string | undefined, status?: string | undefined, comment?: string | null | undefined, added?: string | undefined }} SignerOpts */
/** `read`'s options: the instant read at, and whether queue's walk and options are handed (each recorded in `asked`).
 *  @typedef {{ now?: number | undefined, homes?: boolean | undefined, options?: boolean | undefined }} ReadOpts */

/** The world `world()` makes: its database and SQL handle, the host, the real modules over it, the producers (`p`), the
 *  stand-ins, every statement the SQL handle ran, the instant, what the reads asked of queue, and the test's ways to write
 *  rows and to read.
 *  @typedef {Object} World
 *  @property {DatabaseSync} db
 *  @property {WorldSql} sql
 *  @property {Host} host
 *  @property {RecordCore} record
 *  @property {Membership} membership
 *  @property {Credentials & MovedServices} credentials
 *  @property {ProjectRoster} roster
 *  @property {QueueProducers} p
 *  @property {WorldStandIns} fakes
 *  @property {string[]} statements
 *  @property {number} now
 *  @property {Asked} asked
 *  @property {(statement: string, ...bindings: unknown[]) => RunReport} run
 *  @property {(id: string, type?: string, opts?: BundleOpts) => string} bundle a bundle of the type, by id
 *  @property {(id: string, opts?: MemberOpts) => string} member
 *  @property {(project: string, member: string, opts?: JoinOpts) => void} join
 *  @property {(key: string, member: string, opts?: SignerOpts) => void} signer
 *  @property {(project: string) => void} discoverable
 *  @property {(from: string, to: string, kind?: string) => void} cite
 *  @property {(inquiry: string, target: string, ord?: number) => void} leg
 *  @property {(member?: string | null, viewer?: string | null, opts?: ReadOpts) => FeedAnswer} read R8's read by the member and
 *    viewer (absent: the member's own stamp, or `class:admin` with no member)
 */

export { sha };

/* monitoring's reads over an empty world and over real monitors, and docket's `coreDue` (their published fixtures), made once at load */
export const MONITORING = await monitoringReads();
export const DOCKET = coreDue();
/* provenance over an empty store (its published fixture), made once on first use: no capture has a home */
/** @type {ProvenanceService | null} */
let noHomes = null;
/** provenance answering `homeOf` for each capture digest of `map` (`{sha: bundleId}`) with the bundle the real register acts homed it in (its published fixture).
 *  @param {{ [captureSha: string]: string }} [map] @returns {ProvenanceStandIn} */
export const homed = (map = {}) => { const real = homeOfHomed(map); return { homeOf: (s) => real.homeOf(s) }; };

/* publication's own answer for an edition with no document (its published fixture), made once, on first use */
/** @type {AbsentFacts | null} */
let absent = null;
/** publication's answer for an edition with no document. @typedef {{ readonly [member: string]: unknown }} AbsentFacts */
/** @returns {AbsentFacts} */
const absentFacts = () => (absent ??= caseDocumentFacts().absent);

/** The instant every world is read at, ms since the epoch. @type {number} */
export const NOW = Date.parse("2026-09-01T00:00:00Z");
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** A day `YYYY-MM-DD` as a sentence names it (R43): `date.daymonth`, or `date.daymonthyear` when `year` says the year is named.
 *  @param {string} ymd @param {boolean} [year] @returns {string} */
export const dayWord = (ymd, year = false) => {
  const parts = ymd.split("-");
  const y = Number(parts[0]), m = Number(parts[1]), d = Number(parts[2]);
  return word(year ? "date.daymonthyear" : "date.daymonth", { month: word(`date.month.${MONTHS[m - 1]}`), day: String(d), year: String(y) });
};
/** A 24-hour clock as `time.clock` writes it (DEC-335). @param {number} hour @param {number} minute @returns {string} */
export const clockWord = (hour, minute) => word("time.clock", { hour: String(hour % 12 === 0 ? 12 : hour % 12), minute: String(minute).padStart(2, "0"), ampm: word(hour < 12 ? "time.am" : "time.pm") });
/** `time.at`: a day and a clock. @param {string} ymd @param {number} hour @param {number} minute @param {boolean} [year] @returns {string} */
export const atWord = (ymd, hour, minute, year = false) => word("time.at", { date: dayWord(ymd, year), time: clockWord(hour, minute) });
/** What `summary` or `detail` should equal: the key's word with the fills, a blank fill closed up as the module closes it.
 *  @param {string} key @param {{ readonly [name: string]: unknown }} [vars] @returns {string} */
export const said = (key, vars = {}) => tidy(word(key, vars));
/** An instant (ms since the epoch) as the module stamps it, to the second. @param {number} ms @returns {string} */
export const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
/** A value bound to a statement's `?`: undefined as null, a boolean as 1 or 0, any other value SQLite binds as handed.
 *  @param {unknown} v @returns {Bindable} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "bigint" || v instanceof Uint8Array) return v;
  throw new TypeError("SQLite cannot bind this value");
};
/** A row's column read as text: a bundle id, which every row of these tables holds. @param {Bindable | undefined} v @returns {string} */
const text = (v) => { if (typeof v !== "string") throw new TypeError("a bundle id is text"); return v; };

/** A row as node:sqlite read it, a plain copy, each column checked to hold no blob (none of the world's tables holds one).
 *  @param {{ readonly [column: string]: Bindable }} r @returns {Row} */
const plain = (r) => {
  /** @type {{ [column: string]: Value }} */
  const out = {};
  for (const [k, v] of Object.entries(r)) { if (v instanceof Uint8Array) throw new TypeError("the world's tables hold no blob"); out[k] = v; }
  return out;
};

/** The rows a statement read, as workerd's cursor answers them. @param {Row[]} rows @returns {Cursor} */
function cursor(rows) {
  let used = false;
  /** @type {Cursor} */
  const it = {
    [Symbol.iterator]() { if (used) throw new Error("a cursor is iterable once"); used = true; return rows[Symbol.iterator](); },
    toArray() { return [...it]; },
    one() { const a = [...it]; if (a.length !== 1 || !a[0]) throw new Error("one(): not exactly one row"); return a[0]; },
  };
  return it;
}

/** A world of the producers, with `fakes` laid over the default stand-ins.
 *  @param {StandInsOver} [fakes] @returns {World} */
export function world(fakes = {}) {
  const db = new DatabaseSync(":memory:");
  /** @type {string[]} */
  const statements = [];
  let sp = 0;
  /** @type {WorldSql} */
  const sql = { exec(q, ...a) {
    statements.push(q);
    for (const m of q.matchAll(/(?:LIKE|GLOB)\s+'([^']*)'/gi)) if ((m[1] ?? "").length > 50) throw new Error("LIKE/GLOB over 50 bytes (K313)");
    const st = db.prepare(q);
    if (st.columns().length) return cursor(st.all(...a.map(bind)).map(plain));
    st.run(...a.map(bind)); return cursor([]);
  } };
  /** @type {WorldStorage} */
  const storage = { sql, transactionSync(fn) { const n = `sp${sp++}`; db.exec(`SAVEPOINT ${n}`);
    try { const r = fn(); db.exec(`RELEASE ${n}`); return r; } catch (e) { db.exec(`ROLLBACK TO ${n}`); db.exec(`RELEASE ${n}`); throw e; } } };
  /** @type {Host} */
  const host = { storage };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  const membership = membershipOf(host, { record });
  /* credentials registers its seam with membership at its start (credentials R16, R17) and holds the signer keys (its R8). */
  const credentials = credentialsOf(host, { record, membership });
  /* project-roster (R41, R42): real, over the same storage, so an invitation and a request are the module's own rows. */
  const roster = projectRosterOf(host, { record, membership });
  for (const t of `${RECORD_SCHEMA};${PROVENANCE_SCHEMA}`.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";")) if (t.trim()) db.exec(t);
  db.exec(`CREATE TABLE IF NOT EXISTS inquiry_basis (bundle_id TEXT, ord INTEGER, role TEXT, target_id TEXT, content_id TEXT, note TEXT);
           CREATE TABLE IF NOT EXISTS refs (bundle_id TEXT, target_id TEXT, kind TEXT);
           CREATE TABLE IF NOT EXISTS inquiry_basis_version_legs (bundle_id TEXT, name TEXT, ord INTEGER, target_id TEXT, target_type TEXT,
             role TEXT, grade TEXT, grade_axis TEXT, grade_source TEXT, ground TEXT, content_id TEXT);
           CREATE TABLE IF NOT EXISTS progression_instances (progression_key TEXT, entity_id TEXT, stage_key TEXT, capture_sha TEXT, bundle_id TEXT);
           CREATE TABLE IF NOT EXISTS case_documents (case_id TEXT NOT NULL, edition INTEGER NOT NULL, authored_at TEXT NOT NULL, sig_armored TEXT);
           CREATE TABLE IF NOT EXISTS cases (case_id TEXT PRIMARY KEY, project_id TEXT);
           CREATE TABLE IF NOT EXISTS published_cases (case_id TEXT NOT NULL, edition INTEGER NOT NULL, scope TEXT, PRIMARY KEY (case_id, edition))`);
  record.migrate();
  membership.migrate();
  credentials.migrate();
  roster.migrate();
  /* each stand-in the default with the test's reads laid over it; a real provider a test stands in for, as it passed it */
  const D = defaultFakes();
  /** @type {WorldStandIns} */
  const F = {
    governor: { ...D.governor, ...fakes.governor },
    provenance: { ...D.provenance, ...fakes.provenance },
    capture: { ...D.capture, ...fakes.capture },
    captureRequests: { ...D.captureRequests, ...fakes.captureRequests },
    basisVersions: { ...D.basisVersions, ...fakes.basisVersions },
    progressions: { ...D.progressions, ...fakes.progressions },
    aiRuns: { ...D.aiRuns, ...fakes.aiRuns },
    bias: { ...D.bias, ...fakes.bias },
    publication: { ...D.publication, ...fakes.publication },
    publishSchedule: { ...D.publishSchedule, ...fakes.publishSchedule },
    caseTensions: { ...D.caseTensions, ...fakes.caseTensions },
    corpusExport: { ...D.corpusExport, ...fakes.corpusExport },
    reevaluation: { ...D.reevaluation, ...fakes.reevaluation },
    caseImport: { ...D.caseImport, ...fakes.caseImport },
    wizardScripts: { ...D.wizardScripts, ...fakes.wizardScripts },
    intent: { ...D.intent, ...fakes.intent },
    monitoring: { ...D.monitoring, ...fakes.monitoring },
    linkSweep: { ...D.linkSweep, ...fakes.linkSweep },
    contradiction: { ...D.contradiction, ...fakes.contradiction },
    actions: { ...D.actions, ...fakes.actions },
    actionProducers: { ...D.actionProducers, ...fakes.actionProducers },
    docket: { ...D.docket, ...fakes.docket },
    networkNotices: { ...D.networkNotices, ...fakes.networkNotices },
    ...(fakes.credentials ? { credentials: { ...fakes.credentials } } : {}),
    ...(fakes.projectRoster ? { projectRoster: { ...fakes.projectRoster } } : {}),
    ...(fakes.machinery ? { machinery: { ...fakes.machinery } } : {}),
    ...(fakes.memberRoster ? { memberRoster: { ...fakes.memberRoster } } : {}),
    ...(fakes.actionClocks ? { actionClocks: { ...fakes.actionClocks } } : {}),
    ...(fakes.actionPlans ? { actionPlans: { ...fakes.actionPlans } } : {}),
    ...(fakes.actionHolds ? { actionHolds: { ...fakes.actionHolds } } : {}),
    ...(fakes.escalation ? { escalation: { ...fakes.escalation } } : {}),
    ...(fakes.filingTemplates ? { filingTemplates: { ...fakes.filingTemplates } } : {}),
    ...(fakes.filings ? { filings: { ...fakes.filings } } : {}),
    ...(fakes.localFacts ? { localFacts: { ...fakes.localFacts } } : {}),
    ...(fakes.following ? { following: { ...fakes.following } } : {}),
    ...(fakes.planWork ? { planWork: { ...fakes.planWork } } : {}),
  };
  const p = queueProducersOf(host, { record, membership, credentials, projectRoster: roster, ...providers(F) });

  /* The caller's R7 walk: every inquiry and project upward by basis legs and cites, through the viewer's gate. */
  /** @param {string | null} viewer @returns {HomesOf} */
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
          const up = text(r.bundle_id);
          if (seen.has(up)) continue;
          seen.add(up); next.push(up);
          const b = db.prepare(`SELECT b.bundle_id, b.object_type FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`).get(up, ...gate.args.map(bind));
          if (b && ["inquiry", "project"].includes(text(b.object_type))) found.push({ id: text(b.bundle_id), type: text(b.object_type), depth });
        }
      frontier = next;
    }
    found.sort((a, b) => (a.id < b.id ? -1 : 1));
    /** @type {HomeSet} */
    const set = { state: "determined", ungrouped: found.length === 0, reasons: [], depth_bound: 6, ancestors: found, of: [...subjects] };
    return set;
  };
  /** @type {Asked} */
  const asked = { homes: [], options: [] };
  /** @type {World} */
  const w = {
    db, sql, host, record, membership, credentials, roster, p, fakes: F, statements, now: NOW, asked,
    run: (s, ...a) => db.prepare(s).run(...a.map(bind)),
    bundle(id, type = "information", { title = id, state = null } = {}) {
      /** @type {{ readonly [type: string]: string }} */
      const first = { inquiry: "open", project: "active", information: "collected" };
      const st = state || (first[type] || "collected");
      db.prepare(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha)
                  VALUES (?,?,?,?,?,?,?,?)`).run(id, type, "g", title, st, iso(NOW), iso(NOW), "sha");
      return id;
    },
    member(id, { role = "member", status = "active", handle = null } = {}) {
      db.prepare(`INSERT INTO members (member_id, cover, handle, role, status, created, updated, pairing_published) VALUES (?,?,?,?,?,?,?,0)`)
        .run(id, id, handle, role, status, iso(NOW), iso(NOW));
      return id;
    },
    join(project, member, { owner = false, state = "joined" } = {}) {
      db.prepare(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated) VALUES (?,?,?,?,?,?)`)
        .run(project, member, state, owner ? 1 : 0, iso(NOW), iso(NOW));
    },
    signer(key, member, { origin = "self", status = "active", comment = null, added = iso(NOW) } = {}) {
      db.prepare(`INSERT INTO signers (key_b64, member_id, comment, status, added, origin, registered_by) VALUES (?,?,?,?,?,?,?)`)
        .run(key, member, comment, status, added, origin, origin === "self" ? member : null);
    },
    /** A project its owners set discoverable (membership R45's record, re-derived into R85's index), so an administrator
     *  outside it still sees it whole (membership R43; K2409). A project with no such act is hidden (D54). */
    discoverable(project) {
      db.prepare(`INSERT INTO project_visibility (project_id, setting, set_by, reason, at) VALUES (?,?,?,?,?)`)
        .run(project, "discoverable", "owner", null, iso(NOW));
      membership.reindexProjectSight(project);
    },
    cite(from, to, kind = "cites") { db.prepare(`INSERT INTO refs (bundle_id, target_id, kind) VALUES (?,?,?)`).run(from, to, kind); },
    leg(inquiry, target, ord = 0) { db.prepare(`INSERT INTO inquiry_basis (bundle_id, ord, role, target_id) VALUES (?,?,?,?)`).run(inquiry, ord, "supports", target); },
    /** R8's read, as queue makes it: homesOf and optionsOf closed over the viewer and identity. */
    read(member = null, viewer = member ? `member:${member}` : "class:admin", { now = NOW, homes = true, options = true } = {}) {
      const walk = homesOf(viewer);
      return p.feedItems({ member, viewer, now, identity: member ? `member:${member}` : null,
        ...(homes ? { homesOf: (/** @type {readonly (string | null)[]} */ s) => { asked.homes.push([...s]); return walk(s); } } : {}),
        ...(options ? { optionsOf: (/** @type {readonly (string | null)[]} */ s) => { asked.options.push([...s]); return s.length ? [/** @type {ItemOption} */ ({ id: "opt", on: [...s] })] : []; } } : {}) });
    },
  };
  return w;
}

/** The stand-ins as the providers the producers are made with: one relabel for every stand-in, each answering the
 *  module's reads in its provider's published shape (`deps` of `queueProducersOf` or `new QueueProducers`).
 *  @param {StandInsOver} standIns @returns {QueueProducersDeps} */
export const providers = (standIns) => /** @type {QueueProducersDeps} a stand-in for each provider it names, at the members this module asks */ (/** @type {unknown} */ (standIns));

/** Every provider the producers reach, answering nothing until a test says otherwise. @returns {StandIns} */
export function defaultFakes() {
  return {
    governor: { governorHolding: () => [] },
    provenance: { homeOf: (s) => (noHomes ??= homeOfEmpty()).homeOf(s) },
    capture: { liveCaptureSessions: () => [] },
    captureRequests: { completed: () => ({ requests: [] }), leads: () => ({ requests: [] }), rendersHeld: () => ({ requests: [] }) },
    basisVersions: { projectsDrawingOn: () => Object.assign([], { bound: 32, truncated: false }), conclusionOf: () => null,
                     conclusionRecordOf: () => ({ stance: null }), basisVersions: () => ({ ok: true, versions: [], truncated: false }) },
    progressions: { proposalsFeed: () => ({ instances: [], proposals: [], dispositions: [] }) },
    aiRuns: { runFor: () => null },
    bias: { uncleared: () => ({ debts: [], limit: 200, truncated: false }) },
    /* publication keeps R23's read; the scheduled editions are publish-schedule's (its R4, was publication R69; N823) */
    publication: { caseDocumentFacts: (c, e) => ({ ...absentFacts(), caseId: c, edition: e }) },
    publishSchedule: { scheduledEditions: () => ({ ok: true, editions: [], limit: 500, cursor: null }) },
    /* N612: a published case's tensions are case-tensions' (its R4, was publication R50) */
    caseTensions: { caseTensions: () => ({ ok: true, cases: [], limit: 200, cursor: null }) },
    corpusExport: { exportLog: () => ({ ok: true, exports: [], limit: 200, truncated: false }) },
    reevaluation: { notices: () => ({ ok: true, notices: [], limit: 1000, truncated: false }),
                    correctedDependents: () => ({ ok: true, entries: [], limit: 200, truncated: false, cursor: null }),
                    docketDependents: () => ({ ok: true, entries: [], count: 0, limit: 200, truncated: false, cursor: null }),
                    citedCaseDependents: () => ({ ok: true, entries: [], count: 0, limit: 200, truncated: false, cursor: null, wrote: false }) },
    caseImport: { watchItems: () => ({ entries: [], refused: [], unreadable: [] }) },
    wizardScripts: { brokenScripts: () => ({ ok: true, entries: [], cursor: null, truncated: false }),
                     submittedFor: () => ({ ok: true, entries: [], cursor: null, truncated: false }),
                     baseUpdates: () => ({ ok: true, entries: [], cursor: null, truncated: false }) },
    intent: { gaps: () => ({ ok: true, gaps: [] }) },
    monitoring: { monitoring: () => MONITORING.empty.monitoring,
                  flagged: () => MONITORING.empty.flagged,
                  archiveEligible: () => MONITORING.empty.archiveEligible },
    linkSweep: { sweepConditions: () => ({ ok: true, conditions: [] }) },
    contradiction: { candidatesFor: () => ({ ok: true, candidates: [], truncated: false, cursor: null }),
                     conflictNotices: () => ({ ok: true, notices: [], truncated: false, cursor: null }) },
    /* actions R12's place: the active profiles' combined view, whose `time_zone` machinery-producers reads (its R10) */
    actions: { place: () => ({ time_zone: { value: "UTC", status: "ruled", basis: "TEST" } }) },
    /* T45 (K2781 (1)): the Action layer's to-dos, action-producers' (its R13), answered through R8; a test fills it */
    actionProducers: { actionItems: () => ({ items: [], facts: {} }) },
    docket: { coreDue: () => DOCKET.unread },
    networkNotices: { noticesOf: ({ project }) => ({ ok: true, project, notices: [], sealed_weeks: [], methodVersion: 1 }) },
  };
}

/** The items of a read by id. @param {FeedAnswer} r @returns {{ [id: string]: QueueItem | undefined }} */
export const byId = (r) => Object.fromEntries((r.items || []).map((i) => [i.id, i]));
