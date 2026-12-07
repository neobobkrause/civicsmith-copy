/* The derived pair over an inquiry's live basis (R1–R5, R17, R18, R19) and over a candidate's legs (R26), driven
   through `strengthOf(ctx)` against the providers the fixture controls. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world } from "./fixture.mjs";
import { STRENGTH_AXES, DEPTH_BOUND } from "../../../src/strength/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { GroundAnswer, NamedMember } from "../../../src/strength/arithmetic.mjs" */
/** @import { Pair, StrengthPair, GatedPair, GroundedPair } from "../../../src/strength/index.mjs" */

const COMPOSED = ["strength", "grade", "score", "overall", "composed", "letter", "rating", "value"];

test("R1: each axis ranges over its own population; a leg counts on the axis its grade names", () => {
  const w = world();
  w.inquiry("INQ-2026-0001-a", [
    { target: "INFO-2026-0001-a", grade: "B", axis: "capture", source: "capture" },
    { target: "INFO-2026-0002-a", grade: "C", axis: "connection", source: "resolution" },
    { target: "INFO-2026-0003-a", grade: "D", axis: "testimony", source: "testimony" },
  ]);
  const p = w.s.strengthOf("INQ-2026-0001-a");
  assert.equal(p.ok, true);
  assert.equal(p.capture.grade, "B");
  assert.ok(p.capture.weakest);
  assert.equal(p.capture.weakest.target_id, "INFO-2026-0001-a");
  assert.equal(p.connection.grade, "C");
  assert.ok(p.connection.weakest);
  assert.equal(p.connection.weakest.target_id, "INFO-2026-0002-a");
  assert.equal(p.testimony.grade, "D");
  /* A leg graded on another axis is inert on this one and says so. */
  const cap = p.capture.not_load_bearing.map((m) => m.target_id);
  assert.deepEqual(cap.sort(), ["INFO-2026-0002-a", "INFO-2026-0003-a"]);
  const rests = p.capture.not_load_bearing.find((m) => m.target_id === "INFO-2026-0003-a");
  assert.ok(rests);
  assert.equal(rests.why, word("strength.why.leg_rests_member"));
  const another = p.capture.not_load_bearing.find((m) => m.target_id === "INFO-2026-0002-a");
  assert.ok(another);
  assert.equal(another.why,
    word("strength.why.leg_grade_axis", { grade_axis: "connection" }));
});

test("R1: a document leg's capture grade is bounded by what its target earns (inquiry.legCapped), never raised", () => {
  const w = world();
  w.ceilings.set("INFO-2026-0001-a", { grade: "C", why: "a measured transcription" });
  w.ceilings.set("INFO-2026-0002-a", { grade: "A", why: "the bytes" });
  w.ceilings.set("INFO-2026-0003-a", { grade: null, why: "no measured fidelity", undetermined_because: "unmeasured" });
  w.inquiry("INQ-2026-0001-a", [
    { target: "INFO-2026-0001-a", grade: "A", axis: "capture", source: "capture", ground: "one" },
    { target: "INFO-2026-0002-a", grade: "B", axis: "capture", source: "capture", ground: "two" },
    { target: "INFO-2026-0003-a", grade: "A", axis: "capture", source: "capture", ground: "three" },
  ]);
  const ps = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(ps.ok);
  const g = ps.capture.grounds;
  assert.ok(g);
  const byGround = Object.fromEntries(g.map((x) => {
    assert.ok(typeof x.ground === "string");
    /** @type {[string, GroundAnswer]} */
    const entry = [x.ground, x];
    return entry;
  }));
  assert.ok(byGround.one?.weakest && byGround.two && byGround.three);
  assert.equal(byGround.one.grade, "C", "capped at the ceiling");
  assert.equal(byGround.one.weakest.why, "ceiling C for INFO-2026-0001-a");
  assert.equal(byGround.two.grade, "B", "a letter under its ceiling stands, never raised");
  assert.equal(byGround.three.state, "unrated", "an undetermined ceiling makes the leg claim nothing");
  assert.ok(typeof byGround.three.not_load_bearing[0]?.why === "string");
  assert.match(byGround.three.not_load_bearing[0].why, /no measured fidelity/);
  assert.equal(w.calls.earned, 1, "the registry is asked once for the whole walk");
});

