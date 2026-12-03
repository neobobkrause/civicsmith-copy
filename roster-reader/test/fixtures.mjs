/* Fixtures for roster-reader's requirement-named tests.
 *
 * THE DOCUMENTS are real (R9): `roster-documents.json` (fifteen documents captured for this module; how,
 * in `capture.mjs` and the file's own note), and copies of docprofile's two real corpora,
 * `fw20-staff-directory.json` (the staff directory's four directories and five look-alikes) and
 * `fw18-doctypes.json` (FW-18's minutes, agenda, instrument and staff report), copied whole so this suite
 * does not depend on another module's test tree.
 *
 * THE VIEWS are built in the combined view's shape (`jurisdictions.combine`, its R13: each fact a
 * `{pattern: {re, flags}, basis, profile}` entry), by hand, because the vocabulary keys this module reads
 * (`roster_words`, `roster_headers`, `staff_titles`) enter the held profiles with the jurisdictions job
 * (T33-2) and its validator refuses them until then.
 *   - FIRST: the roster vocabulary proposed for the first profile (QUESTION J2), each entry's basis the
 *     fixture it was measured on. Where the documents come from is provenance, not a place in the product
 *     (layers.md, "No jurisdiction in the product", rule 6).
 *   - HARBOR: a made-up test profile in another vocabulary, so a test can show a reader following the view
 *     it is given and nothing else (R8).
 *   - EMPTY: a view with no vocabulary, which is a view (docprofile's reader view). */
import fs from "node:fs";
import { flattenText, makeLocator } from "../../docprofile/registry.mjs";
/** @import { DoctypeContext, Locate, ReaderView } from "../../docprofile/doctypes/index.mjs" */
/** @import { VocabularyEntry, Pattern } from "../../jurisdictions/types.mjs" */

/**
 * A real document captured for these tests (R9): where it was fetched, its hash, what it is, and its text as the plane
 * answered it (interface I2's text shape, read as docprofile's `readText` reads it).
 * @typedef {Object} CapturedDoc
 * @property {string} source
 * @property {string} sha256
 * @property {string} what
 * @property {string | CapturedText} text
 */
/**
 * A captured document's text as the plane answered it (I2): the whole text, and its pages.
 * @typedef {Object} CapturedText
 * @property {string} document
 * @property {object[]} pages
 */
/**
 * A document captured for this module (R9), with how many bytes it had, the tier the plane read it at, its pages and its
 * characters.
 * @typedef {CapturedDoc & {text: CapturedText, bytes: number, tier: number, pages: number, chars: number}} RosterDoc
 */
/**
 * A file of captured documents: its note, and the documents by key.
 * @typedef {Object} CapturedDocs
 * @property {string} note
 * @property {{[key: string]: CapturedDoc}} documents
 */
/**
 * This module's file of captured documents (R9).
 * @typedef {Object} RosterDocs
 * @property {string} note
 * @property {{[key: string]: RosterDoc}} documents
 */
/**
 * What a fact adds beside its pattern: the kind a self-naming word names, or the role a header word names.
 * @typedef {Object} FactExtra
 * @property {string} [kind]
 * @property {string} [role]
 */

/** @type {RosterDocs} */
export const ROSTER_DOCS = /** @type {RosterDocs} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/roster-documents.json", import.meta.url), "utf8")));
/** @type {CapturedDocs} */
export const FW20 = /** @type {CapturedDocs} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/fw20-staff-directory.json", import.meta.url), "utf8")));
/** @type {CapturedDocs} */
export const FW18 = /** @type {CapturedDocs} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/fw18-doctypes.json", import.meta.url), "utf8")));

/** @param {string} profile @param {string} re @param {string} [flags] @param {FactExtra} [extra] @returns {VocabularyEntry} */
const fact = (profile, re, flags, extra) => {
  /** @type {VocabularyEntry} */
  /** @type {Pattern} */
  const pattern = { re };
  if (flags) pattern.flags = flags;
  /** @type {VocabularyEntry} */
  const f = { pattern, basis: "TEST", profile };
  if (extra && extra.kind !== undefined) f.kind = extra.kind;
  if (extra && extra.role !== undefined) f.role = extra.role;
  return f;
};

