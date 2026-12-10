/* filings' tables (requirements: `build/requirements/filings.md`, R5–R7, R8–R14, R19, R22–R25, R29, R31, R34–R47; R26's
 * retired). Every row is an act or a proposal, written once and never edited (append-only, R19): a new draft, a new
 * packet version, a new export, a new proposal. Each is keyed to the action it is about and declared to record-core's
 * purge (K23), so a purge of that action clears its rows. */

/** @import { SqlHandle } from "../record-core/index.mjs" */

/** A column added after its table was first created: the table, the column, and its declaration. @typedef {readonly [table: string, column: string, decl: string]} FilingsColumn */
/** A table of this module, with the columns that key its rows to the action they are about (K23, R19). @typedef {{ name: string, keys: string[] }} FilingsTable */

export const FILINGS_SCHEMA = `
-- R5: A DRAFT, prepared from the record and stored apart from the action. One
-- row per preparation (preparing again is a new row). governing is the tier
-- answer as it read (the kind's, the action's, which governs); blanks and
-- unfilled the filled and unfilled blanks; basis what the draft read, so R6
-- can say what changed since (tier, counterparty, determination, laws).
CREATE TABLE IF NOT EXISTS filing_drafts (
  filing_id     TEXT PRIMARY KEY,
  action_id     TEXT NOT NULL,
  kind          TEXT NOT NULL,
  tier          INTEGER NOT NULL,
  governing     TEXT NOT NULL,
  text          TEXT NOT NULL,
  blanks        TEXT NOT NULL,
  unfilled      TEXT NOT NULL,
  advisory      TEXT,
  venue         TEXT,
  preparer      TEXT NOT NULL,
  prepared_at   TEXT NOT NULL,
  basis         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS filing_drafts_action ON filing_drafts (action_id, filing_id);
-- R6: A MEMBER'S APPROVAL, at most one per draft (the key). text is the
-- approved text, the member's (the draft's or an edited one); sha its SHA-256.
CREATE TABLE IF NOT EXISTS filing_approvals (
  filing_id     TEXT PRIMARY KEY,
  action_id     TEXT NOT NULL,
  text          TEXT NOT NULL,
  sha           TEXT NOT NULL,
  approved_by   TEXT NOT NULL,
  at            TEXT NOT NULL
);
-- R7: THE SENDING A MEMBER RECORDED, at most one per draft: the action's
-- correspondence entry (ord) it is, so the entry and the draft name each other.
CREATE TABLE IF NOT EXISTS filing_sendings (
  filing_id     TEXT PRIMARY KEY,
  action_id     TEXT NOT NULL,
  ord           INTEGER,
  sent_on       TEXT NOT NULL,
  medium        TEXT,
  artifact_sha  TEXT,
  account       TEXT,
  recorded_by   TEXT NOT NULL,
  recorded_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS filing_sendings_entry ON filing_sendings (action_id, ord);
-- R8–R12: A COUNSEL PACKET, one id per action, one row per version. sections
-- holds the six sections as assembled; basis what they drew on (determination,
-- each finding's edition, each standard), so R12 can flag a later change
-- without changing the version.
CREATE TABLE IF NOT EXISTS counsel_packets (
  packet_id     TEXT NOT NULL,
  version       INTEGER NOT NULL,
  action_id     TEXT NOT NULL,
  counsel       TEXT NOT NULL,
  author        TEXT NOT NULL,
  at            TEXT NOT NULL,
  sections      TEXT NOT NULL,
  basis         TEXT NOT NULL,
  PRIMARY KEY (packet_id, version)
);
CREATE INDEX IF NOT EXISTS counsel_packets_action ON counsel_packets (action_id, packet_id, version);
-- R11: WHO EXPORTED WHICH VERSION, when, for which counsel, and the digest of
-- the bytes handed over.
CREATE TABLE IF NOT EXISTS counsel_packet_exports (
  export_id     INTEGER PRIMARY KEY AUTOINCREMENT,
  packet_id     TEXT NOT NULL,
  version       INTEGER NOT NULL,
  action_id     TEXT NOT NULL,
  author        TEXT NOT NULL,
  at            TEXT NOT NULL,
  counsel       TEXT NOT NULL,
  sha           TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS counsel_packet_exports_packet ON counsel_packet_exports (packet_id, version);
-- R14: A CANDIDATE THEORY AND REMEDY, stored apart and labelled; never the
-- group's position.
CREATE TABLE IF NOT EXISTS theory_proposals (
  theory_id     TEXT PRIMARY KEY,
  action_id     TEXT NOT NULL,
  packet_id     TEXT,
  theory        TEXT NOT NULL,
  remedy        TEXT,
  standards     TEXT NOT NULL,
  why           TEXT NOT NULL,
  proposer      TEXT NOT NULL,
  at            TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS theory_proposals_action ON theory_proposals (action_id, theory_id);
-- R23: A COMMUNICATION, prepared from no template: a draft message, briefing
-- or statement for an action whose addressee is anyone. Its id is in the
-- drafts' own space (FIL-), so R6's approval and R7's sending apply unchanged.
-- basis as a draft's (R6's staleness); disclosure R24's, when the action
-- carried a premise override.
CREATE TABLE IF NOT EXISTS communication_drafts (
  filing_id     TEXT PRIMARY KEY,
  action_id     TEXT NOT NULL,
  text          TEXT NOT NULL,
  purpose       TEXT NOT NULL,
  disclosure    TEXT,
  preparer      TEXT NOT NULL,
  prepared_at   TEXT NOT NULL,
  basis         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS communication_drafts_action ON communication_drafts (action_id, filing_id);
-- R26 (retired, K921): THE GROUP'S TEMPLATE LIBRARY, as it was until T21. Written
-- by nothing now: kept as the read contract of filing-templates' migration
-- (K986), which takes each row as a draft of its own. One row per template a member saved
-- from an approved draft (from_filing), or a member's derivative of its text;
-- for a kind or for none. basis what the draft drew on (its project), so a
-- template is seen only by whoever may see that project (K316). Keyed to the
-- draft's action, so a purge of that action clears it.
CREATE TABLE IF NOT EXISTS filing_templates (
  template_id   TEXT PRIMARY KEY,
  name          TEXT NOT NULL UNIQUE,
  kind          TEXT,
  text          TEXT NOT NULL,
  from_filing   TEXT NOT NULL,
  action_id     TEXT NOT NULL,
  basis         TEXT NOT NULL,
  author        TEXT NOT NULL,
  at            TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS filing_templates_kind ON filing_templates (kind, template_id);
-- R36: A PARTNER'S SIGNATURE ON A JOINT TEXT, recorded by a member: the
-- partner organisation approved the same text (body_sha, the approved text's
-- fingerprint without the per-group fields) in its own copy, by its own act
-- (account: how it is known).
CREATE TABLE IF NOT EXISTS joint_signatories (
  filing_id     TEXT NOT NULL,
  action_id     TEXT NOT NULL,
  organisation  TEXT NOT NULL,
  role          TEXT,
  body_sha      TEXT NOT NULL,
  account       TEXT NOT NULL,
  recorded_by   TEXT NOT NULL,
  at            TEXT NOT NULL,
  PRIMARY KEY (filing_id, organisation)
);
-- R42: A SECOND MEMBER'S APPROVAL, at most one per draft, by a member other
-- than the approver.
CREATE TABLE IF NOT EXISTS filing_second_approvals (
  filing_id     TEXT PRIMARY KEY,
  action_id     TEXT NOT NULL,
  approved_by   TEXT NOT NULL,
  at            TEXT NOT NULL
);
-- R47: A HOLD NOTICE'S TEXT, prepared for a hold in place and labelled as a
-- draft; keyed to the hold's action, or to none for a project's hold.
CREATE TABLE IF NOT EXISTS filing_hold_notices (
  notice_id     TEXT PRIMARY KEY,
  action_id     TEXT,
  place         TEXT NOT NULL,
  text          TEXT NOT NULL,
  sources       TEXT NOT NULL,
  preparer      TEXT NOT NULL,
  prepared_at   TEXT NOT NULL
);
`;

