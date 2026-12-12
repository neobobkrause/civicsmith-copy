/* Ownership (R3–R7), moved with its acts from membership's `ownership.test.mjs`, `t9-notice-sight-bounds.test.mjs`
   (the owner-deciders bound) and `t14-rows-remedy-order.test.mjs` (the rescue's remedy, C-56.5's row), renamed to this
   module's ids (K874). At the interface: membership's acts set up the participation, this module's acts are asked. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, snapshot } from "./fixture.mjs";
import { Membership, notAnAdmin, noSuchProject, MEMBERSHIP_CHECKS } from "../../../src/membership/index.mjs";
import { PROJECT_ROSTER_CHECKS } from "../../../src/project-roster/index.mjs";
import { ROOT_ADMIN } from "../../../src/member-roster/index.mjs";
/** @import { ProjectRoster } from "../../../src/project-roster/index.mjs" */

/* P owned by ann; bob, cal, dee joined; eve invited */
async function owned() {
  const w = await world().group("ann", "bob", "cal", "dee", "eve");
  w.owned("PROJ-P", "ann", ["bob", "cal", "dee"], ["eve"]);
  return w;
}
/** @param {{r: ProjectRoster}} w @param {string} handle @param {string} by */
const add = (w, handle, by) => w.r.projectOwnerAdd({ projectId: "PROJ-P", handle, by, viewer: V(by) });
/** @param {{r: ProjectRoster}} w @param {string} handle @param {string} by @param {string | null} [reason] */
const rem = (w, handle, by, reason = "because") => w.r.projectOwnerRemove({ projectId: "PROJ-P", handle, by, reason, viewer: V(by) });

test("R3 projectOwnerAdd: refusals in order; an invited, leaving or absent member is TARGET_NOT_JOINED (C-56.5); the sole owner adds alone, then every owner's vote", async () => {
  const w = await owned();
  await w.enrol("fay");
  w.m.memberSet({ memberId: "fay", status: "revoked", by: ROOT_ADMIN });
  assert.equal(add(w, "bob", "cal").reason, "NOT_THE_OWNER");
  assert.deepEqual(add(w, "bob", "second"), w.m.existenceAct("PROJ-P", V("second")),
    "an administrator not in hidden P is at its EXISTENCE (D54): C-70.1 first; at FULL, NOT_THE_OWNER (below)");
  assert.equal(add(w, "zed", "ann").reason, "NO_SUCH_HANDLE");
  assert.equal(add(w, "fay", "ann").reason, "NOT_ACTIVE");
  const inv = add(w, "eve", "ann");
  assert.deepEqual([inv.reason, ("state" in inv ? inv.state : undefined)], ["TARGET_NOT_JOINED", "invited"]);
  assert.equal(w.row(`SELECT state FROM project_participants WHERE member_id='eve'`).state, "invited", "not joined by it");
  w.m.projectLeave({ projectId: "PROJ-P", by: "dee", viewer: V("dee") });
  const leaving = add(w, "dee", "ann");
  assert.deepEqual([leaving.reason, ("state" in leaving ? leaving.state : undefined)], ["TARGET_NOT_JOINED", "leaving"]);
  const absent = add(w, "second", "ann");
  assert.deepEqual([absent.reason, "state" in absent], ["TARGET_NOT_JOINED", false], "no participation, no state");
  assert.equal(add(w, "ann", "ann").reason, "ALREADY_AN_OWNER");
  const first = add(w, "bob", "ann");
  assert.deepEqual([first.ok, ("owner" in first ? first.owner : undefined), ("owners" in first ? first.owners : undefined), ("deciders" in first ? first.deciders : undefined)], [true, true, ["ann", "bob"], ["ann"]],
    "the sole owner adds the second alone");
  const c = add(w, "cal", "ann");
  assert.deepEqual([c.reason, ("have" in c ? c.have : undefined), ("awaiting" in c ? c.awaiting : undefined)], ["CONSENSUS_REQUIRED", ["ann"], ["bob"]]);
  assert.equal(w.m.isProjectOwner("PROJ-P", "cal"), false, "not an owner while a vote is awaited");
  const d = add(w, "cal", "bob");
  assert.deepEqual([d.ok, ("owners" in d ? d.owners : undefined), ("deciders" in d ? d.deciders : undefined)], [true, ["ann", "bob", "cal"], ["ann", "bob"]]);
  assert.deepEqual(w.m.projectOwners("PROJ-P"), ["ann", "bob", "cal"], "owners in the order they became owners");
  assert.deepEqual(w.m.participation("PROJ-P", "cal"), { state: "joined", owner: true });
  /* every refusal above wrote nothing: no vote is left open once carried, and a refused add left none */
  assert.equal(w.rows(`SELECT * FROM project_owner_votes`).length, 0);
});

