/* affordances: R19's backing — of `op-grades`' rungs (its R1, R3), including those a published act or a terminal state
   backs, and (R24) of the stated absences that ask no reason — for the acts the plane fixture does not reach, each
   driven at its owning module's own interface over that module's fixture: `narrow`, `triage`, layer 9's,
   action-plans', action-holds' (was actions R52's), filing-templates' and local-facts', and (T22) every op DEC-88 bands `reasoned` or
   `terminal` and T22's four new reasoned acts. Everything else R19 drives is in `plane.test.mjs`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, block, version, merge, V } from "../basis-versions/fixture.mjs";
import { seeded, V as IV } from "../intent/fixture.mjs";
import { JUSTIFICATION_REFUSALS, RUNGS, RUNG_ABSENT } from "../../../src/op-grades/index.mjs";
/** @import { NarrowArgs } from "../../../src/basis-versions/index.mjs" */

/** Whether a refusal's code is one of the justification family's: a code absent, or not a text, is not.
 *  @param {unknown} code @returns {boolean} */
const inFamily = (code) => typeof code === "string" && JUSTIFICATION_REFUSALS.includes(code);
/* What an answer says of itself, read by name from an answer of any kind; a member it lacks reads undefined. */
/** Whether it was accepted. @param {object} r @returns {unknown} */
const okOf = (r) => ("ok" in r ? r.ok : undefined);
/** Whether the work it asks was started. @param {object} r @returns {unknown} */
const startedOf = (r) => ("started" in r ? r.started : undefined);
/** A refusal's reason. @param {object} r @returns {unknown} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** A refusal's code: its reason, else its `code`. @param {object} r @returns {unknown} */
const codeOf = (r) => ("reason" in r && r.reason != null ? r.reason : "code" in r ? r.code : undefined);

test("R19: narrow, graded `reasoned` (K211), called well-formed but without its account of what changed, is refused with a code in JUSTIFICATION_REFUSALS, and with one it is accepted", () => {
  const DOC = "INFO-2026-0001-a", Q2 = "INQ-2026-0002-r", Q = "INQ-2026-0001-q";
  const w = world();
  w.doc(DOC);
  assert.equal(w.inquiry(Q2, block({})).ok, true);
  assert.equal(w.inquiry(Q, block(merge(version("first", [DOC, Q2], { claim: "the claim" }), { grounds: [], legs: [] }))).ok, true);
  /** @type {NarrowArgs} */
  const args = { target: Q, version: "first", ord: 0, author: "member:alice", viewer: V("alice"), name: "first narrowed",
                 extent: { extent_kind: "pdf-page", extent_page: "2" } };
  assert.equal(RUNGS.narrow, "reasoned");
  for (const description of [undefined, "", "   "]) {
    const r = w.bv.narrow({ ...args, description });
    if (!("reason" in r)) assert.fail(`${JSON.stringify(description)}: ${JSON.stringify(r).slice(0, 400)}`);
    assert.ok(inFamily(r.reason), `${JSON.stringify(description)}: ${r.reason}`);
  }
  assert.equal(w.bv.narrow({ ...args, description: "points at page three, where the vote is recorded" }).ok, true);
});

test("R19: triage, graded `reasoned` (K219), is refused without a reason where it sets a proposal down (defer, dismiss), and adopting — which revises nothing — asks none (K212)", async () => {
  const w = seeded();
  w.entity("ENT-1"); w.define();
  await w.thread("ENT-1", { need: "A" });
  w.i.registerSource("monitoring", () => [{ key: "c-1", kind: "capture-failed", grade: null, basis: { n: 1 }, instances: [] },
                                          { key: "c-2", kind: "capture-failed", grade: null, basis: { n: 2 }, instances: [] }]);
  assert.equal(RUNGS.triage, "reasoned");
  for (const act of ["defer", "dismiss"])
    for (const reason of [undefined, "", "  "]) {
      const r = w.i.triage({ proposal: "monitoring::c-2", act, reason, author: IV("bob") });
      assert.ok(inFamily(r.reason), `${act} ${JSON.stringify(reason)}: ${r.reason}`);
    }
  assert.equal(w.i.triage({ proposal: "monitoring::c-1", act: "adopt", project: w.P, author: IV("bob"), viewer: IV("bob") }).ok, true);
  assert.equal(w.i.triage({ proposal: "monitoring::c-2", act: "defer", reason: "not now", author: IV("bob"), viewer: IV("bob") }).ok, true);
});

/* Layer 9's six acts graded `reasoned` (K264; their rows restored in T9 with N216), driven at their own modules'
   interfaces over their fixtures. Each is called well-formed but without its reason, then with one; escalationresume,
   graded `reversible`, is taken back by a further suspension. */
import { world as cWorld, V as CV } from "../consequences/fixture.mjs";
import { seeded as escSeeded, opened, toStage, V as EV } from "../escalation/fixture.mjs";

/* The scene: its world, the consequence recorded (`id`) and the content row its addressing cites as evidence (`cid`). */
const cScene = () => {
  const S = "STD-2026-0001-law", DOC = "INFO-2026-0001-doc", INQ = "INQ-2026-0001-cause";
  const w = cWorld();
  const D = w.determination("CONF-2026-0001-act", w.P, { [S]: "noncompliant" });
  const cid = w.figure(DOC, "Restored 100");
  w.inquiryAt(INQ, "open", { target: DOC });
  w.inquiryAt(INQ, "concluded", { target: DOC, prior: "open" });
  const r = w.c.consequenceRecord({ determination: D, standard: S, affected: { kind: "fund", description: "f" },
    period: { from: "2026-01-01", to: "2026-12-31" }, measure: { unit: "money", value: 10 }, basis: { rationale: "r" },
    causation: INQ, author: CV("alice") });
  assert.ok(!(r instanceof Promise), "consequenceRecord answers at once");
  assert.equal(r.ok, true, JSON.stringify(r));
  if (r.ok !== true) assert.fail(JSON.stringify(r).slice(0, 400));
  return { w, id: r.id, cid };
};
const NO_WHY = [undefined, "", "   "];

test("R19: consequencerevise and addressedrecord, graded `reasoned` (K264), are refused without their reason with a code in JUSTIFICATION_REFUSALS, and accepted with one", () => {
  for (const reason of NO_WHY) {
    const { w, id, cid } = cScene();
    const rv = w.c.consequenceRevise({ id, reason, author: CV("alice") });
    assert.ok(!(rv instanceof Promise), "consequenceRevise answers at once");
    if (!("reason" in rv)) assert.fail(`revise ${JSON.stringify(reason)}: ${JSON.stringify(rv).slice(0, 200)}`);
    assert.ok(inFamily(rv.reason), `revise ${JSON.stringify(reason)}: ${JSON.stringify(rv).slice(0, 200)}`);
    const ad = w.c.addressedRecord({ id, state: "addressed", evidence: [cid], reason, author: CV("alice") });
    assert.ok(inFamily(ad.reason), `addressed ${JSON.stringify(reason)}: ${JSON.stringify(ad).slice(0, 200)}`);
  }
  const { w, id, cid } = cScene();
  const ad = w.c.addressedRecord({ id, state: "addressed", evidence: [cid], reason: "the fund was restored", author: CV("alice") });
  assert.equal(ad.ok, true, JSON.stringify(ad));
  const rv = w.c.consequenceRevise({ id, reason: "the figure was corrected", author: CV("alice") });
  assert.ok(!(rv instanceof Promise), "consequenceRevise answers at once");
  assert.equal(rv.ok, true, JSON.stringify(rv).slice(0, 300));
});

test("R19: escalationevaluate, escalationadvance, escalationdecline and escalationsuspend, graded `reasoned`, are refused without their reason with a code in JUSTIFICATION_REFUSALS, and accepted with one", () => {
  for (const reason of NO_WHY) {
    const a = escSeeded(); opened(a);
    for (const { op, r } of [
      { op: "advance", r: a.esc.escalationAdvance({ id: a.E, to: 2, reason, author: EV("bob"), viewer: EV("bob") }) },
      { op: "decline", r: a.esc.escalationDecline({ id: a.E, to: 2, reason, author: EV("bob"), viewer: EV("bob") }) },
      { op: "suspend", r: a.esc.escalationSuspend({ id: a.E, reason, author: EV("bob"), viewer: EV("bob") }) }]) {
      if (!("reason" in r)) assert.fail(`${op} ${JSON.stringify(reason)}: ${JSON.stringify(r).slice(0, 200)}`);
      assert.ok(inFamily(r.reason), `${op} ${JSON.stringify(reason)}: ${JSON.stringify(r).slice(0, 200)}`);
    }
    const e = escSeeded(); toStage(e, 4);
    const ev = e.esc.escalationEvaluate({ id: e.E, reading: "none", reason, author: EV("bob"), viewer: EV("bob") });
    assert.ok(inFamily(ev.reason), `evaluate ${JSON.stringify(reason)}: ${JSON.stringify(ev).slice(0, 200)}`);
  }
  const a = escSeeded(); opened(a);
  assert.equal(a.esc.escalationDecline({ id: a.E, to: 2, reason: "not yet", author: EV("bob"), viewer: EV("bob") }).ok, true);
  assert.equal(a.esc.escalationAdvance({ id: a.E, to: 2, reason: "the notice is due", author: EV("bob"), viewer: EV("bob") }).ok, true);
  const e = escSeeded(); toStage(e, 4);
  const ev = e.esc.escalationEvaluate({ id: e.E, reading: "none", reason: "no response came", author: EV("bob"), viewer: EV("bob") });
  assert.equal(ev.ok, true, JSON.stringify(ev).slice(0, 300));
});

