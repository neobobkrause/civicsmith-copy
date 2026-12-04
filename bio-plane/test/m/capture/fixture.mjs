/* capture's test fixture: a Durable Object storage stand-in over node:sqlite (`sql.exec`, `transactionSync` nesting
   as savepoints), record-core's tables, membership's and credentials' (K789: the signer keys R69 reads are credentials',
   its R11, built after membership as the host builds them), the two tables of provenance's stated read contract that
   capture joins (`register`, `captured_locators`: provenance R48, only the contract's columns), an evidence bucket,
   and stand-ins for the providers capture reaches (host-governor, provenance), each behaving as its Provides state.
   Attestation is never stood in for: R68 reaches its real `attest` (attestation R1–R3), whose authorities and archive
   answer through a scripted network (`network`, `granted`). */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { Capture } from "../../../src/capture/index.mjs";
import { holdsRegister } from "../provenance/fixtures.mjs";
/** @import { SqlRow, CaptureEnv, ProvenanceInstance, Fields } from "../../../src/capture/index.mjs" */
/** @import { EvidenceBytes, RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { AdmitQuery, ReportQuery, ConfigQuery } from "../../../src/host-governor/index.mjs" */
/** @import { CaptureGovernor } from "../../../src/acquisition/index.mjs" */

/** The hex SHA-256 of text (its UTF-8) or bytes. @param {string | Uint8Array} b @returns {string} */
export const sha = (b) => createHash("sha256").update(typeof b === "string" ? Buffer.from(b) : Buffer.from(b)).digest("hex");

/** The stand-in's SQL: `exec` runs one statement and answers every row it reads, as a list (none for a write).
 *  @typedef {{exec: (query: string, ...bindings: unknown[]) => SqlRow[]}} FixtureSql */
/** The stand-in storage: capture's `CaptureStorage` (its SQL and `transactionSync`), with the node:sqlite database under it
 *  (`db`) for a test's own statements.
 *  @typedef {Object} FixtureStorage
 *  @property {DatabaseSync} db
 *  @property {FixtureSql} sql
 *  @property {<T>(fn: () => T) => T} transactionSync runs `fn` as one savepoint, rolled back when it throws */
/** What node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | Uint8Array} Bindable */

/** An error as node:sqlite throws it, with its `code`. @param {Error} e @param {string} code @returns {Error} */
const coded = (e, code) => Object.assign(e, { code });
/* The value node:sqlite binds for `given` at parameter `at` (from 1), as node:sqlite itself would bind it: undefined
   binds as null (this stand-in's own rule); a boolean as the INTEGER 1 or 0, as node:sqlite binds it (so a bigint: a
   number binds as a REAL). A value node:sqlite refuses throws here the error node:sqlite throws for it, its message and
   `code`. */
/** @param {unknown} given @param {number} at @returns {Bindable} */
function bindable(given, at) {
  if (given === undefined || given === null) return null;
  if (typeof given === "string" || typeof given === "number" || typeof given === "bigint" || given instanceof Uint8Array) return given;
  if (typeof given === "boolean") return given ? 1n : 0n;
  throw coded(new TypeError(`Provided value cannot be bound to SQLite parameter ${at}.`), "ERR_INVALID_ARG_TYPE");
}
/* The bindings node:sqlite is handed for `args`. node:sqlite reads a FIRST binding that is an object or a function (not
   bytes) as named parameters, which no statement here names: one with an own enumerable key is refused with node:sqlite's
   own error, and one with none binds nothing, the parameters after it numbered from 1, as node:sqlite numbers them. */
/** @param {unknown[]} args @returns {Bindable[]} */
function bindingsOf(args) {
  const first = args[0];
  const named = first !== null && (typeof first === "object" || typeof first === "function") && !(first instanceof Uint8Array);
  if (named) {
    const [key] = Object.keys(first);
    if (key !== undefined) throw coded(new Error(`Unknown named parameter '${key}'`), "ERR_INVALID_STATE");
  }
  return (named ? args.slice(1) : args).map((v, i) => bindable(v, i + 1));
}
/** A row as node:sqlite answers it. @typedef {{readonly [column: string]: null | number | bigint | string | Uint8Array}} NodeRow */
/* A row node:sqlite answers, handed on as it is, as capture's `SqlRow`: no column of capture's tables holds bytes. The cast is on rows this
   stand-in's own database answers; a row of bytes a test makes in its own table is handed on unchanged. */
