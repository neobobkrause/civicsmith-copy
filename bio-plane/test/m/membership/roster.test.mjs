import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { MACHINE_CLASS_PREFIX } from "../../../src/record-grammar/index.mjs";
import { CUSTODIAL_CHECKS } from "../../../src/membership/checks.mjs";

/* A row `find` answered, read as the old reads read it: a row it did not find throws there the TypeError reading a
   property of it throws. */
/** @template T @param {T | undefined} row @param {string} key the property read next @returns {T} */
const found = (row, key) => {
  if (row === undefined) throw new TypeError(`Cannot read properties of undefined (reading '${key}')`);
  return row;
};

test("R12 memberAdd: NOT_AN_ADMIN for a non-administrator member, a machine credential accepted; refusals in order", async () => {
  const w = await world().group("ann");
  assert.equal((await w.m.memberAdd({ memberId: "bad id", cover: "c", by: "ann" })).reason, "NOT_AN_ADMIN");
  const machine = await w.m.memberAdd({ memberId: "mach", cover: "c", by: "class:admin" });
  assert.equal(machine.ok, true);
  assert.equal(w.row(`SELECT invited_by FROM members WHERE member_id='mach'`)?.invited_by, "class:admin");
  for (const id of ["a", "-ab", "Ab", "a_b", "a".repeat(42), "", null])
    assert.equal((await w.m.memberAdd({ memberId: id, cover: "c", by: "admin" })).reason, "BAD_MEMBER_ID", String(id));
  assert.equal((await w.m.memberAdd({ memberId: "a".repeat(41), cover: "c", by: "admin" })).ok, true);
  assert.equal((await w.m.memberAdd({ memberId: "admin", cover: "c", by: "admin" })).reason, "MEMBER_ID_RESERVED");
  assert.equal((await w.m.memberAdd({ memberId: "ok1", by: "admin" })).reason, "NO_COVER");
  assert.equal((await w.m.memberAdd({ memberId: "ok1", name: "a name is not a cover", by: "admin" })).reason, "NO_COVER");
  assert.equal((await w.m.memberAdd({ memberId: "ann", cover: "c", by: "admin" })).reason, "EXISTS");
  assert.equal((await w.m.memberAdd({ memberId: "ok2", cover: "c", expertise: ["CPA"], by: "admin" })).reason,
    "EXPERTISE_IS_NOT_ASSIGNED");
  /* R97's BAD_EXPIRY last: after EXPERTISE_IS_NOT_ASSIGNED, and before anything is written. */
  assert.equal((await w.m.memberAdd({ memberId: "ok2", cover: "c", expertise: ["CPA"], expiresInDays: 0, by: "admin" })).reason,
    "EXPERTISE_IS_NOT_ASSIGNED");
  assert.equal((await w.m.memberAdd({ memberId: "ann", cover: "c", expiresInDays: 0, by: "admin" })).reason, "EXISTS");
  const bad = await w.m.memberAdd({ memberId: "ok3", cover: "c", expiresInDays: 31, by: "admin" });
  assert.deepEqual([bad.reason, bad.code, bad.check], ["BAD_EXPIRY", "BAD_EXPIRY", "C-96.23"]);
  assert.equal(w.row(`SELECT member_id FROM members WHERE member_id='ok3'`), null);
  /* DEC-134 (1): ADMINS_FIRST is retired: with one administrator an ordinary member is invited. */
  const early = world();
  await early.claim();
  const ee = await early.m.memberAdd({ memberId: "ee", cover: "c", by: "admin" });
  assert.deepEqual([ee.ok, ee.role], [true, "member"]);
  assert.equal("ADMINS_FIRST" in CUSTODIAL_CHECKS, false, "the code is retired");
  assert.equal(Object.values(CUSTODIAL_CHECKS).some((x) => x.check === "C-96.5"), false, "its row never reused");
});

test("R13 an ordinary member (or an admin below two) is invited once: invited_by, status_by, capabilities, hash only", async () => {
  const w = world();
  await w.claim();
  const s = await w.m.memberAdd({ memberId: "second", cover: "c", role: "admin", by: "admin" });
  assert.deepEqual([s.ok, s.role], [true, "admin"]);
  assert.equal(w.row(`SELECT status FROM members WHERE member_id='second'`)?.status, "invited");
  await w.m.enroll({ invite: s.invite, handle: "second", password: "second-passphrase-x" });
  const a = await w.m.memberAdd({ memberId: "ann", cover: "c", by: "second" });
  assert.deepEqual([a.ok, a.role, a.capabilities, a.invited_by], [true, "member", ["contribute"], "second"]);
  assert.match(a.invite, /^[0-9a-f]{32}$/);
  const b = await w.m.memberAdd({ memberId: "bob", cover: "c", capabilities: ["publish", "fly"], by: "second" });
  assert.deepEqual(b.capabilities, ["publish"]);
  const row = w.row(`SELECT * FROM members WHERE member_id='ann'`);
  assert.ok(row, "the member's row is held");
  assert.deepEqual([row.status, row.invited_by, row.status_by], ["invited", "second", "second"]);
  /* the line above has read `row`'s fields, so it is a row here; `a.invite` is a string, `assert.match` held it to one */
  assert.notEqual(row?.invite_hash, a.invite);
  assert.doesNotMatch(JSON.stringify(w.rows(`SELECT * FROM members`)), new RegExp(String(a.invite)));
  assert.doesNotMatch(JSON.stringify(w.m.memberList({ administer: true })), new RegExp(String(a.invite)), "never again");
});

