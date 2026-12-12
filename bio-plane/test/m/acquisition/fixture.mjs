/* acquisition's test fixture. The act is reached as `acquire(store, body, opts)` with the capture store its caller hands
   in (acquisition's Provides: capture's instance). This module is earlier in the order than `capture` and its tests import
   none of it, so the store handed in here is a stand-in that behaves as capture's Provides state each service acquisition
   reaches (R8 outcomes and reachability, R15 enqueue, R22 sessions, R23 ceiling, R24–R25 site assets, R27 links, R39–R40
   render allowance, R55 measurement, R61 validators, R69 actor), recording every call so a test reads what the act handed
   in. Beside it: record-core's real instance over a node:sqlite stand-in for Durable Object storage (settings and the
   evidence store), an evidence bucket, attestation's real instance over the same storage (R20's `attest`, R3's
   `signReceipt`, handed in as `cap.attestation`, K1224), and stand-ins for host-governor and provenance as their
   Provides state them. */
import { DatabaseSync } from "node:sqlite";
import { createHash, generateKeyPairSync } from "node:crypto";
import { RECORD_SCHEMA, recordOf } from "../../../src/record-core/index.mjs";
import { attestationOf } from "../../../src/attestation/index.mjs";
import { acquire, archiveLookup, acquisitionOf } from "../../../src/acquisition/index.mjs";
import { acceptDatetime } from "../../../src/capture-sources/memento.mjs";
import { PROVENANCE_SCHEMA } from "../../../src/provenance/schema.mjs";
import { EARNED_CAPTURE_CEILING } from "../../../src/record-grammar/index.mjs";
import { ARCHIVE_CAPTURE_GRADE } from "../../../src/provenance/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { registeredHomes } from "../provenance/fixtures.mjs";
/** @import { RecordCore, MultipartUpload, EvidenceBucket } from '../../../src/record-core/index.mjs' */
/** @import { StoreContext, Membership } from '../../../src/membership/index.mjs' */
/** @import { AcquisitionHost, CaptureStore, CaptureEnv, CaptureProvenance, Reputation, SessionState, AnswerValue, AcquireBodyIn, AcquireOpts, AcquireAnswer, Answer, Acquisition, FiledLink, Attestation } from '../../../src/acquisition/index.mjs' */
/** @import { UnpackProvenance, StoredPart } from '../../../src/acquisition/index.mjs' */
/** @import { Attestation as AttestationInstance, ProvenanceSeam } from '../../../src/attestation/index.mjs' */
/** @import { HeldPart } from '../../../src/acquisition/index.mjs' */
/** @import { SiteKnown, SiteObservation } from '../../../src/subresources.mjs' */

/** A value node:sqlite stores or reads back. @typedef {string | number | bigint | Uint8Array | null} SqlCell */
/** The stand-in storage's SQL: one statement run, its rows answered; `undefined` is bound as null, and SQLite judges each other binding
 *  itself, refusing one it cannot store. @typedef {{exec: (q: string, ...args: unknown[]) => Array<{[column: string]: SqlCell}>}} FixtureSql */
/**
 * The node:sqlite stand-in for Durable Object storage.
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db the database itself
 * @property {FixtureSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` inside a savepoint, rolled back when it throws
 */

/** @type {(b: string | Uint8Array | ArrayBuffer) => string} the SHA-256 of text (its UTF-8) or bytes, lowercase hex */
export const sha = (b) => createHash("sha256").update(typeof b === "string" ? Buffer.from(b) : Buffer.from(b)).digest("hex");
/** @type {(hex: string) => string} `hex` padded with zeros (or cut) to 64 characters */
export const H = (hex) => hex.padEnd(64, "0").slice(0, 64);
/** @type {(ms?: number | string | Date) => string} the instant as ISO 8601 to the second, `Z` */
export const stamp = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d+Z$/, "Z");

/** @returns {FixtureStorage} a fresh in-memory storage holding record-core's schema */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {FixtureStorage} */
  const s = {
    db,
    sql: { exec(q, ...args) { return db.prepare(q).all(...args.map((a) => (a === undefined ? null : a))); } },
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
  return s;
}

/* An evidence bucket stand-in (the R2 binding's shape), recording every call. As R2 does, an object put with a `sha256` is
   reported by `head` and `get` with the checksum it was verified by (`checksums.sha256`, bytes), unless a test sets
   `checksums = false` to stand for a store that gives none. */
/** @typedef {{readonly offset: number, readonly length: number}} ByteRange */
/** What a `get` or `put` was handed beside its key, as `calls` records it. @typedef {{readonly range?: ByteRange | null | undefined, readonly sha256?: unknown}} BucketCallOptions */
/** One call of the bucket: its name, its key and what it was handed beside it. @typedef {[op: string, key: string, options?: BucketCallOptions | null | undefined]} BucketCall */
/** What `head` answers of an object held. @typedef {{key: string, size: number, checksums?: {sha256: ArrayBuffer}}} BucketHead */
/**
 * An object the bucket holds, as `get` answers it.
 * @typedef {Object} BucketObject
 * @property {string} key
 * @property {number} size
 * @property {Uint8Array} body
 * @property {{sha256: ArrayBuffer}} [checksums]
 * @property {() => Promise<ArrayBufferLike>} arrayBuffer
 */
/**
 * The evidence bucket stand-in: what it holds, every call, and the switches a test sets.
 * @typedef {Object} FixtureBucket
 * @property {BucketCall[]} calls
 * @property {Map<string, Uint8Array>} held by key
 * @property {boolean} failPut a test sets it to make every `put` throw
 * @property {boolean} checksums a test sets it false for a store that reports no checksum
 * @property {(k: string) => Promise<BucketHead | null>} head
 * @property {(k: string, o?: {readonly range?: ByteRange | null | undefined} | null) => Promise<BucketObject | null>} get
 * @property {(k: string, bytes: ArrayLike<number> | ArrayBufferLike, opts?: {readonly sha256?: unknown} | null) => Promise<{key: string}>} put
 * @property {(k: string) => Promise<void>} delete
 * @property {((key: string) => Promise<MultipartUpload>) | undefined} [createMultipartUpload] R2's multipart upload, where a test gives the bucket one
 */