test("R19: escalationresume, graded `reversible` (K264), is taken back by a published act — a further suspension — and escalationsuspend, which it takes back, is stated at its higher rung `reasoned`", () => {
  const w = escSeeded(); opened(w);
  assert.equal(w.esc.escalationSuspend({ id: w.E, reason: "waiting on counsel", author: EV("bob"), viewer: EV("bob") }).ok, true);
  assert.equal(w.esc.escalationResume({ id: w.E, author: EV("bob"), viewer: EV("bob") }).ok, true);
  assert.equal(w.esc.escalationRead({ id: w.E, viewer: EV("bob") }).state, "open");
  assert.equal(w.esc.escalationSuspend({ id: w.E, reason: "waiting again", author: EV("bob"), viewer: EV("bob") }).ok, true);
  const state = () => w.esc.escalationRead({ id: w.E, viewer: EV("bob") }).state;
  assert.equal(state(), "suspended");
  assert.equal(w.esc.escalationResume({ id: w.E, author: EV("bob"), viewer: EV("bob") }).ok, true);
  assert.equal(state(), "open");
});

/* N310 (with conformance's N233): `determine`, graded `reasoned`, driven at conformance's interface over its fixture's
   scene (a published finding and a standard in force). A first determination replaces nothing and asks no reason
   (K212); a supersession, which revises what stands, is refused without its reason and accepted with one. */
import { scene as confScene } from "../conformance/fixture.mjs";
/** What this test reads of an answer its owner leaves unstated: whether it was accepted, its id, and a refusal's code.
 *  conformance leaves `determine`'s answer unstated (it relays events' answer, which events does not state yet), and
 *  filings its approval's and its sending's.
 *  @typedef {{ok?: unknown, id?: unknown, reason?: unknown}} UnstatedRead */

test("R19: determine, graded `reasoned` (N310), superseding a determination without its reason is refused with a code in JUSTIFICATION_REFUSALS, and with one it is accepted; a first determination, which replaces nothing, asks none", () => {
  assert.equal(RUNGS.determine, "reasoned");
  const { w, input } = confScene();
  /** @type {UnstatedRead} */
  const first = w.c.determine(input());
  assert.equal(first.ok, true, JSON.stringify(first).slice(0, 300));
  for (const reason of NO_WHY) {
    /** @type {UnstatedRead} */
    const r = w.c.determine(input({ supersedes: first.id, reason }));
    assert.ok(inFamily(r.reason), `${JSON.stringify(reason)}: ${JSON.stringify(r).slice(0, 200)}`);
  }
  /** @type {UnstatedRead} */
  const next = w.c.determine(input({ supersedes: first.id, reason: "a second notice rule applies" }));
  assert.equal(next.ok, true, JSON.stringify(next).slice(0, 300));
});

/* K727 (T18): action-plans' five acts graded `reasoned` and its scenario graded `reversible`, driven at action-plans'
   interface over its fixture (a project, a plan over its subjects, options). */
import { seeded as apSeeded, opened as apOpened, option as apOption, choose as apChoose, by as apBy } from "../action-plans/fixture.mjs";

test("R19: plansubjectadd, plansubjectremove, optionrevise, optiondispose (setting an option down) and planclose, graded `reasoned` (K727), are refused without their reason with a code in JUSTIFICATION_REFUSALS, and accepted with one", () => {
  for (const op of ["plansubjectadd", "plansubjectremove", "optionrevise", "optiondispose", "planclose"])
    assert.equal(RUNGS[op], "reasoned", op);
  /* each act runs over a scene of its own: a plan over SI and S1, by bob, with an option `A` */
  const scene = () => { const w = apSeeded(); apOpened(w, [w.SI, w.S1]); return { w, A: apOption(w) }; };
  const { author, viewer } = apBy("bob");
  const acts = [
    { op: "plansubjectadd", act: /** @param {string | undefined} reason */ (reason) => {
      const { w } = scene();
      return w.ap.planSubjectAdd({ plan: w.PL, subject: w.S3, reason, author, viewer }); } },
    { op: "plansubjectremove", act: /** @param {string | undefined} reason */ (reason) => {
      const { w } = scene();
      return w.ap.planSubjectRemove({ plan: w.PL, subject: w.S1, reason, author, viewer }); } },
    { op: "optionrevise", act: /** @param {string | undefined} reason */ (reason) => {
      const { w, A } = scene();
      return w.ap.optionRevise({ plan: w.PL, option: A, summary: "Write again", reason, author, viewer }); } },
    { op: "optiondispose", act: /** @param {string | undefined} reason */ (reason) => {
      const { w, A } = scene();
      return w.ap.optionDispose({ plan: w.PL, options: [A], disposition: "declined", reason, author, viewer }); } },
    { op: "planclose", act: /** @param {string | undefined} reason */ (reason) => {
      const { w } = scene();
      return w.ap.planClose({ id: w.PL, reason, author, viewer }); } },
  ];
  for (const { op, act } of acts) {
    for (const reason of NO_WHY) {
      const r = act(reason);
      assert.ok(inFamily(codeOf(r)), `${op} ${JSON.stringify(reason)}: ${JSON.stringify(r).slice(0, 200)}`);
    }
    const ok = act("the group decided so at its meeting");
    assert.equal(ok.ok, true, `${op}: ${JSON.stringify(ok).slice(0, 300)}`);
  }
  /* optiondispose asks no reason where it revises nothing that stands (choosing), K212 */
  const { w, A } = scene();
  assert.equal(w.ap.optionDispose({ plan: w.PL, options: [A], disposition: "chosen", author, viewer }).ok, true);
});

test("R19: scenarioset, graded `reversible` (K727), asks no reason and is taken back by a published act — a further scenarioset replaces it whole, the earlier version kept in history", () => {
  assert.equal(RUNGS.scenarioset, "reversible");
  const w = apSeeded(); apOpened(w); const A = apOption(w); apChoose(w, [A]);
  const { author, viewer } = apBy("bob");
  const phases = [{ id: "ask", name: "Ask", options: [A], starts: "plan_start" }];
  assert.equal(w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "First line", phases, author, viewer }).ok, true);
  assert.equal(w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "Second line", phases, author, viewer }).ok, true);
  /* read at the instance's own clock, the time the scenarios were set */
  const read = w.ap.planRead({ id: w.PL, nowMs: Date.parse(w.clock.now), viewer: "member:bob" });
  if (!("scenarios" in read) || read.ok === false) assert.fail(JSON.stringify(read).slice(0, 300));
  const sc = read.scenarios.find((s) => s.scenario === 1);
  assert.ok(sc, "scenario 1 is read");
  assert.deepEqual([sc.name, sc.version], ["Second line", 2]);
  assert.ok(sc.history.some((h) => h.name === "First line"), "the earlier version is kept");
});

/* K918 (T20): the hold statement (`action-holds` R2, moved from actions R52 in T45, K2781 (1)), graded `reasoned`, driven
   at action-holds' interface over its fixture: on a `legal` pressure mark, a hold stated well-formed but without its
   reason is refused HOLD_REFUSED, in the justification family, and with one it is accepted; a later statement corrects
   it forward, the earlier kept. Since DEC-113 (T27) a release is its own act (op-grades R8, action-holds R5), so
   `actionhold` is driven `in_place` only and the release through `actionHoldRelease`. */
import { world as hWorld, V as HV, received as hReceived } from "../action-holds/fixture.mjs";
/** @import { HoldAnswer, HoldsOfAnswer, HoldsRefusal } from "../../../src/action-holds/index.mjs" */
/* With `inProject`, the action sits in a project alice owns, so a hold covers it (action-holds R2). `holdsAt` answers the
   holds stated on the action's first entry, in order, as alice reads them. */
const holdScene = ({ inProject = false } = {}) => {
  const w = hWorld(), A = "ACTN-2026-0001-a", M = HV("alice");
  /** @type {string | null} the project's id */
  const P = inProject ? w.project("alice") : null;
  w.action(A, [...(P ? [`project: ${P}`] : []), ...hReceived(1)]);
  w.mark(A, 0, "legal", M, "a threatened suit");
  const holdsAt = () => {
    /** @type {HoldsOfAnswer | HoldsRefusal} */
    const read = w.h.holdsOf({ target: A, ord: 0, viewer: M });
    if (read.ok !== true) assert.fail(JSON.stringify(read).slice(0, 300));
    return read.holds.map((h) => h.hold);
  };
  return { w, A, M, P, holdsAt };
};
test("R19: actionhold, graded `reasoned` (K918), is refused without its reason on a legal pressure mark, with a code in JUSTIFICATION_REFUSALS, and accepted with one; a later statement corrects it forward, the earlier kept", () => {
  const { w, A, M, holdsAt } = holdScene();
  assert.equal(RUNGS.actionhold, "reasoned");
  for (const reason of [undefined, null, "", "   "]) {
    const before = dump(w.st.sql);
    /** @type {HoldAnswer} */
    const r = w.h.actionHold({ target: A, ord: 0, hold: "in_place", reason, viewer: M, author: M });
    const code = "reason" in r ? r.reason : undefined;
    assert.equal(code, "HOLD_REFUSED", JSON.stringify(reason));
    assert.ok(inFamily(code));
    assert.equal(dump(w.st.sql), before, "nothing written");
  }
  assert.equal(w.h.actionHold({ target: A, ord: 0, hold: "in_place", reason: "preserving the emails", viewer: M, author: M }).ok, true);
  assert.equal(w.h.actionHold({ target: A, ord: 0, hold: "in_place", reason: "and the texts", viewer: M, author: M }).ok, true);
  assert.deepEqual(holdsAt(), ["in_place", "in_place"]);
});

