/* extraction's test fixture: a Durable Object storage stand-in over node:sqlite (`sql.exec` answering a cursor,
   `transactionSync` nesting as savepoints), record-core's and membership's tables, an evidence bucket, scripted fleet members
   (PDF_WORKER, OCR_WORKER), a calibration provider behaving as calibration's Provides state (R10–R12), a promotion
   registry recording the step this module registers, a hook registry stand-in (`readHooks`) when a test hands one (R69), and helpers that build capture documents in the shape
   capture's acquire answer carries. */
// fixtures-contract: store-assembly job-registrar
import { jobRegistrarStub } from "../../job-registrar-stub.mjs";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { deflateRawSync, crc32 } from "node:zlib";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { Extraction } from "../../../src/extraction/index.mjs";
import { calibrationOf, CALIBRATION_SCHEMA } from "../../../src/calibration/index.mjs";
import { registerFormat, unregisterFormat, getFormat } from "../../../src/formats.mjs";
import { registerDoctype } from "../../../../docprofile/registry.mjs";
import { registerDoctypes } from "../../../../doctypes/index.mjs";
import { promotionOver, registeredSteps } from "../promotion/fixtures.mjs";
import { accountsServing } from "../ai-accounts/fixtures.mjs";
import { registeredHomes, heldParts } from "../provenance/fixtures.mjs";
/** @import { RecordCore, EvidenceBytes } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Detection, EntrySlot } from "../../../src/formats.mjs" */
/** @import { Refusal, ServedAccount } from "../../../src/ai-accounts/index.mjs" */
/** @import { AcceptedStep } from "../promotion/fixtures.mjs" */
/** @import { JobRegistrarStub, JobRow } from "../../job-registrar-stub.mjs" */
/** @import { DocumentReader, ReadHooks, ObjectHost, ProvenanceSeam, PromotionFacts, Answer, OpAnswer, Fields } from "../../../src/extraction/index.mjs" */

/**
 * A value as JSON holds it: what the fixture's documents, chains, parts and scripted answers are made of.
 * @typedef {string | number | boolean | null | PlainList | PlainRecord} Plain
 */
/** @typedef {Plain[]} PlainList */
/** An object of `Plain` members. @typedef {{[member: string]: Plain}} PlainRecord */

/* K1737, N636: docprofile registers no content type of its own, so every suite that loads this fixture registers
   doctypes' readers, as the plane's store does (`plane/wiring.mjs`). */
registerDoctypes(registerDoctype);

/** @param {string | Uint8Array} b @returns {string} the SHA-256 of `b` (a text as UTF-8), in hex */
export const sha = (b) => createHash("sha256").update(typeof b === "string" ? Buffer.from(b) : Buffer.from(b)).digest("hex");

/* The plane's shape (K316): `sql.exec` answers workerd's cursor, an iterator read once with `toArray()` and `one()`,
   never an array, so code that indexes the answer fails here as it fails on the plane. K313: workerd refuses a
   LIKE or GLOB pattern over 50 bytes, and so does this, for a literal pattern or a bound one. */
/** @type {number} */
export const PATTERN_BYTES_MAX = 50;
/** A value node:sqlite binds to a statement's `?`: text, a number, an integer as a bigint, a blob's bytes, or null.
 *  @typedef {null | number | bigint | string | Uint8Array} SqliteValue */
/** A value in a row a statement answers: the tables here (record-core's, membership's, calibration's, this module's) declare
 *  text and integer columns only (node:sqlite answers an integer as a bigint when asked to), or null — the stores' own rows, as
 *  their modules' SQL handle (`ExtractionSql`) states them. @typedef {string | number | bigint | null} RowValue */
/** A row a statement answers, as node:sqlite hands it over. @typedef {{[column: string]: RowValue}} FixtureRow */
/**
 * workerd's cursor over a statement's rows: iterated, or read once with `toArray()` or `one()`.
 * @typedef {IterableIterator<FixtureRow, undefined, undefined> & {toArray: () => FixtureRow[], one: () => FixtureRow, readonly rowsRead: number}} FixtureCursor
 */
