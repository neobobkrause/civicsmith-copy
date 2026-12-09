/* action-plans R14 (R38's form), R38, R23 and R35 for an obligation: a phase started by a duty occurrence's state, read
   through the real `duties` module (built by its own test world over its real modules, T33-35), so an overdue response
   activates the next step; the group's own checkpoint stays never a finding. The duty: the clerk's records response,
   triggered 2026-02-02, due 2026-02-12 under the fictional view's rule (duties' fixture). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, option, choose, V, MACHINE, ms, present } from "./fixture.mjs";
import { world as dutiesWorld, BOB, CAROL } from "../duties/fixture.mjs";
import { noSuchDuty, DUTIES_CHECKS } from "../../../src/duties/index.mjs";
import { ACTION_PLAN_CHECKS } from "../../../src/action-plans/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { Seeded, WorldOptions } from "./fixture.mjs" */
/** @import { Refusal, RelayedRefusal, Checkpoint, Branches, PhaseStart } from "../../../src/action-plans/index.mjs" */
/** @import { AdoptAnswer, OccurrencesAnswer } from "../../../src/duties/index.mjs" */

/** The seeded world `setup` builds: its two chosen options A and B, the duty DUT and its occurrence OCC.
 *  @typedef {Seeded & {A: string, B: string, DUT: string, OCC: string}} DutyWorld */
/** A start's form as a test hands it, malformed on purpose or well made: each member as handed. @typedef {{readonly [field: string]: unknown}} StartsGiven */

/** A refusal's code, or its reason where it has none, as `r.code ?? r.reason` reads them (absent, it throws the
 *  TypeError that read throws). @param {object | null | undefined} r @returns {unknown} */
const code = (r) => {
  const a = present(r, "code");
  return ("code" in a ? a.code : undefined) ?? ("reason" in a ? a.reason : undefined);
};
/** An act's answer the test expects landed, narrowed to its success; it fails, naming the answer, where the act refused.
 *  @template {{ok: true}} T @param {T | Refusal | RelayedRefusal} r @returns {T} */
const landed = (r) => (r.ok === true ? r : assert.fail(`refused: ${JSON.stringify(r)}`));
/** An act's answer the test expects refused, narrowed to the refusal; it fails, naming the answer, where the act landed.
 *  @template {{ok: true}} T @param {T | Refusal | RelayedRefusal} r @returns {Refusal | RelayedRefusal} */
const refused = (r) => (r.ok === false ? r : assert.fail(`not refused: ${JSON.stringify(r)}`));
/** The duty a declaration made: its id; it fails, naming the answer, where the declaration was refused.
 *  @param {AdoptAnswer} r @returns {string} */
const dutyOf = (r) => ("duty_id" in r && typeof r.duty_id === "string" ? r.duty_id : assert.fail(`not declared: ${JSON.stringify(r)}`));
/** A duty's occurrences as duties reads them; it fails, naming the answer, where duties refused.
 *  @param {OccurrencesAnswer} r */
const occurrences = (r) => (r.ok === true ? r.occurrences : assert.fail(`not read: ${JSON.stringify(r)}`));
/** The duty a phase's start names, as `starts.when_duty` reads it (a start at the plan's start names none).
 *  @param {PhaseStart} s */
const whenDuty = (s) => (typeof s === "string" ? undefined : s.when_duty);
/** @param {Seeded} w @param {string} iso */
const at = (w, iso) => { w.clock.now = iso; };
/** @param {WorldOptions} [opts] */
const setup = (opts = {}) => {
  const dw = dutiesWorld();
  const w = seeded({ duties: dw.duties, ...opts });
  at(w, "2026-01-10T12:00:00Z");
  opened(w, [w.SI, w.S1]);
  const A = option(w); const B = option(w, { summary: "Ask the auditor" });
  choose(w, [A, B]);
  const DUT = dutyOf(dw.declare());
  const OCC = present(occurrences(dw.duties.occurrencesOf({ dutyId: DUT, asOf: "2026-03-01T00:00:00Z", viewer: BOB }))[0], "key").key;
  return Object.assign(w, { A, B, dw, DUT, OCC });
};
/** Scenario 1 set with `phases`, by `who` (bob unless named) as author and viewer. @param {Seeded} w @param {unknown[]} phases @param {string} [who] */
const set = (w, phases, who = V("bob")) => w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "Main line", phases, author: who, viewer: who });
/** @param {DutyWorld} w @param {{checkpoint?: Checkpoint, branches?: Branches}} [extra] */
const ask = (w, extra = {}) => ({ id: "ask", name: "Ask", options: [w.A], starts: "plan_start", ...extra });
/** @param {DutyWorld} w @param {StartsGiven} [starts] @param {{checkpoint?: Checkpoint}} [extra] */
const next = (w, starts = {}, extra = {}) => ({ id: "next", name: "Next", options: [w.B],
  starts: { when_duty: { duty: w.DUT }, state: "overdue", ...starts }, ...extra });