/* op-grades R8 (DEC-113; K1134 (3); action-holds R5, R6, was actions R56, R57): the release, graded `terminal` as a named
   exception to op-grades R3, driven at action-holds' interface. Its reason is backed by HOLD_REFUSED as `actionhold`'s is
   (in the justification family, nothing written). Its rung by what it does: it records, with the release, the projects
   it restarted (what R6's preview answered at that instant, the statement's projects); once released, the hold is not
   released again (HOLD_ALREADY_RELEASED), and the restarted projects stand released — no act takes a release back into
   the same hold: a later `in_place` is a new hold, stated anew, and the release stays in the record. */
test("R19: actionholdrelease, graded `terminal` (K1134), is refused without its reason (HOLD_REFUSED, in the family) and writes nothing; with one it records what it restarted — R57's answer — and cannot be walked back: released again is refused HOLD_ALREADY_RELEASED, and the release stays in the record under any later hold", () => {
  assert.equal(RUNGS.actionholdrelease, "terminal");
  const { w, A, M, P, holdsAt } = holdScene({ inProject: true });
  assert.equal(w.h.actionHold({ target: A, ord: 0, hold: "in_place", reason: "preserving the emails", viewer: M, author: M }).ok, true);
  for (const reason of [undefined, null, "", "   "]) {
    const before = dump(w.st.sql);
    /** @type {HoldAnswer} */
    const r = w.h.actionHoldRelease({ target: A, ord: 0, reason, viewer: M, author: M });
    const code = "reason" in r ? r.reason : undefined;
    assert.equal(code, "HOLD_REFUSED", JSON.stringify(reason));
    assert.ok(inFamily(code));
    assert.equal(dump(w.st.sql), before, "nothing written");
  }
  /** @type {HoldAnswer} */
  const preview = w.h.holdReleasePreview({ target: A, ord: 0, viewer: M });
  assert.equal(preview.ok, true, JSON.stringify(preview).slice(0, 300));
  if (!("restarts" in preview)) assert.fail(JSON.stringify(preview).slice(0, 300));
  /** @type {HoldAnswer} */
  const rel = w.h.actionHoldRelease({ target: A, ord: 0, reason: "the claim was withdrawn", viewer: M, author: M });
  assert.deepEqual([rel.ok, "hold" in rel ? rel.hold : undefined], [true, "released"], JSON.stringify(rel).slice(0, 300));
  if (!("restarted" in rel)) assert.fail(JSON.stringify(rel).slice(0, 300));
  assert.deepEqual(preview.restarts, [P], "the hold covers the action's own project, and nothing else holds it");
  assert.deepEqual(rel.restarted, preview.restarts, "the release records what the preview said it would restart");
  /** @type {HoldAnswer} */
  const after = w.h.holdReleasePreview({ target: A, ord: 0, viewer: M });
  if (!("restarts" in after)) assert.fail(JSON.stringify(after).slice(0, 300));
  assert.deepEqual(after.restarts, [], "released, it restarts nothing more");
  /** @type {HoldAnswer} */
  const again = w.h.actionHoldRelease({ target: A, ord: 0, reason: "once more", viewer: M, author: M });
  assert.equal("reason" in again ? again.reason : undefined, "HOLD_ALREADY_RELEASED", JSON.stringify(again).slice(0, 300));
  /* a later hold is stated anew; the release stays */
  assert.equal(w.h.actionHold({ target: A, ord: 0, hold: "in_place", reason: "a new threat", viewer: M, author: M }).ok, true);
  assert.deepEqual(holdsAt(), ["in_place", "released", "in_place"]);
});

/* R34 (DEC-116, N520): the docket's two reasoned acts and its attested post, driven at docket's interface over its
   fixture (real record-core, membership, credentials, promotion, provenance, publication tables and signatures). */
import * as dk from "../docket/fixture.mjs";
test("R19 R34: docketfile and docketdecline, graded `reasoned`, are refused without their reason with DOCKET_NO_REASON (in the family) and write nothing — the filing, its take-back and the manager's decline — and are accepted with one", () => {
  for (const op of ["docketfile", "docketdecline"]) assert.equal(RUNGS[op], "reasoned", op);
  /** @type {string[]} */
  const bad = [];
  for (const reason of [undefined, null, "", "   "]) {
    const w = dk.seeded();
    /* the act is refused DOCKET_NO_REASON, in the family, and writes nothing; else what it did joins `bad` */
    /** @param {string} label @param {() => object} act */
    const check = (label, act) => {
      const before = dump(w.st.sql);
      const r = act();
      if (!(r && okOf(r) !== true && reasonOf(r) === "DOCKET_NO_REASON" && inFamily(reasonOf(r)))) bad.push(`${label}: ${JSON.stringify(r).slice(0, 200)}`);
      else if (dump(w.st.sql) !== before) bad.push(`${label}: refused, but wrote`);
    };
    check(`file ${JSON.stringify(reason)}`, () => dk.file(w, { reason }));
    const f = dk.file(w);
    assert.equal(f.ok, true, JSON.stringify(f).slice(0, 300));
    check(`take back ${JSON.stringify(reason)}`, () => dk.file(w, { takesBack: f.entry, reason }));
    check(`decline ${JSON.stringify(reason)}`, () => w.docket.docketDecline({ entry: f.entry, reason, by: dk.V("alice"), viewer: dk.V("alice") }));
  }
  assert.deepEqual(bad, []);
  const w = dk.seeded();
  const f = dk.file(w);
  assert.equal(f.ok, true);
  const d = w.docket.docketDecline({ entry: f.entry, reason: "It contains redactions.", by: dk.V("alice"), viewer: dk.V("alice") });
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  const g = dk.file(w);
  if (!("entry" in g)) assert.fail(JSON.stringify(g).slice(0, 300));
  const t = dk.file(w, { takesBack: g.entry, reason: "filed in error" });
  assert.equal(t.ok, true, JSON.stringify(t).slice(0, 300));
});

test("R19: docketpost, graded `attested` (DEC-116), publishes only under the manager's own registered signature over the prepared statement — another member's key, or a signature over other bytes, is refused DOCKET_SIGNATURE_REFUSED and writes nothing; signed by the manager, it is posted", async () => {
  assert.equal(RUNGS.docketpost, "attested");
  const w = dk.seeded();
  const f = dk.file(w);
  assert.equal(f.ok, true);
  const p = dk.prepare(w, { kind: "response", entry: f.entry });
  assert.equal(p.ok, true, JSON.stringify(p).slice(0, 300));
  const before = dump(w.st.sql);
  for (const signature of [dk.sign(p, "bob"), dk.sign({ statement: p.statement + " " }, "alice")]) {
    const r = await w.docket.docketPost({ digest: p.digest, signature, acknowledged: true, by: dk.V("alice"), viewer: dk.V("alice") });
    if (!("reason" in r)) assert.fail(JSON.stringify(r).slice(0, 300));
    assert.equal(r.reason, "DOCKET_SIGNATURE_REFUSED", JSON.stringify(r).slice(0, 300));
  }
  assert.equal(dump(w.st.sql), before, "nothing written");
  const ok = await w.docket.docketPost({ digest: p.digest, signature: dk.sign(p, "alice"), acknowledged: true, by: dk.V("alice"), viewer: dk.V("alice") });
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 300));
});

/* R30 (K921, T21): `templateretire` and `factconfirm`, graded `reasoned`, driven at filing-templates' and local-facts'
   own interfaces over their fixtures (real record-core, membership and jurisdiction profiles). Each is called
   well-formed but without its account, then with one. */
import * as ft from "../filing-templates/fixture.mjs";
import * as lf from "../local-facts/fixture.mjs";
import { LOCAL_FACT_ACTS } from "../../../src/local-facts/index.mjs";

