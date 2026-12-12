/* wizard-scripts: the reads: the library lists and one version (R10), the scripts that start on a screen (R11), and the
   approvals owed (R17), at the module's interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, draft, approved, discoverable, V, MACHINE, STEPS, step, LIBRARY, okOf, refusalOf, present } from "./fixture.mjs";
import * as wz from "../../../src/wizard-scripts/index.mjs";
/** @import { Answer } from "./fixture.mjs" */
/** @import { WizardRefusal, ScriptsListed, ProposalsListed, Who, Json } from "../../../src/wizard-scripts/index.mjs" */

const A = V("alice"), B = V("bob"), F = V("frank"), E = V("erin"), D = V("dave");
/** The test library's two scripts. */
const L0 = present(LIBRARY[0]), L1 = present(LIBRARY[1]);
const CHECKS = new Map(Object.entries(wz.WIZARD_SCRIPTS_CHECKS));
/** The catalogue row of code `c`. @param {string} c */
const row = (c) => present(CHECKS.get(c), `no catalogue row ${c}`);
/** @param {Answer} r @param {string} c @param {string} [why] @returns {WizardRefusal} */
const refused = (r, c, why = "") => {
  const x = refusalOf(r);
  assert.deepEqual([x.ok, x.reason, x.code, x.check, x.translation], [false, c, c, row(c).check, row(c).translation], `${why} ${JSON.stringify(r).slice(0, 300)}`);
  return x;
};
/** The scripts `wizards` lists (not its open proposals), which the test expects.
 *  @param {ScriptsListed | ProposalsListed | WizardRefusal} r @returns {ScriptsListed} */
const listed = (r) => { const l = okOf(r); if (!("scripts" in l)) return assert.fail(`not a list of scripts: ${JSON.stringify(l).slice(0, 300)}`); return l; };
/** The open proposals `wizards` lists (not its scripts), which the test expects.
 *  @param {ScriptsListed | ProposalsListed | WizardRefusal} r @returns {ProposalsListed} */
const proposalsListed = (r) => { const l = okOf(r); if (!("proposals" in l)) return assert.fail(`not a list of proposals: ${JSON.stringify(l).slice(0, 300)}`); return l; };
/** @param {ScriptsListed | ProposalsListed | WizardRefusal} r */
const ids = (r) => listed(r).scripts.map((s) => s.id);
/** A person's member id, as a version names its author or approver (none for a library's named approver).
 *  @param {Who | {name: Json}} p */
const idOf = (p) => ("id" in p ? p.id : undefined);

test("R10 wizards lists, to the owners of a script's project and to administrators (every member, what is offered to her, R39), the scripts the viewer may see, newest first, each offered version with state, author, contributors, approver, dates, broken and use; others see none; writes nothing; D54: an administrator lists no script of a hidden project she is neither invited nor joined to", () => {
  const w = seeded();
  const a1 = approved(w, { name: "First" });
  w.clock.now = "2026-10-04T00:00:00Z";
  const a2 = approved(w, { name: "Second" });
  const dq = draft(w, { who: "dave", name: "Q's", project: w.Q });
  const before = w.snapshot();
  const al = listed(w.wz.wizards({ viewer: A }));
  assert.deepEqual(ids(al), [a2.script, a1.script, L1.id, L0.id], "an owner of P: P's offered scripts, newest first, and the library (R39)");
  const v = present(present(al.scripts[0]).versions[0]);
  assert.deepEqual([v.id, v.state, idOf(v.author), idOf(present(v.approved).by), v.broken, v.use, v.start], [a2.version, "approved", "frank", "alice", false, { start: 0, finish: 0 }, "case-home"]);
  assert.ok(Array.isArray(v.contributors) && v.created_at);
  assert.equal(al.truncated, false);
  assert.deepEqual(ids(w.wz.wizards({ viewer: E })), [L1.id, L0.id], "D54: P is hidden and erin uninvited: the library's only");
  w.join(w.P, "erin", "invited");
  assert.deepEqual(ids(w.wz.wizards({ viewer: E })), [a2.script, a1.script, L1.id, L0.id], "an administrator invited to P: every one, the library's too");
  assert.deepEqual(ids(w.wz.wizards({ viewer: F })), [a2.script, a1.script, L1.id, L0.id], "frank is joined, not an owner: what is offered to him (R39)");
  assert.deepEqual(ids(w.wz.wizards({ viewer: D })), [L1.id, L0.id], "dave owns Q, which has only a draft: the library, and no script of P (R39)");
  assert.deepEqual(ids(w.wz.wizards({ state: "draft", viewer: D })), [dq.script]);
  assert.deepEqual(ids(w.wz.wizards({ state: "draft", viewer: A })), [], "alice cannot see Q");
  /* the states */
  const d = draft(w, { name: "Draft" });
  const s = draft(w, { name: "Sub" }); w.wz.wizardSubmit({ version: s.version, author: F, viewer: F });
  const x = draft(w, { name: "Gone" }); w.wz.wizardRetire({ version: x.version, reason: "r", by: F, viewer: F });
  w.wz.wizardRetire({ script: a1.script, reason: "old", by: A, viewer: A });
  const p = w.wz.wizardPropose({ project: w.P, steps: STEPS, why: "w", proposer: MACHINE, viewer: MACHINE });
  assert.deepEqual(ids(w.wz.wizards({ state: "draft", viewer: A })), [d.script]);
  assert.deepEqual(ids(w.wz.wizards({ state: "submitted", viewer: A })), [s.script]);
  assert.deepEqual(ids(w.wz.wizards({ state: "withdrawn", viewer: A })), [x.script]);
  assert.deepEqual(ids(w.wz.wizards({ state: "retired", viewer: A })), [a1.script]);
  assert.deepEqual(ids(w.wz.wizards({ viewer: A })), [a2.script, L1.id, L0.id], "a retired script is not offered");
  assert.deepEqual(proposalsListed(w.wz.wizards({ state: "proposed", viewer: A })).proposals.map((q) => q.id), [okOf(p).proposal.id]);
  assert.deepEqual(listed(w.wz.wizards({ state: "broken", viewer: A })).scripts, []);
  refused(w.wz.wizards({ state: "everything", viewer: A }), "WIZARDS_STATE_REFUSED");
  assert.deepEqual(wz.WIZARDS_STATES_LISTED, ["draft", "submitted", "withdrawn", "retired", "broken", "proposed"]);
  /* reads write nothing */
  const mid = w.snapshot();
  w.wz.wizards({ viewer: A }); w.wz.wizardRead({ script: a2.script, viewer: A }); w.wz.wizardsAt({ screen: "case-home", viewer: F });
  w.wz.wizardCheck({ steps: STEPS, viewer: F }); w.wz.submittedFor({ viewer: MACHINE }); w.wz.brokenScripts({ viewer: MACHINE });
  assert.deepEqual(w.snapshot(), mid);
  assert.notDeepEqual(before, mid);
});

