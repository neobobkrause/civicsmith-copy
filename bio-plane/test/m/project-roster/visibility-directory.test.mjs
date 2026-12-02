/* The visibility history (R8) and the directory (R9), moved with their reads from membership's `sight.test.mjs` (its
   R46, R48) and the founder's arm of its N357 test, renamed to this module's ids (K874). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, snapshot } from "./fixture.mjs";
import { MACHINE_CLASS_PREFIX } from "../../../src/record-grammar/index.mjs";
import { noSuchProject } from "../../../src/membership/index.mjs";
import { ProjectRoster, PROJECT_ROSTER_CHECKS } from "../../../src/project-roster/index.mjs";
import { ROOT_ADMIN } from "../../../src/member-roster/index.mjs";

/* H hidden, D discoverable, both owned by ann; bob invited to H; info I */
async function sightWorld() {
  const w = await world().group("ann", "bob", "cal");
  w.bundle("INFO-I");
  w.project("PROJ-H", "Hidden H");
  w.project("PROJ-D", "Discoverable D");
  w.m.projectClaimOwner({ projectId: "PROJ-H", memberId: "ann" });
  w.m.projectClaimOwner({ projectId: "PROJ-D", memberId: "ann" });
  w.m.projectInvite({ projectId: "PROJ-H", handle: "bob", by: "ann", viewer: V("ann") });
  w.m.projectVisibilitySet({ projectId: "PROJ-D", setting: "discoverable", reason: "open to all", by: "ann", viewer: V("ann") });
  return w;
}

test("R8 projectVisibility gives the setting and its history to a caller at FULL, else the absent answer", async () => {
  const w = await sightWorld();
  for (const viewer of [V("ann"), V("second"), "admin", `${MACHINE_CLASS_PREFIX}member`]) {
    const v = w.r.projectVisibility({ projectId: "PROJ-D", viewer });
    assert.deepEqual([v.ok, ("projectId" in v ? v.projectId : undefined), ("setting" in v ? v.setting : undefined), ("recorded" in v ? v.recorded : undefined), ("history" in v ? v.history : undefined).map((h) => [h.setting, h.set_by, h.reason])],
      [true, "PROJ-D", "discoverable", true, [["discoverable", "ann", "open to all"]]], viewer);
    assert.match(("history" in v ? v.history : undefined)[0].at, /^\d{4}-/);
    assert.equal(("note" in v ? v.note : undefined), undefined);
  }
  /* the history in the order recorded, the setting the latest */
  w.m.projectVisibilitySet({ projectId: "PROJ-D", setting: "hidden", by: "ann", viewer: V("ann") });
  const two = w.r.projectVisibility({ projectId: "PROJ-D", viewer: V("ann") });
  assert.deepEqual([("setting" in two ? two.setting : undefined), ("history" in two ? two.history : undefined).map((h) => h.setting)], ["hidden", ["discoverable", "hidden"]]);
  /* no record reads hidden, and says so */
  const h = w.r.projectVisibility({ projectId: "PROJ-H", viewer: V("bob") });
  assert.deepEqual([h.ok, ("setting" in h ? h.setting : undefined), ("recorded" in h ? h.recorded : undefined), ("history" in h ? h.history : undefined)], [true, "hidden", false, []]);
  assert.match(("note" in h ? h.note : undefined), /HIDDEN/);
  /* below FULL: the absent answer, at EXISTENCE too (a read inside the project is never widened) */
  w.m.projectVisibilitySet({ projectId: "PROJ-D", setting: "discoverable", by: "ann", viewer: V("ann") });
  for (const [p, viewer] of [["PROJ-H", V("cal")], ["PROJ-D", V("cal")], ["PROJ-NEVER", V("ann")], ["PROJ-D", "junk"],
                             ["PROJ-D", null]])
    assert.deepEqual(w.r.projectVisibility({ projectId: p, viewer }), noSuchProject(p), `${p} ${viewer}`);
  assert.deepEqual(w.r.projectVisibility({ projectId: "INFO-I", viewer: V("ann") }),
    { ok: false, reason: "NOT_A_PROJECT", project: "INFO-I" });
  /* D54: an administrator (the founder in either spelling) neither invited nor joined to hidden H is below FULL:
     the absent answer; invited, it reads H's setting (the negative control) */
  for (const viewer of [V("second"), "admin", V(ROOT_ADMIN)])
    assert.deepEqual(w.r.projectVisibility({ projectId: "PROJ-H", viewer }), noSuchProject("PROJ-H"), `${viewer} at H`);
  w.m.projectInvite({ projectId: "PROJ-H", handle: "second", by: "ann", viewer: V("ann") });
  const invitedSecond = () => w.r.projectVisibility({ projectId: "PROJ-H", viewer: V("second") });
  const secondSetting = () => { const a = invitedSecond(); return ("setting" in a ? a.setting : undefined); };
  assert.deepEqual([invitedSecond().ok,
    secondSetting()], [true, "hidden"], "invited: FULL");
  const before = snapshot(w);
  w.r.projectVisibility({ projectId: "PROJ-D", viewer: V("ann") });
  assert.equal(snapshot(w), before, "a read writes nothing");
});

