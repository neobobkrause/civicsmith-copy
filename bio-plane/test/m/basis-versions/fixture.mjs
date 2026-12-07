/* basis-versions over the modules it uses, each the real one (record-core, membership, promotion, provenance, content,
   connections for the `refs` edges), on a real SQLite database (node:sqlite) standing in for a Durable Object's
   storage. What `inquiry` provides (its earned registry, `legCapped`, the cycle walk, `basisFor` and its `inquiry_basis` table) is a
   provider the test controls, as `basisVersionsOf`'s `deps.inquiry` takes it; the case-member fact is the test's too.
   The readings extraction would write (`readings`, `reading_refs`) and the resolutions entities would write are rows the
   test inserts, as those modules' writers would. Every test drives `basis-versions` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { connectionsOf } from "../../../src/connections/index.mjs";
import { retrievalOf } from "../../../src/retrieval/index.mjs";
import { basisVersionsOf } from "../../../src/basis-versions/index.mjs";
import { readingSourceJson, readingOccurrenceKey } from "../../../src/textchain.mjs";
/** @import { RecordCore, Row, SqlValue, InlineFile, BlobFile, BundleHead } from "../../../src/record-core/index.mjs" */
/** @import { Storage as ProvenanceStorage } from "../../../src/provenance/index.mjs" */
/** @import { ContentHost } from "../../../src/content/index.mjs" */
/** @import { EntitiesHost } from "../../../src/entities/index.mjs" */
/** @import { Deps as ConnectionsDeps } from "../../../src/connections/index.mjs" */
/** @import { ExtractionContext } from "../../../src/extraction/index.mjs" */
/** @import { RetrievalHost, ObservationReads } from "../../../src/retrieval/index.mjs" */
/** @import { BasisVersionsHost } from "../../../src/basis-versions/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { PromoteAnswer, ReopenArgs, ReopenAnswer, FactAnswer, Refusal, Registered, StepCheck, StepProjection, CommittedNotice } from "../../../src/promotion/index.mjs" */
/** @import { ProvenanceService } from "../../../src/provenance/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { ReadingFields } from "../../../src/extraction/index.mjs" */
/** @import { Connections } from "../../../src/connections/index.mjs" */
/** @import { Retrieval } from "../../../src/retrieval/index.mjs" */
/** @import { BasisVersions, BasisVersionsFactoryDeps, EarnedEntry, EarnedAnswer, CappedGrade, AcceptedWorkReads, BiasSource } from "../../../src/basis-versions/index.mjs" */

/** The stand-in's SQL: `exec` runs one statement, binding each value as node:sqlite judges it, and answers its rows
 *  (copied, column by column), or none for a statement that answers no columns. @typedef {{exec: (query: string, ...bindings: unknown[]) => readonly Row[]}} FixtureSql */
/** The stand-in storage over an in-memory node:sqlite database (`db`, for a test's own statements): its SQL, and
 *  `transactionSync`, which runs `fn` as a savepoint, rolled back when it throws.
 *  It is not a Durable Object's state: it holds no `storage`.
 *  @typedef {{db: DatabaseSync, sql: FixtureSql, transactionSync: <T>(fn: () => T) => T, storage?: undefined}} FixtureStorage */
/** The Durable Object's state the world's modules are made for: its storage, and no other facility of a Durable Object's.
 *  @typedef {{storage: FixtureStorage, blockConcurrencyWhile?: undefined}} FixtureHost */
/** The one step of `LAYER`, a chain read from a text layer. @typedef {{readonly step: "layer", readonly tier: number, readonly container: string,
 *  readonly cap: null, readonly measured_by: null, readonly calibration: null}} LayerStep */
/** What a test states of a capture's reading (extraction R30's answer, member by member), over the fixture's defaults.
 *  @typedef {{reading?: ReadingFields | null, chain?: unknown[] | null, pageCount?: number | null, containerExtent?: unknown,
 *             pageBoxes?: unknown, textContainer?: string | null, captureFormat?: string | null}} ReadingFacts */
