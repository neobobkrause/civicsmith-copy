/* consequences R3, R5, R6, R12: a member's assessment, the causation every part answers, and a revision as a successor. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V, inHand, landed, refused, present } from "./fixture.mjs";
import { RATIONALE_MAX, REASON_MAX } from "../../../src/consequences/index.mjs";
import { determinationSuperseded } from "../../../src/conformance/index.mjs";
/** @import { World, WorldOpts, AnyRefusal } from "./fixture.mjs" */
/** @import { Given, PartAnswer, CausationStrength } from "../../../src/consequences/index.mjs" */

/** What `consequenceRecord` is handed here: the part's fields, each as a caller gives it, and who records it.
 *  @typedef {{ determination?: Given, standard?: Given, affected?: Given, measure?: Given, period?: Given, basis?: Given,
 *    causation?: Given, author?: string | null }} PartFields */
/** A part recorded, or why not. @typedef {{ readonly ok: true, readonly id: string, readonly part: PartAnswer } | AnyRefusal} Recorded */
/** What a test here runs over: a world, with its determination (`D`), the content it cites (`cid`) and the part's fields
 *  every test lays its own over (`base`). @typedef {World & { D: string, cid: string, base: PartFields }} Env */
/** A world in which a project concludes the question (`concluding`): the content cited (`cid`), the two projects citing
 *  the question (`P1`, `P2`), the part's fields but its determination (`base`), and the act concluding the question in a
 *  project (`conclude`), answering basis-versions' answer (its kind outside basis-versions' interface file: ARCH, a
 *  conversion leaves unstated what a provider cannot yet take). @typedef {World & { cid: string, P1: string, P2: string,
 *    base: PartFields, conclude: (project: string) => unknown }} Concluding */

const S = "STD-2026-0001-law";
const DOC = "INFO-2026-0001-budget";
const INQ = "INQ-2026-0001-cause";

/** A value the test knows is there, not null: fails the test when it is null, and hands it back.
 *  @template T @param {T | null} v @returns {T} */
const held = (v) => (v === null ? assert.fail("expected a value, not null") : v);
/** The part an act recorded, its answer in hand. @param {Recorded | Promise<Recorded>} r @returns {PartAnswer} */
const partOf = (r) => landed(inHand(r)).part;
/** A part's causation's strength, there. @param {PartAnswer} p @returns {CausationStrength} */
const strengthOf = (p) => present(p.causation.strength);
/** A strength answer's three axes, as `answer.capture`, `.connection` and `.testimony` read them (a refusal has none).
 *  @param {{ readonly ok?: unknown, readonly capture?: unknown, readonly connection?: unknown, readonly testimony?: unknown }} a
 *  @returns {unknown[]} */
const axesOf = (a) => [a.capture, a.connection, a.testimony];
/** Whether a conclusion moved the question's own state, as `answer.inquiry_moved` reads it.
 *  @param {{ readonly ok?: unknown, readonly inquiry_moved?: unknown }} a @returns {unknown} */
const movedOf = (a) => a.inquiry_moved;

/** @param {WorldOpts} [opts] @returns {Env} */
function setup(opts) {
  const w = world(opts);
  const D = w.determination("CONF-2026-0001-act", w.P, { [S]: "noncompliant" });
  const cid = w.figure(DOC, "Cut 100");
  /** @type {PartFields} */
  const base = { determination: D, standard: S, affected: { kind: "service", description: "library hours" },
             measure: { unit: "time", range: { low: 10, high: 20 } }, period: { from: "2026-01-01", to: "2026-03-31" },
             basis: { rationale: "the schedule shows fewer hours", rests_on: [] }, author: V("alice") };
  return Object.assign(w, { D, cid, base });
}

