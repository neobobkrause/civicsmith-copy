/* escalation: ending (R14), suspending and resuming (R15), what monitoring and queue-producers read (R16), and a
   determination's escalations for action-plans (R22). */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, toStage, V, MACHINE, ms } from "./fixture.mjs";
import { noSuchDetermination } from "../../../src/conformance/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { OpenableWorld, HeldDetermination } from "./fixture.mjs" */
/** @import { DueArgs, DueAnswer, ReadArgs, EscalationReadAnswer, StandardCompliance } from "../../../src/escalation/index.mjs" */

/* A refusal escalation's end answers, read for members its stated kind states beside promotion's open `StepRefusal`, so
   that no read of them narrows; its kind left unstated until promotion states its step refusal (ARCH, PR 2039: a
   conversion leaves unstated what a provider cannot yet take). */
/** @param v */
const unstated = (v) => v;

/** bob's end of the world's escalation, the caller's id, author or viewer in place of the usual where given.
 *  @param {OpenableWorld} w @param {{ id?: string, author?: string, viewer?: string }} [given] */
const end = (w, { id = w.E, author = V("bob"), viewer = V("bob") } = {}) => w.esc.escalationEnd({ id, author, viewer });
/** The act of the world's determination. @param {{ readonly determinations: Map<string, HeldDetermination>, readonly D: string }} w */
const actOf = (w) => { const d = w.determinations.get(w.D); assert.ok(d); return d.act.id; };
/** The reason a refusal names; an answer that names none fails the test. @param {object} r */
const reasonOf = (r) => { assert.ok("reason" in r, JSON.stringify(r).slice(0, 300)); return r.reason; };
/** escalationsDue as `q` asks it; a refusal fails the test. @param {OpenableWorld} w @param {DueArgs} q @returns {DueAnswer} */
const dueOf = (w, q) => { const r = w.esc.escalationsDue(q); assert.ok(r.ok, JSON.stringify(r).slice(0, 300)); return r; };
/** escalationRead as `q` asks it; a refusal fails the test. @param {OpenableWorld} w @param {ReadArgs} q @returns {EscalationReadAnswer} */
const readOf = (w, q) => { const r = w.esc.escalationRead(q); assert.ok(r.ok, JSON.stringify(r).slice(0, 300)); return r; };
/** A table's rows in a snapshot of this module's own tables (the fixture's `snapshot`, each table its rows as JSON),
 *  decoded where they are read back. @param {{ readonly [table: string]: string }} snap @param {string} table */
const rowsOf = (snap, table) => {
  const json = snap[table];
  assert.ok(json !== undefined, table);
  return /** @type {{ readonly escalation_id?: unknown }[]} the rows of this module's own table, as the snapshot wrote them */ (JSON.parse(json));
};
const bothCompliant = [{ standard: "STD-2026-0001-a", outcome: "compliant" }, { standard: "STD-2026-0002-b", outcome: "compliant" }];