test("R19 R30: templateretire, graded `reasoned`, is refused without its reason with a code in JUSTIFICATION_REFUSALS — retiring a whole template by an approver, and withdrawing a draft by its author — and accepted with one", () => {
  assert.equal(RUNGS.templateretire, "reasoned");
  for (const reason of [undefined, null, "", "   "]) {
    const w = ft.seeded();
    const a = ft.approved(w);
    const whole = w.ft.templateRetire({ template: a.template, reason, by: ft.V("bob"), viewer: ft.V("bob") });
    if (!("reason" in whole)) assert.fail(`retire ${JSON.stringify(reason)}: ${JSON.stringify(whole).slice(0, 200)}`);
    assert.ok(JUSTIFICATION_REFUSALS.includes(whole.reason), `retire ${JSON.stringify(reason)}: ${JSON.stringify(whole).slice(0, 200)}`);
    const d = ft.draft(w, { name: "Another ask" });
    const one = w.ft.templateRetire({ template: d.template, version: d.version, reason, by: ft.V("alice"), viewer: ft.V("alice") });
    if (!("reason" in one)) assert.fail(`withdraw ${JSON.stringify(reason)}: ${JSON.stringify(one).slice(0, 200)}`);
    assert.ok(JUSTIFICATION_REFUSALS.includes(one.reason), `withdraw ${JSON.stringify(reason)}: ${JSON.stringify(one).slice(0, 200)}`);
  }
  const w = ft.seeded();
  const a = ft.approved(w);
  const ok = w.ft.templateRetire({ template: a.template, reason: "the law it relied on was repealed", by: ft.V("bob"), viewer: ft.V("bob") });
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 300));
  const d = ft.draft(w, { name: "Another ask" });
  const wd = w.ft.templateRetire({ template: d.template, version: d.version, reason: "drafted in error", by: ft.V("alice"), viewer: ft.V("alice") });
  assert.equal(wd.ok, true, JSON.stringify(wd).slice(0, 300));
});

test("R19 R30: factconfirm, graded `reasoned`, is refused without how the member checked, for each of its three acts, with a code in JUSTIFICATION_REFUSALS, and accepted with it; a later act supersedes it on read", () => {
  assert.equal(RUNGS.factconfirm, "reasoned");
  const w = lf.world();
  /** The fields an act carries beside how it was checked: a correction's value and source. @param {string} act */
  const fields = (act) => {
    if (act !== "correct") return {};
    const profile = w.status(lf.P.tz).profile;
    assert.ok(profile, "the fixture's office has a profile to correct");
    return { value: profile.value, source: "the office's posted notice" };
  };
  for (const act of LOCAL_FACT_ACTS)
    for (const how of [undefined, null, "", "   "]) {
      const r = w.act(lf.P.tz, act, { ...fields(act), how });
      assert.ok(inFamily(r.reason), `${act} ${JSON.stringify(how)}: ${JSON.stringify(r).slice(0, 200)}`);
    }
  for (const act of LOCAL_FACT_ACTS)
    assert.equal(w.act(lf.P.tz, act, { ...fields(act), how: "called the clerk's office" }).ok, true, act);
  assert.equal(w.status(lf.P.tz).status, "disputed", "the latest act, a dispute, governs on read");
  assert.equal(w.act(lf.P.tz, "confirm", { how: "checked the posted notice again" }).ok, true);
  assert.equal(w.status(lf.P.tz).status, "confirmed", "and a later confirmation supersedes it");
});

/* ============================================================ DEC-88 (K1038) and T22's four (K1019, K1023)
   R19's backing for every op DEC-88 banded `reasoned` and for T22's four new reasoned acts, each driven at its owning
   module's own interface over that module's fixture: called well-formed but without its authored reason (absent,
   empty, blank), it is refused with a code in JUSTIFICATION_REFUSALS and nothing is written to the record's tables; with
   the reason, it is accepted. Four acts' own words are their reason (`testify`, `transcribe`, `lead`, `goaldeclare`),
   refused absent (R19). K1025's four, whose grounds serve, follow in the tests after this block. */
import * as provFix from "../provenance/fixture.mjs";
import * as contentFix from "../content/fixture.mjs";
import * as obsFix from "../observation-log/fixture.mjs";
import * as entFix from "../entities/fixture.mjs";
import * as progFix from "../progressions/fixture.mjs";
import * as biasFix from "../bias/world.mjs";
import * as strengthFix from "../strength/fixture.mjs";
import * as reevalFix from "../reevaluation/fixture.mjs";
import * as intentFix from "../intent/fixture.mjs";
import * as pubFix from "../publication/fixture.mjs";
import * as caFix from "../case-authoring/fixture.mjs";
import * as stdFix from "../standards/fixture.mjs";
import * as filFix from "../filings/fixture.mjs";
import * as escFix from "../escalation/fixture.mjs";
import * as capFix from "../capture/fixture.mjs";
import * as monFix from "../monitoring/fixture.mjs";
/* T42 (N826; K2656): `inboxresolve` is driven at `doorbell`'s interface (its R3), never capture's copy (deleted T43) */
import * as dbFix from "../doorbell/fixture.mjs";

const WHYLESS = [undefined, "", "   "];
/** A database handle as these tests read one: `exec` answers a statement's rows (it is handed no bindings).
 *  @typedef {{readonly exec: (query: string, ...bindings: never[]) => Iterable<{readonly [column: string]: unknown}, unknown, undefined>}} TestSql */
