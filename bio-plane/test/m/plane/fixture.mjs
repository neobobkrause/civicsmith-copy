/* plane's test fixture: the Durable Object class constructed for real over a Durable Object storage at the plane's shape
   (node:sqlite behind `sql.exec` answering a cursor, as workerd's does), every module it builds real. `cloudflare:workers`,
   which plain node cannot resolve, is answered by an in-thread resolve hook with a stand-in `DurableObject` class;
   nothing else is stubbed. `store(db)` builds one object over `db` (a fresh database by default), so two constructions
   can share one storage. */
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
/** @import { PlaneHost, PlaneEnv, Store as PlaneStore } from "../../../src/plane/store.mjs" */

registerHooks({
  /** @param {string} spec @param {unknown} ctx @param {(spec: string, ctx: unknown) => unknown} next */
  resolve(spec, ctx, next) {
    if (spec === "cloudflare:workers")
      return { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}};export const env={};",
               shortCircuit: true };
    return next(spec, ctx);
  },
});

export const { Store } = await import("../../../src/plane/store.mjs");
const { assembleStore } = await import("../../../src/store-assembly/index.mjs");
const { deliverOwedRender } = await import("../../../src/control-plane/index.mjs");

/** The class holds no route map (plane R1): a test that reads the route map reads the assembled store the class builds,
 *  made again over the same storage (store-assembly R1: a second assembly on one storage builds nothing twice).
 *  @param {PlaneHost} ctx the object's state @param {PlaneEnv} env its bindings */
export const assembledOver = (ctx, env) => assembleStore(ctx, env, { deliver: deliverOwedRender });

/** A value as node:sqlite binds and reads it. @typedef {null | number | bigint | string | Uint8Array} SqlValue */
/** A row as node:sqlite reads it. @typedef {{[column: string]: SqlValue}} FixtureRow */
/** The cursor `sql.exec` answers, as workerd's: read row by row, as a list, or as its one row; it is its own iterator.
 *  @typedef {{next(): IteratorResult<FixtureRow | undefined, undefined>, [Symbol.iterator](): FixtureCursor, toArray(): FixtureRow[], one(): FixtureRow | undefined}} FixtureCursor */
/** @param {SqlValue | boolean | undefined} v @returns {SqlValue} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
/** @param {FixtureRow[]} rows */
function cursor(rows) {
  let i = 0;
  /** @type {FixtureCursor} */
  const c = {
    next() { return i < rows.length ? { done: false, value: rows[i++] } : { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() { const rest = c.toArray(); if (rest.length !== 1) throw new Error(`expected one row, got ${rest.length}`); return rest[0]; },
  };
  return c;
}

/** A storage over `db`: `sql.exec`, a synchronous transaction, the alarm calls, and the blocked work recorded.
 *  @param {DatabaseSync} [db] */
export function storage(db = new DatabaseSync(":memory:")) {
  const sql = {
    /** @param {string} q @param {...(SqlValue | boolean | undefined)} args */
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => Object.fromEntries(Object.entries(r)))   /* each row copied to a plain object, column by column */
         : (st.run(...args.map(bind)), []));
    },
    get databaseSize() { return 0; },
  };
  /** @type {number | null} */
  let alarm = null, n = 0;
  /** @type {unknown[]} */
  const blocked = [];
  const ctx = {
    storage: { sql, transactionSync: /** @template T @param {() => T} fn @returns {T} */ (fn) => {   /* as workerd's: a savepoint, rolled back and rethrown when the callback throws (B24, K4442); nests */
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    }, getAlarm: async () => alarm, setAlarm: async (/** @type {number | null} */ t) => { alarm = t; },
               deleteAlarm: async () => { alarm = null; } },
    id: { equals: () => false, toString: () => "do" },
    /** @template T @param {() => T} fn @returns {T} */
    blockConcurrencyWhile(fn) { const p = fn(); blocked.push(p); return p; },
    waitUntil() {},
  };
  return { db, ctx, blocked };
}

/** R40 (K2853): the doors' deploy flags all on and a one-matter test set, for a module test (`assistantGateOf`); the
 *  bar is then held by `deployed(ctx)`, which records a passed R75 record for every part on that set. */
export const GATE_SET = Object.freeze({ id: "plane-t45-set", version: 1, matters: Object.freeze([{ id: "m1" }]) });
export const GATE_FLAGS = Object.freeze({ ask: true, draft: true, action_drafts: true });
/** @type {readonly string[]} */
export const GATE_PARTS = Object.freeze(["ask", "draft:own_words", "draft:translation", "draft:textcheck", "draft:infractiondraft",
                                         "draft:bearingdraft", "draft:statusreport", "draft:reading"]);
