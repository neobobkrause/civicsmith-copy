/* escalation, T45 (N855 6a, N884; Actions D3, D5, D6a; v0.2 rules 2, 6, 15, 17): no reply owed (R6), compliance
   restored by a curing act (R14), an overridden action joining once it rests on the determination (R23), the timeline's
   stop and its confidential acts (R30) and the evidence-seeking context (R32), each driven at the module's interface. */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, toStage, V, OFFICE, ms } from "./fixture.mjs";
import { determinationVoided } from "../../../src/conformance/index.mjs";
/** @import { OpenableWorld, HeldRecord, Source } from "./fixture.mjs" */
/** @import { Escalation, EscalationReadAnswer, StandardCompliance, CuredBy, TimelineArgs, TimelineAnswer } from "../../../src/escalation/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */

/* A value read for members no stated kind yet carries: a refusal escalation's end answers, whose members its stated
   kind states beside promotion's open `StepRefusal` (so no read of them narrows), and a history entry's premise override,
   which the read's stated `HistoryShown` (escalation's `LogFields`) does not yet name; its kind left unstated until the
   kind states it (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). */
/** @param v */
const unstated = (v) => v;

/** The read of the world's escalation by bob at `nowMs` (absent, the instance clock); a refusal fails the test.
 *  @param {OpenableWorld} w @param {number} [nowMs] @returns {EscalationReadAnswer} */
const read = (w, nowMs) => {
  const r = nowMs ? w.esc.escalationRead({ id: w.E, viewer: V("bob"), nowMs }) : w.esc.escalationRead({ id: w.E, viewer: V("bob") });
  assert.ok(r.ok, JSON.stringify(r).slice(0, 300));
  return r;
};
/** The read's trigger of the edge to `to`, which the read holds.
 *  @param {EscalationReadAnswer} r @param {number} to */
const edge = (r, to) => { const t = r.triggers.find((x) => x.to === to); assert.ok(t, `an edge to ${to}`); return t; };
/** @param {OpenableWorld} w @param {number} to */
const adv = (w, to) => w.esc.escalationAdvance({ id: w.E, to, reason: `to ${to}`, author: V("bob"), viewer: V("bob") });
/** bob's attachment of `action` to the world's escalation, with the reason given or the usual one.
 *  @param {OpenableWorld} w @param {string} action @param {{ reason?: string }} [given] */
const attach = (w, action, { reason = "This act serves the stage." } = {}) =>
  w.esc.escalationAttach({ reason, id: w.E, action, author: V("bob"), viewer: V("bob") });
/** The source escalation registered with events, asked `q`: the "what we did" lane's answer. The world keeps the source
 *  as events states one, answering `unknown` (fixture `Source`), so its answer is read as escalation's own
 *  `timelineSource` answers the same query, which the registered source's answer must equal.
 *  @param {{ readonly esc: Escalation, readonly source: Source }} w @param {TimelineArgs} q @returns {TimelineAnswer} */
const sourced = (w, q) => {
  const fn = w.source.fn;
  assert.ok(fn, "escalation registered a source");
  const answered = fn(q);
  const own = w.esc.timelineSource(q);
  assert.deepEqual(answered, own, "the registered source answers as escalation's timelineSource");
  assert.ok(!("reason" in own), JSON.stringify(own).slice(0, 300));
  return own;
};
const bothCompliant = [{ standard: "STD-2026-0001-a", outcome: "compliant" }, { standard: "STD-2026-0002-b", outcome: "compliant" }];

/** Stage 3 with one notification action carrying a clock entry dated 2026-09-20 and `replyOwed` as stated.
 *  @param {boolean | undefined} replyOwed @param {{ fromDoc?: boolean }} [opts] */
function atClock(replyOwed, { fromDoc = false } = {}) {
  const w = seeded();
  w.replyFromDoc(fromDoc);
  opened(w); adv(w, 2);
  const n = replyOwed !== undefined ? w.action({ project: w.P, restsOn: [w.D], clock: [{ date: "2026-09-20" }], replyOwed })
    : w.action({ project: w.P, restsOn: [w.D], clock: [{ date: "2026-09-20" }] });
  attach(w, n);
  w.correspond(n, "sent", "2026-09-02");
  adv(w, 3);
  return Object.assign(w, { N: n });
}

