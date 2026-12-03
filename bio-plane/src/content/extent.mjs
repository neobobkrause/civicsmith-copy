/* content — THE EXTENT GRAMMAR (requirements: `build/requirements/content.md` R1–R10, R14, R33, R48). Pure; nothing here
 * throws, reads the record or keeps state.
 *
 * WHERE THE GRAMMAR'S PARTS LIVE (R48; T19 layer 4, K585 (5)). This file is the grammar's ONE public face (R1–R10). Under
 * it are two parts it does not restate:
 *
 *   - THE CORE, this module's own copy of the catalogue's (`./extent-core.mjs`, rows in `./checks.mjs`): C-45's rows,
 *     `checkContentExtent`, `extentRelation`, `legExtent`, `legHasAuthoredExtent`, `imagePartUndetermined`,
 *     `CONTENT_ID_RE`, `CONTENT_EXTENT_DOCUMENT_ONLY` and the kind refused by name, copied unchanged;
 *   - THE ALGEBRA, `text-chain`'s (its R92–R98): the eight kinds, the A1 notation, `canonicalExtent`, `describeExtent`
 *     and `contentCitedAs`, byte-identical to the catalogue's, so no content id minted before this move moves.
 *
 * Everything the grammar has gained since is written here, over them, never beside them:
 *
 *   - the ninth kind, `envelope` (R33, REC-204), with its own canonical form, human form and shape check;
 *   - the tenth, `doc-part` (R1, R58; K4910), a non-body part of a document as `reading-pipeline` R47 emits it;
 *   - a rect's coordinate space (R10, D-670): `user` is the one space addressed, and any other is refused C-45.13
 *     (`CONTENT_EXTENT_NOT_USER_SPACE`) before any number in it is read;
 *   - a `pdf-page` rect bounded by its page's MediaBox (R9, D-374), refused C-45.1 naming the box, and admitted
 *     UNDETERMINED (`{level: "page_box"}`) where the record holds no box for the page.
 *
 * The content address (`contentIdFor`, R3) is taken over THIS module's canonical form, which is text-chain's for every
 * kind text-chain knows. */

import {
  CONTENT_EXTENT_KINDS as ALGEBRA_KINDS, CONTENT_EXTENT_A1_RE, canonicalExtent as algebraCanonical,
  describeExtent as algebraDescribe, contentCitedAs as algebraCitedAs, rangeCorners, a1ToRowCol,
  chainKindFor, checkChain, STEP_KINDS, CHAIN_KIND_MIXED, rectSpace, RECT_USER_SPACE,
} from "../textchain.mjs";
import {
  CONTENT_EXTENT_KIND_NO_PRODUCER, CONTENT_ID_RE, CONTENT_EXTENT_DOCUMENT_ONLY, checkContentExtent as coreCheck,
  legExtent, legHasAuthoredExtent, extentRelation as coreRelation, imagePartUndetermined, describePart,
} from "./extent-core.mjs";
import { CONTENT_EXTENT_CHECKS } from "./checks.mjs";
import { canonicalJson } from "../record-grammar/json.mjs";
import { sha256HexSync } from "../record-grammar/sha256.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { ContentExtentKinds, Chain, StepName, CellBox } from "../textchain.mjs" */
/** @import { Members, LegExtent, ExtentRelation, ExtentContextGiven, Undetermined, UndeterminedLevel } from "./extent-core.mjs" */
/** @import { ContentExtentCode, RefusalRow } from "./checks.mjs" */
/** @import { Searched } from "./notice.mjs" */

/* ======================================================================= *
 * THE KINDS THIS FACE STATES (R1–R10, R33, R42).
 * ======================================================================= */

/** Four numbers `[x0, y0, x1, y1]`, in PDF default user space unless the extent states another (R9, R10). @typedef {number[]} Rect */
/** A rect's four numbers, as a tuple. @typedef {[number, number, number, number]} Rect4 */
/** R1: the whole document. @typedef {{kind: "document", ref?: string}} DocumentExtent */
/** R1, R9, R10: a page of a PDF (0-based) and optionally a rect on it; `run` a chunk's number (R46). @typedef {{kind: "pdf-page", page: number, rect?: Rect | null, space?: string, run?: number, ref?: string}} PdfPageExtent */
/** R1: one cell of a named sheet, in A1 notation. @typedef {{kind: "sheet-cell", sheet: string, cell: string, ref?: string}} SheetCellExtent */
/** R1: a slide (1-based) and optionally a shape on it (0-based). @typedef {{kind: "slide-shape", slide: number, shape?: number | null, run?: number, ref?: string}} SlideShapeExtent */
/** R1: a paragraph (0-based) and optionally a run of it. @typedef {{kind: "doc-para", para: number, run?: number | null, ref?: string}} DocParaExtent */
/** R1: a range of a named sheet, in A1:A1 notation. @typedef {{kind: "sheet-range", sheet: string, range: string, run?: number, ref?: string}} SheetRangeExtent */
/** R1: a table (0-based) and optionally one cell of it. @typedef {{kind: "doc-table", table: number, cell?: string | null, ref?: string}} DocTableExtent */
/** R1, R4: an image, by its part's content hash in a container or by page (and rect) in a PDF; cited as its bytes unless it says `text`. @typedef {{kind: "image", cited_as?: string, part?: string | null, page?: number | null, rect?: Rect | null, space?: string, ref?: string}} ImageExtent */
/** R1 (K4910): a non-body part of a document, the package part and the element reference the reader names. @typedef {{kind: "doc-part", part?: string | null, ref?: string | null}} DocPartExtent */
/** R33: an item of the document's envelope, by its kind, the part its bytes sit in, its anchor and its ordinal. @typedef {{kind: "envelope", cited_as?: string, item: EnvelopeItem, part: string, at?: DocParaExtent | SlideShapeExtent | null, name?: string | null, n: number, ref?: string}} EnvelopeExtent */
/**
 * R1: an extent, `{kind, …}`, of one of the ten kinds, as `checkContentExtent` admits it, and as a row stores its canonical
 * form (R2, R45: a field the canonical form holds as null where the extent named none).
 * @typedef {DocumentExtent | PdfPageExtent | SheetCellExtent | SlideShapeExtent | DocParaExtent | SheetRangeExtent
 *   | DocTableExtent | ImageExtent | DocPartExtent | EnvelopeExtent} Extent
 */
