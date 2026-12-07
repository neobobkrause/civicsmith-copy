/* The leg kinds T33 adds (R36 the calculation, R37 the held standard, R38 the duty occurrence; K1447 (i)–(iii)), driven
   at the module's interface over `strengthOf`, `versionStrength`, `candidatePair`, `gradingFacts` and `recomputePair`,
   with `calculations`' grade facts (its R9), `duties`' occurrences (its R7, R9), `events`' attestations (its R26) and the
   earned registry's ceilings (leg-earning R8) in the shapes those modules provide, as the fixture holds them. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, MACHINE } from "./fixture.mjs";
/** @import { CalcSpec } from "./fixture.mjs" */
/** @import { StrengthAnswer } from "../../../src/strength/index.mjs" */
/** @import { RecomputeAnswer } from "../../../src/strength/method.mjs" */
import { STRENGTH_AXES, GRADING_METHOD_VERSION, recomputePair, parseOccurrenceRef } from "../../../src/strength/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { AxisAnswer, NamedMember } from "../../../src/strength/arithmetic.mjs" */

const INQ = "INQ-2026-0001-a";
const CALC = "CALC-2026-0001", CALC2 = "CALC-2026-0002";
const STD = "STD-2026-0001";
const DUT = "DUT-2026-0001";
const OCC = `occurrence:${DUT}/OCC-11111111111111111111111111111111`;
const DOC = "INFO-2026-0001-a";
/** Each axis of a pair, with its state and grade. @param {StrengthAnswer | RecomputeAnswer} p @returns {unknown[][]} */
const axesOf = (p) => STRENGTH_AXES.map((a) => {
  assert.ok(p.ok);
  assert.ok(a === "capture" || a === "connection" || a === "testimony");
  return [a, p[a].state, p[a].grade];
});
/** Why the walk could not finish the member on `target`. @param {AxisAnswer} axis @param {string} target @returns {unknown} */
const exhaustedWhy = (axis, target) => (axis.undetermined_at || []).find((m) => m.target_id === target)?.why;

function calcWorld() {
  const w = world();
  w.calcs.set(CALC, { capture: { grade: "C", why: "the weakest input capture, C" }, method: { note: "a share of the totals" },
    inputs: [{ name: "a", kind: "table", ref: "t-sha", grade: "B" }, { name: "b", kind: "money", ref: ["MNY-2026-0001"], grade: "C" }] });
  return w;
}

test("R36: a calculation leg counts on the capture axis only, at the weakest input capture its grade facts state; the method is named beside the grade, never graded", () => {
  const w = calcWorld();
  w.inquiry(INQ, [{ target: CALC }, { target: DOC, grade: "B", axis: "connection", source: "resolution" }]);
  const p = w.s.strengthOf(INQ);
  assert.ok(p.ok);
  assert.deepEqual(axesOf(p), [["capture", "graded", "C"], ["connection", "graded", "B"], ["testimony", "unrated", null]]);
  const m = p.capture.weakest;
  assert.ok(m);
  assert.deepEqual([m.target_id, m.via, m.grade], [CALC, "derived", "C"]);
  assert.equal(m.why, word("strength.why.counts_weakest_capture", { id: CALC, grade: "C", named: " (a share of the totals)" }));
  /** @type {ReadonlyArray<"connection" | "testimony">} */
  const others = ["connection", "testimony"];
  for (const axis of others) {
    /** @type {NamedMember | undefined} */
    const named = p[axis].not_load_bearing.find((x) => x.target_id === CALC);
    assert.ok(named);
    assert.equal(named.why, word("strength.why.leg_counts_capture"), axis);
  }
  /* A stronger calculation beside a weaker document leaves the document setting the axis: never lifted. */
  w.calcs.set(CALC2, { capture: { grade: "A", why: "held" }, inputs: [] });
  w.inquiry("INQ-2026-0002-a", [{ target: CALC2 }, { target: DOC, grade: "D", axis: "capture", source: "capture" }]);
  const d = w.s.strengthOf("INQ-2026-0002-a");
  assert.ok(d.ok);
  assert.equal(d.capture.grade, "D");
});

