/* content — THE CROSS-VERSION NOTICE'S PURE RULES (requirements: `build/requirements/content.md` R29–R31, R41).
 * Moved from the legacy store's D-394 / REC-221 region (BIO_Content_Framework_v0_10.md §18.1). The reads that feed
 * them (the version chains, the captures' contexts and text units) are `./index.mjs`'s; everything here is pure.
 *
 * THREE QUESTIONS, KEPT APART because collapsing them is what kept the notice unbuilt (§18.1's decomposition):
 *   1. IS THERE A NEWER CAPTURE?  Answered with certainty only where every version chain was read (R29).
 *   2. IS A PASSAGE AT THE SAME EXTENT IN IT?  The extent test, admitted as a SUFFICIENT signal for a CANDIDATE and
 *      never as evidence of identity (R30). A bound the record does not hold is NOT a match.
 *   3. DOES THE CHANGE TOUCH THE PASSAGE?  Graded from the captures' TEXT, never from the extent's existence (R31):
 *      A byte-identical at the extent, B identical elsewhere, C similar (word-multiset Dice at or above 0.7),
 *      NOT_FOUND only where the newer text is held whole, else UNDETERMINED with its reason. A and B say UNAFFECTED
 *      only on POSITIVE evidence; "not in the part we read" is never "not in the document".
 * Nothing moves by itself: only a member's act moves a citation (§14.4, Bob 2026-09-14). */

import { canonicalExtent, describeExtent, containerBoundUndetermined } from "./extent.mjs";
import { rangeCorners, a1ToRowCol } from "../textchain.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { CellAt, CellBox } from "../textchain.mjs" */
/** @import { Members, ExtentContextGiven, Undetermined, UndeterminedLevel } from "./extent-core.mjs" */
/** @import { Extent } from "./extent.mjs" */

/* ======================================================================= *
 * THE KINDS THE NOTICE STATES (R29–R31, R41, R46, R47, R52, R55, R58–R61).
 * ======================================================================= */

/** R29: the notice's four states. @typedef {"no_newer_capture" | "newer_capture_matched" | "newer_capture_undetermined" | "chain_unread"} NoticeState */
/**
 * R29: each state's sentence (`VERSION_NOTICE_STATES`).
 * @typedef {object} NoticeStates
 * @property {string} no_newer_capture
 * @property {string} newer_capture_matched
 * @property {string} newer_capture_undetermined
 * @property {string} chain_unread
 */
/** R31: the five grades. @typedef {"A" | "B" | "C" | "NOT_FOUND" | "UNDETERMINED"} GradeName */
/** R31: what a grade means for the referenced part. @typedef {"unaffected" | "affected" | "undetermined"} Affects */
/** R31: one grade's meaning and its sentence. @typedef {{affects: Affects, says: string}} GradeRow */
/**
 * R31: the grades, by name (`VERSION_NOTICE_GRADES`).
 * @typedef {object} NoticeGrades
 * @property {GradeRow} A
 * @property {GradeRow} B
 * @property {GradeRow} C
 * @property {GradeRow} NOT_FOUND
 * @property {GradeRow} UNDETERMINED
 */
/** R60: how far a reading not held whole had got: the units read through, of the total (null where none states it). @typedef {{through: number, total: number | null}} Searched */
/** The counters of a reading's text index (extraction R36), as `searchedOf` reads them. @typedef {{readonly written?: number | null, readonly offered?: number | null}} UnitCounts */
/** A cell's address as the reader writes it (`office-readers` R30's `source`), copied as given. @typedef {{readonly kind?: string, readonly ref?: string, readonly sheet?: string, readonly cell?: string}} CellSource */
/**
 * Seam (`extraction`, not yet converted): one typed cell as a capture's reading holds it (`office-readers` R30,
 * `odf-reader` R46), the members this module reads.
 * @typedef {{readonly source?: CellSource | null, readonly value?: string | null, readonly type?: string | null,
 *   readonly declared?: string | null, readonly cached?: string | null, readonly formula?: string | null}} CellGiven
 */
/** Seam (`extraction`): a reading's typed cells by sheet name, a sheet's list null where not held (R46, R52). @typedef {{readonly [sheet: string]: (CellGiven | null)[] | null}} SheetCells */
/** R52: one typed cell inside an extent, copied field for field (`office-readers` R30's contract). @typedef {{source: CellSource, value: string | null, type: string | null, declared: string | null, cached: string | null, formula: string | null}} TypedCellAt */
/** R52: why no typed cells are answered. @typedef {"not_a_sheet_extent" | "cells_not_held" | "extent_unreadable"} CellsReason */
/** R52: the typed cells inside a sheet extent, in row then column order, or none with the reason. @typedef {{cells: TypedCellAt[]} | {cells: null, reason: CellsReason, why: string}} CellsAt */
/**
 * Seam (`extraction`, not yet converted): one text unit of a capture's reading as `extraction.unitsOf` answers it (its
 * R36; `reading-pipeline` R47), the members this module reads: its extent (canonical JSON, or an extent), its order, its
 * text, its human form, whether it was cut at the per-unit cap, the kind of part it names (R58), and, for a sheet block,
 * the rows of its lines (R41).
 * @typedef {{extent?: unknown, seq?: number | null, text: string, ref?: string, truncated?: boolean, kind?: string | null,
 *   lineRows?: number[]}} UnitGiven
 */
