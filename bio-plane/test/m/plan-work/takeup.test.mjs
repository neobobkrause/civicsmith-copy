/* plan-work R11, R13: taking up an item herself; a matter's adopted promise-duties. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, code, by, V, MACHINE, ms } from "./fixture.mjs";
import { noSuchPlan, ACTION_PLAN_CHECKS } from "../../../src/action-plans/index.mjs";
import { PLAN_WORK_CHECKS } from "../../../src/plan-work/index.mjs";
import { INTERNAL as DUTIES_INTERNAL } from "../../../src/duties/index.mjs";
import { escalationRead } from "../escalation/fixtures.mjs";
import { transitionsUnknownDuty } from "../duties/fixtures.mjs";
/** @import { PlanWork, DutiesArgs, TakeUpArgs, Fields } from "../../../src/plan-work/index.mjs" */
/** @import { Started, PlanWorkWorld } from "./fixture.mjs" */

/** A matter's promise-duties; a refusal fails the test (its duties were read). @param {PlanWork} pw @param {DutiesArgs} a */
const dutiesOf = (pw, a) => { const r = pw.matterPromiseDuties(a); if (!("all_met" in r)) assert.fail(`refused: ${JSON.stringify(r)}`); return r; };
/** Why the duties could not all be read, none where the answer says nothing. @template {object} R @param {R} r */
const undeterminedOf = (r) => ("undetermined" in r ? r.undetermined : undefined);
/** Why met_at is null, none where the answer gives none. @template {object} R @param {R} r */
const metAtWhyOf = (r) => ("met_at_why" in r ? r.met_at_why : undefined);
/** Why met_at is null; an answer that gives no why fails the test (its why was read). @template {object} R @param {R} r @returns {string} */
const whyOf = (r) => {
  if (!("met_at_why" in r) || typeof r.met_at_why !== "string") assert.fail(`no why: ${JSON.stringify(r)}`);
  return r.met_at_why;
};

/* duties R14 answers a read for a duty it does not hold as no transitions, never a refusal */
const unknownDuty = transitionsUnknownDuty().read;

function setup() {
  const refused = escalationRead().unknownAnswer;
  /* plan-work's own escalation stand-in, handed through the fixture's `deps`: `escalationsFor` is the world's own (read
     once the world is built), `escalationRead` the one escalation proposing stage 4, else escalation's real refusal */
  /** @type {PlanWorkWorld | null} */
  let built = null;
  const escalation = {
    escalationsFor: (/** @type {{determination: string, viewer?: string | null}} */ a) =>
      (built ? built.stand.escalation.escalationsFor(a) : assert.fail("escalations asked before the world was built")),
    escalationRead: (/** @type {{id: string, viewer?: string | null}} */ { id, viewer }) => (viewer === V("dave") || id !== "ESC-2026-0001-e" ? refused
      : { ok: true, id, stage: 3, history: [], proposed: [{ from: 3, to: 4, ids: [], instant: "2026-10-20T00:00:00Z" }] }),
  };
  const w = built = world({ deps: { escalation } });
  const s = w.started({ subjects: [w.S1], dates: [{ date: "2026-11-01", basis: "statute" }] });
  w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "Main",
    phases: [{ id: "ask", name: "Ask", options: [s.option], starts: "plan_start", checkpoint: { after_days: 10 } }], ...by("bob") });
  /* on the project: an action started from a plan carries no project, so a hold on it is seen by every member (J2 (a)) */
  const h = w.holds.actionHold({ project: w.P, hold: "in_place", reason: "a letter from their lawyer", author: V("bob"), viewer: V("bob") });
  assert.equal(h.ok, true, JSON.stringify(h));
  return { w, s };
}
/** Each kind of item there is to take up on the world's plan, by its kind (the world's kind left unstated, as the
 *  fixture hands it back). @param {Started} s
 *  @returns {{readonly [kind: string]: Fields}} */
const ITEMS = (w, s) => ({
  clock: { kind: "clock", action: s.action, entry: 0 },
  checkpoint: { kind: "checkpoint", plan: w.PL, scenario: 1, phase: "ask" },
  escalation_stage: { kind: "escalation_stage", escalation: "ESC-2026-0001-e", stage: 4 },
  hold: { kind: "hold", project: w.P },
});

