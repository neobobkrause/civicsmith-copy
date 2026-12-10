/* consequences R9: a member records each part addressed or not, with evidence; overall `addressed` holds only when
   every live part is addressed, across every mix of states, the empty case included (K172). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V, MACHINE, inHand, landed, refused, present } from "./fixture.mjs";
import { noSuchDetermination } from "../../../src/conformance/index.mjs";
import { ADDRESSED_WORDS, CONSEQUENCES_CHECKS } from "../../../src/consequences/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { Given, GivenList, GivenRecord } from "../../../src/consequences/index.mjs" */
/** @import { ConsequencesCode } from "../../../src/consequences/checks.mjs" */
/** What a test lays over a part's fields: a measure, basis or causation given anew. @typedef {{ measure?: Given, basis?: Given,
 *    causation?: Given }} PartOver */
/** A part's addressed answer's words, read as either form of it holds them.
 *  @param {{ readonly state: string, readonly words?: GivenList }} a @returns {GivenList | undefined} */
const wordsOf = (a) => a.words;

const S = "STD-2026-0001-law";
const DOC = "INFO-2026-0001-doc";
const INQ = "INQ-2026-0001-cause";

/* The world with its determination (`D`), the figure it cites (`cid`), and the test's ways to record a part (`part`),
   mark one addressed or not (`mark`) and read the overall state (`overall`). */
function setup() {
  const w = world();
  const D = w.determination("CONF-2026-0001-act", w.P, { [S]: "noncompliant" });
  const cid = w.figure(DOC, "Restored 100");
  w.inquiryAt(INQ, "open", { target: DOC });
  w.inquiryAt(INQ, "concluded", { target: DOC, prior: "open" });
  /** @param {PartOver} [over] @returns {string} */
  const part = (over = {}) => {
    const r = inHand(w.c.consequenceRecord({ determination: D, standard: S, affected: { kind: "fund", description: "f" },
      period: { from: "2026-01-01", to: "2026-12-31" }, measure: { unit: "money", value: 10 }, basis: { rationale: "r" },
      causation: INQ, author: V("alice"), ...over }));
    assert.equal(r.ok, true, JSON.stringify(r));
    return landed(r).id;
  };
  /** @param {string} id @param {string} [state] @param {string[]} [evidence] */
  const mark = (id, state = "addressed", evidence = [cid]) =>
    w.c.addressedRecord({ id, state, evidence, reason: "the fund was restored", author: V("alice") });
  const overall = () => w.c.addressed({ determination: D, viewer: V("alice") });
  return Object.assign(w, { D, cid, part, mark, overall });
}

