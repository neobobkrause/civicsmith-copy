/* calculations' tables (requirements: `build/requirements/calculations.md`, R29). Each is declared explicitly to
 * record-core (`declareTable`, its R21): tables, bindings, ingests, calculations, their inputs and results, draws,
 * frozen sets, frozen uses and spot-check visits export `yes`; the machine's pattern definitions, results, gates and switches export
 * `admin-only`. Every row naming a project is keyed to it for purge; a table and what is made from it are keyed to its
 * source's bundle (a frozen uses table to its project).
 * Rows are appended and never rewritten, except a calculation's `recompute_status`, `accepted_*` and its latest
 * results, each change of which is appended to `calc_recomputes` (a version chain). */

/** @import { SqlHandle } from "../record-core/index.mjs" */

/**
 * R29: one of this module's table declarations, as record-core's `declareTable` takes it.
 * @typedef {Object} CalcTableDecl
 * @property {string} name
 * @property {"clear"} purge
 * @property {"none"} expunge
 * @property {"stored"} derive
 * @property {boolean} version_chain
 * @property {"yes" | "never" | "admin-only"} export
 * @property {"source" | "bundle" | "group"} sight
 * @property {string[]} keys
 */
/** What a declaration states beside its name and the classes every one shares.
 *  @typedef {{ export: "yes" | "never" | "admin-only", sight: "source" | "bundle" | "group", keys: string[], version_chain?: boolean }} DeclExtra */

