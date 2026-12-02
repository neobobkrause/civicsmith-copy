/* R29 (T49; N1072; K3265): wherever this module names the founder to a reader it names her by `membership.founderHandle()`
   (its R144), never by the id `admin`, and every `{member, handle}` naming her carries `founder: true`, with `handle:
   null` while she holds none. At the interface: membership's acts and the record's manifest set up the group, the
   founder's handle is set through the fixture (membership's `founderHandleSet`), and each answer that can name her is
   read: R1's participants, R6's decisions (the founder deciding a rescue), R2's removals, R21's and R24's `by`, R27's
   `owner` and R28's `members`. The records the founder cannot reach through an act of this module (a removal she made as
   an owner, a scope or an approval setting she set) are written as the rows membership's and this module's acts leave. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, realWorld, V, snapshot } from "./fixture.mjs";
import { MACHINE_CLASS_PREFIX } from "../../../src/record-grammar/index.mjs";
import { ROOT_ADMIN } from "../../../src/member-roster/index.mjs";
import { OBJECT_TYPES } from "../../../src/record-grammar/index.mjs";
/** @import { ProjectRoster } from "../../../src/project-roster/index.mjs" */

/**
 * A read of an absent value: a TypeError, as a member read of null or undefined throws (`(x) ?? absent()`).
 * @returns {never}
 */
const absent = () => { throw new TypeError("Cannot read properties of null or undefined"); };

const M = `${MACHINE_CLASS_PREFIX}member`;

/* No answer holds the string `admin` anywhere except as a `member` id (an identifier, never a name given to a reader). */
/**
 * @param {unknown} answer
 * @param {string} [path]
 */
function noAdminAsAName(answer, path = "answer") {
  if (typeof answer === "string") return assert.notEqual(answer, "admin", `${path} names the founder by her id`);
  if (Array.isArray(answer)) return answer.forEach((x, i) => noAdminAsAName(x, `${path}[${i}]`));
  if (answer && typeof answer === "object")
    for (const [k, v] of Object.entries(answer)) if (k !== "member") noAdminAsAName(v, `${path}.${k}`);
}

/* P: ann opens it (hidden, owner), bob joins, the founder is invited; both owners are then revoked but ann, so the
   founder's rescue is a decision she carried; a removal, a scope and an approval setting she made are on record. */