/** @param {PlaneHost} ctx the object's state @param {readonly string[]} [parts] @returns {Promise<void>} */
export async function deployed(ctx, parts = GATE_PARTS) {
  const { aiRunsOf } = await import("../../../src/ai-runs/index.mjs");
  for (const part of parts) {
    const r = aiRunsOf(ctx).testBarRecord({ part, set: GATE_SET.id, set_version: GATE_SET.version, false_alarm_rate: 0,
                                            passed: true, graded_by: "harness", at: "2026-10-01T00:00:00Z" });
    if (!r || r.ok !== true) throw new Error(`the bar for ${part} was not recorded: ${JSON.stringify(r)}`);
  }
}

/** The route map a path answers: each op's arm (store-assembly R6). @typedef {{readonly [op: string]: () => unknown}} FixtureRoutes */
/** The Store, with the assembled store's route map and read the fixture hands it (absent in a retired room).
 *  @typedef {PlaneStore & {routes?: (url: URL, body?: unknown, grant?: string | null) => FixtureRoutes,
 *  read?: (op: string, params?: {readonly [param: string]: string | number | boolean | null | undefined} | null) => unknown}} FixtureObject */
/** `store()`'s options: the database (a fresh one by default), the bindings the test adds, a test's own deps handed before
 *  construction (`before(ctx, env)`), and whether the room is a retired one (R95).
 *  @typedef {{db?: DatabaseSync, env?: PlaneEnv, before?: ((ctx: PlaneHost, env: PlaneEnv) => unknown) | null, retired?: boolean}} FixtureOptions */

/** The fixture's route map of the object, or the `TypeError` calling an absent one threw. @param {FixtureObject} s
 *  @returns {(url: URL, body?: unknown, grant?: string | null) => FixtureRoutes} */
const routesOf = (s) => { if (typeof s.routes !== "function") throw new TypeError("s.routes is not a function"); return s.routes; };

/** One object, constructed and settled (its migration and starts run). `routes(path, body)` answers its route map;
 *  `call(path, body)` the route the path names, awaited, as the frame does; `fetch(path, init)` the object's own door.
 *  @param {FixtureOptions} [options] */
export async function store({ db, env: extra, before = null, retired = false } = {}) {
  const st = storage(db);
  /** @type {PlaneEnv} */
  const env = { STORE: { idFromName: (/** @type {string} */ n) => n }, ...(extra || {}) };
  /* a test's own deps for a factory read on its first call only (K61), handed before construction */
  if (typeof before === "function") before(st.ctx, env);
  /** @type {FixtureObject} */
  const s = new Store(st.ctx, env);
  /* the class holds no route map (plane R1): a test that reads the route map reads the one assembled store over the same
     storage (store-assembly R1: a second assembly on one storage builds nothing twice), handed to the object as `s.routes` */
  /* a retired room (R95) builds and writes nothing, so the fixture assembles nothing beside it (the test says which room it made) */
  if (!retired) {
    const assembled = assembledOver(st.ctx, env);
    s.routes = (url, body = null, grant = null) => assembled.routes(url, body, grant);
    s.read = (op, params) => assembled.read(op, params);
  }
  for (const p of st.blocked) await p;
  /** @param {string} path @param {unknown} [body] */
  const routes = (path, body = null) => routesOf(s).call(s, new URL("http://do" + path), body);
  /** @param {string} path @param {unknown} [body] @returns {Promise<unknown>} the route's answer, read back as JSON */
  const call = async (path, body = null) => {
    const op = new URL("http://do" + path).pathname.slice(1), map = routes(path, body);
    if (!Object.hasOwn(map, op)) throw new Error(`no route ${op}`);
    if (typeof map[op] !== "function") throw new TypeError(`map[op] is not a function`);
    return JSON.parse(JSON.stringify(await map[op]() ?? null));
  };
  /** @param {string} path @param {{method?: string, headers?: Headers | {[name: string]: string}, body?: NodeBodyInit, signal?: AbortSignal, redirect?: string}} [init] */
  const fetch = async (path, init) => s.fetch(new Request("http://do" + path, init));
  return { s, ctx: st.ctx, db: st.db, env, routes, call, fetch };
}

/** R44 (T47; credentials R64): the assistant's disclosure recorded as shown to `member`, by that member, as the
 *  assembled plane asks before it sets her API-key reference (`accountreferenceset` is refused DISCLOSURE_DUE until
 *  then). @param {PlaneHost} ctx the object's state @param {string} [member] */
export async function disclosed(ctx, member = "member:ann") {
  const { instanceSetupOf, ASSISTANT_DISCLOSURE } = await import("../../../src/setup.mjs");
  const r = instanceSetupOf(ctx).disclosureShown({ member, version: ASSISTANT_DISCLOSURE.version, by: member });
  if (!r || r.ok !== true) throw new Error(`the disclosure was not recorded: ${JSON.stringify(r)}`);
  return r;
}
