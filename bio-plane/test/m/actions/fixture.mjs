/* actions over the modules it uses, each the real one where it writes or reads the record (record-core, membership,
   promotion, provenance), on a real SQLite database (node:sqlite) standing in for a Durable Object's storage, answering
   as workerd's does (a cursor, and its LIKE/GLOB cap; K313, K316). What actions registers with retrieval, the
   capture content presents for a document (R11), connections' `refs` projection
   (R25's `responses`) are stand-ins the test controls; conformance is the real module (it brings reevaluation and
   inquiry, whose columns on `bundles` are added here), or a stand-in in its R9 shape where a test passes one (R8). Every test drives
   `actions` at its interface. */
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { actionsOf } from "../../../src/actions/index.mjs";
import { inquiryOf } from "../../../src/inquiry/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { connectionsOf } from "../../../src/connections/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { Retrieval } from "../../../src/retrieval/index.mjs";
import { actionRegistrar } from "../retrieval/fixtures.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import * as grammar from "../../../src/action-grammar/index.mjs";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
/** @import { FrontMap, FrontList, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */

/** A value node:sqlite binds. @typedef {null | number | bigint | string | Uint8Array} SqlBinding */
/** A value of the test's tables, none of which holds a blob. @typedef {null | number | bigint | string} ColumnValue */
/** A row the stand-in's SQL answers, column to value. @typedef {{readonly [column: string]: ColumnValue}} Row */
/**
 * workerd's cursor over the rows a statement answers: iterated, or read whole (`toArray`, the rows not yet read) or as
 * its one row (`one`, which throws when there is not exactly one).
 * @typedef {{next: () => IteratorResult<Row, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => Row[], one: () => Row | undefined}} Cursor
 */
/**
 * The storage stand-in: the node:sqlite database, its SQL (answering a cursor, as workerd's does) and its transactions
 * (savepoints, rolled back when `fn` throws).
 * @typedef {{db: DatabaseSync, sql: {exec: (q: string, ...args: unknown[]) => Cursor}, transactionSync: <T>(fn: () => T) => T}} Storage
 */
/** The host stand-in: a Durable Object's state holding the storage stand-in. @typedef {{storage: Storage}} Host */
/** A file a promotion carries. @typedef {{path: string, text: string}} PromotedFile */
/** A capture a promotion registers. @typedef {{sha256: string, path: string, encoding: string, bytes: number}} RegisteredCapture */
/**
 * What `promote` takes beside the id and the text: the author (absent is a member), the promotion's further members,
 * further files, and the captures it registers.
 * @typedef {Object} PromoteOpts
 * @property {string | undefined} [author]
 * @property {{[member: string]: unknown} | undefined} [extra]
 * @property {PromotedFile[] | undefined} [files]
 * @property {RegisteredCapture[] | undefined} [register]
 */
/** An action's state as its bundle.md states it (absent is `planned`). @typedef {{state?: string | undefined}} ActionMdOpts */
/** What `action` takes beside the id and the lines: the action's state and `promote`'s options. @typedef {PromoteOpts & ActionMdOpts} ActionOpts */
/**
 * What `world` takes: the jurisdiction profiles set (null sets none), whether actions registers with retrieval, a
 * conformance stand-in (absent is the real module), the context content's stand-in presents, the record-core instance
 * actions is handed in place of the real one, and further dependencies handed to `actionsOf`.
 * @typedef {Object} WorldOpts
 * @property {string[] | null} [profiles]
 * @property {boolean} [retrieval]
 * @property {object | null} [conformance]
 * @property {object | null} [context]
 * @property {((record: RecordCore) => RecordCore) | null} [recordAs]
 * @property {object} [deps]
 */
/** One registration actions made with retrieval: the module it names and its function, held as handed. @typedef {{m: unknown, fn: Function}} Registration */
/** The record-core, storage and promotion `realDetermination` writes through. @typedef {{record: RecordCore, st: Storage, promote: (id: string, text: string, opts?: PromoteOpts) => PromoteAnswer}} DeterminationWorld */

