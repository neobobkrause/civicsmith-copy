/* store-assembly R90–R94 (K5046 (d), (g); K5052 (7); `op-tables.md` §5.2): THE WORLD. `storeWorld()` answers the real store,
   `assembleStore` over a real SQL database (`node:sqlite` behind `sql.exec` answering a cursor, as workerd's does) as the
   Durable Object's storage, migrated and with `instance-setup` started. Every module is the real one; only the platform is
   answered, by doubles of it and of nothing else:
     `cloudflare:workers`  a stand-in `DurableObject`, for a test that also loads plane's class (the assembly imports none);
     `ctx`                 `storage.sql`, `transactionSync` (a savepoint, rolled back and rethrown when the callback throws),
                           the alarm calls, `id`, `blockConcurrencyWhile` (the blocked work recorded and awaited) and `waitUntil`;
     `env`                 `STORE` answering `idFromName`, `CAPTURES` an in-memory bucket with R2's surface, `BIO_NOW_MS` the
                           pinned clock, and any other binding the test hands in (`AGENT_WORKER` unbound unless handed, R49);
     the network           `globalThis.fetch` refusing every outbound address as an unreachable network does (a TypeError),
                           until a test scripts an answer for it (`world.script`), the script reaching its own world alone (R94).
   BUILT ONCE FOR A FILE, COPIED FOR A TEST (R91; K5046 (g), K5052 (7)): the first world of each kind (claimed, unclaimed) a file
   asks for builds that kind's base; every world, the first included, is a fresh `assembleStore` over its own copy of its base's
   database (`serialize`, then `deserialize` into a new database) and its own copy of the base's bucket, so no database, `ctx`,
   module instance or row is shared between two worlds. The file prints once `storeWorld: base <ms> ms, copy <ms> ms`.
   The door between a page and the store, the sign-ins and the recipes are `store-request`'s, over this world (its R16 to R19). */
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { AsyncLocalStorage } from "node:async_hooks";

/** @import { AssemblyHost, AssemblyEnv, AssembledStore, OwedRender } from "../../../src/store-assembly/assemble.mjs" */
/** @import { AlarmAnswer } from "../../../src/scheduler/index.mjs" */
/** @import { EvidenceHttpMetadata } from "../../../src/record-core/index.mjs" */
/** The world's bindings (R90, R93): the store's bindings, the record-object binding answering `idFromName`, the in-memory
 *  evidence bucket (its own kind, which the store takes as its evidence bucket) and the pinned clock, which `tick` moves
 *  (absent where a test removed the pin, so the store reads the wall). It is one plain object the store reads at each
 *  use (R1: each binding optional and read where it is used), so a test may take a binding away and put it back, or
 *  bind another, between two requests: the bucket, the clock and the scanner are stated writable and optional for
 *  that, and every other binding is written by its name (the store's bindings carry extraction's open ones). A world
 *  `storeWorld` answers always binds `CAPTURES` (R90), so a test that reads the bucket's members says it is bound
 *  where it reads it.
 *  @typedef {{CAPTURES?: MemoryBucket, BIO_NOW_MS?: number, FILE_SCANNER?: unknown} & AssemblyEnv} WorldEnv */
/** A store request as `store-request`'s `innerRequest` makes it (R92): its address, its body (a JSON value, text, bytes or a
 *  stream), its headers and, where it is not the body's default, its method.
 *  @typedef {{readonly url: string, readonly body?: unknown, readonly headers?: {readonly [name: string]: string},
 *  readonly method?: string | null}} WorldRequest */
/** R94: what a network script answers for: a URL prefix, a RegExp of the URL, or a predicate of the Request.
 *  @typedef {string | RegExp | ((req: Request) => boolean)} WorldMatch */
/** R94: a network script's answer to a request it matches. @typedef {(req: Request) => Response | Promise<Response>} WorldAnswer */
/** R92: the claim's answer, the store's `claim` route's result, read member by member.
 *  @typedef {{readonly ok: true, readonly [field: string]: unknown}} WorldFounder */