/**
 * Seam (`extraction`, not yet converted): a page of a capture's text units as `extraction.unitsOf` answers it (its R36,
 * R100): the units, the index's own state (`whole`, `partial`, `none`; absent for one never indexed) and its counters.
 * @typedef {{readonly units?: UnitGiven[], readonly state?: string | null, readonly counts?: UnitCounts | null,
 *   readonly read_through?: number | null, readonly total?: number | null}} UnitsGiven
 */
/** A unit's element address in its canonical form and its chunk number, null for an element that is not a chunk (R46). @typedef {{extent: string | undefined, run: number | null}} RunAddress */
/**
 * A unit as `gradeAcross` and `heldTextAt` read it (`normUnits`): its canonical address and chunk number, cut or not,
 * the kind it names (R58; null where none), and, for an element carried as chunks, `chunked` (`logicalUnits`).
 * @typedef {{readonly extent: string | undefined, readonly run: number | null, readonly truncated: boolean,
 *   readonly kind: string | null, readonly text: string, readonly ref?: string, readonly seq?: number | null,
 *   readonly lineRows?: number[], readonly chunked?: boolean}} HeldUnit
 */
/** A capture's units as held (`normUnits`): in `seq` order, with the index's state and counters. @typedef {{units: HeldUnit[], state: string | null, counts: UnitCounts | null, read_through: number | null, total: number | null}} HeldUnits */
/** A capture's held units with its reading's typed cells (R46's sheet arm), as `./index.mjs` holds them for one read. @typedef {HeldUnits & {cells?: SheetCells | null}} HeldText */
/** R47, R55: what `memo` carries for one read: each capture's held text by its sha, and each passage's part kind (R58) under its own key. @typedef {Map<string, HeldText | string | null>} NoticeMemo */
/** R46, R61: why no text is held at an extent. @typedef {"cell_not_held" | "cell_value_undetermined" | "cited_text_partial" | "cited_text_not_held" | "cited_text_truncated"} HeldTextReason */
/** R46, R61: the text held whole at an extent with its canonical extent, or none with the reason. @typedef {{text: string, extent: string | undefined, reason?: undefined, why?: undefined} | {text: null, reason: HeldTextReason, why: string}} HeldPassage */
/** R47's row (R45's read contract): the columns a caller read from `content`, `extent` as stored. @typedef {{content_id: string, capture_sha: string, bundle_id: string, extent_kind: string, extent: string, ref: string, cited_as: string}} NoticeRow */
/** What `gradeAcross` reads of a row: how it is cited (R4) and its human form. @typedef {{readonly cited_as?: unknown, readonly ref?: string}} GradedRow */
/** R31: where the passage was found in the newer capture: the extent and its human form. @typedef {{extent: Extent | null, ref: string | undefined}} FoundAt */
/** R31: one candidate's grade: its meaning, its reason and sentence, where found (A, B, C) and the word-multiset Dice (C, NOT_FOUND). @typedef {{grade: GradeName, affects: Affects, reason: string, why: string, found_at: FoundAt | null, similarity: number | null}} Grade */
/**
 * R30, R31, R55: one candidate, the shape R47's `candidates` and R55's answer share: the extent test asked of capture
 * `capture_sha` (nothing minted) and the grade read from both captures' units.
 * @typedef {object} Candidate
 * @property {string} capture_sha
 * @property {Extent | null} extent the passage's extent where it holds in that capture
 * @property {boolean} matched
 * @property {string} reason
 * @property {string} why
 * @property {string | null} existing_content_id a row already minted at that extent of that capture
 * @property {GradeName} grade
 * @property {Affects} affects
 * @property {string} grade_reason
 * @property {string} grade_why
 * @property {FoundAt | null} found_at
 * @property {number | null} similarity
 * @property {Searched} [searched]
 * @property {true} candidate_only
 * @property {"not_established"} identity
 * @property {string} says
 */
/** R47: a candidate in a newer capture on the passage's own chain, with that capture's bundle and first retrieval. @typedef {Candidate & {bundle_id: string, first_retrieved: string}} NewerCandidate */
/** R29: the newest capture a version chain holds after the passage's. @typedef {{capture_sha: string, bundle_id: string, first_retrieved: string}} NewestCapture */
/** R29: one version chain as read for the viewer, or not read and why. @typedef {{address_norm: string, read: false, reason: string, why: string} | {address_norm: string, read: true, versions: number, position: number, newer_count: number, newest: NewestCapture | null}} ChainRead */
/**
 * R47: the notice for one row (R29–R31, R58).
 * @typedef {object} RowNotice
 * @property {string} content_id
 * @property {string} capture_sha
 * @property {string} bundle_id
 * @property {string} extent_kind
 * @property {string} ref the row's human form, its part's kind beside it (R58)
 * @property {string | null} part_kind
 * @property {NoticeState} state
 * @property {boolean | null} newer
 * @property {boolean} chain_read
 * @property {Affects | null} affects
 * @property {ChainRead[]} chains
 * @property {number} addresses_asked
 * @property {boolean} addresses_truncated
 * @property {NewerCandidate[]} candidates
 * @property {string | null} says
 * @property {string | null} why
 */