test("R3: a member's assessment carries the value or range, rationale, what it rests on, who and when", () => {
  const w = setup();
  const r = inHand(w.c.consequenceRecord({ ...w.base, basis: { rationale: "the schedule shows fewer hours", rests_on: [w.cid] } }));
  assert.equal(r.ok, true, JSON.stringify(r));
  const part = landed(r).part;
  assert.equal(part.state, "assessed");
  assert.deepEqual(held(part.measure).range, { low: "10", high: "20" }, "exact decimals, never floating-point numbers");
  assert.deepEqual(present(part.assessment).rests_on, [w.cid]);
  assert.equal(present(part.assessment).by, V("alice"));
  assert.equal(present(part.assessment).at, "2026-09-28T01:00:00Z");
  assert.equal(part.grade, undefined, "an assessment is never graded as computed");
  assert.equal(part.computation, undefined);
  assert.match(present(part.label).says, /never presented, summed or graded as computed/);
  /* Resting on nothing is stated as none. */
  const none = partOf(w.c.consequenceRecord(w.base));
  assert.deepEqual(present(none.assessment).rests_on, []);
  assert.match(present(none.assessment).says, /resting on nothing in the record \(stated as none\)/);
  /* A finding (an inquiry) is something it may rest on; something the record does not hold is not. */
  w.inquiryAt(INQ, "open", { target: DOC });
  assert.equal(inHand(w.c.consequenceRecord({ ...w.base, basis: { rationale: "r", rests_on: [INQ] } })).ok, true);
  assert.equal(refused(inHand(w.c.consequenceRecord({ ...w.base, basis: { rationale: "r", rests_on: ["INQ-2026-0099-none"] } }))).reason,
               "NO_SUCH_EVIDENCE");
  assert.equal(refused(inHand(w.c.consequenceRecord({ ...w.base, basis: { rationale: "r", rests_on: [DOC] } }))).reason, "NO_SUCH_EVIDENCE",
               "a document is not a finding; its content is cited by content id");
  /* The rationale: required, at most 2,000 characters (and 2,000 lands). */
  assert.equal(refused(inHand(w.c.consequenceRecord({ ...w.base, basis: { rests_on: [] } }))).reason, "NO_RATIONALE");
  assert.equal(refused(inHand(w.c.consequenceRecord({ ...w.base, basis: { rationale: "x".repeat(RATIONALE_MAX + 1) } }))).reason, "BAD_RATIONALE");
  assert.equal(inHand(w.c.consequenceRecord({ ...w.base, basis: { rationale: "x".repeat(RATIONALE_MAX) } })).ok, true);
  /* A machine assessment is refused. */
  assert.equal(refused(inHand(w.c.consequenceRecord({ ...w.base, author: "class:ai" }))).reason, "MACHINE_CANNOT_ASSESS");
});

test("R5 R12: with no inquiry, or one not concluded, the causation is unproven, stated, and the part lands", () => {
  const w = setup();
  const none = inHand(w.c.consequenceRecord(w.base));
  assert.equal(none.ok, true);
  assert.equal(landed(none).part.causation.state, "unproven");
  assert.match(present(landed(none).part.causation.why), /sequence alone/);
  w.inquiryAt(INQ, "open", { target: DOC });
  const open = inHand(w.c.consequenceRecord({ ...w.base, causation: INQ }));
  assert.equal(open.ok, true, JSON.stringify(open));
  const openPart = landed(open).part;
  assert.deepEqual([openPart.causation.state, openPart.causation.inquiry], ["unproven", INQ]);
  assert.match(present(openPart.causation.why), /not concluded/);
  assert.equal(partOf(w.c.consequenceRecord({ ...w.base, causation: DOC })).causation.state, "unproven", "a document is not an inquiry");
  assert.equal(partOf(w.c.consequenceRecord({ ...w.base, causation: "INQ-2026-0099-none" })).causation.state, "unproven");
  /* Unproven is never a low grade: an assessed part has no grade, and a computed one keeps its operands' grade. */
  const comp = partOf(w.c.consequenceRecord({ ...w.base, measure: { unit: "money" }, causation: INQ,
                                       basis: { op: "sum", operands: [{ content: w.cid, figure: "100" }] } }));
  assert.equal(comp.causation.state, "unproven");
  assert.equal(present(comp.grade).grade, "B");
  /* R12: every part answers its causation, established or unproven. */
  const all = landed(w.c.consequencesOf({ determination: w.D, viewer: V("alice") }));
  assert.ok(all.parts.every((p) => ["established", "unproven"].includes(p.causation.state)));
  assert.deepEqual(all.unproven.sort(), all.parts.map((p) => p.id).sort());
});

