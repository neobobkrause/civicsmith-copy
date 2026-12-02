/* A Durable Object storage stand-in for record-core's tests, at the plane's shape: `sql.exec(query, ...bindings)`
   answers a CURSOR, as workerd's does, never an array (rows are read by iterating it, or its `toArray()`/`one()`;
   `[0]` or `.length` of it is undefined), and refuses a LIKE or GLOB pattern over workerd's 50 bytes, which
   node:sqlite does not (K313, K316); `transactionSync(fn)` rolls back everything `fn` wrote when it throws and nests
   as savepoints. Over node:sqlite (SQLite, the engine a Durable Object runs). The plane's Miniflare suites
   (`test/stats-disclosure.test.mjs`, `test/members.test.mjs`) exercise the same module inside a real Durable Object. */
import { DatabaseSync } from "node:sqlite";
import { RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
/** @import { Row, SqlValue, EvidenceBytes, UploadedPart } from "../../../src/record-core/index.mjs" */

/**
 * A statement's rows, as workerd's cursor hands them: read by iterating it, by `toArray()` (the rows not yet read) or by
 * `one()` (the one row left, else it throws). A `RecordStorage`'s SQL answers it where record-core asks for an
 * `Iterable<Row>`.
 * @typedef {{next: () => IteratorResult<Row, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => Row[], one: () => Row}} Cursor
 */
/**
 * The stand-in's SQL, record-core's `SqlHandle` answering a `Cursor`; it states no `databaseSize`.
 * @typedef {{exec: (query: string, ...bindings: unknown[]) => Cursor, readonly databaseSize?: number}} TestSql
 */
/**
 * The stand-in storage, a record-core `RecordStorage` with its SQL always present and the node:sqlite database under
 * it (`db`) for a test's own statements.
 * @typedef {Object} TestStorage
 * @property {TestSql} sql
 * @property {DatabaseSync} db
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` as one savepoint, rolled back when it throws
 * @property {undefined} [storage] never present: a storage is not a Durable Object's state
 */
/** What node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | ArrayBufferView} Bindable */

export const WORKERD_PATTERN_CAP = 50;

/** An error as node:sqlite throws it, with its `code`. @param {Error} e @param {string} code */
const coded = (e, code) => Object.assign(e, { code });

/* The value node:sqlite binds for `given` at parameter `at` (from 1), as node:sqlite itself would bind it: undefined
   binds as null; a boolean as the INTEGER 1 or 0 (so a bigint: a number binds as a REAL) and an ArrayBuffer as the blob
   of its bytes, as node:sqlite binds them. A value node:sqlite refuses (a symbol, an object or a function; a bigint
   outside SQLite's 64-bit integers) throws here the error node:sqlite throws for it, its message and `code`, before the
   statement runs, as node:sqlite's does. */
/** @param {unknown} given @param {number} at @returns {Bindable} */
function bindable(given, at) {
  const v = given instanceof ArrayBuffer ? new Uint8Array(given) : given;
  if (v === undefined || v === null) return null;
  if (typeof v === "string" || typeof v === "number") return v;
  if (typeof v === "bigint") {
    if (v > 9223372036854775807n || v < -9223372036854775808n)
      throw coded(new TypeError("BigInt value is too large to bind."), "ERR_INVALID_ARG_VALUE");
    return v;
  }
  if (typeof v === "boolean") return v ? 1n : 0n;
  if (ArrayBuffer.isView(v)) return v;
  throw coded(new TypeError(`Provided value cannot be bound to SQLite parameter ${at}.`), "ERR_INVALID_ARG_TYPE");
}

/* The bindings node:sqlite is handed for `args`. node:sqlite reads a FIRST binding that is an object or a function (not
   bytes) as named parameters, which no statement here names: one with an own enumerable key is refused with node:sqlite's
   own error naming the key ("Unknown named parameter '<key>'", ERR_INVALID_STATE), and one with none binds nothing, the
   parameters after it numbered from 1, as node:sqlite numbers them. */
/** @param {unknown[]} args @returns {Bindable[]} */
function bindingsOf(args) {
  const first = args[0];
  const named = first !== null && (typeof first === "object" || typeof first === "function")
    && !ArrayBuffer.isView(first) && !(first instanceof ArrayBuffer);
  if (named) {
    const [key] = Object.keys(first);
    if (key !== undefined) throw coded(new Error(`Unknown named parameter '${key}'`), "ERR_INVALID_STATE");
  }
  return (named ? args.slice(1) : args).map((v, i) => bindable(v, i + 1));
}

/** A row node:sqlite answers, copied into a plain object column by column, in its order.
 *  @param {{[column: string]: null | number | bigint | string | Uint8Array}} r @returns {Row} */
function rowOf(r) {
  /** @type {{[column: string]: SqlValue}} */
  const row = {};
  for (const [column, value] of Object.entries(r))
    Object.defineProperty(row, column, { value, writable: true, enumerable: true, configurable: true });
  return row;
}

/** @param {Row[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const value = rows[i];
      if (i < rows.length && value !== undefined) { i++; return { done: false, value }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const only = rest[0];
      if (rest.length !== 1 || only === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return only;
    },
  };
  return c;
}

/* The patterns a statement would hand SQLite's LIKE or GLOB: its quoted literals, and, when it binds one, every
   string it binds (a superset, so a long bound pattern is never missed). */
/** @param {string} q the statement @param {unknown[]} args its bindings @returns {string[]} */
export function patternsOf(q, args) {
  const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => (m[1] ?? "").replace(/''/g, "'"));
  const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
  return [...literal, ...bound];
}

