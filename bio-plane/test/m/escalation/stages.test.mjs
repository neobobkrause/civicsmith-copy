/* escalation: each stage's act and trigger (R5–R8, R11, R12), attaching (R9), evaluating (R10), advancing and
   declining (R13). Every arm drives its trigger from the record alone, with the clock seam (`nowMs`) moved across a
   deadline where the trigger is a clock. */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, toStage, V, MACHINE, OFFICE, DAY, ms } from "./fixture.mjs";
import { noSuchAction } from "../../../src/actions/index.mjs";
import { ACTION_CATALOGUE_CHECKS } from "../../../src/action-grammar/checks.mjs";
import { ESCALATION_CHECKS } from "../../../src/escalation/index.mjs";
/** @import { StagedWorld, ProfileOffice } from "./fixture.mjs" */
/** @import { EscalationReadAnswer, HistoryShown, Viewer, List, Read } from "../../../src/escalation/index.mjs" */

/**
 * What a helper's act is called with beside, or over, its own arguments: the reader's stamp and any field, as
 * escalation's acts take them.
 * @typedef {{readonly viewer?: Viewer, readonly [field: string]: unknown}} Extra
 */
/** A value read member by member: an object that is not a list. @param {unknown} v @returns {v is Read} */
const isMap = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** A value read entry by entry: a list. @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/** The arguments `base`, with `extra`'s fields beside or over them, as a spread of the one over the other writes them.
 *  @param {Extra} base @param {Extra} extra @returns {Extra} */
const over = (base, extra) => ({ ...base, ...extra });

/** The escalation as bob reads it, at `nowMs` where given; the read answers. @param {StagedWorld} w @param {number} [nowMs] */
const read = (w, nowMs) => {
  const r = nowMs ? w.esc.escalationRead({ id: w.E, viewer: V("bob"), nowMs }) : w.esc.escalationRead({ id: w.E, viewer: V("bob") });
  assert.ok(r.ok, "the read answers");
  return r;
};
/** The edge to `to` among a read's triggers. @param {EscalationReadAnswer} r @param {number} to */
const edge = (r, to) => {
  const found = r.triggers.find((t) => t.to === to);
  assert.ok(found, `the edge to ${to}`);
  return found;
};
/** The edge to `to`, met: with its instant. @param {EscalationReadAnswer} r @param {number} to */
const met = (r, to) => {
  const e = edge(r, to);
  assert.ok(e.met, `the edge to ${to} is met`);
  return e;
};
/** What the edge to `to`, unmet, says is missing. @param {EscalationReadAnswer} r @param {number} to @returns {string} */
const missing = (r, to) => {
  const e = edge(r, to);
  assert.ok("missing" in e && typeof e.missing === "string", `the edge to ${to} says what is missing`);
  return e.missing;
};
/** @param {StagedWorld} w @param {unknown} to @param {Extra} [extra] */
const adv = (w, to, extra = {}) => w.esc.escalationAdvance(over({ id: w.E, to, reason: `to ${to}`, author: V("bob"), viewer: V("bob") }, extra));
/** @param {StagedWorld} w @param {unknown} action @param {Extra} [extra] */
const attach = (w, action, extra = {}) => w.esc.escalationAttach(over({ reason: "This act serves the stage.", id: w.E, action, author: V("bob"), viewer: V("bob") }, extra));
/** @param {StagedWorld} w @param {Extra} extra */
const evaluate = (w, extra) => w.esc.escalationEvaluate(over({ id: w.E, author: V("bob"), viewer: V("bob"), reason: "Read it." }, extra));

test("R5 stage 2's act is a breach action attached at stage 2; its trigger to 3 is a sent entry in that action's ledger, first met at the entry's date; a sent entry on an action not attached here does not meet it", () => {
  const w = seeded();
  opened(w);
  adv(w, 2);
  let r = read(w);
  assert.deepEqual([edge(r, 3).met, r.proposed.length], [false, 0]);
  assert.match(missing(r, 3), /no breach action is attached at stage 2/);
  /* an action resting on the determination but not attached: its sent entry does not count */
  const other = w.action({ project: w.P, restsOn: [w.D] });
  w.correspond(other, "sent", "2026-09-01");
  const n = w.action({ project: w.P, restsOn: [w.D], counterparty: { state: "named", role: OFFICE.clerk.role, body: OFFICE.clerk.body } });
  assert.equal(attach(w, n).ok, true);
  r = read(w);
  assert.equal(edge(r, 3).met, false);
  assert.match(missing(r, 3), /no notification action attached at stage 2 has a sent entry/);
  /* a received entry alone is not a sending */
  w.correspond(n, "received", "2026-09-02");
  assert.equal(edge(read(w), 3).met, false);
  w.correspond(n, "sent", "2026-09-03");
  r = read(w);
  const to3 = met(r, 3);
  assert.deepEqual([to3.met, to3.instant, to3.ids], [true, "2026-09-03T00:00:00Z", [n, `${n}#1`]]);
  assert.deepEqual(r.proposed.map((p) => [p.from, p.to]), [[2, 3]]);
  assert.equal(adv(w, 3).ok, true);
  assert.equal(read(w).stage, 3);
});