/** R29–R31: `passageNotice`'s answer, R47's notice with the vocabulary it travels with. @typedef {RowNotice & {ok: true, states: NoticeStates, grades: NoticeGrades, wrote: false, proposal_only: true, visible_to: string}} PassageNotice */
/** R29, R38: C-80.3, an absent or invisible passage. @typedef {{ok: false, reason: "VERSION_NOTICE_NO_CONTENT", code: "VERSION_NOTICE_NO_CONTENT", check: string, translation: string, detail: string, content: string}} NoticeRefusal */

/** The members of `v` when it is a truthy object, a list included (`v && typeof v === "object"`), else null.
 *  @param {unknown} v @returns {Members | null} */
const membersOf = (v) => (v && typeof v === "object" ? /** @type {Members} an object read member by member, each member as given (R31: judged here) */ (v) : null);
/** Whether `v` is a list. Stated `boolean`, so it narrows nothing. @param {unknown} v @returns {boolean} */
const isList = (v) => Array.isArray(v);
/** A list's entries, or null for anything that is not a list (`Array.isArray`). @param {unknown} v @returns {readonly unknown[] | null} */
const listOf = (v) => (isList(v) ? /** @type {readonly unknown[]} a list read entry by entry, each entry as given */ (v) : null);
/** The members of a plain object (truthy, an object, not a list), else null. @param {unknown} v @returns {Members | null} */
const objOf = (v) => (isList(v) ? null : membersOf(v));

/** R29: at most this many addresses one capture is asked about; past it the rest are not asked, and the answer says so.
 *  @type {number} */
export const VERSION_NOTICE_ADDRESSES_MAX = 20;

/** The four states, with the sentence a member reads (PL-17: the vocabulary travels with the answer).
 *  @type {Readonly<NoticeStates>} */
export const VERSION_NOTICE_STATES = Object.freeze({
  no_newer_capture: word("content.no_newer_capture"),
  newer_capture_matched: localize("content.notice.newer_capture_matched", "a newer version of this document exists, and a passage at the same extent is in it. That is a candidate, never the same passage: whether your citation should move is yours to decide, and only your act can move it"),
  newer_capture_undetermined: localize("content.notice.newer_capture_undetermined", "a newer version of this document exists; whether your passage survives into it is UNDETERMINED. Nothing has moved — look at the newer version and decide"),
  chain_unread: localize("content.notice.chain_unread", "whether a newer version of this document exists is UNDETERMINED: the record could not read its version chain, so this is not a statement that there is none"),
});

/** The five grades, what each means for the referenced part, and the sentence a member reads.
 *  @type {Readonly<NoticeGrades>} */
export const VERSION_NOTICE_GRADES = Object.freeze({
  A: { affects: "unaffected", says: word("content.says.passage_text_byte") },
  B: { affects: "unaffected", says: word("content.says.passage_text_byte_identical") },
  C: { affects: "affected", says: word("content.says.text_similar_passage") },
  NOT_FOUND: { affects: "affected",
    says: word("content.says.newer_version_text") },
  UNDETERMINED: { affects: "undetermined",
    says: word("content.says.change_touches_passage") },
});

/** Word-multiset Dice at or above which differing text is C rather than NOT_FOUND. It only separates two AFFECTED
 *  grades, so it cannot move whether anyone is notified; 0.7 is provisional.
 *  @type {number} */
export const VERSION_NOTICE_SIMILAR = 0.7;

/** Does the record HOLD the bound this extent is tested against, in this capture's context? Null when it does, or the
 *  sentence naming what is not held. A checker pass is evidence only where this says the figure was held.
 *  @param {Extent} extent
 *  @param {ExtentContextGiven} ctx the capture's context
 *  @param {(extent: Extent, ctx: ExtentContextGiven) => Undetermined | null} pdfPageBoxUndetermined `./extent.mjs`' own
 *  @returns {string | null} */
export function extentBoundUnheld(extent, ctx, pdfPageBoxUndetermined) {
  /** @type {Members} */
  const c = (ctx && membersOf(ctx.container)) || {};
  /** @param {unknown} v @returns {boolean} */
  const has = (v) => { const l = listOf(v); return !!l && l.length > 0; };
  switch (extent.kind) {
    case "pdf-page":
      if (!Number.isInteger(ctx.pageCount)) return word("content.text.record_holds_page");
      /* D-374: a rect is bounded by its page's box too, so a pass is evidence about the rect only where that box was held. */
      return pdfPageBoxUndetermined(extent, ctx)
        ? word("content.text.record_holds_box") : null;
    case "doc-para":
      return Number.isInteger(c.paragraphs) ? null : word("content.text.record_holds_paragraph");
    /* A list bounds a sheet, slide or table; a cell or shape inside it is bounded only by its grid or shape count
       (`containerBoundUndetermined`, R8's levels), so a pass with that figure unheld is no evidence (R30). */
    case "sheet-cell": case "sheet-range":
      return !has(c.sheets) ? word("content.text.record_holds_sheet")
        : innerUnheld(extent, ctx, "sheet_grid", word("content.inner_unheld.record_holds_row"));
    case "slide-shape":
      return !has(c.slides) ? word("content.text.record_holds_slide")
        : innerUnheld(extent, ctx, "shape_count", word("content.inner_unheld.record_holds_shape"));
    case "doc-table":
      return !Array.isArray(c.tables) ? word("content.text.record_holds_table")
        : innerUnheld(extent, ctx, "table_grid", word("content.inner_unheld.record_holds_row_column"));
    case "image":
      return Number.isInteger(extent.page)
        ? (Number.isInteger(ctx.pageCount) ? null : word("content.text.record_holds_page"))
        : (Array.isArray(c.images) ? null : word("content.text.record_holds_image"));
    default:
      return word("content.text.read_bound_extent", { kind: String(String(extent.kind).slice(0, 40)) });
  }
}