test("R9 (D54): addressedRecord's refusals, with a negative control", () => {
  const w = setup();
  const id = w.part();
  /** @type {[ConsequencesCode, GivenRecord][]} */
  const cases = [
    ["MACHINE_CANNOT_ADDRESS", { author: MACHINE }], ["MACHINE_CANNOT_ADDRESS", { author: "" }],
    ["NO_SUCH_PART", { id: "CONS-2026-0999-fund" }], ["NO_SUCH_PART", { author: V("bob") }],
    /* D54 (K2408): carol, an administrator neither invited nor joined, sees hidden P only at EXISTENCE: its part is
       absent to her. */
    ["NO_SUCH_PART", { author: V("carol") }],
    ["ADDRESSED_UNKNOWN_STATE", { state: "partly" }],
    ["ADDRESSED_NO_REASON", { reason: " " }],
    ["ADDRESSED_NO_EVIDENCE", { evidence: [] }], ["ADDRESSED_NO_EVIDENCE", { evidence: null }],
    ["NO_SUCH_EVIDENCE", { evidence: ["INQ-2026-0099-none"] }],
  ];
  const good = { id, state: "addressed", evidence: [w.cid], reason: "restored", author: V("alice") };
  for (const [code, over] of cases) {
    const before = w.snapshot();
    const r = w.c.addressedRecord({ ...good, ...over });
    assert.equal(refused(r).reason, code, `${code} ${JSON.stringify(r)}`);
    assert.ok(refused(r).check && refused(r).translation, "a refusal carries its row");
    assert.deepEqual(w.snapshot(), before);
  }
  /* Negative control (D54): P set discoverable, carol sees it whole and is refused only for not having joined it. */
  w.discoverable();
  const before = w.snapshot();
  const carol = w.c.addressedRecord({ ...good, author: V("carol") });
  assert.equal(refused(carol).reason, "CONSEQUENCE_NOT_A_PARTICIPANT", JSON.stringify(carol));
  assert.ok(refused(carol).check && refused(carol).translation, "a refusal carries its row");
  assert.deepEqual(w.snapshot(), before);
  const ok = w.c.addressedRecord(good);
  assert.equal(ok.ok, true);
  assert.deepEqual([landed(ok).state, landed(ok).evidence, landed(ok).by], ["addressed", [w.cid], V("alice")]);
  /* not_addressed needs no evidence; a finding is evidence too. */
  assert.equal(w.c.addressedRecord({ ...good, state: "not_addressed", evidence: [] }).ok, true);
  assert.equal(w.c.addressedRecord({ ...good, evidence: [INQ] }).ok, true);
  /* A revised part is addressed on its successor. */
  const rev = landed(inHand(w.c.consequenceRevise({ id, reason: "corrected", author: V("alice") })));
  assert.equal(refused(w.c.addressedRecord({ ...good })).reason, "ALREADY_SUPERSEDED");
  assert.equal(w.c.addressedRecord({ ...good, id: rev.id }).ok, true);
});

test("R9: overall addressed across every mix of states; the latest record per part wins", () => {
  const w = setup();
  /* No live part: undetermined, "no consequence recorded", never addressed (K172). */
  assert.deepEqual([landed(w.overall()).state, landed(w.overall()).why], ["undetermined", word("escalation.consequence_recorded")]);
  const p1 = w.part();
  assert.equal(landed(w.overall()).state, "not_addressed", "never assessed is not addressed");
  assert.equal(present(landed(w.overall()).parts[0]).addressed, "never_assessed");
  w.mark(p1);
  assert.equal(landed(w.overall()).state, "addressed");
  const p2 = w.part();
  assert.equal(landed(w.overall()).state, "not_addressed", "one part never assessed");
  w.mark(p2, "not_addressed", []);
  assert.equal(landed(w.overall()).state, "not_addressed", "partial redress does not end it");
  w.mark(p2);
  assert.equal(landed(w.overall()).state, "addressed", "the latest record per part wins");
  w.mark(p1, "not_addressed", []);
  assert.equal(landed(w.overall()).state, "not_addressed");
  w.mark(p1);
  /* Any undetermined part makes it undetermined, addressed or not, and over a part not addressed. */
  const u = w.part({ measure: null, basis: null });
  assert.equal(landed(w.overall()).state, "undetermined");
  w.mark(u);
  assert.equal(landed(w.overall()).state, "undetermined", "an undetermined part cannot be known addressed");
  w.c.consequenceRevise({ id: u, measure: { unit: "money", value: 5 }, basis: { rationale: "now assessed" }, reason: "assessed",
                          author: V("alice") });
  assert.equal(landed(w.overall()).state, "not_addressed", "its successor is live and never assessed");
  const live = landed(w.overall()).parts.find((p) => p.addressed === "never_assessed");
  w.mark(present(live).id);
  assert.equal(landed(w.overall()).state, "addressed");
  /* Any unproven part makes it undetermined, even when addressed (built literally, K249 (3)). */
  const un = w.part({ causation: null });
  w.mark(un);
  assert.equal(landed(w.overall()).state, "undetermined");
  assert.match(landed(w.overall()).why, new RegExp(un));
});