/** @returns {FixtureBucket} an empty bucket */
export function bucket() {
  /** @type {Map<string, Uint8Array>} */
  const held = new Map();
  /** @type {Map<string, ArrayBuffer>} */
  const sums = new Map();
  /** @type {BucketCall[]} */
  const calls = [];
  /** @param {string} k @param {{readonly checksums?: unknown}} b the bucket, whose `checksums` is read @returns {BucketObject} */
  const obj = (k, b) => { const sum = b.checksums !== false && sums.get(k); const bytes = /** @type {Uint8Array} asked only of a key held */ (held.get(k)); return { key: k, size: bytes.length, body: bytes,
    ...(sum && b.checksums !== false ? { checksums: { sha256: sum } } : {}),
    arrayBuffer: async () => held.get(k).buffer.slice(held.get(k).byteOffset, held.get(k).byteOffset + held.get(k).length) }; };
  return {
    calls, held, failPut: false, checksums: true,
    async head(k) { calls.push(["head", k]); if (!held.has(k)) return null; const o = obj(k, this); return { key: k, size: o.size, ...(o.checksums ? { checksums: o.checksums } : {}) }; },
    async get(k, o) { calls.push(o ? ["get", k, o] : ["get", k]); if (!held.has(k)) return null;
      const full = obj(k, this);
      if (o && o.range) { const part = held.get(k).slice(o.range.offset, o.range.offset + o.range.length); return { ...full, body: part, arrayBuffer: async () => part.buffer.slice(part.byteOffset, part.byteOffset + part.length) }; }
      return full; },
    async put(k, bytes, opts) { calls.push(["put", k, opts]); if (this.failPut) throw new Error("bucket refused"); held.set(k, new Uint8Array(bytes));
      if (opts && typeof opts.sha256 === "string" && /^[0-9a-f]{64}$/.test(opts.sha256)) sums.set(k, Uint8Array.from(Buffer.from(opts.sha256, "hex")).buffer); else sums.delete(k);
      return { key: k }; },
    async delete(k) { calls.push(["delete", k]); held.delete(k); sums.delete(k); },
  };
}

/* host-governor's R1–R14 as the store reaches them, each call recorded; `refuse` names hosts to refuse and `held`
   hosts cooling off. */
/** One call of the governor: its name, the host, and a report's status and cool-off. @typedef {[op: string, host: string, status?: number, retry_after_ms?: number | null | undefined]} GovernorCall */
/** What the governor stand-in answers an admission: refused while the host cools off, else admitted at once. @typedef {{admitted: false, reason: "cooling_off", retry_in_ms: number} | {admitted: true, wait_ms: number, appetite_per_min: number}} GovernorAdmission */
/** An appetite set for a host (host-governor R12). @typedef {{readonly host: string, readonly appetite_per_min: number}} GovernorConfigAsk */
/**
 * The governor stand-in: its calls, the grants it booked by host, and the appetites set.
 * @typedef {Object} FixtureGovernor
 * @property {GovernorCall[]} calls
 * @property {{[host: string]: number}} granted
 * @property {GovernorConfigAsk[]} configured
 * @property {(q: {readonly host: string, readonly peek?: boolean | undefined}) => GovernorAdmission} governorAdmit
 * @property {(r: {readonly host: string, readonly status: number, readonly retry_after_ms?: number | null | undefined}) => {recorded: true}} governorReport
 * @property {(c: GovernorConfigAsk) => GovernorConfigAsk & {configured: true}} governorConfig
 * @property {(host: string) => boolean} isHeld
 */
/** What a test sets of the governor: the hosts it refuses, and those it holds cooling off. @typedef {{readonly refuse?: readonly string[] | undefined, readonly held?: readonly string[] | undefined}} GovernorOptions */
/** @param {GovernorOptions} [options] @returns {FixtureGovernor} */
export function governor({ refuse = [], held = [] } = {}) {
  /** @type {GovernorCall[]} */
  const calls = [];
  /** @type {{[host: string]: number}} */
  const granted = {};
  return {
    calls, granted, configured: [],
    /* R29: a `peek` answers as the admission would and writes nothing; any other admission that is granted books one grant */
    governorAdmit({ host, peek = false }) { calls.push([peek === true ? "peek" : "admit", host]);
      if (refuse.includes(host)) return { admitted: false, reason: "cooling_off", retry_in_ms: 5000 };
      if (peek !== true) granted[host] = (granted[host] || 0) + 1;
      return { admitted: true, wait_ms: 0, appetite_per_min: 12 }; },
    governorReport(r) { calls.push(["report", r.host, r.status, r.retry_after_ms]); return { recorded: true }; },
    governorConfig(c) { this.configured.push(c); return { configured: true, ...c }; },
    isHeld(host) { calls.push(["isHeld", host]); return held.includes(host); },
  };
}

/* provenance's R4–R7, R13, R24–R26 and R59 as the store reaches them (`registerHolds` is also what attestation's `attest`
   asks, R1). With `sql`, each receipt is also written to `captured_locators` (R48's read contract, which acquisition R39
   reads for an archive's document address). `homes` maps a capture to its home bundle (R4); `named` maps a capture to the
   parts its home's document names (R6). `captureGrade` answers as R24, R25, R26 and R59 state for the vias recorded. */
/**
 * A receipt as the stand-in records it: each member as the act hands it (acquisition's `Receipt`, R39's `ArchiveReceipt`).
 * @typedef {Object} FixtureReceipt
 * @property {string | null} [address]
 * @property {string | null} [addressNorm]
 * @property {string} [captureSha]
 * @property {string} [retrieved]
 * @property {string} [via]
 * @property {string | null} [retrievalLocator]
 * @property {Reputation} [reputation]
 */
/**
 * What the stand-in's `captureGrade` answers (R24–R26, R59): the grade, or the basis stated when it has none; an unpacked capture's
 * archive beside it.
 * @typedef {Object} FixtureGrade
 * @property {string | null} grade
 * @property {string} route
 * @property {boolean} determined
 * @property {string} basis
 * @property {string} why the words that say why, as provenance's grade says them (here the stand-in's own, short)
 * @property {{sha256: string, through: number[], route: string, basis: string}} [archive]
 */
/** provenance R4: a capture's home, as provenance's `homeOf` answers it (its bundle named back where this fixture renamed it), or null. @typedef {{bundleId: string, path?: string, encoding?: string, bytes?: number, registered?: string, authored?: boolean} | null} FixtureHome */
/**
 * provenance R5, R6: whether the register holds a digest (provenance's own `registerHolds`), and, when a bundle is named, the parts
 * this fixture's `named` gives it.
 * @typedef {Object} FixtureHolds
 * @property {boolean} [ok]
 * @property {string | null} [sha]
 * @property {boolean} [asked]
 * @property {boolean | null} [registered]
 * @property {boolean | null} [acquired]
 * @property {{state: "named", parts: readonly StoredPart[]} | {state: "none"} | {state: "unreadable", why: string}} [parts]
 */
