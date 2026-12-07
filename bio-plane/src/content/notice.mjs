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

/** @import { Extent, Ctx, Container, Undetermined } from "./extent-core.mjs" */
/** @import { Chain } from "../textchain.mjs" */
/** A normalized text unit of a capture's reading (`normUnits`): its element address (canonical JSON), chunk number,
 *  text, the kind it names, and the raw fields it carries.
 *  @typedef {{extent: string, run: number | null, text: string, ref: unknown, truncated: boolean, kind: string | null, lineRows?: unknown[], chunked?: boolean}} Unit */
/** A capture's held reading as the notice reads it, with its typed cells where held.
 *  @typedef {{units: Unit[], state: unknown, counts: {readonly [k: string]: unknown} | null, read_through: number | null, total: number | null, cells?: unknown}} Held */
/** A cited passage's content row, as the notice reads it. @typedef {{readonly [k: string]: unknown}} NoticeRow */
/** A word multiset and its size (`bagOf`). @typedef {{bag: Map<string, number>, n: number}} Bag */
/** The grade of a cited passage across versions (`gradeAcross`).
 *  @typedef {{grade: string, affects: unknown, reason: string, why: string, found_at?: FoundAt | null, similarity?: number | null}} Grade */
/** Where a grade found the passage in the newer version: the unit's extent (canonical, or as stored) and its ref. @typedef {{extent: unknown, ref: unknown}} FoundAt */
/** A typed cell as a reading holds it, copied field for field (`typedCellsAt`, R52).
 *  @typedef {{source: {readonly [k: string]: unknown}, value: unknown, type: unknown, declared: unknown, cached: unknown, formula: unknown}} Cell */
/** A cell as `sheetCells` hands it over, before it is copied. @typedef {{source?: {readonly [k: string]: unknown}, value?: unknown, type?: unknown, declared?: unknown, cached?: unknown, formula?: unknown}} RawCell */
/** `typedCellsAt`'s answer: the cells inside the extent, or null with a reason. @typedef {{cells: Cell[]} | {cells: null, reason: string, why: string}} CellsAnswer */
/** `heldTextAt`'s answer: the held text and its canonical extent, or null with a reason. @typedef {{text: string | null, extent?: string | undefined, reason?: string, why?: string}} HeldText */

/** @param {unknown} v @returns {v is {readonly [k: string]: unknown}} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** R29: at most this many addresses one capture is asked about; past it the rest are not asked, and the answer says so. */
export const VERSION_NOTICE_ADDRESSES_MAX = 20;

/** The four states, with the sentence a member reads (PL-17: the vocabulary travels with the answer). */
export const VERSION_NOTICE_STATES = Object.freeze({
  no_newer_capture: word("content.no_newer_capture"),
  newer_capture_matched: localize("content.notice.newer_capture_matched", "a newer version of this document exists, and a passage at the same extent is in it. That is a candidate, never the same passage: whether your citation should move is yours to decide, and only your act can move it"),
  newer_capture_undetermined: localize("content.notice.newer_capture_undetermined", "a newer version of this document exists; whether your passage survives into it is UNDETERMINED. Nothing has moved — look at the newer version and decide"),
  chain_unread: localize("content.notice.chain_unread", "whether a newer version of this document exists is UNDETERMINED: the record could not read its version chain, so this is not a statement that there is none"),
});

/** The five grades, what each means for the referenced part, and the sentence a member reads. */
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
 *  grades, so it cannot move whether anyone is notified; 0.7 is provisional. */
export const VERSION_NOTICE_SIMILAR = 0.7;

/** Does the record HOLD the bound this extent is tested against, in this capture's context? Null when it does, or the
 *  sentence naming what is not held. A checker pass is evidence only where this says the figure was held. */