test("R6 stage 3's trigger to 4: after the sent entry a received or no_response entry, or the clock's earliest pending entry past at nowMs (actions R12's rule; first met the day after its date); a stage-3 action with no clock entry never triggers by time, and the read says so", () => {
  /* a reply */
  for (const direction of ["received", "no_response"]) {
    const w = seeded();
    const n = toStage(w, 3);
    assert.ok(n, "the notification action");
    assert.equal(edge(read(w), 4).met, false);
    w.correspond(n, direction, "2026-09-09");
    const r = read(w);
    const to4 = met(r, 4);
    assert.deepEqual([to4.met, to4.instant, to4.ids], [true, "2026-09-09T00:00:00Z", [n, `${n}#0`, `${n}#1`]], direction);
  }
  /* a received entry before the sent entry is not a reply to it */
  {
    const w = seeded();
    opened(w); adv(w, 2);
    const n = w.action({ project: w.P, restsOn: [w.D] });
    attach(w, n);
    w.correspond(n, "received", "2026-08-30");
    w.correspond(n, "sent", "2026-09-02");
    adv(w, 3);
    assert.equal(edge(read(w, ms("2026-12-01T00:00:00Z")), 4).met, false);
  }
  /* the clock: pending entry dated 2026-09-20 (and a later one); past once the office's local day after it begins
     (actions R12, T33-73: the test profile's zone, America/Halifax, UTC-3 in September), so met from
     2026-09-21T03:00Z, not a moment before */
  {
    const w = seeded();
    opened(w); adv(w, 2);
    const n = w.action({ project: w.P, restsOn: [w.D], clock: [{ date: "2026-10-30" }, { date: "2026-09-20" }, { date: "2026-09-01", status: "met" }] });
    attach(w, n);
    w.correspond(n, "sent", "2026-09-02");
    adv(w, 3);
    const before = read(w, ms("2026-09-21T02:59:59Z"));
    assert.equal(edge(before, 4).met, false);
    assert.deepEqual(before.notes, []);
    const after = read(w, ms("2026-09-21T03:00:00Z"));
    const to4 = met(after, 4);
    assert.deepEqual([to4.met, to4.instant, to4.ids], [true, "2026-09-21T03:00:00Z", [n]]);
    const [proposedAt] = after.proposed;
    assert.ok(proposedAt);
    assert.equal(proposedAt.age_ms, 0);
    const [proposedLater] = read(w, ms("2026-09-23T03:00:00Z")).proposed;
    assert.ok(proposedLater);
    assert.equal(proposedLater.age_ms, 2 * DAY);
    const [proposedAgain] = read(w, ms("2026-09-23T03:00:00Z")).proposed;
    assert.ok(proposedAgain);
    assert.equal(proposedAgain.instant, "2026-09-21T03:00:00Z", "the instant is the record's, not the read's");
    /* a reply before the deadline is met first: the earliest alternative */
    w.correspond(n, "received", "2026-09-15");
    assert.equal(met(read(w, ms("2026-09-25T00:00:00Z")), 4).instant, "2026-09-15T00:00:00Z");
  }
  /* no zone held for the office's local day: whether the entry is past is undetermined, said, and never a trigger */
  {
    const w = seeded({ profiles: [] });
    opened(w); adv(w, 2);
    const n = w.action({ project: w.P, restsOn: [w.D], clock: [{ date: "2026-09-20" }] });
    attach(w, n);
    w.correspond(n, "sent", "2026-09-02");
    adv(w, 3);
    const r = read(w, ms("2030-01-01T00:00:00Z"));
    assert.equal(edge(r, 4).met, false);
    assert.deepEqual(r.notes.map((x) => x.action), [n]);
    const [note] = r.notes;
    assert.ok(note);
    assert.match(note.says, /undetermined/);
  }
  /* no clock entry: never by time, and said */
  {
    const w = seeded();
    const n = toStage(w, 3);
    const r = read(w, ms("2030-01-01T00:00:00Z"));
    assert.equal(edge(r, 4).met, false);
    assert.equal(r.notes.length, 1);
    const [note] = r.notes;
    assert.ok(note);
    assert.equal(note.action, n);
    assert.match(note.says, /never triggers by time/);
  }
});

test("R7 stage 4: its act is a member's evaluation; to 5 and to 7 when the latest evaluation since entering stage 4 reads denied, partial or none, first met at the evaluation and named <id>/evaluation#<n>, n its place among the escalation's evaluations, counting no other entry; complied proposes no stage and points at R14; partial is recorded and neither stops the clock nor ends the escalation", () => {
  for (const reading of ["denied", "partial", "none"]) {
    const w = seeded();
    const n = toStage(w, 4);
    let r = read(w);
    assert.deepEqual([edge(r, 5).met, edge(r, 7).met], [false, false]);
    w.clock.now = "2026-09-28T02:00:00Z";
    const ev = reading === "none" ? evaluate(w, { reading }) : evaluate(w, { reading, response: { action: n, ord: w.R } });
    assert.equal(ev.ok, true, reading);
    assert.ok(ev.ok);
    r = read(w);
    assert.deepEqual(r.proposed.map((p) => [p.from, p.to, p.instant]), [[4, 5, "2026-09-28T02:00:00Z"], [4, 7, "2026-09-28T02:00:00Z"]], reading);
    assert.deepEqual(r.proposed.map((p) => p.ids), [[`${w.E}/evaluation#1`], [`${w.E}/evaluation#1`]], reading);
    if (reading === "partial") {
      assert.ok(typeof ev.says === "string");
      assert.match(ev.says, /does not stop the clock or end the escalation/);
      assert.equal(r.state, "open");
      const end = w.esc.escalationEnd({ id: w.E, author: V("bob"), viewer: V("bob") });
      assert.ok(!end.ok);
      assert.equal(end.reason, "COMPLIANCE_NOT_RESTORED");
    }
  }
  const w = seeded();
  const n = toStage(w, 4);
  const ev = evaluate(w, { reading: "complied", response: { action: n, ord: w.R } });
  assert.ok(ev.ok && typeof ev.says === "string");
  assert.match(ev.says, /Compliance is restored only by a live compliant determination/);
  const r = read(w);
  assert.deepEqual(r.proposed, []);
  assert.match(missing(r, 5), /complied/);
  assert.match(missing(r, 5), /escalationEnd/);
  /* the latest is in force: a later denial proposes again, named as the second evaluation; a decline between them
     takes a log number and no evaluation's place */
  w.clock.now = "2026-09-28T03:00:00Z";
  assert.equal(evaluate(w, { reading: "denied", response: { action: n, ord: w.R } }).ok, true);
  assert.equal(w.esc.escalationDecline({ id: w.E, to: 7, reason: "Not yet.", author: V("bob"), viewer: V("bob") }).ok, true);
  w.clock.now = "2026-09-28T04:00:00Z";
  assert.equal(evaluate(w, { reading: "partial", response: { action: n, ord: w.R } }).ok, true);
  const again = read(w);
  assert.deepEqual(again.proposed.map((p) => [p.to, p.ids, p.instant]),
    [[5, [`${w.E}/evaluation#3`], "2026-09-28T04:00:00Z"], [7, [`${w.E}/evaluation#3`], "2026-09-28T04:00:00Z"]]);
  assert.deepEqual(again.history.filter((h) => h.kind === "evaluate").map((h) => h.seq), [6, 7, 9], "the log's numbers are not the ids");
  /* the advance records the id, and the history answers it */
  const a = adv(w, 5);
  assert.ok(a.ok);
  assert.deepEqual(a.trigger.ids, [`${w.E}/evaluation#3`]);
  const last = read(w).history.at(-1);
  assert.ok(last && last.trigger);
  assert.deepEqual(last.trigger.ids, [`${w.E}/evaluation#3`]);
});