/** @param {NodeRow} r @returns {SqlRow} */
const rowOf = (r) => /** @type {SqlRow} */ (r);

/** A fresh stand-in storage over a new node:sqlite database, with record-core's tables and provenance's two read-contract tables.
 *  @returns {FixtureStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {FixtureStorage} */
  const s = {
    db,
    sql: { exec(q, ...args) { return db.prepare(q).all(...bindingsOf(args)).map(rowOf); } },
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) db.exec(t);
  /* provenance R48's contract columns capture reads: `registered` orders a document's captures (R77). */
  db.exec(`CREATE TABLE register (capture_sha TEXT PRIMARY KEY, bundle_id TEXT NOT NULL, path TEXT,
             registered TEXT NOT NULL DEFAULT '2026-01-01T00:00:00.000Z', bytes INTEGER)`);
  db.exec(`CREATE TABLE captured_locators (address_norm TEXT NOT NULL, address TEXT NOT NULL, capture_sha TEXT NOT NULL,
             via TEXT NOT NULL DEFAULT 'direct', first_retrieved TEXT NOT NULL, last_retrieved TEXT NOT NULL,
             observations INTEGER NOT NULL DEFAULT 1, retrieval_locator TEXT, PRIMARY KEY (address_norm, capture_sha, via))`);
  return s;
}

/** R2's ranged read option: `length` bytes from `offset`. @typedef {{offset: number, length: number}} BucketRange */
/** What a put is told of the bytes: their digest. @typedef {{sha256: string}} PutOptions */
/** A call the bucket received: its name, the key, and what it was given beside it (a get's range or null, a put's options).
 *  @typedef {[call: "head" | "get" | "put" | "delete", key: string, given?: unknown]} BucketCall */
/** An object the bucket answers a get with: the bytes asked for (`body`) and the object's own size.
 *  @typedef {{key: string, size: number, body: Uint8Array, arrayBuffer: () => Promise<ArrayBuffer>}} BucketObject */
/** One multipart upload, as a parted bucket (`fixtures.mjs`) hands it out.
 *  @typedef {Object} BucketMultipart
 *  @property {string} key
 *  @property {string} uploadId
 *  @property {(partNumber: number, bytes: Uint8Array) => Promise<{partNumber: number, etag: string}>} uploadPart
 *  @property {(parts: Array<{partNumber: number}>) => Promise<void>} complete
 *  @property {() => Promise<void>} abort */
/** The evidence bucket stand-in (the R2 binding's shape): every call recorded, the objects held by key, and `failPut` to
 *  refuse every put. A parted bucket (`fixtures.mjs`) adds R2's multipart calls.
 *  @typedef {Object} FixtureBucket
 *  @property {BucketCall[]} calls
 *  @property {Map<string, Uint8Array>} held
 *  @property {boolean} failPut
 *  @property {(key: string) => Promise<{key: string, size: number} | null>} head
 *  @property {(key: string, options?: {range?: BucketRange | null}) => Promise<BucketObject | null>} get
 *  @property {(key: string, bytes: EvidenceBytes, options?: PutOptions) => Promise<{key: string}>} put
 *  @property {(key: string) => Promise<void>} delete
 *  @property {(key: string) => Promise<BucketMultipart>} [createMultipartUpload]
 *  @property {(key: string, uploadId: string) => BucketMultipart} [resumeMultipartUpload] */

/* The bytes a put holds, as `new Uint8Array(bytes)` makes them: bytes copied, an ArrayBuffer viewed; text read as a length (`Number`), as the
   typed array's constructor reads a primitive; a stream is not read (none). */
