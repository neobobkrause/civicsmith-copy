/* action-plans R35 (with R6, R7, R8, R34): what the viewer may not see is withheld whole from a plan's reads (DEC-36,
   strength R6's pattern): no id, state, placeholder or count, and `out_of_view: true` saying only that something was.
   alice, an owner of P, has objects withheld from her by a sight rule narrower than membership's (the fixture's
   `hide`); bob sees everything, and each test's negative control is his answer, unchanged and with no `out_of_view`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, option, choose, V, OFFICE, ms, NOW, FIRST, present } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { Seeded, HeldFinding } from "./fixture.mjs" */
/** @import { Answer, PlanRead, PlansForArgs, PlansPage, PlanProposals, OptionStarted, StartPreview, PhaseStart, PhaseStarts } from "../../../src/action-plans/index.mjs" */

const AT = ms(NOW);
/** @param {Seeded} w @param {string} who @returns {Answer<PlanRead>} */
const read = (w, who) => w.ap.planRead({ id: w.PL, viewer: V(who), nowMs: AT });
const PLACEHOLDER = "an object you may not see";
/** @param {unknown} r @param {string} s @returns {boolean} */
const holds = (r, s) => JSON.stringify(r).includes(s);
/** The act's answer as it succeeded; a refusal fails here, where reading its members would.
 *  @template {{ ok: true }} T @param {Answer<T>} r @returns {T} */
const answered = (r) => { assert.ok(r.ok, "the act answers"); return r; };
/** The action a start created; an answer with none (a refusal, a preview) fails here, where reading it would.
 *  @param {Answer<OptionStarted | StartPreview>} r @returns {string} */
const actionOf = (r) => { assert.ok(r.ok && !("preview" in r), "a start answers the action it created"); return r.action; };
/** A phase's start as `in` searches it: written out ("plan_start"), it throws the TypeError `in` itself throws.
 *  @param {PhaseStart} v @param {string} key the key searched for @returns {PhaseStarts} */
const searched = (v, key) => { if (typeof v !== "object") throw new TypeError(`Cannot use 'in' operator to search for '${key}' in ${v}`); return v; };

/* A plan about SI and S1 whose every part names both: a legal option serving both (so `available` is read), its
   revision, a member's proposal, a chosen option in a scenario whose second phase waits on S1's track, and a matter
   added and removed by act. */
