/* affordances and the contradiction inquiry (N345), driven over `contradiction`'s own fixture: its real record,
   membership, promotion, inquiry and contradiction modules, with the candidates laid down through contradiction's own
   doors (the pairing forms them, a run proposes them, a member takes one up). `affordanceFacts` (R14) is asked
   in-process through `affordancesOf(host, deps)` over that record; the providers it reads that the fixture does not
   build (connections, citation, case-tensions, ratification) are stand-ins answering that nothing cites, rests on or
   publishes these documents; `contradiction` is the fixture's own. Measured here: the `contradiction_inquiry` and (N365)
   `contradiction_sides_seen` facts (R14), the
   offer agreeing with the act on such an inquiry (R8, R18), the backing of the five N345 acts graded `reasoned` (R19),
   and the machine map's `contradictionresolve` entry against the answer its method gives (R20). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, cand, IQ, INFO, M1, M2, OUT, RUN, PRINCIPAL } from "../contradiction/seed.mjs";
import { MACHINE, sha } from "../contradiction/fixture.mjs";
/** @import { World } from "../contradiction/fixture.mjs" */
import { basisVersionsOf } from "../../../src/basis-versions/index.mjs";
import { affordancesOf, deriveActs } from "../../../src/affordances.mjs";
import { JUSTIFICATION_REFUSALS, MACHINE_REFUSALS, RUNGS } from "../../../src/op-grades/index.mjs";

const NONE = { confirmed: [], severed: [] };
/** @param {World} w */
const factsOf = (w) => affordancesOf(w.host, {
  record: w.record, membership: w.membership, sql: w.st.sql, inquiry: w.k, basisVersions: w.bv, contradiction: w.c,
  connections: { citesInto: () => NONE },
  citation: { retiredNotCitable: () => false },
  caseTensions: { caseRelation: () => ({ member: false }) },
  ratification: { caseConclusionFor: () => ({ state: "none" }), editionsRecordingConclusion: () => ({ same: [] }) },
});
/* A world with one K2 duty taken up as a contradiction inquiry. */
const takenUp = () => {
  const w = seeded();
  const duty = cand(w, "K2", "record");
  const up = w.c.takeUp({ candidate: duty, question: "Did the fee rise or fall?", frame: "a", viewer: M1, author: M1 });
  assert.equal(up.ok, true, JSON.stringify(up).slice(0, 400));
  if (typeof up.inquiry !== "string") assert.fail(JSON.stringify(up).slice(0, 400));
  return { w, duty, inquiry: up.inquiry };
};
const NO_WHY = [undefined, "", "   "];

test("R14: contradiction_inquiry is true on an inquiry whose document carries `contradiction`, false on one whose document does not, and null on a type that is not an inquiry", () => {
  const { w, inquiry } = takenUp();
  const a = factsOf(w);
  const taken = a.affordanceFacts({ target: inquiry, viewer: M1, identity: M1, author: M1 });
  assert.equal(taken.ok, true, JSON.stringify(taken).slice(0, 300));
  const link = w.fm(inquiry)?.contradiction;
  if (!link || typeof link !== "object" || Array.isArray(link)) assert.fail(`the document carries the link: ${JSON.stringify(link)}`);
  const linked = link.candidate;
  assert.equal(typeof linked === "string" ? linked.length : Array.isArray(linked) ? linked.length : undefined, 64, "the document carries the link");
  assert.equal(taken.contradiction_inquiry, true);
  /* a plain inquiry, promoted through the same door with no `contradiction`: the one the take-up's legs rest on */
  const plainId = "INQ-2026-0009-plain";
  const text = w.text(inquiry);
  if (text === null) assert.fail(`the inquiry holds no document: ${inquiry}`);
  const md = text.replace(/^contradiction:\n(?:[ ].*\n)+/m, "").replace(/^id: .*$/m, `id: ${plainId}`);
  assert.ok(!/^contradiction:/m.test(md));
  const made = w.promotion.promote({ bundleId: plainId, base: null, snapKey: "plain1", author: M1,
    files: [{ path: "bundle.md", text: md }], meta: { object_type: "inquiry" } });
  assert.equal(made.ok, true, JSON.stringify(made).slice(0, 400));
  const plain = a.affordanceFacts({ target: plainId, viewer: M1, identity: M1, author: M1 });
  assert.deepEqual([plain.ok, plain.contradiction_inquiry], [true, false]);
  /* an inquiry holding no document at all reads false, and an information bundle null */
  assert.equal(a.affordanceFacts({ target: IQ.a, viewer: M1 }).contradiction_inquiry, false);
  assert.equal(a.affordanceFacts({ target: INFO.a, viewer: M1 }).contradiction_inquiry, null);
});

