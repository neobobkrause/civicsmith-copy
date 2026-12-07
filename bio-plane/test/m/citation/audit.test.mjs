/* citation: what `cite`, `sever` and `reinstate` write is a document the check catalogue accepts (R2, R4), read back
   through record-core's audit, a different door from the one that wrote it. Converted from the old battery's
   `citeproject-inquiry` (legacy-tests T17, citation's share: "op=audit finds no error on what cite/sever/reinstate
   rewrote"; T47: and `drawQuestion`, R14, and `sever`/`reinstate` on a question, R15); its affordances arms are
   `affordances`'. The documents here are whole ones the catalogue passes before any
   act, so a finding after one is the act's. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V, T0, sha } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { CitationWorld } from "./fixture.mjs" */
/** @import { AuditReport } from "../../../src/record-core/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */

const ANN = { viewer: V("ann"), owner: "o", author: "member:ann", identity: V("ann") };
const DOC = "INFO-2026-0101-ledger", DOC2 = "INFO-2026-0102-minutes";
const QUESTION = "INQ-2026-0101-transfer", QUESTION2 = "INQ-2026-0102-process";

/** @param {string | null} id @param {string} type @param {string} state @returns {string[]} */
const core = (id, type, state) => ["---", ...(id ? [`id: ${id}`] : []), `object_type: ${type}`, `schema: ${type}@1`,
  `current_state: ${state}`, "prior_state: null", `created: "${T0}"`, `last_updated: "${T0}"`,
  "produced_by:", "  mode: human", "  capability_tier: member", "group: test-group", "references: []", "state_history: []",
  "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []"];
/** @param {string} id @returns {string} */
const infoMd = (id) => [...core(id, "information", "collected"), `title: "Ledger ${id}"`, "criticality: supporting",
  "source_status: unchanged", `content_hash: "sha256:${"0".repeat(64)}"`, "source:", `  locator: "https://example.org/${id}"`,
  '  authority: "Example Board"', '  retrieved: "2026-07-01"', "monitoring:", "  enabled: false", "  frequency: none",
  "  last_checked: null", "---", "", "## Summary", "", "A captured document.", "", "## Provenance Notes", "",
  "Hashed at receipt.", "", "## Session Log", "", "## Review Notes", ""].join("\n");
/** @param {string} id @returns {string} */
const inquiryMd = (id) => [...core(id, "inquiry", "open"), 'title: "Did the transfer follow the adopted process?"',
  "surfaced_by: human", "recheck_triggers:", "  - text: Revisit after the next budget cycle",
  "    description: The adopted budget may restate the transfer basis.", "---", "",
  "## Question", "", "Did the transfer follow the adopted process?", "", word("conformance.rests"), "", "## Conclusion", "",
  word("conformance.falsify"), "", "## Session Log", "", "## Review Notes", ""].join("\n");
/** @param {string} title @returns {string} */
const projectMd = (title) => [...core(null, "project", "forming"), `title: "${title}"`, 'objective: "Find out."', "---", "",
  "## Thesis Summary", "", "Working frame.", "", "## Open Questions", "", "1. The question.", "", "## Ruled Out", "",
  "Nothing yet.", "", "## Session Log", "", "## Review Notes", ""].join("\n");

function setup() {
  const w = world();
  for (const id of [DOC, DOC2]) {
    const bytes = `the bytes of ${id}`;
    w.put(id, infoMd(id), { captures: [{ path: "snapshots/a.txt", text: bytes, sha: sha(bytes) }] });
  }
  for (const id of [QUESTION, QUESTION2]) w.put(id, inquiryMd(id));
  const caseA = w.put(null, projectMd("The oversight case"), { author: V("ann"), owner: "ann" }).bundleId;
  const caseB = w.put(null, projectMd("The budget case"), { author: V("ann"), owner: "ann" }).bundleId;
  return { w, caseA, caseB };
}
/** @param {CitationWorld} w */
const audit = (w) => w.record.auditPass({ after: "", limit: 50, visible: () => true });
/** @param {AuditReport} a @param {string[]} ids */
const findingsOn = (a, ids) => a.offenders.filter((o) => ids.includes(o.bundleId));
/* The entries of a list in `id`'s frontmatter (`references`, `basis`), each a map; a document without them fails. */
/** @param {CitationWorld} w @param {string} id @param {string} key @returns {FrontMap[]} */
function listIn(w, id, key) {
  const fm = w.fm(id);
  if (!fm) return assert.fail(`${id} has no frontmatter`);
  const list = fm[key];
  if (!Array.isArray(list)) return assert.fail(`${id}'s ${key} is not a list`);
  return list.map((e) => (e !== null && typeof e === "object" && !Array.isArray(e) ? e : assert.fail(`${id}'s ${key} holds a non-map`)));
}
/* `id`'s row version now; a bundle not held fails. */
/** @param {CitationWorld} w @param {string} id @returns {number} */
function rowVersion(w, id) {
  const head = w.record.head(id);
  if (!head) return assert.fail(`${id} is not held`);
  return head.rowVersion;
}