test("R1: a testimony leg is D whatever it states; a capture or testimony grade on an inquiry leg is named, not counted", () => {
  const w = world();
  w.inquiry("INQ-2026-0002-a", []);
  w.inquiry("INQ-2026-0001-a", [
    { target: "INFO-2026-0001-a", grade: "A", axis: "testimony", source: "testimony" },
    { target: "INQ-2026-0002-a", grade: "A", axis: "capture", source: "capture" },
  ]);
  const p = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(p.ok);
  assert.equal(p.testimony.grade, "D");
  assert.ok(p.testimony.weakest);
  assert.equal(p.testimony.weakest.why, word("strength.why.leg_carries_testimony", { stated: "A", testimony_grade: "D" }));
  const noRef = p.capture.not_load_bearing.find((m) => m.target_id === "INQ-2026-0002-a" && m.via === "leg");
  assert.ok(noRef, "the inquiry leg is named on capture");
  assert.equal(noRef.why, word("strength.why.target_inquiry_document", { axis: "capture" }));
  assert.equal(noRef.grade, null);
});

test("R2: an inquiry leg contributes the target's own answer per axis, recursively, never crossed, naming the actual leg", () => {
  const w = world();
  w.ceilings.set("INFO-2026-0009-a", { grade: "C", why: "measured" });
  w.inquiry("INQ-2026-0003-a", [{ target: "INFO-2026-0009-a", grade: "A", axis: "capture", source: "capture" },
                                { target: "INFO-2026-0008-a", grade: "B", axis: "connection", source: "resolution" }]);
  w.inquiry("INQ-2026-0002-a", [{ target: "INQ-2026-0003-a", grade: "A", axis: "connection", source: "inherited" }]);
  w.inquiry("INQ-2026-0001-a", [{ target: "INQ-2026-0002-a" }]);
  const p = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(p.ok);
  assert.equal(p.capture.grade, "C", "the sub-inquiry's own answer, capped below");
  assert.ok(p.capture.weakest);
  assert.equal(p.capture.weakest.via, "inherited");
  assert.equal(p.capture.weakest.inherited_from, "INQ-2026-0002-a");
  assert.equal(p.capture.weakest.through, "INFO-2026-0009-a", "the reader is sent to the actual leg, two hops down");
  const sub = w.s.strengthOf("INQ-2026-0002-a");
  assert.ok(sub.ok && sub.capture.weakest);
  assert.equal(sub.capture.weakest.through, "INFO-2026-0009-a", "and one hop down");
  assert.match(p.capture.detail, /\(through INFO-2026-0009-a\)/);
  assert.equal(p.connection.grade, "B");
  assert.equal(p.depth_bound, DEPTH_BOUND);
  assert.equal(DEPTH_BOUND, 6);
});

test("R2: past the depth bound, or where the target is undetermined, the leg is undetermined on that axis and says why", () => {
  const w = world();
  /* A cycle written around the write-time guard: the bound is what ends it. */
  w.inquiry("INQ-2026-0001-a", [{ target: "INQ-2026-0002-a" }]);
  w.inquiry("INQ-2026-0002-a", [{ target: "INQ-2026-0001-a" }]);
  const p = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(p.ok);
  for (const axis of STRENGTH_AXES) {
    assert.ok(axis === "capture" || axis === "connection" || axis === "testimony");
    assert.equal(p[axis].state, "undetermined", axis);
    assert.equal(p[axis].determined, false);
    assert.ok(p[axis].undetermined_at);
    assert.ok(p[axis].undetermined_at.length >= 1);
    assert.ok(p[axis].detail.includes(word("strength.text.basis_walk_reached", { depth_bound: 6, bound: "" })));
  }
  const first = p.capture.undetermined_at?.[0];
  assert.ok(first && typeof first.why === "string" && typeof first.target_id === "string");
  assert.ok(first.why.startsWith(
    word("strength.why.undetermined", { from: first.target_id, axis: "capture", unknown: "" })));
});