/* A provider's value, or a stand-in short of a provider's stated kind, handed on as it is: its kind left unstated until the
   provider takes what this file hands it (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). */
/** @param v */
const unstated = (v) => v;
/* A value read where the code reads a member of it: absent (null or undefined), it throws the TypeError the read itself
   would throw; present, it is handed back narrowed. No runtime change. */
/** @template T @param {T | null | undefined} v @param {string} member the member the read names @returns {T} */
export const present = (v, member) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${member}')`);
  return v;
};
/* A list field of an action's front matter (its `state_history`, `clock`, `correspondence`, `references`,
   `governing_laws`), as a test reads it: absent front matter throws as the plain read would; a field that is no list
   fails here, where reading it as a list would fail the test anyway. */
/** @param {FrontMap | null} fm @param {string} field @returns {FrontList} */
export const listIn = (fm, field) => {
  const v = present(fm, field)[field];
  if (!Array.isArray(v)) assert.fail(`${field} is no list: ${JSON.stringify(v)}`);
  return v;
};
/* An entry of such a list, as a test reads its members: absent, it throws as the plain read would; anything but a map
   fails here, where reading its members would fail the test anyway. */
/** @param {FrontValue | undefined} v @param {string} member the member the read names @returns {FrontMap} */
export const mapOf = (v, member) => {
  const m = present(v, member);
  if (typeof m !== "object" || Array.isArray(m)) assert.fail(`not a map: ${JSON.stringify(m)}`);
  return m;
};
/* A binding as node:sqlite takes it; anything else is handed on for SQLite to judge (an argument handed into this
   storage's own `exec`). */
/** @param {unknown} v @returns {SqlBinding} */
const bind = (v) => /** @type {SqlBinding} */ (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
/* workerd's `sql.exec` answers a cursor, never an array: rows are read by iterating it (or its `toArray()`/`one()`),
   and `[0]` or `.length` of it is undefined. It also refuses a LIKE or GLOB pattern over 50 bytes ("LIKE or GLOB
   pattern too complex"), which node:sqlite does not (K313). This storage answers as workerd does (K316). */
export const WORKERD_PATTERN_CAP = 50;
/** @param {Row[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      /* a row below the length is never undefined: the rows are the objects the statement answered */
      const value = i < rows.length ? rows[i++] : undefined;
      return value !== undefined ? { done: false, value } : { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      if (rest.length !== 1) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return rest[0];
    },
  };
  return c;
}
/** A Durable Object's storage over an in-memory SQLite database. @returns {Storage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Cursor} */
    exec(q, ...args) {
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => String(m[1]).replace(/''/g, "'"));
      const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
      if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => /** @type {Row} a row of the test's own database */ ({ ...r })) : (st.run(...args.map(bind)), []));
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

/** @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");
/** A member's id as the plane writes it. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const ALICE = "alice";
export const MACHINE = "class:daemon";
export const NOW_MS = Date.parse("2026-09-28T12:00:00Z");

/** An action's bundle.md; `fm` lines are joined into its front matter.
 *  @param {string} id @param {string[]} [lines] @param {ActionMdOpts} [opts] @returns {string} */
export function actionMd(id, lines = [], { state = "planned" } = {}) {
  return ["---", `id: ${id}`, "object_type: action", `title: ${id}`, `current_state: ${state}`,
          'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', ...lines, "---", "", "An action.", ""]
    .join("\n");
}
export const CP = ["counterparty:", "  state: named", "  role: Town Clerk", "  body: Town of Port Ellery"];