test("R11: itemTakeUp: a member who can see a clock entry, a checkpoint, a proposed escalation stage or a hold routes its to-dos to herself; a take-up by the member herself lands", () => {
  const { w, s } = setup();
  for (const [k, item] of Object.entries(ITEMS(w, s))) {
    const r = w.pw.itemTakeUp({ item, author: V("alice"), viewer: V("alice") });
    assert.equal(r.ok, true, `${k}: ${JSON.stringify(r)}`);
    assert.deepEqual([r.item.kind, r.by], [k, V("alice")]);
  }
  /* control: `for` naming herself lands */
  assert.equal(w.pw.itemTakeUp({ item: ITEMS(w, s).clock, for: V("alice"), author: V("alice"), viewer: V("alice") }).ok, true);
  const l = w.pw.takeUpsFor({});
  assert.deepEqual(l.items.map((x) => [x.item.kind, x.member]),
    [["clock", V("alice")], ["checkpoint", V("alice")], ["escalation_stage", V("alice")], ["hold", V("alice")], ["clock", V("alice")]]);
  assert.equal(l.truncated, false); assert.equal(l.cursor, null);
});

test("R11: refusals: MACHINE_CANNOT_PLAN; NO_SUCH_ITEM, absent and invisible alike; OPTION_KEY_REFUSED for any `for` naming another member", () => {
  const { w, s } = setup();
  const items = ITEMS(w, s);
  const m = w.pw.itemTakeUp({ item: items.clock, author: MACHINE, viewer: V("alice") });
  assert.equal(code(m), "MACHINE_CANNOT_PLAN"); assert.equal(m.check, ACTION_PLAN_CHECKS.MACHINE_CANNOT_PLAN.check);
  const absent = [{ kind: "clock", action: s.action, entry: 7 }, { kind: "clock", action: "ACTN-2026-0999", entry: 0 },
    { kind: "checkpoint", plan: w.PL, scenario: 1, phase: "none" }, { kind: "checkpoint", plan: w.PL, scenario: 9, phase: "ask" },
    { kind: "escalation_stage", escalation: "ESC-2026-0001-e", stage: 6 }, { kind: "hold", target: "ACTN-2026-0999" }, { kind: "hold", project: w.Q },
    { kind: "assignment" }, null, "clock"];
  for (const item of absent) {
    const r = w.pw.itemTakeUp({ item, author: V("alice"), viewer: V("alice") });
    assert.equal(code(r), "NO_SUCH_ITEM", JSON.stringify(item)); assert.equal(r.check, PLAN_WORK_CHECKS.NO_SUCH_ITEM.check);
  }
  /* invisible alike: dave sees none of P's items, answered exactly as an absent one */
  w.hide(V("dave"), s.action);
  const absentAnswer = w.pw.itemTakeUp({ item: absent[1], author: V("dave"), viewer: V("dave") });
  for (const item of Object.values(items)) assert.deepEqual(w.pw.itemTakeUp({ item, author: V("dave"), viewer: V("dave") }), absentAnswer);
  /* NO_SUCH_ITEM is asked before the key */
  assert.equal(code(w.pw.itemTakeUp({ item: absent[1], for: V("bob"), author: V("alice"), viewer: V("alice") })), "NO_SUCH_ITEM");
  /** @type {ReadonlyArray<TakeUpArgs>} */
  const keyed = [{ for: V("bob") }, { for: "bob" }, { assignee: V("bob") }];
  /** @type {TakeUpArgs} */
  const asked = { item: items.clock, author: V("alice"), viewer: V("alice") };
  for (const extra of keyed) {
    const r = w.pw.itemTakeUp({ ...asked, ...extra });
    assert.equal(code(r), "OPTION_KEY_REFUSED", JSON.stringify(extra));
  }
  assert.equal(w.count("pw_takeups"), 0, "nothing was written");
});

test("R11: takeUpsFor pages after a cursor and, for a viewer, lists only items she may still see", () => {
  const { w, s } = setup();
  const items = ITEMS(w, s);
  for (let i = 0; i < 3; i++) w.pw.itemTakeUp({ item: items.clock, author: V("bob"), viewer: V("bob") });
  w.pw.itemTakeUp({ item: items.hold, author: V("alice"), viewer: V("alice") });
  const p1 = w.pw.takeUpsFor({ limit: 2 });
  assert.deepEqual([p1.items.length, p1.truncated, p1.cursor], [2, true, 2]);
  const p2 = w.pw.takeUpsFor({ after: p1.cursor, limit: 2 });
  assert.deepEqual(p2.items.map((x) => x.take_up), [3, 4]);
  w.hide(V("dave"), s.action);
  assert.deepEqual(w.pw.takeUpsFor({ viewer: V("dave") }).items, []);
});