test("R8 R18: on a contradiction inquiry the pre-flight offers contradictionresolve and not conclude; the act it offers is accepted well-formed, and the one it withholds is refused (inquiry R47: no kind recorded)", () => {
  const { w, inquiry } = takenUp();
  const f = factsOf(w).affordanceFacts({ target: inquiry, viewer: M1, identity: M1, author: M1 });
  const ids = deriveActs(f).map((a) => a.id);
  assert.ok(ids.includes("contradictionresolve"), ids.join(","));
  assert.ok(!ids.includes("conclude"), ids.join(","));
  /* the withheld act: concluding it through basis-versions' door with no resolution is refused at the record's door */
  const plainConclude = w.bv.conclude({ target: inquiry, conclusion: "it rose", author: M1, viewer: M1 });
  assert.equal(plainConclude.ok, false, JSON.stringify(plainConclude).slice(0, 300));
  assert.match(JSON.stringify(plainConclude), /RESOLUTION_MISSING/);
  /* the offered act, well-formed, by the same member */
  const ok = w.c.resolve({ inquiry, resolution: { kind: "irreconcilable" }, conclusion: "both stand", viewer: M1, author: M1 });
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 400));
  /* concluded, it is offered neither (no edge to `concluded`; resolve has no project arm) */
  const after = deriveActs(factsOf(w).affordanceFacts({ target: inquiry, viewer: M1, identity: M1, author: M1 }))
    .map((a) => a.id);
  assert.ok(!after.includes("contradictionresolve") && !after.includes("conclude"), after.join(","));
  /* and a plain inquiry is offered conclude, never resolve */
  const plain = deriveActs({ object_type: "inquiry", current_state: "open", contradiction_inquiry: false }).map((a) => a.id);
  assert.ok(plain.includes("conclude") && !plain.includes("contradictionresolve"));
});

test("R20 R10: contradictionresolve's method answers a machine author MACHINE_CANNOT_ACT_ON_CANDIDATE, the code MACHINE_REFUSALS maps it to, and a machine is not offered it", () => {
  const { w, inquiry } = takenUp();
  for (const author of ["class:ai", "class:ai/tok1", "token:member"]) {
    const r = w.c.resolve({ inquiry, resolution: { kind: "irreconcilable" }, conclusion: "c", viewer: M1, author });
    if (!("reason" in r)) assert.fail(`${author}: ${JSON.stringify(r).slice(0, 300)}`);
    assert.equal(r.reason, MACHINE_REFUSALS.contradictionresolve, author);
  }
  const f = factsOf(w).affordanceFacts({ target: inquiry, viewer: M1, identity: M1, author: "class:ai" });
  assert.equal(f.actor_is_machine, true);
  assert.ok(!deriveActs(f).some((a) => a.id === "contradictionresolve"));
});

