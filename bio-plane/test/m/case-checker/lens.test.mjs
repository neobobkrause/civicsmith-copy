/* case-checker at its interface: `checkCaseFile`'s `lens` (R23; D59), over real case files (`./fixture.mjs`) carrying a
   `bias_applications:` block (`case-grammar` R24), each lens with its negative control. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as CC from "../../../src/case-checker/index.mjs";
import * as CG from "../../../src/case-grammar/index.mjs";
import { canonicalJson } from "../../../src/record-grammar/json.mjs";
import { W, caseFile, gradingFacts, byId, A, B, C, MINUTES } from "./fixture.mjs";
/** @import { CaseCheck, ReadFileBytes } from "../../../src/case-checker/index.mjs" */
/** @import { CaseFileMade } from "./fixture.mjs" */

/** A value the test relies on being there: absent, the test fails here, where reading it threw a TypeError before.
 *  @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { if (v === null || v === undefined) assert.fail("missing"); return v; };
/** A finding of an answer, by finding; one the answer lacks fails the test (`present`).
 *  @template {{finding: string}} F @param {{findings: readonly F[]}} answer @param {string} id @returns {F} */
const findingIn = (answer, id) => present(byId(answer)[id]);

/** @param {string} grade */
const G = (grade) => ({ state: "graded", grade });
const UNRATED = { state: "unrated", grade: null };
/** @param {CaseCheck} answer */
const results = (answer) => Object.fromEntries(answer.findings.map((f) => [f.finding, f.result]));
const ALL_RECREATED = { [A]: "recreated", [C]: "recreated", [B]: "recreated" };

/* As published: the memo's leg of B was lowered from A to B by statement S1 (the facts carry the lowered grade). */
const PUBLISHED = { finding: B, ord: 1, target: "leg", statement: "S1", effect: "grade_lowered", from: "A", to: "B" };
/* written as case-grammar R24 writes the block, read back by its biasApplicationsOf */
/** @param {readonly unknown[]} list */
const applicationsLines = (list) => CG.biasApplicationsLines(list);
/** @param {readonly unknown[]} [list] */
const withApplications = (list = [PUBLISHED]) => caseFile({ docLines: applicationsLines(list) });
/** @param {CaseFileMade} cf @param {unknown} [lens] @returns {Promise<CaseCheck>} */
const run = (cf, lens) => CC.checkCaseFile({ parts: cf.parts, ...(lens === undefined ? {} : { lens }) });

test("R23: as_published (the default) answers each pair as published, R5's, with no lens fields on a finding, and states the limit; the applications change nothing", async () => {
  const cf = withApplications();
  const plain = await run(caseFile());
  for (const lens of [undefined, "as_published"]) {
    const r = await run(cf, lens);
    assert.deepEqual(results(r), ALL_RECREATED);
    assert.deepEqual(r.lens, { name: "as_published", statements: null, departure: null, not_applied: [] });
    assert.equal(r.lens_statement, CC.LENS_LIMIT_STATEMENT);
    assert.equal(r.lens_statement, W("case-checker.lens_limit_statement"));
    for (const f of r.findings) {
      assert.deepEqual(Object.keys(f), ["finding", "role", "result", "missing", "differs", "pair", "bar_met"]);
      assert.deepEqual(f.pair, findingIn(plain, f.finding).pair, f.finding);
    }
    assert.deepEqual(present(findingIn(r, B).pair).connection, G("B"));
  }
});