/* `recordAs(record)`, when given, is the record-core instance `actions` is handed (a test's spy over the real one). */
/* `deps`, when given, are further dependencies handed to `actionsOf` (a stand-in a test controls). */
/** @param {WorldOpts} [opts] */
export function world({ profiles = ["test-port-ellery"], retrieval = true, conformance = null, context = null, recordAs = null, deps = {} } = {}) {
  const st = storage();
  /** @type {Host} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  /* inquiry's columns on `bundles`, as the store's boot migrates them. */
  for (const c of ["inquiry_basis_count INTEGER", "inquiry_subject_entity TEXT", "inquiry_superseded_by TEXT"])
    st.db.exec(`ALTER TABLE bundles ADD COLUMN ${c}`);
  /* connections' `refs` projection, as far as R25 joins it. */
  if (conformance) st.db.exec(`CREATE TABLE refs (bundle_id TEXT, target_id TEXT, kind TEXT)`);
  const clock = { ms: NOW_MS };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  if (profiles) record.setSetting("jurisdiction_profiles", profiles, V("admin"));
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => new Date(clock.ms).toISOString() });
  /* retrieval's projection table, made by retrieval's own migrate (K354), which the record's promotion writes. Its
     registrations below are the test's, so this instance joins no promotion. */
  new Retrieval({ storage: st, record, membership, promotion, extraction: null, observation: null }).migrate();
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  const prov = provenanceOf(host, { record, membership, promotion, now: () => new Date(clock.ms).toISOString() });
  prov.migrate();
  /** @type {Map<string, string>} */
  const captures = new Map();
  /* content as a stand-in for the capture a document presents (R11), and, for R108's passage, the real content's context of
     a capture (`contentContextFor`) once the real content is made below; an empty context before then, or with a conformance
     stand-in (which brings none). */
  /** @type {Content | null} */
  let realContent = null;
  /** @type {{facts: Registration[], decorations: Registration[]}} */
  const reg = { facts: [], decorations: [] };
  /* retrieval's registrars are the real ones (its published `actionRegistrar`); each registration is also kept in `reg`,
     for the tests that read what actions registered. */
  const registrar = retrieval ? actionRegistrar() : null;
  const retrievalSeam = registrar ? {
    /* actions hands its own functions; the seam asserts one before keeping it, as `Registration` holds a function */
    /** @param {unknown} m @param {unknown} fn */
    registerActionFacts: (m, fn) => { assert.ok(typeof fn === "function", "a function registered"); reg.facts.push({ m, fn }); return registrar.registerActionFacts(m, fn); },
    /** @param {unknown} m @param {unknown} fn */
    registerProjectionDecoration: (m, fn) => { assert.ok(typeof fn === "function", "a function registered"); reg.decorations.push({ m, fn }); return registrar.registerProjectionDecoration(m, fn); },
  } : null;
  const a = actionsOf(host, { record: recordAs ? recordAs(record) : record, membership, promotion, retrieval: retrievalSeam, conformance: unstated(conformance),
                              content: unstated({ captureFor: (/** @type {string} */ id) => captures.get(id) ?? null,
                                         /** @param {string} s */
                                         contentContextFor: (s) => unstated(context ?? (realContent ? realContent.contentContextFor(s) : {})),
                                         /** @param {object} args what actions hands content's mint */
                                         mint: (args) => present(realContent, "mint").mint(unstated({ ...args, ...(context ? { context } : {}) })) }),
                              now: () => clock.ms, ...deps });
  /* the real conformance (the default dep) brings inquiry onto this host through reevaluation: its tables, as the
     store's boot migrates them. */
  if (!conformance) {
    /* extraction's tables as far as content, entities and connections join them; what a reading holds is empty. */
    for (const q of [
      `CREATE TABLE readings (capture_sha TEXT PRIMARY KEY, bundle_id TEXT NOT NULL, content_type TEXT, reading TEXT, at TEXT, capture_format TEXT)`,
      `CREATE TABLE reading_refs (capture_sha TEXT NOT NULL, bundle_id TEXT NOT NULL, ref TEXT NOT NULL, ref_kind TEXT, ref_key TEXT,
         label TEXT, pos_kind TEXT, pos TEXT, pos_ref TEXT, occurrence TEXT NOT NULL DEFAULT '', seq INTEGER NOT NULL DEFAULT 0,
         PRIMARY KEY (capture_sha, ref, occurrence))`,
      `CREATE TABLE reading_ref_terms (capture_sha TEXT NOT NULL, bundle_id TEXT NOT NULL, ref TEXT NOT NULL, src TEXT NOT NULL,
         term TEXT NOT NULL, PRIMARY KEY (capture_sha, ref, src, term))`,
      `CREATE TABLE reading_text_source (capture_sha TEXT PRIMARY KEY, bundle_id TEXT NOT NULL, transcribed INTEGER NOT NULL DEFAULT 0,
         terminal_step TEXT, engines TEXT, derivation_cap TEXT, steps INTEGER NOT NULL DEFAULT 0, chain TEXT, calibrations TEXT)`]) st.db.exec(q);
    const extraction = { readingOf: () => null, unitsOf: () => ({ units: [], state: null }), capturesReadFor: () => [],
                         onReading: () => ({ ok: true }) };
    const content = contentOf(host, { record, membership, provenance: prov, extraction });
    content.migrate();
    realContent = content;
    const connections = connectionsOf(host, unstated({ record, membership, promotion, content, extraction, capture: {} }));
    /* connections' entities: the one instance over this storage, which connections made (K61) */
    const entities = entitiesOf(host);
    entities.migrate();
    connections.migrate();
    inquiryOf(host, { record, membership, promotion, content, connections, entities, provenance: prov }).migrate();
  }
  /* the dated lines, the events and the duties actions reaches on this host (T33-73): their tables, as the store's boot
     migrates them. */
  for (const m of [a.events, a.lines, a.duties]) if (m && typeof m.migrate === "function") m.migrate();
  let n = 0;
  const w = {
    st, host, record, membership, promotion, prov, a, clock, reg, captures,
    /** @param {string} q @param {...unknown} x @returns {Row[]} */
    rows: (q, ...x) => st.sql.exec(q, ...x).toArray(),
    /** @param {string} q @param {...unknown} x @returns {Row | null} */
    row: (q, ...x) => st.sql.exec(q, ...x).toArray()[0] ?? null,
    /** @param {string} id @returns {string | null} */
    text: (id) => { const f = record.readFile(id, "bundle.md"); return (f && "text" in f ? f.text : undefined) ?? null; },
    /** @param {string} id @returns {FrontMap | null} */
    fm: (id) => { const t = w.text(id); return t ? parseFrontmatter(t).data : null; },
    /** A promotion of `id` with `text` as its bundle.md, by `author` (default a member).
     *  @param {string} id @param {string} text @param {PromoteOpts} [opts] @returns {PromoteAnswer} */
    promote(id, text, { author = V(ALICE), extra = {}, files = [], register = [] } = {}) {
      const head = record.head(id);
      return promotion.promote({ bundleId: id, base: head ? head.bundleSha : null, snapKey: `k${++n}`, author,
        files: [{ path: "bundle.md", text }, ...files], meta: { object_type: text.includes("object_type: action") ? "action" : "information" },
        register, ...extra });
    },
    /** An action created by a member; throws when refused.
     *  @param {string} id @param {string[]} [lines] @param {ActionOpts} [opts] @returns {PromoteAnswer} */
    action(id, lines = [], opts = {}) {
      const r = w.promote(id, actionMd(id, [...CP, "action_kind: records_request", ...lines], opts), opts);
      if (!r.ok) throw new Error(`fixture action refused: ${JSON.stringify(r).slice(0, 500)}`);
      return r;
    },
    /** An information bundle registering one capture of its own; answers the capture's sha.
     *  @param {string} id @param {string} [words] @returns {string} */
    doc(id, words = `the text of ${id}`) {
      const s = sha(words);
      const text = ["---", `id: ${id}`, "object_type: information", `title: ${id}`, "current_state: collected",
                    'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', "---", "", "A document.", ""].join("\n");
      const r = w.promote(id, text, { files: [{ path: `snapshots/${id}.txt`, text: words }],
        register: [{ sha256: s, path: `snapshots/${id}.txt`, encoding: "utf8", bytes: Buffer.byteLength(words) }] });
      if (!r.ok) throw new Error(`fixture doc refused: ${JSON.stringify(r).slice(0, 400)}`);
      captures.set(id, s);
      return s;
    },
    /** @param {string} id @param {number} [nowMs] @param {string | null} [viewer] */
    decorate: (id, nowMs = clock.ms, viewer = null) =>
      present(reg.decorations[0], "fn").fn({ bundle_id: id, object_type: "action" }, { nowMs, viewer }),
  };
  return w;
}