test("R19: contradictiondismiss, graded `reasoned`, is refused without the lead's reason with a code in JUSTIFICATION_REFUSALS, and accepted with one", () => {
  const w = seeded();
  const lead = cand(w, "K2", "world");
  assert.equal(RUNGS.contradictiondismiss, "reasoned");
  for (const reason of NO_WHY) {
    const r = w.c.dismiss({ candidate: lead, reason, viewer: M1, author: M1 });
    if (!("reason" in r)) assert.fail(`${JSON.stringify(reason)}: ${JSON.stringify(r).slice(0, 200)}`);
    assert.ok(JUSTIFICATION_REFUSALS.includes(r.reason), `${JSON.stringify(reason)}: ${JSON.stringify(r).slice(0, 200)}`);
  }
  assert.equal(w.c.dismiss({ candidate: lead, reason: "not_same_matter", viewer: M1, author: M1 }).ok, true);
});

test("R19: contradictionclarify, graded `reasoned`, is refused without its explanation (differs) or without why a side is wrong (one_wrong), each with a code in JUSTIFICATION_REFUSALS, and accepted with one", () => {
  assert.equal(RUNGS.contradictionclarify, "reasoned");
  for (const why of NO_WHY) {
    const w = seeded();
    const duty = cand(w, "K2", "record");
    const differs = w.c.clarify({ candidate: duty, choice: "differs", coordinates: ["scope"], explanation: why, viewer: M1, author: M1 });
    if (!("reason" in differs)) assert.fail(`differs ${JSON.stringify(why)}: ${JSON.stringify(differs).slice(0, 200)}`);
    assert.ok(JUSTIFICATION_REFUSALS.includes(differs.reason), `differs ${JSON.stringify(why)}: ${JSON.stringify(differs).slice(0, 200)}`);
    const wrong = w.c.clarify({ candidate: duty, choice: "one_wrong", wrongSide: "a", reason: why, viewer: M1, author: M1 });
    if (!("reason" in wrong)) assert.fail(`one_wrong ${JSON.stringify(why)}: ${JSON.stringify(wrong).slice(0, 200)}`);
    assert.ok(JUSTIFICATION_REFUSALS.includes(wrong.reason), `one_wrong ${JSON.stringify(why)}: ${JSON.stringify(wrong).slice(0, 200)}`);
  }
  const w = seeded();
  const duty = cand(w, "K2", "record");
  const ok = w.c.clarify({ candidate: duty, choice: "differs", coordinates: ["scope"], explanation: "one counts the base fee",
                           viewer: M1, author: M1 });
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 300));
  const wrong = w.c.clarify({ candidate: duty, choice: "one_wrong", wrongSide: "a", reason: "the minutes were misread",
                              viewer: M1, author: M1 });
  assert.equal(wrong.ok, true, JSON.stringify(wrong).slice(0, 300));
});

test("R19: contradictiontakeup, graded `reasoned`, is refused without the member's question with a code in JUSTIFICATION_REFUSALS, and accepted with one", () => {
  const w = seeded();
  const duty = cand(w, "K2", "record");
  assert.equal(RUNGS.contradictiontakeup, "reasoned");
  for (const question of [...NO_WHY, null]) {
    const r = w.c.takeUp({ candidate: duty, question, frame: "a", viewer: M1, author: M1 });
    if (!("reason" in r)) assert.fail(`${JSON.stringify(question)}: ${JSON.stringify(r).slice(0, 200)}`);
    assert.ok(JUSTIFICATION_REFUSALS.some((c) => c === r.reason), `${JSON.stringify(question)}: ${JSON.stringify(r).slice(0, 200)}`);
  }
  assert.equal(w.c.takeUp({ candidate: duty, question: "Which holds?", frame: "b", viewer: M1, author: M1 }).ok, true);
});