test("R8 stage 5: breach actions attached here with their filings or counsel packets (filings.filingsFor); what is available listed through filings.availableActions for the determination; to 6 when an attached action's ledger holds a sent entry; to 7 from the evaluation in force, named by R7's id", () => {
  const w = seeded();
  toStage(w, 5);
  let r = read(w);
  assert.deepEqual(w.calls.availableActions.at(-1), { determination: w.D, viewer: V("bob") });
  /* filings' answer, handed on as answered (escalation's AvailableRead), read as it is */
  const available = r.available;
  assert.ok(available && "kinds" in available && isList(available.kinds));
  assert.deepEqual(available.kinds.map((k) => {
    assert.ok(isMap(k));
    return [k.kind, k.tier];
  }), [["complaint", 1], ["lawsuit", 3]]);
  assert.equal(edge(r, 6).met, false);
  assert.match(missing(r, 6), /no breach action is attached at stage 5/);
  /* N462: the evaluation is named by its place among the evaluations (#1), not by the log's number, which counts the
     open, the advances and the attachment before it */
  assert.deepEqual([edge(r, 7).met, edge(r, 7).ids], [true, [`${w.E}/evaluation#1`]], "to 7 from the evaluation in force");
  const evaluated = r.history.find((h) => h.kind === "evaluate");
  assert.ok(evaluated && typeof evaluated.seq === "number");
  assert.equal(evaluated.seq > 1, true);
  const a5 = w.action({ project: w.P, restsOn: [w.D] });
  const attached = attach(w, a5);
  assert.ok(attached.ok);
  assert.equal(attached.stage, 5);
  r = read(w);
  const item = r.actions.find((a) => a.action === a5);
  assert.ok(item && item.filings);
  /* filings' drafts, handed on as answered, each read for its id as it is */
  assert.deepEqual([item.stage, item.filings.drafts.map((d) => ("id" in d ? d.id : undefined))], [5, [`FD-${a5}`]]);
  assert.deepEqual(w.calls.filingsFor.at(-1), { action: a5, viewer: V("bob") });
  assert.equal(edge(r, 6).met, false);
  /* the notification action's own sent entry (stage 2) does not meet stage 5's trigger */
  assert.ok(w.N, "the notification action is attached");
  const ledger = w.ledgers.get(w.N);
  assert.ok(ledger);
  assert.ok(ledger.some((e) => e.direction === "sent"));
  w.correspond(a5, "sent", "2026-09-16");
  r = read(w);
  const to6 = met(r, 6);
  assert.deepEqual([to6.met, to6.instant, to6.ids], [true, "2026-09-16T00:00:00Z", [a5, `${a5}#0`]]);
  assert.deepEqual(r.proposed.map((p) => p.to).sort(), [6, 7]);
  /* the available block is read when the providers answer none: undetermined, said */
  w.stand.filings.availableActions = () => ({ ok: false, reason: "NO_SUCH_DETERMINATION" });
  const undetermined = read(w).available;
  assert.ok(undetermined && "state" in undetermined);
  assert.equal(undetermined.state, "undetermined");
});