/* Columns added after a table was first created (T18: R22, R24, R25, R26; T21: R29, R31; T22: R8's reason; T45; T47: R54): each is
   added to a table that lacks it, so an instance whose tables predate it keeps its rows. A row written before reads
   the column null. */
/** @type {ReadonlyArray<FilingsColumn>} */
export const FILINGS_COLUMNS = Object.freeze([
  ["filing_drafts", "exhibits", "TEXT"],     // R25: each exhibit with its grade, co-attestation and the venue's reading
  ["filing_drafts", "venue_standard", "TEXT"], // R25: the kind's evidence standard, or undetermined with why
  ["filing_drafts", "disclosure", "TEXT"],   // R24: the premise override's disclosure, first on the face
  ["filing_drafts", "template", "TEXT"],     // R29: {id, version, sha, origin} of the template, or null for the member's words
  ["filing_approvals", "inband", "TEXT"],    // R22: the in-band quartet the approved bytes carry
  ["counsel_packets", "disclosure", "TEXT"], // R24
  ["counsel_packet_exports", "inband", "TEXT"], // R22
  ["counsel_packets", "template", "TEXT"],   // R31: the brief template a version's briefing was filled from, as R29 records it
  ["counsel_packets", "reason", "TEXT"],     // R8 (DEC-88): the author's words on why this version was assembled, as written
  /* T45 (K2780): what the outward check read at preparation (R34, R38–R40, R43, R45, R48, R49) and the marks the member
     stated (voice, audience, language, own-doing sentences, a pending measure or candidate); the approval's releases,
     resolutions, check on the approved text and review copy (R34, R43, R46); the sending as a review copy (R46); a
     packet's purpose and the statements a defence packet sets out (R8, R9). */
  ["filing_drafts", "outward", "TEXT"],
  ["filing_drafts", "marks", "TEXT"],
  ["communication_drafts", "outward", "TEXT"],
  ["communication_drafts", "marks", "TEXT"],
  ["filing_approvals", "outward", "TEXT"],
  ["filing_approvals", "body_sha", "TEXT"],
  ["filing_sendings", "review_copy", "TEXT"],
  ["counsel_packets", "purpose", "TEXT"],
  /* T47 (R54; DEC-209 (4)): the venue's own reference for the sending, as the member gave it, or null */
  ["filing_sendings", "reference", "TEXT"],
]);

