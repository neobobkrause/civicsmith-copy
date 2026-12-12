/* publication over the modules it uses, each the real one (record-core, membership, credentials, promotion, provenance,
   content, connections, inquiry, basis-versions, reevaluation; content reached through connections), on a real SQLite database (node:sqlite) standing in for a Durable Object's
   storage. What a later module registers (instance-setup's fact `producingGroup`, review's provider) is a stand-in the
   test controls; so are `standards` and `entities` when a test gives them (R72 reads them at a commit), and
   project-roster's `projectScope` (its R23; R78 reads it at a commit), answering from `w.scopes`, each ask in `w.scopeAsks`. The ceremonies that write through this module (`ratification`, `case-authoring`) are played by the
   test through R21 and R22, exactly as those modules call them. Every test drives `publication` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { connectionsOf } from "../../../src/connections/index.mjs";
import { inquiryOf, legCapped } from "../../../src/inquiry/index.mjs";
import { basisVersionsOf } from "../../../src/basis-versions/index.mjs";
import { reevaluationOf } from "../../../src/reevaluation/index.mjs";
import { sourcesOf } from "../../../src/sources/index.mjs";
import { publicationOf, publicationOps, captureBlockLines, sourceBlockLines } from "../../../src/publication/index.mjs";
import { acceptedWorkOf } from "../../../src/accepted-work/index.mjs";
import { caseTensionsOf, caseTensionsOps } from "../../../src/case-tensions/index.mjs";
import { materialsLines, materialAttestationLines, acceptedWorkBlockLines, calculationsLines,
         timelineLines } from "../../../src/case-grammar/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { noSelection } from "../retrieval/fixtures.mjs";
import { standardReadWorld } from "../standards/fixtures.mjs";
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { Standards, Refused, StandardReadAnswer } from "../../../src/standards/index.mjs" */
/** @import { PublicationStandards, PublicationEntities, PublicationRoster } from "../../../src/publication/index.mjs" */
/** @import { ContradictionServices } from "../../../src/case-tensions/index.mjs" */
/** @import { CarriageBucket } from "../../../src/case-carriage/index.mjs" */
/** @import { Retrieval } from "../../../src/retrieval/index.mjs" */
/** @import { ResolveArgs } from "../retrieval/fixtures.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */

/** @param {string | Uint8Array} s @returns {string} the SHA-256 of `s` (a text as UTF-8), in hex */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");
/** standards' own answer for an id it does not hold, or one `viewer` may not read (its fixture `standardReadWorld`), made
 *  when first asked: the one answer (`NO_SUCH_STANDARD`) a stand-in for `standardRead` gives beside the ones it holds. */
/* retrieval's own refusal of a selection it holds none of (its fixture `noSelection`), made when first asked */
/** @type {Retrieval | null} */
let heldNone = null;
/** @type {Standards | null} */
let heldStandards = null;
/** @param {unknown} id @param {string} [viewer] @returns {Refused | StandardReadAnswer} standards' own answer to the read */
export const absentStandard = (id, viewer = "nobody") =>
  (heldStandards ||= standardReadWorld().standards).standardRead({ id: String(id), viewer });
/** @param {unknown} v @returns {unknown} a binding as node:sqlite takes it: `undefined` as null, a boolean as 1 or 0 */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);

/** A value a row of this storage holds: the tables here declare text and integer columns only. @typedef {string | number | bigint | null} FixtureValue */
/** A row a statement answers, column name to value. @typedef {{[column: string]: FixtureValue}} FixtureRow */
/** A value node:sqlite binds to a statement's `?`. @typedef {null | number | bigint | string | Uint8Array} SqliteValue */
/**
 * workerd's cursor over a statement's rows: iterated, or read once with `toArray()` or `one()`.
 * @typedef {IterableIterator<FixtureRow, undefined, undefined> & {toArray: () => FixtureRow[], one: () => FixtureRow}} FixtureCursor
 */
/**
 * The storage's SQL: `exec` runs one statement with its bindings and answers its rows, as an array (`workerd: false`)
 * or as workerd's cursor.
 * @typedef {{exec: (q: string, ...args: unknown[]) => FixtureRow[] | FixtureCursor}} FixtureSql
 */
/**
 * A Durable Object storage stand-in over an in-memory node:sqlite database (`db`).
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db
 * @property {FixtureSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` inside a savepoint, released when it answers and rolled back when it throws
 */

/* workerd's `sql.exec` answers a cursor, never an array: rows are read by iterating it (or its `toArray()`/`one()`),
   and `[0]` or `.length` of it is undefined. It also refuses a LIKE or GLOB pattern over 50 bytes ("LIKE or GLOB
   pattern too complex"), which node:sqlite does not (K313). This storage answers as workerd does, so code that indexes
   a cursor or writes a long pattern fails here as it would in the Durable Object (K316). */