test("R9 R5 (N257, K172, K283): a group's judgment of no consequence, a zero measure, is addressed and ends the check", () => {
  const w = setup();
  const E = w.determination("CONF-2026-0002-none", w.P, { [S]: "noncompliant" });
  const overall = () => w.c.addressed({ determination: E, viewer: V("alice") });
  /** @param {Given} measure @param {PartOver} [over] */
  const zero = (measure, over = {}) => w.c.consequenceRecord({ determination: E, standard: S,
    affected: { kind: "other", description: "no consequence" }, period: { from: "2026-01-01", to: "2026-01-31" }, measure,
    basis: { rationale: "the team judges the breach did no harm" }, author: V("alice"), ...over });
  /* No live part: undetermined, never addressed (K172). */
  assert.equal(landed(overall()).state, "undetermined");
  /* An assessed zero, no causation named: not_applicable, so not unproven; never assessed until a member records it. */
  const z = landed(inHand(zero({ unit: "count", value: 0 })));
  assert.equal(z.part.causation.state, "not_applicable");
  assert.deepEqual(landed(overall()).parts.map((p) => p.causation), ["not_applicable"]);
  assert.equal(landed(overall()).state, "not_addressed", "a zero part is not unproven, and is not yet addressed");
  w.mark(z.id);
  assert.deepEqual([landed(overall()).state, landed(overall()).why], ["addressed", word("consequences.why.live_part_recorded")]);
  w.mark(z.id, "not_addressed", []);
  assert.equal(landed(overall()).state, "not_addressed", "the latest record wins for a zero part too");
  w.mark(z.id);
  /* A range [0, 0] is zero too; beside it, a part that is not zero and names no inquiry stays unproven. */
  const r = landed(inHand(zero({ unit: "money", currency: "USD", range: { low: 0, high: 0 } })));
  w.mark(r.id);
  assert.equal(landed(overall()).state, "addressed");
  const some = landed(inHand(zero({ unit: "count", range: { low: 0, high: 3 } })));
  w.mark(some.id);
  assert.equal(some.part.causation.state, "unproven", "a range reaching above zero claims a harm");
  assert.equal(landed(overall()).state, "undetermined");
  assert.match(landed(overall()).why, new RegExp(some.id));
});

test("R9: addressedRecord is accepted on a superseded determination's parts, and addressed reads them (escalation R14)", () => {
  const w = setup();
  const p = w.part();
  present(w.determinations.get(w.D)).superseded_by = "CONF-2026-0002-next";
  assert.equal(w.mark(p).ok, true);
  const o = landed(w.overall());
  assert.deepEqual([o.state, o.parts.map((x) => x.id)], ["addressed", [p]]);
  /* An absent determination is conformance's one answer (its R19), minted there, never here. */
  assert.deepEqual(w.c.addressed({ determination: "CONF-2026-0099-x", viewer: V("alice") }),
                   noSuchDetermination("CONF-2026-0099-x"));
});