/** R12: one capture of a bundle, and when it was first held. @typedef {{capture_sha: string, held_at: string | null}} FixtureBundleCapture */
/**
 * What a test sets of the provenance stand-in.
 * @typedef {Object} ProvenanceOptions
 * @property {readonly string[] | undefined} [registered] captures registered, each in a bundle of its own
 * @property {readonly string[] | undefined} [acquired] not read
 * @property {FixtureSql | null | undefined} [sql] where each receipt is also written to `captured_locators`
 * @property {{[sha: string]: string} | undefined} [homes] a capture's home bundle; handed back as `homes`, which a test may add to
 * @property {{[sha: string]: readonly StoredPart[]} | undefined} [named] the parts a capture's home names
 * @property {{[sha: string]: string} | undefined} [heldAt] when a bundle first held a capture
 */
/**
 * The provenance stand-in: the receipts and holds it was handed, the maps a test set, and provenance's acts as the store reaches them.
 * @typedef {Object} FixtureProvenance
 * @property {FixtureReceipt[]} receipts
 * @property {string[]} holds
 * @property {{[sha: string]: string}} homes
 * @property {{[sha: string]: readonly StoredPart[]}} named
 * @property {{[sha: string]: string}} heldAt
 * @property {(r: FixtureReceipt) => {recorded: true}} recordReceipt
 * @property {(a: {readonly sha: string, readonly bundle?: string | undefined}) => FixtureHolds} registerHolds
 * @property {(bundleId: string) => FixtureBundleCapture[]} capturesOf
 * @property {(s: unknown) => FixtureHome} homeOf
 * @property {(s: unknown, depth?: number) => FixtureGrade} captureGrade
 */
/** @param {ProvenanceOptions} [options] @returns {FixtureProvenance} */
export function provenance({ registered = [], acquired = [], sql = null, homes = {}, named = {}, heldAt = {} } = {}) {
  /** @type {FixtureReceipt[]} */
  const receipts = [];
  /** @type {string[]} */
  const holds = [];
  /* `homeOf` and `registerHolds` are provenance's own (R4, R6) over provenance's own real world (its `registeredHomes` fixture): a home the
     test names in `homes` (or `registered`) is registered when the chain is next asked, by really promoting a bundle that carries a register
     document; a receipt is recorded with the real provenance too */
  let real = registeredHomes();
  /** @type {Map<string, string | null>} */
  let synced = new Map();
  /** @type {Set<string>} */
  let created = new Set();
  /** @type {{[id: string]: string}} */
  let alias = {};
  const sync = () => {
    /** @type {Array<[string, string | null]>} */
    const want = [...Object.entries(homes), ...registered.filter((r) => !homes[r]).map(/** @returns {[string, null]} */ (r) => [r, null])];
    /* a capture named in `homes` again under another bundle starts the real world over, with the receipts recorded so far */
    if (want.some(([s, b]) => synced.has(s) && synced.get(s) !== b)) {
      real = registeredHomes(); synced = new Map(); created = new Set(); alias = {};
      for (const r of receipts) if (r.addressNorm && r.captureSha) real.provenance.recordReceipt(r);
    }
    /** @type {Map<string, Array<{sha: string, declared: string | null}>>} */
    const groups = new Map();
    for (const [s, bundleId] of want) {
      if (synced.has(s)) continue;
      const k = bundleId ?? `INFO-2026-${String(synced.size + groups.size + 1).padStart(4, "0")}-registered`;
      groups.set(k, [...(groups.get(k) ?? []), { sha: s, declared: bundleId }]);
    }
    for (const [bundleId, captures] of groups) {
      /* a bundle already promoted takes no more captures from this fixture: the later ones are promoted in a bundle of their own, named back below */
      const realId = created.has(bundleId) ? `${bundleId}~${created.size}` : bundleId;
      if (realId !== bundleId) alias[realId] = bundleId;
      created.add(realId);
      const r = real.many(realId, captures);
      if (r.ok !== true) throw new Error(`fixture provenance: ${bundleId}: ${JSON.stringify(r)}`);
      for (const c of captures) synced.set(c.sha, c.declared);
    }
  };
  /** @type {(h: FixtureHome) => FixtureHome} */
  const named_ = (h) => { const renamed = h && alias[h.bundleId]; return renamed ? { ...h, bundleId: renamed } : h; };
  /** @type {(s: unknown) => string[]} */
  const vias = (s) => [...new Set(receipts.filter((r) => r.captureSha === s).map((r) => r.via || "direct"))];
  /** @type {FixtureProvenance} */
  const p = {
    receipts, holds, homes, named, heldAt,
    recordReceipt(r) {
      receipts.push(r);
      if (r.addressNorm && r.captureSha) real.provenance.recordReceipt(r);
      if (sql && r.addressNorm && r.captureSha)
        sql.exec(`INSERT INTO captured_locators (address_norm, address, capture_sha, via, retrieval_locator, first_retrieved, last_retrieved)
                  VALUES (?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET observations=observations+1, last_retrieved=excluded.last_retrieved`,
                 r.addressNorm, r.address ?? r.addressNorm, r.captureSha, r.via || "direct", r.retrievalLocator ?? null, r.retrieved, r.retrieved);
      return { recorded: true };
    },
    registerHolds(a) { holds.push(a.sha); sync(); const np = named[a.sha]; return { ...real.provenance.registerHolds(a), ...(a.bundle ? { parts: np ? { state: "named", parts: np } : { state: "none" } } : {}) }; },
    /* R12: the bundle's captures with `held_at` (a test names it in `heldAt`, else the earliest receipt's instant) */
    capturesOf(bundleId) {
      return Object.keys(homes).filter((s) => homes[s] === bundleId).sort().map((s) => ({ capture_sha: s,
        held_at: heldAt[s] ?? receipts.filter((r) => r.captureSha === s).map((r) => r.retrieved).sort()[0] ?? null }));
    },
    homeOf(s) { sync(); return named_(real.provenance.homeOf(s)); },
    captureGrade(s, depth = 0) {
      const v = vias(s);
      if (v.includes("direct")) return { grade: EARNED_CAPTURE_CEILING, route: "direct", determined: true, basis: "measured", why: "fetched directly" };
      if (v.includes("archive.org")) return { grade: ARCHIVE_CAPTURE_GRADE, route: "archive", determined: true, basis: "measured", why: "fetched through an archive's replay" };
      if (v.includes("unpacked")) {
        const r = receipts.find((x) => x.captureSha === s && x.via === "unpacked");
        const m = /^zip:([0-9a-f]{64})!(\d+)$/.exec(r.retrievalLocator || "");
        if (!m || depth >= 3) return { grade: null, route: "unpacked", determined: false, basis: "CAPTURE_UNPACKED_UNRESOLVED", why: "cut from an archive that cannot be named" };
        const a = p.captureGrade(m[1], depth + 1);
        return { ...a, route: "unpacked", basis: "CAPTURE_UNPACKED_FROM_ARCHIVE",
                 archive: { sha256: a.archive ? a.archive.sha256 : (m[1] ?? ""), through: [...(a.archive ? a.archive.through : []), Number(m[2])],
                            route: a.archive ? a.archive.route : a.route, basis: a.archive ? a.archive.basis : a.basis } };
      }
      if (v.includes("doorbell")) return { grade: null, route: "doorbell", determined: false, basis: "CAPTURE_RECEIVED_NOT_FETCHED", why: "received, not fetched" };
      return { grade: null, route: "unrecorded", determined: false, basis: "CAPTURE_ROUTE_UNRECORDED", why: "no route recorded" };
    },
  };
  return p;
}

