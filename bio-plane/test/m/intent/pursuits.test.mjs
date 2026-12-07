/* intent's goals (R8) and aspirations (R9–R14), and both as record documents (R26). */
import test from "node:test";
import assert from "node:assert/strict";
import { checkBundle } from "../../../src/record-grammar/index.mjs";
import { notAnAdmin, MEMBERSHIP_CHECKS } from "../../../src/membership/index.mjs";
import { seeded, V, MACHINE } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { GROUP_ASPIRATION_ACT, intentOps } from "../../../src/intent/index.mjs";
/** @import { DeclareGoalAnswer, CloseGoalAnswer, ReadGoalAnswer, GoalView, AspirationsAnswer, AspirationView, RetiredAspirationView, Departure, ProposalsAnswer, Proposal } from "../../../src/intent/index.mjs" */
/** @import { FrontMap, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { BundleHead, SqlValue } from "../../../src/record-core/index.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { World } from "./fixture.mjs" */

const STRIPPED = new Set(["detail", "goal", "aspiration", "project"]);
/** An answer without the fields that name what was asked. @param {CloseGoalAnswer} r */
const strip = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !STRIPPED.has(k)));
/** The members of an answer these tests read, each as `r.<member>` reads it: undefined where the answer has none. @param {object} r */
const view = (r) => ({ ok: "ok" in r ? r.ok : undefined, reason: "reason" in r ? r.reason : undefined, code: "code" in r ? r.code : undefined,
  check: "check" in r ? r.check : undefined, translation: "translation" in r ? r.translation : undefined, by: "by" in r ? r.by : undefined,
  remedy: "remedy" in r ? r.remedy : undefined, message: "message" in r ? r.message : undefined, detail: "detail" in r ? r.detail : undefined,
  already: "already" in r ? r.already : undefined, aspiration: "aspiration" in r ? r.aspiration : undefined });
/** An answer's `reason`, as `r.reason` reads it. @param {object} r @returns {unknown} */
const reasonOf = (r) => view(r).reason;
/** The item at `i`, which the test expects is there. @template T @param {T[]} xs @param {number} i @returns {T} */
const nth = (xs, i) => { const x = xs[i]; assert.ok(x !== undefined, `item ${i} of ${JSON.stringify(xs)}`); return x; };
/** The goal a declaration names. @param {DeclareGoalAnswer} r @returns {string} */
const goalOf = (r) => { assert.ok(r.ok, JSON.stringify(r)); return r.goal; };
/** The aspiration a declaration names. @param {object} r @returns {string} */
const aspOf = (r) => { const a = view(r).aspiration; assert.ok(typeof a === "string", JSON.stringify(r)); return a; };
/** The goal a read answers. @param {ReadGoalAnswer} r @returns {GoalView} */
const goalView = (r) => { assert.ok(r.ok, JSON.stringify(r)); return r.goal; };
/** The aspirations in force a read answers. @param {AspirationsAnswer} r @returns {AspirationView[]} */
const inForce = (r) => { assert.ok(r.ok && !("retired" in r), JSON.stringify(r)); return r.aspirations; };
/** The departures a read of those in force answers. @param {AspirationsAnswer} r @returns {Departure[]} */
const departuresOf = (r) => { assert.ok(r.ok && "departures" in r, JSON.stringify(r)); return r.departures; };
/** The retired aspirations a read answers. @param {AspirationsAnswer} r @returns {RetiredAspirationView[]} */
const retiredOf = (r) => { assert.ok(r.ok && "retired" in r, JSON.stringify(r)); return r.aspirations; };
/** The open proposals a read answers. @param {ProposalsAnswer} r @returns {Proposal[]} */
const proposalsOf = (r) => { assert.ok(r.ok, JSON.stringify(r)); return r.proposals; };
/** @param {World} w @param {string} id @returns {FrontMap} */
const fmOf = (w, id) => { const m = w.fm(id); assert.ok(m, id); return m; };
/** @param {World} w @param {string} id @returns {string} */
const textOf = (w, id) => { const t = w.text(id); assert.ok(t !== null, id); return t; };
/** @param {World} w @param {string} id @returns {BundleHead} */
const headOf = (w, id) => { const h = w.record.head(id); assert.ok(h, id); return h; };
/** A front-matter value that is a map. @param {FrontValue | undefined} v @returns {FrontMap} */
const asMap = (v) => { assert.ok(v && typeof v === "object" && !Array.isArray(v), JSON.stringify(v)); return v; };
/** A front-matter value that is a list. @param {FrontValue | undefined} v @returns {FrontValue[]} */
const asList = (v) => { assert.ok(Array.isArray(v), JSON.stringify(v)); return v; };
/* R9 (N327): the one answer membership's R84 gives, with R9's fixed act and its next step: code, row (C-96.1), `by` as
   stamped, the act named in the detail, `remedy`, and `message` the row's translation, a space, then the remedy. */