/** @param {Extent} extent @param {Ctx} ctx @param {(extent: unknown, ctx: Ctx) => Undetermined | null} pdfPageBoxUndetermined @returns {string | null} */
export function extentBoundUnheld(extent, ctx, pdfPageBoxUndetermined) {
  const c = /** @type {Container} */ (ctx && ctx.container && typeof ctx.container === "object" ? ctx.container : {});
  const has = (/** @type {unknown[] | null | undefined} */ v) => Array.isArray(v) && v.length > 0;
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

/** @param {Extent} extent @param {Ctx} ctx @param {string} level @param {string} sentence @returns {string | null} */
function innerUnheld(extent, ctx, level, sentence) {
  const u = containerBoundUndetermined(extent, ctx);
  return u && u.level === level ? sentence : null;
}

/** @param {unknown} text @returns {Bag} */
function bagOf(text) {
  const bag = new Map(/** @type {[string, number][]} */ ([]));
  for (const w of String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []) bag.set(w, (bag.get(w) || 0) + 1);
  let n = 0;
  for (const v of bag.values()) n += v;
  return { bag, n };
}

/** @param {Bag} a @param {Bag} b @returns {number} */
function dice(a, b) {
  if (!a.n || !b.n) return 0;
  let shared = 0;
  const [small, big] = a.bag.size <= b.bag.size ? [a.bag, b.bag] : [b.bag, a.bag];
  for (const [w, c] of small) shared += Math.min(c, big.get(w) || 0);
  return (2 * shared) / (a.n + b.n);
}

/** @param {unknown} s @returns {unknown} */
const said = (s) => s || "never recorded";

/** A unit's element address and its chunk number (R46; `reading-pipeline` R47): an element over the unit cap is carried as
 *  consecutive units of one extent with `run` 0, 1, ..., and `canonicalExtent` keeps `run` for a paragraph only, so the
 *  address is taken with the run removed and the run kept beside it. `extent` is an extent or its canonical JSON; the
 *  address is its canonical form, `run` null for an element that is not a chunk. Pure.
 *  @param {unknown} extent @returns {{extent: unknown, run: number | null}} */
export function splitRun(extent) {
  let e = extent;
  if (typeof e === "string") { try { e = /** @type {unknown} */ (JSON.parse(e)); } catch { e = null; } }
  /* an extent held as a string with no run is already its address, as stated */
  if (typeof extent === "string" && !(isObj(e) && Number.isInteger(e.run))) return { extent, run: null };
  if (!isObj(e)) return { extent: canonicalExtent(extent), run: null };
  const { run, ...rest } = e;
  return { extent: canonicalExtent(rest), run: typeof run === 'number' && Number.isInteger(run) && run >= 0 ? run : null };
}

/** A capture's units as `gradeAcross` and `heldTextAt` read them (extraction R36, answered by the caller's pages): each
 *  unit's element address in its canonical form with its chunk number beside it, in `seq` order (a unit with no `seq`
 *  keeps its place), the kind it names (R58; null where it names none) and a missing answer as none held. Carries the
 *  index's own `state` and the counters `searchedOf` reads. Pure.
 *  @param {{readonly units?: readonly unknown[], readonly state?: unknown, readonly counts?: unknown, readonly read_through?: unknown, readonly total?: unknown} | null | undefined} u @returns {Held} */
export function normUnits(u) {
  /* Whether the units are a list is asked apart from narrowing them, so they keep their stated kind. */
  const raw = u ? u.units : undefined, listed = Boolean(Array.isArray(raw));
  const list = listed && raw !== undefined ? /** @type {Array<{readonly [k: string]: unknown}>} */ (raw.filter((/** @type {unknown} */ x) => x && typeof x === "object")) : [];
  const seq = (/** @type {{readonly [k: string]: unknown}} */ x) => (typeof x.seq === 'number' && Number.isFinite(x.seq) ? x.seq : Infinity);
  return { units: /** @type {Unit[]} */ (/** @type {unknown} */ (list.map((x, i) => ({ x, i })).sort((a, b) => (seq(a.x) - seq(b.x)) || (a.i - b.i))
             .map(({ x }) => ({ ...x, ...splitRun(x.extent), truncated: !!x.truncated, kind: typeof x.kind === "string" ? x.kind : null })))),
           state: u ? u.state ?? null : null,
           counts: u && isObj(u.counts) ? u.counts : null,
           read_through: u && typeof u.read_through === 'number' && Number.isInteger(u.read_through) ? u.read_through : null,
           total: u && typeof u.total === 'number' && Number.isInteger(u.total) ? u.total : null };
}

/** R60: how far a reading not held whole had got, `{through, total}` from its job row's counters as extraction answers
 *  them (`read_through` and `total` of the index, else its written and offered counts; `total` null where none states
 *  it), or null for a reading that is whole and for one never indexed (nothing was read, so nothing was searched so far). */
/** @param {Held | null | undefined} held @returns {{through: number, total: number | null} | null} */
export function searchedOf(held) {
  if (!held || held.state === "whole") return null;
  if (held.state == null && !held.counts && !(held.units && held.units.length)) return null;
  const n = (/** @type {unknown} */ v) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null);
  const c = /** @type {{readonly [k: string]: unknown}} */ (held.counts || {});
  return { through: n(held.read_through) ?? n(c.written) ?? (held.units ? held.units.length : 0), total: n(held.total) ?? n(c.offered) };
}