async function founderWorld() {
  const w = await world().group("ann", "bob", "cal");
  w.owned("PROJ-P", "ann", ["bob"]);
  w.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
              VALUES ('PROJ-P','admin','invited',0,'t','t')`);
  w.sql.exec(`INSERT INTO project_removals (project_id, member_id, removed_by, comment, at) VALUES ('PROJ-P','gone','admin','x','t')`);
  w.sql.exec(`INSERT INTO project_scopes (project_id, scope, reason, set_by, at) VALUES ('PROJ-P','counsel_matter','r','admin','t')`);
  w.sql.exec(`INSERT INTO project_approval_settings (project_id, needs, reason, set_by, at)
              VALUES ('PROJ-P','[{"tier":2}]','r','admin','t')`);
  w.m.memberSet({ memberId: "ann", status: "revoked", by: ROOT_ADMIN });
  const r = w.r.projectOwnerRescue({ projectId: "PROJ-P", handle: "cal", by: ROOT_ADMIN, reason: "stranded", viewer: ROOT_ADMIN });
  assert.equal(r.ok, true, "the founder carries the rescue");
  w.project("PROJ-F");   // opened by the founder
  w.entry("PROJ-F", "admin");
  return w;
}

/**
 * @param {{r: ProjectRoster}} w
 * @param {string} [by]
 */
const readP = (w, by = "bob") => w.r.projectParticipants({ projectId: "PROJ-P", by });
/**
 * @param {{r: ProjectRoster}} w
 */
const participantsOf = (w) => { const q = readP(w); return "participants" in q ? q.participants : undefined; };
/**
 * @param {{r: ProjectRoster}} w
 * @param {string} id
 */
const ownerOf = (w, id) => w.r.projectList({ viewer: M }).projects.find((p) => p.id === id).owner;
/**
 * @param {{r: ProjectRoster}} w
 * @param {string} id
 */
const membersOf = (w, id) => w.r.projectList({ viewer: M }).projects.find((p) => p.id === id).members;

test("R29 with a founder handle held, every answer that names her names her by it with founder: true: R1's participants, R6's deciders, R2's removals, R21's and R24's by, R27's owner, R28's members", async () => {
  const w = await founderWorld();
  w.founderHandle("foundress");
  const p = readP(w);
  assert.equal(p.ok, true);
  assert.deepEqual((("participants" in p ? p.participants : undefined) ?? absent()).filter((x) => ("founder" in x ? x.founder : undefined)).map((x) => [x.handle, ("founder" in x ? x.founder : undefined), x.state]), [["foundress", true, "invited"]]);
  assert.deepEqual((("ownership" in p ? p.ownership : undefined) ?? absent()).map((d) => [d.kind, d.handle, d.deciders]), [["rescue", "cal", ["foundress"]]], "R6: the founder a decider");
  assert.deepEqual((("removals" in p ? p.removals : undefined) ?? absent()).map((x) => [x.handle, x.removedBy]), [["gone", "foundress"]], "R2: the founder removed");
  assert.deepEqual((("scopes" in p ? p.scopes : undefined) ?? absent()).map((x) => x.by), ["foundress"], "R21");
  assert.deepEqual((("approvals" in p ? p.approvals : undefined) ?? absent()).map((x) => x.by), ["foundress"], "R24");
  assert.deepEqual(ownerOf(w, "PROJ-F"), { member: ROOT_ADMIN, handle: "foundress", founder: true }, "R27");
  assert.deepEqual(membersOf(w, "PROJ-P").filter((x) => ("founder" in x ? x.founder : undefined)), [{ member: ROOT_ADMIN, handle: "foundress", founder: true }], "R28");
  noAdminAsAName([p, w.r.projectList({ viewer: M })]);
  /* a member is never marked: founder appears on her entries alone, and the shapes of the others are unchanged */
  for (const x of [...("participants" in p ? p.participants : undefined), ...membersOf(w, "PROJ-P")]) assert.equal("founder" in x, x.member === "admin" || x.handle === "foundress", JSON.stringify(x));
  for (const x of membersOf(w, "PROJ-P").filter((m) => m.member !== "admin")) assert.deepEqual(Object.keys(x).sort(), ["handle", "member"]);
});

test("R29 with no founder handle held, her handle is null and she still carries founder: true; no answer holds the string admin as a name, at any depth", async () => {
  const w = await founderWorld();
  const p = readP(w);
  assert.deepEqual((("participants" in p ? p.participants : undefined) ?? absent()).filter((x) => ("founder" in x ? x.founder : undefined)).map((x) => [x.handle, ("founder" in x ? x.founder : undefined)]), [[null, true]]);
  assert.deepEqual((("ownership" in p ? p.ownership : undefined) ?? absent())[0].deciders, [null]);
  assert.deepEqual((("removals" in p ? p.removals : undefined) ?? absent()).map((x) => x.removedBy), [null]);
  assert.deepEqual([(("scopes" in p ? p.scopes : undefined) ?? absent())[0].by, (("approvals" in p ? p.approvals : undefined) ?? absent())[0].by], [null, null]);
  assert.deepEqual(ownerOf(w, "PROJ-F"), { member: ROOT_ADMIN, handle: null, founder: true });
  assert.deepEqual(membersOf(w, "PROJ-P").filter((x) => ("founder" in x ? x.founder : undefined)), [{ member: ROOT_ADMIN, handle: null, founder: true }]);
  noAdminAsAName([p, w.r.projectList({ viewer: M }), w.r.projectList({ viewer: V("bob") })]);
  /* the handle chosen later shows at once, at each read */
  w.founderHandle("later");
  assert.equal(participantsOf(w).find((x) => ("founder" in x ? x.founder : undefined)).handle, "later");
  assert.equal(ownerOf(w, "PROJ-F").handle, "later");
});

test("R29 the founder's own place in the order: after the handles while she holds none, by her handle once she does; the same order in R1 and R28", async () => {
  const w = await founderWorld();
  /**
   * @param {string} viewer
   * @returns {[(string | null)[], (string | null)[]]}
   */
  const order = (viewer) => [participantsOf(w).map((x) => x.handle),
    w.r.projectList({ viewer }).projects.find((q) => q.id === "PROJ-P").members.map((x) => x.handle)];
  const [r1, r28] = order(V("bob"));
  assert.deepEqual(r1.at(-1), null, "no handle held: last");
  assert.deepEqual(r28, r1, "R28 lists R1's roster");
  w.founderHandle("alpha");
  const [r1b, r28b] = order(V("bob"));
  assert.deepEqual(r1b.filter((h) => h !== "alpha"), r1.filter((h) => h !== null), "the members keep their order");
  assert.deepEqual(r28b, r1b);
  assert.ok(r1b.includes("alpha"));
});

test("R29 control: a project the founder is not in names her nowhere; the reads write nothing; a membership whose founderHandle throws answers null, never admin", async () => {
  const w = await founderWorld();
  w.founderHandle("foundress");
  w.owned("PROJ-Q", "bob");   // the founder is not in it
  const before = snapshot(w);
  const inP = w.r.projectParticipants({ projectId: "PROJ-P", by: "bob" });
  assert.doesNotMatch(JSON.stringify((("participants" in inP ? inP.participants : undefined) ?? absent()).filter((x) => !("founder" in x ? x.founder : undefined))), /founder/);
  assert.doesNotMatch(JSON.stringify(w.r.projectParticipants({ projectId: "PROJ-Q", by: "bob" })), /foundress|founder|admin/);
  assert.equal(snapshot(w), before, "nothing written");
  /* membership offering no founderHandle (a membership before R144), or one that throws: null, never the id */
  const w2 = await founderWorld();
  w2.m.founderHandle = () => { throw new Error("no"); };
  assert.equal(participantsOf(w2).find((x) => ("founder" in x ? x.founder : undefined)).handle, null);
  noAdminAsAName(readP(w2));
});

test("R29 over the real record-core: the founder opened a project by a commit and is named by her handle in R27, and R28's members once invited", async () => {
  const w = await realWorld();
  const { m, r, rc } = w;
  await w.claim();
  await w.enrol("ann");
  rc.commit({ bundleId: "PROJ-F", type: OBJECT_TYPES.PROJ, title: "F", snapKey: "K1", author: "admin", base: null, files: [], state: "forming",
    group: "g", created: "2026-10-01T00:00:00.000Z", lastUpdated: "2026-10-01T00:00:00.000Z", at: "2026-10-01T00:00:00.000Z" });
  m.reindexProjectSight("PROJ-F");
  const owner = () => r.projectList({ viewer: M }).projects[0].owner;
  assert.deepEqual(owner(), { member: ROOT_ADMIN, handle: null, founder: true });
  w.founderHandle("foundress");
  assert.deepEqual(owner(), { member: ROOT_ADMIN, handle: "foundress", founder: true });
  noAdminAsAName(r.projectList({ viewer: M }).projects.map((p) => p.owner));
});

/* R29 (K3332): it reaches R3's, R4's and R5's answers too: a field holding a handle names the founder by her held handle,
   or null while none is held, never `admin`; R23's `by` is a member id for other modules and keeps `admin`. */
async function ownerWorld() {
  const w = await world().group("ann", "bob", "cal");
  w.owned("PROJ-P", "ann", ["bob", "cal"]);
  w.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, owner_order, created, updated)
              VALUES ('PROJ-P','admin','joined',1,2,'t','t')`);
  return w;
}