/** Every table's rows, as one text, to tell whether an act wrote. @param {TestSql} sql @returns {string} */
const dump = (sql) => JSON.stringify([...sql.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")]
  .map(({ name }) => [name, [...sql.exec(`SELECT * FROM "${name}"`)]]));

/* Each case: `scene()` builds the module's world and answers `{ sql, act(why) }`, `sql` the world's record and `act`
   calling the method with `why` in the field that carries the act's reason (or its own words). */
/** A case's scene: its world's record, and the act called with `why` as its reason, answering as its owner answers.
 *  @typedef {{sql: TestSql, act: (why: string | undefined) => object | Promise<object>}} ReasonedScene */
const intentMeasured = async () => {
  const w = intentFix.seeded();
  w.entity("ENT-1"); w.entity("ENT-2"); w.relate("ENT-2", "ENT-1", "member_of"); w.define();
  await w.thread("ENT-1", { need: "A", award: "B" }); await w.thread("ENT-2", { award: "C" });
  return w;
};
const capHeld = () => {
  const f = capFix.fresh();
  const s = f.s;
  s.sql.exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES ('m1', 'c', 'member', 'active', '2026-01-01', '2026-01-01')`);
  s.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, prior_state, created, last_updated, bundle_sha, row_version, project)
              VALUES ('INFO-1', 'information', 'g', 'title INFO-1', 'collected', NULL, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 'x', 1, NULL)`);
  s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path) VALUES (?, 'INFO-1', 'x')`, capFix.H("1"));
  return f;
};
const MON_ADDR = "https://records.example.org/agenda", MON_P = "PROJ-2026-0400-p";
const monOwned = () => {
  const w = monFix.world();
  w.inProject(MON_P, { owner: "carol" });
  const a = w.monitored("INFO-2026-0400-a", MON_ADDR, "agenda v1", { freq: "weekly", lines: [`project: ${MON_P}`] });
  w.prov.recordReceipt({ address: MON_ADDR, addressNorm: MON_ADDR, captureSha: a.cap, retrieved: "2026-09-01T00:00:00Z",
    via: "direct", retrievalLocator: MON_ADDR, context: { authorityKind: "sweep", authority: "x", actorClass: "plane", actor: null, observe: false } });
  return w;
};

const REASONED_CASES = {
  testify: /** @returns {ReasonedScene} */ () => { const w = provFix.world();
    return { sql: w.st.sql, act: (why) => w.prov.testify({ words: why, observedAt: "2026-09-20", author: provFix.V("ruth") }) }; },
  transcribe: /** @returns {ReasonedScene} */ () => { const w = contentFix.world(); const a = w.cap("a"); w.doc("INFO-2026-0001-a", [a]); w.read(a.sha, { pageCount: 3 });
    return { sql: w.st.sql, act: (why) => w.content.transcribe({ bundleId: "INFO-2026-0001-a", extent: { kind: "pdf-page", page: 1 }, text: why,
      transcriber: contentFix.V("ty"), viewer: contentFix.V("ty") }) }; },
  transcriptionattest: /** @returns {ReasonedScene} */ () => { const w = contentFix.world(); const a = w.cap("a"); w.doc("INFO-2026-0001-a", [a]); w.read(a.sha, { pageCount: 3 });
    const t = w.content.transcribe({ bundleId: "INFO-2026-0001-a", extent: { kind: "pdf-page", page: 1 }, text: "In the year 1921",
      transcriber: contentFix.V("ty"), viewer: contentFix.V("ty") });
    assert.equal(t.ok, true, JSON.stringify(t).slice(0, 300));
    return { sql: w.st.sql, act: (why) => w.content.transcriptionAttest({ contentId: t.content_id, note: why, attestor: contentFix.V("zo"), viewer: contentFix.V("zo") }) }; },
  attesttext: /** @returns {ReasonedScene} */ () => { const w = contentFix.world(); const a = w.cap("a"); w.doc("INFO-2026-0001-a", [a]);
    w.read(a.sha, { pageCount: 3, chain: [{ step: "layer", tier: 1 }, { step: "ocr", engine: "t", version: "1", cap: "C", measured_by: "m" }] });
    return { sql: w.st.sql, act: (why) => w.content.attestText({ captureSha: a.sha, note: why, viewer: contentFix.V("bo"), member: contentFix.V("cy"), extent: { kind: "page", page: 1 } }) }; },
  lead: /** @returns {ReasonedScene} */ () => { const w = obsFix.world();
    return { sql: w.st.sql, act: (why) => w.obs.lead({ words: why, author: "alice" }) }; },
  leadlook: /** @returns {ReasonedScene} */ () => { const w = obsFix.world(); w.project("PROJ-A"); w.participant("PROJ-A", "alice");
    const L = w.obs.lead({ words: "the words", author: "alice" }).lead_id;
    return { sql: w.st.sql, act: (why) => w.obs.leadLook({ lead: L, state: "LOOKED_ABSENT", detail: why, looker: "alice", viewer: obsFix.V("alice") }) }; },
  leadshare: /** @returns {ReasonedScene} */ () => { const w = obsFix.world(); w.project("PROJ-A"); w.participant("PROJ-A", "alice");
    const L = w.obs.lead({ words: "the words", author: "alice" }).lead_id;
    return { sql: w.st.sql, act: (why) => w.obs.leadShare({ lead: L, project: "PROJ-A", reason: why, sharer: "alice", viewer: obsFix.V("alice") }) }; },
  entitycreate: /** @returns {ReasonedScene} */ () => { const w = entFix.world();
    return { sql: w.st.sql, act: (why) => w.e.createEntity({ kind: "body", label: "Port Board", note: why, declaredBy: "member:ann" }) }; },
  resolvetestify: /** @returns {ReasonedScene} */ () => { const w = entFix.world();
    const ent = w.e.createEntity({ note: "a subject the test registers", kind: "person", label: "Pat" }).entity_id;
    w.read("INFO-1", entFix.sha("r12"), [{ kind: "x", key: "1", label: "unrelated" }]);
    return { sql: w.st.sql, act: (why) => w.e.testify({ captureSha: entFix.sha("r12"), ref: "x:1", entityId: ent, basis: why, resolvedBy: "member:ann" }) }; },
  progressiondefine: /** @returns {ReasonedScene} */ () => { const w = progFix.world();
    const S = (o = {}) => ({ key: "a", cardinality: "1", required: "always", ...o });
    return { sql: w.st.sql, act: (why) => w.p.defineProgression({ progressionKey: "k", label: "L", stages: [S(), S({ key: "b", after: "a" })],
      declaredBy: "member:alice", citation: "Ord. 1", basis: why }) }; },
  biasadopt: /** @returns {Promise<ReasonedScene>} */ async () => { const w = biasFix.world(); await w.group("mo", "owner", "joiner");
    w.set("BIAS-2026-0001-a", [biasFix.S("s1")], "adopted", {});
    return { sql: w.sql, act: (why) => w.bias.biasAdopt({ bundleId: "BIAS-2026-0001-a", reason: why, author: "admin", identity: "member:admin",
      viewer: "admin", at: biasFix.T0 }) }; },
  strengthbar: /** @returns {ReasonedScene} */ () => { const w = strengthFix.world(); w.member(strengthFix.ADMIN, "admin");
    return { sql: w.st.sql, act: (why) => w.s.strengthBarSet({ reason: why, capture: "B", author: strengthFix.ADMIN }) }; },
  versionadopt: /** @returns {ReasonedScene} */ () => { const w = reevalFix.world(); const { U } = reevalFix;
    const OLD = "INFO-2026-0001-old", NEW = "INFO-2026-0002-new";
    const a = w.cap("a", "old"), b = w.cap("b", "new");
    w.doc(OLD, [a]); w.doc(NEW, [b]);
    w.read(a.sha, [U(0, "alpha"), U(1, "the budget was cut")]); w.read(b.sha, [U(0, "alpha"), U(1, "something else entirely")]);
    w.at(a.sha, "ex.org/doc", "2026-09-01T00:00:00Z"); w.at(b.sha, "ex.org/doc", "2026-09-20T00:00:00Z");
    const cid = w.passage(OLD, a.sha);
    w.inquiry("INQ-2026-0001-q", { legs: [{ target: OLD, content_id: cid }, { target: NEW }] });
    const [n] = w.r.raiseNotices({}).raised;
    if (!n) assert.fail("the changed version raises a notice");
    return { sql: w.st.sql, act: (why) => w.r.adoptVersion({ notice: n.notice, why, author: "alice", viewer: "class:admin" }) }; },
  goaldeclare: /** @returns {ReasonedScene} */ () => { const w = intentFix.seeded();
    return { sql: w.st.sql, act: (why) => w.i.declareGoal({ statement: why, bounds: "the 2026 procurement cycle", author: intentFix.V("bob") }) }; },
  aspirationdeclare: /** @returns {ReasonedScene} */ () => { const w = intentFix.seeded();
    return { sql: w.st.sql, act: (why) => w.i.declareAspiration({ scope: "member", owner: "bob", statement: why, author: intentFix.V("bob") }) }; },
  aspirationdeadend: /** @returns {ReasonedScene} */ () => { const w = intentFix.seeded();
    const declared = w.i.declareAspiration({ scope: "project", owner: w.P, statement: "Name every signatory", author: intentFix.V("bob") });
    if (!("aspiration" in declared)) assert.fail(JSON.stringify(declared).slice(0, 300));
    const a = declared.aspiration;
    return { sql: w.st.sql, act: (why) => w.i.recordDeadEnd({ aspiration: a, note: why, author: intentFix.V("bob") }) }; },
  objectivecondition: /** @returns {Promise<ReasonedScene>} */ async () => { const w = await intentMeasured();
    return { sql: w.st.sql, act: (why) => w.i.setCondition({ project: w.P, condition: intentFix.COND, reason: why, author: intentFix.V("bob"), viewer: intentFix.V("bob") }) }; },
  workobjective: /** @returns {Promise<ReasonedScene>} */ async () => { const w = await intentMeasured();
    assert.equal(w.i.setCondition({ reason: "Measured by the record.", project: w.P, condition: { ...intentFix.COND, relation: "member_of" },
      author: intentFix.V("bob"), viewer: intentFix.V("bob") }).ok, true);
    return { sql: w.st.sql, act: (why) => w.i.workObjective({ reason: why, project: w.P, author: intentFix.V("bob"), viewer: intentFix.V("bob"),
      run: { run: "R-1", principalPlane: "member:bob/tok", principalClaude: "acct", skillVersion: "bio-pack@3",
             bounds: [{ bound: "fetches", allowed: 10 }], contextType: "inquiry", contextId: "INQ-X" } }) }; },
  attribute: /** @returns {ReasonedScene} */ () => { const w = pubFix.planeWorld(); w.member("olive"); w.member("ann"); w.member("bo");
    const proj = w.project("Parks", "olive"); const obs = w.observe("ann");
    w.inquiry("INQ-2026-0001", { legs: [{ target: obs }] });
    w.prepare("CASE-2026-0001", 1, { project: proj, roles: [{ target: "INQ-2026-0001", version_sha: w.head("INQ-2026-0001") }], attributions: [{ observation: obs }] });
    return { sql: w.st.sql, act: (why) => {
      const r = w.op("attribute", { by: "ann" }, { caseId: "CASE-2026-0001", edition: 1, observation: obs, level: "group", reason: why });
      assert.ok(typeof r === "object" && r !== null, `the op answers an object: ${JSON.stringify(r)}`);
      return r; } }; },
  statementack: /** @returns {ReasonedScene} */ () => { const w = caFix.world();
    for (const m of ["alice", "bo"]) w.member(m);
    w.doc("INFO-2026-0001-a"); w.finding("INQ-2026-0001-q", [{ target: "INFO-2026-0001-a" }]);
    const P = w.project("Team", "alice", ["INQ-2026-0001-q"]); w.join(P, "bo");
    const pub = w.publish(P, "alice", ["INQ-2026-0001-q"]);
    /* T47 (N908 §5): the acknowledgement is case-inputs' since the split (K3116), driven on the real case-inputs the fixture
       builds beside case-authoring (`w.ci`) */
    return { sql: w.st.sql, act: (why) => w.ci.acknowledgeStatement({ viewer: caFix.V("bo"), caseId: pub.caseId, edition: 1, reason: why }) }; },
  standarddeclare: /** @returns {ReasonedScene} */ () => { const w = stdFix.seeded(); const p = w.passage().contentId;
    return { sql: w.st.sql, act: (why) => w.s.standardDeclare({ cite: stdFix.BYLAW, kind: "ordinance", issuer: "Port Ellery Selectboard", reason: why,
      text: [p], author: stdFix.V("bob"), viewer: stdFix.V("bob") }) }; },
  standardadopt: /** @returns {ReasonedScene} */ () => { const w = stdFix.seeded(); const text = w.passage().contentId;
    const proposed = w.s.standardPropose({ cite: stdFix.BYLAW, kind: "ordinance", issuer: "Port Ellery Selectboard", text: [text],
      why: "It governs the permits named in the act.", proposer: stdFix.V("carol") });
    if (proposed.ok !== true) assert.fail(JSON.stringify(proposed).slice(0, 300));
    const p = proposed.proposal;
    return { sql: w.st.sql, act: (why) => w.s.standardAdopt({ proposal: p.id, reason: why, author: stdFix.V("bob"), viewer: stdFix.V("bob") }) }; },
  counselpacket: /** @returns {ReasonedScene} */ () => { const w = filFix.world(); const A = w.action({ kind: "commitment_claim" });
    return { sql: w.st.sql, act: (why) => w.f.counselPacket({ reason: why, action: A, counsel: { name: "A. Counsel", organisation: "Test Chambers" },
      author: filFix.V("olive"), viewer: filFix.V("olive") }) }; },
  escalationopen: /** @returns {ReasonedScene} */ () => { const w = escFix.seeded();
    return { sql: w.st.sql, act: (why) => w.esc.escalationOpen({ determination: w.D, reason: why, author: escFix.V("bob"), viewer: escFix.V("bob") }) }; },
  escalationattach: /** @returns {ReasonedScene} */ () => { const w = escFix.seeded(); escFix.toStage(w, 2); const a = w.action({ project: w.P, restsOn: [w.D] });
    return { sql: w.st.sql, act: (why) => w.esc.escalationAttach({ id: w.E, action: a, reason: why, author: escFix.V("bob"), viewer: escFix.V("bob") }) }; },
  inboxresolve: /** @returns {Promise<ReasonedScene>} */ async () => { const f = dbFix.fresh({ evidence: dbFix.bucket(), env: { INSTANCE_NAME: "inst" } });
    const k = await f.c.knock({ content: "a tip", sourceAddress: "1.1.1.1" });
    if (!("knockId" in k)) assert.fail(JSON.stringify(k).slice(0, 300));
    return { sql: f.s.sql, act: (why) => f.c.inboxResolve({ knockId: k.knockId, status: "discarded", by: "member:m1", reason: why }) }; },
  /* T22's four */
  declinetoescalate: /** @returns {ReasonedScene} */ () => { const w = escFix.seeded();
    return { sql: w.st.sql, act: (why) => w.esc.declineToEscalate({ determination: w.D, reason: why, author: escFix.V("bob"), viewer: escFix.V("bob") }) }; },
  heldsetaside: /** @returns {ReasonedScene} */ () => { const f = capHeld();
    return { sql: f.s.sql, act: (why) => f.c.setAside({ ids: ["INFO-1"], reason: why, author: "member:m1", viewer: "member:m1" }) }; },
  heldrestore: /** @returns {ReasonedScene} */ () => { const f = capHeld();
    assert.equal(f.c.setAside({ ids: ["INFO-1"], reason: "not ours to hold", author: "member:m1", viewer: "member:m1" }).ok, true);
    return { sql: f.s.sql, act: (why) => f.c.restoreHeld({ ids: ["INFO-1"], reason: why, author: "member:m1", viewer: "member:m1" }) }; },
  addressfrequencyset: /** @returns {ReasonedScene} */ () => { const w = monOwned();
    return { sql: w.st.sql, act: (why) => w.m.addressFrequencySet({ address: MON_ADDR, frequency: "daily", reason: why === undefined ? undefined : "custom",
      reasonText: why, author: "carol", viewer: monFix.V("carol") }) }; },
};
/* What a reasoned act is given when it is given its reason: its owner's own word for it. `addressfrequencyset` takes a
   canned reason or `custom` with the member's words; `custom` with none is refused as an absent reason. */
const GIVEN = "the member's own account of why";
/* The code each owner answers, as RUNGS' comments name it (read from each module's checks: catalogue.test.mjs's R19). */
const CODE = { testify: "TESTIMONY_NO_WORDS", transcribe: "TRANSCRIBE_NO_TEXT", transcriptionattest: "ATTEST_NO_NOTE",
  attesttext: "ATTEST_NO_NOTE", lead: "LEAD_NO_WORDS", leadlook: "LEAD_LOOK_NO_DETAIL", leadshare: "LEAD_SHARE_NO_REASON",
  entitycreate: "ENTITY_NO_NOTE", resolvetestify: "NO_BASIS", progressiondefine: "NO_BASIS", biasadopt: "BIAS_ADOPTION_NO_REASON",
  strengthbar: "BAR_NO_REASON", versionadopt: "VERSION_ADOPT_NO_REASON", goaldeclare: "PURSUIT_UNSTATED",
  aspirationdeclare: "PURSUIT_UNSTATED", aspirationdeadend: "NO_NOTE", objectivecondition: "INTENT_NO_REASON",
  workobjective: "INTENT_NO_REASON", attribute: "ATTRIBUTION_NO_REASON", statementack: "STATEMENT_ACK_NO_REASON",
  standarddeclare: "STANDARD_NO_REASON", standardadopt: "STANDARD_NO_REASON", counselpacket: "PACKET_NO_REASON",
  escalationopen: "ESCALATION_NO_REASON", escalationattach: "ESCALATION_NO_REASON", inboxresolve: "RESOLVE_NO_REASON",
  declinetoescalate: "ESCALATION_NO_REASON", heldsetaside: "SET_ASIDE_NO_REASON", heldrestore: "SET_ASIDE_NO_REASON",
  addressfrequencyset: "FREQUENCY_NO_REASON" };
/* The reasoned ops the cases above drive, written out so each case and code is named by a name the checker reads (S3). */
/** @type {Array<keyof typeof REASONED_CASES & keyof typeof CODE>} */
const REASONED_OPS = ["testify", "transcribe", "transcriptionattest", "attesttext", "lead", "leadlook", "leadshare", "entitycreate",
  "resolvetestify", "progressiondefine", "biasadopt", "strengthbar", "versionadopt", "goaldeclare", "aspirationdeclare",
  "aspirationdeadend", "objectivecondition", "workobjective", "attribute", "statementack", "standarddeclare", "standardadopt",
  "counselpacket", "escalationopen", "escalationattach", "inboxresolve", "declinetoescalate", "heldsetaside", "heldrestore",
  "addressfrequencyset"];

test("R19: every op DEC-88 bands `reasoned` and T22's four, called well-formed without its authored reason (or words), is refused with a code in JUSTIFICATION_REFUSALS and writes nothing; given one, it is accepted", async () => {
  const want = [...REASONED_OPS].sort();
  assert.deepEqual(want, [...Object.keys(REASONED_CASES)].sort(), "every case here is driven");
  assert.deepEqual(want, Object.keys(CODE).sort(), "every reasoned op that asks a reason has its case and its code here");
  for (const op of want) assert.equal(RUNGS[op], "reasoned", op);
  /** @type {string[]} */
  const bad = [];
  for (const op of want) {
    for (const why of WHYLESS) {
      const { sql, act } = await REASONED_CASES[op]();
      assert.ok(sql, `${op}: the fixture's record`);
      const before = dump(sql);
      const r = await act(why);
      const code = codeOf(r);
      if (!(r && okOf(r) !== true && inFamily(code) && code === CODE[op])) bad.push(`${op} ${JSON.stringify(why)}: ${JSON.stringify(r).slice(0, 200)}`);
      else if (dump(sql) !== before) bad.push(`${op} ${JSON.stringify(why)}: refused, but wrote`);
    }
    const { act } = await REASONED_CASES[op]();
    const ok = await act(GIVEN);
    if (!(ok && (okOf(ok) === true || startedOf(ok) === true))) bad.push(`${op} with its reason: ${JSON.stringify(ok).slice(0, 300)}`);
  }
  assert.deepEqual(bad, []);
});