/** R29: the tables' SQL, each statement ended by `;`. @type {string} */
export const CALCULATIONS_SCHEMA = `
-- R1–R3: one row per declared table, keyed by its canonical bytes' sha256 (no id prefix). bundle_id is the source
-- capture's bundle, whose sight the table takes.
CREATE TABLE IF NOT EXISTS calc_tables (
  sha           TEXT PRIMARY KEY,
  bundle_id     TEXT,
  source_json   TEXT NOT NULL,
  schema_json   TEXT NOT NULL,
  header_json   TEXT NOT NULL,
  roles_json    TEXT,
  vintage_key   TEXT,
  vintage_json  TEXT,
  superseded_by TEXT,
  rows          INTEGER NOT NULL,
  bytes         INTEGER NOT NULL,
  undetermined_json TEXT NOT NULL,
  undetermined_count INTEGER NOT NULL,
  declared_by   TEXT NOT NULL,
  declared_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS calc_tables_vintage ON calc_tables(vintage_key, sha);
-- R1: the canonical bytes again, as UTF-8 text in chunks, beside the evidence store's copy, so a read asked
-- synchronously (people's roster source, R20) has the rows at hand; the evidence store's bytes are the record's copy.
CREATE TABLE IF NOT EXISTS calc_table_bytes (
  sha           TEXT NOT NULL,
  seq           INTEGER NOT NULL,
  bundle_id     TEXT,
  chunk         TEXT NOT NULL,
  PRIMARY KEY (sha, seq)
);
-- R14: a member's adoption of a table's money roles.
CREATE TABLE IF NOT EXISTS calc_bindings (
  binding_key   TEXT PRIMARY KEY,
  table_sha     TEXT NOT NULL,
  bundle_id     TEXT,
  roles_json    TEXT NOT NULL,
  adopted_by    TEXT NOT NULL,
  adopted_at    TEXT NOT NULL
);
-- R14: each ingest a member asked for, with what was written and what was not.
CREATE TABLE IF NOT EXISTS calc_ingests (
  ingest_key    TEXT PRIMARY KEY,
  binding_key   TEXT NOT NULL,
  bundle_id     TEXT,
  rows_json     TEXT NOT NULL,
  reason        TEXT,
  written_json  TEXT NOT NULL,
  not_written_json TEXT NOT NULL,
  asked_by      TEXT NOT NULL,
  at            TEXT NOT NULL
);
-- R14 (G45): the pieces of a value of calc_ingests that passes INGEST_INLINE_MAX, in chunks of at most 256 Ki characters;
-- the column then holds the marker {parts, bytes, count}. kind is rows, written or not_written.
CREATE TABLE IF NOT EXISTS calc_ingest_parts (
  ingest_key    TEXT NOT NULL,
  kind          TEXT NOT NULL,
  seq           INTEGER NOT NULL,
  bundle_id     TEXT,
  chunk         TEXT NOT NULL,
  PRIMARY KEY (ingest_key, kind, seq)
);
-- R4–R11: one row per calculation.
CREATE TABLE IF NOT EXISTS calculations (
  calc_id       TEXT PRIMARY KEY,
  project       TEXT,
  question      TEXT NOT NULL,
  terms_json    TEXT,
  period_json   TEXT NOT NULL,
  kind          TEXT NOT NULL,
  recipe_json   TEXT NOT NULL,
  inputs_json   TEXT NOT NULL,
  threshold_json TEXT,
  method_version TEXT NOT NULL,
  method_note   TEXT,
  evidences_json TEXT,
  result_key    TEXT NOT NULL,
  results_json  TEXT NOT NULL,
  computed_at   TEXT NOT NULL,
  recompute_status TEXT NOT NULL,
  recompute_json TEXT,
  accepted_by   TEXT,
  accepted_at   TEXT,
  created_by    TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  -- R9: each input's SHA-256 of its canonical bytes, by name, as the result key was computed over them (T34; null on
  -- a calculation created before)
  input_shas_json TEXT
);
-- R11, R19: what each calculation names, for the change notices and the occurrence evidence.
CREATE TABLE IF NOT EXISTS calc_inputs (
  calc_id       TEXT NOT NULL,
  project       TEXT,
  input_name    TEXT NOT NULL,
  input_kind    TEXT NOT NULL,
  ref           TEXT NOT NULL,
  -- R9 (G41): a figure input's engine mark as the create made it: JSON null (no engine) or {name, version}; SQL NULL on a
  -- row stored before, made and written at the next read
  engine_json   TEXT,
  PRIMARY KEY (calc_id, input_name, ref)
);
CREATE INDEX IF NOT EXISTS calc_inputs_ref ON calc_inputs(ref, calc_id);
-- R8, R11: every recompute and every staling, appended.
CREATE TABLE IF NOT EXISTS calc_recomputes (
  calc_id       TEXT NOT NULL,
  project       TEXT,
  seq           INTEGER NOT NULL,
  status        TEXT NOT NULL,
  result_key    TEXT,
  detail_json   TEXT,
  at            TEXT NOT NULL,
  PRIMARY KEY (calc_id, seq)
);
-- R18: a recorded draw, keyed by sha256 of its set, seed, size and method.
CREATE TABLE IF NOT EXISTS calc_draws (
  draw_key      TEXT PRIMARY KEY,
  project       TEXT,
  set_kind      TEXT NOT NULL,
  set_sha       TEXT NOT NULL,
  frame_hash    TEXT NOT NULL,
  frame_size    INTEGER NOT NULL,
  n             INTEGER NOT NULL,
  seed          TEXT NOT NULL,
  method        TEXT NOT NULL,
  sample_json   TEXT NOT NULL,
  drawn_by      TEXT NOT NULL,
  drawn_at      TEXT NOT NULL,
  -- R18 (T36): the words each drawn item is judged by when members visit it, or null
  question      TEXT
);
-- R38 (T36): a member's visit to one drawn item, appended and never changed or removed: the testimony (a provenance
-- capture, authored by the visitor) tied to the item, its finding against the draw's question, and its exhibits.
CREATE TABLE IF NOT EXISTS calc_visits (
  draw_key      TEXT NOT NULL,
  seq           INTEGER NOT NULL,
  project       TEXT,
  item          TEXT NOT NULL,
  testimony     TEXT NOT NULL,
  finding       TEXT NOT NULL,
  exhibits_json TEXT NOT NULL,
  visitor       TEXT NOT NULL,
  observed_at   TEXT,
  recorded_at   TEXT NOT NULL,
  PRIMARY KEY (draw_key, seq)
);
-- R21: a frozen record set, keyed by the sha256 of its sorted ids.
CREATE TABLE IF NOT EXISTS calc_sets (
  set_sha       TEXT PRIMARY KEY,
  project       TEXT,
  query_json    TEXT NOT NULL,
  ids_json      TEXT NOT NULL,
  n             INTEGER NOT NULL,
  frozen_by     TEXT NOT NULL,
  frozen_at     TEXT NOT NULL
);
-- R32: a frozen table of the held uses of powers: its filter, the asking member, the instant, and the events it holds
-- (its sight: every one of them, R10). Its canonical bytes are a calc_tables row keyed by the same sha.
CREATE TABLE IF NOT EXISTS calc_uses (
  sha           TEXT PRIMARY KEY,
  project       TEXT,
  filter_json   TEXT NOT NULL,
  ids_json      TEXT NOT NULL,
  n             INTEGER NOT NULL,
  frozen_by     TEXT NOT NULL,
  frozen_at     TEXT NOT NULL
);
-- R22, R23: the machine's patterns, their results, their gates and their switches.
CREATE TABLE IF NOT EXISTS calc_pattern_results (
  result_key    TEXT PRIMARY KEY,
  pattern       TEXT NOT NULL,
  version       INTEGER NOT NULL,
  subject       TEXT,
  value_json    TEXT NOT NULL,
  denominator_json TEXT NOT NULL,
  derivation_json TEXT NOT NULL,
  rests_on_json TEXT NOT NULL,
  told          INTEGER NOT NULL DEFAULT 0,
  at            TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS calc_pattern_results_pattern ON calc_pattern_results(pattern, version, result_key);
CREATE TABLE IF NOT EXISTS calc_pattern_runs (
  pattern       TEXT NOT NULL,
  version       INTEGER NOT NULL,
  seq           INTEGER NOT NULL,
  evaluated     INTEGER NOT NULL,
  denominator_json TEXT NOT NULL,
  at            TEXT NOT NULL,
  PRIMARY KEY (pattern, version, seq)
);
CREATE TABLE IF NOT EXISTS calc_pattern_gates (
  pattern       TEXT NOT NULL,
  version       INTEGER NOT NULL,
  seq           INTEGER NOT NULL,
  gold_set      TEXT NOT NULL,
  false_alarm_rate TEXT NOT NULL,
  recorded_by   TEXT NOT NULL,
  at            TEXT NOT NULL,
  PRIMARY KEY (pattern, version, seq)
);
CREATE TABLE IF NOT EXISTS calc_pattern_switches (
  pattern       TEXT NOT NULL,
  project       TEXT NOT NULL,
  seq           INTEGER NOT NULL,
  on_state      INTEGER NOT NULL,
  switched_by   TEXT NOT NULL,
  at            TEXT NOT NULL,
  PRIMARY KEY (pattern, project, seq)
);
CREATE TABLE IF NOT EXISTS calc_pattern_cursor (
  slot          TEXT PRIMARY KEY,
  next_index    INTEGER NOT NULL
);
`;

