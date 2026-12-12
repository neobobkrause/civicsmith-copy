/* case-account's words, read by key from the design stream's list (`docs/development/ux-substrate/screens/words.json`;
   DEC-194, R16) through setup-words' reader (`readWordsFile`): `WORD(key)` is the key's `en` exactly, and a key the
   list lacks throws, so the test fails; `HAS(key)` says whether the list holds it. */
import { readWordsFile } from "../../../src/setup-words/build.mjs";
/** @import { WordsFile } from "../../../src/setup-words/build.mjs" */

/** The list as setup-words reads it: its words in the file's order. @type {WordsFile} */
export const LIST = readWordsFile();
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