/** A call the test's inquiry provider was asked: `earned` with its subject and targets, or `basisFor` with its id and limit.
 *  @typedef {["earned", null, string[]] | ["basisFor", string, number | null]} InquiryCall */
/** The inquiry provider as the test controls it: each target's earned entry (`ceilings`), the targets that close a cycle
 *  (`cycles`), and the calls it was asked (`calls`).
 *  @typedef {{ceilings: {[targetId: string]: EarnedEntry | null}, cycles: {[targetId: string]: boolean}, calls: InquiryCall[]}} InquiryState */
/** The promotion services a test asks of the world's promotion (its R1, R21, R40) and hands on to a module it makes
 *  (R39, R45: a step, a post-commit listener), as promotion states them.
 *  @typedef {{promote: (pkg: unknown) => PromoteAnswer, reopen: (args?: ReopenArgs) => ReopenAnswer,
 *             fact: (name: unknown, ...args: unknown[]) => FactAnswer,
 *             registerStep: (module: unknown, step?: {check?: StepCheck | null, project?: StepProjection | null}) => Refusal | Registered,
 *             onCommitted: (module: unknown, fn: ((notice: CommittedNotice) => unknown) | {} | null | undefined) => Refusal | Registered}} WorldPromotion */
/** `world`'s options. @typedef {{now?: string, caseMemberFact?: boolean, withRetrieval?: boolean,
 *  acceptedWork?: AcceptedWorkReads | null, bias?: BiasSource}} WorldOptions */
/**
 * basis-versions over the real modules it uses, and the helpers a test writes and reads with.
 * @typedef {Object} World
 * @property {FixtureStorage} st
 * @property {FixtureHost} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {WorldPromotion} promotion
 * @property {ProvenanceService} prov
 * @property {Content} content
 * @property {Connections} k
 * @property {BasisVersions} bv
 * @property {Retrieval | null} retrieval the real retrieval, with `withRetrieval`; else none
 * @property {{now: string}} clock the time every module's clock answers
 * @property {{caseMember: Set<string>}} facts the bundles the `caseMember` fact holds
 * @property {InquiryState} inq
 * @property {{[captureSha: string]: ReadingFacts}} readings each read capture's facts, by its SHA-256
 * @property {(q: string, ...a: unknown[]) => Row | null} row the first row a statement answers, or null
 * @property {(q: string, ...a: unknown[]) => readonly Row[]} rows
 * @property {(t: string) => SqlValue | undefined} count the rows table `t` holds
 * @property {(id: string) => string | null} text a held bundle's `bundle.md` text, or null
 * @property {(id: string) => string | null} sha a held bundle's head SHA, or null
 * @property {(id: string, opts?: {role?: string}) => void} member
 * @property {(id: string, text?: string) => string} doc
 * @property {(id: string, lines?: string[], opts?: {author?: string}) => PromoteAnswer} inquiry
 * @property {(id: string, text: string, opts?: {author?: string, type?: string}) => PromoteAnswer} revise
 * @property {(title: string, owner: string, cites?: string[], opts?: {severed?: string[], extra?: string[]}) => string} project
 * @property {(capSha: string, bundleId: string, ref: string, page: number) => void} readRef
 */
/** A capture's text, as `doc` holds it. @typedef {{path: string, text: string, sha: string}} CaptureText */
/** A provenance document, as `data/provenance.json` holds it.
 *  @typedef {{file: string, locator: string, retrieved: string, authority: string, authority_state: string, authority_basis: string,
 *             capture: {method: string, grade: string, actor_class: string, sha256: string, encoding: string, bytes: number},
 *             origin: {kind: string}}} ProvDocument */
/** A value a version block's row field holds, written as YAML by `block` (an undefined one as the quoted word "undefined").
 *  @typedef {string | number | boolean | null | undefined | (string | number)[]} BlockValue */