/** @param {Seeded} w @param {string} nowIso @param {string} [id] @param {string} [viewer] */
const phase = (w, nowIso, id = "next", viewer = V("bob")) =>
  present(present(landed(w.ap.planRead({ id: w.PL, nowMs: ms(nowIso), viewer })).scenarios[0], "phases").phases.find((p) => p.id === id), "started");

test("R14 R38: a phase may start on a duty occurrence's state; the form is checked, and the duty is one the author may see", () => {
  const w = setup();
  const ok = set(w, [ask(w), next(w)]);
  assert.equal(ok.ok, true, JSON.stringify(ok));
  assert.deepEqual(present(ok.phases[1], "starts").starts, { when_duty: { duty: w.DUT }, state: "overdue" });
  for (const state of ["met", "met_late", "overdue", "undetermined"])
    assert.equal(set(w, [ask(w), next(w, { state })]).ok, true, state);
  /* malformed: an unknown state (pending and discharged are not among R38's), a duty that is not DUT-, extra keys */
  /** @type {StartsGiven[]} */
  const malformed = [{ state: "pending" }, { state: "discharged" }, { state: undefined },
                     { when_duty: { duty: "ENT-2026-0001" } }, { when_duty: { duty: w.DUT, extra: 1 } },
                     { when_duty: w.DUT }, { reaches: "resolved" }, { when_duty: { duty: w.DUT, occurrence: "bad key!" } }];
  for (const starts of malformed) {
    const r = set(w, [ask(w), next(w, starts)]);
    assert.equal(code(r), "PHASE_MALFORMED", JSON.stringify(starts)); assert.equal(refused(r).index, 1);
  }
  /* an occurrence named is one of the duty's own */
  assert.equal(set(w, [ask(w), next(w, { when_duty: { duty: w.DUT, occurrence: w.OCC } })]).ok, true);
  const foreign = set(w, [ask(w), next(w, { when_duty: { duty: w.DUT, occurrence: "OCC-0000" } })]);
  assert.equal(code(foreign), "PHASE_MALFORMED"); assert.equal(refused(foreign).index, 1);
  /* NO_SUCH_DUTY, answered through duties' own site (its R25; N601): absent and unseen alike, with an occurrence named
     or not, its row and fields duties', never one of this module's, with the phase's index; and nothing written */
  const fenced = dutyOf(w.dw.declare({ project: w.dw.project("carol") }, CAROL));
  const before = present(landed(w.ap.planRead({ id: w.PL, viewer: V("bob") })).scenarios[0], "version").version;
  const absent = set(w, [ask(w), next(w, { when_duty: { duty: "DUT-2026-9999" } })]);
  const unseen = set(w, [ask(w), next(w, { when_duty: { duty: fenced } })]);
  assert.deepEqual(absent, noSuchDuty("DUT-2026-9999", { index: 1 }));
  assert.deepEqual(unseen, noSuchDuty(fenced, { index: 1 }));
  assert.deepEqual(set(w, [ask(w), next(w, { when_duty: { duty: fenced, occurrence: w.OCC } })]), noSuchDuty(fenced, { index: 1 }));
  assert.deepEqual(set(w, [next(w, { when_duty: { duty: "DUT-2026-9999", occurrence: w.OCC } })]), noSuchDuty("DUT-2026-9999", { index: 0 }));
  assert.deepEqual({ ...absent, duty_id: null }, { ...unseen, duty_id: null });
  assert.equal(absent.check, DUTIES_CHECKS.NO_SUCH_DUTY.check); assert.equal(absent.translation, DUTIES_CHECKS.NO_SUCH_DUTY.translation);
  assert.equal("NO_SUCH_DUTY" in ACTION_PLAN_CHECKS, false, "never minted here");
  assert.equal(Object.values(ACTION_PLAN_CHECKS).some((r) => r.check === absent.check), false);
  /* negative control: the same phase on bob's own duty lands */
  assert.equal(set(w, [ask(w), next(w)]).ok, true);
  assert.equal(present(landed(w.ap.planRead({ id: w.PL, viewer: V("bob") })).scenarios[0], "version").version, before + 1);
  /* a machine still schedules nothing (R24) */
  assert.equal(code(set(w, [ask(w), next(w)], MACHINE)), "MACHINE_CANNOT_SCHEDULE");
});