test("R36: not accepted, not held, unreadable facts, an unmeasured engine's value or no input capture: the leg is undetermined, named with why; a hunch is inert", () => {
  /** @type {Array<[string, (w: { readonly calcs: Map<string, CalcSpec> }) => unknown, string]>} */
  const cases = [
    ["not accepted", (w) => w.calcs.set(CALC, { accepted: false, capture: { grade: "B" } }),
     word("strength.stopped.result_accepted_leg", { id: CALC })],
    ["not held", () => {}, word("strength.stopped.calculation_group_civicsmith", { id: CALC })],
    ["another program's value", (w) => w.calcs.set(CALC, { capture: { grade: "B" }, inputs: [{ name: "cell", engine: "sheet" }] }),
     word("strength.stopped.uses_value_program", { id: CALC, input: "cell" })],
    ["no input capture", (w) => w.calcs.set(CALC, { capture: { grade: null, why: "undetermined: a, not held" } }),
     word("strength.stopped.capture_strength_unknown", { id: CALC, grade: "undetermined: a, not held" })],
  ];
  for (const [name, set, why] of cases) {
    const w = world();
    set(w);
    w.inquiry(INQ, [{ target: CALC }]);
    const p = w.s.strengthOf(INQ);
    assert.ok(p.ok);
    assert.equal(p.capture.state, "undetermined", name);
    assert.equal(exhaustedWhy(p.capture, CALC), why, name);
    assert.ok(p.capture.detail.includes(word("strength.text.establishes_rests", { unknown: CALC })), name);
    assert.ok(!p.capture.detail.includes(word("strength.text.basis_walk_reached", { depth_bound: 6, bound: "" })), name);
  }
  /* A calculations module whose read is a Promise (calculations R9 as built, J2) is not consumed: undetermined. */
  const a = world();
  a.calcs.set(CALC, { capture: { grade: "B" } });
  const real = a.s.calculations.gradeFactsOf;
  a.s.calculations.gradeFactsOf = async (x) => real(x);
  a.inquiry(INQ, [{ target: CALC }]);
  const ap = a.s.strengthOf(INQ);
  assert.ok(ap.ok);
  assert.equal(exhaustedWhy(ap.capture, CALC), word("strength.stopped.grade_facts_read", { id: CALC }));
  /* A hunch on a calculation counts nothing and inherits nothing. */
  const h = calcWorld();
  h.inquiry(INQ, [{ target: CALC, source: "hunch" }]);
  const hp = h.s.strengthOf(INQ);
  assert.ok(hp.ok);
  assert.equal(hp.capture.state, "unrated");
  assert.ok(hp.capture.not_load_bearing[0]);
  assert.equal(hp.capture.not_load_bearing[0].why, word("strength.hunch_why"));
  assert.equal(hp.hunches_left_out, 1);
});

test("R36: versionStrength, candidatePair and recomputePair over gradingFacts answer the same calculation grade", () => {
  const w = calcWorld();
  w.inquiry(INQ, [{ target: CALC }], "ENT-1");
  w.version(INQ, "v1", "accepted", [{ target: CALC, ground: "" }]);
  const v = w.s.versionStrength({ id: INQ, version: "v1", viewer: MACHINE });
  assert.equal(v.ok, true, JSON.stringify(v).slice(0, 300));
  assert.ok(v.ok);
  assert.ok(v.pair.capture);
  assert.equal(v.pair.capture.grade, "C");
  assert.deepEqual(v.graded.map((x) => [x.target_id, x.grade_axis, x.grade]), [[CALC, "capture", "C"]]);
  const c = w.s.candidatePair({ inquiry: INQ, legs: [{ target: CALC }] });
  assert.ok(c.pair?.capture);
  assert.equal(c.pair.capture.grade, "C");
  const f = w.s.gradingFacts({ inquiry: INQ, viewer: MACHINE });
  assert.ok(f.ok);
  assert.ok(f.legs[0]);
  assert.deepEqual([f.legs[0].kind, f.legs[0].grade_axis, f.legs[0].grade], ["calculation", "capture", "C"]);
  assert.deepEqual(axesOf(recomputePair({ legs: f.legs, version: f.method })), axesOf(w.s.strengthOf(INQ)));
  /* Unknown: the version names it in ungraded, the facts carry why, and the recomputation is undetermined too. */
  const held = w.calcs.get(CALC);
  assert.ok(held);
  held.accepted = false;
  const u = w.s.versionStrength({ id: INQ, version: "v1", viewer: MACHINE });
  assert.ok(u.ok);
  assert.ok(u.ungraded[0]);
  assert.equal(u.ungraded[0].why, word("strength.stopped.result_accepted_leg", { id: CALC }));
  assert.ok(u.pair.capture);
  assert.equal(u.pair.capture.state, "undetermined");
  const uf = w.s.gradingFacts({ inquiry: INQ, viewer: MACHINE });
  assert.ok(uf.ok);
  assert.ok(uf.legs[0]);
  assert.equal(uf.legs[0].undetermined, word("strength.stopped.result_accepted_leg", { id: CALC }));
  const ur = recomputePair({ legs: uf.legs, version: GRADING_METHOD_VERSION });
  assert.ok(ur.ok);
  assert.equal(ur.capture.state, "undetermined");
});

