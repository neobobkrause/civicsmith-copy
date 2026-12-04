/* Records the first tick's answer of each case in `r7-classify-cases.mjs` into fixtures/r7-classify-answers.json. Run on the code before a
   change to the classification's call site (G88), so the test's "same answer" is the answer the code gave, never a hand-written one:
   node bio-plane/test/m/reading-pipeline/make-r7-classify-answers.mjs */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CASES, firstTick } from "./r7-classify-cases.mjs";
/** @import { ReadAnswer } from "../../../src/reading-pipeline/index.mjs" */

/** @type {{[name: string]: ReadAnswer}} */
const out = {};
/* the answer as JSON keeps it: a ReadAnswer, less its undefined members */
/** @type {[string, () => string][]} the cases, by name, in the order CASES states them */
const named = [["plain", CASES.plain], ["winner", CASES.winner], ["minutes", CASES.minutes]];
for (const [name, make] of named) out[name] = /** @type {ReadAnswer} */ (JSON.parse(JSON.stringify(await firstTick(make()))));
writeFileSync(fileURLToPath(new URL("./fixtures/r7-classify-answers.json", import.meta.url)), JSON.stringify(out, null, 1) + "\n");
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.reading ? ("content_type" in v.reading ? v.reading.content_type : undefined) : "?"} ${JSON.stringify(v).length} bytes`).join("\n"));
