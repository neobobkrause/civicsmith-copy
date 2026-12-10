/* escalation: opening one (R1), reading it (R2, R3's shape) and the stage-1 trigger (R4). */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, V, MACHINE, OFFICE, DAY, ms } from "./fixture.mjs";
import { ESCALATION_CHECKS } from "../../../src/escalation/index.mjs";
/** @import { OpenArgs } from "../../../src/escalation/index.mjs" */

test("R1 refusals in order: MACHINE_CANNOT_OPEN, NO_SUCH_DETERMINATION (absent and invisible one answer, through conformance R19), DETERMINATION_SUPERSEDED (through conformance R20, its successor named only when readable), NOT_NONCOMPLIANT, ESCALATION_NOT_A_PARTICIPANT (C-116.6), ALREADY_OPEN (named); otherwise open at stage 1 recording the noncompliant standards pursued, who and when; any joined member may open", () => {
  const w = seeded();
  w.member("dave");
  w.join(w.P, "dave", "invited");
  const before = w.snapshot();
  /** @param {OpenArgs} [a] */
  const open = (a) => w.esc.escalationOpen({ reason: "Worth pursuing.", determination: w.D, author: V("bob"), viewer: V("bob"), ...a });
  /* machine or empty author, asked first (even of an absent determination) */
  for (const author of ["", "  ", MACHINE, "token:run-1", "ai", undefined])
    assert.equal(open({ author, determination: "CONF-none" }).reason, "MACHINE_CANNOT_OPEN", String(author));
  /* absent and invisible: one answer, conformance R19's, the id as asked (null when none) */
  const absent = open({ determination: "CONF-2026-0404-none" });
  const unseen = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: w.D, author: V("carol"), viewer: V("carol") });
  assert.ok(!absent.ok && "determination" in absent && !unseen.ok && "determination" in unseen);
  assert.deepEqual([absent.ok, absent.reason, absent.code, absent.determination],
                   [false, "NO_SUCH_DETERMINATION", "NO_SUCH_DETERMINATION", "CONF-2026-0404-none"]);
  assert.equal(typeof absent.detail, "string");
  assert.deepEqual({ ...unseen, determination: null }, { ...absent, determination: null },
                   "a determination the viewer may not see is answered exactly as an absent one");
  assert.equal(unseen.determination, w.D);
  for (const determination of [undefined, null, "", 7])
    assert.deepEqual(open({ determination }), { ...absent, determination: null }, String(determination));
  assert.ok(!("NO_SUCH_DETERMINATION" in ESCALATION_CHECKS), "the code is conformance's, not minted here");
  /* superseded, before noncompliance and participation: conformance R20's answer, naming its successor only when
     this viewer can read it */
  const S = w.determine({ project: w.P, outcomes: [{ standard: "STD-2026-0001-a", outcome: "compliant" }], supersededBy: "CONF-x" });
  const sup = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: S, author: V("dave"), viewer: V("dave") });
  assert.ok(!sup.ok && "superseded_by" in sup);
  assert.deepEqual([sup.ok, sup.reason, sup.code, sup.determination, sup.superseded_by],
                   [false, "DETERMINATION_SUPERSEDED", "DETERMINATION_SUPERSEDED", S, null]);
  assert.equal(typeof sup.detail, "string");
  assert.ok(!("DETERMINATION_SUPERSEDED" in ESCALATION_CHECKS), "the code is conformance's, not minted here");
  const later = w.determine({ project: w.P, outcomes: [{ standard: "STD-2026-0001-a", outcome: "compliant" }] });
  w.supersede(S, later);
  const named = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: S, author: V("dave"), viewer: V("dave") });
  assert.ok(!named.ok && "superseded_by" in named);
  assert.deepEqual({ ...named, superseded_by: null }, sup, "the same answer, the successor aside");
  assert.equal(named.superseded_by, later);
  /* no standard noncompliant (compliant and unclear only), before participation */
  const C = w.determine({ project: w.P, outcomes: [{ standard: "STD-2026-0001-a", outcome: "compliant" }, { standard: "STD-2026-0002-b", outcome: "unclear" }] });
  assert.equal(w.esc.escalationOpen({ reason: "Worth pursuing.", determination: C, author: V("dave"), viewer: V("dave") }).reason, "NOT_NONCOMPLIANT");
  /* an invited (not joined) participant sees the determination and may not open */
  const np = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: w.D, author: V("dave"), viewer: V("dave") });
  assert.ok(!np.ok);
  assert.deepEqual([np.reason, np.code, np.check], ["ESCALATION_NOT_A_PARTICIPANT", "ESCALATION_NOT_A_PARTICIPANT", "C-116.6"]);
  assert.equal(np.project, w.P);
  assert.deepEqual(w.snapshot(), before, "no refusal writes anything");
  /* a joined member who is not an owner opens it */
  const r = open();
  assert.equal(r.ok, true);
  assert.ok(r.ok);
  assert.equal(r.stage, 1);
  assert.match(r.id, /^ESC-2026-\d{4}-escalation$/);
  assert.deepEqual(r.standards, ["STD-2026-0001-a", "STD-2026-0002-b"], "only the noncompliant standards are pursued");
  assert.equal(r.opened_by, V("bob"));
  assert.equal(r.at, w.clock.now);
  assert.ok(Array.isArray(r.proposed));
  const read = w.esc.escalationRead({ id: r.id, viewer: V("bob") });
  assert.ok(read.ok);
  assert.deepEqual([read.state, read.stage, read.opened_by, read.opened_at, read.standards],
                   ["open", 1, V("bob"), w.clock.now, ["STD-2026-0001-a", "STD-2026-0002-b"]]);
  assert.deepEqual(read.history.map((h) => [h.kind, h.author, h.at]), [["open", V("bob"), w.clock.now]]);
  /* one open or suspended escalation per determination, named */
  const again = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: w.D, author: V("alice"), viewer: V("alice") });
  assert.equal(again.reason, "ALREADY_OPEN");
  assert.ok(!again.ok && "escalation" in again);
  assert.equal(again.escalation, r.id);
  assert.equal(w.esc.escalationSuspend({ id: r.id, reason: "Waiting.", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(w.esc.escalationOpen({ reason: "Worth pursuing.", determination: w.D, author: V("alice"), viewer: V("alice") }).reason, "ALREADY_OPEN",
               "a suspended escalation is still the determination's one");
  /* the owner may open one too (any joined member): a second determination */
  const D2 = w.determine({ project: w.P, outcomes: [{ standard: "STD-2026-0009-z", outcome: "noncompliant" }] });
  assert.equal(w.esc.escalationOpen({ reason: "Worth pursuing.", determination: D2, author: V("alice"), viewer: V("alice") }).ok, true);
});

test("R2 the read derives each edge's trigger at nowMs (the caller's, else the instance clock), naming the ids that meet it or what is missing; proposed carries the instant first met (a record date, never the read time) and its age; nothing is stored, so a later read proposes more; NO_SUCH_ESCALATION for absent and invisible alike", () => {
  const w = seeded();
  opened(w);
  w.esc.escalationAdvance({ id: w.E, to: 2, reason: "Notify.", author: V("bob"), viewer: V("bob") });
  const n = w.action({ project: w.P, restsOn: [w.D] });
  w.esc.escalationAttach({ reason: "This act serves the stage.", id: w.E, action: n, author: V("bob"), viewer: V("bob") });
  w.correspond(n, "sent", "2026-09-02");
  w.esc.escalationAdvance({ id: w.E, to: 3, reason: "Sent.", author: V("bob"), viewer: V("bob") });
  /* stage 3: nothing has come back yet */
  const at19 = w.esc.escalationRead({ id: w.E, nowMs: ms("2026-09-19T12:00:00Z"), viewer: V("bob") });
  assert.ok(at19.ok);
  assert.equal(at19.triggers.length, 1);
  const t19 = at19.triggers[0];
  assert.ok(t19);
  assert.deepEqual([t19.from, t19.to, t19.met], [3, 4, false]);
  assert.ok(!t19.met && t19.missing !== null);
  assert.match(t19.missing, /no reply/);
  assert.deepEqual(at19.proposed, []);
  assert.equal(at19.as_of, "2026-09-19T12:00:00Z");
  /* a reply arrives: the same read at the same instant now proposes 3→4, first met at the reply's date */
  w.correspond(n, "received", "2026-09-12");
  const later = w.esc.escalationRead({ id: w.E, nowMs: ms("2026-09-19T12:00:00Z"), viewer: V("bob") });
  assert.ok(later.ok);
  assert.equal(later.proposed.length, 1);
  const p = later.proposed[0];
  assert.ok(p);
  assert.deepEqual([p.from, p.to, p.stage, p.instant], [3, 4, "response_evaluation", "2026-09-12T00:00:00Z"]);
  assert.deepEqual(p.ids, [n, `${n}#0`, `${n}#1`]);
  assert.equal(p.age_ms, ms("2026-09-19T12:00:00Z") - ms("2026-09-12T00:00:00Z"), "the age is a fact of the record");
  const read2 = w.esc.escalationRead({ id: w.E, nowMs: ms("2026-09-29T00:00:00Z"), viewer: V("bob") });
  assert.ok(read2.ok);
  const p2 = read2.proposed[0];
  assert.ok(p2);
  assert.equal(p2.instant, p.instant, "the instant does not move with the read time");
  assert.equal(p2.age_ms, ms("2026-09-29T00:00:00Z") - ms("2026-09-12T00:00:00Z"));
  /* the instance clock when the caller gives none */
  w.clock.now = "2026-09-30T00:00:00Z";
  const dflt = w.esc.escalationRead({ id: w.E, viewer: V("bob") });
  assert.ok(dflt.ok);
  assert.equal(dflt.as_of, "2026-09-30T00:00:00Z");
  const pd = dflt.proposed[0];
  assert.ok(pd);
  assert.equal(pd.age_ms, ms("2026-09-30T00:00:00Z") - ms("2026-09-12T00:00:00Z"));
  /* reading stores nothing */
  const snap = w.snapshot();
  w.esc.escalationRead({ id: w.E, viewer: V("bob") });
  assert.deepEqual(w.snapshot(), snap);
  /* the answer's shape */
  for (const k of ["id", "state", "stage", "history", "standards", "actions", "triggers", "proposed", "exit"]) assert.ok(k in dflt, k);
  /* absent and invisible: one answer */
  const absent = w.esc.escalationRead({ id: "ESC-2026-0999-escalation", viewer: V("bob") });
  const unseen = w.esc.escalationRead({ id: w.E, viewer: V("carol") });
  assert.ok(!absent.ok);
  assert.equal(absent.reason, "NO_SUCH_ESCALATION");
  assert.deepEqual(unseen, absent);
  assert.deepEqual(w.esc.escalationRead({ id: undefined, viewer: V("bob") }), absent);
  /* the project's owner reads the escalation a joined member opened */
  const owner = w.esc.escalationRead({ id: w.E, viewer: V("alice") });
  const ownerAgain = w.esc.escalationRead({ id: w.E, viewer: V("alice") });
  assert.ok(ownerAgain.ok);
  assert.deepEqual([owner.ok, ownerAgain.id], [true, w.E]);
});

test("R3 exit answers R14's two conditions apart, each met, not_met or undetermined with its ids and why, never composed into a score", () => {
  const w = seeded();
  opened(w);
  /** @param {string} [viewer] */
  const x = (viewer = V("bob")) => {
    const read = w.esc.escalationRead({ id: w.E, viewer });
    assert.ok(read.ok);
    return read.exit;
  };
  const states = ["met", "not_met", "undetermined"];
  /* nothing recorded: compliance not met, consequences undetermined ("no consequence recorded") */
  let e = x();
  assert.deepEqual(Object.keys(e).filter((k) => k !== "says").sort(), ["compliance", "consequences"]);
  assert.equal(e.compliance.state, "not_met");
  assert.equal(e.consequences.state, "undetermined");
  assert.match(e.consequences.why, /no consequence recorded/);
  for (const c of [e.compliance, e.consequences]) {
    assert.ok(states.includes(c.state));
    assert.ok(Array.isArray(c.ids));
    assert.equal(typeof c.why, "string");
  }
  /* compliance met on its own, consequences not addressed */
  w.clock.now = "2026-10-01T00:00:00Z";
  const held = w.determinations.get(w.D);
  assert.ok(held);
  const C = w.determine({ project: w.P, act: held.act.id, outcomes: [
    { standard: "STD-2026-0001-a", outcome: "compliant" }, { standard: "STD-2026-0002-b", outcome: "compliant" }] });
  w.addressedBy.set(w.D, { state: "not_addressed", parts: [{ id: "CONS-2026-0001-part" }] });
  e = x();
  assert.deepEqual([e.compliance.state, e.compliance.ids], ["met", [C, C]]);
  assert.deepEqual([e.consequences.state, e.consequences.ids], ["not_met", ["CONS-2026-0001-part"]]);
  w.addressedBy.set(w.D, { state: "addressed", parts: [{ id: "CONS-2026-0001-part" }] });
  assert.equal(x().consequences.state, "met");
  w.addressedBy.set(w.D, { state: "undetermined", parts: [{ id: "CONS-2026-0002-part" }] });
  assert.equal(x().consequences.state, "undetermined");
  /* no key composes the two */
  const flat = JSON.stringify(x());
  for (const k of ["score", "overall", "total", "significance", "progress"]) assert.ok(!flat.includes(`"${k}"`), k);
  /* a determination with no act id: compliance undetermined, with why */
  const D3 = w.determine({ project: w.P, outcomes: [{ standard: "STD-2026-0005-e", outcome: "noncompliant" }] });
  const held3 = w.determinations.get(D3);
  assert.ok(held3);
  held3.act.id = null;
  const r = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: D3, author: V("bob"), viewer: V("bob") });
  assert.ok(r.ok);
  const read3 = w.esc.escalationRead({ id: r.id, viewer: V("bob") });
  assert.ok(read3.ok);
  const e3 = read3.exit;
  assert.equal(e3.compliance.state, "undetermined");
  assert.match(e3.compliance.why, /no act id/);
});