/** @param {EvidenceBytes} bytes @returns {Uint8Array} */
const heldBytes = (bytes) => (typeof bytes === "string" ? new Uint8Array(Number(bytes))
  : bytes instanceof ArrayBuffer || bytes instanceof Uint8Array ? new Uint8Array(bytes) : new Uint8Array(0));

/* An evidence bucket stand-in (the R2 binding's shape), recording every call. */
/** @returns {FixtureBucket} */
export function bucket() {
  /** @type {Map<string, Uint8Array>} */
  const held = new Map();
  /** @type {BucketCall[]} */
  const calls = [];
  /* a ranged read (`{range: {offset, length}}`, R2's option) answers those bytes alone, with the object's own size; none, the whole object */
  /** @param {string} k @param {Uint8Array} all @param {BucketRange | null} range @returns {BucketObject} */
  const obj = (k, all, range) => { const b = range ? all.subarray(range.offset, range.offset + range.length) : all;
    return { key: k, size: all.length, body: b, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  return {
    calls, held, failPut: false,
    async head(k) { calls.push(["head", k]); const all = held.get(k); return all ? { key: k, size: all.length } : null; },
    async get(k, o) { const range = o && o.range ? o.range : null; calls.push(["get", k, range]); const all = held.get(k); return all ? obj(k, all, range) : null; },
    async put(k, bytes, opts) { calls.push(["put", k, opts]); if (this.failPut) throw new Error("bucket refused"); held.set(k, heldBytes(bytes)); return { key: k }; },
    async delete(k) { calls.push(["delete", k]); held.delete(k); },
  };
}

/** host-governor's admission as this stand-in answers it: admitted, or refused while cooling off.
 *  @typedef {{admitted: true, wait_ms: number, appetite_per_min: number} | {admitted: false, reason: "cooling_off", retry_in_ms: number}} StandInAdmit */
/** host-governor's methods as capture reaches them (`governorOf(ctx)`'s), each as a stand-in answers it; `governorConfig`
 *  where the stand-in has it.
 *  @typedef {Object} GovernorStandIn
 *  @property {(q: AdmitQuery) => StandInAdmit} governorAdmit
 *  @property {(q: ReportQuery) => {recorded: true}} governorReport
 *  @property {(host: unknown) => boolean} isHeld
 *  @property {(q: ConfigQuery) => {configured: true}} [governorConfig] */
/** A call the governor stand-in received. @typedef {["admit", unknown] | ["report", unknown, unknown, unknown] | ["isHeld", unknown]} GovernorCall */
/** The governor stand-in: its methods, every call recorded, and the configurations it was handed.
 *  @typedef {Object} FixtureGovernor
 *  @property {GovernorCall[]} calls
 *  @property {ConfigQuery[]} configured
 *  @property {(q: AdmitQuery) => StandInAdmit} governorAdmit
 *  @property {(q: ReportQuery) => {recorded: true}} governorReport
 *  @property {(q: ConfigQuery) => {configured: true}} governorConfig
 *  @property {(host: unknown) => boolean} isHeld */

/* host-governor's R1–R14 as capture reaches them (`governorOf(ctx)`'s methods), each call recorded; `refuse` names
   hosts to refuse and `held` hosts cooling off. */
/** @param {{refuse?: string[], held?: string[]}} [options] @returns {FixtureGovernor} */
export function governor({ refuse = [], held = [] } = {}) {
  /** @type {GovernorCall[]} */
  const calls = [];
  return {
    calls, configured: [],
    governorAdmit({ host }) { calls.push(["admit", host]); return typeof host === "string" && refuse.includes(host)
      ? { admitted: false, reason: "cooling_off", retry_in_ms: 5000 } : { admitted: true, wait_ms: 0, appetite_per_min: 12 }; },
    governorReport(r) { calls.push(["report", r.host, r.status, r.retry_after_ms]); return { recorded: true }; },
    governorConfig(c) { this.configured.push(c); return { configured: true, ...c }; },
    isHeld(host) { calls.push(["isHeld", host]); return typeof host === "string" && held.includes(host); },
  };
}

/** Provenance's `registerHolds` as its published fixture hands it (its answer read where it is used).
 *  @typedef {{registerHolds: (a: {sha: string}) => unknown}} HeldRegister */
/** R60's answer as the stand-in reads it back: every receipt naming the capture, and their observations summed.
 *  @typedef {{capture_sha: unknown, rows: SqlRow[], observations: number}} ReceiptsOfCapture */
/** provenance's R5, R13 and R60 as capture reaches them, each as the stand-in answers it; the receipts it was handed.
 *  @typedef {Object} ProvenanceStandIn
 *  @property {Fields[]} receipts
 *  @property {(r: Fields) => {recorded: true}} recordReceipt
 *  @property {Fields[]} signed
 *  @property {(r: Fields) => Promise<{ok: true, signed: true}>} signReceipt
 *  @property {(q: {captureSha: unknown}) => ReceiptsOfCapture} receiptsOfCapture
 *  @property {(a: {sha: string}) => unknown} registerHolds */

/* provenance's R5 and R13 as capture reaches them (`registerHolds`, `recordReceipt`). `registered` names the digests the
   register holds; `acquired` those an acquisition receipt names (a capture held in parts). */
/** @param {FixtureStorage} s @param {{registered?: string[], acquired?: string[]}} [options] @returns {ProvenanceStandIn} */
export function provenance(s, { registered = [], acquired = [] } = {}) {
  /** @type {Fields[]} */
  const receipts = [];
  /* provenance's own answer to "what does the record hold" (K5044): its published fixture. The receipts this stand-in wrote are read from this store, so a
     rolled-back filing leaves none; a digest one names is asked of a provenance that holds a receipt for it. */
  /** @type {Map<boolean, Map<string, HeldRegister>>} */
  const worlds = new Map();
  /** @param {string} digest @returns {HeldRegister} */
  const heldFor = (digest) => {
    const named = [...s.sql.exec(`SELECT 1 AS x FROM captured_locators WHERE capture_sha = ? LIMIT 1`, digest)].length > 0;
    const byDigest = worlds.get(named) ?? new Map();
    worlds.set(named, byDigest);
    const key = named ? digest : "";
    const had = byDigest.get(key);
    if (had) return had;
    const made = holdsRegister({ registered, acquired: named ? [...acquired, digest] : acquired });
    byDigest.set(key, made);
    return made;
  };
  return {
    receipts,
    recordReceipt(r) {
      receipts.push(r);
      s.sql.exec(`INSERT INTO captured_locators (address_norm, address, capture_sha, via, first_retrieved, last_retrieved, retrieval_locator)
                  VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET observations = observations + 1, last_retrieved = excluded.last_retrieved`,
                 r.addressNorm, r.address, r.captureSha, r.via || "direct", r.retrieved, r.retrieved, r.retrievalLocator);
      return { recorded: true };
    },
    signed: [],
    async signReceipt(r) { this.signed.push(r); return { ok: true, signed: true }; },
    /* R60: every receipt naming the capture, ordered by address then route */
    receiptsOfCapture({ captureSha }) {
      const rows = [...s.sql.exec(`SELECT address_norm, address, capture_sha, via, first_retrieved, last_retrieved, observations
                                    FROM captured_locators WHERE capture_sha = ? ORDER BY address_norm, via`, captureSha)].map((r) => ({ ...r }));
      /* `observations` is the INTEGER column this stand-in's own statements write */
      return { capture_sha: captureSha, rows, observations: rows.reduce((n, r) => n + Number(r.observations), 0) };
    },
    /* R5: provenance's own `registerHolds`, over the digests registered and those a receipt names, as provenance answers */
    registerHolds: (a) => heldFor(a.sha).registerHolds(a),
  };
}

/* A granted RFC 3161 TimeStampResp whose token carries the digest's raw bytes, which is what `signatures`'
   `parseTimestampResponse` binds a token on (the shape attestation's own tests answer with). */
/** @param {string} digestHex @returns {Buffer} */
export function granted(digestHex) {
  /** @param {number} tag @param {Buffer} body @returns {Buffer} */
  const der = (tag, body) => {
    const n = body.length;
    const len = n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255];
    return Buffer.concat([Buffer.from([tag, ...len]), body]);
  };
  const status = der(0x30, der(0x02, Buffer.from([0])));
  const token = der(0x30, Buffer.concat([der(0x06, Buffer.from([0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x02])),
                                          der(0x04, Buffer.from(digestHex, "hex"))]));
  return der(0x30, Buffer.concat([status, token]));
}

/** A fresh world: the storage, the capture over it, record-core's instance, and `rows(q, ...a)`, a statement's rows.
 *  @typedef {Object} FreshWorld
 *  @property {FixtureStorage} s
 *  @property {Capture} c
 *  @property {RecordCore} core
 *  @property {(q: string, ...a: unknown[]) => SqlRow[]} rows */
/** What `fresh` is handed: the Capture's `env`, the evidence bucket (`env.CAPTURES` and record-core's), the governor
 *  (the recording stand-in by default) and provenance (the stand-in by default; any other value is handed on as given).
 *  @typedef {Object} FreshOptions
 *  @property {CaptureEnv} [env]
 *  @property {FixtureBucket | null} [evidence]
 *  @property {GovernorStandIn | null} [gov]
 *  @property {ProvenanceInstance} [prov] */

/* A fresh capture over a fresh store. `opts` goes to the Capture (env, governor, provenance). */
/** @param {FreshOptions} [options] @returns {FreshWorld} */
export function fresh({ env = {}, evidence = null, gov = null, prov = undefined } = {}) {
  const s = storage();
  const ctx = { storage: s };
  const core = recordOf(ctx, { evidence, evidencePrefix: "bio/captures/" });
  core.migrate();
  membershipOf(ctx, { record: core }).migrate();
  const credentials = credentialsOf(ctx, { record: core });
  credentials.migrate();
  const c = new Capture(s, { record: core, env: { ...env, ...(evidence ? { CAPTURES: evidence } : {}) }, governor: /** @type {CaptureGovernor} the part capture reaches: a refusal carries no refusal count */ (/** @type {unknown} */ (gov ?? governor())),
                             provenance: prov === undefined ? provenance(s) : prov, credentials });
  c.migrate();
  return { s, c, core, rows: (q, ...a) => s.sql.exec(q, ...a) };
}

/* A receipt row (provenance's) and a register row, for the joins capture reads on the contract. */
/** @param {FixtureStorage} s @param {{address: string, capture: string, via?: string, first: string, last?: string, observations?: number}} receiptRow */
export function receipt(s, { address, capture, via = "direct", first, last = first, observations = 1 }) {
  s.sql.exec(`INSERT INTO captured_locators (address_norm, address, capture_sha, via, first_retrieved, last_retrieved, observations)
              VALUES (?, ?, ?, ?, ?, ?, ?)`, address, address, capture, via, first, last, observations);
}
/** @param {FixtureStorage} s @param {string} captureSha @param {string} bundleId
 *  @param {{type?: string, project?: string | null, registered?: string}} [options] */
export function register(s, captureSha, bundleId, { type = "information", project = null, registered = "2026-01-01T00:00:00.000Z" } = {}) {
  s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, registered) VALUES (?, ?, 'x', ?)`, captureSha, bundleId, registered);
  s.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version, project)
              VALUES (?, ?, 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1, ?)`, bundleId, type, project);
}