/* membership's R64 as acquisition R43 reaches it: the administrators named. */
/** membership R64 as the stand-in answers it. @typedef {{admins: readonly string[], isAdministrator: (id: string) => boolean}} FixtureMembership */
/** @param {{readonly admins?: readonly string[] | undefined}} [options] @returns {FixtureMembership} */
export function membership({ admins = ["boss"] } = {}) {
  return { admins, isAdministrator: (id) => admins.includes(id) };
}

/** A fresh Ed25519 private key, PKCS#8, base64: what an operator binds as the instance's secret (attestation R4). */
export const pkcs8 = () => generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "der" }).toString("base64");

/* The capture store handed in: each service as capture's Provides state it, in memory, every call recorded in `state`.
   `failures` is capture R8's consecutive-failure threshold for the fallback. */
/** The instance's bindings and settings: those the act reads (`CaptureEnv`) and any other a test binds (a renderer, a browser). @typedef {CaptureEnv & {[binding: string]: unknown}} FixtureEnv */
/** The register as the store hands it in: what each file of the act asks of it. @typedef {CaptureProvenance & UnpackProvenance & {readonly partsOf?: ((sha: string) => readonly HeldPart[] | null) | null | undefined}} StoreProvenance */
/** capture R8: what the store knows of an address's reachability. @typedef {{consecutive_failures: number, governed_refusals: number, last_outcome: string | null, last_status: number | null}} FixtureReach */
/** capture R3: an address's reachability as `sourceReachability` answers it. @typedef {{address_norm: string, known: boolean, consecutive_failures: number, governed_refusals: number, fallback_eligible: boolean, basis: string, last_outcome?: string | null, last_status?: number | null}} FixtureReachability */
/**
 * capture R22: a session as a save hands it in.
 * @typedef {Object} FixtureSessionSave
 * @property {string} session
 * @property {string} locator
 * @property {string} primarySha
 * @property {string} primaryFile
 * @property {string} base
 * @property {SessionState} state
 * @property {number | string | null | undefined} [ttlMs] absent (or not a positive number) is an hour
 * @property {number | string | null | undefined} [at] the instant it is saved at, in milliseconds; absent is the store's clock
 */
/** capture R22: a session as the store holds it: what was saved, and its ticks and instants. @typedef {FixtureSessionSave & {ticks: number, created: string, updated: string, expires: string}} HeldSession */
/** capture R46: a live session as the store lists it. @typedef {{session: string, locator: string, primarySha: string, primaryFile: string, base: string, created: string, updated: string, expires: string, ticks: number, state: SessionState}} FixtureLiveSession */
/** capture R22: a session loaded, or not found. @typedef {{session: string, found: true, locator: string, primarySha: string, primaryFile: string, base: string, ticks: number, state: SessionState} | {session: string, found: false, note: string}} FixtureLoaded */
/** capture R39–R40: a day's render account. @typedef {{spent_ms: number, reserved_ms: number, renders: number, deferred: number}} RenderDay */
/**
 * capture R39–R40: a render admission: waiting at the cap, deferred by the day's account, or admitted with a slot.
 * @typedef {{state: "waiting", cap: number | null, running: number, reserve_ms: number}
 *   | {state: "deferred", day: string, spent_ms: number, reserved_ms: number, reserve_ms: number, allowance_ms: number, deferred: number}
 *   | {state: "admitted", slot: string, cap: number | null, reserve_ms: number, allowance_ms: number}} FixtureRenderAdmission
 */
/** capture R39–R40: an admission asked. @typedef {{readonly allowanceMs: number, readonly reserveMs?: number | undefined, readonly cap?: number | null | undefined, readonly at?: string | null | undefined}} RenderAdmitAsk */
/** capture R39–R40: a render's spend reported. @typedef {{readonly ms: AnswerValue, readonly releaseMs?: number | undefined, readonly slot?: AnswerValue, readonly at?: string | null | undefined}} RenderSpendAsk */
/** capture R15: a task enqueued. @typedef {{readonly kind: string, readonly captureSha: string, readonly subject?: string, readonly locator?: string, readonly title?: string, readonly at?: string}} TaskEvent */
/** capture R69: the actor of a capture. @typedef {{readonly captureSha: string, readonly actor: string, readonly at: string}} ActorRecord */
/** capture R68: co-attestations that ended after the answer. @typedef {{readonly captureSha: string, readonly attempts: readonly Attestation[], readonly by: string | null}} LateAttestations */
/** capture R24–R25: what a capture saw of a host's assets. @typedef {{readonly host: string, readonly primarySha: string, readonly observations: readonly SiteObservation[]}} SiteRecord */
/** capture R27: a page's links filed. @typedef {{readonly sourceCapture: string, readonly capturedAt: string, readonly links: readonly FiledLink[]}} LinksRecord */
/** capture R55: a measurement emitted. @typedef {{readonly metric: string, readonly value: number, readonly detail: string}} Measurement */
/**
 * Every call the store stand-in was handed, and what it holds; a test sets `clockMs` (the store's clock) and `recordFails`.
 * @typedef {Object} FixtureState
 * @property {Array<{addressNorm: string, outcome: string, status: number | null, at: string | null}>} outcomes
 * @property {Map<string, FixtureReach>} reach by address
 * @property {Map<string, HeldSession>} sessions by session
 * @property {string | null} day
 * @property {RenderDay} render
 * @property {Map<AnswerValue, number>} slots
 * @property {Array<{allowanceMs: number, reserveMs: number, cap: number | null, at: string | null}>} admits
 * @property {Array<{ms: AnswerValue, releaseMs: number, slot: AnswerValue, at: string | null}>} spends
 * @property {Map<string, {etag: string | null, lastModified: string | null, at: string | null}>} validators
 * @property {ActorRecord[]} actors
 * @property {TaskEvent[]} events
 * @property {Map<string, number>} limits by runtime
 * @property {Map<string, Iterable<readonly [string, SiteKnown]>>} assets by host, as a test seeds them
 * @property {SiteRecord[]} siteRecords
 * @property {LinksRecord[]} links
 * @property {Array<[string, Measurement]>} emitted
 * @property {FixtureSessionSave[]} sessionSaves
 * @property {string[]} sessionDrops
 * @property {Array<{captureSha: string | null | undefined, question: string, by: string, at: string | null}>} captured
 * @property {Array<LateAttestations & {recordedAt: number}>} late
 * @property {number | null} clockMs
 * @property {boolean} recordFails
 */