/** R58: the kind of the unit stored at exactly `extent` (an element carried as chunks: its first chunk's), or null where the unit names none or none is held
 *  there. `body` is a kind a unit names; a unit that names none is never read as `body`. Pure.
 *  @param {Held} held @param {Extent | null} extent @returns {string | null} */
export function kindAt(held, extent) {
  if (!extent || extent.kind === "document" || extent.kind === "pdf-page" || extent.kind === "image") return null;
  const at = splitRun(extent);
  const u = held.units.find((x) => x.extent === at.extent && (at.run === null ? x.run === null || x.run === 0 : x.run === at.run));
  return u && typeof u.kind === "string" ? u.kind : null;
}

/** @type {WeakMap<Unit[], Unit[]>} */
const LOGICAL = new WeakMap();
/** An element carried as consecutive chunks (`run` 0, 1, ...) as ONE unit: its chunks' text in order, joined with nothing
 *  (a seam's overlap is a field beside a chunk and never in its text, so it is counted once), `truncated` where a chunk is
 *  or the run does not start at 0, has a gap, or is one chunk alone (an element is chunked only past the cap, into two at least). Any other unit as itself. Memoised on the units list. Pure.
 *  @param {Held} held @returns {Unit[]} */
export function logicalUnits(held) {
  const units = held.units;
  const had = LOGICAL.get(units);
  if (had) return had;
  /** @type {Unit[]} */
  const out = [];
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u === undefined) continue;
    if (u.run === null || u.run === undefined) { out.push(u); continue; }
    /** @type {Unit[]} */
    const group = [];
    for (let j = i, want = u.run; j < units.length; j++, want++) {
      const g = units[j];
      if (g === undefined || g.extent !== u.extent || g.run !== want) break;
      group.push(g);
    }
    out.push({ ...u, run: null, chunked: true, text: group.map((g) => g.text).join(""), truncated: u.run !== 0 || group.length < 2 || group.some((g) => g.truncated) });
    i += group.length - 1;
  }
  LOGICAL.set(units, out);
  return out;
}

/** The unit holding the passage at exactly `extent`: for a paragraph named with its run, that chunk; otherwise the
 *  element whole (a run of chunks as one, `logicalUnits`). Undefined where none is held.
 *  @param {Extent} extent @param {Held} held @returns {Unit | undefined} */
function unitAt(extent, held) {
  const at = splitRun(extent);
  return at.run !== null && extent.kind === "doc-para"
    ? held.units.find((x) => x.extent === at.extent && x.run === at.run)
    : logicalUnits(held).find((x) => x.extent === at.extent);
}

/** Each unit's text with the header its sheet block repeats at its head dropped (R41; the block's `lineRows` naming the
 *  sheet's first row a second time), aligned with `units`: `null` where only the repeated line was there. The first block of
 *  a sheet keeps its header. A line a record's quoted line break adds carries the record's row and is kept: only a block's
 *  first line can repeat. Pure. */
/** @param {Unit[]} units @returns {Array<string | null>} */
function headsDropped(units) {
  const first = new Map(/** @type {[string, unknown][]} */ ([]));
  return units.map((u) => {
    /** @type {string | null} */
    let text = u.text;
    if (Array.isArray(u.lineRows) && u.lineRows.length) {
      const e = /** @type {Extent | null} */ (safeParse(u.extent));
      const sheet = e && (e.kind === "sheet-range" || e.kind === "sheet-cell") && typeof e.sheet === "string" ? e.sheet : null;
      if (sheet !== null) {
        if (!first.has(sheet)) first.set(sheet, u.lineRows[0]);
        else if (u.lineRows[0] === first.get(sheet)) { const cut = /** @type {string} */ (text).indexOf("\n"); text = cut < 0 ? null : /** @type {string} */ (text).slice(cut + 1); }
      }
    }
    return text;
  });
}