/** R1: a kind this face adds to text-chain's eight, landed. @typedef {{landed: true, human: string}} AddedKind */
/** R1: the kinds an extent may be, by name: text-chain's eight with `doc-part` and `envelope`. @typedef {ContentExtentKinds & {"doc-part": AddedKind, envelope: AddedKind}} ExtentKinds */
/** R33: the item kinds an envelope extent names. @typedef {"tracked-change" | "comment" | "core-property" | "speaker-note"} EnvelopeItem */
/** R33: the member's word for each envelope item kind. @typedef {{"tracked-change": string, comment: string, "core-property": string, "speaker-note": string}} EnvelopeItemKinds */
/** R33: the element kinds an envelope item may be anchored at. @typedef {"doc-para" | "slide-shape"} EnvelopeAnchorKind */
/** R10 (D-670): C-45.13, this face's own row. @typedef {{CONTENT_EXTENT_NOT_USER_SPACE: RefusalRow}} ExtentOwnChecks */
/** The codes this face refuses with: C-45's and C-45.13. @typedef {ContentExtentCode | "CONTENT_EXTENT_NOT_USER_SPACE"} GrammarCode */
/** R7, R10, R48: a refusal of the extent grammar, in C-45's shape (`ExtentRefusal`) or C-45.13's. @typedef {{ok: false, code: GrammarCode, check: string, translation: string, detail: string}} GrammarRefusal */
/** R5: the extent a citation means: the core's reading of its flattened fields with D-670's `space`. @typedef {LegExtent & {space?: {}}} CitedLegExtent */
/** R5: the extent a citation means: a copy of a structured `extent` it carries, as given, or its flattened fields read (`CitedLegExtent`). @typedef {CitedLegExtent | object} CitationExtent */
/** R9 (D-374): one page box as the reading holds it: the MediaBox, its width and height, and the page's /Rotate. @typedef {{media_box: Rect4, w: number, h: number, rotate: number | null}} PageBox */
/** R9 (D-374): the reading's page boxes, read whole (`pageBoxesOf`): the boxes, and each page's box by index (null where the file states none readable). @typedef {{boxes: PageBox[], of_page: (number | null)[]}} PageBoxes */
/** R12, R14: the target a unit presents to `text-chain`: its page and its rect, or none. @typedef {{page: number, rect: Rect | null}} UnitTarget */
/** R42: one sheet as the reading holds it: its name and its grid (null where not held). @typedef {{name: string, rows?: number | null, cols?: number | null}} ContainerSheet */
/** R42: one slide as the reading holds it: its shape count (null where not held). @typedef {{shapes?: number | null}} ContainerSlide */
/** R42: one table as the reading holds it: its grid. @typedef {{rows?: number | null, cols?: number | null}} ContainerTable */
/** R42: one image as the reading holds it: an office container's embedded part `{part, mime}`, or a PDF page's painted image `{page, rect}`. @typedef {{part?: string, mime?: string, page?: number, rect?: Rect}} ContainerImage */
/**
 * R42: the container's own extent as the record holds it (`./index.mjs`' `contentContextFor`), each level null where not
 * held; `tables` and `images` an empty list for a measured zero.
 * @typedef {object} ContainerExtent
 * @property {ContainerSheet[] | null} sheets
 * @property {number | null} paragraphs
 * @property {ContainerSlide[] | null} slides
 * @property {ContainerTable[] | null} tables
 * @property {ContainerImage[] | null} images
 * @property {string | null} container_name
 * @property {string | null} page_images_why the sentence stated beside an image by page admitted without the painted-image list
 * @property {boolean} held
 * @property {string | null} empty_level every level the container itemises and the reading does not hold
 * @property {string} why
 * @property {string | null} format the capture's format, as the profile or the reading names it
 * @property {boolean | null} office whether the format walks parts; null where not held or not registered
 * @property {string} kind_why
 */
/**
 * R42: a capture's context, `contentContextFor`'s answer: the reading's chain, its page set's size, its page boxes as
 * stored, the container's own extent, and how far a reading not held whole was searched (R60).
 * @typedef {object} CaptureContext
 * @property {Chain | null} chain
 * @property {number | null} pageCount
 * @property {PageBoxes | null} pageBoxes
 * @property {ContainerExtent} container
 * @property {Searched} [searched]
 */

/** The members of `v` when it is a truthy object, a list included (`v && typeof v === "object"`), else null.
 *  @param {unknown} v @returns {Members | null} */
const membersOf = (v) => (v && typeof v === "object" ? /** @type {Members} an object read member by member, each member as given (R1, R7: judged here) */ (v) : null);
/** Whether `v` is a list. Stated `boolean`, so it narrows nothing: `listOf` gives the list its kind. @param {unknown} v @returns {boolean} */
const isList = (v) => Array.isArray(v);
/** A list's entries, or null for anything that is not a list (`Array.isArray`). @param {unknown} v @returns {readonly unknown[] | null} */
const listOf = (v) => (isList(v) ? /** @type {readonly unknown[]} a list read entry by entry, each entry as given */ (v) : null);
/** The members of a plain object (truthy, an object, not a list), else null. @param {unknown} v @returns {Members | null} */
const objOf = (v) => (isList(v) ? null : membersOf(v));
/** Whether `k` is an own kind of `CONTENT_EXTENT_KINDS` (`hasOwnProperty`, the key converted as `String` converts it). @param {unknown} k @returns {boolean} */
const isKnownKind = (k) => { const key = String(k); return Object.keys(CONTENT_EXTENT_KINDS).some((name) => name === key); };
/** Whether `k` is one of `ENVELOPE_ANCHOR_KINDS`. @param {unknown} k @returns {boolean} */
const isAnchorKind = (k) => ENVELOPE_ANCHOR_KINDS.some((a) => a === k);

export { CONTENT_EXTENT_CHECKS, CONTENT_EXTENT_KIND_NO_PRODUCER, CONTENT_ID_RE, CONTENT_EXTENT_A1_RE,
         CONTENT_EXTENT_DOCUMENT_ONLY, imagePartUndetermined, legExtent, legHasAuthoredExtent, CHAIN_KIND_MIXED };