test("R5 R12: a concluded inquiry establishes the causation, naming it, with its strength pair per axis", () => {
  const w = setup();
  w.inquiryAt(INQ, "open", { target: DOC });
  w.inquiryAt(INQ, "concluded", { target: DOC, prior: "open" });
  const r = partOf(w.c.consequenceRecord({ ...w.base, causation: INQ }));
  assert.equal(r.causation.state, "established");
  assert.equal(r.causation.inquiry, INQ);
  const s = strengthOf(r);
  assert.deepEqual(Object.keys(s).filter((k) => k !== "says").sort(), ["capture", "connection", "testimony"]);
  const direct = w.strength.inquiryStrength({ id: INQ, viewer: V("alice") });
  assert.deepEqual([s.capture, s.connection, s.testimony], axesOf(direct));
  assert.match(s.says, /never composed/);
  assert.equal(landed(w.c.consequencesOf({ determination: w.D, viewer: V("alice") })).unproven.length, 0);
  /* A superseded inquiry's finding does not stand. */
  const sup = setup({ superseded: new Map([[INQ, ["INQ-2026-0002-next"]]]) });
  sup.inquiryAt(INQ, "open", { target: DOC });
  sup.inquiryAt(INQ, "concluded", { target: DOC, prior: "open" });
  assert.equal(partOf(sup.c.consequenceRecord({ ...sup.base, causation: INQ })).causation.state, "unproven");
});

test("R5 R12 (N257): a part whose measure is zero answers causation not_applicable, whatever inquiry is named", () => {
  const w = setup();
  w.inquiryAt(INQ, "open", { target: DOC });
  /** @type {[PartFields, string][]} */
  const cases = [
    [{ measure: { unit: "count", value: 0 } }, "an assessed value of zero"],
    [{ measure: { unit: "time", range: { low: 0, high: 0 } } }, "an assessed range [0, 0]"],
    [{ measure: { unit: "money", value: 0 }, causation: INQ }, "an inquiry named, not concluded"],
  ];
  for (const [over, what] of cases) {
    const r = inHand(w.c.consequenceRecord({ ...w.base, ...over }));
    assert.equal(r.ok, true, JSON.stringify(r));
    const part = landed(r).part;
    assert.equal(part.causation.state, "not_applicable", what);
    assert.match(present(part.causation.why), /measure is zero/, what);
    assert.equal(part.causation.strength, undefined, what);
  }
  /* A computed zero: the module's own arithmetic gives 0 (a difference of equal figures). */
  const a = w.figure("INFO-2026-0002-a", "Appropriated 5,000");
  const b = w.figure("INFO-2026-0003-b", "Restored 5,000");
  const comp = partOf(w.c.consequenceRecord({ ...w.base, measure: { unit: "money" },
    basis: { op: "difference", operands: [{ content: a, figure: "5,000" }, { content: b, figure: "5,000" }] } }));
  assert.deepEqual([comp.state, held(comp.measure).value, comp.causation.state], ["computed", "0", "not_applicable"]);
  /* Negative controls: a value or a range that is not zero is unproven with no concluded inquiry; an undetermined part
     has no measure to be zero. */
  for (const measure of [{ unit: "count", value: 1 }, { unit: "count", value: -2 }, { unit: "time", range: { low: 0, high: 4 } }])
    assert.equal(partOf(w.c.consequenceRecord({ ...w.base, measure })).causation.state, "unproven", JSON.stringify(measure));
  assert.equal(partOf(w.c.consequenceRecord({ ...w.base, measure: null, basis: null })).causation.state, "unproven");
  /* R7: a zero part is not listed unproven; R12: every part answers established, unproven or, for zero, not_applicable. */
  const of = landed(w.c.consequencesOf({ determination: w.D, viewer: V("alice") }));
  const zeroIds = of.parts.filter((p) => p.causation.state === "not_applicable").map((p) => p.id);
  assert.equal(zeroIds.length, 4);
  assert.equal(zeroIds.some((id) => of.unproven.includes(id)), false);
  assert.ok(of.parts.every((p) => ["established", "unproven", "not_applicable"].includes(p.causation.state)));
  /* A revision that gives a zero part a measure above zero reads its causation again; the reverse makes it zero. */
  const z = landed(inHand(w.c.consequenceRecord({ ...w.base, measure: { unit: "count", value: 0 }, causation: INQ })));
  const up = landed(inHand(w.c.consequenceRevise({ id: z.id, measure: { unit: "count", value: 7 }, reason: "recounted", author: V("alice") })));
  assert.deepEqual([up.part.causation.state, up.part.causation.inquiry], ["unproven", INQ]);
  const down = landed(inHand(w.c.consequenceRevise({ id: up.id, measure: { unit: "count", value: 0 }, reason: "none after all", author: V("alice") })));
  assert.equal(down.part.causation.state, "not_applicable");
  /* R8: an inquiry named on a zero part raises no causation notice, since the part rests on none. */
  w.inquiryAt(INQ, "concluded", { target: DOC, prior: "open" });
  w.inquiryAt(INQ, "open", { target: DOC, prior: "concluded" });
  assert.equal(landed(w.c.consequenceRead({ id: down.id, viewer: V("alice") })).part.basis_changed, undefined);
});

