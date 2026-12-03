/* attestation over the modules it uses, each the real one (record-core, membership, credentials, promotion,
   provenance), on a real SQLite database (node:sqlite) standing in for a Durable Object's storage at its shape:
   `sql.exec`, answering a cursor as workerd does, and `transactionSync`, which rolls back what `fn` wrote when it throws
   and nests as savepoints. The world is provenance's test world (`test/m/provenance/fixture.mjs`), cut to what these
   tests need, with this module built over it. Every test drives attestation at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash, generateKeyPairSync } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { attestationOf } from "../../../src/attestation/index.mjs";
/** A value node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/** @import { Attestation, AttestFetchInit } from "../../../src/attestation/index.mjs" */

/**
 * A row as node:sqlite hands it, column by column; none of the tables these tests build holds a blob, so no column
 * holds bytes (the row both record-core and membership read).
 * @typedef {{readonly [column: string]: string | number | bigint | null}} FixtureRow
 */
/**
 * A statement's rows, as workerd's `sql.exec` answers them (K316): an iterator over the rows, read once.
 * @typedef {{columnNames: string[], rowsRead: number, rowsWritten: number, next: () => IteratorResult<FixtureRow, undefined>,
 *   [Symbol.iterator]: () => Cursor, toArray: () => FixtureRow[], one: () => FixtureRow}} Cursor
 */
/**
 * The storage stand-in: a Durable Object storage's `sql` and `transactionSync`, over the node:sqlite database `db`.
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db
 * @property {{exec: (q: string, ...args: unknown[]) => Cursor}} sql
 * @property {<T>(fn: () => T) => T} transactionSync
 */
/**
 * The evidence store stand-in, keyed by digest; `calls` lists each call made, `held` the bytes kept.
 * @typedef {Object} EvidenceStandIn
 * @property {Map<string, Uint8Array>} held
 * @property {Array<[string, string]>} calls
 * @property {(k: string) => Promise<{size: number, checksums: {sha256: Uint8Array}} | null>} head
 * @property {(k: string) => Promise<{arrayBuffer: () => Promise<ArrayBufferLike>} | null>} get
 * @property {(k: string, bytes: Uint8Array | string) => Promise<{key: string}>} put
 */
/** A capture held as a file of an information bundle. @typedef {{path: string, text: string, sha: string}} Capture */
/** One call the network stand-in received. @typedef {{url: string, init: AttestFetchInit | undefined}} NetCall */

/** @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");

/** A fresh Ed25519 private key, PKCS#8, base64: what an operator binds as the instance's secret. @returns {string} */
export const pkcs8 = () => generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "der" }).toString("base64");

/** @param {unknown} v @returns {Bindable} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Bindable} node:sqlite judges it */ (v));

/* A cursor as workerd's `sql.exec` answers one (K316): an iterator over the rows, read once. */
/** @param {FixtureRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  const first = rows[0];
  /** @type {Cursor} */
  const c = {
    columnNames: first ? Object.keys(first) : [],
    rowsRead: rows.length,
    rowsWritten: 0,
    next() {
      const value = rows[i];
      if (i >= rows.length || value === undefined) return { done: true, value: undefined };
      i++;
      return { done: false, value };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const [only] = rest;
      if (rest.length !== 1 || only === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return only;
    },
  };
  return c;
}