test("R3 TARGET_NOT_JOINED carries its row C-56.5 at its one site, this module's; a refusal writes nothing", async () => {
  const row = PROJECT_ROSTER_CHECKS.TARGET_NOT_JOINED;
  assert.deepEqual([row.check, row.where], ["C-56.5", "src/project-roster/index.mjs projectOwnerAdd > is-owner-target-joined"]);
  assert.ok(Object.isFrozen(row) && typeof row.translation === "string" && row.translation.length > 40);
  const w = await owned();
  const before = snapshot(w);
  for (const h of ["eve", "second"]) {
    const r = add(w, h, "ann");
    assert.deepEqual([r.ok, r.reason, ("code" in r ? r.code : undefined), ("check" in r ? r.check : undefined), ("translation" in r ? r.translation : undefined), ("handle" in r ? r.handle : undefined)], [false, "TARGET_NOT_JOINED",
      "TARGET_NOT_JOINED", "C-56.5", row.translation, h]);
    assert.match(("detail" in r ? r.detail : undefined), /joins the project first/);
  }
  assert.equal(snapshot(w), before, "nothing written by a refusal");
});

test("R4 projectOwnerRemove: refusals in order, the floor (LAST_OWNER, C-33.28), the vote, and never only leaving owners", async () => {
  const w = await owned();
  add(w, "bob", "ann");
  assert.equal(rem(w, "bob", "cal").reason, "NOT_THE_OWNER");
  assert.equal(rem(w, "zed", "ann").reason, "NO_SUCH_HANDLE");
  assert.equal(rem(w, "cal", "ann").reason, "NOT_AN_OWNER");
  assert.equal(rem(w, "bob", "ann", " ").reason, "NO_REASON");
  assert.equal(rem(w, "bob", "ann", null).reason, "NO_REASON");
  // two owners: both vote, the target included
  const v1 = rem(w, "bob", "ann", "stepping back");
  assert.deepEqual([v1.reason, ("have" in v1 ? v1.have : undefined), ("need" in v1 ? v1.need : undefined), ("deciders" in v1 ? v1.deciders : undefined)], ["VOTES_SHORT", 1, 2, ["ann"]]);
  assert.equal(rem(w, "bob", "ann").reason, "ALREADY_VOTED");
  const v2 = rem(w, "bob", "bob", "agreed");
  assert.deepEqual([v2.ok, ("owner" in v2 ? v2.owner : undefined), ("stillAParticipant" in v2 ? v2.stillAParticipant : undefined), ("owners" in v2 ? v2.owners : undefined), ("deciders" in v2 ? v2.deciders : undefined), ("reasons" in v2 ? v2.reasons : undefined)],
    [true, false, true, ["ann"], ["ann", "bob"], ["stepping back", "agreed"]]);
  assert.deepEqual(w.m.participation("PROJ-P", "bob"), { state: "joined", owner: false }, "the target stays a participant");
  // the floor
  const floor = rem(w, "ann", "ann");
  assert.deepEqual([floor.reason, ("possible" in floor ? floor.possible : undefined), ("owners" in floor ? floor.owners : undefined)], ["LAST_OWNER", false, 1]);
  const row = PROJECT_ROSTER_CHECKS.LAST_OWNER;
  assert.deepEqual([row.check, row.where], ["C-33.28", "src/project-roster/index.mjs projectOwnerRemove > is-owner-floor"]);
  // three owners: the target is counted and does not vote
  add(w, "bob", "ann");
  add(w, "cal", "ann"); add(w, "cal", "bob");
  const self = rem(w, "cal", "cal");
  assert.deepEqual([self.reason, ("votesNeeded" in self ? self.votesNeeded : undefined), ("targetMayVote" in self ? self.targetMayVote : undefined)], ["TARGET_CANNOT_VOTE", 2, false]);
  // a removal that would leave only owners who asked to leave, refused naming them, writing nothing
  w.m.projectLeave({ projectId: "PROJ-P", by: "bob", viewer: V("bob") });
  w.m.projectLeave({ projectId: "PROJ-P", by: "cal", viewer: V("cal") });
  const before = snapshot(w);
  const only = rem(w, "ann", "bob");
  assert.deepEqual([only.reason, ("leaving" in only ? only.leaving : undefined)], ["LAST_COMMITTED_OWNER", ["bob", "cal"]]);
  assert.match(("detail" in only ? only.detail : undefined), /\(bob, cal\)/);
  assert.equal(snapshot(w), before, "nothing written");
  // at three, a majority of all owners carries it
  const a = rem(w, "cal", "ann", "a");
  assert.deepEqual([a.reason, ("have" in a ? a.have : undefined), ("need" in a ? a.need : undefined)], ["VOTES_SHORT", 1, 2]);
  const b = rem(w, "cal", "bob", "b");
  assert.deepEqual([b.ok, ("owners" in b ? b.owners : undefined), ("deciders" in b ? b.deciders : undefined), ("reasons" in b ? b.reasons : undefined)], [true, ["ann", "bob"], ["ann", "bob"], ["a", "b"]]);
  assert.equal(w.rows(`SELECT * FROM project_owner_votes WHERE kind='remove'`).length, 0, "the carried votes are cleared");
});