const REMEDY = word("intent.ask_active_administrator");
const ACT = GROUP_ASPIRATION_ACT;
/** @param {object} r @param {string} by @param {string} label */
function notAdmin(r, by, label) {
  const row = MEMBERSHIP_CHECKS.NOT_AN_ADMIN;
  assert.ok(row);
  const v = view(r);
  assert.equal(v.ok, false, label);
  assert.equal(v.code, "NOT_AN_ADMIN", label);
  assert.equal(v.reason, "NOT_AN_ADMIN", label);
  assert.equal(v.check, "C-96.1", label);
  assert.equal(v.translation, row.translation, label);
  assert.equal(v.by, by, label);
  assert.equal(v.remedy, REMEDY, label);
  assert.equal(v.message, `${row.translation} ${REMEDY}`, label);
  assert.ok(typeof v.detail === "string" && v.detail.startsWith(ACT), `${label}: ${v.detail}`);
  assert.deepEqual(r, notAnAdmin(by, ACT, { remedy: REMEDY }), `${label}: exactly membership's answer`);
}
/** @param {World} w @param {string} id @returns {SqlValue | undefined} */
const manifestCount = (w, id) => nth(w.rows(`SELECT COUNT(*) AS n FROM manifest WHERE bundle_id=?`, id), 0).n;

test("R8 declareGoal, linkObjective and closeGoal each refuse a machine; empty statement or bounds, unseen goal or aspiration, and a close without a reason are refused; nothing is written by a refusal", () => {
  const w = seeded();
  const g = w.i.declareGoal({ statement: "Recover the contract files", bounds: "the 2026 procurement cycle", author: V("bob") });
  assert.equal(g.ok, true);
  for (const who of ["", null, MACHINE]) {
    assert.equal(reasonOf(w.i.declareGoal({ statement: "s", bounds: "b", author: who })), "MACHINE_CANNOT_DECLARE_GOAL");
    assert.equal(reasonOf(w.i.linkObjective({ goal: g.goal, project: w.P, author: who })), "MACHINE_CANNOT_DECLARE_GOAL");
    assert.equal(reasonOf(w.i.closeGoal({ goal: g.goal, reason: "r", author: who })), "MACHINE_CANNOT_DECLARE_GOAL");
  }
  const snap = w.snapshot();
  for (const [statement, bounds] of [["", "b"], ["s", ""], ["  ", "  "], [null, "b"]])
    assert.equal(reasonOf(w.i.declareGoal({ statement, bounds, author: V("bob") })), "PURSUIT_UNSTATED");
  assert.equal(reasonOf(w.i.declareGoal({ statement: "s", bounds: "b", aspiration: "ASP-2026-0099", author: V("bob") })), "NO_SUCH_ASPIRATION");
  assert.equal(reasonOf(w.i.linkObjective({ goal: "GOAL-2026-0099", project: w.P, author: V("bob") })), "NO_SUCH_GOAL");
  assert.equal(reasonOf(w.i.closeGoal({ goal: "GOAL-2026-0099", reason: "r", author: V("bob") })), "NO_SUCH_GOAL");
  /* a goal the author may not see answers as an absent one */
  const unseen = w.i.closeGoal({ goal: g.goal, reason: "r", author: V("bob"), viewer: "nobody" });
  assert.deepEqual(strip(unseen), strip(w.i.closeGoal({ goal: "GOAL-2026-0099", reason: "r", author: V("bob"), viewer: "nobody" })));
  assert.equal(reasonOf(w.i.closeGoal({ goal: g.goal, reason: "  ", author: V("bob") })), "INTENT_NO_REASON");
  assert.deepEqual(w.snapshot(), snap, "no refusal wrote anything");
  for (const r of [unseen, w.i.declareGoal({ statement: "", bounds: "", author: V("bob") })]) assert.ok(view(r).check && view(r).translation);
});

test("R8 linkObjective records the decomposition as the author's dated claim and needs the author joined in the project; a goal carries no progress figure; a closed goal stays readable with its objectives and reason", () => {
  const w = seeded();
  const g = goalOf(w.i.declareGoal({ statement: "Recover the contract files", bounds: "this cycle", author: V("bob") }));
  assert.equal(reasonOf(w.i.linkObjective({ goal: g, project: w.P, author: V("carol") })), "PROJECT_ACT_NOT_A_PARTICIPANT");
  assert.equal(reasonOf(w.i.linkObjective({ goal: g, project: w.P, author: V("dave") })), "NO_SUCH_PROJECT");
  const l = w.i.linkObjective({ goal: g, project: w.P, author: V("bob") });
  assert.equal(l.ok, true);
  assert.ok("by" in l, JSON.stringify(l));
  assert.equal(l.by, V("bob"));
  assert.equal(l.at, w.clock.now);
  assert.deepEqual(fmOf(w, g).objectives, [{ project: w.P, by: V("bob"), at: w.clock.now }]);
  assert.equal(view(w.i.linkObjective({ goal: g, project: w.P, author: V("alice") })).already, true);
  const open = goalView(w.i.readGoal({ goal: g, viewer: V("bob") }));
  assert.deepEqual(Object.keys(open).sort(), ["aspiration", "at", "author", "bounds", "closed_reason", "id", "objectives", "state", "statement"]);
  assert.ok(!Object.keys(open).some((k) => /progress|share|percent|complet|count/.test(k)), "no progress figure on a goal");
  const c = w.i.closeGoal({ goal: g, reason: "The files were recovered.", author: V("bob") });
  assert.equal(c.ok, true);
  assert.equal(reasonOf(w.i.closeGoal({ goal: g, reason: "again", author: V("bob") })), "PURSUIT_ENDED");
  assert.equal(reasonOf(w.i.linkObjective({ goal: g, project: w.P, author: V("bob") })), "PURSUIT_ENDED");
  const closed = goalView(w.i.readGoal({ goal: g, viewer: V("dave") }));
  assert.equal(closed.state, "closed");
  assert.equal(closed.closed_reason, "The files were recovered.");
  assert.equal(closed.statement, "Recover the contract files");
  assert.equal(closed.bounds, "this cycle");
  assert.deepEqual(closed.objectives, [], "dave may not see the project, so it is not listed to him");
  assert.equal(nth(goalView(w.i.readGoal({ goal: g, viewer: V("bob") })).objectives, 0).project, w.P);
});

