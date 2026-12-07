/* investigation R14–R16, R22: a remembered claim becomes something to find; it reads as recalled until found; a
   firsthand account is provenance's testimony; a person in no public role is warned of, never refused. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, first, found, ANN, BOB, CAT, DAN, OUT, AI, P1, P2, PH, Q1, Q3, QH } from "./fixture.mjs";

const SIX = ["The campus closed.", "The school district.", "Since June.", "The district said the campus would be closed for one school year.", "A newsletter.", "Reopen it."];

test("R14: narrativeClaim records a quoted span of an interview answer, or her own words; claimFindStep makes the find step on the claim's question or in the project (the assistant only proposes it)", () => {
  const w = world();
  w.runs();
  const kept = w.inv.interviewKeep({ project: P1, answers: SIX, by: ANN });
  assert.equal(kept.ok, true);
  const iv = kept.interview;
  const before = w.snapshot();
  /** @param {{text?: string, source?: {[field: string]: unknown}, by?: string, about?: string}} args */
  const claim = (args) => w.inv.narrativeClaim({ project: P1, source: args.source ?? { interview: iv, answer: 3 }, text: args.text ?? "closed for one school year", about: args.about, by: args.by ?? BOB });
  /** The refusal code of a claim the test expects refused. @param {{text?: string, source?: {[field: string]: unknown}, by?: string, about?: string}} args */
  const claimRefused = (args) => { const r = claim(args); assert.equal(r.ok, false); return r.code; };
  assert.equal(claimRefused({ text: "" }), "CLAIM_NO_TEXT");
  assert.equal(claimRefused({ text: "closed for two years" }), "CLAIM_BAD_SOURCE", "not a quoted span of that answer");
  assert.equal(claimRefused({ source: { interview: iv, answer: 9 } }), "CLAIM_BAD_SOURCE");
  assert.equal(claimRefused({ source: { interview: 99, answer: 3 } }), "NO_SUCH_INTERVIEW");
  assert.equal(claimRefused({ source: { somewhere: true } }), "CLAIM_BAD_SOURCE");
  assert.equal(claimRefused({ by: OUT }), "PROJECT_ACT_NOT_A_PARTICIPANT");
  assert.equal(claimRefused({ by: AI }), "INVESTIGATION_MEMBER_ONLY");
  assert.equal(w.snapshot(), before);
  const c = claim({ about: "the school district" });
  assert.equal(c.ok, true);
  assert.deepEqual([c.ok, c.stated_as], [true, "as_recalled"]);
  const own = w.inv.narrativeClaim({ project: P1, source: { own: true }, text: "The board voted in secret.", by: ANN });
  assert.equal(own.ok, true);
  /* the find step: by hand, on the claim's question or in the project */
  /** The refusal code of a find step the test expects refused. @param {{claim: number, question?: string, run?: string, by: string}} args */
  const findRefused = (args) => { const r = w.inv.claimFindStep(args); assert.equal(r.ok, false); return r.code; };
  assert.equal(findRefused({ claim: 99, by: ANN }), "NO_SUCH_CLAIM");
  assert.equal(findRefused({ claim: c.claim, question: Q3, by: ANN }), "NO_SUCH_QUESTION");
  assert.equal(findRefused({ claim: c.claim, by: DAN }), "NO_SUCH_CLAIM", "not seen: as absent");
  const f = w.inv.claimFindStep({ claim: c.claim, question: Q1, by: ANN });
  assert.equal(f.ok, true);
  assert.ok("step" in f);
  const step = w.steps.step({ step: f.step, viewer: ANN });
  assert.equal(step.ok, true);
  assert.deepEqual([step.place, step.work.startsWith("Find the record: "), step.doer], [{ questions: [Q1] }, true, "ann-h"]);
  const again = w.inv.claimFindStep({ claim: c.claim, by: ANN });
  assert.ok("already" in again);
  assert.equal(again.already, true);
  const g = w.inv.claimFindStep({ claim: own.claim, by: BOB });
  assert.ok("step" in g);
  const gStep = w.steps.step({ step: g.step, viewer: ANN });
  assert.equal(gStep.ok, true);
  assert.deepEqual(gStep.place, { project: P1 });
  /* from the assistant: a proposal (steps R24), never a step */
  const third = w.inv.narrativeClaim({ project: P1, source: { own: true }, text: "They promised a new roof.", by: ANN });
  assert.equal(third.ok, true);
  const steps = w.count(`SELECT COUNT(*) AS n FROM steps`);
  assert.equal(findRefused({ claim: third.claim, run: "RUN-9", by: AI }), "PLAN_NOT_YOUR_RUN");
  const p = w.inv.claimFindStep({ claim: third.claim, run: "RUN-1", by: AI });
  assert.equal(p.ok, true);
  assert.ok("label" in p);
  assert.deepEqual([p.ok, p.label.machine_work], [true, true]);
  assert.equal(w.count(`SELECT COUNT(*) AS n FROM steps`), steps, "no step until a member accepts it");
  const listed = w.inv.claimsOf({ project: P1, viewer: ANN });
  assert.equal(listed.ok, true);
  assert.equal(found(listed.claims.find((x) => x.claim === third.claim)).find_proposal, p.proposal);
});