test("R5 projectOwnerRescue: an administrator adds an owner only when every owner is inactive; the inactive owners keep their rows", async () => {
  const w = await owned();
  w.project("PROJ-M");   // a machine-created project: no owner rows
  /** @param {string} projectId @param {string} handle @param {string} by @param {string} [reason] */
  const resc = (projectId, handle, by, reason = "stranded") => w.r.projectOwnerRescue({ projectId, handle, by, reason,
    viewer: by === "admin" ? "admin" : V(by) });   // the founder's viewer is the bare `admin` (membership R43)
  assert.equal(resc("PROJ-P", "bob", "cal").reason, "NOT_AN_ADMIN");
  assert.equal(resc("PROJ-M", "bob", "second").reason, "NO_OWNERS");
  const busy = resc("PROJ-P", "bob", "second");
  assert.deepEqual([busy.reason, ("active" in busy ? busy.active : undefined)], ["OWNERS_ARE_ACTIVE", ["ann"]]);
  w.m.memberSet({ memberId: "ann", status: "revoked", by: ROOT_ADMIN });
  assert.equal(resc("PROJ-P", "bob", "second", " ").reason, "NO_REASON");
  assert.equal(resc("PROJ-P", "zed", "second").reason, "NO_SUCH_HANDLE");
  w.m.memberSet({ memberId: "dee", status: "revoked", by: ROOT_ADMIN });
  assert.equal(resc("PROJ-P", "dee", "second").reason, "NOT_ACTIVE");
  const ok = resc("PROJ-P", "bob", "admin");   // R29: the founder, holding no handle, answers `by: null`
  assert.deepEqual([ok.ok, ("by" in ok ? ok.by : undefined), ok.reason, ("owner" in ok ? ok.owner : undefined), ("owners" in ok ? ok.owners : undefined), ("addedNotReplaced" in ok ? ok.addedNotReplaced : undefined)], [true, null, "stranded", true,
    ["ann", "bob"], true]);
  assert.deepEqual(w.m.participation("PROJ-P", "ann"), { state: "joined", owner: true }, "the inactive owner keeps the row");
  assert.deepEqual(w.m.participation("PROJ-P", "bob"), { state: "joined", owner: true }, "a joined owner");
  assert.deepEqual(w.m.projectOwners("PROJ-P"), ["ann", "bob"], "next in the owners' order");
  // a member holding no participation is added, joined, as an owner, with the reason
  w.m.memberSet({ memberId: "bob", status: "revoked", by: ROOT_ADMIN });
  await w.enrol("gus");
  assert.equal(resc("PROJ-P", "gus", "second", "both gone").ok, true);
  assert.deepEqual(w.row(`SELECT state, owner, invited_by, comment FROM project_participants WHERE member_id='gus'`),
    { state: "joined", owner: 1, invited_by: "second", comment: "both gone" });
  assert.deepEqual(w.m.projectOwners("PROJ-P"), ["ann", "bob", "gus"]);
});

