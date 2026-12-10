/* action-plans R1–R5, R22, R25: opening a plan, its subjects, and the one answer for a plan that cannot be read. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, option, present, V, MACHINE } from "./fixture.mjs";
import { noSuchPlan, ACTION_PLAN_CHECKS } from "../../../src/action-plans/index.mjs";
/** @import { Seeded } from "./fixture.mjs" */
/** @import { PlanOpenArgs, InquirySubject } from "../../../src/action-plans/index.mjs" */
/** @import { PlanCheckCode } from "../../../src/action-plans/checks.mjs" */

/** @param {Seeded} w @param {PlanOpenArgs} [extra] */
const open = (w, extra = {}) => w.ap.planOpen({ project: w.P, subjects: [w.SI, w.S1], title: "A plan", author: V("bob"), viewer: V("bob"), ...extra });
/** An answer's code: its `code`, else its `reason`, either read only where the answer has it (a read of a member it
 *  lacks is undefined).
 *  @template {object} T @param {T} r @returns {unknown} */
const code = (r) => ("code" in r ? r.code : undefined) ?? ("reason" in r ? r.reason : undefined);

test("R1: each refusal in order, one per code, the valid call landing, and two faults answering the earlier", () => {
  const w = seeded();
  assert.equal(code(open(w, { author: MACHINE })), "MACHINE_CANNOT_PLAN");
  assert.equal(code(open(w, { author: "" })), "MACHINE_CANNOT_PLAN");
  for (const t of ["", "x".repeat(201), 'a "quote"', "back\\slash", "two\nlines"])
    assert.equal(code(open(w, { title: t })), "PLAN_NO_TITLE", t);
  assert.equal(code(open(w, { project: "PROJ-2026-0000-none" })), "NO_SUCH_PROJECT");
  assert.equal(code(open(w, { project: w.Q })), "NO_SUCH_PROJECT", "a hidden project answers as absent");
  assert.equal(code(open(w, { author: V("carol"), viewer: V("carol") })), "PROJECT_ACT_NOT_A_PARTICIPANT", "invited, not joined");
  assert.equal(code(open(w, { subjects: [] })), "PLAN_NO_SUBJECT");
  assert.equal(code(open(w, { subjects: Array.from({ length: 51 }, (_, i) => ({ kind: "inquiry", inquiry: `INQ-2026-${9000 + i}-q` })) })), "PLAN_NO_SUBJECT");
  const mal = open(w, { subjects: [w.SI, { kind: "wish" }] });
  assert.equal(code(mal), "SUBJECT_MALFORMED");
  if (mal.ok) assert.fail("a malformed subject is refused");
  assert.equal(mal.index, 1);
  assert.equal(code(open(w, { subjects: [w.SI, w.SI] })), "SUBJECT_MALFORMED", "a matter named twice");
  assert.equal(code(open(w, { subjects: [{ kind: "outcome", determination: w.D, standard: "STD-2026-0999-z" }] })), "SUBJECT_MALFORMED");
  assert.equal(code(open(w, { subjects: [{ kind: "inquiry", inquiry: "INQ-2026-0999-x" }] })), "NO_SUCH_INQUIRY");
  assert.equal(code(open(w, { subjects: [{ kind: "outcome", determination: "CONF-2026-0999-x", standard: "S" }] })), "NO_SUCH_DETERMINATION");
  /* invisible alike: a determination of a project bob cannot see */
  const hidden = w.determine({ project: w.Q, outcomes: [{ standard: "S", outcome: "noncompliant" }] });
  const absent = open(w, { subjects: [{ kind: "outcome", determination: "CONF-2026-0999-x", standard: "S" }] });
  const unseen = open(w, { subjects: [{ kind: "outcome", determination: hidden, standard: "S" }] });
  assert.deepEqual({ ...unseen, determination: null }, { ...absent, determination: null });
  const other = w.inquiry([w.Q]);
  assert.equal(code(open(w, { subjects: [{ kind: "inquiry", inquiry: other }] })), "SUBJECT_NOT_OF_PROJECT");
  const otherD = w.determine({ project: w.Q, outcomes: [{ standard: "S", outcome: "noncompliant" }] });
  w.join(w.Q, "bob");
  assert.equal(code(open(w, { subjects: [{ kind: "outcome", determination: otherD, standard: "S" }] })), "SUBJECT_NOT_OF_PROJECT");
  const closed = w.inquiry([w.P], "dismissed");
  assert.equal(code(open(w, { subjects: [{ kind: "inquiry", inquiry: closed }] })), "SUBJECT_NOT_LIVE");
  const old = w.determine({ project: w.P, outcomes: [{ standard: "S", outcome: "noncompliant" }] });
  w.supersede(old, w.D);
  const sup = open(w, { subjects: [{ kind: "outcome", determination: old, standard: "S" }] });
  assert.equal(code(sup), "SUBJECT_NOT_LIVE");
  if (sup.ok) assert.fail("a superseded determination's subject is refused");
  assert.equal(sup.superseded_by, w.D);
  /* two faults: unseen inquiry and closed one; the earlier code answers */
  assert.equal(code(open(w, { subjects: [{ kind: "inquiry", inquiry: closed }, { kind: "inquiry", inquiry: "INQ-2026-0999-x" }] })), "NO_SUCH_INQUIRY");
  assert.equal(code(open(w, { author: MACHINE, title: "" })), "MACHINE_CANNOT_PLAN");
  const ok = open(w);
  assert.equal(ok.ok, true);
  const again = open(w);
  assert.equal(code(again), "SUBJECT_IN_ACTIVE_PLAN");
  if (again.ok) assert.fail("a subject in an active plan is refused");
  assert.equal(again.plan, ok.id);
  /** @type {PlanCheckCode[]} */
  const codes = ["MACHINE_CANNOT_PLAN", "PLAN_NO_TITLE", "PLAN_NO_SUBJECT", "SUBJECT_MALFORMED", "NO_SUCH_INQUIRY",
                 "SUBJECT_NOT_OF_PROJECT", "SUBJECT_NOT_LIVE", "SUBJECT_IN_ACTIVE_PLAN"];
  for (const k of codes)
    assert.ok(ACTION_PLAN_CHECKS[k].check.startsWith("C-124."), k);
  const machine = open(w, { author: MACHINE });
  if (machine.ok) assert.fail("a machine author is refused");
  assert.equal(machine.translation, ACTION_PLAN_CHECKS.MACHINE_CANNOT_PLAN.translation);
});