/** @param {Extent} extent @param {ExtentContextGiven} ctx @param {UndeterminedLevel} level @param {string} sentence @returns {string | null} */
function innerUnheld(extent, ctx, level, sentence) {
  const u = containerBoundUndetermined(extent, ctx);
  return u && u.level === level ? sentence : null;
}

/** @typedef {{bag: Map<string, number>, n: number}} WordBag a text's words, each with its count, and the count of all */
/** @param {unknown} text @returns {WordBag} */
function bagOf(text) {
  const bag = new Map(/** @type {[string, number][]} */ ([]));
  for (const w of String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []) bag.set(w, (bag.get(w) || 0) + 1);
  let n = 0;
  for (const v of bag.values()) n += v;
  return { bag, n };
}

/** @param {WordBag} a @param {WordBag} b @returns {number} */
function dice(a, b) {
  if (!a.n || !b.n) return 0;
  let shared = 0;
  const [small, big] = a.bag.size <= b.bag.size ? [a.bag, b.bag] : [b.bag, a.bag];
  for (const [w, c] of small) shared += Math.min(c, big.get(w) || 0);
  return (2 * shared) / (a.n + b.n);
}

/** @param {string | null} s @returns {string} */
const said = (s) => s || "never recorded";

/** A unit's element address and its chunk number (R46; `reading-pipeline` R47): an element over the unit cap is carried as
 *  consecutive units of one extent with `run` 0, 1, ..., and `canonicalExtent` keeps `run` for a paragraph only, so the
 *  address is taken with the run removed and the run kept beside it. `extent` is an extent or its canonical JSON; the
 *  address is its canonical form, `run` null for an element that is not a chunk. Pure.
 *  @param {unknown} extent
 *  @returns {RunAddress} */
export function splitRun(extent) {
  /** @type {unknown} */
  let e = extent;
  if (typeof e === "string") { try { e = JSON.parse(e); } catch { e = null; } }
  /* an extent held as a string with no run is already its address, as stated */
  if (typeof extent === "string" && !Number.isInteger(objOf(e)?.run)) return { extent, run: null };
  const fields = objOf(e);
  if (!fields) return { extent: canonicalExtent(extent), run: null };
  const { run, ...rest } = fields;
  return { extent: canonicalExtent(rest), run: typeof run === "number" && Number.isInteger(run) && run >= 0 ? run : null };
}

/** A capture's units as `gradeAcross` and `heldTextAt` read them (extraction R36, answered by the caller's pages): each
 *  unit's element address in its canonical form with its chunk number beside it, in `seq` order (a unit with no `seq`
 *  keeps its place), the kind it names (R58; null where it names none) and a missing answer as none held. Carries the
 *  index's own `state` and the counters `searchedOf` reads. Pure.
 *  @param {UnitsGiven | null | undefined} u `extraction.unitsOf`'s answer
 *  @returns {HeldUnits} */
export function normUnits(u) {
  const list = u && Array.isArray(u.units) ? u.units.filter((x) => x && typeof x === "object") : [];
  /** @param {UnitGiven} x @returns {number} */
  const seq = (x) => (typeof x.seq === "number" && Number.isFinite(x.seq) ? x.seq : Infinity);
  return { units: list.map((x, i) => ({ x, i })).sort((a, b) => (seq(a.x) - seq(b.x)) || (a.i - b.i))
             .map(({ x }) => { const at = splitRun(x.extent);   /* `splitRun` answers `{extent, run}` */
               return { ...x, extent: at.extent, run: at.run, truncated: !!x.truncated, kind: typeof x.kind === "string" ? x.kind : null }; }),
           state: u ? u.state ?? null : null,
           counts: u && u.counts && typeof u.counts === "object" && !Array.isArray(u.counts) ? u.counts : null,
           read_through: u && typeof u.read_through === "number" && Number.isInteger(u.read_through) ? u.read_through : null,
           total: u && typeof u.total === "number" && Number.isInteger(u.total) ? u.total : null };
}

/** R60: how far a reading not held whole had got, `{through, total}` from its job row's counters as extraction answers
 *  them (`read_through` and `total` of the index, else its written and offered counts; `total` null where none states
 *  it), or null for a reading that is whole and for one never indexed (nothing was read, so nothing was searched so far).
 *  @param {HeldUnits | null | undefined} held
 *  @returns {Searched | null} */