test("R14 escalationEnd refuses MACHINE_CANNOT_END, NO_SUCH_ESCALATION, COMPLIANCE_NOT_RESTORED (naming the ids) unless every pursued standard has a live compliant determination of the same act recorded after it opened, CONSEQUENCES_NOT_ADDRESSED or CONSEQUENCES_UNDETERMINED unless consequences.addressed for its determination, superseded or not, is addressed; otherwise ended with who and when, never reopened", () => {
  const w = seeded();
  w.clock.now = "2026-09-20T00:00:00Z";
  opened(w);
  assert.equal(reasonOf(end(w, { author: MACHINE, id: "ESC-none" })), "MACHINE_CANNOT_END");
  assert.equal(reasonOf(end(w, { author: "" })), "MACHINE_CANNOT_END");
  assert.equal(reasonOf(end(w, { id: "ESC-2026-0999-escalation" })), "NO_SUCH_ESCALATION");
  assert.equal(reasonOf(end(w, { author: V("carol"), viewer: V("carol") })), "NO_SUCH_ESCALATION");
  /* consequences addressed, compliance failing alone, each way */
  w.addressedBy.set(w.D, { state: "addressed", parts: [{ id: "CONS-2026-0001-p" }] });
  const refusedCompliance = () => { const r = end(w); assert.equal(reasonOf(r), "COMPLIANCE_NOT_RESTORED"); return r; };
  const neither = unstated(refusedCompliance());
  assert.deepEqual(neither.standards.map((/** @type {StandardCompliance} */ s) => [s.standard, s.met]), [["STD-2026-0001-a", false], ["STD-2026-0002-b", false]]);
  /* recorded before the escalation opened */
  w.determine({ project: w.P, act: actOf(w), outcomes: bothCompliant, at: "2026-09-19T00:00:00Z" });
  refusedCompliance();
  /* another act */
  w.determine({ project: w.P, act: "ACT-2026-0777", outcomes: bothCompliant, at: "2026-09-21T00:00:00Z" });
  refusedCompliance();
  /* superseded */
  const sup = w.determine({ project: w.P, act: actOf(w), outcomes: bothCompliant, at: "2026-09-21T00:00:00Z", supersededBy: "CONF-x" });
  void sup;
  refusedCompliance();
  /* one standard only: named */
  const one = w.determine({ project: w.P, act: actOf(w), outcomes: [{ standard: "STD-2026-0001-a", outcome: "compliant" },
    { standard: "STD-2026-0002-b", outcome: "noncompliant" }], at: "2026-09-21T00:00:00Z" });
  const named = refusedCompliance();
  assert.deepEqual("ids" in named ? named.ids : undefined, [one]);
  assert.ok("detail" in named && typeof named.detail === "string");
  assert.match(named.detail, /STD-2026-0002-b/);
  /* a later determination restores the other */
  const two = w.determine({ project: w.P, act: actOf(w), outcomes: [{ standard: "STD-2026-0002-b", outcome: "compliant" }],
                           at: "2026-09-22T00:00:00Z" });
  /* compliance met; consequences failing alone, each way */
  w.addressedBy.set(w.D, { state: "not_addressed", parts: [{ id: "CONS-2026-0001-p" }] });
  const unaddressed = end(w);
  assert.deepEqual([reasonOf(unaddressed), "ids" in unaddressed ? unaddressed.ids : undefined], ["CONSEQUENCES_NOT_ADDRESSED", ["CONS-2026-0001-p"]]);
  w.addressedBy.delete(w.D);
  const unrecorded = end(w);
  assert.equal(reasonOf(unrecorded), "CONSEQUENCES_UNDETERMINED", "no consequence recorded (K172)");
  assert.ok("detail" in unrecorded && typeof unrecorded.detail === "string");
  assert.match(unrecorded.detail, /no consequence recorded/);
  w.addressedBy.set(w.D, { state: "undetermined", parts: [{ id: "CONS-2026-0002-p" }] });
  assert.equal(reasonOf(end(w)), "CONSEQUENCES_UNDETERMINED");
  /* the escalation's own determination, superseded (by the compliant ones, say), is still what consequences reads */
  w.supersede(w.D, two);
  w.addressedBy.set(w.D, { state: "addressed", parts: [{ id: "CONS-2026-0001-p" }] });
  const before = w.count("escalation_moves");
  assert.ok(typeof before === "number");
  w.clock.now = "2026-09-25T00:00:00Z";
  const r = end(w);
  assert.ok(r.ok, JSON.stringify(r).slice(0, 300));
  assert.deepEqual([r.ok, r.state, r.ended_by, r.at], [true, "ended", V("bob"), "2026-09-25T00:00:00Z"]);
  assert.deepEqual([...r.compliance].sort(), [one, two].sort());
  const asked = w.calls.addressed.at(-1);
  assert.ok(asked);
  assert.equal(asked.determination, w.D);
  assert.equal(w.count("escalation_moves"), before + 1);
  const read = readOf(w, { id: w.E, viewer: V("bob") });
  assert.ok(read.ended);
  assert.deepEqual([read.state, read.ended.at], ["ended", "2026-09-25T00:00:00Z"]);
  /* never reopened */
  assert.equal(reasonOf(end(w)), "ALREADY_ENDED");
  assert.equal(reasonOf(w.esc.escalationResume({ id: w.E, author: V("bob"), viewer: V("bob") })), "ESCALATION_ENDED");
  assert.equal(reasonOf(w.esc.escalationSuspend({ id: w.E, reason: "x", author: V("bob"), viewer: V("bob") })), "ESCALATION_ENDED");
  assert.equal(reasonOf(w.esc.escalationAdvance({ id: w.E, to: 2, reason: "x", author: V("bob"), viewer: V("bob") })), "NOT_OPEN");
  assert.ok(w.E);
  const doc = w.fm(w.E);
  assert.ok(doc);
  assert.equal(doc.current_state, "ended");
});