test("R5 the rescue's first three refusals are membership's rescueRefusal (R75), byte for byte, its NOT_AN_ADMIN (R84) with its fixed remedy; writes nothing", async () => {
  const w = await owned();
  w.project("PROJ-M");
  add(w, "bob", "ann");
  /** @param {string} projectId @param {string | null} by */
  const act = (projectId, by) => w.r.projectOwnerRescue({ projectId, handle: "cal", by, reason: "stranded", viewer: ROOT_ADMIN });
  /** @type {[string, string | null][]} */
  const cases = [["PROJ-P", "cal"], ["PROJ-P", "ann"], ["PROJ-P", null], ["PROJ-P", "class:admin"],
                 ["PROJ-M", "cal"], ["PROJ-M", "second"], ["PROJ-P", "second"]];
  for (const [p, by] of cases) {
    const before = snapshot(w);
    const r = act(p, by);
    assert.deepEqual(r, w.m.rescueRefusal(p, by), `${p} ${by}`);
    assert.equal(snapshot(w), before, `${p} ${by}: nothing written`);
  }
  const r = act("PROJ-P", "cal");
  assert.deepEqual(Object.keys(r).sort(), ["by", "check", "code", "detail", "message", "ok", "reason", "remedy", "translation"]);
  assert.deepEqual([r.reason, ("check" in r ? r.check : undefined), ("by" in r ? r.by : undefined)], ["NOT_AN_ADMIN", "C-96.1", "cal"]);
  assert.equal(("message" in r ? r.message : undefined), `${MEMBERSHIP_CHECKS.NOT_AN_ADMIN.translation} ${("remedy" in r ? r.remedy : undefined)}`);
  /* the act's phrase is the detail less membership's own wording round it, found by asking for a marked one (K3810) */
  const marker = "\u0001", tail = notAnAdmin("cal", marker, { remedy: ("remedy" in r ? r.remedy : undefined) }).detail.split(marker)[1];
  const phrase = ("detail" in r ? r.detail : undefined).slice(0, ("detail" in r ? r.detail : undefined).length - tail.length);
  assert.deepEqual(r, notAnAdmin("cal", phrase, { remedy: ("remedy" in r ? r.remedy : undefined) }));
  const bobAct = act("PROJ-P", "bob");
  assert.equal(("remedy" in bobAct ? bobAct.remedy : undefined), ("remedy" in r ? r.remedy : undefined), "one fixed remedy, whoever asks");
  // asked after sight (R19): a caller who cannot see the project is answered as an id naming nothing, first
  w.project("PROJ-H");
  w.m.projectClaimOwner({ projectId: "PROJ-H", memberId: "ann" });
  const hidden = w.r.projectOwnerRescue({ projectId: "PROJ-H", handle: "bob", by: "cal", reason: "r", viewer: V("cal") });
  assert.equal(hidden.reason, "NO_SUCH_PROJECT");
});

