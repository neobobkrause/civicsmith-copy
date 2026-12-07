/* case-carriage's tables (requirements: `build/requirements/case-carriage.md`; R1, R2, R3, R6; R9–R12; R15, R16). Copied from
 * `publication`'s schema with their comments (K624 (1), seam map `build/extraction/publication-split-2.md` §2). The names
 * and columns are unchanged, so a store's existing rows stay: `CREATE TABLE IF NOT EXISTS`. Both are content-addressed,
 * append-only and exempt from purge (R6): a held text or list is never rewritten or removed. */

/** @import { SqlHandle, RecordStorage } from "../record-core/index.mjs" */

/** A table of this module declared with its classes (record-core R21).
 *  @typedef {{readonly name: string, readonly purge: string, readonly expunge: string, readonly export: string,
 *    readonly sight: string, readonly derive: string, readonly version_chain: boolean}} CaseCarriageTable */

/** @type {string} */
export const CASE_CARRIAGE_SCHEMA = `
-- R1, R3 (DEC-112 (3)(4); K1316): THE TEXTS A PUBLISHED CASE CARRIES WHOLE, BY SHA-256. Written by holdMaterials, inside
-- the caller's commit transaction, for each material the signed document's materials: block lists included: true: a
-- document's extracted text (case-grammar extractedTextOf), an observation's whole text, a document's captured bytes
-- where the register holds them inline as text, and a timestamp token held inline; for a document cut out of a captured
-- archive, its container record (canonical JSON) and the archive's bytes where held inline (R8). The caller registers each by hash
-- (materials/<sha>) so it is served; public-read reads the text through publishedMaterialText. Content-addressed and
-- append-only: a text once held is never rewritten or removed, and the table is exempt from purge as published bytes
-- are (R6).
CREATE TABLE IF NOT EXISTS published_material_texts (
  sha256    TEXT PRIMARY KEY,
  kind      TEXT NOT NULL,      -- document | extracted_text | observation | attestation | archive | container (R8)
  text      TEXT NOT NULL,
  bytes     INTEGER NOT NULL,   -- the UTF-8 length of text
  published TEXT NOT NULL
);

-- R1, R2 (K1317): WHAT ONE COMMITTED CASE EDITION HELD, in the order held: each SHA-256 and whether its text is held
-- here (inline), its bytes are in the evidence store (evidence), or it is a photo's obscured copy or (T39; R15) a member
-- document's cleaned copy held under <store>/obscured/<sha> (derived, T37; R11), for ratification R39 to copy. Written once per case edition by
-- holdMaterials, read by heldMaterialsOf for a retried ratification. Published, so exempt (R6).
CREATE TABLE IF NOT EXISTS published_case_materials (
  case_id  TEXT NOT NULL,
  edition  INTEGER NOT NULL,
  ord      INTEGER NOT NULL,
  sha256   TEXT NOT NULL,
  held     TEXT NOT NULL CHECK (held IN ('inline','evidence','derived')),
  PRIMARY KEY (case_id, edition, ord)
);

-- R9, R12 (T37; DEC-180 (3), (5); K2206): THE MARKS MEMBERS MAKE ON A PHOTO, of who and what to obscure. One row per
-- obscureMark act, oldest first by mark: its areas as given ([{rect, kind, reason?}], [] for "nothing to obscure"),
-- its maker (the control plane's stamp) and record-core's instant. Append-only (version_chain): no act of this module
-- rewrites or removes a row. Inside the group only: nothing of a row reaches a case's bytes.
CREATE TABLE IF NOT EXISTS photo_marks (
  mark     INTEGER PRIMARY KEY AUTOINCREMENT,
  capture  TEXT NOT NULL,
  areas    TEXT NOT NULL,       -- JSON
  by       TEXT NOT NULL,
  at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS photo_marks_capture ON photo_marks (capture, mark);

-- R14, R12 (T38; N788, DEC-183 (2)): EACH WITHDRAWAL OF A MARK, its own row naming the mark, beside it: the mark row is
-- never changed or removed. A mark is withdrawn at most once (the unique index). Its reason and maker stay in the group.
-- Append-only (version_chain), as the marks are.
CREATE TABLE IF NOT EXISTS photo_mark_withdrawals (
  withdrawal INTEGER PRIMARY KEY AUTOINCREMENT,
  mark       INTEGER NOT NULL,
  capture    TEXT NOT NULL,
  reason     TEXT NOT NULL,
  by         TEXT NOT NULL,
  at         TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS photo_mark_withdrawals_mark ON photo_mark_withdrawals (mark);
CREATE INDEX IF NOT EXISTS photo_mark_withdrawals_capture ON photo_mark_withdrawals (capture, mark);

-- R10, R11 (T37; T38: N779, DEC-183 (2)): EACH DERIVATION OF A PHOTO'S COPY, one row per mark and per withdrawal that
-- leaves a mark standing, in the order made (seq), covering every area of every mark standing after that act (none
-- when no standing mark has an area: a copy with nothing covered). through names the latest mark it considers and
-- withdrawal the withdrawal it follows (null after a mark). The copy itself is held under <store>/obscured/<sha256>
-- (R11); sha256 is null when no copy was made: refused_code names image-cover's refusal, or both are null when the
-- original's bytes could not be read or the copy could not be held. The latest row is the photo's current copy while
-- a mark stands. Append-only, as the marks are.
CREATE TABLE IF NOT EXISTS photo_copies (
  seq            INTEGER PRIMARY KEY AUTOINCREMENT,
  capture        TEXT NOT NULL,
  through        INTEGER NOT NULL,
  withdrawal     INTEGER,
  sha256         TEXT,
  bytes          INTEGER,
  covered        INTEGER,
  width          INTEGER,
  height         INTEGER,
  refused_code   TEXT,
  refused_detail TEXT,
  at             TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS photo_copies_capture ON photo_copies (capture, seq);
CREATE INDEX IF NOT EXISTS photo_copies_sha ON photo_copies (sha256);

-- R15, R16, R12 (T39; N806, K2333): THE QUEUE OF MEMBER DOCUMENTS AWAITING THEIR COPY. One row per digest, written by
-- the receipt listener (a receipt that is not a fetch) or by documentCopy's miss, inside that act's transaction;
-- removed when copyBatch records the document's outcome. tried is the instant of the last read of the evidence store
-- that failed (null until one does): copyWake reads queued and tried, so its answer survives a restart.
CREATE TABLE IF NOT EXISTS document_copy_queue (
  capture TEXT PRIMARY KEY,
  queued  TEXT NOT NULL,
  tried   TEXT
);
CREATE INDEX IF NOT EXISTS document_copy_queue_order ON document_copy_queue (queued, capture);

-- R15, R16, R12 (T39; N806, K2333): THE RECORD OF EACH MEMBER DOCUMENT'S COPY, one row per outcome copyBatch records,
-- in the order made (seq); the latest row for a capture is its state. state public (fetched since it was queued; no
-- copy), clean (it carries nothing doc-clean removes; carried whole), copy (sha256 the cleaned copy, held under
-- <store>/obscured/<sha256> beside a photo's, labelled derived and naming its original), refused (doc-clean's code and
-- detail). A copy's record is never a capture, never registered. Append-only, as a photo's copies are.
CREATE TABLE IF NOT EXISTS document_copies (
  seq            INTEGER PRIMARY KEY AUTOINCREMENT,
  capture        TEXT NOT NULL,
  state          TEXT NOT NULL CHECK (state IN ('public','clean','copy','refused')),
  sha256         TEXT,
  bytes          INTEGER,
  format         TEXT,
  refused_code   TEXT,
  refused_detail TEXT,
  at             TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS document_copies_capture ON document_copies (capture, seq);
CREATE INDEX IF NOT EXISTS document_copies_sha ON document_copies (sha256);
`;

