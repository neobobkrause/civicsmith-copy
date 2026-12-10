/* affordances: R19's backing for every op op-grades' `t45.mjs` grades `reasoned` (its R32), each driven at its owning
   module's own interface over that module's own fixture, as t41-backing.test.mjs drives T41's and backing.test.mjs's
   REASONED_CASES drive DEC-88's: called well-formed but without its authored reason (absent, empty, blank, and null where
   the owner takes it), it is refused with its owner's code, which is in JUSTIFICATION_REFUSALS, and writes nothing;
   called with it, it is accepted. The last test holds the list driven here to the ops `t45.mjs` grades `reasoned`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { JUSTIFICATION_REFUSALS, RUNGS } from "../../../src/op-grades/index.mjs";
import { T45_RUNGS } from "../../../src/op-grades/t45.mjs";
/* Every op t45.mjs grades, written out so each of its rungs is read by a name the checker reads (S3); the list test
   holds it to t45.mjs's own keys. */
/** @type {Array<keyof typeof T45_RUNGS>} */
const T45_OPS = ["publishcheck", "filingsecondapprove", "scenariosetaside", "scenariorestore", "planpause",
  "planresume", "actionscope", "projectscopeset", "projectapprovalset", "successrevise", "cureunlink", "ruledraft",
  "rulewithdraw", "followend", "actionpromise", "actionreplybearing", "actionbearingpropose", "curelink",
  "matteroutcomeset", "plancomment", "declaredstakeset"];

/* Each op driven below, by its owner, is recorded as it is driven; the last test holds the set to the ops t45.mjs grades. */
/** @type {Set<string>} */
const DRIVEN = new Set();

/** A reason as an act is handed it: absent (undefined), empty, blank, null where the owner takes it, or the member's own.
 *  @typedef {string | null | undefined} Why */
/** A row of a fixture's table, column to value. @typedef {{readonly [column: string]: unknown}} TableRow */
/** A fixture's SQL, as `dump` reads it: one statement, answering its rows. @typedef {{readonly exec: (q: string, ...args: never[]) => Iterable<TableRow, unknown, undefined>}} Sql */
/** One scene of an op's backing: the fixture's SQL, and the act called with a reason.
 *  @typedef {{sql: Sql, act: (why: Why) => object | Promise<object>}} Scene */

