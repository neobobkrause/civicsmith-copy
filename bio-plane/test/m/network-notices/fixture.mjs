/* network-notices over the modules it uses, the real ones (record-core, membership, credentials, promotion, provenance,
   attestation, publication, project-stage, signatures) on a real SQLite database (node:sqlite) standing in for a Durable Object's
   storage, answering as workerd's does (a cursor). Members, project participations and signer keys are rows of their
   modules' own tables, written as those modules' acts would leave them; a project and its records are real bundles
   committed through record-core at stated instants, so the member acts (R8) are real history entries. project-stage
   reaches its own readers (`basisVersions`, `inquiry`) on the same host; no project here holds a question, so its stage
   is decided by rule 1 alone (the owner's recorded close). The timestamp authorities are STUBBED in every test (R15, R30): `tsa`
   answers each request with a well-formed RFC 3161 response bound to the digest it asked about, or refuses, and records
   every outbound call. The group slug is the fact `producingGroup` (promotion R40), registered as instance-setup does.
   Every test drives `network-notices` at its interface. */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { attestationOf } from "../../../src/attestation/index.mjs";
import { publicationOf } from "../../../src/publication/index.mjs";
import { projectStageOf } from "../../../src/project-stage/index.mjs";
import { publicReadOf } from "../../../src/public-read/index.mjs";
import { docketOf } from "../../../src/docket/index.mjs";
import { networkNoticesOf } from "../../../src/network-notices/index.mjs";
import { signSshsig, signerPublicLine } from "../../../scripts/sign-sshsig.mjs";
import { NS_NOTICE } from "../../../src/sshsig.mjs";
/** @import { NetworkNotices, NoticesPromotion, Prepared, Posted, PrepareArgs, PrepareAnswer } from "../../../src/network-notices/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Credentials } from "../../../src/credentials/index.mjs" */
/** @import { Attestation } from "../../../src/attestation/index.mjs" */

/** @import { Publication } from "../../../src/publication/index.mjs" */
/** @import { ProjectStage } from "../../../src/project-stage/index.mjs" */
/** @import { PublicRead } from "../../../src/public-read/index.mjs" */
/** @import { Docket } from "../../../src/docket/index.mjs" */
/** @import { AdmitAsk, AdmitAnswer, ReportAnswer } from "../../../src/host-governor/index.mjs" */

/** A value node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/** A row as node:sqlite hands it, column by column; no table these tests build holds a blob.
 * @typedef {{readonly [column: string]: string | number | bigint | null}} FixtureRow */
/** A statement's rows, as workerd's `sql.exec` answers them: an iterator over the rows, read once.
 * @typedef {{next: () => IteratorResult<FixtureRow, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => FixtureRow[], one: () => FixtureRow}} Cursor */
/**
 * The storage stand-in: a Durable Object storage's `sql` and `transactionSync`, over the node:sqlite database `db`.
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db
 * @property {{exec: (q: string, ...args: unknown[]) => Cursor}} sql
 * @property {<T>(fn: () => T) => T} transactionSync
 */
/** A member's ratification key: the browser signer's envelope and its wire base64. @typedef {{env: string, b64: string}} MemberKey */
/** One call the stubbed authorities received. @typedef {{url: string, method: string | undefined, headers: {readonly [name: string]: string} | undefined}} TsaCall */
/** What the stubbed authorities are fetched with. @typedef {{method?: string, body?: Uint8Array, headers?: {readonly [name: string]: string}}} TsaInit */
/** The stubbed timestamp authorities: `mode` "grant" answers every request bound to it, any other refuses with 503.
 * @typedef {{mode: string, calls: TsaCall[], fetch: (url: string, init: TsaInit) => Promise<Response>}} TsaStub */
/** The commit options of a history entry. @typedef {{at?: number, author?: string, writer?: string | null, project?: string | null, type?: string, state?: string, text?: string | null}} CommitOptions */
/** What a world is built with. @typedef {{key?: boolean, slug?: string | null, before?: ((w: World) => void) | null}} WorldOptions */
/** The test world, whole: its notices module, and the projects P and Q a test names.
 * @typedef {WorldBase & {nn: NetworkNotices, P: string, Q: string}} World */