test("R4 stage 1 is entered by opening; its trigger to 2 is a live determination whose act's actor is an office (role and body), first met at the determination's time, and it names what is missing otherwise", () => {
  const w = seeded();
  const held = w.determinations.get(w.D);
  assert.ok(held);
  held.at = "2026-09-05T10:00:00Z";
  const r = opened(w);
  assert.equal(r.stage, 1);
  assert.ok(r.proposed);
  assert.deepEqual(r.proposed.map((p) => [p.from, p.to, p.instant, p.ids]), [[1, 2, "2026-09-05T10:00:00Z", [w.D]]]);
  /* superseded after opening: the trigger is no longer met */
  w.supersede(w.D);
  const s = w.esc.escalationRead({ id: w.E, viewer: V("bob") });
  assert.ok(s.ok);
  const t1 = s.triggers[0];
  assert.ok(t1);
  assert.deepEqual([t1.met, s.proposed.length], [false, 0]);
  assert.ok(!t1.met && t1.missing !== null);
  assert.match(t1.missing, /superseded/);
  assert.equal(w.esc.escalationAdvance({ id: w.E, to: 2, reason: "Go.", author: V("bob"), viewer: V("bob") }).reason, "TRIGGER_NOT_MET");
  /* an act whose actor names no office: no addressee */
  for (const actor of [{ role: "", body: "A body" }, { role: "A role", body: " " }, {}]) {
    const D = w.determine({ project: w.P, actor, outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }] });
    const o = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: D, author: V("bob"), viewer: V("bob") });
    assert.equal(o.ok, true);
    assert.ok(o.ok);
    assert.deepEqual(o.proposed, []);
    const read = w.esc.escalationRead({ id: o.id, viewer: V("bob") });
    assert.ok(read.ok);
    const t = read.triggers[0];
    assert.ok(t);
    assert.equal(t.met, false);
    assert.ok(!t.met && t.missing !== null);
    assert.match(t.missing, /names no office/);
  }
  /* the acts of stage 1 are the published findings and the determination: nothing is attached at stage 1 */
  const D5 = w.determine({ project: w.P, actor: OFFICE.board, outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" }] });
  const o5 = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: D5, author: V("bob"), viewer: V("bob") });
  assert.ok(o5.ok);
  const a = w.action({ project: w.P, restsOn: [D5] });
  assert.equal(w.esc.escalationAttach({ reason: "This act serves the stage.", id: o5.id, action: a, author: V("bob"), viewer: V("bob") }).reason, "STAGE_TAKES_NO_ACTION");
  void DAY;
});