test("R6 every ownership decision (addition, removal, rescue) is kept with its deciders and reasons, readable by every participant", async () => {
  const w = await owned();
  add(w, "bob", "ann");
  add(w, "cal", "ann"); add(w, "cal", "bob");
  rem(w, "cal", "ann", "no time"); rem(w, "cal", "bob", "agreed");
  w.m.memberSet({ memberId: "ann", status: "revoked", by: ROOT_ADMIN });
  w.m.memberSet({ memberId: "bob", status: "revoked", by: ROOT_ADMIN });
  w.r.projectOwnerRescue({ projectId: "PROJ-P", handle: "dee", by: "second", reason: "both owners gone", viewer: V("second") });
  const want = [
    ["add", "bob", ["ann"], []],
    ["add", "cal", ["ann", "bob"], []],
    ["remove", "cal", ["ann", "bob"], ["no time", "agreed"]],
    ["rescue", "dee", ["second"], ["both owners gone"]],
  ];
  /* D54: P is hidden; the administrators neither invited nor joined read it once at FULL (P discoverable) */
  for (const by of ["second", "admin"]) { const a = w.r.projectParticipants({ projectId: "PROJ-P", by });
    assert.equal(("reason" in a ? a.reason : undefined), "NO_SUCH_PROJECT", by); }
  w.m.projectVisibilitySet({ projectId: "PROJ-P", setting: "discoverable", by: "dee", viewer: V("dee") });
  for (const reader of ["dee", "cal", "eve", "second", "admin"]) {
    const a = w.r.projectParticipants({ projectId: "PROJ-P", by: reader });
    const d = ("ownership" in a ? a.ownership : undefined);
    assert.deepEqual(d.map((x) => [x.kind, x.handle, x.deciders, x.reasons]), want, reader);
    for (const x of d) assert.match(x.at, /^\d{4}-\d\d-\d\dT/);
  }
  const zed = w.r.projectParticipants({ projectId: "PROJ-P", by: "zed" });
  assert.equal(("reason" in zed ? zed.reason : undefined), "NO_SUCH_PROJECT", "not a participant");
  assert.equal(w.rows(`SELECT * FROM project_owner_votes WHERE kind IN ('add','remove')`).length, 0,
    "open votes are cleared once carried");
  assert.equal(w.rows(`SELECT * FROM project_owner_decisions`).length, 4, "each decision kept, none overwritten");
});

test("R7 the deciders of R3 and R4 are the counted votes of the current owners only, read bounded by the owner count, which cuts no counted vote", async () => {
  const w = await owned();
  add(w, "bob", "ann");
  // a vote on record from a member who is not an owner (eve) never counts, whatever the table holds
  w.sql.exec(`INSERT INTO project_owner_votes (project_id,kind,target,voter,reason,created) VALUES ('PROJ-P','add','cal','eve',NULL,'t')`);
  w.sql.exec(`INSERT INTO project_owner_votes (project_id,kind,target,voter,reason,created) VALUES ('PROJ-P','add','cal','dee',NULL,'t')`);
  const c = add(w, "cal", "ann");
  assert.deepEqual([c.reason, ("have" in c ? c.have : undefined), ("awaiting" in c ? c.awaiting : undefined)], ["CONSENSUS_REQUIRED", ["ann"], ["bob"]]);
  const d = add(w, "cal", "bob");
  assert.deepEqual([d.ok, ("deciders" in d ? d.deciders : undefined)], [true, ["ann", "bob"]], "eve's and dee's votes are not deciders");
  // a former owner's vote does not count: bob's add-vote on dee stops counting once bob is no longer an owner
  add(w, "dee", "bob");
  rem(w, "bob", "ann", "x"); const off = rem(w, "bob", "cal", "y");
  assert.equal(off.ok, true);
  const two = add(w, "dee", "ann");
  assert.deepEqual([two.reason, ("have" in two ? two.have : undefined), ("awaiting" in two ? two.awaiting : undefined)], ["CONSENSUS_REQUIRED", ["ann"], ["cal"]]);
  // removal at three: the target does not vote; a non-owner's vote on record never counts; reasons follow the voters
  add(w, "dee", "cal");
  w.sql.exec(`INSERT INTO project_owner_votes (project_id,kind,target,voter,reason,created) VALUES ('PROJ-P','remove','dee','eve','from eve','t')`);
  const v1 = rem(w, "dee", "ann", "a");
  assert.deepEqual([v1.reason, ("have" in v1 ? v1.have : undefined), ("deciders" in v1 ? v1.deciders : undefined)], ["VOTES_SHORT", 1, ["ann"]]);
  const v2 = rem(w, "dee", "cal", "c");
  assert.deepEqual([v2.ok, ("deciders" in v2 ? v2.deciders : undefined), ("reasons" in v2 ? v2.reasons : undefined)], [true, ["ann", "cal"], ["a", "c"]]);
  const eveRead = w.r.projectParticipants({ projectId: "PROJ-P", by: "eve" });
  const kept = ("ownership" in eveRead ? eveRead.ownership : undefined).at(-1);
  assert.deepEqual([kept.kind, kept.handle, kept.deciders, kept.reasons], ["remove", "dee", ["ann", "cal"], ["a", "c"]]);
  // with many owners every counted vote is read: the bound is the owner count, never a smaller one
  const big = await world().group("o1", "o2", "o3", "o4", "o5", "o6", "t1");
  big.owned("PROJ-B", "o1", ["o2", "o3", "o4", "o5", "o6", "t1"]);
  const owners = ["o1", "o2", "o3", "o4", "o5", "o6"];
  for (let i = 1; i < owners.length; i++)
    for (const by of owners.slice(0, i)) big.r.projectOwnerAdd({ projectId: "PROJ-B", handle: owners[i], by, viewer: V(by) });
  assert.deepEqual(big.m.projectOwners("PROJ-B"), owners);
  /** @type {object | undefined} */
  let last;
  for (const by of owners) last = big.r.projectOwnerAdd({ projectId: "PROJ-B", handle: "t1", by, viewer: V(by) });
  assert.deepEqual([("ok" in last ? last.ok : undefined), ("deciders" in last ? last.deciders : undefined)], [true, owners]);
  /* nothing is published as a bound */
  for (const k of ["limit", "truncated", "bound"]) assert.equal(k in last, false, k);
});