/* ======================================================================= *
 * THE KINDS (R1). text-chain's eight and `envelope` (R33, K102).
 * ======================================================================= */

/** REC-204 — AN ITEM OF THE EVIDENTIARY ENVELOPE (DEC-5, OFFICE-FORMATS.md "THE ENVELOPE AS CONTENT"): a tracked
 *  change, a comment, a core property or a slide's speaker notes, addressed by the PART of the container its bytes sit
 *  in, the element it is anchored at, and the item's own kind. The human form says ENVELOPE on purpose and is never
 *  the body's: a reviewer's comment and an editor's name are the document's own bytes, and still not what the
 *  document SAYS. `cited_as` keeps them apart on every row.
 *  @type {Readonly<ExtentKinds>} */
export const CONTENT_EXTENT_KINDS = Object.freeze({
  ...ALGEBRA_KINDS,
  "doc-part": { landed: true, human: localize("content.extent.part_human", "a part of the document outside its body text (a footnote, endnote, header, footer, comment, tracked deletion, text box, speaker note, master text or cell note)") },
  envelope: { landed: true, human: localize("content.extent.envelope_item_human", "an item of the document's envelope (a tracked change, comment, core property or speaker notes), not its body") },
});

/** REC-204 — the item kinds an `envelope` extent names, and the member's word for each: the design's four exactly.
 *  @type {Readonly<EnvelopeItemKinds>} */
export const ENVELOPE_ITEM_KINDS = Object.freeze({
  "tracked-change": word("content.tracked_change"),
  comment:          "a comment",
  "core-property":  word("content.core_property"),
  "speaker-note":   word("content.speaker_note"),
});

/** `cited_as` on an envelope item: neither the body's `text` nor an image's `bytes`, and never presented as either.
 *  @type {"envelope"} */
export const CONTENT_CITED_AS_ENVELOPE = "envelope";

/** The element kinds an envelope item may be anchored at; a core property is anchored at nothing (`at: null`).
 *  @type {readonly EnvelopeAnchorKind[]} */
export const ENVELOPE_ANCHOR_KINDS = Object.freeze(["doc-para", "slide-shape"]);

/* D-670 — the one coordinate space the grammar addresses is PDF default user space (IC-203), and a rect's space is
   read by text-chain's one reader (`rectSpace`, its R87; N252): an unstated space is user space (every rect written
   before D-670 was one), a non-empty string is that space, and anything else is `null`, a space nobody can read. Every
   space but user space is refused BY NAME (C-45.13) and is `unreadable` to `extentRelation`. */

/** C-45.13 (D-670): a rect stated in a space other than user space. The catalogue never carried it; its shape is C-45's
 *  rows', so a surface reads it like any other.
 *  @type {Readonly<ExtentOwnChecks>} */
export const CONTENT_EXTENT_OWN_CHECKS = Object.freeze({
  CONTENT_EXTENT_NOT_USER_SPACE: {
    check: "C-45.13",
    where: "src/content/extent.mjs checkContentExtent > is-content-extent-space",
    translation: word("refusal.CONTENT_EXTENT_NOT_USER_SPACE"),
  },
});

/** A list of four finite numbers, as a fresh tuple of them; else null. @param {unknown} r @returns {Rect4 | null} */
const rectOf = (r) => {
  const l = listOf(r);
  if (!l || l.length !== 4) return null;
  const [a, b, c, d] = l;
  return typeof a === "number" && Number.isFinite(a) && typeof b === "number" && Number.isFinite(b)
    && typeof c === "number" && Number.isFinite(c) && typeof d === "number" && Number.isFinite(d) ? [a, b, c, d] : null;
};
/** @param {Rect4} r @returns {Rect4} */
const normRect = (r) => [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])];

/** A refusal in C-45's shape, from this module's own C-45 rows (R48) or its C-45.13.
 *  @param {GrammarCode} code @param {string} detail @returns {GrammarRefusal} */
function refusal(code, detail) {
  /* C-45.13 is this face's own row; every other code is C-45's */
  const row = code === "CONTENT_EXTENT_NOT_USER_SPACE" ? CONTENT_EXTENT_OWN_CHECKS[code] : CONTENT_EXTENT_CHECKS[code];
  return { ok: false, code, check: row.check, translation: row.translation, detail };
}

/* ======================================================================= *
 * cited_as (R4), THE CANONICAL AND HUMAN FORMS (R2).
 * ======================================================================= */

/** R4: `bytes` for an image (cited as itself), `envelope` for an envelope item, `text` otherwise; a stated value is
 *  returned as stated, for the checker to refuse by name when it is not one of the three.
 *  @param {unknown} extent
 *  @returns {{}} `text`, `bytes` or `envelope`, or the stated `cited_as` unchanged: never null or undefined */
export function contentCitedAs(extent) {
  /** @type {Members} */
  const e = objOf(extent) || {};
  const v = e.cited_as;
  if ((v === undefined || v === null || v === "") && e.kind === "envelope") return CONTENT_CITED_AS_ENVELOPE;
  return algebraCitedAs(e);
}

/** R2: one form per extent. text-chain's form for its eight kinds, byte for byte (so no content id moves); for an
 *  envelope item, `cited_as` IS in the address (an envelope item and a body passage never share one), `at` is the
 *  anchoring element's own canonical form, `name` the core property's name, `n` the item's ordinal among items of its
 *  kind sharing that part, anchor and name. A rect's `space` is not in the address: only user space is admitted
 *  (R10), so an unstated space and `space: "user"` are one address.
 *  @param {unknown} extent
 *  @returns {string | undefined} the canonical JSON (text-chain's `canonicalJson`, which answers a text for every object) */
export function canonicalExtent(extent) {
  /** @type {Members} */
  const e = objOf(extent) || {};
  if (e.kind === "envelope") {
    /* the anchor's canonical form is a text (`String` restates that), held parsed */
    const at = isAnchorKind(objOf(e.at)?.kind) ? JSON.parse(String(algebraCanonical(e.at))) : null;
    return canonicalJson({ kind: "envelope", cited_as: contentCitedAs(e),
      item: typeof e.item === "string" ? e.item.trim() : null,
      part: typeof e.part === "string" && e.part.trim() ? e.part.trim() : null,
      at,
      name: typeof e.name === "string" && e.name.trim() ? e.name.trim() : null,
      n: typeof e.n === "number" && Number.isInteger(e.n) ? e.n : null });
  }
  return algebraCanonical(e);   /* a `doc-part` is text-chain's (its R97): {kind, part, ref} */
}