/**
 * The store stand-in's own members, and its services as capture states them (each accepting what the stand-in handles).
 * @typedef {Object} StandInStore
 * @property {RecordCore | null | undefined} core
 * @property {FixtureEnv} env
 * @property {FixtureGovernor | null} governor
 * @property {StoreProvenance | null} provenance
 * @property {FixtureState} state
 * @property {number} staggerMs capture R19's stagger
 * @property {unknown} [acquisition] a member a test sets on the store (its kind is capture's, `CaptureStore`'s)
 * @property {unknown} [attestation] a member a test sets on the store (its kind is capture's, `CaptureStore`'s)
 * @property {unknown} [credentials] a member a test sets on the store (its kind is capture's, `CaptureStore`'s)
 * @property {unknown} [ownHosts] a member a test sets on the store (its kind is capture's, `CaptureStore`'s)
 * @property {unknown} [reputation] a member a test sets on the store (its kind is capture's, `CaptureStore`'s)
 * @property {unknown} [fileScanner] a member a test sets on the store (its kind is capture's, `CaptureStore`'s)
 * @property {unknown} [registerJob] a member a test sets on the store (its kind is capture's, `CaptureStore`'s)
 * @property {unknown} [armJobs] a member a test sets on the store (its kind is capture's, `CaptureStore`'s)
 * @property {unknown} [owedLater] a member a test sets on the store (its kind is capture's, `CaptureStore`'s)
 * @property {unknown} [keepLater] a member a test sets on the store (its kind is capture's, `CaptureStore`'s)
 * @property {(q: {readonly addressNorm: string, readonly outcome: string, readonly status?: number | null | undefined, readonly at?: string | null | undefined}) => Promise<{ok: true}>} recordSourceOutcome
 * @property {(q: {readonly addressNorm: string}) => FixtureReachability} sourceReachability
 * @property {(s: FixtureSessionSave) => {session: string, saved: true, ticks: number}} saveCaptureSession
 * @property {(now: string | number | null) => FixtureLiveSession[]} liveCaptureSessions
 * @property {(q: {readonly captureSha?: string | null | undefined, readonly question?: unknown, readonly by?: unknown, readonly at?: string | null | undefined}) => {recorded: boolean}} recordCapturedFor
 * @property {(q: {readonly session: string}) => FixtureLoaded} loadCaptureSession
 * @property {(q: {readonly session: string}) => {session: string, dropped: true}} dropCaptureSession
 * @property {(q: RenderAdmitAsk) => FixtureRenderAdmission} renderAdmit
 * @property {(q: RenderSpendAsk) => {released_ms: number}} renderSpend
 * @property {(q: {readonly addressNorm: string, readonly captureSha: string, readonly etag?: string | null | undefined, readonly lastModified?: string | null | undefined, readonly at?: string | null | undefined}) => {recorded: true}} recordValidators
 * @property {(q: {readonly addressNorm: string, readonly captureSha: string}) => {etag: string | null, lastModified: string | null} | null} validatorsOf
 * @property {(a: ActorRecord) => {recorded: true}} recordCaptureActor
 * @property {(a: LateAttestations) => {recorded: true}} recordLateAttestations
 * @property {(e: TaskEvent) => Promise<{ok: true}>} taskEnqueue
 * @property {(runtime?: string) => {runtime: string, observed: number, probeDue: false} | {runtime: string, observed: null, probeDue: true}} captureLimit
 * @property {(q: {readonly runtime?: string | undefined, readonly observed?: number | null | undefined}) => {runtime: string, observed: number | null, recorded: boolean}} recordCaptureLimit
 * @property {(q: {readonly host: string}) => {host: string, assets: {[norm: string]: SiteKnown}}} siteAssets
 * @property {(r: SiteRecord) => {host: string, recorded: number}} recordSiteAssets
 * @property {(r: LinksRecord) => {recorded: number}} recordLinks
 * @property {() => number} subresourceStaggerMs
 * @property {(event: string, payload: Measurement) => []} emit
 */
