/* escalation's tables (requirements: `build/requirements/escalation.md`, R18, R20, R21, R27). An escalation is a
 * record document of its own type (R21): its bundle, history and manifest are record-core's, and its document's log is
 * the record of every act on it. Five tables are that document's projections, written by the module's registered
 * promotion projection in the promotion's own transaction, so a read never parses the log. Every such row names the
 * escalation it is about (and an attachment the action it attaches). The sixth, `escalation_declines_to_open`, holds
 * R27's declines to escalate, which belong to a determination and to no escalation: written by the act alone, inserted
 * and never updated (R18). Every table is declared to record-core's purge (K23). No row stores a significance,
 * severity, priority, urgency or score (R19). */

/** @import { SqlHandle } from "../record-core/index.mjs" */

/** A table's declaration to record-core's purge (its R21, R46): its name and the columns keying a row to a bundle.
 *  @typedef {Readonly<{ name: string, keys: readonly string[] }>} EscalationTable */

/** R18, R20, R21, R27: the tables' statements, run by `migrateEscalation`. @type {string} */
export const ESCALATION_SCHEMA = `
-- One row per escalation: what it pursues and where it stands. Rewritten from the document at each promotion.
CREATE TABLE IF NOT EXISTS escalations (
  escalation_id    TEXT PRIMARY KEY,
  project_id       TEXT NOT NULL,
  determination_id TEXT NOT NULL,
  act_id           TEXT,
  standards_json   TEXT NOT NULL,
  state            TEXT NOT NULL,
  stage            INTEGER NOT NULL,
  stage_since      TEXT NOT NULL,
  state_since      TEXT NOT NULL,
  opened_by        TEXT NOT NULL,
  opened_at        TEXT NOT NULL,
  opened_reason    TEXT,
  log_len          INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS escalations_determination ON escalations(determination_id, state);
CREATE INDEX IF NOT EXISTS escalations_state ON escalations(state, escalation_id);
-- R13, R14, R15, R18: every stage move (open, advance), suspension, resumption and end, in order. Appended only.
CREATE TABLE IF NOT EXISTS escalation_moves (
  escalation_id  TEXT NOT NULL,
  seq            INTEGER NOT NULL,
  kind           TEXT NOT NULL,
  from_stage     INTEGER,
  to_stage       INTEGER,
  reason         TEXT,
  trigger_json   TEXT,
  author         TEXT NOT NULL,
  at             TEXT NOT NULL,
  PRIMARY KEY (escalation_id, seq)
);
-- R10: a member's reading of a response. Appended only; the latest is in force.
CREATE TABLE IF NOT EXISTS escalation_evaluations (
  escalation_id    TEXT NOT NULL,
  seq              INTEGER NOT NULL,
  reading          TEXT NOT NULL,
  response_action  TEXT,
  response_ord     INTEGER,
  reason           TEXT NOT NULL,
  author           TEXT NOT NULL,
  at               TEXT NOT NULL,
  PRIMARY KEY (escalation_id, seq)
);
-- R9, R12: an action attached to one escalation at one stage, with stage 7's purpose and standards.
CREATE TABLE IF NOT EXISTS escalation_attachments (
  action_id       TEXT PRIMARY KEY,
  escalation_id   TEXT NOT NULL,
  seq             INTEGER NOT NULL,
  stage           INTEGER NOT NULL,
  purpose         TEXT,
  standards_json  TEXT,
  reason          TEXT,
  author          TEXT NOT NULL,
  at              TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS escalation_attachments_escalation ON escalation_attachments(escalation_id, seq);
-- R13: a member's choice not to advance along a proposed edge now, with a reason. Appended only.
CREATE TABLE IF NOT EXISTS escalation_declines (
  escalation_id  TEXT NOT NULL,
  seq            INTEGER NOT NULL,
  from_stage     INTEGER NOT NULL,
  to_stage       INTEGER NOT NULL,
  reason         TEXT NOT NULL,
  author         TEXT NOT NULL,
  at             TEXT NOT NULL,
  PRIMARY KEY (escalation_id, seq)
);
-- R27: a member's decline to escalate a determination, with a reason. Appended only; never updated. seq is its place
-- among the determination's declines; escalations_before the number of the determination's escalations opened before
-- it, which places it exactly among the openings (R28).
CREATE TABLE IF NOT EXISTS escalation_declines_to_open (
  determination_id   TEXT NOT NULL,
  seq                INTEGER NOT NULL,
  project_id         TEXT NOT NULL,
  escalations_before INTEGER NOT NULL,
  reason             TEXT NOT NULL,
  author             TEXT NOT NULL,
  at                 TEXT NOT NULL,
  PRIMARY KEY (determination_id, seq)
);
`;

/** R20 (K23): the tables, as record-core's `declarePurge` takes them. A single-bundle purge of an escalation clears its
 *  rows; the whole-store form clears every row. @type {readonly EscalationTable[]} */
export const ESCALATION_TABLES = Object.freeze([
  { name: "escalations", keys: ["escalation_id"] },
  { name: "escalation_moves", keys: ["escalation_id"] },
  { name: "escalation_evaluations", keys: ["escalation_id"] },
  { name: "escalation_attachments", keys: ["escalation_id", "action_id"] },
  { name: "escalation_declines", keys: ["escalation_id"] },
  { name: "escalation_declines_to_open", keys: ["determination_id"] },
]);

/* The columns added after a store was first written (R1's opening reason, R9's attachment reason; DEC-88, DEC-89):
   nullable, so a row written before them reads none. */
/** @type {readonly (readonly [string, string, string])[]} */
const ADDITIVE_COLUMNS = Object.freeze([["escalations", "opened_reason", "TEXT"], ["escalation_attachments", "reason", "TEXT"]]);

/** Creates this module's tables, and adds the columns added after a store was first written, to a table created
 *  before them; safe to run again.
 *  @param {SqlHandle} sql the store's SQL @returns {void} */
export function migrateEscalation(sql) {
  const bare = ESCALATION_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const s of bare.split(";").map((x) => x.trim()).filter(Boolean)) sql.exec(s);
  /* Guarded on what the table holds, so a second run changes nothing. */
  for (const [table, column, type] of ADDITIVE_COLUMNS)
    if (![...sql.exec(`PRAGMA table_info(${table})`)].some((c) => c.name === column))
      sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
}