/** A fetch the scripted network answers with a Response, or a function of the URL and the request answering one.
 *  @typedef {(url: string, init: RequestInit) => Response | Promise<Response>} RouteFn */
/** What a route answers: a Response (a clone of it is answered), a function answering one, an Error (thrown), or nothing (404).
 *  @typedef {Response | RouteFn | Error | null | undefined} Route */
/** The routes: by URL, or a function of the URL and the request. @typedef {{[url: string]: Route} | ((url: string, init: RequestInit) => Route)} Routes */
/** What `fetch` was handed, as the network records it. @typedef {{url: string, init: RequestInit}} SeenFetch */
/** What fetch's second argument is, as the host states it. @typedef {{method?: string, headers?: Headers | Record<string, string>, body?: unknown, signal?: AbortSignal}} RequestInit */

/* A scripted network: `routes` maps a URL (or a function of it) to a Response or a thrower; every fetch is recorded. */
/** @param {Routes} routes @returns {{seen: SeenFetch[], restore: () => void}} */
export function network(routes) {
  /** @type {SeenFetch[]} */
  const seen = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    const url = String(typeof u === "object" && "url" in u && u.url ? u.url : u);
    seen.push({ url, init });
    const r = typeof routes === "function" ? routes(url, init) : routes[url];
    if (r instanceof Error) throw r;
    if (!r) return new Response("not found", { status: 404 });
    return typeof r === "function" ? r(url, init) : r.clone();
  };
  return { seen, restore() { globalThis.fetch = orig; } };
}