/* K3152 (T47): `adminremove` is one of `REAUTH_ACTS` since op-declarations R58, so the plane asks for the password again
   (credentials R66, admission R25) before it routes the act, and that question is not routed to the store until the
   plane's L11 job; its reason refusal is driven here at membership's own interface (its R7), as the other owners' are. */
import { world as memWorld } from "../membership/fixture.mjs";
test("R19: membership's adminremove, graded `reasoned`, is refused without the administrator's reason with NO_REASON (membership R7), in JUSTIFICATION_REFUSALS, writing nothing, and the vote is accepted with it", async () => {
  assert.equal(RUNGS.adminremove, "reasoned");
  /* three administrators (admin, second, third); admin's vote stands, so second's is the one that carries */
  const scene = async () => {
    const w = await memWorld().group();
    assert.equal((await w.m.memberAdd({ memberId: "third", cover: "c3", role: "admin", by: "admin" })).reason, "CONSENSUS_REQUIRED");
    const e = await w.m.adminEndorse({ memberId: "third", by: "second" });
    assert.equal((await w.m.enroll({ invite: e.invite, handle: "third", password: "third-passphrase-x" })).ok, true);
    assert.equal(w.m.adminRemove({ memberId: "third", by: "admin", reason: "the first vote" }).reason, "VOTES_SHORT");
    return w;
  };
  for (const why of WHYLESS) {
    const w = await scene();
    const before = dump(w.sql);
    /* an absent reason is no `reason` member at all */
    const r = why === undefined ? w.m.adminRemove({ memberId: "third", by: "second" })
      : w.m.adminRemove({ memberId: "third", by: "second", reason: why });
    assert.equal(r.ok, false, JSON.stringify(why));
    assert.equal(r.reason, "NO_REASON", JSON.stringify(r).slice(0, 200));
    assert.ok(inFamily(r.reason));
    assert.equal(dump(w.sql), before, `${JSON.stringify(why)}: refused, but wrote`);
  }
  const w = await scene();
  const ok = w.m.adminRemove({ memberId: "third", by: "second", reason: GIVEN });
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 300));
});