/** R2: the human form (IC-1's required `ref`), a caller's non-empty `ref` kept. An envelope item's form LEADS with the
 *  word `envelope`, so a surface showing nothing but this sentence still cannot present a comment as the body.
 *  @param {unknown} extent
 *  @returns {string} */
export function describeExtent(extent) {
  /** @type {Members} */
  const e = objOf(extent) || {};
  /* a `doc-part`'s `ref` is the reader's element reference and part of its address, not a human form a caller authored (R1) */
  if (e.kind === "doc-part") return describePart(e);
  if (typeof e.ref === "string" && e.ref.trim()) return e.ref.trim();
  if (e.kind === "envelope") {
    const what = ITEM_WORDS[typeof e.item === "string" ? e.item.trim() : ""] || "an item";
    const name = typeof e.name === "string" && e.name.trim() ? ` '${e.name.trim()}'` : "";
    const anchor = objOf(e.at);
    const at = anchor && isAnchorKind(anchor.kind)
      ? ` at ${algebraDescribe({ ...anchor, ref: undefined })}` : "";
    return `envelope: ${what}${name}${at}`;
  }
  return algebraDescribe(e);
}

/** R3: THE CONTENT ADDRESS, `hash(capture_sha, canonical extent, chain)`: SHA-256 over `{v: 1, capture_sha, canonical
 *  extent, canonical chain or null}`. A null chain hashes as `null`, never as an empty array.
 *  @param {unknown} captureSha
 *  @param {unknown} extent
 *  @param {unknown} chain
 *  @returns {string} 64 lowercase hex */
export function contentIdFor(captureSha, extent, chain) {
  return sha256HexSync(canonicalJson({
    v: 1,
    capture_sha: String(captureSha ?? ""),
    extent: canonicalExtent(extent),
    chain: chain == null ? null : canonicalJson(chain),
  }));
}

/* ======================================================================= *
 * CITATIONS (R5).
 * ======================================================================= */

/** R5: the extent a citation `{target, extent?, extent_kind…?, content_id?}` means. A structured `extent` object is
 *  taken as given; the flattened leg fields (`extent_kind`, `extent_page`, …) are read by the core's one reader
 *  (`legExtent`), plus D-670's `extent_space`, which that reader does not carry. A citation naming no part is `document` (there is
 *  no `unstated` extent, Bob's 5.3).
 *  @param {unknown} citation
 *  @returns {CitationExtent} */
export function citationExtent(citation) {
  /** @type {Members} */
  const c = objOf(citation) || {};
  const given = objOf(c.extent);
  if (given) return { ...given };
  /** @type {CitedLegExtent} */
  const out = legExtent(c);
  if ((out.kind === "pdf-page" || out.kind === "image")
      && c.extent_space !== undefined && c.extent_space !== null && c.extent_space !== "")
    out.space = c.extent_space;
  return out;
}

/** R5: the 64-hex content id a citation names, else null.
 *  @param {unknown} citation @returns {string | null} */
export function citationContentId(citation) {
  const v = objOf(citation)?.content_id;
  if (typeof v !== "string") return null;
  const t = v.trim();
  return CONTENT_ID_RE.test(t) ? t : null;
}

/** The content id a leg NAMES, or null where it names none: trimmed, and otherwise as written (the leg grammar's C-2.8,
 *  the catalogue's until T19 and `inquiry-grammar`'s since, refuses a malformed one; C-45.5 answers one this record
 *  does not hold). Moved from the catalogue (REC-84).
 *  @param {unknown} leg @returns {string | null} */