/** R92: the founder's password and the handle chosen at the claim. @typedef {{readonly password?: string | undefined, readonly handle?: string | null}} WorldClaim */
/** R90-R94: `storeWorld`'s options. `claimed: false` an unclaimed instance; `now` the pinned instant (undefined, the default
 *  pin); `env` the bindings the test adds (an evidence bucket among them is one `memoryBucket` made); `instanceName` the installer's slug (`null` binds none); `deliver` and `releaseKeys`
 *  as `assembleStore` takes them.
 *  @typedef {{readonly claimed?: boolean, readonly now?: number | undefined,
 *  readonly env?: {readonly CAPTURES?: MemoryBucket} & AssemblyEnv,
 *  readonly instanceName?: string | null, readonly deliver?: ((owed: OwedRender) => unknown) | null,
 *  readonly releaseKeys?: readonly string[] | null}} WorldOptions */
/** R90-R94: a world: the assembled store (`store`), the Durable Object's state (`ctx`, so a test reads an owner's
 *  instance as `xOf(world.ctx)`), its SQL storage (`sql`), its bindings (`env`) and database (`db`), whether it is claimed
 *  and with what (`claimed`, `password`, `founder`), the base's and the copy's build times (`timing`), the pinned instant
 *  (`now()`), the claim (`claim`), a store request (`send`), the clock moved and the alarm fired (`tick`), the network's
 *  scripts (`script`) and a function run in the world's context (`within`).
 *  @typedef {Object} World
 *  @property {AssembledStore} store
 *  @property {AssemblyHost} ctx
 *  @property {WorldSql} sql the store's SQL storage, the stand-in over node:sqlite the state holds (`ctx.storage.sql`)
 *  @property {WorldEnv} env
 *  @property {DatabaseSync} db
 *  @property {{readonly base: number, readonly copy: number}} timing
 *  @property {boolean} claimed
 *  @property {string | null | undefined} password
 *  @property {WorldFounder | null} founder
 *  @property {() => number | undefined} now
 *  @property {(claim?: WorldClaim) => Promise<WorldFounder>} claim
 *  @property {(request: WorldRequest) => Promise<Response>} send
 *  @property {(by?: number) => Promise<AlarmAnswer>} tick
 *  @property {(match: WorldMatch, answer: WorldAnswer) => World} script
 *  @property {<T>(fn: () => T) => T} within
 */

registerHooks({
  /** @param {string} spec @param {unknown} ctx @param {(spec: string, ctx: unknown) => unknown} next */
  resolve(spec, ctx, next) {
    if (spec === "cloudflare:workers")
      return { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}};export const env={};",
               shortCircuit: true };
    return next(spec, ctx);
  },
});

const { assembleStore } = await import("../../../src/store-assembly/index.mjs");
const { schedulerOf } = await import("../../../src/scheduler/index.mjs");

/** R93: the instant a world's clock is pinned at unless the test names another: 2026-10-01T12:00:00Z. */
/** @type {number} */
export const WORLD_NOW = Date.parse("2026-10-01T12:00:00Z");
/** R92: the founder's password a claimed world is claimed with (a claimed world's `password`). */
/** @type {string} */
export const WORLD_PASSWORD = "world-founder-passphrase";
/** R92: the handle the founder of a claimed world chose at the claim. */
/** @type {string} */
export const WORLD_FOUNDER_HANDLE = "founder";
/** K5149: the slug the installer binds as `INSTANCE_NAME`, read by instance-setup's first boot (its R2): the producing team every world
 *  records, so a bare world's promote that names its team is not refused `GROUP_UNDETERMINED`. */
/** @type {string} */
export const WORLD_INSTANCE_NAME = "town";

/* ---- the platform: a Durable Object storage over node:sqlite ---- */