/** @param {Seeded} w @returns {{ a: string, b: string }} */
function rich(w) {
  opened(w);
  const a = option(w, { summary: "Ask the board", category: "legal", subjects: [w.SI, w.S1], lobbying: true, enforces: w.S1 });
  assert.equal(w.ap.optionRevise({ plan: w.PL, option: a, reason: "sharper", summary: "Ask the board again", author: V("bob"), viewer: V("bob") }).ok, true);
  const b = option(w, { summary: "Tell the press", subjects: [w.S1] });
  choose(w, [b]);
  assert.equal(w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "S", phases: [
    { id: "p", name: "P", options: [b], starts: "plan_start" },
    { id: "q", name: "Q", options: [], starts: { when_subject: w.S1, reaches: "stage", stage: 2 } }], author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(w.ap.planSubjectAdd({ plan: w.PL, subject: w.S2, reason: "it matters", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(w.ap.planSubjectRemove({ plan: w.PL, subject: w.S2, reason: "it does not", author: V("bob"), viewer: V("bob") }).ok, true);
  return { a, b };
}

test("R35 (R6): a subject the viewer may not see leaves subjects, each option's subjects, subjects_liveness and available, and every other part; out_of_view says only that", async () => {
  const w = seeded();
  const { a } = rich(w);
  await w.ap.optionPropose({ plan: w.PL, summary: "Prop", category: "other", subjects: [w.SI, w.S1], why: "w",
                             proposer: V("bob"), viewer: V("bob") });
  const before = read(w, "bob");
  const control = read(w, "alice");
  assert.deepEqual(control, { ...before }, "before anything is withheld, alice and bob read the same plan");
  assert.equal("out_of_view" in before, false);
  w.hide(V("alice"), w.D);
  const r = read(w, "alice");
  assert.equal(r.ok, true);
  assert.deepEqual(r.subjects.map((s) => s.subject), [w.SI], "one subject");
  const o = present(r.options.find((x) => x.id === a), "subjects");
  assert.deepEqual(o.subjects, [w.SI], "the option's subjects without it");
  assert.deepEqual(o.subjects_liveness.map((x) => x.key), [`inquiry:${w.I}`], "its liveness without it");
  assert.deepEqual(o.available, [], "available without it");
  assert.equal("enforces" in o, false, "an enforces naming it leaves, the key with it");
  assert.ok(o.revisions.every((v) => v.fields.subjects.length === 1));
  assert.deepEqual(present(r.proposals[0], "subjects").subjects, [w.SI]);
  assert.deepEqual(r.removed_subjects, []);
  assert.equal("when_subject" in searched(present(present(r.scenarios[0], "phases").phases[1], "starts").starts, "when_subject"), false);
  assert.deepEqual(r.history.map((h) => h.kind), ["open", "option_add", "option_revise", "option_add", "dispose", "scenario_set"],
    "an act about it leaves the history");
  assert.ok(r.history.every((h) => !("seq" in h)), "and nothing counts what left");
  assert.equal(holds(r, w.D), false, "no id");
  assert.equal(holds(r, PLACEHOLDER), false, "no placeholder");
  assert.equal(r.out_of_view, true);
  /* the visible subject's facts, and the plan's own, stand */
  assert.deepEqual(present(r.subjects[0], "liveness").liveness, present(answered(before).subjects[0], "liveness").liveness);
  assert.equal(o.summary, "Ask the board again");
  /* negative control: bob, who sees all, gets today's answer */
  assert.deepEqual(read(w, "bob"), before);
});

test("R35 (R6): a started option whose action the viewer may not see has no action key; the history keeps the act without it", () => {
  const w = seeded();
  opened(w);
  const a = option(w, { addressee: OFFICE });
  choose(w, [a]);
  const s = present(w.ap.optionStart({ plan: w.PL, option: a, kind: "other", author: V("bob"), viewer: V("bob"), why_first: FIRST.why_first }), "ok");
  assert.equal(s.ok, true, JSON.stringify(s).slice(0, 300));
  const before = answered(read(w, "bob"));
  assert.equal(present(present(before.options[0], "action").action, "id").id, s.action);
  w.hide(V("alice"), actionOf(s));
  const r = answered(read(w, "alice"));
  assert.equal("action" in present(r.options[0], "action"), false, "no action key");
  assert.equal(present(r.history.at(-1), "kind").kind, "start");
  assert.equal("action" in present(r.history.at(-1), "action"), false);
  assert.equal(holds(r, actionOf(s)), false, "no id");
  assert.equal(holds(r, PLACEHOLDER), false, "no placeholder");
  assert.equal(r.out_of_view, true);
  assert.deepEqual(read(w, "bob"), before, "negative control: bob's answer, with no out_of_view");
  assert.equal("out_of_view" in before, false);
});

test("R35 (R8): a superseded determination whose successor the viewer may not see reads superseded with no successor key", () => {
  const w = seeded();
  opened(w);
  const next = w.determine({ project: w.P, outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }] });
  w.supersede(w.D, next);
  const before = answered(read(w, "bob"));
  assert.deepEqual(present(before.subjects[1], "liveness").liveness, { state: "superseded", successor: next });
  w.hide(V("alice"), next);
  const r = answered(read(w, "alice"));
  assert.deepEqual(present(r.subjects[1], "liveness").liveness, { state: "superseded" });
  assert.equal("successor" in present(r.subjects[1], "liveness").liveness, false);
  assert.equal(holds(r, next), false, "no id");
  assert.equal(holds(r, PLACEHOLDER), false);
  assert.equal(r.out_of_view, true);
  assert.deepEqual(read(w, "bob"), before, "negative control");
  assert.equal("out_of_view" in before, false);
});

test("R35 (Terms): a determination resting on a finding the viewer may not see is short, never measured over the visible findings alone", () => {
  const w = seeded();
  /** @param {string} finding @param {string} g @returns {HeldFinding} */
  const graded = (finding, g) => ({ finding, frozen: { capture: { grade: g }, connection: { grade: g } } });
  w.bars.set(w.P, { capture: "B", connection: "B" });
  w.D = w.determine({ project: w.P, outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }],
                      findings: [graded("INQ-2026-0901-f", "A"), graded("INQ-2026-0902-g", "A")] });
  w.S1 = { kind: "outcome", determination: w.D, standard: "STD-2026-0001-a" };
  opened(w);
  const before = answered(read(w, "bob"));
  assert.equal(present(before.subjects[1], "support").support, "established");
  w.hide(V("alice"), "INQ-2026-0902-g");
  const r = answered(read(w, "alice"));
  assert.equal(present(r.subjects[1], "support").support, "short", "every visible finding meets the bar, and still short");
  assert.equal(present(r.subjects[1], "why").why, word("action-plans.why.finding_determination_rests"));
  assert.equal(holds(r, "INQ-2026-0902-g"), false);
  assert.deepEqual(read(w, "bob"), before, "negative control: bob's support is established");
  assert.equal("out_of_view" in before, false);
});