/** The capture store a test hands the act: the stand-in, as capture's kind (`CaptureStore`) the act reads; a test may set its optional members. @typedef {StandInStore & CaptureStore} FixtureStore */
/** What `captureStore` is built over. @typedef {{readonly core?: RecordCore | null | undefined, readonly env?: FixtureEnv | undefined, readonly gov?: FixtureGovernor | null | undefined, readonly prov?: StoreProvenance | null | undefined, readonly failures?: number | undefined}} CaptureStoreOptions */
/** @param {CaptureStoreOptions} [options] @returns {FixtureStore} */
export function captureStore({ core, env = {}, gov = null, prov = null, failures = 3 } = {}) {
  /** @type {FixtureState} */
  const state = { outcomes: [], reach: new Map(), sessions: new Map(), day: null, render: { spent_ms: 0, reserved_ms: 0, renders: 0, deferred: 0 },
                  slots: new Map(), admits: [], spends: [], validators: new Map(), actors: [], events: [], limits: new Map(),
                  assets: new Map(), siteRecords: [], links: [], emitted: [], sessionSaves: [], sessionDrops: [],
                  captured: [], late: [], clockMs: null, recordFails: false };
  /** @type {(at?: string | null) => string} */
  const today = (at) => (at || stamp()).slice(0, 10);
  /** @type {(at?: string | null) => RenderDay} */
  const dayOf = (at) => { const d = today(at); if (state.day !== d) { state.day = d; state.render = { spent_ms: 0, reserved_ms: 0, renders: 0, deferred: 0 }; } return state.render; };
  /* the stand-in answers each act as capture's store does, read as capture's kind (`CaptureStore`) beside its own */
  /** @type {StandInStore} */
  const standIn = {
    core, env, governor: gov, provenance: prov, state, staggerMs: 0,
    /* capture R8 */
    async recordSourceOutcome({ addressNorm, outcome, status = null, at = null }) {
      state.outcomes.push({ addressNorm, outcome, status, at });
      const r = state.reach.get(addressNorm) || { consecutive_failures: 0, governed_refusals: 0, last_outcome: null, last_status: null };
      if (outcome === "governed") r.governed_refusals++;
      else if (outcome === "success") r.consecutive_failures = 0;
      else r.consecutive_failures++;
      if (outcome !== "governed") r.last_status = status;
      r.last_outcome = outcome;
      state.reach.set(addressNorm, r);
      return { ok: true };
    },
    sourceReachability({ addressNorm }) {
      const r = state.reach.get(addressNorm);
      if (!r) return { address_norm: addressNorm, known: false, consecutive_failures: 0, governed_refusals: 0, fallback_eligible: false,
                       basis: word("capture.basis.attempt_address_ever") };
      const eligible = r.consecutive_failures >= failures;
      return { address_norm: addressNorm, known: true, ...r, fallback_eligible: eligible,
               basis: eligible ? word("capture.basis.consecutive_failures_produced", { consecutive_failures: String(r.consecutive_failures), failures: String(failures) }) : word("capture.basis.eligible_threshold_met") };
    },
    /* capture R22; as capture's own does (capture R22, K5205), a handed `at` (milliseconds) is the instant the session is saved at */
    saveCaptureSession(s) { state.sessionSaves.push(s); const cur = state.sessions.get(s.session);
      const now = s.at != null ? Number(s.at) : (state.clockMs ?? Date.now());
      state.sessions.set(s.session, { ...s, ticks: cur ? cur.ticks + 1 : 1, created: cur ? cur.created : stamp(now), updated: stamp(now),
                                      expires: stamp(now + (Number(s.ttlMs) || 3600000)) });
      return { session: s.session, saved: true, ticks: cur ? cur.ticks + 1 : 1 }; },
    /* capture R46: every session whose expiry is after `now`, in session order */
    liveCaptureSessions(now) {
      const at = typeof now === "string" ? now : stamp(Number(now));
      return [...state.sessions.values()].filter((x) => x.expires > at).sort((a, b) => (a.session < b.session ? -1 : 1)).map((x) => ({
        session: x.session, locator: x.locator, primarySha: x.primarySha, primaryFile: x.primaryFile, base: x.base, created: x.created,
        updated: x.updated, expires: x.expires, ticks: x.ticks, state: x.state })); },
    /* capture R94: once for each (capture, question, member); a malformed ask records nothing */
    recordCapturedFor({ captureSha, question, by, at = null }) {
      if (state.recordFails) throw new Error("capture refused");
      const okAsk = /^[0-9a-f]{64}$/.test(captureSha || "") && typeof question === "string" && question.trim() && question.length <= 200
        && typeof by === "string" && by.trim() && !/^(class:|daemon|bio-)/.test(by);
      if (!okAsk) return { recorded: false };
      if (!state.captured.some((c) => c.captureSha === captureSha && c.question === question && c.by === by)) state.captured.push({ captureSha, question, by, at });
      return { recorded: true };
    },
    /* as capture's does (R22): a session past its hour is pruned on the way past, so it is not found */
    loadCaptureSession({ session }) { const now = stamp(state.clockMs ?? Date.now());
      for (const [k, x] of state.sessions) if (x.expires < now) state.sessions.delete(k);
      const s = state.sessions.get(session);
      return s ? { session, found: true, locator: s.locator, primarySha: s.primarySha, primaryFile: s.primaryFile, base: s.base, ticks: s.ticks, state: s.state }
               : { session, found: false, note: word("capture.note.capture_session_either") }; },
    dropCaptureSession({ session }) { state.sessionDrops.push(session); state.sessions.delete(session); return { session, dropped: true }; },
    /* capture R39–R40: the concurrency cap first, then the day's account; a reservation held until spent. */
    renderAdmit({ allowanceMs, reserveMs = 0, cap = null, at = null }) {
      state.admits.push({ allowanceMs, reserveMs, cap, at });
      const d = dayOf(at);
      if (cap != null && state.slots.size >= cap) return { state: "waiting", cap, running: state.slots.size, reserve_ms: reserveMs };
      if (!(reserveMs > 0) || d.spent_ms + d.reserved_ms + reserveMs > allowanceMs) {
        d.deferred++;
        return { state: "deferred", day: today(at), spent_ms: d.spent_ms, reserved_ms: d.reserved_ms, reserve_ms: reserveMs, allowance_ms: allowanceMs, deferred: d.deferred };
      }
      d.reserved_ms += reserveMs; d.renders++;
      const slot = `slot-${state.admits.length}`;
      state.slots.set(slot, reserveMs);
      return { state: "admitted", slot, cap, reserve_ms: reserveMs, allowance_ms: allowanceMs };
    },
    renderSpend({ ms, releaseMs = 0, slot = null, at = null }) {
      state.spends.push({ ms, releaseMs, slot, at });
      if (slot) state.slots.delete(slot);
      const d = dayOf(at);
      if (!(typeof ms === "number" && ms >= 0)) return { released_ms: 0 };
      const released = Math.min(d.reserved_ms, releaseMs);
      d.spent_ms += Math.ceil(ms); d.reserved_ms -= released;
      return { released_ms: released };
    },
    /* capture R61 */
    recordValidators({ addressNorm, captureSha, etag = null, lastModified = null, at = null }) {
      state.validators.set(`${addressNorm} ${captureSha}`, { etag: etag || null, lastModified: lastModified || null, at }); return { recorded: true }; },
    validatorsOf({ addressNorm, captureSha }) {
      const v = state.validators.get(`${addressNorm} ${captureSha}`);
      return v && (v.etag || v.lastModified) ? { etag: v.etag, lastModified: v.lastModified } : null; },
    /* capture R69 */
    recordCaptureActor(a) { state.actors.push(a); return { recorded: true }; },
    /* capture R68 (T51; C12): a co-attestation that ended after the capture was answered, recorded when it ends */
    recordLateAttestations(a) { state.late.push({ ...a, recordedAt: Date.now() }); return { recorded: true }; },
    /* capture R15: one event per (kind, capture). */
    async taskEnqueue(e) {
      if (!state.events.some((x) => x.kind === e.kind && x.captureSha === e.captureSha)) state.events.push(e);
      return { ok: true };
    },
    /* capture R23 */
    captureLimit(runtime = "subrequests") { const l = state.limits.get(runtime);
      return l ? { runtime, observed: l, probeDue: false } : { runtime, observed: null, probeDue: true }; },
    recordCaptureLimit({ runtime = "subrequests", observed = null }) {
      if (observed != null) state.limits.set(runtime, observed); return { runtime, observed, recorded: observed != null }; },
    /* capture R24–R25: what a host has served (a test seeds `state.assets`), and what a capture saw of it. */
    siteAssets({ host }) { return { host, assets: Object.fromEntries(state.assets.get(host) || []) }; },
    recordSiteAssets(r) { state.siteRecords.push(r); return { host: r.host, recorded: r.observations.length }; },
    /* capture R27 */
    recordLinks(r) { state.links.push(r); return { recorded: r.links.length }; },
    /* capture R19's stagger, an instance setting: zero here unless a test sets it. */
    subresourceStaggerMs() { return this.staggerMs; },
    /* capture R55 */
    emit(event, payload) { state.emitted.push([event, payload]); return []; },
  };
  return /** @type {FixtureStore} */ (/** @type {unknown} */ (standIn));
}