test("R2, R4: every case and question cite, sever and reinstate rewrote passes the catalogue's audit, before, between and after the withdrawal", async () => {
  const { w, caseA, caseB } = setup();
  const citing = [caseA, caseB, QUESTION, QUESTION2];
  /* The baseline: the whole corpus is clean before any act, so every finding below would be an act's. */
  const before = await audit(w);
  assert.deepEqual([before.checked, before.clean, before.withErrors, before.offenders], [6, 6, 0, []]);
  const versions = citing.map((id) => ({ id, was: rowVersion(w, id) }));

  /* A case draws on a question and a document; a second case on the same question; a question rests on a document
     (pinned) and on another question. No citation is hand-authored: every one is written by the act. */
  const s1 = await w.select([QUESTION, DOC]);
  assert.equal(w.cit.cite({ project: caseA, handle: s1, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, note: "the budget team is asking this too" }).ok, true);
  const s2 = await w.select([QUESTION]);
  assert.equal(w.cit.cite({ project: caseB, handle: s2, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, note: "the oversight team too" }).ok, true);
  const s3 = await w.select([DOC2, QUESTION2]);
  assert.equal(w.cit.cite({ project: QUESTION, handle: s3, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, role: "cuts_against", note: "against" }).ok, true);
  const s4 = await w.select([DOC]);
  assert.equal(w.cit.cite({ project: QUESTION2, handle: s4, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, role: "supports" }).ok, true);
  const cited = await audit(w);
  assert.deepEqual([cited.checked, cited.withErrors, findingsOn(cited, citing)], [6, 0, []]);

  /* The withdrawal, a status change recorded in the document, and the restoration. */
  const sq = await w.select([QUESTION]);
  assert.equal(w.cit.sever({ project: caseA, handle: sq, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "the audit answered this" }).ok, true);
  const severed = await audit(w);
  assert.deepEqual([severed.withErrors, findingsOn(severed, citing)], [0, []]);
  assert.equal(listIn(w, caseA, "references").find((e) => e.target === QUESTION)?.status, "severed");
  assert.equal(w.cit.reinstate({ project: caseA, handle: sq, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "the question is live again" }).ok, true);
  const after = await audit(w);
  assert.deepEqual([after.checked, after.clean, after.withErrors, after.offenders], [6, 6, 0, []]);

  /* Every citing document was really rewritten: the audit read the acts' bytes, not the fixture's. */
  for (const { id, was } of versions) assert.ok(rowVersion(w, id) > was, id);
  assert.deepEqual(listIn(w, caseA, "references").map((e) => [e.target, e.status]).sort(),
                   [[DOC, "confirmed"], [QUESTION, "confirmed"]]);
  assert.deepEqual(listIn(w, QUESTION, "basis").map((l) => [l.target, l.role]), [[DOC2, "cuts_against"], [QUESTION2, "cuts_against"]]);
});

test("R2, R4: the audit that finds the acts' documents clean is not blind — a citing document the catalogue refuses is counted", async () => {
  const { w, caseA } = setup();
  const s = await w.select([DOC]);
  assert.equal(w.cit.cite({ project: caseA, handle: s, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity }).ok, true);
  w.revise(caseA, w.md(caseA).replace("## Thesis Summary", "## Something Else"));
  const a = await audit(w);
  assert.equal(a.withErrors, 1);
  assert.deepEqual(a.offenders.map((o) => o.bundleId), [caseA]);
});

test("R15, R14: a question whose leg was severed and reinstated, and a case a question was drawn into, pass the catalogue's audit at every step", async () => {
  const { w, caseA } = setup();
  const s = await w.select([DOC, QUESTION2]);
  assert.equal(w.cit.cite({ project: QUESTION, handle: s, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, role: "supports", note: "rests on both" }).ok, true);
  assert.equal(w.cit.drawQuestion({ project: caseA, inquiry: QUESTION, viewer: ANN.viewer, author: ANN.author, identity: ANN.identity, note: "drawn in" }).ok, true);
  const clean = async (/** @type {string} */ label) => {
    const a = await audit(w);
    assert.deepEqual([a.withErrors, findingsOn(a, [QUESTION, caseA])], [0, []], label);
  };
  await clean("cited and drawn");
  assert.equal(w.cit.sever({ project: QUESTION, handle: s, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "the ledger was restated" }).ok, true);
  assert.deepEqual(listIn(w, QUESTION, "references").map((e) => [e.target, e.status]), [[DOC, "severed"], [QUESTION2, "severed"]]);
  await clean("severed");
  assert.equal(w.cit.reinstate({ project: QUESTION, handle: s, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "the restatement was withdrawn" }).ok, true);
  await clean("reinstated");
  assert.deepEqual(listIn(w, QUESTION, "basis").map((l) => [l.target, l.role]), [[DOC, "supports"], [QUESTION2, "supports"]]);
  assert.deepEqual(listIn(w, caseA, "references").map((e) => [e.target, e.status]), [[QUESTION, "confirmed"]]);
});