/** The key of the world's matter S1 (the world's kind left unstated, as the fixture hands it back). */
const KEY = (w) => `outcome:${w.D}#STD-2026-0001-a`;

test("R13: matterPromiseDuties reads the adopted duties arising in the captures of the received entries of the plan's actions serving the matter, with all_met and partial", () => {
  const { w, s } = setup();
  w.correspond(s.action, "sent");
  /* two replies held as captures, and one held as a member's account (no capture to read) */
  const SHA = w.capture("We will repair the lights by May."), SHA2 = w.capture("And publish the schedule.");
  w.correspond(s.action, "received", "2026-10-03", { artifactSha: SHA });
  w.correspond(s.action, "received", "2026-10-04", { artifactSha: SHA2 });
  w.correspond(s.action, "received", "2026-10-04");
  /* another matter's action: its capture is not read for S1 */
  const t = w.started({ subjects: [w.S3], summary: "Other" });
  w.correspond(t.action, "received", "2026-10-05", { artifactSha: w.capture("Another matter's reply.") });
  w.dutiesAnswer = ({ captures }) => ({ ok: true, captures, duties: [{ duty_id: "DUT-1", arising_in: SHA, occurrences: [{ state: "met" }] }],
                                        all_met: true, partial: true });
  const r = dutiesOf(w.pw, { plan: w.PL, matter: w.S1, nowMs: ms("2026-10-10T00:00:00Z"), viewer: V("bob") });
  assert.deepEqual(w.dutyCalls.at(-1), { captures: [SHA, SHA2], asOf: "2026-10-10T00:00:00Z", viewer: V("bob") });
  assert.deepEqual([r.all_met, r.partial, r.duties.map((/** @type {*} a duty as duties' stand-in answers it */ d) => d.duty_id)], [true, true, ["DUT-1"]]);
  /* the module's own read (no viewer) is duties' internal reader */
  w.pw.matterPromiseDuties({ plan: w.PL, matter: KEY(w) });
  assert.equal(w.dutyCalls.at(-1).viewer, DUTIES_INTERNAL);
  /* MATTER_NOT_OF_PLAN, and the plan's own answer for one the viewer may not see */
  assert.equal(code(w.pw.matterPromiseDuties({ plan: w.PL, matter: w.S2, viewer: V("bob") })), "MATTER_NOT_OF_PLAN");
  assert.deepEqual(w.pw.matterPromiseDuties({ plan: w.PL, matter: w.S1, viewer: V("dave") }), noSuchPlan(w.PL));
});

test("R13: control: a matter with no promise answers all_met false with no duties; a failing read never throws", () => {
  const { w, s } = setup();
  w.correspond(s.action, "received", "2026-10-03");
  const r = dutiesOf(w.pw, { plan: w.PL, matter: w.S1, viewer: V("bob") });
  assert.deepEqual([r.ok, r.all_met, r.duties, r.partial], [true, false, [], false]);
  assert.equal(w.dutyCalls.length, 0, "no capture, nothing asked");
  w.correspond(s.action, "received", "2026-10-04", { artifactSha: w.capture("A promise.") });
  w.dutiesAnswer = () => { throw new Error("down"); };
  const bad = dutiesOf(w.pw, { plan: w.PL, matter: w.S1, viewer: V("bob") });
  assert.deepEqual([bad.ok, bad.all_met, bad.duties], [true, false, []]);
  assert.ok(undeterminedOf(bad));
  const rows = w.snapshot();
  w.dutiesAnswer = null;
  w.pw.matterPromiseDuties({ plan: w.PL, matter: w.S1, viewer: V("bob") });
  assert.deepEqual(w.snapshot(), rows, "writes nothing");
});

