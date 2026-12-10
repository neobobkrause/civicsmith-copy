/* R4: a member's standing-question answers, over the real `answers` (its R15–R20), on answers' own test world (the
   real retrieval runs each saved query; the AI half is off until its bar is met, plan Rules (7)). */
import { test } from "node:test";
import { word } from "../../../src/setup-words/index.mjs";
import assert from "node:assert/strict";
import { answersWorld, V } from "../answers/fixture.mjs";
import { producers, reader, ofKind, sentences, notHintFailures } from "./fixture.mjs";
import { HINT_MARK, NoticeProducers } from "../../../src/notice-producers/index.mjs";
/** @import { AnswersWorld } from "../answers/fixture.mjs" */

const BOB = V("bob");
const KIND = "standing-answer";
/** @param {AnswersWorld} w @param {string} d */
const day = (w, d) => w.at(`${d}T15:00:00.000Z`);

/* bob's standing question, its first run, then `finds` new budget documents, each found by its own day's run. */
async function setup(finds = 1) {
  const w = answersWorld();
  const q = w.a.standingQuestionSet({ author: BOB, question: "Anything new on the budget?", query: "title:budget", cadence: "daily", ends: "2026-12-31" });
  if (!q || !("id" in q)) throw new Error(JSON.stringify(q));
  await w.a.standingTick(w.clock.now);
  for (let i = 1; i <= finds; i++) {
    w.document(`budget ${i}`, { title: `Budget ${i}` });
    day(w, `2026-10-${String(6 + i).padStart(2, "0")}`);
    await w.a.standingTick(w.clock.now);
  }
  const n = producers(w.host, { membership: w.membership, answers: w.a });
  return { w, q, ...reader(n) };
}

test("R4: one FINDING standing-answer per run that found something new, keyed by question and run, to the question's author and to nobody else", async () => {
  const { w, q, read } = await setup(2);
  const runs = w.a.standingAnswersFor({ member: BOB }).entries;
  assert.equal(runs.length, 2);
  const items = ofKind(read("bob", { now: w.clock.now }), KIND);
  assert.deepEqual(items.map((i) => i.id), runs.map((e) => `FINDING::standing-answer::${q.id}::${e.run}`));
  for (const it of items) {
    assert.equal(it.class, "FINDING");
    assert.deepEqual(it.recipients, ["bob"]);
    assert.equal(it.subject.kind, "standing_question");
    assert.equal(it.subject.id, q.id);
    assert.equal(it.label, word("answers.machine_work_standing"), "labelled as the assistant's machine work");
    assert.equal(it.by, "the assistant's");
    const finds = it.basis.finds;
    assert.ok(finds && "ids" in finds && Array.isArray(finds.ids), JSON.stringify(finds));
    assert.equal(finds.ids.length, 1);
    assert.match(it.detail, /1 new find/);
  }
  for (const m of ["carol", "alice"]) assert.deepEqual(ofKind(read(m, { now: w.clock.now }), KIND), [], m);
  assert.deepEqual(read(null).items, []);
});

test("R4: told once: raised once per run and never repeated (a later read answers the same run's item, never a second); a run with nothing new raises none", async () => {
  const { w, read } = await setup(1);
  const first = ofKind(read("bob", { now: w.clock.now }), KIND).map((i) => i.id);
  day(w, "2026-10-09");
  await w.a.standingTick(w.clock.now);                 /* nothing new */
  assert.deepEqual(ofKind(read("bob", { now: w.clock.now }), KIND).map((i) => i.id), first);
});

