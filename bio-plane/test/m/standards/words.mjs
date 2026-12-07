/* standards' words in tests, read by key through `setup-words` (R59; N1132): `WORD(key, vars)` is `word`, so a test holds a
   key and never a sentence, and a key the list lacks throws. `HAS(key)` is `hasWord`. */
import { word, hasWord } from "../../../src/setup-words/index.mjs";

/** @import { WordVars } from "../../../src/setup-words/index.mjs" */

/** @param {string} key @param {WordVars} [vars] @returns {string} */
export const WORD = (key, vars) => word(key, vars);
/** @param {string} key @returns {boolean} */
export const HAS = (key) => hasWord(key);