test("R23: removed reverses every published application: a lowered grade restored to from, each finding's pair recomputed, a finding resting on it re-weighed through it, the changes named; the check's result is unchanged", async () => {
  const r = await run(withApplications(), "removed");
  assert.equal(r.lens.name, "removed");
  assert.equal(r.lens_statement, CC.LENS_LIMIT_STATEMENT);
  assert.deepEqual(results(r), ALL_RECREATED);          /* a lens re-weighs; it adds no differs entry */
  /* B's memo leg restored to A: its connection rises, and A, resting on B, takes B's pair under the lens */
  assert.deepEqual(present(findingIn(r, B).pair).connection, G("A"));
  assert.deepEqual(present(present(findingIn(r, B).as_published).pair).connection, G("B"));
  assert.deepEqual(findingIn(r, B).lens_changes, [{ ...PUBLISHED, how: "reversed" }]);
  assert.deepEqual(present(findingIn(r, A).pair).connection, G("A"));
  assert.deepEqual(findingIn(r, A).lens_changes, [{ ...PUBLISHED, how: "reversed", through: B }]);
  assert.equal(findingIn(r, A).bar_met, true);
  assert.deepEqual(findingIn(r, C).lens_changes, []);
  assert.deepEqual(findingIn(r, C).pair, present(findingIn(r, C).as_published).pair);
  for (const f of r.findings) assert.deepEqual(Object.keys(f), ["finding", "role", "result", "missing", "differs", "pair", "bar_met", "as_published", "lens_changes"]);
  /* negative control: with no application published, removed answers the pairs as published */
  const none = await run(caseFile(), "removed");
  for (const f of none.findings) { assert.deepEqual(f.pair, present(f.as_published).pair, f.finding); assert.deepEqual(f.lens_changes, []); }
  /* an excluded leg is carried in the facts: restored, it counts as carried, and the reversal is named */
  const excluded = await run(withApplications([{ finding: A, ord: 0, target: "leg", statement: "S2", effect: "leg_excluded", from: null, to: null }]), "removed");
  assert.deepEqual(findingIn(excluded, A).pair, present(findingIn(excluded, A).as_published).pair);
  assert.deepEqual(present(findingIn(excluded, A).lens_changes).map((x) => [x.effect, x.how]), [["leg_excluded", "reversed"]]);
});

test("R23: a reader's own lens applies its applications (a grade lowered to to; a leg excluded or an inference refused left out) and keeps the published ones whose statement it holds; bar_met is answered under it, with the statements that changed it", async () => {
  const cf = withApplications();
  /* the reader holds S1 (so the published lowering stands) and lowers A's minutes leg to D by S9 */
  const lower = { finding: A, ord: 0, target: "leg", statement: "S9", effect: "grade_lowered", from: "B", to: "D" };
  const r = await run(cf, { statements: ["S1", "S9"], applications: [lower] });
  assert.equal(r.lens.name, "reader");
  assert.deepEqual(r.lens.statements, ["S1", "S9"]);
  assert.deepEqual(results(r), ALL_RECREATED);
  assert.deepEqual(present(findingIn(r, B).pair).connection, G("B"));           /* S1 held: the published lowering stands */
  assert.deepEqual(findingIn(r, B).lens_changes, []);
  assert.deepEqual(present(findingIn(r, A).pair).capture, G("D"));
  assert.equal(findingIn(r, A).bar_met, false);                         /* short of the bar's capture B under this lens */
  assert.equal(present(findingIn(r, A).as_published).bar_met, true);
  assert.deepEqual(findingIn(r, A).lens_changes, [{ ...lower, how: "applied" }]);
  assert.equal(findingIn(r, C).bar_met, "not_asked");
  assert.equal(findingIn(r, B).bar_met, "not_asked");
  /* a reader not holding S1: the published lowering is reversed, as under removed */
  const without = await run(cf, { statements: ["S9"], applications: [lower] });
  assert.deepEqual(present(findingIn(without, B).pair).connection, G("A"));
  assert.deepEqual(findingIn(without, B).lens_changes, [{ ...PUBLISHED, how: "reversed" }]);
  /* a refused inference: A's leg on B left out, so A's connection rests on nothing and the bar is not met */
  const refuse = { finding: A, ord: 1, target: "leg", statement: "S9", effect: "inference_refused", from: null, to: null };
  const refused = await run(cf, { statements: ["S1", "S9"], applications: [refuse] });
  assert.deepEqual(present(findingIn(refused, A).pair).connection, UNRATED);
  assert.equal(findingIn(refused, A).bar_met, false);
  assert.deepEqual(findingIn(refused, A).lens_changes, [{ ...refuse, how: "applied" }]);
  /* an excluded leg left out: A's minutes leg; A's capture now rests on B's alone */
  const exclude = { finding: A, ord: 0, target: "leg", statement: "S9", effect: "leg_excluded", from: null, to: null };
  const excluded = await run(cf, { statements: ["S1", "S9"], applications: [exclude] });
  assert.deepEqual(findingIn(excluded, A).lens_changes, [{ ...exclude, how: "applied" }]);
  assert.deepEqual(present(findingIn(excluded, A).pair).capture, present(findingIn(excluded, B).pair).capture);
  /* negative controls: an application whose statement the lens does not hold, or naming no leg the case file carries,
     is not applied and is named with why */
  const stray = { ...lower, statement: "S7" };
  const ghost = { finding: A, ord: 9, target: "leg", statement: "S9", effect: "grade_lowered", from: "B", to: "D" };
  const scrutiny = { finding: A, ord: null, target: "conclusion", statement: "S9", effect: "scrutiny_raised", from: null, to: null };
  const n = await run(cf, { statements: ["S1", "S9"], applications: [stray, ghost, scrutiny] });
  assert.deepEqual(n.lens.not_applied.map((x) => [x.statement, x.target, x.ord, x.why]), [
    ["S7", "leg", 0, W("case-checker.why.statement_among_lens")],
    ["S9", "leg", 9, W("case-checker.why.names_leg_case")],
    ["S9", "conclusion", null, W("case-checker.why.recorded_conclusion_claim")]]);
  for (const f of n.findings) assert.deepEqual(f.pair, present(f.as_published).pair, f.finding);
});