/* A value handed on as it is, its kind left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"):
   the record-object binding's stand-in, whose `idFromName` answers the name itself (the platform's answers an id,
   ai-runs' `RunsObjectId`, and its `get` a stub; the world's store asks neither), which would need a run-time change to the
   stand-in; and an object the bucket's listing reads by a key of its own keys, which is held, though the language's `get`
   states it possibly missing (a run-time change here would narrow it); and the Durable Object's state `contextOver` makes
   over node:sqlite, handed on as the store's host (`AssemblyHost`): its rows are stated as any values (`WorldRow`) and its
   transaction as answering any value, where the store's host states SQLite's values and the transaction's own answer,
   which would need a change to the stand-in. */
/** @param v */
const unstated = (v) => v;

/** @param {unknown} v */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
/** A row as node:sqlite reads it. @typedef {{[column: string]: unknown}} WorldRow */
/** R90: a statement's rows as the storage's `sql.exec` answers them (workerd's cursor): iterated, or read at once (`toArray`,
 *  the rows not yet read; `one`, the one row there is, throwing when there is not exactly one).
 *  @typedef {{next(): IteratorResult<WorldRow | undefined, undefined>, [Symbol.iterator](): Iterator<WorldRow | undefined, undefined>, toArray(): WorldRow[], one(): WorldRow | undefined}} WorldCursor */
/** R90: the world's SQL storage, as a Durable Object's `storage.sql`: one statement run with its bindings, answering its
 *  rows; the database's size (the stand-in answers 0).
 *  @typedef {{exec: (q: string, ...args: unknown[]) => WorldCursor, readonly databaseSize: number}} WorldSql */
/** @param {WorldRow[]} rows @returns {WorldCursor} */
function cursor(rows) {
  let i = 0;
  /** @type {WorldCursor} */
  const c = {
    next() { return i < rows.length ? { done: false, value: rows[i++] } : { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() { const rest = c.toArray(); if (rest.length !== 1) throw new Error(`expected one row, got ${rest.length}`); return rest[0]; },
  };
  return c;
}

/* R90: `ctx` over `db`, as the runtime hands a Durable Object its state */
/** @param {DatabaseSync} db @returns {{ctx: AssemblyHost, sql: WorldSql, blocked: Promise<unknown>[]}} */
function contextOver(db) {
  /** @type {WorldSql} */
  const sql = {
    /** @param {string} q @param {...unknown} args */
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => ({ ...r })) : (st.run(...args.map(bind)), []));
    },
    get databaseSize() { return 0; },
  };
  /** @type {number | null} */
  let alarm = null, n = 0;
  /** @type {Promise<unknown>[]} */
  const blocked = [];
  const ctx = {
    storage: {
      sql,
      transactionSync: (/** @type {() => unknown} */ fn) => {   /* as workerd's: a savepoint, rolled back and rethrown when the callback throws; nests */
        const sp = `sp${n++}`;
        db.exec(`SAVEPOINT ${sp}`);
        try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
        catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
      },
      getAlarm: async () => alarm, setAlarm: async (/** @type {number | Date} */ t) => { alarm = +t; }, deleteAlarm: async () => { alarm = null; },
    },
    id: { equals: () => false, toString: () => "world", name: undefined },
    /* as the runtime's: the callback starts at once (its synchronous part runs inside the caller), its promise is awaited */
    /** @param {() => unknown} fn */
    blockConcurrencyWhile(fn) { let p; try { p = Promise.resolve(fn()); } catch (e) { p = Promise.reject(e); } blocked.push(p); return p; },
    /** @param {unknown} p */
    waitUntil(p) { blocked.push(Promise.resolve(p).catch(() => {})); },
  };
  return { ctx: unstated(ctx), sql, blocked };
}

/* ---- the platform: an R2 bucket in memory (the surface the evidence store and capture use) ---- */