/** @type {Why[]} */
const WHYLESS = [undefined, "", "   "];
const GIVEN = "the member's own account of why";
/** @param {Sql} sql @returns {string} */
const dump = (sql) => JSON.stringify([...sql.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")]
  .map(({ name }) => [name, [...sql.exec(`SELECT * FROM "${name}"`)]]));
/** An answer's `ok`, absent (undefined) where it carries none. @param {object} r @returns {unknown} */
const okOf = (r) => ("ok" in r ? r.ok : undefined);
/** An answer's refusal code: its `code`, else its `reason`, absent where it carries neither. @param {object} r @returns {unknown} */
const codeOf = (r) => ("code" in r && r.code !== null && r.code !== undefined ? r.code : "reason" in r ? r.reason : undefined);

/* The backing of one op: graded `reasoned` in t45.mjs and RUNGS; for each reasonless `why`, over a fresh scene, refused
   with `code`, in the family, writing nothing; over a fresh scene, with a reason, accepted. `scene()` answers
   `{ sql, act(why) }`, `sql` the fixture's record and `act` calling the owner's method with `why` in its reason field
   (absent when `undefined`). */
/** @param {string} op the op driven, written out at each call @param {string} code the owner's refusal
 *  @param {() => Scene | Promise<Scene>} scene @param {{whys?: Why[]}} [opts] */
async function backed(op, code, scene, { whys = WHYLESS } = {}) {
  DRIVEN.add(op);
  const named = T45_OPS.find((o) => o === op);
  if (named === undefined) assert.fail(`${op} is not an op t45.mjs grades`);
  assert.equal(T45_RUNGS[named], "reasoned", op);
  assert.equal(RUNGS[op], "reasoned", op);
  for (const why of whys) {
    const { sql, act } = await scene();
    assert.ok(sql, `${op}: the fixture's record`);
    const before = dump(sql);
    const r = await act(why);
    const got = codeOf(r);
    assert.notEqual(okOf(r), true, `${op} ${JSON.stringify(why)}: accepted without its reason: ${JSON.stringify(r).slice(0, 300)}`);
    assert.equal(got, code, `${op} ${JSON.stringify(why)}: ${JSON.stringify(r).slice(0, 300)}`);
    assert.ok(typeof got === "string" && JUSTIFICATION_REFUSALS.includes(got), `${op}: ${got} is not in JUSTIFICATION_REFUSALS`);
    assert.equal(dump(sql), before, `${op} ${JSON.stringify(why)}: refused, but wrote`);
  }
  const { act } = await scene();
  const ok = await act(GIVEN);
  assert.equal(okOf(ok), true, `${op}: refused with its reason: ${JSON.stringify(ok).slice(0, 300)}`);
}

/* ---- action-plans (R39, R40) ---- */
import * as apFix from "../action-plans/fixture.mjs";

test("R19: action-plans' scenariosetaside, scenariorestore, planpause and planresume, graded `reasoned` (op-grades R32), are refused without the member's reason with PLAN_NO_REASON (action-plans R39, R40), in JUSTIFICATION_REFUSALS, writing nothing, and accepted with it", async () => {
  /* bob's stamps, as the fixture's `by` gives them */
  const { author, viewer } = apFix.by("bob");
  /* a plan bob opened, with scenario 2 in use; `aside` sets it aside first, for its restore */
  const planned = ({ aside = false } = {}) => {
    const w = apFix.seeded();
    apFix.opened(w);
    const s = w.ap.scenarioSet({ plan: w.PL, scenario: 2, name: "S2",
      phases: [{ id: "p2", name: "P2", options: [], starts: "plan_start", checkpoint: { after_days: 3 } }], author, viewer });
    assert.equal(s.ok, true, JSON.stringify(s).slice(0, 300));
    if (aside) assert.equal(w.ap.scenarioSetAside({ plan: w.PL, scenario: 2, reason: "Not now", author, viewer }).ok, true);
    return { sql: w.st.sql, ap: w.ap, PL: w.PL };
  };
  await backed("scenariosetaside", "PLAN_NO_REASON", () => { const { sql, ap, PL } = planned();
    return { sql, act: (why) => (why === undefined ? ap.scenarioSetAside({ plan: PL, scenario: 2, author, viewer })
      : ap.scenarioSetAside({ plan: PL, scenario: 2, reason: why, author, viewer })) }; });
  await backed("scenariorestore", "PLAN_NO_REASON", () => { const { sql, ap, PL } = planned({ aside: true });
    return { sql, act: (why) => (why === undefined ? ap.scenarioRestore({ plan: PL, scenario: 2, author, viewer })
      : ap.scenarioRestore({ plan: PL, scenario: 2, reason: why, author, viewer })) }; });
  await backed("planpause", "PLAN_NO_REASON", () => { const { sql, ap, PL } = planned();
    return { sql, act: (why) => (why === undefined ? ap.planPause({ id: PL, look_again: "2026-11-01", author, viewer })
      : ap.planPause({ id: PL, look_again: "2026-11-01", reason: why, author, viewer })) }; });
  await backed("planresume", "PLAN_NO_REASON", () => { const { sql, ap, PL } = planned();
    assert.equal(ap.planPause({ id: PL, reason: "Waiting on the audit", author, viewer }).ok, true);
    return { sql, act: (why) => (why === undefined ? ap.planResume({ id: PL, author, viewer })
      : ap.planResume({ id: PL, reason: why, author, viewer })) }; });
});

/* ---- action-records (was actions R87; T47, N961 §5: moved with the split, K3128) ---- */
import * as acFix from "../actions/fixture.mjs";
import { actionRecordsOf } from "../../../src/action-records/index.mjs";

test("R19: action-records' actionscope (actions' until the split), graded `reasoned` (op-grades R32), is refused without the member's reason with SCOPE_NO_REASON, in JUSTIFICATION_REFUSALS, writing nothing, and accepted with it", async () => {
  const B = "ACTN-2026-0002-b", M = acFix.V(acFix.ALICE);
  await backed("actionscope", "SCOPE_NO_REASON", () => {
    const w = acFix.world();
    w.promote(B, acFix.actionMd(B, [...acFix.CP, "action_kind: other"]));
    const records = actionRecordsOf(w.host);
    return { sql: w.st.sql, act: (why) => (why === undefined ? records.actionScope({ target: B, confidential: true, viewer: M, author: M })
      : records.actionScope({ target: B, confidential: true, reason: why, viewer: M, author: M })) };
  });
});

/* ---- project-roster (R21, R24) ---- */
import * as prFix from "../project-roster/fixture.mjs";

test("R19: project-roster's projectscopeset and projectapprovalset, graded `reasoned` (op-grades R32), are refused without the member's reason (null too) with NO_REASON (project-roster R21, R24), in JUSTIFICATION_REFUSALS, writing nothing, and accepted with it", async () => {
  const hidden = async () => { const w = await prFix.world().group("ann", "bob"); w.owned("PROJ-H", "ann", ["bob"]); return { sql: w.sql, r: w.r }; };
  const opts = { whys: [...WHYLESS, null] };
  const BOB = prFix.V("bob"), ANN = prFix.V("ann");
  await backed("projectscopeset", "NO_REASON", async () => { const { sql, r } = await hidden();
    return { sql, act: (why) => (why === undefined
      ? r.projectScopeSet({ projectId: "PROJ-H", scope: "counsel_matter", by: "bob", viewer: BOB })
      : r.projectScopeSet({ projectId: "PROJ-H", scope: "counsel_matter", reason: why, by: "bob", viewer: BOB })) }; }, opts);
  await backed("projectapprovalset", "NO_REASON", async () => { const { sql, r } = await hidden();
    return { sql, act: (why) => (why === undefined
      ? r.projectApprovalSet({ projectId: "PROJ-H", needs: [{ tier: 3 }], by: "ann", viewer: ANN })
      : r.projectApprovalSet({ projectId: "PROJ-H", needs: [{ tier: 3 }], reason: why, by: "ann", viewer: ANN })) }; }, opts);
});

/* ---- consequences (R21) ---- */
import * as csFix from "../consequences/fixture.mjs";

test("R19: consequences' successrevise, graded `reasoned` (op-grades R32), is refused without the member's reason with SUCCESS_NO_REASON (consequences R21), in JUSTIFICATION_REFUSALS, writing nothing, and accepted with it", async () => {
  const { V } = csFix;
  await backed("successrevise", "SUCCESS_NO_REASON", () => {
    const w = csFix.world();
    w.determination("CONF-2026-0001-act", w.P, { "STD-2026-0001-law": "noncompliant" });
    const cid = w.figure("INFO-2026-0001-report", "The City published both reports; restored 1,000");
    const s = w.c.successRecord({ project: w.P, matter: { plan: "PLN-2026-0001", matter: "M1" },
      statement: "The City published both reports", changed_on: "2026-05-14", evidence: [cid], author: V("alice") });
    assert.ok(!(s instanceof Promise), "successRecord answers at once");
    assert.equal(s.ok, true, JSON.stringify(s).slice(0, 300));
    if (s.ok !== true) assert.fail(JSON.stringify(s).slice(0, 300));
    const { c } = w, id = s.id, alice = V("alice");
    return { sql: w.st.sql, act: (why) => (why === undefined ? c.successRevise({ id, statement: "restated", author: alice })
      : c.successRevise({ id, statement: "restated", reason: why, author: alice })) };
  });
});

/* ---- conformance (R36) ---- */
import * as cfFix from "../conformance/fixture.mjs";

test("R19: conformance's cureunlink, graded `reasoned` (op-grades R32), is refused without the member's reason with CONFORMANCE_NO_REASON (conformance R36, as R7's), in JUSTIFICATION_REFUSALS, writing nothing, and accepted with it",
async () => {
  const { V } = cfFix;
  await backed("cureunlink", "CONFORMANCE_NO_REASON", () => {
    /* the scene's noncompliant determination, cured by a later compliant act of the same office, the link standing */
    const { w, std, ev, input } = cfFix.scene();
    const target = w.c.determine(input());
    const later = w.event(ev, { date: "2026-04-01" });
    const cure = w.c.determine(input({ act: { ...input().act, event: later }, standards: [{ standard: std, outcome: "compliant" }],
      rows: [{ ...input().rows[0], reading: "aligns" }] }));
    assert.deepEqual([target.ok, cure.ok], [true, true], JSON.stringify(cure).slice(0, 300));
    const l = w.c.cureLink({ determination: target.id, standard: std, cure: cure.id, author: V("olive"), viewer: V("olive") });
    assert.equal(l.ok, true, JSON.stringify(l).slice(0, 300));
    const { c } = w, link = l.link, olive = V("olive");
    return { sql: w.st.sql, act: (why) => (why === undefined ? c.cureUnlink({ link, author: olive, viewer: olive })
      : c.cureUnlink({ link, reason: why, author: olive, viewer: olive })) };
  });
});

/* ---- local-facts (R10, R13) ---- */
import * as lfFix from "../local-facts/fixture.mjs";

test("R19: local-facts' ruledraft and rulewithdraw, graded `reasoned` (op-grades R32), are refused without the member's reason with RULE_NO_REASON (local-facts R10, R13), in JUSTIFICATION_REFUSALS, writing nothing, and accepted with it",
async () => {
  const { V, sha } = lfFix;
  const DL = { rule: "group_answer", applies_to: "records_request", units: "days", amount: 7, starts: "received", citation: "Test Bylaw § 9", effective_from: "2026-09-01" };
  const BOB = V("bob"), DAN = V("dan");
  const sourced = () => { const w = lfFix.world();
    return { sql: w.st.sql, lf: w.lf, src: { captureSha: w.held("INFO-2026-0001", sha("the bylaw")), extent: { kind: "document" } } }; };
  await backed("ruledraft", "RULE_NO_REASON", () => { const { sql, lf, src } = sourced();
    return { sql, act: (why) => (why === undefined
      ? lf.ruleDraft({ section: "deadlines", entry: DL, source: src, by: BOB, viewer: BOB })
      : lf.ruleDraft({ section: "deadlines", entry: DL, source: src, reason: why, by: BOB, viewer: BOB })) }; });
  await backed("rulewithdraw", "RULE_NO_REASON", () => { const { sql, lf, src } = sourced();
    const d = lf.ruleDraft({ section: "deadlines", entry: DL, source: src, reason: "the bylaw's own text", by: BOB, viewer: BOB });
    assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
    const rule = d.rule;
    return { sql, act: (why) => (why === undefined ? lf.ruleWithdraw({ rule, by: DAN, viewer: DAN })
      : lf.ruleWithdraw({ rule, reason: why, by: DAN, viewer: DAN })) }; });
});

/* ---- the list ---- */
test("R19: every op op-grades' t45.mjs grades `reasoned` is driven here", () => {
  assert.deepEqual(T45_OPS, Object.keys(T45_RUNGS), "every op t45.mjs grades is named here");
  const graded = T45_OPS.filter((op) => T45_RUNGS[op] === "reasoned").sort();
  assert.ok(graded.length > 0);
  assert.deepEqual([...DRIVEN].sort(), graded);
});