/** @param {FixtureRow[]} rows @returns {FixtureCursor} */
function cursor(rows) {
  let i = 0;
  return {
    /** @returns {IteratorResult<FixtureRow, undefined>} */
    next() { const row = rows[i]; return i < rows.length && row !== undefined ? (i++, { value: row, done: false }) : { value: undefined, done: true }; },
    [Symbol.iterator]() { return this; },
    toArray() { const rest = rows.slice(i); i = rows.length; return rest; },
    one() {
      const rest = this.toArray();
      const first = rest[0];
      if (rest.length !== 1 || first === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length === 0 ? "no" : "multiple"} results.`);
      return first;
    },
    get rowsRead() { return rows.length; },
  };
}
/** @param {string} q @param {unknown[]} args @returns {void} */
function checkPatterns(q, args) {
  /** @param {unknown} v @returns {number} */
  const bytes = (v) => Buffer.byteLength(String(v));
  for (const m of q.matchAll(/\b(?:LIKE|GLOB)\s+'((?:[^']|'')*)'/gi))
    if (bytes(m[1]) > PATTERN_BYTES_MAX) throw new Error("LIKE or GLOB pattern too complex: SQLITE_ERROR");
  const parts = q.split("?");
  for (let k = 0; k < parts.length - 1; k++) {
    const part = parts[k];
    if (part !== undefined && /\b(?:LIKE|GLOB)\s*$/i.test(part) && typeof args[k] === "string" && bytes(args[k]) > PATTERN_BYTES_MAX)
      throw new Error("LIKE or GLOB pattern too complex: SQLITE_ERROR");
  }
}

/**
 * The storage's SQL: `exec` runs one statement with its bindings (an `undefined` bound as null; SQLite judges each
 * binding itself) and answers its cursor.
 * @typedef {{exec: (q: string, ...args: unknown[]) => FixtureCursor}} FixtureSql
 */
/**
 * A Durable Object storage stand-in over an in-memory node:sqlite database (`db`), its tables record-core's.
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db
 * @property {FixtureSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` inside a savepoint, released when it answers and rolled back when it throws
 */
/** @returns {FixtureStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) db.exec(t);
  let n = 0;
  return {
    db,
    sql: { exec(q, ...args) {
      const a = args.map((v) => (v === undefined ? null : v));
      checkPatterns(q, a);
      /* SQLite judges each binding itself, refusing one it cannot bind, as the plane's storage does */
      return cursor(/** @type {FixtureRow[]} */ (db.prepare(q).all(.../** @type {SqliteValue[]} */ (a))));
    } },
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/* An evidence bucket stand-in (the R2 binding's shape), recording every call. */
/** What a ranged get asks for. @typedef {{range?: {offset: number, length: number}}} BucketGetOptions */
/** A call the bucket recorded: its name, its key and, for a get with options, those. @typedef {[string, string] | [string, string, BucketGetOptions]} BucketCall */
/** An object's metadata, as `head` answers it. @typedef {{key: string, size: number}} BucketHead */
/** An object the bucket holds, as `get` answers it: `arrayBuffer` its bytes, or the range asked. @typedef {{key: string, size: number, arrayBuffer: () => Promise<ArrayBuffer>}} BucketObject */
/**
 * An evidence bucket stand-in: `held` maps each key to its bytes; `calls` lists every call made.
 * @typedef {Object} FixtureBucket
 * @property {BucketCall[]} calls
 * @property {Map<string, Uint8Array>} held
 * @property {(k: string) => Promise<BucketHead | null>} head
 * @property {(k: string, o?: BucketGetOptions) => Promise<BucketObject | null>} get
 * @property {(k: string, bytes: EvidenceBytes) => Promise<{key: string}>} put the module hands it bytes (an `ArrayBuffer` or a `Uint8Array`)
 */
/** @returns {FixtureBucket} */
export function bucket() {
  const held = new Map(/** @type {[string, Uint8Array][]} */ ([]));
  /** @type {BucketCall[]} */
  const calls = [];
  /* a ranged get answers the range, as R2 does (record-core R88 passes `{range: {offset, length}}`); the call records its options */
  /** @param {string} k @param {Uint8Array} whole @param {BucketGetOptions | undefined} o @returns {BucketObject} */
  const obj = (k, whole, o) => { const r = o && o.range;
    const b = r ? whole.subarray(Math.min(r.offset, whole.length), Math.min(whole.length, r.offset + r.length)) : whole;
    return { key: k, size: whole.length, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  return {
    calls, held,
    async head(k) { calls.push(["head", k]); const whole = held.get(k); return whole !== undefined ? { key: k, size: whole.length } : null; },
    async get(k, o) { calls.push(o ? ["get", k, o] : ["get", k]); const whole = held.get(k); return whole !== undefined ? obj(k, whole, o) : null; },
    /* the module hands the bucket bytes only (an ArrayBuffer or a Uint8Array), which is all this stand-in copies */
    async put(k, bytes) { calls.push(["put", k]); held.set(k, new Uint8Array(/** @type {ArrayBuffer | Uint8Array} */ (bytes))); return { key: k }; },
  };
}

/* calibration's R10–R12 as its Provides state them, over an in-memory list; `onCalibration`'s listeners are kept
   and `fire(e)` runs them as calibration's R4 would. */
/** A live calibration the stand-in holds: its engine and version, and what else the test gives it. @typedef {{engine: string, version: string, [member: string]: Plain}} ScriptedCalibration */
/** A supersession the stand-in holds: `superseded.calibration_id` names the calibration it supersedes. @typedef {{superseded: {calibration_id: string, [member: string]: Plain}, [member: string]: Plain}} ScriptedSupersession */
/** A listener `onCalibration` took, by its module. @typedef {{module: string, fn: (e: PlainRecord) => unknown}} CalibrationListener */
/**
 * calibration's R10–R12 over in-memory lists: `asked` records each `liveCalibration` question; `fire(e)` runs the listeners.
 * @typedef {Object} FixtureCalibration
 * @property {ScriptedCalibration[]} live
 * @property {ScriptedSupersession[]} worse
 * @property {CalibrationListener[]} listeners
 * @property {{engine: string, version: string}[]} asked
 * @property {(q: {engine: string, version: string}) => ScriptedCalibration | null} liveCalibration
 * @property {(q?: {supersededId?: string | null, limit?: number}) => {supersessions: ScriptedSupersession[], limit: number, truncated: boolean}} worseSupersessions
 * @property {(module: string, fn: (e: PlainRecord) => unknown) => {ok: true} | {ok: false, reason: "LISTENER_DECLARED"}} onCalibration
 * @property {(e: PlainRecord) => unknown[]} fire each listener's answer, in registration order
 */
/**
 * @param {{live?: ScriptedCalibration[], worse?: ScriptedSupersession[], throws?: boolean}} [options] `throws`: `liveCalibration` throws, as an unreadable store does
 * @returns {FixtureCalibration}
 */
export function calibration({ live = [], worse = [], throws = false } = {}) {
  /** @type {CalibrationListener[]} */
  const listeners = [];
  return {
    live, worse, listeners, asked: [],
    liveCalibration({ engine, version }) {
      this.asked.push({ engine, version });
      if (throws) throw new Error("calibration store unreadable");
      return live.find((c) => c.engine === engine && c.version === version) || null;
    },
    worseSupersessions({ supersededId = null, limit = 200 } = {}) {
      const list = worse.filter((s) => (supersededId ? s.superseded.calibration_id === supersededId : true));
      return { supersessions: list.slice(0, limit), limit, truncated: list.length > limit };
    },
    onCalibration(module, fn) {
      if (listeners.some((l) => l.module === module)) return { ok: false, reason: "LISTENER_DECLARED" };
      listeners.push({ module, fn }); return { ok: true };
    },
    fire(e) { return listeners.map((l) => l.fn(e)); },
  };
}

/* The register a read finds a capture's home in (`provenance` R4, R74): provenance's real instance, over its published fixture (K4990, K5044). The test
   keeps its map of register rows (`rows`: digest to `{bundleId, path, encoding, bytes}`) and, for a capture kept in parts, `parts` (the whole's digest to
   `[{sha256, bytes}]`); each row is registered by the fixture's real promotion when the module first asks, so a row set after the store was made is found, and a
   digest the map does not hold answers as provenance answers an unregistered one. `partsOf` is the real answer of a multi-part capture registered by the
   fixture. */
/** A capture's register row, as the test keeps it. @typedef {{bundleId: string, path: string, encoding: string, bytes: number}} HomeRow */
/** One part of a capture kept in parts. @typedef {{sha256: string, bytes: number}} HeldPart */
/**
 * @param {Map<string, HomeRow>} rows the register rows, by digest
 * @param {Map<string, HeldPart[]> | null} [parts] each multi-part capture's parts, by the whole's digest
 * @returns {ProvenanceSeam} provenance's real instance, as `fresh({provenance})` hands it to the module
 */
export function homesOver(rows, parts = null) {
  const homes = registeredHomes();
  const done = new Map(/** @type {[string, string][]} */ ([]));
  const kept = new Map(/** @type {[string, {partsOf: (digest: string) => unknown}][]} */ ([]));
  /* each capture is registered in a bundle of its own in the fixture's record (a bundle takes one promotion, and the fixture's ids are its own); the
     answer names the bundle the test's row names */
  const sync = () => {
    for (const [digest, r] of rows) {
      if (done.has(digest)) continue;
      const own = `INFO-2026-${String(done.size + 1).padStart(4, "0")}-home`;
      const out = homes.register(digest, { bundleId: own, bytes: r.bytes, encoding: r.encoding });
      if (out.ok !== true) throw new Error(`homesOver: ${r.bundleId}: ${JSON.stringify(out)}`);
      done.set(digest, r.bundleId);
    }
    if (parts) for (const [digest, list] of parts) if (!kept.has(digest)) kept.set(digest, heldParts(digest, list));
  };
  return new Proxy(homes.provenance, {
    /** @param {string | symbol} key */
    get(real, key) {
      sync();
      if (key === "partsOf") return (/** @type {string} */ digest) => { const k = kept.get(digest); return k !== undefined ? k.partsOf(digest) : null; };
      if (key === "homeOf") return (/** @type {string} */ digest) => { const h = real.homeOf(digest); return h && done.has(digest) ? { ...h, bundleId: done.get(digest) } : h; };
      const v = real[key];
      return typeof v === "function" ? v.bind(real) : v;
    },
  });
}

/* The paying account's service a transcriber hands the reader (`reading-pipeline` R29's `accounts.accountFor`): ai-accounts' real `accountFor`, over its
   published fixture (K4990, K5044), serving `key`. The fixture enrols one member and the acts here name others, so the call carries the enrolled member in
   place of the act's, and the act's own project dropped (the fixture's group holds none of the projects these tests name). `record` (a list) is handed what the caller asked, as it was asked; `answer` replaces the real answer with one a test needs (a
   refusal from its provider's fixture, a limit). */
/** What a transcriber asks the paying account's service: the act it is for. @typedef {{act?: {kind?: string | null} | null}} AccountQuestion */
/**
 * @param {{key?: string, record?: (AccountQuestion | null | undefined)[] | null, answer?: Refusal | ServedAccount | null}} [options]
 * @returns {(q: AccountQuestion | null | undefined) => Promise<Refusal | ServedAccount>}
 */
export function payingAccount({ key = "k", record = null, answer = null } = {}) {
  const served = accountsServing({ key });
  return async (q) => {
    if (record) record.push(q);
    if (answer) return answer;
    const s = await served;
    return s.accountFor({ member: s.member, act: { kind: (q && q.act && q.act.kind) || "transcribe", member: s.member } });
  };
}

/* A fresh store with record-core, membership and this module (its figures registered, R67, as `extractionOf` does).
   `provenance` is handed to the module as `extractionOf` hands it (R65). */
/** A fleet member's binding, as the reader calls it. @typedef {{fetch: (url: string, init: {body: string}) => Promise<Response>}} FleetBinding */
/** The object's bindings handed to the module (index's `ExtractionEnv`): texts (`VERSION`, `INSTANCE_NAME`, limits) and fleet members (`PDF_WORKER`, `OCR_WORKER`).
 *  @typedef {{VERSION?: string, [binding: string]: string | FleetBinding | undefined}} FixtureEnv */
/** The Durable Object state stand-in: the storage under `storage`. @typedef {{storage: FixtureStorage}} FixtureContext */
/** A function making provenance's services over the store. @typedef {(ctx: FixtureContext, core: RecordCore, membership: Membership) => ProvenanceSeam} ProvenanceMaker */
/** promotion as the store reads it back: `p` the real registry (null when the test handed its own), `steps` what registered on it; a test's own,
 *  handed to the module as its promotion, may carry the `registerStep` the module asks of promotion (index's `PromotionSeam`).
 *  @typedef {{p: object | null, readonly steps: AcceptedStep[], registerStep?: (module: string, step: {project: (c: PromotionFacts) => unknown}) => Answer}} FixturePromotion */
/**
 * @typedef {Object} FreshOptions
 * @property {FixtureBucket} [evidence] absent is a fresh `bucket()`
 * @property {FixtureEnv} [env]
 * @property {FixtureCalibration | "module"} [cal] absent is a fresh `calibration()`; `"module"` is calibration itself over this storage
 * @property {FixturePromotion | null} [prom] absent is promotion's real registry over this store
 * @property {ProvenanceSeam | ProvenanceMaker | null} [provenance] provenance's services, or a function making them over this store
 * @property {ReadHooks | null} [readHooks]
 * @property {ObjectHost | null} [host]
 * @property {DocumentReader | null} [reader] reading-pipeline's `read`, or a test's stand-in of it
 */
/**
 * A fresh store: its storage `s` (and `ctx`), record-core, membership, the module `x`, and `rows`/`one` reading its SQL.
 * `jobs` is the registrar `pressThenPass` hands the module, once it has.
 * @typedef {Object} FreshStore
 * @property {FixtureStorage} s
 * @property {FixtureContext} ctx
 * @property {Extraction} x
 * @property {RecordCore} core
 * @property {Membership} membership
 * @property {FixtureBucket} evidence
 * @property {FixtureCalibration | object} cal the scripted calibration, or with `cal: "module"` calibration's own instance
 * @property {FixturePromotion} prom
 * @property {FixtureEnv} env
 * @property {(q: string, ...a: unknown[]) => FixtureRow[]} rows
 * @property {(q: string, ...a: unknown[]) => FixtureRow | null} one the first row, or null
 * @property {JobRegistrarStub} [jobs]
 */
/** @param {FreshOptions} [options] @returns {FreshStore} */
export function fresh({ evidence = bucket(), env = {}, cal = calibration(), prom = null, provenance = null,
                        readHooks = null, host = null, reader = null } = {}) {
  const s = storage();
  const ctx = { storage: s };
  const core = recordOf(ctx, { evidence, evidencePrefix: "bio/captures/" });
  core.migrate();
  const membership = membershipOf(ctx, { record: core });
  membership.migrate();
  /* `cal: "module"` is calibration itself (calibrationOf over this storage), its tables created. */
  const calUsed = cal === "module" ? calibrationModule(ctx, core) : cal;
  /* promotion's real registry over this store's record-core and membership: what registers is read back as `prom.steps` */
  const realPromotion = prom ? null : promotionOver({ record: core, membership });
  if (!prom) prom = { p: realPromotion, get steps() { return realPromotion ? registeredSteps(realPromotion) : []; } };
  const x = new Extraction(s, { record: core, membership, calibration: calUsed, promotion: realPromotion || prom, env, readHooks, host, reader,
                                provenance: typeof provenance === "function" ? provenance(ctx, core, membership) : provenance });
  x.registerFigures();
  x.migrate();
  return { s, ctx, x, core, membership, evidence, cal: calUsed, prom, env,
           rows: (q, ...a) => s.sql.exec(q, ...a).toArray(), one: (q, ...a) => s.sql.exec(q, ...a).toArray()[0] || null };
}

/**
 * calibration itself over the store's storage, its tables created.
 * @param {FixtureContext} ctx
 * @param {RecordCore} core
 * @returns {object} calibration's instance (calibration names no kind of it)
 */
function calibrationModule(ctx, core) {
  for (const t of CALIBRATION_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";")) if (t.trim()) ctx.storage.db.exec(t);
  return calibrationOf(ctx, { record: core });
}

/* A bundle row (record-core's `bundles`, its R37 read contract), optionally a project. */
/**
 * @param {FixtureStorage} s
 * @param {string} bundleId
 * @param {{type?: string, project?: string | null}} [options]
 * @returns {void}
 */
export function bundle(s, bundleId, { type = "information", project = null } = {}) {
  s.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version, project)
              VALUES (?, ?, 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1, ?)`, bundleId, type, project);
}

/* Holds bytes in the bucket under the digest key record-core fixes, and answers the digest. */
/**
 * @param {{readonly put: (k: string, bytes: Uint8Array) => Promise<unknown>}} b the bucket
 * @param {string | Uint8Array} bytes a text is held as its UTF-8
 * @returns {Promise<string>} the digest
 */
export async function hold(b, bytes) {
  const u8 = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  const d = sha(u8);
  await b.put(`bio/captures/${d}`, u8);
  return d;
}

/* A capture document in the shape capture's acquire answer carries it. */
/**
 * @typedef {Object} DocArgs
 * @property {string} [digest] the capture's SHA-256
 * @property {number} [bytes]
 * @property {string} [ct] the content type
 * @property {string} [format] the profiled format
 * @property {boolean} [fromText] profiled from text
 * @property {string} [locator]
 * @property {string} [retrieved]
 * @property {PlainRecord[] | null} [parts] a capture kept in parts: its parts
 * @property {PlainRecord[] | null} [chain] the provenance chain
 * @property {[string, string][]} [headers] the HTTP headers
 */
/**
 * @typedef {Object} CaptureDoc
 * @property {string} file
 * @property {string} locator
 * @property {string} retrieved
 * @property {{profiled_from_text: boolean, format: {format: string, confidence: string, signals: string[]}, jurisdiction_view: null}} profile
 * @property {PlainRecord[]} provenance_chain
 * @property {{sha256: string | undefined, bytes: number, content_type: string, transport: {http_headers: [string, string][]}}} capture
 * @property {PlainRecord[]} [parts]
 */
/** @param {DocArgs} [args] @returns {CaptureDoc} */
export function doc({ digest, bytes = 0, ct = "text/html", format = "html", fromText = false, locator = "https://a.example/x",
                      retrieved = "2026-09-27T00:00:00Z", parts = null, chain = null, headers = [["content-type", ct]] } = {}) {
  return {
    file: "snapshots/x", locator, retrieved,
    profile: { profiled_from_text: fromText, format: { format, confidence: "certain", signals: [] }, jurisdiction_view: null },
    provenance_chain: chain || [{ who: "instance t", asserts: "served", via: "direct", bound: false }],
    capture: { sha256: digest, bytes, content_type: ct, transport: { http_headers: headers } },
    ...(parts ? { parts } : {}),
  };
}

/* A scripted fleet member: `answer(body, n)` answers each call; every call is recorded. */
/**
 * What a scripted member answers: an error it throws, an OCR answer (`ocrAnswer`), or a body (`{status, body}` for a status other than 200).
 * @typedef {Error | OcrAnswer | {status?: number, body?: Plain, [member: string]: Plain | undefined}} MemberReply
 */
/** A call the member received: its URL and the request's JSON body, which reading-pipeline writes. @typedef {{url: string, body: unknown}} MemberCall */
/** @typedef {{calls: MemberCall[], fetch: (url: string, init: {body: string}) => Promise<Response>}} FixtureMember */
/**
 * @param {(body: unknown, n: number) => MemberReply | Promise<MemberReply>} answer
 * @returns {FixtureMember}
 */
export function member(answer) {
  /** @type {MemberCall[]} */
  const calls = [];
  return { calls, async fetch(url, init) {
    const body = JSON.parse(init.body);
    calls.push({ url, body });
    const a = await answer(body, calls.length);
    if (a instanceof Error) throw a;
    return new Response(JSON.stringify(a.body ?? a), { status: a.status ?? 200, headers: { "content-type": "application/json" } });
  } };
}

/* Replaces a format entry for the length of `fn` (the registry is process-wide), restoring the original after. */
/**
 * A format entry a test registers: its `format` and the slots it fills (absent slots are none, and `detect` detects nothing).
 * @typedef {{format: string, detect?: (bytes: unknown, contentType: unknown) => Detection | null, parts?: EntrySlot | null, structure?: EntrySlot | null, text?: EntrySlot | null}} TestEntry
 */
/**
 * @template T
 * @param {TestEntry} entry
 * @param {() => T | Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function withEntry(entry, fn) {
  const had = getFormat(entry.format);
  if (had) unregisterFormat(entry.format);
  registerFormat({ detect: () => null, parts: null, structure: null, text: null, ...entry });
  try { return await fn(); }
  finally { unregisterFormat(entry.format); if (had) registerFormat(had); }
}

/* (fix round 9, G126e; R103) the `pdf-page` units a reader stores for an I2 text: one per page holding text, in page order. The press and
   `op=pagetranscribe` read a capture's pages from these, never from the file. */
/** A page of an I2 text, as `pageUnits` reads it. @typedef {{page: number, text: string}} PageText */
/** A `pdf-page` text unit. @typedef {{extent: {kind: "pdf-page", page: number}, text: string, seq: number}} PageUnit */
/** @type {(text: {pages?: PageText[]} | null | undefined) => PageUnit[]} */
export const pageUnits = (text) => (text && Array.isArray(text.pages) ? text.pages : [])
  .filter((p) => p && Number.isInteger(p.page) && typeof p.text === "string" && /\S/.test(p.text))
  .map((p) => ({ extent: { kind: "pdf-page", page: p.page }, text: p.text, seq: p.page }));

/* (fix round 9, G126b, G126e; R103) the press, `op=pdfstructure&ocr=1`, which makes no OCR call and owes the pages left as one raised `ocr` job, then the
   ledger's pass that job asks for (`readHeld({kind: "ocr", detail})`, as the plane's ledger calls it), which writes by R34's rule. The registrar is
   test-support's `jobRegistrarStub`, handed in as the `registerOwe` hook once per store. Answers `{press, job, pass, x}`, `x` the pass's `reextraction`. */
/**
 * The press's answer (`op=pdfstructure&ocr=1`'s `{status, body}`), the `ocr` job it raised (none when it owed nothing), the pass that job asked for
 * (`readHeld`'s answer; null when there was no job), and that pass's `reextraction` (undefined when it carries none, null with no pass).
 * @typedef {{press: OpAnswer, job: JobRow | undefined, pass: Fields | null, x: unknown}} PressAndPass
 */
/**
 * @param {FreshStore} w
 * @param {string} d the capture's digest
 * @param {FixtureEnv} env
 * @param {{author?: string, viewer?: string}} [options]
 * @returns {Promise<PressAndPass>}
 */
export async function pressThenPass(w, d, env, { author = "member:m1", viewer = "class:admin" } = {}) {
  if (!w.jobs) { w.jobs = jobRegistrarStub(); w.x.registerOwe(w.jobs.registerJob); }
  const press = await w.x.pdfStructure({ ocr: "1", sha: d, viewer, author, env });
  const job = w.jobs.rows().find((r) => r.sha === d && r.kind === "ocr");
  const pass = job ? await w.x.readHeld({ sha: d, kind: "ocr", env, detail: job.detail }) : null;
  return { press, job, pass, x: pass && ("reextraction" in pass ? pass.reextraction : undefined) };
}

/* I2 text with per-page grain: `pages` is `[{page, text, undetermined?}]`. */
/**
 * A page's mark of text not determined.
 * @typedef {{page: number, reason: string, font: string | null, codes: string | null, count: number, rect?: number[], area_share?: number}} Undetermined
 */
/** @typedef {{page: number, text: string, undetermined?: Undetermined[]}} I2PageArgs */
/** @typedef {{page: number, text: string, undetermined: Undetermined[]}} I2Page */
/**
 * An I2 text; `extra`'s members stand beside these.
 * @typedef {{document: string, pages: I2Page[], undetermined: Undetermined[], counts: {chars: number, undetermined: number}}} I2Text
 */
/**
 * @param {I2PageArgs[]} pages
 * @param {PlainRecord} [extra] members beside the text's own
 * @returns {I2Text}
 */
export function i2(pages, extra = {}) {
  const undetermined = pages.flatMap((p) => p.undetermined || []);
  const document = pages.map((p) => p.text).filter((t) => t && t.length).join("\n");
  return { document, pages: pages.map((p) => ({ page: p.page, text: p.text, undetermined: p.undetermined || [] })),
           undetermined, counts: { chars: document.length, undetermined: undetermined.length }, ...extra };
}
/** @type {(page: number) => Undetermined} */
export const noText = (page) => ({ page, reason: "no_text_layer", font: null, codes: null, count: 1 });
/** @type {(page: number) => Undetermined} */
export const folio = (page) => ({ page, reason: "image_content_unread", font: null, codes: null, count: 0 });
/** @type {(page: number, rect?: number[]) => Undetermined} */
export const unreadImage = (page, rect = [0, 0, 100, 100]) => ({ page, reason: "image_unread", font: null, codes: "", count: 0, rect, area_share: 0.5 });

/* An OCR member answer for `pages`, one region each. */
/** An OCR region: its text, where it lies, and its confidence (a word, or a value and its basis).
 *  @typedef {{text: string, source: {kind: "pdf-page", ref: string, page: number, rect: number[]}, confidence: string | {value: number, basis: string}}} OcrRegion */
/**
 * @typedef {Object} OcrAnswer
 * @property {true} ok
 * @property {string} engine
 * @property {string} version
 * @property {string} cap
 * @property {string} measured_by
 * @property {number | null} confidence_floor
 * @property {{page: number, regions: OcrRegion[]}[]} pages
 * @property {undefined} [status] none: a member answering it answers 200
 * @property {undefined} [body] none: the answer is the body
 */
/**
 * @param {number[]} pages
 * @param {{engine?: string, version?: string, cap?: string, measured_by?: string, floor?: number | null, text?: (p: number) => string}} [options]
 * @returns {OcrAnswer}
 */
export function ocrAnswer(pages, { engine = "tess", version = "5.3", cap = "C", measured_by = "M-1", floor = null, text = (p) => `ocr text of page ${p}` } = {}) {
  return { ok: true, engine, version, cap, measured_by, confidence_floor: floor,
           pages: pages.map((p) => ({ page: p, regions: [{ text: text(p), source: { kind: "pdf-page", ref: `p${p}`, page: p, rect: [0, 0, 10, 10] },
                                                          confidence: "none" }] })) };
}

/* A .docx package (stored ZIP members deflated by node:zlib, independent of the reader under test) whose
   `word/document.xml` body is `body`; `wp`/`wr` build paragraphs and runs, `alt` an mc:AlternateContent whose branches
   are given as `[tag, inner]` pairs, Word's text box (`box`) a Choice and its Fallback copy of the same paragraphs. */
/** @param {[string, string][]} members each member's name and text @returns {Uint8Array} */
function zipOf(members) {
  /** @param {number} v */
  const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16LE(v); return b; };
  /** @param {number} v */
  const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return b; };
  /** @type {Buffer[]} */
  const out = [];
  /** @type {Buffer[]} */
  const central = [];
  let offset = 0;
  for (const [n, d] of members) {
    const data = Buffer.from(d), comp = deflateRawSync(data), name = Buffer.from(n), crc = crc32(data) >>> 0;
    const local = Buffer.concat([u32(0x04034b50), u16(20), u16(0x0800), u16(8), u16(0), u16(0), u32(crc), u32(comp.length),
                                 u32(data.length), u16(name.length), u16(0), name, comp]);
    central.push(Buffer.concat([u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(8), u16(0), u16(0), u32(crc),
                                u32(comp.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0),
                                u32(0), u32(offset), name]));
    out.push(local); offset += local.length;
  }
  const cd = Buffer.concat(central);
  return new Uint8Array(Buffer.concat([...out, cd, u32(0x06054b50), u16(0), u16(0), u16(members.length),
                                       u16(members.length), u32(cd.length), u32(offset), u16(0)]));
}
/** @type {string} */
const W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
/** @type {string} */
const MC_NS = 'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"';
/** @type {(...runs: string[]) => string} */
export const wp = (...runs) => `<w:p>${runs.join("")}</w:p>`;
/** @type {(t: string) => string} */
export const wr = (t) => `<w:r><w:t xml:space="preserve">${t}</w:t></w:r>`;
/** @type {(t: string) => string} */
export const wtbl = (t) => `<w:tbl><w:tblGrid><w:gridCol/></w:tblGrid><w:tr><w:tc>${wp(wr(t))}</w:tc></w:tr></w:tbl>`;
/** @type {(choice: string, fallback: string) => string} */
export const alt = (choice, fallback) =>
  `<mc:AlternateContent ${MC_NS}><mc:Choice Requires="wps">${choice}</mc:Choice><mc:Fallback>${fallback}</mc:Fallback></mc:AlternateContent>`;
/** @type {(paras: string[], fb?: string[]) => string} */
export const box = (paras, fb = paras) =>
  `<w:r>${alt(`<w:drawing><w:txbxContent>${paras.join("")}</w:txbxContent></w:drawing>`, `<w:pict><w:txbxContent>${fb.join("")}</w:txbxContent></w:pict>`)}</w:r>`;
/** @param {string} body the `w:body`'s content @returns {Uint8Array} */
export function docx(body) {
  const ct = '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  const rels = '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  return zipOf([["[Content_Types].xml", ct], ["_rels/.rels", rels],
                ["word/document.xml", `<?xml version="1.0"?><w:document ${W_NS}><w:body>${body}</w:body></w:document>`]]);
}

/* A .pptx package built the same way (R68): `slides` is each slide's `p:spTree` body, in deck order, declared by
   `ppt/presentation.xml`'s `sldIdLst`; `psp` builds a text shape, `palt` an mc:AlternateContent of a Choice and its
   Fallback (PowerPoint's p14 graphic frame and the picture of it). */
/** @type {string} */
const PML_NS = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
/** @type {string} */
const RELS_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
/** @type {string} */
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
/** @type {(t: string) => string} */
export const psp = (t) => `<p:sp><p:txBody><a:p><a:r><a:t>${t}</a:t></a:r></a:p></p:txBody></p:sp>`;
/** @type {(choice: string, fallback: string) => string} */
export const palt = (choice, fallback) =>
  `<mc:AlternateContent ${MC_NS}><mc:Choice Requires="p14">${choice}</mc:Choice><mc:Fallback>${fallback}</mc:Fallback></mc:AlternateContent>`;
/** @param {string[]} slides each slide's `p:spTree` content, in deck order @returns {Uint8Array} */
export function pptx(slides) {
  const ct = '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>'
    + slides.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join("")
    + '</Types>';
  /** @param {string[][]} list each relationship's id, type and target */
  const rels = (list) => `<?xml version="1.0"?><Relationships xmlns="${RELS_NS}">`
    + list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`).join("") + "</Relationships>";
  const pres = `<?xml version="1.0"?><p:presentation ${PML_NS}><p:sldIdLst>`
    + slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 10}"/>`).join("") + "</p:sldIdLst></p:presentation>";
  return zipOf([["[Content_Types].xml", ct], ["_rels/.rels", rels([["rId1", "officeDocument", "ppt/presentation.xml"]])],
                ["ppt/presentation.xml", pres],
                ["ppt/_rels/presentation.xml.rels", rels(slides.map((_, i) => [`rId${i + 10}`, "slide", `slides/slide${i + 1}.xml`]))],
                ...slides.map(/** @returns {[string, string]} */ (tree, i) => [`ppt/slides/slide${i + 1}.xml`,
                  `<?xml version="1.0"?><p:sld ${PML_NS}><p:cSld><p:spTree>${tree}</p:spTree></p:cSld></p:sld>`])]);
}