test("R29 R3 R4 R5 the founder an owner is named by her handle (null while none) in the answers' have, awaiting, deciders, owners, by and leaving, never admin", async () => {
  for (const held of [null, "foundress"]) {
    const w = await ownerWorld();
    if (held) w.founderHandle(held);
    const f = held; // her name in the answers
    const add = w.r.projectOwnerAdd({ projectId: "PROJ-P", handle: "bob", by: "ann", viewer: V("ann") });
    assert.deepEqual([add.reason, ("have" in add ? add.have : undefined), ("awaiting" in add ? add.awaiting : undefined)], ["CONSENSUS_REQUIRED", ["ann"], [f]], String(held));
    const done = w.r.projectOwnerAdd({ projectId: "PROJ-P", handle: "bob", by: ROOT_ADMIN, viewer: ROOT_ADMIN });
    assert.deepEqual([done.ok, (("deciders" in done ? done.deciders : undefined) ?? absent()).sort(), (("owners" in done ? done.owners : undefined) ?? absent()).includes("admin")], [true, ["ann", f].sort(), false], String(held));
    assert.deepEqual((("owners" in done ? done.owners : undefined) ?? absent()).filter((x) => x === f).length, 1);
    const short = w.r.projectOwnerRemove({ projectId: "PROJ-P", handle: "bob", by: ROOT_ADMIN, reason: "r", viewer: ROOT_ADMIN });
    assert.deepEqual([short.reason, ("deciders" in short ? short.deciders : undefined)], ["VOTES_SHORT", [f]], String(held));
    const gone = w.r.projectOwnerRemove({ projectId: "PROJ-P", handle: "bob", by: "ann", reason: "r", viewer: V("ann") });
    assert.deepEqual([gone.ok, (("deciders" in gone ? gone.deciders : undefined) ?? absent()).sort()], [true, ["ann", f].sort()]);
    noAdminAsAName([add, done, short, gone]);
    /* the not-the-owner refusal's sentence names the caller, the founder by her handle */
    const no = w.r.projectRequestAnswer({ projectId: "PROJ-P", handle: "cal", answer: "grant", by: "second", viewer: V("second") });
    assert.doesNotMatch(JSON.stringify(no), /"admin"|\badmin\b is not/);
  }
});