/** @returns {FixtureStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Cursor} */
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length
        ? /** @type {FixtureRow[]} the tables these tests build hold no blob */ (st.all(...args.map(bind)).map((r) => ({ ...r })))
        : (st.run(...args.map(bind)), []));
    },
  };
  return {
    db, sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** An evidence store stand-in keyed by digest: `head` answers `{size, checksums?}`, `put` keeps the bytes. */
/** @param {{readonly [digest: string]: string | Uint8Array}} [objects] @returns {EvidenceStandIn} */
export function evidence(objects = {}) {
  /** @type {Map<string, Uint8Array>} */
  const held = new Map(Object.entries(objects).map(([k, v]) => [k, typeof v === "string" ? Buffer.from(v, "utf8") : v]));
  /** @type {Array<[string, string]>} */
  const calls = [];
  return {
    held, calls,
    async head(k) {
      calls.push(["head", k]);
      const b = held.get(k);
      if (!b) return null;
      return { size: b.length, checksums: { sha256: createHash("sha256").update(b).digest() } };
    },
    async get(k) {
      calls.push(["get", k]);
      const b = held.get(k);
      if (!b) return null;
      return { arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
    },
    async put(k, bytes) { calls.push(["put", k]); held.set(k, typeof bytes === "string" ? Buffer.from(bytes) : Buffer.from(bytes)); return { key: k }; },
  };
}

/** A record with provenance and attestation built over it, in the composition root's order, and a clock the test
 *  controls. `signingKey` and `instanceName` are attestation's (R4). */
/** @param {{group?: string, now?: string, signingKey?: string | null, instanceName?: string}} [options] */
export function world({ group = "test-group", now = "2026-09-27T03:00:00.000Z", signingKey = null,
                        instanceName = "test-instance" } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now };
  const record = recordOf(host);
  record.migrate();
  const membership = membershipOf(host);
  membership.migrate();
  const credentials = credentialsOf(host, { record, membership });
  credentials.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  const facts = { group };
  promotion.registerFact("producingGroup", "instance-setup", () => facts.group);
  promotion.registerFact("citedBy", "connections", () => []);
  promotion.registerFact("caseMember", "publication", () => false);
  const prov = provenanceOf(host, { record, membership, promotion, now: () => clock.now, instanceName });
  prov.migrate();
  const att = attestationOf(host, { record, provenance: prov, now: () => clock.now, signingKey, instanceName });
  return {
    st, host, record, membership, promotion, prov, att, clock, facts,
    /** @param {string} q @param {...unknown} a @returns {FixtureRow[]} */
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    /** @param {string} t @returns {string | number | bigint | null | undefined} */
    count: (t) => [...st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`)][0]?.n,
    /** Every row of every table, for "nothing was written". @returns {{[table: string]: string}} */
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out[String(name)] = JSON.stringify([...st.sql.exec(`SELECT * FROM ${name}`)]);
      return out;
    },
    /** The operator replaces the key: a new attestation over the same storage and record, with the new secret.
     *  @param {string | null} key @param {string | null} [at] @returns {Attestation} */
    rekey(key, at = null) {
      return attestationOf({ storage: st }, { record, provenance: prov, signingKey: key, instanceName,
                                              now: at ? () => at : () => clock.now });
    },
    /** Promote an information bundle with a register document for each capture. `replay` promotes it as a replay,
     *  which holds the register verbatim (provenance's C-18 arms exempt a replay), for a world built from what an
     *  earlier act recorded. */
    /** @param {string} id @param {{captures?: Capture[], docs?: unknown[] | null, replay?: boolean}} [options] */
    promoteInfo(id, { captures = [], docs = null, replay = false } = {}) {
      const files = [{ path: "bundle.md", text: infoMd(id) }];
      for (const c of captures) files.push({ path: c.path, text: c.text });
      files.push({ path: "data/provenance.json",
                   text: JSON.stringify({ documents: docs ?? captures.map((c) => provDoc(c)) }, null, 2) });
      return promotion.promote({
        bundleId: id, base: null, snapKey: `k${Math.random().toString(16).slice(2)}`, author: "member:alice",
        files, meta: { object_type: "information" }, ...(replay ? { replay: true } : {}),
        register: captures.map((c) => ({ sha256: sha(c.text), path: c.path, encoding: "utf8", bytes: Buffer.byteLength(c.text) })),
      });
    },
    /** A capture, held as a file of an information bundle. */
    /** @param {string} name @param {string} [text] @returns {Capture} */
    cap: (name, text = `bytes of ${name}`) => ({ path: `snapshots/${name}.txt`, text, sha: sha(text) }),
  };
}

/** @param {string} id @returns {string} */
export function infoMd(id) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** A C-18.1-conformant register document for one capture, with `extra`'s members over it.
 *  @param {{path: string, text: string}} c @param {{readonly [member: string]: unknown}} [extra]
 *  @returns {{[member: string]: unknown}} */
export function provDoc(c, extra = {}) {
  return {
    file: c.path, locator: `https://example.org/${c.path}`, retrieved: "2026-09-27T00:00:00Z",
    authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: sha(c.text), encoding: "utf8",
               bytes: Buffer.byteLength(c.text) },
    origin: { kind: "named_request" },
    ...extra,
  };
}

/* A TimeStampResp, granted, whose token carries the digest's raw bytes (what `parseTimestampResponse` binds on). */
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

/** The network as a stand-in: `answers(url)` says what each endpoint answers (an Error is thrown). */
/** @param {(url: string) => Response | Error} answers @returns {{calls: NetCall[], fetch: (url: string, init?: AttestFetchInit) => Promise<Response>}} */
export const net = (answers) => {
  /** @type {NetCall[]} */
  const calls = [];
  /** @param {string} url @param {AttestFetchInit} [init] @returns {Promise<Response>} */
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const a = answers(url);
    if (a instanceof Error) throw a;
    return a;
  };
  return { calls, fetch };
};
/* An endpoint's answer, a real Response: its status (200 to 599), its bytes and its headers (the final `url` is ""). */
/** @param {number} status @param {Uint8Array} [body] @param {{readonly [name: string]: string}} [headers] @returns {Response} */
export const resp = (status, body = Buffer.alloc(0), headers = {}) => new Response(body, { status, headers });