test("R9 projectDirectory: needs a member; the discoverable projects the caller does not see at FULL, each {id, name, request} with its own latest request, in id order; capped, measured one past the cap", async () => {
  const w = await sightWorld();
  for (const viewer of [`${MACHINE_CLASS_PREFIX}member`, "junk", null, ""]) {
    const r = w.r.projectDirectory({ viewer });
    const row = PROJECT_ROSTER_CHECKS.PROJECT_DIRECTORY_NEEDS_A_MEMBER;
    assert.deepEqual([r.ok, ("reason" in r ? r.reason : undefined), ("code" in r ? r.code : undefined), ("check" in r ? r.check : undefined), ("translation" in r ? r.translation : undefined)], [false, "PROJECT_DIRECTORY_NEEDS_A_MEMBER",
      "PROJECT_DIRECTORY_NEEDS_A_MEMBER", "C-70.4", row.translation], String(viewer));
  }
  assert.equal(PROJECT_ROSTER_CHECKS.PROJECT_DIRECTORY_NEEDS_A_MEMBER.where,
    "src/project-roster/index.mjs projectDirectory > is-project-directory-member");
  for (let i = 0; i < 4; i++) {
    w.project(`PROJ-X${i}`, `X ${i}`);
    w.m.projectClaimOwner({ projectId: `PROJ-X${i}`, memberId: "ann" });
    w.m.projectVisibilitySet({ projectId: `PROJ-X${i}`, setting: "discoverable", by: "ann", viewer: V("ann") });
  }
  w.r.projectRequest({ projectId: "PROJ-X1", comment: "hi", by: "cal", viewer: V("cal") });
  w.r.projectRequest({ projectId: "PROJ-X2", by: "cal", viewer: V("cal") });
  w.r.projectRequestAnswer({ projectId: "PROJ-X2", handle: "cal", answer: "decline", by: "ann", viewer: V("ann") });
  w.r.projectRequest({ projectId: "PROJ-X2", by: "cal", viewer: V("cal") });             // its latest: open again
  w.r.projectRequest({ projectId: "PROJ-X3", by: "bob", viewer: V("bob") });             // someone else's: not shown to cal
  const d = w.r.projectDirectory({ viewer: V("cal") });
  assert.deepEqual(("projects" in d ? d.projects : undefined).map((p) => [p.id, p.name, p.request?.state ?? null]),
    [["PROJ-D", "Discoverable D", null], ["PROJ-X0", "X 0", null], ["PROJ-X1", "X 1", "open"], ["PROJ-X2", "X 2", "open"],
     ["PROJ-X3", "X 3", null]]);
  for (const p of ("projects" in d ? d.projects : undefined)) assert.deepEqual(Object.keys(p).sort(), ["id", "name", "request"]);
  const x1 = ("projects" in d ? d.projects : undefined)[2].request;
  assert.deepEqual([Object.keys(x1).sort(), x1.closed], [["asked", "closed", "closed_comment", "state"], null]);
  assert.deepEqual([d.ok, ("count" in d ? d.count : undefined), ("limit" in d ? d.limit : undefined), ("truncated" in d ? d.truncated : undefined)], [true, 5, ProjectRoster.PROJECT_DIRECTORY_LIMIT, false]);
  assert.equal(ProjectRoster.PROJECT_DIRECTORY_LIMIT, 200);
  /* a declined request shows as declined while it is the latest */
  w.r.projectRequestAnswer({ projectId: "PROJ-X1", handle: "cal", answer: "decline", comment: "no", by: "ann", viewer: V("ann") });
  const calDirectory = w.r.projectDirectory({ viewer: V("cal") });
  const x1d = ("projects" in calDirectory ? calDirectory.projects : undefined).find((p) => p.id === "PROJ-X1").request;
  assert.equal(x1d.state, "declined");
  assert.match(x1d.closed, /^\d{4}-/);
  /* a project at FULL is not listed: its owner, a participant (invited too), an administrator, the founder (every
     discoverable project is FULL to them); and an administrator neither invited nor joined to hidden H is not shown H,
     though below FULL of it (D54): a hidden project is never in the directory */
  const annDir = w.r.projectDirectory({ viewer: V("ann") });
  assert.deepEqual(("projects" in annDir ? annDir.projects : undefined), []);
  const secondDir = w.r.projectDirectory({ viewer: V("second") });
  assert.deepEqual(("projects" in secondDir ? secondDir.projects : undefined), []);
  const adminDir = w.r.projectDirectory({ viewer: V(ROOT_ADMIN) });
  assert.deepEqual(("projects" in adminDir ? adminDir.projects : undefined), [], "the founder's member:admin");
  for (const viewer of [V("second"), V(ROOT_ADMIN)]) assert.equal(w.m.inSight("PROJ-H", viewer), false, `${viewer}: H below FULL`);
  const bobDir = w.r.projectDirectory({ viewer: V("bob") });
  assert.deepEqual(("projects" in bobDir ? bobDir.projects : undefined).map((p) => p.id),
    ["PROJ-D", "PROJ-X0", "PROJ-X1", "PROJ-X2", "PROJ-X3"], "invited to H only, which is hidden anyway");
  w.m.projectInvite({ projectId: "PROJ-X0", handle: "bob", by: "ann", viewer: V("ann") });
  const bobDirInvited = w.r.projectDirectory({ viewer: V("bob") });
  assert.equal(("projects" in bobDirInvited ? bobDirInvited.projects : undefined).some((p) => p.id === "PROJ-X0"), false, "invited is FULL");
  /* a hidden project is never listed; going hidden takes it out */
  w.m.projectVisibilitySet({ projectId: "PROJ-X3", setting: "hidden", by: "ann", viewer: V("ann") });
  const calDirHidden = w.r.projectDirectory({ viewer: V("cal") });
  assert.equal(("projects" in calDirHidden ? calDirHidden.projects : undefined).some((p) => p.id === "PROJ-X3"), false);
  /* capped: lowered never raised; truncated measured by reading one past the cap */
  const cut = w.r.projectDirectory({ viewer: V("cal"), limit: 2 });
  assert.deepEqual([("count" in cut ? cut.count : undefined), ("limit" in cut ? cut.limit : undefined),
    ("truncated" in cut ? cut.truncated : undefined), ("projects" in cut ? cut.projects : undefined).map((p) => p.id)],
    [2, 2, true, ["PROJ-D", "PROJ-X0"]]);
  const exact = w.r.projectDirectory({ viewer: V("cal"), limit: 4 });
  assert.deepEqual([("count" in exact ? exact.count : undefined), ("truncated" in exact ? exact.truncated : undefined)], [4, false]);
  for (const asked of [10_000, 0, "x", null, -1]) { const a = w.r.projectDirectory({ viewer: V("cal"), limit: asked });
    assert.equal(("limit" in a ? a.limit : undefined), asked === -1 ? 1 : 200, String(asked)); }
  /* T47: a `limit` no number can be read from is the ceiling, never a throw */
  for (const asked of [Symbol("x"), { valueOf() { throw new Error("no"); } }])
    { const a = w.r.projectDirectory({ viewer: V("cal"), limit: asked }); assert.equal(("limit" in a ? a.limit : undefined), 200, typeof asked); }
  const before = snapshot(w);
  w.r.projectDirectory({ viewer: V("cal") });
  assert.equal(snapshot(w), before, "a read writes nothing");
});