/** @param {unknown} v @returns {Promise<Uint8Array>} */
const toBytes = async (v) => {
  if (v === null || v === undefined) return new Uint8Array(0);
  if (typeof v === "string") return new TextEncoder().encode(v);
  if (v instanceof Uint8Array) return new Uint8Array(v);
  if (v instanceof ArrayBuffer) return new Uint8Array(v.slice(0));
  if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
  if ((typeof v === "object" || typeof v === "function") && (("getReader" in v && typeof v.getReader === "function") || ("arrayBuffer" in v && typeof v.arrayBuffer === "function")))
    return new Uint8Array(await new Response(v).arrayBuffer());
  throw new TypeError("bucket: a value R2 does not take");
};
/** R90: an object's metadata as the bucket answers it (R2's `head`, `put`, `list`, a multipart upload's `complete`).
 *  @typedef {{readonly key: string, readonly size: number, readonly etag: string, readonly httpEtag: string,
 *  readonly uploaded: Date, readonly httpMetadata: EvidenceHttpMetadata, readonly customMetadata: unknown, readonly range?: HeldRange}} HeldHead */
/** R90: an object the bucket answers with its bytes (R2's `get`), whole or the range asked for.
 *  @typedef {HeldHead & {readonly body: ReadableStream<Uint8Array> | null, arrayBuffer: () => Promise<ArrayBuffer>,
 *  bytes: () => Promise<Uint8Array>, text: () => Promise<string>, json: () => Promise<unknown>}} HeldBody */
/** R90: one multipart upload of the bucket's (R2's).
 *  @typedef {{readonly key: string, readonly uploadId: string,
 *  uploadPart: (n: number, value: unknown) => Promise<{partNumber: number, etag: string}>,
 *  complete: (list: ReadonlyArray<{readonly partNumber: number}>) => Promise<HeldHead>, abort: () => Promise<void>}} HeldUpload */
/** R90: the in-memory bucket `memoryBucket` answers, with R2's surface, and the objects it holds (`objects`).
 *  @typedef {{readonly objects: Map<string, HeldObject>, head: (key: string) => Promise<HeldHead | null>,
 *  get: (key: string, opts?: {readonly range?: {readonly offset?: number | null, readonly length?: number | null, readonly suffix?: number | null} | null} | null) => Promise<HeldBody | null>,
 *  put: (key: string, value: unknown, opts?: PutOptions) => Promise<HeldHead>, delete: (keys: string | readonly string[]) => Promise<void>,
 *  list: (options?: {readonly prefix?: string, readonly limit?: number, readonly cursor?: string | null}) => Promise<{objects: HeldHead[], truncated: boolean, cursor?: string, delimitedPrefixes: string[]}>,
 *  createMultipartUpload: (key: string, opts?: PutOptions) => Promise<HeldUpload>,
 *  resumeMultipartUpload: (key: string, uploadId: string) => HeldUpload}} MemoryBucket */
/** An object the bucket holds: its bytes, etag, upload time and metadata.
 *  @typedef {{bytes: Uint8Array, etag: string, uploaded: Date, httpMetadata: EvidenceHttpMetadata, customMetadata: unknown}} HeldObject */
/** A range of an object's bytes. @typedef {{offset: number, length: number}} HeldRange */
/** @param {string} key @param {HeldObject} held @param {HeldRange | null} [range] */
function objectOf(key, held, range = null) {
  const whole = held.bytes, bytes = range ? whole.subarray(range.offset, range.offset + range.length) : whole;
  const meta = { key, size: whole.length, etag: held.etag, httpEtag: `"${held.etag}"`, uploaded: held.uploaded,
                 httpMetadata: held.httpMetadata, customMetadata: held.customMetadata, ...(range ? { range } : {}) };
  return { ...meta,
    get body() { return new Response(bytes.slice()).body; },
    async arrayBuffer() { return bytes.slice().buffer; }, async bytes() { return bytes.slice(); },
    async text() { return new TextDecoder().decode(bytes); }, async json() { return JSON.parse(new TextDecoder().decode(bytes)); } };
}
/** @param {string} key @param {HeldObject} held */
function headOf(key, held) {
  const { body: _b, arrayBuffer: _a, bytes: _y, text: _t, json: _j, ...meta } = objectOf(key, held);
  return meta;
}
/** @param {number} size @param {{readonly offset?: number | null, readonly length?: number | null, readonly suffix?: number | null} | null | undefined} r
 *  @returns {HeldRange | null} */