/* ---- the module's answers, read member by member as these tests read them: a member the answer does not carry reads
   as undefined, as it does at run time. Each hands back the answer itself. ---- */
/** @import { AttestAnswer, AttestAttempt, AttestToken, HeldInParts, SignedReceipt, SignedStatement, ReceiptRefusal, AttestationsAnswer, RecordedAttestation } from "../../../src/attestation/index.mjs" */
/**
 * Any of `attest`'s answers (R1–R3).
 * @typedef {{readonly ok: boolean, readonly reason?: string, readonly code?: string, readonly check?: string,
 *   readonly translation?: string, readonly sha256?: string, readonly detail?: string,
 *   readonly attempts?: AttestAttempt[], readonly archive?: {service: string, locator: string},
 *   readonly attestation?: AttestToken, readonly held?: HeldInParts, readonly note?: string}} AttestRead
 */
/**
 * Any of `signReceipt`'s or `instanceSign`'s answers (R4, R5).
 * @typedef {{readonly ok: boolean, readonly reason?: string, readonly code?: string, readonly check?: string,
 *   readonly translation?: string, readonly detail?: string, readonly statement?: string, readonly signature?: string,
 *   readonly key_id?: string, readonly public_key?: string}} SignRead
 */
/**
 * Any of `attestationsOf`'s answers (R7).
 * @typedef {{readonly ok: boolean, readonly reason?: string, readonly detail?: string, readonly sha256?: string,
 *   readonly registered?: boolean, readonly attestations?: RecordedAttestation[], readonly undetermined?: string,
 *   readonly note?: string}} AttestationsRead
 */
/** R1–R3: `attest`'s answer, read member by member. @param {AttestAnswer} a @returns {AttestRead} */
export const attestRead = (a) => a;
/** R4, R5: a signing door's answer, read member by member. @param {SignedReceipt | SignedStatement | ReceiptRefusal} a @returns {SignRead} */
export const signRead = (a) => a;
/** R7: `attestationsOf`'s answer, read member by member. @param {AttestationsAnswer} a @returns {AttestationsRead} */
export const attestationsRead = (a) => a;
/** @import { AttestOpAnswer, NotAPost, StoreRead, AttestPlane } from "../../../src/attestation/ops.mjs" */
/** `op=attest`'s body, its answer or its refusal of a request that is not a POST (R1–R3). @typedef {AttestRead & {readonly store?: string, readonly tokenClass?: string, readonly error?: string}} OpBodyRead */
/** A reply as these tests' envelope stand-ins make it: `json`'s body and status, or `storageAbsent`'s op. @typedef {{readonly body?: OpBodyRead, readonly status?: number, readonly absent?: string}} Reply */
/** R1–R3: `op=attest`'s body, read member by member. @param {AttestOpAnswer | NotAPost} b @returns {OpBodyRead} */
export const opBodyRead = (b) => b;
/**
 * The control plane's helpers, as these tests hand them in: `json` and `storageAbsent` make a `Reply`; `doAnswer`
 * hands back the store stand-in's answer as it is. `storageAbsent` records what it was asked in `calls`.
 * @param {Array<[string, string, string]>} [calls]
 * @returns {AttestPlane<StoreRead, Reply>}
 */
export function plane(calls = []) {
  return {
    json: (body, status = 200) => ({ body: opBodyRead(body), status }),
    doAnswer: async (p) => p,
    storageAbsent: (op, error) => { calls.push(["absent", op, error]); return { absent: op }; },
    captureKey: (store, s) => `${store}/captures/${s}`,
    storeName: "bio", cls: "admin",
  };
}
/** A store stand-in answering `answer(url)`, each url asked kept in `seen`. @param {(url: string) => StoreRead} answer @param {string[]} [seen] */
export const storeAnswering = (answer, seen = []) => ({ fetch: async (/** @type {string} */ url) => { seen.push(String(url)); return answer(String(url)); } });