test("R37: a held standard leg counts on the capture axis at its stated grade bounded by its text's ceiling; no text at that version leaves it undetermined with the reason; another axis has no referent", () => {
  const w = world();
  w.ceilings.set(STD, { grade: "B", why: "the standard's text is captured" });
  w.inquiry(INQ, [{ target: STD, grade: "A", axis: "capture", source: "capture" }]);
  const p = w.s.strengthOf(INQ);
  assert.ok(p.ok);
  assert.equal(p.capture.grade, "B", "capped at the ceiling of its text, never raised");
  assert.ok(p.capture.weakest);
  assert.equal(p.capture.weakest.why, "ceiling B for STD-2026-0001");
  w.inquiry("INQ-2026-0002-a", [{ target: STD, grade: "C", axis: "capture", source: "capture" }]);
  const p2 = w.s.strengthOf("INQ-2026-0002-a");
  assert.ok(p2.ok);
  assert.equal(p2.capture.grade, "C");
  /* STANDARD_NO_TEXT (leg-earning R8): undetermined, unlike a document leg, which is inert. */
  const n = world();
  n.ceilings.set(STD, { grade: null, undetermined_because: "STANDARD_NO_TEXT", why: "the standard holds no captured text at that version" });
  n.inquiry(INQ, [{ target: STD, grade: "B", axis: "capture", source: "capture" }]);
  const np = n.s.strengthOf(INQ);
  assert.ok(np.ok);
  assert.equal(np.capture.state, "undetermined");
  const npWhy = exhaustedWhy(np.capture, STD);
  assert.ok(typeof npWhy === "string");
  assert.match(npWhy, /no captured text at that version/);
  /* Nothing earned for it at all: unknown, never counted at its stated letter. */
  const e = world();
  e.inquiry(INQ, [{ target: STD, grade: "A", axis: "capture", source: "capture" }]);
  const ep = e.s.strengthOf(INQ);
  assert.ok(ep.ok);
  assert.equal(ep.capture.state, "undetermined");
  /* A connection grade on it is named and not counted. */
  const c = world();
  c.ceilings.set(STD, { grade: "B", why: "held" });
  c.inquiry(INQ, [{ target: STD, grade: "A", axis: "connection", source: "resolution" }]);
  const cp = c.s.strengthOf(INQ);
  assert.ok(cp.ok);
  assert.equal(cp.connection.state, "unrated");
  assert.ok(cp.connection.not_load_bearing[0]);
  assert.equal(cp.connection.not_load_bearing[0].why, word("strength.why.target_held_standard", { axis: "connection" }));
  /* The pair over a version, a candidate and the recomputation agree. */
  w.version(INQ, "v1", "accepted", [{ target: STD, grade: "A", axis: "capture", source: "capture", ground: "" }]);
  const wv = w.s.versionStrength({ id: INQ, version: "v1", viewer: MACHINE });
  assert.ok(wv.ok);
  assert.ok(wv.pair.capture);
  assert.equal(wv.pair.capture.grade, "B");
  const wc = w.s.candidatePair({ inquiry: INQ, legs: [{ target: STD, grade: "A", grade_axis: "capture", grade_source: "capture" }] });
  assert.ok(wc.pair?.capture);
  assert.equal(wc.pair.capture.grade, "B");
  n.version(INQ, "v1", "accepted", [{ target: STD, grade: "B", axis: "capture", source: "capture", ground: "" }]);
  const nv = n.s.versionStrength({ id: INQ, version: "v1", viewer: MACHINE });
  assert.ok(nv.ok);
  assert.ok(nv.pair.capture);
  assert.equal(nv.pair.capture.state, "undetermined");
  assert.ok(typeof nv.ungraded[0]?.why === "string");
  assert.match(nv.ungraded[0].why, /no captured text/);
  for (const x of [w, n]) {
    const f = x.s.gradingFacts({ inquiry: INQ, viewer: MACHINE });
    assert.ok(f.ok);
    assert.ok(f.legs[0]);
    assert.equal(f.legs[0].kind, "standard");
    assert.deepEqual(axesOf(recomputePair({ legs: f.legs, version: f.method })), axesOf(x.s.strengthOf(INQ)));
  }
});

