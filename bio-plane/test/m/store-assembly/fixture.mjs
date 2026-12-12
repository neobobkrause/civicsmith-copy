/* store-assembly's own test fixture: the assembled store (`assembleStore`, R1) built for real over a Durable Object storage at
   the platform's shape (node:sqlite behind `sql.exec` answering a cursor, as workerd's does), every module it builds real;
   nothing is stubbed. It answers the surface `plane`'s fixture answered for the tests copied from plane (K624: by copy), so a
   copied test reads the same: `store({db, env, before})` builds one assembled store over `db` (a fresh database by default),
   so two constructions can share one storage; `s.ask` and `s.draft` are the Store's RPC bodies (`askOnObject`,
   `draftOnObject` handed the assembled `read`, R8), and `fetch` is the store's dispatch with `acquire`'s trace stamped as
   the class stamps it (`traceStamped`, R99), without the class's headers. Other modules' tests take `storeWorld()`
   (`world.mjs`, R90), not this. */
import { DatabaseSync } from "node:sqlite";
import { assembleStore, askOnObject, draftOnObject, traceStamped } from "../../../src/store-assembly/index.mjs";

export { assembleStore, STEP_ORDER, stepOrderFrom, FIRST_LAYER_11, namespaceOf } from "../../../src/store-assembly/index.mjs";

/** @import { AssemblyHost, AssemblyEnv, AssembledStore, OwedRender } from "../../../src/store-assembly/assemble.mjs" */
/** A row as node:sqlite reads it. @typedef {{[column: string]: unknown}} FixtureRow */
/** The arguments of the Store's `ask` and `draft` RPCs, each read by its body. @typedef {{readonly [field: string]: unknown}} FixtureArgs */
/** The assembled store, with the Store's RPC bodies (`ask`, `draft`, each answering the Response the Store's RPC answers)
 *  and the store's own door with `acquire`'s trace stamped (`fetch`).
 *  @typedef {AssembledStore & {ask: (args?: FixtureArgs | null) => Promise<Response>,
 *  draft: (args?: FixtureArgs | null) => Promise<Response>, fetch: (req: Request) => Promise<Response>}} FixtureStoreApi */
/** `store()`'s answer: the assembled store (`s`), the object's state (`ctx`), its database (`db`) and bindings (`env`), the
 *  route map of a path (`routes`), the route a path names, awaited and read back as JSON (`call`), and the store's own door
 *  (`fetch`).
 *  @typedef {Object} FixtureStore
 *  @property {FixtureStoreApi} s
 *  @property {AssemblyHost} ctx
 *  @property {DatabaseSync} db
 *  @property {AssemblyEnv} env
 *  @property {(path: string, body?: unknown) => {readonly [op: string]: () => unknown}} routes
 *  @property {(path: string, body?: unknown) => Promise<unknown>} call
 *  @property {(path: string, init?: {method?: string, headers?: Headers | {[name: string]: string}, body?: NodeBodyInit}) => Promise<Response>} fetch
 */
/** `store()`'s options: the database (a fresh one by default), the bindings the test adds, a test's own deps handed
 *  before construction (`before(ctx, env)`), and `control-plane`'s owed-render delivery.
 *  @typedef {{readonly db?: DatabaseSync | undefined, readonly env?: AssemblyEnv | null,
 *  readonly before?: ((ctx: AssemblyHost, env: AssemblyEnv) => unknown) | null,
 *  readonly deliver?: ((owed: OwedRender) => unknown) | null}} FixtureOptions */

/* A value handed on as it is, its kind left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"):
   the record-object binding's stand-in, whose `idFromName` answers the name itself (the platform's answers an id,
   ai-runs' `RunsObjectId`, and its `get` a stub; the store asks neither), which would need a run-time change to the
   stand-in; and the bindings handed to store-services' `askOnObject` and `draftOnObject`, whose `ObjectEnv` states
   `AGENT_WORKER` as its own `AgentWorker`, where ai-runs' `RunsEnv`, which the store's bindings carry, states it as
   ai-runs' `AgentWorkerBinding` (it waits on store-services and ai-runs), with the arguments a test hands them, which a
   test may hand partial on purpose (store-services' `AskArgs` states `member` always named); and the Durable Object's state this stand-in makes over node:sqlite, handed on as the store's host
   (`AssemblyHost`): its rows are stated as any values (`FixtureRow`) and its transaction as answering any value, where the
   store's host states SQLite's values and the transaction's own answer, which would need a change to the stand-in. */
/** @param v */
const unstated = (v) => v;

/** @param {unknown} v */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
/** @param {FixtureRow[]} rows */
function cursor(rows) {
  let i = 0;
  /** @type {{next(): IteratorResult<FixtureRow | undefined, undefined>, [Symbol.iterator](): Iterator<FixtureRow | undefined, undefined>, toArray(): FixtureRow[], one(): FixtureRow | undefined}} */
  const c = {
    next() { return i < rows.length ? { done: false, value: rows[i++] } : { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() { const rest = c.toArray(); if (rest.length !== 1) throw new Error(`expected one row, got ${rest.length}`); return rest[0]; },
  };
  return c;
}

/** A storage over `db`: `sql.exec`, a synchronous transaction, the alarm calls, and the blocked work recorded.
 *  @param {DatabaseSync} [db] @returns {{db: DatabaseSync, ctx: AssemblyHost, blocked: unknown[]}} */
export function storage(db = new DatabaseSync(":memory:")) {
  const sql = {
    /** @param {string} q @param {...unknown} args */
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => ({ ...r })) : (st.run(...args.map(bind)), []));
    },
    get databaseSize() { return 0; },
  };
  /** @type {unknown} */
  let alarm = null, n = 0;
  /** @type {unknown[]} */
  const blocked = [];
  const ctx = {
    storage: { sql, transactionSync: (/** @type {() => unknown} */ fn) => {   /* as workerd's: a savepoint, rolled back and rethrown when the callback throws; nests */
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    }, getAlarm: async () => alarm, setAlarm: async (/** @type {unknown} */ t) => { alarm = t; },
               deleteAlarm: async () => { alarm = null; } },
    id: { equals: () => false, toString: () => "do" },
    /** @param {() => unknown} fn */
    blockConcurrencyWhile(fn) { const p = fn(); blocked.push(p); return p; },
    waitUntil() {},
  };
  return { db, ctx: unstated(ctx), blocked };
}