test("R6 a stage-3 action stating reply_owed: false never triggers by time or by the lack of a reply (a no_response entry), and the read says no reply owed; a reply that comes still triggers; control: the same action with reply_owed absent triggers when its clock passes", () => {
  const late = ms("2026-12-01T00:00:00Z");
  /* control: reply_owed absent, and true, trigger by the clock */
  for (const owed of [undefined, true]) {
    const c = atClock(owed);
    assert.equal(edge(read(c, late), 4).met, true, String(owed));
    assert.deepEqual(read(c, late).notes, []);
  }
  /* reply_owed: false, as actions' read answers it and, before actions carries it, as the document states it */
  for (const fromDoc of [false, true]) {
    const w = atClock(false, { fromDoc });
    let r = read(w, late);
    assert.equal(edge(r, 4).met, false, `fromDoc ${fromDoc}`);
    assert.deepEqual(r.proposed, []);
    assert.deepEqual(r.notes.map((x) => [x.action, x.reply_owed]), [[w.N, false]]);
    const note = r.notes[0];
    assert.ok(note);
    assert.match(note.says, /no reply owed/);
    /* the lack of a reply recorded does not trigger either */
    w.correspond(w.N, "no_response", "2026-09-25");
    assert.equal(edge(read(w, late), 4).met, false);
    const notMet = adv(w, 4);
    assert.ok("reason" in notMet);
    assert.equal(notMet.reason, "TRIGGER_NOT_MET");
    /* a reply that does come triggers */
    w.correspond(w.N, "received", "2026-09-26");
    r = read(w, late);
    const met = edge(r, 4);
    assert.ok("instant" in met);
    assert.deepEqual([met.met, met.instant], [true, "2026-09-26T00:00:00Z"]);
  }
  /* a no_response entry on an action owing a reply triggers, as before (control) */
  const c = atClock(undefined);
  c.correspond(c.N, "no_response", "2026-09-10");
  const byLack = edge(read(c, ms("2026-09-11T00:00:00Z")), 4);
  assert.ok("instant" in byLack);
  assert.equal(byLack.instant, "2026-09-10T00:00:00Z");
});

test("R14 compliance is restored, per standard, by a live compliant determination recorded after the escalation opened of a curing act: a later act of the same office linked as the cure (conformance.curesOf, cure_standing: true); COMPLIANCE_NOT_RESTORED names per standard what is missing; control: another office's act, or one not linked, or a link no longer standing, does not restore it", () => {
  const w = seeded();
  w.clock.now = "2026-09-20T00:00:00Z";
  opened(w);
  w.addressedBy.set(w.D, { state: "addressed", parts: [{ id: "CONS-2026-0001-p" }] });
  const end = () => w.esc.escalationEnd({ id: w.E, author: V("bob"), viewer: V("bob") });
  /** What each standard lacks, as a COMPLIANCE_NOT_RESTORED refusal names it.
   *  @param {{ readonly standards?: readonly StandardCompliance[] }} r */
  const missing = (r) => { assert.ok(r.standards); return r.standards.filter((s) => !s.met).map((s) => [s.standard, typeof s.missing]); };
  /* a later act of the same office, compliant, not linked: not restored */
  const cure = w.determine({ project: w.P, act: "ACT-2026-0700", actor: OFFICE.clerk, outcomes: bothCompliant, at: "2026-09-21T00:00:00Z" });
  const unlinked = end();
  assert.ok("reason" in unlinked);
  assert.equal(unlinked.reason, "COMPLIANCE_NOT_RESTORED");
  assert.deepEqual(missing(unstated(unlinked)), [["STD-2026-0001-a", "string"], ["STD-2026-0002-b", "string"]]);
  assert.ok(typeof unlinked.detail === "string");
  assert.match(unlinked.detail, /curing act/);
  /* another office's later act, even linked: not restored */
  const elsewhere = w.determine({ project: w.P, act: "ACT-2026-0701", actor: OFFICE.board, outcomes: bothCompliant, at: "2026-09-21T00:00:00Z" });
  w.linkCure(w.D, "STD-2026-0001-a", elsewhere);
  assert.deepEqual(missing(unstated(end())).map(([s]) => s), ["STD-2026-0001-a", "STD-2026-0002-b"], "another office's act does not cure");
  /* the same office's act linked for one standard: that one restored, the other named */
  w.cureLinks.splice(0);
  w.linkCure(w.D, "STD-2026-0001-a", cure);
  const one = unstated(end());
  assert.deepEqual(missing(one).map(([s]) => s), ["STD-2026-0002-b"]);
  assert.deepEqual(one.standards[0].cured_by.map((/** @type {CuredBy} */ c) => c.cure), [cure]);
  /* the read's exit says the same */
  assert.equal(read(w).exit.compliance.state, "not_met");
  /* a cure determination recorded before the escalation opened does not restore */
  const early = w.determine({ project: w.P, act: "ACT-2026-0702", actor: OFFICE.clerk, outcomes: bothCompliant, at: "2026-09-19T00:00:00Z" });
  w.linkCure(w.D, "STD-2026-0002-b", early);
  assert.deepEqual(missing(unstated(end())).map(([s]) => s), ["STD-2026-0002-b"]);
  /* a link whose cure was superseded no longer stands */
  w.linkCure(w.D, "STD-2026-0002-b", cure);
  w.supersede(cure, "CONF-2026-0888-next");
  const superseded = end();
  assert.ok("reason" in superseded);
  assert.equal(superseded.reason, "COMPLIANCE_NOT_RESTORED");
  const cureHeld = w.determinations.get(cure);
  assert.ok(cureHeld);
  cureHeld.superseded_by = null;
  /* both standards cured: compliance met through the cure; harm read through consequences.addressed unchanged */
  assert.equal(read(w).exit.compliance.state, "met");
  w.addressedBy.set(w.D, { state: "not_addressed", parts: [{ id: "CONS-2026-0001-p" }] });
  const unaddressed = end();
  assert.ok("reason" in unaddressed);
  assert.equal(unaddressed.reason, "CONSEQUENCES_NOT_ADDRESSED");
  w.addressedBy.set(w.D, { state: "addressed", parts: [{ id: "CONS-2026-0001-p" }] });
  w.clock.now = "2026-09-25T00:00:00Z";
  const ended = end();
  assert.ok(ended.ok, JSON.stringify(ended).slice(0, 300));
  assert.deepEqual([ended.ok, ended.state, ended.compliance], [true, "ended", [cure, cure]]);
  /* a conformance holding no curesOf yet: only the same act restores; never read as restored */
  const x = seeded();
  x.clock.now = "2026-09-20T00:00:00Z";
  opened(x);
  delete x.stand.conformance.curesOf;
  x.addressedBy.set(x.D, { state: "addressed", parts: [{ id: "CONS-2026-0001-p" }] });
  const c2 = x.determine({ project: x.P, act: "ACT-2026-0700", outcomes: bothCompliant, at: "2026-09-21T00:00:00Z" });
  x.linkCure(x.D, "STD-2026-0001-a", c2);
  const sameActOnly = x.esc.escalationEnd({ id: x.E, author: V("bob"), viewer: V("bob") });
  assert.ok("reason" in sameActOnly);
  assert.equal(sameActOnly.reason, "COMPLIANCE_NOT_RESTORED");
});