test("R9 escalationAttach refuses in order MACHINE_CANNOT_ATTACH, NO_SUCH_ESCALATION, NO_SUCH_ACTION (actions R43 noSuchAction), NOT_A_BREACH_ACTION, STAGE_TAKES_NO_ACTION (stages 1, 3, 4, 6), ALREADY_ATTACHED; an action attaches to one escalation at one stage, at stage 2, 5 or 7", () => {
  const w = seeded();
  opened(w);
  const good = w.action({ project: w.P, restsOn: [w.D] });
  const noBreach = w.action({ project: w.P, breach: false, restsOn: [w.D] });
  const noLeg = w.action({ project: w.P, restsOn: [] });
  const otherLeg = w.action({ project: w.P, restsOn: ["CONF-2026-0777-other"] });
  const before = w.snapshot();
  assert.equal(attach(w, "ACTN-none", { author: MACHINE, id: "ESC-none" }).reason, "MACHINE_CANNOT_ATTACH");
  assert.equal(attach(w, good, { author: "" }).reason, "MACHINE_CANNOT_ATTACH");
  assert.equal(attach(w, "ACTN-none", { id: "ESC-2026-0999-escalation" }).reason, "NO_SUCH_ESCALATION");
  assert.equal(attach(w, good, { author: V("carol"), viewer: V("carol") }).reason, "NO_SUCH_ESCALATION", "invisible is absent");
  /* NO_SUCH_ACTION is actions' one answer (its R43 noSuchAction, row C-117.2; N217): absent, not an action and
     unseen alike, each naming the id asked, with actions' fixed detail and row */
  const row = ACTION_CATALOGUE_CHECKS.NO_SUCH_ACTION;
  /** @param {string} id @param {string} why */
  const noAction = (id, why) => {
    const r = attach(w, id);
    assert.deepEqual(r, noSuchAction(id), why);
    assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation, r.action], [false, "NO_SUCH_ACTION", "NO_SUCH_ACTION", row.check, row.translation, id], why);
    assert.equal(r.check, "C-117.2", why);
  };
  noAction("ACTN-2026-0999-none", "absent");
  noAction(w.P, "not an action");
  w.actionHidden.add(good);
  noAction(good, "an action the viewer may not see");
  w.actionHidden.delete(good);
  assert.deepEqual(attach(w, undefined), noSuchAction(null), "none named");
  assert.equal("NO_SUCH_ACTION" in ESCALATION_CHECKS, false, "escalation holds no row of its own for it");
  for (const a of [noBreach, noLeg, otherLeg]) assert.equal(attach(w, a).reason, "NOT_A_BREACH_ACTION", a);
  assert.equal(attach(w, good).reason, "STAGE_TAKES_NO_ACTION", "stage 1");
  assert.deepEqual(w.snapshot(), before, "no refusal writes anything");
  adv(w, 2);
  const r = attach(w, good);
  assert.ok(r.ok);
  assert.deepEqual([r.ok, r.stage, r.action], [true, 2, good]);
  assert.equal(attach(w, good).reason, "ALREADY_ATTACHED");
  /* another escalation of another determination cannot take it either */
  const D2 = w.determine({ project: w.P, outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }] });
  const o2 = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: D2, author: V("bob"), viewer: V("bob") });
  assert.ok(o2.ok, "the second escalation opens");
  const both = w.action({ project: w.P, restsOn: [w.D, D2] });
  w.esc.escalationAdvance({ id: o2.id, to: 2, reason: "Go.", author: V("bob"), viewer: V("bob") });
  assert.equal(attach(w, both).ok, true);
  assert.equal(w.esc.escalationAttach({ reason: "This act serves the stage.", id: o2.id, action: both, author: V("bob"), viewer: V("bob") }).reason, "ALREADY_ATTACHED");
  /* stages 3, 4 and 6 take none */
  for (const stage of [3, 4, 6]) {
    const x = seeded();
    toStage(x, stage);
    const a = x.action({ project: x.P, restsOn: [x.D] });
    assert.equal(x.esc.escalationAttach({ reason: "This act serves the stage.", id: x.E, action: a, author: V("bob"), viewer: V("bob") }).reason, "STAGE_TAKES_NO_ACTION", `stage ${stage}`);
  }
  /* the read lists each attached action once, at its stage */
  assert.deepEqual(read(w).actions.map((a) => [a.action, a.stage]), [[good, 2], [both, 2]]);
});

test("R23 escalationAttach refuses an action carrying a premise_override (actions R8) ACTION_PREMISE_OVERRIDDEN, after NO_SUCH_ACTION and before NOT_A_BREACH_ACTION, at every stage, while it has no rests_on leg naming this escalation's determination; nothing is written, and the same action without the override attaches", () => {
  const w = seeded();
  opened(w);
  const row = ESCALATION_CHECKS.ACTION_PREMISE_OVERRIDDEN;
  assert.equal(row.check, "C-116.45");
  /* the override's own case: a breach action resting on no determined breach */
  const bare = w.action({ project: w.P, restsOn: [], override: "The office has not answered; no determination yet." });
  /* with a leg on another determination, or recorded without breach: the override still refuses first */
  const other = w.action({ project: w.P, restsOn: ["CONF-2026-0777-other"], override: "Another matter." });
  const noBreach = w.action({ project: w.P, breach: false, restsOn: [], override: "Not a breach." });
  const plain = w.action({ project: w.P, restsOn: [w.D] });
  const before = w.snapshot();
  /** @param {string} stageName */
  const overridden = (stageName) => {
    for (const a of [bare, other, noBreach]) {
      const r = attach(w, a);
      assert.ok(!r.ok && "premise_override" in r, `${a} at ${stageName}`);
      assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation, r.action],
        [false, "ACTION_PREMISE_OVERRIDDEN", "ACTION_PREMISE_OVERRIDDEN", "C-116.45", row.translation, a], `${a} at ${stageName}`);
      const override = r.premise_override;
      assert.ok(isMap(override) && typeof override.reason === "string");
      assert.equal(override.reason.length > 0, true);
    }
  };
  /* stage 1 takes no action, yet the override is answered before STAGE_TAKES_NO_ACTION and NOT_A_BREACH_ACTION */
  overridden("stage 1");
  /* NO_SUCH_ACTION stays ahead of it: an overridden action the viewer may not see is absent */
  w.actionHidden.add(bare);
  assert.deepEqual(attach(w, bare), noSuchAction(bare));
  w.actionHidden.delete(bare);
  /* the machine and escalation fences stay ahead of it */
  assert.equal(attach(w, bare, { author: MACHINE }).reason, "MACHINE_CANNOT_ATTACH");
  assert.equal(attach(w, bare, { author: V("carol"), viewer: V("carol") }).reason, "NO_SUCH_ESCALATION");
  assert.deepEqual(w.snapshot(), before, "no refusal writes anything");
  /* at an attaching stage (2) it is refused all the same, and the action without the override attaches */
  adv(w, 2);
  overridden("stage 2");
  assert.equal(w.count("escalation_attachments"), 0);
  assert.equal(attach(w, plain).ok, true);
  /* stages 5 and 7 likewise */
  for (const stage of [5, 7]) {
    const x = seeded();
    toStage(x, stage);
    const a = x.action({ project: x.P, restsOn: [], override: "Overridden." });
    assert.equal(x.esc.escalationAttach({ reason: "This act serves the stage.", id: x.E, action: a, author: V("bob"), viewer: V("bob"), purpose: "testimony",
      standards: ["STD-2026-0001-a"] }).reason, "ACTION_PREMISE_OVERRIDDEN", `stage ${stage}`);
  }
});

