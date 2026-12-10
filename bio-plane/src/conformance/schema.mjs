/* conformance's tables (requirements: `build/requirements/conformance.md`, R16). Every table is APPEND-ONLY: a
 * determination is never edited (R7), a supersession is a row of its own and never an update of the one it supersedes,
 * a basis-changed flag is a notice recorded once (R10), a cause is recorded with its determination and never after
 * (R22), and a proposal is stored apart from determinations and never turned into one (R12). Each is keyed to the bundle it is about and declared to record-core's purge (K23), so a purge
 * of that bundle clears its rows. */

/** @type {string} */
export const CONFORMANCE_SCHEMA = `
-- R1, R7, R17: ONE ROW PER DETERMINATION. determination_id is the id of its
-- record object (a CONF- bundle promoted through promotion, R17). The act is
-- stored on the determination. From T33 (R25, R26) it is an event: act_id and
-- act_event are its EVT- id (an ACT- alias resolved), act_entity the actor's
-- office entity (null when none is held) and act_when the event's when as the
-- author read it, which R3 measured; act_description is empty. Before T33 an
-- act_id was minted (ACT-) by the first determination of an act and copied by
-- every later one, with its description, date and period (K171 (6)); those
-- rows stay as written, act_event null. The project is the publishing
-- project's (the one whose case editions the findings are pinned in, R2).
-- proposal_id is the comparison it drew on, when it names one (R12).
CREATE TABLE IF NOT EXISTS determinations (
  determination_id  TEXT PRIMARY KEY,
  project_id        TEXT NOT NULL,
  act_id            TEXT NOT NULL,
  act_minted        INTEGER NOT NULL DEFAULT 0,
  act_description   TEXT NOT NULL,
  act_role          TEXT NOT NULL,
  act_body          TEXT NOT NULL,
  act_at            TEXT,
  act_from          TEXT,
  act_to            TEXT,
  act_evidence      TEXT NOT NULL,
  proposal_id       TEXT,
  supersedes        TEXT,
  reason            TEXT,
  author            TEXT NOT NULL,
  at                TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS determinations_project ON determinations (project_id, determination_id);
CREATE INDEX IF NOT EXISTS determinations_act ON determinations (act_id, determination_id);
-- R3, R4: ONE ROW PER STANDARD NAMED, with the member's outcome for it (never
-- one composed across standards) and what the standard read at the act's date
-- (in_force, or undetermined with why; not_in_force is refused).
CREATE TABLE IF NOT EXISTS determination_standards (
  determination_id  TEXT NOT NULL,
  ord               INTEGER NOT NULL,
  standard_id       TEXT NOT NULL,
  outcome           TEXT NOT NULL,
  in_force          TEXT NOT NULL,
  in_force_why      TEXT,
  PRIMARY KEY (determination_id, ord)
);
-- R27 (T35): each standard's bindingness on the act's body, as standards'
-- bindsAt answered it at the act's dates (binds: true, false for a benchmark,
-- or undetermined; binds_basis its why and what it rests on), added by
-- migrateConformance's additive columns; a row written before T35 holds null.
CREATE INDEX IF NOT EXISTS determination_standards_standard ON determination_standards (standard_id, determination_id);
-- R1: THE COMPARISON, one row per row the member stated: what the standard
-- requires, what was done, the reading (aligns, diverges, open) and the content
-- ids that show it.
CREATE TABLE IF NOT EXISTS determination_rows (
  determination_id  TEXT NOT NULL,
  ord               INTEGER NOT NULL,
  standard_id       TEXT NOT NULL,
  requires          TEXT NOT NULL,
  did               TEXT NOT NULL,
  reading           TEXT NOT NULL,
  content           TEXT NOT NULL,
  PRIMARY KEY (determination_id, ord)
);
-- R29 (T35): a row whose did is a measure holds it in measure (an additive
-- column): the calculation, its result key and the result, denominator,
-- population and derivation as calculations read them at the write; did then
-- holds the measure's words.
-- R2: EACH FINDING PINNED, at the case edition and version it is published
-- in, with its frozen pair as that edition states it (publication R37).
CREATE TABLE IF NOT EXISTS determination_findings (
  determination_id  TEXT NOT NULL,
  ord               INTEGER NOT NULL,
  finding_id        TEXT NOT NULL,
  case_id           TEXT NOT NULL,
  edition           INTEGER NOT NULL,
  version_sha       TEXT,
  role              TEXT,
  frozen            TEXT,
  PRIMARY KEY (determination_id, ord)
);
CREATE INDEX IF NOT EXISTS determination_findings_finding ON determination_findings (finding_id, determination_id);
-- R2, R31, R32 (T45): each pin's kind, in additive columns: basis is
-- published (as above; null on a row written before T45), checked_held (R31:
-- case_id and edition are the held check's, check_id and checked_at the check
-- pinned, frozen null) or accepted (R32: finding_id is the imported finding
-- reference, case_id and edition the source group's case and edition,
-- source_group that group, accepted_by and accepted_at the acceptance in force
-- at the write, frozen the source edition's pair as accepted-work answered it).
-- R6: THE OPEN QUESTIONS, each sent back to an inquiry: one the author named,
-- or one opened in the same act (opened = 1), in the determination's project.
CREATE TABLE IF NOT EXISTS determination_questions (
  determination_id  TEXT NOT NULL,
  ord               INTEGER NOT NULL,
  question          TEXT NOT NULL,
  inquiry_id        TEXT NOT NULL,
  opened            INTEGER NOT NULL DEFAULT 0,
  project_id        TEXT NOT NULL,
  PRIMARY KEY (determination_id, ord)
);
-- R7: A SUPERSESSION, one row, keyed by the determination superseded, so a
-- second is refused by the key as well as by the act (DETERMINATION_SUPERSEDED, R20).
CREATE TABLE IF NOT EXISTS determination_supersessions (
  superseded        TEXT PRIMARY KEY,
  superseded_by     TEXT NOT NULL UNIQUE,
  reason            TEXT NOT NULL,
  author            TEXT NOT NULL,
  at                TEXT NOT NULL
);
-- R10: A BASIS-CHANGED NOTICE, as reevaluation told it (its R8): one row per
-- determination, kind, subject, source and since, never twice. The flag is a
-- notice: nothing in the determination changes.
CREATE TABLE IF NOT EXISTS determination_flags (
  determination_id  TEXT NOT NULL,
  kind              TEXT NOT NULL,
  subject           TEXT NOT NULL,
  source            TEXT NOT NULL,
  since             TEXT NOT NULL DEFAULT '',
  detail            TEXT,
  at                TEXT NOT NULL,
  PRIMARY KEY (determination_id, kind, subject, source, since)
);
-- R12: A COMPARISON PROPOSED, stored apart from determinations: who made it
-- (machine = 1 for machine work), the act, the standards named, the rows and
-- the questions, and never an outcome. From T35 its act is read as R25 and
-- R28 read it, and bindings (an additive column) holds R27's bindingness of
-- each standard on the act's body, read, never taken from the proposal.
CREATE TABLE IF NOT EXISTS comparison_proposals (
  proposal_id       TEXT PRIMARY KEY,
  project_id        TEXT NOT NULL,
  act               TEXT NOT NULL,
  standards         TEXT NOT NULL,
  rows              TEXT NOT NULL,
  questions         TEXT NOT NULL,
  proposer          TEXT,
  machine           INTEGER NOT NULL DEFAULT 0,
  at                TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS comparison_proposals_project ON comparison_proposals (project_id, proposal_id);
-- R22 (N345): THE CAUSE, when the member states one with evidence they may
-- see: one row per determination, its statement and the evidence's content
-- ids. A determination with no row reads "cause not established".
CREATE TABLE IF NOT EXISTS determination_causes (
  determination_id  TEXT PRIMARY KEY,
  statement         TEXT NOT NULL,
  evidence          TEXT NOT NULL,
  author            TEXT NOT NULL,
  at                TEXT NOT NULL
);
-- R12 (N345): THE CONTRADICTION INQUIRY A COMPARISON CAME FROM, one row per
-- proposal that names one (inquiry R48), with the candidate it took up.
CREATE TABLE IF NOT EXISTS comparison_proposal_contradictions (
  proposal_id       TEXT PRIMARY KEY,
  inquiry_id        TEXT NOT NULL,
  candidate         TEXT NOT NULL,
  at                TEXT NOT NULL
);
-- R36 (T45): A CURE LINK, appended by a member: the curing determination
-- (cure_id) of determination_id's noncompliant outcome for standard_id, with
-- who recorded it, when and the member's optional reason. Never edited; its
-- ending is a row of its own (determination_cure_ends). At most one link per
-- determination and standard stands at a time (CURE_LINKED, R36).
CREATE TABLE IF NOT EXISTS determination_cures (
  link_id           TEXT PRIMARY KEY,
  determination_id  TEXT NOT NULL,
  standard_id       TEXT NOT NULL,
  cure_id           TEXT NOT NULL,
  reason            TEXT,
  by                TEXT NOT NULL,
  at                TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS determination_cures_target ON determination_cures (determination_id, standard_id, link_id);
CREATE INDEX IF NOT EXISTS determination_cures_cure ON determination_cures (cure_id, link_id);
-- R36 (T45): A CURE LINK ENDED (cureUnlink), one row per link, its reason.
CREATE TABLE IF NOT EXISTS determination_cure_ends (
  link_id           TEXT PRIMARY KEY,
  determination_id  TEXT NOT NULL,
  cure_id           TEXT NOT NULL,
  reason            TEXT NOT NULL,
  by                TEXT NOT NULL,
  at                TEXT NOT NULL
);
-- R12: THE PROPOSAL RECORDS THAT A DETERMINATION DREW ON IT, one row each.
CREATE TABLE IF NOT EXISTS comparison_proposal_uses (
  proposal_id       TEXT NOT NULL,
  determination_id  TEXT NOT NULL,
  at                TEXT NOT NULL,
  PRIMARY KEY (proposal_id, determination_id)
);
`;

