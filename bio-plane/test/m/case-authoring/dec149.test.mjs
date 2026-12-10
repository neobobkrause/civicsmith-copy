/* case-authoring (T34-48; N664, DEC-149, K1799): every member-facing string this module writes that called the group's
   Civicsmith "this instance", "this copy", "this plane" or "the plane" says "your group's Civicsmith", or, in the case
   document (which a reader outside the group also reads), is worded so it needs no name. Each changed string is driven
   through the module's interface and named here; model- and operator-facing text and comments are not asked. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, AUTHORED, T0, readingLines, currentLines } from "./fixture.mjs";
import { caseAuthoringOps, PUBLISH_ACT_CHECKS, CASE_DERIVATION_CHECKS, caseDocumentText,
         searchedSection } from "../../../src/case-authoring/index.mjs";
import { calculationBodyLines } from "../../../src/case-authoring/document.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
import { membersOf } from "./read.mjs";
/** @import { World, WorldOptions } from "./fixture.mjs" */
/** @import { Inquiry } from "../../../src/inquiry/index.mjs" */

const DOC = "INFO-2026-0001-a", Q = "INQ-2026-0001-q", C1 = "CALC-2026-0001";
const ALICE = "member:alice";
const YOURS = word("queue.capture-completed-unattended.who");
/* the names DEC-149 retires for the group's Civicsmith, in any of this module's member-facing words */
const RETIRED = /\b(this|the) (plane|instance|copy)\b|\binstance statement\b/i;
/** A value past the kind the fixture states for it, handed as it is: its kind left unstated, as the test hands what a
 *  caller may send outside the stated domain (ARCH: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;
/** @param {unknown} text @param {...string} wanted */
const says = (text, ...wanted) => { for (const s of wanted) assert.ok(String(text).includes(s), `says: ${s}`);
                                    assert.doesNotMatch(String(text), RETIRED); };

/** @param {WorldOptions} [opts] */
function setup(opts) {
  const w = world(opts);
  for (const m of ["alice", "bo"]) w.member(m);
  w.doc(DOC);
  w.finding(Q, [{ target: DOC }]);
  const P = w.project("Team", "alice", [Q]);
  w.join(P, "bo");
  return { w, P };
}
/** The stored case document's text of the edition `r` names (its `caseId` and `edition`).
 *  @param {World} w @param {unknown} r @returns {string} */
const docText = (w, r) => String(w.row(`SELECT text FROM case_documents WHERE case_id=? AND edition=?`, membersOf(r).caseId,
  membersOf(r).edition)?.text);

test("R29, R56 (DEC-149): C-136.1's translation and CALCULATION_NOT_DISCLOSED's detail say a calculation differs when your group's Civicsmith recomputes it", async () => {
  assert.equal(PUBLISH_ACT_CHECKS.CALCULATION_NOT_DISCLOSED.translation, word("refusal.CALCULATION_NOT_DISCLOSED"));
  says(PUBLISH_ACT_CHECKS.CALCULATION_NOT_DISCLOSED.translation, YOURS);
  /* the refusal, through op=publish, over a calculation that differs on recompute (calculations at its interface) */
  const calculations = {
    read: async (/** @type {{calcId: unknown}} */ { calcId }) => ({ ok: true, found: true, calc_id: calcId, method_version: "bio-calc/1",
      calculation: { calc_id: calcId, recipe: { steps: [{ id: "t", op: "sum" }], output: "t" }, method_version: "bio-calc/1",
                     results: {}, inputs: [{ name: "ledger", kind: "table", sha: "a".repeat(64) }] },
      inputs: [{ name: "ledger", table: "a".repeat(64) }], grade: { inputs: [] } }),
    recompute: async (/** @type {{calcId: unknown}} */ { calcId }) => ({ ok: true, calc_id: calcId, agrees: false }) };
  /** @param {Inquiry} real @returns {Inquiry} */
  const inquiry = (real) => new Proxy(real, { get: (t, k) => (k === "basisFor"
    ? (/** @type {string | null | undefined} */ id, /** @type {{limit?: unknown}} */ o) => { const b = t.basisFor(id, o); return b && b.ok !== false && id === Q
        ? { ...b, legs: [...b.legs, { ord: 100, target_id: C1, target_type: "calculation", role: "supports" }] } : b; }
    : typeof Reflect.get(t, k) === "function" ? Reflect.get(t, k).bind(t) : Reflect.get(t, k)) });
  const { w, P } = setup({ inquiry, deps: { calculations, workbooks: { readWorkbook: async () => ({ ok: true, found: false }) } } });
  const r = membersOf(await caseAuthoringOps(w.ca, new URL(`http://do/publishcase?author=alice&viewer=${encodeURIComponent(V("alice"))}&project=${P}`),
    { ...AUTHORED, targets: [Q], roles: { [Q]: "load_bearing" } }).publishcase());
  assert.deepEqual([r.reason, r.translation], ["CALCULATION_NOT_DISCLOSED", PUBLISH_ACT_CHECKS.CALCULATION_NOT_DISCLOSED.translation]);
  says(r.detail, YOURS);
});

test("R3 (DEC-149): NO_SCOPE's detail says a scope your group's Civicsmith wrote is not a scope the group made", () => {
  const { w, P } = setup();
  const r = membersOf(w.publish(P, "alice", [Q], { scope: "" }));
  assert.equal(r.reason, "NO_SCOPE");
  assert.equal(r.detail, localize("case-authoring.index.a_published_case_states_its", "a published case states its own SCOPE — what brought these findings together and what question the case as a whole answers. It is authored by the team and never derived from the findings' titles: a scope your team's Civicsmith wrote is not a scope the team made (DEC-44). Completeness says what the case left OUT; scope says what it is ABOUT."));
  says(r.detail, YOURS);
});

