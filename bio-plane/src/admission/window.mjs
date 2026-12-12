/* admission's store side: R21's window, counted per source in the store (K2038). Cloudflare's rate-limiting binding
   allows periods of 10 or 60 seconds only, so "300 in any 10 minutes" is counted here, in one table this module
   declares through record-core (its R21), and reached by one store-internal route, `doorwindow` (op-declarations R6:
   no spec, no caller), which `plane` composes into the store's route map as it does every module's map.

   WHAT IS KEPT. A row holds a source's keyed fingerprint, a bucket (the window's number) and a count, nothing else; a
   source's rows are dropped once both of its buckets have passed. The fingerprint is `doorbell` R12's, made by the
   doorbell's own `sourceFingerprint` under the same key (the `KNOCK_FINGERPRINT_KEY` binding, else the instance's key
   in doorbell's `knock_key`), so the connecting address the Worker hands in the request's body is digested here and
   never kept, logged or answered. A request that states no address counts under one shared source of its own.
   T43 (T43-21; K2708, K2719): reached through `doorbellOf(ctx)`, no longer through capture's held copy, which T44
   deletes (N870); this module imports nothing of `capture`. */
import { recordOf } from "../record-core/index.mjs";
import { doorbellOf } from "../doorbell/index.mjs";
import { DOOR_WINDOW, DOOR_WINDOW_STATED, SESSION_WINDOW, SESSION_WINDOW_STATED, UNSTATED_SOURCE, doorWindowEstimate,
         doorRetryAfter } from "./index.mjs";
/** @import { TableEntry } from '../record-core/index.mjs' */
/** @import { DoorbellContext, DoorbellStorage, DoorbellSql } from '../doorbell/index.mjs' */
/** @import { WindowBound } from './index.mjs' */

/**
 * The keyed fingerprint of a connecting address (doorbell R12's, or a host's own in its place).
 * @typedef {(address: string) => Promise<string> | string} Fingerprint
 */
/**
 * What `admissionOf` declares its tables through: record-core's instance, or a stand-in holding its `declareTable`,
 * whose answer is read for `ok` and a refusal's `reason`.
 * @typedef {{readonly declareTable: (module: string, entries: TableEntry[]) => {readonly ok: boolean, readonly reason?: string}}} TableDeclarer
 */
/**
 * What `admissionOf` may be handed beside the context: the record-core instance, a fingerprint in place of the doorbell's,
 * and how often the counts are written (milliseconds).
 * @typedef {Object} AdmissionDeps
 * @property {TableDeclarer | undefined} [record] none, `recordOf(ctx)`
 * @property {Fingerprint | undefined} [fingerprint] none, the doorbell's `sourceFingerprint` for the storage
 * @property {number | undefined} [flushMs] none, `WINDOW_FLUSH_MS`
 */
/**
 * One request asked of the window (R21, R27): the connecting address, the instant in milliseconds (a number or its text;
 * any other value is the clock's now), whether to count (exactly `false` asks the fingerprint alone, T38) and a live
 * session's token digest (64 hex; any other value counts by source, T49).
 * @typedef {Object} WindowAsk
 * @property {string | null} [address]
 * @property {unknown} [now]
 * @property {boolean} [count]
 * @property {string | null} [session]
 */
/**
 * T38: the fingerprint alone, nothing counted.
 * @typedef {{source: string, refused?: undefined, stated?: undefined, retryAfter?: undefined, window?: undefined}} SourceOnly
 */
/**
 * R21, R27: the request counted.
 * @typedef {{source: string, refused: false, stated?: undefined, retryAfter?: undefined, window?: "session"}} WindowCounted
 */
/**
 * R21, R27: the request refused at the window's bound, `stated` the bound's sentence and `retryAfter` the wait in whole
 * seconds; `window: "session"` when it was a session's own window.
 * @typedef {{source: string, refused: true, stated: string, retryAfter: number, window?: "session"}} WindowRefused
 */