export function searchedOf(held) {
  if (!held || held.state === "whole") return null;
  if (held.state == null && !held.counts && !(held.units && held.units.length)) return null;
  /** @param {unknown} v @returns {number | null} */
  const n = (v) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);
  /** @type {UnitCounts} */
  const c = held.counts || {};
  return { through: n(held.read_through) ?? n(c.written) ?? (held.units ? held.units.length : 0), total: n(held.total) ?? n(c.offered) };
}

/** R58: the kind of the unit stored at exactly `extent` (an element carried as chunks: its first chunk's), or null where the unit names none or none is held
 *  there. `body` is a kind a unit names; a unit that names none is never read as `body`. Pure.
 *  @param {HeldUnits} held
 *  @param {Extent | null | undefined} extent
 *  @returns {string | null} */
export function kindAt(held, extent) {
  if (!extent || extent.kind === "document" || extent.kind === "pdf-page" || extent.kind === "image") return null;
  const at = splitRun(extent);
  const u = held.units.find((x) => x.extent === at.extent && (at.run === null ? x.run === null || x.run === 0 : x.run === at.run));
  return u && typeof u.kind === "string" ? u.kind : null;
}

const LOGICAL = new WeakMap(/** @type {[readonly HeldUnit[], HeldUnit[]][]} */ ([]));
/** An element carried as consecutive chunks (`run` 0, 1, ...) as ONE unit: its chunks' text in order, joined with nothing
 *  (a seam's overlap is a field beside a chunk and never in its text, so it is counted once), `truncated` where a chunk is
 *  or the run does not start at 0, has a gap, or is one chunk alone (an element is chunked only past the cap, into two at least). Any other unit as itself. Memoised on the units list. Pure.
 *  @param {HeldUnits} held
 *  @returns {HeldUnit[]} */
export function logicalUnits(held) {
  const units = held.units;
  const had = LOGICAL.get(units);
  if (had) return had;
  /** @type {HeldUnit[]} */
  const out = [];
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (!u) continue;   /* `i` is inside the list: the guard restates that */
    if (u.run === null || u.run === undefined) { out.push(u); continue; }
    /** @type {HeldUnit[]} */
    const group = [];
    /* `g` is `units[j]` while `j` is inside the list (a held unit is an object) */
    for (let j = i, want = u.run, g = units[j]; g && g.extent === u.extent && g.run === want; j++, want++, g = units[j]) group.push(g);
    out.push({ ...u, run: null, chunked: true, text: group.map((g) => g.text).join(""), truncated: u.run !== 0 || group.length < 2 || group.some((g) => g.truncated) });
    i += group.length - 1;
  }
  LOGICAL.set(units, out);
  return out;
}

/** The unit holding the passage at exactly `extent`: for a paragraph named with its run, that chunk; otherwise the
 *  element whole (a run of chunks as one, `logicalUnits`). Undefined where none is held.
 *  @param {Extent} extent @param {HeldUnits} held @returns {HeldUnit | undefined} */
function unitAt(extent, held) {
  const at = splitRun(extent);
  return at.run !== null && extent.kind === "doc-para"
    ? held.units.find((x) => x.extent === at.extent && x.run === at.run)
    : logicalUnits(held).find((x) => x.extent === at.extent);
}

/** Each unit's text with the header its sheet block repeats at its head dropped (R41; the block's `lineRows` naming the
 *  sheet's first row a second time), aligned with `units`: `null` where only the repeated line was there. The first block of
 *  a sheet keeps its header. A line a record's quoted line break adds carries the record's row and is kept: only a block's
 *  first line can repeat. Pure.
 *  @param {readonly HeldUnit[]} units @returns {(string | null)[]} */
function headsDropped(units) {
  const first = new Map(/** @type {[string, number | undefined][]} */ ([]));
  return units.map((u) => {
    /** @type {string | null} */
    let text = u.text;
    if (Array.isArray(u.lineRows) && u.lineRows.length) {
      const e = membersOf(safeParse(u.extent));
      const sheet = e && (e.kind === "sheet-range" || e.kind === "sheet-cell") && typeof e.sheet === "string" ? e.sheet : null;
      if (sheet !== null) {
        if (!first.has(sheet)) first.set(sheet, u.lineRows[0]);
        else if (u.lineRows[0] === first.get(sheet)) { const cut = u.text.indexOf("\n"); text = cut < 0 ? null : u.text.slice(cut + 1); }
      }
    }
    return text;
  });
}

/** A document's units as the file's text, once each, in `seq` order joined by a line feed (R46, R61): the chunks of one
 *  element joined with nothing, and a sheet block's repeated first line dropped (`headsDropped`), so the text of a CSV, an
 *  xlsx or an ods sheet is the file's lines once each. Pure.
 *  @param {readonly HeldUnit[]} units @returns {string} */