/**
 * The test world: the real modules over one database, and the acts that write what those modules' own acts would.
 * @typedef {Object} WorldBase
 * @property {FixtureStorage} st
 * @property {{storage: FixtureStorage, env: {}}} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {Credentials} credentials
 * @property {NoticesPromotion} promotion
 * @property {unknown} provenance
 * @property {Attestation} attestation
 * @property {Publication} publication
 * @property {ProjectStage} projectStage
 * @property {PublicRead} publicRead
 * @property {Docket} docket
 * @property {{now: number}} clock
 * @property {TsaStub} tsa
 * @property {string[]} governed the hosts the governor was asked to admit
 * @property {(q: string, ...a: unknown[]) => FixtureRow[]} rows
 * @property {(t: string) => number} count
 * @property {() => {[table: string]: string}} snapshot
 * @property {(id: string, opts?: {role?: string, status?: string, key?: boolean}) => void} member
 * @property {(id: string, opts?: CommitOptions) => string} commit
 * @property {(slug_: string, owner: string, opts?: {at?: number}) => string} project
 * @property {(pid: string, opts?: {at?: number, by?: string}) => void} close
 * @property {(opts?: {bundleId?: string | null}) => {ok: true, scope: string, removed: {[table: string]: number}}} purge
 * @property {(projectId: string, memberId: string, state?: string, owner?: boolean) => void} join
 * @property {(pid: string, at: number, opts?: {author?: string, writer?: string | null, bundle?: string | null}) => string} act
 * @property {(pid: string, k: number, asOf?: number, opts?: {author?: string, writer?: string | null, bundle?: string | null}) => void} weeksOfWork
 * @property {(caseId: string, who: string, opts?: {seq?: number, at?: number}) => void} docketEntry
 * @property {(pid: string, caseId: string, edition?: number, members?: string[]) => void} publish
 */

/** @param {unknown} v @returns {Bindable} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Bindable} node:sqlite judges it */ (v));
/** @param {FixtureRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() { return i < rows.length ? { done: false, value: /** @type {FixtureRow} below its length */ (rows[i++]) } : { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() { const rest = c.toArray(); if (rest.length !== 1) throw new Error(`Expected exactly one result, got ${rest.length}`); return /** @type {FixtureRow} its one row */ (rest[0]); },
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
  return { db, sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    } };
}

/** A member's identity as the plane stamps it. @type {(id: string) => string} */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:ai";
export const SLUG = "test-group";
export const DAY = 86400000, WEEK = 7 * DAY;
/** Thursday 2026-10-01, noon UTC: the fixture's "now" unless a test moves the clock. */
export const NOW = Date.parse("2026-10-01T12:00:00Z");
/** SHA-256, hex, of a text's UTF-8 (a text is hashed as UTF-8). @type {(s: string) => string} */
export const sha = (s) => createHash("sha256").update(s).digest("hex");
const EMPTY = sha("");
/** @type {(ms: number) => string} */
export const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
/** @type {(ms: number) => string} */
export const day = (ms) => new Date(ms).toISOString().slice(0, 10);
/** The Monday 00:00Z of the week holding `ms`. @type {(ms: number) => number} */
export const monday = (ms) => { const d = Math.floor(ms / DAY) * DAY; return d - ((new Date(d).getUTCDay() + 6) % 7) * DAY; };

/** A member's ratification key (the browser signer's envelope form) and its wire base64.
 * @param {string} label @returns {MemberKey} */
export function keyFor(label) {
  const seed = createHash("sha256").update(`seed:${label}`).digest();
  const env = `BIOKEY-RAW1.bio-ratify.${seed.toString("base64")}`;
  return { env, b64: /** @type {string} the public line is `<type> <base64> <comment>` */ (signerPublicLine(env).split(" ")[1]) };
}