/** A document's units as the file's text, once each, in `seq` order joined by a line feed (R46, R61): the chunks of one
 *  element joined with nothing, and a sheet block's repeated first line dropped (`headsDropped`), so the text of a CSV, an
 *  xlsx or an ods sheet is the file's lines once each. Pure. */
/** @param {Unit[]} units @returns {string} */
function documentText(units) {
  const texts = headsDropped(units);
  let out = "", prev = /** @type {Unit | null} */ (null);
  units.forEach((u, i) => {
    const text = texts[i];
    if (text === null) return;
    const joined = u.run !== null && u.run > 0 && prev && prev.extent === u.extent && prev.run === u.run - 1;
    out += (prev === null ? "" : joined ? "" : "\n") + text;
    prev = u;
  });
  return out;
}
/** @param {unknown} s @returns {unknown} */
const safeParse = (s) => { try { return /** @type {unknown} */ (JSON.parse(String(s))); } catch { return null; } };

/** THE TEXT THE RECORD HOLDS WHOLE AT EXACTLY `extent` of one capture (R31's cited passage, R46's `passageText`), from
 *  its held units `normUnits` answers, in `seq` order: for a `document` extent the units' lines once each (`documentText`),
 *  only when the index reads `whole` and no unit is cut at the per-unit cap; otherwise the one element whose canonical
 *  extent is `extent`'s (the chunks of an element over the cap as one), only when it is not cut, and, for an element carried
 *  as chunks, only when the index reads `whole` (a partial index may lack its last chunk). Returns `{text, extent}` (the
 *  canonical extent), or `{text: null, reason, why}` naming what is not held. ONE rule (R61), so a passage graded across
 *  versions and a passage's text read by a later module are the same text. Pure.
 *  @param {Extent} extent @param {Held} held @returns {HeldText} */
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
  if (text === null)
    return { text: null, reason: "cited_text_not_held", why: word("content.why.record_holds_text", { extent: String(describeExtent(extent)) }) };
  return { text: /** @type {string} */ (text), extent: at };
}

/** The grid box a `sheet-cell` or `sheet-range` extent names, `{r0, c0, r1, c1}` 1-based with the corners ordered (the
 *  range spelled bottom-right first names the same cells), or null when the extent names no readable cell or range. Pure.
 *  @param {unknown} extent @returns {{r0: number, c0: number, r1: number, c1: number} | null} */
export function extentBox(extent) {
  const e = /** @type {Extent} */ (extent && typeof extent === "object" ? extent : {});
  if (e.kind === "sheet-cell") { const p = a1ToRowCol(/** @type {string} */ (e.cell)); return p && { r0: p.row, c0: p.col, r1: p.row, c1: p.col }; }
  return e.kind === "sheet-range" ? rangeCorners(/** @type {string} */ (e.range)) : null;
}

/** R52's rule, pure: the typed cells (`office-readers` R30, `odf-reader` R46) a reading holds inside a `sheet-cell` or
 *  `sheet-range` extent, from `sheetCells` (`{<sheet name>: cells list | null}`), each `{source, value, type, declared,
 *  cached, formula}` copied field for field, in row then column order. Returns `{cells}` (a held sheet with no cell in
 *  the extent is a measured empty list), or `{cells: null, reason, why}`: another extent kind, or no typed cells held
 *  for that sheet, never an empty list for what was not read. Recalculates nothing. */
