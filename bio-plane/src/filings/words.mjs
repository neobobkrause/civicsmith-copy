/* filings — the words it reads (requirements: `build/requirements/filings.md`, R51, R52; T50, N1116, N1132; DEC-258, DEC-259,
 * DEC-260). This module holds no member-facing English: every sentence it prepares or answers is the words
 * `words.json` holds for a key, read through setup-words' `word(key, vars)` (layer 1). This file is that one door, so the
 * keys read can be told (`wordsRead`) and compared with the `reads` list `words-reads.json` holds for this module. It adds
 * nothing to the words: it keeps no state of its own but the set of keys read, and does no I/O. */

import { word as read } from "../setup-words/index.mjs";
/** @import { WordVars, WordError } from "../setup-words/index.mjs" */

/** @type {Set<string>} */
const READ = new Set();

/** The English of `key`, each `{name}` filled from `vars` (setup-words R11): the key is recorded as read.
 *  @param {string} key a key `words.json` holds
 *  @param {WordVars} [vars] absent is no values
 *  @returns {string}
 *  @throws {WordError} UNKNOWN_WORD, WORD_VAR_MISSING (setup-words R11), passed through; the key is then not recorded */
export function word(key, vars = {}) {
  const out = read(key, vars);
  READ.add(key);
  return out;
}

/** A reason's values as this module reads them, by name. @typedef {{[name: string]: unknown}} Fields */
/** Whether a value is an object whose members can be read by name.
 *  @param {unknown} v
 *  @returns {v is Fields} */
const isFields = (v) => typeof v === "object" && v !== null;

/** K3997, CR-14: an undetermined reason another module answers as `{key, vars}` (civil-time, lines, action-clocks) said in
 *  words where this module builds a sentence a member reads: its key through `word`, each var that is itself a reason said
 *  first. Anything else (a string already said, a number) is answered as it came, never through `String()`.
 *  @template T
 *  @param {T} r a reason `{key, vars}`, or anything else
 *  @returns {T | string}
 *  @throws {WordError} for a reason whose key the list lacks or whose placeholder is unfilled */
export function said(r) {
  if (!r || typeof r !== "object" || !("key" in r) || typeof r.key !== "string") return r;
  /** @type {Record<string, unknown>} */
  const vars = {};
  const given = "vars" in r ? r.vars : undefined;
  for (const [k, v] of Object.entries(given && isFields(given) ? given : {})) vars[k] = said(v);
  return word(r.key, vars);
}

/** The keys this module has read in this process, sorted: what a test compares with the design's `reads` for it.
 *  @returns {string[]} */
export const wordsRead = () => [...READ].sort();

/** The keys it reads that `words-reads.json` does not list for it yet (the design lane lists them once it has them):
 *  R61's and R63's stake words, the design's DEC-231 keys for what travels with a stake. */
export const WORDS_OWED = Object.freeze(["stake.inmatter", "stake.source.action", "stake.source.project", "stake.unreadable",
                                              "state.undetermined"]);