test("R9 (T50; N1129) the founder's viewer, bare admin or member:admin, is a viewer naming a member: ok with the empty list and each request null, never refused; a machine credential and a viewer naming no member still are", async () => {
  const w = await sightWorld();
  for (const viewer of ["admin", V(ROOT_ADMIN)]) {
    const r = w.r.projectDirectory({ viewer });
    assert.deepEqual([r.ok, ("projects" in r ? r.projects : undefined), ("count" in r ? r.count : undefined), ("truncated" in r ? r.truncated : undefined), ("reason" in r ? r.reason : undefined)], [true, [], 0, false, undefined], viewer);
  }
  const via = w.ops(`viewer=admin`).projectdirectory();
  assert.equal(via.ok, true);
  for (const viewer of [`${MACHINE_CLASS_PREFIX}member`, "junk", null])
    { const a = w.r.projectDirectory({ viewer }); assert.equal(("reason" in a ? a.reason : undefined), "PROJECT_DIRECTORY_NEEDS_A_MEMBER", String(viewer)); }
});

test("R8 (T50; N1124) each history entry's set_by is a handle; the founder's is founderHandle(), null while none, and the string admin appears at no depth", async () => {
  const w = await sightWorld();
  w.m.projectVisibilitySet({ projectId: "PROJ-D", setting: "hidden", by: "ann", viewer: V("ann") });
  const annVisibility = w.r.projectVisibility({ projectId: "PROJ-D", viewer: V("ann") });
  const h = ("history" in annVisibility ? annVisibility.history : undefined);
  assert.deepEqual(h.map((x) => x.set_by), ["ann", "ann"], "a member's handle");
  w.sql.exec(`UPDATE members SET handle='anne' WHERE member_id='ann'`);
  const renamed = w.r.projectVisibility({ projectId: "PROJ-D", viewer: V("ann") });
  assert.deepEqual(("history" in renamed ? renamed.history : undefined).map((x) => x.set_by), ["anne", "anne"]);
  w.sql.exec(`INSERT INTO project_visibility (project_id, setting, set_by, reason, at) VALUES ('PROJ-D','discoverable','admin',NULL,'2026-01-01T00:00:00.000Z')`);
  const none = w.r.projectVisibility({ projectId: "PROJ-D", viewer: V("ann") });
  assert.equal(("history" in none ? none.history : undefined).at(-1).set_by, null, "none held: null");
  assert.doesNotMatch(JSON.stringify(none), /"admin"/);
  w.founderHandle("foundress");
  const held = w.r.projectVisibility({ projectId: "PROJ-D", viewer: V("ann") });
  assert.equal(("history" in held ? held.history : undefined).at(-1).set_by, "foundress");
  assert.doesNotMatch(JSON.stringify(held), /"admin"/);
});