function documentText(units) {
  const texts = headsDropped(units);
  /** @type {HeldUnit | null} */
  let prev = null;
  let out = "";
  units.forEach((u, i) => {
    const text = texts[i];
    if (text === null || text === undefined) return;   /* `texts` is aligned with `units`: `undefined` restates that */
    const joined = u.run !== null && u.run > 0 && prev && prev.extent === u.extent && prev.run === u.run - 1;
    out += (prev === null ? "" : joined ? "" : "\n") + text;
    prev = u;
  });
  return out;
}
/** @param {unknown} s @returns {unknown} */
const safeParse = (s) => { try { return JSON.parse(String(s)); } catch { return null; } };   /* `JSON.parse` reads its argument as `String` does */

/** THE TEXT THE RECORD HOLDS WHOLE AT EXACTLY `extent` of one capture (R31's cited passage, R46's `passageText`), from
 *  its held units `normUnits` answers, in `seq` order: for a `document` extent the units' lines once each (`documentText`),
 *  only when the index reads `whole` and no unit is cut at the per-unit cap; otherwise the one element whose canonical
 *  extent is `extent`'s (the chunks of an element over the cap as one), only when it is not cut, and, for an element carried
 *  as chunks, only when the index reads `whole` (a partial index may lack its last chunk). Returns `{text, extent}` (the
 *  canonical extent), or `{text: null, reason, why}` naming what is not held. ONE rule (R61), so a passage graded across
 *  versions and a passage's text read by a later module are the same text. Pure.
 *  @param {Extent} extent the passage's extent
 *  @param {HeldText} held the capture's held text (`normUnits`, with its typed cells)
 *  @returns {HeldPassage} */
export function heldTextAt(extent, held) {
  /* R46's sheet arm: where the capture's reading holds typed cells for the extent's sheet, a cell's text is its stored
     value and a range's the values of the cells inside it, one per line (R52's reading); a cell not held is no text. */
  if ((extent.kind === "sheet-cell" || extent.kind === "sheet-range") && held.cells) {
    const got = typedCellsAt(extent, held.cells);
    if (got.cells) {
      if (extent.kind === "sheet-cell" && !got.cells.length)
        return { text: null, reason: "cell_not_held", why: word("content.why.reading_holds_value", { extent: String(describeExtent(extent)) }) };
      if (got.cells.some((c) => typeof c.value !== "string"))
        return { text: null, reason: "cell_value_undetermined", why: word("content.why.cell_inside_held", { extent: String(describeExtent(extent)) }) };
      return { text: got.cells.map((c) => c.value).join("\n"), extent: canonicalExtent(extent) };
    }
  }
  if (extent.kind === "document") {
    if (held.state !== "whole" || !held.units.length || held.units.some((u) => u.truncated))
      return { text: null, reason: "cited_text_partial", why: word("content.why.citation_whole_document_record", { state: String(said(held.state)) }) };
    return { text: documentText(held.units), extent: canonicalExtent(extent) };
  }
  const at = canonicalExtent(extent);
  const u = unitAt(extent, held);
  if (!u || (u.chunked && held.state !== "whole"))
    return { text: null, reason: "cited_text_not_held", why: word("content.why.record_holds_text", { extent: String(describeExtent(extent)) }) };
  if (u.truncated)
    return { text: null, reason: "cited_text_truncated", why: localize("content.notice.cited_passage_held_only", "the cited passage's text is held only to the per-unit cap, so the whole passage is not held") };
  /* a sheet block cited by its own range reads from the range's first row (R22): the header it repeats at its head is the
     first block's, not part of the cited rows (`documentText` drops it the same way) */
  const i = held.units.indexOf(u);
  const text = i < 0 ? u.text : headsDropped(held.units)[i];
  if (text === null || text === undefined)   /* `headsDropped` is aligned with the units: `undefined` restates that */
    return { text: null, reason: "cited_text_not_held", why: word("content.why.record_holds_text", { extent: String(describeExtent(extent)) }) };
  return { text, extent: at };
}

/** The grid box a `sheet-cell` or `sheet-range` extent names, `{r0, c0, r1, c1}` 1-based with the corners ordered (the
 *  range spelled bottom-right first names the same cells), or null when the extent names no readable cell or range. Pure.
 *  @param {unknown} extent
 *  @returns {CellBox | null} */
export function extentBox(extent) {
  /** @type {Members} */
  const e = membersOf(extent) || {};
  if (e.kind === "sheet-cell") { const p = a1ToRowCol(e.cell); return p && { r0: p.row, c0: p.col, r1: p.row, c1: p.col }; }
  return e.kind === "sheet-range" ? rangeCorners(e.range) : null;
}

/** R52's rule, pure: the typed cells (`office-readers` R30, `odf-reader` R46) a reading holds inside a `sheet-cell` or
 *  `sheet-range` extent, from `sheetCells` (`{<sheet name>: cells list | null}`), each `{source, value, type, declared,
 *  cached, formula}` copied field for field, in row then column order. Returns `{cells}` (a held sheet with no cell in
 *  the extent is a measured empty list), or `{cells: null, reason, why}`: another extent kind, or no typed cells held
 *  for that sheet, never an empty list for what was not read. Recalculates nothing.
 *  @param {unknown} extent
 *  @param {SheetCells | null | undefined} sheetCells
 *  @returns {CellsAt} */