test("R14 an administrator while two exist is proposed; the proposer endorses; no invitation exists yet", async () => {
  const w = await world().group();
  const p = await w.m.memberAdd({ memberId: "third", cover: "c", role: "admin", by: "second" });
  assert.deepEqual([p.ok, p.reason, p.proposed, p.have, p.awaiting], [false, "CONSENSUS_REQUIRED", true, ["second"], ["admin"]]);
  assert.equal(p.invite, undefined);
  const row = w.row(`SELECT status, invite_hash FROM members WHERE member_id='third'`);
  assert.deepEqual(row, { status: "proposed", invite_hash: null });
  const m = await w.m.memberAdd({ memberId: "fourth", cover: "c", role: "admin", by: "class:admin" });
  assert.deepEqual(m.have, [], "a machine credential records no endorsement");
});

test("R15 inviteLook gives cover, role, capabilities and expertise, never the member id; spent = never existed", async () => {
  const w = await world().group();
  const a = await w.m.memberAdd({ memberId: "ann", cover: "the CPA", capabilities: ["publish"], by: "admin" });
  const look = await w.m.inviteLook({ invite: a.invite });
  assert.deepEqual(look, { ok: true, cover: "the CPA", role: "member", capabilities: ["publish"], expertise: [] });
  assert.doesNotMatch(JSON.stringify(look), /"ann"/);
  const never = await w.m.inviteLook({ invite: "0".repeat(32) });
  const junk = await w.m.inviteLook({ invite: "not an invite" });
  await w.m.enroll({ invite: a.invite, handle: "ann", password: "ann-passphrase-x" });
  const spent = await w.m.inviteLook({ invite: a.invite });
  assert.deepEqual(spent, never);
  assert.deepEqual(junk, never);
  assert.equal(never.reason, "NO_SUCH_INVITATION");
});

test("R16 enroll: refusals in order; success activates, stamps the member, spends the invitation", async () => {
  const w = await world().group("taken");
  const a = await w.m.memberAdd({ memberId: "ann", cover: "c", capabilities: ["publish"], by: "admin" });
  assert.equal((await w.m.enroll({ invite: "f".repeat(32), handle: "ann", password: "x".repeat(12) })).reason, "NO_SUCH_INVITATION");
  assert.equal((await w.m.enroll({ invite: a.invite, handle: " ", password: "x".repeat(12) })).reason, "NO_HANDLE");
  assert.equal((await w.m.enroll({ invite: a.invite, handle: "Ann!", password: "x".repeat(12) })).reason, "BAD_HANDLE");
  assert.equal((await w.m.enroll({ invite: a.invite, handle: "taken", password: "x".repeat(12) })).reason, "HANDLE_TAKEN");
  assert.equal((await w.m.enroll({ invite: a.invite, handle: "ann-h", password: "x".repeat(11) })).reason, "PASSWORD_TOO_SHORT");
  const ok = await w.m.enroll({ invite: a.invite, handle: "ann-h", password: "x".repeat(12), cover: "mine", role: "admin",
    capabilities: ["create_projects"] });
  assert.deepEqual(ok, { ok: true, memberId: "ann", handle: "ann-h" });
  const row = w.row(`SELECT * FROM members WHERE member_id='ann'`);
  assert.ok(row, "the member's row is held");
  assert.deepEqual([row.status, row.status_by, row.handle, row.cover, row.role, row.invite_hash, row.capabilities],
    ["active", "ann", "ann-h", "c", "member", null, JSON.stringify(["publish"])]);
  assert.equal((await w.m.enroll({ invite: a.invite, handle: "again", password: "x".repeat(12) })).reason, "NO_SUCH_INVITATION");
  assert.equal(w.creds.passwords.get("member:ann"), "x".repeat(12), "the password was set through R95's setter");
});