/** An RFC 3161 TimeStampResp, status granted, whose token carries the requested digest (the binding signatures R17 checks).
 * @param {Uint8Array} digestBytes @returns {Buffer} */
function tsResponse(digestBytes) {
  /** @type {(tag: number, body: Uint8Array) => Buffer} */
  const tlv = (tag, body) => Buffer.concat([Buffer.from([tag, body.length]), body]);
  return tlv(0x30, Buffer.concat([tlv(0x30, tlv(0x02, Buffer.from([0]))), tlv(0x30, tlv(0x04, Buffer.from(digestBytes)))]));
}
/** The digest an RFC 3161 request asks about: the 32 bytes after the SHA-256 OID's NULL and OCTET STRING header.
 * @param {Uint8Array} der @returns {Buffer} */
function digestOfRequest(der) {
  const b = Buffer.from(der);
  const i = b.indexOf(Buffer.from([0x04, 0x20]));
  return b.subarray(i + 2, i + 34);
}

/** The stubbed authorities: `mode` "grant" answers every request bound to it, "refuse" answers 503 everywhere.
 * @returns {TsaStub} */
export function tsa() {
  /** @type {TsaStub} */
  const t = { mode: "grant", calls: [],
    fetch: async (url, init) => {
      t.calls.push({ url, method: init && init.method, headers: init && init.headers });
      if (t.mode !== "grant") return new Response("down", { status: 503 });
      return new Response(tsResponse(digestOfRequest(/** @type {Uint8Array} the module sends the request's DER */ (init.body))), { status: 200, headers: { "content-type": "application/timestamp-reply" } });
    } };
  return t;
}

/** R10, R20, R21 (public-read R18): public-read serves one of this module's reads with no credential, and what it serves
 *  is what the module itself answers.
 * @param {World} w @param {string} name @param {unknown} expected @param {{readonly [field: string]: string}} [query]
 * @returns {Promise<void>} */
export async function assertServed(w, name, expected, query = {}) {
  const a = await w.publicRead.publicRead(name, query);
  assert.equal(a.ok, true, `${name} is served`);
  assert.deepEqual(a.ok === true ? a.result : null, expected);
}