test("R10 escalationEvaluate refuses in order MACHINE_CANNOT_EVALUATE, NO_SUCH_ESCALATION, NOT_IN_EVALUATION, READING_UNKNOWN, NO_SUCH_RESPONSE, RESPONSE_FOR_NONE, ESCALATION_NO_REASON (R24: 1-2,000 characters); evaluations are append-only and the latest is in force", () => {
  const w = seeded();
  const n = toStage(w, 3);
  assert.ok(n, "the notification action");
  const resp = { action: n, ord: 1 };
  w.correspond(n, "received", "2026-09-10");
  /** @type {Extra} */
  const ok = { reading: "denied", response: resp, reason: "No." };
  assert.equal(evaluate(w, over(ok, { author: MACHINE, id: "ESC-none" })).reason, "MACHINE_CANNOT_EVALUATE");
  assert.equal(evaluate(w, over(ok, { id: "ESC-2026-0999-escalation" })).reason, "NO_SUCH_ESCALATION");
  assert.equal(evaluate(w, over(ok, { author: V("carol"), viewer: V("carol") })).reason, "NO_SUCH_ESCALATION");
  assert.equal(evaluate(w, over(ok, { reading: "nonsense" })).reason, "NOT_IN_EVALUATION", "stage 3");
  adv(w, 4);
  assert.equal(evaluate(w, over(ok, { reading: "nonsense", response: { action: "x", ord: 9 } })).reason, "READING_UNKNOWN");
  assert.equal(evaluate(w, over(ok, { reading: "Denied" })).reason, "READING_UNKNOWN");
  assert.equal(evaluate(w, over(ok, { response: { action: n, ord: 0 } })).reason, "NO_SUCH_RESPONSE", "a sent entry is not a response");
  assert.equal(evaluate(w, over(ok, { response: { action: n, ord: 7 } })).reason, "NO_SUCH_RESPONSE");
  const loose = w.action({ project: w.P, restsOn: [w.D] });
  w.correspond(loose, "received", "2026-09-10");
  assert.equal(evaluate(w, over(ok, { response: { action: loose, ord: 0 } })).reason, "NO_SUCH_RESPONSE", "not an attached action");
  assert.equal(evaluate(w, over(ok, { response: undefined })).reason, "NO_SUCH_RESPONSE", "denied names its response");
  assert.equal(evaluate(w, over(ok, { reading: "none", response: { action: n, ord: 9 } })).reason, "NO_SUCH_RESPONSE");
  assert.equal(evaluate(w, over(ok, { reading: "none" })).reason, "RESPONSE_FOR_NONE");
  assert.equal(evaluate(w, over(ok, { reason: "  " })).reason, "ESCALATION_NO_REASON");
  assert.equal(evaluate(w, over(ok, { reason: "x".repeat(2001) })).reason, "ESCALATION_NO_REASON");
  assert.equal(w.count("escalation_evaluations"), 0);
  const a = evaluate(w, over(ok, { reason: "x".repeat(2000) }));
  assert.ok(a.ok);
  assert.deepEqual([a.ok, a.reading, a.response], [true, "denied", resp]);
  w.clock.now = "2026-09-28T05:00:00Z";
  const b = evaluate(w, { reading: "none", reason: "Nothing came back." });
  assert.equal(b.ok, true);
  w.clock.now = "2026-09-28T06:00:00Z";
  const c = evaluate(w, { reading: "complied", response: resp, reason: "They did it." });
  const evs = read(w).evaluations;
  assert.deepEqual(evs.map((v) => [v.reading, v.author, v.at]), [["denied", V("bob"), "2026-09-28T01:00:00Z"],
    ["none", V("bob"), "2026-09-28T05:00:00Z"], ["complied", V("bob"), "2026-09-28T06:00:00Z"]]);
  const [, second] = evs;
  assert.ok(second);
  assert.equal(second.response, null);
  assert.deepEqual(read(w).proposed, [], "the latest, complied, is in force");
  void c;
});