/** R6: the tables purge never clears. @type {readonly string[]} */
export const CASE_CARRIAGE_EXEMPT = Object.freeze(["published_material_texts", "published_case_materials"]);

/** R12 (T37; T38: the withdrawals): the marks, their withdrawals and the copies, declared with their classes (record-core R21): cleared by purge as the group's
 *  working record is, never exported but to an administrator, seen as the capture they cite is, stored, and append-only. */
/** A table's declaration, frozen. @param {CaseCarriageTable} t @returns {CaseCarriageTable} */
const frozen = (t) => { Object.freeze(t); return t; };
/** @param {string} name @returns {CaseCarriageTable} */
const marksClasses = (name) => frozen({ name, purge: "clear", expunge: "none", export: "admin-only", sight: "source",
                                               derive: "stored", version_chain: true });
/** @type {readonly CaseCarriageTable[]} */
export const CASE_CARRIAGE_MARK_TABLES = Object.freeze([marksClasses("photo_marks"), marksClasses("photo_mark_withdrawals"),
                                                        marksClasses("photo_copies")]);

/** R12 (T39; N806): the queue and the record of member documents' copies, declared with their classes: the record as
 *  the copies of photos are (append-only); the queue a work list whose row goes when its outcome is recorded. */
/** @type {readonly CaseCarriageTable[]} */
export const CASE_CARRIAGE_DOCUMENT_TABLES = Object.freeze([
  frozen({ ...marksClasses("document_copy_queue"), version_chain: false }), marksClasses("document_copies")]);