test("R14 R38: PHASE_MALFORMED's row, C-124.32, names every form of starts, an obligation's occurrence state among them, in exactly the words worded (K1750)", () => {
  const w = setup();
  const WORDS = word("refusal.PHASE_MALFORMED");
  assert.equal(ACTION_PLAN_CHECKS.PHASE_MALFORMED.check, "C-124.32");
  assert.equal(ACTION_PLAN_CHECKS.PHASE_MALFORMED.translation, WORDS);
  /* answered so at the interface, for a malformed start of each form, R38's included */
  for (const starts of ["whenever", { after: 7 }, { branch_of: "ask", when: "maybe" }, { when_subject: { kind: "wish" }, reaches: "resolved" },
                        { when_duty: { duty: w.DUT }, state: "pending" }, { when_duty: { duty: "ENT-2026-0001" }, state: "met" }]) {
    const r = set(w, [ask(w), { id: "x", name: "X", options: [], starts }]);
    assert.equal(code(r), "PHASE_MALFORMED", JSON.stringify(starts));
    assert.deepEqual([refused(r).check, refused(r).translation, refused(r).index], ["C-124.32", WORDS, 1], JSON.stringify(starts));
  }
  /* negative control: each form well made lands */
  for (const starts of [{ after: "ask" }, { when_subject: w.S1, reaches: "resolved" }, { when_duty: { duty: w.DUT }, state: "met_late" }])
    assert.equal(set(w, [ask(w), { id: "x", name: "X", options: [], starts }]).ok, true, JSON.stringify(starts));
});

test("R38: an overdue response activates the next step: derived when read, never stored, and answered as a question with its derivation", () => {
  const w = setup();
  set(w, [ask(w), next(w)]);
  const rows = w.snapshot();
  /* before the due date: pending, the phase waits */
  const early = phase(w, "2026-02-05T00:00:00Z");
  assert.equal(early.started, false);
  assert.equal(present(early.duty_start, "occurrence").occurrence, w.OCC);
  assert.equal(present(early.duty_start, "state").state, "pending");
  assert.equal(present(early.duty_start, "holds").holds, false);
  assert.equal(present(early.duty_start, "read_from").read_from, "derived");
  /* after it, with no matching event held: overdue, so the phase starts the day after the due date */
  const late = phase(w, "2026-03-01T00:00:00Z");
  assert.equal(present(late.duty_start, "state").state, "overdue");
  assert.equal(present(late.duty_start, "holds").holds, true);
  assert.equal(late.started, true);
  assert.equal(late.started_at, "2026-02-13T00:00:00Z");
  const dueDate = present(present(present(late.duty_start, "derivation").derivation, "due_date").due_date, "value");
  /* as `due_date.value` reads it: a due date given as text, or as candidates, has none */
  assert.equal(typeof dueDate !== "string" && "value" in dueDate ? dueDate.value : undefined, "2026-02-12");
  assert.equal(present(present(late.duty_start, "derivation").derivation, "basis_kind").basis_kind, "rule");
  assert.match(String(present(late.duty_start, "question").question), /this is a question, not a finding/);
  assert.doesNotMatch(JSON.stringify(late.duty_start), /violat|breach/i);
  /* reading changed nothing: the start is derived, never stored */
  assert.deepEqual(w.snapshot(), rows);
  /* the same phase, waiting for met, does not start on an overdue occurrence */
  set(w, [ask(w), next(w, { state: "met" })]);
  const notMet = phase(w, "2026-03-01T00:00:00Z");
  assert.equal(notMet.started, false); assert.equal(present(notMet.duty_start, "holds").holds, false); assert.equal(present(notMet.duty_start, "state").state, "overdue");
});