/** K23, R19: each table keyed to the action it is about, so a single-bundle purge of that action clears its rows. */
/** @type {ReadonlyArray<FilingsTable>} */
export const FILINGS_TABLES = Object.freeze([
  { name: "filing_drafts", keys: ["action_id"] },
  { name: "filing_approvals", keys: ["action_id"] },
  { name: "filing_sendings", keys: ["action_id"] },
  { name: "counsel_packets", keys: ["action_id"] },
  { name: "counsel_packet_exports", keys: ["action_id"] },
  { name: "theory_proposals", keys: ["action_id"] },
  { name: "communication_drafts", keys: ["action_id"] },
  { name: "filing_templates", keys: ["action_id"] },
  { name: "joint_signatories", keys: ["action_id"] },
  { name: "filing_second_approvals", keys: ["action_id"] },
  { name: "filing_hold_notices", keys: ["action_id"] },
]);

/**
 * Creates the tables; idempotent.
 * @param {SqlHandle} sql the store's SQL handle the tables are created through
 * @returns {void}
 */
export function migrateFilings(sql) {
  const bare = FILINGS_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const s of bare.split(";").map((x) => x.trim()).filter(Boolean)) sql.exec(s);
  for (const [table, column, decl] of FILINGS_COLUMNS) {
    const have = [...sql.exec(`PRAGMA table_info(${table})`)].map((r) => r.name);
    if (have.length && !have.includes(column)) sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
  }
}
