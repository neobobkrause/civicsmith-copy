/* intent's discovery loop: R15 (sources and the open proposals), R16 (triage), R17 (ageing what an assistant
   surfaced), R20 (an assistant proposes and adopts at no point). */
import test from "node:test";
import assert from "node:assert/strict";
import { INTENT_CHECKS } from "../../../src/intent/index.mjs";
import { seeded, V, MACHINE, DAY } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { disposeAct } from "../inquiry/fixtures.mjs";
/** @import { SourceRegistered, ProposalsAnswer, Proposal, TriageAnswer, SetConditionAnswer, DeclareGoalAnswer, LinkAnswer,
 *            CloseGoalAnswer, DepartAnswer, WorkAnswer, ReaderRegistered } from "../../../src/intent/index.mjs" */
/** @import { FrontMap, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { World } from "./fixture.mjs" */
/** One act a machine tried (R20), as the loop over them reads it. @typedef {SetConditionAnswer | DeclareGoalAnswer | LinkAnswer
 *  | CloseGoalAnswer | DepartAnswer | TriageAnswer | WorkAnswer | ReaderRegistered | { ok: boolean, reason?: undefined }} Tried */

/** A registration refused, as each refused one here expects. @param {SourceRegistered} r */
const sourceRefused = (r) => { assert.ok(!r.ok, JSON.stringify(r)); return r; };
/** Proposals answered, as each read here expects. @param {ProposalsAnswer} r */
const proposalsOk = (r) => { assert.ok(r.ok, JSON.stringify(r)); return r; };
/** A triage refused, as each refused one here expects. @param {TriageAnswer} r */
const triageRefused = (r) => { assert.ok(!r.ok, JSON.stringify(r)); return r; };
/** A triage done, as each one done here expects. @param {TriageAnswer} r */
const triaged = (r) => { assert.ok(r.ok, JSON.stringify(r)); return r; };
/** @param {World} w @param {string} id @returns {FrontMap} */
const fmOf = (w, id) => { const m = w.fm(id); assert.ok(m, id); return m; };
/** @param {World} w @param {string} id @returns {string} */
const textOf = (w, id) => { const t = w.text(id); assert.ok(t !== null, id); return t; };
/** A document's head, as each read here expects it held. @param {World} w @param {string | null | undefined} id */
const headOf = (w, id) => { assert.ok(id); const h = w.record.head(id); assert.ok(h, id); return h; };
/** A front-matter value that is a map. @param {FrontValue | undefined} v @returns {FrontMap} */
const asMap = (v) => { assert.ok(v && typeof v === "object" && !Array.isArray(v), JSON.stringify(v)); return v; };
/** A proposal's instances' entities. @param {Proposal} p */
const entitiesOf = (p) => p.instances.map((i) => { assert.ok(i && typeof i === "object" && "entity_id" in i, JSON.stringify(i)); return i.entity_id; });

/* Two entities missing the same required stage of `proc`: one progression proposal carrying both instances. */
async function withProposals() {
  const w = seeded();
  w.entity("ENT-1"); w.entity("ENT-2");
  w.define();
  await w.thread("ENT-1", { need: "A" });
  await w.thread("ENT-2", { need: "B" });
  return w;
}

