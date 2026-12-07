/* case-grammar tests: a case document spelled as its authors spell it (publication's fixture `caseDoc`, cut to the
   parts this module reads). */
import { createHash } from "node:crypto";

/** The SHA-256 of a value's text, in hex. @param {unknown} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
export const NOW = "2026-09-30T00:00:00Z";
/** A member's verifier name. @param {string} m @returns {string} */
export const V = (m) => `member:${m}`;

/**
 * A flat row as a test writes it: each field a value written as given.
 * @typedef {{readonly [field: string]: string | number | boolean | null | undefined}} FlatRow
 */
/** @param {string | number | boolean | null | undefined} v @returns {string} */
const scalar = (v) => (v === null || v === undefined ? "null" : typeof v === "string" ? `"${v}"` : String(v));
/** A block of flat rows, each field written as given (a string quoted), `key: []` when empty.
 *  @param {string} key @param {readonly FlatRow[]} list @returns {string[]} */
export const rowsOf = (key, list) => (list.length ? [`${key}:`, ...list.flatMap((r) => Object.entries(r)
  .map(([k, v], i) => `${i ? "   " : "  -"} ${k}: ${scalar(v)}`))] : [`${key}: []`]);

/** A document: front matter `format` (and `fm`, extra lines) then `body` lines.
 *  @param {string | null | undefined} format @param {readonly string[]} [fm] @param {readonly string[]} [body]
 *  @returns {string} */
export const doc = (format, fm = [], body = ["", "## Scope", "", "The question.", ""]) =>
  ["---", ...(format ? [`format: ${format}`] : []), "case_id: CASE-2026-0001", "case_edition: 1", ...fm, "---", ...body]
    .join("\n");

/**
 * The tension section's parts, as a test hands them.
 * @typedef {Object} TensionParts
 * @property {readonly FlatRow[]} rows
 * @property {readonly FlatRow[]} [sentences]
 * @property {string | null} [depth]
 * @property {readonly FlatRow[] | null} [unread]
 */
/** The tension section as case-authoring writes it: `{rows, sentences, depth?, unread?}`.
 *  @param {TensionParts} parts @returns {string[]} */
export const tensionLines = ({ rows, sentences = [], depth = null, unread = null }) => [
  `tensions_disclosed: ${rows.length}`,
  `tensions_highlighted: ${rows.filter((r) => r.unseen_other_side).length}`,
  ...(depth ? [`tensions_depth_stated: "${depth}"`] : []),
  ...(unread ? rowsOf("case_tensions_unread", unread) : []),
  ...rowsOf("case_tensions", rows), ...rowsOf("case_tension_sentences", sentences)];