test("R15: a claim reads as_recalled until a member ties a record to its find step and marks it found, then found, naming the record; its look is stated; never shown as what the body said", () => {
  const w = world();
  const c = w.inv.narrativeClaim({ project: P1, source: { own: true }, text: "The district said one school year.", by: ANN });
  assert.equal(c.ok, true);
  const read = () => { const l = w.inv.claimsOf({ project: P1, viewer: BOB }); assert.equal(l.ok, true); return first(l.claims); };
  /** The refusal code of a claimFound the test expects refused. @param {{claim: number, record: string, by: string}} args */
  const foundRefused = (args) => { const x = w.inv.claimFound({ claim: args.claim, record: args.record, by: args.by }); assert.equal(x.ok, false); return x.code; };
  let r = read();
  assert.deepEqual([r.stated_as, r.look], ["as_recalled", { state: "not_yet_looked_for" }]);
  assert.match(r.label, /as ann-h recalls it; not what the body said/);
  assert.equal(foundRefused({ claim: c.claim, record: Q1, by: ANN }), "CLAIM_NO_FIND_STEP");
  const made = w.inv.claimFindStep({ claim: c.claim, by: ANN });
  assert.ok("step" in made);
  const { step } = made;
  /* a look made for the step, absent: looked for and not found, naming where */
  w.observationLog.observe({ actor_class: "member", actor: "ann", authority_kind: "step", authority: step, level: "internet",
                            subject_kind: "address", subject: "https://example.org/newsletter", state: "LOOKED_ABSENT" });
  r = read();
  assert.equal(r.stated_as, "as_recalled");
  assert.equal(found(r.look).state, "looked_for_and_not_found");
  assert.deepEqual(found(found(r.look).where).map((x) => x.subject), ["https://example.org/newsletter"]);
  assert.equal(foundRefused({ claim: c.claim, record: Q1, by: AI }), "INVESTIGATION_MEMBER_ONLY");
  assert.equal(foundRefused({ claim: c.claim, record: Q1, by: DAN }), "NO_SUCH_CLAIM");
  assert.equal(w.inv.claimFound({ claim: c.claim, record: "INQ-2026-0004-h", by: ANN }).ok, false, "a record she may not see is not tied");
  assert.equal(read().stated_as, "as_recalled");
  const f = w.inv.claimFound({ claim: c.claim, record: Q1, by: BOB });
  assert.equal(f.ok, true);
  assert.deepEqual([f.ok, f.stated_as, f.record], [true, "found", Q1]);
  r = read();
  assert.deepEqual([r.stated_as, found(r.found).record, found(r.found).by], ["found", Q1, "bob-h"]);
  assert.equal(r.look, undefined);
  /* the record is the step's product (steps R9) */
  const products = w.steps.productsOf({ step, viewer: ANN });
  assert.equal(products.ok, true);
  assert.deepEqual(products.products.map((p) => p.id), [Q1]);
  /* to a reader who cannot see the record it names, the claim still reads as recalled */
  const unseen = w.inv.claimsOf({ project: P1, viewer: DAN });
  assert.equal(unseen.ok, false);
  assert.equal(unseen.code, "PROJECT_SEEN_NOT_A_PARTICIPANT");
  /* a participant who cannot see the found record: Cat, joined in P1 and owning the hidden project, ties its question */
  w.participant(P1, "cat");
  const c2 = w.inv.narrativeClaim({ project: P1, source: { own: true }, text: "The board voted in closed session.", by: CAT });
  assert.equal(c2.ok, true);
  const s2 = w.inv.claimFindStep({ claim: c2.claim, by: CAT });
  assert.equal(s2.ok, true, JSON.stringify(s2));
  const f2 = w.inv.claimFound({ claim: c2.claim, record: QH, by: CAT });
  assert.equal(f2.ok, true, JSON.stringify(f2));
  /** @param {string} viewer */
  const of = (viewer) => { const l = w.inv.claimsOf({ project: P1, viewer }); assert.equal(l.ok, true); return found(l.claims.find((x) => x.claim === c2.claim)); };
  assert.deepEqual([of(CAT).stated_as, found(of(CAT).found).record], ["found", QH], "the negative control: one who sees it reads it found");
  const ann = of(ANN);
  assert.deepEqual([ann.stated_as, ann.found], ["as_recalled", undefined]);
  assert.match(ann.label, /not what the body said/);
  assert.equal(JSON.stringify(ann).includes(QH), false, "the record she cannot see is not named to her");
});