/* R15's world: two adopted duties arising in the matter's captures, each with one occurrence, all read met. */
function promised() {
  const { w, s } = setup();
  w.correspond(s.action, "sent");
  const SHA = w.capture("We will repair the lights by May."), SHA2 = w.capture("And publish the schedule.");
  w.correspond(s.action, "received", "2026-10-03", { artifactSha: SHA });
  w.correspond(s.action, "received", "2026-10-04", { artifactSha: SHA2 });
  const state = { "DUT-1": "met", "DUT-2": "met_late" };
  w.dutiesAnswer = ({ captures }) => {
    /** @type {ReadonlyArray<readonly ["DUT-1" | "DUT-2", string]>} each duty and the capture it arises in */
    const arising = [["DUT-1", SHA], ["DUT-2", SHA2]];
    const duties = arising.map(/** @returns {{duty_id: string, arising_in: string, occurrences: [{key: string, state: string}]}} */ ([id, cap]) =>
      ({ duty_id: id, arising_in: cap, occurrences: [{ key: `OCC-${id}`, state: state[id] }] }));
    return { ok: true, captures, duties, all_met: duties.every((d) => ["met", "met_late"].includes(d.occurrences[0].state)) };
  };
  const t = (/** @type {string} */ id, /** @type {string} */ st, /** @type {string} */ asOf) => ({ duty_id: id, occurrence_key: `OCC-${id}`, state: st, as_of: asOf, at: asOf, cause: "derived", evidence: null, by: null });
  w.transitions = [t("DUT-1", "pending", "2026-10-03T00:00:00Z"), t("DUT-1", "met", "2026-10-05T09:00:00Z"),
                   t("DUT-2", "pending", "2026-10-04T00:00:00Z"), t("DUT-2", "met_late", "2026-10-08T17:30:00Z")];
  return { w, s, state, t, read: (viewer = V("bob")) => dutiesOf(w.pw, { plan: w.PL, matter: w.S1, nowMs: ms("2026-10-10T00:00:00Z"), viewer }) };
}

test("R15: matterPromiseDuties answers met_at, the instant the last of the matter's duties was read met, from duties' recorded readings", () => {
  const { w, read } = promised();
  const r = read();
  assert.deepEqual([r.all_met, r.met_at], [true, "2026-10-08T17:30:00Z"], "two duties met on different days: the later instant (a promise kept late is kept)");
  /* read through duties' recorded readings, per occurrence, at the reader's sight */
  assert.deepEqual(w.transitionCalls.slice(-2), [{ dutyId: "DUT-1", occurrenceKey: "OCC-DUT-1", viewer: V("bob") },
                                                 { dutyId: "DUT-2", occurrenceKey: "OCC-DUT-2", viewer: V("bob") }]);
  /* the module's own read (following's, with no member's sight) is duties' internal reader, and answers the same */
  const own = dutiesOf(w.pw, { plan: w.PL, matter: w.S1, nowMs: ms("2026-10-10T00:00:00Z") });
  assert.equal(own.met_at, "2026-10-08T17:30:00Z"); assert.equal(w.transitionCalls.at(-1).viewer, DUTIES_INTERNAL);
  /* a duty read met, then not, then met again: the instant is the start of the reading that stands */
  if (!w.transitions) assert.fail("the readings are set");
  w.transitions.push({ ...w.transitions[3], state: "overdue", as_of: "2026-10-09T00:00:00Z" },
                     { ...w.transitions[3], state: "met_late", as_of: "2026-10-09T12:00:00Z" },
                     { ...w.transitions[3], state: "met_late", as_of: "2026-10-09T18:00:00Z" });
  assert.equal(read().met_at, "2026-10-09T12:00:00Z");
});

test("R15: control: with one duty unmet, met_at is null; a met reading not yet recorded is null with why, never guessed", () => {
  const { w, state, read } = promised();
  state["DUT-2"] = "pending";
  const r = read();
  assert.deepEqual([r.all_met, r.met_at], [false, null]);
  assert.equal(w.transitionCalls.length, 0, "not all met: no reading is asked");
  /* all derived met, but duties has recorded no met reading for one occurrence yet */
  state["DUT-2"] = "met";
  if (!w.transitions) assert.fail("the readings are set");
  w.transitions = w.transitions.filter((x) => !(x.duty_id === "DUT-2" && x.state !== "pending"));
  const u = read();
  assert.deepEqual([u.all_met, u.met_at], [true, null]); assert.match(whyOf(u), /DUT-2/);
  /* the readings cannot be read: null with why, never a throw */
  w.transitionsAnswer = () => { throw new Error("down"); };
  const f = read();
  assert.deepEqual([f.ok, f.all_met, f.met_at], [true, true, null]); assert.ok(metAtWhyOf(f));
  w.transitionsAnswer = () => unknownDuty;
  assert.equal(read().met_at, null);
  /* a matter with no promise answers met_at null */
  const { w: w2, s: s2 } = setup();
  w2.correspond(s2.action, "received", "2026-10-03");
  assert.equal(dutiesOf(w2.pw, { plan: w2.PL, matter: w2.S1, viewer: V("bob") }).met_at, null);
  const rows = w.snapshot();
  w.transitionsAnswer = null;
  read();
  assert.deepEqual(w.snapshot(), rows, "writes nothing");
});