/** A row of a version block, field to value. @typedef {{[field: string]: BlockValue}} BlockRow */
/** A `basis_version_grounds` row `version` writes. @typedef {{version: string, ground: string, asserted_by: string, at: string, [field: string]: BlockValue}} GroundRow */
/** A `basis_version_legs` row `version` writes. @typedef {{version: string, target: string, role: string, ground: string, [field: string]: BlockValue}} LegRow */
/** What `block` writes: `basis` rows, `versions`, `grounds` and `legs` rows, and the targets `references` cites.
 *  An absent or undefined member writes none.
 *  @typedef {{basis?: readonly BlockRow[] | undefined, versions?: readonly BlockRow[] | undefined, grounds?: readonly BlockRow[] | undefined,
 *             legs?: readonly BlockRow[] | undefined, refs?: readonly string[] | undefined}} BlockInput */
/** One version `version` writes; it writes no `basis` rows and cites no `refs`.
 *  @typedef {{versions: BlockRow[], grounds: GroundRow[], legs: LegRow[], basis?: undefined, refs?: undefined}} VersionBlock */
/** A file `revise` carries: its text inline, or a blob by its reference and size.
 *  @typedef {{path: string, text: string} | {path: string, blobSha: string | null, bytes: number}} RevisedFile */
/** Blocks `merge` joined. @typedef {{basis: BlockRow[], versions: BlockRow[], grounds: BlockRow[], legs: BlockRow[], refs: string[]}} MergedBlock */

