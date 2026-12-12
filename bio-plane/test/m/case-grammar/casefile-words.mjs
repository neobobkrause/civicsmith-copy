/* case-grammar's reader of R13's manifest reasons as the source spells them: each `localize` call of `casefile.mjs`, read
   from this module's own folder, so another module's test (case-checker R27: the program carries these words) names the
   reasons through case-grammar, never by a path into its folder (S5). A test helper, as other modules' are. */
import { readFileSync } from "node:fs";
import { callsOf } from "../../../src/setup-words/build.mjs";
/** @import { Call } from "../../../src/setup-words/build.mjs" */

/** R13: the file whose `localize` calls spell `caseFileManifestCheck`'s reasons, from this module's own anchor. */
const CASEFILE_SOURCE = new URL("../../../src/case-grammar/casefile.mjs", import.meta.url);

/**
 * R13: every `localize` call of `casefile.mjs` whose id is one of `caseFileManifestCheck`'s reasons
 * (`case-grammar.casefile.*`), in source order, each `{id, en, line}` as setup-words' `callsOf` reads it.
 * @returns {Call[]}
 * @throws {Error} when the source cannot be read or parsed, as `callsOf` says
 */
export function caseFileReasonCalls() {
  return callsOf(readFileSync(CASEFILE_SOURCE, "utf8"), "casefile.mjs").filter((c) => c.id.startsWith("case-grammar.casefile."));
}