test("R9 a machine is refused; a member aspiration only by that member (NOT_YOURS); a project one by a member joined in it; a group one only by an active administrator, the founder included, anyone else NOT_AN_ADMIN through membership's notAnAdmin (R84) with the next step as its remedy; every aspiration is readable by every member", async () => {
  const w = seeded();
  /* K789: the founder claims the instance through credentials (its R1), which states the fact membership reads (R94) */
  assert.equal((await w.credentials.claim({ password: "a founder's long password" })).ok, true);
  for (const who of ["", MACHINE])
    assert.equal(reasonOf(w.i.declareAspiration({ scope: "group", statement: "s", author: who })), "MACHINE_CANNOT_DECLARE_ASPIRATION");
  assert.equal(reasonOf(w.i.declareAspiration({ scope: "member", owner: "carol", statement: "s", author: V("bob") })), "NOT_YOURS");
  const mine = w.i.declareAspiration({ scope: "member", owner: "bob", statement: "Read every contract", author: V("bob") });
  assert.equal(mine.ok, true);
  assert.equal(reasonOf(w.i.declareAspiration({ scope: "project", owner: w.P, statement: "s", author: V("carol") })), "PROJECT_ACT_NOT_A_PARTICIPANT");
  assert.equal(reasonOf(w.i.declareAspiration({ scope: "project", owner: w.P, statement: "s", author: V("dave") })), "NO_SUCH_PROJECT");
  const proj = w.i.declareAspiration({ scope: "project", owner: w.P, statement: "Name every signatory", author: V("bob") });
  assert.equal(proj.ok, true);
  w.member("eve", { role: "admin", status: "revoked" });
  const snap = w.snapshot();
  for (const who of ["bob", "eve"]) notAdmin(w.i.declareAspiration({ scope: "group", statement: "s", author: V(who) }), V(who), who);
  assert.deepEqual(w.snapshot(), snap, "a refused declaration writes nothing");
  const grp = w.i.declareAspiration({ scope: "group", statement: "Open procurement", author: V("alice") });
  assert.equal(grp.ok, true);
  const founder = w.i.declareAspiration({ scope: "group", statement: "Keep the record honest", author: "admin" });
  assert.equal(founder.ok, true, "the founder is an administrator");
  assert.equal(fmOf(w, aspOf(grp)).author, V("alice"), "the act is attributed");
  assert.equal(fmOf(w, aspOf(grp)).created, w.clock.now, "and dated");
  assert.equal(reasonOf(w.i.declareAspiration({ scope: "team", statement: "s", author: V("alice") })), "BAD_SCOPE");
  assert.equal(reasonOf(w.i.declareAspiration({ scope: "project", statement: "s", author: V("alice") })), "BAD_SCOPE");
  assert.equal(reasonOf(w.i.declareAspiration({ scope: "group", owner: "x", statement: "s", author: V("alice") })), "BAD_SCOPE");
  assert.equal(reasonOf(w.i.declareAspiration({ scope: "group", statement: "", author: V("alice") })), "PURSUIT_UNSTATED");
  /* revising and retiring follow the same rule */
  assert.equal(reasonOf(w.i.retireAspiration({ aspiration: aspOf(mine), taught: "t", author: V("carol") })), "NOT_YOURS");
  const before = w.snapshot();
  notAdmin(w.i.recordDeadEnd({ aspiration: aspOf(grp), note: "n", author: V("bob") }), V("bob"), "revising (a dead end)");
  notAdmin(w.i.retireAspiration({ aspiration: aspOf(grp), taught: "t", author: V("eve") }), V("eve"), "retiring");
  /* the raw promotion meets the same rule, through intent's registered check */
  notAdmin(w.revise(aspOf(grp), textOf(w, aspOf(grp)).replace("## Dead Ends\n", "## Dead Ends\n\nA raw note.\n"), V("bob")),
           V("bob"), "a raw revision");
  assert.deepEqual(w.snapshot(), before, "a refused revision or retirement writes nothing");
  /* the machine is still refused first, before the administrator is asked */
  assert.equal(reasonOf(w.i.retireAspiration({ aspiration: aspOf(grp), taught: "t", author: MACHINE })), "MACHINE_CANNOT_DECLARE_ASPIRATION");
  /* an active administrator revises and retires a group aspiration */
  assert.equal(w.i.recordDeadEnd({ aspiration: aspOf(grp), note: "n", author: V("alice") }).ok, true);
  assert.equal(w.i.retireAspiration({ aspiration: aspOf(founder), taught: "t", author: V("alice") }).ok, true);
  assert.equal(reasonOf(w.i.recordDeadEnd({ aspiration: aspOf(proj), note: "n", author: V("carol") })), "PROJECT_ACT_NOT_A_PARTICIPANT");
  /* readable by every member: dave, in no project, reads the group's and a member's pursuit record; a project's
     aspiration is that project's material, read by every member who may see the project (R23, N199) */
  for (const a of [mine, grp]) assert.equal(w.i.pursuitOf({ aspiration: aspOf(a), viewer: V("dave") }).ok, true);
  for (const who of ["alice", "bob"]) assert.equal(w.i.pursuitOf({ aspiration: aspOf(proj), viewer: V(who) }).ok, true);
  assert.equal(reasonOf(w.i.pursuitOf({ aspiration: aspOf(proj), viewer: V("dave") })), "NO_SUCH_ASPIRATION");
  assert.equal(w.i.contacts({ viewer: V("dave") }).ok, true);
});