test("R17: matterPromiseDuties takes nowMs, the instant the duties are read as of; this module's clock when absent", () => {
  const { w, read } = promised();
  read();
  assert.equal(w.dutyCalls.at(-1).asOf, "2026-10-10T00:00:00Z", "nowMs is duties' asOf");
  w.clock.now = "2026-10-11T08:30:00Z";
  w.pw.matterPromiseDuties({ plan: w.PL, matter: w.S1, viewer: V("bob") });
  assert.equal(w.dutyCalls.at(-1).asOf, "2026-10-11T08:30:00Z", "absent: the module's clock");
});

test("R17: met_at is the as_of of the first reading of the unbroken met run that ends each occurrence's recorded transitions, the latest of those; never an instant of the derivation", () => {
  const { w, t, read } = promised();
  /* control: read overdue, then met, then met again: the first met reading's as_of */
  w.transitions = [t("DUT-1", "overdue", "2026-10-03T00:00:00Z"), t("DUT-1", "met", "2026-10-04T10:00:00Z"), t("DUT-1", "met", "2026-10-06T10:00:00Z"),
                   t("DUT-2", "met_late", "2026-10-02T00:00:00Z")];
  const r = read();
  assert.deepEqual([r.all_met, r.met_at], [true, "2026-10-04T10:00:00Z"]);
  assert.equal("met_at_why" in r, false, "no why when met_at is an instant");
  /* a run broken and begun again: its new start */
  w.transitions.push(t("DUT-2", "overdue", "2026-10-05T00:00:00Z"), t("DUT-2", "met_late", "2026-10-07T00:00:00Z"));
  assert.equal(read().met_at, "2026-10-07T00:00:00Z");
  /* never the derivation's instant: the occurrences duties derives carry other instants, and none is answered */
  const derived = w.dutiesAnswer;
  if (!derived) assert.fail("duties' answer is set");
  w.dutiesAnswer = (a) => { const x = derived(a); x.duties.forEach((/** @type {*} a duty as the stand-in answers it */ d) => d.occurrences.forEach((/** @type {*} its occurrence */ o) => { o.as_of = "2026-10-10T00:00:00Z"; o.met_at = "2026-10-09T00:00:00Z"; })); return x; };
  assert.equal(read().met_at, "2026-10-07T00:00:00Z");
});

test("R17: when all_met holds but met_at cannot be stated, met_at is null with met_at_why; met_at_why is absent when all_met is false", () => {
  const { w, t, state, read } = promised();
  /* control: an occurrence whose last reading is overdue (derived met since, not yet recorded) answers null with its why */
  w.transitions = [t("DUT-1", "met", "2026-10-04T10:00:00Z"), t("DUT-2", "met_late", "2026-10-05T00:00:00Z"), t("DUT-2", "overdue", "2026-10-06T00:00:00Z")];
  const r = read();
  assert.deepEqual([r.ok, r.all_met, r.met_at], [true, true, null]);
  assert.equal(typeof metAtWhyOf(r), "string"); assert.match(whyOf(r), /DUT-2/);
  /* readings that cannot be read: null with why */
  w.transitionsAnswer = () => unknownDuty;
  const u = read();
  assert.deepEqual([u.met_at, typeof metAtWhyOf(u)], [null, "string"]);
  w.transitionsAnswer = null;
  /* all_met false: met_at null and no why */
  state["DUT-1"] = "pending";
  const f = read();
  assert.deepEqual([f.all_met, f.met_at, "met_at_why" in f], [false, null, false]);
  /* a matter with no promise: all_met false, no why */
  const { w: w2, s: s2 } = setup();
  w2.correspond(s2.action, "received", "2026-10-03");
  assert.equal("met_at_why" in w2.pw.matterPromiseDuties({ plan: w2.PL, matter: w2.S1, viewer: V("bob") }), false);
});