test("R10 wizards answers at most 200 scripts, with truncated", () => {
  const w = seeded();
  for (let i = 0; i < 201; i++)
    w.st.sql.exec(`INSERT INTO wiz_scripts (script_id, bundle_id, project, name, created_by, created_name, created_at) VALUES (?,?,?,?,?,?,?)`,
                  `WIZ-2026-${String(i).padStart(4, "0")}`, w.P, w.P, `S${i}`, "frank", "h_frank", NOW(i));
  for (let i = 0; i < 201; i++) {
    const sid = `WIZ-2026-${String(i).padStart(4, "0")}`;
    w.st.sql.exec(`INSERT INTO wiz_versions (script_id, version, bundle_id, author, author_name, recorded, derived_from, created_at) VALUES (?,1,?,?,?,NULL,NULL,?)`, sid, w.P, "frank", "h_frank", NOW(i));
    w.st.sql.exec(`INSERT INTO wiz_revisions (script_id, version, bundle_id, steps, sha, author, author_name, adopted, at) VALUES (?,1,?,?,?,?,?,NULL,?)`, sid, w.P, "[]", "x", "frank", "h_frank", NOW(i));
  }
  const r = listed(w.wz.wizards({ state: "draft", viewer: A }));
  assert.deepEqual([r.scripts.length, r.truncated, present(r.scripts[0]).id], [200, true, "WIZ-2026-0200"]);
});
/** @param {number} i */
function NOW(i) { return `2026-10-03T12:${String(Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}Z`; }

test("R10 wizardRead answers one version, the latest approved by default, with its steps and whole attribution; a version the viewer may not see is absent", () => {
  const w = seeded();
  const a = approved(w);
  const n2 = okOf(w.wz.wizardDraft({ from: a.version, author: F, viewer: F }));
  const r = okOf(w.wz.wizardRead({ script: a.script, viewer: A }));
  assert.deepEqual([r.ok, r.version.id, r.offered, r.version.steps], [true, a.version, true, STEPS]);
  for (const k of ["author", "contributors", "approved", "revisions", "submitted", "derived_from", "ended", "proposals_adopted"]) assert.ok(k in r.version, k);
  assert.equal(present(r.version.submitted).by.id, "frank");
  assert.deepEqual(okOf(w.wz.wizardRead({ version: n2.version, viewer: A })).version.derived_from, { version: a.version });
  refused(w.wz.wizardRead({ script: a.script, viewer: D }), "NO_SUCH_WIZARD");
  refused(w.wz.wizardRead({ version: `${a.script}@7`, viewer: A }), "NO_SUCH_WIZARD");
  /* a script with only a draft: the latest */
  const d = draft(w, { name: "Only draft" });
  assert.equal(okOf(w.wz.wizardRead({ script: d.script, viewer: F })).version.state, "draft");
  /* a Civicsmith script, to every member */
  const c = okOf(w.wz.wizardRead({ script: L0.id, viewer: D }));
  assert.deepEqual([c.version.id, present(c.version.approved).by.name, c.offered], [`${L0.id}@2`, "Bob", true]);
});