/** R16 (K23): each table keyed to the bundle it is about, so a single-bundle purge clears its rows. A determination's
 *  rows go with its own bundle; a project's purge takes its determinations' head rows and its proposals.
 *  @type {readonly {name: string, keys: string[]}[]} */
export const CONFORMANCE_TABLES = Object.freeze([
  { name: "determinations", keys: ["determination_id", "project_id"] },
  { name: "determination_standards", keys: ["determination_id"] },
  { name: "determination_rows", keys: ["determination_id"] },
  { name: "determination_findings", keys: ["determination_id"] },
  { name: "determination_questions", keys: ["determination_id"] },
  { name: "determination_supersessions", keys: ["superseded", "superseded_by"] },
  { name: "determination_flags", keys: ["determination_id"] },
  { name: "comparison_proposals", keys: ["proposal_id", "project_id"] },
  { name: "comparison_proposal_uses", keys: ["proposal_id", "determination_id"] },
  { name: "determination_causes", keys: ["determination_id"] },
  { name: "comparison_proposal_contradictions", keys: ["proposal_id", "inquiry_id"] },
  { name: "determination_cures", keys: ["determination_id", "cure_id"] },
  { name: "determination_cure_ends", keys: ["determination_id", "cure_id"] },
]);

/* R25 (T33-70): the act's columns added to a store made before T33; its rows keep null in them. R27, R29 (T35): the
   bindingness and measure columns, null on rows written before T35. R31, R32 (T45): a pin's kind and what it pins. */
