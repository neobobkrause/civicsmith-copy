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
/** @import { RecordCore, SqlHandle, Row } from '../../../src/record-core/index.mjs' */
/** @import { CaptureInstanceEnv } from '../../../src/capture/index.mjs' */
/** @import { CaptureGovernor } from '../../../src/acquisition/index.mjs' */
/** @import { Credentials, MovedServices } from '../../../src/credentials/index.mjs' */
/** @import { Holds } from '../../../src/provenance/index.mjs' */

/** A value node:sqlite stores or reads back. @typedef {string | number | bigint | Uint8Array | null} SqlCell */
/** A row node:sqlite answers, column by column. @typedef {{[column: string]: SqlCell}} SqlRow */
/**
 * The node:sqlite stand-in for Durable Object storage (capture's `CaptureStorage`), holding record-core's schema and
 * provenance R48's two contract tables. Its `sql` runs one statement and answers its rows as node:sqlite reads them, an array
 * (so it serves as record-core's `SqlHandle` and as provenance's `Sql` alike); `undefined` is bound as null, and node:sqlite
 * judges each other binding itself. It states no `databaseSize`.
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db the database itself
 * @property {{exec: (query: string, ...bindings: unknown[]) => SqlRow[]}} sql
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` as one savepoint, rolled back when it throws
 * @property {undefined} [storage] never present: a storage is not a Durable Object's state
 */
/** One statement run on `db`, its rows answered as node:sqlite reads them; `undefined` is bound as null.
 *  @param {DatabaseSync} db @param {string} q @param {unknown[]} args @returns {SqlRow[]} */
const allRows = (db, q, args) => db.prepare(q).all(...args.map((a) => (a === undefined ? null : a)));

/** @type {(b: string | Uint8Array | ArrayBuffer) => string} the SHA-256 of text (its UTF-8) or bytes, lowercase hex */
export const sha = (b) => createHash("sha256").update(typeof b === "string" ? Buffer.from(b) : b instanceof ArrayBuffer ? Buffer.from(b) : Buffer.from(b)).digest("hex");