test("R6 (D54): a part is never edited; a revision records a successor with R1's refusals, and the earlier part stays readable", () => {
  const w = setup();
  const first = landed(inHand(w.c.consequenceRecord(w.base)));
  const snap = JSON.stringify(landed(w.c.consequenceRead({ id: first.id, viewer: V("alice") })).part.measure);
  const rev = inHand(w.c.consequenceRevise({ id: first.id, measure: { unit: "time", value: 12 }, reason: "the schedule was read again",
                                      author: V("alice") }));
  assert.equal(rev.ok, true, JSON.stringify(rev));
  const revised = landed(rev);
  assert.equal(revised.part.supersedes, first.id);
  assert.equal(revised.part.reason, "the schedule was read again");
  assert.deepEqual([revised.part.determination, revised.part.standard, describedOf(revised.part.affected)],
                   [w.D, S, "library hours"], "the rest is carried from the earlier part");
  const old = w.c.consequenceRead({ id: first.id, viewer: V("alice") });
  assert.equal(old.ok, true);
  assert.equal(landed(old).part.superseded_by, revised.id);
  assert.equal(JSON.stringify(landed(old).part.measure), snap, "the earlier part is unchanged");
  /* Only the successor is live. */
  assert.deepEqual(landed(w.c.consequencesOf({ determination: w.D, viewer: V("alice") })).parts.map((p) => p.id), [revised.id]);
  /* Refusals: the part superseded already; no reason; a reason too long; R1's (here, a member who has not joined, and a
     bad measure); a superseded determination refuses a revision as it refuses a part. */
  assert.equal(refused(inHand(w.c.consequenceRevise({ id: first.id, reason: "again", author: V("alice") }))).reason, "ALREADY_SUPERSEDED");
  assert.equal(refused(inHand(w.c.consequenceRevise({ id: revised.id, reason: "", author: V("alice") }))).reason, "NO_REASON");
  assert.equal(refused(inHand(w.c.consequenceRevise({ id: revised.id, reason: "x".repeat(REASON_MAX + 1), author: V("alice") }))).reason, "BAD_REASON");
  /* D54 (K2408): carol, an administrator neither invited nor joined, sees hidden P only at EXISTENCE, so its part is
     absent to her; invited (not joined), she sees it whole and is refused for not having joined. */
  assert.equal(refused(inHand(w.c.consequenceRevise({ id: revised.id, reason: "r", author: V("carol") }))).reason, "NO_SUCH_PART");
  w.invite("carol");
  assert.equal(refused(inHand(w.c.consequenceRevise({ id: revised.id, reason: "r", author: V("carol") }))).reason, "CONSEQUENCE_NOT_A_PARTICIPANT");
  assert.equal(refused(inHand(w.c.consequenceRevise({ id: revised.id, reason: "r", measure: { unit: "joy" }, author: V("alice") }))).reason,
               "MEASURE_UNKNOWN_UNIT");
  assert.equal(refused(inHand(w.c.consequenceRevise({ id: "CONS-2026-0999-x", reason: "r", author: V("alice") }))).reason, "NO_SUCH_PART");
  present(w.determinations.get(w.D)).superseded_by = "CONF-2026-0009-new";
  assert.deepEqual(w.c.consequenceRevise({ id: revised.id, reason: "r", author: V("alice") }),
                   determinationSuperseded(w.D, "CONF-2026-0009-new"));
  /* Its parts stay readable, not carried forward. */
  assert.equal(landed(w.c.consequencesOf({ determination: w.D, viewer: V("alice") })).parts.length, 1);
});

/** An affected's description as a part's answer holds it (`affected`, a JSON value): its `description` member.
 *  @param {Given} affected @returns {Given} */