test("R3: an ungraded member is inert and named; an axis with no graded member is unrated; an empty basis rests on nothing", () => {
  const w = world();
  w.inquiry("INQ-2026-0001-a", [
    { target: "INFO-2026-0001-a", grade: "B", axis: "capture", source: "capture" },
    { target: "INFO-2026-0002-a" }, { target: "INFO-2026-0003-a" },
  ]);
  const p = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(p.ok);
  assert.equal(p.capture.grade, "B", "never floored by an ungraded leg");
  const inert = p.capture.not_load_bearing.map((m) => m.target_id);
  assert.ok(inert.includes("INFO-2026-0002-a") && inert.includes("INFO-2026-0003-a"), "every ungraded leg is named");
  assert.equal(p.connection.state, "unrated");
  assert.equal(p.connection.load_bearing, 0);
  assert.equal(p.connection.detail, localize("strength.arithmetic.unrated_no_leg_on_this_axis",
    "UNRATED on {axis}: no leg on this axis carries an established grade, so this conclusion rests on nothing established here. Not load-bearing: {legs}.",
    { axis: "connection", legs: p.connection.not_load_bearing.map((m) => m.target_id).join(", ") }));
  w.inquiry("INQ-2026-0002-a", []);
  const e = w.s.strengthOf("INQ-2026-0002-a");
  assert.ok(e.ok);
  for (const axis of STRENGTH_AXES) {
    assert.ok(axis === "capture" || axis === "connection" || axis === "testimony");
    assert.equal(e[axis].state, "unrated");
    assert.equal(e[axis].detail, localize("strength.arithmetic.unrated_this_inquiry_rests_on_nothing",
      "UNRATED on {axis}: this inquiry rests on nothing on this axis.", { axis }));
  }
});

test("R4: a ground is its weakest member; grounds compose by the strongest; unlabelled legs are one necessary part", () => {
  const w = world();
  w.inquiry("INQ-2026-0001-a", [
    { target: "INFO-2026-0001-a", grade: "A", axis: "connection", source: "resolution", ground: "records" },
    { target: "INFO-2026-0002-a", grade: "C", axis: "connection", source: "resolution", ground: "records" },
    { target: "INFO-2026-0003-a", grade: "B", axis: "connection", source: "resolution", ground: "witness" },
  ]);
  const whole = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(whole.ok);
  const p = whole.connection;
  assert.equal(p.grade, "B", "max(min(A,C), B)");
  assert.ok(p.weakest && p.grounds);
  assert.equal(p.weakest.target_id, "INFO-2026-0003-a");
  const g = Object.fromEntries(p.grounds.map((x) => {
    assert.ok(typeof x.ground === "string");
    /** @type {[string, GroundAnswer]} */
    const entry = [x.ground, x];
    return entry;
  }));
  assert.ok(g.records?.weakest);
  assert.equal(g.records.grade, "C");
  assert.equal(g.records.weakest.target_id, "INFO-2026-0002-a", "each ground names its own setter");
  assert.ok(p.detail.startsWith(localize("strength.arithmetic.strongest_of_the_sets_of_reasons",
    "{axis} {grade} — the STRONGEST of the {count} sets of reasons that each carry this conclusion on their own, which is {set}, and no stronger than the weakest {axis} WITHIN that set, which is {leg}{via}.",
    { axis: "connection", grade: "B", count: 2, set: '"witness"', leg: "INFO-2026-0003-a", via: "" })));
  assert.doesNotMatch(p.detail, /\b(AND|OR|disjunction|grounds?)\b/, "DEC-32 clause 1: no machine words");

  /* Mixed: the unlabelled leg is necessary, so the axis is the weaker of it and the OR part. */
  const m = world();
  m.inquiry("INQ-2026-0001-a", [
    { target: "INFO-2026-0001-a", grade: "A", axis: "connection", source: "resolution", ground: "records" },
    { target: "INFO-2026-0004-a", grade: "C", axis: "connection", source: "resolution" },
  ]);
  const mixedPair = m.s.strengthOf("INQ-2026-0001-a");
  assert.ok(mixedPair.ok);
  const mixed = mixedPair.connection;
  assert.equal(mixed.grade, "C");
  assert.ok(mixed.weakest);
  assert.equal(mixed.weakest.target_id, "INFO-2026-0004-a");
  assert.ok(mixed.detail.includes(localize("strength.arithmetic.that_leg_is_needed_by_every",
    "That leg is needed by every one of those sets, so no set can be stronger than it.")));
});