test("R9 (T45; v0.2 rule 17): plain words, never a percentage, and a reason for both states; each refusal with its control", () => {
  const w = setup();
  const id = w.part();
  const good = { id, state: "addressed", evidence: [w.cid], reason: "the fund was restored", author: V("alice") };
  /** @type {[ConsequencesCode, GivenRecord][]} */
  const cases = [
    /* The reason: absent or blank, then over 2,000 characters, for both states. */
    ["ADDRESSED_NO_REASON", { reason: undefined }], ["ADDRESSED_NO_REASON", { reason: "  " }],
    ["ADDRESSED_NO_REASON", { state: "not_addressed", evidence: [], reason: "" }],
    ["ADDRESSED_BAD_REASON", { reason: "x".repeat(2001) }],
    ["ADDRESSED_BAD_REASON", { state: "not_addressed", evidence: [], reason: "x".repeat(2001) }],
    /* A percentage, share, ratio or score of redress, as a key anywhere in the statement or a % in words. */
    ["ADDRESSED_NO_PERCENTAGE", { percent: 60 }], ["ADDRESSED_NO_PERCENTAGE", { percentage: "60" }],
    ["ADDRESSED_NO_PERCENTAGE", { share: 0.6 }], ["ADDRESSED_NO_PERCENTAGE", { ratio: "3/5" }],
    ["ADDRESSED_NO_PERCENTAGE", { score: 3 }], ["ADDRESSED_NO_PERCENTAGE", { Percent: 1 }],
    ["ADDRESSED_NO_PERCENTAGE", { detail: { redress: { share: 0.5 } } }],
    ["ADDRESSED_NO_PERCENTAGE", { words: ["mitigated", "60%"] }],
    /* The words: one of the five, each once, at most five, a list, and only on addressed. */
    ["ADDRESSED_WORD_REFUSED", { words: ["fixed"] }], ["ADDRESSED_WORD_REFUSED", { words: ["Mitigated"] }],
    ["ADDRESSED_WORD_REFUSED", { words: ["mitigated", "mitigated"] }], ["ADDRESSED_WORD_REFUSED", { words: "mitigated" }],
    ["ADDRESSED_WORD_REFUSED", { state: "not_addressed", evidence: [], words: ["acknowledged"] }],
  ];
  for (const [code, over] of cases) {
    const before = w.snapshot();
    const r = w.c.addressedRecord({ ...good, ...over });
    assert.equal(refused(r).reason, code, `${code} ${JSON.stringify(over)} ${JSON.stringify(r)}`);
    assert.deepEqual([refused(r).check, refused(r).translation], [CONSEQUENCES_CHECKS[code].check, CONSEQUENCES_CHECKS[code].translation]);
    assert.deepEqual(w.snapshot(), before, `${code} writes nothing`);
  }
  /** @type {ConsequencesCode[]} */
  const rows = ["ADDRESSED_WORD_REFUSED", "ADDRESSED_NO_PERCENTAGE", "ADDRESSED_NO_REASON", "ADDRESSED_BAD_REASON"];
  assert.deepEqual(rows
    .map((c) => CONSEQUENCES_CHECKS[c].check), ["C-114.23", "C-114.24", "C-114.25", "C-114.26"]);
  /* Controls: the same statement with words: ["mitigated"] and no such key lands; all five words land; a reason of
     2,000 characters lands; not_addressed with a reason and no words lands. The words are answered with the part. */
  const m = w.c.addressedRecord({ ...good, words: ["mitigated"] });
  assert.equal(m.ok, true, JSON.stringify(m));
  assert.deepEqual(landed(m).words, ["mitigated"]);
  assert.deepEqual(wordsOf(landed(w.c.consequenceRead({ id, viewer: V("alice") })).part.addressed), ["mitigated"]);
  assert.deepEqual(ADDRESSED_WORDS, ["remedied", "mitigated", "compensated", "acknowledged", "cannot_be_undone"]);
  const five = w.c.addressedRecord({ ...good, words: [...ADDRESSED_WORDS] });
  assert.deepEqual([five.ok, landed(five).words], [true, [...ADDRESSED_WORDS]]);
  assert.equal(w.c.addressedRecord({ ...good, reason: "x".repeat(2000) }).ok, true);
  const no = w.c.addressedRecord({ ...good, state: "not_addressed", evidence: [], reason: "nothing yet" });
  assert.equal(no.ok, true);
  assert.equal("words" in landed(w.c.consequenceRead({ id, viewer: V("alice") })).part.addressed, false, "no words on this one");
  /* The overall reading is unchanged: words do not make a part addressed, and partial redress stays not addressed. */
  assert.equal(landed(w.overall()).state, "not_addressed");
  w.c.addressedRecord({ ...good, words: ["cannot_be_undone", "acknowledged"] });
  assert.equal(landed(w.overall()).state, "addressed");
});