/** What the window answers one request. @typedef {SourceOnly | WindowCounted | WindowRefused} WindowAnswer */
/** One key's counts in memory: a bucket's count, and the buckets changed since the last write.
 * @typedef {{buckets: Map<number, number>, dirty: Set<number>}} KeyCounts */
/** One table's counts in memory: its key column, its newest bucket and its keys' counts.
 * @typedef {{column: string, newest: number, keys: Map<string, KeyCounts>}} TableCounts */
/** One table this module declares, as record-core R21 classes it.
 * @typedef {{readonly name: string, readonly purge: "exempt", readonly expunge: "none", readonly export: "never",
 *   readonly sight: "group", readonly derive: "stored", readonly version_chain: false}} AdmissionTable
 */

export { UNSTATED_SOURCE };
export const DOOR_WINDOW_TABLE = "admission_door_window";
export const SESSION_WINDOW_TABLE = "admission_session_window";

const SCHEMA = `CREATE TABLE IF NOT EXISTS ${DOOR_WINDOW_TABLE} (
  source TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (source, bucket)
)`;
/* R27 (T49): a signed-in session's own window, kept as the SHA-256 digest of its token (never the token), the bucket and
   the count, nothing else; dropped once both buckets have passed. */
const SESSION_SCHEMA = `CREATE TABLE IF NOT EXISTS ${SESSION_WINDOW_TABLE} (
  session TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (session, bucket)
)`;
const SESSION_DIGEST = /^[0-9a-f]{64}$/;

/* record-core R21's classes: counts, cleared by no purge (a purge must not reopen a window), exported never, seen by
   no member, stored. */
/** @type {readonly AdmissionTable[]} */
export const ADMISSION_TABLES = Object.freeze([DOOR_WINDOW_TABLE, SESSION_WINDOW_TABLE].map((name) => Object.freeze({
  name, purge: "exempt", expunge: "none", export: "never", sight: "group", derive: "stored", version_chain: false })));

/** @type {WeakMap<DoorbellStorage, DoorWindow>} */
const instances = new WeakMap();

/* R21 (fix round 10, cause 27b): the counts are kept in memory and written to the store at most every this many
   milliseconds, so fifty counts change a row or two, not fifty; an object restarting loses at most this much. */
/**
 * @type {number}
 * @bound the counts are written to the store at most every 5 seconds (5000 milliseconds)
 */
export const WINDOW_FLUSH_MS = 5000;

/**
 * A storage's window, as `admissionOf` answers it and `admissionOps` takes it: the kind of the class below, named so
 * that its users may state it (the class itself is not exported).
 * @typedef {DoorWindow} AdmissionWindow
 */
/** A storage's window: its counts in memory, written to its two tables at most every `flushMs`. */
class DoorWindow {
  /** @param {{storage: DoorbellStorage, fingerprint: Fingerprint, flushMs?: number}} parts */
  constructor({ storage, fingerprint, flushMs = WINDOW_FLUSH_MS }) {
    /** @type {DoorbellStorage} */
    this.storage = storage;
    /** @type {DoorbellSql} */
    this.sql = storage.sql;
    /** @type {Fingerprint} */
    this.fingerprint = fingerprint;
    /** @type {number} */
    this.flushMs = flushMs;
    /* `table` -> { column, newest, keys: Map(key -> { buckets: Map(bucket -> count), dirty: Set(bucket) }) } */
    /** @type {Map<string, TableCounts>} */
    this.mem = new Map(/** @type {Array<[string, TableCounts]>} */ ([]));
    /** @type {NodeTimer | null} */
    this.timer = null;
  }

  /** Creates the two tables where they are not. @returns {void} */
  migrate() { this.sql.exec(SCHEMA); this.sql.exec(SESSION_SCHEMA); }

  /** @param {string} q @param {...(string | number)} a @returns {Record<string, unknown>[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {() => void} fn @returns {void} */
  #tx(fn) { return typeof this.storage.transactionSync === "function" ? this.storage.transactionSync(fn) : fn(); }