test("R4: the axis is undetermined only when a necessary part is: an open ground beside a graded one is named", () => {
  const w = world();
  w.inquiry("INQ-2026-0009-a", [{ target: "INQ-2026-0008-a" }]);
  w.inquiry("INQ-2026-0008-a", [{ target: "INQ-2026-0009-a" }]);
  w.inquiry("INQ-2026-0001-a", [
    { target: "INFO-2026-0001-a", grade: "C", axis: "connection", source: "resolution", ground: "records" },
    { target: "INQ-2026-0009-a", ground: "chain" },
  ]);
  const whole = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(whole.ok);
  const p = whole.connection;
  assert.equal(p.state, "graded", "one graded branch carries it");
  assert.equal(p.grade, "C");
  assert.ok(p.detail.includes(localize("strength.arithmetic.one_further_set_is_undetermined",
    "{count} further set is UNDETERMINED and could only be stronger, never weaker: {sets}.", { count: 1, sets: '"chain"' })));
  /* The implicit part unknown: the whole axis is. */
  const q = world();
  q.inquiry("INQ-2026-0009-a", [{ target: "INQ-2026-0008-a" }]);
  q.inquiry("INQ-2026-0008-a", [{ target: "INQ-2026-0009-a" }]);
  q.inquiry("INQ-2026-0001-a", [
    { target: "INFO-2026-0001-a", grade: "A", axis: "connection", source: "resolution" },
    { target: "INQ-2026-0009-a" },
  ]);
  const qp = q.s.strengthOf("INQ-2026-0001-a");
  assert.ok(qp.ok);
  assert.equal(qp.connection.state, "undetermined");
});

test("R5: a hunch leg is inert in every pair whatever it states, named as a hunch, and inherits nothing", () => {
  const w = world();
  w.inquiry("INQ-2026-0002-a", [{ target: "INFO-2026-0009-a", grade: "A", axis: "connection", source: "resolution" }]);
  w.inquiry("INQ-2026-0001-a", [
    { target: "INFO-2026-0001-a", grade: "A", axis: "connection", source: "hunch" },
    { target: "INFO-2026-0002-a", grade: "C", axis: "connection", source: "resolution" },
    { target: "INQ-2026-0002-a", grade: "A", axis: "connection", source: "hunch" },
  ]);
  const p = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(p.ok);
  assert.equal(p.connection.grade, "C", "the hunch's A neither sets nor lifts the axis");
  const hunches = p.connection.not_load_bearing.filter((m) => m.grade_source === "hunch");
  assert.equal(hunches.length, 2);
  for (const h of hunches) { assert.equal(h.grade, null); assert.equal(h.why, word("strength.hunch_why")); }
  assert.ok(!p.connection.not_load_bearing.some((m) => m.via === "inherited"), "the hunch inquiry leg inherits nothing");
  /* The live pair and the pair over a version of the same legs agree. */
  w.connection.set("null|INFO-2026-0002-a", "C");
  w.version("INQ-2026-0001-a", "v1", "accepted", [
    { target: "INFO-2026-0001-a", grade: "A", axis: "connection", source: "hunch" },
    { target: "INFO-2026-0002-a", grade: "C", axis: "connection", source: "resolution" },
    { target: "INQ-2026-0002-a", grade: "A", axis: "connection", source: "hunch" },
  ]);
  const v = w.s.versionStrength({ id: "INQ-2026-0001-a", version: "v1", viewer: "class:member" });
  assert.equal(v.ok, true, JSON.stringify(v));
  assert.ok(v.ok && v.pair.connection);
  assert.equal(v.pair.connection.grade, p.connection.grade);
  assert.equal(v.hunches.length, 2);
});

test("R18: every answer is per axis, with the member that sets it named, and carries no single composed value", () => {
  const w = world();
  w.inquiry("INQ-2026-0001-a", [{ target: "INFO-2026-0001-a", grade: "B", axis: "capture", source: "capture" }]);
  const p = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(p.ok);
  assert.deepEqual(Object.keys(p).filter((k) => STRENGTH_AXES.includes(k)).sort(), [...STRENGTH_AXES].sort());
  for (const k of COMPOSED) assert.ok(!(k in p), k);
  for (const axis of STRENGTH_AXES) {
    assert.ok(axis === "capture" || axis === "connection" || axis === "testimony");
    if (p[axis].state === "graded") assert.ok(p[axis].weakest && p[axis].weakest.target_id);
  }
  const c = w.s.candidatePair({ inquiry: "INQ-2026-0001-a", legs: [{ target: "INFO-2026-0001-a", grade: "A", grade_axis: "capture", grade_source: "capture" }] });
  assert.ok(c.pair);
  assert.deepEqual(Object.keys(c.pair).sort(), [...STRENGTH_AXES].sort());
});

