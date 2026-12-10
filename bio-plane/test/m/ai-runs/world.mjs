/* ai-runs over the real modules it uses — record-core, membership, credentials, ai-accounts, promotion, connections, bias, observation-log,
   retrieval and contradiction — over node:sqlite (the engine a Durable Object runs), at the Durable Object's shape:
   `sql.exec` answers a cursor, never an array, and refuses a LIKE or GLOB pattern over 50 bytes (K313, K316). Each world is its own storage, so
   `aiRunsOf` answers a fresh instance. Tests drive the module at its interface; the helpers below set the record up
   through the used modules' own acts (a member enrolled, a project owned and joined, a bias set promoted and adopted). */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { aiAccountsOf } from "../../../src/ai-accounts/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { biasOf, BIAS_SCHEMA } from "../../../src/bias/index.mjs";
import { observationLogOf } from "../../../src/observation-log/index.mjs";
import { connectionsOf } from "../../../src/connections/index.mjs";
import { retrievalOf } from "../../../src/retrieval/index.mjs";
import { aiRunsOf, aiRunsOps } from "../../../src/ai-runs/index.mjs";
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Credentials, MovedServices } from "../../../src/credentials/index.mjs" */
/** @import { AiAccounts, ReferenceSet } from "../../../src/ai-accounts/index.mjs" */
/** @import { PromoteAnswer, FactFn, FactRegistered, Refusal as PromotionRefusal, StepCheck, StepProjection, Registered as StepRegistered } from "../../../src/promotion/index.mjs" */
/** @import { BiasService, Adopted } from "../../../src/bias/index.mjs" */
/** @import { AiRuns, RunsAiUse, OpenArgs, RunsDeps } from "../../../src/ai-runs/index.mjs" */
/** @import { RetrievalDeps } from "../../../src/retrieval/index.mjs" */
/** @import { MigratedSurfacing } from "../../../src/inquiry/index.mjs" */
/** @import { Steps } from "../../../src/steps/index.mjs" */

/**
 * A value a row of the world's store holds: text, a number or null (no table here holds bytes).
 * @typedef {string | number | bigint | null} WorldValue
 */
/**
 * A value the world's store binds: text, a number, bytes or null.
 * @typedef {string | number | bigint | Uint8Array | null} WorldBindValue
 */
/**
 * A row the world's store answers, its columns by name.
 * @typedef {{readonly [column: string]: WorldValue}} WorldRow
 */
/**
 * workerd's cursor as the world answers it: rows read by iterating it, or by `toArray()` (the rows not yet read) or
 * `one()` (the one row left; it throws unless exactly one is).
 * @typedef {{next(): IteratorResult<WorldRow, undefined>, [Symbol.iterator](): WorldCursor, toArray(): WorldRow[], one(): WorldRow | undefined}} WorldCursor
 */
/**
 * The world's SQL handle, at the Durable Object's shape: `exec` answers a cursor, never an array, and refuses a LIKE or
 * GLOB pattern over `WORKERD_PATTERN_CAP` bytes.
 * @typedef {{exec(q: string, ...args: unknown[]): WorldCursor}} WorldSql
 */
/**
 * The world's storage: its SQL handle and a transaction as a savepoint.
 * @typedef {{sql: WorldSql, transactionSync: <T>(fn: () => T) => T}} WorldStorage
 */
/**
 * The Durable Object's id as a test sets it (`w.ctx.id`): whether it is the id of a named store.
 * @typedef {{equals: (id: unknown) => boolean}} WorldId
 */
/**
 * The world's Durable Object state: its storage, and the id a test may set.
 * @typedef {{storage: WorldStorage, id?: WorldId}} WorldCtx
 */
/**
 * The instance bindings a test hands the world (`env`), by name; each module over the world reads its own.
 * @typedef {{readonly [binding: string]: unknown}} WorldEnv
 */
/**
 * A test set as the deploy gate reads it (run-rules R19): its id, version and matters.
 * @typedef {{readonly id: string, readonly version: number, readonly matters: readonly {readonly id: string}[]}} WorldTestSet
 */