export function legContentId(leg) {
  const v = objOf(leg)?.content_id;
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

/** Did the citation author an extent at all (the leg grammar's question), including a structured `extent`.
 *  @param {unknown} citation @returns {boolean} */
export function citationHasAuthoredExtent(citation) {
  /** @type {Members} */
  const c = objOf(citation) || {};
  return !!objOf(c.extent) || legHasAuthoredExtent(c)
    || (c.extent_space !== undefined && c.extent_space !== null && c.extent_space !== "");
}

/* ======================================================================= *
 * THE RELATION BETWEEN TWO EXTENTS (R6; REC-86 / IC-123).
 *
 * `extentRelation(outer, inner)` answers how two extents of ONE capture stand to each other: `same`, `narrower`
 * (inner lies strictly inside outer), `wider`, `disjoint`, or `unreadable` (either side names something that cannot
 * be evaluated, or a coarse field is missing). THE DEFAULT IS NOT-NARROWER, for `extentCovers`' reason. The
 * core's relation (the catalogue's, copied, R48) answers the eight kinds it knows; this
 * face adds what the grammar has gained: a rect outside user space is a place that cannot be evaluated (D-670), and
 * an envelope item is `same` only as itself, `narrower` than the whole document, and `disjoint` from everything else.
 *
 * AND IT RELATES CELLS (R6; N759, K2122). The core compares a sheet's cells only within one kind and a table not at
 * all, so a fact recorded at one cell of a found column read `disjoint` from that column's range. Here a sheet's
 * extents (`sheet-cell`, `sheet-range`) are compared as the cells they name on one sheet: a sheet with no cell is the
 * whole sheet, a cell a one-cell range; the same cells are `same` (a cell and its one-cell range name one place), the
 * inner's cells all inside the outer's `narrower`, the reverse `wider`, anything else `disjoint` (a partial overlap
 * included, as two rects). A `doc-table` with no cell is the whole table and a cell is one cell of it. A different
 * sheet or table is `disjoint`; a missing sheet or table, or a cell or range present and unreadable, is `unreadable`,
 * never read as the whole.
 * ======================================================================= */
/**
 * @param {unknown} outer
 * @param {unknown} inner
 * @returns {ExtentRelation}
 */
export function extentRelation(outer, inner) {
  const a = objOf(outer);
  const b = objOf(inner);
  if (!a || !b) return "unreadable";
  if (rectSpace(a) !== RECT_USER_SPACE || rectSpace(b) !== RECT_USER_SPACE) return "unreadable";
  if (a.kind === "envelope" || b.kind === "envelope" || a.kind === "doc-part" || b.kind === "doc-part") {
    const known = isKnownKind;
    if (!known(a.kind) || !known(b.kind)) return "unreadable";
    if (canonicalExtent(a) === canonicalExtent(b)) return "same";
    if (a.kind === "document") return "narrower";
    if (b.kind === "document") return "wider";
    return "disjoint";
  }
  if (SHEET_KINDS.includes(a.kind) && SHEET_KINDS.includes(b.kind)) return cellsRelation(sheetCells(a), sheetCells(b));
  if (a.kind === "doc-table" && b.kind === "doc-table") return cellsRelation(tableCells(a), tableCells(b));
  return coreRelation(a, b);
}

/** @type {readonly unknown[]} the two sheet kinds, asked of any kind */
const SHEET_KINDS = Object.freeze(["sheet-cell", "sheet-range"]);
/** @param {unknown} v @returns {boolean} */
const present = (v) => v !== undefined && v !== null && v !== "";

/** The cells a grid extent names: a sheet's or a table's, and the box of them. @typedef {{readonly grid: string | number, readonly at: CellBox | null}} GridCells */

/** The cells a grid extent names: `{grid, at}`, `at` the ordered corners (`rangeCorners`' shape) or null for the whole
 *  grid; null when the grid is not named or a cell or range is present and unreadable.
 *  @param {string | number | null} grid @param {unknown} cell @param {unknown} range @returns {GridCells | null} */
function gridCells(grid, cell, range) {
  if (grid === null) return null;
  if (present(range)) {
    const k = typeof range === "string" ? rangeCorners(range) : null;
    return k ? { grid, at: k } : null;
  }
  if (present(cell)) {
    const p = typeof cell === "string" && CONTENT_EXTENT_A1_RE.test(cell.trim()) ? a1ToRowCol(cell) : null;
    return p ? { grid, at: { r0: p.row, c0: p.col, r1: p.row, c1: p.col } } : null;
  }
  return { grid, at: null };
}

/** @param {Members} e @returns {GridCells | null} */
function sheetCells(e) {
  const sheet = typeof e.sheet === "string" && e.sheet.trim() ? e.sheet.trim() : null;
  if (e.kind === "sheet-range" && !present(e.range)) return null;
  return gridCells(sheet, e.kind === "sheet-cell" ? e.cell : null, e.kind === "sheet-range" ? e.range : null);
}

/** @param {Members} e @returns {GridCells | null} */
function tableCells(e) {
  return gridCells(typeof e.table === "number" && Number.isInteger(e.table) && e.table >= 0 ? e.table : null, e.cell, null);
}

/** @param {GridCells | null} x @param {GridCells | null} y @returns {ExtentRelation} */
function cellsRelation(x, y) {
  if (!x || !y) return "unreadable";
  if (x.grid !== y.grid) return "disjoint";
  const o = x.at, i = y.at;
  if (!o && !i) return "same";
  if (!o) return "narrower";
  if (!i) return "wider";
  /** @param {CellBox} p @param {CellBox} q @returns {boolean} */
  const inside = (p, q) => q.r0 >= p.r0 && q.c0 >= p.c0 && q.r1 <= p.r1 && q.c1 <= p.c1;
  const nIn = inside(o, i), oIn = inside(i, o);
  if (nIn && oIn) return "same";
  if (nIn) return "narrower";
  if (oIn) return "wider";
  return "disjoint";
}

/* ======================================================================= *
 * D-374 — A `pdf-page` RECT, BOUNDED BY THE PAGE'S MEDIABOX (R9).
 *
 * The persisted `page_boxes` (the reading's, `{boxes: [{media_box, w, h, rotate}], of_page: [<index> | null, …]}`)
 * are read by ONE reader, exhaustive or null on the whole object: one malformed box makes every page undetermined,
 * because a partial list would bound the pages it kept and silently not the rest. THE MEDIABOX, NOT THE CROPBOX: a
 * rect is in default user space, where the MediaBox is the page; content outside the CropBox is still in the file.
 * /ROTATE DOES NOT MOVE THE BOUND (user space is unrotated) and is named in the refusal. Containment to 0.001 pt, the
 * step the crop matches within, so a rect the record reported flush with the edge is never refused for rounding; a
 * rect that merely overlaps the page is refused too (clipping it would record a region nobody chose).
 * ======================================================================= */
/**
 * @param {unknown} v the page boxes as the reading stores them
 * @returns {PageBoxes | null}
 */
export function pageBoxesOf(v) {
  const held = objOf(v);
  const listed = held ? listOf(held.boxes) : null, pages = held ? listOf(held.of_page) : null;
  if (!listed || !pages) return null;
  /** @type {PageBox[]} */
  const boxes = [];
  for (const given of listed) {
    const b = membersOf(given);
    /* four finite numbers, copied (`rectOf` answers a fresh list of them) */
    const m = b ? rectOf(b.media_box) : null;
    if (!b || !m || !(m[2] > m[0] && m[3] > m[1])) return null;
    boxes.push({ media_box: m, w: m[2] - m[0], h: m[3] - m[1],
                 rotate: typeof b.rotate === "number" && [0, 90, 180, 270].includes(b.rotate) ? b.rotate : null });
  }
  /** @type {(number | null)[]} */
  const of_page = [];
  for (const i of pages) {
    if (i === null) { of_page.push(null); continue; }
    if (!(typeof i === "number" && Number.isInteger(i) && i >= 0 && i < boxes.length)) return null;
    of_page.push(i);
  }
  return { boxes, of_page };
}

/** @param {Members} e @param {unknown} pageBoxes @returns {string | null} */
function rectOffPage(e, pageBoxes) {
  const rect = rectOf(e.rect);
  if (!rect) return null;
  const held = pageBoxesOf(pageBoxes);
  const i = held && typeof e.page === "number" && Number.isInteger(e.page) && e.page < held.of_page.length ? held.of_page[e.page] : null;
  if (!held || i === null || i === undefined) return null;
  const b = held.boxes[i];
  if (!b) return null;   /* `pageBoxesOf` holds a box at every index a page names */
  const m = b.media_box, TOL = 0.001 + 1e-9;
  const r = normRect(rect);
  if (r[0] >= m[0] - TOL && r[1] >= m[1] - TOL && r[2] <= m[2] + TOL && r[3] <= m[3] + TOL) return null;
  return word("content.text.page_capture_pt", { page: String(e.page), width: String(b.w), height: String(b.h), media_box: String(m.join(", ")), rect: String(r.join(", ")), rotated_clause: String(b.rotate ? localize("content.extent.page_rotated_clause", ". The page is shown rotated {rotate} degrees; a rect is measured on the unrotated page, from its MediaBox corners, not from the turned view", { rotate: String(b.rotate) }) : "") });
}

/** R8 / R9: a `pdf-page` rect admitted without its page's box, stated as `{level: "page_box", why}` naming which
 *  absence; null when the rect was checked against a box, when there is no rect, or for a document-only pass.
 *  @param {unknown} extent
 *  @param {ExtentContextGiven | null} [ctx]
 *  @returns {Undetermined | null} */
export function pdfPageBoxUndetermined(extent, ctx = {}) {
  const e = objOf(extent);
  if (!e || e.kind !== "pdf-page" || typeof e.page !== "number" || !Number.isInteger(e.page) || !rectOf(e.rect)) return null;
  if (!ctx || ctx.known === false) return null;
  const held = pageBoxesOf(ctx.pageBoxes);
  if (!held)
    return { level: "page_box",
             why: word("content.why.record_holds_page", { page: String(e.page) }) };
  const i = e.page < held.of_page.length ? held.of_page[e.page] : null;
  if (i === null || i === undefined)
    return { level: "page_box",
             why: word("content.why.file_states_readable", { page: String(e.page) }) };
  return null;
}

/** R8 (CPDF-22): one shape for "admitted, bound not held": `{level, why}`, or null. An image `{part}` (container kind
 *  or image list not held), an image `{page}` (painted-image list not held), then every other container bound
 *  (`containerBoundUndetermined`: the page set, the sheets and their grid, the paragraph count, the slides and their
 *  shapes, the tables, an envelope item), then a `pdf-page` rect (page box not held). One answer, the first unheld
 *  bound in that order. Moved from the catalogue with its page-image arm.
 *  @param {unknown} extent
 *  @param {ExtentContextGiven | null} [ctx]
 *  @returns {Undetermined | null} */
export function mintUndetermined(extent, ctx = {}) {
  return imagePartUndetermined(extent, ctx) || imagePageUndetermined(extent, ctx) || containerBoundUndetermined(extent, ctx)
    || pdfPageBoxUndetermined(extent, ctx);
}

/** R8 — THE REST OF "ADMITTED, BOUND NOT HELD": every bound `checkContentExtent` skips because the context does not hold
 *  it (R7's last sentence) is stated here, one level per address: a page with no page set (`page_set`); a cell or range
 *  with no sheet list (`sheet_list`) or on a sheet whose grid is not held (`sheet_grid`, an .ods sheet's null grid
 *  included); a paragraph with no paragraph count (`paragraph_count`); a slide with no slide list (`slide_list`) or a
 *  shape on a slide whose shape count is not held (`shape_count`); a table with no table list (`table_list`) or a
 *  table cell whose grid is not held (`table_grid`); an envelope item, whose anchor is asked first and whose own
 *  existence the record holds no list to bound (`envelope_items`). Null for a document, for a bound held, and for the
 *  leg grammar's document-only pass. The image forms and a rect's page box are the arms above and below.
 *  @param {unknown} extent
 *  @param {ExtentContextGiven | null} [ctx]
 *  @returns {Undetermined | null} */
export function containerBoundUndetermined(extent, ctx = {}) {
  const e = objOf(extent);
  if (!e || !ctx || ctx.known === false) return null;
  /** @type {Members} */
  const c = objOf(ctx.container) || {};
  /** @param {UndeterminedLevel} level @param {string} why @returns {Undetermined} */
  const u = (level, why) => ({ level, why: word("content.why.lies_inside_document", { why: String(why), ref: String(describeExtent({ ...e, ref: undefined })) }) });
  const pages = typeof ctx.pageCount === "number" && Number.isInteger(ctx.pageCount) && ctx.pageCount > 0;
  switch (e.kind) {
    case "pdf-page":
      return pages ? null : u("page_set", localize("content.extent.no_page_set", "this record holds no page set for this capture"));
    case "image":
      return Number.isInteger(e.page) && !pages ? u("page_set", localize("content.extent.no_page_set_2", "this record holds no page set for this capture")) : null;
    case "sheet-cell": case "sheet-range": {
      const list = listOf(c.sheets);
      const sheets = list && list.length ? list.map(membersOf) : null;
      if (!sheets) return u("sheet_list", localize("content.extent.no_sheet_list", "this record holds no sheet list for this capture's workbook"));
      const want = typeof e.sheet === "string" ? e.sheet.trim() : "";
      const sheet = sheets.find((x) => x && x.name === want);
      if (sheet && !(Number.isInteger(sheet.rows) && Number.isInteger(sheet.cols)))
        return u("sheet_grid", localize("content.extent.this_record_holds_no_row", "this record holds no row and column grid for sheet '{want}' (a format that fixes no maximum table size states none)", { want: String(want.slice(0, 40)) }));
      return null;
    }
    case "doc-para":
      return typeof c.paragraphs === "number" && Number.isInteger(c.paragraphs) && c.paragraphs > 0 ? null
        : u("paragraph_count", localize("content.extent.no_paragraph_count", "this record holds no paragraph count for this capture"));
    case "slide-shape": {
      const list = listOf(c.slides);
      const slides = list && list.length ? list : null;
      if (!slides) return u("slide_list", localize("content.extent.no_slide_list", "this record holds no slide list for this capture's deck"));
      const slide = typeof e.slide === "number" && Number.isInteger(e.slide) ? membersOf(slides[e.slide - 1]) : null;
      if (Number.isInteger(e.shape) && !(slide && Number.isInteger(slide.shapes)))
        return u("shape_count", localize("content.extent.this_record_holds_no_shape", "this record holds no shape count for slide {slide}", { slide: String(e.slide) }));
      return null;
    }
    case "doc-table": {
      const tables = listOf(c.tables);
      if (!tables) return u("table_list", localize("content.extent.no_table_list", "this record holds no table list for this capture"));
      const t = membersOf(entryAt(tables, e.table));
      if (typeof e.cell === "string" && e.cell.trim() && !(t && Number.isInteger(t.rows) && Number.isInteger(t.cols)))
        return u("table_grid", localize("content.extent.this_record_holds_no_row_2", "this record holds no row and column grid for table {table}", { table: String(e.table) }));
      return null;
    }
    case "doc-part":
      return { level: "part_list",
        why: localize("content.extent.part_list_not_held", "this record persists no list of a capture's parts to bound one against (they arrive as text units), so whether this part exists rests on the index that found it: UNDETERMINED, admitted and stated") };
    case "envelope": {
      const at = isAnchorKind(objOf(e.at)?.kind) ? containerBoundUndetermined(e.at, ctx) : null;
      return at || { level: "envelope_items",
        why: localize("content.extent.envelope_items_no_list", "this record persists no list of a capture's envelope items to bound one against (they arrive as text units), so whether this item exists rests on the index that found it: UNDETERMINED, admitted and stated") };
    }
    default:
      return null;
  }
}

/** CPDF-22 — D-420's page form: an image `{page}` admitted because the record holds no list of the images this
 *  capture's pages paint, stated with the context's own sentence (`page_images_why`).
 *  @param {unknown} extent
 *  @param {ExtentContextGiven | null} [ctx]
 *  @returns {Undetermined | null} */
export function imagePageUndetermined(extent, ctx = {}) {
  const e = objOf(extent);
  if (!e || e.kind !== "image" || !Number.isInteger(e.page)) return null;
  const c = ctx ? objOf(ctx.container) : null;
  if (!c || typeof c.page_images_why !== "string" || !c.page_images_why) return null;
  return { level: "page_images", why: c.page_images_why };
}

/* ======================================================================= *
 * THE CHECK (R1, R7–R10, R33).
 * ======================================================================= */

/** Refuses an extent this record cannot address, with the figure in `detail`, or answers null. `ctx` is a capture's
 *  context `{chain, pageCount, container, pageBoxes?}` (`contentContextFor`), or `CONTENT_EXTENT_DOCUMENT_ONLY`, whose
 *  record arms are skipped. Order: the core's kind arms (`dom`, an unknown kind); then this module's space arm
 *  (C-45.13) before any number is read; then the envelope item's shape and its anchor; then every core arm; then
 *  the MediaBox bound (C-45.1). A bound the context does not hold is never a refusal (R8).
 *  @param {unknown} extent
 *  @param {ExtentContextGiven} [ctx]
 *  @returns {GrammarRefusal | null} */
export function checkContentExtent(extent, ctx = {}) {
  const e = objOf(extent);
  if (!e || e.kind === CONTENT_EXTENT_KIND_NO_PRODUCER || !isKnownKind(e.kind))
    return coreCheck(extent, ctx);
  /* DEC-49 REGION is-content-extent-space */
  if ((e.kind === "pdf-page" || e.kind === "image") && rectSpace(e) !== RECT_USER_SPACE)
    return refusal("CONTENT_EXTENT_NOT_USER_SPACE",
      localize("content.extent.this_kind_extent_states_its", "this {kind} extent states its rect in space '{String}'; the grammar addresses PDF default user space only (points, the page as the file lays it out), so the rect is not converted and not read as points. A text-recognition anchor is in the pixels of the frame it read", { kind: String(e.kind), String: String(String(e.space).slice(0, 40)) }));
  /* END DEC-49 REGION is-content-extent-space */
  const citedAs = contentCitedAs(e);
  if ((citedAs === CONTENT_CITED_AS_ENVELOPE) !== (e.kind === "envelope"))
    return refusal("CONTENT_EXTENT_UNREADABLE",
      e.kind === "envelope"
        ? localize("content.extent.an_envelope_item_is_cited", "an envelope item is cited as the envelope and never as '{String}': a tracked change, comment, core property or speaker note is not the document's body", { String: String(String(citedAs).slice(0, 40)) })
        : localize("content.extent.only_an_envelope_item_is", "only an envelope item is cited as the envelope. A {kind} extent addresses the document's body, and reading it as an annotation would change what the citation claims", { kind: String(e.kind) }));
  if (e.kind === "envelope") return checkEnvelope(e, ctx);
  const bad = coreCheck(e, ctx);
  if (bad) return bad;
  if (e.kind === "pdf-page" && ctx && ctx.known !== false) {
    const off = rectOffPage(e, ctx.pageBoxes);
    if (off) return refusal("CONTENT_EXTENT_OUT_OF_RANGE", off);
  }
  return null;
}

/* REC-204 — THE ENVELOPE ITEM'S SHAPE. Its container half is skipped and that is stated: the record persists no list
   of a capture's envelope items to bound one against (they arrive as index units), so a well-formed item is admitted
   and its existence rests on the index that found it. The ANCHOR is checked as the address it is, by this same
   function, so a paragraph past the document's count is refused here exactly as a doc-para citation of it would be.
   The chain arm is the body's: an envelope item is text the capture's reading read, so a capture nobody read holds
   none to address (C-45.2). */
/** @param {Members} e @param {ExtentContextGiven} ctx @returns {GrammarRefusal | null} */
function checkEnvelope(e, ctx) {
  const item = typeof e.item === "string" ? e.item.trim() : "";
  if (!Object.prototype.hasOwnProperty.call(ENVELOPE_ITEM_KINDS, item))
    return refusal("CONTENT_EXTENT_UNREADABLE",
      localize("content.extent.an_envelope_extent_names_which", "an envelope extent names which kind of item, one of {keys}. This one names '{String}'", { keys: String(Object.keys(ENVELOPE_ITEM_KINDS).join(", ")), String: String(String(e.item).slice(0, 40)) }));
  if (typeof e.part !== "string" || !e.part.trim())
    return refusal("CONTENT_EXTENT_UNREADABLE",
      localize("content.extent.an_envelope_extent_names_the", "an envelope extent names the part of the container the item's bytes sit in (word/comments.xml, docProps/core.xml). This one names '{String}'", { String: String(String(e.part).slice(0, 40)) }));
  if (typeof e.n !== "number" || !Number.isInteger(e.n) || e.n < 0)
    return refusal("CONTENT_EXTENT_UNREADABLE",
      localize("content.extent.an_envelope_extent_names_which_2", "an envelope extent names which item, as a 0-based ordinal among items of its kind at the same part and anchor. This one names '{String}'", { String: String(String(e.n).slice(0, 40)) }));
  if (item === "core-property" && !(typeof e.name === "string" && e.name.trim()))
    return refusal("CONTENT_EXTENT_UNREADABLE",
      localize("content.extent.core_property_names_which", "a core-property envelope item names which property (creator, lastModifiedBy, title), and this one names none"));
  if (e.at !== undefined && e.at !== null) {
    const at = objOf(e.at);
    if (!(at && isAnchorKind(at.kind)))
      return refusal("CONTENT_EXTENT_UNREADABLE",
        localize("content.extent.an_envelope_item_is_anchored", "an envelope item is anchored at a paragraph or a slide ({ENVELOPE_ANCHOR_KINDS}) or at nothing. This one is anchored at '{String}'", { ENVELOPE_ANCHOR_KINDS: String(ENVELOPE_ANCHOR_KINDS.join(", ")), String: String(String(at ? at.kind : e.at).slice(0, 40)) }));
    const anchor = coreCheck(e.at, ctx);
    if (anchor) return anchor;
  }
  if (ctx && ctx.known !== false && !listOf(ctx.chain)?.length)
    return refusal("CONTENT_EXTENT_NO_CHAIN",
      localize("content.extent.this_record_holds_no_extraction", "this record holds no extraction chain for the capture this citation names, so there is no transcription over {describeExtent} for the citation to point at", { describeExtent: String(describeExtent(e)) }));
  return null;
}

/* ======================================================================= *
 * WHAT A UNIT IS ASKED ABOUT, AND HOW IT WAS READ (R12, R14).
 * ======================================================================= */

/** The target a content unit presents to `text-chain`: its page (and rect) when it has one (a `pdf-page`, or an
 *  `image` on a PDF page), else null (the whole chain). ONE answer, read for the derivation cap and the chain kind, so
 *  a unit's cap and its kind are asked of the same page.
 *  @param {Extent | null | undefined} extent an admitted extent, or a row's stored canonical form (R2, R45)
 *  @returns {UnitTarget | null} */
export function unitTargetOf(extent) {
  /* one answer for both arms, written per arm so each reads its own page */
  if (!extent || !objOf(extent)) return null;
  if (extent.kind === "pdf-page") return { page: extent.page, rect: extent.rect ?? null };
  return extent.kind === "image" && typeof extent.page === "number" && Number.isInteger(extent.page)
    ? { page: extent.page, rect: extent.rect ?? null } : null;
}

/** R14 (D-686, D-710): HOW THIS UNIT WAS READ. A unit with a page reads `text-chain.chainKindFor` over that page (the
 *  last derivation step covering it, `mixed` where covering parts disagree). A unit with no page covers every page
 *  the chain names: their one kind, or `mixed` when they differ; a chain whose derivation steps are all unscoped
 *  answers its last derivation step. Null for no chain, a malformed chain, or a page no step covers; `mixed` is read
 *  as CONTAINING machine-read text by every reader that labels it (DEC-4).
 *  @param {unknown} chain
 *  @param {{readonly page?: unknown} | null} [target] `unitTargetOf`'s answer
 *  @returns {StepName | "mixed" | null} */
export function unitChainKind(chain, target) {
  /* a chain `checkChain` admits is a list of steps (the `isList` arm restates that) */
  const steps = chain == null || checkChain(chain) ? null : listOf(chain);
  if (!steps) return null;
  if (target && Number.isInteger(target.page)) return chainKindFor(chain, target.page);
  /* each step names a kind `STEP_KINDS` holds (`checkChain`): its role read from its own entry */
  const derivations = steps.flatMap((s) => { const m = membersOf(s); return m && isDerivationStep(m.step) ? [m] : []; });
  if (!derivations.length) return null;
  const pages = new Set(/** @type {number[]} */ ([]));
  let unscoped = false;
  for (const s of derivations) {
    const ext = s.extent;
    if (ext === undefined || ext === null) { unscoped = true; continue; }
    const scope = objOf(ext);
    const listed = scope && scope.kind === "pages" ? listOf(scope.pages) : null;
    if (!listed || !listed.length) return null;
    for (const p of listed) if (typeof p === "number" && Number.isInteger(p) && p >= 0) pages.add(p);
  }
  if (!pages.size) return unscoped ? chainKindFor(chain, 0) : null;
  const kinds = new Set(/** @type {(StepName | "mixed")[]} */ ([]));
  for (const p of pages) {
    const k = chainKindFor(chain, p);
    if (k == null) return null;
    kinds.add(k);
  }
  return kinds.size === 1 ? [...kinds][0] ?? null : CHAIN_KIND_MIXED;   /* one kind held: the default restates that */
}

/** Whether `name` is a step kind whose role is derivation (`STEP_KINDS[name].role`, an own kind).
 *  @param {unknown} name @returns {boolean} */
function isDerivationStep(name) {
  return Object.entries(STEP_KINDS).some(([kind, row]) => kind === name && row.role === "derivation");
}

/** The entry `list[at]` reads, `at` converted to a key as a member access converts it: an own entry of the list, else
 *  undefined (a list's own members past its entries, `length` and the inherited ones, are no entry).
 *  @param {readonly unknown[]} list @param {unknown} at @returns {unknown} */
function entryAt(list, at) {
  const key = String(at);
  const own = Object.entries(list).find(([k]) => k === key);
  return own ? own[1] : undefined;
}

/** The member's word for an envelope item kind, read by any name (`describeExtent`): the four's own words, and what
 *  the map reads for any other name. @type {Readonly<{[item: string]: string}>} */
const ITEM_WORDS = ENVELOPE_ITEM_KINDS;