/**
 * What an occurrence in a duty world states: its state, its due, its source in force, its trigger, the duty's source,
 * the trigger's attested grade and the ceiling of the source's text.
 * @typedef {{ state?: string, due?: { date?: string, undetermined?: boolean, why?: string },
 *   inForce?: { state: string, why?: string },
 *   trigger?: { kind: string, ref: string | null, date: string | { undetermined: boolean } },
 *   source?: { kind: string, standard?: string }, eventGrade?: string, ceiling?: string | null }} DutyOpts
 */
/** A world holding one duty with one occurrence, its source's text and its trigger's event. @param {DutyOpts} [opts] */
function dutyWorld({ state = "overdue", due = { date: "2026-03-11" }, inForce = { state: "in" }, trigger = { kind: "event", ref: "EVT-2026-0001", date: "2026-03-01" },
                     source = { kind: "standard", standard: STD }, eventGrade = "C", ceiling = "B" } = {}) {
  const w = world();
  w.ceilings.set(STD, { grade: ceiling, why: "the text of the rule is captured" });
  w.event("EVT-2026-0001", { grade: eventGrade });
  w.duties.set(DUT, { source, occurrences: [{ key: "OCC-11111111111111111111111111111111", trigger, due, state, why: "as known",
    derivation: { source_in_force: inForce, trigger_date: trigger.date, due_date: due.date ?? null, level_searched: "meaning" } }] });
  return w;
}

test("R38: an occurrence leg counts on the capture axis at the weaker of its source's text and its trigger date's attestation; its state is stated beside the grade and never moves it", () => {
  assert.deepEqual(parseOccurrenceRef(OCC), { duty: DUT, key: "OCC-11111111111111111111111111111111" });
  for (const bad of ["occurrence:DUT-2026-0001", "occurrence:/OCC-11111111111111111111111111111111", `occurrence:${DUT}/`, "DUT-2026-0001/OCC-11111111111111111111111111111111", null])
    assert.equal(parseOccurrenceRef(bad), null, String(bad));
  /** @type {unknown[]} */
  const grades = [];
  for (const state of ["met", "met_late", "overdue", "pending", "discharged"]) {
    const w = dutyWorld({ state });
    w.inquiry(INQ, [{ target: OCC }]);
    const p = w.s.strengthOf(INQ);
    assert.ok(p.ok);
    assert.deepEqual([p.capture.state, p.capture.grade], ["graded", "C"], state);
    const m = p.capture.weakest;
    assert.ok(m);
    assert.deepEqual([m.target_id, m.via], [OCC, "derived"]);
    assert.equal(m.why, word("strength.why.counts_set_weaker", { ref: OCC, grade: "C", g: state.replace("_", " "),
      setter: word("strength.setter.record_date", { ref: "EVT-2026-0001" }) }));
    grades.push(p.capture.grade);
  }
  assert.equal(new Set(grades).size, 1, "the state never raises or lowers the grade");
  /* The source's text sets it when weaker than the trigger's record. */
  const t = dutyWorld({ ceiling: "D", eventGrade: "A" });
  t.inquiry(INQ, [{ target: OCC }]);
  const tp = t.s.strengthOf(INQ);
  assert.ok(tp.ok);
  assert.equal(tp.capture.grade, "D");
  const tq = t.s.strengthOf(INQ);
  assert.ok(tq.ok);
  const tw = tq.capture.weakest;
  assert.ok(tw && typeof tw.why === "string");
  assert.ok(tw.why.includes(word("strength.setter.text", { standard: STD })));
  /* A recurrence's date is computed from the rule itself: the source's text alone. */
  const r = dutyWorld({ trigger: { kind: "recurrence", ref: "2026-03", date: "2026-03-01" }, eventGrade: "D" });
  r.inquiry(INQ, [{ target: OCC }]);
  const rp = r.s.strengthOf(INQ);
  assert.ok(rp.ok);
  assert.equal(rp.capture.grade, "B");
});