export function typedCellsAt(extent, sheetCells) {
  /** @type {Members} */
  const e = membersOf(extent) || {};
  if (e.kind !== "sheet-cell" && e.kind !== "sheet-range")
    return { cells: null, reason: "not_a_sheet_extent",
             why: word("content.why.extent_names_cells", { kind: String(String(e.kind).slice(0, 40)) }) };
  const sheet = typeof e.sheet === "string" ? e.sheet.trim() : "";
  /* the sheet's own entry (`hasOwnProperty`) */
  const own = sheetCells && typeof sheetCells === "object" ? Object.entries(sheetCells).find(([name]) => name === sheet) : undefined;
  const list = own ? own[1] : null;
  if (!Array.isArray(list))
    return { cells: null, reason: "cells_not_held",
             why: word("content.why.capture_reading_holds", { sheet: String(sheet.slice(0, 40)) }) };
  const box = extentBox(e);
  if (!box) return { cells: null, reason: "extent_unreadable", why: word("content.why.extent_cell_range") };
  /** @type {{at: CellAt, cell: TypedCellAt}[]} */
  const inside = [];
  for (const c of list) {
    const at = c && c.source && typeof c.source.cell === "string" ? a1ToRowCol(c.source.cell) : null;
    if (!c || !at || at.row < box.r0 || at.row > box.r1 || at.col < box.c0 || at.col > box.c1) continue;
    inside.push({ at, cell: { source: { ...c.source }, value: c.value ?? null, type: c.type ?? null,
                              declared: c.declared ?? null, cached: c.cached ?? null, formula: c.formula ?? null } });
  }
  inside.sort((a, b) => (a.at.row - b.at.row) || (a.at.col - b.at.col));
  return { cells: inside.map((x) => x.cell) };
}

/** THE GRADE for one cited passage (`row`: its `cited_as`, `ref`) against one newer capture, from the two captures'
 *  held units `{units: [{extent (canonical JSON), ref, text, truncated}], state}` where `state` is the text index's
 *  own (`whole`, `partial`, `none`, or null for never indexed; extraction R36). Returns
 *  `{grade, affects, reason, why, found_at, similarity}`. Pure.
 *  @param {GradedRow} row the passage's row (R47's)
 *  @param {Extent | null} extent the passage's extent, as its row stores it (R45)
 *  @param {HeldText} older the passage's capture's held text
 *  @param {HeldText} newer the newer capture's held text
 *  @returns {Grade} */