test("R3 R4 R5 an administrator's sight is never a position: the owners' acts refuse an administrator and the founder", async () => {
  const w = await owned();
  /* hidden P (D54): an administrator neither invited nor joined is at its EXISTENCE; the owners' acts answer C-70.1
     there, with the owners, and the rescue alone is reachable (its condition refuses) */
  for (const admin of ["admin", "second"]) {
    const v = admin === "admin" ? "admin" : V(admin);
    assert.equal(w.m.sight("PROJ-P", v), Membership.SIGHT_EXISTENCE, `${admin} at hidden P`);
    for (const a of [w.r.projectOwnerAdd({ projectId: "PROJ-P", handle: "bob", by: admin, viewer: v }),
                     w.r.projectOwnerRemove({ projectId: "PROJ-P", handle: "ann", by: admin, reason: "r", viewer: v })])
      assert.deepEqual(a, w.m.existenceAct("PROJ-P", v), admin);
    assert.equal(w.r.projectOwnerRescue({ projectId: "PROJ-P", handle: "bob", by: admin, reason: "r", viewer: v }).reason,
      "OWNERS_ARE_ACTIVE", "reachable at EXISTENCE: the rescue's condition, not its caller, refuses");
  }
  w.m.projectVisibilitySet({ projectId: "PROJ-P", setting: "discoverable", by: "ann", viewer: V("ann") });
  for (const admin of ["admin", "second"]) {
    const v = admin === "admin" ? "admin" : V(admin);
    assert.equal(w.m.inSight("PROJ-P", v), true, "sees the discoverable project");
    for (const a of [w.r.projectOwnerAdd({ projectId: "PROJ-P", handle: "bob", by: admin, viewer: v }),
                     w.r.projectOwnerRemove({ projectId: "PROJ-P", handle: "ann", by: admin, reason: "r", viewer: v })])
      assert.equal(a.reason, "NOT_THE_OWNER");
    assert.equal(w.r.projectOwnerRescue({ projectId: "PROJ-P", handle: "bob", by: admin, reason: "r", viewer: v }).reason,
      "OWNERS_ARE_ACTIVE", "the rescue's condition, not its caller, refuses");
  }
  assert.equal(w.m.participation("PROJ-P", "second"), null);
  /* ownerMath is membership's, read here: R4's floor and vote count follow it at every size */
  for (const n of [1, 2, 3, 5]) assert.equal(typeof Membership.ownerMath(n).votesNeeded, "number");
});