test("R17 memberList: every stamp, expertise as R24; cover only under the administer stamp", async () => {
  const w = await world().group("ann");
  w.m.expertiseDeclare({ memberId: "ann", label: "CPA" });
  w.sql.exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES ('old','c','member','invited','t','t')`);
  for (const administer of [undefined, false, "0", "yes"]) {
    const rows = w.m.memberList({ administer }).members;
    for (const r of rows) assert.ok(!("cover" in r), `cover present with administer=${administer}`);
  }
  for (const administer of [true, "1"]) {
    const rows = w.m.memberList({ administer }).members;
    /* R147: the founder's row comes first and, having no cover, carries none; the members' covers follow in id order */
    assert.equal(rows[0].member_id, "admin");
    assert.ok(!("cover" in rows[0]), "the founder's row carries no cover");
    assert.deepEqual(rows.slice(1).map((r) => r.cover), ["cover of ann", "c", "cover of second"]);
  }
  const ann = w.m.memberList({}).members.find((r) => r.member_id === "ann");
  assert.deepEqual([ann.handle, ann.role, ann.status, ann.status_by, ann.invited_by, ann.capabilities],
    ["ann", "member", "active", "ann", "admin", ["contribute"]]);
  assert.deepEqual(ann.expertise, w.m.expertiseList({ memberId: "ann" }).expertise);
  const old = w.m.memberList({}).members.find((r) => r.member_id === "old");
  assert.deepEqual([old.status_by, old.invited_by, old.handle], ["not recorded", "not recorded", null]);
  assert.equal(found(w.ops("administer=1").memberlist().members.find((r) => r.member_id === "ann"), "cover").cover, "cover of ann");
  assert.ok(w.ops("").memberlist().members.every((r) => !("cover" in r)));
});

test("R18 each row of an administrator's roster lists that member's projects the administrator sees at FULL, and of a hidden project it is not in only the owners (D54)", async () => {
  const w = await world().group("ann", "bob");
  w.project("PROJ-1");
  w.project("PROJ-2");
  w.project("PROJ-3");
  w.m.projectClaimOwner({ projectId: "PROJ-1", memberId: "ann" });
  w.m.projectInvite({ projectId: "PROJ-1", handle: "bob", by: "ann" });
  w.m.projectClaimOwner({ projectId: "PROJ-2", memberId: "bob" });
  w.m.projectClaimOwner({ projectId: "PROJ-3", memberId: "ann" });
  w.m.projectInvite({ projectId: "PROJ-3", handle: "bob", by: "ann" });
  w.m.projectVisibilitySet({ projectId: "PROJ-3", setting: "discoverable", by: "ann" });
  /** @param {string | null} viewer */
  const list = (viewer) => {
    const rows = w.m.memberList({ administer: true, viewer }).members;
    return /** @param {string} id */ (id) => found(rows.find((r) => r.member_id === id), "projects").projects;
  };
  /** @param {string} project */
  const ownerOnly = (project) => ({ project, state: null, owner: true, existence: true });
  /* an administrator in none of them, and the founder: the discoverable project whole, the hidden ones by owner only */
  for (const v of [V("second"), "admin", V("admin"), null]) {
    const of = list(v);
    assert.deepEqual(of("ann"), [ownerOnly("PROJ-1"), { project: "PROJ-3", state: "joined", owner: true }], String(v));
    assert.deepEqual(of("bob"), [ownerOnly("PROJ-2"), { project: "PROJ-3", state: "invited", owner: false }],
      `${v}: bob's invitation to hidden PROJ-1 is not listed`);
    assert.deepEqual(of("second"), [], String(v));
  }
  /* an administrator invited to PROJ-1 sees it at FULL, so its participants are listed whole */
  w.m.projectInvite({ projectId: "PROJ-1", handle: "second", by: "ann" });
  const of = list(V("second"));
  assert.deepEqual(of("bob"), [{ project: "PROJ-1", state: "invited", owner: false }, ownerOnly("PROJ-2"),
                               { project: "PROJ-3", state: "invited", owner: false }]);
  assert.deepEqual(of("second"), [{ project: "PROJ-1", state: "invited", owner: false }]);
  /* a machine credential (the operator's) sees every project whole */
  assert.deepEqual(found(list(`${MACHINE_CLASS_PREFIX}admin`)("bob"), "map").map((p) => p.state), ["invited", "joined", "invited"]);
  /* op=memberlist passes the control plane's viewer stamp through; a body's never wins */
  const op = w.ops(`administer=1&viewer=${encodeURIComponent(V("second"))}`, { viewer: V("ann") }).memberlist();
  assert.deepEqual(found(op.members.find((r) => r.member_id === "bob"), "projects").projects, of("bob"));
  /* negative control: the member who owns or joined sees nothing more here than an administrator's roster gives, and
     an ordinary roster lists no projects at all */
  for (const r of w.m.memberList({ viewer: V("ann") }).members) assert.ok(!("projects" in r), "an ordinary roster lists none");
});