/** @returns {FixtureStorage} a fresh in-memory storage */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {FixtureStorage} */
  const s = {
    db,
    sql: { exec(q, ...args) { return allRows(db, q, args); } },
    /** @template T @param {() => T} fn @returns {T} */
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

/* An evidence bucket stand-in (the R2 binding's shape), recording every call. */
/** A ranged read's bytes (R2's `range` option). @typedef {{readonly offset: number, readonly length: number}} ByteRange */
/** What a `put` was handed beside its key and bytes. @typedef {{readonly sha256?: unknown}} BucketPutOptions */
/** One call of the bucket: its name, its key, and the range a `get` asked (null for none) or the options a `put` was
 *  handed. @typedef {[op: string, key: string, detail?: ByteRange | Headers | BucketPutOptions | null | undefined]} BucketCall */
/**
 * An object the bucket holds, as `get` answers it: the whole object's size, and the bytes read (a range's alone).
 * @typedef {Object} BucketObject
 * @property {string} key
 * @property {number} size
 * @property {Uint8Array} body
 * @property {() => Promise<ArrayBuffer>} arrayBuffer
 */
/** The bytes a `put` is handed (record-core's `EvidenceBytes`), held as `new Uint8Array` makes them of it.
 *  @typedef {ArrayBuffer | Uint8Array | string | ReadableStream<Uint8Array>} BucketBytes */
/**
 * The evidence bucket stand-in: what it holds by key, every call, and the switch a test sets.
 * @typedef {Object} FixtureBucket
 * @property {BucketCall[]} calls
 * @property {Map<string, Uint8Array>} held by key
 * @property {boolean} failPut a test sets it to make every `put` throw
 * @property {(k: string) => Promise<{key: string, size: number} | null>} head
 * @property {(k: string, o?: {readonly range?: ByteRange | Headers | null | undefined} | null) => Promise<BucketObject | null>} get
 *   a range is R2's offset and length, or the request's headers (capture's op=capture hands those)
 * @property {(k: string, bytes: BucketBytes, opts?: BucketPutOptions) => Promise<{key: string}>} put
 * @property {(k: string) => Promise<void>} delete
 */
/** @returns {FixtureBucket} an empty bucket */
export function bucket() {
  /** @type {Map<string, Uint8Array>} */
  const held = new Map([]);
  /** @type {BucketCall[]} */
  const calls = [];
  /* a ranged read (`{range: {offset, length}}`, R2's option) answers those bytes alone, with the object's own size; none, the whole object;
     a range handed as the request's headers names no offset or length, so it reads none of the bytes */
  /** @param {string} k a key held @param {ByteRange | Headers | null} [range] @returns {BucketObject} */
  const obj = (k, range = null) => { const all = held.get(k); if (all === undefined) throw new Error(`bucket: ${k} is not held`);
    const b = range instanceof Headers ? all.subarray(0, 0) : range ? all.subarray(range.offset, range.offset + range.length) : all;
    return { key: k, size: all.length, body: b, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  /* the bytes held for what `put` was handed, as `new Uint8Array` makes them (a string read as a length, a stream as none) */
  /** @param {BucketBytes} bytes @returns {Uint8Array} */
  const bytesOf = (bytes) => typeof bytes === "string" ? new Uint8Array(Number(bytes))
    : bytes instanceof ReadableStream ? new Uint8Array(0) : new Uint8Array(bytes);
  return {
    calls, held, failPut: false,
    async head(k) { calls.push(["head", k]); const b = held.get(k); return b !== undefined ? { key: k, size: b.length } : null; },
    async get(k, o) { const range = o && o.range ? o.range : null; calls.push(["get", k, range]); return held.has(k) ? obj(k, range) : null; },
    async put(k, bytes, opts) { calls.push(["put", k, opts]); if (this.failPut) throw new Error("bucket refused"); held.set(k, bytesOf(bytes)); return { key: k }; },
    async delete(k) { calls.push(["delete", k]); held.delete(k); },
  };
}

/* host-governor's R1–R14 as capture reaches them (`governorOf(ctx)`'s methods), each call recorded; `refuse` names
   hosts to refuse and `held` hosts cooling off. */
/** One call of the governor: its name, the host, and a report's status and cool-off. @typedef {[op: string, host: string, status?: unknown, retry_after_ms?: unknown]} GovernorCall */
/** What the stand-in answers an admission: refused while the host is named in `refuse` (cooling off after one refusal whose
 *  status it does not know, as host-governor's R4 answers), else admitted at once.
 *  @typedef {{admitted: false, reason: "cooling_off", retry_in_ms: number, refusals: number, last_refusal_status: number | null} | {admitted: true, wait_ms: number, appetite_per_min: number}} GovernorAdmission */
/** What the stand-in answers a report: recorded with no refusal counted, as host-governor's R8 answers a success; it cools no
 *  host off on a report. @typedef {{recorded: true, refusals: 0}} GovernorReported */
/** An appetite set (host-governor R12), as handed in. @typedef {{readonly host?: unknown, readonly appetite_per_min?: unknown}} GovernorConfigAsk */
/**
 * The governor stand-in: its calls and the appetites set.
 * @typedef {Object} FixtureGovernor
 * @property {GovernorCall[]} calls
 * @property {GovernorConfigAsk[]} configured
 * @property {(q: {readonly host: string}) => GovernorAdmission} governorAdmit
 * @property {(r: {readonly host: string, readonly status?: unknown, readonly retry_after_ms?: unknown}) => GovernorReported} governorReport
 * @property {(c: GovernorConfigAsk) => {configured: true} & GovernorConfigAsk} governorConfig answers `{configured: true}` and what was asked
 * @property {(host: string) => boolean} isHeld
 */
/** What capture reaches of a governor a test hands `fresh` (its admission, report and hold, and the appetite set it hands on), the stand-in's or a test's own.
 *  @typedef {{governorAdmit: (q: {readonly host: string}) => GovernorAdmission, governorReport: (r: {readonly host: string, readonly status?: unknown, readonly retry_after_ms?: unknown}) => GovernorReported, governorConfig: (c: GovernorConfigAsk) => {configured: true} & GovernorConfigAsk, isHeld: (host: string) => boolean}} GovernorStandIn */
/** What a test sets of the governor: the hosts it refuses, and those it holds cooling off. @typedef {{readonly refuse?: readonly string[] | undefined, readonly held?: readonly string[] | undefined}} GovernorOptions */
/** @param {GovernorOptions} [options] @returns {FixtureGovernor} */
export function governor({ refuse = [], held = [] } = {}) {
  /** @type {GovernorCall[]} */
  const calls = [];
  return {
    calls, configured: [],
    governorAdmit({ host }) { calls.push(["admit", host]); return refuse.includes(host)
      ? { admitted: false, reason: "cooling_off", retry_in_ms: 5000, refusals: 1, last_refusal_status: null } : { admitted: true, wait_ms: 0, appetite_per_min: 12 }; },
    governorReport(r) { calls.push(["report", r.host, r.status, r.retry_after_ms]); return { recorded: true, refusals: 0 }; },
    governorConfig(c) { this.configured.push(c); return { configured: true, ...c }; },
    isHeld(host) { calls.push(["isHeld", host]); return held.includes(host); },
  };
}

/* A member of a stand-in that the test never reaches (op=capture's `requiredArgument` and `key` handed to a door that is asked
   only to acquire, a reader of an acquire the store refuses): it throws, naming itself. */
/** @param {string} name @returns {() => never} */
export function unreached(name) {
  return () => { throw new Error(`unreached: ${name} was reached`); };
}

/* A governor a test hands capture only to be held and handed on (`captureOf`'s option, an instance's `governor`), which
   none of those tests reaches: each member throws, naming itself. A fresh one each call (capture compares the governor it
   was given by identity). */
/** @returns {CaptureGovernor} */
export function unreachedGovernor() {
  return {
    governorAdmit() { throw new Error("unreachedGovernor: governorAdmit was reached"); },
    governorReport() { throw new Error("unreachedGovernor: governorReport was reached"); },
    governorConfig() { throw new Error("unreachedGovernor: governorConfig was reached"); },
    isHeld() { throw new Error("unreachedGovernor: isHeld was reached"); },
  };
}
/* provenance's R5 and R13 as capture reaches them (`registerHolds`, `recordReceipt`). `registered` names the digests the
   register holds; `acquired` those an acquisition receipt names (a capture held in parts). */
/**
 * A receipt as the stand-in records it: each member as capture hands it (provenance R13).
 * @typedef {Object} FixtureReceipt
 * @property {unknown} [addressNorm]
 * @property {unknown} [address]
 * @property {unknown} [captureSha]
 * @property {unknown} [via]
 * @property {unknown} [retrieved]
 * @property {unknown} [retrievalLocator]
 * @property {unknown} [by] an upload's member
 * @property {unknown} [statement] an upload's statement of origin
 */
/** What the stand-in's `receiptsOfCapture` answers (provenance R60): each row as the table holds it. @typedef {{capture_sha: unknown, rows: Row[], observations: number}} FixtureReceiptsOfCapture */
/** provenance R5's question, as its fixture's `holdsRegister` takes it. @typedef {{sha?: string, bundle?: string}} HoldsAsk */
/** A provenance that holds receipts for a set of digests (its fixture's `holdsRegister`), as this stand-in asks it. @typedef {{registerHolds: (a: HoldsAsk | undefined) => Holds}} HoldsWorld */
/**
 * The provenance stand-in: the receipts recorded and signed, and provenance's own answers.
 * @typedef {Object} FixtureProvenance
 * @property {FixtureReceipt[]} receipts
 * @property {(r: FixtureReceipt) => {recorded: true}} recordReceipt
 * @property {unknown[]} signed
 * @property {(r: unknown) => Promise<{ok: true, signed: true}>} signReceipt
 * @property {(q: {readonly captureSha?: unknown}) => FixtureReceiptsOfCapture} receiptsOfCapture
 * @property {(a: HoldsAsk) => Holds} registerHolds
 * @property {((captureSha: unknown) => {readonly bundleId: string} | null) | undefined} [homeOf] not on the stand-in as made: capture never asks
 *   a capture's home (it only hands it on); a test that needs one lays provenance's own on it
 * @property {undefined} [captureGrade] not on the stand-in as made: it grades nothing (capture then reads no grade); a test
 *   that lays one on states the object it lays it on
 * @property {undefined} [captureGrades] not on the stand-in as made
 * @property {undefined} [capturesOf] not on the stand-in as made
 */
/** What a test sets of the provenance stand-in. @typedef {{readonly registered?: readonly string[] | undefined, readonly acquired?: readonly string[] | undefined}} ProvenanceOptions */
/** @param {FixtureStorage} s @param {ProvenanceOptions} [options] @returns {FixtureProvenance} */
export function provenance(s, { registered = [], acquired = [] } = {}) {
  /** @type {FixtureReceipt[]} */
  const receipts = [];
  /* provenance's own answer to "what does the record hold" (K5044): its published fixture. The receipts this stand-in wrote are read from this store, so a
     rolled-back filing leaves none; a digest one names is asked of a provenance that holds a receipt for it. */
  /** @type {Map<boolean, Map<string | undefined, HoldsWorld>>} */
  const worlds = new Map([]);
  /** @param {string | undefined} digest @returns {HoldsWorld} */
  const heldFor = (digest) => {
    const named = [...s.sql.exec(`SELECT 1 AS x FROM captured_locators WHERE capture_sha = ? LIMIT 1`, digest)].length > 0;
    let byDigest = worlds.get(named);
    if (byDigest === undefined) { byDigest = new Map([]); worlds.set(named, byDigest); }
    let world = byDigest.get(named ? digest : "");
    /* a digest a receipt names is a string: none binds as null and names no row */
    if (world === undefined) {
      world = holdsRegister({ registered, acquired: named && digest !== undefined ? [...acquired, digest] : acquired });
      byDigest.set(named ? digest : "", world);
    }
    return world;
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

/**
 * What a test sets of a fresh capture: its instance settings, its evidence bucket (also its `CAPTURES`), and the
 * governor and provenance it reaches (a stand-in of each by default; a provenance given as null is none).
 * @typedef {Object} FreshOptions
 * @property {CaptureInstanceEnv} [env]
 * @property {FixtureBucket | null} [evidence]
 * @property {GovernorStandIn | null} [gov]
 * @property {FixtureProvenance | null | undefined} [prov]
 */
/**
 * A fresh capture over a fresh store: the storage, the capture, record-core's instance on it, and a statement's rows.
 * @typedef {Object} FreshWorld
 * @property {FixtureStorage} s
 * @property {Capture} c
 * @property {RecordCore} core
 * @property {(q: string, ...a: unknown[]) => SqlRow[]} rows
 * @property {FixtureProvenance | null} prov the provenance the capture was given: the stand-in, a test's own, or none
 */
/* A fresh capture over a fresh store. `opts` goes to the Capture (env, governor, provenance). */
/** @param {FreshOptions} [options] @returns {FreshWorld} */
export function fresh({ env = {}, evidence = null, gov = null, prov = undefined } = {}) {
  const s = storage();
  const ctx = { storage: s };
  const core = recordOf(ctx, { evidence, evidencePrefix: "bio/captures/" });
  core.migrate();
  membershipOf(ctx, { record: core }).migrate();
  /** @type {Credentials & MovedServices} */
  const credentials = credentialsOf(ctx, { record: core });
  credentials.migrate();
  /** @type {CaptureInstanceEnv} */
  const settings = evidence ? { ...env, CAPTURES: evidence } : { ...env };
  const given = gov ?? governor();
  const held = prov === undefined ? provenance(s) : prov;
  const c = new Capture(s, { record: core, env: settings, governor: given, provenance: held, credentials });
  c.migrate();
  return { s, c, core, rows: (q, ...a) => allRows(s.db, q, a), prov: held };
}

/* A receipt row (provenance's) and a register row, for the joins capture reads on the contract. */
/** @typedef {{address: string, capture: string, via?: string, first: string, last?: string, observations?: number}} ReceiptRow */
/** @param {FixtureStorage} s @param {ReceiptRow} row @returns {void} */
export function receipt(s, { address, capture, via = "direct", first, last = first, observations = 1 }) {
  s.sql.exec(`INSERT INTO captured_locators (address_norm, address, capture_sha, via, first_retrieved, last_retrieved, observations)
              VALUES (?, ?, ?, ?, ?, ?, ?)`, address, address, capture, via, first, last, observations);
}
/** @typedef {{type?: string, project?: string | null, registered?: string}} RegisterOptions */
/** @param {FixtureStorage} s @param {string} captureSha @param {string} bundleId @param {RegisterOptions} [options] @returns {void} */
export function register(s, captureSha, bundleId, { type = "information", project = null, registered = "2026-01-01T00:00:00.000Z" } = {}) {
  s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, registered) VALUES (?, ?, 'x', ?)`, captureSha, bundleId, registered);
  s.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version, project)
              VALUES (?, ?, 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1, ?)`, bundleId, type, project);
}

/* A scripted network: `routes` maps a URL (or a function of it) to a Response or a thrower; every fetch is recorded. */
/** What a fetch is handed beside its address (the host's `fetch` options). @typedef {{method?: string, headers?: Headers | Record<string, string> | readonly (readonly [string, string])[], body?: NodeBodyInit, signal?: AbortSignal, redirect?: string}} FetchInit */
/** A route's own answer: called with the URL and the request's init. @typedef {(url: string, init: FetchInit) => Response | Promise<Response>} Responder */
/** What a route answers: a Response (answered as a clone), an error (thrown), a responder, or none (404). @typedef {Response | Error | Responder | null | undefined} Route */
/** The routes, by URL or as a function of it. @typedef {{readonly [url: string]: Route} | ((url: string, init: FetchInit) => Route)} Routes */
/** The network: every fetch seen, and the restore of the real one. @typedef {{seen: {url: string, init: FetchInit}[], restore: () => void}} Network */
/** @param {Routes} routes @returns {Network} */
export function network(routes) {
  /** @type {{url: string, init: FetchInit}[]} */
  const seen = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    const url = String(u !== null && typeof u === "object" && "url" in u && u.url ? u.url : u);
    seen.push({ url, init });
    const r = typeof routes === "function" ? routes(url, init) : routes[url];
    if (r instanceof Error) throw r;
    if (!r) return new Response("not found", { status: 404 });
    return typeof r === "function" ? r(url, init) : r.clone();
  };
  return { seen, restore() { globalThis.fetch = orig; } };
}

/** @type {(hex: string) => string} `hex` padded with zeros (or cut) to 64 characters */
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
/** A signer's Ed25519 key: the private key, the raw public key, and its SSH wire form in base64. @typedef {{priv: CryptoKey, raw: Uint8Array, keyB64: string}} SignerKey */
/** @returns {Promise<SignerKey>} */
export async function newKey() {
  const kp = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  return { priv: kp.privateKey, raw, keyB64: b64(cat8(sstr("ssh-ed25519"), sstr(raw))) };
}
/** @param {SignerKey} key @param {string | Uint8Array} message @param {string} namespace @returns {Promise<string>} the armoured signature */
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
/** @typedef {{keyStatus?: string, memberStatus?: string}} SignerOptions */
/** @param {FixtureStorage} s @param {string} memberId @param {string} keyB64 @param {SignerOptions} [options] @returns {void} */
export function signer(s, memberId, keyB64, { keyStatus = "active", memberStatus = "active" } = {}) {
  s.sql.exec(`INSERT OR IGNORE INTO members (member_id, cover, role, status, created, updated) VALUES (?, 'c', 'member', ?, '2026-01-01', '2026-01-01')`,
             memberId, memberStatus);
  s.sql.exec(`INSERT INTO signers (key_b64, member_id, status, added) VALUES (?, ?, ?, '2026-01-01')`, keyB64, memberId, keyStatus);
}