test("R15 escalationSuspend (a member, with a reason) stops proposals being reported as due and the read says it is suspended and since when, its clocks running on; escalationResume restores it at the same stage; neither ends it", () => {
  const w = seeded();
  toStage(w, 3);
  assert.ok(w.N);
  w.correspond(w.N, "received", "2026-09-09");
  assert.equal(dueOf(w, { nowMs: ms("2026-09-29T00:00:00Z"), viewer: V("bob") }).items.length, 1);
  /** bob's suspension, the caller's id, reason or author in place of the usual where given.
   *  @param {{ id?: string, reason?: string, author?: string }} given */
  const s = ({ id = w.E, reason = "Waiting on counsel.", author = V("bob") }) =>
    w.esc.escalationSuspend({ id, reason, author, viewer: V("bob") });
  assert.equal(reasonOf(s({ author: MACHINE })), "MACHINE_CANNOT_SUSPEND");
  assert.equal(reasonOf(s({ id: "ESC-2026-0999-escalation" })), "NO_SUCH_ESCALATION");
  assert.equal(reasonOf(s({ reason: "" })), "ESCALATION_NO_REASON");
  assert.equal(reasonOf(s({ reason: "x".repeat(2001) })), "ESCALATION_NO_REASON");
  w.clock.now = "2026-09-28T09:00:00Z";
  const r = s({});
  assert.ok(r.ok, JSON.stringify(r).slice(0, 300));
  assert.deepEqual([r.ok, r.state, r.stage], [true, "suspended", 3]);
  assert.match(r.says, /not ended/);
  assert.equal(reasonOf(s({})), "ALREADY_SUSPENDED");
  const read = readOf(w, { id: w.E, nowMs: ms("2026-09-29T00:00:00Z"), viewer: V("bob") });
  assert.ok(read.suspended);
  assert.deepEqual([read.state, read.stage, read.suspended.since], ["suspended", 3, "2026-09-28T09:00:00Z"]);
  assert.equal(read.proposed.length, 1, "the record still proposes; it is not reported as due");
  assert.equal(read.exit.compliance.state, "not_met", "suspension answers nothing about the exit");
  assert.deepEqual(dueOf(w, { nowMs: ms("2026-09-29T00:00:00Z"), viewer: V("bob") }).items, []);
  /* the determination is still the one escalation's */
  assert.equal(reasonOf(w.esc.escalationOpen({ reason: "Worth pursuing.", determination: w.D, author: V("bob"), viewer: V("bob") })), "ALREADY_OPEN");
  /** bob's resumption, the caller's author or viewer in place of bob where given.
   *  @param {{ author?: string, viewer?: string }} given */
  const res = ({ author = V("bob"), viewer = V("bob") }) => w.esc.escalationResume({ id: w.E, author, viewer });
  assert.equal(reasonOf(res({ author: MACHINE })), "MACHINE_CANNOT_RESUME");
  assert.equal(reasonOf(res({ author: V("carol"), viewer: V("carol") })), "NO_SUCH_ESCALATION");
  w.clock.now = "2026-09-28T10:00:00Z";
  const back = res({});
  assert.ok(back.ok, JSON.stringify(back).slice(0, 300));
  assert.deepEqual([back.ok, back.state, back.stage], [true, "open", 3]);
  assert.equal(reasonOf(res({})), "NOT_SUSPENDED");
  assert.equal(dueOf(w, { nowMs: ms("2026-09-29T00:00:00Z"), viewer: V("bob") }).items.length, 1);
  assert.ok(w.E);
  const doc = w.fm(w.E);
  assert.ok(doc);
  const moves = doc.state_history;
  assert.ok(Array.isArray(moves));
  assert.deepEqual(moves.map((h) => { assert.ok(h && typeof h === "object" && !Array.isArray(h)); return [h.from_state, h.to_state]; }),
                   [["open", "suspended"], ["suspended", "open"]]);
  /* ended from suspended only through R14's conditions */
  s({});
  assert.equal(reasonOf(w.esc.escalationEnd({ id: w.E, author: V("bob"), viewer: V("bob") })), "COMPLIANCE_NOT_RESTORED");
});