function describedOf(affected) {
  return affected && typeof affected === "object" && !Array.isArray(affected) ? affected.description : assert.fail(`an affected: ${JSON.stringify(affected)}`);
}

/* R27: a project concludes a question through basis-versions (its R18) and the question's own state stays open, so the
   determination's project is asked too (basis-versions R22). The conclusion is made by basis-versions' real act. */
/** @returns {Concluding} */
function concluding() {
  const w = world();
  const cid = w.figure(DOC, "Cut 100");
  w.inquiryAt(INQ, "open", { target: DOC });
  const P1 = w.project("Cuts watch", "alice", [INQ]);
  const P2 = w.project("Other cuts watch", "alice", [INQ]);
  /** @type {PartFields} */
  const base = { standard: S, affected: { kind: "service", description: "library hours" },
             measure: { unit: "time", range: { low: 10, high: 20 } }, period: { from: "2026-01-01", to: "2026-03-31" },
             basis: { rationale: "the schedule shows fewer hours", rests_on: [] }, author: V("alice"), causation: INQ };
  /** @param {string} project @returns {unknown} */
  const conclude = (project) => {
    const r = w.bv.conclude({ target: INQ, project, reading: "The cut follows from the council's budget vote.",
      falsifier: "a budget line restoring the fund", author: V("alice"), viewer: V("alice"), identity: V("alice") });
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(movedOf(r), false);
    return r;
  };
  return Object.assign(w, { cid, P1, P2, base, conclude });
}

test("R27 R5: a question the determination's project has concluded establishes the causation though the question's own state is open; one concluded in another project does not", () => {
  const w = concluding();
  const D = w.determination("CONF-2026-0001-act", w.P1, { [S]: "noncompliant" });
  const before = landed(inHand(w.c.consequenceRecord({ ...w.base, determination: D })));
  assert.equal(before.part.causation.state, "unproven", "control: no one has concluded it");
  w.conclude(w.P1);
  assert.equal(held(w.record.head(INQ)).currentState, "open", "the question's own state does not move (basis-versions R18)");
  const r = inHand(w.c.consequenceRecord({ ...w.base, determination: D }));
  assert.equal(r.ok, true, JSON.stringify(r));
  const part = landed(r).part;
  assert.equal(part.causation.state, "established");
  assert.equal(part.causation.inquiry, INQ);
  const direct = w.strength.inquiryStrength({ id: INQ, viewer: V("alice") });
  assert.deepEqual([strengthOf(part).capture, strengthOf(part).connection, strengthOf(part).testimony],
    axesOf(direct));
  /* a revision after the conclusion reads it likewise (R6) */
  const rev = partOf(w.c.consequenceRevise({ id: before.id, measure: { unit: "time", value: 12 }, reason: "recounted", author: V("alice") }));
  assert.equal(rev.causation.state, "established");
  /* R9: the established part no longer holds the overall reading at undetermined. */
  assert.equal(landed(w.c.consequencesOf({ determination: D, viewer: V("alice") })).unproven.length, 0);
  /* control: concluded in another project, the determination's project not having concluded it, stays unproven */
  const o = concluding();
  const oD = o.determination("CONF-2026-0001-act", o.P1, { [S]: "noncompliant" });
  o.conclude(o.P2);
  assert.equal(partOf(o.c.consequenceRecord({ ...o.base, determination: oD })).causation.state, "unproven");
});

test("R27 R8: a part established by the project's conclusion is flagged reopened once the project withdraws it, and not before", () => {
  const w = concluding();
  const D = w.determination("CONF-2026-0001-act", w.P1, { [S]: "noncompliant" });
  w.conclude(w.P1);
  const r = landed(inHand(w.c.consequenceRecord({ ...w.base, determination: D })));
  assert.equal(r.part.causation.state, "established");
  assert.equal(landed(w.c.consequenceRead({ id: r.id, viewer: V("alice") })).part.basis_changed, undefined, "concluded in the project: not reopened");
  const wd = w.bv.conclude({ withdraw: true, target: INQ, project: w.P1, reason: "new evidence", author: V("alice"), viewer: V("alice"), identity: V("alice") });
  assert.equal(wd && wd.ok, true, JSON.stringify(wd));
  assert.deepEqual(present(landed(w.c.consequenceRead({ id: r.id, viewer: V("alice") })).part.basis_changed).map((x) => x.cause), ["causation_reopened"]);
});