test("R4: the detail names the new finds and the answer as answers holds it, or what held the AI half back, in plain words", async () => {
  const { w, read } = await setup(1);
  const it = ofKind(read("bob", { now: w.clock.now }), KIND)[0];
  assert.ok(it);
  assert.deepEqual(it.basis.held_back, { condition: "switch_off", switch: "copy" });
  assert.equal(it.basis.answer, null);
  assert.match(it.detail, /did not answer, because the assistant's half of standing questions is switched off in your team's Civicsmith/);
  for (const s of sentences(it)) assert.doesNotMatch(s, /\{|condition|switch_off/, s);
  /* an answer held is stated with it */
  const { NoticeProducers } = await import("../../../src/notice-producers/index.mjs");
  assert.equal(NoticeProducers.heldBackWords({ condition: "no_account" }), word("notice-producers.account_set_assistant"));
  assert.equal(NoticeProducers.heldBackWords({ condition: "switch_off", switch: "member" }), word("notice-producers.switch_standing_questions"));
  /* the paying account's limit (ai-use R3, R13: AI_LIMIT_REACHED, its words carried as answers holds them) */
  const limitWords = "The assistant stopped here: your own daily limit for standing questions is reached. It works again tomorrow. Everything else works as usual.";
  assert.equal(NoticeProducers.heldBackWords({ condition: "limit", code: "AI_LIMIT_REACHED", translation: limitWords }), limitWords.replace(/\.$/, ""));
  assert.equal(NoticeProducers.heldBackWords({ condition: "limit", code: null, translation: null }), word("notice-producers.limits_account_pay"));
  const n = (await import("./fixture.mjs")).fresh(w.host, { membership: w.membership, answers: { standingAnswersFor: () => ({ ok: true, cursor: null,
    entries: [{ question: { id: "STQ-1", question: "q?" }, run: 7, at: "2026-10-07T15:00:00Z", finds: { ids: ["a", "b"] },
                answer: { sentences: [{ text: "A new budget document is held." }, null] }, held_back: null, withheld: [], label: word("answers.machine_work_standing") }] }) } });
  const a = ofKind(reader(n).read("bob", { now: w.clock.now }), KIND)[0];
  assert.ok(a);
  assert.match(a.detail, /2 new finds; the assistant's answer: A new budget document is held\./);
});

test("R4: answers' pages are followed to their bound, and a cut is stated in facts", async () => {
  const { w } = await setup(0);
  const { fresh } = await import("./fixture.mjs");
  let asked = 0;
  const n = fresh(w.host, { membership: w.membership, answers: { standingAnswersFor: (/** @type {{after?: unknown}} */ { after }) => {
    asked += 1;
    const from = Number(after || 0);
    return { ok: true, cursor: from + 200, entries: Array.from({ length: 200 }, (_, i) => ({ question: { id: "STQ-1", question: "q" }, run: from + i + 1,
      at: "2026-10-07T15:00:00Z", finds: { ids: ["x"] }, answer: null, held_back: { condition: "not_deployed" }, withheld: [] })) };
  } } });
  const r = reader(n).read("bob", { now: w.clock.now });
  assert.equal(asked, 5);
  assert.equal(ofKind(r, KIND).length, 1000);
  assert.deepEqual(r.facts.standing_answer, { bound: 1000, truncated: true });
});

test("R11: a standing answer is no hint: it carries no \"Hint · machine work\" mark and never calls itself a hint or a signal", async () => {
  const { w, read } = await setup(1);
  const items = ofKind(read("bob", { now: w.clock.now }), KIND);
  assert.equal(items.length, 1);
  const [it] = items;
  assert.ok(it);
  assert.deepEqual(notHintFailures(it, HINT_MARK), []);
});

test("R4 (DEC-149, T34-87): what held the AI half back calls the group's Civicsmith \"your group's Civicsmith\", never this copy, plane, instance or server", () => {
  /* index.mjs:357 and :360 as BOB's rows name them */
  assert.equal(NoticeProducers.heldBackWords({ condition: "switch_off", switch: "copy" }),
               word("notice-producers.assistant_half_standing"));
  assert.equal(NoticeProducers.heldBackWords({ condition: "not_deployed" }), word("notice-producers.assistant_available_group"));
  for (const h of [null, {}, { condition: "switch_off", switch: "copy" }, { condition: "switch_off", switch: "member" }, { condition: "no_account" },
                   { condition: "limit" }, { condition: "not_deployed" }, { condition: "other" }])
    assert.doesNotMatch(NoticeProducers.heldBackWords(h), /\b(this (copy|instance|plane)|the plane|server)\b/i, JSON.stringify(h));
});