/* K1025's four (R19): an act op-grades R1 bands `reasoned` whose recorded grounds serve as its reason is backed by those grounds
   and is not refused for a reason it does not take. Each is driven at its owner's interface: refused, with nothing
   written, where the grounds are absent; accepted with its grounds and no further reason. */
import * as conFix from "../consequences/fixture.mjs";
/** @import { Given } from "../../../src/consequences/index.mjs" */
import * as actFix from "../actions/fixture.mjs";

test("R19: resolve is backed by its recorded grounds — each resolution it writes records its `basis` (the matched string) and its `method`, on every tier — and takes no reason", () => {
  assert.equal(RUNGS.resolve, "reasoned");
  const w = entFix.world();
  w.e.createEntity({ note: "a subject the test registers", kind: "office", label: "Harbour Office" });
  w.read("INFO-1", entFix.sha("r9"), [{ kind: "doc", key: "9", label: "harbour  OFFICE" }]);
  const r = w.e.resolve({ captureSha: entFix.sha("r9"), resolvedBy: entFix.MACHINE });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  if (!("resolved" in r)) assert.fail(JSON.stringify(r).slice(0, 300));
  assert.ok(r.resolved.length > 0, "the instrument resolves something");
  for (const x of r.resolved) assert.ok("basis" in x && typeof x.basis === "string" && x.basis.length > 0 && "method" in x && typeof x.method === "string" && x.method.length > 10, JSON.stringify(x));
  const stored = w.rows(`SELECT basis, method FROM resolutions`);
  assert.ok(stored.length > 0 && stored.every((x) => typeof x.method === "string" && x.method.length > 10 && typeof x.basis === "string"));
});

test("R19: actioncorrespond and filingsent are backed by their grounds — refused NEITHER_CAPTURE_NOR_TESTIMONY, nothing written, with neither the bytes nor the member's account — and accepted on an account, with no further reason", async () => {
  for (const op of ["actioncorrespond", "filingsent"]) assert.equal(RUNGS[op], "reasoned", op);
  const A = "ACTN-2026-0001-a", M = actFix.V("alice");
  /* `c` records a sent entry whose account is `account` */
  const corr = () => { const w = actFix.world(); w.doc("INFO-2026-0001-d"); w.action(A);
    return { w, c: /** @param {string | undefined} account */ (account) =>
      w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account, viewer: M, author: M }) }; };
  for (const account of [undefined, "", "   "]) {
    const { w, c } = corr(); const before = dump(w.st.sql);
    const refused = c(account);
    if (!("reason" in refused)) assert.fail(`${JSON.stringify(account)}: ${JSON.stringify(refused).slice(0, 300)}`);
    assert.equal(refused.reason, "NEITHER_CAPTURE_NOR_TESTIMONY", JSON.stringify(account));
    assert.equal(dump(w.st.sql), before, "nothing written");
  }
  const ok = corr().c("we asked");
  if (!("held_as" in ok)) assert.fail(JSON.stringify(ok).slice(0, 300));
  assert.deepEqual([ok.ok, ok.held_as], [true, "testimony"], JSON.stringify(ok).slice(0, 300));
  const sent = async () => {
    const x = filFix.world(); const act = x.action({});
    const d = x.f.filingPrepare({ action: act, text: filFix.WORDS, preparer: filFix.MACHINE, viewer: filFix.MACHINE });
    assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
    /** @type {UnstatedRead} */
    const ap = await x.f.filingApprove({ filing: d.id, author: filFix.V("bo"), viewer: filFix.V("bo"), text: d.text.replace("[UNFILLED: law]", filFix.LAW) });
    assert.equal(ap.ok, true, JSON.stringify(ap).slice(0, 300));
    /* `send` records the filing sent, from the account `o` names */
    return { x, send: /** @param {{account: string | null | undefined}} [o] @returns {UnstatedRead} */ (o = { account: "handed to the clerk" }) =>
      x.f.filingRecordSent({ filing: d.id, at: "2026-09-29", medium: "in person", account: o.account, author: filFix.V("bo"), viewer: filFix.V("bo") }) };
  };
  for (const account of [undefined, null, ""]) {
    const { x, send } = await sent(); const before = dump(x.st.sql);
    assert.equal((await send({ account })).reason, "NEITHER_CAPTURE_NOR_TESTIMONY", JSON.stringify(account));
    assert.equal(dump(x.st.sql), before, "nothing written");
  }
  const s = await (await sent()).send();
  assert.equal(s.ok, true, JSON.stringify(s).slice(0, 300));
});

test("R19: consequencerecord is backed by its arms — the assessed arm's absent rationale refused NO_RATIONALE (in the family), nothing written; the computed arm accepted on its operands and the undetermined arm on its stated why, neither asked a further reason", () => {
  assert.equal(RUNGS.consequencerecord, "reasoned");
  const S = "STD-2026-0001-law";
  /* `record` records a consequence of the scene's determination, by alice, with the measure and basis given */
  const scene = () => { const w = conFix.world(); const D = w.determination("CONF-2026-0001-act", w.P, { [S]: "noncompliant" });
    /** @param {Given} measure @param {Given} basis */
    const record = (measure, basis) => w.c.consequenceRecord({ determination: D, standard: S,
      affected: { kind: "service", description: "library hours" }, period: { from: "2026-01-01", to: "2026-03-31" },
      author: conFix.V("alice"), measure, basis });
    return { w, record }; };
  for (const rationale of [undefined, "", "   "]) {
    const { w, record } = scene(); const before = dump(w.st.sql);
    const r = record({ unit: "time", range: { low: 10, high: 20 } }, { rationale, rests_on: [] });
    assert.ok(!(r instanceof Promise), "consequenceRecord answers at once");
    if (!("reason" in r)) assert.fail(JSON.stringify(r).slice(0, 200));
    assert.equal(r.reason, "NO_RATIONALE", JSON.stringify(r).slice(0, 200));
    assert.ok(inFamily(r.reason));
    assert.equal(dump(w.st.sql), before, "nothing written");
  }
  const a = scene();
  const assessed = a.record({ unit: "time", range: { low: 10, high: 20 } }, { rationale: "the schedule shows fewer hours", rests_on: [] });
  assert.ok(!(assessed instanceof Promise), "consequenceRecord answers at once");
  if (assessed.ok !== true) assert.fail(JSON.stringify(assessed).slice(0, 300));
  assert.deepEqual([assessed.ok, assessed.part?.state], [true, "assessed"], JSON.stringify(assessed).slice(0, 300));
  const c = scene();
  const x = c.w.figure("INFO-2026-0003-c", "Rate 0.1"), y = c.w.figure("INFO-2026-0004-d", "Rate 0.2");
  const computed = c.record({ unit: "money", currency: "USD" },
    { op: "sum", operands: [{ content: x, figure: "0.1" }, { content: y, figure: "0.2" }] });
  assert.ok(!(computed instanceof Promise), "consequenceRecord answers at once");
  if (computed.ok !== true) assert.fail(JSON.stringify(computed).slice(0, 300));
  assert.deepEqual([computed.ok, computed.part?.state], [true, "computed"], JSON.stringify(computed).slice(0, 300));
  if (!computed.part.computation) assert.fail(JSON.stringify(computed.part).slice(0, 300));
  assert.equal(computed.part.computation.operands.length, 2, "its grounds are recorded");
  const u = scene();
  const undetermined = u.record({ unit: "count" }, { why: "not_in_record" });
  assert.ok(!(undetermined instanceof Promise), "consequenceRecord answers at once");
  if (undetermined.ok !== true) assert.fail(JSON.stringify(undetermined).slice(0, 300));
  assert.deepEqual([undetermined.ok, undetermined.part?.state, undetermined.part?.undetermined?.code], [true, "undetermined", "not_in_record"]);
  const und = undetermined.part.undetermined;
  if (!und || und.why === null) assert.fail(JSON.stringify(undetermined.part).slice(0, 300));
  assert.ok(und.why.length > 10, "its why is stated");
});

/* DEC-88's two `terminal` acts: each cannot be walked back — an ended escalation takes no further act and is never
   reopened (escalation R14), and a filing is approved at most once (filings R6, ALREADY_APPROVED). */