test("R4 (DEC-149): NOT_CONCLUDED's detail for an undetermined stance says the project's latest entry names an act your group's Civicsmith does not know", () => {
  const w = world();
  w.member("alice"); w.doc(DOC);
  w.finding(Q, [{ target: DOC }], { state: "open", lines: readingLines("first", [DOC]) });
  const P = w.project("Team", "alice", [Q], { extra: [...currentLines(Q), "conclusions:", `  - inquiry: "${Q}"`,
    `    act: "reconsidered"`, `    at: "${T0}"`, `    by: "${ALICE}"`] });
  const r = membersOf(w.publish(P, "alice", [Q]));
  assert.deepEqual([r.reason, r.why], ["NOT_CONCLUDED", "project_stance_undetermined"]);
  says(r.detail, YOURS);
});

test("R29 (DEC-149): every row of this module's own two families names no retired word (C-82's rows, moved to case-inputs R12, are its own to answer, T47)", () => {
  for (const row of [...Object.values(PUBLISH_ACT_CHECKS), ...Object.values(CASE_DERIVATION_CHECKS)])
    assert.doesNotMatch(row.translation, RETIRED, row.check);
});

test("R14 (DEC-149; the writer case-inputs R3 answers): the statement's writer, stated in the case document — a named draft or a draft from before authors were recorded, and drafts whose arguments cannot be read — needs no name for the group's Civicsmith", () => {
  /* a named draft that records no author */
  const a = setup();
  a.w.draft("DRAFT-2026-0001", a.P, { statement: AUTHORED.statement }, { statementBy: unstated(null) });
  const named = membersOf(a.w.publish(a.P, "alice", [Q], { draft: "DRAFT-2026-0001" }));
  assert.equal(membersOf(named.completeness).statement_by, null);
  says(membersOf(named.completeness).statement_by_stated);
  assert.ok(docText(a.w, named).includes(localize("case-authoring.document.who_wrote_this_statement", "**Who wrote this statement.** {stated}",
    { stated: membersOf(named.completeness).statement_by_stated })));
  /* a draft holding the sentence that records no author, none named */
  const b = setup();
  b.w.draft("DRAFT-2026-0001", b.P, { statement: AUTHORED.statement }, { statementBy: unstated(null) });
  const unrecorded = membersOf(b.w.publish(b.P, "alice", [Q]));
  assert.equal(membersOf(unrecorded.completeness).statement_by, null);
  says(membersOf(unrecorded.completeness).statement_by_stated);
  /* a draft at this identity whose arguments will not parse */
  const c = setup();
  c.w.st.sql.exec(`INSERT INTO case_drafts (draft_id, project_id, case_id, params, created_by, created_at, updated_by,
                   updated_at, statement_by) VALUES ('DRAFT-2026-0009', ?, NULL, '{not json', 'bo', ?, 'bo', ?, 'bo')`, c.P, T0, T0);
  const unreadable = membersOf(c.w.publish(c.P, "alice", [Q]));
  assert.equal(membersOf(unreadable.completeness).statement_by, null);
  says(membersOf(unreadable.completeness).statement_by_stated, "(DRAFT-2026-0009)");
});

test("R14, R56 (DEC-149): the case document's Bias Manifest section (in force with an override refused, and none in force) and its calculations section need no name for the group's Civicsmith", () => {
  const lens = { in_force: true, statements_sha: "f".repeat(64), lock_violations: [{ id: "s1" }], pins_proposed: [],
                 bundles: [{ bundle_id: "BIAS-2026-0001-lens", revision: "a".repeat(64), scope: "instance" }] };
  const { w, P } = setup({ deps: { bias: { biasManifest: () => lens } } });
  const on = membersOf(w.publish(P, "alice", [Q]));
  assert.equal(on.ok, true, JSON.stringify(on).slice(0, 300));
  const section = (/** @type {string} */ t) => t.slice(t.indexOf("## Bias Manifest"), t.indexOf("## Citations"));
  says(section(docText(w, on)), word("case-authoring.body.case_produced_under", { scope_id: P }),
    word("case-authoring.body.project_override_named", { lock_violations: "1" }));
  const off = setup();
  const none = membersOf(off.w.publish(off.P, "alice", [Q]));
  says(section(docText(off.w, none)), word("case-authoring.body.manifest_force_case", { scope_id: off.P }));
  /* the calculations section, as the document writes it */
  says(calculationBodyLines([{ calc: C1, recompute: "agrees", disclosed: null }]).join("\n"),
    word("case-authoring.document.calculation_recomputed_case"));
  /* the same words through the document writer itself */
  const searched = searchedSection({ at: "t", subjectSource: "case_basis", levels: [] });
  if (searched.ok !== true) throw new Error(`searched section refused: ${searched.why}`);
  const text = caseDocumentText({ caseId: "CASE-2026-0001", edition: 1, project: P, scope: "s", bias: "b",
    bar: w.strength.projectBar(P), roster: [Q], roles: [{ target: Q, role: "load_bearing" }], pins: new Map([[Q, "p"]]),
    statement: "st", position: "not_sought", justification: "j", excluded: [], author: "alice", at: "t",
    searched, frozen: new Map(),
    calculations: [{ calc: C1, recompute: "differs", disclosed: "ours" }] });
  says(text.slice(text.indexOf("## Calculations This Case Rests On")), word("case-authoring.document.calculation_recomputed_case"));
});