/* A fresh world: record-core over a fresh store, an evidence bucket, the governor, provenance, attestation's real
   instance (its instance key `signingKey`, a fresh one unless a test binds none with `null`) and the capture store
   carrying it as `attestation`, as capture R73 hands it in. */
/**
 * What a test sets of a world; `prov`, a provenance of the test's own in place of the stand-in.
 * @template P
 * @typedef {Object} WorldOptions
 * @property {FixtureEnv | undefined} [env] bindings and settings beside the instance's name and version
 * @property {GovernorOptions | undefined} [gov]
 * @property {ProvenanceOptions | undefined} [provOpts] the provenance stand-in's options (its `sql` is the world's)
 * @property {P | undefined} [prov]
 * @property {number | undefined} [failures] capture R8's threshold
 * @property {boolean | undefined} [evidence] false: record-core holds no evidence bucket
 * @property {string | null | undefined} [signingKey] attestation's instance key; null binds none
 * @property {readonly string[] | undefined} [admins]
 * @property {boolean | undefined} [acquisition] false: no instance of acquisition's own is made
 */
/** A statement's rows read back. @typedef {Array<{[column: string]: SqlCell}>} SqlRows */
/**
 * A world: its storage, bucket, record, governor, provenance, attestation, capture store, acquisition's instance (null when the test asked for
 * none) and membership, with readers over them.
 * @template P
 * @typedef {Object} World
 * @property {FixtureStorage} s
 * @property {FixtureBucket} b
 * @property {RecordCore} core
 * @property {FixtureGovernor} gov
 * @property {P | FixtureProvenance} prov the test's own, else the stand-in
 * @property {AttestationInstance} att
 * @property {FixtureStore} store
 * @property {Acquisition} acq acquisition's own instance (none only where a test asks for none, `acquisition: false`, and then reads none)
 * @property {FixtureMembership} mem
 * @property {{storage: FixtureStorage}} host
 * @property {(q: string, ...a: unknown[]) => SqlRows} rows
 * @property {() => SqlRows} signed attestation's signed receipts
 * @property {(digest: string) => boolean} held whether the bucket holds the capture
 * @property {(digest: string) => Uint8Array | undefined} bytesOf the capture's bytes the bucket holds
 */
/**
 * @template {StoreProvenance | FixtureProvenance} [P=FixtureProvenance]
 * @param {WorldOptions<P>} [options]
 * @returns {World<P>}
 */
export function world({ env = {}, gov = {}, provOpts = {}, prov = undefined, failures = 3, evidence = true, signingKey = pkcs8(),
                        admins = ["boss"], acquisition = true } = {}) {
  const s = storage();
  const host = { storage: s };
  const b = bucket();
  const core = recordOf(host, { evidence: evidence ? /** @type {EvidenceBucket} the stand-in bucket, R2's shape */ (b) : null, evidencePrefix: "bio/captures/" });
  core.migrate();
  for (const t of PROVENANCE_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";")) if (t.trim()) s.db.exec(t);
  const g = governor(gov);
  const mem = membership({ admins });
  const p = prov === undefined ? provenance({ sql: s.sql, ...provOpts }) : prov;
  const att = attestationOf(host, { record: core, provenance: /** @type {ProvenanceSeam} the stand-in register, as attestation asks it */ (/** @type {unknown} */ (p)), signingKey, instanceName: "inst" });
  const store = captureStore({ core, env: { INSTANCE_NAME: "inst", VERSION: "9.9.9", ...env }, gov: g, prov: /** @type {StoreProvenance} the stand-in register, or the one a test hands */ (p), failures });
  store.attestation = att;
  /* acquisition's own instance over the same storage (R38–R41, R43), handed in as `store.acquisition` (capture R73's form) */
  const acq = acquisition ? acquisitionOf(/** @type {AcquisitionHost} the stand-in storage */ (host), { record: core, provenance: p, membership: mem }) : null;
  if (acq) store.acquisition = acq;
  return { s, b, core, gov: g, prov: p, att, store, acq: /** @type {Acquisition} none only where the test asked for none */ (acq), mem, host, rows: (q, ...a) => s.sql.exec(q, ...a),
           signed: () => s.sql.exec("SELECT * FROM signed_receipts"),
           held: (digest) => b.held.has(`bio/captures/${digest}`), bytesOf: (digest) => b.held.get(`bio/captures/${digest}`) };
}

/* A scripted network: `routes` maps a URL (or a function of it) to a Response or a thrower; every fetch is recorded.
   Co-attestation's requests (R20: the timestamp authorities and the co-archive, sent under the agent naming the
   purpose `attest`, R9) are recorded in `attest`, apart from the act's own fetches in `seen`. */
/** One fetch the scripted network saw: its address and what it was handed (the platform's fetch's own init, read as a test reads it). @typedef {{url: string, init: any}} SeenFetch */
/** The scripted network: the act's own fetches, co-attestation's, and the restore of the platform's fetch. @typedef {{seen: SeenFetch[], attest: SeenFetch[], restore: () => void}} FixtureNetwork */
/** The routes a test scripts, as it scripts them: an address's answer by name (a response, a thrower, or a function of the request), or a function of the request; anything else answers 404. @typedef {any} Routes */
/**
 * An act's answer as a test reads it: the status, and the body read as JSON with no shape assumed, each test asserting the members it names (the
 * act states its answer's kind; a test reads the members its requirement names, whichever arm answered).
 * @typedef {{status: number, body: any, net: FixtureNetwork, settled?: () => Promise<void>}} TestAnswer
 */