/**
 * `world`'s options: `env` the instance bindings; `inquiry`, `steps` and `aiUse` a stand-in at that module's interface
 * where a test passes one (absent: the real module); `deployedModes` in place of run-rules' `DEPLOYED_MODES`; `zone`
 * the group's governing time zone (null: none); `testSet` the test set the deploy gate reads, and `bars` the parts
 * holding a passing record on it.
 * @typedef {Object} WorldOptions
 * @property {WorldEnv} [env]
 * @property {{migratedSurfacing?: (bundleId: unknown) => MigratedSurfacing | null} | null} [inquiry] inquiry's migration-replay reader, or a stand-in at it
 * @property {string[] | undefined} [deployedModes]
 * @property {string | null} [zone]
 * @property {unknown} [steps] a stand-in at steps' interface (its `Steps` is a class a stand-in cannot be)
 * @property {RunsAiUse} [aiUse]
 * @property {WorldTestSet} [testSet]
 * @property {readonly string[]} [bars]
 */
/**
 * promotion's instance, as the world and its tests use it: a package promoted, a fact and a step registered.
 * @typedef {Object} WorldPromotion
 * @property {(pkg: unknown) => PromoteAnswer} promote
 * @property {(name: unknown, module: unknown, fn: FactFn) => PromotionRefusal | FactRegistered} registerFact
 * @property {(module: unknown, step?: {check?: StepCheck | null, project?: StepProjection | null}) => PromotionRefusal | StepRegistered} registerStep
 */
/**
 * `w.group`'s options, its last argument where given: the members who connect no account of their own.
 * @typedef {{noAccount?: readonly string[]}} GroupOptions
 */
/**
 * `w.project`'s options: members joined, members only invited, and whether the project is discoverable.
 * @typedef {{joined?: readonly string[], invited?: readonly string[], discoverable?: boolean}} ProjectOptions
 */
/**
 * `w.lens`'s options: the scope it is adopted for and the statement's id.
 * @typedef {{scope?: string, scopeId?: string, statement?: string}} LensOptions
 */
/**
 * `w.surface`'s options: the run the creation is made under, the caller's principal and the viewer.
 * @typedef {{run?: string, caller?: string, viewer?: string}} SurfaceOptions
 */
/**
 * The ops `w.op` dispatches (`aiRunsOps`'s), by name.
 * @typedef {"airunopen" | "airuntick" | "airunclose" | "airun" | "airunlog" | "airuns" | "airunspawn" | "airunverify"} WorldOpName
 */
/**
 * The stamps the control plane puts in an op's query, by name.
 * @typedef {{readonly [stamp: string]: string}} WorldQuery
 */
/**
 * An op's body, or an open's or a usage's fields over the well-formed ones, as a caller sends them.
 * @typedef {{readonly [field: string]: unknown}} WorldBody
 */
/**
 * An op's answer, read field by field (ai-runs states no kind for its ops' answers yet).
 * @typedef {{readonly [field: string]: unknown}} WorldOpAnswer
 */
/**
 * A world: the store, the modules ai-runs uses over it, ai-runs itself (`runs`), and the steps tests take.
 * @typedef {Object} World
 * @property {DatabaseSync} db
 * @property {WorldSql} sql
 * @property {WorldCtx} ctx
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {Credentials & MovedServices} credentials
 * @property {AiAccounts} aiAccounts
 * @property {WorldPromotion} promotion
 * @property {BiasService} bias
 * @property {AiRuns} runs
 * @property {(q: string, ...a: unknown[]) => WorldRow | null} row the first row read, or null
 * @property {(q: string, ...a: unknown[]) => WorldRow[]} rows
 * @property {(t: string) => WorldValue | undefined} count a table's row count
 * @property {() => string} dump every row of this module's tables and of the observation log
 * @property {(id: string, type?: string, text?: string | null, project?: string | null) => string} bundle
 * @property {(...members: (string | GroupOptions)[]) => Promise<World>} group
 * @property {(id: string, kind?: string, secret?: string) => Promise<ReferenceSet>} account
 * @property {(id: string, token?: string) => Promise<string>} signin
 * @property {(id: string, owner: string, opts?: ProjectOptions) => string} project
 * @property {(from: string, to: string) => void} cites
 * @property {(id: string, opts?: LensOptions) => Adopted} lens
 * @property {(args?: {bundleId?: string | null}) => {ok: true, scope: string, removed: {[table: string]: number}}} purge
 * @property {(id: string, opts?: SurfaceOptions) => PromoteAnswer} surface
 * @property {(name: WorldOpName, query?: WorldQuery, body?: WorldBody | null) => WorldOpAnswer | Promise<WorldOpAnswer>} op
 */