test("R11 wizardsAt answers the offered scripts whose start is the screen, each {id, version, name, steps, approver, finished}, plus the caller's own drafts marked draft: true; an unknown screen answers []; no AI credential and no key; writes nothing", () => {
  const w = seeded();
  const a = approved(w, { name: "On case home" });
  const other = approved(w, { name: "On filing", steps: [step("filing-draft", "filingsave"), step("case-home", "casenote")] });
  const mine = draft(w, { name: "Frank's draft" });
  const alices = draft(w, { who: "alice", name: "Alice's draft" });
  w.wz.wizardProgress({ script: a.script, version: a.version, event: "finish" });
  w.wz.wizardProgress({ script: a.script, version: a.version, event: "finish" });
  const at = w.wz.wizardsAt({ screen: "case-home", viewer: F });
  assert.equal(at.ok, true);
  const byId = Object.fromEntries(at.scripts.map((s) => [s.version, s]));
  assert.deepEqual(Object.keys(byId).sort(), [`${L0.id}@2`, a.version, mine.version].sort());
  assert.deepEqual(byId[a.version], { id: a.script, version: a.version, name: "On case home", steps: STEPS,
                                      approver: { id: "alice", name: "h_alice" }, finished: 2, required: false });
  const m = present(byId[mine.version]);
  assert.deepEqual([m.draft, m.approver], [true, null]);
  assert.ok(!at.scripts.some((s) => s.version === alices.version), "another's draft is not offered");
  assert.ok(!at.scripts.some((s) => s.version === other.version), "a script starting elsewhere");
  assert.deepEqual(w.wz.wizardsAt({ screen: "filing-draft", viewer: F }).scripts.map((s) => s.version), [other.version]);
  assert.deepEqual(w.wz.wizardsAt({ screen: "nowhere", viewer: F }).scripts, []);
  assert.deepEqual(w.wz.wizardsAt({ screen: null, viewer: F }).scripts, []);
  /* a member who cannot see P sees the library's and none of P's */
  assert.deepEqual(w.wz.wizardsAt({ screen: "case-home", viewer: D }).scripts.map((s) => s.id), [L0.id]);
  /* no AI and no key: the op answers through the ops table from a member's session alone */
  const url = new URL("https://x/?op=wizardsat&screen=case-home&viewer=member%3Afrank");
  assert.deepEqual(wz.wizardScriptsOps(w.wz, url, null).wizardsat(), at);
  /* before registration every screen is unknown */
  const w2 = seeded({ register: false });
  assert.deepEqual(w2.wz.wizardsAt({ screen: "case-home", viewer: F }).scripts, []);
});