/** An act's answer as a test reads it: JSON, each test asserting the members its requirement names whichever arm answered (the act states
 *  its answer's kind; a test's reading is by example). @param {unknown} v @returns {any} */
export const answerOf = (v) => v;
/** @param {any} init the platform fetch's init, as handed @returns {boolean} */
const attestPurpose = (init) => /; attest\)$/.test(String((init && init.headers && init.headers["user-agent"]) || ""));
/** @param {Routes} routes @returns {FixtureNetwork} */
export function network(routes) {
  /** @type {SeenFetch[]} */
  const seen = [];
  /** @type {SeenFetch[]} */
  const attest = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    const url = String(u && u.url ? u.url : u);
    (attestPurpose(init) ? attest : seen).push({ url, init });
    const r = typeof routes === "function" ? routes(url, init) : routes[url];
    if (r instanceof Error) throw r;
    if (!r) return new Response("not found", { status: 404 });
    return typeof r === "function" ? r(url, init) : r.clone();
  };
  return { seen, attest, restore() { globalThis.fetch = orig; } };
}

/* One acquisition over a scripted network; a member session unless `o` says otherwise. R20 (fix round 3, C12): the answer does
   not wait for co-attestation, which goes on after it, so the scripted network stays up until the attempt a pending answer names
   has been recorded against the capture (capture R68), unless `o.settle` is false: then the answer carries `settled()`, which a
   test that times the answer awaits when it is done. The other keys of `o` are `acquire`'s. */
/** @param {World<StoreProvenance | FixtureProvenance>} w @param {Routes} routes @param {AcquireBodyIn} body @param {AcquireOpts & {settle?: boolean}} [o] @returns {Promise<TestAnswer>} */
export async function run(w, routes, body, o = {}) {
  const { settle = true, ...opts } = o;
  const net = network(routes);
  const had = w.store.state.late.length;
  try {
    const r = await acquire(w.store, body, { cls: "member", member: true, sessMember: "m1", storeName: "bio", ...opts });
    const b = answerOf(r.body);
    const pending = !!(b && b.document && Array.isArray(b.document.attestation_attempts)
      && b.document.attestation_attempts.some((/** @type {any} */ a) => a && a.pending === true));
    const settled = async () => {
      for (let i = 0; pending && i < 3000 && w.store.state.late.length === had; i++) await new Promise((x) => setTimeout(x, 10));
      net.restore();
    };
    if (settle) { await settled(); return { ...r, net }; }
    return { ...r, net, settled };
  } catch (e) { net.restore(); throw e; }
}
/** @param {World<StoreProvenance | FixtureProvenance>} w @param {Routes} routes @param {{readonly address?: unknown, readonly at?: unknown}} args @returns {Promise<TestAnswer>} */
export async function lookup(w, routes, args) {
  const net = network(routes);
  try { return { ...(await archiveLookup(w.store, args)), net }; }
  finally { net.restore(); }
}

export const HTML = (body = "<p>hello</p>") => `<!doctype html><html><head><title>t</title></head><body>${body}</body></html>`;
export const page = (body, headers = {}, status = 200) => new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", ...headers } });
export const text = (body, headers = {}) => new Response(body, { headers: { "content-type": "text/plain", ...headers } });

/* A scripted Memento archive (RFC 7089) at the Wayback Machine's addresses (capture-sources R37's WAYBACK_MEMENTO):
   `mementos` are `{ts, original?, status?, body?, ct?, datetime?, link?}`. The TimeGate redirects to the newest memento
   (404 with none), the TimeMap lists every one with its datetime, and each memento's raw form (`id_`) answers its
   status, body, `Memento-Datetime` and `Link rel=original`. `over` replaces any route by URL (or a URL prefix). */
export const WB = "https://web.archive.org/web/";
export const http1123 = (ts) => acceptDatetime(ts);
export function wayback(mementos, { address = "https://gone.example/doc", over = {} } = {}) {
  const ms = [...mementos].sort((a, b) => (a.ts < b.ts ? 1 : -1));
  const orig = (m) => m.original || address;
  return (u) => {
    for (const [k, v] of Object.entries(over)) if (u === k || (k.endsWith("*") && u.startsWith(k.slice(0, -1)))) return typeof v === "function" ? v(u) : v;
    if (u === `${WB}${address}`) return ms.length
      ? new Response("", { status: 302, headers: { location: `${WB}${ms[0].ts}/${orig(ms[0])}`, vary: "accept-datetime",
                                                   link: `<${address}>; rel="original", <${WB}timemap/link/${address}>; rel="timemap"` } })
      : new Response("none", { status: 404 });
    if (u === `${WB}timemap/link/${address}`)
      return new Response([`<${address}>; rel="original"`, `<${WB}${address}>; rel="timegate"`,
        ...ms.map((m) => `<${WB}${m.ts}/${orig(m)}>; rel="memento"; datetime="${m.datetime ?? http1123(m.ts)}"`)].join(",\n"),
        { headers: { "content-type": "application/link-format" } });
    for (const m of ms) if (u === `${WB}${m.ts}id_/${orig(m)}`)
      return new Response(m.body ?? "archived bytes", { status: m.status || 200, headers: {
        "content-type": m.ct || "text/plain", "memento-datetime": m.datetime ?? http1123(m.ts),
        ...(m.link === null ? {} : { link: m.link ?? `<${orig(m)}>; rel="original", <${WB}timemap/link/${orig(m)}>; rel="timemap"` }) } });
    return null;
  };
}
/* Three consecutive failures at an address: capture R8's threshold here, so the archive fallback is eligible. */
export async function eligible(w, addr = "https://gone.example/doc") {
  for (let i = 0; i < 3; i++) await w.store.recordSourceOutcome({ addressNorm: addr, outcome: "source_refused", status: 404 });
}

/* A renderer bound as a service (capture-sources R18), answering `answer` and recording each request. */
export function rendererEnv(answer) {
  const calls = [];
  return { calls, RENDERER: { fetch: async (u, init) => { calls.push(JSON.parse(init.body)); return new Response(JSON.stringify(typeof answer === "function" ? answer() : answer)); } } };
}

/* R122: the door promotes what a call files, so each filed member of an archive has a home; a test that runs the daemon over an archive after a
   call that filed members, with no door in between, states that promotion here (a member with no home is offered again, R122 (2)). */
export function promoteFiled(w) {
  for (const r of w.rows("SELECT sha256 FROM archive_entries WHERE state='filed' AND sha256 IS NOT NULL")) w.prov.homes[r.sha256] ??= "INFO-door";
}
