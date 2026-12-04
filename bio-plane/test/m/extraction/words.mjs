/* extraction's words, read by key from the design stream's list (`docs/development/ux-substrate/screens/words.json`,
   which setup-words holds and answers as `WORD_ROWS`, its rows of origin "design" being that file's words;
   DEC-190, R27, R47, R71): `WORD(key)` is the key's `en` exactly, and a key the list lacks throws, so the test fails. */
import { WORD_ROWS } from "../../../src/setup-words/index.mjs";

/** @type {Map<string, string>} */
const BY_KEY = new Map(WORD_ROWS.filter((r) => r[5] === "design").map((r) => [r[0], r[1]]));

/**
 * @param {string} key a key of words.json
 * @returns {string} the key's `en`, placeholders as written
 * @throws {Error} when words.json holds no such key
 */
export function WORD(key) {
  const en = BY_KEY.get(key);
  if (en === undefined) throw new Error(`words.json holds no word ${key}`);
  return en;
}