/** @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");
/** @param {unknown} v @returns {unknown} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);

/** @returns {FixtureStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {FixtureSql} */
  const sql = {
    exec(q, ...args) {
      const st = db.prepare(q);
      return st.columns().length ? st.all(...args.map(bind)).map((r) => ({ ...r })) : (st.run(...args.map(bind)), []);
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

/** @type {LayerStep[]} */
export const LAYER = [{ step: "layer", tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null }];
/** @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
/** @type {string} */
export const MACHINE = "class:daemon";

/** @param {WorldOptions} [opts] @returns {World} */
export function world({ now = "2026-09-28T01:00:00Z", caseMemberFact = true, withRetrieval = false, acceptedWork = null,
                        bias = null } = {}) {
  const st = storage();
  /** @type {FixtureHost} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  /** @type {{now: string}} */
  const clock = { now };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  /** @type {{caseMember: Set<string>}} */
  const facts = { caseMember: new Set() };
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  if (caseMemberFact) promotion.registerFact("caseMember", "publication", (id) => typeof id === "string" && facts.caseMember.has(id));
  /* The fixture's one host is each provider's host at once: its SQL answers node:sqlite's rows (record-core's Row, whose
     SqlValue holds a BLOB's Uint8Array), which each provider below states with its own, narrower host kind; the same
     object is handed to every factory, so it is stated as the kind each one names. */
  const prov = provenanceOf(/** @type {{storage: ProvenanceStorage}} */ (host), { record, membership, promotion, now: () => clock.now });
  prov.migrate();
  const realEx = extractionOf(/** @type {ExtractionContext} */ (host), { record, membership, calibration: { onCalibration() { return { ok: true }; } } });
  realEx.migrate();
  /** @type {{[captureSha: string]: ReadingFacts}} */
  const readings = {};
  const content = contentOf(/** @type {ContentHost} */ (host), { record, membership, provenance: prov, now: () => clock.now,
    extraction: { readingOf: (s) => (readings[s] ? { reading: {}, chain: LAYER, pageCount: 50, containerExtent: undefined,
                                                   textContainer: null, captureFormat: null, ...readings[s] } : null),
                  unitsOf: () => ({ units: [], state: null }), capturesReadFor: () => [], onReading: () => ({ ok: true }) } });
  content.migrate();
  const capture = {};   /* connections' link projection is not driven here */
  const entities = entitiesOf(/** @type {EntitiesHost} */ (host), { record, membership, provenance: prov, now: () => clock.now });
  entities.migrate();
  /* connections' Deps states its own narrower kinds for the real record, promotion, content and entities (each the real
     module, as the plane hands it; promotion's registerStep is stated differently there, so no direct statement
     overlaps), and a capture with `resolveLinks`; the capture here is deliberately empty (the link projection is not
     driven). The deps, unchanged, are stated as connections' Deps. */
  const k = connectionsOf(host, /** @type {ConnectionsDeps} */ (/** @type {unknown} */ ({ record, membership, promotion,
    content, capture, entities, now: () => clock.now,
    extraction: { onReading: () => ({ ok: true }), pdfStructure: async () => ({ status: 404, body: {} }) } })));
  k.migrate();
  /* inquiry's table and services, as the test controls them */
  st.db.exec(`CREATE TABLE IF NOT EXISTS inquiry_basis (bundle_id TEXT NOT NULL, ord INTEGER NOT NULL, target_id TEXT NOT NULL)`);
  /** @type {InquiryState} */
  const inq = { ceilings: {}, cycles: {}, calls: [] };
  const inquiry = {
    /** @param {null} subject @param {string[]} targets @returns {EarnedAnswer} */
    earned: (subject, targets) => { inq.calls.push(["earned", subject, [...targets]]);
      return { earned: { capture: Object.fromEntries(targets.map((t) => [t, inq.ceilings[t] ?? null])) } }; },
    /** @param {unknown} stated @param {EarnedEntry | null | undefined} e @param {unknown} id @returns {CappedGrade | null} */
    legCapped: (stated, e, id) => {
      if (!e) return null;
      if (e.grade == null) return { grade: null, why: `undetermined for ${id}` };
      return "ABCD".indexOf(`${stated}`) >= "ABCD".indexOf(e.grade) ? null : { grade: e.grade, why: `capped at ${e.grade} for ${id}` };
    },
    /** @param {string} id @param {string[]} targets @returns {string[] | null} */
    cyclePath: (id, targets) => { for (const t of targets) if (inq.cycles[t]) return [id, t, id]; return null; },
    /* inquiry R16's read over the table the test fills: the first `limit` legs by ord, `truncated` one past */
    /** @param {string} id @param {{limit?: number | null}} [opts] */
    basisFor: (id, { limit = null } = {}) => {
      inq.calls.push(["basisFor", id, limit]);
      const legs = st.sql.exec(`SELECT ord, target_id FROM inquiry_basis WHERE bundle_id=? ORDER BY ord`, id);
      return typeof limit === "number" && Number.isInteger(limit) && limit > 0
        ? { ok: true, bundleId: id, legs: legs.slice(0, limit), limit, truncated: legs.length > limit }
        : { ok: true, bundleId: id, legs };
    },
  };
  /* With `withRetrieval`, the real retrieval, handed to the factory as the plane's host hands it (R42); the observation
     log's rows are not read by the single-bundle projection, so its reader is an empty one. */
  const retrieval = withRetrieval
    ? retrievalOf(/** @type {RetrievalHost} */ (host), { record, membership, promotion, extraction: realEx, /* retrieval's ObservationReads: deliberately empty, as the single-bundle projection reads none of it */
                     observation: /** @type {ObservationReads} */ ({}), now: () => Date.parse(clock.now) })
    : null;
  if (retrieval) retrieval.migrate();
  /* `acceptedWork`: accepted-work's leg check (its R3) as the test controls it; absent, accepted-work's own. `bias`:
     bias's `statementInForce` (its R49, for R48) as the test controls it; absent, bias's own on this host */
  /** @type {BasisVersionsFactoryDeps} */
  const deps = { record, membership, promotion, content, inquiry, retrieval, now: () => clock.now };
  /* each present one added after `now`, in this order, as spreading it there did */
  if (acceptedWork) deps.acceptedWork = acceptedWork;
  if (bias) deps.bias = bias;
  /* the fixture's host stated as this module's BasisVersionsHost (content's and bias's host kinds; see above) */
  const bv = basisVersionsOf(/** @type {BasisVersionsHost} */ (host), deps);
  bv.migrate();
  let n = 0;
  /** @type {World} */
  const w = {
    st, host, record, membership, promotion, prov, content, k, bv, retrieval, clock, facts, inq, readings,
    row: (q, ...a) => st.sql.exec(q, ...a)[0] ?? null,
    rows: (q, ...a) => st.sql.exec(q, ...a),
    count: (t) => st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`)[0]?.n,
    text: (id) => { const f = record.readFile(id, "bundle.md"); return f !== null && "text" in f ? f.text : null; },
    sha: (id) => record.head(id)?.bundleSha ?? null,
    member(id, { role = "member" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, 'active', '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role);
    },
    /** An information bundle registering one capture (its bytes a short text). */
    doc(id, text = `bytes of ${id}`) {
      const c = { path: "snapshots/c0.txt", text, sha: sha(text) };
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${++n}`, author: V("alice"),
        files: [{ path: "bundle.md", text: infoMd(id) }, { path: c.path, text: c.text },
                { path: "data/provenance.json", text: JSON.stringify({ documents: [provDoc(c)] }) }],
        meta: { object_type: "information" },
        register: [{ sha256: c.sha, path: c.path, encoding: "utf8", bytes: Buffer.byteLength(c.text) }] });
      if (!r.ok) throw new Error(`fixture doc refused: ${JSON.stringify(r).slice(0, 400)}`);
      readings[c.sha] = {};
      return c.sha;
    },
    /** An inquiry bundle with the given frontmatter lines (after its fixed head), promoted as a creation. */
    inquiry(id, lines = [], { author = V("alice") } = {}) {
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${++n}`, author,
        files: [{ path: "bundle.md", text: inqMd(id, lines) }], meta: { object_type: "inquiry" } });
      return r;
    },
    /** A revision of a held bundle's bundle.md, every other file carried. */
    revise(id, text, { author = V("alice"), type = "inquiry" } = {}) {
      /** @type {RevisedFile[]} */
      const files = [{ path: "bundle.md", text }];
      /* a revision is of a held bundle: record-core answers its paths, each file and its head (null only when not held) */
      for (const p of /** @type {string[]} */ (record.livePaths(id))) if (p !== "bundle.md") {
        const f = /** @type {InlineFile | BlobFile} */ (record.readFile(id, p));
        files.push("text" in f ? { path: p, text: f.text } : { path: p, blobSha: f.blobSha, bytes: f.bytes });
      }
      return promotion.promote({ bundleId: id, base: /** @type {BundleHead} */ (record.head(id)).bundleSha, snapKey: `k${++n}`, author, files,
                                 meta: { object_type: type } });
    },
    /** A project, owned (and so joined) by `owner`, citing `cites` (inquiry ids); `severed` ones marked so. */
    project(title, owner, cites = [], { severed = [], extra = [] } = {}) {
      const r = promotion.promote({ base: null, snapKey: `k${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title, cites, severed, extra) }], meta: { object_type: "project" } });
      if (!r.ok) throw new Error(`fixture project refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.bundleId;
    },
    /** A reference the reading of `capSha` found at `page`, as extraction's reader writes it. */
    readRef(capSha, bundleId, ref, page) {
      const pos = { kind: "pdf-page", page, ref: `page ${page + 1}` };
      st.sql.exec(`INSERT OR REPLACE INTO reading_refs (capture_sha, bundle_id, ref, pos_kind, pos, pos_ref, occurrence, seq)
                   VALUES (?, ?, ?, ?, ?, ?, ?, 0)`, capSha, bundleId, ref, pos.kind, readingSourceJson(pos), pos.ref,
                  readingOccurrenceKey(pos));
      st.sql.exec(`INSERT OR IGNORE INTO readings (capture_sha, bundle_id, content_type, reader_version, found, entity_count, reading, at)
                   VALUES (?, ?, 'doc', '1', 1, 0, '{}', ?)`, capSha, bundleId, clock.now);
    },
  };
  return w;
}

/** An information bundle's `bundle.md`. @param {string} id @returns {string} */
export function infoMd(id) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** An inquiry bundle's `bundle.md`, with `lines` after its fixed head. @param {string} id @param {string[]} [lines]
 *  @param {{state?: string}} [opts] @returns {string} */
export function inqMd(id, lines = [], { state = "open" } = {}) {
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Question ${id}"`,
          `current_state: ${state}`, "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "surfaced_by: human", ...lines, "---", "",
          "## Question", "", "What happened?", "", "## Session Log", ""].join("\n");
}