test("R10 a project holds every held group aspiration unless it records a departure, which needs a reason and is answered as notable wherever the project's aspirations are read", () => {
  const w = seeded();
  const a1 = aspOf(w.i.declareAspiration({ scope: "group", statement: "Open procurement", author: V("alice") }));
  const a2 = aspOf(w.i.declareAspiration({ scope: "group", statement: "Plain language", author: V("alice") }));
  const mineA = aspOf(w.i.declareAspiration({ scope: "member", owner: "bob", statement: "Mine", author: V("bob") }));
  let r = w.i.aspirationsFor({ project: w.P, viewer: V("bob") });
  assert.deepEqual(inForce(r).map((a) => a.id).sort(), [a1, a2].sort());
  assert.equal(reasonOf(w.i.departFrom({ project: w.P, aspiration: a1, reason: "", author: V("bob") })), "INTENT_NO_REASON");
  assert.equal(reasonOf(w.i.departFrom({ project: w.P, aspiration: a1, reason: "r", author: MACHINE })), "MACHINE_CANNOT_DECLARE_ASPIRATION");
  assert.equal(reasonOf(w.i.departFrom({ project: w.P, aspiration: a1, reason: "r", author: V("carol") })), "PROJECT_ACT_NOT_A_PARTICIPANT");
  assert.equal(reasonOf(w.i.departFrom({ project: w.P, aspiration: mineA, reason: "r", author: V("bob") })), "BAD_SCOPE");
  assert.equal(reasonOf(w.i.departFrom({ project: w.P, aspiration: "ASP-2026-0099", reason: "r", author: V("bob") })), "NO_SUCH_ASPIRATION");
  const d = w.i.departFrom({ project: w.P, aspiration: a1, reason: "This project studies a sealed process.", author: V("bob") });
  assert.equal(d.ok, true);
  assert.equal(d.notable, true);
  r = w.i.aspirationsFor({ project: w.P, viewer: V("bob") });
  assert.deepEqual(inForce(r).map((a) => a.id), [a2]);
  assert.deepEqual(departuresOf(r), [{ aspiration: a1, reason: "This project studies a sealed process.", author: V("bob"), at: w.clock.now, notable: true }]);
  /* another project still holds it */
  const Q = w.project("Second", "bob");
  assert.ok(inForce(w.i.aspirationsFor({ project: Q, viewer: V("bob") })).some((a) => a.id === a1));
});

test("R11 retireAspiration requires what it taught (NO_LESSON); a retired aspiration and its pursuit record stay readable; recordDeadEnd appends a dated, authored entry that is never removed", () => {
  const w = seeded();
  const a = aspOf(w.i.declareAspiration({ scope: "project", owner: w.P, statement: "Name every signatory", author: V("bob") }));
  assert.equal(reasonOf(w.i.recordDeadEnd({ aspiration: a, note: "", author: V("bob") })), "NO_NOTE");
  assert.equal(w.i.recordDeadEnd({ aspiration: a, note: "The register was sealed.", author: V("bob") }).ok, true);
  w.clock.now = "2026-09-29T00:00:00Z";
  assert.equal(w.i.recordDeadEnd({ aspiration: a, note: "## Not a heading\nThe clerk had no copy.", author: V("alice") }).ok, true);
  assert.equal(reasonOf(w.i.retireAspiration({ aspiration: a, taught: "", author: V("bob") })), "NO_LESSON");
  const r = w.i.retireAspiration({ aspiration: a, taught: "Signatories are in the minutes, not the register.", author: V("bob") });
  assert.equal(r.ok, true);
  assert.equal(reasonOf(w.i.retireAspiration({ aspiration: a, taught: "again", author: V("bob") })), "PURSUIT_ENDED");
  /* a dead end after retirement is still recorded; nothing earlier is removed */
  assert.equal(w.i.recordDeadEnd({ aspiration: a, note: "Late note.", author: V("bob") }).ok, true);
  const p = w.i.pursuitOf({ aspiration: a, viewer: V("alice") });
  assert.ok(p.ok, JSON.stringify(p));
  assert.equal(p.aspiration.state, "retired");
  assert.equal(p.taught, "Signatories are in the minutes, not the register.");
  assert.deepEqual(p.dead_ends.map((d) => [d.at, d.author]), [["2026-09-28T01:00:00Z", V("bob")], ["2026-09-29T00:00:00Z", V("alice")],
                                                              ["2026-09-29T00:00:00Z", V("bob")]]);
  assert.equal(nth(p.dead_ends, 0).note, "The register was sealed.");
  assert.match(nth(p.dead_ends, 1).note, /The clerk had no copy/);
  assert.equal(manifestCount(w, a), 5, "each act is a revision; every earlier one is kept in history");
});

