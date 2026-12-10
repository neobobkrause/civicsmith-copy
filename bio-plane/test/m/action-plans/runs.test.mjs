/* action-plans R24, R30–R34: the planning run's open check, a machine's proposals under it, their disclosure, the
   tray, and that a machine proposes and nothing else. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, option, choose, V, MACHINE, AGENT, RUN_PRINCIPAL, OFFICE, FIRST, present } from "./fixture.mjs";
import { DISCLOSURE, noSuchPlan, actionPlansOf, actionPlansOps } from "../../../src/action-plans/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { Seeded, OpenRunArgs } from "./fixture.mjs" */
/** @import { Answer, OptionProposeArgs, OptionStarted, StartPreview } from "../../../src/action-plans/index.mjs" */

/** A refusal's code, or its reason where it has none, as `r.code ?? r.reason` reads them (absent, it throws the
 *  TypeError that read throws). @param {object | null | undefined} r @returns {unknown} */
const code = (r) => {
  const a = present(r, "code");
  return ("code" in a ? a.code : undefined) ?? ("reason" in a ? a.reason : undefined);
};
/** An act's answer the test expects landed, narrowed to its success; it fails, naming the answer, where the act refused.
 *  @template {{ok: true}} T @param {Answer<T>} r @returns {T} */
const landed = (r) => (r.ok === true ? r : assert.fail(`refused: ${JSON.stringify(r)}`));
/** A start the test expects landed, narrowed to the start (no preview); it fails, naming the answer, where it did not.
 *  @param {Answer<OptionStarted | StartPreview> | null} r @returns {OptionStarted} */
const started = (r) => (r && r.ok === true && !("preview" in r) ? r : assert.fail(`not started: ${JSON.stringify(r)}`));
/** A planning run the test opens through ai-runs' stand-in, which it expects opened: its id; it fails, naming the
 *  answer, where the open check refused. @param {Seeded} w @param {OpenRunArgs} args @returns {{run: string}} */
const openRun = (w, args) => {
  const r = w.openRun(args);
  return r && r.ok === true && typeof r.run === "string" ? { run: r.run } : assert.fail(`run not opened: ${JSON.stringify(r)}`);
};
/** How many of a run's proposals bound it has consumed, as the stand-in holds it. @param {Seeded} w @param {string} run */
const consumed = (w, run) => present(present(w.runs.get(run), "bounds").bounds.proposals, "consumed").consumed;
/** A machine's proposal in the plan under `run`, with `extra` fields. @param {Seeded} w @param {unknown} run @param {OptionProposeArgs} [extra] */
const propose = (w, run, extra = {}) => w.ap.optionPropose({ plan: w.PL, summary: "Ask the clerk", category: "awareness",
  subjects: [w.S1], why: "The clerk holds the records", run, sources: [w.D], proposer: AGENT, principal: RUN_PRINCIPAL, viewer: MACHINE,
  ...extra });

test("R30: the plan-mode open check: absent and invisible alike, another project, closed, not joined; a suspected-only plan passes", () => {
  const w = seeded();
  opened(w, [w.SI]);
  assert.equal(w.reg.checks.length, 1); assert.equal(present(w.reg.checks[0], "mode").mode, "plan"); assert.equal(present(w.reg.checks[0], "module").module, "action-plans");
  /** @param {{contextType?: string, contextId?: string, plan?: string, actor?: string, viewer?: string}} a */
  const check = (a) => present(w.reg.checks[0], "fn").fn({ contextType: "project", contextId: w.P, plan: w.PL, actor: V("bob"), viewer: V("bob"), ...a });
  assert.equal(check({}), null, "a joined member's open plan passes, a suspected-only plan included");
  assert.deepEqual(check({ plan: "PLN-2026-0999-plan" }), noSuchPlan("PLN-2026-0999-plan"));
  assert.deepEqual(check({ actor: V("dave"), viewer: V("dave") }), noSuchPlan(w.PL), "invisible answers as absent");
  assert.equal(code(check({ contextId: w.Q })), "PLAN_NOT_OF_PROJECT");
  assert.equal(code(check({ contextType: "inquiry", contextId: w.I })), "PLAN_NOT_OF_PROJECT");
  assert.equal(code(check({ actor: V("carol"), viewer: V("carol") })), "PROJECT_ACT_NOT_A_PARTICIPANT");
  w.ap.planClose({ id: w.PL, reason: "closing", author: V("bob"), viewer: V("bob") });
  assert.equal(code(check({})), "PLAN_CLOSED");
});