/** R50 (K2853): the doors' deploy flags all on and a one-matter test set, for a module test (`assistantGateOf`); the
 *  bar is then held by `deployed(ctx)`, which records a passed R75 record for every part on that set. */
export const GATE_SET = Object.freeze({ id: "plane-t45-set", version: 1, matters: Object.freeze([{ id: "m1" }]) });
export const GATE_FLAGS = Object.freeze({ ask: true, draft: true, action_drafts: true });
/** @type {readonly string[]} */
export const GATE_PARTS = Object.freeze(["ask", "draft:own_words", "draft:translation", "draft:textcheck", "draft:infractiondraft",
                                         "draft:bearingdraft", "draft:statusreport", "draft:reading"]);
/** @param {AssemblyHost} ctx @param {readonly string[]} [parts] */
export async function deployed(ctx, parts = GATE_PARTS) {
  const { aiRunsOf } = await import("../../../src/ai-runs/index.mjs");
  for (const part of parts) {
    const r = aiRunsOf(ctx).testBarRecord({ part, set: GATE_SET.id, set_version: GATE_SET.version, false_alarm_rate: 0,
                                            passed: true, graded_by: "harness", at: "2026-10-01T00:00:00Z" });
    if (!r || r.ok !== true) throw new Error(`the bar for ${part} was not recorded: ${JSON.stringify(r)}`);
  }
}

/** One assembled store, built and settled (its migration and starts run). `routes(path, body)` answers its route map;
 *  `call(path, body)` the route the path names, awaited, as the frame does; `fetch(path, init)` the store's own door.
 *  @param {FixtureOptions} [options] @returns {Promise<FixtureStore>} */
export async function store({ db, env: extra, before = null, deliver = null } = {}) {
  const st = storage(db);
  /** @type {AssemblyEnv} */
  const env = { STORE: unstated({ idFromName: (/** @type {string} */ n) => n }), ...(extra || {}) };
  /* a test's own deps for a factory read on its first call only (K61), handed before construction */
  if (typeof before === "function") before(st.ctx, env);
  const a = assembleStore(st.ctx, env, { deliver });
  for (const p of st.blocked) await p;
  /** @type {FixtureStoreApi} */
  const s = {
    ...a,
    routes: (/** @type {URL} */ url, /** @type {unknown} */ body = null, /** @type {string | null} */ grant = null) => a.routes(url, body, grant),
    ask: (/** @type {FixtureArgs | null | undefined} */ args) => askOnObject(st.ctx, unstated(env), unstated(args || {})),
    draft: (/** @type {FixtureArgs | null | undefined} */ args) => draftOnObject(st.ctx, unstated(env), unstated(args || {}),
      { read: (/** @type {string} */ op, /** @type {{readonly [param: string]: string | number | boolean | null | undefined} | null | undefined} */ params) => a.read(op, params) }),
    fetch: async (/** @type {Request} */ req) => a.dispatch(await traceStamped(req)),
  };
  /** @param {string} path @param {unknown} [body] */
  const routes = (path, body = null) => s.routes(new URL("http://do" + path), body);
  /** @param {string} path @param {unknown} [body] */
  const call = async (path, body = null) => {
    const op = new URL("http://do" + path).pathname.slice(1), map = routes(path, body);
    if (!Object.hasOwn(map, op)) throw new Error(`no route ${op}`);
    return JSON.parse(JSON.stringify(await map[op]() ?? null));
  };
  /** @param {string} path @param {{method?: string, headers?: Headers | {[name: string]: string}, body?: NodeBodyInit}} [init] */
  const fetch = async (path, init) => s.fetch(new Request("http://do" + path, init));
  return { s, ctx: st.ctx, db: st.db, env, routes, call, fetch };
}

/** R35 (credentials R64): the assistant's disclosure recorded as shown to `member`, by that member, as the assembled store
 *  asks before it sets her API-key reference (`accountreferenceset` is refused DISCLOSURE_DUE until then). */
/** @param {AssemblyHost} ctx @param {string} [member]
 *  @returns {Promise<{readonly ok: true, readonly [field: string]: unknown}>} the record's answer, its `ok` checked here */
export async function disclosed(ctx, member = "member:ann") {
  const { instanceSetupOf, ASSISTANT_DISCLOSURE } = await import("../../../src/setup.mjs");
  const r = instanceSetupOf(ctx).disclosureShown({ member, version: ASSISTANT_DISCLOSURE.version, by: member });
  if (!r || r.ok !== true) throw new Error(`the disclosure was not recorded: ${JSON.stringify(r)}`);
  return r;
}