test("R5 (D54) the rescue is reachable at an administrator's EXISTENCE of a hidden project, never refused C-70.1 there; its refusals and its answer name only the id, the owners and the member named", async () => {
  const w = await owned();   // P hidden: ann owns it; bob, cal, dee joined; eve invited; second and the founder not in it
  /** @param {string} by @param {string} viewer @param {string} [handle] @param {string} [reason] @param {string} [projectId] */
  const resc = (by, viewer, handle = "bob", reason = "stranded", projectId = "PROJ-P") =>
    w.r.projectOwnerRescue({ projectId, handle, by, reason, viewer });
  /** @type {[string, string][]} */
  const ADMINS = [["second", V("second")], ["admin", "admin"], ["admin", V(ROOT_ADMIN)]];
  const OTHERS = /"(cal|dee|eve)"|title of|Project PROJ-P/;   // participants not named, nor anything of its contents
  for (const [by, v] of ADMINS) {
    assert.equal(w.m.sight("PROJ-P", v), Membership.SIGHT_EXISTENCE, v);
    assert.equal(w.m.existenceAct("PROJ-P", v)?.reason, "PROJECT_SEEN_NOT_A_PARTICIPANT", `${v}: at EXISTENCE`);
    const busy = resc(by, v);
    assert.deepEqual([busy.reason, ("active" in busy ? busy.active : undefined)], ["OWNERS_ARE_ACTIVE", ["ann"]], v);
    assert.doesNotMatch(JSON.stringify(busy), OTHERS, v);
  }
  w.m.memberSet({ memberId: "ann", status: "revoked", by: ROOT_ADMIN });
  await w.enrol("gus");
  for (const [by, v] of ADMINS) {
    const before = snapshot(w);
    /** @type {[object, string][]} */
    const tries = [[resc(by, v, "bob", " "), "NO_REASON"], [resc(by, v, "zed"), "NO_SUCH_HANDLE"],
                   [resc("bob", v), "NOT_AN_ADMIN"]];
    for (const [r, code] of tries) {
      assert.equal(("reason" in r ? r.reason : undefined), code, `${v} ${code}`);
      assert.doesNotMatch(JSON.stringify(r), OTHERS, `${v} ${code}`);
    }
    assert.equal(snapshot(w), before, `${v}: the refusals wrote nothing`);
  }
  const ok = resc("second", V("second"), "gus", "every owner gone");
  assert.deepEqual([ok.ok, ("projectId" in ok ? ok.projectId : undefined), ("handle" in ok ? ok.handle : undefined), ("by" in ok ? ok.by : undefined), ("owner" in ok ? ok.owner : undefined), ("owners" in ok ? ok.owners : undefined), ("addedNotReplaced" in ok ? ok.addedNotReplaced : undefined)],
    [true, "PROJ-P", "gus", "second", true, ["ann", "gus"], true]);
  assert.deepEqual(Object.keys(ok).sort(), ["addedNotReplaced", "by", "detail", "handle", "ok", "owner", "owners", "projectId",
    "reason"], "nothing else of the project");
  assert.doesNotMatch(JSON.stringify(ok), OTHERS);
  assert.deepEqual(w.m.participation("PROJ-P", "gus"), { state: "joined", owner: true });
  assert.equal(w.m.participation("PROJ-P", "second"), null, "the administrator is not added: its sight stays EXISTENCE");
  assert.equal(w.m.sight("PROJ-P", V("second")), Membership.SIGHT_EXISTENCE);
  /* negative controls: a member outside the hidden project is at NONE (the absent answer, before NOT_AN_ADMIN); a member
     outside a DISCOVERABLE project is at its EXISTENCE and answered C-70.1 (the rescue is reachable only at an
     administrator's EXISTENCE of a hidden project) */
  await w.enrol("hal");
  assert.deepEqual(resc("hal", V("hal")), noSuchProject("PROJ-P"));
  w.project("PROJ-Q");
  w.m.projectClaimOwner({ projectId: "PROJ-Q", memberId: "dee" });
  w.m.projectVisibilitySet({ projectId: "PROJ-Q", setting: "discoverable", by: "dee", viewer: V("dee") });
  assert.deepEqual(resc("hal", V("hal"), "gus", "r", "PROJ-Q"), w.m.existenceAct("PROJ-Q", V("hal")));
  assert.equal(resc("hal", V("hal"), "gus", "r", "PROJ-Q").reason, "PROJECT_SEEN_NOT_A_PARTICIPANT");
  /* and an administrator is at FULL of the discoverable one: the act's own answers (dee active) */
  assert.equal(resc("second", V("second"), "gus", "r", "PROJ-Q").reason, "OWNERS_ARE_ACTIVE");
});