test("R19: contradictionresolve, graded `reasoned`, concluding through basis-versions' own `conclude` without its conclusion, is refused with a code in JUSTIFICATION_REFUSALS", () => {
  const { w, inquiry } = takenUp();
  /* the real basis-versions over this record answers the conclusion the act delegates (contradiction R36; its R16) */
  /* contradiction's fixture states its content helper otherwise than basis-versions' Content: handed on unstated (waits on contradiction) */
  const realOver = (content) => basisVersionsOf(w.host, { record: w.record, membership: w.membership, promotion: w.promotion,
                                                          content, inquiry: w.k });
  const real = realOver(w.content);
  w.bv.conclude = (args) => real.conclude(args);
  assert.equal(RUNGS.contradictionresolve, "reasoned");
  for (const conclusion of NO_WHY) {
    const r = w.c.resolve({ inquiry, resolution: { kind: "irreconcilable" }, conclusion, viewer: M1, author: M1 });
    if (!("reason" in r)) assert.fail(`${JSON.stringify(conclusion)}: ${JSON.stringify(r).slice(0, 200)}`);
    assert.ok(JUSTIFICATION_REFUSALS.some((c) => c === r.reason), `${JSON.stringify(conclusion)}: ${JSON.stringify(r).slice(0, 200)}`);
  }
});

test("R19: resolutiondefect, graded `reasoned`, is refused without its reason with a code in JUSTIFICATION_REFUSALS, and accepted with one", () => {
  const w = seeded();
  assert.equal(RUNGS.resolutiondefect, "reasoned");
  const args = { captureSha: "capA", ref: "ref:1", entityId: "E1", by: M1 };
  for (const reason of NO_WHY) {
    const r = w.entities.reportResolutionDefect({ captureSha: args.captureSha, ref: args.ref, entityId: args.entityId, by: args.by, reason });
    if (!("reason" in r)) assert.fail(`${JSON.stringify(reason)}: ${JSON.stringify(r).slice(0, 200)}`);
    assert.ok(JUSTIFICATION_REFUSALS.includes(r.reason), `${JSON.stringify(reason)}: ${JSON.stringify(r).slice(0, 200)}`);
  }
  const ok = w.entities.reportResolutionDefect({ captureSha: args.captureSha, ref: args.ref, entityId: args.entityId, by: args.by,
                                                 reason: "the reference names a different body" });
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 300));
});

/* N365 (R14, R8, R18): a contradiction inquiry one member may see, whose linked candidate has one side in a project that
   member takes no part in (contradiction R56's own scene: the inquiry linked by its document, since a leg cannot rest on
   the project the hidden side is filed in; its one leg rests on the visible side's document, K819). */
const halfHidden = () => {
  const w = seeded();
  const hb = "PROJ-2026-0009-h"; w.project(hb, ["m2"]);
  const hid = sha("hidden"); w.content(hid, "capH", hb);
  w.leg(IQ.c, 2, "cuts_against", { content: hid, target: INFO.b });
  const pairs = w.c.pairs({ key: "K1", viewer: MACHINE });
  if (!("pairs" in pairs)) assert.fail(JSON.stringify(pairs).slice(0, 300));
  const pair = pairs.pairs.find((p) => p.b.content_id === hid);
  if (pair === undefined) assert.fail(JSON.stringify(pairs).slice(0, 300));
  const proposed = w.c.propose({ run: RUN, proposedBy: "class:ai/t", viewer: MACHINE, caller: PRINCIPAL,
                                 proposals: [{ key: "K1", a: pair.a, b: pair.b, label: "record", reason: "r" }] });
  if (!("candidates" in proposed)) assert.fail(JSON.stringify(proposed).slice(0, 300));
  const first = proposed.candidates[0];
  if (first === undefined) assert.fail(JSON.stringify(proposed).slice(0, 300));
  const half = first.candidate;
  const id = "INQ-2026-0600-half";
  const md = ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Q"`, "current_state: open",
    "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`, "surfaced_by: human",
    "contradiction:", `  candidate: "${half}"`, "references:", `  - target: ${INFO.a}`, "    rel: cites", "    status: confirmed",
    /* K819: inquiry R11 enforces inquiry-grammar R1–R2 at every write, so a question the resolve concludes rests on a
       leg; it rests on the visible side's document, which changes no one's sight of the candidate's sides */
    "basis:", `  - target: ${INFO.a}`, "    role: supports", "state_history: []", "---", "", "## Question", "", "Q?", ""].join("\n");
  const pr = w.promotion.promote({ bundleId: id, base: null, snapKey: "half", author: M2, actorViewer: M2,
                                   files: [{ path: "bundle.md", text: md }], meta: { object_type: "inquiry" } });
  assert.equal(pr.ok, true, JSON.stringify(pr).slice(0, 400));
  return { w, inquiry: id };
};