test("R15 a later module registers a proposal source once (SOURCE_DECLARED, SOURCE_MALFORMED); proposals answers every open proposal from every source with its grade and basis, progressions' feed read directly, one check across many subjects one proposal carrying its instances", async () => {
  const w = await withProposals();
  assert.equal(sourceRefused(w.i.registerSource("monitoring", "not a function")).reason, "SOURCE_MALFORMED");
  assert.equal(sourceRefused(w.i.registerSource("", () => [])).reason, "SOURCE_MALFORMED");
  assert.equal(sourceRefused(w.i.registerSource("progressions", () => [])).reason, "SOURCE_MALFORMED", "progressions is read directly");
  /** @type {{ project: string | null, viewer: unknown }[]} */
  const seen = [];
  assert.equal(w.i.registerSource("monitoring", (a) => { seen.push(a); return [
    { key: "c-1", kind: "capture-failed", grade: "C", basis: { check: "C-28.17" }, instances: [{ url: "a" }, { url: "b" }] },
    { nokey: true }] ; }).ok, true);
  const again = sourceRefused(w.i.registerSource("monitoring", () => []));
  assert.equal(again.reason, "SOURCE_DECLARED");
  assert.ok(again.check && again.translation);
  w.i.registerSource("scheduler", () => { throw new Error("down"); });
  const r = proposalsOk(w.i.proposals({ viewer: V("bob") }));
  assert.equal(r.ok, true);
  const prog = r.proposals.filter((p) => p.source === "progressions");
  assert.deepEqual(prog.map((p) => p.key).sort(), ["progressions::proc::award", "progressions::proc::contract"]);
  const award = prog.find((p) => p.key === "progressions::proc::award");
  assert.ok(award);
  assert.deepEqual(entitiesOf(award).sort(), ["ENT-1", "ENT-2"], "one proposal carries both instances");
  assert.equal(award.grade, null, "undetermined grades are not invented");
  const basis = award.basis;
  assert.ok(basis && typeof basis === "object" && "stage_key" in basis && "definition_version" in basis, JSON.stringify(basis));
  assert.equal(basis.stage_key, "award");
  assert.equal(basis.definition_version, 1);
  const mon = r.proposals.find((p) => p.source === "monitoring");
  assert.ok(mon);
  assert.deepEqual([mon.key, mon.kind, mon.grade, mon.basis, mon.instances.length], ["monitoring::c-1", "capture-failed", "C", { check: "C-28.17" }, 2]);
  assert.ok(r.proposals.every((p) => "grade" in p && "basis" in p && "surfaced_by" in p));
  assert.deepEqual(seen.at(-1), { project: null, viewer: V("bob") });
  assert.equal(r.count, r.proposals.length);
});

test("R15 R22 (DEC-149, T35-51) a second registration of a source answers SOURCE_DECLARED (C-111.24) whose words name your group's Civicsmith: \"A source registers once, when your group's Civicsmith starts.\"; no row of this module names the plane, the instance or the copy", () => {
  const w = seeded();
  assert.equal(w.i.registerSource("monitoring", () => []).ok, true);
  const again = sourceRefused(w.i.registerSource("monitoring", () => []));
  const words = word("refusal.SOURCE_DECLARED");
  assert.deepEqual([again.ok, again.reason, again.code, again.check, again.translation],
                   [false, "SOURCE_DECLARED", "SOURCE_DECLARED", "C-111.24", words]);
  assert.equal(INTENT_CHECKS.SOURCE_DECLARED.translation, words, "the row carries the same sentence");
  assert.doesNotMatch(again.translation, /the plane/);
  /* DEC-149's pattern over every row a member can read here */
  for (const [code, row] of Object.entries(INTENT_CHECKS))
    assert.doesNotMatch(row.translation, /\b(?:this|the|your|our)(?: own)? (?:plane|instance|copy)\b|\bservers?\b/i, code);
});