test("R2: a plan opens as a PLN- record, open, with its project, title, subjects in order, author and time; support answered", () => {
  const w = seeded();
  const r = w.ap.planOpen({ project: w.P, subjects: [w.SI, w.S1], title: "  A plan ", author: V("bob"), viewer: V("bob") });
  assert.equal(r.ok, true);
  assert.match(r.id, /^PLN-2026-\d{4}-plan$/);
  assert.deepEqual(r.subjects.map((s) => [s.subject, s.support]), [[w.SI, "hypothetical"], [w.S1, "established"]]);
  const h = present(w.record.head(r.id), "type");
  assert.equal(h.type, "action_plan"); assert.equal(h.currentState, "open");
  const fm = present(w.fm(r.id), "project");
  assert.equal(fm.project, w.P); assert.equal(fm.opened_by, V("bob")); assert.equal(fm.title, "A plan");
  const read = w.ap.planRead({ id: r.id, viewer: V("bob") });
  if (!read.ok) assert.fail("bob reads the plan he opened");
  assert.equal(read.title, "A plan"); assert.equal(read.state, "open"); assert.equal(read.opened_by, V("bob"));
  assert.equal(read.opened_at, w.clock.now);
  assert.deepEqual(read.subjects.map((s) => s.subject), [w.SI, w.S1]);
  /* short: a finding below the project's bar on a declared axis */
  const D2 = w.determine({ project: w.P, outcomes: [{ standard: "S", outcome: "noncompliant" }],
    findings: [{ finding: "INQ-x", frozen: { capture: { grade: "C" }, connection: { grade: "A" } } }] });
  w.bars.set(w.P, { capture: "B", connection: null });
  const r2 = w.ap.planOpen({ project: w.P, subjects: [{ kind: "outcome", determination: D2, standard: "S" }], title: "B", author: V("bob"), viewer: V("bob") });
  if (!r2.ok) assert.fail("the plan on the short subject opens");
  assert.equal(present(r2.subjects[0], "support").support, "short");
  w.bars.set(w.P, { capture: "C", connection: null });
  const read2 = w.ap.planRead({ id: r2.id, viewer: V("bob") });
  if (!read2.ok) assert.fail("bob reads the plan he opened");
  assert.equal(present(read2.subjects[0], "support").support, "established");
  /* a title of 201 characters refuses */
  assert.equal(code(w.ap.planOpen({ project: w.P, subjects: [w.S2], title: "x".repeat(201), author: V("bob"), viewer: V("bob") })), "PLAN_NO_TITLE");
});