/* R8 (T45; K2781 (4)): a breach action rests on a live determination noncompliant for at least one standard it names.
   A stand-in's outcomes in conformance R9's shape. */
export const STD = "STD-2026-0001-standard";
export const NONCOMPLIANT = Object.freeze([{ standard: STD, outcome: "noncompliant" }]);
export const COMPLIANT = Object.freeze([{ standard: STD, outcome: "compliant" }]);
/** A determination as conformance's determine act leaves it, read back by the real `determinationRead`: its row, its
 *  standard's outcome (the standard held, so a viewer who sees the project sees it, conformance R24), and its CONF-
 *  document; `outcome` per standard.
 *  @param {DeterminationWorld} w @param {string} D @param {string} project
 *  @param {{outcome?: string, author?: string}} [opts] @returns {void} */
export function realDetermination(w, D, project, { outcome = "noncompliant", author = V(ALICE) } = {}) {
  if (!w.record.head(STD)) {
    const r = w.promote(STD, ["---", `id: ${STD}`, "object_type: standard", `title: ${STD}`, "current_state: held",
      'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', "---", "", "s", ""].join("\n"), { extra: { replay: true } });
    if (!r.ok) throw new Error(`fixture standard refused: ${JSON.stringify(r).slice(0, 300)}`);
  }
  w.st.sql.exec(`INSERT INTO determinations (determination_id, project_id, act_id, act_minted, act_description, act_role,
    act_body, act_at, act_evidence, author, at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    D, project, "ACT-2026-0001", 1, "the act", "Town Clerk", "Town of Port Ellery", "2026-09-01", "[]", author, "2026-09-02T00:00:00Z");
  w.st.sql.exec(`INSERT INTO determination_standards (determination_id, ord, standard_id, outcome, in_force, in_force_why)
    VALUES (?,?,?,?,?,?)`, D, 0, STD, outcome, "in_force", "the test's standard");
  const r = w.promote(D, ["---", `id: ${D}`, "object_type: determination", `title: ${D}`, "current_state: recorded",
    'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', "---", "", "d", ""].join("\n"), { extra: { replay: true } });
  if (!r.ok) throw new Error(`fixture determination refused: ${JSON.stringify(r).slice(0, 300)}`);
}

/** The codes another module mints, read from the rows `action-grammar` holds for them (its R9): each row's `where` names the
 *  module and function that mint the code, so a test names those codes through the declaration, not a list of its own.
 *  @param {string} dir @returns {Readonly<{[code: string]: string}>} */
export function mintedIn(dir) {
  /** @type {{[code: string]: string}} */
  const out = {};
  /** @type {unknown[]} the grammar's exports, each read as it is */
  const values = Object.values(grammar);
  for (const v of values) {
    if (!v || typeof v !== "object" || Array.isArray(v)) continue;
    /** @type {[string, unknown][]} the rows, each read as it is */
    const rows = Object.entries(v);
    for (const [code, row] of rows)
      if (row && typeof row === "object" && "where" in row && typeof row.where === "string" && row.where.startsWith(`src/${dir}/`)) out[code] = code;
  }
  return Object.freeze(out);
}