test("R19: no leg counts above what the record earns, on the live pair, a version and a candidate alike", () => {
  const w = world();
  w.ceilings.set("INFO-2026-0001-a", { grade: "B", why: "the capture ceiling" });
  w.inquiry("INQ-2026-0002-a", [{ target: "INFO-2026-0001-a", grade: "A", axis: "capture", source: "capture" }]);
  w.inquiry("INQ-2026-0001-a", [{ target: "INQ-2026-0002-a" }]);
  const own = w.s.strengthOf("INQ-2026-0002-a");
  assert.ok(own.ok);
  assert.equal(own.capture.grade, "B");
  const through = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(through.ok);
  assert.equal(through.capture.grade, "B", "and through an inquiry leg");
  const c = w.s.candidatePair({ inquiry: "INQ-2026-0003-a",
    legs: [{ target: "INFO-2026-0001-a", grade: "A", grade_axis: "capture", grade_source: "capture" },
           { target: "INQ-2026-0002-a", role: "supports" }] });
  assert.ok(c.pair?.capture);
  assert.equal(c.pair.capture.grade, "B");
  w.version("INQ-2026-0001-a", "v1", "accepted", [{ target: "INQ-2026-0002-a", ground: "" }]);
  const v = w.s.versionStrength({ id: "INQ-2026-0001-a", version: "v1", viewer: "class:member" });
  assert.ok(v.ok && v.pair.capture);
  assert.equal(v.pair.capture.grade, "B", "a version's inquiry leg contributes the target's own capped answer (R2)");
});

test("R4: a regrouping into sets that each carry it shows in strengthOf, the answer R17's registration carries before and after", () => {
  const w = world();
  const legs = [
    { target: "INFO-2026-0001-a", grade: "A", axis: "connection", source: "resolution" },
    { target: "INFO-2026-0002-a", grade: "C", axis: "connection", source: "resolution" },
  ];
  w.inquiry("INQ-2026-0001-a", legs);
  const before = w.s.strengthOf("INQ-2026-0001-a");
  w.inquiry("INQ-2026-0001-b", legs.map((l, i) => ({ ...l, ground: `set ${i}` })));
  const regrouped = w.basis.get("INQ-2026-0001-b");
  assert.ok(regrouped);
  w.basis.set("INQ-2026-0001-a", regrouped);
  const after = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(before.ok && after.ok);
  assert.equal(before.connection.grade, "C");
  assert.equal(after.connection.grade, "A", "two sets that each carry it: the strongest");
});

test("R26: candidatePair answers R1–R5 over the given legs in place of the live basis, and writes nothing", () => {
  const w = world();
  w.ceilings.set("INFO-2026-0001-a", { grade: "C", why: "measured" });
  w.inquiry("INQ-2026-0002-a", [{ target: "INFO-2026-0005-a", grade: "B", axis: "connection", source: "resolution" }]);
  w.inquiry("INQ-2026-0001-a", [{ target: "INFO-2026-0009-a", grade: "A", axis: "connection", source: "resolution" }]);
  const before = JSON.stringify(w.rows(`SELECT * FROM sqlite_master`)) + JSON.stringify(w.rows(`SELECT * FROM bundles`));
  const c = w.s.candidatePair({ inquiry: "INQ-2026-0001-a", legs: [
    { target: "INFO-2026-0001-a", role: "supports", grade: "A", grade_axis: "capture", grade_source: "capture", ground: "p1" },
    { target: "INQ-2026-0002-a", role: "supports", grade: null, grade_axis: null, grade_source: null, ground: "p2" },
    { target: "INFO-2026-0003-a", role: "cuts_against", grade: "A", grade_axis: "connection", grade_source: "hunch", ground: "p2" },
  ] });
  assert.equal(c.error, null);
  assert.ok(c.pair?.capture && c.pair.connection?.cutting);
  assert.equal(c.pair.capture.grade, "C", "R1's bound applies to a candidate's legs");
  assert.equal(c.pair.connection.grade, "B", "the inquiry leg walks to its own basis; the live basis is not read");
  assert.ok(c.pair.connection.cutting.some((m) => m.grade_source === "hunch"), "R5: a hunch that cuts against is named beside the axis, in no part (R42)");
  const after = JSON.stringify(w.rows(`SELECT * FROM sqlite_master`)) + JSON.stringify(w.rows(`SELECT * FROM bundles`));
  assert.equal(after, before);
});