function rangeOf(size, r) {
  if (!r) return null;
  if (r.suffix != null) { const offset = Math.max(0, size - r.suffix); return { offset, length: size - offset }; }
  const offset = Math.min(r.offset ?? 0, size);
  return { offset, length: Math.min(size - offset, r.length ?? size - offset) };
}
/** R90: an in-memory bucket over `objects` (key → held object), with R2's `head`, `get` (`range`), `put`, `delete`, `list` and
 *  multipart upload.
 *  @param {Map<string, HeldObject>} [objects] @returns {MemoryBucket} */
export function memoryBucket(objects = new Map(/** @type {Array<[string, HeldObject]>} */ ([]))) {
  let etags = 0;
  const uploads = new Map(/** @type {Array<[string, {key: string, parts: Map<number, Uint8Array>, opts: PutOptions}]>} */ ([]));
  /** @param {Uint8Array} bytes @param {PutOptions} [opts] @returns {HeldObject} */
  const hold = (bytes, opts = {}) => ({ bytes, etag: `w${++etags}`, uploaded: new Date(), httpMetadata: opts.httpMetadata ?? {},
                                        customMetadata: opts.customMetadata ?? {} });
  /** @param {string} key @param {string} uploadId */
  const upload = (key, uploadId) => ({
    key, uploadId,
    /** @param {number} n @param {unknown} value */
    async uploadPart(n, value) {
      const u = uploads.get(uploadId);
      if (!u) throw new Error("bucket: the multipart upload is over");
      u.parts.set(n, await toBytes(value));
      return { partNumber: n, etag: `p${n}` };
    },
    /** @param {ReadonlyArray<{readonly partNumber: number}>} list */
    async complete(list) {
      const u = uploads.get(uploadId);
      if (!u) throw new Error("bucket: the multipart upload is over");
      /** @type {Uint8Array[]} */
      const ordered = [];
      for (const p of list) {
        const b = u.parts.get(p.partNumber);
        if (!b) throw new Error("bucket: a part named was never uploaded");
        ordered.push(b);
      }
      const whole = new Uint8Array(ordered.reduce((s, b) => s + b.length, 0));
      let at = 0;
      for (const b of ordered) { whole.set(b, at); at += b.length; }
      uploads.delete(uploadId);
      const held = hold(whole, u.opts);
      objects.set(key, held);
      return headOf(key, held);
    },
    async abort() { uploads.delete(uploadId); },
  });
  return {
    objects,
    /** @param {string} key */
    async head(key) { const h = objects.get(key); return h ? headOf(key, h) : null; },
    /** @param {string} key @param {{readonly range?: {readonly offset?: number | null, readonly length?: number | null, readonly suffix?: number | null} | null} | null} [opts] */
    async get(key, opts = {}) {
      const h = objects.get(key);
      if (!h) return null;
      return objectOf(key, h, rangeOf(h.bytes.length, opts && opts.range));
    },
    /** @param {string} key @param {unknown} value @param {PutOptions} [opts] */
    async put(key, value, opts = {}) { const held = hold(await toBytes(value), opts); objects.set(key, held); return headOf(key, held); },
    /** @param {string | readonly string[]} keys */
    async delete(keys) { for (const k of typeof keys === "string" ? [keys] : keys) objects.delete(k); },
    /** @param {{readonly prefix?: string, readonly limit?: number, readonly cursor?: string | null}} [options] */
    async list({ prefix = "", limit = 1000, cursor: after = null } = {}) {
      const keys = [...objects.keys()].filter((k) => k.startsWith(prefix)).sort();
      const from = after ? keys.findIndex((k) => k > after) : 0;
      const page = from < 0 ? [] : keys.slice(from, from + limit);
      const truncated = from >= 0 && from + limit < keys.length;
      return { objects: page.map((k) => headOf(k, unstated(objects.get(k)))), truncated, ...(truncated ? { cursor: page[page.length - 1] } : {}),
               delimitedPrefixes: [] };
    },
    /** @param {string} key @param {PutOptions} [opts] */
    async createMultipartUpload(key, opts = {}) {
      const uploadId = `u${uploads.size + 1}-${++etags}`;
      uploads.set(uploadId, { key, parts: new Map(/** @type {Array<[number, Uint8Array]>} */ ([])), opts });
      return upload(key, uploadId);
    },
    /** @param {string} key @param {string} uploadId */
    resumeMultipartUpload(key, uploadId) { return upload(key, uploadId); },
  };
}
/** What `put` is told of an object: its metadata (its HTTP metadata as record-core states an evidence object's), and the
 *  digest R2 checks the bytes by (the memory bucket checks none).
 *  @typedef {{readonly httpMetadata?: EvidenceHttpMetadata, readonly customMetadata?: unknown, readonly sha256?: string}} PutOptions */