test("R11 stage 6 is entered from 5 and has no act of its own; its trigger to 4 is a received entry on an attached action recorded after the latest evaluation", () => {
  const w = seeded();
  toStage(w, 6);
  let r = read(w);
  assert.deepEqual([r.stage, r.stage_name], [6, "sustained_attention"]);
  assert.equal(edge(r, 4).met, false);
  /* the reply already evaluated (recorded before the evaluation) does not count */
  assert.ok(w.N, "the notification action is attached");
  const ledger = w.ledgers.get(w.N);
  assert.ok(ledger);
  assert.ok(ledger.some((e) => e.direction === "received"));
  /* a received entry recorded after the latest evaluation, on the stage-5 action */
  assert.ok(w.A5, "the stage-5 action is attached");
  w.correspond(w.A5, "received", "2026-09-29", "2026-09-29T09:00:00Z");
  r = read(w);
  const to4 = met(r, 4);
  assert.deepEqual([to4.met, to4.instant, to4.ids], [true, "2026-09-29T00:00:00Z", [w.A5, `${w.A5}#1`]]);
  w.clock.now = "2026-09-29T10:00:00Z";
  assert.equal(adv(w, 4).ok, true);
  /* back in stage 4, the earlier denial is not this round's evaluation */
  r = read(w);
  assert.equal(r.stage, 4);
  assert.deepEqual(r.proposed, []);
  assert.match(missing(r, 5), /no evaluation since the escalation entered stage 4/);
  /* stage 6 is entered only from 5 */
  const x = seeded();
  toStage(x, 4);
  const e4 = x.esc.escalationEvaluate({ id: x.E, response: { action: x.N, ord: x.R }, reading: "denied", reason: "No.", author: V("bob"), viewer: V("bob") });
  assert.equal(e4.ok, true);
  assert.equal(x.esc.escalationAdvance({ id: x.E, to: 6, reason: "Go.", author: V("bob"), viewer: V("bob") }).reason, "ILLEGAL_STAGE");
});

test("R12 stage 7, entered from 4 or 5: each attachment states one accountability purpose and at least one pursued standard; NOT_ACCOUNTABILITY, NOT_THE_BREACH, COUNTERPARTY_NOT_ELECTED (official_request to an office marked not elected), COUNTERPARTY_NOT_OVERSIGHT (oversight or audit request to one marked not oversight); where the profile says nothing it lands and the read states it undetermined; trigger to 4 as R11's", () => {
  const w = seeded();
  toStage(w, 7);
  assert.equal(read(w).stage_name, "political_accountability");
  /** @param {ProfileOffice} office */
  const act = (office) => w.action({ project: w.P, restsOn: [w.D], counterparty: { state: "named", role: office.role, body: office.body } });
  const std = ["STD-2026-0001-a"];
  /* purposes outside the five, or none */
  for (const purpose of [undefined, "", "policy_advocacy", "candidate_support", "Official_request"])
    assert.equal(attach(w, act(OFFICE.board), { purpose, standards: std }).reason, "NOT_ACCOUNTABILITY", String(purpose));
  /* standards: none, empty, or one the escalation does not pursue (STD-3 is compliant, STD-9 unknown) */
  for (const standards of [undefined, [], ["STD-2026-0003-c"], ["STD-2026-0001-a", "STD-2026-0009-z"]])
    assert.equal(attach(w, act(OFFICE.board), { purpose: "testimony", standards }).reason, "NOT_THE_BREACH", JSON.stringify(standards));
  /* elected: the clerk's office is marked not elected */
  assert.equal(attach(w, act(OFFICE.clerk), { purpose: "official_request", standards: std }).reason, "COUNTERPARTY_NOT_ELECTED");
  /* oversight: the harbour board is marked not an oversight body */
  for (const purpose of ["oversight_request", "audit_request"])
    assert.equal(attach(w, act(OFFICE.harbour), { purpose, standards: std }).reason, "COUNTERPARTY_NOT_OVERSIGHT", purpose);
  assert.equal(w.count("escalation_attachments"), 1, "only the notification action is attached");
  /* each purpose lands where the profile allows it */
  const landed = {
    official_request: act(OFFICE.board), oversight_request: act(OFFICE.examiner), audit_request: act(OFFICE.examiner),
    testimony: act(OFFICE.clerk), enforcing_legislation: act(OFFICE.harbour),
  };
  /** @type {[string, string][]} each purpose, with its action */
  const landing = [["official_request", landed.official_request], ["oversight_request", landed.oversight_request],
    ["audit_request", landed.audit_request], ["testimony", landed.testimony], ["enforcing_legislation", landed.enforcing_legislation]];
  for (const [purpose, a] of landing) {
    const r = attach(w, a, { purpose, standards: ["STD-2026-0002-b", "STD-2026-0002-b"] });
    assert.ok(r.ok, purpose);
    assert.deepEqual([r.ok, r.stage, r.purpose, r.standards], [true, 7, purpose, ["STD-2026-0002-b"]], purpose);
  }
  /* the profile silent: lands, and the read states the election or oversight undetermined */
  const silentElected = act(OFFICE.unlisted);
  const silentOversight = act(OFFICE.board);
  assert.equal(attach(w, silentElected, { purpose: "official_request", standards: std }).ok, true);
  assert.equal(attach(w, silentOversight, { purpose: "audit_request", standards: std }).ok, true);
  const items = read(w).actions;
  /** The attached action `a`, as the read lists it. @param {string} a */
  const itemOf = (a) => {
    const found = items.find((x) => x.action === a);
    assert.ok(found, a);
    return found;
  };
  const election = itemOf(silentElected).election;
  assert.ok(election);
  assert.equal(election.state, "undetermined");
  const oversight = itemOf(silentOversight).oversight;
  assert.ok(oversight);
  assert.equal(oversight.state, "undetermined");
  assert.equal(itemOf(landed.official_request).election, undefined, "an office the profile marks elected is not undetermined");
  assert.equal(itemOf(landed.audit_request).oversight, undefined);
  assert.deepEqual([itemOf(landed.testimony).purpose, itemOf(landed.testimony).standards], ["testimony", ["STD-2026-0002-b"]]);
  /* with no profile active, every election and oversight is undetermined, and nothing is refused on it */
  w.record.setSetting("jurisdiction_profiles", [], "test");
  const none = act(OFFICE.clerk);
  assert.equal(attach(w, none, { purpose: "official_request", standards: std }).ok, true);
  const unprofiled = read(w).actions.find((x) => x.action === none);
  assert.ok(unprofiled && unprofiled.election);
  assert.equal(unprofiled.election.state, "undetermined");
  /* trigger to 4: a received entry recorded after the latest evaluation */
  assert.equal(edge(read(w), 4).met, false);
  w.correspond(landed.testimony, "received", "2026-10-02", "2026-10-02T12:00:00Z");
  const r = read(w);
  assert.deepEqual([edge(r, 4).met, edge(r, 4).ids], [true, [landed.testimony, `${landed.testimony}#0`]]);
  /* entered from 5 too */
  const x = seeded();
  toStage(x, 5);
  assert.equal(x.esc.escalationAdvance({ id: x.E, to: 7, reason: "Go.", author: V("bob"), viewer: V("bob") }).ok, true);
});