/** @param {string} name @param {DeclExtra} extra @returns {Readonly<CalcTableDecl>} */
const cls = (name, extra) => Object.freeze({ name, purge: "clear", expunge: "none", derive: "stored",
  version_chain: false, ...extra });

/** R29: the declarations, as record-core's `declareTable` takes them. @type {ReadonlyArray<Readonly<CalcTableDecl>>} */
export const CALCULATIONS_TABLES = Object.freeze([
  cls("calc_tables", { export: "yes", sight: "source", keys: ["bundle_id"] }),
  cls("calc_table_bytes", { export: "never", sight: "source", keys: ["bundle_id"] }),
  cls("calc_bindings", { export: "yes", sight: "source", keys: ["bundle_id"] }),
  cls("calc_ingests", { export: "yes", sight: "source", keys: ["bundle_id"] }),
  cls("calc_ingest_parts", { export: "yes", sight: "source", keys: ["bundle_id"] }),
  cls("calculations", { export: "yes", sight: "bundle", keys: ["project"] }),
  cls("calc_inputs", { export: "yes", sight: "bundle", keys: ["project"] }),
  cls("calc_recomputes", { export: "yes", sight: "bundle", keys: ["project"], version_chain: true }),
  cls("calc_draws", { export: "yes", sight: "bundle", keys: ["project"] }),
  cls("calc_visits", { export: "yes", sight: "bundle", keys: ["project"] }),
  cls("calc_sets", { export: "yes", sight: "bundle", keys: ["project"] }),
  cls("calc_uses", { export: "yes", sight: "bundle", keys: ["project"] }),
  cls("calc_pattern_results", { export: "admin-only", sight: "group", keys: [] }),
  cls("calc_pattern_runs", { export: "admin-only", sight: "group", keys: [], version_chain: true }),
  cls("calc_pattern_gates", { export: "admin-only", sight: "group", keys: [], version_chain: true }),
  cls("calc_pattern_switches", { export: "admin-only", sight: "bundle", keys: ["project"], version_chain: true }),
  cls("calc_pattern_cursor", { export: "never", sight: "group", keys: [] }),
]);

/* Columns added to a table after it was first made: [table, column, declaration]. */
/** @type {ReadonlyArray<readonly [string, string, string]>} */
const ADDED = Object.freeze([["calculations", "input_shas_json", "TEXT"], ["calc_draws", "question", "TEXT"], ["calc_inputs", "engine_json", "TEXT"],
  /* G55: an ingest over INGEST_INLINE_ROWS runs in slices; a row stored before has none of these and reads as done (R-OLD) */
  ["calc_ingests", "state", "TEXT"], ["calc_ingests", "next_row", "INTEGER"], ["calc_ingests", "attempts", "INTEGER"],
  ["calc_ingests", "rows_total", "INTEGER"], ["calc_ingests", "written_count", "INTEGER"], ["calc_ingests", "not_written_count", "INTEGER"],
  ["calc_ingests", "table_sha", "TEXT"], ["calc_ingests", "stop_reason", "TEXT"], ["calc_ingests", "finished_at", "TEXT"]]);

/** Creates the tables where absent, and adds a column added since a table was made. Idempotent.
 *  @param {SqlHandle} sql the store's SQL handle @returns {void} */
export function migrateCalculations(sql) {
  const bare = CALCULATIONS_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const s of bare.split(";").map((x) => x.trim()).filter(Boolean)) sql.exec(s);
  for (const [table, column, decl] of ADDED) {
    const have = [...sql.exec(`PRAGMA table_info(${table})`)].map((r) => r.name);
    if (have.length && !have.includes(column)) sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
  }
}