test("R11 R31: a machine's proposal names a running planning run of this plan whose principal is the principal stamp, within its bound, resting on what it can see; the proposer stamp labels it", async () => {
  const w = seeded();
  const { id: PL } = opened(w);
  const { run } = openRun(w, { plan: PL, project: w.P, proposals: 2 });
  assert.equal(code(await propose(w, undefined)), "PROPOSAL_NO_RUN");
  assert.equal(code(await propose(w, "RUN-404")), "PROPOSAL_NO_RUN");
  present(w.runs.get(run), "status").status = "stopped";
  assert.equal(code(await propose(w, run)), "PROPOSAL_RUN_NOT_RUNNING");
  present(w.runs.get(run), "status").status = "running";
  const other = openRun(w, { plan: PL, project: w.P, mode: "check" });
  assert.equal(code(await propose(w, other.run)), "PROPOSAL_RUN_OTHER_PLAN", "not mode plan");
  const plan2 = landed(w.ap.planOpen({ project: w.P, subjects: [w.S2], title: "Other", author: V("bob"), viewer: V("bob") })).id;
  const r2 = openRun(w, { plan: plan2, project: w.P });
  assert.equal(code(await propose(w, r2.run)), "PROPOSAL_RUN_OTHER_PLAN", "another plan's run");
  /* N432: the gate compares the principal stamp with the run's principal, never the proposer label */
  assert.equal(code(await propose(w, run, { principal: "member:dave/tok-9" })), "AI_RUN_NOT_PRINCIPAL");
  assert.equal(code(await propose(w, run, { principal: undefined })), "AI_RUN_NOT_PRINCIPAL", "an absent principal stamp");
  assert.equal(code(await propose(w, run, { principal: undefined, proposer: RUN_PRINCIPAL.replace("member:", "class:") })),
    "AI_RUN_NOT_PRINCIPAL", "a proposer naming the run's principal does not stand in for the principal stamp");
  const byLabel = openRun(w, { plan: plan2, project: w.P, principal: AGENT });
  assert.equal(code(await propose(w, byLabel.run, { plan: plan2 })), "AI_RUN_NOT_PRINCIPAL",
    "a run whose principal equals the label refuses a caller whose principal stamp differs");
  assert.equal(code(await propose(w, run, { category: "x" })), "CATEGORY_UNKNOWN", "then R9's field refusals");
  assert.equal(code(await propose(w, run, { addressee: { state: "named", name: "A Person" } })), "ADDRESSEE_REFUSED");
  assert.equal(code(await propose(w, run, { lobbying: true })), "LOBBYING_NO_REQUIREMENT");
  assert.equal(code(await propose(w, run, { score: 9 })), "OPTION_KEY_REFUSED", "so no score is ever stored");
  assert.equal(code(await propose(w, run, { sources: [] })), "PROPOSAL_NO_SOURCE");
  const hidden = w.determine({ project: w.Q, outcomes: [{ standard: "S", outcome: "noncompliant" }] });
  const absent = await propose(w, run, { sources: ["CONF-2026-0999-x"], viewer: V("bob") });
  const unseen = await propose(w, run, { sources: [hidden], viewer: V("bob") });
  assert.equal(code(unseen), "PROPOSAL_NO_SOURCE");
  assert.deepEqual({ ...unseen, source: null }, { ...absent, source: null }, "a hidden source answers as an absent one");
  assert.equal(consumed(w, run), 0, "never consumed on a refusal");
  const ok1 = await propose(w, run, { sources: [w.D, w.I, `${w.PL}`] });
  assert.equal(ok1.ok, true, JSON.stringify(ok1));
  assert.notEqual(AGENT, RUN_PRINCIPAL, "the label and the principal differ, and the gate passes on the principal");
  assert.deepEqual([ok1.proposal.label.by, ok1.proposal.label.machine_work], [AGENT, true], "R11: labelled by its proposer");
  assert.equal(JSON.stringify(ok1).includes(RUN_PRINCIPAL), false, "the principal stamp is not the label");
  assert.equal(consumed(w, run), 1);
  assert.equal((await propose(w, run)).ok, true);
  assert.equal(consumed(w, run), 2);
  assert.equal(code(await propose(w, run)), "PROPOSAL_BOUND_REACHED");
  assert.equal(consumed(w, run), 2);
  const stored = w.rows(`SELECT run, skill_version, run_ord, machine FROM plan_option_proposals ORDER BY run_ord`);
  assert.deepEqual(stored.map((s) => [s.run, s.skill_version, s.run_ord, s.machine]), [[run, "planning@1", 1, 1], [run, "planning@1", 2, 1]]);
  /* control: a member's proposal needs no run */
  assert.equal((await w.ap.optionPropose({ plan: w.PL, summary: "Mine", category: "other", subjects: [w.S1], why: "w",
    proposer: V("bob"), viewer: V("bob") })).ok, true);
});