test("R13 escalationAdvance refuses MACHINE_CANNOT_ADVANCE, NO_SUCH_ESCALATION, NOT_OPEN, ESCALATION_NO_REASON (R24), ILLEGAL_STAGE (with the legal ones), TRIGGER_NOT_MET (naming what is missing), else appends {from, to, reason, author, at, trigger ids}; escalationDecline records a member's choice not to advance with the same refusals and EDGE_NOT_PROPOSED in place of TRIGGER_NOT_MET, and the proposal stays with its age and the declines", () => {
  const w = seeded();
  opened(w);
  const ok = { to: 2, reason: "The office is named." };
  assert.equal(adv(w, 2, { author: MACHINE, id: "ESC-none" }).reason, "MACHINE_CANNOT_ADVANCE");
  assert.equal(adv(w, 2, { id: "ESC-2026-0999-escalation" }).reason, "NO_SUCH_ESCALATION");
  assert.equal(adv(w, 2, { author: V("carol"), viewer: V("carol") }).reason, "NO_SUCH_ESCALATION");
  w.esc.escalationSuspend({ id: w.E, reason: "Hold.", author: V("bob"), viewer: V("bob") });
  const no = adv(w, 9, { reason: "" });
  assert.ok(!no.ok);
  assert.deepEqual([no.reason, no.state], ["NOT_OPEN", "suspended"]);
  w.esc.escalationResume({ id: w.E, author: V("bob"), viewer: V("bob") });
  assert.equal(adv(w, 9, { reason: " " }).reason, "ESCALATION_NO_REASON");
  assert.equal(adv(w, 9, { reason: "x".repeat(2001) }).reason, "ESCALATION_NO_REASON");
  for (const to of [3, 7, 1, 9, "clock", null]) {
    const r = adv(w, to, { reason: "Why." });
    assert.ok(!r.ok, String(to));
    assert.deepEqual([r.reason, r.legal], ["ILLEGAL_STAGE", [2]], String(to));
  }
  /* the trigger unmet: the actor names no office */
  const D2 = w.determine({ project: w.P, actor: { role: "", body: "" }, outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }] });
  const o2 = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: D2, author: V("bob"), viewer: V("bob") });
  assert.ok(o2.ok, "the second escalation opens");
  const tn = w.esc.escalationAdvance({ id: o2.id, to: 2, reason: "Go.", author: V("bob"), viewer: V("bob") });
  assert.equal(tn.reason, "TRIGGER_NOT_MET");
  assert.ok("missing" in tn && typeof tn.missing === "string");
  assert.match(tn.missing, /names no office/);
  const td = w.esc.escalationDecline({ id: o2.id, to: 2, reason: "Not now.", author: V("bob"), viewer: V("bob") });
  assert.ok(!td.ok);
  assert.deepEqual([td.reason, td.code, td.check], ["EDGE_NOT_PROPOSED", "EDGE_NOT_PROPOSED", "C-116.30"]);
  /* decline: same refusals */
  /** @param {Extra} extra */
  const dec = (extra) => w.esc.escalationDecline(over({ id: w.E, to: 2, reason: "Not yet.", author: V("alice"), viewer: V("alice") }, extra));
  assert.equal(dec({ author: MACHINE, id: "ESC-none" }).reason, "MACHINE_CANNOT_DECLINE");
  assert.equal(dec({ id: "ESC-2026-0999-escalation" }).reason, "NO_SUCH_ESCALATION");
  assert.equal(dec({ reason: "" }).reason, "ESCALATION_NO_REASON");
  assert.equal(dec({ to: 4 }).reason, "ILLEGAL_STAGE");
  /* a decline, twice, by different members: the proposal stays, with its age and the declines */
  w.clock.now = "2026-09-28T04:00:00Z";
  assert.equal(dec({}).ok, true);
  w.clock.now = "2026-09-28T05:00:00Z";
  assert.equal(dec({ author: V("bob"), viewer: V("bob"), reason: "Still not." }).ok, true);
  const r = read(w, ms("2026-09-28T06:00:00Z"));
  assert.equal(r.proposed.length, 1);
  const [proposal] = r.proposed;
  assert.ok(proposal);
  assert.deepEqual(proposal.declines.map((d) => [d.from, d.to, d.reason, d.author, d.at]),
    [[1, 2, "Not yet.", V("alice"), "2026-09-28T04:00:00Z"], [1, 2, "Still not.", V("bob"), "2026-09-28T05:00:00Z"]]);
  assert.ok(proposal.age_ms > 0);
  assert.equal(r.stage, 1, "a decline moves nothing");
  /* the advance */
  w.clock.now = "2026-09-28T07:00:00Z";
  const a = adv(w, 2, { reason: ok.reason });
  assert.ok(a.ok);
  assert.deepEqual([a.ok, a.from, a.to, a.reason, a.author, a.at], [true, 1, 2, ok.reason, V("bob"), "2026-09-28T07:00:00Z"]);
  assert.deepEqual(a.trigger.ids, [w.D]);
  const h = read(w).history.find((x) => x.kind === "advance");
  assert.ok(h && h.trigger);
  assert.deepEqual([h.from, h.to, h.reason, h.author, h.at, h.trigger.ids], [1, 2, ok.reason, V("bob"), "2026-09-28T07:00:00Z", [w.D]]);
  /* a stage name is accepted as the edge's target */
  const n = w.action({ project: w.P, restsOn: [w.D] });
  attach(w, n);
  w.correspond(n, "sent", "2026-09-02");
  const clocked = adv(w, "clock");
  assert.ok(clocked.ok);
  assert.equal(clocked.to, 3);
});