test("R16 escalationsDue lists every open escalation with a proposed edge not advanced or declined since its trigger was met, with the edge, instant and age, the escalation's project and the member who opened it, oldest first, at most 500 with truncated stated; suspended, ended and unseen ones are left out", () => {
  const w = seeded();
  const at = ms("2026-10-01T00:00:00Z");
  /* three escalations whose 1→2 triggers were first met at different times */
  /** @type {string[]} */
  const ids = [];
  /** @type {[string][]} */
  const firstMet = [["2026-09-10T00:00:00Z"], ["2026-09-05T00:00:00Z"], ["2026-09-07T00:00:00Z"]];
  for (const [i, when] of firstMet.entries()) {
    const D = w.determine({ project: w.P, at: when[0], outcomes: [{ standard: `STD-2026-000${i}-s`, outcome: "noncompliant" }] });
    const o = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: D, author: V("bob"), viewer: V("bob") });
    assert.ok(o.ok, JSON.stringify(o).slice(0, 300));
    ids.push(o.id);
  }
  /* one with no proposal (no office) */
  const Dq = w.determine({ project: w.P, actor: {}, outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }] });
  w.esc.escalationOpen({ reason: "Worth pursuing.", determination: Dq, author: V("bob"), viewer: V("bob") });
  let due = dueOf(w, { nowMs: at, viewer: V("bob") });
  assert.deepEqual(due.items.map((x) => [x.id, x.from, x.to, x.instant]),
    [[ids[1], 1, 2, "2026-09-05T00:00:00Z"], [ids[2], 1, 2, "2026-09-07T00:00:00Z"], [ids[0], 1, 2, "2026-09-10T00:00:00Z"]]);
  const oldest = due.items[0];
  assert.ok(oldest);
  assert.equal(oldest.age_ms, at - ms("2026-09-05T00:00:00Z"));
  assert.equal(due.truncated, false);
  assert.equal(oldest.by, "protocol");
  /* each item names the escalation's project and the member who opened it */
  assert.deepEqual(due.items.map((x) => [x.project, x.opened_by]), [[w.P, V("bob")], [w.P, V("bob")], [w.P, V("bob")]]);
  const Da = w.determine({ project: w.P, at: "2026-09-01T00:00:00Z", outcomes: [{ standard: "STD-2026-0009-c", outcome: "noncompliant" }] });
  const openedByAlice = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: Da, author: V("alice"), viewer: V("alice") });
  assert.ok(openedByAlice.ok, JSON.stringify(openedByAlice).slice(0, 300));
  const byAlice = openedByAlice.id;
  const first = dueOf(w, { nowMs: at, viewer: V("bob") }).items[0];
  assert.ok(first);
  assert.deepEqual([first.id, first.project, first.opened_by], [byAlice, w.P, V("alice")]);
  w.esc.escalationSuspend({ id: byAlice, reason: "Not ours to chase now.", author: V("alice"), viewer: V("alice") });
  /* a decline since met takes it off; a later trigger instant than the decline would bring it back (not here) */
  w.esc.escalationDecline({ id: ids[1], to: 2, reason: "Not yet.", author: V("bob"), viewer: V("bob") });
  /* an advance takes it off (its next edge is not met) */
  w.esc.escalationAdvance({ id: ids[2], to: 2, reason: "Go.", author: V("bob"), viewer: V("bob") });
  due = dueOf(w, { nowMs: at, viewer: V("bob") });
  assert.deepEqual(due.items.map((x) => x.id), [ids[0]]);
  /* suspended and ended are left out; an unseen one is left out */
  w.esc.escalationSuspend({ id: ids[0], reason: "Hold.", author: V("bob"), viewer: V("bob") });
  assert.deepEqual(dueOf(w, { nowMs: at, viewer: V("bob") }).items, []);
  w.esc.escalationResume({ id: ids[0], author: V("bob"), viewer: V("bob") });
  assert.deepEqual(dueOf(w, { nowMs: at, viewer: V("carol") }).items, []);
  /* a limit, and the 500 bound */
  for (let i = 0; i < 3; i++) {
    const D = w.determine({ project: w.P, outcomes: [{ standard: `STD-2026-01${i}0-s`, outcome: "noncompliant" }] });
    w.esc.escalationOpen({ reason: "Worth pursuing.", determination: D, author: V("bob"), viewer: V("bob") });
  }
  const two = dueOf(w, { nowMs: at, limit: 2, viewer: V("bob") });
  assert.deepEqual([two.items.length, two.truncated, two.limit], [2, true, 2]);
  assert.equal(dueOf(w, { nowMs: at, limit: 10000, viewer: V("bob") }).limit, 500);
  const big = seeded();
  for (let i = 0; i < 501; i++) {
    const D = big.determine({ project: big.P, outcomes: [{ standard: `STD-2026-${String(i).padStart(4, "0")}-s`, outcome: "noncompliant" }] });
    big.esc.escalationOpen({ reason: "Worth pursuing.", determination: D, author: V("bob"), viewer: V("bob") });
  }
  const all = dueOf(big, { nowMs: at, viewer: V("bob") });
  assert.deepEqual([all.items.length, all.truncated], [500, true]);
});