const ADDITIVE = Object.freeze([
  ["determinations", "act_event", "TEXT"], ["determinations", "act_entity", "TEXT"], ["determinations", "act_when", "TEXT"],
  ["determination_standards", "body", "TEXT"], ["determination_standards", "binds", "TEXT"],
  ["determination_standards", "binds_basis", "TEXT"], ["determination_rows", "measure", "TEXT"],
  ["comparison_proposals", "bindings", "TEXT"],
  ["determination_findings", "basis", "TEXT"], ["determination_findings", "check_id", "TEXT"],
  ["determination_findings", "checked_at", "TEXT"], ["determination_findings", "source_group", "TEXT"],
  ["determination_findings", "accepted_by", "TEXT"], ["determination_findings", "accepted_at", "TEXT"],
]);

/** @import { SqlHandle } from "../record-core/index.mjs" */

/** Creates the tables, and the columns a store made before T33 or T35 lacks; idempotent.
 *  @param {SqlHandle} sql the store's SQL handle @returns {void} */
export function migrateConformance(sql) {
  const bare = CONFORMANCE_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const s of bare.split(";").map((x) => x.trim()).filter(Boolean)) sql.exec(s);
  for (const [table, column, decl] of ADDITIVE) {
    const have = [...sql.exec(`PRAGMA table_info(${table})`)].map((r) => r.name);
    if (!have.includes(column)) sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
  }
}