/** A project's `bundle.md`, citing `cites` (and `severed`, marked so), with `extra` lines after its fixed head.
 *  @param {string} title @param {string[]} [cites] @param {string[]} [severed] @param {string[]} [extra] @returns {string} */
export function projMd(title, cites = [], severed = [], extra = []) {
  const refs = [...cites.map((t) => ({ t, s: "confirmed" })), ...severed.map((t) => ({ t, s: "severed" }))];
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
          ...(refs.length ? ["references:", ...refs.flatMap(({ t, s }) => [`  - rel: cites`, `    target: ${t}`,
                                                                         `    status: ${s}`, `    note: ""`])]
                          : ["references: []"]),
          "state_history: []", ...extra, "---", "", "## Objective", "", "Find out.", "", "## Session Log", ""].join("\n");
}

/** The provenance document registering capture `c`. @param {CaptureText} c @returns {ProvDocument} */
export function provDoc(c) {
  return {
    file: c.path, locator: `https://example.org/${c.path}`, retrieved: "2026-09-27T00:00:00Z",
    authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: c.sha, encoding: "utf8",
               bytes: Buffer.byteLength(c.text) },
    origin: { kind: "named_request" },
  };
}

/** The frontmatter lines of a version block: `versions` rows, `grounds` rows, `legs` rows, each an object.
 *  @param {BlockInput} [b] @returns {string[]} */