test("R38: a part of the derivation duties answers undetermined, or an occurrence not derived, makes the leg undetermined, named with why", () => {
  /** @type {Array<[string, DutyOpts, string]>} */
  const cases = [
    ["due date undetermined", { due: { undetermined: true, why: "the rule's day count is not held" } },
     word("strength.unknown.due_date_undetermined", { why: ": the rule's day count is not held" })],
    ["source in force undetermined", { inForce: { state: "undetermined", why: "no version covers the date" } },
     word("strength.unknown.source_force_undetermined", { why: "no version covers the date" })],
    ["a practice source holds no text", { source: { kind: "practice" } }, word("strength.unknown.source_holds_captured")],
    ["the source's text unknown", { ceiling: null }, word("strength.unknown.record_holds_text", { standard: STD, why: ": the text of the rule is captured" })],
    ["the trigger's date not attested", { trigger: { kind: "event", ref: "EVT-2026-0099", date: "2026-03-01" } },
     word("strength.unknown.date_started_attested", { ref: "EVT-2026-0099" })],
    ["the trigger date undetermined", { trigger: { kind: "date", ref: null, date: { undetermined: true } } },
     word("strength.unknown.date_started_undetermined")],
  ];
  for (const [name, opts, why] of cases) {
    const w = dutyWorld(opts);
    w.inquiry(INQ, [{ target: OCC }]);
    const p = w.s.strengthOf(INQ);
    assert.ok(p.ok);
    assert.equal(p.capture.state, "undetermined", name);
    assert.equal(exhaustedWhy(p.capture, OCC), word("strength.stopped.leg_rests_unknown", { ref: OCC, why }), name);
  }
  const w = dutyWorld();
  w.inquiry(INQ, [{ target: `occurrence:${DUT}/OCC-ffffffffffffffffffffffffffffffff` }, { target: "occurrence:DUT-2026-0009/OCC-11111111111111111111111111111111" }]);
  const p = w.s.strengthOf(INQ);
  assert.ok(p.ok);
  const noKey = `occurrence:${DUT}/OCC-ffffffffffffffffffffffffffffffff`, noDuty = "occurrence:DUT-2026-0009/OCC-11111111111111111111111111111111";
  assert.equal(exhaustedWhy(p.capture, noKey),
    word("strength.stopped.leg_rests_unknown", { ref: noKey, why: word("strength.unknown.occurrence_key_derived") }));
  assert.equal(exhaustedWhy(p.capture, noDuty),
    word("strength.stopped.leg_rests_unknown", { ref: noDuty, why: word("strength.unknown.obligation_group_civicsmith", { duty: "DUT-2026-0009" }) }));
});