test("R35 (R7, R34): plansFor and the tray withhold an unseen subject too; asked by it, plansFor finds nothing", async () => {
  const w = seeded();
  const PL = opened(w).id;   /* the plan opened, as `opened` holds it in w.PL */
  await w.ap.optionPropose({ plan: w.PL, summary: "Prop", category: "other", subjects: [w.SI, w.S1], why: "w",
                             proposer: V("bob"), viewer: V("bob") });
  const run = w.openRun({ plan: PL, project: w.P });
  assert.equal(run?.ok, true);
  const m = await w.ap.optionPropose({ plan: w.PL, run: run.run, summary: "M", category: "other", subjects: [w.S1], why: "w",
    sources: [w.D], proposer: "class:ai/tok-1", principal: "member:bob/tok-1", viewer: V("bob") });
  assert.equal(m.ok, true, JSON.stringify(m).slice(0, 300));
  /** @param {string} who @param {PlansForArgs} [extra] @returns {Answer<PlansPage>} */
  const list = (who, extra = {}) => w.ap.plansFor({ viewer: V(who), ...extra });
  /** @param {string} who @returns {Answer<PlanProposals>} */
  const tray = (who) => w.ap.planProposals({ plan: w.PL, viewer: V(who) });
  const beforeList = list("bob"), beforeFound = list("bob", { subject: w.S1 }), beforeTray = tray("bob");
  assert.equal(answered(beforeFound).items.length, 1);
  w.hide(V("alice"), w.D);
  const l = answered(list("alice"));
  assert.deepEqual(present(l.items[0], "subjects").subjects, [w.SI]);
  assert.equal(present(l.items[0], "out_of_view").out_of_view, true);
  assert.equal(holds(l, w.D), false);
  assert.deepEqual(answered(list("alice", { subject: w.S1 })).items, [], "a plan's holding an unseen matter is not told");
  const t = answered(tray("alice"));
  assert.deepEqual(present(t.proposals[0], "subjects").subjects, []);
  assert.deepEqual(present(t.proposals[0], "sources").sources, []);
  assert.equal(t.out_of_view, true);
  assert.equal(holds(t, w.D), false);
  assert.deepEqual(list("bob"), beforeList, "negative control");
  assert.deepEqual(list("bob", { subject: w.S1 }), beforeFound);
  assert.deepEqual(tray("bob"), beforeTray);
  for (const x of [present(answered(beforeList).items[0], "out_of_view"), beforeTray]) assert.equal("out_of_view" in x, false);
});