export function block({ basis = [], versions = [], grounds = [], legs = [], refs = [] } = {}) {
  /** @param {BlockValue} v @returns {string} */
  const val = (v) => (typeof v === "number" || typeof v === "boolean" ? String(v)
    : Array.isArray(v) ? `[${v.join(", ")}]` : v === null ? "null" : `"${v}"`);
  /** @param {string} key @param {readonly BlockRow[]} list @returns {string[]} */
  const rows = (key, list) => (list.length
    ? [`${key}:`, ...list.flatMap((o) => Object.entries(o).map(([k, v], i) => `${i ? "    " : "  - "}${k}: ${val(v)}`))]
    : []);
  return [
    ...(refs.length ? ["references:", ...refs.flatMap((t) => [`  - rel: cites`, `    target: ${t}`, `    status: confirmed`,
                                                               `    note: ""`])] : ["references: []"]),
    "state_history: []",
    ...rows("basis", basis), ...rows("basis_versions", versions), ...rows("basis_version_grounds", grounds),
    ...rows("basis_version_legs", legs)];
}

/** A well-formed one-part version over `targets`, named `name`; `extra` fields over its `versions` row.
 *  @param {string} name @param {readonly string[]} targets @param {BlockRow} [extra] @returns {VersionBlock} */
export function version(name, targets, extra = {}) {
  /** @type {BlockRow} */
  const row = { name, description: `the reading called ${name}`, relationship: "and", state: "suggested", hidden: false,
                derived_from: null, author: "member:alice", at: "2026-09-27T00:00:00Z", ...extra };
  return {
    versions: [row],
    grounds: targets.length ? [{ version: name, ground: "main", asserted_by: "member:alice", at: "2026-09-27T00:00:00Z" }] : [],
    legs: targets.map((t) => ({ version: name, target: t, role: "supports", ground: "main" })),
  };
}

/** Two version blocks merged. @param {...BlockInput} bs @returns {MergedBlock} */
export function merge(...bs) {
  /** @type {MergedBlock} */
  const out = { basis: [], versions: [], grounds: [], legs: [], refs: [] };
  /* each of `out`'s members in its order (basis, versions, grounds, legs, refs), as `Object.keys(out)` walks them */
  for (const b of bs) {
    out.basis.push(...(b.basis || [])); out.versions.push(...(b.versions || [])); out.grounds.push(...(b.grounds || []));
    out.legs.push(...(b.legs || [])); out.refs.push(...(b.refs || []));
  }
  return out;
}