/** @param {string} re @param {string} [flags] @param {FactExtra} [extra] @returns {VocabularyEntry} */
const F = (re, flags, extra) => fact("first-proposed", re, flags, extra);
/** Object.freeze, the view handed back as the reader view it is. @template T @param {T} o @returns {T} */
const frozen = (o) => { Object.freeze(o); return o; };

/** @type {ReaderView} */
const firstView = { vocabulary: {
  roster_words: [F("\\brosters?\\b", "i", { kind: "roster" }),
                 F("\\borgani[sz]ational\\s+chart\\b|\\borg\\.?\\s+chart\\b", "i", { kind: "chart" })],
  staff_titles: [F("(?:(?:Assistant|Deputy|Executive|Acting)\\s+)?(?:City Administrator|City Attorney|City Clerk(?: Staff)?|Director|Manager|Chief|Co-Chair|Vice Chair|Chair|Supervisor(?: I{1,3})?|Coordinator|Analyst(?: I{1,3})?|Inspector|Engineer|Custodian|Leader|Officer|Parliamentarian(?:\\(s\\))?|Accountant(?: I{1,3})?|Intern)")],
  roster_headers: [F("^(?:Full\\s+)?Name$", "i", { role: "name" }), F("^(?:Job\\s+)?Title$|^Position$", "i", { role: "title" }),
                   F("^(?:Department|Division|Organi[sz]ation)$", "i", { role: "unit" }), F("^Start(?:\\s+Date)?$", "i", { role: "start" }),
                   F("^End(?:\\s+Date)?$", "i", { role: "end" }), F("^As\\s+of$", "i", { role: "as_of" }),
                   F("^Employee\\s+(?:ID|No\\.?|Number)$", "i", { role: "employee_id" }),
                   F("^(?:Phone|E-?mail|Address|Home\\s+Address)$", "i", { role: "contact" })],
} };
export const FIRST = frozen(firstView);

/** @param {string} re @param {string} [flags] @param {FactExtra} [extra] @returns {VocabularyEntry} */
const H = (re, flags, extra) => fact("harbor-test", re, flags, extra);
/** @type {ReaderView} */
const harborView = { vocabulary: {
  roster_words: [H("\\bregister of officers\\b", "i", { kind: "roster" }), H("\\btable of organisation\\b", "i", { kind: "chart" })],
  staff_titles: [H("Harbourmaster|Selectperson|Warden|Clerk of Works")],
  roster_headers: [H("^Officer$", "i", { role: "name" }), H("^Rank$", "i", { role: "title" }), H("^Payroll No\\.?$", "i", { role: "employee_id" }),
                   H("^Telephone$", "i", { role: "contact" })],
} };
export const HARBOR = frozen(harborView);

/** @type {ReaderView} */
const emptyView = { vocabulary: {} };
export const EMPTY = frozen(emptyView);

/** A reader's context for one captured document: its I2 text flattened as docprofile's `readText` does,
 *  with the locator built from its own segment map.
 *  @param {CapturedDoc | undefined} doc @param {object} view @returns {DoctypeContext & {text: string, locate: Locate}} */
export function ctxOf(doc, view) {
  if (!doc) throw new TypeError("ctxOf: no captured document");
  const f = flattenText(doc.text);
  /** @type {string} */
  const text = f.text;
  const locate = makeLocator(f.segments);
  return { text, view, locate };
}

/** Every document the suite reads, by a prefixed key: `r:` this module's, `d:` fw20's, `s:` fw18's.
 *  @returns {{[key: string]: CapturedDoc}} */
export function allDocs() {
  /** @type {{[key: string]: CapturedDoc}} */
  const out = {};
  for (const [k, v] of Object.entries(ROSTER_DOCS.documents)) out[`r:${k}`] = v;
  for (const [k, v] of Object.entries(FW20.documents)) out[`d:${k}`] = v;
  for (const [k, v] of Object.entries(FW18.documents)) out[`s:${k}`] = v;
  return out;
}

/** Deep-freeze, so a test can show a function writes nothing into what it was given.
 *  @template T @param {T} o @returns {T} */
export function freeze(o) {
  if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) freeze(v); }
  return o;
}