test("R38: the occurrence's latest recorded transition governs, as known at the read; with none, its derived state", () => {
  const w = setup();
  set(w, [ask(w), next(w, { state: "met" })]);
  /* duties' clock stamps the recording at 2026-03-02T12:00:00Z (its fixture); the transition says met as of 20 February */
  const t = w.dw.duties.recordTransition({ dutyId: w.DUT, occurrenceKey: w.OCC, state: "met", asOf: "2026-02-20T00:00:00Z",
                                           cause: "the clerk's letter of 20 February answered it", by: BOB });
  assert.equal(t.ok, true, JSON.stringify(t));
  /* read before the recording: the derived state (overdue) stands, as known then */
  const before = phase(w, "2026-03-01T00:00:00Z");
  assert.equal(present(before.duty_start, "read_from").read_from, "derived"); assert.equal(present(before.duty_start, "state").state, "overdue");
  assert.equal(before.started, false);
  /* read after it: the recorded met governs, and the phase starts from its as_of */
  const after = phase(w, "2026-03-10T00:00:00Z");
  assert.equal(present(after.duty_start, "read_from").read_from, "recorded");
  assert.equal(present(after.duty_start, "state").state, "met");
  assert.equal(present(present(after.duty_start, "transition").transition, "as_of").as_of, "2026-02-20T00:00:00Z");
  assert.equal(present(after.duty_start, "holds").holds, true);
  assert.equal(after.started_at, "2026-02-20T00:00:00Z");
  /* an overdue phase on the same occurrence no longer holds once met is recorded */
  set(w, [ask(w), next(w)]);
  assert.equal(phase(w, "2026-03-10T00:00:00Z").started, false);
  assert.equal(phase(w, "2026-03-01T00:00:00Z").started, true);
});

test("R38: occurrence absent names the next one triggered after the phase's predecessor started; a branch leading here is that predecessor", () => {
  const w = setup();
  /* no predecessor: the scenario's setting (10 January) is the anchor, and the 2 February occurrence is the next */
  set(w, [ask(w), next(w)]);
  assert.equal(present(phase(w, "2026-03-01T00:00:00Z").duty_start, "occurrence").occurrence, w.OCC);
  /* set after the trigger: no occurrence has been triggered since, so the phase does not start */
  at(w, "2026-02-20T12:00:00Z");
  set(w, [ask(w), next(w)]);
  const none = phase(w, "2026-03-01T00:00:00Z");
  assert.equal(none.started, false); assert.equal(present(none.duty_start, "occurrence").occurrence, null); assert.equal(present(none.duty_start, "holds").holds, false);
  /* named, the occurrence is read whatever the anchor; the start is never before its phase began to wait */
  set(w, [ask(w), next(w, { when_duty: { duty: w.DUT, occurrence: w.OCC } })]);
  const named = phase(w, "2026-03-01T00:00:00Z");
  assert.equal(named.started, true); assert.equal(named.started_at, "2026-02-20T12:00:00Z");
  /* a branch leads here: until it is judged that way, nothing is read; judged not_met on 25 January, the anchor is then */
  at(w, "2026-01-10T12:00:00Z");
  set(w, [ask(w, { checkpoint: { after_days: 10 }, branches: { not_met: "next" } }), next(w)]);
  const waiting = phase(w, "2026-03-01T00:00:00Z");
  assert.equal(waiting.started, false); assert.equal(present(waiting.duty_start, "holds").holds, false); assert.equal(present(waiting.duty_start, "state").state, null);
  at(w, "2026-01-25T12:00:00Z");
  const j = w.ap.checkpointRecord({ plan: w.PL, scenario: 1, phase: "ask", judged: "not_met", note: "no answer yet", author: V("bob"), viewer: V("bob") });
  assert.equal(j.ok, true, JSON.stringify(j)); assert.deepEqual(j.leads_to, ["next"]);
  const led = phase(w, "2026-03-01T00:00:00Z");
  assert.equal(present(led.duty_start, "occurrence").occurrence, w.OCC); assert.equal(led.started, true); assert.equal(led.started_at, "2026-02-13T00:00:00Z");
  /* judged met, the branch does not lead here, so the phase never starts */
  at(w, "2026-01-10T12:00:00Z");
  set(w, [ask(w, { checkpoint: { after_days: 10 }, branches: { not_met: "next" } }), next(w)]);
  at(w, "2026-01-25T12:00:00Z");
  w.ap.checkpointRecord({ plan: w.PL, scenario: 1, phase: "ask", judged: "met", author: V("bob"), viewer: V("bob") });
  assert.equal(phase(w, "2026-03-01T00:00:00Z").started, false);
});

test("R38 R17: a duty-started phase's checkpoint comes due from its start, in the internal due read", () => {
  const w = setup();
  set(w, [ask(w), next(w, {}, { checkpoint: { after_days: 7 } })]);
  const due = (/** @type {string} */ iso) => landed(w.ap.checkpointsDue({ nowMs: ms(iso) })).items.filter((x) => x.phase === "next");
  assert.deepEqual(due("2026-02-15T00:00:00Z"), []);
  const items = due("2026-02-21T00:00:00Z");
  assert.equal(items.length, 1);
  assert.equal(present(items[0], "due").due, "2026-02-20T00:00:00Z");
  assert.equal(present(items[0], "days_since_due").days_since_due, 1);
});