/** A fresh stand-in storage, over a new node:sqlite database at `file` (in memory by default) or over the test's own
 *  `db`, with record-core's schema made unless `schema` is false.
 *  @param {{schema?: boolean, file?: string, db?: DatabaseSync | null}} [options]
 *  @returns {TestStorage} */
export function storage({ schema = true, file = ":memory:", db: over = null } = {}) {
  const db = over ?? new DatabaseSync(file);
  let n = 0;
  /** @type {TestSql} */
  const sql = {
    exec(q, ...args) {
      if (patternsOf(q, args).some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...bindingsOf(args)).map(rowOf) : (st.run(...bindingsOf(args)), []));
    },
  };
  /** @type {TestStorage} */
  const s = {
    sql, db,
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
  if (schema) {
    const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    for (const t of bare.split(";")) if (t.trim()) db.exec(t);
  }
  return s;
}

/**
 * A call a bucket stand-in received: its name, the key, and the options it was given, where it takes some.
 * @typedef {["head" | "get" | "createMultipartUpload" | "complete" | "abort", string] | ["get", string, GetOptions] | ["put", string, PutOptions | undefined]} BucketCall
 */
/** What `put` is told of the bytes: their digest. @typedef {{sha256: string}} PutOptions */
/**
 * R2's `range` a multipart stand-in's `get` answers: `{offset, length}` (either may be left out) or `{suffix}`.
 * @typedef {{range?: {offset?: number | null, length?: number | null, suffix?: number | null} | null}} GetOptions
 */
/**
 * An evidence bucket stand-in: the calls it received and the objects it holds. Its `get` answers `{key, bytes}`, the
 * bytes as they were put, and, as R2's object, `arrayBuffer()` answering them (bytes held as a typed array).
 * @typedef {Object} TestBucket
 * @property {BucketCall[]} calls
 * @property {Map<string, EvidenceBytes>} held
 * @property {(key: string) => Promise<{key: string, size: number | undefined} | null>} head
 * @property {(key: string) => Promise<{key: string, bytes: EvidenceBytes, arrayBuffer: () => Promise<ArrayBuffer>} | null>} get
 * @property {(key: string, bytes: EvidenceBytes, options?: PutOptions) => Promise<{key: string}>} put
 * @property {never} [createMultipartUpload] a plain bucket has no multipart upload (R87 asks `multipartBucket`)
 */

/* What `.length` reads of bytes the bucket holds: a string's or a typed array's; an ArrayBuffer, a DataView or a stream
   has none. */
/** @param {EvidenceBytes} bytes @returns {number | undefined} */
function lengthOf(bytes) {
  if (typeof bytes === "string") return bytes.length;
  if (ArrayBuffer.isView(bytes) && "length" in bytes && typeof bytes.length === "number") return bytes.length;
  return undefined;
}

/* An evidence bucket stand-in: the calls it received, and the objects it holds. */
/** @returns {TestBucket} */
export function bucket() {
  const held = new Map(/** @type {Array<[string, EvidenceBytes]>} */ ([]));
  /** @type {BucketCall[]} */
  const calls = [];
  return {
    calls, held,
    async head(k) { calls.push(["head", k]); const b = held.get(k); return b !== undefined ? { key: k, size: lengthOf(b) } : null; },
    async get(k) {
      calls.push(["get", k]); const b = held.get(k);
      if (b === undefined) return null;
      const view = ArrayBuffer.isView(b) ? b : null;
      return { key: k, bytes: b, async arrayBuffer() {
        if (!view) throw new TypeError("Cannot read properties of undefined (reading 'slice')");
        return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength);
      } };
    },
    async put(k, bytes, opts) { calls.push(["put", k, opts]); held.set(k, bytes); return { key: k }; },
  };
}

/**
 * What a multipart stand-in measured (R87): the parts handed out by `get` and not yet taken by an `uploadPart` (`out`;
 * `peak`, the most at once), the uploads begun, completed and aborted, and each part uploaded as `[key, part, bytes]`.
 * @typedef {{out: number, peak: number, begun: number, completed: number, aborted: number, uploaded: Array<[string, number, number]>}} UploadState
 */
/**
 * An object a multipart stand-in's `get` answers, as R2's: the object's size, the range read, and its bytes by
 * `arrayBuffer()`.
 * @typedef {{key: string, size: number | undefined, range?: {offset: number, length: number}, arrayBuffer: () => Promise<ArrayBuffer>}} TestObject
 */