/** @param {Map<string, HeldObject>} objects @returns {Map<string, HeldObject>} */
const copyObjects = (objects) => new Map([...objects].map(([k, h]) => [k, { ...h, bytes: h.bytes.slice() }]));

/* ---- the platform: the network ---- */

/* R94: every outbound address refused as an unreachable network refuses it, until a live world scripts an answer for it. A script is its
   world's own (K5200; SCREENS-ENTRY #13 J15): a call made in a world's context (`world.send`, `claim`, `tick`, `within`: the store's own work,
   and what it starts, carries the context) is answered by that world's scripts, the latest first; a call made outside any (a test calling a
   module on a world's instance, or `fetch` itself) by the latest world made's, so no script of one world, or of an earlier test, answers
   another's. The file is one process (node's runner gives each test file its own). */
/** A world's network scripts, the latest last. @typedef {{scripts: {match: WorldMatch, answer: WorldAnswer}[]}} WorldScope */
/** @type {AsyncLocalStorage<WorldScope>} */
const IN_WORLD = new AsyncLocalStorage();
/** @type {WorldScope | null} */
let LATEST = null;
const realFetch = globalThis.fetch;
/** @param {Request | string | URL} input @param {{method?: string, headers?: Headers | {[name: string]: string}, body?: NodeBodyInit, signal?: AbortSignal}} [init]
 *  @returns {Promise<Response>} */
globalThis.fetch = async function worldFetch(input, init) {
  const req = input instanceof Request ? input : new Request(input, init);
  const scripts = (IN_WORLD.getStore() ?? LATEST)?.scripts ?? [];
  for (let i = scripts.length - 1; i >= 0; i--) {
    const { match, answer } = scripts[i];
    const hit = typeof match === "function" ? match(req) : match instanceof RegExp ? match.test(req.url) : req.url.startsWith(String(match));
    if (hit) return answer(req);
  }
  throw new TypeError(`fetch failed: the world's network reaches no address (${new URL(req.url).host})`);
};
/** The node fetch the world replaced, for a test's own use outside the world. */
export const unworldedFetch = realFetch;

/* ---- the world ---- */

/** @param {Promise<unknown>[]} blocked */
async function settle(blocked) {
  for (let i = 0; i < blocked.length; i++) await blocked[i];
}

/* R1, R90: a fresh assembled store over `db` with `env`; the blocked work (migration, starts) awaited */
/** @param {DatabaseSync} db @param {AssemblyEnv} env @param {{readonly deliver?: ((owed: OwedRender) => unknown) | null, readonly releaseKeys?: readonly string[]}} [opts] */
async function assembled(db, env, opts = {}) {
  const { ctx, sql, blocked } = contextOver(db);
  const store = assembleStore(ctx, env, opts);
  await settle(blocked);
  return { ctx, sql, store, blocked };
}

