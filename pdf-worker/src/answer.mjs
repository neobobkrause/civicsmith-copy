/* pdf-worker's answers, read back. A caller of the member (the plane's reading over the `PDF_WORKER` binding, or a test of
 * the member's routes) holds the JSON of a `Response` this member wrote; these readers give it the member's own stated kinds,
 * or null where the value is not an answer of this member. The member writes these answers, so the reading of them is its
 * own (coding standard R2): no caller shapes them by hand.
 *
 * This file imports nothing at run time, so a caller that must not carry pdf.js (the plane: the reason this member exists,
 * I6) reads the answers through it alone; `src/index.mjs` hands the same readers on.
 *
 * What a reader keeps: the members this member states (R1-R12, R42). `pdf-reader`'s own members, which `POST /structure`
 * passes through unchanged for the range asked (R7: `metadata`, `pageBoxes`, `images`, `imagesWhy`, `text_glyphs`,
 * `words_total`, `final`), are `pdf-reader`'s data and are not read here. */
/** @import { Marker } from "../../bio-plane/src/pdfstructure.mjs" */
/** @import { EnvelopeMarker, EnvelopeText, Tier2Text } from "./index.mjs" */

/** @typedef {TextRead | EnvelopeRead} StructureRead `POST /structure`'s answer, read (R6-R10, R42) */
/**
 * @typedef {Object} TextRead the pages asked, read by this member (R6, R7, R9, R10, R42)
 * @property {true} ok
 * @property {1 | 2} tier R9, R10
 * @property {Tier2Text} text R7, R9, R10
 * @property {string[]} notes `pdf-reader`'s notes for the range, then this member's
 * @property {number} pages R42: the document's total pages
 * @property {number} from R42: the first page of the range
 * @property {number} count R42: the pages in the range
 * @property {true} [partial] R10: a file cut before its trailer, read in part
 */
/**
 * @typedef {Object} EnvelopeRead R8: a file over the envelope, not read
 * @property {true} ok
 * @property {1} tier
 * @property {EnvelopeText} text
 * @property {string[]} notes
 * @property {"final"} failure a retry reads the same file
 * @property {EnvelopeRefusal} refusal the file's size and the limit
 */
/**
 * @typedef {Object} EnvelopeRefusal R8 (G124a): why a file over the envelope was not read
 * @property {number} size the file's size in bytes
 * @property {number} bound the envelope in bytes
 * @property {string} key the statement's key
 * @property {string} detail the sentence
 */
/**
 * @typedef {Object} RefusalRead a named refusal, read (R1-R5, R6's 422, R12)
 * @property {false} ok
 * @property {string} reason R2_NOT_CONFIGURED, BAD_SHA, BAD_STORE, NAMESPACE_UNKNOWN, BAD_RANGE, NOT_FOUND, UNKNOWN, or `pdf-reader`'s NOT_A_PDF / NOT_BYTES (R6)
 * @property {string} [detail]
 * @property {string} [asked] R4: the namespace asked, at most 80 characters
 * @property {string[]} [namespaces] R4: the namespaces there are
 * @property {string} [capture_sha] R5
 * @property {string} [store] R5
 */
/**
 * @typedef {Object} VersionRead `GET /version`'s answer, read (R11)
 * @property {true} ok
 * @property {"pdf-worker"} name
 * @property {string} version the build serving
 */

/** @param {unknown} v
 *  @returns {v is Object} */
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/** @param {unknown} v
 *  @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v
 *  @returns {v is number} */