test("R12 aspirationsFor answers those in force — the group's less departures (each listed with its reason), the project's, the member's — each with its scope, no precedence stated and nothing resolved between them", () => {
  const w = seeded();
  const g1 = aspOf(w.i.declareAspiration({ scope: "group", statement: "Publish quickly", author: V("alice") }));
  const g2 = aspOf(w.i.declareAspiration({ scope: "group", statement: "Publish only when certain", author: V("alice") }));
  const pr = aspOf(w.i.declareAspiration({ scope: "project", owner: w.P, statement: word("wizard.WIZ-df0b5c4d0ffcdde7.name"), author: V("bob") }));
  const mb = aspOf(w.i.declareAspiration({ scope: "member", owner: "bob", statement: "Learn the codes", author: V("bob") }));
  const other = aspOf(w.i.declareAspiration({ scope: "member", owner: "carol", statement: "Carol's", author: V("carol") }));
  const retired = aspOf(w.i.declareAspiration({ scope: "group", statement: "Old", author: V("alice") }));
  w.i.retireAspiration({ aspiration: retired, taught: "done", author: V("alice") });
  w.i.departFrom({ project: w.P, aspiration: g1, reason: "We publish on a fixed date.", author: V("bob") });
  const r = w.i.aspirationsFor({ project: w.P, member: "bob", viewer: V("bob") });
  assert.ok(r.ok && "departures" in r, JSON.stringify(r));
  assert.deepEqual(r.aspirations.map((a) => [a.id, a.scope]), [[g2, "group"], [pr, "project"], [mb, "member"]]);
  assert.deepEqual(r.departures.map((d) => [d.aspiration, d.reason]), [[g1, "We publish on a fixed date."]]);
  assert.equal(r.precedence, null);
  assert.ok(!r.aspirations.some((a) => "rank" in a || "priority" in a || "precedence" in a));
  assert.ok(!r.aspirations.some((a) => a.id === other || a.id === retired));
  const group = w.i.aspirationsFor({ viewer: V("dave") });
  assert.deepEqual(inForce(group).map((a) => a.id), [g1, g2], "two that pull apart are both held; nothing is resolved");
  assert.equal(reasonOf(w.i.aspirationsFor({ project: w.P, viewer: V("dave") })), "NO_SUCH_PROJECT");
});

test("R13 contacts lists each pair of held aspirations naming a common entity or progression, with what they share, and never says two contradict", () => {
  const w = seeded();
  w.entity("ENT-1"); w.entity("ENT-2");
  w.define("proc"); w.define("meet");
  const a = aspOf(w.i.declareAspiration({ scope: "group", statement: "A", entities: ["ENT-1"], progressions: ["proc"], author: V("alice") }));
  const b = aspOf(w.i.declareAspiration({ scope: "project", owner: w.P, statement: "B", entities: ["ENT-1", "ENT-2"], author: V("bob") }));
  const c = aspOf(w.i.declareAspiration({ scope: "member", owner: "bob", statement: "C", progressions: ["proc", "meet"], author: V("bob") }));
  w.i.declareAspiration({ scope: "member", owner: "carol", statement: "D", entities: ["ENT-2"], author: V("carol") });
  assert.equal(reasonOf(w.i.declareAspiration({ scope: "group", statement: "E", entities: ["ENT-9"], author: V("alice") })), "NO_SUCH_ENTITY");
  assert.equal(reasonOf(w.i.declareAspiration({ scope: "group", statement: "E", progressions: ["nope"], author: V("alice") })), "INTENT_NO_SUCH_PROGRESSION");
  const r = w.i.contacts({ viewer: V("bob") });
  const pairs = r.contacts.map((x) => [x.a, x.b, x.shared]);
  const ab = pairs.find((p) => p[0] === a && p[1] === b);
  assert.ok(ab);
  assert.deepEqual(ab[2], { entities: ["ENT-1"], progressions: [] });
  const ac = pairs.find((p) => p[0] === a && p[1] === c);
  assert.ok(ac);
  assert.deepEqual(ac[2], { entities: [], progressions: ["proc"] });
  assert.equal(r.contacts.length, 3, "a–b, a–c, b–d (ENT-2)");
  /* a pair one of whose aspirations is a project's the viewer may not see is not listed to them (R23, N199) */
  assert.deepEqual(w.i.contacts({ viewer: V("dave") }).contacts.map((x) => [x.a, x.b]), [[a, c]]);
  const text = JSON.stringify(r);
  assert.ok(!/contradict|conflict|oppos/i.test(text.replace(/does not say whether they agree/g, "")), "never says they contradict");
});