test("R19: escalationend and filingapprove, graded `terminal` (DEC-88), cannot be walked back — a second approval is refused ALREADY_APPROVED, and no act moves an ended escalation", async () => {
  assert.deepEqual([RUNGS.escalationend, RUNGS.filingapprove], ["terminal", "terminal"]);
  const x = filFix.world(); const act = x.action({});
  const d = x.f.filingPrepare({ action: act, text: filFix.WORDS, preparer: filFix.MACHINE, viewer: filFix.MACHINE });
  if (!("text" in d) || typeof d.text !== "string") assert.fail(JSON.stringify(d).slice(0, 300));
  const text = d.text.replace("[UNFILLED: law]", filFix.LAW);
  assert.equal((await x.f.filingApprove({ filing: d.id, text, author: filFix.V("bo"), viewer: filFix.V("bo") })).ok, true);
  /** @type {UnstatedRead} */
  const again = await x.f.filingApprove({ filing: d.id, text: text + " Amended.", author: filFix.V("bo"), viewer: filFix.V("bo") });
  assert.equal(again.reason, "ALREADY_APPROVED", JSON.stringify(again).slice(0, 300));
  /* an escalation's end, reached through escalation's own fixture, and every act after it refused */
  /* an escalation ended on R14's conditions (compliance restored for both standards, consequences addressed) over
     escalation's own fixture, then every act on it refused */
  const w = escFix.seeded();
  w.clock.now = "2026-09-20T00:00:00Z";
  escFix.opened(w);
  const held = w.determinations.get(w.D);
  if (!held) assert.fail("the escalation's determination is held");
  w.determine({ project: w.P, act: held.act.id, at: "2026-09-21T00:00:00Z",
    outcomes: [{ standard: "STD-2026-0001-a", outcome: "compliant" }, { standard: "STD-2026-0002-b", outcome: "compliant" }] });
  w.addressedBy.set(w.D, { state: "addressed", parts: [{ id: "CONS-2026-0001-p" }] });
  w.clock.now = "2026-09-22T00:00:00Z";
  const end = w.esc.escalationEnd({ id: w.E, author: escFix.V("bob"), viewer: escFix.V("bob") });
  assert.deepEqual([end.ok, end.state], [true, "ended"], JSON.stringify(end).slice(0, 300));
  const endAgain = w.esc.escalationEnd({ id: w.E, author: escFix.V("bob"), viewer: escFix.V("bob") });
  if (!("reason" in endAgain)) assert.fail(JSON.stringify(endAgain).slice(0, 300));
  assert.equal(endAgain.reason, "ALREADY_ENDED");
  for (const r of [w.esc.escalationResume({ id: w.E, author: escFix.V("bob"), viewer: escFix.V("bob") }),
                   w.esc.escalationSuspend({ id: w.E, reason: "again", author: escFix.V("bob"), viewer: escFix.V("bob") }),
                   w.esc.escalationAdvance({ id: w.E, to: 2, reason: "again", author: escFix.V("bob"), viewer: escFix.V("bob") })])
    assert.notEqual(r.ok, true, JSON.stringify(r).slice(0, 200));
  assert.equal(w.esc.escalationRead({ id: w.E, viewer: escFix.V("bob") }).state, "ended", "never reopened");
});

/* op-grades R10 (DEC-96 items 1, 2; N520, N522): case-import's four reasoned acts, driven at case-import's interface over its
   fixture (real record-core, membership, strength and accepted-work tables; case-checker's answer scripted). Each is
   called well-formed but without its account — absent, null, empty, blank, or past its 2,000-character bound — and is
   refused with its owner's code, in the family, writing nothing; with it, it is accepted. Each is corrected forward and
   never erased: a withdrawn acceptance and a cleared flag stay in the record. The two `undetermined` writes ask no reason
   at all: an import and a completion are accepted with none given. */
import * as ci from "../case-import/fixture.mjs";
/** @import { AcceptArgs } from "../../../src/case-import/index.mjs" */
/* The fields a test gives anew over an act's own: each of the act's arguments, as case-import states them. */
/** `withdrawAcceptance`'s. @typedef {{import?: unknown, edition?: unknown, reason?: unknown, by?: unknown, viewer?: unknown}} WithdrawFields */
/** `flagImported`'s. @typedef {{import?: unknown, edition?: unknown, finding?: unknown, issue?: unknown, by?: unknown, viewer?: unknown}} FlagFields */
/** `clearFlag`'s. @typedef {{flag?: unknown, reason?: unknown, by?: unknown, viewer?: unknown}} ClearFields */
test("R19: importaccept, importacceptwithdraw, importflag and importflagclear, graded `reasoned`, are refused without their account with IMPORT_ACCEPT_NO_REASON or IMPORT_FLAG_NO_ISSUE (in the family) and write nothing, are accepted with it, and are corrected forward: the acceptance and the flag stay in the record", async () => {
  for (const op of ["importaccept", "importacceptwithdraw", "importflag", "importflagclear"]) assert.equal(RUNGS[op], "reasoned", op);
  const scene = async () => {
    const w = ci.seeded();
    const a = await ci.imp(w);
    assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
    const by = ci.V("alice"), viewer = ci.V("alice");
    /* the flag `importflagclear` clears, once one is raised */
    /** @type {{flag?: unknown}} */
    const held = {};
    /* each act by alice, with `x`'s fields given anew over its own */
    const acts = {
      importaccept: /** @param {AcceptArgs} x */ (x) => w.ci.acceptImported({ import: a.import, edition: 1, findings: [ci.F1],
        checked: "every passage against its document", reason: "the chain holds", by, viewer, ...x }),
      importacceptwithdraw: /** @param {WithdrawFields} x */ (x) => w.ci.withdrawAcceptance({ import: a.import, edition: 1,
        reason: "the source corrected it", by, viewer, ...x }),
      importflag: /** @param {FlagFields} x */ (x) => w.ci.flagImported({ import: a.import, edition: 1, finding: ci.F1,
        issue: "the payroll figure is a year off", by, viewer, ...x }),
      importflagclear: /** @param {ClearFields} x */ (x) => w.ci.clearFlag({ flag: held.flag, reason: "checked against the budget: it is right",
        by, viewer, ...x }),
    };
    /* what each act needs standing before it: a withdrawal an acceptance in force, a clear an open flag */
    const standing = { importacceptwithdraw: () => assert.equal(acts.importaccept({}).ok, true),
                       importflagclear: () => { const f = acts.importflag({}); assert.equal(f.ok, true); held.flag = "flag" in f ? f.flag : undefined; } };
    return { w, a, acts, held, standing };
  };
  /* the act's own account fields, each withheld in turn */
  const FIELDS = { importaccept: ["checked", "reason"], importacceptwithdraw: ["reason"], importflag: ["issue"], importflagclear: ["reason"] };
  const CODES = { importaccept: "IMPORT_ACCEPT_NO_REASON", importacceptwithdraw: "IMPORT_ACCEPT_NO_REASON",
                  importflag: "IMPORT_FLAG_NO_ISSUE", importflagclear: "IMPORT_FLAG_NO_ISSUE" };
  /** @type {Array<keyof typeof FIELDS>} */
  const OPS = ["importaccept", "importacceptwithdraw", "importflag", "importflagclear"];
  assert.deepEqual(OPS, Object.keys(FIELDS), "every act's fields are withheld in turn");
  /** @type {string[]} */
  const bad = [];
  for (const op of OPS)
    for (const field of FIELDS[op])
      for (const why of [undefined, null, "", "   ", "x".repeat(2001)]) {
        const s = await scene();
        if (op === "importacceptwithdraw") s.standing.importacceptwithdraw();
        else if (op === "importflagclear") s.standing.importflagclear();
        const snap = s.w.snapshot();
        const r = s.acts[op]({ [field]: why });
        if (!(r && okOf(r) !== true && reasonOf(r) === CODES[op] && inFamily(reasonOf(r)))) bad.push(`${op} ${field}=${JSON.stringify(why)?.slice(0, 20)}: ${JSON.stringify(r).slice(0, 200)}`);
        else if (JSON.stringify(s.w.snapshot()) !== JSON.stringify(snap)) bad.push(`${op} ${field}: refused, but wrote`);
      }
  assert.deepEqual(bad, []);
  /* with the account: accepted, and corrected forward — the withdrawn acceptance and the cleared flag are kept */
  const s = await scene();
  assert.equal(s.acts.importaccept({}).ok, true);
  assert.equal(s.acts.importacceptwithdraw({}).ok, true);
  assert.equal(s.w.count("case_import_acceptances"), 1, "the acceptance stays in the history after its withdrawal");
  assert.equal(s.acts.importaccept({ reason: "accepted again after the correction" }).ok, true, "a later acceptance moves it forward");
  const f = s.acts.importflag({});
  assert.equal(f.ok, true, JSON.stringify(f).slice(0, 300));
  s.held.flag = "flag" in f ? f.flag : undefined;
  assert.equal(s.acts.importflagclear({}).ok, true);
  assert.equal(s.w.count("case_import_flags"), 1, "the flag stays in the history after its clear");
});

test("R24: caseimport and caseimportdocument, stated absent (`undetermined`) and never ranked, ask no authored reason — each is accepted with none given", async () => {
  const w = ci.seeded();
  const LETTER = ci.bytes("%PDF the letter the case relies on");
  w.script.set(ci.F2, { role: "supporting", result: "recreated_in_part", missing: [{ sha: ci.sha(LETTER), words: "the letter" }],
                        pair: { capture: { state: "graded", grade: "D" }, connection: { state: "graded", grade: "D" } } });
  const a = await ci.imp(w);
  assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
  const c = await w.ci.completeImportedDocument({ import: a.import, edition: 1, bytes: LETTER, by: ci.V("bob"), viewer: ci.V("bob") });
  assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
  for (const op of ["caseimport", "caseimportdocument"]) {
    assert.equal(RUNG_ABSENT[op]?.ground, "undetermined", op);
    assert.ok(!Object.hasOwn(RUNGS, op), op);
  }
});