/** @type {number} */
export const WORKERD_PATTERN_CAP = 50;
/** @param {FixtureRow[]} rows @returns {FixtureCursor} */
export function cursor(rows) {
  let i = 0;
  /** @type {FixtureCursor} */
  const c = {
    next() {
      const row = rows[i];
      if (i < rows.length && row !== undefined) { i++; return { done: false, value: row }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const first = rest[0];
      if (rest.length !== 1 || first === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return first;
    },
  };
  return c;
}

/* `workerd: false` answers arrays, as this fixture did before K316: another module's fixture builds on `world()` and
   shapes the storage itself (filings'), so the default is kept for it; this module's own tests use `planeWorld`. */
/** @param {{workerd?: boolean}} [options] @returns {FixtureStorage} */
export function storage({ workerd = false } = {}) {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @param {string} q @param {unknown[]} args @returns {FixtureRow[]} the rows read, or none for a statement that reads none */
  const run = (q, args) => {
    const st = db.prepare(q);
    const bound = /** @type {SqliteValue[]} SQLite judges each binding itself */ (args.map(bind));
    return st.columns().length
      ? /** @type {FixtureRow[]} the tables here hold text and integers only */ (st.all(...bound).map((r) => ({ ...r })))
      : (st.run(...bound), []);
  };
  /** @type {FixtureSql} */
  const sql = {
    exec(q, ...args) {
      if (!workerd) return run(q, args);
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => (m[1] ?? "").replace(/''/g, "'"));
      /** @type {string[]} */
      const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
      if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      return cursor(run(q, args));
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

/** @param {string} id @returns {string} the viewer naming member `id` */
export const V = (id) => `member:${id}`;
/** @type {string} */
export const MACHINE = "class:daemon";
/** @type {string} */
export const NOW = "2026-09-28T01:00:00Z";
/** @param {number} [n] @returns {string} an armored SSH signature, its body `sig<n>` */
export const SIG = (n = 1) => `-----BEGIN SSH SIGNATURE-----\nsig${n}\n-----END SSH SIGNATURE-----`;
/** @type {string} */
export const KEY = "AAAAC3NzaC1lZDI1NTE5AAAAIKEY";

/* The columns inquiry writes on record-core's `bundles` (its R40), which the store's additive list creates today. */
const BUNDLE_COLUMNS = ["inquiry_basis_count INTEGER", "inquiry_subject_entity TEXT", "inquiry_superseded_by TEXT"];
/* The columns of extraction's tables that inquiry, content, connections and basis-versions join. */
const EXTRACTION_JOINED = [
  `CREATE TABLE readings (capture_sha TEXT PRIMARY KEY, bundle_id TEXT NOT NULL, content_type TEXT, reading TEXT,
     at TEXT, capture_format TEXT)`,
  `CREATE TABLE reading_refs (capture_sha TEXT NOT NULL, bundle_id TEXT NOT NULL, ref TEXT NOT NULL, ref_kind TEXT,
     ref_key TEXT, label TEXT, pos_kind TEXT, pos TEXT, pos_ref TEXT, occurrence TEXT NOT NULL DEFAULT '',
     seq INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (capture_sha, ref, occurrence))`,
  `CREATE TABLE reading_ref_terms (capture_sha TEXT NOT NULL, bundle_id TEXT NOT NULL, ref TEXT NOT NULL,
     src TEXT NOT NULL, term TEXT NOT NULL, PRIMARY KEY (capture_sha, ref, src, term))`,
  `CREATE TABLE reading_text_source (capture_sha TEXT PRIMARY KEY, bundle_id TEXT NOT NULL,
     transcribed INTEGER NOT NULL DEFAULT 0, terminal_step TEXT, engines TEXT, derivation_cap TEXT,
     steps INTEGER NOT NULL DEFAULT 0, chain TEXT, calibrations TEXT)`,
];
const NO_READINGS = {
  readingOf: () => null, unitsOf: () => ({ units: [], state: null }), capturesReadFor: () => [], onReading: () => ({ ok: true }),
};

/**
 * What a test asks of the world: the producing group, the storage's shape, and the stand-ins it hands publication
 * (`contradiction`, `standards`, `entities`, case-carriage's `bucket` and `store` in `carriage`); `realRoster` reaches
 * project-roster itself instead of the stand-in.
 * @typedef {Object} WorldOptions
 * @property {string} [group]
 * @property {boolean} [workerd]
 * @property {ContradictionServices | null} [contradiction]
 * @property {PublicationStandards | null} [standards]
 * @property {PublicationEntities | null} [entities]
 * @property {{bucket?: CarriageBucket, store?: string} | null} [carriage]
 * @property {boolean} [realRoster]
 */
/** One unit extraction's stand-in answers (R57), as a test sets it. @typedef {{seq: number, extent: {kind: string} | null, ref: string, text: string, truncated: boolean}} StandInUnit */
/** A capture's indexed units, as a test sets them in `w.units`. @typedef {{units: StandInUnit[], state: string | null}} StandInUnits */
/** A knock the doorbell stand-in holds, as doorbell's pulled knock reads (its R18). @typedef {{knock_id: string, sha256: string, bytes: number, received: string, pseudonym: string | null, knocker_digest: string | null}} StandInKnock */
/** An inquiry's basis leg, as inquiry's grammar writes it (`date` its authored instant). @typedef {{target: string, role?: string, date?: string}} InquiryLeg */
/** An inquiry's reference. @typedef {{target: string, rel?: string, status?: string}} InquiryRef */
/**
 * `inquiryMd`'s options: the question, its legs, its references (by default one `cites` per leg's target), its state
 * and further front-matter lines.
 * @typedef {{question?: string, legs?: InquiryLeg[], refs?: InquiryRef[] | null, state?: string, extra?: string[]}} InquiryOptions
 */
/** A roster member a commit names. @typedef {{bundle_id: string, version_sha?: unknown, role?: unknown}} RosterRow */
/** A completeness statement a commit records, as the tests hand it (one with no author or its acknowledgements null among them). @typedef {{statement: string, author?: string, acknowledgements?: string[] | null}} Completeness */
/** An edge a published edition commits, its disclosure absent where a test states none. @typedef {{to: string, kind: string, disclosure?: string}} Edge */
/** A file hash a published edition commits. @typedef {{sha256: string, path: string, kind: string, bytes: number}} ShaRow */

/* The world's answer is left to the reader, every member's own comment stating its kind, under ARCH's decision "A
   conversion leaves unstated what a provider cannot yet take": `prepare`, `signCase` and `signFinding` answer what this
   module's `storeCaseDocument`, `commitCaseEdition` and `commitEdition` answer, which `src/publication/index.mjs` does not
   yet name, and a named kind of the world cannot be written without them (R20 forbids `ReturnType`); `content` is the
   unstated stand-in below. Waits on publication's index naming those answers, and on connections. */
/** This module's tests: the world over storage shaped as workerd's (K316). @param {WorldOptions} [opts] */
export const planeWorld = (opts = {}) => world({ ...opts, workerd: true });

/** publication over the real modules it uses, on one host (the file's head says which are stand-ins).
 *  @param {WorldOptions} [options] */
export function world({ group = "test-group", workerd = false, contradiction = null, standards = null, entities = null,
                        carriage = null, realRoster = false } = {}) {
  const st = storage({ workerd });
  /** @param {FixtureRow[] | FixtureCursor} c @returns {FixtureRow[]} */
  const all = (c) => (Array.isArray(c) ? c : c.toArray());
  /** @param {FixtureRow[]} rows @param {string} col @returns {FixtureValue | undefined} the first row's `col`; a TypeError where none was read */
  const firstOf = (rows, col) => {
    const first = rows[0];
    if (first === undefined) throw new TypeError(`Cannot read properties of undefined (reading '${col}')`);
    return first[col];
  };
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  for (const c of BUNDLE_COLUMNS) st.db.exec(`ALTER TABLE bundles ADD COLUMN ${c}`);
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  /* credentials after membership, as the store builds them (K789): its tables, and its seam registered with membership. */
  const credentials = credentialsOf(host, { record, membership });
  credentials.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  const groupRef = { value: group };
  promotion.registerFact("producingGroup", "instance-setup", () => groupRef.value);
  const prov = provenanceOf(host, { record, membership, promotion, now: () => clock.now });
  prov.migrate();
  for (const t of EXTRACTION_JOINED) st.db.exec(t);
  /* content (which inquiry and basis-versions use) is reached through connections' factory on this host.
     Left unstated under ARCH's decision "A conversion leaves unstated what a provider cannot yet take": connections states
     its record, promotion, extraction and capture as RecordDep, PromotionDep, ExtractionDep and CaptureDep, which the real
     record-core and promotion and these stand-ins cannot meet, and answers its content and entities as ContentDep and
     EntitiesDep, which are not the Content and Entities inquiry and basis-versions take; and inquiry states its retrieval
     as Retrieval, a class a stand-in cannot be. Waits on connections and inquiry. */
  /** @type {any} */
  const connectionsDeps = { record, membership, promotion, extraction: NO_READINGS, capture: {} };
  const connections = connectionsOf(host, connectionsDeps);
  /** @type {any} */
  const content = connections.content;
  content.migrate();
  /** @type {any} */
  const connectionsEntities = connections.entities;
  connectionsEntities.migrate();
  connections.migrate();
  /** @type {any} */
  const retrieval = { selectionResolve: (/** @type {ResolveArgs} */ a) => (heldNone ||= noSelection().retrieval).selectionResolve(a) };
  const k = inquiryOf(host, { record, membership, promotion, content, connections, entities: connectionsEntities,
                              retrieval, provenance: prov, now: () => clock.now });
  k.migrate();
  const basisVersions = basisVersionsOf(host, { record, membership, promotion, content,
    inquiry: { earned: (s, t) => k.earned(s, t), legCapped, cyclePath: (id, t) => k.cyclePath(id, t) },
    now: () => clock.now });
  basisVersions.migrate();
  /* sources (layer 3) over a stand-in for doorbell's one keyed read (`pulledKnocksOf`, sources R1, doorbell R18): the
     test pulls knocks with `w.knock`. Its clock is the world's, in milliseconds. */
  /** @type {StandInKnock[]} */
  const knocks = [];
  /* Left unstated under ARCH's decision "A conversion leaves unstated what a provider cannot yet take": sources states
     its doorbell as `Lazy<Doorbell>`, a class a stand-in cannot be; waits on sources. */
  /** @type {any} */
  const doorbell = { pulledKnocksOf: (/** @type {string} */ captureSha) => knocks.filter((k) => k.sha256 === captureSha) };
  const src = sourcesOf(host, { record, membership, now: () => Date.parse(clock.now), doorbell });
  /* reevaluation before publication, as the plane's store builds them: publication registers its cited parts with it (R41, R43). */
  const r = reevaluationOf(host, { record, membership, promotion, inquiry: k, content, connections, provenance: prov,
                                   basisVersions, now: () => clock.now });
  /* accepted-work (layer 6), the real module; what case-import registers with it is a stand-in each test controls. */
  const acceptedWork = acceptedWorkOf(host, { record, promotion });
  /* R57: extraction's indexed units of a capture, and R60: the actors capture recorded for one, as stand-ins the test
     sets (`w.units`, `w.actors`), each answering exactly the shape of the module's own read. */
  /** @type {Map<string, StandInUnits>} */
  const units = new Map();
  /** @type {Map<string, string[]>} */
  const actors = new Map();
  const extraction = { unitsOf: (/** @type {string} */ sha) => {
    const held = units.get(sha);
    return held !== undefined ? { capture_sha: sha, ...held } : { capture_sha: sha, units: [], state: null };
  } };
  const capture = { captureAccountsOf: (/** @type {string} */ sha) => ({ captureSha: sha, actors: (actors.get(sha) || []).map((a) => ({ actor: a, at: NOW })),
                                                   accounts: [] }) };
  /* R78: project-roster's R23 read, `{scope, since, by}`, `none` for a project with no scope set. */
  /** @type {Map<string | null | undefined, string>} */
  const scopes = new Map();
  /** @type {Array<string | null | undefined>} */
  const scopeAsks = [];
  /** @type {PublicationRoster} */
  const roster = { projectScope: (/** @type {string | null | undefined} */ id) => { scopeAsks.push(id);
    const scope = scopes.get(id);
    return scope !== undefined ? { scope, since: NOW, by: "olive" } : { scope: "none", since: null, by: null }; } };
  /* `realRoster`: no stand-in, so this module reaches project-roster itself, on this host (R78's default). */
  const p = publicationOf(host, { record, membership, credentials, promotion, inquiry: k, basisVersions, reevaluation: r,
                                  ...(realRoster ? {} : { roster }),
                                  ...(contradiction ? { contradiction } : {}), ...(standards ? { standards } : {}),
                                  ...(entities ? { entities } : {}), sources: src, acceptedWork, extraction,
                                  capture, now: () => clock.now, ...(carriage || {}) });
  let n = 0;
  const w = {
    st, host, record, membership, credentials, promotion, prov, content, connections, k, basisVersions, r, p, clock, groupRef, src,
    acceptedWork, units, actors, scopes, scopeAsks,
    /** A knock pulled into the capture `captureSha` (capture R65), and its source minted as `sources` R1 mints it.
     *  @param {string} captureSha
     *  @param {{knockId?: string, pseudonym?: string | null, received?: string, viewer?: string}} [options]
     *  @returns {FixtureValue | undefined} the source's id */
    knock(captureSha, { knockId = `KNOCK-${knocks.length + 1}`, pseudonym = null, received = NOW, viewer = V("olive") } = {}) {
      knocks.push({ knock_id: knockId, sha256: captureSha, bytes: 10, received, pseudonym, knocker_digest: pseudonym ? `d-${pseudonym}` : null });
      const r = src.sourceOf({ captureSha, viewer });
      if (!r.ok) throw new Error(`fixture knock refused: ${JSON.stringify(r)}`);
      return firstOf(all(st.sql.exec(`SELECT source_id FROM source_knocks WHERE knock_id=?`, knockId)), "source_id");
    },
    /** @param {string} q @param {...unknown} a @returns {FixtureRow | null} the first row `q` reads, else null */
    row: (q, ...a) => all(st.sql.exec(q, ...a))[0] ?? null,
    /** @param {string} q @param {...unknown} a @returns {FixtureRow[]} */
    rows: (q, ...a) => all(st.sql.exec(q, ...a)),
    /** @param {string} t a table's name @returns {FixtureValue | undefined} its row count */
    count: (t) => firstOf(all(st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`)), "n"),
    /** @param {string[] | null} [tables] @returns {{[table: string]: string}} each table's rows, as JSON */
    snapshot(tables = null) {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        if (typeof name === "string" && (!tables || tables.includes(name))) out[name] = JSON.stringify(all(st.sql.exec(`SELECT * FROM "${name}"`)));
      return out;
    },
    /** An op, as the plane's op map runs it: `query` the control plane's search params, `body` its JSON. The map spreads
     *  case-tensions' ops beside this module's, as the plane's does since T33-90 (N597).
     *  @param {string} name @param {{[param: string]: unknown}} [query] @param {unknown} [body] @returns {unknown} the op's answer */
    op(name, query = {}, body = null) {
      const url = new URL(`http://do/${name}`);
      for (const [key, v] of Object.entries(query)) if (v != null) url.searchParams.set(key, String(v));
      /** @type {{[op: string]: () => unknown}} */
      const ops = { ...caseTensionsOps(caseTensionsOf(host), url, body), ...publicationOps(p, url, body) };
      const run = ops[name];
      if (run === undefined) throw new TypeError(`ops[name] is not a function`);
      return run();
    },
    /** @param {string} id @param {{role?: string, handle?: string, cover?: string, status?: string}} [options] @returns {void} */
    member(id, { role = "member", handle = `h_${id}`, cover = `Cover ${id}`, status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, cover, handle, role, status);
    },
    /** @param {string} title @param {string} owner a member's id @returns {string} the project's bundle id */
    project(title, owner) {
      const res = promotion.promote({ base: null, snapKey: `k${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title) }], meta: { object_type: "project" } });
      if (!res.ok) throw new Error(`fixture project refused: ${JSON.stringify(res).slice(0, 400)}`);
      return res.bundleId;
    },
    /** A document (information bundle) with one capture of its own, fetched by this copy: a `direct` receipt names it
     *  (provenance R62), so case-carriage carries it whole as captured (its R13, R16; T39). `fetched: false` leaves it
     *  with no receipt, a member document. `digest` names the capture's sha (a test that must state which captures a
     *  finding rests on); by default the sha of the document's own text.
     *  @param {string} id @param {{fetched?: boolean, digest?: string | null}} [options] @returns {PromoteAnswer} */
    doc(id, { fetched = true, digest = null } = {}) {
      const text = `the text of ${id}`, path = `snapshots/${id}.txt`, capSha = digest || sha(text);
      const res = promotion.promote({ bundleId: id, base: null, snapKey: `k${++n}`, author: V("alice"),
        files: [{ path: "bundle.md", text: infoMd(id) }, { path, text },
                { path: "data/provenance.json", text: JSON.stringify({ documents: [provDoc(path, text, capSha)] }, null, 2) }],
        meta: { object_type: "information" },
        register: [{ sha256: capSha, path, encoding: "utf8", bytes: Buffer.byteLength(text) }] });
      if (!res.ok) throw new Error(`fixture doc refused: ${JSON.stringify(res).slice(0, 400)}`);
      if (fetched) {
        const rc = prov.recordReceipt({ addressNorm: `example.org/${id}`, captureSha: capSha, retrieved: NOW, via: "direct" });
        if (!rc.recorded) throw new Error(`fixture doc receipt refused: ${JSON.stringify(rc).slice(0, 400)}`);
      }
      return res;
    },
    /** An inquiry through promotion (so inquiry's check and projection run); `legs` as inquiry's grammar (a leg's `date`
     is its authored instant).
     *  @param {string} id @param {InquiryOptions} [opts] @returns {PromoteAnswer} */
    inquiry(id, opts = {}) {
      const res = w.promote(id, inquiryMd(id, opts));
      if (!res.ok) throw new Error(`fixture inquiry refused: ${JSON.stringify(res).slice(0, 600)}`);
      return res;
    },
    /** @param {string} id @param {string} text its `bundle.md` @param {string} [type] @returns {PromoteAnswer} */
    promote(id, text, type = "inquiry") {
      const head = record.head(id);
      return promotion.promote({ bundleId: id, base: head ? head.bundleSha : null, snapKey: `k${++n}`,
        author: V("alice"), files: [{ path: "bundle.md", text }], meta: { object_type: type } });
    },
    /** @param {string} id @returns {string | null} its head's sha */
    head: (id) => record.head(id)?.bundleSha ?? null,
    /** @param {string} id @returns {string | null} its `bundle.md`, held inline */
    text: (id) => { const f = record.readFile(id, "bundle.md"); return (f && "text" in f ? f.text : undefined) ?? null; },
    /** @param {string} id @returns {FrontMap | null} its front matter */
    fm: (id) => { const t = w.text(id); return t ? parseFrontmatter(t).data : null; },
    /** A member's firsthand observation, through provenance's `testify`.
     *  @param {string} author @param {string} [words] @returns {string} the observation's bundle id */
    observe(author, words = `I saw it, ${author}.`) {
      const r = prov.testify({ words, observedAt: "2026-09-27", title: `Observation by ${author}`, author });
      if (!r.ok) throw new Error(`fixture testify refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.bundle_id;
    },
    /** The unsigned case document of one edition, stored through R21 as case-authoring stores it.
     *  @param {string} caseId @param {number} edition @param {CaseDocOptions & {author?: string}} [opts] */
    prepare(caseId, edition, opts = {}) {
      const text = caseDoc(caseId, edition, opts);
      const r = p.storeCaseDocument({ case: caseId, edition, text, author: V(opts.author || "olive"), at: NOW });
      if (!r.ok) throw new Error(`fixture prepare refused: ${JSON.stringify(r)}`);
      return r;
    },
    /** Ratification's commit of a case edition (R22), inside a transaction as ratification makes it.
     *  @param {string} caseId @param {number} edition
     *  @param {{project?: string, roster?: RosterRow[], signer?: string | null, sig?: string, at?: string, completeness?: Completeness | null, bar?: unknown}} [options] */
    signCase(caseId, edition, { project = "PROJ-1", roster = [], signer = "olive", sig = SIG(edition), at = NOW,
                                completeness = { statement: "It leaves out the minutes.", author: V("olive") },
                                bar = null } = {}) {
      return record.transact(() => p.commitCaseEdition({ case: caseId, edition, project, scope: "The question.",
        completeness, biasAcknowledgement: "none declared", bar, roster, sigArmored: sig, attestorKey: KEY,
        attestorMember: signer, gateVersion: "plane-gate/test", deliveredBy: V(String(signer)), at }));
    },
    /** A case edition signed BEFORE T28 (R58 refuses committing one now): its rows as the commit wrote them then, over
     *  a document stored through R21, so the reads of an older signed document can still be driven.
     *  @param {string} caseId @param {number} edition
     *  @param {{project?: string, roster?: RosterRow[], signer?: string, sig?: string, at?: string, completeness?: Completeness | null, bar?: unknown, deliveredBy?: string | null}} [options]
     *  @returns {{ok: true, caseId: string, edition: number}} */
    signLegacy(caseId, edition, { project = "PROJ-1", roster = [], signer = "olive", sig = SIG(edition), at = NOW,
                                  completeness = { statement: "It leaves out the minutes.", author: V("olive") }, bar = null,
                                  deliveredBy = V(signer) } = {}) {
      const doc = w.row(`SELECT doc_sha, text FROM case_documents WHERE case_id=? AND edition=?`, caseId, edition);
      if (!doc) throw new Error("fixture signLegacy: prepare the document first");
      st.sql.exec(`INSERT INTO cases (case_id,project_id,opened) VALUES (?,?,?) ON CONFLICT(case_id) DO NOTHING`, caseId, project, at);
      st.sql.exec(`INSERT INTO published_cases (case_id,edition,scope,completeness,bias_acknowledgement,bar,opened)
                   VALUES (?,?,?,?,?,?,?)`, caseId, edition, "The question.", JSON.stringify(completeness), "none declared",
                  bar ? JSON.stringify(bar) : null, at);
      roster.forEach((m, i) => st.sql.exec(`INSERT INTO published_case_members (case_id,edition,ord,bundle_id,version_sha,role)
                                            VALUES (?,?,?,?,?,?)`, caseId, edition, i, m.bundle_id, m.version_sha ?? null, m.role ?? null));
      st.sql.exec(`UPDATE case_documents SET sig_armored=?, attestor_key=?, attestor_member=?, gate_version=?, delivered_by=?,
                   ratified_at=? WHERE case_id=? AND edition=?`, sig, KEY, signer, "plane-gate/test", deliveredBy ?? null, at,
                  caseId, edition);
      st.sql.exec(`INSERT INTO published_shas (sha256,bundle_id,path,kind,bytes,published) VALUES (?,?,?,?,?,?)`,
                  doc.doc_sha, caseId, `case-document-edition-${edition}.md`, "case_document", Buffer.byteLength(String(doc.text)), at);
      return { ok: true, caseId, edition };
    },
    /** Ratification's commit of one published edition (R22).
     *  @param {string} bundleId
     *  @param {{edition?: number, title?: string, edges?: Edge[], shas?: ShaRow[] | null, signer?: string, sig?: string, strength?: unknown, memberCarriesBlocks?: boolean, at?: string}} [options] */
    signFinding(bundleId, { edition = undefined, title = `Finding ${bundleId}`, edges = [], shas = null, signer = "olive",
                             sig = SIG(9), strength = null, memberCarriesBlocks = false, at = NOW } = {}) {
      const bundleSha = w.head(bundleId);
      return record.transact(() => p.commitEdition({ bundleId, bundleSha, edition, title, completeness: null, strength,
        memberCarriesBlocks, group: "test-group", edges,
        shas: shas || [{ sha256: bundleSha ?? "", path: "bundle.md", kind: "bundle", bytes: 10 }],   /* no head: MALFORMED before shas */
        attestorKey: KEY, attestorMember: signer, gateVersion: "plane-gate/test", sigArmored: sig,
        deliveredBy: V(signer), at }));
    },
  };
  return w;
}

/** A case document (`bio-case-document/6` unless `format`, with its `method:` and `materials:` blocks; R58; a `/7`
 *  one, identical in fields (case-grammar R1; DEC-124, K1365 (1)), states the same blocks): the facts this module reads from it. `roles`:
 *  [{target, version_sha, edition?, role?}]; `strength`: [{target, axis, state, grade}]; `excluded`: [{target,
 *  description, reason}]; `attributions`: [{observation, level, shown, chosen_at_edition}] (a run is written only when
 *  given); `citations`: rows for /4's `case_citations` ({target, version, capture?}; `capture` written when given);
 *  `tensions`: the /5 section as case-authoring writes it (case-authoring J1's shape): `{rows, sentences, depth?}`, each
 *  row's and sentence's fields written as given (a string quoted), `unread` ({target, legs}, K499) when given.
 *  `blocks`: `{captures?, sources?}`, R20's /5 blocks through `captureBlockLines` and
 *  `sourceBlockLines`. `materials`, `attestations`: /6's rows (case-grammar R12); `acceptedWork`, `acceptedWorkFlags`: its
 *  R16 rows, written when given. `calculations`, `timeline`: its R18 and R20 rows (T33), written with its line builders
 *  when given. */
/** One field-value row of a /5 tensions section, each field written as given. @typedef {{[field: string]: unknown}} TensionRow */
/**
 * `caseDoc`'s options (see above); a value only written out is taken as given.
 * @typedef {Object} CaseDocOptions
 * @property {string} [project]
 * @property {Array<{target: string, version_sha: string | null, edition?: number, role?: string}>} [roles]
 * @property {string[] | null} [findings]
 * @property {Array<{target: string, axis: string, state?: string | null, grade?: unknown}>} [strength]
 * @property {Array<{target: string | null, description?: string | null, reason?: string | null}>} [excluded]
 * @property {Array<{observation: string, level?: string | null, shown?: string | null, chosen_at_edition?: number | null}> | null} [attributions]
 * @property {Array<{target: string, version: unknown, capture?: string | null}>} [citations]
 * @property {{rows: TensionRow[], sentences?: TensionRow[], depth?: string, unread?: TensionRow[]} | null} [tensions]
 * @property {string | null} [format]
 * @property {string} [excludes]
 * @property {boolean} [ack]
 * @property {{captures?: unknown, sources?: unknown} | null} [blocks]
 * @property {{grading?: unknown, checks?: unknown} | null} [method]
 * @property {unknown} [materials]
 * @property {unknown} [attestations]
 * @property {unknown} [acceptedWork]
 * @property {unknown} [acceptedWorkFlags]
 * @property {unknown} [calculations]
 * @property {unknown} [timeline]
 */
/** @param {string} caseId @param {number} edition @param {CaseDocOptions} [options] @returns {string} the document's text */
export function caseDoc(caseId, edition, { project = "PROJ-1", roles = [], findings = null, strength = [], excluded = [],
                                           attributions = null, citations = [], tensions = null, format = null,
                                           excludes = "Nothing else.", ack = false, blocks = null,
                                           method = { grading: "grading/1", checks: "1.0.0" }, materials = [],
                                           attestations = [], acceptedWork = null, acceptedWorkFlags = null,
                                           calculations = null, timeline = null } = {}) {
  format ??= "bio-case-document/6";
  const v6 = format === "bio-case-document/6" || format === "bio-case-document/7";
  /** @param {unknown} v @returns {string} */
  const scalar = (v) => (v === null || v === undefined ? "null" : typeof v === "string" ? `"${v}"` : String(v));
  /** @param {string} key @param {TensionRow[]} list @returns {string[]} */
  const rowsOf = (key, list) => (list.length ? [`${key}:`, ...list.flatMap((r) => Object.entries(r)
    .map(([k, v], i) => `${i ? "   " : "  -"} ${k}: ${scalar(v)}`))] : [`${key}: []`]);
  const fm = ["---", `format: ${format}`, `case_id: ${caseId}`, `case_edition: ${edition}`, `case_project: ${project}`,
    "case_roles:", ...roles.flatMap((r) => [`  - target: ${r.target}`, `    version_sha: ${r.version_sha}`,
      `    edition: ${r.edition ?? 1}`, `    role: ${r.role ?? "load_bearing"}`]),
    "case_findings:", ...(findings ?? roles.map((r) => r.target)).map((f) => `  - ${f}`),
    ...(strength.length ? ["case_strength:", ...strength.flatMap((s) => [`  - target: ${s.target}`, `    axis: ${s.axis}`,
      `    state: ${s.state ?? "graded"}`, `    grade: ${s.grade}`])] : ["case_strength: []"]),
    "completeness:", "  author: member:olive", `  at: "${NOW}"`,
    ...(ack ? ["  statement_sha: abc", "  acknowledged: 0"] : []),
    ...(excluded.length ? ["completeness_excluded:", ...excluded.flatMap((x, i) => [`  - target: ${x.target}`,
      `    description: "${x.description ?? `row ${i}`}"`, `    reason: "${x.reason ?? "out of scope"}"`])]
      : ["completeness_excluded: []"]),
    ...(attributions ? ["observation_attributions:", ...attributions.flatMap((r) => [`  - observation: ${r.observation}`,
      `    level: ${r.level ?? "null"}`, `    shown: ${r.shown == null ? "null" : `"${r.shown}"`}`,
      `    chosen_at_edition: ${r.chosen_at_edition ?? "null"}`])] : []),
    ...(citations.length ? ["case_citations:", ...citations.flatMap((c) => [`  - target: ${c.target}`,
      `    version: ${c.version}`, ...(c.capture !== undefined ? [`    capture: ${c.capture ?? "null"}`] : [])])]
      : ["case_citations: []"]),
    ...(tensions ? [`tensions_disclosed: ${tensions.rows.length}`,
      `tensions_highlighted: ${tensions.rows.filter((r) => r.unseen_other_side).length}`,
      ...(tensions.depth ? [`tensions_depth_stated: "${tensions.depth}"`] : []),
      ...(tensions.unread ? rowsOf("case_tensions_unread", tensions.unread) : []),
      ...rowsOf("case_tensions", tensions.rows), ...rowsOf("case_tension_sentences", tensions.sentences || [])] : []),
    /* R20 (N364): the /5 blocks, written with this module's own line builders, as case-authoring writes them. */
    ...(blocks && blocks.captures ? captureBlockLines(blocks.captures) : []),
    ...(blocks && blocks.sources ? sourceBlockLines(blocks.sources) : []),
    /* case-grammar R11, R12, R16 (DEC-112, N522): /6's method and materials, and another group's work it rests on. */
    ...(v6 && method ? ["method:", `  grading: ${scalar(method.grading)}`, `  checks: ${scalar(method.checks)}`] : []),
    /* written with case-grammar's own line builders (its R12, R16), as case-authoring writes them */
    ...(v6 ? materialsLines(materials) : []),
    ...(v6 ? materialAttestationLines(attestations) : []),
    ...(acceptedWork || acceptedWorkFlags ? acceptedWorkBlockLines({ rows: acceptedWork || [], flags: acceptedWorkFlags || [] }) : []),
    ...(calculations ? calculationsLines(calculations) : []),
    ...(timeline ? timelineLines(timeline) : []),
    "---"];
  const body = ["", "## Scope", "", "The question.", "",
    ...(ack ? ["**Who else read this statement.** Nobody yet.", ""] : []),
    ...(attributions ? ["## Whose Words These Are", "", "old words", ""] : []),
    "## What This Excludes", "", excludes, "", "## What Was Searched", "", "Everything.", ""];
  return [...fm, ...body].join("\n");
}

/** @param {string} id @param {InquiryOptions} [options] @returns {string} the inquiry's `bundle.md` */
export function inquiryMd(id, { question = `Is ${id} answered?`, legs = [], refs = null, state = "open", extra = [] } = {}) {
  /** @type {InquiryRef[]} */
  const references = refs ?? [...new Set(legs.map((l) => l.target))].map((t) => ({ target: t, rel: "cites" }));
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "${question}"`,
    `current_state: ${state}`, "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
    `last_updated: "2026-09-27T00:00:00Z"`, "group: test-group",
    ...(references.length
      ? ["references:", ...references.flatMap((r) => [`  - target: ${r.target}`, `    rel: ${r.rel || "cites"}`,
          `    status: ${r.status || "confirmed"}`])]
      : ["references: []"]),
    "state_history: []", "surfaced_by: human", 'disposition_reason: ""',
    ...(legs.length ? ["basis:", ...legs.flatMap((l) => [`  - target: ${l.target}`, `    role: ${l.role || "supports"}`,
                                                         ...(l.date ? [`    date: "${l.date}"`] : [])])] : []),
    ...extra,
    "---", "", "## Question", "", question, "", word("conformance.rests"), "", "## Conclusion", "",
    word("conformance.falsify"), "", "## Session Log", "", "## Review Notes", ""].join("\n");
}

/** @param {string} id @returns {string} the document's `bundle.md` */
export function infoMd(id) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** @param {string} title @returns {string} the project's `bundle.md` */
export function projMd(title) {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
          "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", ""].join("\n");
}

/** @param {string} path @param {string} text @param {string} [capSha] */
function provDoc(path, text, capSha = sha(text)) {
  return {
    file: path, locator: `https://example.org/${path}`, retrieved: "2026-09-27T00:00:00Z",
    authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: capSha, encoding: "utf8",
               bytes: Buffer.byteLength(text) },
    origin: { kind: "named_request" },
  };
}