test("R3 R14 a provider this host does not have is never read as met or empty: the read and every act that needs it answer PROVIDER_UNAVAILABLE naming it, and nothing is written", () => {
  /** @type {("conformance" | "consequences" | "actions" | "filings")[]} */
  const providers = ["conformance", "consequences", "actions", "filings"];
  for (const missing of providers) {
    const w = seeded();
    toStage(w, 5);
    Reflect.deleteProperty(w.esc.deps, missing);
    const before = w.snapshot();
    const answers = [w.esc.escalationRead({ id: w.E, viewer: V("bob") }),
      missing === "actions" ? w.esc.escalationAttach({ reason: "This act serves the stage.", id: w.E, action: w.N, author: V("bob"), viewer: V("bob") })
        : missing === "conformance" ? w.esc.escalationOpen({ reason: "Worth pursuing.", determination: w.D, author: V("alice"), viewer: V("alice") })
        : missing === "consequences" ? w.esc.escalationEnd({ id: w.E, author: V("bob"), viewer: V("bob") }) : null].filter(Boolean);
    /* escalationEnd asks compliance before consequences, so with consequences absent only the read is asked */
    for (const r of answers.slice(0, missing === "consequences" ? 1 : 2)) {
      assert.ok(r && !r.ok && "provider" in r, missing);
      assert.deepEqual([r.reason, r.provider, r.check], ["PROVIDER_UNAVAILABLE", missing, "C-116.44"], missing);
    }
    assert.deepEqual(w.snapshot(), before, missing);
  }
});

test("R3 R14 consequences, merged (K250), is reached through consequencesModule on the same host when not given: with no consequence recorded the exit reads undetermined and escalationEnd answers CONSEQUENCES_UNDETERMINED from the real module", () => {
  const w = seeded({ omit: ["consequences"] });
  w.clock.now = "2026-09-20T00:00:00Z";
  opened(w);
  const x = readOf(w, { id: w.E, viewer: V("bob") }).exit.consequences;
  assert.deepEqual([x.state, x.ids, x.why], ["undetermined", [], word("escalation.consequence_recorded")]);
  w.determine({ project: w.P, act: actOf(w), outcomes: bothCompliant, at: "2026-09-21T00:00:00Z" });
  const r = end(w);
  assert.equal(reasonOf(r), "CONSEQUENCES_UNDETERMINED");
  const parts = w.count("consequence_parts");
  assert.ok(typeof parts === "number", "the real module's tables exist on this host");
  assert.equal(parts >= 0, true, "the real module's tables exist on this host");
});