/**
 * A bias statement, in the catalogue's grammar.
 * @typedef {{id: string, kind: string, subject: string, text: string, justification: string, citations: string[], locked: boolean}} WorldStatement
 */
/**
 * A bias set's front matter, in the catalogue's grammar.
 * @typedef {{id: string, object_type: string, title: string, current_state: string, prior_state: string | null, created: string, last_updated: string, group: string, statements: WorldStatement[]}} WorldBiasFm
 */
/**
 * An answer `agentWorker` gives: a status and a body, or "hang" (never answers) or "throw" (the network fails).
 * @typedef {{status: number, body: unknown} | "hang" | "throw"} AgentAnswer
 */
/**
 * The account a member run's dispatch carries (ai-runs R18, R79): its kind and level, the secret where one rides, the
 * run's account member and its `suggestions` switch.
 * @typedef {{kind: string, level: string, secret?: string, member: string, suggestions: boolean}} AgentRunAccount
 */
/**
 * The body ai-runs' dispatch sends `agent-worker`'s `/run` (R18): the run, its store, the segment's credential and the
 * account.
 * @typedef {{run_id: string, store: string, credential: string, account: AgentRunAccount}} AgentRunBody
 */
/**
 * One call the `agent-worker` binding took: its address, its body as JSON read, and its headers.
 * @typedef {{url: string, body: AgentRunBody, headers: {[name: string]: string}}} AgentCall
 */
/**
 * What the `agent-worker` binding is called with beside the address: ai-runs' dispatch, its body as JSON text.
 * @typedef {{readonly method?: string, readonly body: string, readonly headers?: {readonly [name: string]: string}}} AgentInit
 */
/**
 * An `agent-worker` binding that counts its calls.
 * @typedef {{calls: AgentCall[], fetch: (url: string, init: AgentInit) => Promise<Response>}} AgentWorker
 */

/** @param {unknown} s @returns {string} */
export const sha = (s) => createHash("sha256").update(Buffer.from(String(s), "utf8")).digest("hex");
/* A value bound as the store binds it: a boolean as 1 or 0, none as null; anything else as given (a value the store
   takes, as the modules over it bind them). */
/** @param {unknown} v @returns {WorldBindValue} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {WorldBindValue} as given */ (v));
/** @param {WorldSql} sql @param {string} text */
const run = (sql, text) => {
  const bare = text.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const st of bare.split(";")) if (st.trim()) sql.exec(st);
};
export const T0 = "2026-07-01T00:00:00Z";
export const INQ = "INQ-2026-0001";
export const PROJ = "PROJ-2026-0001";
/** The principals the control plane stamps: a member's session, and an organisation `ai` credential. */
export const ANN = "member:ann", BOB = "member:bob", ORG = "class:ai/tok-org";
export const TABLES = ["ai_runs", "ai_run_bounds", "inquiry_run_surfacings"];

/** A bias statement and set, in the catalogue's grammar (bias's own test world's shape). */
/** @param {string} id @returns {WorldStatement} */
const S = (id) => ({ id, kind: "scrutiny", subject: "ENT-2026-0007",
  text: `Statement ${id}: claims from this office need a second, independent record before they bear load.`,
  justification: `Why ${id} is held: the office is a party to matters this group examines.`, citations: [], locked: false });
/** @param {unknown} v @returns {string} */
const scalar = (v) => v === null ? "null" : typeof v === "string" ? JSON.stringify(v)
  : typeof v === "boolean" || typeof v === "number" ? String(v) : JSON.stringify(v);