test("R3: one open plan per subject per project; another project may hold it; closing frees it; a different standard is another subject", () => {
  const w = seeded();
  const a = open(w, { subjects: [w.S1] });
  if (!a.ok) assert.fail("the first plan on S1 opens");
  const dup = open(w, { subjects: [{ ...w.S1 }] });
  assert.equal(code(dup), "SUBJECT_IN_ACTIVE_PLAN");
  if (dup.ok) assert.fail("a subject in an active plan is refused");
  assert.equal(dup.plan, a.id);
  assert.equal(open(w, { subjects: [w.S2] }).ok, true, "same determination, another standard");
  /* another project holding the same inquiry */
  w.cite(w.I, w.Q);
  w.join(w.Q, "bob");
  assert.equal(open(w, { subjects: [w.SI] }).ok, true);
  assert.equal(w.ap.planOpen({ project: w.Q, subjects: [w.SI], title: "Q's plan", author: V("bob"), viewer: V("bob") }).ok, true);
  /* after R20 closes the first, the same project's second plan lands */
  assert.equal(w.ap.planClose({ id: a.id, reason: "Done with it", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(open(w, { subjects: [w.S1] }).ok, true);
});

test("R4: subjects added and removed with a reason; a removed subject's options read subject_removed; refusals", () => {
  const w = seeded();
  opened(w, [w.SI, w.S1]);
  const o = option(w, { subjects: [w.SI] });
  const add = w.ap.planSubjectAdd({ plan: w.PL, subject: w.S2, reason: "It matters too", author: V("bob"), viewer: V("bob") });
  assert.equal(add.ok, true); assert.equal(present(add.support, "support").support, "established");
  assert.equal(code(w.ap.planSubjectAdd({ plan: w.PL, subject: w.S3, author: V("bob"), viewer: V("bob") })), "PLAN_NO_REASON");
  assert.equal(code(w.ap.planSubjectAdd({ plan: w.PL, subject: w.S3, reason: 'a "q"', author: V("bob"), viewer: V("bob") })), "PLAN_NO_REASON");
  assert.equal(code(w.ap.planSubjectAdd({ plan: w.PL, subject: w.S3, reason: "x".repeat(501), author: V("bob"), viewer: V("bob") })), "PLAN_NO_REASON");
  assert.equal(code(w.ap.planSubjectAdd({ plan: w.PL, subject: w.S3, reason: "r", author: MACHINE, viewer: MACHINE })), "MACHINE_CANNOT_PLAN");
  assert.equal(code(w.ap.planSubjectAdd({ plan: "PLN-2026-0999-plan", subject: w.S3, reason: "r", author: V("bob"), viewer: V("bob") })), "NO_SUCH_PLAN");
  assert.equal(code(w.ap.planSubjectAdd({ plan: w.PL, subject: w.S3, reason: "r", author: V("carol"), viewer: V("carol") })), "PROJECT_ACT_NOT_A_PARTICIPANT");
  assert.equal(code(w.ap.planSubjectAdd({ plan: w.PL, subject: w.S1, reason: "r", author: V("bob"), viewer: V("bob") })), "SUBJECT_IN_ACTIVE_PLAN");
  assert.equal(code(w.ap.planSubjectAdd({ plan: w.PL, subject: { kind: "x" }, reason: "r", author: V("bob"), viewer: V("bob") })), "SUBJECT_MALFORMED");
  const rm = w.ap.planSubjectRemove({ plan: w.PL, subject: w.SI, reason: "Not ours", author: V("bob"), viewer: V("bob") });
  assert.equal(rm.ok, true); assert.deepEqual(rm.options_marked, [o]);
  const read = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!read.ok) assert.fail("bob reads the plan");
  const opt = present(read.options.find((x) => x.id === o), "subjects");
  assert.deepEqual(opt.subjects, [w.SI], "the option keeps the subject");
  assert.equal(present(opt.subjects_liveness[0], "liveness").liveness.state, "subject_removed");
  assert.deepEqual(read.removed_subjects.map((s) => s.subject), [w.SI]);
  assert.equal(code(w.ap.planSubjectRemove({ plan: w.PL, subject: w.SI, reason: "again", author: V("bob"), viewer: V("bob") })), "SUBJECT_MALFORMED");
  assert.equal(w.ap.planClose({ id: w.PL, reason: "closing", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(code(w.ap.planSubjectAdd({ plan: w.PL, subject: w.S3, reason: "r", author: V("bob"), viewer: V("bob") })), "PLAN_CLOSED");
  assert.equal(code(w.ap.planSubjectRemove({ plan: w.PL, subject: w.S1, reason: "r", author: V("bob"), viewer: V("bob") })), "PLAN_CLOSED");
});

test("R5: a determination on a suspected subject's act appears beside it as determined_since; nothing changes until R4", () => {
  const w = seeded();
  /** @type {InquirySubject} */
  const S = { kind: "inquiry", inquiry: w.I, act: "ACT-2026-7777" };
  opened(w, [S]);
  const before = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!before.ok) assert.fail("bob reads the plan");
  assert.equal(present(before.subjects[0], "determined_since").determined_since, undefined);
  const d = w.determine({ project: w.P, act: "ACT-2026-7777", outcomes: [{ standard: "STD-a", outcome: "noncompliant" }, { standard: "STD-b", outcome: "compliant" }] });
  const after = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!after.ok) assert.fail("bob reads the plan");
  assert.deepEqual(present(after.subjects[0], "determined_since").determined_since, [
    { kind: "outcome", determination: d, standard: "STD-a", outcome: "noncompliant" },
    { kind: "outcome", determination: d, standard: "STD-b", outcome: "compliant" }]);
  assert.deepEqual(after.subjects.map((s) => s.subject), [S], "the plan's subjects are unchanged");
  assert.equal(w.ap.planSubjectAdd({ plan: w.PL, subject: { kind: "outcome", determination: d, standard: "STD-a" }, reason: "Determined", author: V("bob"), viewer: V("bob") }).ok, true);
  const added = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!added.ok) assert.fail("bob reads the plan");
  assert.deepEqual(present(present(added.subjects[0], "determined_since").determined_since, "map").map((x) => x.standard), ["STD-b"]);
  /* `standards` narrows what is shown */
  const w2 = seeded();
  /** @type {InquirySubject} */
  const narrowed = { kind: "inquiry", inquiry: w2.I, act: "ACT-x", standards: ["STD-b"] };
  opened(w2, [narrowed]);
  w2.determine({ project: w2.P, act: "ACT-x", outcomes: [{ standard: "STD-a", outcome: "noncompliant" }, { standard: "STD-b", outcome: "compliant" }] });
  const read2 = w2.ap.planRead({ id: w2.PL, viewer: V("bob") });
  if (!read2.ok) assert.fail("bob reads the plan");
  assert.deepEqual(present(present(read2.subjects[0], "determined_since").determined_since, "map").map((x) => x.standard), ["STD-b"]);
});

test("R22: every NO_SUCH_PLAN answers through noSuchPlan, one code and sentence; a visible plan never answers it", () => {
  const w = seeded();
  opened(w);
  const one = noSuchPlan("PLN-2026-0999-plan");
  assert.equal(one.code, "NO_SUCH_PLAN"); assert.equal(one.check, ACTION_PLAN_CHECKS.NO_SUCH_PLAN.check);
  assert.equal(one.plan, "PLN-2026-0999-plan");
  assert.deepEqual(noSuchPlan(null, { ok: true, code: "X", extra: 1 }), { ...noSuchPlan(null), extra: 1 });
  const sites = [
    w.ap.planRead({ id: "PLN-2026-0999-plan", viewer: V("bob") }),
    w.ap.planSubjectAdd({ plan: "PLN-2026-0999-plan", subject: w.S2, reason: "r", author: V("bob"), viewer: V("bob") }),
    w.ap.optionAdd({ plan: "PLN-2026-0999-plan", summary: "s", category: "other", subjects: [w.S1], author: V("bob"), viewer: V("bob") }),
    w.ap.optionDispose({ plan: "PLN-2026-0999-plan", options: ["opt-1"], disposition: "chosen", author: V("bob"), viewer: V("bob") }),
    w.ap.scenarioSet({ plan: "PLN-2026-0999-plan", scenario: 1, name: "n", phases: [], author: V("bob"), viewer: V("bob") }),
    w.ap.checkpointRecord({ plan: "PLN-2026-0999-plan", scenario: 1, phase: "a", judged: "met", author: V("bob"), viewer: V("bob") }),
    w.ap.optionStart({ plan: "PLN-2026-0999-plan", option: "opt-1", kind: "other", author: V("bob"), viewer: V("bob") }),
    w.ap.planClose({ id: "PLN-2026-0999-plan", reason: "r", author: V("bob"), viewer: V("bob") }),
    w.ap.planProposals({ plan: "PLN-2026-0999-plan", viewer: V("bob") }),
  ];
  for (const r of sites) assert.deepEqual(r, noSuchPlan("PLN-2026-0999-plan"));
  /* a plan the viewer may not see answers byte for byte as an absent one */
  assert.deepEqual(w.ap.planRead({ id: w.PL, viewer: V("dave") }), noSuchPlan(w.PL));
  assert.equal(w.ap.planRead({ id: w.PL, viewer: V("bob") }).ok, true);
  assert.equal(w.ap.planRead({ id: w.PL, viewer: V("carol") }).ok, true, "an invited participant sees the project");
});

test("R25: a plan is never published: an outsider and a public reader are answered as for an id that names nothing", () => {
  const w = seeded();
  const PL = opened(w).id;
  for (const viewer of [V("dave"), "public", "", "anonymous"])
    assert.deepEqual(w.ap.planRead({ id: w.PL, viewer }), noSuchPlan(w.PL), String(viewer));
  const pub = w.ap.plansFor({ viewer: "public" });
  if (!pub.ok) assert.fail("a public reader is answered an empty page");
  assert.deepEqual(pub.items, []);
  const dave = w.ap.plansFor({ viewer: V("dave") });
  if (!dave.ok) assert.fail("an outsider is answered an empty page");
  assert.equal(dave.items.length, 0);
  assert.equal(w.ap.planRead({ id: w.PL, viewer: V("alice") }).ok, true, "a joined member reads it");
  /* the record holds no publication path: the plan is an action_plan document, not a case or a published edition */
  assert.equal(present(w.record.head(PL), "type").type, "action_plan");
  assert.equal(present(w.rows(`SELECT COUNT(*) AS n FROM bundles WHERE object_type IN ('case')`)[0], "n").n, 0);
});