test("R19 publishing a pairing is the member's or an administrator's per-member setting", async () => {
  const w = await world().group("ann", "bob");
  assert.deepEqual(w.m.memberPairings().pairings, []);
  assert.equal(w.m.memberPairingSet({ memberId: "nobody", published: true, by: "admin" }).reason, "NO_SUCH_MEMBER");
  const notYours = w.m.memberPairingSet({ memberId: "ann", published: true, by: "bob" });
  assert.deepEqual([notYours.ok, notYours.reason, notYours.code, notYours.check, notYours.translation, notYours.by],
    [false, "PAIRING_NOT_YOURS", "PAIRING_NOT_YOURS", "C-96.12", CUSTODIAL_CHECKS.PAIRING_NOT_YOURS.translation, "bob"]);
  assert.equal(w.m.memberPairingSet({ memberId: "ann", published: true, by: "ann" }).ok, true);
  assert.equal(w.ops("by=second", { memberId: "bob", published: true }).memberpairingset().ok, true);
  assert.deepEqual(w.ops().memberpairings().pairings, [{ handle: "ann", cover: "cover of ann", published: true },
                                                      { handle: "bob", cover: "cover of bob", published: true }]);
  assert.equal(found(w.m.memberList({}).members.find((r) => r.member_id === "ann"), "pairing_published").pairing_published, true);
  w.m.memberPairingSet({ memberId: "bob", published: false, by: "bob" });
  assert.deepEqual(w.m.memberPairings().pairings.map((p) => p.handle), ["ann"]);
  for (const r of w.m.memberList({}).members) assert.ok(!("cover" in r), "R17 still holds for the roster");
});

test("R19 memberPairings answers each viewer only what R19 lets it see: an unpublished pairing reaches its member and the administrators (N85, K124)", async () => {
  const w = await world().group("ann", "bob", "cal");
  w.m.memberPairingSet({ memberId: "ann", published: true, by: "ann" });
  await w.m.memberAdd({ memberId: "dee", cover: "cover of dee", by: "admin" });   // invited, never enrolled: no handle
  const handles = (a) => a.pairings.map((p) => p.handle);
  const all = ["ann", "bob", "cal", "second"];
  // published pairings reach every caller, and with no stamp only those (fails closed)
  assert.deepEqual(handles(w.m.memberPairings()), ["ann"]);
  for (const v of [null, "", "junk", "member:", `${MACHINE_CLASS_PREFIX}member`, `${MACHINE_CLASS_PREFIX}ai`, V("nobody")])
    assert.deepEqual(handles(w.m.memberPairings({ viewer: v })), ["ann"], JSON.stringify(v));
  // a member sees the published ones and their own
  assert.deepEqual(handles(w.m.memberPairings({ viewer: V("bob") })), ["ann", "bob"]);
  assert.deepEqual(w.m.memberPairings({ viewer: V("bob") }).pairings.find((p) => p.handle === "bob"),
    { handle: "bob", cover: "cover of bob", published: false });
  assert.deepEqual(handles(w.m.memberPairings({ viewer: V("ann") })), ["ann"]);
  // an administrator sees every enrolled member's pairing, by the administer stamp or as a viewer
  assert.deepEqual(handles(w.m.memberPairings({ viewer: V("cal"), administer: "1" })), all);
  assert.deepEqual(handles(w.m.memberPairings({ administer: true })), all);
  assert.deepEqual(handles(w.m.memberPairings({ viewer: V("second") })), all, "an active administrator");
  assert.deepEqual(handles(w.m.memberPairings({ viewer: "admin" })), all, "the founder");
  for (const no of ["0", "true", "", false, 1]) assert.deepEqual(handles(w.m.memberPairings({ viewer: V("cal"), administer: no })),
    ["ann", "cal"], `administer ${JSON.stringify(no)} is not the stamp`);
  // an administrator no longer active is an ordinary viewer; a revoked member still sees their own
  w.sql.exec(`UPDATE members SET status='revoked' WHERE member_id='second'`);
  assert.deepEqual(handles(w.m.memberPairings({ viewer: V("second") })), ["ann", "second"]);
  // the op passes the stamps through
  assert.deepEqual(handles(w.ops(`viewer=${encodeURIComponent(V("bob"))}`).memberpairings()), ["ann", "bob"]);
  assert.deepEqual(handles(w.ops("administer=1").memberpairings()), all);
  assert.deepEqual(handles(w.ops("", { administer: "1", viewer: "admin" }).memberpairings()), ["ann"], "a body is never a stamp");
});
