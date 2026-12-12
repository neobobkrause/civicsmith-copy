/* query-language's tests run the compiled statements against a real SQLite (node:sqlite, FTS5) holding the
   tables the statements name, each with the columns its owner's read contract states (record-core R37's
   `bundles` (its `project` included, N426: membership's gate fences by it) and `bundles_fts`, membership's `members`,
   `project_participants` and `project_sight` (its R120; R85's index, which the gate reads since D54), content R45,
   extraction's `capture_text` and its index, entities' `resolutions`, inquiry's `inquiry_basis`, basis-versions'
   `inquiry_basis_version_legs`, provenance's `register`, extraction's `readings`, the `observation_log`).
   The module holds no database: every test compiles a plan at the interface and runs what it returns.
   `world({projection: {table, key}})` holds the projection in a relation of its own (R25, N106): retrieval R2's
   columns, `fm_json` and `fts_id` there, keyed by bundle, and none of them on `bundles`, so a statement that reads
   one off `bundles` fails; every compile of that world is given the relation. `world({fields: {<field>: {table,
   key, col}}})` likewise holds each named field's column in its own table (R26), under the name `col`, and nowhere
   else. Every database refuses a compound SELECT of more than five terms, the ceiling workerd imposes (measured,
   2026-07-25), so a statement that would fail on the plane fails here. */
import { DatabaseSync } from "node:sqlite";
import { compile, FIELDS, PROVENANCE_COLS, FTS_COLUMNS } from "../../../src/query.mjs";
/** @import { CompileArgs, FieldRelation, MeaningOptions, Plan, Relation, Statement } from "../../../src/query.mjs" */

/** A value a test writes into a column or binds to a `?`: the store's own values, and a flag or nothing, which `bind`
 *  turns into one, and bytes as `membership`'s `SqlValue` hands them. @typedef {string | number | bigint | boolean | null | undefined | Uint8Array | ArrayBuffer} Cell */
/** A bundle as a test writes it: its type, its indexed text, its frontmatter (`fm`), and any further column's value, by
 *  the column's name.
 *  @typedef {{type?: string, title?: string, body?: string, meta?: string, locator?: string, authority?: string,
 *    fm?: object | null, [column: string]: Cell | object}} BundleOpts */
/** A statement as `all` runs it: a plan's, or one a test writes. @typedef {{sql: string, args: ReadonlyArray<Cell>}} RunnableStatement */
/** A shape of a plan's `statements`. @typedef {"page" | "count" | "ids" | "snapshot" | "facets" | "facetScan" | "meaning"} Shape */
/** What `run` answers: the plan, and the rows its shape read, or null where the shape answered no statement.
 *  @typedef {{plan: Plan, rows: ReadonlyArray<Readonly<Record<string, unknown>>> | null}} Ran */
/**
 * A database holding the tables the statements name, and the means to fill it and to run a plan's statements on it.
 * @typedef {Object} World
 * @property {DatabaseSync} db
 * @property {(id: string, opts?: BundleOpts) => string} bundle a bundle's rows; answers its id
 * @property {(id: string, text?: {title?: string, body?: string, meta?: string}) => void} revise
 * @property {(id: string, role?: string, status?: string) => void} member
 * @property {(project: string, member: string, state?: string) => void} participate
 * @property {(project: string, setting: string) => void} sight
 * @property {(table: string, row: Readonly<Record<string, Cell>>) => void} insert
 * @property {(stmt: RunnableStatement) => ReadonlyArray<Readonly<Record<string, unknown>>>} all
 * @property {(opts: CompileArgs, shape?: Shape, arg?: MeaningOptions) => Ran} run
 * @property {(opts: CompileArgs) => unknown[]} ids each page hit's `bundle_id`, in order
 */
/** The relations a world holds apart from `bundles` (R25, R26).
 *  @typedef {{projection?: Relation | null, fields?: Readonly<Record<string, FieldRelation>> | null}} WorldOpts */