test("R14: contradiction_sides_seen is whether the viewer sees both sides of the linked candidate — contradiction's candidateSidesSeen, asked of `viewer` — and null wherever contradiction_inquiry is not true", () => {
  const { w, inquiry } = halfHidden();
  const a = factsOf(w);
  const as = /** @param {string} viewer */ (viewer) => a.affordanceFacts({ target: inquiry, viewer, identity: viewer, author: viewer });
  const m1 = as(M1), m2 = as(M2);
  assert.deepEqual([m1.ok, m1.contradiction_inquiry, m1.contradiction_sides_seen], [true, true, false], "m1 sees the question, not both sides");
  assert.deepEqual([m2.ok, m2.contradiction_inquiry, m2.contradiction_sides_seen], [true, true, true]);
  for (const v of [M1, M2]) assert.equal(as(v).contradiction_sides_seen, w.c.candidateSidesSeen({ inquiry, viewer: v }), v);
  /* asked of the viewer, never of the identity: m1's sight with m2's identity is m1's answer */
  assert.equal(a.affordanceFacts({ target: inquiry, viewer: M1, identity: M2, author: M2 }).contradiction_sides_seen, false);
  /* a whole candidate taken up: every member who sees the question sees both sides */
  const { w: w2, inquiry: whole } = takenUp();
  for (const v of [M1, M2, OUT]) {
    const f = factsOf(w2).affordanceFacts({ target: whole, viewer: v, identity: v, author: v });
    if (f.ok) assert.equal(f.contradiction_sides_seen, true, v);
  }
  /* null wherever contradiction_inquiry is not true: a plain inquiry (false) and an information bundle (null) */
  assert.deepEqual([a.affordanceFacts({ target: IQ.a, viewer: M1 }).contradiction_inquiry,
                    a.affordanceFacts({ target: IQ.a, viewer: M1 }).contradiction_sides_seen], [false, null]);
  assert.deepEqual([a.affordanceFacts({ target: INFO.a, viewer: M1 }).contradiction_inquiry,
                    a.affordanceFacts({ target: INFO.a, viewer: M1 }).contradiction_sides_seen], [null, null]);
});

test("R8 R18: contradictionresolve is withheld from a viewer who cannot see both sides, whom resolve refuses NOT_A_CONTRADICTION_INQUIRY, and offered to one who can, whose well-formed resolve is accepted", () => {
  const { w, inquiry } = halfHidden();
  const offered = /** @param {string} v */ (v) => deriveActs(factsOf(w).affordanceFacts({ target: inquiry, viewer: v, identity: v, author: v }))
    .map((x) => x.id);
  assert.ok(!offered(M1).includes("contradictionresolve"), offered(M1).join(","));
  assert.ok(!offered(M1).includes("conclude"), "nor conclude, which inquiry R47 refuses on it");
  const refused = w.c.resolve({ inquiry, resolution: { kind: "irreconcilable" }, conclusion: "both stand", viewer: M1, author: M1 });
  if (!("code" in refused)) assert.fail(JSON.stringify(refused).slice(0, 300));
  assert.equal(refused.code, "NOT_A_CONTRADICTION_INQUIRY", JSON.stringify(refused).slice(0, 300));
  assert.ok(offered(M2).includes("contradictionresolve"), offered(M2).join(","));
  const ok = w.c.resolve({ inquiry, resolution: { kind: "irreconcilable" }, conclusion: "both stand", viewer: M2, author: M2 });
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 400));
});