test("R32: a machine proposal answers its disclosure, why, sources and work_kinds at the open; an adopted option keeps disclosure and origin; the action does not", async () => {
  const w = seeded();
  assert.equal(w.reviseProject(w.P, "Budget watch", ["work_kinds: [legal]"], V("alice")).ok, true);
  const { id: PL } = opened(w);
  const { run } = openRun(w, { plan: PL, project: w.P });
  assert.equal(w.reviseProject(w.P, "Budget watch", ["work_kinds: [reporting]"], V("alice")).ok, true);
  const p = landed(await propose(w, run, { addressee: OFFICE }));
  const sentence = localize("action-plans.suggested_assistant_machine", "Suggested by the assistant (machine work) in run {run}, under skill version {skill}. It is not the team's decision; it becomes an option only when a member adopts it.", { run, skill: "planning@1" });
  assert.equal(p.proposal.disclosure, sentence); assert.equal(DISCLOSURE(run, "planning@1"), sentence);
  assert.equal(p.proposal.why, "The clerk holds the records");
  assert.deepEqual(p.proposal.sources, [w.D]);
  assert.deepEqual(p.proposal.work_kinds, { state: "stated", kinds: ["legal"] }, "as they stood when the run opened");
  assert.equal(p.proposal.label.machine_work, true);
  for (const k of ["score", "rank", "strength", "significance"]) assert.equal(k in p.proposal, false, k);
  const tray = present(present(landed(w.ap.planRead({ id: w.PL, viewer: V("bob") })).planning_runs[0], "proposals").proposals[0], "disclosure");
  assert.equal(tray.disclosure, sentence);
  /* the why is never a member's reason: declining or closing takes the member's own words */
  const a = w.ap.optionAdopt({ proposal: p.proposal.id, author: V("bob"), viewer: V("bob") });
  assert.equal(a.ok, true);
  assert.equal(a.disclosure, sentence);
  assert.deepEqual(a.origin, { assistant: true, run, proposal: p.proposal.id, adopted_by: V("bob"), adopted_at: w.clock.now });
  assert.equal(code(w.ap.optionDispose({ plan: w.PL, options: [a.option], disposition: "declined", author: V("bob"), viewer: V("bob") })), "PLAN_NO_REASON");
  assert.equal(code(w.ap.planClose({ id: w.PL, author: V("bob"), viewer: V("bob") })), "PLAN_NO_REASON");
  const opt = present(landed(w.ap.planRead({ id: w.PL, viewer: V("bob") })).options[0], "disclosure");
  assert.equal(opt.disclosure, sentence); assert.equal(present(opt.origin, "assistant").assistant, true);
  choose(w, [a.option]);
  const s = present(w.ap.optionStart({ plan: w.PL, option: a.option, kind: "other", author: V("bob"), viewer: V("bob"), why_first: FIRST.why_first }), "ok");
  assert.equal(s.ok, true);
  const text = w.text(started(s).action);
  assert.equal(/assistant|machine work|disclosure|RUN-/.test(String(text)), false, "the disclosure stops at adoption");
  /* control: a member's own option has no origin.assistant */
  const mine = option(w);
  assert.equal(present(landed(w.ap.planRead({ id: w.PL, viewer: V("bob") })).options.find((o) => o.id === mine), "origin").origin, undefined);
});