/** @param {WorldBiasFm} fm @returns {string} */
function yaml(fm) {
  const lines = ["---"];
  for (const [k, v] of Object.entries(fm)) {
    if (Array.isArray(v) && v.length && v[0] && typeof v[0] === "object") {
      lines.push(`${k}:`);
      for (const row of v) {
        const keys = Object.entries(row);
        const first = /** @type {[string, unknown]} a statement has members */ (keys[0]);
        lines.push(`  - ${first[0]}: ${scalar(first[1])}`);
        for (const [rk, rv] of keys.slice(1)) lines.push(`    ${rk}: ${Array.isArray(rv) ? JSON.stringify(rv) : scalar(rv)}`);
      }
    } else lines.push(`${k}: ${scalar(v)}`);
  }
  lines.push("---");
  return lines.join("\n");
}
/** @param {WorldBiasFm} fm @returns {string} */
const biasMd = (fm) => [yaml(fm), "", "## Statements", "", "The lens.", "", "## Adoption", "", "Adopted.", "",
  "## What This Does Not Enforce", "", "It does NOT check whether a second source was independent.", "",
  "## Session Log", "", "## Review Notes", ""].join("\n");
/** An inquiry's bundle.md, as an assistant would create one. */
/** @param {string} id @returns {string} */
export const inquiryMd = (id) => `---\nid: ${id}\nobject_type: inquiry\ntitle: Q\ncurrent_state: open\nsurfaced_by: agent\n`
  + `created: ${T0}\nlast_updated: ${T0}\ngroup: test-group\n---\n\n## Question\n\nWhy did the fee rise?\n`;