/** Creates the tables; idempotent, every boot. A store whose `published_case_materials` predates `derived` (T37) is
 *  rebuilt once with every row kept, in one transaction where the storage offers one, since SQLite cannot widen a
 *  CHECK in place; so is a store whose `photo_copies` predates `seq` (T38), its rows kept in their order (by `through`,
 *  the mark each followed).
 *  @param {SqlHandle} sql the storage's SQL
 *  @param {RecordStorage | null} [storage] the storage, for its `transactionSync` where it has one
 *  @returns {void} */
export function migrateCaseCarriage(sql, storage = null) {
  /** @param {() => void} fn */
  const once = (fn) => { if (storage && typeof storage.transactionSync === "function") storage.transactionSync(fn); else fn(); };
  const copies = [...sql.exec(`SELECT sql FROM sqlite_master WHERE type='table' AND name='photo_copies'`)][0];
  if (copies && typeof copies.sql === "string" && !/\bseq\b/.test(copies.sql)) once(() => {
    sql.exec(`ALTER TABLE photo_copies RENAME TO photo_copies_before_t38`);
    sql.exec(`DROP INDEX IF EXISTS photo_copies_sha`);
    sql.exec(`CREATE TABLE photo_copies (seq INTEGER PRIMARY KEY AUTOINCREMENT, capture TEXT NOT NULL, through INTEGER NOT NULL,
              withdrawal INTEGER, sha256 TEXT, bytes INTEGER, covered INTEGER, width INTEGER, height INTEGER, refused_code TEXT,
              refused_detail TEXT, at TEXT NOT NULL)`);
    sql.exec(`INSERT INTO photo_copies (capture, through, withdrawal, sha256, bytes, covered, width, height, refused_code,
              refused_detail, at) SELECT capture, through, NULL, sha256, bytes, covered, width, height, refused_code, refused_detail,
              at FROM photo_copies_before_t38 ORDER BY through, capture`);
    sql.exec(`DROP TABLE photo_copies_before_t38`);
  });
  const old = [...sql.exec(`SELECT sql FROM sqlite_master WHERE type='table' AND name='published_case_materials'`)][0];
  if (old && typeof old.sql === "string" && !old.sql.includes("'derived'")) {
    const widen = () => {
      sql.exec(`ALTER TABLE published_case_materials RENAME TO published_case_materials_before_t37`);
      sql.exec(`CREATE TABLE published_case_materials (case_id TEXT NOT NULL, edition INTEGER NOT NULL, ord INTEGER NOT NULL,
                sha256 TEXT NOT NULL, held TEXT NOT NULL CHECK (held IN ('inline','evidence','derived')),
                PRIMARY KEY (case_id, edition, ord))`);
      sql.exec(`INSERT INTO published_case_materials SELECT case_id, edition, ord, sha256, held FROM published_case_materials_before_t37`);
      sql.exec(`DROP TABLE published_case_materials_before_t37`);
    };
    once(widen);
  }
  const bare = CASE_CARRIAGE_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const s of bare.split(";").map((x) => x.trim()).filter(Boolean)) sql.exec(s);
}