/**
 * One multipart upload of the stand-in's, a record-core `MultipartUpload`.
 * @typedef {Object} TestUpload
 * @property {(n: number, bytes: Uint8Array) => Promise<UploadedPart>} uploadPart
 * @property {(parts: UploadedPart[]) => Promise<{key: string, size: number}>} complete
 * @property {() => Promise<void>} abort
 */
/**
 * An evidence bucket stand-in with R2's multipart upload, a record-core `EvidenceBucket`, with the calls it received,
 * the objects it holds and what it measured.
 * @typedef {Object} TestMultipartBucket
 * @property {BucketCall[]} calls
 * @property {Map<string, EvidenceBytes>} held
 * @property {(key: string) => Promise<{key: string, size: number | undefined} | null>} head
 * @property {(key: string, options?: GetOptions | null) => Promise<TestObject | null>} get
 * @property {(key: string, bytes: EvidenceBytes, options?: PutOptions) => Promise<{key: string}>} put
 * @property {UploadState} state
 * @property {(key: string) => Promise<TestUpload>} createMultipartUpload
 */

/* An evidence bucket stand-in with R2's multipart upload (`createMultipartUpload(key)` → `{uploadPart, complete, abort}`),
   recording what R87 needs measured: the parts it handed out by `get` and not yet taken by an `uploadPart` (`peak` is the
   most it ever had out at once), the uploads begun, completed and aborted, and the objects it holds. An object's `get`
   answers as R2's does, with `arrayBuffer()`. A part that is not the last must be `minPart` bytes at least, as R2's. */
/** @param {{minPart?: number, failComplete?: string | null}} [options] `failComplete`: every `complete` throws it
 *  @returns {TestMultipartBucket} */
export function multipartBucket({ minPart = 0, failComplete = null } = {}) {
  const base = bucket();
  /** @type {UploadState} */
  const state = { out: 0, peak: 0, begun: 0, completed: 0, aborted: 0, uploaded: [] };
  return {
    calls: base.calls, held: base.held, head: base.head,
    async get(k, opts) {
      base.calls.push(opts && opts.range ? ["get", k, opts] : ["get", k]);
      const whole = base.held.get(k);
      if (whole === undefined) return null;
      /* R2's `range` (K4855): `{offset, length}` or `{suffix}`; `size` stays the object's, the body is the range's.
         Bytes held as anything but a typed array (a string, an ArrayBuffer, a stream) have no `subarray` and no `buffer`. */
      const view = ArrayBuffer.isView(whole) ? whole : null;
      let bytes = view;
      /** @type {{offset: number, length: number} | undefined} */
      let range;
      const r = opts && opts.range;
      if (r) {
        if (!view || !("subarray" in view)) throw new TypeError("whole.subarray is not a function");
        const offset = r.suffix != null ? Math.max(0, view.length - r.suffix) : Math.min(r.offset ?? 0, view.length);
        const end = r.suffix != null ? view.length : Math.min(view.length, r.length != null ? offset + r.length : view.length);
        bytes = view.subarray(offset, end); range = { offset, length: end - offset };
      }
      state.out += 1; state.peak = Math.max(state.peak, state.out);
      const body = bytes;
      return { key: k, size: lengthOf(whole), ...(range ? { range } : {}), async arrayBuffer() {
        if (!body) throw new TypeError("Cannot read properties of undefined (reading 'slice')");
        return body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength);
      } };
    },
    put: base.put,
    state,
    async createMultipartUpload(k) {
      base.calls.push(["createMultipartUpload", k]); state.begun += 1;
      const parts = new Map(/** @type {Array<[number, Uint8Array]>} */ ([])); let done = false;
      return {
        async uploadPart(n, bytes) {
          if (done) throw new Error("upload is over");
          state.out = Math.max(0, state.out - 1);
          parts.set(n, new Uint8Array(bytes)); state.uploaded.push([k, n, bytes.length]);
          return { partNumber: n, etag: `e${n}` };
        },
        async complete(list) {
          if (done) throw new Error("upload is over");
          if (failComplete) { done = true; throw new Error(failComplete); }
          const found = list.map((p) => parts.get(p.partNumber));
          /** @type {Uint8Array[]} */
          const ordered = [];
          for (const b of found) if (b) ordered.push(b);
          if (ordered.length !== found.length || ordered.some((b, i) => i < ordered.length - 1 && b.length < minPart)) { done = true; throw new Error("a part is below the minimum part size"); }
          const whole = new Uint8Array(ordered.reduce((n, b) => n + b.length, 0)); let at = 0;
          for (const b of ordered) { whole.set(b, at); at += b.length; }
          done = true; base.held.set(k, whole); state.completed += 1; base.calls.push(["complete", k]);
          return { key: k, size: whole.length };
        },
        async abort() { done = true; state.aborted += 1; base.calls.push(["abort", k]); },
      };
    },
  };
}