test("R16: a member who was present records her firsthand account through provenance's testify (its R28): testimony graded and labelled as hers; nothing here grades it or keeps it", () => {
  const w = world();
  const before = w.snapshot();
  const byAi = w.inv.firsthandAccount({ words: "I heard it said at the board.", observedAt: "2026-09-01", by: AI });
  assert.equal(byAi.ok, false);
  assert.equal(byAi.code, "INVESTIGATION_MEMBER_ONLY");
  const r = w.inv.firsthandAccount({ words: "I heard the superintendent say one school year at the board meeting.", observedAt: "2026-09-01", by: ANN });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.match(r.bundle_id, /^INFO-\d{4}-\d{4,}-observation$/);
  assert.deepEqual([r.authored, r.author, r.axes.testimony.grade, r.axes.testimony.determined], [true, ANN, "D", true], "graded on the testimony axis by provenance");
  assert.match(r.label, /^ann-h's own firsthand account/);
  assert.equal(w.snapshot(), before, "this module keeps nothing of it");
  /* provenance's own refusals reach her unchanged */
  const noWords = w.inv.firsthandAccount({ words: "", observedAt: "2026-09-01", by: ANN });
  assert.equal(noWords.ok, false);
  assert.equal(noWords.reason, "TESTIMONY_NO_WORDS");
});

test("R22: an interview answer or claim naming a person in no public role carries inquiry R59's warning at the act, never a refusal", () => {
  const w = world();
  w.personNamed = "Jane Roe";
  const answers = [...SIX]; answers[1] = "Jane Roe, a neighbour, told me.";
  const iv = w.inv.interviewKeep({ project: P1, answers, by: ANN });
  assert.equal(iv.ok, true, "never refused");
  assert.equal(found(iv.warning).code, "PERSON_IN_NO_PUBLIC_ROLE");
  assert.deepEqual(found(iv.warning).persons.map((p) => p.label), ["Jane Roe"]);
  const ivs = w.inv.interviewOf({ project: P1, viewer: ANN });
  assert.equal(ivs.ok, true);
  assert.equal(found(first(ivs.interviews).warning).code, "PERSON_IN_NO_PUBLIC_ROLE", "her choice recorded with it");
  const c = w.inv.narrativeClaim({ project: P1, source: { own: true }, text: "Jane Roe said the district lied.", by: ANN });
  assert.equal(c.ok, true);
  assert.deepEqual([c.ok, found(c.warning).code], [true, "PERSON_IN_NO_PUBLIC_ROLE"]);
  /* the negative control: no such person, no warning */
  const plain = w.inv.narrativeClaim({ project: P1, source: { own: true }, text: "The district said one school year.", by: ANN });
  assert.equal(plain.ok, true);
  assert.equal(plain.warning, undefined);
  const plainIv = w.inv.interviewKeep({ project: P1, answers: SIX, by: ANN });
  assert.equal(plainIv.ok, true);
  assert.equal(plainIv.warning, undefined);
  void BOB; void P2; void PH;
});