/** A digest of `hex`, padded with zeros (or cut) to 64 characters. @param {string} hex @returns {string} */
export const H = (hex) => hex.padEnd(64, "0").slice(0, 64);

/* An SSHSIG signer (PROTOCOL.sshsig), for R69's signed accounts: an Ed25519 key and a detached signature over a
   message in a namespace, as `signatures.verifySshsig` verifies it. */
/** @param {string} s @returns {Uint8Array} */
const enc = (s) => new TextEncoder().encode(s);
/** @param {...Uint8Array} parts @returns {Uint8Array} */
const cat8 = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
/** @param {number} n @returns {Uint8Array} */
const u32 = (n) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
/** @param {string | Uint8Array} v @returns {Uint8Array} */
const sstr = (v) => { const b = typeof v === "string" ? enc(v) : v; return cat8(u32(b.length), b); };
/** @param {Uint8Array} bytes @returns {string} */
const b64 = (bytes) => Buffer.from(bytes).toString("base64");
/** An Ed25519 signing key: the private key, the raw public key, and the public key as an SSH key's base64.
 *  @typedef {{priv: CryptoKey, raw: Uint8Array, keyB64: string}} SigningKey */
/** @returns {Promise<SigningKey>} */
export async function newKey() {
  const kp = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  return { priv: kp.privateKey, raw, keyB64: b64(cat8(sstr("ssh-ed25519"), sstr(raw))) };
}
/** @param {SigningKey} key @param {string | Uint8Array} message @param {string} namespace @returns {Promise<string>} */
export async function sshsign(key, message, namespace) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-512", typeof message === "string" ? enc(message) : message));
  const signed = cat8(enc("SSHSIG"), sstr(namespace), sstr(new Uint8Array(0)), sstr("sha512"), sstr(h));
  const sig = new Uint8Array(await crypto.subtle.sign("Ed25519", key.priv, signed));
  const blob = cat8(enc("SSHSIG"), u32(1), sstr(cat8(sstr("ssh-ed25519"), sstr(key.raw))), sstr(namespace),
    sstr(new Uint8Array(0)), sstr("sha512"), sstr(cat8(sstr("ssh-ed25519"), sstr(sig))));
  return `-----BEGIN SSH SIGNATURE-----\n${b64(blob).replace(/(.{70})/g, "$1\n")}\n-----END SSH SIGNATURE-----\n`;
}
/* A member in membership's table and a signer key in credentials' (`status` of each), as membership's R13/R16 and
   credentials' R6/R7 leave them. */
/** @param {FixtureStorage} s @param {string} memberId @param {string} keyB64
 *  @param {{keyStatus?: string, memberStatus?: string}} [options] */
export function signer(s, memberId, keyB64, { keyStatus = "active", memberStatus = "active" } = {}) {
  s.sql.exec(`INSERT OR IGNORE INTO members (member_id, cover, role, status, created, updated) VALUES (?, 'c', 'member', ?, '2026-01-01', '2026-01-01')`,
             memberId, memberStatus);
  s.sql.exec(`INSERT INTO signers (key_b64, member_id, status, added) VALUES (?, ?, ?, '2026-01-01')`, keyB64, memberId, keyStatus);
}