/* workerd's cursor: rows are read by iterating it (or its `toArray()`/`one()`); `[0]` and `.length` of it are undefined. */
export const WORKERD_PATTERN_CAP = 50;
/** @param {WorldRow[]} rows @returns {WorldCursor} */
function cursor(rows) {
  let i = 0;
  /** @type {WorldCursor} */
  const c = {
    next() { return i < rows.length ? { done: false, value: /** @type {WorldRow} below the length */ (rows[i++]) } : { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      if (rest.length !== 1) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return rest[0];
    },
  };
  return c;
}

export const SEAL = "test-seal-secret-for-ai-runs";
/** A sentinel sign-in token held for a member (ai-accounts R19: 20 to 2,000 characters). */
/** @param {string} id @returns {string} */
export const SIGNIN_TOKEN = (id) => `sk-ant-oat01-sentinel-signin-token-of-${id}`;

/** A test set standing in for Civicsmith's (run-rules R19's `CIVICSMITH_TEST_SET`, v1 empty until N829), with one
 *  matter, so a part's bar can be held here (ai-runs' `deps.testSet`, a module test's alone). */
export const TEST_SET = Object.freeze({ id: "world-set", version: 1, matters: Object.freeze([{ id: "m1" }]) });
/** The parts a world holds a passing bar for unless told otherwise (`bars`). */
export const BAR_PARTS = Object.freeze(["check", "investigate", "extract", "plan", "explore"]);

/* `steps` and `aiUse`: a stand-in at the module's interface where a test passes one; else the real module through its
   factory on this world's storage. `testSet` and `bars`: the test set the deploy gate reads and the parts holding a
   passing record on it (B6: run-rules R19's test bar); `bars: []` holds none. */
/** @param {WorldOptions} [opts] @returns {World} */
export function world({ env = {}, inquiry = undefined, deployedModes = undefined, zone = null, steps = undefined,
                        aiUse = undefined, testSet = TEST_SET, bars = BAR_PARTS } = {}) {
  const db = new DatabaseSync(":memory:");
  /** @type {WorldSql} */
  const sql = { exec(q, ...args) {
    const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => /** @type {string} group 1 always takes part */ (m[1]).replace(/''/g, "'"));
    const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
    if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP)) throw new Error("LIKE or GLOB pattern too complex");
    const st = db.prepare(q);
    return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => /** @type {WorldRow} no table here holds bytes */ ({ ...r })) : (st.run(...args.map(bind)), []));
  } };
  let n = 0;
  /** @type {WorldStorage} */
  const storage = { sql, transactionSync(fn) {
    const sp = `sp${n++}`;
    db.exec(`SAVEPOINT ${sp}`);
    try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
    catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
  } };
  run(sql, RECORD_SCHEMA);
  run(sql, BIAS_SCHEMA);
  /** @type {WorldCtx} */
  const ctx = { storage };
  const record = recordOf(ctx); record.migrate();
  const membership = membershipOf(ctx, { record }); membership.migrate();
  /* credentials (K789): the founder's claim, members' passwords and the AI credentials R18 reads are its (its R1–R15). */
  const credentials = credentialsOf(ctx, { record, membership, sealSecret: SEAL }); credentials.migrate();
  /* ai-accounts (T48; N996 §5): the accounts an act is served by, their switches and keep-away, which ai-runs reads (its
     R18, R52, R79); made by credentials' factory with the seal secret (ai-accounts R32), the one instance on this storage.
     The world sets accounts up through its own acts, never credentials' transitional delegates (credentials R72). */
  const aiAccounts = aiAccountsOf(ctx);
  const promotion = promotionOf(ctx, { record, membership });
  /* each fact by the module that registers it in the plane, answering as an empty record does */
  for (const [f, m, v] of [["producingGroup", "instance-setup", "test-group"], ["citedBy", "connections", []], ["caseMember", "publication", false]])
    promotion.registerFact(f, m, () => v);
  /* provenance's `register` (its read contract), which a promotion's steps read: empty here, as a record with no
     registered capture holds it. provenance is not among this module's uses, so the table stands alone. */
  sql.exec(`CREATE TABLE IF NOT EXISTS register (bundle_id TEXT, capture_sha TEXT, registered TEXT, authored INTEGER NOT NULL DEFAULT 0)`);
  /* leg-earning's `inquiry_basis` and content's `content`, which R85 reads for a run's subjects: neither is among this module's
     uses, so the tables stand alone with the columns read (as `register` above). */
  sql.exec(`CREATE TABLE IF NOT EXISTS inquiry_basis (bundle_id TEXT NOT NULL, ord INTEGER NOT NULL, target_id TEXT NOT NULL, content_id TEXT, PRIMARY KEY (bundle_id, ord))`);
  sql.exec(`CREATE TABLE IF NOT EXISTS content (content_id TEXT PRIMARY KEY, extent_kind TEXT NOT NULL, ref TEXT NOT NULL)`);
  observationLogOf(ctx, { extraction: null, provenance: null }).migrate();
  connectionsOf(ctx, { env }).migrate();
  const bias = biasOf(ctx, { env });
  /* `zone`: the group's governing time zone as retrieval answers it (its R69), from an active profile's `time_zone`. */
  if (zone) record.setSetting("jurisdiction_profiles", ["zone-profile"], "admin");
  /* a stand-in combination naming the zone alone, where jurisdictions' View states a whole profile: retrieval reads only
     the zone of it here */
  retrievalOf(ctx, zone ? /** @type {RetrievalDeps} a stand-in view of the zone alone (R16: a place) */ (/** @type {unknown} */
    ({ combine: () => ({ ok: true, view: { time_zone: { value: zone } } }), localFacts: null })) : undefined).migrate();
  /** @type {RunsDeps} */
  const modesDep = deployedModes ? { deployedModes } : {};
  /** @type {RunsDeps} */
  const aiUseDep = aiUse ? { aiUse } : {};
  /* absent, no member at all: the source reads `deps.inquiry` alone (`|| inquiryOf`), so absent and undefined are one */
  /** @type {RunsDeps} */
  const inquiryDep = inquiry === undefined ? {} : { inquiry };
  /* a test's stand-in at steps' interface, where RunsDeps states steps' class (R16: a place, until a kind of the members
     ai-runs calls is stated) */
  /** @type {RunsDeps} */
  const stepsDep = steps ? { steps: /** @type {Steps} a stand-in at steps' interface */ (steps) } : {};
  const runs = aiRunsOf(ctx, env, { ...inquiryDep, ...modesDep, ...stepsDep, ...aiUseDep, testSet });
  runs.migrate();
  for (const part of bars)
    runs.testBarRecord({ part, set: testSet.id, set_version: testSet.version, false_alarm_rate: 0, passed: true,
                         graded_by: "harness", at: T0 });
  let k = 0;
  /** @type {World} */
  const w = {
    db, sql, ctx, record, membership, credentials, aiAccounts, promotion, bias, runs,
    row: (q, ...a) => [...sql.exec(q, ...a)][0] ?? null, rows: (q, ...a) => [...sql.exec(q, ...a)],
    count: (t) => /** @type {WorldRow} count(*) answers one row */ ([...sql.exec(`SELECT count(*) AS n FROM ${t}`)][0]).n,
    /** Every row of this module's tables and of the observation log, for "nothing was written". */
    dump: () => [...TABLES, "observation_log"].map((t) => JSON.stringify([...sql.exec(`SELECT * FROM ${t} ORDER BY rowid`)])).join("\n"),
    /** A bundle of a type, committed through record-core (a context for a run). */
    bundle(id, type = "inquiry", text = null, project = null) {
      const t = text ?? `---\nid: ${id}\n---\n`;
      record.transact(() => record.commit({ bundleId: id, type, title: id, project, snapKey: `c${k++}`, kind: "promotion",
        base: sha(""), author: "x", writer: null, operation: null, files: [{ path: "bundle.md", text: t, sha256: sha(t), bytes: t.length }],
        state: type === "project" ? "forming" : "open", priorState: null, group: "test-group", created: T0, lastUpdated: T0,
        criticality: null, at: T0 }));
      if (type === "project") membership.reindexProjectSight(id);
      return id;
    },
    /* Members: the founder claims (viewer `admin`), a second administrator, then members enrolled to active, each
       connecting their own account by their own act (ai-accounts R1), unless listed in `noAccount`. */
    async group(...members) {
      const last = members[members.length - 1];
      /** @type {GroupOptions} */
      const opts = members.length && typeof last === "object" ? (members.pop(), last) : {};
      const names = /** @type {string[]} the options taken off, names remain */ (members);
      await credentials.claim({ password: "founder-passphrase-1", tokenFp: "fp-1" });
      /** @type {[string, string][]} */
      const roles = [["second", "admin"], ...names.map(/** @returns {[string, string]} */ (m) => [m, "member"])];
      for (const [id, role] of roles) {
        const a = await membership.memberAdd({ memberId: id, cover: `cover of ${id}`, role, capabilities: null, by: "admin" });
        if (!a.ok) throw new Error(`memberAdd ${id}: ${JSON.stringify(a)}`);
        await membership.enroll({ invite: a.invite, handle: id, password: `${id}-passphrase-x` });
        if (!(opts.noAccount || []).includes(id)) await w.account(id);
      }
      return w;
    },
    /** A member connects their own account (ai-accounts R1): an API key unless `kind` says otherwise. */
    async account(id, kind = "apikey", secret = `secret-of-${id}`) {
      const r = await aiAccounts.accountReferenceSet({ member: `member:${id}`, kind, secret, by: `member:${id}` });
      if (!r.ok) throw new Error(`account ${id}: ${JSON.stringify(r)}`);
      return r;
    },
    /** (ai-accounts R18, R19; T47) A member's own sign-in, connected and its token held (sealed, `subscriptionTokenHold`). */
    async signin(id, token = SIGNIN_TOKEN(id)) {
      const c = aiAccounts.subscriptionConnected({ member: `member:${id}` });
      if (!c.ok) throw new Error(`signin ${id}: ${JSON.stringify(c)}`);
      const h = await aiAccounts.subscriptionTokenHold({ member: `member:${id}`, token });
      if (!h.ok) throw new Error(`signin hold ${id}: ${JSON.stringify(h)}`);
      return token;
    },
    /** A project owned by `owner`, with `joined` members joined and `invited` ones only invited. */
    project(id, owner, { joined = [], invited = [], discoverable = false } = {}) {
      w.bundle(id, "project");
      membership.projectClaimOwner({ projectId: id, memberId: owner });
      for (const m of [...joined, ...invited]) membership.projectInvite({ projectId: id, handle: m, by: owner });
      for (const m of joined) membership.projectJoin({ projectId: id, by: m });
      if (discoverable) membership.projectVisibilitySet({ projectId: id, setting: "discoverable", by: owner, reason: "open" });
      membership.reindexProjectSight(id);
      return id;
    },
    /** A `cites` edge from `from` to `to` (connections' projection of `references[]`). */
    cites(from, to) { sql.exec(`INSERT OR REPLACE INTO refs (bundle_id, target_id, kind) VALUES (?, ?, 'cites')`, from, to); },
    /** A bias set promoted to `adopted` and adopted for `scope` by the founder, putting a lens in force. */
    lens(id, { scope = "instance", scopeId = "", statement = "s1" } = {}) {
      /** @type {string | null} */
      let prior = null;
      /** @type {PromoteAnswer} */
      let r;
      for (const st of ["draft", "proposed", "adopted"]) {
        const head = record.head(id);
        const fm = { id, object_type: "bias", title: `Lens ${id}`, current_state: st, prior_state: prior, created: T0,
                     last_updated: T0, group: "test-group", statements: [S(statement)] };
        r = promotion.promote({ bundleId: id, base: head ? head.bundleSha : null, snapKey: `b${k++}`, author: "member:ann",
                                files: [{ path: "bundle.md", text: biasMd(fm) }], meta: {} });
        if (!r.ok) throw new Error(`bias ${id} ${st}: ${JSON.stringify(r)}`);
        prior = st;
      }
      /* bias R11 (DEC-88): the adopter's words on why this lens is adopted. */
      const a = bias.biasAdopt({ bundleId: id, scope, scopeId, author: "admin", identity: "member:admin", viewer: "admin",
                                 reason: `The group reads evidence on ENT-2026-0007 through ${id}, adopted for the ${scope} scope.` });
      if (!a.ok) throw new Error(`adopt ${id}: ${JSON.stringify(a)}`);
      return a;
    },
    /** record-core's purge over this world. Modules this one reaches (contradiction, and through it content, extraction
     *  and provenance) declare tables this world never creates; each is stood in as an empty table on first mention, so
     *  the purge runs over every declaration as it would in the store. */
    purge(args = {}) {
      for (let i = 0; i < 200; i++) {
        try { return record.purge(args); } catch (caught) {
          const e = /** @type {{message?: unknown} | null | undefined} the error as thrown, read as given */ (caught);
          const t = /no such table: (\w+)/.exec(String(e && e.message));
          const c = /no such column: (\w+)/.exec(String(e && e.message));
          if (t) sql.exec(`CREATE TABLE ${t[1]} (bundle_id TEXT)`);
          else if (c) { const holder = /FROM (\w+)/.exec(String(e?.message)); throw new Error(`purge: ${e?.message} ${holder || ""}`); }
          else throw caught;
        }
      }
      throw new Error("purge: too many absent tables");
    },
    /** A creation of an inquiry by an assistant, through promotion (R25–R26 are asked there). */
    surface(id, { run: r = "R1", caller = ORG, viewer = "admin" } = {}) {
      return promotion.promote({ bundleId: id, base: null, files: [{ path: "bundle.md", text: inquiryMd(id) }], meta: {},
        snapKey: `s${k++}`, author: caller, assistantPrincipal: caller, run: r, actorViewer: viewer });
    },
    /** The control plane's dispatch of one op, with its stamps in the query. */
    op(name, query = {}, body = null) {
      const url = new URL(`http://do/${name}?${new URLSearchParams(query)}`);
      return aiRunsOps(runs, url, body)[name]();
    },
  };
  return w;
}