test("R16 adopt records the proposal in the named project's objective with who and when; question opens a question at surfaced through inquiry with the proposal as its basis; defer and dismiss need a reason and a progression proposal is decided through progressions; a set-aside proposal stays readable with its reason", async () => {
  const w = await withProposals();
  w.i.registerSource("monitoring", () => [{ key: "c-1", kind: "capture-failed", grade: null, basis: { n: 1 }, instances: [] },
                                          { key: "c-2", kind: "capture-failed", grade: null, basis: { n: 2 }, instances: [] },
                                          { key: "c-3", kind: "capture-failed", grade: null, basis: { n: 3 }, instances: [] }]);
  assert.equal(triageRefused(w.i.triage({ proposal: "monitoring::c-1", act: "keep", author: V("bob") })).reason, "TRIAGE_ACT_UNKNOWN");
  assert.equal(triageRefused(w.i.triage({ proposal: "monitoring::zzz", act: "adopt", project: w.P, author: V("bob") })).reason, "NO_SUCH_PROPOSAL");
  assert.equal(triageRefused(w.i.triage({ proposal: "monitoring::c-1", act: "adopt", author: V("bob") })).reason, "NO_SUCH_PROJECT");
  assert.equal(triageRefused(w.i.triage({ proposal: "monitoring::c-1", act: "adopt", project: w.P, author: V("carol") })).reason, "PROJECT_ACT_NOT_A_PARTICIPANT");
  for (const act of ["defer", "dismiss"])
    assert.equal(triageRefused(w.i.triage({ proposal: "monitoring::c-2", act, reason: " ", author: V("bob") })).reason, "INTENT_NO_REASON");
  /* adopt */
  const a = w.i.triage({ proposal: "monitoring::c-1", act: "adopt", project: w.P, author: V("bob"), viewer: V("bob") });
  assert.equal(a.ok, true);
  assert.deepEqual(fmOf(w, w.P).objective_adoptions, [{ proposal: "monitoring::c-1", source: "monitoring", by: V("bob"), at: w.clock.now }]);
  assert.match(textOf(w, w.P), /Proposal adopted \| member:bob/);
  /* question, by a member */
  const q = triaged(w.i.triage({ proposal: "monitoring::c-3", act: "question", author: V("bob"), viewer: V("bob") }));
  assert.equal(q.ok, true);
  assert.equal(q.surfaced_by, "human");
  assert.equal(headOf(w, q.inquiry).type, "inquiry");
  assert.equal(headOf(w, q.inquiry).currentState, "surfaced");
  assert.ok(q.inquiry);
  assert.equal(fmOf(w, q.inquiry).surfaced_from, "monitoring::c-3");
  assert.match(textOf(w, q.inquiry), /## What It Rests On\n\nSurfaced from the proposal monitoring::c-3/);
  /* defer a progression proposal: decided through progressions (its R20–R22), which ages the finding there */
  const d = triaged(w.i.triage({ proposal: "progressions::proc::award", act: "defer", reason: "After the audit.", author: V("bob"), viewer: V("bob") }));
  assert.equal(d.ok, true);
  assert.ok(d.progressions);
  assert.equal(d.progressions.state, "deferred");
  assert.deepEqual(w.rows(`SELECT state, reason, decided_by FROM proposal_dispositions`), [{ state: "deferred", reason: "After the audit.", decided_by: V("bob") }]);
  const dm = w.i.triage({ proposal: "monitoring::c-2", act: "dismiss", reason: "A known outage.", author: V("bob"), viewer: V("bob") });
  assert.equal(dm.ok, true);
  /* a progressions refusal is relayed, and nothing is recorded */
  const before = w.count("intent_triage");
  const bad = triageRefused(w.i.triage({ proposal: "progressions::proc::contract", act: "dismiss", reason: 'Not "ours".', author: V("bob") }));
  assert.equal(bad.reason, "BAD_REASON");
  assert.equal(w.count("intent_triage"), before);
  assert.equal(w.i.triage({ proposal: "progressions::proc::contract", act: "dismiss", reason: "Contracts are optional here.",
                            author: V("bob") }).ok, true);
  /* none is open again; the set-aside ones stay readable with their reasons */
  const r = proposalsOk(w.i.proposals({ viewer: V("bob") }));
  assert.deepEqual(r.proposals.map((p) => p.key), []);
  assert.deepEqual(r.set_aside.map((s) => [s.key, s.act, s.reason, s.author]).sort(),
                   [["monitoring::c-2", "dismiss", "A known outage.", V("bob")], ["progressions::proc::award", "defer", "After the audit.", V("bob")],
                    ["progressions::proc::contract", "dismiss", "Contracts are optional here.", V("bob")]]);
  assert.equal(triageRefused(w.i.triage({ proposal: "monitoring::c-2", act: "adopt", project: w.P, author: V("bob") })).reason, "NO_SUCH_PROPOSAL");
});

test("R16 a machine may question and is refused every other act (MACHINE_CANNOT_TRIAGE); its question is surfaced by an agent, under its run", async () => {
  const w = await withProposals();
  /** @type {{ readonly [key: string]: unknown }[]} */
  const pkgs = [];
  w.promotion.registerStep("ai-runs", { check: (c) => { if (!c.head && c.promotedType === "inquiry") pkgs.push(c.pkg); return null; } });
  for (const act of ["adopt", "defer", "dismiss"])
    for (const who of [MACHINE, "", null]) {
      const r = triageRefused(w.i.triage({ proposal: "progressions::proc::award", act, project: w.P, reason: "r", author: who }));
      assert.equal(r.reason, "MACHINE_CANNOT_TRIAGE");
      assert.ok("check" in r && r.check && r.translation);
    }
  const q = triaged(w.i.triage({ proposal: "progressions::proc::award", act: "question", author: MACHINE, run: "RUN-1",
                         assistantPrincipal: "class:ai" }));
  assert.equal(q.ok, true);
  assert.equal(q.surfaced_by, "agent");
  assert.ok(q.inquiry);
  assert.equal(fmOf(w, q.inquiry).surfaced_by, "agent");
  const pkg = pkgs.at(-1);
  assert.ok(pkg);
  assert.equal(pkg.run, "RUN-1", "the surfacing step (ai-runs R25) sees the run");
  assert.equal(pkg.assistantPrincipal, "class:ai");
  const title = fmOf(w, q.inquiry).title;
  assert.ok(typeof title === "string", JSON.stringify(title));
  assert.match(title, /award/);
});

test("R17 a question surfaced by a machine that no member acted on within the ageing interval moves to deferred with the recorded reason, through inquiry's dispose under a plane actor; nothing is deleted", async () => {
  const w = seeded();
  /** @param {number} days @returns {string} */
  const at = (days) => new Date(Date.parse("2026-09-28T00:00:00Z") - days * DAY).toISOString().replace(/\.\d+Z$/, "Z");
  w.inquiry("INQ-2026-0001", { created: at(40) });                       // aged
  w.inquiry("INQ-2026-0002", { created: at(10) });                       // too young
  w.inquiry("INQ-2026-0003", { created: at(40), surfacedBy: "human", author: V("bob") });   // a member's question
  w.inquiry("INQ-2026-0004", { created: at(40) });                       // a member acted on it
  w.revise("INQ-2026-0004", textOf(w, "INQ-2026-0004").replace("Question INQ-2026-0004?\n", "Question INQ-2026-0004, narrowed?\n"), V("bob"));
  w.inquiry("INQ-2026-0005", { created: at(40), state: "open" });        // no longer surfaced
  const nowMs = Date.parse("2026-09-28T00:00:00Z");
  const r = await w.i.ageSurfaced(nowMs);
  assert.equal(r.ok, true);
  assert.deepEqual(r.aged, ["INQ-2026-0001"]);
  assert.deepEqual(r.refused, []);
  assert.equal(r.interval_days, 30);
  const fm = fmOf(w, "INQ-2026-0001");
  assert.equal(fm.current_state, "deferred");
  assert.equal(fm.disposition_reason, "surfaced by an assistant; no member acted within 30 days");
  const history = fm.state_history;
  assert.ok(Array.isArray(history), JSON.stringify(history));
  assert.equal(asMap(history.at(-1)).author, "plane:intent");
  assert.deepEqual(w.calls.selections.map((s) => [s.ids, s.owner, s.kind]), [[["INQ-2026-0001"], "plane:intent", "enumerated"]]);
  assert.deepEqual(w.calls.dispose.map((d) => [d.handle, d.to, d.reason, d.owner, d.author]),
                   [[w.calls.handles[0], "deferred", "surfaced by an assistant; no member acted within 30 days", "plane:intent", "plane:intent"]]);
  assert.equal(w.calls.handles.length, 1, "one selection, the real retrieval's own handle");
  for (const id of ["INQ-2026-0002", "INQ-2026-0003", "INQ-2026-0004"]) assert.equal(fmOf(w, id).current_state, "surfaced", id);
  for (let n = 1; n <= 5; n++) assert.ok(w.record.head(`INQ-2026-000${n}`), "nothing is deleted");
  /* the interval is an instance setting */
  w.record.setSetting("intent_ageing_days", 5, V("alice"));
  const again = await w.i.ageSurfaced(nowMs);
  assert.deepEqual(again.aged, ["INQ-2026-0002"]);
  assert.equal(fmOf(w, "INQ-2026-0002").disposition_reason, "surfaced by an assistant; no member acted within 5 days");
  assert.deepEqual((await w.i.ageSurfaced(nowMs)).aged, [], "a deferred question is not aged twice");
});

test("R20 an assistant proposes at any point and adopts at none: every act that adopts, dismisses, defers, sets a condition, links, declares, departs, closes or retires refuses a machine, and writes nothing", async () => {
  const w = await withProposals();
  const declared = w.i.declareAspiration({ scope: "group", statement: "Open procurement", author: V("alice") });
  assert.ok(declared.ok, JSON.stringify(declared));
  const a = declared.aspiration;
  const goal = w.i.declareGoal({ statement: "s", bounds: "b", author: V("bob") });
  assert.ok(goal.ok, JSON.stringify(goal));
  const g = goal.goal;
  const snap = w.snapshot();
  const cond = { progression: "proc", entity: "ENT-1", required: { grade: "B", stages: [] }, satisfied: { share: 50 } };
  for (const m of [MACHINE, "class:daemon", "", null]) {
    /** @type {[string, Tried][]} */
    const acts = [
      ["setCondition", w.i.setCondition({ reason: "Measured by the record.", project: w.P, condition: cond, author: m })],
      ["declareGoal", w.i.declareGoal({ statement: "s", bounds: "b", author: m })],
      ["linkObjective", w.i.linkObjective({ goal: g, project: w.P, author: m })],
      ["closeGoal", w.i.closeGoal({ goal: g, reason: "r", author: m })],
      ["declareAspiration", w.i.declareAspiration({ scope: "group", statement: "s", author: m })],
      ["departFrom", w.i.departFrom({ project: w.P, aspiration: a, reason: "r", author: m })],
      ["recordDeadEnd", w.i.recordDeadEnd({ aspiration: a, note: "n", author: m })],
      ["retireAspiration", w.i.retireAspiration({ aspiration: a, taught: "t", author: m })],
      ["adopt", w.i.triage({ proposal: "progressions::proc::award", act: "adopt", project: w.P, author: m })],
      ["defer", w.i.triage({ proposal: "progressions::proc::award", act: "defer", reason: "r", author: m })],
      ["dismiss", w.i.triage({ proposal: "progressions::proc::award", act: "dismiss", reason: "r", author: m })],
      ["workObjective", await w.i.workObjective({ reason: "Work the gaps.", project: w.P, author: m, run: { run: "R" } })],
    ];
    for (const [name, r] of acts) {
      assert.ok("ok" in r, `${name} by ${m}`);
      assert.equal(r.ok, false, `${name} by ${m}`);
      assert.ok(typeof r.reason === "string", `${name} by ${m}`);
      assert.match(r.reason, /^MACHINE_CANNOT_/, `${name} by ${m}: ${r.reason}`);
      assert.ok("check" in r && r.check && r.translation);
    }
  }
  assert.deepEqual(w.snapshot(), snap, "nothing was written");
  assert.equal(w.calls.open.length, 0);
  /* and it may propose: a machine's question lands */
  assert.equal(w.i.triage({ proposal: "progressions::proc::award", act: "question", author: MACHINE }).ok, true);
});

test("R27 ageDue answers the earliest ageing instant of any ageable question, past or not, and ageWake the earliest later than now; each null with none; a question R17 could not move stays due and is never woken for; both write nothing and never throw", async () => {
  const w = seeded();
  const T = Date.parse("2026-09-28T00:00:00Z");
  /** @param {number} days @returns {string} */
  const at = (days) => new Date(T - days * DAY).toISOString().replace(/\.\d+Z$/, "Z");
  assert.equal(w.i.ageDue(T), null, "no question: nothing due");
  assert.equal(w.i.ageWake(T), null);
  w.inquiry("INQ-2026-0001-question", { created: at(40) });                       // ageing instant T - 10 days
  w.inquiry("INQ-2026-0002-question", { created: at(10) });                       // T + 20 days
  w.inquiry("INQ-2026-0003-question", { created: at(5) });                        // T + 25 days
  w.inquiry("INQ-2026-0004-question", { created: at(50), surfacedBy: "human", author: V("bob") });   // not ageable
  w.inquiry("INQ-2026-0005-question", { created: at(60) });                       // a member acted: not ageable
  w.revise("INQ-2026-0005-question", textOf(w, "INQ-2026-0005-question").replace("## Question", "## Question\n\nNarrowed."), V("bob"));
  w.inquiry("INQ-2026-0006-question", { created: at(70), state: "open" });        // no longer surfaced
  const snap = w.snapshot();
  assert.equal(w.i.ageDue(T), T - 10 * DAY, "the earliest, past or not");
  assert.equal(w.i.ageWake(T), T + 20 * DAY, "the earliest later than now");
  assert.equal(w.i.ageWake(new Date(T + 20 * DAY).toISOString()), T + 25 * DAY, "ISO text reads as the same instant; strictly later");
  assert.equal(w.i.ageWake(T + 25 * DAY), null, "none later");
  assert.deepEqual(w.snapshot(), snap, "the reads write nothing");
  /* the interval is the instance's setting, as R17's */
  w.record.setSetting("intent_ageing_days", 5, V("alice"));
  assert.equal(w.i.ageDue(T), T - 35 * DAY);
  assert.equal(w.i.ageWake(T), null, "every ageable question is past its instant at 5 days");
  w.record.setSetting("intent_ageing_days", 30, V("alice"));
  /* a question R17 tried and could not move stays due, tried again at a later firing, and is never woken for */
  const dispose = w.stand.inquiry.dispose;
  const refusal = disposeAct({ to: "no-such-state" }).done;   // inquiry's real BAD_TARGET_STATE
  assert.equal(refusal.ok, false);
  w.stand.inquiry.dispose = () => refusal;
  const r = await w.i.ageSurfaced(T);
  assert.deepEqual(r.aged, []);
  assert.deepEqual(r.refused.map((x) => x.id), ["INQ-2026-0001-question"]);
  assert.equal(w.i.ageDue(T), T - 10 * DAY, "still due");
  assert.equal(w.i.ageWake(T), T + 20 * DAY, "not woken for");
  w.stand.inquiry.dispose = dispose;
  assert.deepEqual((await w.i.ageSurfaced(T)).aged, ["INQ-2026-0001-question"], "tried again, and moved");
  assert.equal(w.i.ageDue(T), T + 20 * DAY, "a moved question is no longer ageable");
  /* never throws: a record that fails under it answers null */
  const broken = seeded();
  broken.record.listByType = () => { throw new Error("down"); };
  assert.equal(broken.i.ageDue(T), null);
  assert.equal(broken.i.ageWake(T), null);
});
