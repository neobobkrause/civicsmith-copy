/* case-checker at its interface: the case document's check reads each member's `{basis, references}` from the member's own
   bytes (R28), so a leg its references sever is not counted, as `strength` and the store's gate count it. Real case files
   (`./fixture.mjs`); the member's finding is rewritten in place, and only the publication checks' answer is read. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as CC from "../../../src/case-checker/index.mjs";
import * as CG from "../../../src/case-grammar/index.mjs";
import { caseFile, rows, A, MINUTES, MEMO } from "./fixture.mjs";
/** @import { FlatRow } from "./fixture.mjs" */

/** A value the test relies on being there: absent, the test fails here, where reading it threw a TypeError before.
 *  @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { if (v === null || v === undefined) assert.fail("missing"); return v; };
/** The `check` a publication check's finding names, read as `x.check` read it: a finding with none, or no object,
 *  answers undefined, and null or undefined fails the test (`present`), where reading it threw a TypeError before.
 *  @param {unknown} x @returns {unknown} */
const checkOf = (x) => { const o = present(x); return typeof o === "object" && o !== null && "check" in o ? o.check : undefined; };
/** @param {string} target @param {string | null} ground @returns {FlatRow} */
const leg = (target, ground) => ({ target, role: "supports", grade: "B", grade_axis: "capture", ground });
/** @param {string} target @param {string} status @returns {FlatRow} */
const cite = (target, status) => ({ target, rel: "cites", status });
/* A's bytes: its first leg ungrounded, its second leg grounded as "part 2" */
/** @param {readonly FlatRow[]} refs */
const memberText = (refs) => ["---", `id: ${A}`, "object_type: inquiry", `title: "${A}"`,
  ...rows("basis", [leg(MINUTES, null), leg(MEMO, "part 2")]), ...rows("references", refs), "---", "", `What ${A} found.`, ""].join("\n");
/** @param {readonly FlatRow[]} refs */
const publicationC28 = async (refs) => {
  const parts = caseFile({ mutate: (t) => t.set(CG.caseFilePath("finding", A), memberText(refs)) }).parts;
  const r = await CC.checkCaseFile({ parts });
  return r.publication_checks.findings.filter((x) => checkOf(x) === "C-2.8");
};

test("R28: the case document's check reads each member's basis with its references from the member's bytes: a grounded leg its references sever asks for no ground row", async () => {
  assert.deepEqual(await publicationC28([cite(MINUTES, "confirmed"), cite(MEMO, "severed")]), [],
    "MEMO's grounded leg is severed in A's bytes: no published ground row is asked for it");
});
