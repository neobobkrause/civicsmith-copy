/* case-account's words, read by key from the design stream's list (`docs/development/ux-substrate/screens/words.json`;
   DEC-194, R16): `WORD(key)` is the key's `en` exactly, and a key the list lacks throws, so the test fails; `HAS(key)`
   says whether the list holds it. */
import { readFileSync } from "node:fs";

/** One word of the list: its key and its `en`, and the fields this test does not read. @typedef {{readonly key: string, readonly en: string, readonly [field: string]: unknown}} Word */
/** The list as this test reads it: its words, and the fields it does not read. @typedef {{readonly words: readonly Word[], readonly [field: string]: unknown}} WordsList */

/** Is `v` a word of the list? @param {unknown} v @returns {v is Word} */
const isWord = (v) => !!v && typeof v === "object" && "key" in v && typeof v.key === "string" && "en" in v && typeof v.en === "string";
/** The parsed list, as this test reads it; a list of another shape throws, so the test fails.
 *  @param {unknown} v @returns {WordsList} */
function wordsList(v) {
  if (v && typeof v === "object" && "words" in v && Array.isArray(v.words)) {
    const words = v.words;
    if (words.every(isWord)) return { ...v, words };
  }
  throw new Error("words.json is not a list of words");
}

/** @type {WordsList} */
export const LIST = wordsList(JSON.parse(readFileSync(new URL("../../../../docs/development/ux-substrate/screens/words.json", import.meta.url), "utf8")));
/** @type {Map<string, string>} */
const BY_KEY = new Map(LIST.words.map((w) => [w.key, w.en]));

/** @param {string} key @returns {boolean} */
export const HAS = (key) => BY_KEY.has(key);

/** @param {string} key a key of words.json @returns {string} the key's `en` @throws {Error} when the list holds no such key */
export function WORD(key) {
  const en = BY_KEY.get(key);
  if (en === undefined) throw new Error(`words.json holds no word ${key}`);
  return en;
}