/** An open's arguments, well formed unless overridden: an organisation credential's run over `INQ`, started by ann's
 *  act and carried by her account (R52). */
/** @param {OpenArgs} [over] @returns {OpenArgs} */
export const OPEN = (over = {}) => ({ run: "R1", contextType: "inquiry", contextId: INQ, principalPlane: ORG,
  principalClaude: ANN, skillVersion: "bio@1", viewer: "admin", at: T0, ...over });

/** One model call's figures, as `agent-model` R5 states them. */
/** @param {WorldBody} [over] */
export const USAGE = (over = {}) => ({ input_tokens: 1000, output_tokens: 200, cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0, total_cost_usd: 0.012, ...over });

/** An `agent-worker` binding that counts its calls and answers as told. */
/** @param {AgentAnswer} [answer] @returns {AgentWorker} */
export function agentWorker(answer = { status: 200, body: { ok: true } }) {
  /** @type {AgentCall[]} */
  const calls = [];
  return { calls, fetch: async (url, init) => {
    calls.push({ url, body: /** @type {AgentRunBody} ai-runs' own dispatch, read back */ (JSON.parse(init.body)), headers: { ...(init.headers || {}) } });
    if (answer === "hang") return new Promise(() => {});
    if (answer === "throw") throw new Error("network down");
    return new Response(JSON.stringify(answer.body), { status: answer.status });
  } };
}