test("R23 an overridden action with no rests_on leg naming this escalation's determination is refused ACTION_PREMISE_OVERRIDDEN; once a member's revision adds the leg it attaches, and the attachment and the read's history show the override (its ground, reason, who and when); control: the same overridden action without the leg is still refused", () => {
  const w = seeded();
  opened(w); adv(w, 2);
  const a = w.action({ project: w.P, restsOn: [], override: "A legal deadline would pass first." });
  const control = w.action({ project: w.P, restsOn: [], override: "A legal deadline would pass first." });
  /** The action's premise override, as its document holds it (a map). @param {string} id */
  const overrideOf = (id) => {
    const fm = w.fm(id);
    assert.ok(fm);
    const po = fm.premise_override;
    assert.ok(po && typeof po === "object" && !Array.isArray(po));
    return po;
  };
  const refused = attach(w, a);
  assert.ok("reason" in refused);
  assert.equal(refused.reason, "ACTION_PREMISE_OVERRIDDEN");
  /* the member's revision adds the leg on this determination (actions R8 (d)); the override stays */
  w.revise(a, { restsOn: [w.D] });
  assert.equal(overrideOf(a).reason, "A legal deadline would pass first.");
  w.clock.now = "2026-09-29T00:00:00Z";
  const r = attach(w, a);
  assert.ok(r.ok, JSON.stringify(r).slice(0, 300));
  assert.deepEqual([r.ok, r.stage, r.action], [true, 2, a], JSON.stringify(r).slice(0, 300));
  assert.deepEqual(r.premise_override, { ground: null, reason: "A legal deadline would pass first.", by: V("alice"),
                                         at: overrideOf(a).at });
  const h = read(w).history.find((x) => x.kind === "attach" && x.action === a);
  assert.ok(h);
  assert.deepEqual(unstated(h).premise_override, r.premise_override);
  /* a ground, as actions R74 shapes it, is shown as the read answers it */
  const g = w.action({ project: w.P, restsOn: [w.D], override: "Irreversible." });
  /** @type {FrontMap} */
  const ground = { kind: "irreversible_act", what: "the demolition", when: "2026-10-05" };
  const orig = w.stand.actions.actionRead;
  w.stand.actions.actionRead = (q) => {
    const x = orig(q);
    if (!(x.ok && x.id === g)) return x;
    /* the stand-in reads g's document afresh at each call, so its override is set in the read it hands back */
    const po = x.premise_override;
    assert.ok(po && typeof po === "object" && !Array.isArray(po), "g's document holds its override");
    po.ground = ground;
    return x;
  };
  const grounded = attach(w, g);
  assert.ok(grounded.ok && grounded.premise_override);
  assert.deepEqual(grounded.premise_override.ground, ground);
  w.stand.actions.actionRead = orig;
  /* control */
  const still = attach(w, control);
  assert.ok("reason" in still);
  assert.equal(still.reason, "ACTION_PREMISE_OVERRIDDEN");
  /* a plain action's attachment carries no override */
  const plain = w.action({ project: w.P, restsOn: [w.D] });
  assert.equal("premise_override" in attach(w, plain), false);
});