test("R33: every act but optionPropose refuses a machine credential by its code; the same acts by a member land", async () => {
  const w = seeded();
  const { id: PL } = opened(w);
  const a = option(w, { dates: [{ date: "2026-11-01", basis: "b" }] });
  const p = landed(await w.ap.optionPropose({ plan: w.PL, summary: "s", category: "other", subjects: [w.S1], why: "w", proposer: V("bob"), viewer: V("bob") }));
  /** @type {[string, () => object | null, string][]} each act, as its op names it, and the code it refuses a machine with */
  const acts = [
    ["optionadd", () => w.ap.optionAdd({ plan: w.PL, summary: "s", category: "other", subjects: [w.S1], author: MACHINE, viewer: MACHINE }), "MACHINE_CANNOT_ADD_OPTION"],
    ["optionadopt", () => w.ap.optionAdopt({ proposal: p.proposal.id, author: MACHINE, viewer: MACHINE }), "MACHINE_CANNOT_ADD_OPTION"],
    ["optiondispose", () => w.ap.optionDispose({ plan: w.PL, options: [a], disposition: "chosen", author: MACHINE, viewer: MACHINE }), "MACHINE_CANNOT_DISPOSE"],
    ["scenarioset", () => w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "n", phases: [], author: MACHINE, viewer: MACHINE }), "MACHINE_CANNOT_SCHEDULE"],
    ["checkpointrecord", () => w.ap.checkpointRecord({ plan: w.PL, scenario: 1, phase: "a", judged: "met", author: MACHINE, viewer: MACHINE }), "MACHINE_CANNOT_JUDGE"],
    ["optionstart", () => w.ap.optionStart({ plan: w.PL, option: a, kind: "other", author: MACHINE, viewer: MACHINE }), "MACHINE_CANNOT_START"],
    ["planclose", () => w.ap.planClose({ id: w.PL, reason: "r", author: MACHINE, viewer: MACHINE }), "MACHINE_CANNOT_CLOSE_PLAN"],
  ];
  const before = w.snapshot();
  for (const [op, f, c] of acts) assert.equal(code(f()), c, op);
  assert.deepEqual(w.snapshot(), before, "nothing written");
  /* control: the same acts by a member land */
  assert.equal(w.ap.optionAdd({ plan: w.PL, summary: "s", category: "other", subjects: [w.S1], author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(w.ap.optionAdopt({ proposal: p.proposal.id, author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(w.ap.optionDispose({ plan: w.PL, options: [a], disposition: "chosen", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "n", phases: [{ id: "a", name: "A", options: [a], starts: "plan_start",
    checkpoint: { after_days: 1 } }], author: V("bob"), viewer: V("bob") }).ok, true);
  w.clock.now = "2026-10-03T00:00:00Z";
  assert.equal(w.ap.checkpointRecord({ plan: w.PL, scenario: 1, phase: "a", judged: "met", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(present(w.ap.optionStart({ plan: w.PL, option: a, kind: "other", author: V("bob"), viewer: V("bob") }), "ok").ok, true);
  assert.equal(w.ap.planClose({ id: w.PL, reason: "r", author: V("bob"), viewer: V("bob") }).ok, true);
  /* a raw promotion of a plan document by a machine, or outside the acts, is refused */
  const head = w.record.head(PL);
  /** @param {string} author */
  const raw = (author) => w.promotion.promote({ bundleId: w.PL, base: present(head, "bundleSha").bundleSha, snapKey: `raw${author}`, author,
    files: [{ path: "bundle.md", text: w.text(PL) + "\nedited\n" }], meta: { object_type: "action_plan" } });
  assert.equal(code(raw(MACHINE)), "MACHINE_CANNOT_WRITE_PLAN");
  assert.equal(code(raw(V("bob"))), "PLAN_BY_ACT_ONLY");
});

test("R24: a machine proposes and nothing else: optionPropose by a machine lands; every other act refuses it", async () => {
  const w = seeded();
  const { id: PL } = opened(w);
  const { run } = openRun(w, { plan: PL, project: w.P });
  assert.equal((await propose(w, run)).ok, true, "optionPropose by a machine lands");
  assert.equal(code(w.ap.planOpen({ project: w.P, subjects: [w.S2], title: "t", author: MACHINE, viewer: MACHINE })), "MACHINE_CANNOT_PLAN");
  assert.equal(code(w.ap.planSubjectAdd({ plan: w.PL, subject: w.S2, reason: "r", author: MACHINE, viewer: MACHINE })), "MACHINE_CANNOT_PLAN");
  assert.equal(code(w.ap.planSubjectRemove({ plan: w.PL, subject: w.S1, reason: "r", author: MACHINE, viewer: MACHINE })), "MACHINE_CANNOT_PLAN");
  assert.equal(code(w.ap.optionRevise({ plan: w.PL, option: "opt-1", reason: "r", author: MACHINE, viewer: MACHINE })), "MACHINE_CANNOT_ADD_OPTION");
  for (const empty of ["", null, undefined, "   "])
    assert.equal(code(w.ap.planClose({ id: w.PL, reason: "r", author: empty, viewer: V("bob") })), "MACHINE_CANNOT_CLOSE_PLAN");
});

test("R34: the tray answers every proposal of a planning run, twelve of twelve, in the run's order, strongest first, with no cut-off, no paging and no score; planRead answers each run whole (negative control: another run's proposals and a member's stay out, and a retired cursor pages nothing)", async () => {
  const w = seeded();
  const { id: PL } = opened(w);
  const { run } = openRun(w, { plan: PL, project: w.P, proposals: 20 });
  /* the run's order is the order of submission (R31), the assistant's order of strength: not the summaries' order */
  const said = ["Kilo", "Alpha", "Lima", "Echo", "Bravo", "Juliet", "Delta", "India", "Charlie", "Hotel", "Foxtrot", "Golf"];
  /** @type {string[]} */
  const ids = [];
  for (const s of said) { const r = await propose(w, run, { summary: s }); assert.equal(r.ok, true); ids.push(r.proposal.id); }
  /* a member's own proposal is no run's, and stays apart (R11) */
  const mine = await w.ap.optionPropose({ plan: w.PL, summary: "Mine", category: "other", subjects: [w.S1], why: "w",
    proposer: V("bob"), viewer: V("bob") });
  assert.equal(mine.ok, true);
  const adopted = w.ap.optionAdopt({ proposal: ids[3], author: V("bob"), viewer: V("bob") });
  assert.equal(adopted.ok, true);
  const t = w.ap.planProposals({ plan: w.PL, viewer: V("bob") });
  assert.equal(t.ok, true);
  assert.equal(t.run, run, "run absent names the plan's most recent planning run");
  assert.deepEqual(t.proposals.map((x) => x.summary), said, "every proposal, in the run's order, none cut off");
  assert.deepEqual(t.proposals.map((x) => x.id), ids);
  assert.equal(t.proposals.length > 5, true, "more than the five the earlier tray showed");
  assert.equal("next" in t, false, "no paging: no next");
  assert.equal("after" in t, false);
  assert.deepEqual(t.proposals.map((x) => x.adopted), said.map((_, i) => i === 3), "each says whether it has been adopted");
  assert.equal(present(t.proposals[3], "adopted_option").adopted_option, adopted.option);
  for (const x of t.proposals) {
    assert.equal(x.disclosure, DISCLOSURE(run, "planning@1"), "each as R32 answers it");
    assert.equal(x.why, "The clerk holds the records"); assert.deepEqual(x.sources, [w.D]);
    assert.equal(x.label.machine_work, true);
    for (const k of ["score", "rank", "strength", "order", "run_ord", "position"]) assert.equal(k in x, false, k);
  }
  for (const k of ["score", "rank", "strength"]) assert.equal(JSON.stringify(t).includes(`"${k}"`), false, k);
  /* no score, rank figure or strength is recorded: the stored columns hold none */
  const cols = w.rows(`PRAGMA table_info(plan_option_proposals)`).map((c) => c.name);
  for (const k of ["score", "rank", "strength", "significance", "priority"]) assert.equal(cols.includes(k), false, k);
  /* the same answer when the run is named; the retired cursor is no parameter: it pages nothing and refuses nothing */
  assert.deepEqual(w.ap.planProposals({ plan: w.PL, run, viewer: V("bob") }), t);
  for (const after of [`${run}#5`, "garbage", "RUN-9#5"]) {
    /** @type {{plan: unknown, after: string, viewer: string, run?: undefined}} the retired cursor, which the read's kind no longer names */
    const retired = { plan: w.PL, after, viewer: V("bob") };
    assert.deepEqual(w.ap.planProposals(retired), t, after);
  }
  const opRead = actionPlansOps(w.ap, new URL(`https://x/?op=planproposals&viewer=${encodeURIComponent(V("bob"))}&plan=${w.PL}&after=${run}%235`), {});
  assert.deepEqual(opRead.planproposals(), t, "op=planproposals answers the whole tray");
  /* refusals: a plan the viewer may not see is absent; a run that is not a planning run of this plan */
  assert.deepEqual(w.ap.planProposals({ plan: w.PL, viewer: V("dave") }), noSuchPlan(w.PL));
  assert.deepEqual(w.ap.planProposals({ plan: "PLN-2026-0999-plan", viewer: V("bob") }), noSuchPlan("PLN-2026-0999-plan"));
  assert.equal(code(w.ap.planProposals({ plan: w.PL, run: "RUN-404", viewer: V("bob") })), "PROPOSAL_RUN_OTHER_PLAN");
  const plan2 = landed(w.ap.planOpen({ project: w.P, subjects: [w.S2], title: "Other", author: V("bob"), viewer: V("bob") })).id;
  const foreign = openRun(w, { plan: plan2, project: w.P });
  for (let i = 1; i <= 7; i++) assert.equal((await propose(w, foreign.run, { plan: plan2, subjects: [w.S2], summary: `F${i}` })).ok, true);
  assert.equal(code(w.ap.planProposals({ plan: w.PL, run: foreign.run, viewer: V("bob") })), "PROPOSAL_RUN_OTHER_PLAN");
  /* negative control: a second run of this plan answers its own proposals only, and the first stays whole when named */
  const second = openRun(w, { plan: PL, project: w.P, proposals: 20 });
  for (let i = 1; i <= 6; i++) assert.equal((await propose(w, second.run, { summary: `S${i}` })).ok, true);
  const t2 = landed(w.ap.planProposals({ plan: w.PL, viewer: V("bob") }));
  assert.equal(t2.run, second.run, "the most recent planning run");
  assert.deepEqual(t2.proposals.map((x) => x.summary), ["S1", "S2", "S3", "S4", "S5", "S6"]);
  assert.deepEqual(landed(w.ap.planProposals({ plan: w.PL, run, viewer: V("bob") })).proposals.map((x) => x.summary), said);
  assert.deepEqual(landed(w.ap.planProposals({ plan: plan2, viewer: V("bob") })).proposals.map((x) => x.summary),
    ["F1", "F2", "F3", "F4", "F5", "F6", "F7"]);
  /* planRead answers each planning run's proposals whole, beside the plan's other proposals */
  const read = landed(w.ap.planRead({ id: w.PL, viewer: V("bob") }));
  assert.deepEqual(read.planning_runs.map((r) => [r.run, r.proposals.map((x) => x.summary)]),
    [[run, said], [second.run, ["S1", "S2", "S3", "S4", "S5", "S6"]]]);
  for (const r of read.planning_runs) { assert.equal("next" in r, false); assert.deepEqual(r.proposals, landed(w.ap.planProposals({ plan: w.PL, run: r.run, viewer: V("bob") })).proposals); }
  assert.deepEqual(read.proposals.map((x) => x.summary), ["Mine"], "a member's proposal apart, in no run's tray");
  /* control: a run with no proposals answers an empty tray */
  const empty = openRun(w, { plan: PL, project: w.P });
  const e = landed(w.ap.planProposals({ plan: w.PL, viewer: V("bob") }));
  assert.equal(e.run, empty.run); assert.deepEqual(e.proposals, []); assert.equal("next" in e, false);
  /* a plan with no planning run at all */
  const w2 = seeded();
  opened(w2);
  const none = w2.ap.planProposals({ plan: w2.PL, viewer: V("bob") });
  assert.equal(none.ok, true); assert.equal(none.run, null); assert.deepEqual(none.proposals, []); assert.equal("next" in none, false);
});