/* R92: a request to the store's own route, as the store's door is asked in process */
/** A stream's surface the request reads a body as one by: a `getReader` function. @param {unknown} v @returns {boolean} */
const streamLike = (v) => (typeof v === "object" || typeof v === "function") && v !== null && "getReader" in v && typeof v.getReader === "function";
/** @param {WorldRequest} request @returns {Request} */
const storeRequest = ({ url, body = null, headers = {}, method = null }) => {
  const h = new Headers(headers);
  const m = method || (body === null || body === undefined ? "GET" : "POST");
  const b = body === null || body === undefined || m === "GET" ? undefined
    : typeof body === "string" || body instanceof Uint8Array || body instanceof ArrayBuffer || streamLike(body) ? body
    : JSON.stringify(body);
  if (b !== undefined && typeof body === "object" && !(body instanceof Uint8Array) && !(body instanceof ArrayBuffer) && !streamLike(body)
      && !h.has("content-type")) h.set("content-type", "application/json");
  return new Request(url, { method: m, headers: h, ...(b !== undefined ? { body: b, duplex: "half" } : {}) });
};
/** @param {Response} res @returns {Promise<{status: number, json: unknown} | {status: number, text: string}>} */
const answerOf = async (res) => {
  const text = await res.text();
  try { return { status: res.status, json: JSON.parse(text) }; } catch { return { status: res.status, text }; }
};

/* R92: the founder claimed through the store's own `claim` route (the bootstrap credential is the Worker's, not the world's) */
/** The store's own answer to the claim, an object whose `ok` is true. @param {unknown} v @returns {v is WorldFounder} */
const isFounder = (v) => v !== null && typeof v === "object" && "ok" in v && v.ok === true;
/** @param {AssembledStore} store @param {WorldClaim} [claim] @returns {Promise<WorldFounder>} */
async function claimOver(store, { password, handle = null } = {}) {
  const res = await store.dispatch(storeRequest({ url: "http://x/claim", body: { password, ...(handle ? { handle } : {}) } }));
  const a = await answerOf(res);
  /* the store's own envelope, read member by member: `{ok: true, result}` around the route's answer */
  const json = "json" in a ? a.json : undefined;
  const ok = json && typeof json === "object" && "ok" in json ? json.ok : undefined;
  const inner = json && typeof json === "object" && "result" in json ? json.result : undefined;
  const result = json && ok === true && inner && typeof inner === "object" ? inner : json;
  if (!isFounder(result)) throw new Error(`storeWorld: the claim was refused: ${JSON.stringify(json ?? ("text" in a ? a.text : undefined))}`);
  return result;
}

const BASES = new Map(/** @type {Array<[string, Promise<{bytes: Uint8Array, objects: Map<string, HeldObject>, founder: WorldFounder | null, ms: number}>]>} */ ([]));   /* one base for each kind: claimed or not, and the installer's name for the instance (null: none bound) */
let printed = false;
/** @param {number} t0 */
const ms = (t0) => Math.round(performance.now() - t0);

/* R91: the base of a kind, built once for the file: the migrated store (and its claim), serialised */
/** @param {boolean} claimed @param {string | null} instanceName */
function baseOf(claimed, instanceName) {
  const kind = `${claimed ? "claimed" : "unclaimed"}|${instanceName}`;
  let built = BASES.get(kind);
  if (!built) BASES.set(kind, built = (async () => {
    const t0 = performance.now();
    const db = new DatabaseSync(":memory:");
    const objects = new Map(/** @type {Array<[string, HeldObject]>} */ ([]));
    const env = { STORE: unstated({ idFromName: (/** @type {string} */ n) => n }), CAPTURES: memoryBucket(objects), ...(instanceName === null ? {} : { INSTANCE_NAME: instanceName }), BIO_NOW_MS: WORLD_NOW };
    const { store } = await assembled(db, env);
    let founder = null;
    if (claimed) founder = await claimOver(store, { password: WORLD_PASSWORD, handle: WORLD_FOUNDER_HANDLE });
    const bytes = db.serialize();
    db.close();
    return { bytes, objects, founder, ms: ms(t0) };
  })());
  return built;
}