test("R22 escalationsFor answers every escalation of a determination the viewer may see, oldest first, each with its id, state and stage; an absent or invisible determination answers NO_SUCH_DETERMINATION (conformance.noSuchDetermination); one with none answers items []; it writes nothing", () => {
  const w = seeded();
  /** bob's read of the determination's escalations, or the given viewer's.
   *  @param {{ viewer?: string }} [given] */
  const forD = ({ viewer = V("bob") } = {}) => w.esc.escalationsFor({ determination: w.D, viewer });
  /** The same read, answered; a refusal fails the test. */
  const listed = () => { const r = forD(); assert.ok(r.ok, JSON.stringify(r).slice(0, 300)); return r; };
  /* none yet */
  const none = forD();
  assert.ok(none.ok, JSON.stringify(none).slice(0, 300));
  assert.deepEqual([none.ok, none.determination, none.items], [true, w.D, []]);
  /* absent, invisible and unnamed are conformance's one answer, the id as asked */
  assert.deepEqual(w.esc.escalationsFor({ determination: "CONF-2026-0999-none", viewer: V("bob") }), noSuchDetermination("CONF-2026-0999-none"));
  assert.deepEqual(forD({ viewer: V("carol") }), noSuchDetermination(w.D));
  assert.deepEqual(w.esc.escalationsFor({ viewer: V("bob") }), noSuchDetermination(null));
  assert.equal(reasonOf(forD({ viewer: V("carol") })), "NO_SUCH_DETERMINATION");
  /* the first, driven to stage 4 and ended; then a second opened, at stage 1 */
  w.clock.now = "2026-09-20T00:00:00Z";
  toStage(w, 2);
  const first = w.E;
  w.esc.escalationSuspend({ id: first, reason: "Hold.", author: V("bob"), viewer: V("bob") });
  const suspended = listed();
  assert.deepEqual(suspended.items.map((x) => [x.id, x.state, x.stage, x.stage_name]), [[first, "suspended", 2, "notification"]]);
  const item = suspended.items[0];
  assert.ok(item);
  assert.deepEqual([item.opened_by, item.opened_at], [V("bob"), "2026-09-20T00:00:00Z"]);
  /* ended, by its two conditions */
  w.esc.escalationResume({ id: first, author: V("bob"), viewer: V("bob") });
  w.determine({ project: w.P, act: actOf(w), outcomes: bothCompliant, at: "2026-09-21T00:00:00Z" });
  w.addressedBy.set(w.D, { state: "addressed", parts: [{ id: "CONS-2026-0001-p" }] });
  w.clock.now = "2026-09-22T00:00:00Z";
  assert.equal(end(w).ok, true);
  w.clock.now = "2026-09-23T00:00:00Z";
  const reopened = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: w.D, author: V("alice"), viewer: V("alice") });
  assert.ok(reopened.ok, JSON.stringify(reopened).slice(0, 300));
  const second = reopened.id;
  const before = w.snapshot();
  const both = listed();
  assert.deepEqual(both.items.map((x) => [x.id, x.state, x.stage]), [[first, "ended", 2], [second, "open", 1]]);
  assert.equal(both.items.filter((x) => x.state !== "ended").length, 1, "at most one open or suspended (R1's ALREADY_OPEN)");
  /* a superseded determination still answers its escalations */
  w.supersede(w.D);
  assert.deepEqual(listed().items.map((x) => x.id), [first, second]);
  /* another determination's escalations are not among them */
  const D2 = w.determine({ project: w.P, outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }] });
  const opened2 = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: D2, author: V("bob"), viewer: V("bob") });
  assert.ok(opened2.ok, JSON.stringify(opened2).slice(0, 300));
  const o2 = opened2.id;
  const ofD2 = w.esc.escalationsFor({ determination: D2, viewer: V("bob") });
  assert.ok(ofD2.ok, JSON.stringify(ofD2).slice(0, 300));
  assert.deepEqual(ofD2.items.map((x) => x.id), [o2]);
  /* no read writes anything (the open of D2 aside) */
  const after = w.snapshot();
  for (const t of ["escalations", "escalation_moves", "escalation_attachments", "escalation_evaluations", "escalation_declines"])
    assert.equal(rowsOf(after, t).filter((x) => x.escalation_id !== o2).length, rowsOf(before, t).length, t);
  /* a provider absent answers PROVIDER_UNAVAILABLE, never an empty list */
  Reflect.deleteProperty(w.esc.deps, "conformance");
  const unavailable = forD(), again = forD();
  assert.ok("reason" in unavailable && "provider" in again);
  assert.deepEqual([unavailable.reason, again.provider], ["PROVIDER_UNAVAILABLE", "conformance"]);
});
