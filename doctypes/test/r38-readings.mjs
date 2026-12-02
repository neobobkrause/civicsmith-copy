/* R38's reference: what the policy and the regulation type parse from each fixture reading, as digests, so a test can
 * say the bounded parses give the answers they gave before (`fixtures/r38-answers.json`, written by
 * `make-r38-answers.mjs`). Nothing here is the module under test. */
import { DOCTYPES } from "../index.mjs";
import { flattenText, makeLocator } from "../../docprofile/readtext.mjs";
import { sha, messageOf } from "./r37-readings.mjs";
/** @import { FixtureReading } from "./r37-readings.mjs" */
/** @import { Locate } from "../index.mjs" */

/**
 * One type's parse of a reading: its digest, or the message of what it threw.
 * @typedef {string | {threw: string}} ParseAnswer
 */
/**
 * The parse of `policy` and of `regulation` over one reading, by the type's key (`fixtures/r38-answers.json`'s `readings`).
 * @typedef {{[typeKey: string]: ParseAnswer}} ParsesAnswer
 */

/** The parse of `policy` and of `regulation` over one reading, each as a digest (a parse that throws is its message).
 *  @param {FixtureReading} reading
 *  @returns {ParsesAnswer} */
export function parsesOf(reading) {
  const flat = flattenText(reading.supplied);
  /** @type {Locate} */
  const locate = makeLocator(flat.segments);
  /** @type {ParsesAnswer} */
  const out = {};
  for (const key of ["policy", "regulation"]) {
    const t = DOCTYPES.find((x) => x.key === key);
    try {
      if (!t) throw new TypeError("Cannot read properties of undefined (reading 'parse')");
      out[key] = sha(t.parse({ ...reading.ctx, text: flat.text, at: null, locate, alsoSatisfies: () => [] }));
    }
    catch (e) { out[key] = { threw: messageOf(e) }; }
  }
  return out;
}