test("R17 submittedFor lists every (version, owner) pair for a submitted version and an owner who may approve it (a group-wide script's administrators), the sole author left out, {script, version, owner, name, author, submitted_at, project}, at most 500 per page with cursor and truncated; D54: an administrator widens only a script she may see", () => {
  const w = seeded();
  const s1 = draft(w, { name: "One" }); w.wz.wizardSubmit({ version: s1.version, author: F, viewer: F });
  w.clock.now = "2026-10-04T00:00:00Z";
  const s2 = draft(w, { who: "alice", name: "Two" }); w.wz.wizardSubmit({ version: s2.version, author: A, viewer: A });
  const r = w.wz.submittedFor({ viewer: MACHINE });
  const want = [
    { script: s1.script, version: 1, owner: "alice", name: "One", author: "frank", submitted_at: "2026-10-03T12:00:00Z", project: w.P },
    { script: s1.script, version: 1, owner: "bob", name: "One", author: "frank", submitted_at: "2026-10-03T12:00:00Z", project: w.P },
    { script: s2.script, version: 1, owner: "bob", name: "Two", author: "alice", submitted_at: "2026-10-04T00:00:00Z", project: w.P },
  ].sort((x, y) => (`${x.script}@1#${x.owner}` < `${y.script}@1#${y.owner}` ? -1 : 1));
  assert.deepEqual([r.ok, r.entries, r.truncated, r.cursor], [true, want, false, null]);
  /* paging */
  const p1 = w.wz.submittedFor({ limit: 2, viewer: MACHINE });
  assert.deepEqual([p1.entries, p1.truncated], [want.slice(0, 2), true]);
  const p2 = w.wz.submittedFor({ after: p1.cursor, limit: 2, viewer: MACHINE });
  assert.deepEqual([p2.entries, p2.truncated, p2.cursor], [want.slice(2), false, null]);
  assert.equal(w.wz.submittedFor({ limit: 9999, viewer: MACHINE }).limit, 500);
  /* approved, withdrawn and retired leave; a viewer who cannot see P sees none */
  assert.deepEqual(w.wz.submittedFor({ viewer: D }).entries, []);
  w.wz.wizardApprove({ version: s1.version, by: B, viewer: B });
  w.wz.wizardRetire({ version: s2.version, reason: "r", by: A, viewer: A });
  assert.deepEqual(w.wz.submittedFor({ viewer: MACHINE }).entries, []);
  /* a group-wide script's next version: the administrators; D54: erin widens it once P is discoverable, not before */
  assert.equal(refusalOf(w.wz.wizardApprove({ version: s1.version, widen: true, by: E, viewer: E })).reason, "NO_SUCH_WIZARD", "D54: hidden, uninvited");
  discoverable(w);
  assert.equal(w.wz.wizardApprove({ version: s1.version, widen: true, by: E, viewer: E }).ok, true, "D54 control: discoverable");
  const n2 = okOf(w.wz.wizardDraft({ from: s1.version, author: F, viewer: F }));
  w.wz.wizardSubmit({ version: n2.version, author: F, viewer: F });
  assert.deepEqual(w.wz.submittedFor({ viewer: MACHINE }).entries.map((e) => [e.version, e.owner, e.project]), [[2, "erin", null]]);
});

test("R39 (T48; K3250, K3254; walk row 17) wizards also answers every active member the scripts offered to her, Civicsmith's library and each approved group script she may run, each with its name, whose (origin), based_on and finished count; a member who owns no project sees the library; control: her state draft read answers only her own drafts, and the other states stay as R10 answers them", () => {
  const w = seeded();
  w.member("gwen"); w.join(w.P, "gwen");
  const G = V("gwen");
  const a = approved(w, { name: "Offered" });
  w.wz.wizardProgress({ script: a.script, version: a.version, event: "start", viewer: F });
  w.wz.wizardProgress({ script: a.script, version: a.version, event: "finish", viewer: F });
  const mine = draft(w, { who: "frank", name: "Frank's draft" });
  const hers = draft(w, { who: "gwen", name: "Gwen's draft" });
  const before = w.snapshot();
  /* a member who owns no project: the library and the project's approved script she may run, no draft */
  for (const viewer of [F, G]) {
    const r = listed(w.wz.wizards({ viewer }));
    assert.deepEqual(ids(r), [a.script, L1.id, L0.id], "offered to her: the approved script of her project and the library");
    const lib = present(r.scripts.find((x) => x.id === L0.id));
    assert.deepEqual([lib.origin, lib.name, lib.based_on, present(lib.versions[0]).use.finish], ["civicsmith", L0.name, null, 0], "whose, name, based_on, finished");
    assert.equal(present(present(r.scripts.find((x) => x.id === a.script)).versions[0]).use.finish, 1, "the finished count");
    assert.equal(present(r.scripts.find((x) => x.id === a.script)).origin, "group");
  }
  /* a member outside the project, owner of none, sees the library and nothing of P; one the rule admits to nothing sees none */
  assert.deepEqual(ids(w.wz.wizards({ viewer: D })), [L1.id, L0.id], "dave, outside P: the library alone");
  assert.deepEqual(listed(w.wz.wizards({ viewer: "nobody" })).scripts, [], "control: not a member, nothing");
  /* control: her draft read answers only her own drafts; an owner's answers every draft she may see */
  assert.deepEqual(ids(w.wz.wizards({ state: "draft", viewer: F })), [mine.script]);
  assert.deepEqual(ids(w.wz.wizards({ state: "draft", viewer: G })), [hers.script]);
  assert.deepEqual(ids(w.wz.wizards({ state: "draft", viewer: A })).sort(), [mine.script, hers.script].sort(), "an owner: every draft of her project");
  assert.deepEqual(ids(w.wz.wizards({ state: "draft", viewer: D })), [], "no draft of anyone's");
  assert.deepEqual(w.snapshot(), before, "writes nothing");
  /* the other states stay as R10 answers them: owners and administrators only */
  const s = draft(w, { who: "frank", name: "Sub" }); w.wz.wizardSubmit({ version: s.version, author: F, viewer: F });
  assert.deepEqual(ids(w.wz.wizards({ state: "submitted", viewer: F })), [], "a non-owner lists no submitted version");
  assert.deepEqual(ids(w.wz.wizards({ state: "submitted", viewer: A })), [s.script]);
});