test("R30 an opening, stage move, attachment or end carries public: true; an evaluation, decline or suspension (and the resumption that ends one) is the group's deliberation and carries public: false (v0.2 rule 15; K2850); no label carries a member's reason; the stop and reopening wait on R31 (T46)", () => {
  const w = seeded({ structure: true });
  w.clerk = w.ent("office", "Town Clerk");
  w.D = w.determine({ project: w.P, actor: { ...OFFICE.clerk, entity_id: w.clerk },
                      outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }] });
  w.clock.now = "2026-09-20T00:00:00Z";
  const o = w.esc.escalationOpen({ reason: "SECRET-OPENING", determination: w.D, author: V("bob"), viewer: V("bob") });
  assert.ok(o.ok);
  w.E = o.id;
  w.clock.now = "2026-09-21T00:00:00Z";
  w.esc.escalationDecline({ id: w.E, to: 2, reason: "SECRET-DECLINE", author: V("bob"), viewer: V("bob") });
  w.esc.escalationSuspend({ id: w.E, reason: "SECRET-SUSPEND", author: V("bob"), viewer: V("bob") });
  w.esc.escalationResume({ id: w.E, reason: "SECRET-RESUME", author: V("bob"), viewer: V("bob") });
  adv(w, 2);
  const n = w.action({ project: w.P, restsOn: [w.D] });
  attach(w, n, { reason: "SECRET-ATTACH" });
  w.correspond(n, "sent", "2026-09-02");
  adv(w, 3);
  w.correspond(n, "received", "2026-09-10");
  adv(w, 4);
  w.esc.escalationEvaluate({ id: w.E, response: { action: n, ord: 1 }, reading: "complied", reason: "SECRET-EVAL", author: V("bob"), viewer: V("bob") });
  const held = w.determinations.get(w.D);
  assert.ok(held);
  w.determine({ project: w.P, act: held.act.id, outcomes: [{ standard: "STD-2026-0001-a", outcome: "compliant" }],
                at: "2026-09-22T00:00:00Z" });
  w.addressedBy.set(w.D, { state: "addressed", parts: [{ id: "CONS-2026-0001-p" }] });
  w.clock.now = "2026-09-23T00:00:00Z";
  assert.equal(w.esc.escalationEnd({ id: w.E, author: V("bob"), viewer: V("bob") }).ok, true);
  const items = sourced(w, { set: [w.clerk], viewer: V("bob") }).items;
  assert.deepEqual(items.map((x) => [x.kind, x.public]), [["open", true], ["decline", false], ["suspend", false],
    ["resume", false], ["advance", true], ["attach", true], ["advance", true], ["advance", true], ["evaluate", false], ["end", true]]);
  assert.ok(!JSON.stringify(items).includes("SECRET"), "no reason in any item");
});

test("R30 confidential acts: every attached action confidential, the escalation is not answered; one of two confidential, its attachment alone is left out; none attached, it is answered", () => {
  const w = seeded({ structure: true });
  w.clerk = w.ent("office", "Town Clerk");
  w.D = w.determine({ project: w.P, actor: { ...OFFICE.clerk, entity_id: w.clerk },
                      outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }] });
  opened(w);
  const src = () => sourced(w, { set: [w.clerk], viewer: V("bob") }).items;
  assert.deepEqual(src().map((x) => x.kind), ["open"], "none attached: answered");
  adv(w, 2);
  const c = w.action({ project: w.P, restsOn: [w.D] });
  const open = w.action({ project: w.P, restsOn: [w.D] });
  w.confidential.add(c);
  attach(w, c);
  assert.deepEqual(src(), [], "its one attached action confidential: not answered at all");
  attach(w, open);
  const items = src();
  assert.deepEqual(items.map((x) => x.kind), ["open", "advance", "attach"]);
  assert.ok(!JSON.stringify(items).includes(c), "the confidential attachment is never answered");
  assert.ok(items.some((x) => x.label.includes(open)));
  /* control: not confidential, both attachments answered */
  w.confidential.delete(c);
  assert.equal(src().filter((x) => x.kind === "attach").length, 2);
});