test("R23 R16: a lens that is none of the three is answered as published with the departure named; the same lens always gives the same answer; the program takes --lens", async () => {
  const cf = withApplications();
  for (const bad of ["sideways", 7, { statements: "S1" }, { statements: ["S1"], applications: [{ effect: "grade_lowered" }] },
                     { statements: ["S1"], applications: [{ ...PUBLISHED, target: MINUTES }] }]) {
    const r = await run(cf, bad);
    assert.equal(r.lens.name, "as_published");
    assert.equal(r.lens.departure, W("case-checker.departure.lens_given_published"));
    assert.equal(r.lens_statement, CC.LENS_LIMIT_STATEMENT);
    assert.deepEqual(results(r), ALL_RECREATED);
  }
  const lens = { statements: ["S9"], applications: [{ finding: A, ord: 0, target: "leg", statement: "S9", effect: "grade_lowered", from: "B", to: "C" }] };
  assert.equal(canonicalJson(await run(cf, lens)), canonicalJson(await run(cf, lens)));
  /* R13: the program's --lens gives checkCaseFile's answer under that lens */
  /** @type {Map<string | undefined, Uint8Array | undefined>} */
  const files = new Map([["case.zip", cf.parts[0]], ["lens.json", new TextEncoder().encode(JSON.stringify(lens))]]);
  /** @type {ReadFileBytes} */
  const read = async (p) => { if (!files.has(p)) throw new Error("no such file"); return files.get(p); };
  /** @type {Array<[string, unknown]>} */
  const lensArgs = [["removed", "removed"], ["lens.json", lens]];
  for (const [arg, given] of lensArgs) {
    const out = await CC.runProgram(["case.zip", "--lens", arg], read);
    assert.equal(out.status, 0);
    const json = JSON.parse(out.text.slice(out.text.indexOf("\n{") + 1));
    assert.equal(canonicalJson(json), canonicalJson(await run(cf, given)), arg);
  }
  assert.equal((await CC.runProgram(["case.zip", "--lens"], read)).status, 2);
  assert.equal((await CC.runProgram(["case.zip", "--lens", "gone.json"], read)).status, 2);
});

test("R23 R12: no lens composes a case-level strength: pairs stay per finding and per axis under every lens", async () => {
  const cf = withApplications();
  for (const lens of [undefined, "as_published", "removed", { statements: ["S1"] }, { statements: [] }]) {
    const r = await run(cf, lens);
    for (const k of ["strength", "pair", "verdict", "score"]) assert.equal(Object.keys(r).includes(k), false, `${k} ${JSON.stringify(lens)}`);
    assert.deepEqual(r.findings.map((f) => f.finding).sort(), [A, B, C].sort());
    for (const f of r.findings) {
      assert.ok(f.pair, `${f.finding} ${JSON.stringify(lens)}`);
      assert.deepEqual(Object.keys(f.pair), ["capture", "connection", "testimony"]);
      if (f.as_published) assert.deepEqual(Object.keys(present(f.as_published.pair)), ["capture", "connection", "testimony"]);
    }
  }
});