/** @param {WorldOptions} [options] @returns {World} */
export function world({ key = true, slug = SLUG, before = null } = {}) {
  const st = storage();
  const host = { storage: st, env: {} };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const credentials = credentialsOf(host, { record, membership });
  credentials.migrate();
  const promotion = promotionOf(host, { record, membership });
  if (slug) promotion.registerFact("producingGroup", "instance-setup", () => slug);
  const instanceKey = key ? generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "der" }).toString("base64") : null;
  const provenance = provenanceOf(host, { record, membership, promotion, now: () => iso(clock.now) });
  provenance.migrate();
  /* the instance key (attestation R4–R6), handed to network-notices as its composition hands it in */
  const attestation = attestationOf(host, { record, provenance, signingKey: instanceKey, now: () => iso(clock.now) });
  const publication = publicationOf(host, { record, membership, promotion });
  const projectStage = projectStageOf(host, { record, membership });
  const publicRead = publicReadOf(host, { publication });
  /* docket (N520), the real module: R21 reads its signers (its R5). Its reevaluation registration (its R13) is a recorder. */
  const docket = docketOf(host, { record, membership, credentials, promotion, provenance, attestation, publication,
                                  reevaluation: { registerDocket: () => ({ ok: true }), docketActed: () => ({ ok: true }) } });
  const authorities = tsa();
  /** @type {string[]} */
  const governed = [];
  const governor = {
    /** @param {AdmitAsk} q @returns {Promise<AdmitAnswer>} */
    admit: async (q) => { governed.push(q.host); return /** @type {AdmitAnswer} an admission with no wait */ ({ admitted: true, wait_ms: 0 }); },
    /** @returns {Promise<ReportAnswer>} */
    report: async () => /** @type {ReportAnswer} a recorded report */ ({ recorded: true }) };
  let n = 0;
  /** @type {WorldBase} */
  const base = {
    st, host, record, membership, credentials, promotion, provenance, attestation, publication, projectStage, publicRead, docket, clock, tsa: authorities, governed,
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    count: (t) => Number(st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n),
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'nn_%' ORDER BY name`))
        out[String(name)] = JSON.stringify([...st.sql.exec(`SELECT * FROM ${name}`)]);
      return out;
    },
    member(id, { role = "member", status = "active", key: withKey = true } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role, status);
      if (withKey) st.sql.exec(`INSERT INTO signers (key_b64, member_id, comment, status, added) VALUES (?, ?, 'k', 'active', ?)`,
                               keyFor(id).b64, id, "2026-09-01T00:00:00Z");
    },
    /** A history entry on bundle `id` (created when absent) at `at`, by `author`. */
    commit(id, { at = clock.now, author = V("alice"), writer = null, project = null, type = "information", state = "collected",
                 text = null } = {}) {
      const head = record.head(id);
      const body = text ?? ["---", `id: ${id}`, `object_type: ${type}`, `title: "${id}"`, `current_state: ${state}`,
                            ...(project ? [`project: ${project}`] : []), "---", "", `${n}`, ""].join("\n");
      record.transact(() => record.commit({ bundleId: id, type, title: id, project, snapKey: `s${++n}`, kind: "promotion",
        base: head ? head.bundleSha : EMPTY, author, writer, operation: writer ? "op" : null,
        files: [{ path: "bundle.md", text: body, sha256: sha(body), bytes: Buffer.byteLength(body) }], state, priorState: null,
        group: SLUG, created: iso(at), lastUpdated: iso(at), criticality: null, at: iso(at) }));
      return id;
    },
    /** A project bundle created at `at`, `owner` its owner (joined). */
    project(slug_, owner, { at = Date.parse("2026-01-05T09:00:00Z") } = {}) {
      const id = `PROJ-2026-${String(++n).padStart(4, "0")}-${slug_}`;
      w.commit(id, { at, author: V(owner), type: "project", state: "forming" });
      w.join(id, owner, "joined", true);
      return id;
    },
    /** The owner closes the project (rule 1 of project-stage R2). */
    close(pid, { at = clock.now, by = "alice" } = {}) {
      const text = ["---", `id: ${pid}`, "object_type: project", `title: "${pid}"`, "current_state: closed", "closed_reason: resolved",
                    "---", "", "closed", ""].join("\n");
      w.commit(pid, { at, author: V(by), type: "project", state: "closed", text });
    },
    /** record-core's purge; a table another module declares but this world never created is created empty first. */
    purge(opts) {
      for (let i = 0; i < 50; i++) {
        try { return record.purge(opts); }
        catch (e) {
          const m = /no such table: (\w+)/.exec(String(e instanceof Error ? e.message : undefined));
          if (!m) throw e;
          st.db.exec(`CREATE TABLE ${m[1]} (bundle_id TEXT, project_id TEXT, project TEXT, case_id TEXT)`);
        }
      }
      throw new Error("purge: too many missing tables");
    },
    join(projectId, memberId, state = "joined", owner = false) {
      st.sql.exec(`INSERT OR REPLACE INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, ?, ?, 't', 't')`, projectId, memberId, state, owner ? 1 : 0);
    },
    /** A member act on a record of the project at `at` (R8). */
    act(pid, at, { author = V("alice"), writer = null, bundle = null } = {}) {
      return w.commit(bundle || `INFO-2026-${String(++n).padStart(4, "0")}-doc`, { at, author, writer, project: pid });
    },
    /** One member act in each of the `k` complete weeks before `asOf` (most recent first). */
    weeksOfWork(pid, k, asOf = clock.now, opts = {}) {
      for (let i = 1; i <= k; i++) w.act(pid, monday(asOf) - i * WEEK + DAY, opts);
    },
    /** A public docket entry of `caseId`, signed by `who`'s key, as docket's post (its R5) leaves it. */
    docketEntry(caseId, who, { seq = 1, at = clock.now } = {}) {
      const json = JSON.stringify({ format: "civicos-docket-entry/1", group: SLUG, case: caseId, seq, kind: "outcome" });
      st.sql.exec(`INSERT INTO docket_entries (case_id, seq, digest, json, kind, shelf, edition, signature, signer_key, published_at)
                   VALUES (?, ?, ?, ?, 'outcome', 'listed', '1', 'sig', ?, ?)`, caseId, seq, sha(json), json, keyFor(who).b64, iso(at));
    },
    /** A ratified case edition of `pid`, its members `members` (written as publication's commit would leave them). */
    publish(pid, caseId, edition = 1, members = []) {
      st.sql.exec(`INSERT OR IGNORE INTO cases (case_id, project_id, opened) VALUES (?, ?, ?)`, caseId, pid, iso(clock.now));
      st.sql.exec(`INSERT INTO published_cases (case_id, edition, opened, ratified_at, scope) VALUES (?, ?, ?, ?, ?)`,
                  caseId, edition, iso(clock.now), iso(clock.now), "What the case covers.");
      members.forEach((b, i) => st.sql.exec(`INSERT INTO published_case_members (case_id, edition, ord, bundle_id, version_sha, role)
                                              VALUES (?, ?, ?, ?, NULL, 'supporting')`, caseId, edition, i, b));
    },
  };
  /* The world is whole once `nn` is set below, after `before` has run on it, and before it is handed back; `P` and `Q`
     are a test's, set by `seeded` or by the test itself. */
  const w = /** @type {World} its `nn`, `P` and `Q` are set before any test reads them */ (base);
  if (typeof before === "function") before(w);
  w.nn = networkNoticesOf(host, { record, membership, credentials, promotion, attestation, publication, projectStage,
                                  publicRead, docket, governor, fetch: authorities.fetch, now: () => clock.now });
  return w;
}

/** The common world: alice and bob owners of P (created 2026-01-05); carol joined in P, not an owner; dave owner of Q;
 *  each with a registered ratification key. @param {WorldOptions} [opts] @returns {World} */
export function seeded(opts = {}) {
  const w = world(opts);
  for (const m of ["alice", "bob", "carol", "dave"]) w.member(m);
  w.P = w.project("budget", "alice");
  w.join(w.P, "bob", "joined", true);
  w.join(w.P, "carol");
  w.Q = w.project("harbour", "dave");
  return w;
}

export const BASE = { wording: "Tracing the budget transfers", since: "2026-02-01" };
/** Prepares as `who` (alice by default) on P.
 * @type {(w: World, x?: PrepareArgs, who?: string) => Promise<PrepareAnswer>} */
export const prepare = (w, x = {}, who = "alice") =>
  w.nn.prepareNotice({ project: w.P, ...BASE, by: V(who), viewer: V(who), ...x });
/** Signs a prepared answer's statement with `who`'s key, in the notice namespace.
 * @type {(prep: {readonly statement: string}, who?: string, ns?: string) => string} */
export const sign = (prep, who = "alice", ns = NS_NOTICE) => signSshsig(keyFor(who).env, Buffer.from(prep.statement, "utf8"), ns);
/** Prepares, signs and posts; throws on any refusal.
 * @param {World} w @param {PrepareArgs} [x] @param {string} [who] @returns {Promise<Posted & {prepared: Prepared}>} */
export async function post(w, x = {}, who = "alice") {
  const p = await prepare(w, x, who);
  if (!p.ok) throw new Error(`fixture prepare refused: ${JSON.stringify(p).slice(0, 300)}`);
  const r = await w.nn.postNotice({ digest: p.digest, signature: sign(p, who), acknowledged: true, by: V(who), viewer: V(who) });
  if (!r.ok) throw new Error(`fixture post refused: ${JSON.stringify(r).slice(0, 300)}`);
  return { ...r, prepared: p };
}