/** A value as SQLite stores it: a flag as 1 or 0, nothing as NULL, an ArrayBuffer as its bytes; a frontmatter object is not a column's value.
 *  @param {Cell | object} v @returns {string | number | bigint | null | Uint8Array} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v instanceof ArrayBuffer) return new Uint8Array(v);
  if (v === null || typeof v !== "object" || v instanceof Uint8Array) return v;
  throw new TypeError("Provided value cannot be bound to SQLite parameter.");
};

/* retrieval R2's projection columns (its R61 moves them, with `fts_id`, off `bundles`). */
/** @type {ReadonlyArray<string>} */
export const PROJECTION_COLS = ["schema_id", "produced_mode", "capability_tier", "source_locator", "source_authority",
  "source_retrieved", "source_status", "content_hash", "monitor_enabled", "monitor_frequency", "monitor_last_checked",
  "annotations_open", "reeval_flag", "reeval_since", "reeval_source", "fm_json", "action_kind", "action_risk_tier",
  "action_counterparty_state", "action_resolution", "action_clock_next", "action_clock_overdue"];

/* workerd's measured ceiling on the terms of one compound SELECT. */
/** @type {number} */
export const WORKERD_COMPOUND_SELECT = 5;

/* The plane's bound on the variables one statement may bind (D-36, about 100; the `ids` arm met it at 5,000 ids, K3872).
   Every database here refuses a statement that binds more, so a statement that would fail on the plane fails here. */
/** @type {number} */
export const PLANE_VARIABLE_CEILING = 100;