test("R23 (K2529): reweigh({parts, documents, answer, lens}) is the same re-weighing, pure and synchronous, over an as-published answer already checked, answering per finding the pair, bar_met, the statements that changed it and the limit; checkCaseFile's lens arm answers what it answers", async () => {
  const cf = withApplications();
  const answer = await run(cf);                                   /* as published, checked once */
  const lens = { statements: ["S9"], applications: [{ finding: A, ord: 0, target: "leg", statement: "S9", effect: "grade_lowered", from: "B", to: "D" }] };
  const w = CC.reweigh({ parts: cf.parts, answer, lens });
  assert.equal(w instanceof Promise, false);                      /* synchronous */
  assert.deepEqual(Object.keys(w), ["lens", "lens_statement", "findings"]);
  assert.equal(w.lens_statement, CC.LENS_LIMIT_STATEMENT);
  assert.equal(w.lens.name, "reader");
  assert.deepEqual(w.findings.map((f) => f.finding), answer.findings.map((f) => f.finding));
  for (const f of w.findings) assert.deepEqual(Object.keys(f), ["finding", "pair", "bar_met", "as_published", "lens_changes"]);
  const wa = present(w.findings.find((f) => f.finding === A));
  assert.deepEqual(present(wa.pair).capture, G("D"));
  assert.equal(wa.bar_met, false);
  assert.deepEqual(wa.as_published, { pair: findingIn(answer, A).pair, bar_met: true });
  /* its own lowering, and B's reversed lowering reaching it through its leg on B */
  assert.deepEqual(wa.lens_changes.map((x) => [x.statement, x.effect, x.how, x.through ?? null]), [["S9", "grade_lowered", "applied", null], ["S1", "grade_lowered", "reversed", B]]);
  /* the published lowering by S1, which this reader does not hold, is reversed for B */
  assert.deepEqual(present(w.findings.find((f) => f.finding === B)).lens_changes.map((x) => [x.statement, x.how]), [["S1", "reversed"]]);
  /* checkCaseFile's lens arm is reweigh over its own as-published answer */
  const full = await run(cf, lens);
  assert.deepEqual(full.lens, w.lens);
  for (const f of full.findings) {
    const x = present(w.findings.find((y) => y.finding === f.finding));
    assert.deepEqual([f.pair, f.bar_met, f.as_published, f.lens_changes], [x.pair, x.bar_met, x.as_published, x.lens_changes], f.finding);
  }
  /* pure: the same arguments, the same answer; reads only its arguments */
  const copy = cf.parts.map((p) => Buffer.from(p));
  assert.equal(canonicalJson(CC.reweigh({ parts: cf.parts, answer, lens })), canonicalJson(w));
  cf.parts.forEach((p, i) => assert.equal(Buffer.compare(Buffer.from(p), present(copy[i])), 0));
  /* no signature is verified again: a case whose signature fails still re-weighs over the answer given */
  const forged = caseFile({ caseSigner: "mallory", docLines: applicationsLines([PUBLISHED]) });
  const forgedAnswer = await run(forged);
  assert.deepEqual(new Set(Object.values(results(forgedAnswer))), new Set(["did_not_recreate"]));
  assert.deepEqual(present(present(CC.reweigh({ parts: forged.parts, answer: forgedAnswer, lens: "removed" }).findings.find((f) => f.finding === B)).pair).connection, G("A"));
  /* as_published answers each finding as the answer gives it, with no change */
  const same = CC.reweigh({ parts: cf.parts, answer, lens: "as_published" });
  for (const f of same.findings) { assert.deepEqual(f.pair, findingIn(answer, f.finding).pair); assert.deepEqual(f.lens_changes, []); }
  /* documents fill a file the parts lack, as R9: the case document supplied later */
  const DOC = "case.md";      /* case-grammar R13's path of the case document */
  const lacking = caseFile({ docLines: applicationsLines([PUBLISHED]), edit: (b) => b.delete(DOC) });
  const docBytes = withApplications().bytesOf.get(DOC);
  const without = CC.reweigh({ parts: lacking.parts, answer, lens: "removed" });
  assert.equal(without.lens.departure, W("case-checker.departure.case_document_carried"));
  assert.ok(without.findings.every((f) => f.pair === null));
  const filled = CC.reweigh({ parts: lacking.parts, documents: [docBytes], answer, lens: "removed" });
  assert.equal(filled.lens.departure, null);
  assert.deepEqual(present(present(filled.findings.find((f) => f.finding === B)).pair).connection, G("A"));
  /* never throws */
  for (const bad of [undefined, null, 7, {}, { parts: [new Uint8Array(3)], answer, lens: "removed" }, { answer: "x", lens: "removed" }])
    assert.doesNotThrow(() => CC.reweigh(bad));
});
