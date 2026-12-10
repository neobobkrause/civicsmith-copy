/* run-rules' words, read by key from the design stream's list (`docs/development/ux-substrate/screens/words.json`;
   DEC-194, N913, R31): `WORD(key)` is the key's `en` exactly, and a key the list lacks throws, so the test fails. */
import { readFileSync } from "node:fs";

const LIST = JSON.parse(readFileSync(new URL("../../../../docs/development/ux-substrate/screens/words.json", import.meta.url), "utf8"));
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** @type {[string, string][]} */
const PAIRS = [];
if (typeof LIST === "object" && LIST !== null && "words" in LIST && isList(LIST.words))
  for (const w of LIST.words)
    if (typeof w === "object" && w !== null && "key" in w && "en" in w && typeof w.key === "string" && typeof w.en === "string")
      PAIRS.push([w.key, w.en]);
const BY_KEY = new Map(PAIRS);

/** The word `key`'s `en`, exactly; a key the list lacks throws.
 *  @param {string} key @returns {string} */
export function WORD(key) {
  const en = BY_KEY.get(key);
  if (en === undefined) throw new Error(`words.json holds no word ${key}`);
  return en;
}