const isCount = (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
/** @param {unknown} v
 *  @returns {v is string[]} */
const isWords = (v) => isList(v) && v.every((s) => typeof s === "string");

/** @param {unknown} v
 *  @returns {Marker | null} */
function markerOf(v) {
  if (!isObj(v)) return null;
  const page = "page" in v ? v.page : undefined, reason = "reason" in v ? v.reason : undefined;
  const font = "font" in v ? v.font : undefined, codes = "codes" in v ? v.codes : undefined, count = "count" in v ? v.count : undefined;
  if (!(page === null || isCount(page)) || typeof reason !== "string" || !(font === null || typeof font === "string")
      || typeof codes !== "string" || !isCount(count)) return null;
  return { page, reason, font, codes, count };
}
/** @param {unknown} v
 *  @returns {Marker[] | null} */
function markersOf(v) {
  if (!isList(v)) return null;
  /** @type {Marker[]} */
  const out = [];
  for (const m of v) { const r = markerOf(m); if (!r) return null; out.push(r); }
  return out;
}
/** @param {unknown} v
 *  @returns {EnvelopeText | null} R8's text */
function envelopeTextOf(v) {
  if (!isObj(v) || !("undetermined" in v) || !isList(v.undetermined) || v.undetermined.length !== 1) return null;
  const m = v.undetermined[0];
  if (!isObj(m) || !("reason" in m) || m.reason !== "over_envelope") return null;
  const bytes = "bytes" in m ? m.bytes : undefined, limit = "limit" in m ? m.limit : undefined;
  if (!isCount(bytes) || !isCount(limit)) return null;
  /** @type {EnvelopeMarker} */
  const marker = { page: null, reason: "over_envelope", font: null, codes: "", count: 0, bytes, limit };
  return { document: "", pages: [], undetermined: [marker], counts: { chars: 0, undetermined: 1 } };
}
/** @param {unknown} v
 *  @returns {Tier2Text | null} R7, R9, R10's text */
function tier2TextOf(v) {
  if (!isObj(v)) return null;
  const document = "document" in v ? v.document : undefined, pagesIn = "pages" in v ? v.pages : undefined;
  const counts = "counts" in v ? v.counts : undefined;
  const undetermined = markersOf("undetermined" in v ? v.undetermined : undefined);
  if (typeof document !== "string" || !isList(pagesIn) || !undetermined || !isObj(counts)) return null;
  const chars = "chars" in counts ? counts.chars : undefined, held = "undetermined" in counts ? counts.undetermined : undefined;
  if (!isCount(chars) || !isCount(held)) return null;
  /** @type {{ page: number, text: string, undetermined: Marker[] }[]} */
  const pages = [];
  for (const p of pagesIn) {
    if (!isObj(p)) return null;
    const page = "page" in p ? p.page : undefined, text = "text" in p ? p.text : undefined;
    const marks = markersOf("undetermined" in p ? p.undetermined : undefined);
    if (!isCount(page) || typeof text !== "string" || !marks) return null;
    pages.push({ page, text, undetermined: marks });
  }
  return { document, pages, undetermined, counts: { chars, undetermined: held } };
}
/** @param {unknown} v
 *  @returns {EnvelopeRefusal | null} */
function envelopeRefusalOf(v) {
  if (!isObj(v)) return null;
  const size = "size" in v ? v.size : undefined, bound = "bound" in v ? v.bound : undefined;
  const key = "key" in v ? v.key : undefined, detail = "detail" in v ? v.detail : undefined;
  if (!isCount(size) || !isCount(bound) || typeof key !== "string" || typeof detail !== "string") return null;
  return { size, bound, key, detail };
}

/**
 * A refusal this member answers on any route (R1-R5, R6's 422, R12, R42's BAD_RANGE), read; null where the value is not one.
 * @param {unknown} value the JSON of the member's answer
 * @returns {RefusalRead | null}
 */
export function readRefusal(value) {
  if (!isObj(value) || !("ok" in value) || value.ok !== false || !("reason" in value) || typeof value.reason !== "string") return null;
  /** @type {RefusalRead} */
  const out = { ok: false, reason: value.reason };
  if ("detail" in value && typeof value.detail === "string") out.detail = value.detail;
  if ("asked" in value && typeof value.asked === "string") out.asked = value.asked;
  if ("namespaces" in value && isWords(value.namespaces)) out.namespaces = [...value.namespaces];
  if ("capture_sha" in value && typeof value.capture_sha === "string") out.capture_sha = value.capture_sha;
  if ("store" in value && typeof value.store === "string") out.store = value.store;
  return out;
}

/**
 * `POST /structure`'s answer (R1-R10, R42), read: the structure and text, or the named refusal; null where the value is
 * neither.
 * @param {unknown} value the JSON of the member's answer
 * @returns {StructureRead | RefusalRead | null}
 */
export function readStructureAnswer(value) {
  if (!isObj(value) || !("ok" in value)) return null;
  if (value.ok === false) return readRefusal(value);
  if (value.ok !== true) return null;
  const tier = "tier" in value ? value.tier : undefined, notes = "notes" in value ? value.notes : undefined;
  const textIn = "text" in value ? value.text : undefined;
  if ((tier !== 1 && tier !== 2) || !isWords(notes)) return null;
  const over = envelopeTextOf(textIn);
  if (over) {
    const refusal = envelopeRefusalOf("refusal" in value ? value.refusal : undefined);
    if (tier !== 1 || !refusal || !("failure" in value) || value.failure !== "final") return null;
    /** @type {EnvelopeRead} */
    const read = { ok: true, tier, text: over, notes: [...notes], failure: "final", refusal };
    return read;
  }
  const text = tier2TextOf(textIn);
  const pages = "pages" in value ? value.pages : undefined, from = "from" in value ? value.from : undefined;
  const count = "count" in value ? value.count : undefined;
  if (!text || !isCount(pages) || !isCount(from) || !isCount(count)) return null;
  /** @type {TextRead} */
  const out = { ok: true, tier, text, notes: [...notes], pages, from, count };
  if ("partial" in value && value.partial === true) out.partial = true;
  return out;
}

/**
 * `GET /version`'s answer (R11), read; null where the value is not one.
 * @param {unknown} value the JSON of the member's answer
 * @returns {VersionRead | null}
 */
export function readVersionAnswer(value) {
  if (!isObj(value) || !("ok" in value) || value.ok !== true || !("name" in value) || value.name !== "pdf-worker"
      || !("version" in value) || typeof value.version !== "string") return null;
  return { ok: true, name: "pdf-worker", version: value.version };
}