/** R90–R94: `storeWorld({claimed?, now?, env?, instanceName?, deliver?, releaseKeys?})` answers a world over its own copy of its kind's base:
 *  `{store, ctx, sql, env, db, claimed, password, founder, now(), claim({password, handle?}), send(request), tick(ms), script(match, answer), within(fn)}`.
 *  `claimed: false` gives an unclaimed instance (for the screens that claim it); otherwise the founder (`admin`) is claimed with
 *  `WORLD_PASSWORD` and handle `WORLD_FOUNDER_HANDLE`. `now` pins `env.BIO_NOW_MS` (default `WORLD_NOW`); `env` adds bindings.
 *  `instanceName` is the slug the installer binds as `INSTANCE_NAME` for the first boot (default `WORLD_INSTANCE_NAME`); `null` binds none, as
 *  an older installation's first boot had, so instance-setup records no producing team. `deliver` is `control-plane`'s owed-render delivery,
 *  handed to `assembleStore` as the Durable Object class hands it (R1); none, a row that needs it stays owed (R67). `releaseKeys` is the list of
 *  release keys instance-setup verifies a release notice against, a test's own keys instead of the product's (a test signs with the private half).
 *  @param {WorldOptions} [options] @returns {Promise<World>} */
export async function storeWorld({ claimed = true, now = WORLD_NOW, env: extra = {}, instanceName = WORLD_INSTANCE_NAME, deliver = null, releaseKeys = null } = {}) {
  const base = await baseOf(claimed !== false, instanceName);
  const t0 = performance.now();
  const db = new DatabaseSync(":memory:");
  db.deserialize(base.bytes);
  /** @type {WorldEnv} */
  const env = { STORE: unstated({ idFromName: (/** @type {string} */ n) => n }), CAPTURES: memoryBucket(copyObjects(base.objects)), ...(instanceName === null ? {} : { INSTANCE_NAME: instanceName }), ...extra, BIO_NOW_MS: now };
  const { ctx, sql, store } = await assembled(db, env, { deliver, ...(releaseKeys ? { releaseKeys } : {}) });
  const copyMs = ms(t0);
  if (!printed) { printed = true; console.log(`storeWorld: base ${base.ms} ms, copy ${copyMs} ms`); }
  /** @type {WorldScope} */
  const scope = { scripts: [] };   /* R94: this world's network scripts */
  /** @template T @param {() => T} fn @returns {T} */
  const within = (fn) => IN_WORLD.run(scope, fn);
  /** @type {string | null | undefined} */
  let password = claimed !== false ? WORLD_PASSWORD : null;
  let founder = base.founder;
  /** @type {World} */
  const world = {
    store, ctx, env, db, sql, timing: { base: base.ms, copy: copyMs },
    get claimed() { return password !== null; },
    get password() { return password; },
    get founder() { return founder; },
    /** R93: the pinned instant */
    now: () => env.BIO_NOW_MS,
    /** R92: the founder made through the store's own `claim` route; the world then holds the password */
    async claim({ password: p, handle = null } = {}) {
      const r = await within(() => claimOver(store, { password: p, handle }));
      password = p; founder = r;
      return r;
    },
    /** R92: a store request `{url, body, headers, method?}` (as `store-request`'s `innerRequest` makes it) passed to the
     *  assembled store's `dispatch`, answering the store's own Response */
    send(request) { return within(() => store.dispatch(storeRequest(request))); },
    /** R93: the pinned clock moved on by `ms` and the scheduler's firing run at the new instant, its answer answered */
    async tick(by = 0) {
      if (!Number.isFinite(by) || by < 0) throw new Error("storeWorld: tick takes milliseconds, zero or more");
      env.BIO_NOW_MS = Number(env.BIO_NOW_MS) + by;   /* an unpinned world's (the pin removed) is NaN, as the sum was */
      return within(() => schedulerOf(ctx, env).onAlarm(env.BIO_NOW_MS));
    },
    /** R94: the network's answer for requests `match` names (a URL prefix, a RegExp or a predicate of the Request), this world's alone */
    script(match, answer) { scope.scripts.push({ match, answer }); return world; },
    /** R94: `fn` run in this world's context, so a call it makes to the network (or a module's on this world's instance) is answered by this world's scripts */
    within,
  };
  LATEST = scope;   /* a call outside any world's context reaches the latest world's network */
  return world;
}