test("R13 compatibility (N462): an advance recorded before R7's id, naming its evaluation <id>/evaluation/<seq> by the log's number, is read back naming that evaluation <id>/evaluation#<n>; an old-form id naming no evaluation is left as recorded; the recorded entry is not edited (R18)", () => {
  const w = seeded();
  toStage(w, 7);
  assert.ok(w.E, "the escalation is open");
  /* a second round: a reply on a stage-7 act re-enters evaluation, a second evaluation, and 4→5 */
  const t = w.action({ project: w.P, restsOn: [w.D], counterparty: { state: "named", role: OFFICE.clerk.role, body: OFFICE.clerk.body } });
  assert.equal(attach(w, t, { purpose: "testimony", standards: ["STD-2026-0001-a"] }).ok, true);
  w.correspond(t, "received", "2026-10-02", "2026-10-02T12:00:00Z");
  w.clock.now = "2026-10-03T00:00:00Z";
  assert.equal(adv(w, 4).ok, true);
  assert.equal(evaluate(w, { reading: "denied", response: { action: t, ord: 0 } }).ok, true);
  assert.equal(adv(w, 5).ok, true);
  const h = read(w).history;
  const evs = h.filter((x) => x.kind === "evaluate").map((x) => x.seq);
  /** The trigger the advance from 4 to `stage` records, as `x`'s history shows it.
   *  @param {{readonly history: readonly HistoryShown[]}} x @param {number} stage */
  const to = (x, stage) => {
    const found = x.history.find((y) => y.kind === "advance" && y.from === 4 && y.to === stage);
    assert.ok(found && found.trigger, `the advance from 4 to ${stage} and its trigger`);
    return found.trigger;
  };
  /** The trigger the latest entry of a history records. @param {readonly HistoryShown[]} history */
  const lastTrigger = (history) => {
    const latest = history.at(-1);
    assert.ok(latest && latest.trigger, "the latest entry and its trigger");
    return latest.trigger;
  };
  assert.deepEqual([to({ history: h }, 7).ids, lastTrigger(h).ids], [[`${w.E}/evaluation#1`], [`${w.E}/evaluation#2`]]);
  /* the document as the code before N462 recorded it: each advance naming its evaluation by the log's number, and
     ids in the old form that name no evaluation of this escalation (a log number that is an advance, one past the
     log's end, another escalation's) */
  const stray = [`${w.E}/evaluation/2`, `${w.E}/evaluation/999`, `ESC-2026-0999-escalation/evaluation/${evs[0]}`];
  /** @param {string} x */
  const q = (x) => JSON.stringify(x);
  const now = w.text(w.E);
  assert.ok(now !== null, "its document is held");
  const text = now.replace(q(`${w.E}/evaluation#1`), [`${w.E}/evaluation/${evs[0]}`, ...stray].map(q).join(","))
                  .replace(q(`${w.E}/evaluation#2`), q(`${w.E}/evaluation/${evs[1]}`));
  assert.notEqual(text, now);
  assert.ok(!text.includes("/evaluation#"), "no id in R7's form is left in the recorded log");
  const head = w.record.head(w.E);
  assert.ok(head, "the escalation is held");
  const rep = w.promotion.promote({ bundleId: w.E, base: head.bundleSha, snapKey: "20261003T010000Z_0000eeee", author: V("bob"),
                                    replay: true, files: [{ path: "bundle.md", text }], meta: {} });
  assert.equal(rep.ok, true, JSON.stringify(rep).slice(0, 300));
  const back = read(w);
  assert.deepEqual(to(back, 7).ids, [`${w.E}/evaluation#1`, ...stray], "the old form answered in R7's; the rest as recorded");
  assert.deepEqual(lastTrigger(back.history).ids, [`${w.E}/evaluation#2`]);
  /* every other field of the entries, and the evaluations, stand as recorded */
  /** @param {{readonly history: readonly HistoryShown[]}} x */
  const bare = (x) => x.history.map(({ trigger, ...rest }) => rest);
  assert.deepEqual(bare(back), bare({ history: h }));
  /* the recorded entry is not edited: the document holds the old form still, and a read writes nothing */
  const snap = w.snapshot();
  read(w);
  assert.equal(w.text(w.E), text);
  const kept = w.text(w.E);
  assert.ok(kept !== null);
  assert.ok(kept.includes(q(`${w.E}/evaluation/${evs[0]}`)));
  assert.deepEqual(w.snapshot(), snap);
  /* an act after it appends to the log as recorded (R18), and reads the old entries the same way */
  w.clock.now = "2026-10-04T00:00:00Z";
  assert.equal(w.esc.escalationSuspend({ id: w.E, reason: "Hold.", author: V("bob"), viewer: V("bob") }).ok, true);
  /** @param {string} x */
  const log = (x) => x.slice(x.indexOf("## Escalation Log"), x.indexOf("## Session Log")).trimEnd();
  const appended = w.text(w.E);
  assert.ok(appended !== null);
  assert.ok(log(appended).startsWith(log(text)), "the log recorded in the old form is kept, byte for byte");
  assert.deepEqual(to(read(w), 7).ids, [`${w.E}/evaluation#1`, ...stray]);
});