/** @param {unknown} extent @param {unknown} sheetCells @returns {CellsAnswer} */
export function typedCellsAt(extent, sheetCells) {
  const e = /** @type {Extent} */ (extent && typeof extent === "object" ? extent : {});
  if (e.kind !== "sheet-cell" && e.kind !== "sheet-range")
    return { cells: null, reason: "not_a_sheet_extent",
             why: word("content.why.extent_names_cells", { kind: String(String(e.kind).slice(0, 40)) }) };
  const sheet = typeof e.sheet === "string" ? e.sheet.trim() : "";
  const list = sheetCells && typeof sheetCells === "object" && Object.prototype.hasOwnProperty.call(sheetCells, sheet)
    ? /** @type {unknown[] | null} */ (/** @type {{readonly [k: string]: unknown}} */ (sheetCells)[sheet]) : null;
  if (!Array.isArray(list))
    return { cells: null, reason: "cells_not_held",
             why: word("content.why.capture_reading_holds", { sheet: String(sheet.slice(0, 40)) }) };
  const box = extentBox(e);
  if (!box) return { cells: null, reason: "extent_unreadable", why: word("content.why.extent_cell_range") };
  /** @type {Array<{at: {col: number, row: number}, cell: Cell}>} */
  const inside = [];
  for (const c of /** @type {RawCell[]} */ (list)) {
    const at = c && c.source && typeof c.source.cell === "string" ? a1ToRowCol(c.source.cell) : null;
    if (!at || at.row < box.r0 || at.row > box.r1 || at.col < box.c0 || at.col > box.c1) continue;
    inside.push({ at, cell: { source: { ...c.source }, value: c.value ?? null, type: c.type ?? null,
                              declared: c.declared ?? null, cached: c.cached ?? null, formula: c.formula ?? null } });
  }
  inside.sort((a, b) => (a.at.row - b.at.row) || (a.at.col - b.at.col));
  return { cells: inside.map((x) => x.cell) };
}

/** THE GRADE for one cited passage (`row`: its `cited_as`, `ref`) against one newer capture, from the two captures'
 *  held units `{units: [{extent (canonical JSON), ref, text, truncated}], state}` where `state` is the text index's
 *  own (`whole`, `partial`, `none`, or null for never indexed; extraction R36). Returns
 *  `{grade, affects, reason, why, found_at, similarity}`. Pure. */
/** @param {NoticeRow} row @param {Extent | null} extent @param {Held} older @param {Held} newer @returns {Grade} */
export function gradeAcross(row, extent, older, newer) {
  const G = VERSION_NOTICE_GRADES;
  /** @param {keyof typeof VERSION_NOTICE_GRADES} grade @param {string} reason @param {string} why @param {FoundAt | null} [found_at] @param {number | null} [similarity] @returns {Grade} */
  const out = (grade, reason, why, found_at = null, similarity = null) =>
    ({ grade, affects: G[grade].affects, reason, why, found_at, similarity });
  const U = (/** @type {string} */ reason, /** @type {string} */ why) => out("UNDETERMINED", reason, why);
  const safeJson = (/** @type {unknown} */ s) => { try { return s == null ? null : /** @type {unknown} */ (JSON.parse(String(s))); } catch { return null; } };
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
      if (was.text == null) return U(/** @type {string} */ (was.reason), localize("content.notice.why_so_there_is_nothing", "{why}, so there is nothing to compare", { why: String(was.why) }));
      if (now.reason === "cell_not_held")
        return out("NOT_FOUND", "text_not_found", word("content.out.newer_version_typed", { extent: String(describeExtent(extent)) }));
      if (now.text == null) return U(/** @type {string} */ (now.reason), localize("content.notice.in_the_newer_version_why", "in the newer version {why}", { why: String(now.why) }));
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
  if (cited.text == null) return U(/** @type {string} */ (cited.reason), localize("content.notice.why_so_there_is_nothing_2", "{why}, so there is nothing to compare", { why: String(cited.why) }));
  const found = (/** @type {Unit} */ x) => ({ extent: safeJson(x.extent), ref: x.ref });
  if (whole) {
    const complete = newer.state === "whole" && newer.units.length && !newer.units.some((u) => u.truncated);
    if (!complete)
      return U(newer.units.length ? "newer_text_partial" : "newer_text_not_held",
        localize("content.notice.the_record_does_not_hold", "the record does not hold the newer version's text whole (its index reads {said})", { said: String(said(newer.state)) }));
    const same = newer.units.length === older.units.length
      && newer.units.every((u, i) => { const o = older.units[i]; return o !== undefined && u.extent === o.extent && u.run === o.run && u.text === o.text; });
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
  let best = /** @type {Unit | null} */ (null), bestSim = -1;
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
 *  `null` with no newer capture; UNDETERMINED when the chains could not be read (never silence). */
/** @param {unknown} state @param {Array<{affects: unknown}>} candidates @returns {string | null} */
export function affectsOf(state, candidates) {
  if (state === "no_newer_capture") return null;
  if (state === "chain_unread") return "undetermined";
  if (candidates.some((c) => c.affects === "affected")) return "affected";
  if (candidates.some((c) => c.affects === "undetermined")) return "undetermined";
  return "unaffected";
}