test("R14 pursuitOf answers the goals and objectives opened under the aspiration, the proposals triaged under them with each act and reason, the capture requests named in them with their outcome, and the dead ends; no completion figure", async () => {
  const w = seeded();
  w.entity("ENT-1");
  w.define();
  await w.thread("ENT-1", { need: "A" });     // award and contract missing: a progression proposal
  const a = aspOf(w.i.declareAspiration({ scope: "group", statement: "Open procurement", author: V("alice") }));
  const g = goalOf(w.i.declareGoal({ statement: "The award files", bounds: "this cycle", aspiration: a, author: V("bob") }));
  w.i.declareGoal({ statement: "Unrelated", bounds: "b", author: V("bob") });
  w.i.linkObjective({ goal: g, project: w.P, author: V("bob") });
  w.i.registerSource("monitoring", () => [{ key: "fetch-1", kind: "capture-failed", grade: null,
    basis: { capture_requests: ["CREQ-1", "CREQ-2"] }, instances: [{ url: "https://example.org/a" }] }]);
  w.requests.push({ request: "CREQ-1", state: "captured", code: null, capture_sha: "abc", captured_at: w.clock.now });
  w.requests.push({ request: "CREQ-2", state: "refused", code: "HTTP_404", capture_sha: null, captured_at: null, seenBy: [V("alice")] });
  const open = proposalsOf(w.i.proposals({ project: w.P, viewer: V("bob") }));
  const prog = open.find((p) => p.source === "progressions");
  const mon = open.find((p) => p.source === "monitoring");
  assert.ok(prog && mon, JSON.stringify(open));
  assert.equal(w.i.triage({ proposal: prog.key, act: "defer", project: w.P, reason: "After the audit.", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(w.i.triage({ proposal: mon.key, act: "dismiss", project: w.P, reason: "Known outage.", author: V("bob"), viewer: V("bob") }).ok, true);
  w.i.recordDeadEnd({ aspiration: a, note: "No index exists.", author: V("alice") });
  const p = w.i.pursuitOf({ aspiration: a, viewer: V("bob") });
  assert.ok(p.ok, JSON.stringify(p));
  assert.deepEqual(p.goals.map((x) => x.id), [g]);
  assert.deepEqual(nth(p.goals, 0).objectives.map((o) => o.project), [w.P]);
  assert.deepEqual(p.triaged.map((t) => [t.proposal, t.act, t.reason]), [[prog.key, "defer", "After the audit."], [mon.key, "dismiss", "Known outage."]]);
  assert.deepEqual(p.capture_requests[0], { request: "CREQ-1", outcome: { state: "captured", code: null, capture_sha: "abc", captured_at: w.clock.now } });
  const c1 = nth(p.capture_requests, 1);
  assert.equal(c1.request, "CREQ-2");
  assert.equal(c1.outcome, null, "a request the viewer may not see has no outcome, never a guess");
  assert.ok("why" in c1, JSON.stringify(c1));
  assert.match(c1.why, /not held|may not see/);
  /* N291: each named request is one read by key (capture-requests R43) under the viewer's sight, never the bounded list */
  assert.deepEqual(w.calls.requestById.slice(-2), [{ request: "CREQ-1", viewer: V("bob") }, { request: "CREQ-2", viewer: V("bob") }]);
  assert.equal(w.calls.requests.length, 0, "the bounded list is not read");
  const alice = w.i.pursuitOf({ aspiration: a, viewer: V("alice") });
  assert.ok(alice.ok, JSON.stringify(alice));
  assert.deepEqual(alice.capture_requests[1], { request: "CREQ-2", outcome: { state: "refused", code: "HTTP_404", capture_sha: null, captured_at: null } },
                   "exact for a viewer who may see it");
  /* past any bound of the list: a request is answered exactly however many others are held */
  for (let n = 0; n < 1100; n++) w.requests.unshift({ request: `CREQ-X${n}`, state: "requested" });
  const past = w.i.pursuitOf({ aspiration: a, viewer: V("bob") });
  assert.ok(past.ok, JSON.stringify(past));
  const pastOutcome = nth(past.capture_requests, 0).outcome;
  assert.ok(pastOutcome);
  assert.deepEqual(pastOutcome.state, "captured");
  /* an unknown one reads as not held */
  w.requests.length = 0;
  const unknownOne = w.i.pursuitOf({ aspiration: a, viewer: V("bob") });
  assert.ok(unknownOne.ok, JSON.stringify(unknownOne));
  assert.equal(nth(unknownOne.capture_requests, 0).outcome, null);
  assert.deepEqual(p.dead_ends.map((d) => d.note), ["No index exists."]);
  assert.ok(!/progress|percent|complet|share/i.test(Object.keys(p).join(" ")), "no completion figure");
  assert.equal(reasonOf(w.i.pursuitOf({ aspiration: "ASP-2026-0099", viewer: V("bob") })), "NO_SUCH_ASPIRATION");
});

test("R26 aspirations and goals are record documents of two new types with history, the gate and authored revisions: held → retired and open → closed, no other move accepted, and the pursuit record survives abandonment", async () => {
  const w = seeded();
  const a = aspOf(w.i.declareAspiration({ scope: "group", statement: "Open procurement", author: V("alice") }));
  const g = goalOf(w.i.declareGoal({ statement: "The files", bounds: "this cycle", aspiration: a, author: V("bob") }));
  /* K171, K229: an allocated number and a slug, and the core fields, so the catalogue's C-1.2 and C-2.2 hold on both */
  assert.match(a, /^ASP-2026-\d{4}-aspiration$/);
  assert.match(g, /^GOAL-2026-\d{4}-goal$/);
  for (const id of [a, g]) {
    const cat = await checkBundle({ folderName: id, files: new Map([["bundle.md", textOf(w, id)]]), sha256: async () => "0" },
                                  { grammars: w.record.grammars() });
    const core = cat.findings.filter((f) => f.check === "C-1.2" || f.check === "C-2.2");
    assert.deepEqual(core, [], `${id}: ${JSON.stringify(core)}`);
  }
  assert.equal(headOf(w, a).type, "aspiration");
  assert.equal(headOf(w, g).type, "goal");
  assert.equal(headOf(w, a).currentState, "held");
  assert.equal(headOf(w, g).currentState, "open");
  /* no other move: straight to a state the machine does not name, backwards, or created at the end. R26 names no code:
     each is refused and writes nothing, whichever gate refuses it first (promotion R15's STATES, or intent's own). */
  /** @param {string} id @param {string} from @param {string} to @param {string} author */
  const move = (id, from, to, author) => w.revise(id, textOf(w, id).replace(`current_state: ${from}`, `current_state: ${to}`), author);
  /** @param {PromoteAnswer} r @param {string} label */
  const refusedMove = (r, label) => {
    assert.equal(r.ok, false, label);
    assert.ok(typeof r.reason === "string", `${label}: ${r.reason}`);
    assert.match(r.reason, /STATE_MOVE_UNDECLARED$/, `${label}: ${r.reason}`);
    assert.ok(r.check && r.translation, label);
  };
  const before = w.snapshot();
  refusedMove(move(a, "held", "open", V("alice")), "held to open");
  refusedMove(move(g, "open", "held", V("bob")), "open to held");
  assert.deepEqual(w.snapshot(), before, "a refused move writes nothing");
  assert.equal(reasonOf(move(a, "held", "retired", V("alice"))), "NO_LESSON", "retiring through the gate needs its lesson too");
  assert.equal(reasonOf(move(g, "open", "closed", V("bob"))), "INTENT_NO_REASON");
  const born = textOf(w, g).replace(g, "GOAL-2026-0777-goal").replace("current_state: open", "current_state: closed");
  refusedMove(w.create("GOAL-2026-0777-goal", born, V("bob")), "created closed");
  assert.equal(w.record.head("GOAL-2026-0777-goal"), null);
  /* a machine writes neither type, even through the raw promotion */
  assert.equal(reasonOf(move(g, "open", "open", MACHINE)), "MACHINE_CANNOT_DECLARE_GOAL");
  assert.equal(reasonOf(w.create("ASP-2026-0777-aspiration", textOf(w, a).replace(a, "ASP-2026-0777-aspiration"), MACHINE)),
               "MACHINE_CANNOT_DECLARE_ASPIRATION");
  /* an authored revision is kept beside every earlier one */
  assert.equal(w.i.closeGoal({ goal: g, reason: "Abandoned: the office closed.", author: V("bob") }).ok, true);
  assert.equal(w.i.retireAspiration({ aspiration: a, taught: "It needs a law, not a request.", author: V("alice") }).ok, true);
  refusedMove(move(a, "retired", "held", V("alice")), "retired to held");
  refusedMove(move(g, "closed", "open", V("bob")), "closed to open");
  assert.equal(manifestCount(w, g), 2);
  assert.equal(nth(w.rows(`SELECT COUNT(*) AS n FROM history WHERE bundle_id=?`, g), 0).n, 1);
  assert.deepEqual(asList(fmOf(w, g).state_history).map((h) => [asMap(h).from_state, asMap(h).to_state, asMap(h).author]), [["open", "closed", V("bob")]]);
  assert.deepEqual(asList(fmOf(w, a).state_history).map((h) => [asMap(h).from_state, asMap(h).to_state, asMap(h).author]), [["held", "retired", V("alice")]]);
  const p = w.i.pursuitOf({ aspiration: a, viewer: V("dave") });
  assert.ok(p.ok, JSON.stringify(p));
  assert.equal(nth(p.goals, 0).state, "closed");
  assert.equal(nth(p.goals, 0).closed_reason, "Abandoned: the office closed.");
  /* a goal is not opened under a retired aspiration */
  assert.equal(reasonOf(w.i.declareGoal({ statement: "s", bounds: "b", aspiration: a, author: V("bob") })), "PURSUIT_ENDED");
});

test("R37 aspirationsFor with retired: true lists the project's retired aspirations and the member's own, each with what pursuing it taught and its dead ends, in id order; the default read is unchanged; a project the viewer may not see is refused as ever", () => {
  const w = seeded();
  const lost = aspOf(w.i.declareAspiration({ scope: "project", owner: w.P, statement: "Name every signatory", author: V("bob") }));
  const kept = aspOf(w.i.declareAspiration({ scope: "project", owner: w.P, statement: "Map the minutes", author: V("bob") }));
  const mine = aspOf(w.i.declareAspiration({ scope: "member", owner: "bob", statement: "Learn the codes", author: V("bob") }));
  const carols = aspOf(w.i.declareAspiration({ scope: "member", owner: "carol", statement: "Carol's", author: V("carol") }));
  const group = aspOf(w.i.declareAspiration({ scope: "group", statement: "Old", author: V("alice") }));
  const Q = w.project("Second", "bob");
  const elsewhere = aspOf(w.i.declareAspiration({ scope: "project", owner: Q, statement: "Elsewhere", author: V("bob") }));
  assert.equal(w.i.recordDeadEnd({ aspiration: lost, note: "The register was sealed.", author: V("bob") }).ok, true);
  /** @type {[string, string, string][]} */
  const retirements = [[lost, "bob", "Signatories are in the minutes, not the register."], [mine, "bob", "Codes are learned by use."],
                       [carols, "carol", "Hers."], [group, "alice", "Done."], [elsewhere, "bob", "Elsewhere."]];
  for (const [a, who, taught] of retirements)
    assert.equal(w.i.retireAspiration({ aspiration: a, taught, author: V(who) }).ok, true);
  /* a dead end after retirement is still recorded and read */
  w.clock.now = "2026-09-29T00:00:00Z";
  assert.equal(w.i.recordDeadEnd({ aspiration: lost, note: "Late note.", author: V("alice") }).ok, true);
  const held = w.i.aspirationsFor({ project: w.P, member: "bob", viewer: V("bob") });
  const r = w.i.aspirationsFor({ project: w.P, member: "bob", viewer: V("bob"), retired: true });
  assert.equal(r.ok, true);
  assert.ok("retired" in r, JSON.stringify(r));
  assert.equal(r.retired, true);
  assert.deepEqual(r.aspirations.map((a) => [a.id, a.scope, a.state]), [[lost, "project", "retired"], [mine, "member", "retired"]]);
  assert.deepEqual(r.aspirations.map((a) => a.taught), ["Signatories are in the minutes, not the register.", "Codes are learned by use."]);
  assert.deepEqual(nth(r.aspirations, 0).dead_ends.map((d) => [d.at, d.author, d.note]),
                   [["2026-09-28T01:00:00Z", V("bob"), "The register was sealed."], ["2026-09-29T00:00:00Z", V("alice"), "Late note."]]);
  assert.deepEqual(nth(r.aspirations, 1).dead_ends, []);
  assert.equal(nth(r.aspirations, 0).statement, "Name every signatory");
  /* the pursuit record agrees with what the list answers */
  const p = w.i.pursuitOf({ aspiration: lost, viewer: V("bob") });
  assert.ok(p.ok, JSON.stringify(p));
  assert.deepEqual([nth(r.aspirations, 0).taught, nth(r.aspirations, 0).dead_ends], [p.taught, p.dead_ends]);
  /* control: the default read lists those in force only, as before, and says it is not the retired read */
  assert.deepEqual(inForce(held).map((a) => a.id), [kept]);
  assert.ok(!("retired" in held) || held.retired === false);
  assert.ok(!inForce(held).some((a) => "taught" in a || "dead_ends" in a));
  assert.deepEqual(w.i.aspirationsFor({ project: w.P, member: "bob", viewer: V("bob"), retired: false }), held);
  /* the member read alone; another member's retired aspiration is not asked for; the project's alone */
  assert.deepEqual(retiredOf(w.i.aspirationsFor({ member: "bob", viewer: V("bob"), retired: true })).map((a) => a.id), [mine]);
  assert.deepEqual(retiredOf(w.i.aspirationsFor({ project: w.P, viewer: V("bob"), retired: true })).map((a) => a.id), [lost]);
  assert.deepEqual(retiredOf(w.i.aspirationsFor({ viewer: V("bob"), retired: true })), []);
  /* the bound is the read's own (R12): limit and truncated are answered */
  assert.equal(r.limit, 1000);
  assert.equal(r.truncated, false);
  /* a project the viewer may not see is the one absent answer, as in the default read */
  assert.deepEqual(w.i.aspirationsFor({ project: w.P, viewer: V("dave"), retired: true }), w.i.aspirationsFor({ project: w.P, viewer: V("dave") }));
  assert.equal(reasonOf(w.i.aspirationsFor({ project: w.P, viewer: V("dave"), retired: true })), "NO_SUCH_PROJECT");
  /* a retired project aspiration of a project the viewer may not see is skipped, never listed */
  assert.deepEqual(retiredOf(w.i.aspirationsFor({ project: Q, viewer: V("bob"), retired: true })).map((a) => a.id), [elsewhere]);
  /* the door: the aspirations op takes retired=true */
  /** @param {string} q */
  const url = (q) => new URL(`https://plane.test/aspirations?${q}`);
  assert.deepEqual(intentOps(w.i, url(`project=${w.P}&member=bob&viewer=${V("bob")}&retired=true`), null).aspirations(), r);
  assert.deepEqual(intentOps(w.i, url(`project=${w.P}&member=bob&viewer=${V("bob")}`), null).aspirations(), held);
});
