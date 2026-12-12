/* action-producers' words, read by key from the design stream's list (`words.json`, through setup-words' reader;
   DEC-194, R23): `WORD(key)` is the key's `en` exactly, and a key the list lacks throws, so the test fails. */
import { readWordsFile } from "../../../src/setup-words/build.mjs";

/** @type {Map<string, string>} */
const BY_KEY = new Map(readWordsFile().words.map((w) => [w.key, w.en]));

/** @param {string} key @returns {string} */
export function WORD(key) {
  const en = BY_KEY.get(key);
  if (en === undefined) throw new Error(`words.json holds no word ${key}`);
  return en;
}

/** A key's words with its `{placeholders}` filled, as the module fills them.
 * @param {string} key @param {Record<string, string | number | null | undefined>} [fills] @returns {string} */
export function FILLED(key, fills = {}) {
  return WORD(key).replace(/\{([a-z_]+)\}/g, (/** @type {string} */ _, /** @type {string} */ k) => { const v = fills[k]; return v === null || v === undefined ? "" : String(v); });
}