test("R26: a leg whose target cannot be read leaves its axis undetermined or inert, never an error; a failure is {pair: null, error}", () => {
  const w = world();
  /* A sub-inquiry whose basis cannot be finished (a cycle): its axis is undetermined, no error. */
  w.inquiry("INQ-2026-0008-a", [{ target: "INQ-2026-0009-a" }]);
  w.inquiry("INQ-2026-0009-a", [{ target: "INQ-2026-0008-a" }]);
  const c = w.s.candidatePair({ inquiry: "INQ-2026-0001-a", legs: [{ target: "INQ-2026-0008-a" }, { target: "", grade: "A" }, null] });
  assert.equal(c.error, null);
  assert.ok(c.pair?.connection);
  assert.equal(c.pair.connection.state, "undetermined");
  /* The arithmetic failing is answered, never thrown, its message cut at 200 characters. */
  const long = "x".repeat(500);
  w.s.inquiry.basisFor = () => { throw new Error(long); };
  const f = w.s.candidatePair({ inquiry: "INQ-2026-0001-a", legs: [{ target: "INQ-2026-0008-a" }] });
  assert.equal(f.pair, null);
  assert.ok(f.error);
  assert.equal(f.error.length, 200);
});

/* R5's count, as a reader checks it: the answer's `hunches_left_out` is the number of distinct hunch legs it names. */
/** @param {unknown} count the answer's count @param {ReadonlyArray<unknown>} namedHunches the hunch legs it names */
function countHolds(count, namedHunches) {
  assert.equal(typeof count, "number", "the answer states a count");
  assert.equal(count, new Set(namedHunches).size, "the count is the hunch legs it names");
}
/** The hunch legs a pair names, each once per axis. @param {Pair | StrengthPair | GatedPair} pair @returns {string[]} */
const hunchLegsNamed = (pair) => STRENGTH_AXES.flatMap((a) => {
  assert.ok(a === "capture" || a === "connection" || a === "testimony");
  const answer = pair[a];
  assert.ok(answer);
  /** @type {ReadonlyArray<NamedMember>} */
  const named = answer.not_load_bearing;
  return named;
})
  .filter((m) => m.grade_source === "hunch" && m.via === "leg").map((m) => `${m.bundle_id}#${m.ord}`);

