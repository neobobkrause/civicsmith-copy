/* case-grammar — the people a case names and its signers' ties, as the case document carries them (requirements:
 * `build/requirements/case-grammar.md` R21, with R6; K1816, copied from `case-disclosures` R28's spelling, whose bytes
 * are kept exactly). `case-disclosures` decides who may be named and on what basis (its R24–R27) and answers its R28
 * through these four functions, keeping no copy; `case-authoring` writes the blocks with them; `ratification` R41 reads
 * the signed document's ties back with `memberTiesOf` (`ratification` is earlier than `case-disclosures`, so the one
 * spelling sits here, beside every other case-document block). Pure; nothing here throws.
 *
 * THE BLOCKS (flat rows, K549), as R1's blocks are:
 *   people:       one row per person `case-disclosures` R25 passed: `person`, `places` (where the case names them),
 *                 `basis` (the basis kind), `citation` (its reference, never a judgment of the person), `words`.
 *   member_ties:  one row per tie a signer attests (`case-disclosures` R27): `row` (`attestation` or `tie`), `signer`,
 *                 `at`, `entity`, `kind`, `level`, `shown`.
 *
 * THE BYTES ARE `case-disclosures`' as they were before the move: the quoted fields through `fmSafe`, the others bare, an
 * empty block its key alone. A row that is not an object, or that cannot be spelled, is not written (where the old
 * spelling threw). A document without a block reads back as an empty list, each field a string or null. */

import { fmSafe } from "./blocks.mjs";
import { isList, isRow, objects } from "./kinds.mjs";
/** @import { Row } from "./kinds.mjs" */

/**
 * R21: one `people:` row read back, each field a string or null.
 * @typedef {{person: string | null, places: string | null, basis: string | null, citation: string | null,
 *   words: string | null}} PersonRow
 */
/**
 * R21: one `member_ties:` row read back, each field a string or null.
 * @typedef {{row: string | null, signer: string | null, at: string | null, entity: string | null, kind: string | null,
 *   level: string | null, shown: string | null}} MemberTieRow
 */

/** R21: the fields of a `people:` row and of a `member_ties:` row, in the order they are written.
 *  @type {readonly string[]} */
export const PEOPLE_FIELDS = Object.freeze(["person", "places", "basis", "citation", "words"]);
/** @type {readonly string[]} */
export const MEMBER_TIE_FIELDS = Object.freeze(["row", "signer", "at", "entity", "kind", "level", "shown"]);

/** @param {unknown} v @returns {string} */
const q = (v) => (v == null ? "null" : `"${fmSafe(v)}"`);
/** @param {unknown} v @returns {string} */
const bare = (v) => (v == null ? "null" : String(v));
/* The block's lines: its key, then each row's lines; a row that cannot be spelled is left out, so the writer never
   throws. */
/** @param {string} key @param {unknown} rows @param {(r: Row) => string[]} spell @returns {string[]} */
const block = (key, rows, spell) => [`${key}:`, ...objects(rows).flatMap((r) => {
  try { return spell(r); } catch { return []; }
})];

/** R21: the `people:` block's lines, from rows `{person, places, basis, citation, words}`, in the order given.
 *  @param {unknown} rows
 *  @returns {string[]} */
export function peopleLines(rows) {
  return block("people", rows, (r) => [
    `  - person: ${bare(r.person)}`,
    `    places: ${q(r.places)}`,
    `    basis: ${bare(r.basis)}`,
    `    citation: ${q(r.citation)}`,
    `    words: ${q(r.words)}`]);
}

/** R21: the `member_ties:` block's lines, from rows `{row, signer, at, entity, kind, level, shown}`, in the order given.
 *  @param {unknown} rows
 *  @returns {string[]} */
export function memberTieLines(rows) {
  return block("member_ties", rows, (r) => [
    `  - row: ${bare(r.row)}`,
    `    signer: ${q(r.signer)}`,
    `    at: ${q(r.at)}`,
    `    entity: ${bare(r.entity)}`,
    `    kind: ${bare(r.kind)}`,
    `    level: ${bare(r.level)}`,
    `    shown: ${q(r.shown)}`]);
}

/** @param {unknown} v @returns {string | null} */
const str = (v) => (v == null ? null : String(v));
/* A block read back from parsed front matter: each object row, read field by field, each field a string or null (`read`
   reads the fields in the order they are written); `[]` for no block, and for anything that cannot be read. */
/**
 * @template T
 * @param {unknown} fm
 * @param {string} key
 * @param {(r: Row) => T} read
 * @returns {T[]}
 */
const readBack = (fm, key, read) => {
  try {
    if (!isRow(fm) || !isList(fm[key])) return [];
    return objects(fm[key]).map((r) => read(r));
  } catch {
    return [];
  }
};

/** R21: the `people:` block read back from parsed front matter, in the document's order; `[]` for a document without
 *  it. Pure; never throws.
 *  @param {unknown} fm a case document's parsed front matter
 *  @returns {PersonRow[]} */
export function peopleOf(fm) {
  return readBack(fm, "people", (r) => ({ person: str(r.person), places: str(r.places), basis: str(r.basis),
                                          citation: str(r.citation), words: str(r.words) }));
}

/** R21: the `member_ties:` block read back from parsed front matter, in the document's order; `[]` for a document
 *  without it. Pure; never throws.
 *  @param {unknown} fm a case document's parsed front matter
 *  @returns {MemberTieRow[]} */
export function memberTiesOf(fm) {
  return readBack(fm, "member_ties", (r) => ({ row: str(r.row), signer: str(r.signer), at: str(r.at),
                                               entity: str(r.entity), kind: str(r.kind), level: str(r.level),
                                               shown: str(r.shown) }));
}