test("R38: versionStrength, candidatePair, gradingFacts and recomputePair answer the same occurrence grade; inquiryStrength withholds an occurrence whose obligation the viewer may not see", () => {
  const w = dutyWorld();
  w.inquiry(INQ, [{ target: OCC }, { target: DOC, grade: "A", axis: "connection", source: "resolution" }], "ENT-1");
  w.bundle(DOC);
  w.version(INQ, "v1", "accepted", [{ target: OCC, ground: "" }]);
  const v = w.s.versionStrength({ id: INQ, version: "v1", viewer: MACHINE });
  assert.ok(v.ok);
  assert.ok(v.pair.capture);
  assert.equal(v.pair.capture.grade, "C");
  const c = w.s.candidatePair({ inquiry: INQ, legs: [{ target: OCC }] });
  assert.ok(c.pair?.capture);
  assert.equal(c.pair.capture.grade, "C");
  const f = w.s.gradingFacts({ inquiry: INQ, viewer: MACHINE });
  assert.ok(f.ok);
  assert.ok(f.legs[0]);
  assert.deepEqual([f.legs[0].kind, f.legs[0].grade], ["occurrence", "C"]);
  assert.deepEqual(axesOf(recomputePair({ legs: f.legs, version: f.method })), axesOf(w.s.strengthOf(INQ)));
  /* R6: an obligation carol may not see is withheld whole; alice, who may, is told. */
  w.member("alice"); w.member("carol");
  const duty = w.duties.get(DUT);
  assert.ok(duty);
  duty.viewers = ["member:alice"];
  const carol = w.s.inquiryStrength({ id: INQ, viewer: "member:carol" });
  assert.ok(carol.ok);
  assert.equal(carol.out_of_view, true);
  assert.ok(!JSON.stringify(carol).includes(DUT));
  assert.equal(carol.capture.grade, "C", "the grade does not change with the reader");
  const alice = w.s.inquiryStrength({ id: INQ, viewer: "member:alice" });
  assert.ok(alice.ok);
  assert.equal(alice.out_of_view, undefined);
  assert.ok(JSON.stringify(alice).includes(OCC));
});

test("R36, R6: inquiryStrength withholds a calculation the viewer may not see (calculations R10), and names it to one who may", () => {
  const w = calcWorld();
  w.member("alice"); w.member("carol");
  const held = w.calcs.get(CALC);
  assert.ok(held);
  held.viewers = ["member:alice"];
  w.inquiry(INQ, [{ target: CALC }]);
  const carol = w.s.inquiryStrength({ id: INQ, viewer: "member:carol" });
  assert.ok(carol.ok);
  assert.equal(carol.out_of_view, true);
  assert.ok(!JSON.stringify(carol).includes(CALC));
  assert.equal(carol.capture.grade, "C");
  assert.ok(JSON.stringify(w.s.inquiryStrength({ id: INQ, viewer: "member:alice" })).includes(CALC));
});

test("R32, R31: recomputePair at version 1 reads no new leg kind (each is a document there); at version 2 a stated reason makes a derived or standard leg undetermined", () => {
  const legs = [{ target: CALC, kind: "calculation", grade: "B", grade_axis: "capture" }];
  const v1 = recomputePair({ legs, version: "bio-grading/1" });
  assert.equal(v1.ok, true);
  assert.ok(v1.ok);
  assert.ok(v1.capture.weakest);
  assert.equal(v1.capture.weakest.via, "leg", "a version-1 case file has no calculation leg: read as it was");
  const v2 = recomputePair({ legs, version: GRADING_METHOD_VERSION });
  assert.ok(v2.ok);
  assert.ok(v2.capture.weakest);
  assert.equal(v2.capture.weakest.via, "derived");
  for (const kind of ["calculation", "occurrence", "standard"]) {
    const r = recomputePair({ version: GRADING_METHOD_VERSION, legs: [{ target: "X", kind, grade: "B", grade_axis: "capture", undetermined: "unknown here" }] });
    assert.ok(r.ok);
    assert.ok(r.capture.undetermined_at?.[0]);
    assert.equal(r.capture.state, "undetermined", kind);
    assert.equal(r.capture.undetermined_at[0].why, "unknown here", kind);
  }
  const none = recomputePair({ version: GRADING_METHOD_VERSION, legs: [{ target: "X", kind: "calculation" }] });
  assert.ok(none.ok);
  assert.ok(none.capture.undetermined_at?.[0]);
  assert.equal(none.capture.undetermined_at[0].why, word("strength.stopped.case_file_states_capture"));
});