  /* R21, R27: one request to a public op, asked of a window at `now`: refused at an estimate of `limit` or more
     (counting nothing), else counted. `{ source, refused: false }` or `{ source, refused: true, stated, retryAfter }`;
     `source` is the fingerprint, for the stamps control-plane passes on (credentials R38's `source`).
     T38 (N792; K2247): `count: false` asks the fingerprint alone, for `sourceOf` when the Worker holds no key: `{ source }`,
     and the window is neither read, counted, refused nor written (no row, no dropped bucket). Only exactly `false` asks
     so; any other value counts, as every request to a public op does.
     T49 (R27): `session`, the SHA-256 digest (64 hex) of a live session's token that the Worker presents for a public
     read, counts the request in that session's window (`SESSION_WINDOW`) and not in the source's, which is neither
     read nor written; the answer then carries `window: "session"`. Any other value of `session` is no digest and is
     ignored: the request is counted by source. */
  /**
   * @param {WindowAsk} [asked]
   * @returns {Promise<WindowAnswer>}
   * @bound a source's window: DOOR_WINDOW, at most 300 requests from one source in any 10 minutes; a session's window:
   * SESSION_WINDOW, at most 3000 requests from one signed-in session in any 10 minutes
   */
  async doorWindow({ address = null, now = null, count = true, session = null } = {}) {
    const stated = typeof address === "string" && address.trim() !== "";
    const source = stated ? String(await this.fingerprint(address.trim())) : UNSTATED_SOURCE;
    if (count === false) return { source };
    const nowMs = now !== null && now !== "" && Number.isFinite(Number(now)) ? Number(now) : Date.now();
    if (typeof session === "string" && SESSION_DIGEST.test(session))
      return { ...this.#counted(SESSION_WINDOW_TABLE, "session", session, SESSION_WINDOW, SESSION_WINDOW_STATED, source, nowMs),
               window: "session" };
    return this.#counted(DOOR_WINDOW_TABLE, "source", source, DOOR_WINDOW, DOOR_WINDOW_STATED, source, nowMs);
  }

  /* One window's count (R21's, R27's), the same two-bucket estimate over `table`'s `column` = `key`, judged from the
     counts in memory (27b). A key's stored rows are read once, when it is first counted after the object starts. */
  /**
   * @param {string} table @param {string} column @param {string} key @param {WindowBound} bound @param {string} stated
   * @param {string} source @param {number} nowMs
   * @returns {WindowCounted | WindowRefused}
   */
  #counted(table, column, key, { limit, windowMs }, stated, source, nowMs) {
    const bucket = Math.floor(nowMs / windowMs);
    const elapsedFrac = (nowMs - bucket * windowMs) / windowMs;
    let t = this.mem.get(table);
    if (!t) this.mem.set(table, t = { column, newest: bucket, keys: new Map(/** @type {Array<[string, KeyCounts]>} */ ([])) });
    t.newest = Math.max(t.newest, bucket);
    let k = t.keys.get(key);
    if (!k) {
      const held = this.#rows(`SELECT bucket, count FROM ${table} WHERE ${column} = ? AND bucket IN (?, ?)`,
        key, bucket, bucket - 1);
      t.keys.set(key, k = { buckets: new Map(held.map(bucketCount)), dirty: new Set() });
    }
    const prev = k.buckets.get(bucket - 1) ?? 0, cur = k.buckets.get(bucket) ?? 0;
    if (doorWindowEstimate({ prev, cur, elapsedFrac }) >= limit)
      return { source, refused: true, stated, retryAfter: doorRetryAfter({ prev, cur, elapsedFrac, limit, windowMs }) };
    k.buckets.set(bucket, cur + 1);
    k.dirty.add(bucket);
    this.#schedule();
    return { source, refused: false };
  }

  /** @returns {void} */
  #schedule() {
    if (this.timer !== null) return;
    this.timer = setTimeout(() => { this.timer = null; this.flush(); }, this.flushMs);
    if (typeof this.timer === "object" && typeof this.timer.unref === "function") this.timer.unref();
  }

  /* Writes the counts changed since the last write, and drops the buckets both of whose windows have passed, from the
     store and from memory. A write that fails keeps the counts for the next one and never throws (the window fails open). */
  /** @returns {void} */
  flush() {
    if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; }
    try {
      this.#tx(() => {
        for (const [table, t] of this.mem) {
          const oldest = t.newest - 1;
          this.sql.exec(`DELETE FROM ${table} WHERE bucket < ?`, oldest);
          for (const [key, k] of t.keys) {
            for (const b of k.dirty) {
              if (b < oldest) continue;
              this.sql.exec(`INSERT INTO ${table} (${t.column}, bucket, count) VALUES (?, ?, ?)
                             ON CONFLICT(${t.column}, bucket) DO UPDATE SET count = excluded.count`, key, b, k.buckets.get(b));
            }
          }
        }
      });
    } catch (e) {
      console.warn("admission: the door's window counts were not written; they are kept for the next write");
      this.#schedule();
      return;
    }
    for (const t of this.mem.values()) {
      for (const [key, k] of t.keys) {
        k.dirty.clear();
        for (const b of [...k.buckets.keys()]) if (b < t.newest - 1) k.buckets.delete(b);
        if (k.buckets.size === 0) t.keys.delete(key);
      }
    }
  }
}