test("R29 R5 the founder's rescue and a refusal naming owners: by and owners name her by her handle; the owner count of a stranded project; R23's by keeps admin", async () => {
  const w = await world().group("ann", "bob");
  w.owned("PROJ-P", "ann");
  w.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, owner_order, created, updated)
              VALUES ('PROJ-P','admin','joined',1,2,'t','t')`);
  const busy = w.r.projectOwnerRescue({ projectId: "PROJ-P", handle: "bob", by: "second", reason: "r", viewer: ROOT_ADMIN });
  assert.equal(busy.reason, "OWNERS_ARE_ACTIVE");
  assert.doesNotMatch(JSON.stringify(busy), /"admin"/, "the owners a refusal names");
  w.m.memberSet({ memberId: "ann", status: "revoked", by: ROOT_ADMIN });
  w.founderHandle("foundress");
  const ok = w.r.projectOwnerRescue({ projectId: "PROJ-P", handle: "bob", by: ROOT_ADMIN, reason: "r", viewer: ROOT_ADMIN });
  assert.deepEqual([ok.ok, ("by" in ok ? ok.by : undefined), (("owners" in ok ? ok.owners : undefined) ?? absent()).includes("admin")], [true, "foundress", false], "the founder carried it");
  noAdminAsAName(ok);
  w.sql.exec(`INSERT INTO project_scopes (project_id, scope, reason, set_by, at) VALUES ('PROJ-P','counsel_matter','r','admin','t')`);
  assert.equal(w.r.projectScope("PROJ-P").by, "admin", "R23's by is a member id, kept");
});