test("R5: every strength answer states how many hunch legs it left out, zero when none: the live pair, the registered pair, the pair over a version and a candidate's (negative control: a wrong count fails)", () => {
  const w = world();
  w.inquiry("INQ-2026-0002-a", [{ target: "INFO-2026-0009-a", grade: "B", axis: "connection", source: "hunch" }]);
  const legs = [
    { target: "INFO-2026-0001-a", grade: "A", axis: "connection", source: "hunch" },
    { target: "INFO-2026-0002-a", grade: "C", axis: "connection", source: "resolution" },
    { target: "INQ-2026-0002-a", grade: "A", axis: "connection", source: "hunch" },
  ];
  w.inquiry("INQ-2026-0001-a", legs);
  const p = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(p.ok);
  assert.equal(p.hunches_left_out, 2, "its own two hunch legs, not the one inside the inquiry it rests on");
  countHolds(p.hunches_left_out, hunchLegsNamed(p));
  /* The negative control: the same answer with its count stated wrong is caught. */
  for (const wrong of [0, 1, 3, undefined])
    assert.throws(() => countHolds(wrong, hunchLegsNamed(p)), assert.AssertionError, String(wrong));
  /* The pair R17 registers. */
  let grounded = /** @type {((id: string) => GroundedPair) | null} */ (null);
  w.s.inquiry = { ...w.s.inquiry, onGrounded: (module, fn) => { grounded = fn; return { ok: true, module }; } };
  w.s.registerGrounded();
  assert.ok(grounded);
  assert.equal(grounded("INQ-2026-0001-a").hunches_left_out, 2);
  /* The pair over a version: its count is its `hunches` list. */
  w.version("INQ-2026-0001-a", "v1", "accepted", legs.map((l) => ({ ...l, ground: "" })));
  const v = w.s.versionStrength({ id: "INQ-2026-0001-a", version: "v1", viewer: "class:member" });
  assert.equal(v.ok, true, JSON.stringify(v).slice(0, 300));
  assert.ok(v.ok);
  assert.equal(v.hunches_left_out, 2);
  countHolds(v.hunches_left_out, v.hunches.map((h) => h.ord));
  assert.throws(() => countHolds(v.hunches_left_out + 1, v.hunches.map((h) => h.ord)), assert.AssertionError);
  /* A candidate's legs. */
  const c = w.s.candidatePair({ inquiry: "INQ-2026-0001-a", legs: legs.map((l) => ({ target: l.target, grade: l.grade,
    grade_axis: l.axis, grade_source: l.source })) });
  assert.equal(c.error, null);
  assert.ok(c.pair);
  assert.equal(c.hunches_left_out, 2);
  countHolds(c.hunches_left_out, hunchLegsNamed(c.pair));
  /* Zero when none, on every answer. */
  w.inquiry("INQ-2026-0003-a", [{ target: "INFO-2026-0002-a", grade: "C", axis: "connection", source: "resolution" }]);
  w.version("INQ-2026-0003-a", "v1", "accepted", [{ target: "INFO-2026-0002-a", grade: "C", axis: "connection", source: "resolution", ground: "" }]);
  const none = w.s.strengthOf("INQ-2026-0003-a");
  assert.ok(none.ok);
  assert.equal(none.hunches_left_out, 0);
  assert.equal(grounded("INQ-2026-0003-a").hunches_left_out, 0);
  const noneVersion = w.s.versionStrength({ id: "INQ-2026-0003-a", version: "v1", viewer: "class:member" });
  assert.ok(noneVersion.ok);
  assert.equal(noneVersion.hunches_left_out, 0);
  const noneCandidate = w.s.candidatePair({ inquiry: "INQ-2026-0003-a", legs: [] });
  assert.ok(noneCandidate.pair);
  assert.equal(noneCandidate.hunches_left_out, 0);
  const noneAgain = w.s.strengthOf("INQ-2026-0003-a");
  assert.ok(noneAgain.ok);
  assert.equal(noneAgain.hunches_left_out, 0);
});

test("R5, R6: inquiryStrength counts only the hunches it names: a hunch on a record the viewer may not see is neither named nor counted", () => {
  const w = world();
  w.member("alice");
  w.member("carol");
  w.bundle("INFO-2026-0001-a");
  w.bundle("INFO-2026-0002-a");
  w.project("PROJ-2026-0042-hid", ["alice"]);
  w.inquiry("INQ-2026-0001-a", [
    { target: "INFO-2026-0001-a", grade: "A", axis: "connection", source: "hunch" },
    { target: "PROJ-2026-0042-hid", grade: "A", axis: "connection", source: "hunch" },
    { target: "INFO-2026-0002-a", grade: "C", axis: "connection", source: "resolution" },
  ]);
  const alice = w.s.inquiryStrength({ id: "INQ-2026-0001-a", viewer: "member:alice" });
  assert.ok(alice.ok);
  assert.equal(alice.hunches_left_out, 2);
  countHolds(alice.hunches_left_out, hunchLegsNamed(alice));
  const carol = w.s.inquiryStrength({ id: "INQ-2026-0001-a", viewer: "member:carol" });
  assert.ok(carol.ok);
  assert.equal(carol.hunches_left_out, 1);
  countHolds(carol.hunches_left_out, hunchLegsNamed(carol));
  assert.ok(!JSON.stringify(carol).includes("PROJ-2026-0042-hid"), "the withheld hunch is named nowhere");
  assert.equal(carol.connection.grade, alice.connection.grade, "the grade does not change with the reader");
  const record = w.s.strengthOf("INQ-2026-0001-a");
  assert.ok(record.ok);
  assert.equal(record.hunches_left_out, 2, "the record's own answer counts both");
});
