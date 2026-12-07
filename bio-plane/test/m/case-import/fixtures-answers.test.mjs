/* K5175 (fix round 10): the answers `fixtures.mjs` publishes for the five ops the screens and the door read are the real code's.
   Each is the door's answer over the module's real methods; each control reads or refuses as the real code does. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { rowOk, V } from "./fixture.mjs";
import { importedCasesAnswer, importedCaseAnswer, rerunStartAnswer, rerunPairAnswer, rerunReadAnswer, importRegradeAnswer } from "./fixtures.mjs";
import { LENS_LIMIT, RERUN_DISAGREEMENT, caseImportOps } from "../../../src/case-import/index.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { CaseImportOpsTable } from "../../../src/case-import/index.mjs" */

/** The door's ops as fixture.mjs's `door` runs them (`caseImportOps`: the stamps `viewer` and `by` in the query, every
 *  other field in the body), each then called by its own name, so its answer keeps its own type.
 *  @param {World} w @param {{viewer?: string | null, by?: string | null, readonly [field: string]: unknown}} [given] @returns {CaseImportOpsTable} */
function door(w, { viewer = null, by = null, ...fields } = {}) {
  const q = new URLSearchParams();
  if (viewer !== null) q.set("viewer", viewer);
  if (by !== null) q.set("by", by);
  return caseImportOps(w.ci, new URL(`http://x/?${q}`), fields);
}

const RERUN_PROJECT = "PRJ-2026-0001-rerun";
const RERUN_OWN1 = "INQ-2026-0101-own-transfers";

test("R4 R26 importedcases: the published answer is the door's answer over the real importedCases, the list draws both imports with their latest editions, and a viewer who is not an active member reads no import", async () => {
  const { w, answer } = await importedCasesAnswer();
  assert.deepEqual(answer, w.ci.importedCases({ viewer: V("alice") }), "the door answers what the module answers");
  assert.deepEqual([answer.ok, answer.count, answer.wrote], [true, 2, false]);
  assert.deepEqual(answer.imports.map((i) => [i.group, i.latest_edition]).sort(), [["other-group", 1], ["source-group", 2]]);
  const outsider = door(w, { viewer: V("dave") }).importedcases();
  assert.deepEqual([outsider.imports, outsider.count], [[], 0], "control: an invited member reads no import");
});

test("R4 importedcase: the published answer is the door's answer over the real importedCase; the latest edition by default, a named edition, and an edition no import holds is refused IMPORT_NO_SUCH_EDITION", async () => {
  const latest = await importedCaseAnswer();
  assert.deepEqual(latest.answer, latest.w.ci.importedCase({ import: latest.import, edition: null, viewer: V("alice") }));
  if (latest.answer.ok !== true) assert.fail(JSON.stringify(latest.answer));
  assert.deepEqual([latest.answer.ok, latest.answer.import, latest.answer.edition.edition, latest.answer.wrote], [true, latest.import, 2, false]);
  const first = await importedCaseAnswer({ edition: 1 });
  if (first.answer.ok !== true) assert.fail(JSON.stringify(first.answer));
  assert.equal(first.answer.edition.edition, 1, "the named edition");
  const none = await importedCaseAnswer({ edition: 9 });
  rowOk(none.answer, "IMPORT_NO_SUCH_EDITION");
});

test("R29 rerunstart: the published answer is the door's answer over the real rerunStart, one declaration of this module's own, and a second declaration of the same edition is refused RERUN_ALREADY writing nothing", async () => {
  const { w, import: importId, answer } = await rerunStartAnswer();
  if (answer.ok !== true) assert.fail(JSON.stringify(answer));
  assert.deepEqual([answer.ok, answer.project, answer.import, answer.edition, answer.by], [true, RERUN_PROJECT, importId, 1, "alice"]);
  assert.equal(w.count("case_import_reruns"), 1);
  const again = await rerunStartAnswer({ twice: true });
  rowOk(again.answer, "RERUN_ALREADY");
  assert.equal(again.w.count("case_import_reruns"), 1, "the refused declaration writes nothing");
});

test("R30 rerunpair: the published answer is the door's answer over the real rerunPair, and the pairing it states is the one rerunread reads back from the same world", async () => {
  const { w, answer } = await rerunPairAnswer();
  if (answer.ok !== true) assert.fail(JSON.stringify(answer));
  assert.deepEqual([answer.ok, answer.project, answer.edition, answer.withdrawn], [true, RERUN_PROJECT, 1, false]);
  const read = door(w, { viewer: V("alice"), project: RERUN_PROJECT }).rerunread();
  if (read.ok !== true) assert.fail(JSON.stringify(read));
  const f1 = read.reruns[0]?.findings.find((x) => x.finding === "INQ-2026-0001-transfers");
  assert.deepEqual(f1?.pairings.map((x) => x.own_finding), [RERUN_OWN1], "the pairing stands in the real read");
});

test("R31 rerunread: the published answer is the door's answer over the real rerunRead; the pairing is drawn once paired and not before, and the lens limit and disagreement note are the module's", async () => {
  const paired = await rerunReadAnswer({ paired: true });
  assert.deepEqual(paired.answer, paired.w.ci.rerunRead({ project: RERUN_PROJECT, viewer: V("alice") }), "the door answers what the module answers");
  if (paired.answer.ok !== true) assert.fail(JSON.stringify(paired.answer));
  assert.deepEqual([paired.answer.ok, paired.answer.project, paired.answer.reruns.length, paired.answer.wrote], [true, RERUN_PROJECT, 1, false]);
  assert.deepEqual([paired.answer.limit, paired.answer.disagreement_note], [LENS_LIMIT, RERUN_DISAGREEMENT]);
  const unpaired = await rerunReadAnswer({ paired: false });
  if (unpaired.answer.ok !== true) assert.fail(JSON.stringify(unpaired.answer));
  const f1 = unpaired.answer.reruns[0]?.findings.find((x) => x.finding === "INQ-2026-0001-transfers");
  assert.deepEqual([f1?.paired, f1?.pairings], [false, []], "control: nothing paired, nothing drawn as paired");
});

test("R29 R31 each published answer builds its own world, so no answer is shared between two calls", async () => {
  const a = await rerunStartAnswer();
  const b = await rerunStartAnswer();
  assert.notEqual(a.w, b.w);
  assert.deepEqual([a.w.count("case_import_reruns"), b.w.count("case_import_reruns")], [1, 1]);
});

test("R27 importregrade: the published answer is the door's answer over the real regradeImported; removed moves the lowered finding back with its statement named, as_published moves nothing, and each call builds its own world", async () => {
  const removed = await importRegradeAnswer({ lens: "removed" });
  assert.deepEqual(removed.answer, removed.w.ci.regradeImported({ import: removed.import, edition: 1, lens: "removed", viewer: V("alice") }),
    "the door answers what the module answers");
  if (removed.answer.ok !== true) assert.fail(JSON.stringify(removed.answer));
  assert.deepEqual([removed.answer.ok, removed.answer.lens, removed.answer.edition, removed.answer.wrote], [true, "removed", 1, false]);
  const f1 = removed.answer.findings.find((f) => f.finding === "INQ-2026-0001-transfers");
  assert.deepEqual([f1?.moved, f1?.because?.map((c) => c.statement)], [true, ["scrutiny-official-statements"]], "the lowered grade moves under removed");
  const published = await importRegradeAnswer({ lens: "as_published" });
  if (published.answer.ok !== true) assert.fail(JSON.stringify(published.answer));
  assert.equal(published.answer.findings.some((f) => f.moved), false, "control: as published, nothing moved");
  assert.notEqual(removed.w, published.w);
});