test("R38 R23: a duty occurrence is the body's, never the group's: a checkpoint judged not_met records nothing in duties and is no finding", () => {
  const w = setup();
  at(w, "2026-01-10T12:00:00Z");
  set(w, [ask(w, { checkpoint: { after_days: 10 }, branches: { not_met: "next" } }), next(w)]);
  const trans = () => w.dw.duties.transitionsOf({ dutyId: w.DUT, viewer: BOB }).count;
  const occ = () => JSON.stringify(occurrences(w.dw.duties.occurrencesOf({ dutyId: w.DUT, asOf: "2026-03-01T00:00:00Z", viewer: BOB })).map((o) => [o.key, o.state]));
  const [t0, o0] = [trans(), occ()];
  at(w, "2026-01-25T12:00:00Z");
  assert.equal(w.ap.checkpointRecord({ plan: w.PL, scenario: 1, phase: "ask", judged: "not_met", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(trans(), t0); assert.equal(occ(), o0);
  const read = landed(w.ap.planRead({ id: w.PL, nowMs: ms("2026-03-01T00:00:00Z"), viewer: V("bob") }));
  const askPhase = present(present(read.scenarios[0], "phases").phases.find((p) => p.id === "ask"), "judgement");
  assert.equal(present(askPhase.judgement, "judged").judged, "not_met");
  assert.equal(askPhase.duty_start, undefined, "the group's own phase carries no duty reading");
  assert.doesNotMatch(JSON.stringify(read.checks), /overdue|violat|finding/i);
  assert.equal(present(present(present(read.scenarios[0], "phases").phases.find((p) => p.id === "next"), "duty_start").duty_start, "question").question !== undefined, true,
    "the body's overdue occurrence is a question");
});

test("R38 R35: an obligation the viewer may not see is withheld whole from the read, and the plan says out_of_view", () => {
  const w = setup();
  const bobs = dutyOf(w.dw.declare({ project: w.dw.project("bob") }));
  assert.equal(set(w, [ask(w), next(w, { when_duty: { duty: bobs } })]).ok, true);
  const bob = landed(w.ap.planRead({ id: w.PL, nowMs: ms("2026-03-01T00:00:00Z"), viewer: V("bob") }));
  assert.equal(present(whenDuty(present(present(bob.scenarios[0], "phases").phases[1], "starts").starts), "duty").duty, bobs);
  assert.equal(bob.out_of_view, undefined);
  /* carol, joined to the plan's project, may not see the project of bob's the obligation sits in */
  w.join(w.P, "carol");
  const carol = landed(w.ap.planRead({ id: w.PL, nowMs: ms("2026-03-01T00:00:00Z"), viewer: V("carol") }));
  const ph = present(present(carol.scenarios[0], "phases").phases[1], "starts");
  assert.equal(whenDuty(ph.starts), undefined);
  assert.equal(ph.duty_start, undefined);
  assert.equal(carol.out_of_view, true);
  assert.doesNotMatch(JSON.stringify(carol), new RegExp(bobs));
});

test("R38: without the duties provider, a read that needs it answers PLAN_PROVIDER_UNAVAILABLE, never in part", () => {
  const dw = dutiesWorld();
  const w = seeded({ duties: dw.duties });
  opened(w, [w.SI, w.S1]);
  const A = option(w); choose(w, [A]);
  const DUT = dutyOf(dw.declare());
  assert.equal(w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "M", phases: [
    { id: "n", name: "N", options: [A], starts: { when_duty: { duty: DUT }, state: "overdue" } }], author: V("bob"), viewer: V("bob") }).ok, true);
  const bare = seeded({ omit: ["duties"] });
  opened(bare, [bare.SI, bare.S1]);
  const B = option(bare); choose(bare, [B]);
  const r = bare.ap.scenarioSet({ plan: bare.PL, scenario: 1, name: "M", phases: [
    { id: "n", name: "N", options: [B], starts: { when_duty: { duty: DUT }, state: "overdue" } }], author: V("bob"), viewer: V("bob") });
  assert.equal(code(r), "PLAN_PROVIDER_UNAVAILABLE"); assert.equal(refused(r).provider, "duties");
  /* a plan with no obligation's phase never asks for it */
  assert.equal(bare.ap.scenarioSet({ plan: bare.PL, scenario: 1, name: "M", phases: [
    { id: "n", name: "N", options: [B], starts: "plan_start" }], author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(bare.ap.planRead({ id: bare.PL, viewer: V("bob") }).ok, true);
});