export function gradeAcross(row, extent, older, newer) {
  const G = VERSION_NOTICE_GRADES;
  /** @param {GradeName} grade @param {string} reason @param {string} why @param {FoundAt | null} [found_at] @param {number | null} [similarity] @returns {Grade} */
  const out = (grade, reason, why, found_at = null, similarity = null) =>
    ({ grade, affects: G[grade].affects, reason, why, found_at, similarity });
  /** @param {string} reason @param {string} why @returns {Grade} */
  const U = (reason, why) => out("UNDETERMINED", reason, why);
  /* a unit's extent is its canonical form, read back as the extent it is (R2: this module's reading of extents) */
  /** @param {unknown} s @returns {Extent | null} */
  const safeJson = (s) => { try { return s == null ? null : /** @type {Extent | null} a canonical extent, as written */ (JSON.parse(String(s))); } catch { return null; } };
  if (!extent || typeof extent !== "object" || typeof extent.kind !== "string")
    return U("extent_unreadable", localize("content.notice.cited_extent_unreadable", "the cited passage's extent could not be read back from its row"));
  if (row.cited_as === "bytes")
    return U("cited_as_bytes", localize("content.notice.image_cited_as_bytes", "the passage is an image cited as its bytes, and the record holds no per-part digest of the newer capture to compare it with"));
  /* A sheet passage is compared in ONE form on both sides: its typed cells (R46's sheet arm) where both captures' readings
     hold them for its sheet, else the indexed units, so cell values never meet a unit's tab-joined rows. */
  if (extent.kind === "sheet-cell" || extent.kind === "sheet-range") {
    const both = typedCellsAt(extent, older.cells).cells && typedCellsAt(extent, newer.cells).cells;
    if (both) {
      const was = heldTextAt(extent, older), now = heldTextAt(extent, newer);
      if (was.text == null) return U(was.reason, localize("content.notice.why_so_there_is_nothing", "{why}, so there is nothing to compare", { why: String(was.why) }));
      if (now.reason === "cell_not_held")
        return out("NOT_FOUND", "text_not_found", word("content.out.newer_version_typed", { extent: String(describeExtent(extent)) }));
      if (now.text == null) return U(now.reason, localize("content.notice.in_the_newer_version_why", "in the newer version {why}", { why: String(now.why) }));
      if (now.text === was.text)
        return out("A", "identical_at_extent", word("content.out.cells_hold_byte", { extent: String(describeExtent(extent)) }), { extent, ref: row.ref });
      const sim = dice(bagOf(was.text), bagOf(now.text));
      const r = Math.round(sim * 1000) / 1000;
      return sim >= VERSION_NOTICE_SIMILAR
        ? out("C", "similar_text", word("content.out.cells_changed_word", { extent: String(describeExtent(extent)), r: String(r) }),
              { extent, ref: row.ref }, r)
        : out("NOT_FOUND", "text_not_found", word("content.out.cells_changed_past", { extent: String(describeExtent(extent)), version_notice_similar: String(VERSION_NOTICE_SIMILAR), r: String(r) }), null, r);
    }
    older = { ...older, cells: null };
    newer = { ...newer, cells: null };
  }
  const whole = extent.kind === "document";
  const cited = heldTextAt(extent, older);
  if (cited.text == null) return U(cited.reason, localize("content.notice.why_so_there_is_nothing_2", "{why}, so there is nothing to compare", { why: String(cited.why) }));
  /** @param {HeldUnit} x @returns {FoundAt} */
  const found = (x) => ({ extent: safeJson(x.extent), ref: x.ref });
  if (whole) {
    const complete = newer.state === "whole" && newer.units.length && !newer.units.some((u) => u.truncated);
    if (!complete)
      return U(newer.units.length ? "newer_text_partial" : "newer_text_not_held",
        localize("content.notice.the_record_does_not_hold", "the record does not hold the newer version's text whole (its index reads {said})", { said: String(said(newer.state)) }));
    const same = newer.units.length === older.units.length
      && newer.units.every((u, i) => u.extent === older.units[i]?.extent && u.run === older.units[i]?.run && u.text === older.units[i]?.text);   /* the lists are one length: `?.` restates that */
    if (same) return out("A", "identical_at_extent", localize("content.notice.every_unit_identical", "every unit of the newer version's text is byte-identical at the same position"), { extent, ref: row.ref });
    const text = documentText(newer.units);
    if (text === cited.text) return out("B", "identical_elsewhere", localize("content.notice.newer_text_divided", "the newer version's text is byte-identical, divided into different units"), { extent, ref: row.ref });
    const sim = dice(bagOf(cited.text), bagOf(text));
    const r = Math.round(sim * 1000) / 1000;
    return sim >= VERSION_NOTICE_SIMILAR
      ? out("C", "similar_text", word("content.out.document_text_changed", { r: String(r) }), { extent, ref: row.ref }, r)
      : out("NOT_FOUND", "text_not_found", word("content.out.document_text_changed_past", { version_notice_similar: String(VERSION_NOTICE_SIMILAR), r: String(r) }), null, r);
  }
  /* an element carried as chunks is one passage on both sides (R46) */
  const theirs = logicalUnits(newer);
  const here = unitAt(extent, newer);
  if (here && !here.truncated && here.text === cited.text)
    return out("A", "identical_at_extent", word("content.out.text_byte_identical", { extent: String(describeExtent(extent)) }),
      found(here));
  const moved = theirs.find((x) => !x.truncated && x.text === cited.text);
  if (moved)
    return out("B", "identical_elsewhere", word("content.out.passage_text_byte", { ref: String(moved.ref) }),
      found(moved));
  /* C: the best-scoring unit, the same extent winning a tie so an edited passage that stayed put is named where it stayed. */
  const bag = bagOf(cited.text);
  /** @type {HeldUnit | null} */
  let best = null;
  let bestSim = -1;
  for (const x of here ? [here, ...theirs.filter((y) => y !== here)] : theirs) {
    const s = dice(bag, bagOf(x.text));
    if (s > bestSim) { best = x; bestSim = s; }
  }
  const r = best ? Math.round(bestSim * 1000) / 1000 : null;
  if (best && bestSim >= VERSION_NOTICE_SIMILAR)
    return out("C", "similar_text", word("content.out.text_similar_passage", { r: String(r), ref: String(best.ref) }), found(best), r);
  if (!newer.units.length)
    return U("newer_text_not_held", localize("content.notice.the_record_holds_no_text", "the record holds no text of the newer version (its index reads {said}), so where the passage went cannot be looked for", { said: String(said(newer.state)) }));
  if (newer.state !== "whole")
    return U("newer_text_partial", localize("content.notice.the_newer_versions_text_is", "the newer version's text is held only in part (its index reads {said}), so the passage may be in the part not held", { said: String(said(newer.state)) }));
  if (newer.units.some((x) => x.truncated))
    return U("newer_text_truncated", localize("content.notice.newer_unit_truncated", "a unit of the newer version is held only to the per-unit cap, so the passage may be in the part not held"));
  return out("NOT_FOUND", "text_not_found", word("content.out.newer_version_text_held", { units: String(newer.units.length), r: String(r ?? 0) }), null, r);
}

/** R31's roll-up over the candidates: AFFECTED if any is, else UNDETERMINED if any cannot be told, else UNAFFECTED;
 *  `null` with no newer capture; UNDETERMINED when the chains could not be read (never silence).
 *  @param {string} state the notice's state
 *  @param {readonly {readonly affects: string}[]} candidates
 *  @returns {Affects | null} */
export function affectsOf(state, candidates) {
  if (state === "no_newer_capture") return null;
  if (state === "chain_unread") return "undetermined";
  if (candidates.some((c) => c.affects === "affected")) return "affected";
  if (candidates.some((c) => c.affects === "undetermined")) return "undetermined";
  return "unaffected";
}