/** @param {WorldOpts} [opts] @returns {World} */
export function world({ projection = null, fields = null } = {}) {
  /* The four options the host's description states, each at its default, and the limits (workerd's, the plane's). */
  const opening = { open: true, readOnly: false, enableForeignKeyConstraints: true, enableDoubleQuotedStringLiterals: false, limits: { compoundSelect: WORKERD_COMPOUND_SELECT, variableNumber: PLANE_VARIABLE_CEILING } };
  const db = new DatabaseSync(":memory:", opening);
  const P = projection;
  /* R26: each named field's registry column, held in its own table and on neither `bundles` nor the projection. */
  /** @type {Map<string, FieldRelation>} */
  const F = new Map([]);
  for (const [name, r] of fields ? Object.entries(fields) : []) {
    const field = FIELDS[name];
    if (field === undefined) throw new TypeError("Cannot read properties of undefined (reading 'col')");
    F.set(field.col, r);
  }
  /* A T33 field (`rel`, R29) is its owner's and is on no table here unless a relation names it. */
  const cols = [...new Set([...PROVENANCE_COLS, ...Object.values(FIELDS).filter((f) => !f.rel || F.has(f.col)).map((f) => f.col)])]
    .filter((c) => c !== "bundle_id");
  /** @param {string} c */
  const decl = (c) => `${c} ${["annotations_open", "reeval_flag", "monitor_enabled", "inquiry_basis_count",
    "action_risk_tier", "action_clock_overdue", "fts_id"].includes(c) ? "INTEGER" : "TEXT"}`;
  /** @param {string} c */
  const onProj = (c) => !!P && !F.has(c) && (c === "fts_id" || PROJECTION_COLS.includes(c));
  const all = ["fts_id", "fm_json", ...cols];
  /* record-core R37's `project` (N426): the project a bundle belongs to, empty or NULL for none. */
  db.exec(`CREATE TABLE bundles (bundle_id TEXT PRIMARY KEY, project TEXT, ${all.filter((c) => !onProj(c) && !F.has(c)).map(decl).join(", ")})`);
  if (P) db.exec(`CREATE TABLE ${P.table} (${P.key} TEXT PRIMARY KEY, ${all.filter(onProj).map(decl).join(", ")})`);
  /** @type {Map<string, {key: string, cols: [string, string][]}>} */
  const tables = new Map([]);
  for (const [c, r] of F) tables.set(r.table, { key: r.key, cols: [...(tables.get(r.table)?.cols || []), [c, r.col]] });
  for (const [t, { key, cols: tc }] of tables)
    db.exec(`CREATE TABLE ${t} (${key} TEXT PRIMARY KEY, ${tc.map(([c, col]) => decl(c).replace(c, col)).join(", ")})`);
  db.exec(`CREATE VIRTUAL TABLE bundles_fts USING fts5(${FTS_COLUMNS.join(", ")}, tokenize='unicode61')`);
  db.exec(`CREATE TABLE members (member_id TEXT PRIMARY KEY, role TEXT, status TEXT);
    CREATE TABLE project_participants (project_id TEXT, member_id TEXT, state TEXT);
    CREATE TABLE project_sight (project_id TEXT PRIMARY KEY,
      setting TEXT NOT NULL CHECK (setting IN ('discoverable','hidden')));
    CREATE TABLE content (content_id TEXT PRIMARY KEY, capture_sha TEXT, bundle_id TEXT, extent_kind TEXT, extent TEXT,
      ref TEXT, chain TEXT, derivation_cap TEXT, page_count INTEGER, minted_by TEXT, at TEXT, stale INTEGER DEFAULT 0,
      cited_as TEXT NOT NULL DEFAULT 'text', chain_kind TEXT);
    CREATE TABLE inquiry_basis (bundle_id TEXT, ord INTEGER, target_id TEXT, target_type TEXT, role TEXT, grade TEXT,
      grade_axis TEXT, grade_source TEXT, ground TEXT, note TEXT, at TEXT, content_id TEXT, PRIMARY KEY (bundle_id, ord));
    CREATE TABLE inquiry_basis_version_legs (bundle_id TEXT, version INTEGER, ord INTEGER, content_id TEXT);
    CREATE TABLE resolutions (bundle_id TEXT, capture_sha TEXT, ref TEXT, entity_id TEXT, grade TEXT, method TEXT,
      basis TEXT, established TEXT, raised_from TEXT, resolved_by TEXT, at TEXT);
    CREATE TABLE capture_text (capture_sha TEXT NOT NULL, bundle_id TEXT NOT NULL, extent_kind TEXT NOT NULL,
      extent TEXT NOT NULL, ref TEXT NOT NULL, seq INTEGER NOT NULL, text TEXT NOT NULL,
      truncated INTEGER NOT NULL DEFAULT 0, chain_kind TEXT NOT NULL, PRIMARY KEY (capture_sha, extent_kind, extent));
    CREATE VIRTUAL TABLE capture_text_fts USING fts5(text, content='capture_text', content_rowid='rowid',
      tokenize='unicode61');
    CREATE TRIGGER capture_text_ai AFTER INSERT ON capture_text BEGIN
      INSERT INTO capture_text_fts(rowid, text) VALUES (new.rowid, new.text); END;
    CREATE TABLE register (capture_sha TEXT, bundle_id TEXT, registered TEXT);
    CREATE TABLE readings (capture_sha TEXT);
    CREATE TABLE observation_log (seq INTEGER PRIMARY KEY, level TEXT, subject_kind TEXT, authority_kind TEXT,
      subject TEXT, state TEXT, condition TEXT, detail TEXT, bound INTEGER);`);
  let fid = 0;
  /** @type {World} */
  const w = {
    db,
    /* A bundle: its projection row and its text-index row (the fts rowid is the row's `fts_id`). */
    bundle(id, { type = "information", title = "", body = "", meta = "", locator = "", authority = "", fm = null,
                 ...rest } = {}) {
      fid += 1;
      /* the further columns written over the row as a spread would write them: in place where named, after it where not */
      const row = Object.assign({ bundle_id: id, fts_id: fid, object_type: type, title, fm_json: fm ? JSON.stringify(fm) : null,
                                  last_updated: rest.last_updated ?? `2026-01-${String(fid).padStart(2, "0")}`,
                                  source_locator: locator, source_authority: authority }, rest);
      /** @param {string} table @param {string[]} keys */
      const put = (table, keys) => db.prepare(`INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`)
        .run(...keys.map((k) => bind(row[k])));
      put("bundles", Object.keys(row).filter((k) => !onProj(k) && !F.has(k)));
      if (P) { row[P.key] = id; put(P.table, [P.key, ...Object.keys(row).filter(onProj)]); }
      for (const [t, { key, cols: tc }] of tables) {
        const held = tc.filter(([c]) => c in row);
        if (!held.length) continue;
        db.prepare(`INSERT INTO ${t} (${[key, ...held.map(([, col]) => col)].join(",")}) VALUES (${[id, ...held].map(() => "?").join(",")})`)
          .run(id, ...held.map(([c]) => bind(row[c])));
      }
      db.prepare(`INSERT INTO bundles_fts (rowid, title, body, meta, locator, authority) VALUES (?,?,?,?,?,?)`)
        .run(fid, title, body, `${id} ${meta}`, locator, authority);
      return id;
    },
    /* Replace a bundle's indexed text (a revision). */
    revise(id, { title = "", body = "", meta = "" } = {}) {
      const got = (P ? db.prepare(`SELECT fts_id FROM ${P.table} WHERE ${P.key}=?`)
                     : db.prepare(`SELECT fts_id FROM bundles WHERE bundle_id=?`)).get(id);
      if (got === undefined) throw new TypeError("Cannot read properties of undefined (reading 'fts_id')");
      const f = got.fts_id;
      if (f === undefined) throw new TypeError("Provided value cannot be bound to SQLite parameter 1.");
      db.prepare(`DELETE FROM bundles_fts WHERE rowid=?`).run(f);
      db.prepare(`INSERT INTO bundles_fts (rowid, title, body, meta, locator, authority) VALUES (?,?,?,?,?,?)`)
        .run(f, title, body, `${id} ${meta}`, "", "");
    },
    member(id, role = "member", status = "active") {
      db.prepare(`INSERT INTO members VALUES (?,?,?)`).run(id, role, status);
    },
    participate(project, member, state = "joined") {
      db.prepare(`INSERT INTO project_participants VALUES (?,?,?)`).run(project, member, state);
    },
    /* membership R85/R120: a project's visibility as its index holds it; a project the index does not hold reads
       hidden (D54: administrators see it only as participants). */
    sight(project, setting) {
      db.prepare(`INSERT INTO project_sight (project_id, setting) VALUES (?,?)
                  ON CONFLICT(project_id) DO UPDATE SET setting = excluded.setting`).run(project, setting);
    },
    insert(table, row) {
      const keys = Object.keys(row);
      db.prepare(`INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`)
        .run(...keys.map((k) => bind(row[k])));
    },
    all(stmt) { return db.prepare(stmt.sql).all(...stmt.args.map(bind)).map(/** @returns {Readonly<Record<string, unknown>>} */ (r) => ({ ...r })); },
    /* Compile and run one shape. */
    run(opts, shape = "page", arg) {
      const plan = P || fields ? compile(opts, { ...(P ? { projection: P } : {}), ...(fields ? { fields } : {}) })
                               : compile(opts);
      const s = plan.statements[shape](arg);
      if (s === null) return { plan, rows: null };
      const rows = Array.isArray(s) ? s.flatMap((x) => w.all(x)) : w.all(s);
      return { plan, rows };
    },
    ids(opts) {
      const { rows } = w.run(opts, "page");
      if (rows === null) throw new TypeError("Cannot read properties of null (reading 'map')");
      return rows.map((r) => r.bundle_id);
    },
  };
  return w;
}

/* Every statement a plan's shapes return, each shape asked in each of its modes. */
/** @param {Plan} plan */
export function everyStatement(plan) {
  /** @type {[string, Statement][]} */
  const out = [];
  const st = plan.statements;
  /** @type {ReadonlyArray<"page" | "count" | "ids" | "snapshot" | "facetScan">} */
  const single = ["page", "count", "ids", "snapshot", "facetScan"];
  for (const k of single) { const s = st[k](); if (s) out.push([k, s]); }
  for (const s of st.facets()) out.push(["facets", s]);
  for (const mode of ["rows", "count", "levels", "axis"]) { const s = st.meaning({ mode }); if (s) out.push([`meaning:${mode}`, s]); }
  return out;
}
