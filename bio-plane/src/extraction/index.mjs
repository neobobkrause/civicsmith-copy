/* extraction (layer 4): readings made from captured bytes, and what the record keeps of them. The store half
   (R19–R30, R36–R40, R61–R62) and the Durable Object's wiring of the reading (R1, R18 through `read`, handing
   `reading-pipeline` the store and the view; R31–R35 through `pdfStructure`), reached through `extractionOf(ctx)`
   (K61). Moved from `store.mjs` (the reading writer, the re-read, the history, the text-source and text-index writers,
   the reads, the term helpers, the drift reads) and `index.mjs` (`op=pdfstructure`, the acquire wire's reading block),
   with the rows this job applied named at their sites. The tier ladder and the reading's provenance moved on to
   `reading-pipeline` (N513, T25). The tables are this module's own (`schema.mjs`), declared to record-core's purge here (R49). T19 layer 4:
   the testimony path's index as a projection in `provenance`'s slot (R65), the figures through record-core's
   `registerCounts` and `textIndexOk` (R67), and N26's migration of stored `.docx` readings (R66). T20 layer 4: N439's
   migration of stored `.pptx` readings (R68), run by the same machine as N26's. T33 layer 4: every reading's commit
   calls its storage's `reading-pipeline.readHooksOf(ctx).afterRead` once (R69, T33-23a). T42 layer 4: `op=pagetranscribe`,
   the AI's reading of the pages Civicsmith could not read (R71), through the one transcriber the composition root
   registers (R72), so nothing above this layer is imported; R58's contract names `capture_text`. */
import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, listenerRefusal, MODULE_ORDER } from "../membership/index.mjs";
import { calibrationOf } from "../calibration/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { docxRenumbering } from "../docx.mjs";
import { pptxRenumbering } from "../pptx.mjs";
import { combine } from "../../../jurisdictions/index.mjs";
import { getFormat, detectFormat } from "../formats.mjs";
import { readText } from "../../../docprofile/registry.mjs";
import { checkChain, calibrationsOf, isTranscribed, terminalStep, derivationCap, describeChain, glyphCount,
         readingSource, readingSourceJson, readingOccurrenceKey, readingSourceFromColumns, chainKindFor, mergedChain,
         STEP_KINDS, canonicalExtent, describeExtent } from "../textchain.mjs";
import { sha256HexSync } from "../record-grammar/sha256.mjs";
import { contentMintState } from "../record-grammar/labels.mjs";
import { EXTRACTION_SCHEMA } from "./schema.mjs";
/* the rows of this module's tables another module reads (retrieval-browse), each with its reader */
export { readingsRowOf, readingRefRowOf, captureTextRowOf } from "./schema.mjs";
/** @typedef {import("./schema.mjs").ReadingsRow} ReadingsRow */
/** @typedef {import("./schema.mjs").ReadingRefRow} ReadingRefRow */
/** @typedef {import("./schema.mjs").CaptureTextRow} CaptureTextRow */
import { REEXTRACT_CHECKS, reextractRow, EXTRACTION_CHECKS, noSha, NO_SHA_DETAIL, TRANSCRIBE_WORDS, fillWords,
         pagesSaid, AGENT_WORKER_REASONS } from "./checks.mjs";
import { evidenceAbsent } from "../capture/ops.mjs";
import { readRange } from "../acquisition/index.mjs";
import { boundOf } from "../read-bounds.mjs";
import { PLATFORM_FIGURES } from "../byte-ledger.mjs";
import { say } from "./words.mjs";
import { driftObligations } from "./drift.mjs";
import { membershipBeside } from "./filemembership.mjs";
import * as pipeline from "../reading-pipeline/index.mjs";
import { read as readDocument, tier2Escalate, tier3Extend, tier3SeedFrom, needsTier3, textUnitsFor, layerChainFor,
         readingFromWire, decodeView, textCountsOf, textWordsFor, emittedFieldsOf, pageBoxesFrom, bytesOf, CAPTURE_TEXT_UNIT_CAP,
         compareProvenance, readingProvenance, PROVENANCE_SCHEME, tier4Extend, tier4Pages,
         AI_TRANSCRIPTION_SOURCE, TRANSCRIBE_USE, PAGE_KILLED_READER, OCR_INVOCATIONS_PER_REQUEST } from "../reading-pipeline/index.mjs";
import { localize, word } from "../setup-words/index.mjs";
import { SCREEN_WORDS } from "./screen-words.mjs";

export { REEXTRACT_CHECKS, reextractRow, EXTRACTION_CHECKS, noSha, NO_SHA_DETAIL, CAPTURE_TEXT_UNIT_CAP, TRANSCRIBE_WORDS, SCREEN_WORDS };

/** @import { Renumbering, RunAddress } from "../docx.mjs" */
/** @import { PptxRenumbering } from "../pptx.mjs" */

/** A JSON object this module wrote (a stored reading, a reference, a cursor), read member by member.
 *  @typedef {{[member: string]: unknown}} Fields */

/** A step of a stored reading's chain (`text_source`), as this module reads it.
 *  @typedef {{step?: Walked, container?: Walked, reader?: Walked, [member: string]: Walked}} ChainStep */
/** A value of a stored reading's JSON, as a migration walks it.
 *  @typedef {string | number | boolean | null | undefined | WalkedList | RefFields} Walked */
/** @typedef {Walked[]} WalkedList */
/** An object inside a stored reading that a migration may move: a reference position (`readingSource`'s shape), an internal
 *  link's anchor, or any other object, read member by member.
 *  @typedef {{kind?: Walked, ref?: Walked, para?: number | null, run?: number | null, table?: number, cell?: Walked,
 *             fragment?: string | null, slide?: number, shape?: number, [member: string]: Walked}} RefFields */
/** A stored reading a migration reads: its chain, and the members it reads by name.
 *  @typedef {{text_source: ChainStep[], container_extent?: ExtentFields | null, migrated?: Walked, cells?: Walked, [member: string]: Walked}} MigratedReading */
/** A container extent as the migrations read it: its paragraph count, its tables, its slides' shape counts, and the rest it holds.
 *  @typedef {{paragraphs?: Walked, tables?: WalkedList, slides?: (SlideExtent | null)[]}} ExtentFields */
/** One slide of a container extent. @typedef {{shapes?: Walked}} SlideExtent */
/** A rows extent of a sheet's cells, asked (`to_row` the last row asked) and answered (`to_row` null when none was asked).
 *  @typedef {{sheet: string, from_row: number, to_row: number}} CellsAsked
 *  @typedef {{sheet: string, from_row: number, to_row: number | null}} CellsExtent */
/** The `message` a thrown value carries, read as `e && e.message` reads it (a primitive carries none).
 *  @param {unknown} e @returns {unknown} */
const messageOf = (e) => (e && (typeof e === "object" || typeof e === "function") && "message" in e ? e.message : e && undefined);
/** Whether a value has a `then` to call, read as `a && typeof a.then === "function"` reads it (a primitive has none).
 *  @param {unknown} a @returns {a is PromiseLike<unknown>} */
const isThenable = (a) => !!a && (typeof a === "object" || typeof a === "function") && "then" in a && typeof a.then === "function";
/** The `staled` a listener's answer carries, read as `a && a.staled` reads it (a primitive carries none).
 *  @param {unknown} a @returns {unknown} */
const staledOf = (a) => (a && (typeof a === "object" || typeof a === "function") && "staled" in a ? a.staled : a && undefined);
/** The `observed` a listener's answer carries, read as `a && a.observed` reads it (a primitive carries none).
 *  @param {unknown} a @returns {unknown} */
const observedOf = (a) => (a && (typeof a === "object" || typeof a === "function") && "observed" in a ? a.observed : a && undefined);
/** The `ok` an answer carries, read as `a && a.ok` reads it (a primitive carries none).
 *  @param {unknown} a @returns {unknown} */
const okOf = (a) => (a && (typeof a === "object" || typeof a === "function") && "ok" in a ? a.ok : a && undefined);
/* A value handed on as it is, its kind left unstated where a provider's stated kind cannot yet carry it, or where stating it
   would narrow an item a later module uses (ARCH, "A conversion leaves unstated what a provider cannot yet take"; "A converted
   user follows what its providers now state"): reading-pipeline's `read` and `cellsInRange` (a document it also takes missing;
   the profile's `source_content_type`), `completenessOf` (states a whole reading where it reads `failure`) and `ReadStore`
   (`range` unknown, where record-core's evidence store takes an `EvidenceRange`); `tier3Extend`'s `stampUnit` and
   `pdfStructure`'s `sha`, which extraction states as its callers hand them. Each is listed for ARCH. */
/** @param v */
const unstated = (v) => v;
/** `Number.isInteger`, as a test that a value is a whole number. @type {(v: unknown) => v is number} */
const isWhole = (v) => Number.isInteger(v);
/** A JSON column this module wrote, decoded; null for none or text that does not parse.
 *  @param {unknown} s @returns {unknown} */
const safeJson = (s) => { try { return s == null ? null : JSON.parse(String(s)); } catch { return null; } };

/** (G41; R96) The UTF-8 bytes of a string, counted in slices so a large string is never encoded whole (an 11 MB reading is not copied to count it). */
/** A typed cell of a stored reading's `cells` (reading-pipeline R28), as `cellAddress` reads it: its `source` names its place.
 *  @typedef {{source?: {cell?: unknown, ref?: unknown} | null, [member: string]: unknown}} TypedCell */
/** @param {string} s @returns {number} */
function utf8Bytes(s) {
  let n = 0;
  for (let at = 0; at < s.length;) {
    let end = Math.min(at + 65536, s.length);
    if (end < s.length) { const c = s.charCodeAt(end - 1); if (c >= 0xd800 && c <= 0xdbff) end++; }
    n += new TextEncoder().encode(s.slice(at, end)).length;
    at = end;
  }
  return n;
}
/** (G41; R98) A typed cell's place, `{row, col}` (both from 1), from its `source.cell` (`B7`), else the part of `source.ref` after the sheet's `!`;
 *  null for a cell that names none.
 *  @param {TypedCell | null | undefined} c
 *  @returns {{row: number, col: number} | null} */
export function cellAddress(c) {
  const src = c && typeof c === "object" && c.source && typeof c.source === "object" ? c.source : null;
  const text = src && typeof src.cell === "string" ? src.cell : src && typeof src.ref === "string" ? src.ref.slice(src.ref.lastIndexOf("!") + 1) : "";
  const m = /^\$?([A-Za-z]{1,4})\$?([1-9][0-9]*)$/.exec(text);
  if (!m) return null;
  let col = 0;
  for (const ch of String(m[1]).toUpperCase()) col = col * 26 + (ch.charCodeAt(0) - 64);
  return { row: Number(m[2]), col };
}
/** (G41; R98) An answer of `cellsOf` from cells in row then column order: at most `max` of them, ending at a row's end when it can, and `next_row`
 *  naming the row a cut answer goes on from (the entry's own when it stopped itself).
 *  @template C
 *  @param {C[]} cells
 *  @param {CellsAsked | null} interpreted
 *  @param {({row: number, col: number} | null | undefined)[]} ats each cell's place
 *  @param {number} max
 *  @param {number | null} [entryNext]
 *  @returns {{cells: C[], interpreted: CellsExtent | null, next_row: number | null}} */
function cut(cells, interpreted, ats, max, entryNext = null) {
  let n = cells.length, next = entryNext;
  if (n > max) {
    const dropped = ats[max];
    const firstDropped = dropped ? dropped.row : null;
    n = max;
    if (firstDropped !== null && ats[max - 1]?.row === firstDropped) {
      let k = max; while (k > 0 && ats[k - 1]?.row === firstDropped) k--;
      if (k > 0) n = k;
      /* a row wider than the cap is answered whole (no sheet has 20,000 columns): a row is never answered in part without saying so */
      else { n = ats.findIndex((a) => a && a.row !== firstDropped); if (n < 0) n = cells.length; }
    }
    next = firstDropped !== null && ats[n - 1]?.row === firstDropped ? firstDropped + 1 : firstDropped;
  }
  const to = next !== null && interpreted ? Math.min(interpreted.to_row, next - 1) : interpreted ? interpreted.to_row : null;
  return { cells: n === cells.length ? cells : cells.slice(0, n), interpreted: interpreted ? { ...interpreted, to_row: to } : null, next_row: next };
}
/** (G41; R96) Whether a string is over `limit` UTF-8 bytes, answered without counting when its length decides it (a UTF-16 unit is at most three bytes).
 *  @type {(s: unknown, limit: number) => boolean} */
const overBytes = (s, limit) => typeof s === "string" && s.length > limit / 3 && (s.length > limit || utf8Bytes(s) > limit);

/* R22 (CONTENT-SEARCH-DESIGN §4.3, M-20): what one piece of a read asks the reader for (its `unitsBudget` and `maxUnits`, reading-pipeline R40) and
   what one page of `unitsOf` answers (R36). (fix round 9, G128f; R22, R99) Neither bounds a write any more: the writer cuts and drops no unit, and the
   index grows to the last line, in batches of LAND_BATCH_BYTES. */
export const CAPTURE_TEXT_CAPTURE_BOUND = 2 * 1024 * 1024;
export const CAPTURE_TEXT_CAPTURE_UNIT_BOUND = 4096;
/** (fix round 9, G128; R99; K4838 (4); R-GATE) The most UTF-8 bytes of unit text one batch lands in one transaction: runtime-limits' `PLATFORM_FIGURES`
 *  entry, 1 MiB until BOB records P-M9 (far below the 2,098,176-byte value bound; a 10,000-row write blocks the object about 2.8 s). A unit over it lands
 *  alone in its own batch, never cut. */
export const LAND_BATCH_BYTES = PLATFORM_FIGURES.LAND_BATCH_BYTES.value;
/** (fix round 10, cause 24 (b); R111; K5057) The most units one batch lands, beside LAND_BATCH_BYTES: a batch is one uninterrupted stretch that the next
 *  request waits behind, and on the platform a landed row costs about 0.28 ms (the same measurement as LAND_BATCH_BYTES: 10,000 rows block the object
 *  about 2.8 s), so 256 units are a stretch of about 70 ms, under R111's 100 ms for the 95th percentile. The tick lands its batches with a turn given back
 *  between each (`indexUnitsYielding`). */
export const LAND_BATCH_UNITS = 256;
/** The turn given back between two batches: a timer of 0 ms, which lets the requests queued on the object run before the next batch lands. */
const yieldNow = () => new Promise((resolve) => setTimeout(resolve, 0));
/** (fix round 9, G128j; R105 (b)) The shape of reading this module writes, stated on every reading it writes (`readings.reading_shape`): 9 is fix round
 *  9's (the units land whole in batches, every part with its kind, completeness from the counters, the stored PDF reading completed by its pieces). A
 *  reading stored with none, or an older one, was written by an older reader and is re-read by `migrateReadings` when it is in one of the old shapes. */
export const READING_SHAPE = 9;
/** (fix round 6, G38; R93, R94) what one answer of `op=reading` carries: a page of units holds about 1 MiB of unit text (a unit over it alone
 *  on its page), and a key of the stored reading over 256 KiB (a sheet's `cells`, 11.8 MB for a 1 MB CSV) is named, never carried. */
export const READING_PAGE_BYTES = 1048576;
export const READING_KEY_BYTES = 262144;
/** (fix round 6, G41; R96) The most a newly built value bound into `readings` or `reading_history` may weigh, by UTF-8 bytes: 1 MiB, half the
 *  platform's single-value limit (2,098,176 B passed, 2,252,800 B failed: record-core/schema.mjs:30-35), the margin that file keeps. A reading
 *  over it is not stored; a small stated reading is (R97). A protective bound, reported to Bob (K1881). */
export const READING_ROW_MAX_BYTES = 1048576;
/** (G41; R96) The first-write copy of a stored reading into the history (`#keepReading`) is exempt from that bound up to the platform's limit:
 *  a 1.5 MiB reading the code before G41 stored is re-read and kept as it was. */
export const PRIOR_READING_COPY_MAX_BYTES = 2098176;
/** (G41; R98) The most typed cells `cellsOf` answers a call: 20,000 cells in the extent asked for, so 20,000 cells per citation is the stated
 *  bound, the rest named by `next_row`. A protective bound, reported to Bob (K1881). */
export const CELLS_RANGE_MAX = 20000;
/** (fix round 9, R108) The most captures one `progressOf` call answers. */
export const PROGRESS_MAX = 500;
/** (fix round 9, G126e; R103; R-SILENT; K4901) The most of a capture a member's request loads whole: the `READ_BOUNDS` row `pdf.request_bytes` (2 MiB in
 *  all three columns, the figure the plan states and control-plane's inline gate holds). */
export const REQUEST_READ_MAX = boundOf("pdf", "request_bytes");
/** (fix round 9, G129c; R101) The one retry of a unit that killed its reader three times runs at half the budget: half the OCR calls a tick may make. */
export const HALF_OCR_INVOCATIONS = Math.floor(OCR_INVOCATIONS_PER_REQUEST / 2);
/* R29, R39, R48: the one pair of bounds for the text-source rows (REC-60/REC-70's ratchet). */
export const TEXT_SOURCE_LIMIT_DEFAULT = 200;
export const TEXT_SOURCE_LIMIT_MAX = 5000;
/* R27: the kept readings a reading's read answers, newest first. */
export const READING_HISTORY_SHOWN = 16;
/* D-454 (R19): past this many occurrences of one reference the rest are the one unplaced occurrence. */
export const OCCURRENCES_PER_REF = 256;

/* R49: the reading tables, keyed to their bundle by `bundle_id`; `capture_text_fts` (external content over
   `capture_text`, kept by triggers) and `composed_readings` (no bundle) whole-store only. `capture_text` is
   declared before its index so the triggers keep the index true on the per-bundle arm. */
export const EXTRACTION_TABLES = Object.freeze(["readings", "reading_refs", "reading_ref_terms", "reading_text_source",
  "reading_history", "capture_text", "capture_text_skipped", "capture_text_state", "reading_repairs"]);
export const EXTRACTION_WHOLE_ONLY = Object.freeze(["capture_text_fts", "composed_readings"]);
/* R66, R68 (T38; N786): exempt from both purges. A migration's row holds its cutoff; cleared by a whole-store purge, it
   would be taken again at the next start over the readings written since the purge (the history's rowids restart),
   and those, the fixed reader's, would read as made before the fix. After a purge every reading is the fixed reader's,
   so the row's `done` stays true. */
export const EXTRACTION_EXEMPT = Object.freeze(["reading_migrations"]);

/** Whether a purge declaration names one of this module's tables (record-core R21: each owner declares its own).
 *  @param {string | {name?: unknown} | null | undefined} t a table's name, or a declaration naming one
 *  @returns {boolean} */
export function extractionOwns(t) {
  const name = typeof t === "string" ? t : t && t.name;
  return typeof name === "string" && (EXTRACTION_TABLES.includes(name) || EXTRACTION_WHOLE_ONLY.includes(name) || EXTRACTION_EXEMPT.includes(name));
}

/* Columns added after a store was first written (additive, nullable; run before and after the schema, REC-143). */
/** @type {[string, string, string][]} */
const ADDITIVE_COLUMNS = [
  ["reading_text_source", "calibrations", "TEXT"],
  ["reading_refs", "pos_kind", "TEXT"], ["reading_refs", "pos", "TEXT"], ["reading_refs", "pos_ref", "TEXT"],
  ["readings", "capture_format", "TEXT"],
  ["readings", "origin", "TEXT"], ["readings", "asserted_by", "TEXT"], ["readings", "asserted_standing", "TEXT"],
  ["readings", "justification", "TEXT"],
  /* R82 (F12): the candidates a migration could not read yet, and the once-only scan again for a migration that finished before. */
  ["reading_migrations", "retry", "TEXT"], ["reading_migrations", "rescan", "INTEGER"],
  /* R110 (fix round 10, cause 39b): what each run found, by shape, kept across runs (JSON object of counts) so a read-only answer can state it. */
  ["reading_migrations", "counts", "TEXT"],
  /* R90 (fix round 6, G13): a text read in pieces states how far it has been read; a store that holds none of it states none. */
  ["capture_text_state", "more", "INTEGER NOT NULL DEFAULT 0"], ["capture_text_state", "cursor", "TEXT"],
  ["capture_text_state", "read_through", "INTEGER"], ["capture_text_state", "total", "INTEGER"],
  ["capture_text_state", "words_read", "INTEGER"],
  /* R101 (fix round 9, G129b): why a read in pieces ended before its last piece (a deterministic failure, a refused cursor), so it is never `partial`
     without a reason; null for a read that ended at its last piece or was never in pieces. */
  ["capture_text_state", "ended_why", "TEXT"],
  /* R101 (K4904 (1)): the windows stepped past because they killed their reader three times, `[{at, why}]` (JSON), stated by `completeness` */
  ["capture_text_state", "stated", "TEXT"],
  /* R107 (fix round 9, G134d, G128h): a unit's kind (reading-pipeline R47's closed list; null for a unit stored before, or one no reader named), a
     sheet block's row of each line (`lineRows`, JSON) and its cells' `undetermined` list (JSON); null when the unit carries none */
  ["capture_text", "kind", "TEXT"], ["capture_text", "line_rows", "TEXT"], ["capture_text", "undetermined", "TEXT"],
  /* R105 (b) (fix round 9, G128j): the shape of reading the writer that stored it wrote (READING_SHAPE); null for a reading stored before */
  ["readings", "reading_shape", "INTEGER"],
];
/* R99 (fix round 9, G128; plan 2c item 1): batch idempotence, `(sha, kind, batch)`, the table the plan names beside the job row. Created here, with the
   plan's columns, until plane-2's job table lands it (the same statement, IF NOT EXISTS). */
const JOB_BATCHES_DDL = `CREATE TABLE IF NOT EXISTS job_batches (sha TEXT NOT NULL, kind TEXT NOT NULL, batch TEXT NOT NULL, landed_at TEXT NOT NULL,
                                                         PRIMARY KEY (sha, kind, batch))`;

/* ---- REC-36 / REC-40: the name terms (R19, R37), and the term fold (R59, N108): `reading_ref_terms.term` is exactly
   `labelTerms` of its source string, so a module matching a name against it folds with these two. ---- */

/* R58 (N108): the read contract. `readings` (capture_sha, bundle_id, content_type), `reading_refs` (capture_sha,
   bundle_id, ref, ref_kind, ref_key, label, pos_kind, pos, pos_ref, occurrence, seq), `reading_ref_terms`
   (capture_sha, bundle_id, ref, src, term), `capture_text_skipped` (capture_sha, bundle_id, first_seq, last_seq,
   units, first_extent, first_ref, last_extent, last_ref, side), `reading_text_source` (capture_sha, chain) and (T42,
   N839) `capture_text` (capture_sha, bundle_id, extent, seq, text, truncated; `case-account` reads it) may be joined
   by a later module in its own SQL; their names and meaning change only with that requirement, and every write stays
   here. */

/* The case-folded, whitespace-collapsed form the alias reverse index keys on. `entities`' alias index must fold
   identically or the join between them silently stops matching, so it reads these through `labelTerms`. */
/** @param {unknown} s @returns {string} */
export function normAlias(s) {
  return String(s ?? "").trim().replace(/\s+/g, " ").toLowerCase().slice(0, 200);
}
/* The TERMS of a name or a label: split on non-letter/non-digit, diacritics NOT folded (a false fold puts a wrong
   subject on a document), capped at 24 (D-36's bound-variable ceiling; the measured maximum is 12). */
/** @param {unknown} s @returns {string[]} */
export function labelTerms(s) {
  return [...new Set(normAlias(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean))].slice(0, 24);
}
/* REC-40: the three strings a reference carries, strongest first (the recogniser's A, B, C tiers); `key` only
   when it folds to something other than the whole reference. */
/** @param {{ref?: unknown, ref_key?: unknown, label?: unknown}} rr @returns {["ref" | "key" | "label", string][]} */
export function refTermSources(rr) {
  const ref = rr && rr.ref == null ? "" : String(rr.ref);
  const key = rr && rr.ref_key == null ? "" : String(rr.ref_key);
  const label = rr && rr.label == null ? "" : String(rr.label);
  /** @type {["ref" | "key" | "label", string][]} */
  const out = [];
  if (ref) out.push(["ref", ref]);
  if (key && normAlias(key) !== normAlias(ref)) out.push(["key", key]);
  if (label) out.push(["label", label]);
  return out;
}

/* K104 (R21): the standing an author stamp carries. */
/** @param {unknown} author @returns {"member" | "machine" | "plane"} */
function standingOf(author) {
  const m = contentMintState(author);
  return m === "member_marked" ? "member" : m === "machine_marked" ? "machine" : "plane";
}

/* ---- N26 (R66): the pure half of the migration ---- */

/* The migration's name in `reading_migrations`, the mark its docx layer step carries, and one call's batch. */
export const N26_MIGRATION = "n26-docx";
export const N26_READER_MARK = "N26";
export const N26_BATCH = 50;

/** @type {(step: ChainStep | null | undefined) => boolean} */
const isDocxLayer = (step) => !!step && step.step === "layer" && step.container === "docx";
/** R66: whether a reading's chain carries N26's reader mark on its docx layer step.
 *  @param {{text_source?: ChainStep[] | unknown} | null | undefined} reading @returns {boolean} */
export function n26Marked(reading) {
  const chain = reading && Array.isArray(reading.text_source) ? reading.text_source : null;
  return !!chain && chain.some((s) => isDocxLayer(s) && s.reader === N26_READER_MARK);
}

/** R66: whether `docxRenumbering`'s map (office-readers R28) moves anything: a paragraph, run or table whose number
 *  under N26 differs from the old walk's, or that N26 no longer reads.
 *  @param {Renumbering | null | undefined} map @returns {boolean} */
export function renumberingMoves(map) {
  if (!map) return false;
  /** @type {(a: RunAddress | null, b: RunAddress | null) => boolean} */
  const same = (a, b) => !!a && !!b && a.para === b.para && a.run === b.run;
  return (map.paragraphs || []).some((p) => p && p.new !== p.old)
      || (map.runs || []).some((r) => r && !same(r.old, r.new))
      || (map.tables || []).some((t) => t && t.new !== t.old);
}

/** R66: a reading made before N26, migrated. `map` is `docxRenumbering` over the stored `word/document.xml`, `text`
 *  the docx entry's N26 text over the same bytes (R1, reading-pipeline R2). Every reference the reading holds is moved: a `doc-para`
 *  `para` (and its `ref` `¶<n+1>`) to `paragraphs[old].new`, one in a branch not read to `paragraphs[old].outer` as
 *  a whole paragraph with no run, or unplaced (null) when `outer` is null; a `run` by `runs[i]` the same way; a
 *  `doc-table` `table` (and its `ref` `table <n+1>`) to `tables[old].new`, unplaced when null; a `#para=` anchor's
 *  target with its paragraph. The paragraph count and the table list follow the N26 walk (the tables N26 reads, in its
 *  order), and the text counts are the N26 text's (reading-pipeline R17): the duplicated branch is lost and nothing is gained. The
 *  docx layer step gains `reader: "N26"` and the reading `migrated.n26`, saying what moved. It re-grades nothing (R44)
 *  and resolves nothing (R46). Pure; the reading handed in is not changed.
 *  @param {MigratedReading} reading
 *  @param {Renumbering} map
 *  @param {{paragraphs?: unknown}} text
 *  @param {{at?: string | null}} [opts]
 *  @returns {RefFields} */
export function n26MigratedReading(reading, map, text, { at = null } = {}) {
  const moved = { paragraphs: 0, runs: 0, tables: 0, unplaced: 0 };
  const runAt = new Map((map.runs || []).map((r) => [`${r.old.para}:${r.old.run}`, r]));
  /* A whole paragraph, no run: `run` null where the position carried the key (`readingSource`'s shape), else absent. */
  /** @type {(para: number, v: RefFields) => RefFields} */
  const paraRef = (para, v) => ({ kind: "doc-para", ref: `¶${para + 1}`, para,
                                  ...(Object.prototype.hasOwnProperty.call(v, "run") ? { run: null } : {}) });
  /** @type {(v: RefFields) => RefFields | null} a `doc-para` position, `para` a whole number */
  const moveParaRef = (v) => {
    const p = map.paragraphs[/** @type {number} */ (v.para)];
    if (!p) return v;
    if (Number.isInteger(v.run)) {
      const r = runAt.get(`${v.para}:${v.run}`);
      if (r && r.new) {
        if (r.new.para === v.para && r.new.run === v.run) return v;
        moved.runs++;
        return { ...v, para: r.new.para, run: r.new.run, ref: `¶${r.new.para + 1}` };
      }
      if (r) { moved.runs++; if (r.outer == null) { moved.unplaced++; return null; } return paraRef(r.outer, v); }
    }
    if (p.new != null) {
      if (p.new === v.para) return v;
      moved.paragraphs++;
      return { ...v, para: p.new, ref: `¶${p.new + 1}` };
    }
    moved.paragraphs++;
    if (p.outer == null) { moved.unplaced++; return null; }
    return paraRef(p.outer, v);
  };
  /** @type {(v: RefFields) => RefFields | null} a `doc-table` position, `table` a whole number */
  const moveTableRef = (v) => {
    const t = map.tables[/** @type {number} */ (v.table)];
    if (!t || t.new === v.table) return v;
    moved.tables++;
    if (t.new == null) { moved.unplaced++; return null; }
    return { ...v, table: t.new, ref: `table ${t.new + 1}${typeof v.cell === "string" && v.cell ? `, ${v.cell}` : ""}` };
  };
  /** @type {(v: Walked) => v is RefFields & {fragment: string, para: number}} */
  const isAnchor = (v) => !!v && typeof v === "object" && !Array.isArray(v) && typeof v.fragment === "string"
    && /^#para=[0-9]+$/.test(v.fragment) && Number.isInteger(v.para);
  /** @type {(v: Walked) => boolean} the same test, for the object it then rewrites */
  const anchored = isAnchor;
  /** @type {(v: Walked) => Walked} */
  const walk = (v) => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== "object") return v;
    if (v.kind === "doc-para" && Number.isInteger(v.para)) return moveParaRef(v);
    if (v.kind === "doc-table" && Number.isInteger(v.table)) return moveTableRef(v);
    /* An internal link's target (docx R7's anchor partition): `{para, fragment: "#para=<n+1>"}`; the fragment moves
       with its paragraph, and so does the same fragment spelled in a string beside it (the link's `wrapper`). */
    /** @type {RefFields} */
    const o = {};
    /** @type {[string, string][]} */
    const renamed = [];
    for (const [k, x] of Object.entries(v)) {
      o[k] = walk(x);
      /* an anchor walks to a position or null (its own decoding) */
      const w = /** @type {RefFields | null} */ (o[k]);
      if (isAnchor(x) && w && w.fragment !== x.fragment && w.fragment) renamed.push([x.fragment, w.fragment]);
    }
    if (anchored(o)) {
      const p = map.paragraphs[/** @type {number} */ (o.para)];
      const to = !p ? o.para : p.new != null ? p.new : p.outer;
      if (to !== o.para) {
        moved.paragraphs++;
        if (to == null) moved.unplaced++;
        o.para = to ?? null;
        o.fragment = to == null ? null : `#para=${to + 1}`;
      }
    }
    for (const [from, to] of renamed)
      for (const [k, x] of Object.entries(o))
        if (typeof x === "string") o[k] = x.replace(new RegExp(`${from}(?![0-9])`, "g"), to);
    return o;
  };
  /* R70 (N724): a document table's cells, keyed by the table's `ref` (reading-pipeline R28). Each key follows its table
     to `tables[old].new` and each cell's `doc-table` source moves with it; a table N26 no longer reads takes its cells
     with it. The keys are listed in N26's table order. A cell is not a reference the reading names, so it is not
     counted in `moved`. `null` (the body not read) and `{}` (no tables) stay as stored. */
  /** @type {(cells: Walked) => Walked} */
  const moveCells = (cells) => {
    if (!cells || typeof cells !== "object" || Array.isArray(cells)) return cells;
    const counted = { ...moved };
    /** @type {[number | null, string, Walked][]} */
    const keyed = [];
    for (const [key, list] of Object.entries(cells)) {
      const m = /^table ([1-9][0-9]*)$/.exec(key);
      const old = m ? Number(m[1]) - 1 : null;
      const t = old == null ? null : map.tables[old];
      const to = old == null || !t ? old : t.new;
      if (old != null && to == null) continue;
      keyed.push([to, old == null ? key : `table ${Number(to) + 1}`, walk(list)]);
    }
    Object.assign(moved, counted);
    keyed.sort((a, b) => (a[0] == null ? (b[0] == null ? 0 : 1) : b[0] == null ? -1 : a[0] - b[0]));
    return Object.fromEntries(keyed.map(([, k, v]) => [k, v]));
  };
  const OWN = new Set(["text_source", "provenance", "container_extent", "basis", "migrated", "cells"]);
  /** @type {RefFields} */
  const next = {};
  for (const [k, v] of Object.entries(reading)) next[k] = OWN.has(k) ? v : walk(v);
  if (Object.prototype.hasOwnProperty.call(reading, "cells")) next.cells = moveCells(reading.cells);
  next.text_source = reading.text_source.map((s) => (isDocxLayer(s) ? { ...s, reader: N26_READER_MARK } : s));
  const ce = reading.container_extent;
  if (ce && typeof ce === "object") {
    const paras = Array.isArray(text.paragraphs) ? text.paragraphs : [];
    const c = { ...ce };
    if (Object.prototype.hasOwnProperty.call(ce, "paragraphs")) c.paragraphs = paras.length ? paras.length : null;
    if (Array.isArray(ce.tables))
      c.tables = (map.tables || []).filter((t) => t && t.new != null).sort((a, b) => Number(a.new) - Number(b.new))
        .map((t) => ce.tables?.[t.old]).filter((t) => t !== undefined);
    next.container_extent = c;
  }
  for (const k of ["text_chars", "text_glyphs", "text_undetermined"])
    if (Object.prototype.hasOwnProperty.call(reading, k)) { Object.assign(next, textCountsOf(text)); break; }
  if (Object.prototype.hasOwnProperty.call(reading, "words_total")) Object.assign(next, textWordsFor(text));
  next.migrated = { ...(reading.migrated && typeof reading.migrated === "object" ? reading.migrated : {}),
    n26: { at, moved,
           why: "this reading was made before N26, when every branch of an mc:AlternateContent was read, so its "
              + "paragraphs, runs and tables were numbered with the duplicated branch counted; it was read again "
              + "from the stored bytes and every reference it holds was moved to N26's numbering" } };
  return next;
}

/* ---- N439 (R68): the pure half of the pptx migration ---- */

/* The migration's name in `reading_migrations`, the mark its pptx layer step carries, and one call's batch. */
export const N439_MIGRATION = "n439-pptx";
export const N439_READER_MARK = "N439";
export const N439_BATCH = 50;

/** @type {(step: ChainStep | null | undefined) => boolean} */
const isPptxLayer = (step) => !!step && step.step === "layer" && step.container === "pptx";
/** R68: whether a reading's chain carries N439's reader mark on its pptx layer step.
 *  @param {{text_source?: ChainStep[] | unknown} | null | undefined} reading @returns {boolean} */
export function n439Marked(reading) {
  const chain = reading && Array.isArray(reading.text_source) ? reading.text_source : null;
  return !!chain && chain.some((s) => isPptxLayer(s) && s.reader === N439_READER_MARK);
}

/** R68: whether `pptxRenumbering`'s map (office-readers R29) moves anything: a shape whose index under N439 differs
 *  from the old walk's, or that N439 no longer reads.
 *  @param {PptxRenumbering | null | undefined} map @returns {boolean} */
export function pptxRenumberingMoves(map) {
  if (!map || !Array.isArray(map.slides)) return false;
  return map.slides.some((s) => s && Array.isArray(s.shapes) && s.shapes.some((x) => x && x.new !== x.old));
}

/** R68: a reading made before N439, migrated. `map` is `pptxRenumbering` over the stored parts, `text` the pptx
 *  entry's N439 text over the same bytes (R1, reading-pipeline R2). Every `slide-shape` reference carrying a `shape` is moved to its
 *  slide's `shapes[old].new`, unplaced (null) when that is null; one with no `shape` (the slide grain), on a slide
 *  the map does not list or past its shapes stays as it is. Slide numbers do not move. Each slide's shape count in
 *  the container extent follows the N439 walk, and the text counts are the N439 text's (reading-pipeline R17): the duplicated branch is
 *  lost and nothing is gained. The pptx layer step gains `reader: "N439"` and the reading `migrated.n439`, saying
 *  what moved. It re-grades nothing (R44) and resolves nothing (R46). Pure; the reading handed in is not changed.
 *  @param {MigratedReading} reading
 *  @param {PptxRenumbering} map
 *  @param {{slides?: ({slide?: unknown, shapes?: Walked} | null)[] | null}} text
 *  @param {{at?: string | null}} [opts]
 *  @returns {RefFields} */
export function n439MigratedReading(reading, map, text, { at = null } = {}) {
  const moved = { shapes: 0, unplaced: 0 };
  const bySlide = new Map((map.slides || []).filter((s) => s && Number.isInteger(s.slide)).map((s) => [s.slide, s.shapes || []]));
  /** @type {(v: Walked) => Walked} */
  const walk = (v) => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== "object") return v;
    if (v.kind === "slide-shape" && Number.isInteger(v.slide) && Number.isInteger(v.shape)) {
      /* both whole numbers, tested above */
      const x = (bySlide.get(/** @type {number} */ (v.slide)) || [])[/** @type {number} */ (v.shape)];
      if (!x || x.new === v.shape) return v;
      moved.shapes++;
      if (x.new == null) { moved.unplaced++; return null; }
      return { ...v, shape: x.new };
    }
    /** @type {RefFields} */
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = walk(x);
    return o;
  };
  const OWN = new Set(["text_source", "provenance", "container_extent", "basis", "migrated"]);
  /** @type {RefFields} */
  const next = {};
  for (const [k, v] of Object.entries(reading)) next[k] = OWN.has(k) ? v : walk(v);
  next.text_source = reading.text_source.map((s) => (isPptxLayer(s) ? { ...s, reader: N439_READER_MARK } : s));
  const ce = reading.container_extent;
  if (ce && typeof ce === "object" && Array.isArray(ce.slides)) {
    const now = new Map((Array.isArray(text.slides) ? text.slides : [])
      .filter((s) => s && Number.isInteger(s.slide)).map((s) => [s?.slide, s?.shapes]));
    next.container_extent = { ...ce, slides: ce.slides.map((s, i) => (s && Number.isInteger(s.shapes) && now.has(i + 1)
      ? { ...s, shapes: Number.isInteger(now.get(i + 1)) ? now.get(i + 1) : null } : s)) };
  }
  for (const k of ["text_chars", "text_glyphs", "text_undetermined"])
    if (Object.prototype.hasOwnProperty.call(reading, k)) { Object.assign(next, textCountsOf(text)); break; }
  if (Object.prototype.hasOwnProperty.call(reading, "words_total")) Object.assign(next, textWordsFor(text));
  next.migrated = { ...(reading.migrated && typeof reading.migrated === "object" ? reading.migrated : {}),
    n439: { at, moved,
            why: "this reading was made before N439, when every branch of an mc:AlternateContent on a slide was read, "
               + "so its slide text was doubled and its shapes were numbered with the duplicated branch counted; it was "
               + "read again from the stored bytes and every shape reference it holds was moved to N439's numbering" } };
  return next;
}

/* R89 (fix round 6, G8): the repair of old "not read as text" readings, its row in `reading_migrations` and one call's batch. */
export const REPAIR_MIGRATION = "r89-repair-not-read";
export const REPAIR_BATCH = 200;
/* R92 (fix round 6, G33): the repair of readings the old press stored against a part's digest, its own row so a store whose R89 repair finished is scanned. */
export const PART_MIGRATION = "g33-part-readings";
/* R105 (a), (c) (fix round 9, G126a, G133a; K4811 (2)): stored readings that owe OCR pages or are an ODS stated too large, re-registered through the
   registrar; its own row, so a store whose R89 repair finished is scanned. */
export const OWED_MIGRATION = "r105-owed-work";
/* R105 (b) (fix round 9, G128j): stored readings in the old shapes, re-registered as reading jobs; its own row. */
export const SHAPE_MIGRATION = "r105-reading-shapes";

/* R92: every table that keeps a reading against a capture, for the repair that takes a part's reading away. */
const PART_KEPT_IN = Object.freeze(["readings", "reading_history", "reading_refs", "reading_ref_terms", "reading_text_source", "capture_text",
  "capture_text_skipped", "capture_text_state", "reading_repairs"]);

/* R66, R68: the two migrations, run by one machine (`#migrate`): the format they read, how a reading is marked, the
   renumbering map over the entry's parts, whether it moves anything, whether the stored reading states the old walk's
   counts, and the pure migration. */
/**
 * One of the two migrations: `M` its renumbering map, `T` the entry's text it reads.
 * @template M, T
 * @typedef {Object} Migration
 * @property {string} name
 * @property {string} format
 * @property {string} key
 * @property {(reading: {text_source?: ChainStep[] | unknown} | null | undefined) => boolean} marked
 * @property {(step: ChainStep | null | undefined) => boolean} isLayer
 * @property {(parts: {documentXml?: unknown, [member: string]: unknown}) => M | null} renumber the entry's parts, read member by member
 * @property {(map: M) => boolean} moves
 * @property {(text: T) => boolean} readable
 * @property {(reading: MigratedReading, map: M) => true | string} oldWalk
 * @property {(reading: MigratedReading, map: M, text: T, opts?: {at?: string | null}) => RefFields} migrated
 * @property {string} after
 * @property {string} noLayer
 */
/** @type {Migration<Renumbering, {paragraphs?: unknown}>} */
const N26_MIGRATING = Object.freeze({
    name: N26_MIGRATION, format: "docx", key: "n26", marked: n26Marked, isLayer: isDocxLayer,
    renumber: (parts) => docxRenumbering(parts.documentXml), moves: renumberingMoves,
    readable: (text) => Array.isArray(text.paragraphs),
    /* A reading of the old walk states the old walk's paragraph count; one that states the new count is N26's. */
    oldWalk: (reading, map) => {
      const ce = reading.container_extent;
      return !(ce && typeof ce === "object" && Number.isInteger(ce.paragraphs) && ce.paragraphs !== map.paragraphs.length)
        || "its paragraph count is not the pre-N26 walk's, so it was not read by the old walk";
    },
    migrated: n26MigratedReading,
    after: "read after N26 (its reading was written after the migration's cutoff)",
    noLayer: "the reading carries no docx text layer to mark, so nothing it holds was read from the paragraphs" });
/** @type {Migration<PptxRenumbering, {slides?: ({slide?: unknown, shapes?: Walked} | null)[] | null}>} */
const N439_MIGRATING = Object.freeze({
    name: N439_MIGRATION, format: "pptx", key: "n439", marked: n439Marked, isLayer: isPptxLayer,
    renumber: (parts) => pptxRenumbering(parts), moves: pptxRenumberingMoves,
    readable: (text) => Array.isArray(text.slides),
    /* A reading of the old walk states each slide's shape count as the old walk counted it. */
    oldWalk: (reading, map) => {
      const sl = reading.container_extent && typeof reading.container_extent === "object" ? reading.container_extent.slides : null;
      if (!Array.isArray(sl)) return true;
      const differs = map.slides.some((s) => Number.isInteger(s.slide) && sl[Number(s.slide) - 1]
        && Number.isInteger(sl[Number(s.slide) - 1]?.shapes) && sl[Number(s.slide) - 1]?.shapes !== s.shapes.length);
      return !differs || "its slides' shape counts are not the pre-N439 walk's, so it was not read by the old walk";
    },
    migrated: n439MigratedReading,
    after: "read after N439 (its reading was written after the migration's cutoff)",
    noLayer: "the reading carries no pptx text layer to mark, so nothing it holds was read from the slides" });
const MIGRATIONS = Object.freeze({ [N26_MIGRATION]: N26_MIGRATING, [N439_MIGRATION]: N439_MIGRATING });

/** @import { RecordCore } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { SqlHandle } from "../membership/index.mjs" */
/** @import { ListenerRefused } from "../member-roster/index.mjs" */
/** A registration taken (R24, R62, R72). @typedef {{ok: true, module: string}} Registered */
/** The storage's SQL, as this module runs it: `exec` runs one statement with its bindings and answers the rows it read. @typedef {SqlHandle} ExtractionSql */
/** The object's storage (or a test's stand-in), whose SQL holds this module's tables; read, never written. @typedef {{readonly sql: ExtractionSql}} ExtractionStorage */
/** A Durable Object's state (or a test's `{storage}` stand-in), or the storage itself; each member read, never written.
 *  @typedef {{readonly storage: ExtractionStorage, readonly blockConcurrencyWhile?: unknown, readonly waitUntil?: (run: Promise<unknown>) => void}
 *            | (ExtractionStorage & {readonly storage?: undefined, readonly blockConcurrencyWhile?: unknown, readonly waitUntil?: (run: Promise<unknown>) => void})} ExtractionContext */
/** The object's state, whose `waitUntil` carries a background run (R66, R68); read, never written. @typedef {{readonly waitUntil?: (run: Promise<unknown>) => void}} ObjectHost */
/** The object's bindings this module reads (`VERSION`, the workers it hands the reader). @typedef {{VERSION?: string, [binding: string]: unknown}} ExtractionEnv */
/** A reading's JSON and the digest of that text (R95). @typedef {{json: string, digest: string}} Serial */
/** A job a write owes, handed to the registrar (R102). @typedef {{kind: string, sha: string, cursor?: number | null | undefined, pages_left?: number, [member: string]: unknown}} OweEntry */
/** The registrar a write owes work through: answers `{ok, ...}`, or a promise of it. @typedef {(entry: OweEntry) => unknown} Registrar */
/** reading-pipeline's `read`, or a test's stand-in of its contract (R-SEAM). @typedef {typeof readDocument} DocumentReader */
/** reading-pipeline's `read` answer as this module's `read` answers it: with what it owed, when it owed work through the registrar (R102).
 *  @typedef {ReadAnswer & {owed?: Fields}} ReadAnswerOwed */
/** @import { ReadAnswer } from "../reading-pipeline/index.mjs" */
/** @import { HeldPart } from "../acquisition/index.mjs" */
/**
 * The one transcriber the composition root registers (R72): whether it is deployed, whether a project keeps the AI away,
 * and the transcription it makes for a member.
 * @typedef {{deployable: () => unknown, keptAway: (q: {project: string | null, use: string}) => Fields | null | undefined | false, transcription: (q: Fields) => unknown}} Transcriber
 */
/** A captured document as the plane hands it (its capture named by `capture.sha256`), read member by member.
 *  @typedef {StoredDocument | null | undefined} CaptureDocument */
/** A captured document's own members, as this module reads them: its capture, its profile (the format detected, the declared type), its parts.
 *  @typedef {{capture?: {sha256?: unknown, bytes?: number, content_type?: unknown, [member: string]: unknown} | null, profile?: DocumentProfile | null,
 *             parts?: DocumentPart[] | null, reading?: unknown, text_units?: TextUnit[] | null, text_units_over_bound?: number,
 *             text_units_skipped?: (WireSkip | null)[] | null, reading_justification?: unknown, locator?: unknown, [member: string]: unknown}} StoredDocument */
/** What promotion hands its steps (its R39), as R20's projection reads it: the bundle, its files, the author.
 *  @typedef {{bundleId?: string, files?: readonly ({path?: unknown, text?: unknown, [member: string]: unknown} | null)[] | null, author?: unknown, [member: string]: unknown} | null | undefined} PromotionFacts */
/** A document's profile, as this module reads it. @typedef {{format?: {format?: unknown, [member: string]: unknown} | null, source_content_type?: unknown, [member: string]: unknown}} DocumentProfile */
/** A part of a capture held in parts, as this module reads it. @typedef {{bytes?: number, sha256?: unknown, [member: string]: unknown}} DocumentPart */
/** A bundle's `data/provenance.json` as this module reads it (the documents it names). @typedef {{documents?: unknown, [member: string]: unknown}} ProvenanceFile */
/** A file record-core's `readFile` answers, or a test's stand-in: its inline text or content, read member by member.
 *  @typedef {{text?: unknown, content?: unknown, [member: string]: unknown} | string | null} HeldFile */
/** A ledger's call that owes work: its `registerJob` (synchronous) and `armJobs` after the commit (R102).
 *  @typedef {{registerJob?: Registrar, armJobs?: (() => unknown) | null}} RegistrarCall */
/**
 * What `read` is asked (R1, R18).
 * @typedef {Object} ReadCall
 * @property {string} [storeName]
 * @property {ExtractionEnv | null} [env]
 * @property {number | undefined} [budget]
 * @property {{cursor?: string | null} | undefined} [pieces]
 * @property {number | null} [ocrInvocations]
 * @property {RegistrarCall | null | false} [registrar]
 * @property {number[] | null} [killedPages]
 * @property {boolean} [skipKilled]
 * @property {unknown} [stampUnit]
 */
/** @import { Hid } from "../record-core/index.mjs" */
/** `noSha`'s refusal (R63), stated in `checks.mjs` and exported here beside `noSha`. @typedef {import("./checks.mjs").NoShaRefusal} NoShaRefusal */
/** @import { PdfRefusal, PdfTooLarge } from "../pdfstructure.mjs" */
/** @import { Detection } from "../formats.mjs" */
/** format-registry's detection over bytes in hand, which it answers at once (a Promise only for a range source, never handed here); a Promise
 *  reads as no detection, as its absent `format` always read.
 *  @param {Detection | Promise<Detection>} d @returns {Detection | null} */
const inHand = (d) => (d instanceof Promise ? null : d);
/** What `op=pdfstructure` serves (R31, R52, D-536): the `pdf` entry's structure (pdf-reader's R2), its text after tier 2's merge, its notes, the tier
 *  the escalation reached, the membership beside its links and the served text's provenance; the entry's other members as it answered them.
 *  @typedef {{ok: true, text: unknown, notes: string[], tier?: number, provenance?: unknown, links?: (MembershipLink | null)[] | null, [member: string]: unknown}} ServedStructure */
/** @import { MembershipLink } from "./filemembership.mjs" */
/** @import { EvidenceStore, EvidenceObject, EvidenceRange } from "../record-core/index.mjs" */
/** What a held read answers when it reads nothing (R80): `{ok, read: false, why, ...}`. @typedef {(why: string, more?: Fields) => Fields} Left */
/**
 * What the index is told beside the units (R22, R90, R111).
 * @typedef {Object} IndexOptions
 * @property {number} [wireOverBound]
 * @property {(WireSkip | null)[] | null} [wireSkipped]
 * @property {Piece | null} [more]
 * @property {boolean} [append]
 * @property {string} [batchKey]
 * @property {(() => boolean) | null} [guard]
 * @property {(() => void) | null} [after]
 */
/**
 * `reextractBasis`'s answer for a held reading (R80, R82): its bundle, the stored reading decoded, its JSON, the stored
 * locator and the stored PDF pages' text.
 * @typedef {{held: true, bundleId: string, reading: ReadingFields, json: string, locator: string | null, units: {page: number, text: string}[]}} ReextractBasis
 */
/**
 * What `readHeld` is asked (R80, R82, R102).
 * Every member is read and never written; an absent member and one handed as `undefined` are read alike (each takes its default).
 * `stampUnit` is handed to the reader only when it is a function.
 * @typedef {{readonly sha?: unknown, readonly storeName?: string | undefined, readonly env?: ExtractionEnv | null | undefined, readonly viewer?: unknown,
 *            readonly kind?: string | null | undefined, readonly defer?: boolean | undefined, readonly registerJob?: Registrar | null | undefined,
 *            readonly armJobs?: (() => unknown) | null | undefined, readonly killedPages?: number[] | null | undefined,
 *            readonly killedCursor?: unknown, readonly detail?: unknown, readonly halfBudgetPages?: unknown[] | null | undefined,
 *            readonly stampUnit?: unknown}} ReadHeldCall
 */
/**
 * The next piece of a text read in pieces (R90), as `readHeld` hands it on.
 * @typedef {{digest: string, document: CaptureDocument, bundleId: string, storeName: string, env: ExtractionEnv, left: Left, call?: RegistrarCall | null,
 *            ledger?: boolean, killedPages?: number[] | null, killedCursor?: unknown, halved?: boolean, stamp?: Function | null}} ContinueCall
 */
/**
 * An OCR entry's pass (R82, F9), as `readHeld` hands it on.
 * @typedef {{digest: string, heldReading: ReadingFields | null, bundleId: string, storeName: string, env: ExtractionEnv, left: Left,
 *            call?: RegistrarCall | null, killedPages?: number[] | null, detail?: unknown, halved?: boolean, stamp?: Function | null}} ContinueOcrCall
 */
/**
 * One OCR pass over a stored reading's unread pages (R82, R101).
 * @typedef {{digest: string, basis: ReextractBasis, env: ExtractionEnv, storeName: string, author: unknown, via: string, killedPages?: number[] | null,
 *            call?: RegistrarCall | null, halved?: boolean, stamp?: Function | null}} OcrPassCall
 */
/**
 * A re-read composed from a stored reading and the pages read again (R82, R71).
 * @typedef {{stored: ReadingFields, basis: ReextractBasis, i2text: unknown, chain: unknown, wiredTier: unknown, fmt: unknown, pages: number | null, env: ExtractionEnv,
 *            ocrNote?: unknown, tier3Candidate?: boolean, t3?: Tier3Pass | null, tier2note?: unknown}} ComposedRereadCall
 */
/**
 * What tier 3 answered of a pass (reading-pipeline's `tier3Extend`), as the composed re-read reads it: the pages it filled, those refused and those left.
 * @typedef {{filled: unknown[], refused?: unknown, left?: {cursor?: number | null, pages: unknown[]} | null}} Tier3Pass
 */
/**
 * What tier 4 answered (reading-pipeline's `tier4Extend`, its R29), as the transcription reads it: the text, chain and tier, its note, the pages the AI
 * filled and its engine (named whenever a page was filled), and an account or limit refusal relayed as given.
 * @typedef {{i2text: unknown, chain: unknown, wiredTier: unknown, aiNote: string | null, filled: unknown[], engine: {engine: string, version: string | null} | null,
 *            aiRefusal?: TranscriberAnswer}} Tier4Outcome
 */
/**
 * A re-read's write (R82, R71).
 * @typedef {{basis: ReextractBasis, sha: string, reading: ReadingFields, text: unknown, author: unknown, viewer?: unknown, ungated?: boolean, job?: OweEntry | null,
 *            call?: RegistrarCall | null}} WriteRereadCall
 */
/**
 * What R19's writer is handed.
 * @typedef {Object} WriteReadingCall
 * @property {string} bundleId
 * @property {string} captureSha
 * @property {ReadingFields} reading
 * @property {TextUnit[] | null} [textUnits]
 * @property {number} [textUnitsOverBound]
 * @property {(WireSkip | null)[] | null} [textUnitsSkipped]
 * @property {string | null} [profileFormat]
 * @property {unknown} [author]
 * @property {unknown} [justification]
 * @property {boolean | null} [composed]
 * @property {Piece | null} [more]
 */
/**
 * What `op=pdfstructure` is asked (R31–R35).
 * @typedef {{sha?: unknown, ocr?: unknown, cls?: unknown, session?: boolean, caps?: unknown, viewer?: unknown, author?: unknown, storeName?: string,
 *            env?: ExtractionEnv | null, ungated?: boolean}} PdfStructureCall
 */
/**
 * What `op=pagetranscribe` is asked (R71).
 * @typedef {{captureSha?: unknown, project?: unknown, cls?: unknown, session?: boolean, caps?: unknown, viewer?: unknown, by?: unknown, trace?: unknown,
 *            memberRef?: unknown, storeName?: string, env?: ExtractionEnv | null}} PageTranscribeCall
 */
/** The facts completeness is stated from (R36, R100), read by SQL from the stored reading.
 *  @typedef {{found: boolean | undefined, failure: string | undefined, basis: string | undefined, entities: boolean, tooLarge: boolean,
 *             ocrLeft: {pages?: unknown, cursor?: unknown} | null, tier3: boolean, pictures: number, refusedPages: number, pageCount: number | null}} CompletenessFacts */
/** A window a read stepped past, kept with the index state (R101; its own channel). @typedef {{at: unknown, why: string}} StatedWindow */
/** What a capture owes (R100). @typedef {{count: number, pages?: number, cursor?: number | null | undefined, pictures?: number}} Owed */
/** A run the wire skipped, as the reader states it (D-724), member by member. @typedef {{first?: unknown, last?: unknown, first_seq?: unknown, last_seq?: unknown, units?: unknown, [member: string]: unknown}} WireSkip */
/** A skipped run the index writes (D-724). @typedef {{first: unknown, firstExtent: string | undefined, first_seq: number, last: unknown, lastExtent: string | undefined, last_seq: number, units: number, side: string}} SkipRun */
/**
 * The text index's answer of a write (R22, R99): what was offered, written and left, the chain kind, the runs skipped and the batches.
 * @typedef {{offered: number, written: number, bytes: number, truncated: number, over_bound: number, wire_over_bound: number, unaddressable: number,
 *            unaddressed: Fields[], chain_kind: string, skipped: Fields[], skipped_named: number, state: string | null, why?: string,
 *            batches?: {landed: number, already: number, bytes: number}}} IndexOutcome
 */
/** What a registrar answered, as this module reads it: `ok`, its `reason`, and whether it already held the entry. @typedef {{ok?: unknown, reason?: unknown, existed?: unknown} | null | undefined} RegistrarAnswer */
/** The old shapes R105 (b) re-registers. @typedef {{first_range: number, cut_units: number, pages_unread: number, stated_bare: number}} ShapeCounts */
/** R105 (b)'s batch. @typedef {{migration: string, done: boolean, examined: number, registered: number, existed: number, refused: unknown, shapes: ShapeCounts}} ShapesRun */
/** R105 (a), (c)'s batch. @typedef {{migration: string, done: boolean, examined: number, ocr: number, ods: number, existed: number, refused: unknown}} OwedWorkRun */
/** R89's batch, with R105's steps that follow it. @typedef {{ok: boolean, migration: string, done: boolean, examined: number, owed: string[], r105?: OwedWorkRun, r105b?: ShapesRun}} RepairRun */
/** One migration's entry in `migrationCounts` (R110): the readings examined and migrated, whether it is done, when it last ran, whether it will retry,
 *  and the counts of the shapes it found (numbers as its row holds them, its own channel; R105 (b)'s six named shapes at zero where it has none).
 *  @typedef {{migration: string, examined: number, migrated: number, done: boolean, at: string | null, retry: boolean, counts: {[shape: string]: unknown}}} MigrationCount */
/** `migrationCounts`' answer (R110). @typedef {{ok: true, migrations: MigrationCount[]}} MigrationCounts */
/** R92's batch. @typedef {{ok: boolean, migration: string, done: boolean, examined: number, owed: string[], superseded: string[]}} PartRun */
/** An op's answer as the plane sends it (`{status, body}`). @typedef {{status: number, body: {[member: string]: unknown}}} OpAnswer */
/** What a request may read of a capture (R103): absent, over the request's bound (its size), or its bytes. @typedef {{absent?: true, over?: true, size?: number, bytes?: Uint8Array}} RequestBytes */
/** A migration's batch (R66, R68): what it examined, migrated, left unmoved and skipped.
 *  @typedef {{ok: boolean, migration: string, cutoff: number, done: boolean, examined: number, migrated: {capture_sha: string, moved: unknown}[], unmoved: number,
 *             skipped: {capture_sha: string, why: unknown}[]}} MigrationRun */
/** One candidate's outcome (R66, R68): "unmoved", a reason it was left as it is, `{waiting}` for bytes not yet held, or `{migrated, moved}`.
 *  @typedef {string | {waiting?: string, migrated?: true, moved?: unknown}} MigrateOutcome */
/** A run of units the index skipped, named (R22). @typedef {{from: string, to: string, units: number, side: string, first_seq: number, last_seq: number}} SkippedRun */
/**
 * A capture's completeness (R36, R100): its state, the index's counts and counters, the runs skipped, what is owed, why it ended.
 * @typedef {{state: unknown, failure?: string, why?: string | null, counts?: {offered: number, written: number, over_bound: number, unaddressable: number,
 *            truncated: number, skipped_named: number}, counters?: {written: number, skipped: number, owed: number, failed: number}, skipped?: SkippedRun[],
 *            owed?: {pages?: number, cursor?: number | null | undefined, pictures?: number}, stated_units?: StatedWindow[]}} Completeness
 */
/** A route's parsed body, as the ops read it. @typedef {{document?: CaptureDocument, sha?: unknown, captureSha?: string | null, limit?: number} | null | undefined} ExtractionOpBody */
/** A chain's steps as the piece folding reads them (`textchain`'s). @typedef {{extent?: {kind?: unknown, pages?: number[], part?: unknown} | null, [member: string]: unknown}} PieceStep */
/** A chain's part over its pages (S25). @typedef {{pages: number[], chain: PieceStep[]}} ChainPart */
/** A transcriber's or agent-worker's answer, relayed (R71, R75), member by member as this module reads it.
 *  @typedef {{ok?: unknown, reason?: unknown, code?: unknown, ending?: unknown, refused?: unknown, translation?: unknown, says?: unknown, status?: unknown, [member: string]: unknown}} TranscriberAnswer */
/**
 * The registrar a write owes work through (R102): `owe` hands it an entry, `arm` arms the jobs after the commit.
 * @typedef {Object} OwingVia
 * @property {(entry: OweEntry) => RegistrarAnswer | PromiseLike<RegistrarAnswer>} owe
 * @property {() => Promise<void>} arm
 */
/** The reading notice (R24): what each write of a reading hands its listeners, in the write's transaction. `chainBefore` is the
 *  stored text source before the write as it was held, `unitsBefore` the capture's indexed units before it (null when never indexed).
 *  @typedef {{bundleId: string, captureSha: string, reading: ReadingFields, chainBefore: unknown, chainAfter: unknown[] | null,
 *             unitsBefore: TextUnit[] | null, indexed: IndexOutcome | null, author: unknown}} ReadingNotice */
/** The index notice (R62): what each `indexTestimony` write hands its listeners.
 *  @typedef {{bundleId: string, captureSha: string, indexed: IndexOutcome | null, author: unknown, container: string}} IndexNotice */
/** A listener of the reading notice (R24). @typedef {(facts: ReadingNotice) => unknown} ReadingListenerFn */
/** A listener of the index notice (R62). @typedef {(facts: IndexNotice) => unknown} IndexListenerFn */
/** A registered listener (R24, R62), run in `MODULE_ORDER`. @template F @typedef {{module: string, fn: F, rank: number, seq: number}} Listener */
/** reading-pipeline's read hooks for this storage (R69): `afterRead` runs once a reading's write commits (its answer read member by member, `ran` and
 *  `failed` each kept only where it is a list); `wants`, where the registry has it, says whether any hook runs for a class.
 *  @typedef {{afterRead: (facts: Fields) => unknown, wants?: (captureClass: string | null) => unknown}} ReadHooks */
/** An answer that may be a refusal, as this module reads it. @typedef {{ok?: unknown, reason?: unknown} | null | undefined} Answer */
/**
 * What this module asks of calibration's services (its R10–R12).
 * @typedef {Object} CalibrationSeam
 * @property {(q: unknown) => unknown} [liveCalibration]
 * @property {(module: string, fn: (e: CalibrationEvent) => unknown) => Answer} [onCalibration]
 * @property {(q: {supersededId?: string, limit: number}) => {supersessions?: (Supersession | null | undefined)[] | null, truncated?: unknown} | null | undefined} [worseSupersessions]
 */
/** calibration's notice of a new calibration (its R12), as `obligationsFor` reads it: its drift, a verdict or an object naming one.
 *  @typedef {{drift?: {verdict?: unknown, drift?: unknown, raises_obligation?: unknown} | string | null, supersedes?: string | null} | null | undefined} CalibrationEvent */
/** A transcription bound to a calibration its chain names (R39), as `driftFor` reads it from its own rows.
 *  @typedef {{id: string, capture_sha: string, bundle_id: string, calibration_id: string, derivation_cap_recorded: string | null}} BoundDrift */
/** R39's obligations, bounded (`limit`, `truncated`); `unavailable` when calibration is not reachable.
 *  @typedef {(BoundDrift & DriftObligation)[] & {limit: number, truncated: boolean, unavailable?: boolean, supersessionsTruncated?: boolean}} DriftList */
/** `op=calibrationdrift`'s answer (R39). @typedef {{ok: true, engine?: unknown, obligations: (BoundDrift & DriftObligation)[], count: number, limit: number,
 *  truncated: boolean, regraded: 0, undetermined?: string, why: string}} DriftAnswer */
/** @import { DriftObligation, Supersession } from "./drift.mjs" */
/**
 * What this module asks of provenance's services (R65).
 * @typedef {Object} ProvenanceSeam
 * @property {(digest: string) => {bundleId?: string | null, bytes?: number | null, [member: string]: unknown} | null | undefined} [homeOf]
 * @property {(digest: string) => readonly HeldPart[] | null} [partsOf] the register's parts of a whole (provenance's R78), handed on to `acquisition.readRange` as they are
 * @property {(module: string, spec: {project: (t: TestimonyFacts) => {indexed: number}}) => Answer} [onTestimony]
 */
/** The testimony path's fields the index reads (R61, R65). @typedef {{bundleId: string, captureSha: string, words: unknown, author: unknown}} TestimonyFacts */
/** What this module asks of promotion (its R39). @typedef {{registerStep?: (module: string, step: {project: (c: PromotionFacts) => unknown}) => Answer}} PromotionSeam */
/**
 * The first call's options (K61).
 * @typedef {Object} ExtractionOptions
 * @property {RecordCore} [record]
 * @property {Membership | null} [membership]
 * @property {CalibrationSeam | null} [calibration]
 * @property {PromotionSeam | null} [promotion]
 * @property {ProvenanceSeam | null} [provenance]
 * @property {ObjectHost | null} [host]
 * @property {ExtractionEnv | null} [env]
 * @property {ReadHooks | null} [readHooks]
 * @property {DocumentReader | null} [reader]
 */
/**
 * A row of this module's own tables (its own channel), column by column as the statements here name them: each statement
 * reads only the columns it names (a column a JSON path names, `json_extract`'s value).
 * @typedef {Object} StoredRow
 * @property {string} after
 * @property {string} at
 * @property {string} bundle_id
 * @property {string} capture_sha
 * @property {string} chain_kind
 * @property {string} extent
 * @property {string} first_extent
 * @property {string} first_ref
 * @property {string} kept_at
 * @property {string} last_extent
 * @property {string} last_ref
 * @property {string} reading
 * @property {string} reading_sha256
 * @property {string} ref
 * @property {string} side
 * @property {string} state
 * @property {string} text
 * @property {string} version
 * @property {string} name
 * @property {string} key
 * @property {string | null} asserted_by
 * @property {string | null} asserted_standing
 * @property {string | null} calibrations
 * @property {string | null} capture_format
 * @property {string | null} compared
 * @property {string | null} counts
 * @property {string | null} cursor
 * @property {string | null} derivation_cap
 * @property {string | null} ended_why
 * @property {string | null} engines
 * @property {string | null} justification
 * @property {string | null} label
 * @property {string | null} line_rows
 * @property {string | null} origin
 * @property {string | null} pos
 * @property {string | null} pos_kind
 * @property {string | null} pos_ref
 * @property {string | null} provenance
 * @property {string | null} ref_key
 * @property {string | null} ref_kind
 * @property {string | null} retry
 * @property {string | null} stated
 * @property {string | null} terminal_step
 * @property {string | null} text_sha256
 * @property {string | null} undetermined
 * @property {string | null} content_type
 * @property {number} cutoff
 * @property {number} done
 * @property {number} entity_count
 * @property {number} examined
 * @property {number} first_seq
 * @property {number} found
 * @property {number} last_seq
 * @property {number} migrated
 * @property {number} more
 * @property {number} offered
 * @property {number} over_bound
 * @property {number} seq
 * @property {number} skipped_named
 * @property {number} steps
 * @property {number} transcribed
 * @property {number} truncated
 * @property {number} unaddressable
 * @property {number} units
 * @property {number} written
 * @property {number} n
 * @property {number} c
 * @property {string | null} kind
 * @property {number} cut
 * @property {number | null} read_through
 * @property {number | null} reader_version
 * @property {number | null} rescan
 * @property {number | null} total
 * @property {number | null} words_read
 * @property {number | null} v
 * @property {string | number | null} basis
 * @property {string | number | null} bt
 * @property {string | number | null} cells
 * @property {string | number | null} cf
 * @property {string | number | null} container
 * @property {string | number | null} en
 * @property {string | number | null} et
 * @property {string | number | null} failure
 * @property {string | number | null} ft
 * @property {string | number | null} gt
 * @property {string | number | null} held
 * @property {string | number | null} i
 * @property {string | number | null} ol
 * @property {string | number | null} orf
 * @property {string | number | null} p
 * @property {string | number | null} pc
 * @property {string | number | null} prov
 * @property {string | number | null} pu
 * @property {string | number | null} t3
 * @property {string | number | null} tc
 * @property {string | number | null} tl
 * @property {string | number | null} tlk
 * @property {string | number | null} tt
 * @property {string | number | null} ts
 * @property {string | number | null} ut
 * @property {string | number | null} wt
 */

/** @type {WeakMap<object, Extraction>} */
const instances = new WeakMap();

/**
 * A reading (reading-pipeline's shape, or the copy this module stored, its own channel), member by member as this module
 * reads it; every member may be missing.
 * @typedef {Object} ReadingFields
 * @property {unknown} [found]
 * @property {unknown} [failure]
 * @property {(ReadingEntity | null | undefined)[] | undefined} [entities]
 * @property {unknown} [basis]
 * @property {{pages?: number, cursor?: unknown} | null} [ocr_left] reading-pipeline's states its cursor `unknown`; this module's own writes a page number or null
 * @property {unknown} [tier3_candidate]
 * @property {number | null} [page_count]
 * @property {({page?: number, reason?: unknown} | null)[]} [ocr_refused]
 * @property {unknown} [at]
 * @property {unknown} [content_type]
 * @property {unknown} [reader_version]
 * @property {unknown} [page_boxes]
 * @property {unknown} [container_extent]
 * @property {unknown} [metadata]
 * @property {unknown[]} [folio_pages]
 * @property {unknown} [text_source]
 * @property {unknown} [read_from_text]
 * @property {unknown} [text_tier]
 * @property {unknown} [provenance]
 * @property {unknown} [odsTooLarge]
 * @property {unknown} [text_container]
 * @property {unknown} [words_total]
 * @property {unknown} [text_glyphs]
 * @property {unknown} [cells]
 * @property {unknown} [cells_held]
 * @property {unknown} [omitted]
 * @property {unknown} [too_large]
 * @property {unknown} [facts]
 * @property {unknown} [reextracted]
 * @property {unknown} [piece_chain]
 * @property {unknown} [reason]
 * @property {unknown} [untested]
 * @property {unknown} [migrated]
 * @property {unknown} [words_read]
 * @property {unknown} [pictures_unread]
 * @property {unknown} [date] the date a reading states of its document, read by its readers (`readingOf`) as a string where it is one
 */
/** R30's answer: the stored reading decoded, its chain, page count, container extent, page boxes, text container and capture format.
 *  @typedef {{reading: ReadingFields | null, chain: unknown[] | null, pageCount: number | null, containerExtent?: unknown, pageBoxes?: unknown,
 *             textContainer: string | null, captureFormat: string | null}} HeldReading */
/** `readingFor`'s answer (R27, R76–R78, R88–R94, R100): a digest whose reading is not held answers `found: false` with no reading; a read one, its
 *  reading and what is known of it, each member absent where its requirement says (withheld with the bundle, or not stated).
 * @typedef {Object} ReadingAnswer
 * @property {true} ok
 * @property {boolean} found
 * @property {string} capture_sha
 * @property {ReadingFields | null} reading
 * @property {string | null} [bundle_id]
 * @property {string | null} [content_type]
 * @property {number | null} [reader_version]
 * @property {boolean} [reader_found]
 * @property {number} [entity_count]
 * @property {string} [at]
 * @property {ReadingOrigin} [origin]
 * @property {TextProvenanceAnswer} [text_provenance]
 * @property {{kept: number, limit: number, truncated: boolean, readings: Fields[]}} [reading_history]
 * @property {number[]} [unread_pages]
 * @property {string} [unread_says]
 * @property {true} [repairable]
 * @property {{key: string, bytes: number}[]} [reading_omitted]
 * @property {AnsweredUnit[]} [text_units]
 * @property {number | null} [next]
 * @property {Completeness} [completeness]
 * @property {number} [units_total]
 * @property {number | null} [bytes]
 * @property {string} [format]
 * @property {boolean} [more]
 * @property {number | null} [read_through]
 * @property {number | null} [total]
 */
/** Whose reading this is (R21).
 *  @typedef {{state: "undetermined" | "composed", why: string} | {state: "asserted", asserted_by: string | null, standing: string | null, justification: string | null, why: string}} ReadingOrigin */
/** How the reading's text was produced (R27), or that nobody recorded it.
 *  @typedef {{transcribed: boolean, terminal_step: string | null, engines: unknown, derivation_cap: string | null, steps: number, chain: unknown, says: string}
 *           | {recorded: false, why: string}} TextProvenanceAnswer */
/** A unit as `op=reading` answers it (R76, R107).
 *  @typedef {{extent: UnitExtent | null, reference: string, text: string, truncated: boolean, kind: string | null, lineRows?: unknown, undetermined?: unknown}} AnsweredUnit */
/** `cellsOf`'s answer (R98): the cells and the rows they cover, or `{cells: null, reason, why}`.
 *  @typedef {{cells: unknown[], interpreted: CellsExtent | null, next_row: number | null} | {cells: null, reason: string, why: string, [member: string]: unknown}} HeldCells */
/** A unit of the text index as `unitsOf` answers it (R36, R107; its own channel decoded).
 *  @typedef {{extent: UnitExtent | null, ref: string, text: string, truncated: boolean, seq: number, chain_kind: string, kind: string | null, lineRows?: unknown,
 *             undetermined?: unknown}} StoredUnit */
/** `unitsOf`'s answer (R36, R76, R100): a page of the capture's units, `next` when more follow, and the index's state, counters and counts.
 *  @typedef {{capture_sha: unknown, units: StoredUnit[], next?: number, state: unknown, [member: string]: unknown}} UnitsPage */
/** An entity of a reading (reading-pipeline's), as R19's writer reads it.
 *  @typedef {{key?: unknown, kind?: unknown, ref?: unknown, label?: unknown, occurrences?: unknown, source?: unknown, [member: string]: unknown}} ReadingEntity */
/** What R19's writer answers (R19, R22, R24, R69, R97): the history kept, the index's outcome, each listener's answer, the origin, the after-read
 *  run, and a statement or the parts omitted when the reading was too large.
 *  @typedef {{kept: KeptReading, indexed: IndexOutcome | null, listeners: {[module: string]: unknown}, origin: string, afterRead: Promise<AfterReadOutcome> | null,
 *             stated?: unknown, reading?: ReadingFields, omitted?: Fields[], changed?: never}} ReadingWrite */
/** A re-read's write (R34, R71, R103): written or not, a changed basis, a rollback, and what the listeners, the index and the registrar reported.
 *  @typedef {{ok: boolean, changed?: boolean, rolledBack?: boolean, staled?: number, observed?: unknown, compared?: unknown, afterRead?: AfterReadOutcome | null,
 *             indexed?: {written: number, offered: number, over_bound: number}, registration?: Fields}} RereadWrite */
/** One OCR pass's outcome (R82, R101, R106).
 *  @typedef {{filled: unknown[], transient: boolean, why?: string, killed?: unknown[], changed?: boolean, w?: RereadWrite, summary?: Fields, stated?: unknown[],
 *             entry?: OweEntry, registration?: unknown}} OcrPassAnswer */
/** The history's answer of a write (R23). @typedef {{seq: number, added: boolean, compared: unknown}} KeptReading */
/** The after-read hooks' outcome (R69). @typedef {{ran: unknown[], failed: unknown[]}} AfterReadOutcome */
/** A text unit (reading-pipeline R15, or a `capture_text` row decoded), as this module reads it.
 *  @typedef {{extent?: UnitExtent | null, text?: unknown, ref?: unknown, truncated?: unknown, seq?: unknown, kind?: unknown, [member: string]: unknown}} TextUnit */
/** A unit's extent (`textchain`'s), as this module reads it. @typedef {{kind?: unknown, page?: number, [member: string]: unknown}} UnitExtent */
/** reading-pipeline's R40 answer of a piece, as `pieceOf` reads it.
 *  @typedef {{more?: unknown, cursor?: unknown, next?: unknown, read_through?: unknown, total?: unknown, piece?: {words?: unknown} | null}} PieceAnswer */
/** A piece's state as the index state keeps it (R90). @typedef {{more: boolean, cursor: string | null, read_through: unknown, total: unknown, words: unknown}} Piece */

/* R82 (F4): reading-pipeline R37's mark. A failed reading that carries it failed for a cause outside the document. */
/** @type {(r: ReadingFields | null | undefined) => boolean} */
const failedTransiently = (r) => !!r && r.found === false && r.failure === "transient"
  && !(Array.isArray(r.entities) && r.entities.length);
/* (fix round 5, E1) reading-pipeline's sentence for a document it did not read as text, in either of its two causes. */
/** @type {(r: ReadingFields | null | undefined) => boolean} */
const notReadAsText = (r) => !!r && r.found === false && r.failure === "final" && typeof r.basis === "string"
  && !(Array.isArray(r.entities) && r.entities.length)
  && [localize("reading-pipeline.index.multipart", "multipart"),
      localize("reading-pipeline.index.non_textual_large", "non-textual or too large")]
       .some((why) => r.basis === localize("reading-pipeline.index.document_not_read_text", "the document was not read as text ({why}), so no reading was attempted", { why }));
/* (fix round 6, G13; R90) reading-pipeline's R40 answer of a piece, as the index state keeps it: `more` while pieces follow, the `cursor` of
   the next (its own object, kept as JSON), how far the text is read (`chars_through` of `chars_total`) and the piece's words; null for a read
   that is not in pieces (every other read). */
/** @type {(out: PieceAnswer | null | undefined) => Piece | null} */
const pieceOf = (out) => (out && typeof out.more === "boolean"
  ? { more: out.more, cursor: typeof out.cursor === "string" ? out.cursor : typeof out.next === "string" ? out.next : null, read_through: out.read_through ?? null,
      total: out.total ?? null, words: out.piece && Number.isFinite(out.piece.words) ? out.piece.words : 0 } : null);
/* (fix round 6, G13; R90) a reading whose units came from a text (reading-pipeline R32, R33): the only kind read in pieces. */
/** A bundle's documents (`data/provenance.json`'s `documents`): `Array.isArray` itself. @type {(v: unknown) => v is (StoredDocument | null)[]} */
const isDocumentList = (v) => Array.isArray(v);
/** @type {(r: unknown) => boolean} */
const textReading = (r) => !!r && typeof r === "object";
/* R82 (F9): the author the ledger's own continuation of a re-read is stamped with. */
const PLANE_AUTHOR = "plane:pending-work";

/* A Durable Object's own state (the composition root's `ctx`), as against a test's `{storage}` stand-in: what the
   object composes, `provenance` (R65) and the N26 and N439 migrations' background run (R66, R68), is reached only on one. */
/** @type {(ctx: ExtractionContext) => ctx is {readonly storage: ExtractionStorage, readonly blockConcurrencyWhile?: unknown, readonly waitUntil?: (run: Promise<unknown>) => void}} */
const isObjectState = (ctx) => !!ctx && typeof ctx.blockConcurrencyWhile === "function";

/** K61: the one Extraction for this object's storage. `opts` is read on the first call only: `env` (the object's
 *  bindings: PDF_WORKER, OCR_WORKER, VERSION), `record` (`recordOf(ctx)`), `membership` (`membershipOf(ctx)`),
 *  `calibration` (`calibrationOf(ctx)`: its R10–R12), `promotion` (whose `registerStep`
 *  this module's projection joins, R20), `provenance` (whose testimony slot its index joins, R65: `provenanceOf(ctx)`
 *  on a Durable Object's state, which composes provenance before this module) and `host` (the state whose
 *  `waitUntil` carries R66's and R68's run). A test may pass its own. The first call registers this module's figures (R67).
 *  @param {ExtractionContext} ctx @param {ExtractionOptions} [opts] @returns {Extraction} */
export function extractionOf(ctx, opts = {}) {
  const storage = ctx && ctx.storage ? ctx.storage : ctx;
  let x = instances.get(storage);
  if (!x) {
    const record = opts.record ?? recordOf(ctx);
    x = new Extraction(storage, { ...opts, record, membership: opts.membership ?? membershipOf(ctx, { record }),
                                  calibration: opts.calibration ?? calibrationOf(ctx, { record }),
                                  provenance: opts.provenance ?? (isObjectState(ctx) ? provenanceOf(ctx) : null),
                                  host: opts.host ?? (isObjectState(ctx) ? ctx : null) });
    instances.set(storage, x);
    x.registerFigures();
  }
  return x;
}

export class Extraction {
  /** @type {ExtractionSql} */ #sql;
  /** @type {ExtractionStorage} */ #storage;
  /** @type {Listener<ReadingListenerFn>[]} */ #listeners = [];
  /** @type {Listener<IndexListenerFn>[]} */ #indexListeners = [];
  #declared = false; #stepped = false; #calListening = false;
  #testified = false; #counted = false;
  /** @type {ObjectHost | null} */ #host = null;
  /** @type {ProvenanceSeam | null} */ #provenance = null;
  /** @type {Promise<unknown> | null} */ #migrationRun = null;
  /** @type {ReadHooks | null} */ #readHooks = null;
  /** @type {{module: string, t: Transcriber} | null} */ #transcriber = null;
  /** @type {WeakMap<object, Serial>} */ #serials = new WeakMap();
  /** @type {Registrar | null} */ #owe = null;
  /** @type {Promise<unknown> | null} */ #repairRun = null;
  /** @type {DocumentReader} */ #reader = readDocument;

  /** @param {ExtractionStorage} storage @param {ExtractionOptions} [opts] */
  constructor(storage, { record, membership = null, calibration = null, promotion = null, provenance = null, host = null,
                         env = {}, readHooks = null, reader = null } = {}) {
    /* the reader (reading-pipeline's `read`); a test hands a stand-in of its contract where the real one has not merged (R-SEAM) */
    this.#reader = typeof reader === "function" ? reader : readDocument;
    this.#storage = storage;
    this.#sql = storage.sql;
    this.#host = host;
    this.#readHooks = readHooks && typeof readHooks.afterRead === "function" ? readHooks : null;
    /* extractionOf always hands the record (its own, else recordOf(ctx)); a construction without one fails at its first use, as before */
    this.core = /** @type {RecordCore} */ (record);
    this.membership = membership;
    this.calibration = calibration;
    this.env = env || {};
    this.#provenance = provenance;
    if (promotion) this.joinPromotion(promotion);
    if (calibration) this.listenToCalibration(calibration);
    if (provenance) this.joinTestimony(provenance);
  }

  /** This module's own rows (its own channel), decoded column by column.
   *  @param {string} q @param {...unknown} a @returns {StoredRow[]} */
  #rows(q, ...a) { return /** @type {StoredRow[]} */ ([...this.#sql.exec(q, ...a)]); }
  /** @param {string} q @param {...unknown} a @returns {StoredRow | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? r[0] ?? null : null; }
  /** The row a statement is known to answer: an aggregate with no GROUP BY (SQL answers it one row, always), or the row of a capture the caller
   *  has just read in the same synchronous step. So the throw is never reached; a missing row threw a TypeError reading a member of null before,
   *  and throws one here.
   *  @param {string} q @param {...unknown} a @returns {StoredRow} */
  #rowOf(q, ...a) { const r = this.#one(q, ...a); if (!r) throw new TypeError("the statement answered no row"); return r; }
  /** @param {string} t @returns {string[]} */
  #cols(t) { return this.#rows(`PRAGMA table_info(${t})`).map((r) => r.name); }

  /* The viewer gate (membership R43): whether a viewer may see a bundle, and a redactor that withholds the ids a
     viewer may not see (K57: the small helper copied, the predicate membership's). */
  /** @param {string | null | undefined} bundleId @param {unknown} viewer @returns {boolean} */
  #sees(bundleId, viewer) {
    if (this.membership && typeof this.membership.inSight === "function") return this.membership.inSight(bundleId, viewer);
    const g = viewerPredicate(viewer);
    return !!bundleId && !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id=? AND (${g.sql})`, bundleId, ...g.args);
  }
  /** @param {unknown} viewer @returns {(id: string | null | undefined) => string | null} */
  #redactor(viewer) {
    const gate = viewerPredicate(viewer);
    if (gate.scope === "member") return (id) => id ?? null;
    if (gate.scope === "DENY") return (id) => (id ? null : id ?? null);
    /** @type {Map<string, boolean>} */
    const memo = new Map();
    return (id) => {
      if (!id) return id ?? null;
      if (!memo.has(id))
        memo.set(id, !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`, id, ...gate.args));
      return memo.get(id) ? id : null;
    };
  }

  /* ---- boot (layers.md ruling 3) ---- */

  /** This module's tables at every boot, idempotent and in the order the legacy store ran them: the derived
   *  `reading_ref_terms` dropped when it lacks `src` (REC-40: its key changed); `reading_refs` renamed out of the
   *  way when it lacks `occurrence` (D-454: every row kept, copied forward after the schema), its two indexes
   *  dropped with it; the additive columns before and after the schema (REC-143); the full-text index and its
   *  triggers; the purge declaration (R49); and the bounded name-term backfill (R37). */
  migrate() {
    { const c = this.#cols("reading_ref_terms"); if (c.length && !c.includes("src")) this.#sql.exec(`DROP TABLE reading_ref_terms`); }
    {
      const c = this.#cols("reading_refs");
      if (c.length && !c.includes("occurrence")) {
        this.#sql.exec(`ALTER TABLE reading_refs RENAME TO reading_refs_preoccurrence`);
        this.#sql.exec(`DROP INDEX IF EXISTS reading_refs_ref`);
        this.#sql.exec(`DROP INDEX IF EXISTS reading_refs_bundle`);
      }
    }
    const addColumns = () => {
      for (const [table, column, decl] of ADDITIVE_COLUMNS) {
        const have = this.#cols(table);
        if (have.length && !have.includes(column)) this.#sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
      }
    };
    addColumns();
    const bare = EXTRACTION_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    for (const st of bare.split(";")) { const t = st.trim(); if (t) this.#sql.exec(t); }
    {
      const old = this.#cols("reading_refs_preoccurrence");
      if (old.length) {
        /** @type {(c: string) => string} */
        const col = (c) => (old.includes(c) ? c : "NULL");
        this.#sql.exec(
          `INSERT OR IGNORE INTO reading_refs
             (capture_sha,bundle_id,ref,ref_kind,ref_key,label,pos_kind,pos,pos_ref,occurrence,seq)
           SELECT capture_sha, bundle_id, ref, ${col("ref_kind")}, ${col("ref_key")}, ${col("label")},
                  ${col("pos_kind")}, ${col("pos")}, ${col("pos_ref")},
                  CASE WHEN ${col("pos_kind")} IS NOT NULL AND ${col("pos")} IS NOT NULL
                       THEN ${col("pos_kind")} || ':' || ${col("pos")} ELSE '' END, 0
             FROM reading_refs_preoccurrence`);
        this.#sql.exec(`DROP TABLE reading_refs_preoccurrence`);
      }
    }
    addColumns();
    this.#sql.exec(JOB_BATCHES_DDL);
    /* REC-91: the text index is EXTERNAL CONTENT over `capture_text`, rowid aligned, kept by triggers (a plain
       `DELETE FROM capture_text_fts` answers SQLITE_CORRUPT_VTAB on workerd, measured). `INSERT OR REPLACE` into
       `capture_text` fires no delete trigger, so the writer deletes and plainly inserts (R22). Here and not in the
       schema text because a trigger carries `;` inside BEGIN/END. */
    this.#sql.exec(
      `CREATE VIRTUAL TABLE IF NOT EXISTS capture_text_fts USING fts5(
         text, content='capture_text', content_rowid='rowid', tokenize='unicode61')`);
    this.#sql.exec(
      `CREATE TRIGGER IF NOT EXISTS capture_text_ai AFTER INSERT ON capture_text BEGIN
         INSERT INTO capture_text_fts(rowid, text) VALUES (new.rowid, new.text);
       END`);
    this.#sql.exec(
      `CREATE TRIGGER IF NOT EXISTS capture_text_ad AFTER DELETE ON capture_text BEGIN
         INSERT INTO capture_text_fts(capture_text_fts, rowid, text)
           VALUES ('delete', old.rowid, old.text);
       END`);
    this.#sql.exec(
      `CREATE TRIGGER IF NOT EXISTS capture_text_au AFTER UPDATE ON capture_text BEGIN
         INSERT INTO capture_text_fts(capture_text_fts, rowid, text)
           VALUES ('delete', old.rowid, old.text);
         INSERT INTO capture_text_fts(rowid, text) VALUES (new.rowid, new.text);
       END`);
    this.declareTables();
    this.#backfillRefTerms(500);
    this.startMigrations();
  }

  /** R49: the reading tables declared to record-core's purge, keyed to their bundle; two whole-store only; the
   *  migrations' row exempt (R66, R68). */
  declareTables() {
    if (this.#declared || !this.core || typeof this.core.declarePurge !== "function") return false;
    const answer = this.core.declarePurge("extraction",
      [...EXTRACTION_TABLES, ...EXTRACTION_WHOLE_ONLY.map((name) => ({ name, keys: [] }))], { exempt: [...EXTRACTION_EXEMPT] });
    if (answer && answer.ok === false)
      throw new Error(`extraction: record-core refused its purge declaration: ${answer.reason} (${answer.table})`);
    this.#declared = true;
    return true;
  }

  /* ---- registrations (R20, R24, R40) ---- */

  /** R20 (K31): joins every promotion through promotion's `registerStep` (its R39): the projection below runs in
   *  the promotion's transaction, in the modules' order. */
  /** @param {PromotionSeam | null | undefined} promotion @returns {boolean} */
  joinPromotion(promotion) {
    if (this.#stepped || !promotion || typeof promotion.registerStep !== "function") return false;
    const r = promotion.registerStep("extraction", { project: (c) => this.projectPromotion(c) });
    this.#stepped = !(r && r.ok === false);
    return this.#stepped;
  }

  /** R65 (provenance R52, K763): the testimony path's index, registered once in provenance's testimony slot as a
   *  projection. The slot runs it inside the promotion's transaction, in the modules' order, over the path's own
   *  fields: `indexTestimony` (R61) over the words, answering `{indexed}`, R61's `written`. Its R62 notice runs as R61
   *  states, and a throw from it is not caught, so the whole promotion rolls back. */
  /** @param {ProvenanceSeam | null | undefined} provenance @returns {boolean} */
  joinTestimony(provenance) {
    if (this.#testified || !provenance || typeof provenance.onTestimony !== "function") return false;
    const r = provenance.onTestimony("extraction", {
      project: (t) => ({ indexed: this.indexTestimony({ bundleId: t.bundleId, captureSha: t.captureSha, words: t.words,
                                                        author: t.author }).written }) });
    this.#testified = !(r && r.ok === false);
    return this.#testified;
  }

  /** R67 (record-core R63): this module's figures for `op=stats` and purge's proof, registered once per storage. A
   *  record with no seam (a test's stand-in) is left alone; a refusal (another module reporting `textUnits`, or this
   *  module registering twice) is a defect of the wiring and throws, as the purge declaration's does. */
  registerFigures() {
    if (this.#counted || !this.core || typeof this.core.registerCounts !== "function") return false;
    const answer = this.core.registerCounts("extraction", [...Extraction.COUNT_KEYS], (hid) => this.counts(hid));
    if (answer && answer.ok === false)
      throw new Error(`extraction: record-core refused its figures: ${answer.reason}${answer.heldBy ? ` (held by ${answer.heldBy})` : ""}`);
    this.#counted = true;
    return true;
  }

  /** R40: registered with `calibration.onCalibration` (R12 there). */
  /** @param {CalibrationSeam | null | undefined} calibration @returns {boolean} */
  listenToCalibration(calibration) {
    this.calibration = calibration || this.calibration;
    if (this.#calListening || !calibration || typeof calibration.onCalibration !== "function") return false;
    const r = calibration.onCalibration("extraction", (e) => this.obligationsFor(e));
    this.#calListening = !(r && r.ok === false);
    return this.#calListening;
  }

  /** R24: a later module registers once, a malformed or repeated registration refused by membership's
   *  `listenerRefusal` (its R81, N202: the one site of LISTENER_MALFORMED and LISTENER_DECLARED); its function runs
   *  after each write, in the same transaction, in `MODULE_ORDER` (membership R83) whatever order they registered
   *  in, with `unitsBefore` (the capture's indexed units before the write, null when never indexed), and a throw
   *  fails the whole write. */
  /** @param {unknown} module @param {unknown} fn @returns {Registered | ListenerRefused} */
  onReading(module, fn) { return this.#register(this.#listeners, module, fn); }

  /** R62 (N294): the index notice, registered as R24's are, raised after each `indexTestimony` write (R61) and
   *  never by R19's writer, whose index outcome reaches its listeners as R24's `indexed`. */
  /** @param {unknown} module @param {unknown} fn @returns {Registered | ListenerRefused} */
  onIndexed(module, fn) { return this.#register(this.#indexListeners, module, fn); }

  /** @template F @param {Listener<F>[]} list @param {unknown} module @param {unknown} fn @returns {Registered | ListenerRefused} */
  #register(list, module, fn) {
    const refused = listenerRefusal(list, module, fn);
    if (refused) return refused;
    /* membership's listenerRefusal refuses all but a module's name and a function (its R81) */
    const name = /** @type {string} */ (module);
    const run = /** @type {F} */ (fn);
    const i = MODULE_ORDER.indexOf(name);
    list.push({ module: name, fn: run, rank: i === -1 ? Infinity : i, seq: list.length });
    list.sort((a, b) => (a.rank - b.rank) || (a.seq - b.seq));
    return { ok: true, module: name };
  }

  /* ---- reading (R1, R18) ---- */

  /** R1, R18: reads a stored capture (`reading-pipeline.read`, its R24) with this object's evidence store, bindings and the
   *  instance's jurisdiction view (R18), and records the digest of the reading it composed (R21).
   *  @param {CaptureDocument} document
   *  @param {ReadCall} [opts]
   *  @returns {Promise<ReadAnswerOwed>} */
  async read(document, { storeName = "bio", env = null, budget = undefined, pieces = undefined, ocrInvocations = 0, registrar = null, killedPages = null,
                         skipKilled = false, stampUnit = null } = {}) {
    const e = env || this.env || {};
    /** @type {ReadAnswerOwed} */
    const out = await this.#reader(unstated(document), {
      /* (fix round 9, K4904 (1); plan 2c item 8) the window at this cursor killed its reader three times: the reader steps past it, stated */
      ...(skipKilled === true ? { skipKilled: true } : {}),
      /* (fix round 9, G126b; R103; reading-pipeline R55; K4811 (6)) a member's request makes no OCR call: the pages are left, owed below; only the
         ledger's tick (`readHeld` with a kind) hands `null`, the pipeline's own budget */
      ...(isWhole(ocrInvocations) ? { ocrInvocations } : {}),
      /* (fix round 9, G129c; R101) the pages the ledger states killed their reader three times: not asked, stated `PAGE_KILLED_READER` */
      ...(Array.isArray(killedPages) && killedPages.length ? { killedPages } : {}),
      /* (fix round 9, G165; R109) the plane's `stampUnit`, handed to the reader as it was given */
      ...(typeof stampUnit === "function" ? { stampUnit: unstated(stampUnit) } : {}),
      evidence: unstated(this.#evidenceOf(document && document.capture && document.capture.sha256)),
      env: e, storeName, view: this.view(), planeVersion: e.VERSION || null,
      liveCalibration: (/** @type {unknown} */ q) => this.#liveCalibration(q), ...(budget === undefined ? {} : { unitsBudget: budget }),
      ...(pieces === undefined ? {} : { cursor: pieces.cursor ?? null,
        /* (fix round 10, cause 24 (b); R111) the first piece lands inside the reading's own transaction, which cannot give the turn back between batches:
           of a capture past the first tick's budget (it cannot be read at once) it offers one batch, and the pieces that follow, landed by
           `indexUnitsYielding`, read the rest; a capture within the budget is read at once, as R90 states */
        maxUnits: (pieces.cursor ?? null) === null && (this.#sizeOf(document) ?? 0) > CAPTURE_TEXT_CAPTURE_BOUND ? LAND_BATCH_UNITS : CAPTURE_TEXT_CAPTURE_UNIT_BOUND }) });
    /* (fix round 9, G128c; reading-pipeline R57) the first piece of a PDF read in ranges states what the whole file's reading states, so far as its pieces
       can: the glyphs of the text it carries, and, when it is also the last, the document's words; a later piece completes them (`#continueText`) */
    if (pieces !== undefined && out && out.reading && typeof out.reading === "object") completeFirstPiece(out);
    this.recordComposed(out.reading, document && document.capture && document.capture.sha256);
    /* (fix round 9, G126a; R102) the OCR pages this read left are owed before it answers, through the registrar (`registrar` false: the caller owes
       them in its own write, as `readHeld` does) */
    if (registrar !== false) {
      const entry = this.#ocrEntry(document && document.capture && document.capture.sha256, out.reading, null, out.text_units);
      if (entry) {
        const via = this.#oweVia(registrar);
        const a = await via.owe(entry);
        await via.arm();
        out.owed = owedAnswer(entry, a);
      }
    }
    return out;
  }

  /** (fix round 9, G126a; R102) The `ocr` job a reading owes: `{kind: "ocr", sha, cursor, pages_left}` from its `ocr_left` (reading-pipeline R37: the first
   *  page owed and how many), only while pages remain; null when none does or the digest is no digest. */
  /** @param {unknown} sha @param {ReadingFields | null | undefined} reading @param {TextUnit[] | null} [units] @param {TextUnit[] | null} [piece] @returns {OweEntry | null} */
  #ocrEntry(sha, reading, units = null, piece = null) {
    const left = reading && typeof reading === "object" ? reading.ocr_left : null;
    if (typeof sha !== "string" || !/^[0-9a-f]{64}$/.test(sha)) return null;
    if (reading && left && typeof left.pages === "number" && Number.isInteger(left.pages) && left.pages > 0)
      return { kind: "ocr", sha, cursor: typeof left.cursor === "number" && Number.isInteger(left.cursor) ? left.cursor : null, pages_left: this.#documentUnread(sha, reading, piece, left.pages) };
    /* (fix round 9, R100, R102) a reading still wanting OCR (`tier3_candidate`) that states no `ocr_left` (a member that answered some of the pages asked and
       named no rest) owes the pages its units leave without a glyph, less those refused: never left unowed while completeness counts them owed */
    const n = reading && reading.tier3_candidate === true && typeof reading.page_count === "number" && Number.isInteger(reading.page_count) && reading.page_count > 0 ? reading.page_count : 0;
    if (!n || !Array.isArray(units)) return null;
    const read = new Set(units.filter((u) => u && u.extent && u.extent.kind === "pdf-page" && glyphCount(u.text || "") > 0).map((u) => u.extent?.page));
    const refused = new Set((Array.isArray(reading?.ocr_refused) ? reading.ocr_refused : []).map((r) => r && r.page));
    const pages = Array.from({ length: n }, (_, p) => p).filter((p) => !read.has(p) && !refused.has(p));
    return pages.length ? { kind: "ocr", sha, cursor: pages[0], pages_left: pages.length } : null;
  }

  /** (fix round 10, cause 10; R102) The document's unread page count: its pages not yet in the text index, whatever piece is being read (`ocr_left.pages` is
   *  the piece's count, reading-pipeline R37). The stored index's pages with a glyph and the pages of the piece about to land (`piece`, its units) are read;
   *  the pages refused are not owed. It is the figure `#pagesLeft` gives the press. `fallback` (the piece's own count) stands when the reading names no
   *  page count. */
  /** @param {string} sha @param {ReadingFields} reading @param {TextUnit[] | null} piece @param {number} fallback @returns {number} */
  #documentUnread(sha, reading, piece, fallback) {
    /* a later piece's facts reading states no page count: the stored reading's stands */
    const stored = reading && Number.isInteger(reading.page_count) ? null : this.#one(`SELECT json_extract(reading, '$.page_count') AS pc FROM readings WHERE capture_sha=? AND json_valid(reading)`, sha);
    const count = reading && Number.isInteger(reading.page_count) ? reading.page_count : stored ? stored.pc : null;
    const n = typeof count === "number" && Number.isInteger(count) && count > 0 ? count : null;
    if (n === null) return fallback;
    const landing = new Set((Array.isArray(piece) ? piece : []).filter((u) => u && u.extent && u.extent.kind === "pdf-page" && glyphCount(u.text || "") > 0).map((u) => u.extent?.page));
    const refused = new Set((Array.isArray(reading.ocr_refused) ? reading.ocr_refused : []).map((r) => r && r.page));
    const unread = this.#unreadPagesOf(sha, n).filter((p) => !landing.has(p) && !refused.has(p)).length;
    return Math.max(unread, fallback);
  }

  /** (fix round 9, G126a; R102; BOB's K4898) The registrar a write owes work through: the `registerJob` the ledger's call hands (`call.registerJob`,
   *  synchronous, its row written in the caller's transaction, `call.armJobs` after the commit), else the composition's `registerOwe` hook (which the
   *  plane hands `pending.registerJob`). `owe(entry)` answers the registrar's `{ok, ...}` (a promise only when the hook is asynchronous) and never
   *  throws: a throw is `{ok: false, reason}`, no registrar `{ok: false, reason: "NO_REGISTRAR"}`, so a refusal is reported and never swallowed. */
  /** @param {RegistrarCall | null | false} [call] @returns {OwingVia} */
  #oweVia(call = null) {
    const fn = call && typeof call.registerJob === "function" ? call.registerJob : typeof this.#owe === "function" ? this.#owe : null;
    let wrote = false;
    /** @type {(e: unknown) => RegistrarAnswer} */
    const fail = (e) => ({ ok: false, reason: String(messageOf(e) ? messageOf(e) : e).slice(0, 120) || "REGISTRAR_THREW" });
    /** @type {(a: unknown) => RegistrarAnswer} */
    const settle = (a) => { if (okOf(a) === true) wrote = true; return a && typeof a === "object" ? a : { ok: false, reason: "REGISTRAR_NO_ANSWER" }; };
    /** @type {(entry: OweEntry) => RegistrarAnswer | PromiseLike<RegistrarAnswer>} */
    const owe = (entry) => {
      if (!fn) return { ok: false, reason: "NO_REGISTRAR" };
      let a;
      try { a = fn(entry); } catch (e) { return fail(e); }
      return isThenable(a) ? a.then(settle, fail) : settle(a);
    };
    const arm = async () => { if (wrote && call && typeof call.armJobs === "function") { try { await call.armJobs(); } catch { /* the next alarm arms it */ } } };
    return { owe, arm };
  }

  /** R18: `jurisdictions.combine` of record-core's `jurisdiction_profiles`, never a default. An instance that names
   *  no profile, or profiles that do not combine, reads under the empty view (`combine([])`), which is a view: handed
   *  none, docprofile's readers would fall back to every held profile (K39), a default R18 forbids. */
  view() {
    const ids = this.core && typeof this.core.getSetting === "function" ? this.core.getSetting("jurisdiction_profiles") : null;
    const c = Array.isArray(ids) ? combine(ids) : null;
    return c && c.ok ? c.view : combine([]).view;
  }

  /** @param {unknown} q @returns {Promise<unknown>} */
  async #liveCalibration(q) {
    const c = this.calibration;
    if (!c || typeof c.liveCalibration !== "function") return null;
    try { return await c.liveCalibration(q); } catch { return null; }
  }

  /** R21: this instance composed the reading whose JSON digests to this. (fix round 6, G40; R95) The JSON and its digest are made here once and
   *  kept for this object, so `writeReading` of the same object (the write of `readHeld`) takes them for the row, the history and both digests
   *  instead of making them again. */
  /** @param {unknown} reading @param {unknown} captureSha @returns {string | null} */
  recordComposed(reading, captureSha) {
    if (!reading || typeof reading !== "object") return null;
    const { digest } = this.#serialOf(reading);
    this.#sql.exec(`INSERT OR IGNORE INTO composed_readings (reading_sha256, capture_sha, at) VALUES (?,?,?)`,
                   digest, typeof captureSha === "string" ? captureSha : "", stampInstant("second"));
    return digest;
  }
  /** @param {string} digest @returns {boolean} */
  #composedHere(digest) {
    return !!this.#one(`SELECT 1 AS x FROM composed_readings WHERE reading_sha256=?`, digest);
  }

  /** (fix round 6, G40; R95) `{json, digest}` of a reading object: what `JSON.stringify` makes of it and the digest of that text. With `take`, an
   *  entry `recordComposed` made for this very object is used once and forgotten (the writer consumes it before any listener can touch the
   *  object, so it is never reused after the object could have changed); a reading nobody recorded is serialised once for the write. A
   *  reading the caller changed between `recordComposed` and the write is not a case here: the write of `readHeld` hands on `out.reading`
   *  untouched, and `projectPromotion`'s parsed documents are never recorded. */
  /** @param {object} reading @param {{take?: boolean}} [opts] @returns {Serial} */
  #serialOf(reading, { take = false } = {}) {
    const kept = this.#serials.get(reading);
    if (kept) { if (take) this.#serials.delete(reading); return kept; }
    const json = JSON.stringify(reading);
    const made = { json, digest: sha256HexSync(json) };
    if (!take) this.#serials.set(reading, made);
    return made;
  }

  /* ---- reading a held home (R80) ---- */

  /** R80 (T51 fix round 3, C5; K4356, K4358; amends R20, R27; provenance R4; control-plane R117): an in-process act the
   *  door calls, and (fix round 4, N5; K4429) `op=readheld`. A home the register names (`provenance.homeOf`) that has no
   *  `readings` row is read once the evidence store holds the object under the digest, whole: the stored document is read
   *  as R1 and `read` do, and the reading written for that bundle by R19's writer, in one transaction with the history and
   *  the index, as a composed reading of this instance. Otherwise nothing is written and the answer is
   *  `{ok: true, read: false, why}`, `why` a stable code: `NO_HOME` (neither the register nor a reading held for the digest names a home bundle, the digest is no digest, or
   *  `viewer` is given and may not see the home bundle: an absent record), `READING_HELD` (a reading is already held) or
   *  `NO_WHOLE_OBJECT` (the store holds no object under the digest). It writes no bundle, no register row and no
   *  promotion, and replaces no reading but two kinds (fix round 4, C5b; K4429; fix round 4b, F4; K4487; R82): a failed
   *  reading that failed for want of the whole bytes (`#wantedTheWhole`: a capture of several parts the reader could not
   *  assemble), and a failed reading that carries `failure: "transient"` (reading-pipeline R37: the store, a member or an
   *  entry failed, not the document), are replaced, in the same transaction, when the stored reading is still the one
   *  examined. A reading with text, a failed reading marked `final` and one with no mark are never replaced, so a second
   *  call changes nothing. `viewer` is the door's stamp for the member's op; a caller that gives none (the door's own call
   *  after a capture) is not a viewer and is not gated. A reading that finds nothing is a failed reading, recorded (R45).
   *  (R82, F8) Every unit the text holds is offered to the index, which keeps its own bound (R22); only the acquire answer
   *  carries the wire's budget. The answer carries `owed: true` when work remains for the digest: the reading just written
   *  failed transiently, or pages of a scan are still unread and an OCR member is bound to read them. (R82, F9) With
   *  `kind: "ocr"` the stored reading's unread pages are asked of the OCR member, those the stored units do not hold, and the
   *  re-read is written as a composed reading; a member that is down leaves the entry owed, pages it declines end it. */
  /** @param {ReadHeldCall} [opts] @returns {Promise<Fields>} */
  async readHeld({ sha = null, storeName = "bio", env = null, viewer = undefined, kind = null, defer = false, registerJob = null, armJobs = null,
                   killedPages = null, killedCursor = null, detail = null, halfBudgetPages = null, stampUnit = null } = {}) {
    /* (fix round 9, G165; R109; plan 2c item 10) the pages the plane names killed twice are read at half the budget (plane R97's `halfBudgetPages`); the
       plane's `stampUnit` goes to the reader unchanged, which calls it before each unit's member call */
    const halved = Array.isArray(halfBudgetPages) && halfBudgetPages.length > 0;
    const stamp = typeof stampUnit === "function" ? stampUnit : null;
    /* (fix round 9, G126b; R103; K4898) the ledger's tick names its job's kind (and hands the registrar); a call with neither is inside a member's
       request (`op=readheld`, the door's own read after a capture), which makes no OCR call */
    /** @type {RegistrarCall | null} */
    const call = typeof registerJob === "function" ? { registerJob, armJobs } : null;
    const ledger = kind === "reading" || kind === "ocr" || call !== null;
    const digest = typeof sha === "string" ? sha.trim().toLowerCase() : "";
    /* (fix round 9, G127a; R104; K4833) the whole digest is the only key: the register names a capture by its whole, held whole or in parts
       (provenance R74), so `homeOf` of the whole is its home and no part is resolved here. */
    /** @type {{bundleId?: unknown} | null | undefined} */
    let home = /^[0-9a-f]{64}$/.test(digest) && this.#provenance && typeof this.#provenance.homeOf === "function"
      ? this.#provenance.homeOf(digest) : null;
    /* (fix round 4, C5b; K4440) a reading already held for the digest names its bundle, the home of a capture the register does not yet hold */
    if ((!home || typeof home.bundleId !== "string" || !home.bundleId) && /^[0-9a-f]{64}$/.test(digest)) {
      const mine = this.#one(`SELECT bundle_id FROM readings WHERE capture_sha=?`, digest);
      home = mine && typeof mine.bundle_id === "string" && mine.bundle_id ? { bundleId: mine.bundle_id } : null;
    }
    /* (fix round 9, G168; R80) a held reading answers its own counters `{written, skipped}` (never `owed`: the OCR row's), so the job row learns the units
       the door's read and the passes wrote */
    /** @type {Left} */
    const left = (why, more = {}) => {
      const c = why === "READING_HELD" ? this.#completenessOf(digest).counters : null;
      return { ok: true, read: false, why, ...(c ? { counters: { written: c.written, skipped: c.skipped } } : {}), ...more };
    };
    if (!home || typeof home.bundleId !== "string" || !home.bundleId) return left("NO_HOME");
    const homeId = home.bundleId;
    if (viewer !== undefined && !this.#sees(homeId, viewer)) return left("NO_HOME");
    const stored = this.#storedDocument(homeId, digest);
    /** @type {StoredDocument} */
    let document = stored || { capture: { sha256: digest } };
    const held = this.#one(`SELECT reading FROM readings WHERE capture_sha=?`, digest);
    /* (fix round 6, G40; R95) only the stored reading's own facts are read, by SQL: a large stored reading is not parsed to ask whether it failed */
    const heldReading = held ? this.#readingFacts(digest) : null;
    const ocr = kind === "ocr";
    const ev = this.#evidenceOf(digest);
    /* (fix round 5, E1; R-OLD: new data only, older records are repaired by the press) a `final` reading that says the
       document was not read as text is read again once the held bytes now say what they are. */
    const fmt0 = document.profile && document.profile.format && typeof document.profile.format.format === "string"
      ? document.profile.format.format : null;
    const repair = ev && !ocr && (held ? notReadAsText(heldReading) : !fmt0 || fmt0 === "undetermined")
      ? await this.#nowDetected(document, digest, ev) : null;
    /* (fix round 6, G13; R90) a held reading of a text read in pieces that has more to read is not held: the next piece is read. */
    if (held && !ocr && stored && this.#moreOf(digest)) {
      if (defer === true) return left("READING_PENDING");
      return this.#continueText({ digest, document, bundleId: homeId, storeName, env: env || this.env || {}, left, call, ledger, killedPages, killedCursor, halved, stamp });
    }
    /* (fix round 6, G8; R89) a "not read as text" reading whose held bytes detect nothing is tried: it stops stating itself repairable. */
    if (held && !ocr && ev && !repair && notReadAsText(heldReading)) this.#markRepairTried(homeId, digest, "undetected");
    if (held && !ocr && !(repair && notReadAsText(heldReading)) && !this.#wantedTheWhole(heldReading, document) && !failedTransiently(heldReading)
        && !(heldReading && heldReading.odsTooLarge === true) && !this.#oldShapeOf(digest))
      return left("READING_HELD");
    /* (fix round 6, G6; R88) a digest that no stored document names (a bare stub) is read as no document: it has no parts, size or
       capture instant to read it by, and the reading it would write is stored against a digest that is no document. */
    if (!stored && !ocr) {
      /* a home whose provenance document states none of this digest (the register names it) is given the size the store holds the object
         at, so the reader is handed a document that states its object, never a digest alone (BOB, K4577); with none held it is no document */
      let size = null;
      try { const h = ev ? await ev.head(digest) : null; size = h && typeof h === "object" && "size" in h && typeof h.size === "number" && Number.isFinite(h.size) && h.size > 0 ? h.size : null; } catch { size = null; }
      if (size === null) return left("NO_DOCUMENT");
      document = { capture: { sha256: digest, bytes: size } };
    }
    /* (fix round 5, E3) a capture over the reading ceiling is stated from its size alone (reading-pipeline R37), so no
       whole is needed to write the statement; one at or under it still needs its whole. */
    const size = this.#sizeOf(document);
    const overCeiling = !ocr && size !== null && size > pipeline.WHOLE_READ_MAX;
    /* (fix round 9, G127d; R104) a capture held in parts is read through `readRange` without waiting for its whole to be kept: `NO_WHOLE_OBJECT` is for
       a capture held neither whole nor in parts (its first byte not readable by its whole digest). */
    if (!overCeiling && !(await this.#heldByWhole(digest))) return left("NO_WHOLE_OBJECT");
    /* (fix round 5, E2/E6; B18) the door's `defer`: after every gate above, a read that will not fit the request is left to
       the ledger, which the door writes; nothing is read. */
    if (defer === true) return left("READING_PENDING");
    const e = env || this.env || {};
    if (ocr) return this.#continueOcr({ digest, heldReading, bundleId: homeId, storeName, env: e, left, call, killedPages, detail, halved, stamp });
    /* (fix round 5, E2) the text units built are those the index keeps: the budget is the index's bound, never `Infinity`. */
    const reader = repair ? { ...document, profile: { ...(document.profile || {}), format: repair } } : document;
    const out = await this.read(reader, { storeName, env, budget: CAPTURE_TEXT_CAPTURE_BOUND, pieces: { cursor: null },
                                          ocrInvocations: ledger ? (halved === true ? HALF_OCR_INVOCATIONS : null) : 0, registrar: false, killedPages, stampUnit: stamp });
    if (out.refused) return left(out.refused.code);
    /* reading-pipeline's `read` answers a reading wherever it refuses nothing (its R24, R39) */
    const composed = out.reading;
    if (!composed) throw new TypeError("reading-pipeline answered neither a reading nor a refusal");
    if (repair && held && notReadAsText(out.reading)) { this.#markRepairTried(homeId, digest, "still"); return left("READING_HELD"); }
    const prof = reader.profile && typeof reader.profile === "object" ? reader.profile : null;
    /* (fix round 9, G126a; R102) the OCR pages the read left are owed in the same transaction as the reading (the registrar's row commits or rolls back
       with it), before the answer */
    const via = this.#oweVia(call);
    const entry = this.#ocrEntry(digest, out.reading, out.more === true ? null : out.text_units, out.text_units);
    let owing = null;
    const wrote = this.core.transact(() => {
      const now = this.#one(`SELECT reading FROM readings WHERE capture_sha=?`, digest);
      if (now && (!held || now.reading !== held.reading)) return null;
      if (!now && held) return null;
      const w = this.writeReading({ bundleId: homeId, captureSha: digest, reading: composed,
        textUnits: Array.isArray(out.text_units) ? out.text_units : null,
        textUnitsOverBound: out.text_units_over_bound, textUnitsSkipped: out.text_units_skipped,
        profileFormat: prof && prof.format && typeof prof.format.format === "string" ? prof.format.format : null,
        composed: true, more: pieceOf(out) });
      if (entry && !w.stated) owing = via.owe(entry);
      return w;
    });
    if (!wrote) return left("READING_HELD");
    const oweAnswer = owing && entry ? owedAnswer(entry, await owing) : null;
    await via.arm();
    await wrote.afterRead;
    /* (fix round 6, G41; R97) a reading too large to keep whole was stored as its small statement: final, owing nothing, and no piece follows */
    if (wrote.stated) return { ok: true, read: true, bundle_id: homeId, found: false, stated: true };
    /* (fix round 9, G172; R82) a reading that ended final (the member refused its page from the header) owes nothing, an OCR member bound or not */
    const owed = failedTransiently(composed) || !!entry || (composed.tier3_candidate === true && !!e.OCR_WORKER && composed.failure !== "final");
    const ow = oweAnswer ? { registration: oweAnswer } : {};
    /* (fix round 6, G13; R90) the first piece of a text that has more: the ledger goes on at once (plane R77: `more`) */
    if (out.more === true) return { ok: true, read: true, bundle_id: homeId, found: composed.found === true, more: true,
      detail: { read_through: out.read_through ?? null, total: out.total ?? null }, ...(entry ? { owed: true } : {}), ...ow, ...killedOf(composed) };
    return { ok: true, read: true, bundle_id: homeId, found: composed.found === true, ...(owed ? { owed: true } : {}), ...ow, ...killedOf(composed) };
  }

  /** (fix round 9, G128c; reading-pipeline R57) A later piece's completion of the stored reading of a PDF read in ranges, by SQL (the stored reading is never
   *  parsed whole): `text_glyphs` gains the glyphs of the piece's units; `container_extent.images` gains the placements the piece's answer carries
   *  (`reading.container_extent.images`), `images_why` cleared once one is added; at the last piece `words_total`, when the reading states none, is the
   *  words the pieces read (the index state's `words_read`). A reading that is not a PDF's, or not an object, is left as it is. */
  /** @param {string} digest @param {TextUnit[] | null} units @param {{container_extent?: {images?: unknown[] | null} | null} | null} pieceReading @param {boolean} last @returns {void} */
  #completeStored(digest, units, pieceReading, last) {
    const f = this.#one(`SELECT json_extract(reading, '$.text_container') AS tc, json_type(reading, '$.text_glyphs') AS gt, json_type(reading, '$.words_total') AS wt
                           FROM readings WHERE capture_sha=? AND json_valid(reading) AND json_type(reading)='object'`, digest);
    if (!f || f.tc !== "pdf") return;
    const glyphs = (units || []).reduce((n, u) => n + (u && typeof u.text === "string" ? glyphCount(u.text) : 0), 0);
    if (glyphs) this.#sql.exec(`UPDATE readings SET reading=json_set(reading, '$.text_glyphs', COALESCE(json_extract(reading, '$.text_glyphs'), 0) + ?) WHERE capture_sha=?`, glyphs, digest);
    const imgs = pieceReading && pieceReading.container_extent && Array.isArray(pieceReading.container_extent.images) ? pieceReading.container_extent.images : null;
    if (imgs && imgs.length) {
      const had = safeJson((this.#one(`SELECT json_extract(reading, '$.container_extent.images') AS i FROM readings WHERE capture_sha=?`, digest) || {}).i);
      this.#sql.exec(`UPDATE readings SET reading=json_remove(json_set(reading, '$.container_extent.images', json(?)), '$.container_extent.images_why') WHERE capture_sha=?`,
                     JSON.stringify([...(Array.isArray(had) ? had : []), ...imgs]), digest);
    }
    if (last && f.wt !== "integer") {
      const st = this.#one(`SELECT words_read FROM capture_text_state WHERE capture_sha=?`, digest);
      if (st && Number.isInteger(st.words_read)) this.#sql.exec(`UPDATE readings SET reading=json_set(reading, '$.words_total', ?) WHERE capture_sha=?`, st.words_read, digest);
    }
  }

  /** (fix round 6, G13; R90) Whether the capture's text is read in pieces and has more to read: its index state says so. */
  /** @param {string} digest @returns {boolean} */
  #moreOf(digest) {
    const st = this.#one(`SELECT 1 AS x FROM capture_text_state WHERE capture_sha=? AND more=1`, digest);
    return !!st;
  }

  /** (fix round 6, G13; R90; Bob, K4571: a large text is read whole, in the background, never silently partial) The next piece
   *  of a text read in pieces: reading-pipeline reads from the cursor the index state holds, the piece's units are added to the
   *  capture's (the bound of R22 applying to the piece), and the state moves to the cursor the piece answers. Answers
   *  `{ok: true, read: true, more: true, detail}` while more follows, which the ledger continues at once, one piece a tick;
   *  `{ok: true, read: true}` for the last; `{final: true, why}` when the reader refuses the cursor (the bytes it was made
   *  from are no longer the ones held), which states it and ends the entry. Nothing else about the capture's reading changes. */
  /** @param {ContinueCall} opts @returns {Promise<Fields>} */
  async #continueText({ digest, document, bundleId, storeName, env, left, call = null, ledger = false, killedPages = null, killedCursor = null, halved = false, stamp = null }) {
    const st = this.#one(`SELECT cursor, read_through, total FROM capture_text_state WHERE capture_sha=? AND more=1`, digest);
    if (!st) return left("READING_HELD");
    /* a state with more to read and no cursor is a text read before pieces existed that the index holds only in part: it is read again
       from its start as the first piece, which replaces what the wire left (the reading itself stands) */
    const restart = st.cursor == null;
    /* (fix round 9, G129c; K4904 (1); R101) the window at the stored cursor that killed its reader three times (the ledger's `killedCursor`) is stepped
       past, stated, and the read goes on from the next */
    const skip = !restart && typeof killedCursor === "string" && killedCursor === st.cursor;
    const out = await this.read(document, { storeName, env, budget: CAPTURE_TEXT_CAPTURE_BOUND, pieces: { cursor: restart ? null : st.cursor },
                                            ocrInvocations: ledger ? (halved === true ? HALF_OCR_INVOCATIONS : null) : 0, registrar: false, skipKilled: skip, stampUnit: stamp });
    /* (fix round 9, G129b; R101) a piece that failed for a cause outside the document (the store, a member: `transient`) is no end: the state keeps its
       cursor, nothing is indexed, and the entry stays owed, to be retried by the ledger with its back-off; never `more` 0 with no reason */
    const rd = out.reading && typeof out.reading === "object" ? out.reading : null;
    if (!out.refused && rd && rd.failure === "transient")
      return { ok: true, read: false, owed: true, why: "TRANSIENT", detail: { read_through: st.read_through ?? null, total: st.total ?? null,
               reason: String(rd.basis || "transient").slice(0, 160) } };
    /* a read that ends before its last piece ends stated, with its reason (`ended_why`): a refused cursor, a format not read by cursor, a failure on
       the document's own bytes (`final`) */
    /** @param {unknown} why */
    const endStated = (why) => {
      this.#sql.exec(`UPDATE capture_text_state SET more=0, cursor=NULL, state='partial', ended_why=? WHERE capture_sha=?`, String(why).slice(0, 160), digest);
    };
    if (out.refused && out.refused.code === "NOT_PIECEWISE") {
      /* (G14) a format the reader cannot continue by a cursor: its index is stated as partial, with the runs it skipped named, once */
      endStated("NOT_PIECEWISE");
      return left("READING_HELD");
    }
    if (out.refused) { endStated(out.refused.code || "REFUSED"); return { ok: true, read: false, final: true, why: String(out.refused.why || out.refused.code).slice(0, 160) }; }
    if (typeof out.more !== "boolean" || (rd && rd.failure === "final" && !(Array.isArray(out.text_units) && out.text_units.length))) {
      /* not a text the reader reads in pieces (a PDF over the index's bound), or a piece the document's own bytes failed: stated as it is, once */
      const why = rd && rd.failure === "final" ? (rd.reason || rd.basis || "FINAL") : "NOT_PIECEWISE";
      endStated(why);
      return rd && rd.failure === "final" ? { ok: true, read: false, final: true, why: String(why).slice(0, 160) } : left("READING_HELD");
    }
    const units = Array.isArray(out.text_units) ? out.text_units : [];
    /* (fix round 9, G126a; R102) a continuation piece that leaves OCR pages owes them, in the piece's own transaction */
    const via = this.#oweVia(call);
    const entry = this.#ocrEntry(digest, out.reading, null, units);
    let owing = null;
    const stated = skip && out.stated && typeof out.stated === "object" ? { at: st.read_through ?? null, why: String(out.stated.why || "UNIT_KILLED_READER").slice(0, 80) } : null;
    /* (fix round 9, G128f; R99) the piece's units land in batches, each in its own transaction keyed by the piece's cursor, so a kill between two batches
       resumes from the next; the state moves to the piece's cursor last, only while it still stands at the one this piece was read from */
    const cursorStands = () => { const now = this.#one(`SELECT cursor FROM capture_text_state WHERE capture_sha=? AND more=1`, digest); return !!now && now.cursor === st.cursor; };
    if (!cursorStands()) return left("READING_HELD");
    /* (fix round 9, S25; K4911) a later page range's units are indexed under the chain of its own pages (`reading.piece_chain`, reading-pipeline's half),
       else under the stored reading's chain (a facts-only piece reading carries none), and the piece's pages are folded into the stored chain below */
    const storedChain = (() => { const r = this.#one(`SELECT CASE WHEN json_valid(reading) THEN json_extract(reading, '$.text_source') END AS ts FROM readings WHERE capture_sha=?`, digest);
                                 return r ? safeJson(r.ts) : null; })();
    const pieceChain = rd && Array.isArray(rd.piece_chain) && !checkChain(rd.piece_chain) ? rd.piece_chain : null;
    const unitChain = pieceChain || (rd && Array.isArray(rd.text_source) ? rd.text_source : storedChain);
    const folded = pieceChain && !restart ? foldPieceChain(storedChain, pieceChain, piecePagesOf(out, units)) : null;
    const wrote = await this.indexUnitsYielding(bundleId, digest, units, unitChain ?? null,
      { append: !restart, more: pieceOf(out), batchKey: `p:${restart ? "start" : st.cursor}`, guard: cursorStands,
        after: () => {
          /* (fix round 9, G128c; reading-pipeline R57) the stored reading is completed, never rewritten, by what the piece adds: its glyphs, the image placements
             its pages hold (when its answer carries them), and at the last piece the document's words (the words the pieces read) */
          this.#completeStored(digest, units, rd, out.more !== true);
          /* (S25) the stored reading's chain names every page as a whole read's does: the piece's pages folded in, its projection rewritten with it */
          if (folded) {
            this.#sql.exec(`UPDATE readings SET reading=json_set(reading, '$.text_source', json(?)) WHERE capture_sha=? AND json_valid(reading)`, JSON.stringify(folded), digest);
            this.#sql.exec(`DELETE FROM reading_text_source WHERE capture_sha=?`, digest);
            this.#writeTextSource(bundleId, digest, folded);
          }
          /* the stated window is kept with the index state (R-SILENT: `completeness` says it), counted skipped */
          if (stated) {
            const had = safeJson((this.#one(`SELECT stated FROM capture_text_state WHERE capture_sha=?`, digest) || {}).stated);
            this.#sql.exec(`UPDATE capture_text_state SET stated=?, state='partial', skipped_named=skipped_named+1 WHERE capture_sha=?`,
                           JSON.stringify([...(Array.isArray(had) ? had : []), stated]), digest);
          }
          if (entry) owing = via.owe(entry);
        } });
    if (!wrote) return left("READING_HELD");
    if (stated) {
      const st2 = { stated };
      if (out.more === true) return { ok: true, read: true, bundle_id: bundleId, found: true, more: true,
                                      detail: { read_through: out.read_through ?? null, total: out.total ?? null }, ...st2 };
      return { ok: true, read: true, bundle_id: bundleId, found: true, ...st2 };
    }
    const ow = owing && entry ? { owed: true, registration: owedAnswer(entry, await owing) } : {};
    await via.arm();
    if (out.more === true) return { ok: true, read: true, bundle_id: bundleId, found: true, more: true,
                                    detail: { read_through: out.read_through ?? null, total: out.total ?? null }, ...ow };
    return { ok: true, read: true, bundle_id: bundleId, found: true, ...ow };
  }

  /** R82 (F9), R106, G132k (fix round 9): one pass of the OCR member over the pages a stored reading still leaves unread, a PDF's or a picture's one
   *  page (G129d: no PDF-only structure read), written as a composed re-read by R34's rule. The pass loads no object and parses nothing: the pages are
   *  the stored units (`#storedPages`), and the OCR member reads each page it is asked for from the store itself. `owed` says whether the digest still
   *  has work: pages left after a pass that read some (re-registered with the first of them as the cursor), or a pass that read none because the
   *  member was down or answered an error (the row stands: never `UNREADABLE`, never finished while the page stays unread). Pages the member declines
   *  in a 200 answer are the document's own, so that ends the entry (`OCR_NO_PROGRESS`). A stored reading that changed while the pass ran is not
   *  written over: the entry stays owed and is read again. */
  /** @param {ContinueOcrCall} opts @returns {Promise<Fields>} */
  async #continueOcr({ digest, heldReading, bundleId, storeName, env, left, call = null, killedPages = null, detail = null, halved = false, stamp = null }) {
    if (!heldReading) return left("NO_READING");
    const basis = this.reextractBasis({ captureSha: digest, ungated: true });
    if (!basis.held) return left("NO_READING");
    /* the pages left are judged as the press judges them: by the stored units (a page with no glyph that no earlier pass read) */
    if (!this.#pagesLeft(digest, basis).length) return left("NO_PAGES_LEFT");
    if (!env.OCR_WORKER) return left("NO_OCR_MEMBER");
    /* the press's job carries who asked and by which act (`detail`, R34's `by` and `via`); the ledger's own continuation is the plane's */
    /** @type {{by?: unknown, via?: unknown}} */
    const d = detail && typeof detail === "object" ? detail : {};
    const author = typeof d.by === "string" && d.by ? d.by : PLANE_AUTHOR;
    const via = d.via === "op=pdfstructure&ocr=1" ? d.via : "ledger";
    const pass = await this.#ocrPass({ digest, basis, env, storeName, author, via, killedPages, call, halved, stamp });
    const killed = pass.killed && pass.killed.length ? { killed: pass.killed } : {};
    if (pass.changed) return left("BASIS_CHANGED", { owed: true });
    /* (R101) a pass that answered pages holding no glyph read nothing: the end is stated `final`, so the ledger's row ends on this tick and never tries it again */
    if (!pass.filled.length && !pass.stated) return left(pass.why || "OCR_NO_PROGRESS", { ...(pass.transient ? { owed: true } : {}), ...(pass.why === "NO_PROGRESS" ? { final: true } : {}), ...killed });
    return { ok: true, read: true, bundle_id: bundleId, found: true, reextraction: pass.summary,
             ...(pass.stated ? { stated: pass.stated } : {}), ...(pass.entry ? { owed: true, registration: pass.registration } : {}), ...killed };
  }

  /** (fix round 9, G126e, G132k pass half) The stored reading's pages as the I2 text tier 3 and tier 4 take (`{document, pages, undetermined}`), built
   *  from the capture's stored `pdf-page` units, so no object is loaded and nothing is parsed: a page with a glyph keeps its text; a page with none, and a
   *  page an earlier OCR or AI pass read (`tier3SeedFrom`'s kept pages, re-marked so they are kept under their own chain and never asked again), is
   *  marked `no_text_layer`; a page the member refused (`ocr_refused`) is marked `ocr_refused`, which selects nothing. `pages` is the stored
   *  `page_count`, a picture's one page when it states none; null when the reading names no pages. */
  /** @param {ReextractBasis} basis @param {unknown} fmt */
  #storedPages(basis, fmt) {
    const stored = basis.reading || {};
    const n = isWhole(stored.page_count) && stored.page_count > 0 ? stored.page_count : PICTURE_FORMATS.includes(fmt) ? 1 : null;
    if (n === null) return null;
    const seed = tier3SeedFrom(stored, basis.units);
    const text = new Map(basis.units.map((u) => [u.page, u.text]));
    const refused = new Set((Array.isArray(stored.ocr_refused) ? stored.ocr_refused : []).map((r) => r && r.page).filter(isWhole));
    /* (fix round 9, K4904 (2); plan 2c item 9) a folio page (a page number's few glyphs over a picture, reading-pipeline's `folio_pages`) keeps its glyphs
       and is routed `image_content_unread`, so tier 3 appends its OCR (D-635); absent, none (new data only) */
    const folios = new Set((Array.isArray(stored.folio_pages) ? stored.folio_pages : []).filter(isWhole));
    const pages = [], undetermined = [];
    for (let p = 0; p < n; p++) {
      const t = text.get(p) ?? "";
      const seeded = !!(seed && seed.text.has(p));
      if (!seeded && folios.has(p) && !refused.has(p)) {
        const mark = { page: p, reason: "image_content_unread", font: null, codes: null, count: 0 };
        pages.push({ page: p, text: t, undetermined: [mark] });
        undetermined.push(mark);
        continue;
      }
      if (!seeded && glyphCount(t) > 0) { pages.push({ page: p, text: t, undetermined: [] }); continue; }
      const mark = { page: p, reason: refused.has(p) && !seeded ? "ocr_refused" : "no_text_layer", font: null, codes: null, count: 1 };
      pages.push({ page: p, text: "", undetermined: [mark] });
      undetermined.push(mark);
    }
    const document = pages.map((x) => x.text).filter((t) => t.length).join("\n");
    return { pages: n, seed, i2text: { document, pages, undetermined, counts: { chars: document.length, undetermined: undetermined.length } } };
  }

  /** The pages a stored reading still leaves for OCR (`#storedPages`' `no_text_layer` marks, less the pages an earlier pass read), ascending. */
  /** @param {string} sha @param {ReextractBasis} basis */
  #pagesLeft(sha, basis) {
    const fmt = (this.#one(`SELECT capture_format FROM readings WHERE capture_sha=?`, sha) || {}).capture_format || basis.reading.text_container || "pdf";
    const built = this.#storedPages(basis, fmt);
    const seeded = built && built.seed ? built.seed.text : new Map();
    return built ? built.i2text.undetermined.filter((m) => (m.reason === "no_text_layer" || m.reason === "image_content_unread") && !seeded.has(m.page)).map((m) => m.page) : [];
  }

  /** The tier the stored reading's text layer was read at (its chain's first `layer` step), 1 when it names none. */
  /** @param {ReadingFields} stored @returns {number} */
  static #layerTier(stored) {
    const chain = stored && isStepList(stored.text_source) ? stored.text_source : [];
    const l = chain.find((x) => x && x.step === "layer" && Number.isInteger(x.tier));
    /* the step found holds an integer tier */
    const tier = l ? l.tier : 1;
    return typeof tier === "number" ? tier : 1;
  }

  /** (fix round 9, G126e, G132k, R106) One OCR pass over a stored reading (the ledger's), composed and written by R34's rule: tier 3 over
   *  `#storedPages` (the OCR member asked for the pages left, within the call's budget), the reading composed as the press composed it, written by
   *  `#writeReread` only while the stored reading is still `basis` (R103), and the pages still left re-registered. Answers `{filled, transient, why,
   *  changed?, entry?, registration?}`. */
  /** @param {OcrPassCall} opts @returns {Promise<OcrPassAnswer>} */
  async #ocrPass({ digest, basis, env, storeName, author, via, killedPages = null, call = null, halved = false, stamp = null }) {
    const stored = basis.reading || {};
    const fmt = (this.#one(`SELECT capture_format FROM readings WHERE capture_sha=?`, digest) || {}).capture_format || stored.text_container || "pdf";
    const built = this.#storedPages(basis, fmt);
    if (!built) return { filled: [], transient: false, why: "NO_PAGES" };
    const baseTier = Extraction.#layerTier(stored);
    const t3 = await unstated(tier3Extend)(env, { sha: digest, storeName, i2text: built.i2text, wiredTier: baseTier, tier2PerPage: null, fmt,
      seed: built.seed, liveCalibration: (/** @type {unknown} */ q) => this.#liveCalibration(q), ...(Array.isArray(killedPages) ? { killedPages } : {}),
      /* (G129c; R101) the one retry after three kills, at half the budget */
      ...(halved === true ? { invocations: HALF_OCR_INVOCATIONS } : {}),
      /* (G165; R109) the plane's unit stamp, called with `p<page>` before each page's member call */
      ...(stamp ? { stampUnit: stamp } : {}) });
    /* (G129c; R101) a page killed three times is stated for that page alone (`PAGE_KILLED_READER`, written so it is never asked again) and the read
       goes on; the pages whose call died this pass are answered (`killed`) for the ledger's attempt stamps */
    const statedNow = (Array.isArray(t3.refused) ? t3.refused : []).filter((r) => r && r.reason === PAGE_KILLED_READER).map((r) => r.page);
    const alreadyStated = new Set((Array.isArray(stored.ocr_refused) ? stored.ocr_refused : []).map((r) => r && r.page));
    const newlyStated = statedNow.filter((pg) => !alreadyStated.has(pg));
    if (!t3.filled.length && !newlyStated.length)
      return { filled: [], transient: t3.transient === true, why: t3.transient ? "OCR_MEMBER_DOWN" : "OCR_NO_PROGRESS", killed: t3.killed };
    const chain = (t3.chainSet ? t3.chain : null) || layerChainFor(t3.i2text, { tier: t3.wiredTier, container: fmt });
    const reading = await this.#composedReread({ stored, basis, i2text: t3.i2text, chain, wiredTier: t3.wiredTier, fmt, pages: built.pages, env,
      ocrNote: t3.ocrNote, tier3Candidate: t3.stillWanting, t3 });
    reading.reextracted = { at: stampInstant("second"), by: author, engine: t3.engine ? t3.engine.engine : null, version: t3.engine ? t3.engine.version : null,
      calibration: t3.engine ? t3.engine.calibration ?? null : null, pages: t3.filled, via };
    /* the pages still owed after this pass: those left before it, less the pages it filled with text and the pages now stated (a member that answers
       some pages and names no rest leaves the others owed, as one that defers them does) */
    const doneNow = new Set([...t3.filled.filter((pg) => { const x = (t3.i2text && Array.isArray(t3.i2text.pages) ? t3.i2text.pages : []).find((/** @type {{page?: unknown, text?: unknown} | null} */ q) => q && q.page === pg); return !!x && glyphCount(x.text || "") > 0; }),
                             ...(Array.isArray(t3.refused) ? t3.refused.map((r) => r && r.page) : [])]);
    const stillLeft = this.#pagesLeft(digest, basis).filter((pg) => !doneNow.has(pg));
    const entry = stillLeft.length ? { kind: "ocr", sha: digest, cursor: stillLeft[0], pages_left: stillLeft.length } : null;
    if (entry) reading.ocr_left = { cursor: entry.cursor, pages: entry.pages_left }; else delete reading.ocr_left;
    /* (R101: progress only forward) a pass whose filled pages hold no glyph has read nothing: it ends, stated, and re-registers nothing, so a member
       answer that merges to empty pages never loops the job */
    /** @param {unknown} pg */
    const glyphsIn = (pg) => { const x = (t3.i2text && Array.isArray(t3.i2text.pages) ? t3.i2text.pages : []).find((/** @type {{page?: unknown, text?: unknown} | null} */ q) => q && q.page === pg); return !!x && glyphCount(x.text || "") > 0; };
    if (!newlyStated.length && !t3.filled.some(glyphsIn)) return { filled: [], transient: false, why: "NO_PROGRESS", killed: t3.killed };
    const w = await this.#writeReread({ basis, sha: digest, reading, text: t3.i2text, author, ungated: true, job: entry, call });
    if (w.changed) return { filled: [], transient: true, changed: true, killed: t3.killed };
    /* R34: what the pass did and what the listeners and the index reported, as the press answered it */
    const summary = { performed: true, written: w.ok === true, ...unwrittenWhy(w, "re-read"), pages: t3.filled, engine: t3.engine,
      text_source: chain, chain: describeChain(chain), via,
      reading: { content_type: reading.content_type, read_from_text: reading.read_from_text, found: reading.found,
                 entities: Array.isArray(reading.entities) ? reading.entities.length : 0, text_tier: reading.text_tier },
      staled: w.staled ?? 0, units: w.indexed ?? null, observed: w.observed ?? null, compared: w.compared ?? null, after_read: w.afterRead ?? null,
      candidates: localize("extraction.index.reread_candidates_frontier", "the content-axis frontier (op=frontier&level=content) lists the captures still below what your team's Civicsmith can read; this one is re-read now") };
    return { filled: t3.filled, transient: false, w, summary, killed: t3.killed, ...(newlyStated.length ? { stated: newlyStated } : {}),
             ...(entry ? { entry, registration: w.registration } : {}) };
  }

  /** R34, R71 (fix round 9: from the stored pages, no structure): the reading a re-read or a transcription writes, by reading-pipeline R11's rule with
   *  the stored reading's type, `at` the capture instant, the stored page count, page boxes and container extent carried (G128c: the boxes are the
   *  stored rows'), reading-pipeline R18's provenance, the read's own counts and emitted fields, what tier 3 left (`ocr_left`, `ocr_refused`), and the
   *  stored test-instance label kept (R74). */
  /** @param {ComposedRereadCall} opts @returns {Promise<ReadingFields>} */
  async #composedReread({ stored, basis, i2text, chain, wiredTier, fmt, pages, env, ocrNote = null, tier3Candidate = false, t3 = null, tier2note = null }) {
    const vw = this.view();
    const wired = readText(decodeView(i2text), { headers: null, locator: basis.locator || null, content_type: null, at: typeof stored.at === "string" ? stored.at : null, ...(vw ? { view: vw } : {}) });
    const made = readingFromWire({ wired, docType: { type: { key: stored.content_type ?? null, version: stored.reader_version ?? null } },
      chain, wiredTier, fmt, retrieved: stored.at ?? null, tier2note, ocrNote, tier3Candidate });
    /* readingFromWire answers null only with no wired text, and readText always answers one; the write below throws on none, as it always did */
    if (!made) throw new TypeError("no reading was composed from the wired text");
    /** @type {ReadingFields} */
    const reading = made;
    reading.page_count = pages;
    if (Object.prototype.hasOwnProperty.call(stored, "page_boxes")) reading.page_boxes = stored.page_boxes;
    if (Object.prototype.hasOwnProperty.call(stored, "container_extent")) reading.container_extent = stored.container_extent;
    reading.provenance = await readingProvenance({ text: i2text, chain, tier: wiredTier, container: fmt, planeVersion: (env && env.VERSION) || null });
    { const n = textCountsOf(i2text); if (n) Object.assign(reading, n); }
    { const n = textWordsFor(i2text); if (n) Object.assign(reading, n); }
    Object.assign(reading, emittedFieldsOf(i2text));
    /* reading-pipeline R28: what the entry emitted beside the text is the stored reading's (nothing is parsed here) */
    if (Object.prototype.hasOwnProperty.call(stored, "metadata")) reading.metadata = stored.metadata;
    if (t3 && t3.left) reading.ocr_left = { cursor: t3.left.cursor, pages: t3.left.pages.length };
    /* (K4904 (2)) the folio pages a pass has not yet read stay listed */
    if (Array.isArray(stored.folio_pages)) {
      const still = stored.folio_pages.filter((pg) => Number.isInteger(pg) && !(t3 && Array.isArray(t3.filled) && t3.filled.includes(pg)));
      if (still.length) reading.folio_pages = still;
    }
    const refused = [...(Array.isArray(stored.ocr_refused) ? stored.ocr_refused : []), ...((t3 && Array.isArray(t3.refused)) ? t3.refused : [])]
      .filter((r) => r && Number.isInteger(r.page) && !(t3 && t3.filled.includes(r.page)));
    if (refused.length) reading.ocr_refused = [...new Map(refused.map((r) => [r.page, { page: r.page, reason: r.reason }])).values()].sort((x, y) => x.page - y.page);
    keepUntested(reading, stored, null);
    return reading;
  }

  /** (fix round 5, E3) The capture's size from its own document: its parts' sizes, else its stated size; null when the
   *  document states none (reading-pipeline then asks the store). */
  /** @param {CaptureDocument} document @returns {number | null} */
  #sizeOf(document) {
    const parts = document && Array.isArray(document.parts) ? document.parts : null;
    if (parts) return parts.reduce((n, p) => n + (p && typeof p.bytes === "number" && Number.isFinite(p.bytes) ? p.bytes : 0), 0);
    const b = document && document.capture ? document.capture.bytes : null;
    return typeof b === "number" && Number.isFinite(b) && b > 0 ? b : null;
  }

  /** The first KiB of the object held under `digest` (a range), or null when none is held or it is empty. */
  /** @param {string} digest */
  async #heldHead(digest) {
    const head = await readRange(this.#rangeStore(), digest, 0, 1024);
    return head instanceof Uint8Array && head.length ? head : null;
  }

  /** (fix round 9, G127d; R104) What `acquisition.readRange` is handed: this object's evidence store (record-core's) and its register (provenance's
   *  `partsOf`), so a capture is read by its whole digest whether it is held whole or only in parts, and no part is resolved here. */
  #rangeStore() { return { core: this.core, provenance: this.#provenance }; }

  /** (fix round 9, G127d; R104) Whether the capture is held by its whole digest: the whole object (its `head`), else its first byte read through
   *  `readRange` from the parts the register names. A store that fails is held by nothing now. */
  /** @param {string} digest @returns {Promise<boolean>} */
  async #heldByWhole(digest) {
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    try { if (ev && await ev.head(digest)) return true; } catch { return false; }
    /* not held whole: held in parts when its first byte reads through `readRange` (the register's parts, in the store) */
    const b = await readRange(this.#rangeStore(), digest, 0, 1);
    return b instanceof Uint8Array && b.length > 0;
  }

  /** (fix round 9, G127d; R104; K4833) The evidence store a read of the capture `digest` is handed: record-core's own, except that the whole digest of a
   *  capture held only in parts is answered through `acquisition.readRange` (its `head` the parts' total, its `get` the bytes asked, by range or whole),
   *  so the reader is handed the capture by its whole and never resolves a part. Every other key is the store's own. Null with no store. */
  /** @param {unknown} digest @returns {EvidenceStore | null} */
  #evidenceOf(digest) {
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    if (!ev || typeof digest !== "string" || !/^[0-9a-f]{64}$/.test(digest)) return ev;
    const parts = () => (this.#provenance && typeof this.#provenance.partsOf === "function" ? this.#provenance.partsOf(digest) : null);
    /** @param {readonly DocumentPart[] | null | undefined} ps @returns {number | null} */
    const total = (ps) => (Array.isArray(ps) && ps.length ? ps.reduce((n, p) => n + (p && typeof p.bytes === "number" && Number.isFinite(p.bytes) ? p.bytes : 0), 0) : null);
    const store = this.#rangeStore();
    /** @param {Uint8Array} bytes @param {number} size */
    const object = (bytes, size) => ({ size, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
    /* the store as the wrapper calls it: each call passes on whatever further arguments it was given, which a store taking fewer ignores */
    /** @type {{head: (key: unknown, ...a: unknown[]) => Promise<unknown>, get: (key: unknown, opts?: {readonly range?: EvidenceRange} | null, ...a: unknown[]) => Promise<EvidenceObject | null>}} */
    const evCalled = ev;
    const own = {
      /** @param {unknown} key @param {...unknown} a */
      head: async (key, ...a) => {
        const h = await evCalled.head(key, ...a);
        if (h || key !== digest) return h;
        const size = total(parts());
        return size === null ? h : { key, size };
      },
      /** @param {unknown} key @param {{readonly range?: EvidenceRange} | null} [opts] @param {...unknown} a */
      get: async (key, opts, ...a) => {
        const o = await evCalled.get(key, opts, ...a);
        if (o || key !== digest) return o;
        const size = total(parts());
        if (size === null) return o;
        const r = opts && opts.range && typeof opts.range === "object" ? opts.range : null;
        const offset = r && "offset" in r && typeof r.offset === "number" && Number.isSafeInteger(r.offset) ? r.offset : 0;
        const length = r && "length" in r && typeof r.length === "number" && Number.isSafeInteger(r.length) ? r.length : size - offset;
        const b = await readRange(store, digest, offset, Math.max(0, length));
        return b instanceof Uint8Array ? object(b, size) : null;
      },
    };
    /* `own`'s keys are `head` and `get`, so `Object.hasOwn(own, k)` is `k === "head" || k === "get"`; every other key is the store's own, read once */
    return new Proxy(ev, { get: (t, k) => {
      if (k === "head" || k === "get") return own[k];
      /** @type {{[k: PropertyKey]: unknown}} */
      const byKey = t;
      const v = byKey[k];
      return typeof v === "function" ? v.bind(t) : v;
    } });
  }

  /** (fix round 6, G41 follow-up; R98; K4664, K4669) The format key `cellsOf` hands `reading-pipeline.cellsInRange` for a held sheet. A named
   *  `capture_format` is used as it is. One that is `undetermined`, empty or absent (an upload over one part, or a capture made before it was
   *  profiled) is replaced, never guessed: by the reading's own `text_container` when the format registry has an entry for it with a `cellsIn` slot
   *  (the entry the pipeline chose from the bytes, R73, and wrote the reading by), else by the format detected again over the held head and the
   *  declared type, as the pipeline detects it (`detectFormat(bytes, source_content_type || content_type)`) when that format has the slot. The
   *  head is only the first KiB, so a workbook (which needs its central directory to be recognised) is named by its declared type, as in the
   *  pipeline, and a sheet that neither names is left unnamed (`null`: `cells_not_interpretable`). */
  /** @param {unknown} recorded @param {unknown} container @param {CaptureDocument} document @param {string} digest @param {unknown} ev */
  async #cellsFormat(recorded, container, document, digest, ev) {
    if (typeof recorded === "string" && recorded && recorded !== "undetermined") return recorded;
    /** @param {unknown} key */
    const slot = (key) => (typeof key === "string" && key && key !== "undetermined" && (() => { const entry = getFormat(key); return !!entry && "cellsIn" in entry && typeof entry.cellsIn === "function"; })() ? key : null);
    const named = slot(container);
    if (named) return named;
    const head = await this.#heldHead(digest);
    if (!head) return null;
    const profile = document && document.profile && typeof document.profile === "object" ? document.profile : {};
    const ct = profile.source_content_type || (document && document.capture && document.capture.content_type) || null;
    const seen = inHand(detectFormat(head, ct));
    return slot(seen && seen.format);
  }

  /** (fix round 5, E1) The format the held bytes now detect (`format-registry.detectFormat` over the first KiB of the
   *  object, a range), as the `profile.format` a read hands the pipeline; null when they detect none. UTF-8 without NUL
   *  under a declared text type is not a format: that case is the pipeline's own (reading-pipeline R2), which the
   *  caller's read then tries, so it answers the profile's recorded format unchanged. */
  /** @param {CaptureDocument} document @param {string} digest @param {unknown} ev */
  async #nowDetected(document, digest, ev) {
    const head = await this.#heldHead(digest);
    if (!head) return null;
    const f = inHand(detectFormat(head, null));
    if (f && f.format && f.format !== "undetermined") return f;
    const declared = document && document.profile && typeof document.profile.source_content_type === "string"
      ? document.profile.source_content_type.toLowerCase() : "";
    /* a declared type was read from `document.profile`, so `!document || !document.profile` adds no case */
    if (!declared.startsWith("text/") || head.includes(0) || !document || !document.profile) return null;
    try { new TextDecoder("utf-8", { fatal: true }).decode(head, { stream: true }); } catch { return null; }
    return document.profile.format ?? { format: "undetermined", confidence: "none", signals: [] };
  }

  /** R92 (fix round 6, G33; R-OLD, a repair only): the whole a reading the old press stored against a part's digest stands for, in the bundle
   *  `bundleId`: the digest of the document in that bundle's own provenance document whose `parts` name `part`; null when none does. Read by the R92
   *  repair alone, over readings stored before the whole digest was the only key (R104): no read or lookup of a capture resolves a part. */
  /** @param {string} bundleId @param {string} part @returns {string | null} */
  #oldPartOwner(bundleId, part) {
    let docText = null;
    try {
      const f = this.core && typeof this.core.readFile === "function" ? this.core.readFile(bundleId, "data/provenance.json") : null;
      docText = f && typeof f === "object" ? (("text" in f ? f.text : undefined) ?? ("content" in f ? f.content : undefined) ?? null) : (typeof f === "string" ? f : null);
    } catch { docText = null; }
    const parsed = safeJson(docText);
    const docs = parsed && typeof parsed === "object" && "documents" in parsed ? parsed.documents : undefined;
    const hit = isDocumentList(docs) ? docs.find((d) => d && d.capture && typeof d.capture.sha256 === "string" && d.capture.sha256 !== part
      && Array.isArray(d.parts) && d.parts.some((p) => p && p.sha256 === part)) : null;
    /* the document found names its capture by a string digest (the `find` above asks it), so `hit.capture` and `typeof` add no case */
    return hit && hit.capture && typeof hit.capture.sha256 === "string" ? hit.capture.sha256 : null;
  }

  /** (fix round 6, G40; R95) The facts of a stored reading that `readHeld` asks (`found`, `failure`, `basis`, `tier3_candidate`, and `entities` as a
   *  list only as long as it is, its items never read), read by SQL so the stored JSON, which for a sheet is megabytes, is not loaded and parsed
   *  to ask whether it failed. Null for a capture with no reading, a reading that is no JSON object, as a parse of it would answer. */
  /** @param {string} sha @returns {ReadingFields | null} */
  #readingFacts(sha) {
    const r = this.#one(
      `SELECT json_type(reading, '$.found') AS ft, json_type(reading, '$.failure') AS ut, json_extract(reading, '$.failure') AS failure,
              json_type(reading, '$.basis') AS bt, json_extract(reading, '$.basis') AS basis,
              json_type(reading, '$.entities') AS et, json_array_length(reading, '$.entities') AS en,
              json_type(reading, '$.tier3_candidate') AS tt, json_extract(reading, '$.too_large.key') AS tlk,
              json_extract(reading, '$.text_container') AS tc, capture_format AS cf
         FROM readings WHERE capture_sha=? AND json_valid(reading) AND json_type(reading)='object'`, sha);
    if (!r) return null;
    return { found: r.ft === "true" ? true : r.ft === "false" ? false : undefined,
             failure: r.ut === "text" ? r.failure : undefined, basis: r.bt === "text" ? r.basis : undefined,
             /* `json_array_length` of an array is a whole number, so `typeof r.en === "number"` adds no case */
             entities: r.et === "array" && typeof r.en === "number" ? new Array(r.en) : undefined,
             tier3_candidate: r.tt === "true" ? true : r.tt === "false" ? false : undefined,
             /* (fix round 9, R105 (c)) an ODS reading stated too large for its cells, which odf-reader R49 now holds: read again once */
             ...(r.tlk === "cells" && (r.cf === "ods" || r.tc === "ods") ? { odsTooLarge: true } : {}) };
  }

  /** R80 (fix round 4, C5b): whether a stored reading is a failed one that failed for want of the whole bytes: it found
   *  nothing, its document is a capture of several parts, and its basis is one of the three reasons
   *  `reading-pipeline.bytesOf` gives when it could not assemble the parts (over the reader's size, a part not held, the
   *  parts not adding up). A reading made from the whole bytes states none of them, so it is not read again. */
  /** @param {ReadingFields | null | undefined} reading @param {CaptureDocument} document @returns {boolean} */
  #wantedTheWhole(reading, document) {
    if (!reading || reading.found !== false || typeof reading.basis !== "string") return false;
    if (Array.isArray(reading.entities) && reading.entities.length) return false;
    const parts = document && Array.isArray(document.parts) ? document.parts : null;
    if (!parts) return false;
    const total = parts.reduce((n, p) => n + (p && typeof p.bytes === "number" && Number.isFinite(p.bytes) ? p.bytes : 0), 0);
    const reasons = [word("reading-pipeline.why.capture_bytes_parts", { total: String(total), parts: String(parts.length),
                                                                          multipart_read_max: String(pipeline.MULTIPART_READ_MAX) }),
                     word("reading-pipeline.why.parts_held_add")];
    for (let i = 1; i <= parts.length; i++)
      reasons.push(word("reading-pipeline.why.part_held_evidence", { index_of: String(i), parts: String(parts.length) }));
    return reasons.includes(reading.basis);
  }

  /* ---- writing (R19–R24) ---- */

  /** R20: promotion's projection. For each document in `data/provenance.json` with a capture digest and a reading
   *  object, R19 runs, except that a stored re-read is not replaced by a reading that is not one and carries the
   *  same `at` (CPDF-19: an ordinary revision re-submits the acquire-time reading, which must not undo the re-read),
   *  and a stored N26- or N439-migrated reading is not replaced by one without that mark carrying the same `at`. */
  /** @param {PromotionFacts} c @returns {null} */
  projectPromotion(c) {
    const { bundleId, files, author } = c || {};
    const prov = (Array.isArray(files) ? files : []).find((f) => f && f.path === "data/provenance.json");
    if (!prov || typeof prov.text !== "string") return null;
    let docs;
    try { docs = /** @type {ProvenanceFile} */ (JSON.parse(prov.text)).documents; } catch { return null; }
    if (!isDocumentList(docs)) return null;
    for (const doc of docs) {
      const sha = doc && doc.capture && doc.capture.sha256;
      const reading = doc && doc.reading;
      if (typeof sha !== "string" || !sha || !reading || typeof reading !== "object") continue;
      if (this.#heldByReextraction(sha, reading) || this.#historyHolds(sha, reading)) continue;
      const prof = doc.profile && typeof doc.profile === "object" ? doc.profile : null;
      /* promotion's step context names the bundle (its StepContext's `bundleId`, a string) */
      this.writeReading({ bundleId: /** @type {string} */ (bundleId), captureSha: sha, reading,
        textUnits: Array.isArray(doc.text_units) ? doc.text_units : null,
        textUnitsOverBound: doc.text_units_over_bound, textUnitsSkipped: doc.text_units_skipped,
        profileFormat: prof && prof.format && typeof prof.format.format === "string" ? prof.format.format : null,
        author, justification: doc.reading_justification });
    }
    return null;
  }

  /* R66 (J1 2.), R68: a stored N26- or N439-migrated reading is held the same way. An ordinary revision re-submits the
     acquire-time reading `data/provenance.json` still carries, made before the fix: written back, it would undo the
     migration (the old numbering, the chain without the mark) and move every cited paragraph or shape back unseen. */
  /** @param {string} sha @param {ReadingFields} reading @returns {boolean} */
  #heldByReextraction(sha, reading) {
    const row = this.#one(`SELECT reading FROM readings WHERE capture_sha=?`, sha);
    const prior = row ? /** @type {ReadingFields | null} */ (safeJson(row.reading)) : null;
    const sameAt = !!(prior && typeof prior.at === "string" && typeof reading.at === "string" && prior.at === reading.at);
    if (sameAt && n26Marked(prior) && !n26Marked(reading)) return true;
    if (sameAt && n439Marked(prior) && !n439Marked(reading)) return true;
    if (reading && reading.reextracted) return false;
    return !!(prior && prior.reextracted && sameAt);
  }

  /** (T51 fix round 10, walk C C-M1; R112) The capture's `reading_history` already holds this very reading (its digest): an ordinary revision, a vouching
   *  that re-promotes the bundle, re-submits the acquire-time reading `data/provenance.json` carries, which `#heldByReextraction` held only while the stored
   *  reading's `at` equalled it as a string. A re-submitted kept reading writes nothing; a new acquire's reading has a new digest and is kept as before. */
  /** @param {string} sha @param {object} reading @returns {boolean} */
  #historyHolds(sha, reading) {
    const { digest } = this.#serialOf(reading);
    return !!this.#one(`SELECT 1 AS x FROM reading_history WHERE capture_sha=? AND reading_sha256=?`, sha, digest);
  }

  /** R19: the one writer promote and the re-read share, in one `record-core.transact`: the history (R23); the
   *  `readings` row; the references, one row per distinct place; the name terms per source; the text-source row;
   *  the text index (R22); then the listeners (R24). R21: a reading this instance did not compose is recorded as
   *  the caller's assertion, with the caller's standing and justification. */
  /** @param {WriteReadingCall} [opts] @returns {ReadingWrite} */
  writeReading({ bundleId, captureSha, reading, textUnits = null, textUnitsOverBound = 0, textUnitsSkipped = null,
                 profileFormat = null, author = null, justification = null, composed = null, more = null } = /** @type {WriteReadingCall} */ ({})) {
    const sha = captureSha;
    return this.core.transact(() => {
      let ser = this.#serialOf(reading, { take: true });
      /* (fix round 6, G41; R96, R97) the row guard: a value built here that would pass READING_ROW_MAX_BYTES is not bound. The reading is
         replaced, whole, by a small stated one (the size and the largest key in its `basis`, no cells, no units, no references), so the
         platform's single-value limit is never met as a thrown SQLITE_TOOBIG and the read does not follow itself (`more` is dropped). */
      let stated = null, omitted = null;
      if (overBytes(ser.json, READING_ROW_MAX_BYTES)) {
        /* (fix round 9, G128e; R97) an optional part (a sheet's cells, the page boxes, the image placements) is omitted first, with a statement, and the
           reading, its entities, references and units stay */
        const lean = this.#withoutOptional(reading);
        const leanSer = lean ? this.#serialOf(lean.reading) : null;
        if (lean && leanSer && !overBytes(leanSer.json, READING_ROW_MAX_BYTES)) { omitted = lean.omitted; reading = lean.reading; ser = leanSer; }
        else {
          /* still over with every optional part omitted: the small stated reading stands in, and the units it was read with are still indexed (a reading
             over 1 MiB is never replaced by a statement without units, reading-pipeline R47); no piece follows a statement */
          stated = this.#statedTooLarge(reading, ser.json);
          reading = stated.reading; ser = this.#serialOf(reading); composed = true; more = null;
        }
      }
      /* (G40; R95) the stored reading's chain by SQL: a large stored reading is never loaded and parsed to read one field */
      const before = this.#one(`SELECT CASE WHEN json_valid(reading) AND json_type(reading)='object'
                                            THEN json_extract(reading, '$.text_source') END AS ts
                                   FROM readings WHERE capture_sha=?`, sha);
      const chainBefore = before ? safeJson(before.ts) ?? null : null;
      /* R24 (content REPORT 4): the capture's indexed units as they stood before this write, so a listener can
         weigh the old text against the new; null when the capture was never indexed. (fix round 9, G128f; R24 amended) The whole old set, never
         cut at the first 4,096: read page by page (each page at most CAPTURE_TEXT_CAPTURE_UNIT_BOUND units), handed as the list of every unit in
         `seq` order, which also carries `pages` (those pages), `units` (itself) and `state` (the index's state before the write), so a listener that
         reads R36's shape (`{units, state}`) reads it too. Read only when a listener is registered. */
      const stBefore = this.#one(`SELECT state FROM capture_text_state WHERE capture_sha=?`, sha);
      /** @type {TextUnit[] | null} */
      let unitsBefore = null;
      if (stBefore && this.#listeners.length) {
        /** @type {TextUnit[][]} */
        const pages = [];
        for (let at = -1; ;) {
          const page = this.#rows(`SELECT extent, ref, text, truncated, seq FROM capture_text WHERE capture_sha=? AND seq > ? ORDER BY seq LIMIT ?`,
                                  sha, at, CAPTURE_TEXT_CAPTURE_UNIT_BOUND)
            .map((u) => ({ extent: /** @type {UnitExtent | null} */ (safeJson(u.extent)), ref: u.ref, text: u.text, truncated: !!u.truncated, seq: u.seq }));
          if (page.length) pages.push(page);
          if (page.length < CAPTURE_TEXT_CAPTURE_UNIT_BOUND) break;
          /* a full page holds its last unit, so `!last` adds no case */
          const last = page[page.length - 1];
          if (!last) break;
          at = last.seq;
        }
        unitsBefore = pages.flat();
        Object.defineProperties(unitsBefore, { pages: { value: pages }, units: { value: unitsBefore }, state: { value: stBefore.state } });
      }
      const entities = Array.isArray(reading.entities) ? reading.entities : [];
      const kept = this.#keepReading(bundleId, sha, reading, ser);
      const own = composed === true || (composed == null && this.#composedHere(ser.digest));
      const asserted = !own;
      const just = asserted && justification != null
        ? (typeof justification === "string" ? justification : JSON.stringify(justification)) : null;
      this.#sql.exec(
        `INSERT OR REPLACE INTO readings (capture_sha,bundle_id,content_type,reader_version,found,entity_count,reading,at,
                                          capture_format,origin,asserted_by,asserted_standing,justification,reading_shape)
         VALUES (?,?,?,?,?,?,?,?,COALESCE(?, (SELECT capture_format FROM readings WHERE capture_sha=?)),?,?,?,?,${READING_SHAPE})`,
        sha, bundleId,
        typeof reading.content_type === "string" ? reading.content_type : null,
        Number.isInteger(reading.reader_version) ? reading.reader_version : null,
        reading.found ? 1 : 0, entities.length,
        ser.json, typeof reading.at === "string" ? reading.at : null,
        typeof profileFormat === "string" && profileFormat.trim() ? profileFormat.trim() : null, sha,
        asserted ? "asserted" : "composed", asserted ? (author ?? null) : null,
        asserted ? standingOf(author) : null, just);
      this.#sql.exec(`DELETE FROM reading_refs WHERE capture_sha=?`, sha);
      this.#sql.exec(`DELETE FROM reading_ref_terms WHERE capture_sha=?`, sha);
      for (const e of entities) {
        if (!e || (e.key == null && e.kind == null)) continue;
        const ref = typeof e.ref === "string" && e.ref ? e.ref : `${e.kind == null ? "" : e.kind}:${e.key == null ? "" : e.key}`;
        /* D-454: every occurrence, `source` first, at most OCCURRENCES_PER_REF, the rest one unplaced row; each
           position re-normalised (a provenance document is something a caller can author). */
        const all = Array.isArray(e.occurrences) ? e.occurrences : [];
        const listed = all.slice(0, OCCURRENCES_PER_REF);
        const places = (e.source || !listed.length ? [e.source] : []).concat(listed).map(readingSource);
        if (all.length > listed.length) places.push(null);
        const wrote = new Set();
        for (const pos of places) {
          const occ = readingOccurrenceKey(pos);
          if (wrote.has(occ)) continue;
          this.#sql.exec(
            `INSERT OR REPLACE INTO reading_refs (capture_sha,bundle_id,ref,ref_kind,ref_key,label,pos_kind,pos,pos_ref,occurrence,seq)
             VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
            sha, bundleId, ref, e.kind == null ? null : String(e.kind), e.key == null ? null : String(e.key),
            e.label == null ? null : String(e.label),
            pos ? pos.kind : null, pos ? readingSourceJson(pos) : null, pos ? pos.ref : null, occ, wrote.size);
          wrote.add(occ);
        }
        for (const [src, text] of refTermSources({ ref, ref_key: e.key == null ? null : String(e.key),
                                                   label: e.label == null ? null : String(e.label) }))
          for (const term of labelTerms(text))
            this.#sql.exec(`INSERT OR REPLACE INTO reading_ref_terms (capture_sha,bundle_id,ref,src,term) VALUES (?,?,?,?,?)`,
                           sha, bundleId, ref, src, term);
      }
      this.#sql.exec(`DELETE FROM reading_text_source WHERE capture_sha=?`, sha);
      this.#writeTextSource(bundleId, sha, reading.text_source);
      const indexed = this.indexUnits(bundleId, sha, textUnits, reading.text_source,
        { wireOverBound: textUnitsOverBound, wireSkipped: textUnitsSkipped, more });
      /* (fix round 6, G13; R90) a text whose units the index holds only in part, written by a read that was not in pieces (the acquire wire,
         a promotion): it is read in pieces from its start, so no text is left silently partial. The reading itself stands. */
      if (!more && textReading(reading) && indexed && indexed.over_bound > 0) {
        this.#sql.exec(`UPDATE capture_text_state SET more=1, cursor=NULL WHERE capture_sha=?`, sha);
        this.#oweAfterCommit(sha);
      }
      const chainAfter = Array.isArray(reading.text_source) ? reading.text_source : null;
      /** @type {{[module: string]: unknown}} */
      const listeners = {};
      for (const l of this.#listeners)
        listeners[l.module] = l.fn({ bundleId, captureSha: sha, reading, chainBefore, chainAfter, unitsBefore, indexed, author });
      const afterRead = this.#holdAfterRead(sha, reading, ser.json);
      return { kept, indexed, listeners, origin: asserted ? "asserted" : "composed", afterRead,
               ...(stated ? { stated: stated.facts, reading } : {}), ...(omitted ? { omitted } : {}) };
    });
  }

  /** (fix round 9, G128e; R97, R94) A reading with its optional parts omitted, in this order until it is under READING_ROW_MAX_BYTES: a sheet's or a
   *  table's `cells` (a sheet format whose entry makes cells for a range keeps them held: `cells_held` names its sheets, R98), the `page_boxes`, the
   *  `container_extent.images` placements (null, with `images_why` the statement). Each omission is stated in `omitted`, `[{key, bytes, limit, why}]`
   *  (`why` read by key; the row owed: `extraction.index.part_omitted`). Null when the reading holds none of them. Pure: the reading handed in is unchanged. */
  /** @param {ReadingFields} reading @returns {{reading: ReadingFields, omitted: Fields[]} | null} */
  #withoutOptional(reading) {
    if (!reading || typeof reading !== "object") return null;
    /** @param {unknown} v */
    const sizeOf = (v) => { let j; try { j = JSON.stringify(v); } catch { j = null; } return typeof j === "string" ? utf8Bytes(j) : 0; };
    /** @type {ReadingFields} */
    const out = { ...reading };
    /** @type {Fields[]} */
    const omitted = [];
    /** @param {string} key @param {number} bytes */
    const note = (key, bytes) => (out.omitted = omitted).push({ key, bytes, limit: READING_ROW_MAX_BYTES,
      why: localize("extraction.index.part_omitted", "this document's {key} ({bytes} bytes) is not kept with its reading, which would pass {limit} bytes; its text is kept whole and every line can be searched", { key, bytes: String(bytes), limit: String(READING_ROW_MAX_BYTES) }) });
    const fits = () => !overBytes(JSON.stringify(out), READING_ROW_MAX_BYTES);
    if (out.cells && typeof out.cells === "object" && !Array.isArray(out.cells)) {
      note("cells", sizeOf(out.cells));
      const fmt = typeof out.text_container === "string" ? out.text_container : null;
      const held = fmt && (() => { const entry = getFormat(fmt); return !!entry && "cellsIn" in entry && typeof entry.cellsIn === "function"; })() ? Object.keys(out.cells) : [];
      out.cells = Object.fromEntries(Object.keys(out.cells).map((k) => [k, null]));
      if (held.length) out.cells_held = [...new Set([...(Array.isArray(out.cells_held) ? out.cells_held : []), ...held])];
      if (fits()) return { reading: out, omitted };
    }
    if (Object.prototype.hasOwnProperty.call(out, "page_boxes") && out.page_boxes) {
      note("page_boxes", sizeOf(out.page_boxes));
      delete out.page_boxes;
      if (fits()) return { reading: out, omitted };
    }
    const ce = out.container_extent;
    if (ce && typeof ce === "object" && "images" in ce && Array.isArray(ce.images)) {
      note("container_extent.images", sizeOf(ce.images));
      out.container_extent = { ...ce, images: null, images_why: omitted[omitted.length - 1]?.why };
    }
    return omitted.length ? { reading: out, omitted } : null;
  }

  /** (fix round 6, G41; R97) The small stated reading that stands in for one too large to keep whole, in the form of reading-pipeline R38's
   *  refusals: a failed reading marked `final` (nothing later changes the size), no entities, no cells, whose `basis` states the size and the largest
   *  key by words, and `too_large` {bytes, key, key_bytes, limit} as data a screen can state. It keeps the reading's content type, reader
   *  version and instant, so the row still says what was read and when. The sizes are counted in slices; only the largest key is stringified again. */
  /** @param {ReadingFields} reading @param {string} json */
  #statedTooLarge(reading, json) {
    const bytes = utf8Bytes(json);
    let key = null, keyBytes = 0;
    for (const [k, v] of Object.entries(reading && typeof reading === "object" ? reading : {})) {
      let s; try { s = JSON.stringify(v); } catch { s = null; }
      const n = typeof s === "string" ? utf8Bytes(s) : 0;
      if (n > keyBytes) { key = k; keyBytes = n; }
    }
    const size = localize("extraction.index.reading_size", "{mib} MiB ({bytes} bytes)", { mib: (bytes / 1048576).toFixed(1), bytes: String(bytes) });
    const facts = { bytes, key, key_bytes: keyBytes, limit: READING_ROW_MAX_BYTES };
    const basis = localize("extraction.index.reading_too_large",
      "this document's reading is too large to keep whole: {size}; the largest part is {key}", { size, key: key ?? "none" });
    return { facts, reading: {
      content_type: reading && typeof reading.content_type === "string" ? reading.content_type : null,
      reader_version: reading && Number.isInteger(reading.reader_version) ? reading.reader_version : null,
      read_from_text: false, found: false, entities: [], facts: {},
      at: reading && typeof reading.at === "string" ? reading.at : null,
      basis, failure: "final", too_large: facts } };
  }

  /** R69 (T33-23a, K1521, K1555; reading-pipeline R26, record-core R66): held with `afterCommit`, so it runs once, just
   *  after the outermost transaction holding this write has committed (the promotion's, for R20), and never when it
   *  rolls back. This storage's hook registry (`reading-pipeline.readHooksOf`, keyed by the storage as `extractionOf`
   *  keys this module, or the one handed in) has its `afterRead` called with the capture class, the reading's
   *  content-type key (null when it names none, so no hook runs), and the reading as written; the hooks run in
   *  `MODULE_ORDER` there. Answers a promise of `{ran, failed}`, the refusals reported with the reading: a hook's
   *  failure, or `afterRead`'s own, never undoes the committed reading. The run is handed to the object's
   *  `waitUntil`, so a hook finishes. Null when no registry is reachable. */
  /** @param {string} captureSha @param {ReadingFields} reading @param {string} json @returns {Promise<AfterReadOutcome> | null} */
  #holdAfterRead(captureSha, reading, json) {
    const hooks = this.#readHooks
      || (typeof pipeline.readHooksOf === "function" ? pipeline.readHooksOf(this.#storage) : null);
    if (!hooks || typeof hooks.afterRead !== "function" || !this.core || typeof this.core.afterCommit !== "function") return null;
    const captureClass = typeof reading.content_type === "string" && reading.content_type ? reading.content_type : null;
    /** @type {(v: AfterReadOutcome | PromiseLike<AfterReadOutcome>) => void} */
    let settle;
    /** @type {Promise<AfterReadOutcome>} */
    const answer = new Promise((r) => { settle = r; });
    this.core.afterCommit(() => {
      const run = (async () => {
        try {
          /* (fix round 6, G40; R95) the hooks are handed their own copy of the reading as written, made here from its JSON, after the commit and
             only when a hook can run for its class (a hook registry that cannot say is asked as before): a large reading is never parsed inside
             the transaction, nor at all when no hook wants it. Never the string itself, which a hook would read as no reading. */
          const wanted = typeof hooks.wants === "function" ? hooks.wants(captureClass) === true : captureClass !== null;
          const a = await hooks.afterRead({ captureSha, captureClass, reading: wanted ? JSON.parse(json) : null, committed: true });
          const got = a && (typeof a === "object" || typeof a === "function") ? a : null;
          const ran = got && "ran" in got ? got.ran : undefined, failed = got && "failed" in got ? got.failed : undefined;
          return { ran: Array.isArray(ran) ? ran : [], failed: Array.isArray(failed) ? failed : [] };
        } catch (e) {
          return { ran: [], failed: [{ module: "reading-pipeline", error: String(messageOf(e) ? messageOf(e) : e) }] };
        }
      })();
      if (this.#host && typeof this.#host.waitUntil === "function") this.#host.waitUntil(run);
      settle(run);
    });
    return answer;
  }

  /* D-536 (R23): every distinct reading kept in arrival order, keyed by the digest of its JSON, before the row is
     replaced; one equal to the latest kept is not kept again; a capture whose one reading predates the history has
     it kept first; each kept reading stores `compareProvenance` against the one before (reading-pipeline R19). */
  /** @param {string} bundleId @param {string} sha @param {unknown} reading @param {Serial} serial @returns {KeptReading} */
  #keepReading(bundleId, sha, reading, { json, digest }) {
    /** @type {(r: unknown) => {text_sha256?: unknown, [member: string]: unknown} | null} */
    const provOf = (r) => (r && typeof r === "object" && "provenance" in r && r.provenance && typeof r.provenance === "object"
                           && "scheme" in r.provenance && r.provenance.scheme === PROVENANCE_SCHEME ? r.provenance : null);
    /** @param {{text_sha256?: unknown} | null} p */
    const textShaOf = (p) => (p && typeof p.text_sha256 === "string" ? p.text_sha256 : null);
    const now = stampInstant("second");
    /** @type {{seq: number, reading_sha256: string, provenance: string | null} | null} */
    let last = this.#one(`SELECT seq, reading_sha256, provenance FROM reading_history WHERE capture_sha=? ORDER BY seq DESC LIMIT 1`, sha);
    if (!last) {
      const prior = this.#one(`SELECT bundle_id, reading,
                                      CASE WHEN json_valid(reading) AND json_type(reading)='object' THEN json_extract(reading, '$.provenance') END AS prov
                                 FROM readings WHERE capture_sha=?`, sha);
      if (prior) {
        const pp = provOf(safeJson(prior.prov));
        const pd = sha256HexSync(prior.reading);
        this.#sql.exec(
          `INSERT INTO reading_history (capture_sha,seq,bundle_id,reading_sha256,reading,provenance,text_sha256,compared,kept_at)
           VALUES (?,?,?,?,?,?,?,NULL,?)`,
          sha, 1, prior.bundle_id, pd, prior.reading, pp ? JSON.stringify(pp) : null, textShaOf(pp), now);
        last = { seq: 1, reading_sha256: pd, provenance: pp ? JSON.stringify(pp) : null };
      }
    }
    if (last && last.reading_sha256 === digest) return { seq: last.seq, added: false, compared: null };
    const np = provOf(reading);
    const compared = last ? compareProvenance(safeJson(last.provenance), np) : null;
    const seq = last ? last.seq + 1 : 1;
    /* (fix round 6, G41; R96) the history row's other new values are measured as the reading is: `provenance` is part of `json`, which the writer
       has already held under the bound, and a comparison of two provenances that passes it is named, never bound. */
    const comparedJson = compared ? JSON.stringify(compared) : null;
    this.#sql.exec(
      `INSERT INTO reading_history (capture_sha,seq,bundle_id,reading_sha256,reading,provenance,text_sha256,compared,kept_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      sha, seq, bundleId, digest, json, np ? JSON.stringify(np) : null, textShaOf(np),
      overBytes(comparedJson, READING_ROW_MAX_BYTES) ? JSON.stringify({ omitted: "too large", bytes: utf8Bytes(String(comparedJson)) }) : comparedJson, now);
    return { seq, added: true, compared };
  }

  /** @param {string} captureSha @param {number} [cap] @returns {{kept: number, limit: number, truncated: boolean, readings: Fields[]}} */
  #readingHistoryOf(captureSha, cap = READING_HISTORY_SHOWN) {
    const page = this.#rows(
      `SELECT seq, reading_sha256, provenance, text_sha256, compared, kept_at FROM reading_history
        WHERE capture_sha=? ORDER BY seq DESC LIMIT ?`, captureSha, cap + 1);
    const n = this.#rowOf(`SELECT count(*) c FROM reading_history WHERE capture_sha=?`, captureSha).c;
    return { kept: n, limit: cap, truncated: page.length > cap,
             readings: page.slice(0, cap).map((r) => ({
               seq: r.seq, kept_at: r.kept_at, reading_sha256: r.reading_sha256, text_sha256: r.text_sha256,
               provenance: safeJson(r.provenance) || { state: "undetermined",
                 why: "this reading carries no reading provenance (it was written before D-536, or by a "
                    + "caller that did not carry it), so the tier, the member and the text it classified "
                    + "are UNDETERMINED and are not inferred" },
               compared: safeJson(r.compared) })) };
  }

  /* CPDF-10 (R19): the chain projected into columns; no row for an absent or malformed chain (no row and
     `transcribed: 0` are different facts). */
  /** @param {string} bundleId @param {string} sha @param {unknown} chain @returns {void} */
  #writeTextSource(bundleId, sha, chain) {
    if (checkChain(chain) || !isStepList(chain)) return;
    const engines = [...new Set(chain.filter((s) => typeof s.engine === "string" && s.engine).map((s) => s.engine))];
    const cals = calibrationsOf(chain);
    this.#sql.exec(
      `INSERT OR REPLACE INTO reading_text_source
         (capture_sha,bundle_id,transcribed,terminal_step,engines,derivation_cap,steps,chain,calibrations)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      sha, bundleId, isTranscribed(chain) ? 1 : 0, terminalStep(chain),
      JSON.stringify(engines), derivationCap(chain), chain.length, JSON.stringify(chain),
      cals.length ? JSON.stringify(cals) : null);
  }

  /** R22, R99, R107: the text index. The capture's rows (and its named gaps, state and landed batches) are deleted first, even when no unit is offered;
   *  blank units dropped (D-531); the rest ordered by `seq` (a caller's order is not the record's) and stored whole: (fix round 9, G128d, G128f) no unit
   *  is cut and no bound of units or bytes drops one, a unit over CAPTURE_TEXT_UNIT_CAP having been chunked into consecutive units by the reader
   *  (reading-pipeline R47); `truncated` is only the wire's own cut (D-685), counted, never made here. A unit with no extent kind, or an address already
   *  written, counted unaddressable. (R99) The units land in batches of at most LAND_BATCH_BYTES of text (a unit over it alone), each batch in its own
   *  `record-core.transact` with its `job_batches` row `(sha, "reading", <batchKey>:<k>)`: a batch landed already is not landed again, so a retried or
   *  re-entered piece leaves each unit once, and a kill between two batches resumes from the next (inside a caller's transaction the batches are its
   *  savepoints and commit with it). (R107) Each unit's `kind` (reading-pipeline R47: `body`, `footnote`, ...; null when the producer names none), a
   *  sheet block's `lineRows` and its cells' `undetermined` list are stored beside its extent. N28: each unit's chain kind is `text-chain.chainKindFor`
   *  for its page (text-chain R81), the document's last step for a unit with no page grain, `undetermined` when neither can be said. D-724: the runs the
   *  wire skipped are named. The state row is written last, in one transaction with the caller's `guard` (asked first: false writes no state and the
   *  answer is null, the batches landed staying, keyed) and `after` (the caller's writes beside the state). The answer gives `offered`, `written`, `truncated`, `over_bound` (the wire's own count), `unaddressable`, the chain kind,
   *  `skipped` and `batches` (landed, and already landed). */
  /** @param {string} bundleId @param {string} captureSha @param {TextUnit[] | null} units @param {unknown} chain @param {IndexOptions} [opts] @returns {IndexOutcome | null} */
  indexUnits(bundleId, captureSha, units, chain, opts = {}) {
    const run = this.#landSteps(bundleId, captureSha, units, chain, opts);
    for (let r = run.next(); ; r = run.next()) if (r.done) return r.value;
  }

  /** (fix round 10, cause 24 (b); R111) `indexUnits` for a caller that can wait (a tick of the ledger outside any transaction): the turn is given back
   *  (`yieldNow`) after each batch landed, so a request to the object while a large text is landing is answered between two batches, not after all of
   *  them. The units landed, the state and the answer are `indexUnits`'. */
  /** @param {string} bundleId @param {string} captureSha @param {TextUnit[] | null} units @param {unknown} chain @param {IndexOptions} [opts] @returns {Promise<IndexOutcome | null>} */
  async indexUnitsYielding(bundleId, captureSha, units, chain, opts = {}) {
    /* the turn is also given before the first batch: the piece was just read, and the requests queued behind that stretch run before it lands */
    await yieldNow();
    const run = this.#landSteps(bundleId, captureSha, units, chain, opts);
    for (let r = run.next(); ; r = run.next()) {
      if (r.done) return r.value;
      await yieldNow();
    }
  }

  /** The body of `indexUnits`, a generator that yields after each batch landed (the synchronous runner ignores it). */
  /** @param {string} bundleId @param {string} captureSha @param {TextUnit[] | null} units @param {unknown} chain @param {IndexOptions} [opts]
   *  @returns {Generator<number, IndexOutcome | null, unknown>} */
  *#landSteps(bundleId, captureSha, units, chain, { wireOverBound = 0, wireSkipped = null, more = null, append = false, batchKey = "w", guard = null,
                                                    after = null } = {}) {
    /* (fix round 6, G13; R90) `append`: the next piece of a text read in pieces. The capture's earlier units, named gaps and counts stay and this
       piece's are added to them. */
    const before = append ? this.#one(`SELECT * FROM capture_text_state WHERE capture_sha=?`, captureSha) : null;
    if (!append) {
      this.#sql.exec(`DELETE FROM capture_text WHERE capture_sha=?`, captureSha);
      this.#sql.exec(`DELETE FROM capture_text_skipped WHERE capture_sha=?`, captureSha);
      this.#sql.exec(`DELETE FROM job_batches WHERE sha=? AND kind='reading'`, captureSha);
    }
    const list = Array.isArray(units) ? units : [];
    const ordered = list
      .filter((u) => u && typeof u === "object" && typeof u.text === "string" && glyphCount(u.text) > 0)
      .map((u, i) => ({ extent: u.extent, text: typeof u.text === "string" ? u.text : "", seq: isWhole(u.seq) ? u.seq : i, wireCut: u.truncated === true,
                        kind: typeof u.kind === "string" && u.kind ? u.kind : null,
                        lineRows: Array.isArray(u.lineRows) && u.lineRows.every(Number.isInteger) ? u.lineRows : null,
                        undetermined: Array.isArray(u.undetermined) && u.undetermined.length ? u.undetermined : null }))
      .sort((a, b) => a.seq - b.seq);
    const docKind = checkChain(chain) ? null : terminalStep(chain);
    /** @param {UnitExtent | null | undefined} extent @returns {string} */
    const kindOf = (extent) => {
      const k = extent && extent.kind === "pdf-page" && Number.isInteger(extent.page)
        ? chainKindFor(chain, extent.page) : (docKind && isStepList(chain) && !chain.some((s) => s && s.extent) ? docKind : null);
      return k || "undetermined";
    };
    let bytes = 0, written = 0, truncatedUnits = 0, unaddressable = 0;
    const kinds = new Set(), unaddressed = [];
    /* the addresses to write, in order, each checked against this write and (appending) the capture's earlier units */
    const seen = new Set(), rows = [];
    for (const u of ordered) {
      const kind = u.extent && typeof u.extent === "object" && typeof u.extent.kind === "string" ? u.extent.kind : null;
      if (!kind) { unaddressable++; unaddressed.push({ seq: u.seq, why: say("extraction.why.unit_names_extent") }); continue; }
      const extent = canonicalExtent(u.extent);
      if (seen.has(extent)) { unaddressable++; unaddressed.push({ seq: u.seq, extent: u.extent, why: say("extraction.why.earlier_unit_holds") }); continue; }
      seen.add(extent);
      rows.push({ u, kind, extent, size: utf8Bytes(u.text) });
    }
    /* R99: whole units, in order, at most LAND_BATCH_BYTES of text a batch */
    const batches = [];
    for (const r of rows) {
      const last = batches[batches.length - 1];
      if (last && last.size + r.size <= LAND_BATCH_BYTES && last.rows.length < LAND_BATCH_UNITS) { last.rows.push(r); last.size += r.size; }
      else batches.push({ rows: [r], size: r.size });
    }
    let landed = 0, already = 0, stopped = false;
    const held = new Set();
    for (let k = 0; k < batches.length && !stopped; k++) {
      const b = batches[k], id = `${batchKey}:${k}`;
      /* a batch below the length is there, so `!b` adds no case */
      if (!b) break;
      this.core.transact(() => {
        /* a piece read while the state moved lands nothing more (the caller's guard, asked in each batch) */
        if (typeof guard === "function" && guard() === false) { stopped = true; return; }
        if (this.#one(`SELECT 1 AS x FROM job_batches WHERE sha=? AND kind='reading' AND batch=?`, captureSha, id)) { already++; return; }
        for (const { u, kind, extent } of b.rows) {
          if (append && this.#one(`SELECT 1 AS x FROM capture_text WHERE capture_sha=? AND extent_kind=? AND extent=?`, captureSha, kind, extent)) {
            unaddressable++; held.add(u); unaddressed.push({ seq: u.seq, extent: u.extent, why: say("extraction.why.earlier_unit_holds") }); continue;
          }
          const chainKind = kindOf(u.extent);
          this.#sql.exec(
            `INSERT INTO capture_text (capture_sha,bundle_id,extent_kind,extent,ref,seq,text,truncated,chain_kind,kind,line_rows,undetermined)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
            captureSha, bundleId, kind, extent, describeExtent(u.extent), u.seq, u.text, u.wireCut ? 1 : 0, chainKind, u.kind,
            u.lineRows ? JSON.stringify(u.lineRows) : null, u.undetermined ? JSON.stringify(u.undetermined) : null);
        }
        this.#sql.exec(`INSERT INTO job_batches (sha, kind, batch, landed_at) VALUES (?, 'reading', ?, ?)`, captureSha, id, stampInstant("second"));
        landed++;
      });
      if (k < batches.length - 1 && !stopped) yield k;
    }
    /* what the index holds of this write (a batch an earlier try landed counts as written: its units are in the index) */
    for (const { u, size } of rows) {
      if (held.has(u)) continue;
      bytes += size; written++; kinds.add(kindOf(u.extent)); if (u.wireCut) truncatedUnits++;
    }
    /** @type {SkipRun[]} */
    const runs = [];
    for (const w of (Array.isArray(wireSkipped) ? wireSkipped : [])) {
      /** @param {unknown} e */
      const ok = (e) => e && typeof e === "object" && "kind" in e && typeof e.kind === "string";
      if (!w || !ok(w.first) || !ok(w.last) || !isWhole(w.first_seq) || !isWhole(w.last_seq)
          || !isWhole(w.units) || w.units < 1) continue;
      runs.push({ first: w.first, firstExtent: canonicalExtent(w.first), first_seq: w.first_seq,
                  last: w.last, lastExtent: canonicalExtent(w.last), last_seq: w.last_seq, units: w.units, side: "wire" });
    }
    const wire = Number.isInteger(wireOverBound) && wireOverBound > 0 ? wireOverBound : 0;
    const offered = ordered.length + wire;
    const over = wire;
    const chainKind = kinds.size === 1 ? [...kinds][0] : kinds.size ? "mixed" : (docKind || "undetermined");
    /* the state is the capture's, so a piece adds to what the earlier pieces counted; "whole" only when nothing is left over, skipped or
       unaddressable and nothing more follows (R36), so a capture read through its first piece alone is never stated whole */
    /** @param {"offered" | "written" | "over_bound" | "unaddressable" | "truncated" | "skipped_named"} k @param {number} now */
    const sum = (k, now) => (before ? Number(before[k] || 0) : 0) + now;
    let skippedNamed = 0;
    /** @type {Fields[]} */
    const skipped = [];
    const wrote = this.core.transact(() => {
      if (typeof guard === "function" && guard() === false) return null;
      for (const r of runs) {
        const fromRef = describeExtent(r.first), toRef = describeExtent(r.last);
        this.#sql.exec(
          `INSERT INTO capture_text_skipped (capture_sha,bundle_id,first_seq,last_seq,units,first_extent,first_ref,last_extent,last_ref,side)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
          captureSha, bundleId, r.first_seq, r.last_seq, r.units, r.firstExtent, fromRef, r.lastExtent, toRef, r.side);
        skippedNamed += r.units;
        skipped.push({ from: fromRef, to: toRef, units: r.units, side: r.side,
                       first: { extent: r.first, seq: r.first_seq }, last: { extent: r.last, seq: r.last_seq } });
      }
      const [offeredAll, writtenAll, overAll, unaddrAll, truncAll, skippedAll] = [sum("offered", offered), sum("written", written),
        sum("over_bound", over), sum("unaddressable", unaddressable), sum("truncated", truncatedUnits), sum("skipped_named", skippedNamed)];
      const followed = !!(more && typeof more === "object" && more.more === true && more.cursor != null);
      /* (R101, K4904 (1)) a window stepped past is kept across the pieces that follow, and the index is never whole while it stands */
      const statedKept = append && before && typeof before.stated === "string" && Array.isArray(safeJson(before.stated)) && /** @type {unknown[]} */ (safeJson(before.stated)).length ? before.stated : null;
      const state = !offeredAll ? "none" : (overAll || unaddrAll || followed || statedKept) ? "partial" : "whole";
      const prog = more && typeof more === "object" ? more : null;
      const keptChain = before && before.chain_kind && before.chain_kind !== chainKind ? "mixed" : chainKind;
      this.#sql.exec(
        `INSERT OR REPLACE INTO capture_text_state (capture_sha,bundle_id,state,offered,written,over_bound,unaddressable,
                                                    truncated,skipped_named,chain_kind,at,more,cursor,read_through,total,words_read,stated)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        captureSha, bundleId, state, offeredAll, writtenAll, overAll, unaddrAll, truncAll, skippedAll, keptChain,
        stampInstant("second"), followed ? 1 : 0, followed && prog ? String(prog.cursor) : null,
        prog && Number.isFinite(prog.read_through) ? prog.read_through : null, prog && Number.isFinite(prog.total) ? prog.total : null,
        prog ? (before && typeof before.words_read === "number" && Number.isFinite(before.words_read) ? before.words_read : 0) + (typeof prog.words === "number" && Number.isFinite(prog.words) ? prog.words : 0) : null, statedKept);
      if (typeof after === "function") after();
      return state;
    });
    if (wrote === null) return null;
    return { offered, written, bytes, truncated: truncatedUnits, over_bound: over, wire_over_bound: wire,
             unaddressable, unaddressed, chain_kind: chainKind, skipped, skipped_named: skippedNamed, state: wrote,
             batches: { landed, already, bytes: LAND_BATCH_BYTES } };
  }

  /** R61 (N294, K337): a member's authored observation (provenance R28) indexed as its capture's own text, inside
   *  the caller's transaction (a nested `transact` joins it). The capture's index is replaced by R22's rule over one
   *  unit, the words whole at `{kind: "document"}`, `seq` 0, chain null; words holding no glyph are dropped by that
   *  rule and index nothing. No reading, history, reference, name term or text-source row is written, because no
   *  reader ran over the words, and R24's listeners are not called; R62's are, and a throw from one fails the write.
   *  A request naming no bundle or capture writes nothing and answers `written: 0`. */
  /** @param {{bundleId?: unknown, captureSha?: unknown, words?: unknown, author?: unknown}} [opts] @returns {IndexOutcome | null} */
  indexTestimony({ bundleId = null, captureSha = null, words = null, author = null } = {}) {
    if (typeof bundleId !== "string" || !bundleId || typeof captureSha !== "string" || !captureSha)
      return { offered: 0, written: 0, bytes: 0, truncated: 0, over_bound: 0, wire_over_bound: 0, unaddressable: 0,
               unaddressed: [], chain_kind: "undetermined", skipped: [], skipped_named: 0, state: null,
               why: say("extraction.why.authored_observation_indexed") };
    const bundle = bundleId, capture = captureSha;
    return this.core.transact(() => {
      const indexed = this.indexUnits(bundle, capture, [{ extent: { kind: "document" }, text: words, seq: 0 }], null);
      for (const l of this.#indexListeners)
        l.fn({ bundleId: bundle, captureSha: capture, indexed, author, container: "document" });
      return indexed;
    });
  }

  /* ---- reading the record (R27–R30, R36, R37) ---- */

  /** R27 (`op=reading`): a request naming no digest answers R63's `noSha`. */
  /** @param {unknown} captureSha @param {unknown} [viewer] @param {{after?: unknown}} [opts] @returns {NoShaRefusal | ReadingAnswer} */
  readingFor(captureSha, viewer = null, { after = null } = {}) {
    if (typeof captureSha !== "string" || !captureSha) return noSha("a reading is read by its capture sha256");
    const row = this.#one(
      `SELECT capture_sha, bundle_id, content_type, reader_version, found, entity_count, at,
              origin, asserted_by, asserted_standing, justification, capture_format
         FROM readings WHERE capture_sha=?`, captureSha);
    /* (fix round 9, G127a; R104, restating R88) a part's digest is no capture: it is answered as any digest whose reading is not held, and is never
       resolved to a whole (a part shared by two wholes names neither). */
    if (!row) return { ok: true, found: false, capture_sha: captureSha, reading: null };
    /* (fix round 6, G38; R94) the stored reading is read through SQL's JSON, so a bulky key never enters the object: it is named in
       `reading_omitted` and left out of `reading`. */
    const { reading: stored, omitted } = this.#readingBounded(row.capture_sha);
    let reading = stored;
    const ts = this.#one(
      `SELECT transcribed, terminal_step, engines, derivation_cap, steps FROM reading_text_source WHERE capture_sha=?`, captureSha);
    const chain = reading && reading.text_source !== undefined ? reading.text_source : null;
    /* R76 (T49; K3387): the capture's units as `unitsOf` (R36) answers them, withheld with the bundle (as R27's
       `unread_pages`); `[]` for a capture read and never indexed, absent only for a capture not read (R45). */
    const withheld = !!row.bundle_id && this.#redactor(viewer)(row.bundle_id) === null;
    /* (fix round 6, G13; R76 amended; BOB's K4577) at most 4,096 units an answer; `after` (a unit's `seq`) asks the page after it, and `next`
       is the `seq` to ask after this one, null at the end, so every unit of a capture read whole is reachable here. */
    const page = withheld ? null : this.unitsOf(row.capture_sha, { after: Number.isInteger(after) ? after : null, maxBytes: READING_PAGE_BYTES });
    /* (fix round 9, G134d; R107) each unit's kind (null for a unit stored before), and a sheet block's rows when stored */
    const text_units = page ? page.units.map((u) => ({ extent: u.extent, reference: u.ref, text: u.text, truncated: u.truncated, kind: u.kind,
                                                        ...(u.lineRows ? { lineRows: u.lineRows } : {}), ...(u.undetermined ? { undetermined: u.undetermined } : {}) })) : undefined;
    const next = page ? (page.next ?? null) : undefined;
    /* (G14; K4579) what the capture's text index holds of it, stated: never "full" for a text the bounds cut, never "none" for one
       refused whole. `units_total` is the units indexed so far. */
    const completeness = withheld ? undefined : this.#completenessOf(row.capture_sha);
    const unitsTotal = withheld ? undefined : this.#rowOf(`SELECT count(*) c FROM capture_text WHERE capture_sha=?`, row.capture_sha).c;
    /* R77 (T51; K4103; amends R27): `bytes` is the stored size of the capture's original as the register holds it, absent
       when the register holds no row for it, and withheld with the bundle as `text_units` is (a bundle a viewer may not
       see names no size of its own). */
    const home = this.#provenance && typeof this.#provenance.homeOf === "function" ? this.#provenance.homeOf(row.capture_sha) : null;
    const bytes = home && this.#redactor(viewer)(home.bundleId) !== null ? home.bytes : undefined;
    /* R78 (T51; K4127; amends R77): `format` is the reading's own capture format, a format-registry id, absent when the
       reading holds none, and withheld with the bundle as `bytes` is. */
    const format = withheld || row.capture_format == null || row.capture_format === "" ? undefined : row.capture_format;
    /* R90 (fix round 6, G13): a text read in pieces states how far it has been read, and is never stated complete while more follows. */
    const piece = this.#one(`SELECT more, read_through, total, words_read FROM capture_text_state WHERE capture_sha=?`, row.capture_sha);
    const progress = piece && (piece.more || piece.total != null)
      ? { more: !!piece.more, read_through: piece.read_through ?? null, total: piece.total ?? null } : null;
    /* the first piece's reading counted the words of its own piece (reading-pipeline R40); the words read are the capture's so far. (fix round 7,
       G71; R90) For any piece-read state: a PDF read by page ranges answers `words_total` null, and its figure was the first piece's. The
       override reads the state, so an old reading's stale figure is repaired on read, with no write. */
    if (progress && piece && reading && typeof reading === "object" && Number.isFinite(piece.words_read)) reading = { ...reading, words_read: piece.words_read };
    return { ok: true, found: true, capture_sha: row.capture_sha,
             bundle_id: this.#redactor(viewer)(row.bundle_id),
             content_type: row.content_type, reader_version: row.reader_version,
             reader_found: !!row.found, entity_count: row.entity_count, at: row.at, reading,
             /* R21 (K104): whose reading this is. */
             origin: row.origin == null
               ? { state: "undetermined", why: say("extraction.why.reading_recorded_record") }
               : row.origin === "asserted"
                 ? { state: "asserted", asserted_by: row.asserted_by, standing: row.asserted_standing,
                     justification: row.justification, why: say("extraction.why.group_civicsmith_did") }
                 : { state: "composed", why: say("extraction.why.group_civicsmith_read") },
             text_provenance: ts
               ? { transcribed: !!ts.transcribed, terminal_step: ts.terminal_step,
                   engines: safeJson(ts.engines) || [], derivation_cap: ts.derivation_cap,
                   steps: ts.steps, chain, says: describeChain(chain) }
               : { recorded: false,
                   why: localize("extraction.index.no_text_provenance_recorded", "this reading carries no text provenance, which is not the same as its text not having been transcribed -- nobody recorded how it was produced") },
             reading_history: this.#readingHistoryOf(row.capture_sha),
             ...this.#unreadOf(row.capture_sha, reading, viewer, row.bundle_id, row.capture_format),
             /* R89 (fix round 6, G8): a reading that says the document was not read as text, and that no read has found nothing to
                repair it by under this release, states it may be repaired (the member's press, "Read it", is offered for it). */
             ...(notReadAsText(reading) && !this.#repairTried(row.capture_sha) ? { repairable: true } : {}),
             ...(omitted.length ? { reading_omitted: omitted } : {}),
             ...(text_units ? { text_units, next } : {}),
             ...(completeness ? { completeness, units_total: unitsTotal } : {}),
             ...(bytes === undefined ? {} : { bytes }),
             ...(format === undefined ? {} : { format }),
             ...(progress && !withheld ? progress : {}) };
  }

  /** (G14; R91; fix round 9, G128a, G128b; R100) The reading's completeness, one fact: `reading-pipeline.completenessOf` (its R48) over the capture's
   *  counters and whether more follows, and nothing else (not the reading object's own words, not a screen's correction). `state` is `whole`, `partial`,
   *  `stated` (the document was not read whole and the reading says why: `failure`, `why`) or `none`; `counters` `{written, skipped, owed, failed}`;
   *  `owed` names what is owed (`pages`: the OCR pages left, `cursor` the first; `pictures`: unread pictures inside text pages); the runs skipped named.
   *  `unitsOf` answers the same `state` (R36 as R100 amends it). Null for a capture never indexed and not stated. */
  /** @param {unknown} sha @returns {Completeness} */
  #completenessOf(sha) {
    const st = this.#one(`SELECT * FROM capture_text_state WHERE capture_sha=?`, sha);
    const f = this.#completenessFacts(sha);
    const failedFinal = !!f && f.found === false && f.failure === "final" && !f.entities;
    if (!st) return failedFinal ? { state: "stated", failure: "final", why: f.basis ?? null } : { state: "none" };
    const skipped = this.#rows(`SELECT first_seq, last_seq, units, first_ref, last_ref, side FROM capture_text_skipped WHERE capture_sha=? ORDER BY first_seq`, sha)
      .map((k) => ({ from: k.first_ref, to: k.last_ref, units: k.units, side: k.side, first_seq: k.first_seq, last_seq: k.last_seq }));
    const statedUnits = Array.isArray(safeJson(st.stated)) ? /** @type {StatedWindow[]} */ (safeJson(st.stated)) : [];
    const owed = this.#owedOf(sha, f);
    const counters = { written: st.written,
      /* stated unread: over the wire's bound, unaddressable, cut by the wire, a window stepped past, an OCR page refused or killed, the rest of a read
         that ended before its last piece */
      skipped: (() => { const n = st.over_bound + st.unaddressable + st.truncated + statedUnits.length + (f ? f.refusedPages : 0) + (st.ended_why ? 1 : 0);
        /* an index its writer stated partial with no cause counted (an older store's row) is never read as whole */
        return n || (st.state === "partial" && !st.more ? 1 : 0); })(),
      owed: owed.count, failed: f && f.found === false && f.failure === "transient" && !f.entities ? 1 : 0 };
    const state = pipeline.completenessOf(counters, { more: !!st.more, final: failedFinal, refused: !!(f && f.tooLarge), reading: unstated(f) });
    const counts = { offered: st.offered, written: st.written, over_bound: st.over_bound, unaddressable: st.unaddressable,
                     truncated: st.truncated, skipped_named: st.skipped_named };
    return { state, counts, counters, skipped,
             ...(owed.count ? { owed: { ...(owed.pages ? { pages: owed.pages, cursor: owed.cursor } : {}), ...(owed.pictures ? { pictures: owed.pictures } : {}) } } : {}),
             ...(state === "stated" ? { failure: "final", why: f ? f.basis ?? null : null } : {}),
             /* R101 (G129b): a read in pieces that ended before its last piece says why */
             ...(state === "partial" && typeof st.ended_why === "string" && st.ended_why ? { why: st.ended_why } : {}),
             /* R101 (K4904 (1)): each window stepped past, stated (R-SILENT) */
             ...(statedUnits.length ? { stated_units: statedUnits } : {}) };
  }

  /** (R100) The stored reading's facts completeness reads, by SQL (a large reading is never parsed for them): `found`, `failure`, `basis`, whether it
   *  holds entities, `tooLarge` (R97's statement), `ocr_left`, `tier3_candidate`, `pictures_unread`, the OCR pages refused or killed (`refusedPages`) and the
   *  page count. Null for a capture with no reading. */
  /** @param {unknown} sha @returns {CompletenessFacts | null} */
  #completenessFacts(sha) {
    const r = this.#one(
      `SELECT json_type(reading, '$.found') AS ft, json_extract(reading, '$.failure') AS failure, json_extract(reading, '$.basis') AS basis,
              json_array_length(reading, '$.entities') AS en, json_type(reading, '$.too_large') AS tl, json_extract(reading, '$.ocr_left') AS ol,
              json_type(reading, '$.tier3_candidate') AS t3, json_extract(reading, '$.pictures_unread') AS pu,
              json_array_length(reading, '$.ocr_refused') AS orf, json_extract(reading, '$.page_count') AS pc
         FROM readings WHERE capture_sha=? AND json_valid(reading) AND json_type(reading)='object'`, sha);
    if (!r) return null;
    return { found: r.ft === "true" ? true : r.ft === "false" ? false : undefined, failure: typeof r.failure === "string" ? r.failure : undefined,
             basis: typeof r.basis === "string" ? r.basis : undefined, entities: Number(r.en) > 0, tooLarge: r.tl === "object",
             ocrLeft: /** @type {{pages?: unknown, cursor?: unknown} | null} */ (safeJson(r.ol)), tier3: r.t3 === "true", pictures: isWhole(r.pu) && r.pu > 0 ? r.pu : 0,
             refusedPages: isWhole(r.orf) ? r.orf : 0, pageCount: isWhole(r.pc) && r.pc > 0 ? r.pc : null };
  }

  /** (R100; G128a, G128b; reading-pipeline R48) What a capture still owes: the OCR pages `ocr_left` names (its count and cursor), else, for a reading still
   *  wanting OCR (`tier3_candidate`), the pages its index holds no glyph of less the pages refused; and each unread picture inside a text page. */
  /** @param {unknown} sha @param {CompletenessFacts | null} f @returns {Owed} */
  #owedOf(sha, f) {
    if (!f) return { count: 0 };
    let pages = 0, cursor = null;
    if (f.ocrLeft && isWhole(f.ocrLeft.pages) && f.ocrLeft.pages > 0) { pages = f.ocrLeft.pages; cursor = isWhole(f.ocrLeft.cursor) ? f.ocrLeft.cursor : null; }
    else if (f.tier3 && f.pageCount) {
      const unread = this.#unreadPagesOf(sha, f.pageCount);
      pages = Math.max(0, unread.length - f.refusedPages);
      cursor = pages ? unread[0] : null;
    }
    return { count: pages + f.pictures, pages, cursor, pictures: f.pictures };
  }

  /** R27 (T43; N862; DEC-190 (1), (2)): the pages a reading with pages could not make out, ascending: those holding no
   *  glyph after every tier, which are the pages `reading-pipeline.tier4Pages` would ask for (the index holds a page's
   *  unit exactly when it holds a glyph, reading-pipeline R15; a page the index skipped over its bound is not unread).
   *  `[]` when none; absent for a reading with no pages (R45). With pages, `unread_says` is `document.unread.pages`
   *  filled. Both withheld with the bundle. (T44; N869, N876; DEC-191 (5), DEC-192 (6)) A photographed page, a reading
   *  of a `jpeg` or `png` capture with its one page unread, says `capture.picture.unread` instead. The capture format
   *  is the one the reading was written with (R30's `captureFormat`), else, when that names no picture format (a photo
   *  profiled before its entry was registered), the reading's own `text_container`. */
  /** @param {string} captureSha @param {ReadingFields | null} reading @param {unknown} viewer @param {string} bundleId @param {string | null} [captureFormat]
   *  @returns {{unread_pages?: number[], unread_says?: string}} */
  #unreadOf(captureSha, reading, viewer, bundleId, captureFormat = null) {
    const n = reading && reading.page_count;
    /* a page count was read from `reading`, so `!reading` adds no case */
    if (!reading || !(isWhole(n) && n > 0)) return {};
    if (bundleId && this.#redactor(viewer)(bundleId) === null) return {};
    /** @type {Set<number | undefined>} */
    const read = new Set();
    /* (fix round 6, G38) a few units at a time (by `seq`), never the capture's whole text at once: a 1,354-page volume's pages are 14 MB,
       and holding them beside the answer's own page killed the object at its limit. */
    for (let at = -1, more = true; more;) {
      const chunk = this.#rows(
        `SELECT seq, extent, text FROM capture_text WHERE capture_sha=? AND extent_kind='pdf-page' AND seq > ? ORDER BY seq LIMIT 32`, captureSha, at);
      for (const u of chunk) {
        const e = /** @type {UnitExtent | null} */ (safeJson(u.extent));
        if (e && Number.isInteger(e.page) && glyphCount(u.text) > 0) read.add(e.page);
      }
      more = chunk.length === 32;
      /* a chunk with units holds its last, so `last` is `chunk.length` */
      const last = chunk[chunk.length - 1];
      if (last) at = last.seq;
    }
    const pages = Array.from({ length: n }, (_, p) => p).filter((p) => !read.has(p));
    const picture = PICTURE_FORMATS.includes(captureFormat) || PICTURE_FORMATS.includes(reading.text_container);
    const says = picture && pages.length === 1 && pages[0] === 0 && n === 1
      ? fillWords("capture.picture.unread") : fillWords("document.unread.pages", { pages: pagesSaid(pages) });
    return { unread_pages: pages, ...(pages.length ? { unread_says: says } : {}) };
  }

  /** R28 (`op=readingref`): every captured document whose reading carries `ref` exactly, one entry per document
   *  with its first position and, read at several places, every occurrence in reading order; R48: bounded. */
  /** @param {unknown} ref @param {unknown} [viewer] @param {unknown} [limit]
   *  @returns {{ok: true, ref: string | null, count: number, limit?: number, truncated?: boolean, documents: Fields[]}} */
  documentsByReference(ref, viewer = null, limit = null) {
    if (typeof ref !== "string" || !ref)
      return { ok: true, ref: typeof ref === "string" ? ref : null, count: 0, documents: [] };
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || TEXT_SOURCE_LIMIT_DEFAULT), TEXT_SOURCE_LIMIT_MAX));
    const docs = this.#rows(
      `SELECT DISTINCT capture_sha, bundle_id FROM reading_refs WHERE ref=? ORDER BY bundle_id, capture_sha LIMIT ?`,
      ref, cap + 1);
    const truncated = docs.length > cap;
    const keep = this.#redactor(viewer);
    /** @type {Fields[]} */
    const documents = [];
    for (const d of docs.slice(0, cap)) {
      const rows = this.#rows(
        `SELECT rr.capture_sha, rr.bundle_id, rr.ref, rr.ref_kind, rr.ref_key, rr.label, rr.pos_kind, rr.pos, rr.pos_ref,
                r.content_type
           FROM reading_refs rr LEFT JOIN readings r ON r.capture_sha = rr.capture_sha
          WHERE rr.ref=? AND rr.capture_sha=? ORDER BY rr.seq`, ref, d.capture_sha);
      if (!rows.length) continue;
      const r0 = rows[0];
      if (!r0) continue;
      const position = readingSourceFromColumns(r0.pos_kind, r0.pos, r0.pos_ref);
      documents.push({ capture_sha: r0.capture_sha, bundle_id: keep(r0.bundle_id), ref: r0.ref, kind: r0.ref_kind,
        key: r0.ref_key, label: r0.label, content_type: r0.content_type, position,
        ...(rows.length > 1 ? { occurrences: rows.map((r) => readingSourceFromColumns(r.pos_kind, r.pos, r.pos_ref)) } : {}) });
    }
    return { ok: true, ref, count: documents.length, limit: cap, truncated, documents };
  }

  /** R29 (`op=textprovenance`). */
  /** @param {{terminalStep?: unknown, transcribed?: unknown, limit?: unknown, viewer?: unknown}} [opts]
   *  @returns {{ok: true, count: number, limit: number, truncated: boolean, kinds: string[], documents: Fields[]}} */
  transcribedDocuments({ terminalStep: step = null, transcribed = null, limit = null, viewer = null } = {}) {
    /** @type {string[]} */
    const where = [];
    /** @type {unknown[]} */
    const args = [];
    if (transcribed !== null) { where.push(`transcribed=?`); args.push(transcribed ? 1 : 0); }
    if (typeof step === "string" && step) { where.push(`terminal_step=?`); args.push(step); }
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || TEXT_SOURCE_LIMIT_DEFAULT), TEXT_SOURCE_LIMIT_MAX));
    const page = this.#rows(
      `SELECT capture_sha, bundle_id, transcribed, terminal_step, engines, derivation_cap, steps
         FROM reading_text_source${where.length ? ` WHERE ${where.join(" AND ")}` : ""}
        ORDER BY bundle_id, capture_sha LIMIT ?`, ...args, cap + 1);
    const keep = this.#redactor(viewer);
    return { ok: true, count: Math.min(page.length, cap), limit: cap, truncated: page.length > cap,
             kinds: Object.keys(STEP_KINDS),
             documents: page.slice(0, cap).map((r) => ({
               capture_sha: r.capture_sha, bundle_id: keep(r.bundle_id),
               transcribed: !!r.transcribed, terminal_step: r.terminal_step,
               engines: safeJson(r.engines) || [], derivation_cap: r.derivation_cap, steps: r.steps })) };
  }

  /** R30: the persisted reading's facts `content` bounds a citation by. Withholds nothing. */
  /** @param {unknown} captureSha @returns {HeldReading | null} */
  readingOf(captureSha) {
    const row = typeof captureSha === "string" && captureSha
      ? this.#one(`SELECT reading, capture_format FROM readings WHERE capture_sha=?`, captureSha) : null;
    if (!row) return null;
    const reading = /** @type {ReadingFields | null} */ (safeJson(row.reading) || null);
    const chain = reading && Array.isArray(reading.text_source) ? reading.text_source : null;
    const pc = reading && reading.page_count;
    return { reading, chain,
             pageCount: isWhole(pc) && pc > 0 ? pc : null,
             ...(reading && Object.prototype.hasOwnProperty.call(reading, "container_extent")
               ? { containerExtent: reading.container_extent } : {}),
             /* N100: the boxes as reading-pipeline R12 states them, as stored: absent never stored, null stored null. */
             ...(reading && Object.prototype.hasOwnProperty.call(reading, "page_boxes")
               ? { pageBoxes: reading.page_boxes } : {}),
             textContainer: reading && typeof reading.text_container === "string" ? reading.text_container : null,
             captureFormat: typeof row.capture_format === "string" ? row.capture_format : null };
  }

  /** (fix round 6, G41; R98; Bob, K4636, K4639) The typed cells of rows of one sheet, in row then column order, made when a member opens or cites a
   *  range. `{cells, interpreted, next_row}`: `interpreted` is `{sheet, from_row, to_row}`, the rows these cells cover, or null when the cells are
   *  the reading's own (a sheet small enough to be listed in it); `next_row` the row to ask from when the answer stopped before `toRow`, else null.
   *  A sheet the reading lists is answered from the reading; a sheet its `cells_held` names is made from the held file through
   *  `reading-pipeline.cellsInRange` (the format the reading was written with, the stored document, the evidence store), at most CELLS_RANGE_MAX
   *  cells in the extent a call, `fromCol`/`toCol` and the cap passed to the entry. Never throws and never answers a shorter list without saying so:
   *  `{cells: null, reason, why}` for a capture with no reading, a sheet that is not named, a sheet whose cells are neither listed nor held, bytes
   *  not held (`transient: true`) and a format that cannot make them. Nothing reads a whole stored cell array: the reading's cells are read only as
   *  the one small key they are when a sheet is listed. */
  /** @param {unknown} captureSha @param {unknown} sheet @param {{fromRow?: unknown, toRow?: unknown, fromCol?: unknown, toCol?: unknown, env?: unknown}} [opts] @returns {Promise<HeldCells>} */
  async cellsOf(captureSha, sheet, { fromRow = null, toRow = null, fromCol = null, toCol = null, env = null } = {}) {
    /** @param {string} reason @param {string} why @param {Fields} [more] @returns {HeldCells} */
    const none = (reason, why, more = {}) => ({ cells: null, reason, why, ...more });
    const sha = typeof captureSha === "string" ? captureSha.trim().toLowerCase() : "";
    const row = sha ? this.#one(`SELECT bundle_id, capture_format FROM readings WHERE capture_sha=?`, sha) : null;
    if (!row) return none("no_reading", localize("extraction.index.cells_no_reading", "no reading of this document is held, so none of its cells are"));
    if (typeof sheet !== "string" || !sheet)
      return none("sheet_not_named", localize("extraction.index.cells_sheet_not_named", "no sheet was named, so no cells could be made"));
    /** @param {unknown} v @returns {number | null} */
    const int = (v) => (isWhole(v) && v >= 1 ? v : null);
    let [r0, r1, c0, c1] = [int(fromRow), int(toRow), int(fromCol), int(toCol)];
    if (r0 !== null && r1 !== null && r0 > r1) [r0, r1] = [r1, r0];
    if (c0 !== null && c1 !== null && c0 > c1) [c0, c1] = [c1, c0];
    const facts = this.#one(
      `SELECT CASE WHEN json_valid(reading) AND json_type(reading)='object' THEN json_extract(reading, '$.cells_held') END AS held,
              CASE WHEN json_valid(reading) AND json_type(reading)='object' THEN json_extract(reading, '$.cells') END AS cells,
              CASE WHEN json_valid(reading) AND json_type(reading)='object' THEN json_extract(reading, '$.text_container') END AS container
         FROM readings WHERE capture_sha=?`, sha);
    const heldSheets = Array.isArray(safeJson(facts && facts.held)) ? /** @type {unknown[]} */ (safeJson(facts && facts.held)) : [];
    const listed = /** @type {{[sheet: string]: unknown} | null} */ (safeJson(facts && facts.cells));
    const listing = listed && typeof listed === "object" && !Array.isArray(listed) && Array.isArray(listed[sheet]) ? listed[sheet] : null;
    if (listing) {
      /** @type {[{row: number, col: number}, unknown][]} */
      const mine = [];
      for (const c of listing) {
        const at = cellAddress(c);
        if (!at) continue;
        if ((r0 !== null && at.row < r0) || (r1 !== null && at.row > r1) || (c0 !== null && at.col < c0) || (c1 !== null && at.col > c1)) continue;
        mine.push([at, c]);
      }
      mine.sort((a, b) => (a[0].row - b[0].row) || (a[0].col - b[0].col));
      return cut(mine.map((m) => m[1]), null, mine.map((m) => m[0]), CELLS_RANGE_MAX);
    }
    if (!heldSheets.includes(sheet)) {
      const named = listed && typeof listed === "object" && Object.hasOwn(listed, sheet);
      return named
        ? none("sheet_not_held", localize("extraction.index.cells_sheet_not_held", "this sheet's cells were not made when it was read, and its file does not hold them to make now"))
        : none("sheet_not_named", localize("extraction.index.cells_sheet_not_named_in", "the reading names no sheet called {sheet}", { sheet }));
    }
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    if (!ev || typeof pipeline.cellsInRange !== "function")
      return none("cells_not_interpretable", localize("extraction.index.cells_not_interpretable", "this document's cells cannot be made from its file here"));
    const document = (row.bundle_id && this.#storedDocument(row.bundle_id, sha)) || { capture: { sha256: sha } };
    const format = await this.#cellsFormat(row.capture_format, facts && facts.container, document, sha, ev);
    let got;
    try {
      got = await pipeline.cellsInRange(unstated(ev), unstated(document), { format, sheet, fromRow: r0 ?? 1, toRow: r1 ?? undefined,
        fromCol: c0 ?? undefined, toCol: c1 ?? undefined, maxCells: CELLS_RANGE_MAX });
    } catch (e) {
      return none("bytes_not_held", localize("extraction.index.cells_bytes_not_held", "the file this document was read from could not be read just now, so its cells could not be made; try again"), { transient: true });
    }
    if (!got || got.ok === false || !Array.isArray(got.cells)) {
      const reason = got && typeof got.reason === "string" ? got.reason : "cells_not_interpretable";
      return none(reason, localize("extraction.index.cells_not_made", "this document's cells could not be made ({reason})", { reason }),
        reason === "bytes_not_held" ? { transient: true } : {});
    }
    const ats = got.cells.map(cellAddress);
    const asked = { from: r0 ?? 1, to: r1 };
    /* the entry's `rows` (`CellsAnswer` states it `unknown`), read member by member: a member that is no whole number is none */
    const rows = got.rows && (typeof got.rows === "object" || typeof got.rows === "function") ? got.rows : null;
    const rowFrom = rows && "from" in rows ? rows.from : undefined, rowTo = rows && "to" in rows ? rows.to : undefined, entryNext = got.next_row;
    return cut(got.cells, { sheet, from_row: typeof rowFrom === "number" && Number.isInteger(rowFrom) ? rowFrom : asked.from,
                            to_row: typeof rowTo === "number" && Number.isInteger(rowTo) ? rowTo : (asked.to ?? (ats.filter(Boolean).pop() || {}).row ?? asked.from) },
      ats, CELLS_RANGE_MAX, typeof entryNext === "number" && Number.isInteger(entryNext) ? entryNext : null);
  }

  /** (fix round 6, G38; R94) the stored reading of a capture without its bulky keys: a top-level key whose JSON is over READING_KEY_BYTES is
   *  removed by SQL (so it is never loaded) and named in `omitted` as `{key, bytes}`. A reading that is no object, or no valid JSON, is
   *  parsed as it stands. */
  /** @param {string} captureSha @returns {{reading: ReadingFields | null, omitted: {key: string, bytes: number}[]}} */
  #readingBounded(captureSha) {
    /** @returns {{reading: ReadingFields | null, omitted: {key: string, bytes: number}[]}} */
    const whole = () => ({ reading: /** @type {ReadingFields | null} */ (safeJson(this.#rowOf(`SELECT reading FROM readings WHERE capture_sha=?`, captureSha).reading)), omitted: [] });
    /** @type {StoredRow[]} */
    let big = [];
    try {
      big = this.#rows(
        `SELECT j.key AS key, length(CAST(j.value AS BLOB)) AS n FROM readings r, json_each(r.reading) j
          WHERE r.capture_sha=? AND length(CAST(r.reading AS BLOB)) > ? AND json_valid(r.reading) AND json_type(r.reading)='object'
            AND length(CAST(j.value AS BLOB)) > ? ORDER BY j.key`, captureSha, READING_KEY_BYTES, READING_KEY_BYTES)
        .filter((k) => typeof k.key === "string" && !k.key.includes('"'));
    } catch { return whole(); }
    if (!big.length) return whole();
    const cut = this.#rowOf(
      `SELECT json_remove(reading, ${big.map(() => "?").join(", ")}) AS reading FROM readings WHERE capture_sha=?`,
      ...big.map((k) => `$."${k.key}"`), captureSha);
    return { reading: /** @type {ReadingFields | null} */ (safeJson(cut.reading)), omitted: big.map((k) => ({ key: k.key, bytes: k.n })) };
  }

  /** R36: the capture's indexed units in `seq` order, at most the unit bound, and the index's own state from its
   *  last write: `whole`, `partial` (with its counts and the named gaps), `none`, or null (never indexed). */
  /** @param {unknown} captureSha @param {{after?: unknown, maxBytes?: unknown}} [opts] @returns {UnitsPage} */
  unitsOf(captureSha, { after = null, maxBytes = null } = {}) {
    const st = this.#one(`SELECT * FROM capture_text_state WHERE capture_sha=?`, captureSha);
    /* (fix round 6, G13; R76 amended) a page of at most CAPTURE_TEXT_CAPTURE_UNIT_BOUND units after the unit `after` (its `seq`; none:
       from the first), and `next`, the `seq` to ask after the page when more units follow it. A text read whole in pieces holds more
       than one page, and every unit of it is reachable by asking page by page. */
    const from = isWhole(after) ? after : -1;
    /* (G38; R93) `maxBytes`: the page also ends where its unit text would pass that many bytes (a unit over it alone on its page). The sizes
       are read first, so the text of the units a page leaves out is never loaded. */
    let page, more;
    if (isWhole(maxBytes) && maxBytes > 0) {
      const sizes = this.#rows(
        `SELECT seq, length(CAST(text AS BLOB)) AS n FROM capture_text WHERE capture_sha=? AND seq > ? ORDER BY seq LIMIT ?`,
        captureSha, from, CAPTURE_TEXT_CAPTURE_UNIT_BOUND + 1);
      let used = 0, kept = 0;
      for (const z of sizes.slice(0, CAPTURE_TEXT_CAPTURE_UNIT_BOUND)) {
        if (kept > 0 && used + z.n > maxBytes) break;
        used += z.n; kept++;
      }
      more = sizes.length > kept;
      page = kept === 0 ? [] : this.#rows(
        `SELECT extent, ref, text, truncated, seq, chain_kind, kind, line_rows, undetermined FROM capture_text WHERE capture_sha=? AND seq > ? AND seq <= ? ORDER BY seq`,
        captureSha, from, sizes[kept - 1]?.seq);
    } else {
      page = this.#rows(
        `SELECT extent, ref, text, truncated, seq, chain_kind, kind, line_rows, undetermined FROM capture_text WHERE capture_sha=? AND seq > ? ORDER BY seq LIMIT ?`,
        captureSha, from, CAPTURE_TEXT_CAPTURE_UNIT_BOUND + 1);
      more = page.length > CAPTURE_TEXT_CAPTURE_UNIT_BOUND;
    }
    const units = page.slice(0, CAPTURE_TEXT_CAPTURE_UNIT_BOUND)
      .map((u) => ({ extent: /** @type {UnitExtent | null} */ (safeJson(u.extent)), ref: u.ref, text: u.text, truncated: !!u.truncated, seq: u.seq,
                     chain_kind: u.chain_kind, kind: u.kind ?? null,
                     /* (R107, G128h) a sheet block's row of each line and its cells' undetermined list, when stored */
                     ...(u.line_rows ? { lineRows: safeJson(u.line_rows) } : {}), ...(u.undetermined ? { undetermined: safeJson(u.undetermined) } : {}) }));
    const skipped = st ? this.#rows(
      `SELECT first_seq, last_seq, units, first_extent, first_ref, last_extent, last_ref, side
         FROM capture_text_skipped WHERE capture_sha=? ORDER BY first_seq`, captureSha)
      .map((k) => ({ from: k.first_ref, to: k.last_ref, units: k.units, side: k.side,
                     first: { extent: safeJson(k.first_extent), seq: k.first_seq },
                     last: { extent: safeJson(k.last_extent), seq: k.last_seq } })) : [];
    /* (fix round 9, R100) the state is the capture's completeness, the one fact `op=reading` answers too; null for a capture never indexed */
    const completeness = st ? this.#completenessOf(captureSha) : null;
    /* more units follow only a page that holds some, so `lastUnit` is there whenever `more` is */
    const lastUnit = units[units.length - 1];
    return { capture_sha: captureSha, units,
             ...(more && lastUnit ? { next: lastUnit.seq } : {}),
             state: completeness ? completeness.state : null,
             ...(completeness ? { counters: completeness.counters, ...(completeness.owed ? { owed: completeness.owed } : {}) } : {}),
             /* (R107, K4914) how far a text read in pieces has been read (R90's figures) while more follows */
             ...(st && st.more ? { read_through: st.read_through ?? null, total: st.total ?? null } : {}),
             ...(st ? { counts: { offered: st.offered, written: st.written, over_bound: st.over_bound,
                                  unaddressable: st.unaddressable, truncated: st.truncated,
                                  skipped_named: st.skipped_named }, chain_kind: st.chain_kind, at: st.at,
                        skipped } : {}) };
  }

  /** R108 (fix round 9, G135f; K4922; retrieval R97): how far each reading is read, without its units. `{[sha]: {state, read_through, total, owed}}` for
   *  each capture asked, at most PROGRESS_MAX a call (the first asked, each once): `state` `whole`, `partial` or `none` (no index), never `whole` while
   *  anything is owed or more follows; `read_through` and `total` R90's figures while more follows, else null; `owed` R100's owed count (the OCR pages or
   *  pictures still owed). Only counts and the reading's facts are read, by SQL; no unit's text is loaded. */
  /** @param {unknown} shas @returns {{[sha: string]: {state: string, read_through: unknown, total: unknown, owed: number}}} */
  progressOf(shas) {
    const list = [...new Set((Array.isArray(shas) ? shas : []).filter((x) => typeof x === "string" && x))].slice(0, PROGRESS_MAX);
    /** @type {{[sha: string]: {state: string, read_through: unknown, total: unknown, owed: number}}} */
    const out = {};
    for (const sha of list) {
      const st = this.#one(`SELECT state, more, read_through, total, over_bound, unaddressable, truncated, stated, ended_why FROM capture_text_state WHERE capture_sha=?`, sha);
      if (!st) { out[sha] = { state: "none", read_through: null, total: null, owed: 0 }; continue; }
      const f = this.#completenessFacts(sha);
      let owed = 0;
      if (f) {
        if (f.ocrLeft && isWhole(f.ocrLeft.pages) && f.ocrLeft.pages > 0) owed = f.ocrLeft.pages;
        else if (f.tier3 && f.pageCount) {
          /* the pages holding a glyph, counted by SQL over the units' lengths, never their text */
          const read = this.#rowOf(`SELECT count(DISTINCT json_extract(extent, '$.page')) n FROM capture_text WHERE capture_sha=? AND extent_kind='pdf-page' AND length(trim(text)) > 0`, sha).n;
          owed = Math.max(0, f.pageCount - read - f.refusedPages);
        }
        owed += f.pictures;
      }
      const whole = st.state === "whole" && !st.more && !owed && !(f && f.found === false && f.failure === "transient" && !f.entities);
      out[sha] = { state: whole ? "whole" : "partial", read_through: st.more ? st.read_through ?? null : null, total: st.more ? st.total ?? null : null, owed };
    }
    return out;
  }

  /** R51 (K138): the capture digests the bundle's stored readings carry, each with the instant it was read (the
   *  reading's `at`, the retrieval it is a reading of), earliest first, ties on the digest; an undated reading
   *  last. A list, empty for none, bounded as R48 (`limit`, `truncated` on the list). Read-only; never throws. */
  /** @param {unknown} bundleId @param {{limit?: unknown}} [opts] @returns {{capture_sha: string, at: string | null}[] & {limit: number, truncated: boolean}} */
  capturesReadFor(bundleId, { limit = null } = {}) {
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || TEXT_SOURCE_LIMIT_DEFAULT), TEXT_SOURCE_LIMIT_MAX));
    /** @type {StoredRow[]} */
    let page = [];
    try {
      page = typeof bundleId === "string" && bundleId
        ? this.#rows(`SELECT capture_sha, at FROM readings WHERE bundle_id=? ORDER BY at IS NULL, at, capture_sha LIMIT ?`,
                     bundleId, cap + 1)
        : [];
    } catch { page = []; }
    return Object.assign(page.slice(0, cap).map((r) => ({ capture_sha: r.capture_sha, at: r.at ?? null })),
                         { limit: cap, truncated: page.length > cap });
  }

  /* ---- the figures (R67) ---- */

  /** R67: the figures `registerCounts` asks for, in this order. */
  static COUNT_KEYS = Object.freeze(["textUnits"]);

  /** R67 (D-464's subtraction, as the retired `store.mjs`' `#counts` took it): `textUnits`, the `capture_text` rows, leaving out
   *  the rows whose bundle is in `hid` (`{sql, args}`, the bundles the caller may not see; null counts whole). A row
   *  whose `bundle_id` is null names no bundle and is counted (`COALESCE`: `NULL NOT IN (…)` is NULL). Writes nothing. */
  /** @param {Hid | null} [hid] */
  counts(hid = null) {
    const h = hid && typeof hid.sql === "string" ? hid : null;
    const r = this.#one(`SELECT count(*) c FROM capture_text${h ? ` WHERE COALESCE(bundle_id, '') NOT IN ${h.sql}` : ""}`,
                        ...(h ? h.args || [] : []));
    return { textUnits: r ? r.c : null };
  }

  /** R67 (REC-91 / D-113): whether the content-grain text index agrees with its content table: FTS5's
   *  `integrity-check` AT RANK 1 verifies the index AGAINST `capture_text` and throws `SQLITE_CORRUPT_VTAB` when they
   *  disagree (measured, and measured to catch an orphan plain `integrity-check`, rank 0, passes over), so the answer
   *  is `true` when it passes and `false` when it throws. NOT A COUNT, AND THAT IS A CORRECTION ITS NEGATIVE CONTROL
   *  FORCED: an FTS5 external-content table answers `count(*)` out of its content table, so a parity count beside
   *  `textUnits` read the base count a second time and stayed green over a planted orphan that still MATCHED. It walks
   *  the index, so it belongs on an admin read taken deliberately. A yes or no, so it is a separate service, read under
   *  today's key by the statistics source, and not one of R63's numbers. */
  textIndexOk() {
    try { this.#sql.exec(`INSERT INTO capture_text_fts(capture_text_fts, rank) VALUES('integrity-check', 1)`); return true; }
    catch { return false; }
  }

  /* REC-36 / REC-40 (R37): the bounded backfill of the name terms for stored references that have none. */
  /** @param {number} limit @returns {{indexed: number, examined: number, limit: number, remaining: number}} */
  #backfillRefTerms(limit) {
    limit = Math.max(1, Math.min(Math.floor(Number(limit) || 500), 5000));
    const stale = this.#rows(
      `SELECT rr.capture_sha, rr.bundle_id, rr.ref, rr.ref_key, rr.label FROM reading_refs rr
        WHERE rr.seq = 0 AND NOT EXISTS (SELECT 1 FROM reading_ref_terms t
                           WHERE t.capture_sha = rr.capture_sha AND t.ref = rr.ref)
        ORDER BY rr.capture_sha, rr.ref LIMIT ?`, limit);
    let n = 0;
    for (const r of stale) {
      let wrote = 0;
      for (const [src, text] of refTermSources(r))
        for (const term of labelTerms(text)) {
          this.#sql.exec(`INSERT OR REPLACE INTO reading_ref_terms (capture_sha,bundle_id,ref,src,term) VALUES (?,?,?,?,?)`,
                         r.capture_sha, r.bundle_id, r.ref, src, term);
          wrote++;
        }
      if (wrote) n++;
    }
    return { indexed: n, examined: stale.length, limit,
             remaining: this.#rowOf(
               `SELECT count(*) c FROM reading_refs rr WHERE rr.seq = 0 AND NOT EXISTS (SELECT 1 FROM reading_ref_terms t
                  WHERE t.capture_sha = rr.capture_sha AND t.ref = rr.ref)`).c };
  }
  /** @param {{limit?: number}} [opts] @returns {{ok: true, indexed: number, examined: number, limit: number, remaining: number}} */
  reindexNames({ limit = 500 } = {}) { return { ok: true, ...this.#backfillRefTerms(limit) }; }
  /** R37: test seams, reached by no op. */
  /** @param {{captureSha?: string | null}} [opts] @returns {{ok: true, cleared: string, remaining: number}} */
  readingTermsClear({ captureSha = null } = {}) {
    if (captureSha) this.#sql.exec(`DELETE FROM reading_ref_terms WHERE capture_sha=?`, captureSha);
    else this.#sql.exec(`DELETE FROM reading_ref_terms`);
    return { ok: true, cleared: captureSha || "ALL", remaining: this.#rowOf(`SELECT count(*) c FROM reading_ref_terms`).c };
  }
  /** @param {{captureSha?: string | null}} [opts] @returns {{ok: true, cleared: string, remaining: number}} */
  readingHistoryClear({ captureSha = null } = {}) {
    if (captureSha) this.#sql.exec(`DELETE FROM reading_history WHERE capture_sha=?`, captureSha);
    else this.#sql.exec(`DELETE FROM reading_history`);
    return { ok: true, cleared: captureSha || "ALL", remaining: this.#rowOf(`SELECT count(*) c FROM reading_history`).c };
  }

  /* ---- N26 and N439: moving stored references after a reader fix (R66: ¶ and tables, office-readers R11, R16, R28;
     R68: slide shapes, office-readers R11's pptx arm, R29; K747, K755, K763, K795 (6)) ---- */

  /** R66, R68: a migration's own row (`reading_migrations`), created on its first run with the cutoff that decides
   *  "made before" the reader fix: the last `reading_history` row (R23) held when this code first ran on this store.
   *  Every write of a reading keeps it there first, so a reading whose last kept row is after the cutoff was written by
   *  the fixed reader; one at or before it, or with no history at all, was not. A row, not an instant, so a reading
   *  written in the second the migration started is never mistaken for an old one. */
  /** @param {string} name @returns {StoredRow | null} */
  #migrationState(name) {
    let row = this.#one(`SELECT * FROM reading_migrations WHERE migration=?`, name);
    if (!row) {
      const last = this.#one(`SELECT COALESCE(max(rowid), 0) AS n FROM reading_history`);
      this.#sql.exec(`INSERT OR IGNORE INTO reading_migrations (migration, cutoff, after, done, examined, migrated, at, rescan)
                      VALUES (?,?,?,0,0,0,?,1)`, name, last ? last.n : 0, "", stampInstant("second"));
      row = this.#one(`SELECT * FROM reading_migrations WHERE migration=?`, name);
    } else if (row.rescan == null) {
      /* R82 (F12, R-OLD): a migration that ran before candidates were re-queued passed any whose bytes were not held; it
         scans again, once, from the start (a reading already migrated or read after the cutoff costs no read). */
      this.#sql.exec(`UPDATE reading_migrations SET after='', done=0, rescan=1 WHERE migration=?`, name);
      row = this.#one(`SELECT * FROM reading_migrations WHERE migration=?`, name);
    }
    return row;
  }

  /** R110 (fix round 10, cause 39b): add what a run found to its migration's row (`counts`, a JSON object of numbers), so the answer of `migrationCounts` still
   *  states it after the run's own answer is gone. A zero adds nothing. */
  /** @param {string} name @param {Record<string, number>} found @returns {void} */
  #bumpCounts(name, found) {
    const add = Object.entries(found).filter(([, n]) => Number.isFinite(n) && n > 0);
    if (!add.length) return;
    const row = this.#one(`SELECT counts FROM reading_migrations WHERE migration=?`, name);
    const had = row ? safeJson(row.counts) : null;
    /** @type {{[key: string]: unknown}} */
    const counts = had && typeof had === "object" && !Array.isArray(had) ? { ...had } : {};
    /* each count read once; `typeof was === "number"` adds no case to `Number.isFinite` */
    for (const [k, n] of add) { const was = counts[k]; counts[k] = (typeof was === "number" && Number.isFinite(was) ? was : 0) + n; }
    this.#sql.exec(`UPDATE reading_migrations SET counts=? WHERE migration=?`, JSON.stringify(counts), name);
  }

  /** R110 (fix round 10, cause 39b; K5055; amends R105): what each migration has done, read-only, for an administrator's answer (the plane's `selftest`, whose
   *  Worker arm checks the viewer and hands nothing else in). One entry for each of R66, R68, R89, R92 and R105's migrations, in that order:
   *  `{migration, examined, migrated, done, at, retry, counts}`: the readings examined and migrated, whether it is done, when it last ran (null for one that
   *  has not), whether it will retry (not done, or candidates waiting for their bytes: R82), and the counts of the shapes it found (R105 (b)'s
   *  `first_range`, `cut_units`, `pages_unread`, `stated_bare`, with `registered` and `existed`; R105 (a), (c)'s `ocr`, `ods` and `existed`; R92's
   *  `superseded`). It writes nothing and creates no row: a migration that has not run states zeros. Never throws.
   *  @returns {MigrationCounts} */
  migrationCounts() {
    const names = [N26_MIGRATION, N439_MIGRATION, REPAIR_MIGRATION, PART_MIGRATION, OWED_MIGRATION, SHAPE_MIGRATION];
    const shapes = { first_range: 0, cut_units: 0, pages_unread: 0, stated_bare: 0, registered: 0, existed: 0 };
    return {
      ok: true,
      migrations: names.map((migration) => {
        let row = null;
        try { row = this.#one(`SELECT done, examined, migrated, at, retry, counts FROM reading_migrations WHERE migration=?`, migration); } catch { row = null; }
        const counts = row ? safeJson(row.counts) : null;
        const waiting = row ? safeJson(row.retry) : null;
        return { migration, examined: row ? Number(row.examined) || 0 : 0, migrated: row ? Number(row.migrated) || 0 : 0, done: !!(row && row.done),
                 at: row && typeof row.at === "string" ? row.at : null,
                 retry: !(row && row.done) || (Array.isArray(waiting) && waiting.length > 0),
                 counts: { ...(migration === SHAPE_MIGRATION ? shapes : {}), ...(counts && typeof counts === "object" && !Array.isArray(counts) ? counts : {}) } };
      }),
    };
  }

  /** R66, R68: started by `migrate()` on a Durable Object (its `waitUntil` carries both, docx then pptx, in batches,
   *  until done), so each cutoff is taken inside the boot, before any request can write a reading; a store with no such
   *  host (a test) runs `migrateDocxReadings` and `migratePptxReadings` itself. Never throws: a failed run is retried
   *  at the next start, from its cursor. */
  startMigrations() {
    const host = this.#host;
    if (this.#migrationRun || !host || typeof host.waitUntil !== "function") return null;
    this.#migrationState(N26_MIGRATION);
    this.#migrationState(N439_MIGRATION);
    /** @param {() => Promise<{done?: boolean, examined?: number} | null | undefined>} step */
    const drain = async (step) => {
      for (let n = 0; n < 10_000; n++) {
        const r = await step();
        if (!r || r.done || !r.examined) break;
      }
    };
    this.#migrationRun = (async () => {
      await drain(() => this.migrateDocxReadings()).catch(() => null);
      await drain(() => this.migratePptxReadings()).catch(() => null);
      await drain(() => this.migrateRepairs()).catch(() => null);
      await drain(() => this.migratePartReadings()).catch(() => null);
    })().catch(() => null);
    host.waitUntil(this.#migrationRun);
    return this.#migrationRun;
  }

  /** R66: once per stored reading, a `.docx` reading made before N26 whose `word/document.xml` holds an
   *  `mc:AlternateContent` branch N26 no longer reads is migrated; every other reading is left as it is. Each is
   *  re-read from its stored bytes (R1, reading-pipeline R2) and its references moved by `docxRenumbering` (`n26MigratedReading`). */
  /** @param {{limit?: number}} [opts] */
  migrateDocxReadings({ limit = N26_BATCH } = {}) { return this.#migrate(MIGRATIONS[N26_MIGRATION], limit); }

  /** R68: once per stored reading, a `.pptx` reading made before N439 whose slides hold an `mc:AlternateContent`
   *  branch N439 no longer reads is migrated; every other reading is left as it is. Each is re-read from its stored
   *  bytes (R1, reading-pipeline R2) and its `slide-shape` references moved by `pptxRenumbering` (`n439MigratedReading`). */
  /** @param {{limit?: number}} [opts] */
  migratePptxReadings({ limit = N439_BATCH } = {}) { return this.#migrate(MIGRATIONS[N439_MIGRATION], limit); }

  /* R66, R68: one migration's batch. Up to `limit` candidates per call, in digest order after the cursor, so a restart
     resumes and a capture is examined once. Each migrated reading is written through R19's writer with its layer step
     marked, so the capture's chain differs from the old reading's: content's R22 marks its rows stale and R41 grades
     and notifies (K763). A capture whose renumbering moves nothing gets no mark and no re-read. Answers what it
     examined and did. Writes only through R19. */
  /** @template M, T @param {Migration<M, T>} m @param {number} limit @returns {Promise<MigrationRun>} */
  async #migrate(m, limit) {
    const st = this.#migrationState(m.name);
    /* the state's row is written before it is read, so a run always holds one; none fails here, as reading its members always did */
    if (!st) throw new TypeError(`the migration ${m.name} holds no state`);
    const waiting = new Set(Array.isArray(safeJson(st.retry)) ? /** @type {string[]} */ (safeJson(st.retry)) : []);
    /** @type {MigrationRun} */
    const out = { ok: true, migration: m.name, cutoff: st.cutoff, done: !!st.done && !waiting.size, examined: 0, migrated: [],
                  unmoved: 0, skipped: [] };
    if (st.done && !waiting.size) return out;
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || 50), 5000));
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    const COLS = `capture_sha, bundle_id, reading, origin, asserted_by, justification`;
    /** @param {StoredRow} row */
    const settle = async (row) => {
      const why = await this.#migrateOne(m, row, st.cutoff, ev);
      if (why && typeof why === "object" && why.migrated) { waiting.delete(row.capture_sha); out.migrated.push({ capture_sha: row.capture_sha, moved: why.moved }); }
      else if (why && typeof why === "object" && why.waiting) { waiting.add(row.capture_sha); out.skipped.push({ capture_sha: row.capture_sha, why: why.waiting }); }
      else {
        waiting.delete(row.capture_sha);
        if (why === "unmoved") out.unmoved++;
        else if (why) out.skipped.push({ capture_sha: row.capture_sha, why });
      }
      return why;
    };
    /* R82 (F12): the candidates a run could not read yet come first, and stay queued while their cause lasts. */
    for (const sha of [...waiting].slice(0, cap)) {
      const row = this.#one(`SELECT ${COLS} FROM readings WHERE capture_sha=?`, sha);
      if (row) await settle(row); else waiting.delete(sha);
    }
    let finished = !!st.done;
    if (!st.done) {
      const page = this.#rows(
        `SELECT ${COLS} FROM readings
          WHERE capture_sha > ? AND (capture_format = ?
                OR (capture_format IS NULL AND json_extract(reading, '$.text_container') = ?))
          ORDER BY capture_sha LIMIT ?`, st.after || "", m.format, m.format, cap + 1);
      for (const row of page.slice(0, cap)) {
        const why = await settle(row);
        out.examined++;
        this.#sql.exec(`UPDATE reading_migrations SET after=?, examined=examined+1, migrated=migrated+?, at=? WHERE migration=?`,
                       row.capture_sha, why && typeof why === "object" && why.migrated ? 1 : 0, stampInstant("second"), m.name);
      }
      if (page.length <= cap) {
        this.#sql.exec(`UPDATE reading_migrations SET done=1, at=? WHERE migration=?`, stampInstant("second"), m.name);
        finished = true;
      }
    }
    this.#sql.exec(`UPDATE reading_migrations SET retry=? WHERE migration=?`, waiting.size ? JSON.stringify([...waiting].sort()) : null, m.name);
    out.done = finished && !waiting.size;
    return out;
  }

  /** R89 (fix round 6, G8; plane R77): the composition hands in the owed-work ledger's registration, once, as it hands capture its
   *  `owedLater` (this module is below the plane and cannot reach it): an async `owe({kind, sha}) -> {ok: true}` that never throws.
   *  Every later repair is owed through it; on an object it also starts the repair that waits for it. */
  /** @param {unknown} fn @returns {{ok: boolean, reason?: string}} */
  registerOwe(fn) {
    if (typeof fn !== "function") return { ok: false, reason: "LISTENER_MALFORMED" };
    if (this.#owe) return { ok: false, reason: "LISTENER_DECLARED" };
    /* the registrar the composition root hands (R102), refused above when it is no function */
    this.#owe = /** @type {Registrar} */ (fn);
    const host = this.#host;
    if (host && typeof host.waitUntil === "function" && !this.#repairRun) {
      this.#repairRun = (async () => {
        for (let n = 0; n < 10_000; n++) { const r = await this.migrateRepairs(); if (!r || r.done || !r.examined) break; }
        for (let n = 0; n < 10_000; n++) { const r = await this.migratePartReadings(); if (!r || r.done || !r.examined) break; }
      })().catch(() => null);
      host.waitUntil(this.#repairRun);
    }
    return { ok: true };
  }

  /** R89 (fix round 6, G8; R-OLD, a repair): once per store, each held `final` reading that says the document was not read as text
   *  (R85) and has not been tried under this release is owed to the ledger as a `reading` entry (cheap: the ledger runs one heavy
   *  entry a tick), so an old record is repaired with no press. In digest order from a cursor, so a restart resumes; with no
   *  registration handed in (R89's `registerOwe`) it owes nothing and stays undone, and answers that it examined nothing. */
  /** @param {{limit?: number}} [opts] @returns {Promise<RepairRun>} */
  async migrateRepairs({ limit = REPAIR_BATCH } = {}) {
    const st = this.#migrationState(REPAIR_MIGRATION);
    /** @type {RepairRun} */
    const out = { ok: true, migration: REPAIR_MIGRATION, done: !!st.done, examined: 0, owed: [] };
    if (!this.#owe) return out;
    /* (fix round 9, R105) the old shapes' step runs once R89's has finished, in the same call; the repair is done when both are */
    if (st.done) {
      const more = await this.#migrateOwedWork(limit);
      if (!more.done) return { ...out, done: false, examined: more.examined, r105: more };
      /* (fix round 9, R105 (b)) then the readings in old shapes, re-registered as reading jobs */
      const shapes = await this.migrateReadings({ limit });
      return { ...out, done: shapes.done, examined: more.examined + shapes.examined, r105: more, r105b: shapes };
    }
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || REPAIR_BATCH), 5000));
    /* what may need owing: a failed reading (R89), a text read in pieces with more to read, and a text whose index holds only part of it
       with no piece state (R90): old data, which the first piece restarts */
    const page = this.#rows(
      `SELECT r.capture_sha AS capture_sha, r.bundle_id AS bundle_id, r.reading AS reading, s.more AS more, s.state AS state,
              s.over_bound AS over_bound, s.total AS total
         FROM readings r LEFT JOIN capture_text_state s ON s.capture_sha = r.capture_sha
        WHERE r.capture_sha > ? AND (r.found = 0 OR s.more = 1 OR (s.state = 'partial' AND s.over_bound > 0 AND s.total IS NULL))
        ORDER BY r.capture_sha LIMIT ?`, st.after || "", cap + 1);
    for (const r of page.slice(0, cap)) {
      const reading = /** @type {ReadingFields | null} */ (safeJson(r.reading));
      let owed = 0;
      const repair = notReadAsText(reading) && !this.#repairTried(r.capture_sha);
      const restart = !repair && r.more !== 1 && r.state === "partial" && r.over_bound > 0 && r.total == null && textReading(reading);
      if (repair || r.more === 1 || restart) {
        let a = null;
        try { a = await this.#owe({ kind: "reading", sha: r.capture_sha }); } catch { a = null; }
        if (!a || okOf(a) !== true) return out;
        if (restart) this.#sql.exec(`UPDATE capture_text_state SET more=1, cursor=NULL WHERE capture_sha=?`, r.capture_sha);
        out.owed.push(r.capture_sha);
        owed = 1;
      }
      this.#sql.exec(`UPDATE reading_migrations SET after=?, examined=examined+1, migrated=migrated+?, at=? WHERE migration=?`,
                     r.capture_sha, owed, stampInstant("second"), REPAIR_MIGRATION);
      out.examined++;
    }
    if (page.length <= cap) {
      this.#sql.exec(`UPDATE reading_migrations SET done=1, at=? WHERE migration=?`, stampInstant("second"), REPAIR_MIGRATION);
      /* (fix round 9, R105) and the old shapes' step, in the same call */
      const more = await this.#migrateOwedWork(limit);
      out.r105 = more;
      out.done = more.done;
      /* (fix round 10, R110) and, once that is done, the readings in old shapes, as the branch above does: a run that stopped here would leave them to the
         next start */
      if (more.done) {
        const shapes = await this.migrateReadings({ limit });
        out.r105b = shapes;
        out.done = shapes.done;
        out.examined += shapes.examined;
      }
    }
    return out;
  }

  /** R105 (b) (fix round 9, G128j; R-OLD, a repair; BOB schedules the live run): once per store, in digest order from its cursor and in batches, each stored
   *  reading written by an older reader (its `reading_shape` null or under READING_SHAPE) that is in one of the old shapes (`#oldShapeOf`: the first range
   *  only, N3; cut units, N15; `whole` with pages unread, S2; a statement without units, N22) is re-registered as a `reading` job through the registrar,
   *  so the ledger re-reads it (`readHeld` reads an old shape again, once) to the new shape, units and completeness of a fresh read. Counted by shape
   *  (`first_range`, `cut_units`, `pages_unread`, `stated_bare`; `existed`: rows the registrar already held), idempotent (its own `reading_migrations` row;
   *  a second run changes nothing), stopped where it was when the registrar refuses (`refused`). With no registrar handed in it owes nothing and stays
   *  undone. */
  /** @param {{limit?: number}} [opts] @returns {Promise<ShapesRun>} */
  async migrateReadings({ limit = REPAIR_BATCH } = {}) {
    const st = this.#migrationState(SHAPE_MIGRATION);
    /** @type {ShapesRun} */
    const out = { migration: SHAPE_MIGRATION, done: !!st.done, examined: 0, registered: 0, existed: 0, refused: null,
                  shapes: { first_range: 0, cut_units: 0, pages_unread: 0, stated_bare: 0 } };
    if (st.done || !this.#owe) return out;
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || REPAIR_BATCH), 5000));
    const page = this.#rows(`SELECT capture_sha FROM readings WHERE capture_sha > ? AND (reading_shape IS NULL OR reading_shape < ?) ORDER BY capture_sha LIMIT ?`,
                            st.after || "", READING_SHAPE, cap + 1);
    for (const r of page.slice(0, cap)) {
      const shape = this.#oldShapeOf(r.capture_sha);
      if (shape) {
        const a = await this.#oweVia(null).owe({ kind: "reading", sha: r.capture_sha });
        if (!a || a.ok !== true) { out.refused = (a && a.reason) || "REGISTRAR_REFUSED"; return out; }
        out.registered++; out.shapes[shape]++;
        if (a.existed === true) out.existed++;
        this.#bumpCounts(SHAPE_MIGRATION, { registered: 1, [shape]: 1, existed: a.existed === true ? 1 : 0 });
      }
      this.#sql.exec(`UPDATE reading_migrations SET after=?, examined=examined+1, migrated=migrated+?, at=? WHERE migration=?`,
                     r.capture_sha, shape ? 1 : 0, stampInstant("second"), SHAPE_MIGRATION);
      out.examined++;
    }
    if (page.length <= cap) {
      this.#sql.exec(`UPDATE reading_migrations SET done=1, at=? WHERE migration=?`, stampInstant("second"), SHAPE_MIGRATION);
      out.done = true;
    }
    return out;
  }

  /** R105 (b): the old shape a stored reading is in, when an older reader wrote it (its `reading_shape` null or under READING_SHAPE), else null: `stated_bare`
   *  (a statement too large to keep, R97, standing without units: N22), `cut_units` (a unit the old writer cut: N15), `first_range` (a PDF read in ranges whose
   *  stored reading lacks the whole file's glyphs or words: N3), `pages_unread` (a reading still owing OCR, stated `whole` by the old completeness: S2). Read
   *  by SQL. */
  /** @param {string} sha @returns {"stated_bare" | "cut_units" | "pages_unread" | "first_range" | null} */
  #oldShapeOf(sha) {
    const r = this.#one(
      `SELECT reading_shape AS v, json_type(reading, '$.too_large') AS tl, json_extract(reading, '$.text_container') AS tc,
              json_type(reading, '$.provenance.text_scope.pages') AS ts, json_type(reading, '$.text_glyphs') AS gt, json_type(reading, '$.words_total') AS wt,
              json_type(reading, '$.tier3_candidate') AS t3, json_type(reading, '$.ocr_left') AS ol,
              EXISTS (SELECT 1 FROM capture_text t WHERE t.capture_sha = r.capture_sha) AS units,
              EXISTS (SELECT 1 FROM capture_text t WHERE t.capture_sha = r.capture_sha AND t.truncated = 1) AS cut
         FROM readings r WHERE capture_sha=? AND json_valid(reading) AND json_type(reading)='object'`, sha);
    if (!r || (isWhole(r.v) && r.v >= READING_SHAPE)) return null;
    if (r.tl === "object" && !r.units) return "stated_bare";
    if (r.cut) return "cut_units";
    if (r.t3 === "true" || r.ol === "object") return "pages_unread";
    if (r.tc === "pdf" && r.ts === "array" && (r.gt !== "integer" || r.wt !== "integer")) return "first_range";
    return null;
  }

  /** R105 (a), (c) (fix round 9, G126a, G133a; R-OLD, a repair; K4811 (2)): once per store, in digest order from its cursor, (a) each stored reading
   *  that holds `tier3_candidate` or `ocr_left` is registered as an `ocr` job (`{kind: "ocr", sha, cursor, pages_left}`: from `ocr_left`, else the
   *  pages its units leave unread), so the walker's scan, read before the registrar existed, is read to its end; (c) each stored ODS reading stated too
   *  large (`too_large.key` `cells`) is registered as a `reading` job, which `readHeld` reads again once (odf-reader R49 holds the cells, so the new
   *  reading is kept whole). Counted (`ocr`, `ods`, `existed`: rows the registrar already held), idempotent (its row's cursor; a second run changes
   *  nothing), and stopped where it was when the registrar refuses. */
  /** @param {number} [limit] @returns {Promise<OwedWorkRun>} */
  async #migrateOwedWork(limit = REPAIR_BATCH) {
    const st = this.#migrationState(OWED_MIGRATION);
    /** @type {OwedWorkRun} */
    const out = { migration: OWED_MIGRATION, done: !!st.done, examined: 0, ocr: 0, ods: 0, existed: 0, refused: null };
    if (st.done || !this.#owe) return out;
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || REPAIR_BATCH), 5000));
    const page = this.#rows(
      `SELECT capture_sha, bundle_id, capture_format,
              json_extract(reading, '$.tier3_candidate') AS t3, json_extract(reading, '$.ocr_left') AS ol,
              json_extract(reading, '$.too_large.key') AS tlk, json_extract(reading, '$.text_container') AS tc,
              json_extract(reading, '$.page_count') AS pc
         FROM readings WHERE capture_sha > ? AND json_valid(reading) ORDER BY capture_sha LIMIT ?`, st.after || "", cap + 1);
    for (const r of page.slice(0, cap)) {
      /** @type {OweEntry | null} */
      let entry = null;
      const left = /** @type {{pages?: number, cursor?: number | null} | null} */ (safeJson(r.ol));
      if (left && isWhole(left.pages) && left.pages > 0) {
        /* a page count that is no whole number is read as none, as `#documentUnread` reads one (it then asks this same row's, which is `r.pc`) */
        entry = this.#ocrEntry(r.capture_sha, { ocr_left: left, page_count: isWhole(r.pc) ? r.pc : null });
      } else if (r.t3 === 1 || r.t3 === true) {
        const unread = this.#unreadPagesOf(r.capture_sha, isWhole(r.pc) && r.pc > 0 ? r.pc : 1);
        if (unread.length) entry = { kind: "ocr", sha: r.capture_sha, cursor: unread[0], pages_left: unread.length };
      } else if (r.tlk === "cells" && (r.capture_format === "ods" || r.tc === "ods")) entry = { kind: "reading", sha: r.capture_sha };
      if (entry) {
        const a = await this.#oweVia(null).owe(entry);
        if (!a || a.ok !== true) { out.refused = (a && a.reason) || "REGISTRAR_REFUSED"; return out; }
        if (entry.kind === "ocr") out.ocr++; else out.ods++;
        if (a.existed === true) out.existed++;
        this.#bumpCounts(OWED_MIGRATION, { [entry.kind === "ocr" ? "ocr" : "ods"]: 1, existed: a.existed === true ? 1 : 0 });
      }
      this.#sql.exec(`UPDATE reading_migrations SET after=?, examined=examined+1, migrated=migrated+?, at=? WHERE migration=?`,
                     r.capture_sha, entry ? 1 : 0, stampInstant("second"), OWED_MIGRATION);
      out.examined++;
    }
    if (page.length <= cap) {
      this.#sql.exec(`UPDATE reading_migrations SET done=1, at=? WHERE migration=?`, stampInstant("second"), OWED_MIGRATION);
      out.done = true;
    }
    return out;
  }

  /** The pages `[0, pageCount)` the capture's index holds no glyph of (a page read is a `pdf-page` unit with a glyph), ascending, read a few units at a
   *  time so a large capture's text is never held whole. */
  /** @param {unknown} sha @param {number} pageCount @returns {number[]} */
  #unreadPagesOf(sha, pageCount) {
    /** @type {Set<number | undefined>} */
    const read = new Set();
    for (let at = -1, more = true; more;) {
      const chunk = this.#rows(`SELECT seq, extent, text FROM capture_text WHERE capture_sha=? AND extent_kind='pdf-page' AND seq > ? ORDER BY seq LIMIT 32`, sha, at);
      for (const u of chunk) { const e = /** @type {UnitExtent | null} */ (safeJson(u.extent)); if (e && Number.isInteger(e.page) && glyphCount(u.text) > 0) read.add(e.page); }
      more = chunk.length === 32;
      /* a chunk with units holds its last, so `last` is `chunk.length` */
      const last = chunk[chunk.length - 1];
      if (last) at = last.seq;
    }
    return Array.from({ length: pageCount }, (_, p) => p).filter((p) => !read.has(p));
  }

  /** R92 (fix round 6, G33; R-OLD, a repair): once per store, a failed reading the old press stored against the digest of a PART of a
   *  document (the register named the lowest-sorting part of a multipart capture; `readHeld` then found no document and wrote its
   *  stub against the part) is superseded by the whole's reading. Per reading: the whole is owed to the ledger as a `reading` entry
   *  first (unless it holds a reading already), then every row kept against the part is deleted, so the document counts one capture
   *  and the tick writes the whole's sized statement. A reading with text, a digest that is also a document of its bundle and a digest
   *  its bundle names as no part are left. In digest order from a cursor; with no ledger handed in (`registerOwe`) it deletes nothing
   *  and stays undone, and a refusing ledger stops it with the part's reading kept. */
  /** @param {{limit?: number}} [opts] @returns {Promise<PartRun>} */
  async migratePartReadings({ limit = REPAIR_BATCH } = {}) {
    const st = this.#migrationState(PART_MIGRATION);
    /** @type {PartRun} */
    const out = { ok: true, migration: PART_MIGRATION, done: !!st.done, examined: 0, owed: [], superseded: [] };
    if (st.done || !this.#owe) return out;
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || REPAIR_BATCH), 5000));
    const page = this.#rows(`SELECT capture_sha, bundle_id FROM readings WHERE found = 0 AND capture_sha > ? ORDER BY capture_sha LIMIT ?`,
                            st.after || "", cap + 1);
    for (const r of page.slice(0, cap)) {
      const whole = typeof r.bundle_id === "string" && r.bundle_id && !this.#storedDocument(r.bundle_id, r.capture_sha)
        ? this.#oldPartOwner(r.bundle_id, r.capture_sha) : null;
      if (whole) {
        if (!out.owed.includes(whole) && !this.#one(`SELECT 1 AS x FROM readings WHERE capture_sha=?`, whole)) {
          let a = null;
          try { a = await this.#owe({ kind: "reading", sha: whole }); } catch { a = null; }
          if (!a || okOf(a) !== true) return out;
          out.owed.push(whole);
        }
        this.core.transact(() => { for (const t of PART_KEPT_IN) this.#sql.exec(`DELETE FROM ${t} WHERE capture_sha=?`, r.capture_sha); });
        out.superseded.push(r.capture_sha);
      }
      this.#sql.exec(`UPDATE reading_migrations SET after=?, examined=examined+1, migrated=migrated+?, at=? WHERE migration=?`,
                     r.capture_sha, whole ? 1 : 0, stampInstant("second"), PART_MIGRATION);
      out.examined++;
    }
    if (page.length <= cap) {
      this.#sql.exec(`UPDATE reading_migrations SET done=1, at=? WHERE migration=?`, stampInstant("second"), PART_MIGRATION);
      out.done = true;
    }
    return out;
  }

  /* R89, R90: owed to the ledger once the write that needs it has committed (the registration may not be handed in yet; the start-up
     repair finds what it missed). Never throws. */
  /** @param {string} sha @returns {void} */
  #oweAfterCommit(sha) {
    if (!this.#owe || !this.core || typeof this.core.afterCommit !== "function") return;
    /* a registrar gone by the commit threw here, caught, and owed nothing; `!this.#owe` returns the same nothing */
    this.core.afterCommit(() => { try { if (!this.#owe) return; Promise.resolve(this.#owe({ kind: "reading", sha })).catch(() => {}); } catch { /* the repair finds it */ } });
  }

  /* R89: whether a read has looked at this capture's held bytes under this release and found nothing to read them by. */
  /** @param {string} sha @returns {boolean} */
  #repairTried(sha) {
    const r = this.#one(`SELECT version FROM reading_repairs WHERE capture_sha=?`, sha);
    return !!r && r.version === String(this.env.VERSION ?? "");
  }
  /** @param {string} bundleId @param {string} sha @param {string} outcome @returns {void} */
  #markRepairTried(bundleId, sha, outcome) {
    this.#sql.exec(`INSERT OR REPLACE INTO reading_repairs (capture_sha, bundle_id, version, outcome, at) VALUES (?,?,?,?,?)`,
                   sha, bundleId, String(this.env.VERSION ?? ""), outcome, stampInstant("second"));
  }

  /* One candidate: "unmoved", a reason it was left as it is, or `{migrated, moved}`. */
  /** @template M, T @param {Migration<M, T>} m @param {StoredRow} row @param {number} cutoff @param {EvidenceStore | null} ev @returns {Promise<MigrateOutcome>} */
  async #migrateOne(m, row, cutoff, ev) {
    const sha = row.capture_sha;
    const reading = /** @type {MigratedReading | null} */ (safeJson(row.reading));
    if (!reading || typeof reading !== "object") return "the stored reading is not readable JSON";
    if (m.marked(reading)) return "already migrated";
    if (checkChain(reading.text_source) || !reading.text_source.some(m.isLayer)) return m.noLayer;
    const last = this.#one(`SELECT rowid AS n FROM reading_history WHERE capture_sha=? ORDER BY seq DESC LIMIT 1`, sha);
    if (last && Number(last.n) > Number(cutoff)) return m.after;
    if (!ev) return { waiting: localize("extraction.index.no_evidence_store_set_up", "your team's Civicsmith has no evidence store set up, so the stored bytes cannot be read again") };
    /* (fix round 6, G6; R39 there) a digest alone is no document: a bundle that holds none for this capture is given at least the size the
       store holds the object at, as `readHeld` would give it, before the bytes are asked for. */
    let doc = this.#storedDocument(row.bundle_id, sha);
    if (!doc) {
      let size = null;
      try { const h = await ev.head(sha); size = h && typeof h === "object" && "size" in h && typeof h.size === "number" && Number.isFinite(h.size) && h.size > 0 ? h.size : null; } catch { size = null; }
      doc = { capture: { sha256: sha, ...(size === null ? {} : { bytes: size }) } };
    }
    /* no store reads no bytes, as `bytesOf` refused one (its throw caught here) */
    const store = this.#evidenceOf(sha);
    const got = store ? await bytesOf(unstated(store), unstated(doc)).catch(() => ({ bytes: null })) : { bytes: null };
    if (!got.bytes) return { waiting: "the capture's bytes are not held in the evidence store" };
    const entry = getFormat(m.format);
    if (!entry || typeof entry.parts !== "function" || typeof entry.text !== "function")
      return `no ${m.format} entry is registered`;
    let parts, text;
    try { parts = await entry.parts(got.bytes); text = parts && parts.ok ? await entry.text(parts) : null; }
    catch { return `the ${m.format} entry could not read the stored bytes`; }
    const map = parts && parts.ok ? m.renumber(parts) : null;
    if (!map || !text || text.ok === false) return "unmoved";
    /* the entry's text answer is the migration's own kind of text (`T`; the registry types it only as an object) */
    const entryText = /** @type {T} */ (text);
    if (!m.readable(entryText)) return "unmoved";
    if (!m.moves(map)) return "unmoved";
    const oldWalk = m.oldWalk(reading, map);
    if (oldWalk !== true) return oldWalk;
    const next = m.migrated(reading, map, entryText, { at: stampInstant("second") });
    if (Object.prototype.hasOwnProperty.call(reading, "provenance"))
      next.provenance = await readingProvenance({ text, chain: next.text_source,
        tier: Number.isInteger(next.text_tier) ? next.text_tier : null, container: m.format,
        planeVersion: this.env.VERSION || null, member: null });
    const u = textUnitsFor(text, { budget: Infinity });
    const composed = row.origin === "composed" ? true : row.origin === "asserted" ? false : this.#composedHere(this.#serialOf(reading, { take: true }).digest);
    /* The stored reading must still be the one examined: a promotion or re-read that landed meanwhile wins. */
    const wrote = this.core.transact(() => {
      const now = this.#one(`SELECT reading FROM readings WHERE capture_sha=?`, sha);
      if (!now || now.reading !== row.reading) return null;
      /* the migrated reading is the stored reading with its references moved: a reading, as R19's writer takes it */
      return this.writeReading({ bundleId: row.bundle_id, captureSha: sha, reading: /** @type {ReadingFields} */ (next), textUnits: u.textUnits,
        textUnitsOverBound: u.textUnitsOverBound, textUnitsSkipped: u.textUnitsSkipped,
        author: composed ? null : row.asserted_by ?? null, justification: composed ? null : safeJson(row.justification) ?? row.justification,
        composed });
    });
    if (!wrote) return "the stored reading changed while it was being read again, and the newer one stands";
    if (composed) this.recordComposed(next, sha);
    return { migrated: true, moved: next.migrated[m.key].moved };
  }

  /* The capture's document in the bundle's own provenance document (record-core `readFile`), or null. */
  /** @param {string} bundleId @param {string} sha @returns {StoredDocument | null} */
  #storedDocument(bundleId, sha) {
    /** @type {unknown} */
    let docText = null;
    try {
      /** @type {HeldFile} */
      const f = this.core && typeof this.core.readFile === "function" ? this.core.readFile(bundleId, "data/provenance.json") : null;
      docText = f && typeof f === "object" ? (f.text ?? f.content ?? null) : (typeof f === "string" ? f : null);
    } catch { docText = null; }
    const docs = (/** @type {ProvenanceFile | null} */ (safeJson(docText)) || {}).documents;
    return isDocumentList(docs) ? docs.find((d) => d && d.capture && d.capture.sha256 === sha) || null : null;
  }

  /* ---- re-reading, `op=pdfstructure` (R31–R35) ---- */

  /** What a re-read needs of the stored reading (D-15: a capture whose bundle the viewer may not see answers as
   *  one never read): the reading, the locator the acquire read under (from the bundle's own provenance document,
   *  record-core's `readFile`), and the capture's whole per-page units (D-616: a truncated unit is not the page). */
  /** @param {{captureSha?: unknown, viewer?: unknown, ungated?: boolean}} [opts] @returns {ReextractBasis | {held: false}} */
  reextractBasis({ captureSha = null, viewer = null, ungated = false } = {}) {
    const sha = typeof captureSha === "string" ? captureSha.trim().toLowerCase() : "";
    const row = sha ? this.#one(`SELECT bundle_id, reading FROM readings WHERE capture_sha=?`, sha) : null;
    if (!row || !(ungated || this.#sees(row.bundle_id, viewer))) return { held: false };
    const doc = this.#storedDocument(row.bundle_id, sha);
    /* (fix round 9, G126e, G132k) a page's units in reading order, joined: a page over the unit cap is stored as consecutive runs (reading-pipeline R47) */
    /** @type {Map<number, string>} */
    const byPage = new Map();
    for (const u of this.#rows(
      `SELECT extent, text FROM capture_text WHERE capture_sha=? AND extent_kind='pdf-page' AND truncated=0 ORDER BY seq`, sha)) {
      const e = /** @type {UnitExtent | null} */ (safeJson(u.extent));
      if (e && isWhole(e.page) && typeof u.text === "string") byPage.set(e.page, (byPage.get(e.page) ?? "") + u.text);
    }
    const units = [...byPage].sort((a, b) => a[0] - b[0]).map(([page, text]) => ({ page, text }));
    return { held: true, bundleId: row.bundle_id, reading: /** @type {ReadingFields} */ (safeJson(row.reading) || {}), json: row.reading,
             locator: doc && typeof doc.locator === "string" ? doc.locator : null, units };
  }

  /** R31–R35: `op=pdfstructure`'s Durable Object half. The control plane has refused a malformed digest and an
   *  instance with no evidence storage, and stamps `cls`, `session` (a member session), `caps`, `viewer` and
   *  `author`. Answers `{status, body}`. Without `ocr` it is a read, byte-identical to the read before `ocr=1`
   *  existed; with it, every refusal comes before any byte is read or engine called (C-51), then the re-read. */
  /** @param {PdfStructureCall} [opts] @returns {Promise<OpAnswer>} */
  async pdfStructure({ sha, ocr = null, cls = null, session = false, caps = [], viewer = null, author = null,
                       storeName = "bio", env = null, ungated = false } = {}) {
    const e = env || this.env || {};
    const op = "pdfstructure";
    const ocrAsked = ocr !== null && ocr !== undefined;
    let reBasis = null;
    /* DEC-49 REGION is-reextract */
    if (ocrAsked) {
      if (ocr !== "1")
        return { status: 400, body: { ok: false, reason: "REEXTRACT_FLAG_MALFORMED", ...reextractRow("REEXTRACT_FLAG_MALFORMED"),
          op, detail: localize("extraction.index.ocr_stringify_is_not_a", "ocr={stringify} is not a value this op reads. Send ocr=1 to re-read the document with the OCR member, or leave the parameter off for the ordinary read.", { stringify: String(JSON.stringify(String(ocr).slice(0, 40))) }) } };
      if (cls === "ai")
        return { status: 403, body: { ok: false, reason: "REEXTRACT_AGENT_REFUSED", ...reextractRow("REEXTRACT_AGENT_REFUSED"),
          op, detail: `op=pdfstructure is declared a read, so no agent task scope can name it as a write, `
                    + `and ocr=1 writes this capture's reading. An agent is confined to the writes its `
                    + `member declared (D-199).` } };
      const held = new Set(Array.isArray(caps) ? caps : []);
      if (session && !held.has("contribute"))
        return { status: 403, body: { ok: false, reason: "REEXTRACT_NOT_CAPABLE", ...reextractRow("REEXTRACT_NOT_CAPABLE"),
          op, needs: "contribute", held: [...held].sort(),
          detail: localize("extraction.index.a_re_read_replaces_this", "a re-read replaces this capture's reading, its text units and the standing of content rows cited under the old one, which is a write to the record and asks the capability a promotion asks.") } };
      if (!e.OCR_WORKER)
        return { status: 501, body: { ok: false, reason: "REEXTRACT_NO_OCR_MEMBER", ...reextractRow("REEXTRACT_NO_OCR_MEMBER"),
          op, sha256: sha,
          detail: localize("extraction.index.no_ocr_member_is_bound", "no OCR member is bound to this instance (the OCR_WORKER service binding is absent), so there is no tier 3 to reach. Nothing was read, called or written. An instance that installs the member later can re-read this capture then (D-115, D-319).") } };
      reBasis = this.reextractBasis({ captureSha: sha, viewer, ungated });
      if (!reBasis.held)
        return { status: 409, body: { ok: false, reason: "REEXTRACT_NOT_READ", ...reextractRow("REEXTRACT_NOT_READ"),
          op, sha256: sha,
          detail: localize("extraction.index.this_record_holds_no_reading", "this record holds no reading of that capture that you can see, so there is nothing for a re-read to replace. A capture is read when a record carrying it is promoted; a capture in a project you are not part of answers exactly as one never filed.") } };
    }
    /* END DEC-49 REGION is-reextract */
    /* (fix round 9, G126b, G126e; R103) the press makes no OCR call and loads nothing in the request: it owes the pages left, "Read it" */
    /* with `ocr` asked, the refusals above have returned unless `reBasis` holds the reading, which `reextractBasis` finds only for a string digest, so
       `reBasis && reBasis.held && typeof sha === "string"` adds no case */
    if (ocrAsked && reBasis && reBasis.held && typeof sha === "string") {
      /* R31 (N285): an absent object is capture's one answer for it, asked of the store's `head` (no byte is read) */
      if (!(await this.#heldByWhole(sha))) return evidenceAbsent(sha, storeName, { tokenClass: cls });
      return this.#pressOwes({ sha, basis: reBasis, op, author });
    }
    const got = await this.#requestBytes(sha);
    /* R31 (N285): an absent object is capture's one answer for it (its R63), byte-identical to op=capture's own. */
    if (got.absent) return evidenceAbsent(unstated(sha), storeName, { tokenClass: cls });
    /* a request is over its bound only for an object held under the digest, a string */
    if (got.over) return { status: 200, body: await this.#overRequest(op, /** @type {string} */ (sha), got.size) };
    const bytes = got.bytes;
    const pdfEntry = getFormat("pdf");
    if (!pdfEntry || typeof pdfEntry.structure !== "function")
      return { status: 501, body: { ok: false, reason: "FORMAT_UNREGISTERED", format: "pdf",
        error: 'format "pdf" is not registered in the format registry (formats.mjs), so op=pdfstructure has no extractor to dispatch to' } };
    /* the `pdf` entry answers pdf-reader's structure, or its refusal (the registry types an entry's answer only as an object) */
    const structure = /** @type {ServedStructure | PdfRefusal | PdfTooLarge} */ (await pdfEntry.structure(bytes));
    if (!structure.ok) return { status: 422, body: structure };

    /*__REC98_TIER2_WIRE_STRUCTURE_START__*/
    /* R31 (reading-pipeline R3): tier 2 by the one escalation both paths run; the member's notes carried, deduped; `tier` the merge's
       own verdict; `tier2_no_improvement` / `tier2_unavailable` when the member could not help. */
    let structureTier = 1, readT2PerPage = null, readT2Note = null;
    const t2 = await tier2Escalate(e, { sha: unstated(sha), storeName, text: structure.text });
    if (t2.outcome === "no_improvement") structure.notes = [...structure.notes, "tier2_no_improvement"];
    else if (t2.outcome === "unavailable") structure.notes = [...structure.notes, "tier2_unavailable"];
    else if (t2.outcome === "merged" || t2.outcome === "refused") {
      for (const n of t2.memberNotes) if (!structure.notes.includes(n)) structure.notes = [...structure.notes, n];
      if (t2.outcome === "merged") {
        structure.text = t2.text;
        structureTier = t2.replaced.length ? 2 : 1;
        if (t2.note) structure.notes = [...structure.notes, t2.note];
        readT2PerPage = t2.perPage; readT2Note = t2.note;
      } else {
        structure.notes = [...structure.notes, t2.note];
        readT2Note = t2.note;
      }
    }
    structure.tier = structureTier;
    /*__REC98_TIER2_WIRE_STRUCTURE_END__*/

    const structureChain = null;
    /* R52 (N48, K135, K138): the item-to-file membership derived from containment, beside `links[]` and never inside it,
       under the link shapes the active profiles state; null with its reason when none applies. */
    Object.assign(structure, membershipBeside(structure, this.view()));
    /* D-536: the served text's provenance, by the one rule a reading's is composed by. */
    structure.provenance = await readingProvenance({ text: structure.text || null, chain: structureChain,
      tier: Number.isInteger(structure.tier) ? structure.tier : null, container: "pdf", planeVersion: e.VERSION || null });
    return { status: 200, body: structure };
  }

  /** (fix round 9, G126e; R103) The bytes of a capture a member's request may load whole: read by its whole digest through `readRange` when it is at most
   *  REQUEST_READ_MAX; `{absent}` when nothing is held under it, `{over, size}` past the bound (nothing read). */
  /** @param {unknown} sha @returns {Promise<RequestBytes>} */
  async #requestBytes(sha) {
    let size = null;
    try {
      /* no store: `.head` of null threw, and the catch made it -1; it is made -1 here */
      const store = this.#evidenceOf(sha);
      if (!store) size = -1;
      else { const h = await store.head(sha); size = h && typeof h === "object" && "size" in h && typeof h.size === "number" && Number.isFinite(h.size) ? h.size : (h ? null : -1); }
    } catch { size = -1; }
    if (size === -1) return { absent: true };
    if (size !== null && size > REQUEST_READ_MAX) return { over: true, size };
    const b = await readRange(this.#rangeStore(), sha, 0, size ?? REQUEST_READ_MAX + 1);
    if (!(b instanceof Uint8Array)) return { absent: true };
    if (b.length > REQUEST_READ_MAX) return { over: true, size: b.length };
    return { bytes: b };
  }

  /** (fix round 9, G126e; R103; R-SILENT; K4901 (2)) `op=pdfstructure` of a PDF over REQUEST_READ_MAX: nothing is read in the request; a raised `reading`
   *  job is registered (the ledger reads it in pieces) and the answer states the file's size and the bound. Stand-in until T52 (K4269); the row owed:
   *  `extraction.why.request_too_large`. */
  /** @param {string} op @param {string} sha @param {number | null | undefined} size @returns {Promise<Fields>} */
  async #overRequest(op, sha, size) {
    const entry = { kind: "reading", sha, priority: "raised" };
    const registration = owedAnswer(entry, await this.#oweVia(null).owe(entry));
    return { ok: true, op, sha256: sha, size, limit: REQUEST_READ_MAX,
             reextraction: { performed: false, written: false, owed: true, registration,
               why: localize("extraction.why.request_too_large", "this file is {size} bytes, more than a request reads whole here ({limit} bytes), so it is read in the background", { size: String(size), limit: String(REQUEST_READ_MAX) }) } };
  }

  /** (fix round 9, G126b, G126e; R103; R33, R35) The press, `op=pdfstructure&ocr=1`, after its refusals: no byte is loaded and no OCR call is made in the
   *  request. The pages the stored reading leaves unread (its stored units, as `#storedPages` reads them) are registered as one `ocr` job, raised ("Read
   *  it"), which the ledger reads by R34's rule; the answer's `reextraction` says nothing was performed or written here, which pages are owed and whether
   *  the registrar holds them. A reading with no page left owes nothing (R33). */
  /** @param {{sha: string, basis: ReextractBasis, op: string, author?: unknown}} opts @returns {Promise<OpAnswer>} */
  async #pressOwes({ sha, basis, op, author = null }) {
    const cost = "about 10 s per image-only page on the deployed OCR member (CPDF-10's measurement, the MEASUREMENTS ledger)";
    const pages = this.#pagesLeft(sha, basis);
    if (!pages.length)
      return { status: 200, body: { ok: true, op, sha256: sha, reextraction: { performed: false, written: false, cost, candidate: [],
        why: say("extraction.why.page_document_lacks") } } };
    const entry = { kind: "ocr", sha, cursor: pages[0], pages_left: pages.length, priority: "raised",
                    detail: { via: "op=pdfstructure&ocr=1", ...(typeof author === "string" && author ? { by: author } : {}) } };
    const via = this.#oweVia(null);
    const registration = owedAnswer(entry, await via.owe(entry));
    return { status: 200, body: { ok: true, op, sha256: sha, reextraction: { performed: false, written: false, owed: true, cost, candidate: pages, registration,
      /* stand-in until T52 (K4269); the row owed: `extraction.why.press_owed` */
      why: localize("extraction.why.press_owed", "your team's Civicsmith reads {count} page(s) with its text recognition in the background, and the reading shows them as each is read", { count: String(pages.length) }) } } };
  }

  /** R34, R71: a composed reading written by R19's writer while the capture is still in the caller's sight, then
   *  recorded as composed here (R21), with R69's after-read outcome and what the listeners and index reported. Answers
   *  `{ok: true, staled, observed, compared, afterRead, indexed}`, `{ok: false}` when the capture left the caller's
   *  sight, or `{ok: false, rolledBack: true}` when the write was refused while it ran and nothing of it was kept. */
  /** @param {WriteRereadCall} opts @returns {Promise<RereadWrite>} */
  async #writeReread({ basis, sha, reading, text, author, viewer, ungated = false, job = null, call = null }) {
    const u = textUnitsFor(text, { budget: Infinity });
    /** @type {RereadWrite} */
    let w = { ok: false };
    const via = this.#oweVia(call);
    let owing = null;
    try {
      /* (fix round 9, G126e; R103) compare-and-set: the stored reading is written over only while it is still the one this reading was composed from;
         a changed basis is never overwritten (`changed`: the caller reads it again) */
      const out = ungated || this.#sees(basis.bundleId, viewer)
        ? this.core.transact(/** @returns {ReadingWrite | {changed: true}} */ () => {
            const now = this.#one(`SELECT reading FROM readings WHERE capture_sha=?`, sha);
            if (typeof basis.json === "string" && (!now || now.reading !== basis.json)) return { changed: true };
            const wr = this.writeReading({ bundleId: basis.bundleId, captureSha: sha, reading, textUnits: u.textUnits,
                                           textUnitsOverBound: u.textUnitsOverBound, textUnitsSkipped: u.textUnitsSkipped,
                                           author, composed: true });
            if (job) owing = via.owe(job);
            return wr;
          })
        : null;
      if (out && out.changed) return { ok: false, changed: true };
      if (out) {
        this.recordComposed(reading, sha);
        /* R69: the after-read hooks' outcome, reported with the reading. */
        const afterRead = out.afterRead ? await out.afterRead : null;
        const ls = Object.values(out.listeners || {});
        const staled = ls.reduce((/** @type {number} */ n, l) => { const s = staledOf(l); return n + (isWhole(s) ? s : 0); }, 0);
        const observed = observedOf(ls.find((l) => observedOf(l))) ?? null;
        w = { ok: true, staled, observed, compared: out.kept ? out.kept.compared : null, afterRead,
              indexed: { written: out.indexed.written, offered: out.indexed.offered, over_bound: out.indexed.over_bound },
              ...(owing && job ? { registration: owedAnswer(job, await owing) } : {}) };
        await via.arm();
      }
    } catch { w = { ok: false, rolledBack: true }; }
    return w;
  }

  /* ---- transcribing the pages Civicsmith could not read, `op=pagetranscribe` (R71, R72) ---- */

  /** R72 (K31's pattern; plane R36): the composition root registers one transcriber, once, at start. `t` is
   *  `{deployable(), keptAway({project, use}), transcription({member, project, at, trace?, memberRef?})}`, `transcription` answering
   *  reading-pipeline R29's `{member, project?, credentials, useCheck, transcribe, at, act}`. A malformed registration
   *  is refused LISTENER_MALFORMED and a second, by any module, LISTENER_DECLARED (membership's `listenerRefusal`, its
   *  R81: the slot takes one registration whoever makes it). Everything above this layer arrives through it. */
  /** @param {string} module @param {Transcriber} t @returns {Registered | ListenerRefused} */
  registerTranscriber(module, t) {
    const refused = listenerRefusal(this.#transcriber, module, isTranscriber(t) ? t.transcription : null);
    if (refused) return refused;
    this.#transcriber = { module, t };
    return { ok: true, module };
  }

  /* R71: the project whose "no AI" limit judges the capture: its reading's own bundle's, by membership's rule over
     record-core's `bundles` (its R37): the bundle itself when it is a project, else the project it is filed in; null
     for a bundle in none. */
  /** @param {string} bundleId @returns {string | null} */
  #projectOfBundle(bundleId) {
    const r = this.#one(`SELECT CASE WHEN object_type = 'project' THEN bundle_id ELSE project END AS p
                           FROM bundles WHERE bundle_id=?`, bundleId);
    return r && typeof r.p === "string" && r.p ? r.p : null;
  }

  /** R71 (`op=pagetranscribe`; N832, D21): a member's act, the AI's reading of the pages of a stored reading (a PDF's,
   *  or a picture file's one page, R73) that Civicsmith's own text recognition could not read (reading-pipeline R29),
   *  on the account that pays for that act.
   *  The control plane has refused a malformed digest and an instance with no evidence storage, and stamps `cls`,
   *  `session`, `caps`, `viewer` and `by`. Every refusal comes before any byte is read, any account is read or any page
   *  is rendered (C-51.2, C-51.3, C-51.7, C-51.5, then the transcriber's keep-away refusal relayed as given). Then the
   *  text as R33–R35 compose it (tier 2; tier 3 seeded with the pages the stored reading holds, the OCR member asked
   *  only when bound), `reading-pipeline.tier4Extend`, and R34's write. Answers `{status, body}`. (T44) With nothing
   *  filled, `says` is read by key by what the AI path answered (`unfilledOutcome`); a refusal says
   *  `transcribe.refused` beside its own fields. */
  /** @param {PageTranscribeCall} [opts] @returns {Promise<OpAnswer>} */
  async pageTranscribe({ captureSha = null, project = null, cls = null, session = false, caps = [], viewer = null,
                         by = null, trace = null, memberRef = null, storeName = "bio", env = null } = {}) {
    const e = env || this.env || {};
    const op = "pagetranscribe";
    const sha = typeof captureSha === "string" ? captureSha.trim().toLowerCase() : "";
    const reg = this.#transcriber;
    /* DEC-49 REGION is-transcribe */
    if (cls === "ai")
      return { status: 403, body: { ok: false, reason: "REEXTRACT_AGENT_REFUSED", ...reextractRow("REEXTRACT_AGENT_REFUSED"),
        op, detail: localize("extraction.index.op_pagetranscribe_writes_this_captures", "op=pagetranscribe writes this capture's reading and spends the account that pays for it, and an agent credential cannot declare that as one of its writes. A member can ask for it (D-199).") } };
    const held = new Set(Array.isArray(caps) ? caps : []);
    if (session && !held.has("contribute"))
      return { status: 403, body: { ok: false, reason: "REEXTRACT_NOT_CAPABLE", ...reextractRow("REEXTRACT_NOT_CAPABLE"),
        op, needs: "contribute", held: [...held].sort(),
        detail: localize("extraction.index.a_transcription_replaces_this_captures", "a transcription replaces this capture's reading, its text units and the standing of content rows cited under the old one, which is a write to the record and asks the capability a promotion asks.") } };
    let deployable = false;
    try { deployable = !!reg && reg.t.deployable() === true; } catch { deployable = false; }
    if (!deployable || !reg)
      return { status: 501, body: { ok: false, reason: "TRANSCRIBE_NOT_DEPLOYED", ...reextractRow("TRANSCRIBE_NOT_DEPLOYED"),
        op, sha256: sha,
        detail: localize("extraction.index.the_ais_part_for_transcribing", "the AI's part for transcribing pages has not passed its test bar here (run-rules R19), so it is not switched on. Nothing was read, rendered, sent or written, and no account was looked at.") } };
    const basis = this.reextractBasis({ captureSha: sha, viewer });
    if (!basis.held)
      return { status: 409, body: { ok: false, reason: "REEXTRACT_NOT_READ", ...reextractRow("REEXTRACT_NOT_READ"),
        op, sha256: sha,
        detail: localize("extraction.index.this_record_holds_no_reading_2", "this record holds no reading of that capture that you can see, so there are no pages for the AI to transcribe. A capture is read when a record carrying it is promoted; a capture in a project you are not part of answers exactly as one never filed.") } };
    /* `ai-accounts.aiKeptAway` (its R7, as its R22 and R34 amend it), the one site of both codes, relayed as given; it
       fails closed itself, and a transcriber that throws here fails the request, nothing read or sent (no code is
       minted here for it). */
    const away = reg.t.keptAway({ project: this.#projectOfBundle(basis.bundleId), use: TRANSCRIBE_USE });
    if (away) return { status: refusalStatus(away), body: withRefusedSays(away) };
    /* END DEC-49 REGION is-transcribe */
    /* (fix round 9, G126e; R103) nothing is loaded whole in the request: the format from the first KiB through `readRange`, the pages from the stored units */
    const head = await this.#heldHead(sha);
    if (!head) return evidenceAbsent(sha, storeName, { tokenClass: cls });
    /* R73 (N853b): the format as the stored bytes answer it now, never the profile recorded at capture (a photo
       captured before its entry was registered was profiled `undetermined`), read through that format's entry. A
       format with no `structure`, or whose entry cannot read these bytes, is no refusal: nothing is read or written. */
    const fmt = inHand(detectFormat(head, null))?.format;
    const entry = getFormat(fmt);
    const unread = (/** @type {string} */ why) => ({ status: 200, body: { ok: true, op, sha256: sha, format: fmt,
      transcription: { performed: false, written: false, why } } });
    if (!entry || typeof entry.structure !== "function")
      return unread(say("extraction.unread.stored_bytes_read", {
        fmt: fmt === "undetermined" ? say("extraction.unread.format_group_civicsmith") : `"${fmt}"` }));
    const built = this.#storedPages(basis, fmt);
    if (!built) return unread(say("extraction.unread.stored_bytes_read_reader", { format: fmt, reason: " (NO_PAGES)" }));
    const stored = basis.reading || {};
    const tier = Extraction.#layerTier(stored), t2Note = null;
    /** @type {unknown[]} */
    const notes = [];
    /* R71, R35 (reading-pipeline R30): tier 3 seeded with the pages the stored reading holds, OCR's and the AI's, so none is asked of the AI again; no
       OCR call in the request (R103, reading-pipeline R55): the pages OCR has not read are left, and owed below */
    const t3 = await tier3Extend(e, { sha, storeName, i2text: built.i2text, wiredTier: tier, tier2PerPage: null, fmt,
      seed: built.seed, invocations: 0, liveCalibration: (/** @type {unknown} */ q) => this.#liveCalibration(q) });
    const chain3 = (t3.chainSet ? t3.chain : null) || layerChainFor(t3.i2text, { tier: t3.wiredTier, container: fmt });
    const at = stampInstant("second");
    /* R72 (T50; N1082): the door's `trace` and `memberRef`, handed on only when each is a non-empty string, so a call
       with none passes neither key (plane R55). Neither is read, stored or answered here. */
    const door = {};
    if (typeof trace === "string" && trace) door.trace = trace;
    if (typeof memberRef === "string" && memberRef) door.memberRef = memberRef;
    let tx = null;
    try { tx = reg.t.transcription({ member: by, project, at, ...door }); } catch { tx = null; }
    /* R71 (N862, K2689): whether the AI path was asked, for which pages, and what it answered, so `transcribe.none`
       is said only when agent-worker was asked and filled nothing. */
    /** @type {{pages: unknown[] | null, answer: unknown}} */
    const asked = { pages: null, answer: null };
    const handed = transcribes(tx)
      ? { ...tx, transcribe: async (/** @type {{pages?: unknown} | null | undefined} */ q) => {
          const p = q && q.pages;
          asked.pages = Array.isArray(p) ? [...p] : [];
          asked.answer = await tx.transcribe(q);
          return asked.answer; } }
      : tx;
    /** @type {Tier4Outcome} */
    const t4 = await tier4Extend(handed, { sha, storeName, i2text: t3.i2text, chain: chain3, wiredTier: t3.wiredTier });
    /* R71 (N853a, K2713): an account or limit refusal relayed by tier 4 is answered as that refusal, nothing written;
       (T44; N869, N876) it also says `transcribe.refused`. */
    const refusal = t4.aiRefusal && typeof t4.aiRefusal === "object" ? t4.aiRefusal : null;
    if (refusal && !t4.filled.length) return { status: refusalStatus(refusal), body: withRefusedSays(refusal) };
    /* tier 4 names its engine whenever it filled a page, so `!t4.engine` adds no case */
    if (!t4.filled.length || !t4.engine) {
      const why = t4.aiNote || say("extraction.text.ai_asked_transcribe");
      const outcome = asked.pages === null ? null : unfilledOutcome(asked.answer, fmt);
      /* (T44) a refusal agent-worker answered after the post, carrying its row's translation, is that refusal too. */
      if (outcome && outcome.refusal) return { status: refusalStatus(outcome.refusal), body: withRefusedSays(outcome.refusal) };
      const says = !outcome ? null
        : outcome.none ? fillWords("transcribe.none", { pages: pagesSaid(asked.pages), why })
        : fillWords(outcome.key, { why: fillWords(outcome.why) });
      return { status: 200, body: { ok: true, op, sha256: sha,
        transcription: { performed: false, written: false, why }, ...(says ? { says } : {}) } };
    }
    /* R71 by R34's rule: the stored reading's type, `at` the capture instant, page count and container extent carried,
       reading-pipeline R18's provenance, the read's own counts and emitted fields, and `reextracted`. */
    const chain = t4.chain;
    /* the OCR pages tier 3 left that the AI did not fill stay owed (R103) */
    const ocrLeft = t3.left ? t3.left.pages.filter((pg) => !t4.filled.includes(pg)) : [];
    const reading = await this.#composedReread({ stored, basis, i2text: t4.i2text, chain, wiredTier: t4.wiredTier, fmt, pages: built.pages, env: e,
      ocrNote: t3.ocrNote, tier3Candidate: t3.stillWanting, t3: { ...t3, left: ocrLeft.length ? { cursor: ocrLeft[0], pages: ocrLeft } : null },
      tier2note: t2Note });
    /* R74 (T46; N897 (2)): the test-instance label the plane handed in for this act, recorded on the reading it writes;
       a label already stored stays, whatever this act was admitted by. */
    const untested = untestedOf(tx);
    if (!reading.untested) keepUntested(reading, stored, untested);
    const act = tx && (typeof tx === "object" || typeof tx === "function") && "act" in tx && typeof tx.act === "string" && tx.act ? tx.act : null;
    reading.reextracted = {
      at, by, engine: t3.engine ? t3.engine.engine : null, version: t3.engine ? t3.engine.version : null,
      calibration: t3.engine ? t3.engine.calibration ?? null : null, pages: t3.filled, via: "op=pagetranscribe",
      ai: { engine: t4.engine.engine, version: t4.engine.version, pages: t4.filled, act },
    };
    const owedOcr = ocrLeft.length ? { kind: "ocr", sha, cursor: ocrLeft[0], pages_left: ocrLeft.length } : null;
    const w = await this.#writeReread({ basis, sha, reading, text: t4.i2text, author: by, viewer, job: owedOcr });
    return { status: 200, body: { ok: true, op, sha256: sha, tier: t4.wiredTier, notes,
      transcription: {
        performed: true, written: w.ok === true, ...unwrittenWhy(w, "transcription"),
        pages: t4.filled, engine: t4.engine.engine, version: t4.engine.version, act,
        ...(untested ? { untested } : {}),
        text_source: chain, chain: describeChain(chain),
        label: TRANSCRIBE_WORDS["transcribe.label"], note: t4.aiNote, measured_by: AI_TRANSCRIPTION_SOURCE,
        ocr: t3.filled.length ? { pages: t3.filled, engine: t3.engine } : null,
        reading: { content_type: reading.content_type, read_from_text: reading.read_from_text, found: reading.found,
                   entities: Array.isArray(reading.entities) ? reading.entities.length : 0, text_tier: reading.text_tier },
        staled: w.staled ?? 0, units: w.indexed ?? null, observed: w.observed ?? null, compared: w.compared ?? null,
        after_read: w.afterRead ?? null,
      },
      /* (fix round 9, G126e; R71 as R103 amends it) the pages filled, never the pages asked */
      ...(w.ok === true ? { says: fillWords("transcribe.done", { pages: pagesSaid(t4.filled) }) } : {}),
      ...(w.registration ? { owed: w.registration } : {}) } };
  }

  /* ---- drift obligations (R38–R40) ---- */

  /** R39's derivation, unfiltered by viewer: calibration's worse supersessions (its R11) against the text-source rows
   *  naming a calibration, read at most TEXT_SOURCE_LIMIT_MAX with `truncated`. `supersededId` narrows it (R40). The
   *  content-axis frontier (`retrieval`'s `frontier.mjs`) reads it whole, and gates its own rows. */
  /** @param {string | null} [supersededId] @returns {DriftList} */
  driftFor(supersededId = null) {
    const c = this.calibration;
    if (!c || typeof c.worseSupersessions !== "function")
      return Object.assign([], { unavailable: true, limit: TEXT_SOURCE_LIMIT_MAX, truncated: false });
    const s = c.worseSupersessions({ ...(supersededId ? { supersededId } : {}), limit: TEXT_SOURCE_LIMIT_MAX }) || {};
    const supers = Array.isArray(s.supersessions) ? s.supersessions : [];
    /** @param {(BoundDrift & DriftObligation)[]} list */
    const out0 = (list) => Object.assign(list, { limit: TEXT_SOURCE_LIMIT_MAX, truncated: false,
                                                 supersessionsTruncated: !!s.truncated });
    if (!supers.length) return out0([]);
    const wanted = new Set(supers.map((x) => x && x.superseded && x.superseded.calibration_id).filter(Boolean));
    const cap = TEXT_SOURCE_LIMIT_MAX;
    const page = this.#rows(
      `SELECT capture_sha, bundle_id, derivation_cap, chain, calibrations
         FROM reading_text_source WHERE calibrations IS NOT NULL ORDER BY capture_sha LIMIT ?`, cap + 1);
    /** @type {BoundDrift[]} */
    const bound = [];
    for (const r of page.slice(0, cap))
      for (const id of (/** @type {string[] | null} */ (safeJson(r.calibrations)) || []))
        if (wanted.has(id))
          bound.push({ id: r.capture_sha, capture_sha: r.capture_sha, bundle_id: r.bundle_id,
                       calibration_id: id, derivation_cap_recorded: r.derivation_cap ?? null });
    const out = driftObligations(supers, bound);
    return Object.assign(out, { limit: cap, truncated: page.length > cap || !!s.truncated });
  }

  /** R39 (`op=calibrationdrift`): derived on read, never stored; rows in bundles the viewer may not see withheld
   *  whole; `regraded: 0`. */
  /** @param {{engine?: unknown, viewer?: unknown}} [opts] @returns {DriftAnswer} */
  calibrationDrift({ engine = null, viewer = null } = {}) {
    const visible = this.#redactor(viewer);
    const raw = this.driftFor(null);
    const all = raw.filter((o) => (engine ? o.engine === engine : true)).filter((o) => visible(o.bundle_id) !== null);
    return { ok: true, ...(engine ? { engine } : {}), obligations: all, count: all.length,
             limit: raw.limit, truncated: !!raw.truncated, regraded: 0,
             ...(raw.unavailable ? { undetermined: say("extraction.undetermined.calibration_module_reachable") } : {}),
             why: all.length
               ? localize("extraction.index.length_transcription_s_were_graded", "{length} transcription(s) were graded under a measurement a later probe found WEAKER. NOTHING HAS BEEN RE-GRADED and nothing will be automatically: this names the work so a member can do it (DEC-4)", { length: String(all.length) })
               : say("extraction.why.transcription_store_rests") };
  }

  /** R40: `calibration.onCalibration`'s listener, answering `{obligations, truncated}` (K137, calibration R12).
   *  `worse`: R39's obligations for the superseded calibration alone, unfiltered by viewer, with `truncated`;
   *  otherwise an empty list. Writes nothing. */
  /** @param {CalibrationEvent} e @returns {{obligations: (BoundDrift & DriftObligation)[], truncated: boolean}} */
  obligationsFor(e) {
    const verdict = e && e.drift && typeof e.drift === "object" ? e.drift.verdict ?? e.drift.drift : e && e.drift;
    const worse = verdict === "worse" || (e && e.drift && typeof e.drift === "object" && e.drift.raises_obligation === true);
    /* `worse` holds only for an event, so `!e` adds no case */
    if (!worse || !e || !e.supersedes) return { obligations: [], truncated: false };
    const out = this.driftFor(e.supersedes);
    return { obligations: [...out], truncated: !!out.truncated };
  }
}

/* (fix round 9, G128c; reading-pipeline R57) The first piece of a PDF read in ranges, completed so far as it can be: `text_glyphs` (null in a ranged reading)
   the glyphs of the units it carries, and, when it is also the last piece, `words_total` the words it read. Every other reading is left as it is. */
/** @param {{reading?: ReadingFields & {words_read?: unknown}, piece?: unknown, more?: unknown, text_units?: TextUnit[] | null}} out @returns {void} */
function completeFirstPiece(out) {
  const r = out.reading;
  /* the caller hands only an answer that carries a reading */
  if (!r || r.text_container !== "pdf" || !out.piece || typeof out.more !== "boolean") return;
  const units = Array.isArray(out.text_units) ? out.text_units : [];
  if (r.text_glyphs == null && units.length) r.text_glyphs = units.reduce((n, u) => n + (u && typeof u.text === "string" ? glyphCount(u.text) : 0), 0);
  if (out.more === false && r.words_total == null && Number.isInteger(r.words_read)) r.words_total = r.words_read;
}

/* (fix round 9, S25; K4911) The pages a later piece carries: its `piece.pages` range `[from, to)` (reading-pipeline R40), else the pages of its units. */
/** @param {{piece?: {pages?: number[]} | null} | null | undefined} out @param {TextUnit[] | null | undefined} units @returns {number[]} */
function piecePagesOf(out, units) {
  const r = out && out.piece && Array.isArray(out.piece.pages) && out.piece.pages.length === 2 && out.piece.pages.every(Number.isInteger) ? out.piece.pages : null;
  if (r) return Array.from({ length: Math.max(0, Number(r[1]) - Number(r[0])) }, (_, i) => Number(r[0]) + i);
  return [...new Set((units || []).map((u) => u && u.extent && u.extent.page).filter(isWhole))].sort((a, b) => a - b);
}

/* (S25) A chain as page-scoped parts `[{pages, chain}]` (the steps without their stamp): an unscoped chain is one part over `pages`; a scoped one its parts
   as `text-chain.mergedChain` stamped them. Null when a part cannot be read back. */
/** A chain as the piece folding reads it: `Array.isArray` itself. @type {(v: unknown) => v is PieceStep[]} */
const isStepList = (v) => Array.isArray(v);
/** @param {unknown} chain @param {number[]} pages @returns {ChainPart[] | null} */
function chainParts(chain, pages) {
  if (!isStepList(chain) || checkChain(chain)) return null;
  if (!chain.some((x) => x && x.extent != null)) return pages.length ? [{ pages: [...pages], chain }] : [];
  /** @type {Map<string, ChainPart>} */
  const parts = new Map();
  for (const step of chain) {
    const e = step.extent;
    if (e == null) { for (const p of parts.values()) p.chain.push(step); continue; }
    if (!(e && e.kind === "pages" && Array.isArray(e.pages))) return null;
    const key = Number.isInteger(e.part) ? `#${e.part}` : e.pages.join(",");
    const { extent, ...bare } = step;
    if (!parts.has(key)) parts.set(key, { pages: e.pages.slice(), chain: [] });
    parts.get(key)?.chain.push(bare);
  }
  return [...parts.values()];
}

/* (S25; K4911) The stored chain with a later piece's pages folded in: the stored parts lose the piece's pages, the piece's own parts (over its pages) are
   added, parts with the same steps are joined, and a chain whose parts all have the same steps stays unscoped, as a whole read's of one kind is. The
   stored chain's parts are taken over the pages before the piece (the pages earlier pieces carried). Null when either chain cannot be read back. */
/** @param {unknown} stored @param {unknown} piece @param {number[]} piecePages @returns {unknown[] | null} */
function foldPieceChain(stored, piece, piecePages) {
  if (!piecePages.length) return null;
  const from = Math.min(...piecePages);
  const earlier = Array.from({ length: from }, (_, i) => i);
  const sp = chainParts(stored, earlier), pp = chainParts(piece, piecePages);
  if (!sp || !pp) return null;
  const inPiece = new Set(piecePages);
  /** @type {Map<string, ChainPart>} */
  const joined = new Map();
  for (const part of [...sp.map((x) => ({ ...x, pages: x.pages.filter((p) => !inPiece.has(p)) })), ...pp]) {
    if (!part.pages.length) continue;
    const key = JSON.stringify(part.chain);
    if (!joined.has(key)) joined.set(key, { pages: [], chain: part.chain });
    joined.get(key)?.pages.push(...part.pages);
  }
  const parts = [...joined.values()].map((x) => ({ ...x, pages: [...new Set(x.pages)].sort((a, b) => a - b) }));
  if (!parts.length) return null;
  if (parts.length === 1) return parts[0]?.chain ?? null;
  const merged = mergedChain(parts);
  return Array.isArray(merged) ? merged : null;
}

/* (fix round 9, G129c; R101) The pages whose OCR call died this tick (5xx or a throw, reading-pipeline R54's `ocr_killed`), answered for the ledger's
   attempt stamps; nothing when none died. */
/** @param {{ocr_killed?: unknown[]} | null | undefined} reading @returns {{killed?: unknown[]}} */
function killedOf(reading) {
  const k = reading && Array.isArray(reading.ocr_killed) ? reading.ocr_killed.filter(isWhole) : [];
  return k.length ? { killed: k } : {};
}

/* (fix round 9, G126a; R102) What an answer says of work it owed: the kind, the pages left, and whether the registrar holds it (`registered`), with its
   reason when it refused or none was handed in, never swallowed. */
/** @param {OweEntry} entry @param {{ok?: unknown, reason?: unknown, existed?: unknown} | null | undefined} a @returns {Fields} */
function owedAnswer(entry, a) {
  const ok = !!(a && a.ok === true);
  return { kind: entry.kind, ...(Number.isInteger(entry.pages_left) ? { pages_left: entry.pages_left } : {}), registered: ok,
           ...(ok ? { existed: a.existed === true } : { reason: a && typeof a.reason === "string" ? a.reason : "REGISTRAR_REFUSED" }) };
}

/* R34, R71: why a composed re-read or transcription was not recorded. Two different facts, never answered alike: the
   capture left the caller's sight before the write, or the write ran and was rolled back whole (a listener refused it,
   R24), so nothing of it was kept. Nothing for a written one. */
/** @param {{ok?: unknown, changed?: unknown, rolledBack?: unknown}} w @param {string} act @returns {{why?: string}} */
function unwrittenWhy(w, act) {
  if (w.ok === true) return {};
  /* (fix round 9, R103) stand-in until T52 (K4269); the row owed: `extraction.why.basis_changed` */
  if (w.changed === true) return { why: localize("extraction.why.basis_changed", "the stored reading changed while this {act} was being made, so it was not written over; it can be asked again", { act }) };
  return w.rolledBack === true
    ? { why: say("extraction.why.record_reading_capture", { act }) }
    : { why: say("extraction.why.record_reading_capture_written") };
}

/* R71 (T44; N869, N876; DEC-191 (4), (5), DEC-192 (1), (2); K2689, K2713): the transcriber's reasons that posted
   nothing to agent-worker (plane R36), each with its `transcribe.why.*` key. */
/** @type {Readonly<{[reason: string]: string}>} */
const NOT_SENT_WHY = Object.freeze({ AGENT_WORKER_UNBOUND: "transcribe.why.unbound",
  EVIDENCE_ABSENT: "transcribe.why.evidenceabsent", NO_PAGE_RENDERED: "transcribe.why.norender" });
/* agent-worker R74's ending (R59's, spelled `MODEL_SILENT` or `MODEL_REFUSED` with `ending`): every page ended silent
   or refused at the provider. */
/** @type {readonly unknown[]} */
const ENDINGS = Object.freeze(["silent", "refused"]);
/** What the AI path answered when nothing was filled (R71): `{none}`, `{key, why}` or `{refusal}`, each member absent in the others.
 *  @typedef {{none: true, key?: undefined, why?: undefined, refusal?: undefined} | {key: string, why: string, none?: undefined, refusal?: undefined}
 *          | {refusal: TranscriberAnswer, none?: undefined, key?: undefined, why?: undefined}} UnfilledOutcome */
/** An answer to read member by member: any object, as `!a || typeof a !== "object"` admits it. @type {(a: unknown) => a is TranscriberAnswer} */
const isAnswer = (a) => !!a && typeof a === "object";
/** Whether a transcription carries a `transcribe` to call, read as `tx && typeof tx === "object" && typeof tx.transcribe === "function"` reads it.
 *  @type {(tx: unknown) => tx is {transcribe: (q: unknown) => unknown}} */
const transcribes = (tx) => !!tx && typeof tx === "object" && "transcribe" in tx && typeof tx.transcribe === "function";
/** @type {readonly unknown[]} */
const ENDING_CODES = Object.freeze(["MODEL_SILENT", "MODEL_REFUSED"]);

/* R71 (T44): a photographed page's renderer refusal (plane R36's `refused`, `{page, reason, process?}`) that has its own
   words: one too large, or a JPEG in a progressive process. Null for any other, which is `transcribe.why.norender`. */
/** @param {unknown} refused @returns {string | null} */
function pictureWhy(refused) {
  /** @type {unknown[]} */
  const list = Array.isArray(refused) ? refused : [];
  for (const r of /** @type {({reason?: unknown, process?: unknown} | null | undefined)[]} */ (list)) {
    if (!r || typeof r !== "object") continue;
    if (r.reason === "IMAGE_TOO_LARGE") return "transcribe.picture.why.toolarge";
    if (r.reason === "UNSUPPORTED_JPEG_PROCESS" && typeof r.process === "string" && r.process.includes("progressive"))
      return "transcribe.picture.why.progressive";
  }
  return null;
}

/* R71 (T44): what the AI path answered when it was called and nothing was filled, read from the transcriber's own
   answer (`tier4Extend` keeps only a sentence of it): `{key, why}` for a sentence with a `{why}` key, `{none: true}`
   for a post agent-worker answered `ok: true` filling nothing, `{refusal}` for a refusal agent-worker answered after
   the post with its row's translation, or with no row one of R72's six codes (R75, its DEC-193 reason), or null when no
   key says it (the transcriber threw, or another refusal with no row to translate it, which is reported, never given a
   sentence of this module's own). `fmt` is R73's detected format. */
/** @param {unknown} a @param {string | undefined} fmt @returns {UnfilledOutcome | null} */
function unfilledOutcome(a, fmt) {
  if (!isAnswer(a)) return null;
  if (a.ok === true) return { none: true };
  /* a reason read as a key, as indexing reads it (`String`) */
  const notSent = NOT_SENT_WHY[String(a.reason)];
  if (notSent) {
    const picture = a.reason === "NO_PAGE_RENDERED" && typeof fmt === "string" && PICTURE_FORMATS.includes(fmt) ? pictureWhy(a.refused) : null;
    return picture ? { key: "transcribe.picture.unprepared", why: picture } : { key: "transcribe.notsent", why: notSent };
  }
  if (a.reason === "AGENT_WORKER_SILENT") return { key: "transcribe.failed", why: "transcribe.why.silent" };
  if (ENDINGS.includes(a.ending) || ENDING_CODES.includes(a.code) || ENDING_CODES.includes(a.reason))
    return { key: "transcribe.failed", why: "transcribe.why.ended" };
  if (typeof a.translation === "string" && a.translation) return { refusal: a };
  /* R75 (T46; N886; DEC-193): one of agent-worker R72's six codes, which carry no row, is that refusal with DEC-193's
     reason as its translation, read by key; its code and status as answered, no check of this module's own. */
  const code = typeof a.code === "string" && a.code ? a.code : a.reason;
  const reasonKey = String(code), reasonWords = AGENT_WORKER_REASONS[reasonKey];
  if (Object.prototype.hasOwnProperty.call(AGENT_WORKER_REASONS, reasonKey) && reasonWords !== undefined)
    return { refusal: { ...a, code, translation: fillWords(reasonWords) } };
  return null;
}

/* R71 (T44; DEC-192 (1)): a refusal as relayed, with `says` `transcribe.refused`, `{reason}` its translation exactly as
   relayed (its own placeholders left for the screen, its fields beside it); one with no translation says nothing. */
/** @template {{translation?: unknown}} R @param {R} r @returns {R | (R & {says: string})} */
function withRefusedSays(r) {
  const t = r && typeof r.translation === "string" && r.translation ? r.translation : null;
  return t ? { ...r, says: fillWords("transcribe.refused", { reason: t }) } : r;
}

/* R27, R71 (T44; N853b, N869): the formats a photographed page is captured in (`format-registry` R29–R30). */
/** @type {readonly unknown[]} */
const PICTURE_FORMATS = Object.freeze(["jpeg", "png"]);

/* R71 (N853a): the status a relayed account or limit refusal carries: its own when it states one, else 403, as the
   keep-away refusal is relayed. */
/** @type {(r: {status?: unknown}) => number} */
const refusalStatus = (r) => (typeof r.status === "number" && Number.isInteger(r.status) && r.status >= 400 && r.status < 500 ? r.status : 403);

/* R74 (T46; N897 (2); K2872): the label the plane hands in when the part `transcribe` runs on the test-instance
   exception (run-rules' `untestedLabel`, reached only as data through R72's registration), exactly as handed; null when
   the act carries none. */
/** @param {unknown} tx @returns {object | null} */
function untestedOf(tx) {
  const u = tx && typeof tx === "object" && "untested" in tx ? tx.untested : null;
  return u && typeof u === "object" && !Array.isArray(u) ? u : null;
}

/* R74: the label a composed reading carries: the stored reading's unchanged when it holds one, so no later bar removes
   it; else this act's own; else none, absent and never null (R45). */
/** @param {{untested?: unknown}} reading @param {{untested?: unknown} | null | undefined} stored @param {unknown} untested @returns {void} */
function keepUntested(reading, stored, untested) {
  const kept = untestedOf(stored);
  if (kept) reading.untested = kept;
  else if (untested) reading.untested = untested;
}

/* R72: a transcriber is `{deployable(), keptAway({project, use}), transcription({member, project, at, trace?, memberRef?})}`. */
/** @type {(t: {deployable?: unknown, keptAway?: unknown, transcription?: unknown} | null | undefined) => boolean} */
const isTranscriber = (t) => !!t && typeof t === "object" && typeof t.deployable === "function"
  && typeof t.keptAway === "function" && typeof t.transcription === "function";

/* The Durable Object routes this module answers, as entries of the plane's one route map (plane R5: `routes` spreads
   them in, and control-plane's `dispatch` answers every store request over it). `url` carries the control plane's
   stamps; `body` the parsed body. */
/**
 * The routes `extractionOps` answers, each a call of this module's act for its op.
 * @typedef {{reading: () => NoShaRefusal | ReadingAnswer,
 *            readingref: () => {ok: true, ref: string | null, count: number, limit?: number, truncated?: boolean, documents: Fields[]},
 *            textprovenance: () => {ok: true, count: number, limit: number, truncated: boolean, kinds: string[], documents: Fields[]},
 *            readingtermsclear: () => {ok: true, cleared: string, remaining: number},
 *            readinghistoryclear: () => {ok: true, cleared: string, remaining: number},
 *            reindexnames: () => {ok: true, indexed: number, examined: number, limit: number, remaining: number},
 *            calibrationdrift: () => DriftAnswer,
 *            extractread: () => Promise<ReadAnswerOwed>,
 *            pdfstructure: () => Promise<OpAnswer>,
 *            readheld: () => NoShaRefusal | Promise<Fields>,
 *            pagetranscribe: () => Promise<OpAnswer>}} ExtractionOps
 */
/** @param {Extraction} x @param {URL} url @param {ExtractionOpBody} body @param {ExtractionEnv | null} env @returns {ExtractionOps} */
export function extractionOps(x, url, body, env) {
  /** @type {(k: string) => string | null} */
  const q = (k) => url.searchParams.get(k);
  return {
    reading: () => x.readingFor(q("sha256"), q("viewer"), { after: q("after") !== null && /^(0|[1-9][0-9]*)$/.test(String(q("after"))) ? Number(q("after")) : null }),
    readingref: () => x.documentsByReference(q("ref"), q("viewer"), q("limit")),
    textprovenance: () => x.transcribedDocuments({
      terminalStep: q("step"), transcribed: q("transcribed") == null ? null : q("transcribed") === "1",
      limit: q("limit"), viewer: q("viewer") }),
    readingtermsclear: () => x.readingTermsClear(body || {}),
    readinghistoryclear: () => x.readingHistoryClear(body || {}),
    reindexnames: () => x.reindexNames(body || {}),
    /* R39: a read; the viewer is the control plane's stamp (its rows name the bundles a capture is filed in). */
    calibrationdrift: () => x.calibrationDrift({ engine: q("engine"), viewer: q("viewer") }),
    /* R1 (K72 (8)): the acquire op's reading, over the document capture filed. */
    extractread: () => x.read(body && body.document, { storeName: q("store") || "bio", env }),
    /* R31–R35: the control plane's stamps in the query. */
    pdfstructure: () => x.pdfStructure({ sha: q("sha256"), ocr: url.searchParams.has("ocr") ? q("ocr") : null,
      cls: q("cls"), session: q("session") === "1", caps: (q("caps") || "").split(",").filter(Boolean),
      viewer: q("viewer"), author: q("author"), storeName: q("store") || "bio", env }),
    /* R80 (fix round 4, N5; K4429): the member's act, `sha` in the address or the body; an op that names no viewer is gated
       as a viewer who may see nothing, never as the door's own call. */
    readheld: () => {
      const sha = q("sha") ?? (body && body.sha);
      if (typeof sha !== "string" || !sha) return noSha(localize("extraction.index.readheld_no_sha", "a read of a held document is about one captured document, named by its fingerprint"));
      return x.readHeld({ sha, viewer: q("viewer") ?? "", storeName: q("store") || "bio", env, defer: q("defer") === "1" });
    },
    /* R71: the control plane's stamps in the query; `by` is its author stamp. */
    pagetranscribe: () => x.pageTranscribe({ captureSha: q("sha256"), project: q("project") || null, cls: q("cls"),
      session: q("session") === "1", caps: (q("caps") || "").split(",").filter(Boolean), viewer: q("viewer"),
      by: q("author") || null, trace: q("trace") || null, memberRef: q("memberRef") || null,
      storeName: q("store") || "bio", env }),
  };
}

/* R79 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  pagetranscribe: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "undetermined", description: localize("extraction.declared.pagetranscribe", "reading-directed: keyed by a capture; at a member's act, the AI reads the pages Civicsmith could not, on the account that pays and within its limits; the text is labeled the AI's reading and undetermined; moves no bundle"),
    fields: { accepts: ["sha256","project"], requires: ["sha256"] } },
  /* R76 amended (fix round 6, G13; K4577; K4208): `reading` takes `after`, a unit's `seq`, to page a capture's units. */
  reading: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("extraction.declared.reading", "read: keyed by a capture's digest; its reading, how far a text read in pieces has been read, and its text units a page at a time; writes nothing"),
    fields: { accepts: ["sha256","after"], requires: ["sha256"] } },
  readheld: { classes: ["admin","member"], machineClasses: [], mutating: true, needs: null, weight: "undetermined", description: localize("extraction.declared.readheld", "reading-directed: keyed by a capture's digest; at a member's act, Civicsmith reads a document its record holds whole and holds no reading of, or holds a reading of that found nothing for want of the whole; the reading is machine-made and undetermined, the earlier one kept in the history; moves no bundle"),
    fields: { accepts: ["sha","defer"], requires: ["sha"] } },
  pdfstructure: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: "act.pdfstructure.label.document",
    fields: { accepts: ["sha256","ocr"], requires: ["sha256"] } },
});