test("R32 the read answers context: the actions the viewer may see resting on the determination or its findings that are not breach actions, each with kind, first sent date and resolution; never attachments, never a trigger; control: an attached breach action is in actions, never in context", () => {
  const w = seeded();
  w.D = w.determine({ project: w.P, findings: ["FND-2026-0001-f"],
                      outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }] });
  opened(w); adv(w, 2);
  const breach = w.action({ project: w.P, restsOn: [w.D] });
  attach(w, breach);
  w.correspond(breach, "sent", "2026-09-02");
  const rfc = w.action({ project: w.P, breach: false, restsOn: [w.D], kind: "request_for_comment" });
  const rr = w.action({ project: w.P, breach: false, restsOn: ["FND-2026-0001-f"], kind: "records_request", resolution: "produced" });
  const hidden = w.action({ project: w.P, breach: false, restsOn: [w.D] });
  const unrelated = w.action({ project: w.P, breach: false, restsOn: ["CONF-2026-0777-other"] });
  w.actionHidden.add(hidden);
  w.correspond(rr, "received", "2026-09-01");
  w.correspond(rr, "sent", "2026-09-03");
  const r = read(w);
  /** @type {[string, string, string | null, string | null][]} */
  const expected = [[rfc, "request_for_comment", null, null], [rr, "records_request", "2026-09-03", "produced"]];
  assert.deepEqual(r.context.items.map((x) => [x.action, x.kind, x.sent_at, x.resolution]),
    expected.sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  assert.deepEqual(r.actions.map((x) => x.action), [breach]);
  const ctx = JSON.stringify(r.context);
  for (const x of [breach, hidden, unrelated]) assert.ok(!ctx.includes(x), x);
  /* never a trigger: the trigger to 3 names the breach action only */
  assert.deepEqual(edge(r, 3).ids, [breach, `${breach}#0`]);
  /* nothing attaches as context: a non-breach action is refused NOT_A_BREACH_ACTION */
  const notBreach = attach(w, rfc);
  assert.ok("reason" in notBreach);
  assert.equal(notBreach.reason, "NOT_A_BREACH_ACTION");
});

test("R1 R27 a void determination (conformance R33) is refused DETERMINATION_VOID through conformance.determinationVoided, after DETERMINATION_SUPERSEDED and before NOT_NONCOMPLIANT; nothing written; control: the same determination not void opens", () => {
  const w = seeded();
  const d = w.determinations.get(w.D);
  assert.ok(d);
  /** @type {HeldRecord[]} */
  const causes = [{ kind: "check_voided", check: "CHK-1" }];
  /* R33: void stays live, its outcomes read undetermined, the recorded ones beside them */
  d.void = { causes };
  const outcomes = d.outcomes;
  d.outcomes = outcomes.map((o) => ({ standard: o.standard, outcome: "undetermined", recorded_outcome: o.outcome }));
  const before = w.snapshot();
  /** @type {("escalationOpen" | "declineToEscalate")[]} */
  const acts = ["escalationOpen", "declineToEscalate"];
  for (const act of acts) {
    const r = w.esc[act]({ reason: "Worth it.", determination: w.D, author: V("bob"), viewer: V("bob") });
    assert.deepEqual(r, determinationVoided(w.D, causes), act);
  }
  /* after the supersession: a superseded void determination answers DETERMINATION_SUPERSEDED */
  w.supersede(w.D, "CONF-2026-0999-next");
  const supersededAnswer = w.esc.escalationOpen({ reason: "Worth it.", determination: w.D, author: V("bob"), viewer: V("bob") });
  assert.ok("reason" in supersededAnswer);
  assert.equal(supersededAnswer.reason, "DETERMINATION_SUPERSEDED");
  assert.deepEqual(w.snapshot(), before);
  /* control */
  d.superseded_by = null; delete d.void; d.outcomes = outcomes;
  assert.equal(w.esc.escalationOpen({ reason: "Worth it.", determination: w.D, author: V("bob"), viewer: V("bob") }).ok, true);
});