/** A stored row's bucket and count, as numbers. @param {Record<string, unknown>} r @returns {[number, number]} */
const bucketCount = (r) => [Number(r.bucket), Number(r.count)];

/** The one instance for a Durable Object's storage: it migrates its table and declares it (record-core R21). `deps`
 *  may name the record-core instance, and `fingerprint(address)` in place of the doorbell's (its R12) for a host with
 *  none. The doorbell's instance for the storage is reached at the first fingerprint asked, not at creation. The context
 *  is one both record-core and the doorbell take, as every caller hands it.
 * @param {DoorbellContext} ctx
 * @param {AdmissionDeps} [deps]
 * @returns {DoorWindow}
 * @throws {Error} when record-core refuses the tables' declaration for any reason but their being declared already */
export function admissionOf(ctx, deps = {}) {
  /** @type {DoorbellContext | (DoorbellStorage & {readonly storage?: undefined})} a bare storage is still read as the
      storage itself, which no caller hands (ARCH: "A user states the host its providers accept") */
  const given = ctx;
  const storage = given && given.storage ? given.storage : given;
  let a = instances.get(storage);
  if (!a) {
    const record = deps.record || recordOf(ctx);
    /** @type {Fingerprint} */
    const fingerprint = typeof deps.fingerprint === "function" ? deps.fingerprint
      : (address) => doorbellOf(ctx).sourceFingerprint(address);
    a = new DoorWindow({ storage, fingerprint, flushMs: deps.flushMs ?? WINDOW_FLUSH_MS });
    a.migrate();
    const d = record.declareTable("admission", ADMISSION_TABLES.map((t) => ({ ...t })));
    if (d && d.ok === false && d.reason !== "TABLE_DECLARED")
      throw new Error(`admission: record-core refused its table: ${d.reason}`);
    instances.set(storage, a);
  }
  return a;
}

/* The ops this module answers, as entries of the plane's one route map (plane R5). `doorwindow` is store-internal
   (op-declarations R6): the Worker's own count of a request to a public op, the address in the body, never the query;
   with the body's `count: false` (T38; R21), the fingerprint alone, nothing counted or written; with a `session` digest
   (T49; R27), the session's own window. */
/**
 * @param {DoorWindow} a the storage's window (`admissionOf`)
 * @param {URL} url the store request's address, read for nothing
 * @param {unknown} body the store request's parsed body, guarded here: its `address`, `now`, `count` and `session`
 * @returns {{doorwindow: () => Promise<WindowAnswer>}}
 */
export function admissionOps(a, url, body) {
  const b = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  return {
    doorwindow: () => a.doorWindow({ address: "address" in b && typeof b.address === "string" ? b.address : null,
                                     now: ("now" in b ? b.now : undefined) ?? null,
                                     count: !("count" in b) || b.count !== false,
                                     session: "session" in b && typeof b.session === "string" ? b.session : null }),
  };
}
